// src/app/api/study/analyze/route.ts
import { NextResponse } from "next/server";
import { inflateRawSync } from "node:zlib";
import { getSessionUserId } from "@/lib/auth/session";
import { scanUploadedStudyFile } from "@/lib/security/file-scanner";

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

function extractTextFromDocxBuffer(buf: Buffer): string {
  // Cari entry word/document.xml di dalam ZIP (.docx) secara ringan tanpa dependensi tambahan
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
        // Abaikan jika gagal dekompresi
      }
      break;
    }

    offset = dataEnd;
  }

  return chunks.join("\n").trim();
}

function extractReadableTextFromPdfBuffer(buf: Buffer): string {
  // Ekstraksi teks literal sederhana dari stream PDF sebagai pelengkap konteks
  const raw = buf.toString("latin1");
  const matches = raw.match(/\(([^()\\]{3,200})\)/g) || [];
  const cleaned = matches
    .map((m) => m.slice(1, -1).replace(/\\[nrt()\\]/g, " ").trim())
    .filter((t) => /[A-Za-z0-9\u00C0-\u024F]{3,}/.test(t));

  return Array.from(new Set(cleaned)).join(" ").slice(0, 12000).trim();
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw.trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;

  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<
      string,
      unknown
    >;
  } catch {
    return null;
  }
}

async function callLlmAnalysis(options: {
  prompt: string;
  inlineFile?: { mimeType: string; base64: string };
}): Promise<Record<string, unknown> | null> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    const parts: Array<Record<string, unknown>> = [];
    if (options.inlineFile) {
      parts.push({
        inlineData: {
          mimeType: options.inlineFile.mimeType,
          data: options.inlineFile.base64,
        },
      });
    }
    parts.push({ text: options.prompt });

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            temperature: 0.25,
            maxOutputTokens: 2500,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (res.ok) {
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof text === "string") {
        const parsed = extractJsonObject(text);
        if (parsed) return parsed;
      }
    }
  }

  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    const contentParts: Array<Record<string, unknown>> = [];
    if (
      options.inlineFile &&
      options.inlineFile.mimeType.startsWith("image/")
    ) {
      contentParts.push({
        type: "image_url",
        image_url: {
          url: `data:${options.inlineFile.mimeType};base64,${options.inlineFile.base64}`,
        },
      });
    }
    contentParts.push({ type: "text", text: options.prompt });

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.25,
        max_tokens: 2500,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Kamu adalah tutor belajar SUMUHUN. Buat review materi yang rinci, akurat sesuai isi modul, mudah dipahami, serta kamus istilah. Balas selalu dengan JSON valid.",
          },
          { role: "user", content: contentParts },
        ],
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (typeof text === "string") {
        const parsed = extractJsonObject(text);
        if (parsed) return parsed;
      }
    }
  }

  return null;
}

function buildDetailedFallback(
  moduleName: string,
  fileName: string,
  rawText: string
): StudyMaterialAnalysis {
  const segments = rawText
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 10);

  const safeSegments =
    segments.length > 0
      ? segments
      : [
          `Dokumen ${fileName} berisi materi untuk modul ${moduleName}.`,
          `Pastikan API key AI (GEMINI_API_KEY atau OPENAI_API_KEY) aktif di .env agar review dan kamus istilah diuraikan secara penuh dari isi dokumen.`,
        ];

  const concepts: AnalyzedConceptPoint[] = safeSegments
    .slice(0, 6)
    .map((seg, idx) => ({
      id: `cpt_${Date.now()}_${idx + 1}`,
      title: `Pokok Bahasan ${idx + 1}`,
      keyTakeaway: seg.slice(0, 320),
    }));

  const termMatches = Array.from(
    new Set(
      (rawText.match(/\b[A-Z][A-Za-z0-9_-]{2,20}\b/g) || []).filter(
        (w) =>
          ![
            "Materi",
            "Modul",
            "Bab",
            "Bagian",
            "Contoh",
            "Latihan",
            "Kesimpulan",
            "Pembahasan",
          ].includes(w)
      )
    )
  ).slice(0, 6);

  const glossary: GlossaryTermItem[] = termMatches.map((term) => ({
    term,
    meaning: `Istilah yang muncul pada modul "${moduleName}" (${fileName}). Periksa konteks pemakaiannya pada poin di atas.`,
  }));

  return {
    id: `mat_${Date.now()}`,
    moduleName,
    fileName,
    summary: safeSegments.slice(0, 5).join(" ").slice(0, 1100),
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
        { error: "Sesi login tidak ditemukan. Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }

    const contentType = req.headers.get("content-type") || "";
    let moduleName = "";
    let fileName = "catatan-materi.txt";
    let rawText = "";
    let inlineFile: { mimeType: string; base64: string } | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      moduleName = String(formData.get("moduleName") ?? "").trim();
      const pastedText = String(formData.get("rawText") ?? "").trim();
      const uploaded = formData.get("file");

      if (uploaded && typeof uploaded === "object" && "arrayBuffer" in uploaded) {
        const fileObj = uploaded as File;
        fileName = fileObj.name || fileName;

        // Batas ukuran file 8 MB untuk dokumen/gambar pembelajaran
        if (fileObj.size > 8 * 1024 * 1024) {
          return NextResponse.json(
            { error: "Ukuran file maksimal 8 MB." },
            { status: 400 }
          );
        }

        const arrayBuf = await fileObj.arrayBuffer();
        const fileBuffer = Buffer.from(arrayBuf);

        const scanResult = await scanUploadedStudyFile(fileName, fileBuffer);
        if (!scanResult.safe) {
          return NextResponse.json(
            { error: scanResult.error, code: scanResult.code },
            { status: 400 }
          );
        }

        let extracted = "";
        if (scanResult.ext === ".docx") {
          extracted = extractTextFromDocxBuffer(fileBuffer);
        } else if (scanResult.ext === ".pdf") {
          extracted = extractReadableTextFromPdfBuffer(fileBuffer);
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

        rawText = [extracted, pastedText].filter(Boolean).join("\n\n").trim();
      } else {
        rawText = pastedText;
      }
    } else {
      const body = await req.json().catch(() => ({}));
      moduleName = String(body.moduleName ?? "").trim();
      fileName = String(body.fileName ?? fileName).trim() || fileName;
      rawText = String(body.rawText ?? "").trim();
    }

    if (moduleName.length < 2) {
      return NextResponse.json(
        { error: "Nama modul/materi minimal 2 karakter." },
        { status: 400 }
      );
    }

    if (!inlineFile && rawText.length < 15) {
      return NextResponse.json(
        {
          error:
            "Isi file atau teks materi terlalu pendek atau belum terbaca (minimal 15 karakter).",
        },
        { status: 400 }
      );
    }

    const prompt = [
      "Kamu adalah asisten belajar SUMUHUN. Analisis modul berikut dengan LENGKAP, AKURAT, dan RAPI sesuai isi materi yang diberikan pengguna.",
      "Jangan mengarang informasi di luar isi dokumen/teks.",
      "Gunakan bahasa Indonesia yang jelas, terstruktur, dan mudah dipahami (jangan terlalu singkat).",
      "Kembalikan HANYA JSON valid dengan format:",
      "{",
      '  "summary": "Review menyeluruh 4-7 kalimat yang menjelaskan alur, inti pembahasan, dan poin penting modul secara runtut",',
      '  "concepts": [',
      '    { "title": "Judul poin spesifik dari modul", "keyTakeaway": "Penjelasan detail & jelas (2-3 kalimat) sesuai isi modul" }',
      "  ],",
      '  "glossary": [',
      '    { "term": "Istilah/kata kunci dari modul", "meaning": "Arti dan penjelasan sederhana sesuai konteks modul" }',
      "  ]",
      "}",
      `Nama Modul: ${moduleName}`,
      `Nama File: ${fileName}`,
      rawText
        ? `Isi Modul:\n${rawText.slice(0, 18000)}`
        : "Baca langsung isi file yang dilampirkan.",
    ].join("\n\n");

    const aiData = await callLlmAnalysis({ prompt, inlineFile });

    if (
      aiData &&
      typeof aiData.summary === "string" &&
      aiData.summary.trim().length > 0
    ) {
      const rawConcepts = Array.isArray(aiData.concepts) ? aiData.concepts : [];
      const concepts: AnalyzedConceptPoint[] = rawConcepts
        .slice(0, 8)
        .map((c, idx) => {
          const item = (c && typeof c === "object"
            ? c
            : {}) as Record<string, unknown>;
          return {
            id: `cpt_${Date.now()}_${idx + 1}`,
            title: String(item.title || `Poin Pembahasan ${idx + 1}`).trim(),
            keyTakeaway: String(
              item.keyTakeaway || aiData.summary || ""
            ).trim(),
          };
        })
        .filter((c) => c.keyTakeaway.length > 0);

      const rawGlossary = Array.isArray(aiData.glossary) ? aiData.glossary : [];
      const glossary: GlossaryTermItem[] = rawGlossary
        .slice(0, 10)
        .map((g) => {
          const item = (g && typeof g === "object"
            ? g
            : {}) as Record<string, unknown>;
          return {
            term: String(item.term || "").trim(),
            meaning: String(item.meaning || "").trim(),
          };
        })
        .filter((g) => g.term.length > 0 && g.meaning.length > 0);

      const fallback = buildDetailedFallback(
        moduleName,
        fileName,
        rawText || moduleName
      );

      const analysis: StudyMaterialAnalysis = {
        id: `mat_${Date.now()}`,
        moduleName,
        fileName,
        summary: String(aiData.summary).trim(),
        concepts: concepts.length > 0 ? concepts : fallback.concepts,
        glossary: glossary.length > 0 ? glossary : fallback.glossary,
        createdAt: new Date().toISOString(),
      };

      return NextResponse.json({ analysis }, { status: 200 });
    }

    const analysis = buildDetailedFallback(
      moduleName,
      fileName,
      rawText || moduleName
    );
    return NextResponse.json({ analysis }, { status: 200 });
  } catch (err) {
    console.error("POST /api/study/analyze error:", err);
    return NextResponse.json(
      { error: "Gagal menganalisis materi pembelajaran." },
      { status: 500 }
    );
  }
}