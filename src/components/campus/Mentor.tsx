import { useState } from "react";
import { BookOpen, CalendarPlus, Sparkles, Target } from "lucide-react";
import { norm, type Result } from "@/lib/study/practice";
import { focusPoints } from "@/lib/study/coach";

export function Mentor({ last }: { last: Result }) {
  const [reply, set] = useState(""),
    [busy, wait] = useState(false);
  const [chosen, choose] = useState<number>();
  const topics = focusPoints([last]),
    index = chosen ?? topics[0]?.index,
    q = last.questions[index],
    top = topics.find((t) => t.id === q?.id && t.point === q?.point);
  if (!top) return null;
  const wrong = norm(last.answers[index]) !== q.key,
    minutes = top.miss ? Math.min(25, 5 + top.miss * 5) : 5;
  async function explain() {
    wait(true);
    try {
      const response = await fetch("/api/campus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mentor",
          id: last.id,
          index,
        }),
      });
      const data = await response.json();
      set(data.reply || data.error);
    } catch {
      set("Koneksi terputus. Coba lagi.");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="paper mentorDesk">
      <div className="mentorIntro">
        <img src="/maskot.svg" alt="" width="84" height="84" />
        <div>
          <strong>
            <Sparkles size={18} /> Mentor belajar
          </strong>
          <h2>
            {wrong
              ? "Yuk, bedah soal " + (index + 1)
              : "Tepat! Coba tanpa petunjuk."}
          </h2>
          <p>
            {top.miss
              ? top.miss +
                " dari " +
                top.total +
                " jawaban pada poin ini perlu diulang."
              : "Pertahankan ingatanmu dengan latihan singkat."}{" "}
            Sisihkan {minutes} menit untuk {top.source}.
          </p>
        </div>
      </div>
      <label className="row wrap">
        Pilih soal untuk dibahas
        <select
          value={index}
          disabled={busy}
          onChange={(e) => {
            choose(+e.target.value);
            set("");
          }}
        >
          {last.questions.map((item, i) => (
            <option key={i} value={i}>
              Soal {i + 1} ·{" "}
              {norm(last.answers[i]) === item.key ? "Benar" : "Perlu diulang"}
            </option>
          ))}
        </select>
      </label>
      <div className="mentorFocus">
        <div>
          <b>{q.prompt}</b>
          <p>
            Jawabanmu <strong>{last.answers[index]}</strong> · Kunci{" "}
            <strong>{q.key}</strong>
          </p>
          <p>{q.explanation || q.excerpt}</p>
          <a href={"#review/" + top.id + "/" + top.point}>
            <BookOpen size={16} /> Baca sumber
          </a>
        </div>
        <div>
          {topics.slice(0, 3).map((t) => (
            <div key={t.id + ":" + t.point}>
              <small>
                {t.source} · {t.total - t.miss}/{t.total} benar
              </small>
              <progress max={t.total} value={t.total - t.miss} />
            </div>
          ))}
        </div>
      </div>
      <div className="row wrap">
        <a
          className="btn yellow"
          href={"#latihan/" + top.id + "/" + top.point + "/mentor"}
        >
          <Target />
          Latih poin ini
        </a>
        <a className="btn" href="#plan/mentor">
          <CalendarPlus />
          Susun sesi di Plan
        </a>
        <button className="blue" onClick={explain} disabled={busy}>
          <Sparkles />
          {busy ? "Menelaah…" : "Bahas dengan AI"}
        </button>
      </div>
      {reply ? (
        <p className="mentorReply" role="status">
          {reply}
        </p>
      ) : (
        <small>
          Bahas dengan AI mengirim soal, jawaban dan kutipan ini ke penyedia AI.
          Cocokkan penjelasannya dengan sumber.
        </small>
      )}
    </section>
  );
}
