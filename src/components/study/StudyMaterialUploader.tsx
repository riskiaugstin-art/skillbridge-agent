
 // src/components/study/StudyMaterialUploader.tsx
"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { StudyMaterialAnalysis } from "@/app/api/study/analyze/route";

interface StudyMaterialUploaderProps {
  materials: StudyMaterialAnalysis[];
  onMaterialAnalyzed: (item: StudyMaterialAnalysis) => void;
  onRemoveMaterial: (id: string) => void;
  onGoToQuiz?: (moduleName: string) => void;
}

export function StudyMaterialUploader({
  materials,
  onMaterialAnalyzed,
  onRemoveMaterial,
}: StudyMaterialUploaderProps) {
  const [moduleName, setModuleName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isAnalyzing) return;

    setIsAnalyzing(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("moduleName", moduleName.trim());

      if (rawText.trim()) {
        formData.append("rawText", rawText.trim());
      }

      if (file) {
        formData.append("file", file);
      }

      const res = await fetch("/api/study/analyze", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Gagal menganalisis materi.");
      }

      if (data.analysis) {
        onMaterialAnalyzed(data.analysis as StudyMaterialAnalysis);
        setModuleName("");
        setFile(null);
        setRawText("");

        const fileInput = document.getElementById(
          "study-material-file"
        ) as HTMLInputElement | null;

        if (fileInput) {
          fileInput.value = "";
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat analisis."
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Upload Materi &amp; Review Bahasa Sederhana
          </h2>
          <p className="text-xs text-slate-500">
            Unggah file atau tempel materi untuk membuat review menggunakan AI.
          </p>
        </div>

        <span className="rounded-full bg-[#0B5DAB]/10 px-2.5 py-1 text-[11px] font-bold text-[#0B5DAB]">
          {materials.length} materi
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Nama Modul / Topik
            </label>

            <input
              type="text"
              required
              value={moduleName}
              onChange={(e) => setModuleName(e.target.value)}
              placeholder="Contoh: Dasar Jaringan / Pemrograman"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0B5DAB] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              File Materi (.pdf, .doc, .docx, gambar, dan file teks)
            </label>

            <input
              id="study-material-file"
              type="file"
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.txt,.md,.csv,.json,.log"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 file:mr-2 file:rounded-lg file:border-0 file:bg-[#0B5DAB]/10 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-[#0B5DAB]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Atau Tempel Isi Materi / Tugas
          </label>

          <textarea
            rows={3}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Tempelkan isi modul atau catatan tugas di sini..."
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0B5DAB] focus:outline-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isAnalyzing}
            className="rounded-xl bg-[#0B5DAB] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#094d8f] disabled:opacity-50"
          >
            {isAnalyzing
              ? "Menyusun Review & Istilah..."
              : "Upload & Buat Review Materi"}
          </button>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
        >
          {error}
        </div>
      )}

      {materials.length > 0 && (
        <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold tracking-wide text-slate-900">
              REVIEW MODUL
            </h3>

            <span className="text-xs text-slate-500">
              {materials.length} modul tersedia
            </span>
          </div>

          <div className="space-y-2">
            {materials.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:border-[#0B5DAB]/40"
              >
                <Link
                  href={`/dashboard/review/${encodeURIComponent(item.id)}`}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0B5DAB]/10 text-[#0B5DAB]">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <path d="M14 2v6h6" />
                      <path d="M8 13h8" />
                      <path d="M8 17h8" />
                    </svg>
                  </div>

                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-bold text-slate-900">
                      {item.moduleName}
                    </span>

                    <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                      {item.fileName}
                    </span>
                  </div>

                  <span className="shrink-0 text-xs font-semibold text-[#0B5DAB]">
                    Buka Review →
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={() => onRemoveMaterial(item.id)}
                  aria-label={`Hapus modul ${item.moduleName}`}
                  className="shrink-0 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                >
                  Hapus
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
