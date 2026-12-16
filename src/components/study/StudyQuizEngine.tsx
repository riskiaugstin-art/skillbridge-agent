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

  useEffect(() => {
    if (materials.length > 0 && selectedIds.length === 0) {
      setSelectedIds([materials[0].id]);
    }
  }, [materials, selectedIds.length]);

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
      setQuestionStartMs(Date.now());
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
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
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
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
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
        </>
      )}
    </section>
  );
}