import { Fragment, lazy, Suspense, useState } from "react";
const BookPractice=lazy(()=>import("./BookPractice"));
import {
  isReaderNote,
  type PickSet,
  type Lesson,
  type Attempt,
} from "@/lib/study/practice";
import type { Home } from "@/lib/study/campus";
import { ChoiceGrid } from "./practice";
import { Sticker as StickerArt } from "./public";
import { Progress, Modal } from "./ui";
import { Sticker, StudyResult } from "./Rewards";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CircleCheck,
  ChevronDown,
  Flag,
  Lightbulb,
  ListChecks,
  LogOut,
  Star,
  Zap,
} from "lucide-react";
import { go } from "./model";
export type Task = (f: () => Promise<void>) => void;
export async function api(data?: object) {
  const res = await fetch(
    data instanceof FormData ? "/api/study/upload" : "/api/campus",
    data
      ? data instanceof FormData
        ? { method: "POST", body: data }
        : {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          }
      : { cache: "no-store" },
  );
  if (!res.ok)
    throw Error(
      (await res.json().catch(() => null))?.error ||
        "Server belum siap. Coba lagi.",
    );
  return res.json();
}
export function Study({
  page,
  ai,
  ready,
  last,
  focus,
  run,
  busy,
  reload,
  error,
}: {
  page: string;
  ai: boolean;
  ready: Lesson[];
  last: Home["last"];
  focus: string[];
  run: Task;
  busy: boolean;
  reload: () => Promise<void>;
  error: string;
}) {
  const [id, requested, target] = focus;
  const [concept, conceptMode] = useState(false);
  const first = ready.find((x) => x.id === id) || ready[0];
  const idx =
    first &&
    requested &&
    first.points[+requested] &&
    !isReaderNote(first.points[+requested].text)
      ? requested
      : undefined;
  const [mode, choose] = useState(idx ? "Fokus poin" : "Modul penuh"),
    [total, count] = useState(target === "mentor" ? 1 : ai ? 5 : 10),
    [typed, type] = useState(false);
  const all = (l: Lesson) =>
    l.points.flatMap((p, i) => (isReaderNote(p.text) ? [] : [i]));
  const [sets, set] = useState<PickSet[]>(() =>
    first
      ? [{ id: first.id, points: idx ? [+idx] : all(first), count: total }]
      : [],
  );
  const [attempt, begin] = useState<Attempt>(),
    [answers, save] = useState<string[]>([]),
    [step, move] = useState(0);
  const mixed = mode === "Campuran",
    full = mode === "Modul penuh";
  const picks = sets.map((x) => ({ ...x, count: mixed ? x.count : total }));
  const left = total - picks.reduce((n, x) => n + x.count, 0);
  const invalid =
    left !== 0 ||
    !Number.isInteger(total) ||
    total < 1 ||
    total > 50 ||
    !picks.length ||
    picks.some(
      (x) => !x.points.length || x.count <= 0 || !Number.isInteger(x.count),
    ) ||
    (mixed && picks.length < 2);
  const update = (s: PickSet) => set(sets.map((x) => (x.id === s.id ? s : x)));
  const start = () =>
    run(async () => {
      const item = await api({
        action: "start",
        total,
        typed,
        picks,
        concept: concept && !typed && total <= 8,
      });
      begin(item);
      move(0);
      save(item.questions.map(() => ""));
      location.replace("#soal");
    });
  if(page==="latihan"&&id==="buku")
    return <Suspense fallback={<p role="status">Menyiapkan latihan buku…</p>}><BookPractice/></Suspense>;
  const books=<a className="btn yellow" href="#latihan/buku"><BookOpen/> Latihan buku bawaan</a>;
  if (!first)
    return (
      <section className="paper stack">
        <h1>Pilih sumber latihan</h1>
        {books}
        <p>Untuk latihan dari modul sendiri, unggah file, periksa isi, lalu setujui hasilnya.</p>
        <a className="btn yellow" href="#materi">
          Buka materi
        </a>
      </section>
    );
  if (page === "hasil" && last)
    return <StudyResult key={last.id} last={last} />;
  if (page === "soal" && attempt) {
    const q = attempt.questions[step],
      count = answers.length;
    const end = step === count - 1,
      answer = answers[step].trim();
    const filled = answers.filter((a) => a.trim()).length;
    const gap = answers.findIndex((a) => !a.trim());
    const submit = end && gap === -1;
    const pick = (v: string) =>
      save(answers.map((x, i) => (i === step ? v : x)));
    function visit(n: number) {
      move(n);
      window.scrollTo(0, 0);
    }
    return (
      <section className="taskSpace stack">
        <div className="row wrap between taskHead">
          <div className="row">
            <span className="stepStar">
              <Star fill="#ffda45" />
            </span>
            <h1 aria-live="polite">
              Soal {step + 1} / {count}
            </h1>
          </div>
          <a className="btn" href="#latihan">
            <LogOut />
            Keluar latihan
          </a>
        </div>
        <div className="row">
          <Progress value={filled / count} />
          <b>{Math.round((100 * filled) / count)}%</b>
        </div>
        <div className="workSpace">
          <form
            className="paper stack taskBody"
            onSubmit={(e) => {
              e.preventDefault();
              if (!answer || busy) return;
              if (!submit) return visit(end ? gap : step + 1);
              run(async () => {
                await api({ action: "finish", id: attempt.id, answers });
                await reload();
                go("hasil");
              });
            }}
          >
            <div className="row between wrap">
              <small className="sourceTag">
                <BookOpen />
                {q.source}
              </small>
              <span className="tag yellow">
                <Zap fill="currentColor" />
                {attempt.mixed ? 12 : 10} XP jika benar
              </span>
            </div>
            <div key={step} className="promptArea stack">
              <h2>
                {q.prompt.includes("_____")
                  ? "Lengkapi kutipan berikut."
                  : "Pilih jawaban yang tepat."}
              </h2>
              <p className="questionText">
                {q.prompt.split("_____").map((part, i) => (
                  <Fragment key={i}>
                    {i > 0 && (
                      <mark className={answer ? "inserted" : ""}>
                        {answer || "_____"}
                      </mark>
                    )}
                    {part}
                  </Fragment>
                ))}
              </p>
              {q.choices.length ? (
                <ChoiceGrid
                  choices={q.choices}
                  selected={q.choices.indexOf(answers[step])}
                  pick={(i) => pick(q.choices[i])}
                  locked={busy}
                />
              ) : (
                <label>
                  Kata yang hilang
                  <input
                    value={answers[step]}
                    placeholder="Ketik jawabanmu"
                    onChange={(e) => pick(e.target.value)}
                    disabled={busy}
                    required
                    maxLength={200}
                  />
                </label>
              )}
              <div
                className={"answerHint " + (answer ? "filled" : "")}
                role="status"
              >
                {answer ? (
                  <>
                    <CircleCheck />
                    Jawaban terisi. Masih bisa diubah.
                  </>
                ) : (
                  <>
                    <Lightbulb />
                    {q.choices.length
                      ? "Pilih satu kata yang paling sesuai."
                      : "Tulis kata sesuai kutipan asli."}
                  </>
                )}
              </div>
            </div>
            <div className="row wrap between taskActions">
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => visit(step - 1)}
                  disabled={busy}
                >
                  <ArrowLeft />
                  Sebelumnya
                </button>
              )}
              <button className="yellow" disabled={!answer || busy}>
                {submit
                  ? "Lihat hasil"
                  : end
                    ? "Isi yang kosong"
                    : "Selanjutnya"}
                {submit ? <Flag /> : <ArrowRight />}
              </button>
            </div>
          </form>
          <section className="stack taskMap">
            <div className="taskCoach">
              <Sticker
                kind={filled === count ? "cup" : answer ? "rocket" : "pal"}
              />
              <strong key={filled}>
                {filled === count
                  ? "Tuntas! Siap lihat hasil?"
                  : filled === 0
                    ? "Ayo, kamu bisa!"
                    : filled >= count / 2
                      ? "Sedikit lagi!"
                      : "Lanjutkan, yuk!"}
              </strong>
            </div>
            <div className="taskNumbers stack">
              <h3>
                <ListChecks /> {filled} dari {count} terisi
              </h3>
              <nav aria-label="Pilih nomor soal">
                {answers.map((v, i) => (
                  <button
                    type="button"
                    key={i}
                    disabled={busy}
                    className={v.trim() ? "answered" : ""}
                    onClick={() => visit(i)}
                    aria-current={step === i ? "step" : undefined}
                    aria-label={
                      "Nomor " + (i + 1) + (v.trim() ? ", terisi" : ", kosong")
                    }
                  >
                    {i + 1}
                  </button>
                ))}
              </nav>
              <small>Pilih nomor untuk meninjau atau mengganti jawaban.</small>
            </div>
          </section>
        </div>
      </section>
    );
  }
  const backToSetup = () => location.replace("#latihan");
  return (
    <>
      {page === "tinjau" && !invalid && (
        <Modal
          title="Tinjau latihan"
          variant="floatSheet readySheet"
          close={backToSetup}
        >
          <div className="sheetScroll">
            <div className="sessionIntro">
              <div>
                <small>{mode}</small>
                <h3>
                  {total} soal · {typed ? "Isian singkat" : "Pilihan ganda"}
                </h3>
                <b>
                  <Zap fill="currentColor" />
                  Hingga {total * (mixed ? 12 : 10)} XP
                </b>
              </div>
              <span className="notebookArt" aria-hidden="true">
                <StickerArt i={1} />
              </span>
            </div>
            <div className="sourceSummary">
              <h3>Sumber latihan</h3>
              {picks.map((p) => {
                const file = ready.find((l) => l.id === p.id)!;
                return (
                  <details
                    key={p.id}
                    open={picks.length === 1 && p.points.length <= 5}
                  >
                    <summary>
                      <BookOpen />
                      <span>
                        {file.fileName}
                        <small>{p.points.length} poin dipilih</small>
                      </span>
                      <b>{p.count} soal</b>
                      <ChevronDown />
                    </summary>
                    <ol>
                      {[...p.points]
                        .sort((a, b) => a - b)
                        .map((i) => (
                          <li key={i}>
                            <span>{i + 1}</span>
                            {file.points[i]?.title}
                          </li>
                        ))}
                    </ol>
                  </details>
                );
              })}
              {ai && !typed && total <= 8 && (
                <label className="row">
                  <input
                    type="checkbox"
                    checked={concept}
                    onChange={(e) => conceptMode(e.target.checked)}
                  />
                  Soal pemahaman AI · Kirim kutipan terpilih ke penyedia AI
                </label>
              )}
              <p className="explainScore">
                <Lightbulb />{" "}
                <span>
                  Setiap jawaban benar bernilai{" "}
                  {mixed ? "12 XP termasuk bonus Campuran" : "10 XP"}.{" "}
                  {concept && !typed && total <= 8
                    ? "Cek penjelasan AI dengan sumber setelah selesai."
                    : typed
                      ? "Isikan kata sesuai teks asli."
                      : "Kalau pilihan kurang, kamu akan diminta mengetik jawaban."}
                </span>
              </p>
              {error && (
                <p role="alert" className="warn">
                  {error}
                </p>
              )}
            </div>
          </div>
          <div className="sheetActions">
            <button type="button" onClick={backToSetup} disabled={busy}>
              Ubah pilihan
            </button>
            <button disabled={busy} className="yellow" onClick={start}>
              {busy ? "Menyiapkan…" : "Mulai latihan"}
              <ArrowRight />
            </button>
          </div>
        </Modal>
      )}
      <section className="sea">
        {page==="latihan"&&books}
        <div className="bluePanel stack practicePlan">
          <h1>
            <BookOpen /> Pilih modul latihan
          </h1>
          <div className="setGrid">
            <div className="stack">
              <div className="modePick">
                {["Modul penuh", "Fokus poin", "Campuran"].map((m) => (
                  <button
                    key={m}
                    aria-pressed={m === mode}
                    className={m === mode ? "yellow" : ""}
                    onClick={() => {
                      choose(m);
                      set([{ id: first.id, points: all(first), count: total }]);
                    }}
                  >
                    <b>{m}</b>
                    <small>
                      {m === "Campuran"
                        ? "Gabung beberapa file"
                        : m === "Fokus poin"
                          ? "Pilih bagian tertentu"
                          : "Semua poin satu file"}
                    </small>
                  </button>
                ))}
              </div>

              <h2>Pilih sumber</h2>
              {ready.map((l) => {
                const p = sets.find((v) => v.id === l.id);
                return (
                  <section className="paper stack" key={l.id}>
                    <div className="row between wrap">
                      <button
                        className={p ? "yellow" : ""}
                        aria-pressed={!!p}
                        onClick={() => {
                          const item = {
                            id: l.id,
                            points: all(l),
                            count: Math.max(1, left),
                          };
                          set(
                            !mixed
                              ? [item]
                              : p
                                ? sets.filter((v) => v.id !== l.id)
                                : [...sets, item],
                          );
                        }}
                      >
                        {p ? <Check /> : <BookOpen />}
                        {l.fileName}
                      </button>
                      {p && mixed && (
                        <label className="row">
                          Jatah soal
                          <input
                            className="qty"
                            type="number"
                            min={1}
                            value={p.count || ""}
                            onChange={(e) =>
                              update({ ...p, count: +e.target.value })
                            }
                          />
                        </label>
                      )}
                    </div>
                    {p && !full && (
                      <>
                        <button
                          onClick={() =>
                            update({
                              ...p,
                              points:
                                p.points.length === all(l).length ? [] : all(l),
                            })
                          }
                        >
                          {p.points.length === all(l).length
                            ? "Kosongkan pilihan"
                            : "Semua poin"}
                        </button>
                        <div className="roll">
                          {l.points.map((v, i) =>
                            isReaderNote(v.text) ? null : (
                              <label className="row tick" key={i}>
                                <input
                                  type="checkbox"
                                  checked={p.points.includes(i)}
                                  onChange={() =>
                                    update({
                                      ...p,
                                      points: p.points.includes(i)
                                        ? p.points.filter((n) => n !== i)
                                        : [...p.points, i],
                                    })
                                  }
                                />
                                {i + 1}. {v.title}
                              </label>
                            ),
                          )}
                        </div>
                      </>
                    )}
                  </section>
                );
              })}
            </div>
            <div className="stack">
              <h2>Pengaturan soal</h2>
              {ai && (
                <small>
                  Untuk soal pemahaman AI, pilih 1–8 soal pilihan ganda dan
                  aktifkan AI saat meninjau latihan.
                </small>
              )}{" "}
              <div className="paper stack">
                <div className="row wrap between">
                  <h2>Jumlah soal</h2>
                  <div className="row wrap">
                    {[10, 20, 30].map((n) => (
                      <button
                        key={n}
                        className={n === total ? "yellow" : ""}
                        onClick={() => count(n)}
                      >
                        {n}
                      </button>
                    ))}
                    <input
                      className="qty"
                      aria-label="Jumlah khusus"
                      type="number"
                      min={1}
                      max={50}
                      value={total || ""}
                      onChange={(e) => count(+e.target.value)}
                    />
                  </div>
                </div>
                <div className="row wrap between">
                  <h2>Jenis soal</h2>
                  <div className="row wrap">
                    {["Pilihan ganda", "Isian singkat"].map((label, i) => (
                      <button
                        key={label}
                        className={!!i === typed ? "yellow" : ""}
                        onClick={() => type(!!i)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {!invalid && (
                <div className="previewStrip">
                  <span className="bookPal" aria-hidden="true" />
                  <div>
                    <b>
                      {total} soal · Maks. {total * (mixed ? 12 : 10)} XP
                    </b>
                    <p>
                      {mixed
                        ? "Bonus 20% untuk setiap jawaban benar."
                        : "Jawab benar untuk mendapat 10 XP per soal."}
                    </p>
                  </div>
                </div>
              )}
              {invalid && (
                <p className="warn">
                  {total < 1 || total > 50
                    ? "Jumlah soal 1–50."
                    : left > 0
                      ? "Kurang " + left + " soal. Tambah jatah modul."
                      : left < 0
                        ? "Kelebihan " + -left + " soal. Kurangi jatah."
                        : mixed && sets.length < 2
                          ? "Pilih minimal dua modul untuk Campuran."
                          : "Setiap modul perlu poin dan jatah soal."}
                </p>
              )}
              <button
                className="yellow"
                disabled={invalid}
                onClick={() => go("tinjau")}
              >
                Tinjau latihan
                <ArrowRight />
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
