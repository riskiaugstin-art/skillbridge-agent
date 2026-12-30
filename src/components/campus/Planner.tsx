import {PointPicker} from "./PointPicker";
import { api } from "./Study";
import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock3,
  CalendarDays,
  Settings2,
  Sparkles,
  Target,
  Undo2,
} from "lucide-react";
import type { Home } from "@/lib/study/campus";
import { norm } from "@/lib/study/practice";
import { Banner } from "./Board";
import { Modal } from "./ui";
const days = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
type Session = {
  day: string;
  time: string;
  id: string;
  point: number;
  done: boolean;
  minutes: number;
};
const duration = (n: number) =>
  [
    n >= 60 ? Math.floor(n / 60) + " jam" : "",
    n % 60 ? (n % 60) + " menit" : "",
  ]
    .filter(Boolean)
    .join(" ") || "0 menit";
const sum = (s: Session[]) => s.reduce((n, x) => n + x.minutes, 0);
export function Planner({
  data,
  mentor,
  reload,
}: {
  data: Home;
  mentor: boolean;
  reload: () => Promise<void>;
}) {
  const lessons = data.lessons.filter((l) => l.status === "READY"),
    key = "plan:" + data.user.id + ":" + data.week;
  const cloud = data.saved.find((x) => x.slot === data.week);
  const [saving, lock] = useState(false);
  const [sessions, apply] = useState<Session[]>(() => {
    try {
      if (cloud) return cloud.data as Session[];
      return JSON.parse(localStorage.getItem(key) || "[]").map(
        (s: Session) => ({ ...s, minutes: s.minutes || 30 }),
      );
    } catch {
      return [];
    }
  });
  const done = sessions.filter((s) => s.done),
    spent = sum(done),
    goal = sum(sessions),
    accountMinutes = (data.agent.roadmap?.weeklyHoursTarget ?? 0) * 60,
    weeklyTarget = accountMinutes || goal,
    progress = weeklyTarget
      ? Math.min(100, Math.round((100 * spent) / weeklyTarget))
      : 0;
  const wrong =
    data.last?.questions.findIndex(
      (q, i) => q.key !== norm(data.last!.answers[i]),
    ) ?? -1;
  const problem = data.last?.questions[wrong],
    pending = sessions.find((s) => !s.done);
  const next = pending || problem || sessions[0];
  const [id, set] = useState(next?.id || lessons[0]?.id),
    [point, focus] = useState(next?.point || 0);
  const [time, clock] = useState(pending?.time || "19:00"),
    [mins, amount] = useState(goal || Math.min(1680, accountMinutes || 120)),
    [chosen, choose] = useState(() =>
      pending
        ? sessions.filter((s) => !s.done).map((s) => s.day)
        : days.slice(0, Math.min(7, Math.max(3, Math.ceil(mins / 180)))),
    );
  const [draft, type] = useState(""),
    [error, fail] = useState(""),
    [proposal, show] = useState<Session[]>(),
    [manual, open] = useState(false),
    [day, pick] = useState("");
  const selected = lessons.find((l) => l.id === id) || lessons[0];
  const title = (s: { id: string; point: number }) =>
    lessons.find((l) => l.id === s.id)?.points[s.point]?.title;
  const save = async (list: Session[]) => {
    if (saving) return;
    lock(true);
    try {
      await api({
        action: "sync",
        slot: data.week,
        version: cloud?.version || 0,
        data: list,
      });
      await reload();
      apply(list);
      show(undefined);
      fail("");
      pick("");
    } catch (err) {
      fail((err as Error).message);
      show(undefined);
    } finally {
      lock(false);
    }
  };
  const create = () => {
    const text = draft.toLowerCase(),
      hours = text.match(/(\d+(?:[.,]\d+)?)\s*jam\b/),
      minutes = text.match(/(\d+)\s*menit/),
      at = text
        .replace(/\d+\s*jam\b/, "")
        .match(/(?:jam|pukul)\s*(\d{1,2})(?:[:.](\d{2}))?/);
    const total =
      hours || minutes
        ? Math.round(Number(hours?.[1].replace(",", ".") || 0) * 60) +
          Number(minutes?.[1] || 0)
        : mins;
    const named = days.filter((d) => text.includes(d.toLowerCase()));
    const slots = days.filter(
      (d) =>
        (named.length ? named : chosen).includes(d) &&
        !done.some((s) => s.day === d),
    );
    const when = at ? at[1].padStart(2, "0") + ":" + (at[2] || "00") : time;
    const match = selected.points.findIndex(
      (p) => p.title.length > 2 && text.includes(p.title.toLowerCase()),
    );
    if (!slots.length)
      return fail("Pilih hari yang belum selesai melalui Atur sesi.");
    if (
      !Number.isInteger(total) ||
      total - spent < slots.length * 5 ||
      total - spent > slots.length * 240
    )
      return fail(
        "Sediakan 5 sampai 240 menit per sesi di luar waktu yang sudah selesai. Sesuaikan durasi atau hari.",
      );
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(when))
      return fail("Periksa jam belajar. Gunakan format 24 jam.");
    if (text.trim() && !hours && !minutes && !named.length && !at && match < 0)
      return fail(
        "Sebutkan durasi, hari, jam atau nama poin yang ada di modul.",
      );
    const remaining = total - spent;
    if (
      Number(when.slice(0, 2)) * 60 +
        Number(when.slice(3)) +
        Math.ceil(remaining / slots.length) >
      1440
    )
      return fail("Sesi melewati tengah malam. Mulai lebih awal.");
    const list = slots.map((d, i) => ({
      day: d,
      time: when,
      id: selected.id,
      point: match < 0 ? point : match,
      minutes:
        Math.floor(remaining / slots.length) +
        Number(i < remaining % slots.length),
      done: false,
    }));
    fail("");
    show(
      [...done, ...list].sort(
        (a, b) => days.indexOf(a.day) - days.indexOf(b.day),
      ),
    );
  };
  const changeSession = (s: Session, patch: Partial<Session>) =>
    show(proposal?.map((x) => (x === s ? { ...s, ...patch } : x)));
  const timeError = proposal?.some(
    (s) =>
      !s.time ||
      Number(s.time.slice(0, 2)) * 60 + Number(s.time.slice(3)) + s.minutes >
        1440,
  );
  const priorities = data.recommendations.filter((t) =>
    lessons.some((l) => l.id === t.id && l.points[t.point]),
  );
  const suggested = () => {
    const now = new Date().toLocaleTimeString("en-GB", {timeZone:"Asia/Jakarta", hour:"2-digit",minute:"2-digit"});
    const openDays = days.filter(
      (d, i) =>
        (i > data.today || (i === data.today && time > now)) &&
        !sessions.some((s) => s.day === d),
    );
    const list = openDays
      .slice(0, Math.min(3, priorities.length))
      .map((day, i) => {
        const t = priorities[i];
        return {
          day,
          id: t.id,
          point: t.point,
          minutes: Math.min(25, 5 + t.miss * 5),
          done: false,
          time,
        };
      });
    if (!list.length)
      return fail(
        "Semua hari tersisa sudah terisi. Edit jadwal untuk mengganti sesi.",
      );
    show(
      [...sessions, ...list].sort(
        (a, b) => days.indexOf(a.day) - days.indexOf(b.day),
      ),
    );
  };
  const active = sessions.filter((s) => !day || s.day === day);
  return (
    <>
      <Banner plan data={data} />
      {error && (
        <p role="alert" className="warn">
          {error}
        </p>
      )}
      {priorities.length > 0 && (
        <section className="paper stack mentorDesk">
          <h2>
            <Sparkles /> Usulan Mentor
          </h2>
          <p>
            {mentor ? "Ayo jadwalkan latihan lanjutan. " : ""}Berdasarkan hingga
            lima latihan terakhir, mulai dari poin yang paling sering terlewat.
            Jadwal lama tetap ada.
          </p>
          {priorities.slice(0, 3).map((t) => (
            <a key={t.id + t.point} href={"#review/" + t.id + "/" + t.point}>
              {t.source} · {t.total - t.miss}/{t.total} benar
            </a>
          ))}
          <button className="yellow" onClick={suggested}>
            Tinjau sesi Mentor
          </button>
        </section>
      )}
      {saving && <p role="status">Menyimpan ke akun…</p>}
      {data.agent.roadmap && (
        <div className="paper row wrap roadmapLink">
          <Target />
          <span className="grow">
            <b>{data.agent.roadmap.title}</b>
            <small>
              {data.agent.roadmap.targetRole} · Target akun{" "}
              {data.agent.roadmap.weeklyHoursTarget} jam/minggu
            </small>
          </span>
          <a href="#agen" className="btn yellow">
            Atur target
            {data.agent.pending.length
              ? " · " + data.agent.pending.length + " usulan"
              : ""}
          </a>
        </div>
      )}
      <div className="planGrid">
        <section className="paper stack goal">
          <h2>
            <Target />
            Progres minggu ini
          </h2>
          <div className="row">
            <div
              key={spent}
              className="donut"
              style={{
                background:
                  "conic-gradient(#10746e " + progress + "%,#dfeaf7 0)",
              }}
            >
              <b>{progress}%</b>
            </div>
            <div>
              <strong>{duration(weeklyTarget)}</strong>
              <p>
                {goal
                  ? duration(goal) + " terjadwal"
                  : "Belum ada sesi terjadwal"}
              </p>
              <small>
                {spent} dari {weeklyTarget} menit selesai
              </small>
            </div>
          </div>
          <div className="nextUp">
            <h3>Fokus berikutnya</h3>
            <b>
              {next
                ? title(next)
                : selected?.points[0]?.title || "Mulai dengan satu materi"}
            </b>
            <p>
              {pending
                ? pending.day +
                  " · " +
                  pending.time +
                  " WIB · " +
                  duration(pending.minutes)
                : problem
                  ? "Jawaban soal ke-" +
                    (wrong + 1) +
                    " di latihan terakhir belum tepat. Baca kembali poin ini."
                  : !selected
                    ? "Unggah dan setujui modul untuk mengatur sesi."
                    : goal
                      ? "Semua sesi selesai. Kerja bagus!"
                      : "Atur hari dan waktu yang paling nyaman buatmu."}
            </p>
            {selected ? (
              <a
                href={
                  "#review/" +
                  (next?.id || selected.id) +
                  "/" +
                  (next?.point || 0)
                }
              >
                Buka poin <ArrowRight size={16} />
              </a>
            ) : (
              <a className="btn yellow" href="#materi">
                Buka materi
              </a>
            )}
          </div>
        </section>
        <section className="paper stack suggest">
          <h2>
            <Sparkles />
            Asisten jadwal <span className="tag mint">Mingguan</span>
          </h2>
          <label>
            Apa yang ingin kamu ubah?
            <textarea
              value={draft}
              onChange={(e) => type(e.target.value)}
              placeholder="Belajar 3 jam seminggu, Senin, Rabu dan Jumat pukul 19.00."
              maxLength={350}
            />
          </label>
          <small>
            Aturan lokal membaca durasi, nama hari, jam dan judul poin. Periksa
            hasilnya sebelum menerapkan.
          </small>
          {accountMinutes > 1680 && (
            <small>
              Agenda lokal memuat satu sesi per hari, maksimal 28 jam per
              minggu. Sisanya bisa dipelajari di luar agenda.
            </small>
          )}
          <div className="row wrap presets">
            {accountMinutes > 0 &&
              accountMinutes <= 1680 &&
              spent < accountMinutes && (
                <button
                  className="mint"
                  onClick={() => {
                    const available = days.filter(
                      (day) => !done.some((s) => s.day === day),
                    );
                    amount(accountMinutes);
                    type(duration(accountMinutes));
                    choose(
                      available.slice(
                        0,
                        Math.min(
                          7,
                          Math.max(
                            3,
                            Math.ceil((accountMinutes - spent) / 180),
                          ),
                        ),
                      ),
                    );
                    fail("");
                  }}
                >
                  Pakai target · {duration(accountMinutes)}
                </button>
              )}
            {["2 jam", "3 jam", "Sabtu, Minggu"].map((v) => (
              <button key={v} onClick={() => type(v)}>
                {v}
              </button>
            ))}
          </div>
          {selected && (
            <>
              <button
                className="adjust"
                aria-expanded={manual}
                onClick={() => open(!manual)}
              >
                <Settings2 size={18} />
                {manual ? "Tutup pengaturan" : "Atur sesi"} · {chosen.length}{" "}
                hari · {time}
              </button>
              <small>
                {selected.fileName} · {selected.points[point]?.title}
              </small>
            </>
          )}

          <button className="blue" disabled={!selected} onClick={create}>
            Buat usulan <ArrowRight />
          </button>
        </section>
      </div>
      {selected && manual && (
        <section className="paper stack editor">
          <h2>Atur sesi</h2>
          <div className="halves">
            <label>
              Modul
              <select
                value={selected.id}
                onChange={(e) => {
                  set(e.target.value);
                  focus(0);
                }}
              >
                {lessons.map((l) => (
                  <option value={l.id} key={l.id}>
                    {l.fileName}
                  </option>
                ))}
              </select>
            </label>
            <div>Fokus poin<PointPicker points={selected.points} current={point} pick={focus}/></div>
            <label>
              Target mingguan dalam menit
              <input
                type="number"
                value={mins || ""}
                min={5}
                max={1680}
                onChange={(e) => amount(+e.target.value)}
              />
            </label>
            <label>
              Jam mulai WIB
              <input
                type="time"
                value={time}
                onChange={(e) => clock(e.target.value)}
              />
            </label>
          </div>
          <div className="row wrap">
            {days.map((d) => (
              <button
                key={d}
                disabled={done.some((s) => s.day === d)}
                aria-pressed={chosen.includes(d)}
                className={chosen.includes(d) ? "yellow" : ""}
                onClick={() =>
                  choose(
                    chosen.includes(d)
                      ? chosen.filter((x) => x !== d)
                      : [...chosen, d],
                  )
                }
              >
                {d}
              </button>
            ))}
          </div>
          <small>
            Permintaan tertulis akan didahulukan. Kosongkan teks asisten untuk
            memakai pengaturan ini saja.
          </small>
          <button className="yellow" onClick={create}>
            Tinjau jadwal
          </button>
        </section>
      )}
      <section className="paper stack agenda">
        <div className="row wrap between">
          <h2>
            <CalendarDays />
            Agenda minggu ini
          </h2>
          <small>
            {!!done.length && <CheckCircle2 />} {done.length}/{sessions.length}{" "}
            sesi selesai
          </small>
        </div>
        <div className="days">
          {days.map((d, i) => {
            const item = sessions.find((s) => s.day === d);
            const date = new Date(Date.parse(data.week) + 86400000 * i);
            return (
              <button
                aria-label={d}
                aria-pressed={day === d}
                key={d}
                onClick={() => pick(day === d ? "" : d)}
                className={
                  (item?.done ? "checked " : item ? "planned " : "") +
                  (data.today === i ? "today" : "")
                }
              >
                <span>{d.slice(0, 3)}</span>
                <b>{date.getUTCDate()}</b>
                {item?.done ? <Check size={15} /> : <i />}
              </button>
            );
          })}
        </div>
        {!active.length && (
          <p>
            {day
              ? day + " belum punya sesi."
              : "Belum ada sesi terjadwal. Buat usulan untuk mengisi minggu ini."}
          </p>
        )}
        {active.map((s) => (
          <article
            key={s.day}
            className={"row between wrap agendaRow " + (s.done ? "done" : "")}
          >
            <div className="grow">
              <small>
                <Clock3 size={15} /> {s.day} · {s.time} WIB ·{" "}
                {duration(s.minutes)}
              </small>
              <h3>{title(s)}</h3>
              <small>{lessons.find((l) => l.id === s.id)?.fileName}</small>
            </div>
            <a className="btn" href={"#review/" + s.id + "/" + s.point}>
              <BookOpen />
              Baca
            </a>
            <a className="btn yellow" href={"#latihan/" + s.id + "/" + s.point}>
              Latihan
            </a>
            <button
              className={s.done ? "mint" : "blue"}
              onClick={() =>
                save(
                  sessions.map((x) => (x === s ? { ...x, done: !s.done } : x)),
                )
              }
            >
              {s.done ? (
                <>
                  <Undo2 />
                  Batalkan selesai
                </>
              ) : (
                <>
                  <CheckCircle2 />
                  Tandai selesai
                </>
              )}
            </button>
          </article>
        ))}
        <small>
          Mulai {data.week} ·{" "}
          {cloud
            ? "Tersinkron di akunmu."
            : "Terapkan usulan untuk menyimpan di akun."}{" "}
          Progres berdasarkan durasi sesi yang kamu tandai selesai.
        </small>
      </section>
      {proposal && (
        <Modal title="Tinjau usulan" close={() => show(undefined)}>
          <div className="paper stack">
            <h2>{duration(sum(proposal))} per minggu</h2>
            <p>
              Usulan ini mengganti sesi yang belum selesai. Sesi yang selesai
              dipertahankan.
            </p>
            {proposal.map((s) => (
              <article className="strip" key={s.day}>
                <b>
                  {s.day} · {s.time} WIB · {duration(s.minutes)}
                </b>
                <p>
                  {title(s)} {s.done ? "✓" : ""}
                </p>
                {!s.done && (
                  <details className="customSlot">
                    <summary>Sesuaikan sesi</summary>
                    <label>
                      Jam mulai {s.day}
                      <input
                        type="time"
                        value={s.time}
                        onChange={(e) =>
                          changeSession(s, { time: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Modul {s.day}
                      <select
                        value={s.id}
                        onChange={(e) =>
                          changeSession(s, { id: e.target.value, point: 0 })
                        }
                      >
                        {lessons.map((l) => (
                          <option value={l.id} key={l.id}>
                            {l.fileName}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div>Poin {s.day}<PointPicker points={lessons.find(l=>l.id===s.id)?.points||[]} current={s.point} pick={point=>changeSession(s,{point})}/></div>
                  </details>
                )}
              </article>
            ))}
            <div className="row between wrap">
              {timeError && (
                <p role="alert" className="warn">
                  Isi jam sesi agar berakhir paling lambat tengah malam.
                </p>
              )}
              <button onClick={() => show(undefined)}>Batal</button>
              <button
                className="yellow"
                disabled={timeError || saving}
                onClick={() => {
                  save(proposal);
                  set(proposal.find((s) => !s.done)?.id || id);
                  amount(sum(proposal));
                  choose(proposal.filter((s) => !s.done).map((s) => s.day));
                  clock(proposal.find((s) => !s.done)?.time || time);
                  focus(proposal.find((s) => !s.done)?.point || 0);
                  open(false);
                  type("");
                }}
              >
                Terapkan
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
