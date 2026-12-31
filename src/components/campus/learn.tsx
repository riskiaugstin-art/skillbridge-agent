import {computeRankFromXp,SUMUHUN_TIERS} from "@/lib/study/rank-system";
import { Challenges } from "./Challenges";
import { useEffect, useState } from "react";
import {
  Clock3,
  ExternalLink,
  Heart,
  Play,
  Plus,
  Swords,
  Trophy,
  ArrowRight,
  BookOpen,
  Bot,
  Check,
  Flag,
  Flame,
  LibraryBig,
  ListChecks,
  RotateCcw,
  Shuffle,
  Timer,
  Users,
  UserRound,
  X,
  Zap,
} from "lucide-react";
import { FinishBanner, AnswerReview, type ReviewItem } from "./Rewards";
import {Arcade,PickArena} from "./Arcade";
import { go, useApp } from "./model";
import { Header, Progress, Ring } from "./ui";
import { ChoiceGrid } from "./practice";
import { question } from "./questions";
import { CONTACT, DURATION, type Action } from "./boxing";
function extract(raw: string) {
  try {
    const url = new URL(raw);
    if (!["https:", "http:"].includes(url.protocol)) return "";
    const host = url.hostname.replace(/^(m\.|www\.)/, "");
    const id =
      host === "youtu.be"
        ? url.pathname.slice(1)
        : host === "youtube.com"
          ? url.pathname === "/watch"
            ? url.searchParams.get("v")
            : url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1]
          : "";
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : "";
  } catch {
    return "";
  }
}
const samples: { id: string; title: string }[] = [];
const url = (id: string) => "https://www.youtube.com/watch?v=" + id;
function Thumb({ id }: { id: string }) {
  const [failed, set] = useState(false);
  return (
    <div className="thumb">
      {!failed && (
        <img
          onError={() => set(true)}
          alt=""
          src={"https://i.ytimg.com/vi/" + id + "/hqdefault.jpg"}
        />
      )}
      <Play fill="white" />
    </div>
  );
}
export function Videos({
  add,
  sync,
}: {
  add: boolean;
  sync: (v: typeof samples) => Promise<void>;
}) {
  const { videos, notify } = useApp(),
    [raw, set] = useState(""),
    [title, name] = useState(""),
    [error, warn] = useState("");
  const id = extract(raw.trim());
  useEffect(() => {
    if (!id) return;
    const abort = new AbortController();
    const wait = setTimeout(() => {
      fetch(
        "https://www.youtube.com/oembed?format=json&url=" +
          encodeURIComponent(url(id)),
        { signal: abort.signal, credentials: "omit" },
      )
        .then((r) => r.json())
        .then((o) => {
          if (typeof o.title === "string" && !abort.signal.aborted)
            name((prev) => prev || o.title);
        })
        .catch(() => {});
    }, 400);
    return () => {
      clearTimeout(wait);
      abort.abort();
    };
  }, [id]);
  return (
    <section className="surface stack">
      <div className="row between wrap">
        <h2>{add ? "Simpan link YouTube" : "Koleksi video"}</h2>
        <a className="btn yellow" href={add ? "#video" : "#tambah-video"}>
          {!add && <Plus />}
          {add ? "Lihat Koleksi" : "Tambah Link"}
        </a>
      </div>
      {add ? (
        <form
          className="paper stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!id) return warn("Masukkan tautan video YouTube yang valid.");
            if ([...videos, ...samples].some((v) => v.id === id))
              return warn("Video ini sudah ada di koleksi.");
            try {
              await sync([
                {
                  id,
                  title: title.trim() || "Video belajar " + (videos.length + 1),
                },
                ...videos,
              ]);
            } catch (err) {
              return warn((err as Error).message);
            }
            notify("Video ditambahkan.");
            go("video");
          }}
        >
          <label>
            Link YouTube
            <input
              value={raw}
              onChange={(e) => {
                set(e.target.value);
                name("");
                warn("");
              }}
              placeholder="https://www.youtube.com/watch?v=…"
              required
            />
          </label>
          {id && <Thumb key={id} id={id} />}
          <label>
            Judul video
            <input
              maxLength={300}
              value={title}
              onChange={(e) => name(e.target.value)}
              placeholder="Judul otomatis atau isi sendiri"
            />
          </label>
          {error && (
            <p role="alert" className="pink feedback">
              {error}
            </p>
          )}
          <button className="yellow">Simpan Link</button>
        </form>
      ) : (
        <div className="halves">
          {!videos.length && (
            <div className="paper">
              Belum ada video. Tambahkan tautan YouTube pertama.
            </div>
          )}
          {[...videos, ...samples].map((v) => (
            <a
              key={v.id}
              className="paper stack video-card"
              href={url(v.id)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Thumb id={v.id} />
              <strong>{v.title}</strong>
              <span className="btn red">
                Buka di YouTube
                <ExternalLink />
              </span>
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
export function Setup({ peer,player }: { peer?: string;player?:{id:string;xp:number;isPublicProfile:boolean} }) {
  const [mode,change]=useState(player?(peer==="public"?"Publik":"Teman"):"Bot");
  const tier=computeRankFromXp(player?.xp||0);
  const { battle: b, setBattle: set, lessons } = useApp();
  const selectedLesson = lessons[b.module];
  const human=player && mode!=="Bot";
  return (
    <section className="battleLobby stack">
      <div className="lobbyTop row between wrap">
        <div className="row">
          <span className="duelEmblem">
            <Swords />
          </span>
          <div>
            <div className="miniTitle">Arena belajar</div>
            <h1>Battle soal</h1>
          </div>
        </div>
        <div className="row wrap">
          <span className="tag">
            <Users />1 lawan 1
          </span>
          <span className="tag">
            {human?<><Users/>{mode} · 5 soal</>:<><Bot/>Bot Raka · Simulasi</>}
          </span>
        </div>
      </div>
      <div className="halves arenaGrid">
        <div className="paper lobbyConfig stack">
          <h2>Atur pertandingan</h2>
          <PickArena/>
          <div className="stack configGroup"><h3><Users/> Jenis lawan</h3>
          {player?<nav className="duelModes" aria-label="Mode duel">{["Teman","Publik","Bot"].map(m=><button key={m} className={mode===m?"yellow":""} aria-pressed={mode===m} onClick={()=>change(m)}>{m}</button>)}</nav>:<small>Bot Raka · Masuk untuk bermain dengan teman atau publik.</small>}
          </div>
          {human?<Challenges peer={peer==="public"?undefined:peer} player={player} mode={mode}/>:<>
                <label className="stack configGroup">Tier bot
        <select value={b.tier} onChange={e=>set({...b,tier:Number(e.target.value)})}>
          {SUMUHUN_TIERS.map(t=><option value={t.tierNumber} key={t.name}>{t.name}{tier.tierNumber===t.tierNumber?" (tier kamu)":""}</option>)}
        </select>
      </label>

          <div className="stack configGroup">
            <h3>
              <BookOpen />
              Sumber soal
            </h3>
            <div className="halves">
              {["Umum", "Modul contoh"].map((s, i) => (
                <button
                  type="button"
                  className={Number(b.module !== -1) === i ? "yellow" : ""}
                  aria-pressed={Number(b.module !== -1) === i}
                  key={s}
                  onClick={() => set({ ...b, module: i ? 0 : -1 })}
                >
                  {i ? <LibraryBig /> : <Shuffle />}
                  {s}
                </button>
              ))}
            </div>
            {selectedLesson ? (
              <label>
                Pilih modul
                <select
                  value={b.module}
                  onChange={(e) => set({ ...b, module: +e.target.value })}
                >
                  {lessons.map((l, i) => (
                    <option value={i} key={i}>
                      {l.filename}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <small>Gabungan pecahan, persentase, dan perbandingan.</small>
            )}
          </div>
          <div className="stack configGroup">
            <h3>
              <Clock3 />
              Batas waktu
            </h3>
            <div className="halves">
              {[180, 300].map((v) => (
                <button
                  type="button"
                  key={v}
                  className={b.duration === v ? "yellow" : ""}
                  aria-pressed={b.duration === v}
                  onClick={() => set({ ...b, duration: v })}
                >
                  {v === 180 ? <Zap /> : <Timer />}
                  {v / 60} menit
                </button>
              ))}
            </div>
          </div>
          <div className="arenaStart stack">
            <div
              className="matchSummary"
              role="status"
              key={b.module + ":" + b.duration}
            >
              <span>
                <ListChecks />
                10 soal
              </span>
              <span>
                <Clock3 />
                {b.duration / 60} menit
              </span>
              <span>
                <Heart fill="#ff737c" />
                100 HP
              </span>
            </div>
            <a className="btn large blue" href="#lawan">
              <Swords />
              Mulai Bermain
              <ArrowRight />
            </a>
          </div>
          </>}
        </div>
        <div className="paper stack arenaPreview">
          <div className="row between vsLine">
            <strong>
              <UserRound /> Kamu
            </strong>
            <b>VS</b>
            <strong>
              {human?<>{mode}<Users/></>:<>Bot Raka <Bot/></>}
            </strong>
          </div>
          <Arcade preview key={b.arena} mine={0} rival={0} max={human?5:10}/>
          <div className="matchRules">
            <p>
              <span className="mint">
                <Check />
              </span>
              <span>
                <b>Benar</b> {b.arena===1?"memajukan roket satu petak.":b.arena===2?"menarik bendera ke sisimu.":human?"menghasilkan satu pukulan dan satu poin.":"mengurangi 10 HP lawan."}
              </span>
            </p>
            <p>
              <span className="pink">
                <X />
              </span>
              <span>
                <b>Salah</b> langsung lanjut ke soal berikutnya.
              </span>
            </p>
            <p>
              <span className="yellow">
                <Trophy />
              </span>
              <span>
                {human?<><b>Skor tertinggi menang</b> setelah kalian berdua menyelesaikan 5 soal.</>:<><b>{b.arena?"Jawaban benar terbanyak menang":"HP terbanyak menang"}</b> saat waktu habis atau satu pemain menuntaskan 10 soal.</>}
              </span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
const SCAN_MS = 1800;
const BEAT_MS = 680;

export function Waiting() {
  const { battle: b, lessons, profile } = useApp();
  const [count, setCount] = useState<number | null>(null);
  const advance = () => location.replace("#duel");
  useEffect(() => {
    const alarms = [3, 2, 1].map((step, i) =>
      setTimeout(() => setCount(step), SCAN_MS + i * BEAT_MS),
    );
    // Use replace so going back from the duel doesn't restart matchmaking.
    alarms.push(
      setTimeout(() => location.replace("#duel"), SCAN_MS + BEAT_MS * 3),
    );
    return () => alarms.forEach(clearTimeout);
  }, []);
  const searching = count === null;
  return (
    <>
      <Header
        to="battle"
        title={searching ? "Mencari lawan" : "Lawan ditemukan"}
      />
      <div className="surface ocean matching">
        <div className="paper stack center">
          <div className="match-label">
            {lessons[b.module]?.title || "Soal umum"} · 10 soal ·{" "}
            {b.duration / 60} menit
          </div>
          <div className="match-players">
            <span className="sky">{profile.name}</span>
            <b>VS</b>
            <span className="pink" key={String(searching)}>
              {searching ? "?" : "Bot Raka"}
            </span>
          </div>
          <div className="match-stage">
            {b.arena?<Arcade mine={0} rival={0} max={10}/>:<Ring search={searching} />}
            {count !== null && (
              <span className="counter-pop" key={count}>
                {count}
              </span>
            )}
          </div>
          <div className="match-track" aria-hidden="true">
            <span style={{ animationDuration: SCAN_MS + 3 * BEAT_MS + "ms" }} />
          </div>
          <div className="match-state" role="status">
            {searching ? (
              <>
                <span className="loading-wheel" aria-hidden="true" />
                Mencari lawan
                <span className="waiting-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              </>
            ) : (
              <>Bot Raka siap · Duel mulai dalam {count}</>
            )}
          </div>
          <div className="match-buttons">
            <a className="btn" href="#battle">
              Batalkan pencarian
            </a>
            <button className="yellow" onClick={advance}>
              Mulai sekarang
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

type Turn = {
  side: Action["side"];
  correct: boolean;
  pick?: number;
  review?: ReviewItem;
};
const countHits = (steps: boolean[]) => steps.filter(Boolean).length;

export function Duel({ storageKey }: { storageKey: string }) {
  const { battle: b, lessons, profile } = useApp();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [played, setPlayed] = useState(0);
  const [contact, setContact] = useState(false);
  const [left, tick] = useState(b.duration);
  const [start] = useState(() => performance.now());
  // The first unanswered animation owns the ring. A second answer can arrive
  // during a punch without cancelling it or applying the same damage twice.
  const current = turns[played];
  const [action, animate] = useState<Action>();
  const playerChoice = turns.slice(played).find((v) => v.side === "blue");
  const settled = turns.slice(0, played + Number(contact));
  const steps = (side: Turn["side"]) =>
    settled.filter((v) => v.side === side).map((v) => v.correct);
  const mine = steps("blue"),
    rival = steps("red");
  const hp = 100 - 10 * countHits(rival),
    theirs = 100 - 10 * countHits(mine);
  const blueCount = turns.filter((v) => v.side === "blue").length;
  const redCount = turns.length - blueCount;
  const end = left === 0 || blueCount >= 10 || redCount >= 10;
  const questionNumber = Math.min(9, blueCount - Number(!!playerChoice));
  const index = b.module < 0 ? questionNumber % 3 : b.module;
  const lesson = lessons[index],
    q = question(
      lesson,
      index,
      questionNumber % lesson.points.length,
      questionNumber,
    );

  useEffect(() => {
    if (end) return;
    const timer = setInterval(
      () =>
        tick(
          Math.max(
            0,
            b.duration - Math.floor((performance.now() - start) / 1000),
          ),
        ),
      200,
    );
    return () => clearInterval(timer);
  }, [start, b.duration, end]);
  useEffect(() => {
    if (end || redCount >= Math.floor((b.duration - left) / Math.max(4,12-b.tier))) return;
    const botTimer = setTimeout(
      () =>
        setTurns((existing) => [
          ...existing,
          { side: "red", correct: (redCount+1)%Math.min(9,2+b.tier)!==0 },
        ]),
      0,
    );
    return () => clearTimeout(botTimer);
  }, [left, end, b.duration,b.tier, redCount]);

  const hand = !current
    ? 0
    : turns.slice(0, played).filter((a) => a.side === current.side && a.correct)
        .length % 2;
  useEffect(() => {
    if (!current) return;
    const frame = requestAnimationFrame(() =>
      animate({ ...current, hand, start: performance.now() }),
    );
    const touch = setTimeout(
      () => setContact(true),
      current.correct ? CONTACT : 70,
    );
    const finish = setTimeout(
      () => {
        animate(undefined);
        setContact(false);
        setPlayed((n) => n + 1);
      },
      current.correct ? DURATION : 670,
    );
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(touch);
      clearTimeout(finish);
    };
  }, [current, hand]);

  useEffect(() => {
    if (!end || current) return;
    const timer = setTimeout(() => {
      const report: BattleReport = {
        hp,
        rival: theirs,
        other: rival.length,
        seconds: b.duration - left,
        items: turns.flatMap((turn) => (turn.review ? [turn.review] : [])),
      };
      sessionStorage.setItem(storageKey + ":report", JSON.stringify(report));
      localStorage.setItem(
        storageKey,
        String(Number(localStorage.getItem(storageKey) || 0) + 1),
      );
      location.replace("#hasil-battle");
    }, 500);
    return () => clearTimeout(timer);
  }, [
    end,
    current,
    hp,
    theirs,
    mine.length,
    rival.length,
    storageKey,
    b,
    turns,
    left,
  ]);
  const choose = (i: number) => {
    if (playerChoice || end) return;
    setTurns((events) => [
      ...events,
      {
        side: "blue",
        correct: q.choices[i] === q.solution,
        pick: i,
        review: {
          source: q.topic,
          prompt: q.question,
          answer: q.choices[i],
          correct: q.choices[i] === q.solution,
          solution: q.solution,
          note: q.explain,
        },
      },
    ]);
  };
  const player = (
    name: string,
    health: number,
    answers: boolean[],
    right = false,
  ) => {
    const damaged =
      contact && current?.correct && current.side === (right ? "blue" : "red");
    return (
      <div
        className={"player stack compact-gap " + (damaged ? "taking-hit" : "")}
      >
        <div className="row between wrap">
          <strong>{name}</strong>
          <b>
            <Heart fill={right ? "#ef4848" : "#458aff"} /> {health} HP
          </b>
        </div>
        <Progress value={health / 100} theme={right ? "danger" : "royal"} />
        <div className="checks">
          {Array.from({ length: 10 }, (_, i) => (
            <span
              key={i}
              className={
                answers[i] === true ? "yes" : answers[i] === false ? "no" : ""
              }
            >
              {answers[i] === undefined ? i + 1 : answers[i] ? "✓" : "×"}
            </span>
          ))}
        </div>
        <small>
          {answers.length}/10 selesai · {countHits(answers)} benar
        </small>
        {!right && combo >= 2 && (
          <strong className="chain" key={combo}>
            <Flame fill="#ff904a" />
            {combo} beruntun!
          </strong>
        )}
      </div>
    );
  };
  const blue = current?.side === "blue";
  const combo = mine.length - 1 - mine.lastIndexOf(false);
  const feedback = !contact
    ? ""
    : current?.correct
      ? blue
        ? b.arena?"Kamu +1":"Benar! −10 HP lawan"
        : b.arena?"Bot +1":"Kamu −10 HP"
      : blue
        ? "Belum tepat"
        : "Bot Raka salah";
  return (
    <div className="stack duel">
      <Header to="battle" title="Battle soal">
        <span className="tag yellow">
          <Clock3 />
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </span>
      </Header>
      <div className="surface ocean stack">
        <div className="paper stage">
          {player(profile.name, hp, mine)}
          <div className="ring-area">
            <Arcade action={action} mine={countHits(mine)} rival={countHits(rival)} max={10}/>
            <div role="status" className="announcer">
              {feedback && (
                <b
                  key={played}
                  className={
                    "impact " +
                    (current?.correct ? (blue ? "yellow" : "pink") : "sky")
                  }
                >
                  {current?.correct ? <Zap fill="currentColor" /> : <X />}{" "}
                  {feedback}
                </b>
              )}
            </div>
          </div>
          {player("Bot Raka", theirs, rival, true)}
        </div>
        <div
          className={
            "paper stack battle-question " +
            (playerChoice
              ? playerChoice.correct
                ? "picked-right"
                : "picked-wrong"
              : "")
          }
        >
          <h3 key={"prompt-" + questionNumber} aria-live="polite">
            {end && !current ? (
              "Duel selesai"
            ) : (
              <>
                <span className="roundTag">
                  <Flag /> {questionNumber + 1} / 10
                </span>
                {q.question}
              </>
            )}
          </h3>
          {!(end && !current) && (
            <ChoiceGrid
              key={"options-" + questionNumber}
              choices={q.choices}
              pick={choose}
              locked={!!playerChoice || end}
              selected={playerChoice?.pick}
              correct={playerChoice ? q.choices.indexOf(q.solution) : undefined}
            />
          )}
        </div>
      </div>
    </div>
  );
}
type BattleReport = {
  hp: number;
  rival: number;
  other: number;
  seconds: number;
  items: ReviewItem[];
};
export function BattleResult({ storageKey }: { storageKey: string }) {
  const [report] = useState<BattleReport | null>(() => {
    try {
      const value = JSON.parse(
        sessionStorage.getItem(storageKey + ":report") || "null",
      );
      return Array.isArray(value?.items) ? value : null;
    } catch {
      return null;
    }
  });
  if (!report)
    return (
      <section className="paper stack center">
        <Swords className="big-icon" />
        <h1>Belum ada hasil battle di tab ini</h1>
        <a href="#battle" className="btn yellow">
          Buka Battle
        </a>
      </section>
    );
  const { hp, rival, other, items, seconds } = report;
  const draw = hp === rival,
    won = hp > rival;
  const correct = items.filter((i) => i.correct).length;
  return (
    <>
      <FinishBanner
        label="Hasil battle · Simulasi"
        title={draw ? "Battle seri" : won ? "Kamu menang!" : "Bot Raka menang!"}
        kind={won ? "cup" : draw ? "pal" : "rocket"}
        message={
          draw
            ? "HP kalian sama. Coba satu duel lagi!"
            : won
              ? "HP kamu unggul " +
                (hp - rival) +
                " poin. Pertahankan ketepatanmu!"
              : "Selisih " +
                (rival - hp) +
                " HP. Cek pembahasan sebelum tanding lagi."
        }
        actions={
          <>
            <a href="#battle" className="btn yellow">
              <RotateCcw />
              Main Lagi
            </a>
            <a href="#belajar" className="btn">
              <Flag />
              Kembali ke Misi
            </a>
          </>
        }
      >
        <div className="hpComparison">
          <div>
            <strong>
              <UserRound />
              Kamu
            </strong>
            <b>{hp} HP</b>
            <Progress value={hp / 100} theme="royal" />
            <small>
              {correct} dari {items.length} benar
            </small>
          </div>
          <span>VS</span>
          <div>
            <strong>
              <Bot />
              Bot Raka
            </strong>
            <b>{rival} HP</b>
            <Progress value={rival / 100} theme="danger" />
            <small>
              {(100 - hp) / 10} dari {other} benar
            </small>
          </div>
        </div>
        <small>
          <Clock3 /> Durasi duel {Math.floor(seconds / 60)}:
          {String(seconds % 60).padStart(2, "0")}
        </small>
      </FinishBanner>
      <AnswerReview items={items} battle />
    </>
  );
}
