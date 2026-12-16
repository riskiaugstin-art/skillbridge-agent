// src/components/study/StudyMaterialUploader.tsx
"use client";

import React, { useState } from "react";
import type { StudyMaterialAnalysis } from "@/app/api/study/analyze/route";

interface StudyMaterialUploaderProps {
  materials: StudyMaterialAnalysis[];
  onMaterialAnalyzed: (item: StudyMaterialAnalysis) => void;
  onRemoveMaterial: (id: string) => void;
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
      if (rawText.trim()) formData.append("rawText", rawText.trim());
      if (file) formData.append("file", file);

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
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat analisis."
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
            Unggah file atau tempel materi — AI menyusun review sederhana, poin ringkas, dan arti istilah otomatis.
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
        <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
          {materials.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="rounded-md bg-[#0B5DAB]/10 px-2 py-0.5 text-[10px] font-bold text-[#0B5DAB]">
                    REVIEW MODUL
                  </span>
                  <span className="ml-2 text-xs font-extrabold text-slate-900">
                    {item.moduleName}
                  </span>
                  <span className="ml-2 text-[11px] text-slate-500">
                    ({item.fileName})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveMaterial(item.id)}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Hapus
                </button>
              </div>

              <div className="mt-2.5 rounded-lg border border-slate-200 bg-white p-3">
                <span className="block text-[11px] font-bold text-slate-800">
                  Ringkasan Bahasa Sederhana
                </span>
                <p className="mt-1 text-xs leading-relaxed text-slate-700">
                  {item.summary}
                </p>
              </div>

              {item.concepts.length > 0 && (
                <div className="mt-3">
                  <span className="block text-[11px] font-bold text-slate-800">
                    Poin Ringkas Mudah Dipahami
                  </span>
                  <ul className="mt-1.5 space-y-1.5">
                    {item.concepts.map((cpt) => (
                      <li
                        key={cpt.id}
                        className="rounded-lg border border-slate-200/70 bg-white/90 px-3 py-2 text-xs text-slate-700"
                      >
                        <span className="font-bold text-[#0B5DAB]">
                          {cpt.title}: {" "}
                        </span>
                        <span>{cpt.keyTakeaway}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {item.glossary && item.glossary.length > 0 && (
                <div className="mt-3">
                  <span className="block text-[11px] font-bold text-slate-800">
                    Arti Istilah di Modul (Otomatis)
                  </span>
                  <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {item.glossary.map((g, idx) => (
                      <div
                        key={`${item.id}-term-${idx}`}
                        className="rounded-lg border border-[#FF7A18]/25 bg-[#FF7A18]/5 px-3 py-2 text-xs"
                      >
                        <span className="font-extrabold text-slate-900">
                          {g.term}
                        </span>
                        <p className="mt-0.5 text-[11px] leading-snug text-slate-700">
                          {g.meaning}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
