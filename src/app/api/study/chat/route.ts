
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import type { StudyMaterialAnalysis } from "@/app/api/study/analyze/route";
import { runMultiProviderAnalysis } from "@/lib/ai/multi-provider-analyzer";

function wantsPracticeQuiz(text: string): boolean {
  return /\b(latihan|kuis|quiz|soal|tes|uji\s*kemampuan|latian)\b/i.test(
    text
  );
}

/**
 * Mengirim pertanyaan melalui sistem Multi-Provider AI.
 * Urutan provider: Gemini -> Groq -> OpenRouter.
 */
async function askAiWithApiKey(prompt: string): Promise<string | null> {
  try {
    const aiResult = await runMultiProviderAnalysis({
      prompt,
    });

    if (!aiResult?.rawText?.trim()) {
      console.error("Seluruh provider AI gagal memberikan respons chat.");
      return null;
    }

    console.info(`Chat AI menggunakan provider: ${aiResult.provider}`);

    return aiResult.rawText.trim();
  } catch (error) {
    console.error("Multi-provider chat error:", error);
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const sessionUserId = await getSessionUserId();

    if (!sessionUserId) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const message = String(body.message ?? "").trim();
    const material = body.material as StudyMaterialAnalysis | undefined;

    if (!message) {
      return NextResponse.json(
        { error: "Pesan tidak boleh kosong." },
        { status: 400 }
      );
    }

    const redirectToQuiz = wantsPracticeQuiz(message);

    if (redirectToQuiz) {
      return NextResponse.json({
        reply: `Siap! Untuk menguji pemahaman modul "${material?.moduleName || "ini"}", silakan lanjut ke menu **"Latihan Adaptif & XP Kuis"** di bawah agar kamu bisa memilih fokus modul, tipe soal, dan mengumpulkan XP.`,
        redirectToQuiz: true,
      });
    }

    const materialContext = material
      ? [
          `Modul: ${material.moduleName}`,
          `Ringkasan: ${material.summary}`,
          `Poin: ${material.concepts
            .map((c) => `${c.title}: ${c.keyTakeaway}`)
            .join(" | ")}`,
          `Istilah: ${(material.glossary || [])
            .map((g) => `${g.term} (${g.meaning})`)
            .join(" | ")}`,
        ].join("\n")
      : "";

    const prompt = [
      "Kamu adalah asisten belajar SUMUHUN.",
      "Jawab pertanyaan pengguna berdasarkan materi modul yang diberikan.",
      "Gunakan bahasa Indonesia yang sederhana, akurat, dan mudah dipahami.",
      "Utamakan informasi dari materi modul.",
      "Jangan mengarang informasi yang tidak didukung materi.",
      "Jika jawaban tidak tersedia dalam materi, sampaikan dengan jujur.",
      materialContext,
      `Pertanyaan pengguna: ${message}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const aiReply = await askAiWithApiKey(prompt);

    if (!aiReply) {
      return NextResponse.json(
        {
          reply:
            "Maaf, seluruh provider AI sedang gagal atau belum dikonfigurasi. Periksa API key Gemini, Groq, dan OpenRouter, konfigurasi model, koneksi server, serta kuota API, kemudian coba kembali.",
          redirectToQuiz: false,
          code: "AI_CHAT_FAILED",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      reply: aiReply,
      redirectToQuiz: false,
    });
  } catch (err) {
    console.error("POST /api/study/chat error:", err);

    return NextResponse.json(
      { error: "Gagal memproses percakapan AI." },
      { status: 500 }
    );
  }
}
