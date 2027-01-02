"use client";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CircleCheck,
  CircleX,
  RotateCcw,
  Zap,
} from "lucide-react";
import { Logo, Progress } from "./ui";
import { points, Pieces } from "./public";
import { ChoiceGrid } from "./practice";
import { WatchDemo } from "./WatchDemo";
import { AnswerReview, Sticker } from "./Rewards";

const quiz = [
  {
    source: "Sisa kue",
    prompt: "Satu dari empat potong kue dimakan. Berapa bagian yang tersisa?",
    choices: ["1/4", "1/2", "3/4", "4/4"],
    solution: "3/4",
    note: "Kue utuh bernilai 4/4. Setelah diambil 1/4, sisanya 3/4.",
  },
  {
    source: "Pecahan senilai",
    prompt: "Pecahan mana yang nilainya sama dengan 3/4?",
    choices: ["3/8", "6/8", "5/8", "4/6"],
    solution: "6/8",
    note: "Kalikan 3 dan 4 dengan 2. Pembilang menjadi 6 dan penyebut menjadi 8.",
  },
  {
    source: "Menyederhanakan",
    prompt: "Berapa bentuk paling sederhana dari 9/12?",
    choices: ["3/4", "3/6", "2/3", "9/6"],
    solution: "3/4",
    note: "Bagi 9 dan 12 dengan 3. Hasilnya 3/4, sama seperti tiga dari empat potong kue.",
  },
];
export function Guest() {
  const [point, select] = useState(1);
  const [step, setStep] = useState(-1);
  const [answers, save] = useState<string[]>([]);
  const q = quiz[step],
    chosen = answers[step];
  const report = quiz.map((item, i) => ({
    ...item,
    answer: answers[i],
    correct: answers[i] === item.solution,
  }));
  const score = report.filter((item) => item.correct).length;
  const read = step === -1;
  function visit(n: number) {
    setStep(n);
    window.scrollTo(0, 0);
  }
  function restart() {
    save([]);
    visit(0);
  }
  return (
    <div className="guestPage">
      <header>
        <Logo />
        <div className="row">
          <WatchDemo inLesson />
          <a className="btn blue" href="/auth">
            Masuk
          </a>
        </div>
      </header>
      <main className="app-frame sampleRoom">
        <div className="row between wrap guestBar">
          <Link href="/">
            <ArrowLeft />
            Halaman awal
          </Link>
          <a className="btn yellow" href="/juri">Coba agen belajar <ArrowRight /></a>
        </div>
        <section className="guestLesson">
          <div className="guestHeading">
            <div>
              <small>Matematika · Modul contoh</small>
              <h1>Pecahan sederhana</h1>
            </div>
            <ol>
              {["Baca", "Latihan", "Hasil"].map((s, i) => {
                const now = read ? 0 : q ? 1 : 2;
                return (
                  <li key={s} aria-current={i === now ? "step" : undefined}>
                    <span>{i < now ? <Check /> : i + 1}</span>
                    {s}
                  </li>
                );
              })}
            </ol>
          </div>
          {read ? (
            <div className="guestReader">
              <nav className="demoPoints" aria-label="Poin materi">
                <b>
                  <BookOpen /> Pilih bagian
                </b>
                {points.map(([title], i) => (
                  <button
                    key={i}
                    onClick={() => select(i)}
                    aria-pressed={point === i}
                  >
                    {i + 1}. {title}
                  </button>
                ))}
              </nav>
              <article key={point}>
                <h2>{points[point][1]}</h2>
                <Pieces index={point} />
                <p>{points[point][3]}</p>
                <button
                  className="yellow"
                  onClick={() =>
                    answers.length ? visit(answers.length) : restart()
                  }
                >
                  {answers.length === 3
                    ? "Lihat hasil"
                    : answers.length
                      ? "Lanjutkan latihan"
                      : "Coba 3 soal"}{" "}
                  <ArrowRight />
                </button>
              </article>
            </div>
          ) : q ? (
            <div className="guestExercise" key={step}>
              <div className="row between">
                <b>Soal {step + 1} dari 3</b>
                <span className="tag yellow">
                  <Zap />
                  {score * 10} XP demo
                </span>
              </div>
              <Progress value={answers.length / 3} />
              <h2>{q.prompt}</h2>
              <ChoiceGrid
                choices={q.choices}
                selected={q.choices.indexOf(chosen)}
                locked={!!chosen}
                correct={chosen ? q.choices.indexOf(q.solution) : undefined}
                pick={(i) => save([...answers, q.choices[i]])}
              />
              <div role="status">
                {chosen && (
                  <div
                    className={
                      "guestHint " + (chosen === q.solution ? "mint" : "pink")
                    }
                  >
                    {chosen === q.solution ? <CircleCheck /> : <CircleX />}
                    <p>
                      <b>
                        {chosen === q.solution ? "Tepat! " : "Belum tepat. "}
                      </b>
                      {q.note}
                    </p>
                  </div>
                )}
              </div>
              <div className="row wrap between">
                <button onClick={() => visit(-1)}>Baca lagi</button>
                <button
                  className="yellow"
                  disabled={!chosen}
                  onClick={() => visit(step + 1)}
                >
                  {step === 2 ? "Lihat hasil" : "Berikutnya"}
                  <ArrowRight />
                </button>
              </div>
            </div>
          ) : (
            <div className="guestReport">
              <Sticker kind={score === 3 ? "cup" : "pal"} />
              <div>
                <h2>
                  {score} dari 3 benar · +{score * 10} XP demo
                </h2>
                <p>
                  Masuk untuk belajar dari berkas sendiri dan menyimpan progres.
                </p>
                <div className="row wrap">
                  <a href="/auth" className="btn yellow">
                    Masuk <ArrowRight />
                  </a>
                  <button onClick={restart}>
                    <RotateCcw />
                    Ulangi latihan
                  </button>
                  <button onClick={() => visit(-1)}>Baca lagi</button>
                </div>
              </div>
            </div>
          )}
        </section>
        {!q && !read && <AnswerReview items={report} guest />}
      </main>
    </div>
  );
}
