// src/components/landing/SumuhunLanding.tsx
"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";

function ScrollReveal({
  children,
  className = "",
  delayMs = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.14, rootMargin: "0px 0px -40px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`transform transition-all duration-700 ease-out ${
        visible ? "translate-y-0 opacity-100" : "translate-y-7 opacity-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function SumuhunLanding() {
  const features = [
    {
      badge: "Roadmap Terstruktur",
      title: "Fokus ke Peran & Target Jam Belajar",
      desc: "Kelola alur belajar mingguan secara realistis tanpa kehilangan arah menuju target peran utama.",
    },
    {
      badge: "Guardrails Aktif",
      title: "Penyaringan Prompt & Batas Aman",
      desc: "Setiap instruksi diperiksa terhadap pola injection, batas jam belajar (1–60 jam/minggu), dan kuota penggunaan.",
    },
    {
      badge: "Human-in-the-Loop",
      title: "Persetujuan Manusia Sebelum Mengubah Data",
      desc: "Perubahan berdampak tinggi ditahan di Approval Gate hingga Anda klik Setujui atau Tolak.",
    },
    {
      badge: "AI Orchestrator",
      title: "Eksekusi Terukur Berbasis Tool Calling",
      desc: "AI mengusulkan pembaruan terstruktur ke database secara atomik, bukan sekadar teks balasan bebas.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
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
                LEARNING OS
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#fitur" className="transition hover:text-[#0B5DAB]">
              Fitur Utama
            </a>
            <a href="#alur-kerja" className="transition hover:text-[#0B5DAB]">
              Alur Kerja
            </a>
            <Link href="/dashboard" className="transition hover:text-[#0B5DAB]">
              Dashboard
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/auth?mode=login"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 transition hover:border-[#0B5DAB] hover:text-[#0B5DAB] sm:text-sm"
            >
              Masuk
            </Link>
            <Link
              href="/auth?mode=signup"
              className="rounded-xl bg-[#FF7A18] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#e5680d] sm:text-sm"
            >
              Daftar Akun
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-gradient-to-b from-[#0B5DAB]/8 via-white to-[#F8FAFC] py-16 sm:py-24">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#0B5DAB]/20 bg-[#0B5DAB]/10 px-3.5 py-1 text-xs font-bold text-[#0B5DAB]">
              <span className="h-2 w-2 rounded-full bg-[#FF7A18]" />
              Belajar Terarah dengan Kendali Manusia
            </span>

            <h1 className="mt-4 text-4xl font-black tracking-tight text-slate-900 sm:text-5xl">
              Bangun Roadmap Belajar Tanpa{" "}
              <span className="text-[#0B5DAB]">Perubahan Liar</span> dari AI
            </h1>

            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
              <strong className="text-slate-900">SUMUHUN</strong> membantu Anda
              menyesuaikan target jam belajar mingguan dan alur roadmap dengan
              bantuan AI Orchestrator, dilindungi <em>guardrails</em> dan{" "}
              <em>approval gate</em> sebelum data utama berubah.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/auth?mode=signup"
                className="rounded-xl bg-[#0B5DAB] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#094d8f]"
              >
                Mulai Buat Akun Gratis
              </Link>
              <Link
                href="/auth?mode=login"
                className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-slate-800 transition hover:border-[#FF7A18] hover:text-[#FF7A18]"
              >
                Sudah Punya Akun? Login
              </Link>
            </div>
          </div>

          {/* Pratinjau Kartu Alur Approval */}
          <ScrollReveal className="rounded-2xl border border-slate-200 bg-white p-6 shadow-md">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Pratinjau Human Approval Gate
              </span>
              <span className="rounded-full bg-[#FF7A18]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#FF7A18]">
                WAITING_FOR_APPROVAL
              </span>
            </div>

            <div className="mt-4 space-y-3">
              <div className="rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700">
                <span className="font-bold text-[#0B5DAB]">Prompt:</span> &ldquo;Ubah
                target jam belajar mingguan saya menjadi 12 jam per minggu&rdquo;
              </div>
              <div className="rounded-xl border border-[#FF7A18]/30 bg-[#FF7A18]/5 p-4">
                <p className="text-xs font-bold text-[#FF7A18]">
                  Usulan Tool: propose_weekly_hours_update (12 jam/minggu)
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Perubahan tidak langsung diterapkan sampai Anda menyetujuinya di
                  dashboard.
                </p>
                <div className="mt-3 flex gap-2">
                  <span className="rounded-lg bg-[#0B5DAB] px-3 py-1.5 text-xs font-bold text-white">
                    Setujui
                  </span>
                  <span className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700">
                    Tolak
                  </span>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Fitur Utama dengan Animasi Scroll */}
      <section id="fitur" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <ScrollReveal className="max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-wider text-[#FF7A18]">
            Keunggulan SUMUHUN
          </span>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
            Dirancang untuk Konsistensi dan Keamanan Alur Kerja
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Setiap langkah agen tercatat jelas dan berada di bawah kendali
            pengguna.
          </p>
        </ScrollReveal>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {features.map((item, index) => (
            <ScrollReveal key={item.title} delayMs={index * 90}>
              <div className="h-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-[#0B5DAB]/40">
                <span className="inline-block rounded-md bg-[#0B5DAB]/10 px-2.5 py-1 text-xs font-bold text-[#0B5DAB]">
                  {item.badge}
                </span>
                <h3 className="mt-3 text-lg font-bold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.desc}
                </p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* Alur Kerja & CTA Register */}
      <section
        id="alur-kerja"
        className="border-t border-slate-200 bg-white py-16"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <ScrollReveal className="text-center">
            <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Mulai dalam 3 Langkah Singkat
            </h2>
          </ScrollReveal>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Daftar & Verifikasi Email",
                text: "Buat akun dengan nama lengkap, email, dan password, lalu masukkan kode 6 digit verifikasi.",
              },
              {
                step: "02",
                title: "Kirim Instruksi ke Agen",
                text: "Minta penyesuaian target jam belajar mingguan sesuai ritme aktivitas Anda.",
              },
              {
                step: "03",
                title: "Setujui atau Tolak Gate",
                text: "Tinjau dampak perubahan lalu setujui agar tersimpan ke roadmap di database.",
              },
            ].map((s, idx) => (
              <ScrollReveal key={s.step} delayMs={idx * 100}>
                <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6">
                  <span className="text-2xl font-black text-[#FF7A18]">
                    {s.step}
                  </span>
                  <h3 className="mt-2 text-base font-bold text-slate-900">
                    {s.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600">{s.text}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>

          <ScrollReveal className="mt-12 rounded-2xl bg-[#0B5DAB] p-8 text-center text-white shadow-md">
            <h3 className="text-2xl font-extrabold">
              Siap Menata Target Belajar Bersama SUMUHUN?
            </h3>
            <p className="mx-auto mt-2 max-w-xl text-sm text-blue-100">
              Buat akun sekarang untuk mulai mengelola roadmap dan alur
              persetujuan agen.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/auth?mode=signup"
                className="rounded-xl bg-[#FF7A18] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#e5680d]"
              >
                Daftar Sekarang
              </Link>
              <Link
                href="/auth?mode=login"
                className="rounded-xl bg-white px-6 py-3 text-sm font-bold text-[#0B5DAB] transition hover:bg-blue-50"
              >
                Masuk ke Akun
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>
    </div>
  );
}