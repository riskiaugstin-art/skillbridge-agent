// src/components/study/StudyQuizEngine.tsx
"use client";

import React, { useEffect, useState } from "react";
import type { StudyMaterialAnalysis } from "@/app/api/study/analyze/route";
import type {
  GeneratedQuestion,
  QuizMode,
  QuizType,
} from "@/app/api/study/quiz/route";

interface StudyQuizEngineProps {
  materials: StudyMaterialAnalysis[];
  solvedQuestionIds: string[];
  onXpEarned: (xp: number, questionId: string, isCorrect: boolean) => void;
}

export function StudyQuizEngine({
  materials,
  solvedQuestionIds,
  onXpEarned,
}: StudyQuizEngineProps) {
  const [mode, setMode] = useState<QuizMode>("focus");
  const [quizType, setQuizType] = useState<QuizType>("mini_quiz");
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [focusSelection, setFocusSelection] = useState<string>("ALL_MIXED");

  const [questions, setQuestions] = useState<GeneratedQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [essayAnswer, setEssayAnswer] = useState<string>("");

  const [isGenerating, setIsGenerating] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [lastResult, setLastResult] = useState<{
    isCorrect: boolean;
    earnedXp: number;
    feedback: string;
    fairPlayNote: string | null;
  } | null>(null);

  // Sinyal fair play ringan per soal
  const [tabSwitches, setTabSwitches] = useState(0);
  const [pastedDetected, setPastedDetected] = useState(false);
  const [questionStartMs, setQuestionStartMs] = useState<number>(Date.now());

  // Pelacak hasil untuk satu sesi latihan
  const [sessionStartMs, setSessionStartMs] = useState<number | null>(null);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [sessionEarnedXp, setSessionEarnedXp] = useState(0);
  const [completedSummary, setCompletedSummary] = useState<{
    accuracyPct: number;
    totalSeconds: number;
    earnedXp: number;
    totalQuestions: number;
  } | null>(null);

  useEffect(() => {
    if (materials.length === 0) {
      setSelectedIds([]);
      return;
    }

    if (focusSelection === "ALL_MIXED") {
      setMode("mixed");
      setSelectedIds(materials.map((m) => m.id));
      return;
    }

    if (focusSelection === "SELECTED_MIXED") {
      setMode("mixed");
      setSelectedIds((prev) => {
        const validIds = prev.filter((id) => materials.some((m) => m.id === id));
        return validIds.length > 0 ? validIds : [materials[0].id];
      });
      return;
    }

    if (materials.some((m) => m.id === focusSelection)) {
      setMode("focus");
      setSelectedIds([focusSelection]);
      return;
    }

    setFocusSelection("ALL_MIXED");
    setMode("mixed");
    setSelectedIds(materials.map((m) => m.id));
  }, [materials, focusSelection]);

  useEffect(() => {
    function handleVisibility() {
      if (document.hidden && questions.length > 0 && !lastResult) {
        setTabSwitches((prev) => prev + 1);
      }
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, [questions.length, lastResult]);

  function resetQuestionSignals() {
    setSelectedOption(null);
    setEssayAnswer("");
    setLastResult(null);
    setTabSwitches(0);
    setPastedDetected(false);
    setQuestionStartMs(Date.now());
  }

  function handleSelectMaterial(id: string) {
    if (mode === "focus") {
      setSelectedIds([id]);
    } else {
      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
    }
  }

  async function handleGenerateQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (isGenerating) return;

    setIsGenerating(true);
    setError(null);
    setQuestions([]);
    setCurrentIdx(0);
    resetQuestionSignals();
    setSessionStartMs(null);
    setAnsweredCount(0);
    setCorrectCount(0);
    setSessionEarnedXp(0);
    setCompletedSummary(null);

    try {
      const res = await fetch("/api/study/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          materials,
          selectedMaterialIds: selectedIds,
          mode,
          quizType,
          questionCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal membuat soal latihan.");
      }

      const list = Array.isArray(data.questions)
        ? (data.questions as GeneratedQuestion[])
        : [];
      setQuestions(list);
      const startedAt = Date.now();
      setSessionStartMs(startedAt);
      setQuestionStartMs(startedAt);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat buat soal."
      );
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleSubmitAnswer(e: React.FormEvent) {
    e.preventDefault();
    const currentQ = questions[currentIdx];
    if (!currentQ || isGrading || lastResult) return;

    setIsGrading(true);
    setError(null);

    const elapsedSeconds = Math.max(
      1,
      Math.round((Date.now() - questionStartMs) / 1000)
    );

    try {
      const res = await fetch("/api/study/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: currentQ,
          mode,
          selectedOptionIndex: selectedOption,
          essayAnswer,
          alreadySolvedBefore: solvedQuestionIds.includes(currentQ.id),
          tabSwitches,
          elapsedSeconds,
          pastedDetected,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menilai jawaban.");
      }

      const earnedXp = Number(data.earnedXp ?? 0) || 0;
      const isCorrect = Boolean(data.isCorrect);

      const nextAnsweredCount = answeredCount + 1;
      const nextCorrectCount = correctCount + (isCorrect ? 1 : 0);
      const nextSessionEarnedXp = sessionEarnedXp + earnedXp;

      setAnsweredCount(nextAnsweredCount);
      if (isCorrect) setCorrectCount(nextCorrectCount);
      setSessionEarnedXp(nextSessionEarnedXp);

      // Ringkasan dibuat setelah penilaian soal terakhir berhasil.
      if (currentIdx + 1 >= questions.length) {
        const finishedAt = Date.now();
        const startedAt = sessionStartMs ?? finishedAt;

        setCompletedSummary({
          accuracyPct:
            nextAnsweredCount > 0
              ? Math.round((nextCorrectCount / nextAnsweredCount) * 100)
              : 0,
          totalSeconds: Math.max(
            0,
            Math.round((finishedAt - startedAt) / 1000)
          ),
          earnedXp: nextSessionEarnedXp,
          totalQuestions: questions.length,
        });
      }

      setLastResult({
        isCorrect,
        earnedXp,
        feedback: String(data.feedback || ""),
        fairPlayNote: data.fairPlayNote ? String(data.fairPlayNote) : null,
      });

      onXpEarned(earnedXp, currentQ.id, isCorrect);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memeriksa jawaban."
      );
    } finally {
      setIsGrading(false);
    }
  }

  function handleNextQuestion() {
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((prev) => prev + 1);
      resetQuestionSignals();
    } else {
      setQuestions([]);
      setCurrentIdx(0);
      resetQuestionSignals();
    }
  }

  const activeQuestion = questions[currentIdx] || null;

  return (
    <section id="latihan-adaptif-xp-kuis" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Latihan Adaptif &amp; XP Kuis
          </h2>
          <p className="text-xs text-slate-500">
            Pilih fokus 1 modul atau campuran lintas modul, tipe soal, dan jumlah soal. XP didapat dari jawaban benar.
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
          Fair Play Aktif
        </span>
      </div>

      {materials.length === 0 ? (
        <p className="text-xs text-slate-500">
          Unggah dan analisis minimal 1 materi di panel atas terlebih dahulu untuk mulai latihan soal.
        </p>
      ) : (
        <>
          <form onSubmit={handleGenerateQuiz} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Fokus Modul Latihan
              </label>
              <select
                value={focusSelection}
                onChange={(e) => {
                  const val = e.target.value;
                  setFocusSelection(val);
                  if (val === "ALL_MIXED") {
                    setMode("mixed");
                    setSelectedIds(materials.map((m) => m.id));
                  } else if (val === "SELECTED_MIXED") {
                    setMode("mixed");
                    setSelectedIds((prev) =>
                      prev.filter((id) => materials.some((m) => m.id === id))
                    );
                  } else {
                    setMode("focus");
                    setSelectedIds([val]);
                  }
                }}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0B5DAB] focus:outline-none"
              >
                <option value="ALL_MIXED">
                  Campuran Semua Modul (Lintas Materi)
                </option>
                <option value="SELECTED_MIXED">
                  Campuran Modul Terpilih
                </option>
                {materials.map((mat) => (
                  <option key={mat.id} value={mat.id}>
                    Fokus Modul: {mat.moduleName}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setFocusSelection(materials[0]?.id ?? "ALL_MIXED");
                  setMode("focus");
                  if (materials[0]) setSelectedIds([materials[0].id]);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  mode === "focus"
                    ? "bg-[#0B5DAB] text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                Fokus 1 Modul
              </button>
              <button
                type="button"
                onClick={() => {
                  setFocusSelection("ALL_MIXED");
                  setMode("mixed");
                  setSelectedIds(materials.map((m) => m.id));
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  mode === "mixed"
                    ? "bg-[#FF7A18] text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                Campuran (+20% XP)
              </button>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                Pilih Modul ({mode === "focus" ? "1 modul" : "bisa lebih dari 1"}):
              </span>
              <div className="flex flex-wrap gap-2">
                {materials.map((mat) => {
                  const checked = selectedIds.includes(mat.id);
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      onClick={() => handleSelectMaterial(mat.id)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        checked
                          ? "border-[#0B5DAB] bg-[#0B5DAB]/10 text-[#0B5DAB]"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {checked ? "✓ " : ""}
                      {mat.moduleName}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tipe Soal
                </label>
                <select
                  value={quizType}
                  onChange={(e) => setQuizType(e.target.value as QuizType)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0B5DAB] focus:outline-none"
                >
                  <option value="mini_quiz">Mini Kuis (PG + Esai Singkat)</option>
                  <option value="mcq">Pilihan Ganda (+10 XP / benar)</option>
                  <option value="essay">Esai Singkat (+15 XP / benar)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Jumlah Soal (1 - 12)
                </label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={questionCount}
                  onChange={(e) =>
                    setQuestionCount(
                      Math.max(1, Math.min(12, Number(e.target.value) || 1))
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0B5DAB] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isGenerating || selectedIds.length === 0}
                className="rounded-xl bg-[#0B5DAB] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#094d8f] disabled:opacity-50"
              >
                {isGenerating ? "Menyiapkan Soal..." : "Mulai Latihan Soal"}
              </button>
            </div>
          </form>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
            >
              {error}
            </div>
          )}

          {activeQuestion && (
            <div className="mt-5 rounded-2xl border border-[#0B5DAB]/20 bg-slate-50/80 p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0B5DAB]">
                  Soal {currentIdx + 1} dari {questions.length} •{" "}
                  {activeQuestion.moduleName}
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-700 border border-slate-200">
                  {activeQuestion.type === "mcq" ? "Pilihan Ganda" : "Esai"}
                </span>
              </div>

              <p className="text-sm font-semibold text-slate-900">
                {activeQuestion.question}
              </p>

              <form onSubmit={handleSubmitAnswer} className="mt-4 space-y-3">
                {activeQuestion.type === "mcq" && activeQuestion.options ? (
                  <div className="space-y-2">
                    {activeQuestion.options.map((opt, idx) => (
                      <label
                        key={`${activeQuestion.id}-opt-${idx}`}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-xs transition ${
                          selectedOption === idx
                            ? "border-[#0B5DAB] bg-[#0B5DAB]/10 font-semibold text-slate-900"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`mcq_${activeQuestion.id}`}
                          checked={selectedOption === idx}
                          onChange={() => setSelectedOption(idx)}
                          disabled={Boolean(lastResult)}
                          className="h-4 w-4 text-[#0B5DAB]"
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <textarea
                    rows={3}
                    value={essayAnswer}
                    onChange={(e) => setEssayAnswer(e.target.value)}
                    onPaste={() => setPastedDetected(true)}
                    disabled={Boolean(lastResult)}
                    placeholder="Tuliskan penjelasanmu dengan bahasamu sendiri..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0B5DAB] focus:outline-none"
                  />
                )}

                {!lastResult ? (
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={
                        isGrading ||
                        (activeQuestion.type === "mcq"
                          ? selectedOption === null
                          : essayAnswer.trim().length < 10)
                      }
                      className="rounded-xl bg-[#0B5DAB] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#094d8f] disabled:opacity-50"
                    >
                      {isGrading ? "Menilai..." : "Kirim Jawaban"}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5 pt-1">
                    <div
                      className={`rounded-xl border p-3 text-xs ${
                        lastResult.isCorrect
                          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                          : "border-amber-200 bg-amber-50 text-amber-900"
                      }`}
                    >
                      <p className="font-bold">
                        {lastResult.isCorrect
                          ? `Benar! +${lastResult.earnedXp} XP`
                          : "Belum Tepat (+0 XP)"}
                      </p>
                      <p className="mt-1">{lastResult.feedback}</p>
                      {lastResult.fairPlayNote && (
                        <p className="mt-1.5 font-medium text-slate-700">
                          Catatan Fair Play: {lastResult.fairPlayNote}
                        </p>
                      )}
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleNextQuestion}
                        className="rounded-xl bg-[#0B5DAB] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#094d8f]"
                      >
                        {currentIdx + 1 < questions.length
                          ? "Soal Berikutnya"
                          : "Selesaikan Sesi"}
                      </button>
                    </div>
                  </div>
                )}
              </form>
            </div>
          )}

          {completedSummary && (
            <div
              role="status"
              className="relative mt-5 overflow-hidden rounded-2xl border border-[#0B5DAB]/30 bg-gradient-to-r from-[#0B5DAB]/10 via-sky-50 to-[#FF7A18]/10 p-5 shadow-sm"
            >
              {/* Efek gelombang indikator selesai */}
              <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 animate-ping rounded-full bg-[#0B5DAB]/15" />
              <div className="pointer-events-none absolute -left-4 bottom-0 h-16 w-16 animate-pulse rounded-full bg-[#FF7A18]/15" />

              <div className="relative z-10">
                <div className="flex items-center gap-2">
                  <span className="inline-block h-2.5 w-2.5 animate-ping rounded-full bg-emerald-500" />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#0B5DAB]">
                    Sesi Soal Selesai
                  </span>
                </div>

                <h3 className="mt-1 text-base font-extrabold text-slate-900">
                  Ringkasan Hasil Latihan
                </h3>

                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl border border-white/80 bg-white/90 p-3">
                    <span className="block text-[11px] font-semibold text-slate-500">
                      Akurasi
                    </span>
                    <span className="text-base font-black text-emerald-700">
                      {completedSummary.accuracyPct}%
                    </span>
                  </div>

                  <div className="rounded-xl border border-white/80 bg-white/90 p-3">
                    <span className="block text-[11px] font-semibold text-slate-500">
                      Total Waktu Pengerjaan
                    </span>
                    <span className="text-base font-black text-slate-900">
                      {completedSummary.totalSeconds} detik
                    </span>
                  </div>

                  <div className="rounded-xl border border-white/80 bg-white/90 p-3">
                    <span className="block text-[11px] font-semibold text-slate-500">
                      XP Didapat
                    </span>
                    <span className="text-base font-black text-[#FF7A18]">
                      +{completedSummary.earnedXp} XP
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}