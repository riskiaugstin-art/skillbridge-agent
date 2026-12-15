// src/components/agent/SumuhunDashboard.tsx
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export type PendingGateItem = {
  id: string;
  agentRunId: string;
  actionType: string;
  impactSummary: string;
  proposedWeeklyHours?: number;
  createdAt?: string;
};

export type RecentRunItem = {
  id: string;
  goalPrompt: string;
  status: string;
  summary: string;
  createdAt: string;
};

type AgentRunResponse = {
  agentRunId: string;
  approvalGateId: string | null;
  status:
    | "RUNNING"
    | "WAITING_FOR_APPROVAL"
    | "COMPLETED"
    | "FAILED"
    | "CANCELED";
  summary: string;
};

type DecisionResponse = {
  status: "APPROVED" | "REJECTED";
  weeklyHoursTarget?: number;
};

interface SumuhunDashboardProps {
  userId?: string;
  userName?: string;
  userEmail?: string;
  isLoggedIn?: boolean;
  roadmapId?: string;
  initialWeeklyHours?: number;
  roadmapTitle?: string;
  targetRole?: string;
  initialRunsUsed?: number;
  maxRunsPerPeriod?: number;
  initialPendingGates?: PendingGateItem[];
  initialRecentRuns?: RecentRunItem[];
}

export function SumuhunDashboard({
  userName = "Pengguna SUMUHUN",
  userEmail = "",
  isLoggedIn = true,
  roadmapId,
  initialWeeklyHours = 10,
  roadmapTitle = "Roadmap Belajar SUMUHUN",
  targetRole = "Full-Stack Developer",
  initialRunsUsed = 0,
  maxRunsPerPeriod = 20,
  initialPendingGates = [],
  initialRecentRuns = [],
}: SumuhunDashboardProps) {
  const router = useRouter();

  const [activeTitle, setActiveTitle] = useState(roadmapTitle);
  const [activeRole, setActiveRole] = useState(targetRole);
  const [currentWeeklyHours, setCurrentWeeklyHours] =
    useState(initialWeeklyHours);
  const [runsUsed, setRunsUsed] = useState(initialRunsUsed);
  const [pendingGates, setPendingGates] =
    useState<PendingGateItem[]>(initialPendingGates);
  const [recentRuns, setRecentRuns] =
    useState<RecentRunItem[]>(initialRecentRuns);

  const [isEditingRoadmap, setIsEditingRoadmap] = useState(false);
  const [draftTitle, setDraftTitle] = useState(roadmapTitle);
  const [draftRole, setDraftRole] = useState(targetRole);
  const [isSavingRoadmap, setIsSavingRoadmap] = useState(false);
  const [roadmapNotice, setRoadmapNotice] = useState<string | null>(null);

  useEffect(() => {
    setActiveTitle(roadmapTitle);
    if (!isEditingRoadmap) {
      setDraftTitle(roadmapTitle);
    }
  }, [roadmapTitle, isEditingRoadmap]);

  useEffect(() => {
    setActiveRole(targetRole);
    if (!isEditingRoadmap) {
      setDraftRole(targetRole);
    }
  }, [targetRole, isEditingRoadmap]);

  useEffect(() => {
    setCurrentWeeklyHours(initialWeeklyHours);
  }, [initialWeeklyHours]);

  useEffect(() => {
    setRunsUsed(initialRunsUsed);
  }, [initialRunsUsed]);

  useEffect(() => {
    setPendingGates(initialPendingGates);
  }, [initialPendingGates]);

  useEffect(() => {
    setRecentRuns(initialRecentRuns);
  }, [initialRecentRuns]);

  const [goalPrompt, setGoalPrompt] = useState(
    "Tolong ubah target jam belajar mingguan saya menjadi 12 jam per minggu"
  );
  const [isRunning, setIsRunning] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [decidingGateId, setDecidingGateId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<AgentRunResponse | null>(null);
  const [decisionNotice, setDecisionNotice] = useState<{
    status: "APPROVED" | "REJECTED";
    weeklyHoursTarget?: number;
  } | null>(null);

  const promptPresets = [
    {
      label: "Set 12 Jam/Minggu",
      text: "Tolong ubah target jam belajar mingguan saya menjadi 12 jam per minggu",
    },
    {
      label: "Set 8 Jam/Minggu",
      text: "Sesuaikan target jam belajar mingguan saya menjadi 8 jam per minggu karena jadwal kerja padat",
    },
    {
      label: "Set 15 Jam/Minggu",
      text: "Tingkatkan target jam belajar mingguan saya menjadi 15 jam per minggu",
    },
  ];

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/auth?mode=login");
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  }

  async function handleSaveRoadmap(e: React.FormEvent) {
    e.preventDefault();
    if (isSavingRoadmap) return;

    setIsSavingRoadmap(true);
    setError(null);
    setRoadmapNotice(null);

    try {
      const response = await fetch("/api/roadmap", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(roadmapId ? { roadmapId } : {}),
          title: draftTitle.trim(),
          targetRole: draftRole.trim(),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Gagal menyimpan perubahan roadmap.");
      }

      setActiveTitle(data.title || draftTitle.trim());
      setActiveRole(data.targetRole || draftRole.trim());
      setIsEditingRoadmap(false);
      setRoadmapNotice("Roadmap aktif berhasil diperbarui.");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memperbarui roadmap."
      );
    } finally {
      setIsSavingRoadmap(false);
    }
  }

  async function handleRunAgent(e: React.FormEvent) {
    e.preventDefault();
    if (!goalPrompt.trim() || isRunning) return;

    setIsRunning(true);
    setError(null);
    setDecisionNotice(null);
    setRoadmapNotice(null);
    const submittedPrompt = goalPrompt.trim();

    try {
      const response = await fetch("/api/agent/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(roadmapId ? { roadmapId } : {}),
          goalPrompt: submittedPrompt,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Gagal menjalankan SUMUHUN Orchestrator.");
      }

      const normalized: AgentRunResponse = {
        agentRunId:
          typeof data.agentRunId === "string" && data.agentRunId.trim()
            ? data.agentRunId.trim()
            : `run_${Date.now()}`,
        approvalGateId:
          typeof data.approvalGateId === "string" && data.approvalGateId.trim()
            ? data.approvalGateId.trim()
            : null,
        status: data.status || "COMPLETED",
        summary:
          typeof data.summary === "string" && data.summary.trim()
            ? data.summary.trim()
            : "Eksekusi agen selesai diproses.",
      };

      setRunResult(normalized);
      setRunsUsed((prev) => prev + 1);

      setRecentRuns((prev) => [
        {
          id: normalized.agentRunId,
          goalPrompt: submittedPrompt,
          status: normalized.status,
          summary: normalized.summary,
          createdAt: new Date().toISOString(),
        },
        ...prev.slice(0, 4),
      ]);

      if (
        normalized.status === "WAITING_FOR_APPROVAL" &&
        normalized.approvalGateId
      ) {
        setPendingGates((prev) => {
          if (prev.some((g) => g.id === normalized.approvalGateId)) return prev;
          return [
            {
              id: normalized.approvalGateId!,
              agentRunId: normalized.agentRunId,
              actionType: "COMMIT_SCHEDULE",
              impactSummary: normalized.summary,
              createdAt: new Date().toISOString(),
            },
            ...prev,
          ];
        });
      }

      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan pada agen."
      );
    } finally {
      setIsRunning(false);
    }
  }

  async function handleDecision(
    gateId: string,
    decision: "APPROVED" | "REJECTED"
  ) {
    if (!gateId || decidingGateId) return;

    setDecidingGateId(gateId);
    setError(null);

    try {
      const response = await fetch(`/api/agent/approvals/${gateId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Gagal memproses keputusan.");
      }

      const resolved = data as DecisionResponse;
      const targetGate = pendingGates.find((g) => g.id === gateId);

      setDecisionNotice({
        status: resolved.status,
        weeklyHoursTarget: resolved.weeklyHoursTarget,
      });

      if (
        resolved.status === "APPROVED" &&
        typeof resolved.weeklyHoursTarget === "number"
      ) {
        setCurrentWeeklyHours(resolved.weeklyHoursTarget);
      }

      setPendingGates((prev) => prev.filter((g) => g.id !== gateId));

      const nextRunStatus =
        resolved.status === "APPROVED" ? "COMPLETED" : "CANCELED";

      if (targetGate) {
        setRecentRuns((prev) =>
          prev.map((item) =>
            item.id === targetGate.agentRunId
              ? { ...item, status: nextRunStatus }
              : item
          )
        );
      }

      if (runResult?.approvalGateId === gateId) {
        setRunResult((prev) =>
          prev ? { ...prev, status: nextRunStatus } : null
        );
      }

      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan keputusan."
      );
    } finally {
      setDecidingGateId(null);
    }
  }

  const quotaPercentage = Math.min(
    100,
    Math.round((runsUsed / Math.max(1, maxRunsPerPeriod)) * 100)
  );
  const initials = (userName || "S")
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-6 py-4 shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
              <svg
                className="h-8 w-8"
                viewBox="0 0 100 100"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M10 50 C25 25, 45 35, 48 40 C45 20, 20 18, 15 18"
                  stroke="#0B5DAB"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path
                  d="M90 50 C75 25, 55 35, 52 40 C55 20, 80 18, 85 18"
                  stroke="#0B5DAB"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path d="M42 35 L58 35 L55 58 L50 65 L45 58 Z" fill="#FF7A18" />
              </svg>
            </div>
            <div>
              <span className="text-xl font-black tracking-wider text-[#0B5DAB]">
                SUMUHUN
              </span>
              <span className="ml-1.5 rounded bg-[#FF7A18]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#FF7A18]">
                AGENT
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3 text-sm">
            <div className="hidden text-right sm:flex sm:flex-col">
              <span className="font-semibold text-slate-900">{userName}</span>
              {userEmail && (
                <span className="text-xs text-slate-500">{userEmail}</span>
              )}
            </div>

            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0B5DAB] text-sm font-bold text-white">
              {initials}
            </div>

            {isLoggedIn ? (
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-rose-300 hover:text-rose-700 disabled:opacity-50"
              >
                {isLoggingOut ? "Keluar..." : "Logout"}
              </button>
            ) : (
              <Link
                href="/auth?mode=login"
                className="rounded-xl border border-[#0B5DAB]/30 bg-[#0B5DAB]/5 px-3 py-1.5 text-xs font-bold text-[#0B5DAB] transition hover:bg-[#0B5DAB]/10"
              >
                Login Akun
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <section className="mb-8 overflow-hidden rounded-2xl border border-[#0B5DAB]/15 bg-gradient-to-r from-[#0B5DAB]/5 via-white to-white p-6 shadow-sm">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B5DAB]/10 px-3 py-1 text-xs font-semibold text-[#0B5DAB]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0B5DAB]" />
                  Roadmap Aktif
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDraftTitle(activeTitle);
                    setDraftRole(activeRole);
                    setIsEditingRoadmap((prev) => !prev);
                    setRoadmapNotice(null);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-[#0B5DAB] hover:text-[#0B5DAB]"
                >
                  {isEditingRoadmap ? "Tutup Edit" : "Edit Roadmap"}
                </button>
              </div>

              {!isEditingRoadmap ? (
                <>
                  <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
                    {activeTitle}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    Peran target:{" "}
                    <span className="font-medium text-slate-800">
                      {activeRole}
                    </span>
                  </p>
                </>
              ) : (
                <form
                  onSubmit={handleSaveRoadmap}
                  className="mt-3 max-w-lg space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Judul Roadmap
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={120}
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-[#0B5DAB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Peran Target
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      value={draftRole}
                      onChange={(e) => setDraftRole(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-[#0B5DAB] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={isSavingRoadmap}
                      className="rounded-lg bg-[#0B5DAB] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#094d8f] disabled:opacity-50"
                    >
                      {isSavingRoadmap ? "Menyimpan..." : "Simpan Roadmap"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingRoadmap(false)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Batal
                    </button>
                  </div>
                </form>
              )}

              {roadmapNotice && (
                <p className="mt-2 text-xs font-semibold text-emerald-700">
                  {roadmapNotice}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-4">
              <div className="min-w-[145px] rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <span className="block text-xs font-medium text-slate-500">
                  Target Belajar
                </span>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-2xl font-bold text-[#0B5DAB]">
                    {currentWeeklyHours}
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    jam/minggu
                  </span>
                </div>
              </div>

              <div className="min-w-[145px] rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <span className="block text-xs font-medium text-slate-500">
                  Menunggu Persetujuan
                </span>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold text-[#FF7A18]">
                    {pendingGates.length}
                  </span>
                  <span className="text-xs text-slate-500">gate</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {pendingGates.length > 0 && (
              <section className="rounded-2xl border border-[#FF7A18]/30 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#FF7A18]" />
                    <h2 className="text-base font-bold text-slate-900">
                      Antrean Persetujuan Manusia ({pendingGates.length})
                    </h2>
                  </div>
                  <span className="text-xs font-medium text-slate-500">
                    Tersinkronisasi dengan Database
                  </span>
                </div>

                <div className="space-y-4">
                  {pendingGates.map((gate, idx) => {
                    const busy = decidingGateId === gate.id;
                    return (
                      <div
                        key={`${gate.id}-${idx}`}
                        className="rounded-xl border border-[#FF7A18]/25 bg-[#FF7A18]/5 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-700">
                            Permintaan Persetujuan • {userName}
                          </span>
                          <span className="rounded-full bg-[#FF7A18]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#FF7A18]">
                            {gate.actionType}
                          </span>
                        </div>

                        <p className="mt-2 text-sm font-medium text-slate-800">
                          {gate.impactSummary}
                        </p>

                        <div className="mt-3.5 flex flex-wrap gap-2.5">
                          <button
                            type="button"
                            disabled={Boolean(decidingGateId)}
                            onClick={() => handleDecision(gate.id, "APPROVED")}
                            className="rounded-xl bg-[#0B5DAB] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#094d8f] disabled:opacity-50"
                          >
                            {busy ? "Menyimpan..." : "Setujui"}
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(decidingGateId)}
                            onClick={() => handleDecision(gate.id, "REJECTED")}
                            className="rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                          >
                            {busy ? "Memproses..." : "Tolak"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0B5DAB]/10 text-[#0B5DAB]">
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M13 10V3L4 14h7v7l9-11h-7z"
                    />
                  </svg>
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  SUMUHUN AI Orchestrator
                </h2>
              </div>

              <p className="mb-4 text-sm text-slate-600">
                Masukkan permintaan perubahan target jam belajar atau evaluasi
                roadmap. Perubahan berdampak tinggi akan masuk ke antrean
                persetujuan sebelum mengubah data utama.
              </p>

              <div className="mb-4">
                <span className="mb-2 block text-xs font-semibold text-slate-500">
                  Preset Cepat:
                </span>
                <div className="flex flex-wrap gap-2">
                  {promptPresets.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setGoalPrompt(preset.text)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-[#0B5DAB] hover:bg-[#0B5DAB]/5"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleRunAgent} className="space-y-4">
                <textarea
                  rows={3}
                  value={goalPrompt}
                  onChange={(e) => setGoalPrompt(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-[#0B5DAB] focus:outline-none focus:ring-2 focus:ring-[#0B5DAB]/20"
                  placeholder="Contoh: Tolong ubah target jam belajar mingguan saya menjadi 12 jam per minggu"
                  disabled={isRunning}
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isRunning || goalPrompt.trim().length < 3}
                    className="flex items-center gap-2 rounded-xl bg-[#0B5DAB] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#094d8f] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isRunning ? "Memproses Agen..." : "Jalankan Agen"}
                  </button>
                </div>
              </form>

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700"
                >
                  {error}
                </div>
              )}

              {decisionNotice && (
                <div
                  className={`mt-4 rounded-xl border p-3.5 text-sm ${
                    decisionNotice.status === "APPROVED"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  <p className="font-bold">
                    {decisionNotice.status === "APPROVED"
                      ? `Persetujuan ${userName} disimpan — target belajar baru: ${decisionNotice.weeklyHoursTarget} jam/minggu.`
                      : `Permintaan persetujuan ${userName} ditolak — target belajar dan roadmap tidak diubah.`}
                  </p>
                </div>
              )}
            </section>

            {runResult && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Hasil Eksekusi Terakhir
                    </span>
                    <span className="text-xs text-slate-400">
                      Status eksekusi • {userName}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      runResult.status === "WAITING_FOR_APPROVAL"
                        ? "bg-[#FF7A18]/10 text-[#FF7A18]"
                        : runResult.status === "COMPLETED"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {runResult.status}
                  </span>
                </div>

                <p className="rounded-xl bg-slate-50 p-4 text-sm font-medium leading-relaxed text-slate-800">
                  {runResult.summary}
                </p>
              </section>
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">
                  Riwayat Eksekusi Agen Terbaru
                </h2>
                <span className="text-xs text-slate-500">
                  {recentRuns.length} catatan terakhir
                </span>
              </div>

              {recentRuns.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Belum ada riwayat eksekusi agen untuk akun ini.
                </p>
              ) : (
                <ul className="space-y-3">
                  {recentRuns.map((item, idx) => (
                    <li
                      key={`${item.id}-${idx}`}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-slate-500">
                          Aktivitas • {userName}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            item.status === "WAITING_FOR_APPROVAL"
                              ? "bg-[#FF7A18]/15 text-[#FF7A18]"
                              : item.status === "COMPLETED"
                              ? "bg-emerald-100 text-emerald-800"
                              : item.status === "CANCELED"
                              ? "bg-slate-200 text-slate-700"
                              : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs font-semibold text-slate-800">
                        &ldquo;{item.goalPrompt}&rdquo;
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        {item.summary}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="mb-3 border-b border-slate-100 pb-2 text-xs font-bold uppercase tracking-wider text-slate-900">
                SUMUHUN GUARDRAILS
              </h3>
              <ul className="space-y-3 text-xs text-slate-700">
                <li className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Prompt Safety Injection Check
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Validasi Jam Belajar (1 - 60 jam/minggu)
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Human-in-the-Loop Approval Gate
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="mb-3 border-b border-slate-100 pb-2 text-xs font-bold uppercase tracking-wider text-slate-900">
                KUOTA PENGGUNAAN
              </h3>
              <div className="space-y-2.5">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-600">
                    Agent Run Terpakai
                  </span>
                  <span className="font-bold text-slate-900">
                    {runsUsed} / {maxRunsPerPeriod} run
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#0B5DAB] transition-all"
                    style={{ width: `${quotaPercentage}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Dihitung otomatis dari tabel kuota periode berjalan.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}