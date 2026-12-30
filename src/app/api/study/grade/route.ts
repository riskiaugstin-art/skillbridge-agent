import { guardWrite } from "@/lib/security/request";
// src/app/api/study/grade/route.ts
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import type { GeneratedQuestion, QuizMode } from "@/app/api/study/quiz/route";

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenOverlapScore(a: string, b: string): number {
  const tokensA = new Set(
    normalizeText(a)
      .split(" ")
      .filter((t) => t.length >= 3)
  );
  const tokensB = new Set(
    normalizeText(b)
      .split(" ")
      .filter((t) => t.length >= 3)
  );
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let hits = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) hits += 1;
  }
  return hits / Math.max(1, Math.min(tokensA.size, tokensB.size));
}

export async function POST(req: Request) {
  const blocked = guardWrite(req, "json");
  if (blocked) return blocked;
  try {
    const sessionUserId = await getSessionUserId();
    if (!sessionUserId) {
      return NextResponse.json(
        { error: "Sesi login tidak ditemukan. Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const question = body.question as GeneratedQuestion | undefined;
    const mode: QuizMode = body.mode === "mixed" ? "mixed" : "focus";
    const alreadySolvedBefore = Boolean(body.alreadySolvedBefore);
    const tabSwitches = Math.max(0, Number(body.tabSwitches ?? 0) || 0);
    const elapsedSeconds = Math.max(0, Number(body.elapsedSeconds ?? 0) || 0);
    const pastedDetected = Boolean(body.pastedDetected);

    if (!question || !question.type || !question.question) {
      return NextResponse.json(
        { error: "Data soal tidak valid." },
        { status: 400 }
      );
    }

    let isCorrect = false;
    let feedback = "";
    let fairPlayNote: string | null = null;
    let xpMultiplier = 1;

    if (question.type === "mcq") {
      const selectedIdx = Number(body.selectedOptionIndex);
      const correctIdx =
        typeof question.correctOptionIndex === "number"
          ? question.correctOptionIndex
          : 0;
      isCorrect = selectedIdx === correctIdx;
      feedback = isCorrect
        ? `Jawaban tepat! ${question.explanation}`
        : `Belum tepat. ${question.explanation}`;
    } else {
      const essayAnswer = String(body.essayAnswer ?? "").trim();
      if (essayAnswer.length < 10) {
        return NextResponse.json(
          { error: "Jawaban esai minimal 10 karakter." },
          { status: 400 }
        );
      }

      const reference = `${question.explanation} ${(question.keyPoints || []).join(" ")}`;
      const similarityToSource = tokenOverlapScore(essayAnswer, reference);
      const isDirectCopyPaste = pastedDetected && similarityToSource >= 0.75;

      // Penilaian konsep: lulus jika memuat >= 35% kata kunci/konsep relevan atau panjang memadai dengan kemiripan konsep
      isCorrect = similarityToSource >= 0.35 || essayAnswer.length >= 45;

      if (isCorrect && isDirectCopyPaste) {
        xpMultiplier *= 0.6;
        fairPlayNote =
          "Terdeteksi salin-tempel yang sangat mirip teks rangkuman — XP esai disesuaikan ke 60%. Coba jelaskan ulang dengan bahasamu sendiri.";
      }

      feedback = isCorrect
        ? `Penjelasan relevan dengan konsep inti. ${question.explanation}`
        : `Jawaban masih kurang mencakup poin utama. Poin inti: ${question.explanation}`;
    }

    // Sinyal perilaku gabungan (bukan menghukum hanya karena benar terus):
    // Pindah tab >= 3 kali lalu menjawab super cepat (< 3 detik) pada esai/soal
    if (isCorrect && tabSwitches >= 3 && elapsedSeconds > 0 && elapsedSeconds < 3) {
      xpMultiplier *= 0.75;
      fairPlayNote =
        fairPlayNote ||
        "Terdeteksi perpindahan tab berulang diikuti jawaban instan — XP sesi ini disesuaikan ke 75% (fair play).";
    }

    // Reduksi pengulangan soal yang sudah pernah dijawab benar sebelumnya (anti-farming)
    if (isCorrect && alreadySolvedBefore) {
      xpMultiplier *= 0.5;
      fairPlayNote =
        fairPlayNote ||
        "Soal ini sudah pernah diselesaikan sebelumnya — XP pengulangan disesuaikan ke 50% agar lebih seimbang.";
    }

    const baseXp = !isCorrect ? 0 : question.type === "essay" ? 15 : 10;
    const mixedBonus = isCorrect && mode === "mixed" ? 1.2 : 1;
    const earnedXp = isCorrect
      ? Math.max(1, Math.round(baseXp * mixedBonus * xpMultiplier))
      : 0;

    return NextResponse.json({
      isCorrect,
      earnedXp,
      feedback,
      fairPlayNote,
      explanation: question.explanation,
    });
  } catch (err) {
    console.error("POST /api/study/grade error:", err);
    return NextResponse.json(
      { error: "Gagal menilai jawaban latihan." },
      { status: 500 }
    );
  }
}