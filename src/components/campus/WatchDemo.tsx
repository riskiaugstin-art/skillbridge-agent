import { useState } from "react";
import { createPortal } from "react-dom";
import { Play, ExternalLink } from "lucide-react";
import { Modal } from "./Modal";

// Timings follow the screen recording in scripts/tour.cjs.
const scenes = [
  { start: 0, text: "Dira memilih modul contoh tentang biologi tumbuhan." },
  {
    start: 3,
    text: "Dira memeriksa teks dari berkas, lalu menyetujui materi.",
  },
  { start: 6, text: "Di bagian Fotosintesis, Dira memilih Latihan poin ini." },
  { start: 9.5, text: "Dira memilih tiga soal pilihan ganda." },
  { start: 12, text: "Sebelum mulai, Dira mengecek sumber dan jumlah soal." },
  {
    start: 15,
    text: "Dira melengkapi kalimat dari modul dengan memilih kata yang cocok.",
  },
  { start: 21.5, text: "Dua dari tiga jawaban benar. Dira mendapat 20 XP." },
  {
    start: 24.5,
    text: "Dira membuka soal yang belum tepat dan membandingkan jawabannya dengan kutipan asli.",
  },
  {
    start: 28,
    text: "Dira kembali ke bagian Fotosintesis untuk membaca ulang materi.",
  },
  { start: 31, text: "Tanyakan materi kepada Mentor dan buka kutipan yang mendukung jawabannya." },
  { start: 36, text: "Tinjau usulan Plan berdasarkan latihan terakhir." },
  { start: 41, text: "Tantang teman. Hasil duel diperbarui saat keduanya selesai." },
  { start: 46, text: "Coba satu modul di halaman demo tanpa akun." },
];
export function WatchDemo({ inLesson = false }: { inLesson?: boolean }) {
  const [open, set] = useState(false);
  const [scene, showScene] = useState(0);
  return (
    <>
      <button
        className="watchButton"
        onClick={() => {
          showScene(0);
          set(true);
        }}
      >
        <Play fill="currentColor" />
        Tonton demo
      </button>
      {open &&
        createPortal(
          <Modal
            title="Tur singkat SUMUHUN"
            variant="floatSheet cinema"
            close={() => set(false)}
          >
            <video
              controls
              autoPlay
              playsInline
              preload="none"
              aria-label="Tur SUMUHUN dengan penjelasan tertulis"
              onTimeUpdate={(e) => {
                const seconds = e.currentTarget.currentTime;
                showScene(
                  scenes.reduce(
                    (last, cue, i) => (seconds >= cue.start ? i : last),
                    0,
                  ),
                );
              }}
              src="/tur-rilis.mp4?v=3"
            />
            <p className="tourCaption" aria-live="polite">
              {scenes[scene].text}
            </p>
            <div className="sheetActions">
              <a
                href="/tur-rilis.mp4?v=3"
                target="_blank"
                rel="noopener noreferrer"
              >
                Buka video <ExternalLink />
              </a>
              {inLesson ? (
                <button className="yellow" onClick={() => set(false)}>
                  Kembali ke modul
                </button>
              ) : (
                <a
                  className="btn yellow"
                  href="/demo"
                  onClick={() => set(false)}
                >
                  Coba tanpa login
                </a>
              )}
            </div>
          </Modal>,
          document.body,
        )}
    </>
  );
}
