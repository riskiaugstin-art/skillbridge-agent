
import { NextResponse } from "next/server";
import { inflateRawSync } from "node:zlib";
import { getSessionUserId } from "@/lib/auth/session";
import { scanUploadedStudyFile } from "@/lib/security/file-scanner";
import { runMultiProviderAnalysis } from "@/lib/ai/multi-provider-analyzer";

export type AnalyzedConceptPoint = {
  id: string;
  title: string;
  keyTakeaway: string;
};

export type GlossaryTermItem = {
  term: string;
  meaning: string;
};

export type StudyMaterialAnalysis = {
  id: string;
  moduleName: string;
  fileName: string;
  summary: string;
  concepts: AnalyzedConceptPoint[];
  glossary: GlossaryTermItem[];
  createdAt: string;
};

function sanitizeReadableText(input: string): string {
  const noControl = input.replace(
    /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\uFFFD]/g,
    " "
  );

  const words = noControl.split(/\s+/).filter((token) => {
    if (!token) return false;

    const readableChars = (token.match(/[\p{L}\p{N}]/gu) || []).length;

    return readableChars >= 2 && readableChars / token.length >= 0.55;
  });

  return words.join(" ").replace(/\s+/g, " ").trim();
}

function hasReadableWords(input: string): boolean {
  const trimmed = input.trim();

  if (!trimmed) return false;

  if (/Identity\s+Adobe|endstream|obj\s*<<|xref|trailer/i.test(trimmed)) {
    return false;
  }

  const lettersOrDigits = (
    trimmed.match(/[A-Za-z0-9\u00C0-\u024F]/g) || []
  ).length;

  const totalChars = Array.from(trimmed).length;

  return totalChars > 0 && lettersOrDigits / totalChars >= 0.65;
}

/**
 * Ekstraksi teks dari file DOCX.
 */
function extractTextFromDocxBuffer(buf: Buffer): string {
  const chunks: string[] = [];
  let offset = 0;

  while (offset + 30 < buf.length) {
    if (buf.readUInt32LE(offset) !== 0x04034b50) {
      offset += 1;
      continue;
    }

    const compressionMethod = buf.readUInt16LE(offset + 8);
    const compressedSize = buf.readUInt32LE(offset + 18);
    const fileNameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);

    const nameStart = offset + 30;
    const nameEnd = nameStart + fileNameLen;

    if (nameEnd > buf.length) break;

    const entryName = buf.subarray(nameStart, nameEnd).toString("utf8");
    const dataStart = nameEnd + extraLen;
    const dataEnd = dataStart + compressedSize;

    if (dataEnd > buf.length) break;

    if (entryName === "word/document.xml") {
      const compData = buf.subarray(dataStart, dataEnd);

      try {
        const xmlBuf =
          compressionMethod === 0
            ? compData
            : compressionMethod === 8
              ? inflateRawSync(compData)
              : null;

        if (xmlBuf) {
          const xmlText = xmlBuf.toString("utf8");

          const plain = xmlText
            .replace(/<\/w:p>/g, "\n")
            .replace(/<[^>]+>/g, " ")
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/[ \t]+/g, " ")
            .replace(/\n{2,}/g, "\n")
            .trim();

          chunks.push(plain);
        }
      } catch {
        // Abaikan jika data DOCX gagal didekompresi.
      }

      break;
    }

    offset = dataEnd;
  }

  return sanitizeReadableText(chunks.join("\n"));
}

/**
 * Mengambil objek JSON dari respons AI.
 */
function extractJsonObject(raw: string): Record<string, unknown> | null {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw.trim();

  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(candidate.slice(start, end + 1));

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }

    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Membersihkan dan memvalidasi respons AI.
 * Tidak membuat fallback atau materi buatan lokal.
 */
function buildValidatedAiAnalysis(
  moduleName: string,
  fileName: string,
  aiData: Record<string, unknown>
): StudyMaterialAnalysis | null {
  const summary =
    typeof aiData.summary === "string"
      ? sanitizeReadableText(aiData.summary)
      : "";

  if (summary.length < 20 || !hasReadableWords(summary)) {
    return null;
  }

  const rawConcepts = Array.isArray(aiData.concepts)
    ? aiData.concepts
    : [];

  const concepts: AnalyzedConceptPoint[] = rawConcepts
    .map((concept, index) => {
      const item =
        concept && typeof concept === "object"
          ? (concept as Record<string, unknown>)
          : {};

      const title =
        typeof item.title === "string"
          ? sanitizeReadableText(item.title)
          : "";

      const keyTakeaway =
        typeof item.keyTakeaway === "string"
          ? sanitizeReadableText(item.keyTakeaway)
          : "";

      return {
        id: `cpt_${Date.now()}_${index + 1}`,
        title,
        keyTakeaway,
      };
    })
    .filter(
      (concept) =>
        concept.title.length >= 2 &&
        concept.keyTakeaway.length >= 10 &&
        hasReadableWords(concept.title) &&
        hasReadableWords(concept.keyTakeaway)
    );

  const rawGlossary = Array.isArray(aiData.glossary)
    ? aiData.glossary
    : [];

  const glossary: GlossaryTermItem[] = rawGlossary
    .map((entry) => {
      const item =
        entry && typeof entry === "object"
          ? (entry as Record<string, unknown>)
          : {};

      return {
        term:
          typeof item.term === "string"
            ? sanitizeReadableText(item.term)
            : "",
        meaning:
          typeof item.meaning === "string"
            ? sanitizeReadableText(item.meaning)
            : "",
      };
    })
    .filter(
      (entry) =>
        entry.term.length >= 2 &&
        entry.meaning.length >= 5 &&
        hasReadableWords(entry.term) &&
        hasReadableWords(entry.meaning)
    );

  return {
    id: `mat_${Date.now()}`,
    moduleName,
    fileName,
    summary,
    concepts,
    glossary,
    createdAt: new Date().toISOString(),
  };
}

export async function POST(req: Request) {
  try {
    const sessionUserId = await getSessionUserId();

    if (!sessionUserId) {
      return NextResponse.json(
        {
          error: "Sesi login tidak ditemukan. Silakan login terlebih dahulu.",
        },
        { status: 401 }
      );
    }

    const geminiKey = (
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      ""
    ).trim();

    const contentType = req.headers.get("content-type") || "";

    let moduleName = "";
    let fileName = "catatan-materi.txt";
    let rawText = "";

    let inlineFile:
      | {
          mimeType: string;
          base64: string;
        }
      | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();

      moduleName = String(formData.get("moduleName") ?? "").trim();

      const pastedText = String(formData.get("rawText") ?? "").trim();
      const uploaded = formData.get("file");

      if (
        uploaded &&
        typeof uploaded === "object" &&
        "arrayBuffer" in uploaded
      ) {
        const fileObj = uploaded as File;
        fileName = fileObj.name || fileName;

        if (fileObj.size > 8 * 1024 * 1024) {
          return NextResponse.json(
            { error: "Ukuran file maksimal 8 MB." },
            { status: 400 }
          );
        }

        const arrayBuf = await fileObj.arrayBuffer();
        const fileBuffer = Buffer.from(arrayBuf);

        const scanResult = await scanUploadedStudyFile(
          fileName,
          fileBuffer
        );

        if (!scanResult.safe) {
          return NextResponse.json(
            {
              error: scanResult.error,
              code: scanResult.code,
            },
            { status: 400 }
          );
        }

        let extracted = "";

        if (scanResult.ext === ".docx") {
          extracted = extractTextFromDocxBuffer(fileBuffer);
        } else if (scanResult.ext === ".pdf") {
          if (!geminiKey) {
            return NextResponse.json(
              {
                error:
                  "PDF memerlukan GEMINI_API_KEY atau GOOGLE_API_KEY agar dokumen asli dapat dikirim langsung ke Gemini.",
                code: "PDF_REQUIRES_GEMINI",
              },
              { status: 400 }
            );
          }

          inlineFile = {
            mimeType: "application/pdf",
            base64: fileBuffer.toString("base64"),
          };
        } else if (
          scanResult.ext === ".png" ||
          scanResult.ext === ".jpg" ||
          scanResult.ext === ".jpeg"
        ) {
          inlineFile = {
            mimeType: scanResult.mimeType,
            base64: fileBuffer.toString("base64"),
          };
        } else {
          extracted = fileBuffer.toString("utf8");
        }

        rawText = sanitizeReadableText(
          [extracted, pastedText].filter(Boolean).join("\n\n")
        );
      } else {
        rawText = sanitizeReadableText(pastedText);
      }
    } else {
      const body = await req.json().catch(() => ({}));

      moduleName = String(body.moduleName ?? "").trim();
      fileName = String(body.fileName ?? fileName).trim() || fileName;
      rawText = sanitizeReadableText(String(body.rawText ?? ""));
    }

    if (moduleName.length < 2) {
      return NextResponse.json(
        { error: "Nama modul/materi minimal 2 karakter." },
        { status: 400 }
      );
    }

    if (!inlineFile && !hasReadableWords(rawText)) {
      return NextResponse.json(
        {
          error:
            "Materi tidak memiliki teks yang dapat dibaca. Pastikan file benar, atau tempelkan isi materi secara manual.",
          code: "INSUFFICIENT_READABLE_TEXT",
        },
        { status: 400 }
      );
    }

    const prompt = [
      "Kamu adalah asisten belajar SUMUHUN.",
      "Analisis modul berikut dengan LENGKAP, AKURAT, dan RINCI sesuai isi materi yang diberikan pengguna.",
      "Jangan mengarang informasi di luar isi dokumen atau teks.",
      "Gunakan bahasa Indonesia yang jelas, terstruktur, dan mudah dipahami.",
      "Jangan memasukkan karakter acak, teks biner, atau simbol yang tidak relevan.",
      "Buat ringkasan menyeluruh yang proporsional dengan panjang dan kompleksitas materi.",
      "Jangan membatasi ringkasan dengan jumlah kalimat atau jumlah karakter tertentu.",
      "Jangan menghilangkan pembahasan penting hanya demi membuat ringkasan pendek.",
      "Masukkan seluruh pokok pembahasan penting yang benar-benar terdapat dalam modul.",
      "Buat poin pembahasan secara lengkap dan kamus istilah berdasarkan konteks asli modul.",
      "Jangan membuat poin atau istilah yang tidak didukung oleh materi.",
      "Kembalikan HANYA JSON valid dengan format:",
      "{",
      '  "summary": "Ringkasan lengkap dan menyeluruh sesuai seluruh materi",',
      '  "concepts": [',
      '    { "title": "Judul poin spesifik dari modul", "keyTakeaway": "Penjelasan detail dan jelas sesuai isi modul" }',
      "  ],",
      '  "glossary": [',
      '    { "term": "Istilah atau kata kunci dari modul", "meaning": "Arti dan penjelasan sederhana sesuai konteks modul" }',
      "  ]",
      "}",
      `Nama Modul: ${moduleName}`,
      `Nama File: ${fileName}`,
      rawText
        ? `Isi Modul:\n${rawText}`
        : "Baca langsung isi file yang dilampirkan.",
    ].join("\n\n");

    const aiResult = await runMultiProviderAnalysis({
      prompt,
      extractedText: rawText || undefined,
      inlineFile: inlineFile
        ? {
            mimeType: inlineFile.mimeType,
            base64: inlineFile.base64,
            fileName,
          }
        : undefined,
    });

    const aiData = aiResult
      ? extractJsonObject(aiResult.rawText)
      : null;

    if (!aiData || !aiResult) {
      return NextResponse.json(
        {
          error:
            "Seluruh provider AI gagal memberikan hasil analisis atau belum dikonfigurasi. Periksa API key Gemini, Groq, dan OpenRouter, konfigurasi model, koneksi server, serta kuota API, kemudian coba kembali.",
          code: "AI_ANALYSIS_FAILED",
        },
        { status: 502 }
      );
    }

    const analysis = buildValidatedAiAnalysis(
      moduleName,
      fileName,
      aiData
    );

    if (!analysis) {
      return NextResponse.json(
        {
          error:
            "AI memberikan hasil analisis yang tidak lengkap atau tidak valid. Tidak ada ringkasan tiruan yang dibuat. Silakan coba kembali.",
          code: "AI_INVALID_RESPONSE",
          provider: aiResult.provider,
        },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        analysis,
        provider: aiResult.provider,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("POST /api/study/analyze error:", err);

    return NextResponse.json(
      {
        error:
          "Terjadi kesalahan server saat menganalisis materi. Silakan periksa konfigurasi server dan API key AI.",
        code: "STUDY_ANALYSIS_SERVER_ERROR",
      },
      { status: 500 }
    );
  }
}
