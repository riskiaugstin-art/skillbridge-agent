import "server-only";
import "pdf-parse/worker";

import sharp from "sharp";
import path from "node:path";
import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import { createWorker } from "tesseract.js";

import type {
  ExtractedContentResult,
  ExtractedDocumentPage,
  ExtractedPdfResult,
  ExtractedTableResult,
  ExtractedVisualImage,
} from "@/lib/study/document-types";

type OcrWorker = Awaited<ReturnType<typeof createWorker>>;

const TEXT_FILE_EXTENSIONS = [
  ".txt",
  ".md",
  ".csv",
  ".json",
  ".log",
] as const;

const IMAGE_FILE_EXTENSIONS = [
  ".png",
  ".jpg",
  ".jpeg",
] as const;

export function sanitizeReadableText(input: string): string {
  return input
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\uFFFD]/g, " ")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function hasReadableWords(input: string): boolean {
  const trimmed = input.trim();

  if (!trimmed) return false;

  if (/Identity\s+Adobe|endstream|obj\s*<<|xref|trailer/i.test(trimmed)) {
    return false;
  }

  const readableChars = (trimmed.match(/[\p{L}\p{N}]/gu) || []).length;

  return readableChars >= 2;
}

function isPageTextReadable(input: string): boolean {
  const text = input.trim();

  if (text.length < 40) return false;

  const readableChars = (text.match(/[\p{L}\p{N}]/gu) || []).length;

  return readableChars >= 10;
}

function isVisualCandidatePage(input: string): boolean {
  const text = input.toLowerCase();

  const visualKeywords =
    /\b(tabel|grafik|diagram|histogram|ilustrasi|gambar|peta konsep|bagan|skema|diagram batang|diagram lingkaran|diagram garis|kurva|koordinat kartesius|sumbu x|sumbu y|perhatikan gambar|berdasarkan gambar|berikut gambar|disajikan gambar|diagram alir|flowchart)\b/i;

  // Gunakan Unicode escape agar simbol matematika aman dari masalah encoding.
  const mathematicalPatterns =
    /(?:\d\s*[+\-\u00D7\u00F7/^]\s*\d|[a-z]\s*=\s*[-+]?\d|\\(?:frac|sqrt|sum|int|begin)\b|(?:sin|cos|tan|log)\s*\(|[\u2211\u221A\u03C0\u2264\u2265\u2248\u222B\u00B2\u00B3])/i;

  return (
    visualKeywords.test(text) ||
    mathematicalPatterns.test(text)
  );
}

function isLikelyStructuredTable(table: unknown): table is unknown[][] {
  if (!Array.isArray(table) || table.length < 2) {
    return false;
  }

  const rows = table.filter(
    (row): row is unknown[] => Array.isArray(row)
  );

  if (rows.length < 2) {
    return false;
  }

  const normalizedRows = rows.map((row) =>
    row.map((cell) => {
      if (typeof cell !== "string" && typeof cell !== "number") {
        return "";
      }

      return sanitizeReadableText(String(cell));
    })
  );

  const nonEmptyRows = normalizedRows.filter(
    (row) => row.some(Boolean)
  );

  const totalPopulatedCells = normalizedRows.reduce(
    (total, row) => total + row.filter(Boolean).length,
    0
  );

  const maxColumns = Math.max(
    0,
    ...normalizedRows.map((row) => row.length)
  );

  if (nonEmptyRows.length < 2) return false;
  if (maxColumns < 2) return false;
  if (totalPopulatedCells < 3) return false;

  return true;
}

function formatExtractedTable(table: unknown): string | null {
  if (!isLikelyStructuredTable(table)) {
    return null;
  }

  const formattedRows: string[] = [];

  for (let rowIndex = 0; rowIndex < table.length; rowIndex++) {
    const row = table[rowIndex];

    if (!Array.isArray(row)) {
      continue;
    }

    const cells = row.map((cell) => {
      const value =
        typeof cell === "string" || typeof cell === "number"
          ? String(cell)
          : "";

      return sanitizeReadableText(value)
        .replace(/\n/g, " ")
        .replace(/\|/g, "\\|");
    });

    if (cells.every((cell) => !cell)) {
      continue;
    }

    formattedRows.push(
      `Baris ${rowIndex + 1}: ${cells.join(" | ")}`
    );
  }

  return formattedRows.length >= 2
    ? formattedRows.join("\n")
    : null;
}

/**
 * Membuat worker OCR dengan lokasi file worker eksplisit.
 */
async function createOcrWorker(): Promise<OcrWorker> {
  const workerPath = path.join(
    process.cwd(),
    "node_modules",
    "tesseract.js",
    "src",
    "worker-script",
    "node",
    "index.js"
  );

  return createWorker("ind+eng", undefined, {
    workerPath,
  });
}

/**
 * Membaca teks dari gambar menggunakan OCR.
 */
async function recognizeImage(
  worker: OcrWorker,
  image: Buffer | Uint8Array
): Promise<string> {
  const imageBuffer = Buffer.isBuffer(image)
    ? image
    : Buffer.from(image);

  const base = sharp(imageBuffer, { limitInputPixels: 32000000 }).rotate()
    .flatten({ background: "white" }).resize(2200, 2600, { fit: "inside", withoutEnlargement: true });
  const initial = await worker.recognize(await base.clone().png().toBuffer());
  const first = sanitizeReadableText(initial.data.text || "");
  if (initial.data.confidence >= 78 && hasReadableWords(first)) return first;
  const enhanced = await base.clone().grayscale().normalize().sharpen().png().toBuffer();
  const retry = await worker.recognize(enhanced);
  const second = sanitizeReadableText(retry.data.text || "");
  if (!second || (first && second.length < first.length * 0.6)) return first;
  return !first || retry.data.confidence > initial.data.confidence ? second : first;
}

/**
 * Mengekstrak teks dari DOCX.
 */
export async function extractTextFromDocx(
  fileBuffer: Buffer
): Promise<string> {
  const result = await mammoth.extractRawText({
    buffer: fileBuffer,
  });

  return sanitizeReadableText(result.value || "");
}

/**
 * Mengekstrak teks dari gambar PNG/JPG.
 */
export async function extractTextFromImage(
  fileBuffer: Buffer
): Promise<string> {
  const worker = await createOcrWorker();

  try {
    return await recognizeImage(worker, fileBuffer);
  } finally {
    await worker.terminate().catch((error) => {
      console.warn("[OCR IMAGE] Gagal menghentikan worker:", error);
    });
  }
}

/**
 * Mengekstrak seluruh halaman PDF.
 * Menyimpan teks per halaman dan gambar visual untuk AI.
 */
export async function extractTextFromPdf(
  fileBuffer: Buffer
): Promise<ExtractedPdfResult> {
  const parser = new PDFParse({
    data: new Uint8Array(fileBuffer),
  });

  let worker: OcrWorker | null = null;

  try {
    const textResult = await parser.getText();
    const pages = textResult.pages || [];

    if (pages.length === 0) {
      throw new Error("PDF tidak memiliki halaman yang dapat dibaca.");
    }

    const tablesByPage = new Map<number, string[]>();
    const failedTablePages = new Set<number>();

    let processedTablePages = 0;
    let failedTablePagesCount = 0;
    let extractedTableCount = 0;
    let rejectedTableCount = 0;

    // Ekstraksi tabel pada setiap halaman.
    for (const page of pages) {
      const pageNumber = page.num;

      try {
        const tableResult = await parser.getTable({
          partial: [pageNumber],
        });

        const tablePages =
          (tableResult as ExtractedTableResult).pages || [];

        for (const tablePage of tablePages) {
          const resultPageNumber = tablePage.num ?? pageNumber;
          const pageTables = tablePage.tables || [];
          const formattedTables: string[] = [];

          for (const table of pageTables) {
            const formatted = formatExtractedTable(table);

            if (!formatted) {
              rejectedTableCount++;
              continue;
            }

            formattedTables.push(
              [
                "TABEL TERSTRUKTUR",
                "Urutan sel dibaca dari kiri ke kanan.",
                formatted,
              ].join("\n")
            );
          }

          if (formattedTables.length > 0) {
            const existingTables =
              tablesByPage.get(resultPageNumber) || [];

            tablesByPage.set(resultPageNumber, [
              ...existingTables,
              ...formattedTables,
            ]);

            extractedTableCount += formattedTables.length;
          }
        }

        processedTablePages++;
      } catch (error) {
        failedTablePagesCount++;
        failedTablePages.add(pageNumber);

        console.warn(
          `[PDF TABLE] Gagal mengekstrak tabel halaman ${pageNumber}. Pembacaan halaman lain tetap dilanjutkan:`,
          error
        );
      }
    }

    console.info(
      `[PDF TABLE] Pemeriksaan selesai. Halaman diproses: ${processedTablePages}, halaman gagal: ${failedTablePagesCount}, tabel diterima: ${extractedTableCount}, kandidat ditolak: ${rejectedTableCount}.`
    );

    const extractedPages: ExtractedDocumentPage[] = [];
    const visualImages: ExtractedVisualImage[] = [];

    // Membaca teks dan gambar setiap halaman.
    for (const page of pages) {
      const pageNumber = page.num;
      const digitalText = sanitizeReadableText(page.text || "");

      let pageText = digitalText;

      const needsOcr = !isPageTextReadable(digitalText);

      const needsVisualAnalysis =
        isVisualCandidatePage(digitalText) ||
        tablesByPage.has(pageNumber) ||
        failedTablePages.has(pageNumber) ||
        needsOcr;

      let screenshotData: Uint8Array | Buffer | null = null;

      if (needsOcr || needsVisualAnalysis) {
        const screenshotResult = await parser.getScreenshot({
          partial: [pageNumber],
          desiredWidth: 1400,
          imageBuffer: true,
          imageDataUrl: false,
        });

        const screenshot = screenshotResult.pages[0];

        if (screenshot?.data) {
          screenshotData = screenshot.data;
        } else {
          console.warn(
            `[PDF VISUAL] Gambar halaman ${pageNumber} tidak berhasil dibuat.`
          );
        }
      }

      // OCR hanya dijalankan jika teks digital tidak terbaca.
      if (needsOcr && screenshotData) {
        if (!worker) {
          worker = await createOcrWorker();
        }

        const ocrText = await recognizeImage(
          worker,
          screenshotData
        );

        if (ocrText && (!pageText.trim() || hasReadableWords(ocrText))) {
          pageText = ocrText;
        }
      }

      // Siapkan gambar untuk analisis visual AI.
      if (needsVisualAnalysis && screenshotData) {
        const imageBuffer = Buffer.isBuffer(screenshotData)
          ? screenshotData
          : Buffer.from(screenshotData);

        visualImages.push({
          pageNumber,
          mimeType: "image/png",
          base64: imageBuffer.toString("base64"),
        });
      }

      const pageTables = tablesByPage.get(pageNumber) || [];

      const pageSections = [
        `--- HALAMAN ${pageNumber} ---`,
        pageText || "[Tidak ditemukan teks yang dapat diekstrak.]",
      ];

      if (pageTables.length > 0) {
        pageSections.push(
          "--- HASIL EKSTRAKSI TABEL YANG LOLOS PEMERIKSAAN ---",
          ...pageTables
        );
      }

      if (failedTablePages.has(pageNumber)) {
        pageSections.push(
          "--- STATUS EKSTRAKSI TABEL: GAGAL ---",
          "Parser tabel mengalami kegagalan pada halaman ini. Jangan menebak struktur tabel atau isi sel yang tidak tersedia. Gunakan gambar halaman jika tersedia."
        );
      }

      if (needsVisualAnalysis) {
        pageSections.push(
          "--- HALAMAN MEMILIKI KANDIDAT INFORMASI VISUAL ---",
          "Periksa gambar halaman untuk menemukan tabel, grafik, diagram, rumus, ilustrasi, label, angka, dan hubungan visual yang tidak tertangkap oleh ekstraksi teks."
        );
      }

      const pageContent = sanitizeReadableText(
        pageSections.join("\n\n")
      );

      extractedPages.push({
        pageNumber,
        text: pageContent,
        charCount: pageContent.length,
      });
    }

    console.info(
      `[PDF VISUAL] Total gambar halaman yang disiapkan: ${visualImages.length}.`
    );

    return {
      text: sanitizeReadableText(
        extractedPages.map((page) => page.text).join("\n\n")
      ),
      pages: extractedPages,
      images: visualImages,
    };
  } finally {
    if (worker) {
      await worker.terminate().catch((error) => {
        console.warn("[OCR PDF] Gagal menghentikan worker:", error);
      });
    }

    await parser.destroy().catch((error) => {
      console.warn("[PDF] Gagal menutup parser:", error);
    });
  }
}

/**
 * Membuat satu halaman virtual untuk format dokumen
 * yang tidak memiliki struktur halaman standar.
 */
function createSinglePageResult(
  text: string
): ExtractedContentResult {
  const normalizedText = sanitizeReadableText(text);

  return {
    text: normalizedText,
    pages: normalizedText
      ? [
          {
            pageNumber: 1,
            text: normalizedText,
            charCount: normalizedText.length,
          },
        ]
      : [],
    images: [],
  };
}

/**
 * Dispatcher ekstraksi berdasarkan ekstensi file.
 */
export async function extractDocumentContent(
  fileName: string,
  fileBuffer: Buffer
): Promise<ExtractedContentResult> {
  const ext = path.extname(fileName).toLowerCase();

  if (ext === ".pdf") {
    return extractTextFromPdf(fileBuffer);
  }

  if (ext === ".docx") {
    const text = await extractTextFromDocx(fileBuffer);
    return createSinglePageResult(text);
  }

  if ((IMAGE_FILE_EXTENSIONS as readonly string[]).includes(ext)) {
    const text = await extractTextFromImage(fileBuffer);
    const preview = await sharp(fileBuffer, { limitInputPixels: 32000000 }).rotate()
      .resize(1400, 1600, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
    return { ...createSinglePageResult(text), images: [
      { pageNumber: 1, mimeType: "image/png", base64: preview.toString("base64") },
    ] };
  }

  if ((TEXT_FILE_EXTENSIONS as readonly string[]).includes(ext)) {
    const text = fileBuffer.toString("utf8");
    return createSinglePageResult(text);
  }

  if (ext === ".pptx") {
    throw new Error(
      "Ekstraksi PPTX belum tersedia. Gunakan PDF atau DOCX sementara."
    );
  }

  throw new Error("Format dokumen belum didukung.");
}
