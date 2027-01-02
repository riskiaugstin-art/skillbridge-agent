import { Mentor } from "./Mentor";
import { useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  BookOpen,
  Check,
  CircleCheck,
  CircleX,
  Flag,
  Lightbulb,
  ListChecks,
  MessageCircleMore,
  Quote,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { Modal } from "./Modal";
import { norm, type Result } from "@/lib/study/practice";

const tips: Record<string, string[]> = {
  soal: [
    "Baca satu kalimat penuh dulu.",
    "Pilih nomor untuk mengecek jawabanmu.",
    "Nilaimu muncul setelah selesai.",
  ],
  hasil: [
    "Cek yang belum tepat, yuk!",
    "Buka poin sumber untuk baca lagi.",
    "Ketuk stikernya untuk merayakan!",
  ],
  belajar: ["Misi harian menantimu!", "Jaga runtunan dengan latihan hari ini."],
  latihan: ["Mulai dari satu poin dulu, yuk!", "Campur modul untuk bonus XP."],
  battle: [
    "Siap masuk ring?",
    "Setiap jawaban benar mengurangi 10 HP lawan.",
    "Pilih satu modul untuk fokus latihan.",
  ],
  duel: ["Hati-hati, lihat sisa HP!", "Utamakan ketepatan jawabanmu."],
  "hasil-battle": [
    "Duel tuntas! Cek ronde tadi.",
    "Coba lagi untuk melatih kecepatanmu.",
  ],
  beranda: [
    "Pilih gambar dan tulis ucapan untuk temanmu!",
    "Kartu yang kamu buat bisa dilihat lagi di Chat.",
  ],
  arena: [
    "Ketuk juara di podium untuk melihat profilnya.",
    "Coba bandingkan XP minggu ini dan total XP.",
  ],
  plan: ["Atur waktu belajarmu, yuk!", "Centang sesi setelah selesai."],
  materi: ["Belajar dari file milikmu!", "Setujui isi modul sebelum latihan."],
};
export function Sidekick({ page }: { page: string }) {
  const [index, set] = useState(0);
  const lines = tips[page] || [
    "Sedikit demi sedikit, kamu bisa!",
    "Cek target mingguan di Plan.",
    "Lihat misi baru di Belajar.",
  ];
  return (
    <button
      type="button"
      className="sidekick"
      onClick={() => set((i) => i + 1)}
      title="Tip berikutnya"
    >
      <span className="tipText" key={index} aria-live="polite">
        {lines[index % lines.length]} <MessageCircleMore />
      </span>
      <span className="bookPal" aria-hidden="true" />
      <span className="sr-only">Tip berikutnya</span>
    </button>
  );
}
export function Sticker({ kind = "cup" }: { kind?: "cup" | "pal" | "rocket" }) {
  const [cycle, replay] = useState(0);
  return (
    <button
      type="button"
      className="awardSticker"
      onClick={() => replay((n) => n + 1)}
      title="Tahan lalu lepaskan untuk menabur bintang"
      aria-label="Rayakan lagi"
    >
      <span className="awardBurst" key={cycle} aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <i key={i} style={{ transform: "rotate(" + i * 30 + "deg)" }}>
            <b>✦</b>
          </i>
        ))}
        <span className={"prize " + kind} />
      </span>
    </button>
  );
}
export function FinishBanner({
  label,
  title,
  message,
  kind,
  actions,
  children,
}: {
  label: string;
  title: string;
  message: string;
  kind: "cup" | "pal" | "rocket";
  actions: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="finishBanner">
      <Sticker kind={kind} />
      <div className="finishWords">
        <div className="miniTitle">
          <Sparkles />
          {label}
        </div>
        <h1>{title}</h1>
        <p>{message}</p>
        <div className="row wrap">{actions}</div>
      </div>
      <div className="scoreSheet">{children}</div>
    </section>
  );
}
export type ReviewItem = {
  source: string;
  prompt: string;
  correct: boolean;
  answer: string;
  solution: string;
  note: string;
  link?: string;
};
export function AnswerReview({
  items,
  battle = false,
  guest = false,
}: {
  items: ReviewItem[];
  battle?: boolean;
  guest?: boolean;
}) {
  const [filter, set] = useState("Semua");
  const rows = items.map((v, i) => ({ ...v, number: i + 1 }));
  const groups = [
    { label: "Semua", icon: ListChecks, list: rows },
    {
      label: "Belum tepat",
      icon: CircleX,
      list: rows.filter((v) => !v.correct),
    },
    { label: "Benar", icon: CircleCheck, list: rows.filter((v) => v.correct) },
  ];
  const current = groups.find((g) => g.label === filter) || groups[0];
  const [at, open] = useState(-1);
  const v = current.list[at];
  if (!items.length)
    return (
      <p className="paper">
        Belum ada jawaban untuk dibahas. Pilih Main Lagi untuk mencoba duel
        berikutnya.
      </p>
    );
  return (
    <>
      <div className="row between wrap reviewTitle">
        <h2>
          <BookOpen /> Pembahasan{battle ? " ronde" : ""}
        </h2>
        <div role="group" aria-label="Filter pembahasan">
          {groups.map(({ label, icon: Icon, list }) => (
            <button
              key={label}
              onClick={() => set(label)}
              aria-pressed={filter === label}
            >
              <Icon />
              {label} <b>{list.length}</b>
            </button>
          ))}
        </div>
      </div>
      <span className="sr-only" role="status">
        {current.label}, {current.list.length} jawaban
      </span>
      {current.list.length === 0 ? (
        <div className="paper row">
          <Sparkles />
          {filter === "Benar"
            ? "Belum ada jawaban benar. Pelajari kunci dan coba lagi, ya!"
            : "Semua jawabanmu sudah tepat!"}
        </div>
      ) : (
        <div className="answerList" key={filter}>
          {current.list.map((v, i) => (
            <button
              type="button"
              className={"answerTile " + (v.correct ? "right" : "retry")}
              key={v.number}
              onClick={() => open(i)}
              aria-label={
                "Bahas " +
                (battle ? "ronde " : "soal ") +
                v.number +
                (v.correct ? ", benar" : ", belum tepat")
              }
            >
              <span className="answerPin">{v.number}</span>
              <span className="answerCopy">
                <span className="answerSource">{v.source}</span>
                <b>{v.prompt}</b>
                <span className="answerDiff">
                  {!v.correct && (
                    <>
                      <s>{v.answer}</s>
                      <ArrowRight />
                    </>
                  )}
                  <span>
                    <Check />
                    {v.solution}
                  </span>
                </span>
              </span>
              <span className="inspectMark">
                {v.correct ? <CircleCheck /> : <CircleX />}
                {v.correct ? "Benar" : "Belum tepat"}
              </span>
              <ChevronRight />
            </button>
          ))}
        </div>
      )}
      {v && (
        <Modal
          variant="floatSheet answerSheet"
          title={"Pembahasan " + (battle ? "ronde " : "soal ") + v.number}
          close={() => open(-1)}
        >
          <div className="sheetScroll reviewFocus" key={v.number}>
            <div className="row between wrap">
              <small>{v.source}</small>
              <span className={"tag " + (v.correct ? "mint" : "pink")}>
                {v.correct ? <CircleCheck /> : <CircleX />}
                {v.correct ? "Benar" : "Belum tepat"}
              </span>
            </div>
            <h3 aria-live="polite">{v.prompt}</h3>
            <div className="answerCompare">
              <div className={v.correct ? "mint" : "pink"}>
                <small>Jawabanmu</small>
                <b>
                  {v.correct ? <Check /> : <X />}
                  {v.answer}
                </b>
              </div>
              <div className="mint">
                <small>Kunci jawaban</small>
                <b>
                  <Check />
                  {v.solution}
                </b>
              </div>
            </div>
            <div className="whyAnswer">
              <b>
                {battle || guest ? (
                  <>
                    <Lightbulb />
                    Cara mengerjakan
                  </>
                ) : (
                  <>
                    <Quote />
                    Kutipan asli
                  </>
                )}
              </b>
              <p>
                {v.note
                  .split(/([\p{L}\d]+)/gu)
                  .map((token, i) =>
                    norm(token) === v.solution ? (
                      <mark key={i}>{token}</mark>
                    ) : (
                      token
                    ),
                  )}
              </p>
            </div>
            {v.link && (
              <a href={v.link} onClick={() => open(-1)}>
                Baca poin sumber <ArrowUpRight />
              </a>
            )}
          </div>
          <div className="sheetActions">
            <button
              type="button"
              disabled={at === 0}
              aria-label="Pembahasan sebelumnya"
              onClick={() => open(at - 1)}
            >
              <ArrowLeft />
            </button>
            <small>
              {at + 1} dari {current.list.length}
            </small>
            {at + 1 === current.list.length ? (
              <button className="yellow" onClick={() => open(-1)}>
                Selesai <Check />
              </button>
            ) : (
              <button className="yellow" onClick={() => open(at + 1)}>
                Berikutnya <ArrowRight />
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
export function StudyResult({ last }: { last: Result }) {
  const items = last.questions.map((q, i) => ({
    source: q.source,
    prompt: q.prompt,
    answer: last.answers[i],
    solution: q.key,
    correct: norm(last.answers[i]) === q.key,
    note: q.explanation ? q.explanation + " · Sumber: " + q.excerpt : q.excerpt,
    link: "#review/" + q.id + "/" + q.point,
  }));
  const count = items.length,
    correct = items.filter((v) => v.correct).length;
  const percent = Math.round((correct * 100) / count);
  return (
    <>
      <FinishBanner
        label={last.mixed ? "Latihan campuran" : "Latihan modul"}
        title="Latihan selesai!"
        kind={correct === count ? "cup" : percent >= 50 ? "pal" : "rocket"}
        message={
          correct === count
            ? "Sempurna! Semua jawabanmu tepat."
            : percent >= 70
              ? "Kerja bagus! Tinggal sedikit lagi menuju nilai sempurna."
              : "Satu langkah lagi! Cek pembahasan, lalu coba kembali."
        }
        actions={
          <>
            <a href="#latihan" className="btn yellow">
              <Zap fill="currentColor" />
              Latihan lagi
            </a>
            <a href="#profil" className="btn">
              <Flag />
              Lihat progres
            </a>
          </>
        }
      >
        <div className="scoreContent">
          <div className="precision">
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="44" />
              <circle
                cx="50"
                cy="50"
                r="44"
                pathLength="100"
                strokeDasharray={percent + " 100"}
              />
            </svg>
            <strong>{percent}%</strong>
            <small>Akurasi</small>
          </div>
          <div className="scoreStats">
            <h2>
              <CircleCheck />
              {correct} dari {count} benar
            </h2>
            <b>
              <CircleX />
              {count - correct} belum tepat
            </b>
            <strong>
              <Zap fill="currentColor" />+{last.points} XP
            </strong>
          </div>
        </div>
        <small>
          {last.mixed ? "Termasuk bonus 20%. " : ""}XP tersimpan di profilmu.
        </small>
      </FinishBanner>
      <Mentor last={last} />
      <AnswerReview items={items} />
    </>
  );
}
