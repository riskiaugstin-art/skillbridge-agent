// src/app/dashboard/review/[id]/page.tsx
"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import type { StudyMaterialAnalysis } from "@/app/api/study/analyze/route";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  redirectToQuiz?: boolean;
};

function ModuleReviewContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const materialId = decodeURIComponent(String(params?.id ?? ""));

  const [material, setMaterial] = useState<StudyMaterialAnalysis | null>(null);
  const [allMaterials, setAllMaterials] = useState<StudyMaterialAnalysis[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);

  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadMaterial() {
      setIsLoading(true);
      setNotFoundError(null);

      try {
        const res = await fetch("/api/study/progress", { cache: "no-store" });
        if (res.status === 401) {
          if (active) {
            router.replace("/auth?mode=login");
          }
          return;
        }

        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data.materials)
            ? (data.materials as StudyMaterialAnalysis[])
            : [];
          if (active) {
            setAllMaterials(list);
            const found = list.find((m) => m.id === materialId) ?? null;
            if (found) {
              setMaterial(found);
              setIsLoading(false);
              return;
            }
          }
        }

        try {
          for (let i = 0; i < window.localStorage.length; i++) {
            const key = window.localStorage.key(i);
            if (key && key.startsWith("sumuhun_materials_")) {
              const raw = window.localStorage.getItem(key);
              if (!raw) continue;
              const parsed = JSON.parse(raw) as StudyMaterialAnalysis[];
              if (Array.isArray(parsed)) {
                const match = parsed.find((m) => m.id === materialId);
                if (match && active) {
                  setAllMaterials((prev) => (prev.length > 0 ? prev : parsed));
                  setMaterial(match);
                  setIsLoading(false);
                  return;
                }
              }
            }
          }
        } catch {
          // Abaikan error akses localStorage
        }

        if (active) {
          setNotFoundError(
            "Modul review tidak ditemukan atau sudah dihapus. Kembali ke dashboard untuk memilih modul lain."
          );
          setIsLoading(false);
        }
      } catch (err) {
        if (active) {
          setNotFoundError(
            err instanceof Error
              ? err.message
              : "Gagal memuat detail review modul."
          );
          setIsLoading(false);
        }
      }
    }

    if (materialId) {
      loadMaterial();
    } else {
      setNotFoundError("ID modul tidak valid.");
      setIsLoading(false);
    }

    return () => {
      active = false;
    };
  }, [materialId, router]);

  async function handleAskAi(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || !material || isSendingChat) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setChatInput("");
    setIsSendingChat(true);
    setChatError(null);

    try {
      const res = await fetch("/api/study/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          material,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal mendapatkan jawaban AI.");
      }

      const aiMsg: ChatMessage = {
        id: `a_${Date.now() + 1}`,
        role: "assistant",
        text: String(data.reply || "Tidak ada balasan dari AI."),
        redirectToQuiz: Boolean(data.redirectToQuiz),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat chat AI."
      );
    } finally {
      setIsSendingChat(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-6 py-4 shadow-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-[#0B5DAB] hover:text-[#0B5DAB]"
            >
              &larr; Kembali ke Dashboard
            </Link>
            <span className="text-sm font-black tracking-wider text-[#0B5DAB]">
              REVIEW MODUL
            </span>
          </div>

          <Link
            href="/dashboard#latihan-adaptif-xp-kuis"
            className="rounded-xl bg-[#0B5DAB] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#094d8f]"
          >
            Latihan Adaptif &amp; XP Kuis &rarr;
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {isLoading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600 shadow-sm">
            Memuat review modul...
          </div>
        ) : notFoundError || !material ? (
          <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
            <p className="text-sm font-semibold text-rose-700">
              {notFoundError || "Modul tidak ditemukan."}
            </p>
            <Link
              href="/dashboard"
              className="mt-4 inline-block rounded-xl bg-[#0B5DAB] px-4 py-2 text-xs font-bold text-white hover:bg-[#094d8f]"
            >
              Kembali ke Dashboard
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {allMaterials.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Modul Lain:
                </span>
                {allMaterials.map((m) => (
                  <Link
                    key={m.id}
                    href={`/dashboard/review/${encodeURIComponent(m.id)}`}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      m.id === material.id
                        ? "bg-[#0B5DAB] text-white"
                        : "border border-slate-200 bg-white text-slate-700 hover:border-[#0B5DAB]"
                    }`}
                  >
                    {m.moduleName}
                  </Link>
                ))}
              </div>
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <span className="rounded-full bg-[#0B5DAB]/10 px-2.5 py-1 text-[11px] font-bold text-[#0B5DAB]">
                    DETAIL REVIEW MODUL
                  </span>
                  <h1 className="mt-2 text-2xl font-extrabold text-slate-900">
                    {material.moduleName}
                  </h1>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Sumber: {material.fileName}
                  </p>
                </div>

                <Link
                  href="/dashboard#latihan-adaptif-xp-kuis"
                  className="rounded-xl bg-[#FF7A18] px-4 py-2.5 text-xs font-bold text-white transition hover:opacity-95"
                >
                  Uji Pemahaman di Latihan Soal
                </Link>
              </div>

              <div className="mt-5">
                <h2 className="text-sm font-bold text-slate-900">
                  Ringkasan Materi Lengkap
                </h2>
                <div className="mt-2 space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-800">
                  {material.summary
                    .split(/\n+/)
                    .map((p) => p.trim())
                    .filter(Boolean)
                    .map((para, idx) => (
                      <p key={`para-${idx}`}>{para}</p>
                    ))}
                </div>
              </div>

              {material.concepts && material.concepts.length > 0 && (
                <div className="mt-6">
                  <h2 className="text-sm font-bold text-slate-900">
                    Poin-Poin Utama Modul
                  </h2>
                  <div className="mt-2.5 space-y-2.5">
                    {material.concepts.map((cpt) => (
                      <div
                        key={cpt.id}
                        className="rounded-xl border border-slate-200 bg-white p-4"
                      >
                        <p className="text-xs font-extrabold text-[#0B5DAB]">
                          {cpt.title}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-700">
                          {cpt.keyTakeaway}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {material.glossary && material.glossary.length > 0 && (
                <div className="mt-6">
                  <h2 className="text-sm font-bold text-slate-900">
                    Arti Istilah di Dalam Modul
                  </h2>
                  <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {material.glossary.map((g, idx) => (
                      <div
                        key={`${material.id}-gl-${idx}`}
                        className="rounded-xl border border-[#FF7A18]/25 bg-[#FF7A18]/5 p-3.5"
                      >
                        <p className="text-xs font-extrabold text-slate-900">
                          {g.term}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-700">
                          {g.meaning}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">
                  Tanya AI Tentang Modul Ini
                </h2>
                <p className="text-xs text-slate-500">
                  Tanyakan bagian yang belum jelas, atau minta latihan soal untuk diarahkan ke &ldquo;Latihan Adaptif &amp; XP Kuis&rdquo;.
                </p>
              </div>

              {messages.length > 0 && (
                <div className="mt-4 space-y-3">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-xl p-3.5 text-xs leading-relaxed ${
                        m.role === "user"
                          ? "ml-auto max-w-xl bg-[#0B5DAB] text-white"
                          : "border border-slate-200 bg-slate-50 text-slate-800"
                      }`}
                    >
                      <p className="whitespace-pre-line">{m.text}</p>
                      {m.role === "assistant" && m.redirectToQuiz && (
                        <div className="mt-3">
                          <Link
                            href="/dashboard#latihan-adaptif-xp-kuis"
                            className="inline-block rounded-lg bg-[#0B5DAB] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#094d8f]"
                          >
                            Buka Latihan Adaptif &amp; XP Kuis &rarr;
                          </Link>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAskAi} className="mt-4 space-y-3">
                <textarea
                  rows={2}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={`Contoh: Jelaskan ulang konsep utama di ${material.moduleName}, atau "saya mau latihan soal"`}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs text-slate-900 focus:border-[#0B5DAB] focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isSendingChat || !chatInput.trim()}
                    className="rounded-xl bg-[#0B5DAB] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#094d8f] disabled:opacity-50"
                  >
                    {isSendingChat ? "Mengirim..." : "Kirim ke AI"}
                  </button>
                </div>
              </form>

              {chatError && (
                <p className="mt-2.5 text-xs font-semibold text-rose-600">
                  {chatError}
                </p>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default function ModuleReviewPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] p-8 text-center text-sm text-slate-600">
          Memuat halaman review modul...
        </div>
      }
    >
      <ModuleReviewContent />
    </Suspense>
  );
}