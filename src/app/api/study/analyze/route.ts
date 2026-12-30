import { guardWrite } from "@/lib/security/request";
﻿
import { NextResponse } from "next/server";

import { getSessionUserId } from "@/lib/auth/session";
import { scanUploadedStudyFile } from "@/lib/security/file-scanner";
import { runMultiProviderAnalysis } from "@/lib/ai/multi-provider-analyzer";
import { extractDocumentContent } from "@/lib/study/document-processor";
import type { ExtractedVisualImage } from "@/lib/study/document-types";
import { extractJsonObject, buildValidatedAiAnalysis } from "@/lib/study/analysis-builder";

const MAX_FILE_SIZE = 20 * 1024 * 1024;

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
  return input
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\uFFFD]/g, " ")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function hasReadableWords(input: string): boolean {
  const trimmed = input.trim();

  if (!trimmed) return false;

  if (/Identity\s+Adobe|endstream|obj\s*<<|xref|trailer/i.test(trimmed)) {
    return false;
  }

  const readableChars = (trimmed.match(/[\p{L}\p{N}]/gu) || []).length;

  return readableChars >= 2;
}

/**
 * API utama untuk menganalisis materi belajar.
 */
export async function POST(req: Request) {
  const blocked = guardWrite(req, "analyze");
  if (blocked) return blocked;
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

    const contentType = req.headers.get("content-type") || "";

    let moduleName = "";
    let fileName = "catatan-materi.txt";
    let rawText = "";
    let inlineImages: ExtractedVisualImage[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();

      moduleName = String(
        formData.get("moduleName") ?? ""
      ).trim();

      const pastedText = String(
        formData.get("rawText") ?? ""
      ).trim();

      const uploaded = formData.get("file");

      if (
        uploaded &&
        typeof uploaded === "object" &&
        "arrayBuffer" in uploaded
      ) {
        const fileObj = uploaded as File;
        fileName = fileObj.name || fileName;

        if (fileObj.size > MAX_FILE_SIZE) {
          return NextResponse.json(
            {
              error: "Ukuran file maksimal 20 MB.",
              code: "FILE_TOO_LARGE",
            },
            { status: 413 }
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

        const extractedResult = await extractDocumentContent(
          fileName,
          fileBuffer
        );
        const extracted = extractedResult.text;
        inlineImages = extractedResult.images;

        rawText = sanitizeReadableText(
          [extracted, pastedText].filter(Boolean).join("\n\n")
        );
      } else {
        rawText = sanitizeReadableText(pastedText);
      }
    } else {
      const body = (await req.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;

      moduleName = String(body.moduleName ?? "").trim();

      fileName =
        String(body.fileName ?? fileName).trim() || fileName;

      rawText = sanitizeReadableText(
        String(body.rawText ?? "")
      );
    }

    if (moduleName.length < 2) {
      return NextResponse.json(
        {
          error: "Nama modul/materi minimal 2 karakter.",
        },
        { status: 400 }
      );
    }

    if (!hasReadableWords(rawText)) {
      return NextResponse.json(
        {
          error:
            "Materi tidak memiliki teks yang dapat dibaca. Pastikan file benar atau tempelkan isi materi secara manual.",
          code: "INSUFFICIENT_READABLE_TEXT",
        },
        { status: 400 }
      );
    }

    const prompt = [
      "Kamu adalah asisten belajar SUMUHUN.",
      "Analisis seluruh materi yang diberikan dengan LENGKAP, AKURAT, dan RINCI.",
      "Gunakan seluruh isi materi sebagai dasar analisis.",
      "Jangan hanya membaca bagian awal atau mengabaikan bagian akhir.",
      "Jangan mengarang informasi di luar isi materi.",
      "Gunakan bahasa Indonesia yang jelas, terstruktur, dan mudah dipahami.",
      "Jangan memasukkan karakter acak, teks biner, atau simbol yang tidak relevan.",
      "Buat ringkasan menyeluruh yang proporsional dengan panjang dan kompleksitas materi.",
      "Jangan membatasi ringkasan dengan jumlah kalimat atau jumlah karakter tertentu.",
      "Jangan menghilangkan pembahasan penting hanya demi membuat ringkasan pendek.",
      "Masukkan seluruh pokok pembahasan penting yang benar-benar terdapat dalam modul.",
      "Buat poin pembahasan secara lengkap dan kamus istilah berdasarkan konteks asli modul.",
      "Jangan membuat poin atau istilah yang tidak didukung oleh materi.",
      "Jika menemukan tabel, pahami hubungan antarbaris dan antarkolom. Jangan mengabaikan angka, label, satuan, atau isi sel.",
      "Bedakan tabel dengan grafik, diagram, peta konsep, ilustrasi, dan bentuk dekoratif.",
      "Jangan menganggap setiap susunan garis atau kotak sebagai tabel.",
      "Jika data tabel hanya terbaca sebagian, jelaskan hanya bagian yang tersedia dan nyatakan bagian yang tidak terbaca.",
      "Jika terdapat penanda kegagalan ekstraksi tabel, periksa gambar halaman jika tersedia. Jangan menebak isi yang tidak terlihat.",
      "Periksa gambar halaman yang disertakan. Gunakan gambar untuk memahami tabel, grafik, diagram, peta konsep, ilustrasi, rumus, simbol, label, angka, dan hubungan antarbagian.",
      "Untuk grafik, baca judul, sumbu, skala, legenda, label, titik data, dan pola hubungan jika benar-benar terlihat.",
      "Untuk tabel, baca judul kolom, judul baris, isi sel, satuan, dan hubungan datanya. Jangan mengarang sel yang tidak terbaca.",
      "Untuk rumus, pertahankan simbol dan angka sesuai gambar atau teks. Jelaskan langkah perhitungan hanya jika didukung materi.",
      "Setiap gambar memiliki penanda nomor halaman. Gunakan nomor halaman tersebut saat menjelaskan informasi visual.",
      "Jika gambar buram atau informasi visual tidak dapat dipastikan, nyatakan keterbatasannya dan jangan menebak.",
      "Penanda HALAMAN menunjukkan lokasi sumber materi. Pertahankan rujukan halaman saat menjelaskan isi.",
      "Pertahankan rumus matematika, simbol, satuan, potongan kode, dan istilah teknis sesuai sumber.",
      "Jika terdapat data yang tidak terbaca atau tidak lengkap, jangan menebak isinya.",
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
    ].join("\n\n");

    const aiResult = await runMultiProviderAnalysis({
      prompt,
      extractedText: rawText,
      inlineImages,
    });

    const aiData = aiResult
      ? extractJsonObject(aiResult.rawText)
      : null;

    if (!aiData || !aiResult) {
      return NextResponse.json(
        {
          error:
            "Seluruh provider AI gagal memberikan hasil analisis atau belum dikonfigurasi. Periksa API key, konfigurasi model, koneksi server, batas konteks provider, serta kuota API, kemudian coba kembali.",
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

    const message =
      err instanceof Error ? err.message : "";

    if (/password|encrypted/i.test(message)) {
      return NextResponse.json(
        {
          error:
            "PDF dilindungi kata sandi atau terenkripsi sehingga tidak dapat dibaca.",
          code: "PDF_PASSWORD_PROTECTED",
        },
        { status: 400 }
      );
    }

    if (/tesseract|traineddata|language|fetch failed/i.test(message)) {
      return NextResponse.json(
        {
          error:
            "Proses OCR gagal. Pastikan server dapat mengunduh data bahasa OCR Indonesia dan Inggris, lalu coba kembali.",
          code: "OCR_PROCESSING_FAILED",
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        error:
          "Terjadi kesalahan server saat mengekstrak atau menganalisis materi. Periksa log server untuk mengetahui penyebabnya.",
        code: "STUDY_ANALYSIS_SERVER_ERROR",
      },
      { status: 500 }
    );
  }
}

