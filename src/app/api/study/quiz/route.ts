// src/app/api/study/quiz/route.ts
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import type { StudyMaterialAnalysis } from "@/app/api/study/analyze/route";

export type QuizType = "mcq" | "essay" | "mini_quiz";
export type QuizMode = "focus" | "mixed";

export type GeneratedQuestion = {
  id: string;
  type: "mcq" | "essay";
  moduleName: string;
  conceptTitle: string;
  question: string;
  options?: string[];
  correctOptionIndex?: number;
  keyPoints: string[];
  explanation: string;
};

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

async function callLlmJson(prompt: string): Promise<Record<string, unknown> | null> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.35,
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
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.35,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Kamu adalah penyusun & validator soal latihan SUMUHUN. Selalu kembalikan JSON valid tanpa markdown.",
          },
          { role: "user", content: prompt },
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

function buildSafeFallbackQuestions(
  selectedMaterials: StudyMaterialAnalysis[],
  quizType: QuizType,
  questionCount: number
): GeneratedQuestion[] {
  const pool = selectedMaterials.flatMap((m) => {
    const glossaryHint = (m.glossary || [])
      .slice(0, 2)
      .map((g) => `${g.term}: ${g.meaning}`)
      .join("; ");
    if (m.concepts && m.concepts.length > 0) {
      return m.concepts.map((c) => ({
        moduleName: m.moduleName,
        conceptTitle: c.title,
        keyTakeaway: c.keyTakeaway,
        glossaryHint,
      }));
    }
    return [
      {
        moduleName: m.moduleName,
        conceptTitle: m.moduleName,
        keyTakeaway: m.summary,
        glossaryHint,
      },
    ];
  });

  const items: GeneratedQuestion[] = [];
  for (let i = 0; i < questionCount; i++) {
    const src = pool[i % pool.length];
    const effectiveType: "mcq" | "essay" =
      quizType === "essay"
        ? "essay"
        : quizType === "mcq"
        ? "mcq"
        : i % 2 === 0
        ? "mcq"
        : "essay";

    const keyWords = src.keyTakeaway
      .split(/\W+/)
      .filter((w) => w.length >= 4)
      .slice(0, 5);

    if (effectiveType === "mcq") {
      const correct = src.keyTakeaway.slice(0, 140);
      const opts = [
        correct,
        "Tidak berkaitan dengan isi maupun tujuan utama modul ini.",
        "Mengubah aturan inti materi tanpa dasar konsep pada modul.",
        "Hanya berlaku jika mengabaikan seluruh poin pembahasan.",
      ];
      const shift = i % 4;
      const rotated = [...opts.slice(shift), ...opts.slice(0, shift)];
      const correctIdx = rotated.indexOf(correct);

      items.push({
        id: `q_${Date.now()}_${i + 1}`,
        type: "mcq",
        moduleName: src.moduleName,
        conceptTitle: src.conceptTitle,
        question: `[${src.moduleName}] Manakah penjelasan yang paling sesuai dengan "${src.conceptTitle}"?`,
        options: rotated,
        correctOptionIndex: correctIdx >= 0 ? correctIdx : 0,
        keyPoints: keyWords,
        explanation: src.keyTakeaway,
      });
    } else {
      items.push({
        id: `q_${Date.now()}_${i + 1}`,
        type: "essay",
        moduleName: src.moduleName,
        conceptTitle: src.conceptTitle,
        question: `[${src.moduleName}] Jelaskan secara singkat dengan bahasamu sendiri mengenai "${src.conceptTitle}".`,
        keyPoints: keyWords,
        explanation: src.keyTakeaway,
      });
    }
  }
  return items;
}

async function validateQuestionsWithAi(
  questions: GeneratedQuestion[],
  contextText: string
): Promise<GeneratedQuestion[]> {
  const prompt = [
    "Periksa dan perbaiki daftar soal berikut agar 100% akurat, jelas, tidak ngaco, dan sesuai dengan materi modul.",
    "Jika ada opsi pilihan ganda yang membingungkan atau kunci jawaban tidak pas, perbaiki langsung.",
    "Kembalikan JSON valid dengan format:",
    '{"questions":[{"index":0,"valid":true,"question":"...","options":["..."],"correctOptionIndex":0,"keyPoints":["..."],"explanation":"..."}]}',
    `Materi Acuan:\n${contextText.slice(0, 5000)}`,
    `Soal:\n${JSON.stringify(questions)}`,
  ].join("\n\n");

  const validated = await callLlmJson(prompt);
  if (!validated || !Array.isArray(validated.questions)) {
    return questions;
  }

  const mapByIdx = new Map<number, Record<string, unknown>>();
  for (const row of validated.questions) {
    if (row && typeof row === "object") {
      const r = row as Record<string, unknown>;
      if (typeof r.index === "number") {
        mapByIdx.set(r.index, r);
      }
    }
  }

  return questions.map((q, idx) => {
    const fix = mapByIdx.get(idx);
    if (!fix || fix.valid === false) return q;

    const fixedQuestion =
      typeof fix.question === "string" && fix.question.trim().length >= 8
        ? fix.question.trim()
        : q.question;

    const fixedExplanation =
      typeof fix.explanation === "string" && fix.explanation.trim().length >= 6
        ? fix.explanation.trim()
        : q.explanation;

    const fixedKeyPoints = Array.isArray(fix.keyPoints)
      ? fix.keyPoints.map((k) => String(k).trim()).filter(Boolean).slice(0, 6)
      : q.keyPoints;

    if (q.type === "mcq") {
      const fixedOpts =
        Array.isArray(fix.options) && fix.options.length >= 2
          ? fix.options.slice(0, 4).map((o) => String(o).trim())
          : q.options;

      const fixedIdx =
        fixedOpts &&
        typeof fix.correctOptionIndex === "number" &&
        fix.correctOptionIndex >= 0 &&
        fix.correctOptionIndex < fixedOpts.length
          ? fix.correctOptionIndex
          : q.correctOptionIndex ?? 0;

      return {
        ...q,
        question: fixedQuestion,
        options: fixedOpts,
        correctOptionIndex: fixedIdx,
        keyPoints: fixedKeyPoints.length > 0 ? fixedKeyPoints : q.keyPoints,
        explanation: fixedExplanation,
      };
    }

    return {
      ...q,
      question: fixedQuestion,
      keyPoints: fixedKeyPoints.length > 0 ? fixedKeyPoints : q.keyPoints,
      explanation: fixedExplanation,
    };
  });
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

    const body = await req.json().catch(() => ({}));
    const materials = Array.isArray(body.materials)
      ? (body.materials as StudyMaterialAnalysis[])
      : [];
    const selectedIds = Array.isArray(body.selectedMaterialIds)
      ? body.selectedMaterialIds.map((id: unknown) => String(id))
      : [];
    const mode: QuizMode = body.mode === "mixed" ? "mixed" : "focus";
    const quizType: QuizType =
      body.quizType === "essay" || body.quizType === "mini_quiz"
        ? body.quizType
        : "mcq";
    const rawCount = Number(body.questionCount ?? 5);
    const questionCount = Number.isFinite(rawCount)
      ? Math.max(1, Math.min(12, Math.round(rawCount)))
      : 5;

    const chosenMaterials =
      selectedIds.length > 0
        ? materials.filter((m) => selectedIds.includes(m.id))
        : materials;

    if (chosenMaterials.length === 0) {
      return NextResponse.json(
        {
          error:
            "Pilih minimal 1 materi hasil analisis terlebih dahulu sebelum membuat soal.",
        },
        { status: 400 }
      );
    }

    const contextText = chosenMaterials
      .map((m) => {
        const terms = (m.glossary || [])
          .map((g) => `${g.term} (${g.meaning})`)
          .join(", ");
        const pts = (m.concepts || [])
          .map((c) => `- ${c.title}: ${c.keyTakeaway}`)
          .join("\n");
        return [
          `Modul: ${m.moduleName}`,
          `Review: ${m.summary}`,
          pts ? `Poin:\n${pts}` : "",
          terms ? `Istilah: ${terms}` : "",
        ]
          .filter(Boolean)
          .join("\n");
      })
      .join("\n\n");

    const genPrompt = [
      `Buatkan ${questionCount} soal latihan berkualitas tinggi dalam Bahasa Indonesia berdasarkan materi berikut.`,
      `Mode: ${mode === "mixed" ? "CAMPURAN lintas modul/poin" : "FOKUS pada modul terpilih"}.`,
      `Tipe soal: ${quizType} (mcq = pilihan ganda 4 opsi jelas, essay = esai singkat pemahaman, mini_quiz = kombinasi mcq dan essay).`,
      "Pastikan pertanyaan relevan dengan materi, opsi pengecoh masuk akal, dan penjelasan mudah dipahami.",
      "Kembalikan HANYA JSON valid dengan format:",
      '{"questions":[{"type":"mcq","moduleName":"...","conceptTitle":"...","question":"...","options":["A","B","C","D"],"correctOptionIndex":0,"keyPoints":["..."],"explanation":"..."}]}',
      contextText.slice(0, 7500),
    ].join("\n\n");

    const aiOut = await callLlmJson(genPrompt);
    let questions: GeneratedQuestion[];

    if (aiOut && Array.isArray(aiOut.questions) && aiOut.questions.length > 0) {
      questions = aiOut.questions.slice(0, questionCount).map((rawQ, idx) => {
        const q = (rawQ && typeof rawQ === "object"
          ? rawQ
          : {}) as Record<string, unknown>;
        const resolvedType: "mcq" | "essay" =
          q.type === "essay" ? "essay" : "mcq";
        const fallbackMod =
          chosenMaterials[idx % chosenMaterials.length]?.moduleName || "Materi";
        const opts =
          resolvedType === "mcq" && Array.isArray(q.options) && q.options.length >= 2
            ? q.options.slice(0, 4).map((o) => String(o).trim())
            : undefined;

        return {
          id: `q_${Date.now()}_${idx + 1}`,
          type: resolvedType,
          moduleName: String(q.moduleName || fallbackMod).trim(),
          conceptTitle: String(q.conceptTitle || "Konsep Utama").trim(),
          question: String(q.question || `Pertanyaan ${idx + 1}`).trim(),
          ...(opts ? { options: opts } : {}),
          ...(opts
            ? {
                correctOptionIndex:
                  typeof q.correctOptionIndex === "number" &&
                  q.correctOptionIndex >= 0 &&
                  q.correctOptionIndex < opts.length
                    ? q.correctOptionIndex
                    : 0,
              }
            : {}),
          keyPoints: Array.isArray(q.keyPoints)
            ? q.keyPoints.map((k) => String(k).trim()).filter(Boolean).slice(0, 6)
            : [],
          explanation: String(
            q.explanation || "Perhatikan kembali poin utama pada review modul."
          ).trim(),
        };
      });
    } else {
      questions = buildSafeFallbackQuestions(
        chosenMaterials,
        quizType,
        questionCount
      );
    }

    // Validasi AI tambahan agar soal tetap rapi dan relevan
    const validatedQuestions = await validateQuestionsWithAi(
      questions,
      contextText
    );

    return NextResponse.json({ questions: validatedQuestions }, { status: 200 });
  } catch (err) {
    console.error("POST /api/study/quiz error:", err);
    return NextResponse.json(
      { error: "Gagal membuat paket soal latihan." },
      { status: 500 }
    );
  }
}