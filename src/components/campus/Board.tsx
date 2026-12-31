import { useLive } from "./Activity";
import { Connections } from "./PeerProfile";
import { useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Flame,
  Medal,
  Headset,
  PenLine,
  Sun,
  Target,
  Trophy,
  Users,
  Check,
  Swords,
  ListChecks,
  CircleCheck,
  Star,
} from "lucide-react";
import { computeRankFromXp, SUMUHUN_TIERS } from "@/lib/study/rank-system";
import type { Home } from "@/lib/study/campus";
import { Modal, Photo, Progress, Rank } from "./ui";
import { friends, useApp, fmt, go } from "./model";

const short = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
export function Banner({ data, plan = false }: { data: Home; plan?: boolean }) {
  const [at, slide] = useState(0);
  const pending = data.lessons.find((l) => l.status === "UPLOADED");
  const ready = data.lessons.some((l) => l.status === "READY");
  const cards = [
    [
      plan ? "Jadwal mingguan" : "Ruang belajarmu",
      plan ? "Rencana belajar" : "Halo, " + data.user.name.split(" ")[0] + "!",
      plan
        ? "Pilih waktu, tentukan fokus, lalu tinjau jadwalmu."
        : pending
          ? "Periksa unggahanmu sebelum mulai berlatih."
          : ready
            ? "Lanjutkan latihan dan kumpulkan XP hari ini."
            : "Mulai dari satu modul, lalu coba latihan pertamamu.",
      plan
        ? "Atur jadwal"
        : pending
          ? "Periksa"
          : ready
            ? "Mulai latihan"
            : "Buka materi",
      plan
        ? "plan"
        : pending
          ? "periksa/" + pending.id
          : ready
            ? "latihan"
            : "materi",
    ],
    [
      "Target mingguan",
      "Atur ritmemu",
      "Bagi waktu belajar menjadi sesi singkat yang pas buatmu.",
      "Buka Plan",
      "plan",
    ],
    [
      "Misi hari ini",
      data.daily ? "Misi selesai!" : "Siap menantang diri?",
      data.daily
        ? "Kamu sudah menyelesaikan latihan hari ini."
        : "Selesaikan satu latihan untuk menjaga runtunan.",
      "Lihat misi",
      "belajar",
    ],
  ];
  const [tag, title, body, label, to] = cards[at];
  return (
    <section
      className={"orbit slide" + at + (plan ? " planOrbit" : "")}
      aria-label={plan ? "Rencana belajar" : "Sorotan belajar"}
    >
      <div className="skyline" aria-hidden="true">
        <div className="rocket" />
        <i>✦</i>
        <i>✦</i>
      </div>
      <div key={at} className="orbitText" aria-live="polite">
        <strong>{tag}</strong>
        <h1>{title}</h1>
        <p>{body}</p>
        {!plan && (
          <a className="btn yellow" href={"#" + to}>
            {label}
            <ArrowRight size={17} />
          </a>
        )}
      </div>
      {!plan && (
        <div className="slides">
          <button
            aria-label="Sorotan sebelumnya"
            onClick={() => slide((at + 2) % 3)}
          >
            <ChevronLeft />
          </button>
          {cards.map((item, i) => (
            <button
              key={i}
              aria-label={item[0]}
              aria-pressed={at === i}
              onClick={() => slide(i)}
            >
              <span />
            </button>
          ))}
          <button
            aria-label="Sorotan berikutnya"
            onClick={() => slide((at + 1) % 3)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </section>
  );
}
export function Board({ data, page }: { data: Home; page: string }) {
  const { user: u, last, lessons } = data,
    rank = computeRankFromXp(u.xp);
  const {guest,following}=useApp();
  const { data: counts } = useLive<{
    _count: { followers: number; following: number };
  }>(guest?"":"counts");
  const links=guest?{_count:{followers:friends.length,following:following.length}}:counts;
  const close = () => go("profil");
  const level = Math.floor(u.xp / 1000);
  const next = rank.subDivisionMaxXp;
  const stats = [
    ["runtunan", "Hari beruntun", u.streak],
    ["total-xp", "Total XP", fmt(u.xp)],
    ["level", "Level", level],
  ];
  const menu = [
    ["koleksi", "Materi", lessons.length],
    ["teman", "Pengikut", links ? links._count.followers : "…"],
    ["mengikuti", "Mengikuti", links ? links._count.following : "…"],
  ];
  const titles: Record<string, string> = {
    rank: "Rank belajar",
    runtunan: "Runtunan hari",
    "total-xp": "Total XP",
    level: "Level pribadi",
    teman: "Pengikut",
    mengikuti: "Mengikuti",
    koleksi: "Materi yang diunggah",
  };
  return (
    <>
      <Banner data={data} />
      <div className="boardGrid">
        <section className="sea identity myProfile">
          <div className="row between">
            <h2>Profil</h2>
            <a href="#level" className="tag">
              Lv. {level}
            </a>
          </div>
          <div className="identityPhoto">
            <Photo src={u.avatar} size={98} />
            <h1>{u.name}</h1>
          </div>
          <div>
            <h3>Bio</h3>
            <p>{u.bio || "Tambahkan bio di Edit profil."}</p>
          </div>
          <div>
            <h3>Bergabung</h3>
            <p>{u.joined}</p>
          </div>
          <div className="numbers">
            {menu.map(([id, title, count]) => (
              <a key={id} href={"#" + id}>
                <b>{count}</b>
                {title}
              </a>
            ))}
          </div>
          <div className="row between wrap">
            <span className="demoMini">
              <Users size={15} />
              {u.isPublicProfile ? "Profil publik" : "Profil privat"}
            </span>
            <a href="#edit-profil" className="btn">
              <PenLine size={17} />
              Edit profil
            </a>
          </div>
          <a className="profileSupport" target="_blank" rel="noopener noreferrer"
            href={"https://wa.me/628817798816?text="+encodeURIComponent("Halo SUMUHUN, saya ingin melaporkan kendala.\nHalaman yang bermasalah: \nYang terjadi: ")}
            title="Laporkan kendala lewat WhatsApp">
            <Headset size={17} aria-hidden="true"/> Bantuan WhatsApp
          </a>
        </section>
        <div className="rightStack">
          <nav className="sea quick" aria-label="Ringkasan">
            <a href="#total-xp">
              <i className="xp">XP</i>
              {fmt(u.xp)}
            </a>
            <a href="#runtunan" aria-label={u.streak + " hari beruntun"}>
              <Flame fill="#ff942f" />
              {u.streak}
            </a>
            <a href="#plan" aria-label={data.weekly + " hari aktif minggu ini"}>
              <CalendarCheck fill="#ffe066" />
              {data.weekly}/7
            </a>
          </nav>
          <section className="sea grade">
            <div className="row between">
              <h2>Rank</h2>
              <a href="#rank">
                Detail rank <ArrowUpRight size={16} />
              </a>
            </div>
            <a href="#rank" className="crest">
              <Rank index={rank.tierNumber - 1} size={95} />
              <div>
                <h3>{rank.fullRankLabel}</h3>
                <p>
                  {rank.xpToNextSubRank
                    ? fmt(rank.xpToNextSubRank) + " XP ke tahap berikutnya"
                    : "Tahap tertinggi"}
                </p>
              </div>
            </a>
            <div className="rankMeter">
              <div className="row between">
                <b>{fmt(u.xp)} XP</b>
                <b>{fmt(next)} XP</b>
              </div>
              <Progress value={rank.progressInSubRankPct / 100} />
            </div>
          </section>
          <section className="sea infoStats">
            <h2>Statistik</h2>
            <div className="numbers">
              {stats.map(([id, title, count]) => (
                <a key={id} href={"#" + id}>
                  <b>{count}</b>
                  {title}
                </a>
              ))}
            </div>
          </section>
        </div>
      </div>
      {last && (
        <a className="paper row between wrap recent" href="#hasil">
          <div>
            <h2>Mentor & hasil latihan · +{last.points} XP</h2>
            <p>
              {last.questions.length} soal ·{" "}
              {last.mixed ? "Campuran" : last.questions[0].source}
            </p>
          </div>
          <span className="btn yellow">
            Pembahasan <ArrowRight />
          </span>
        </a>
      )}
      {titles[page] && (
        <Modal title={titles[page]} close={close}>
          {page === "runtunan" ? (
            <div className="bluePanel stack center">
              <Flame size={54} fill="#ff9227" />
              <h2>{u.streak} hari berturut-turut</h2>
              <div className="days">
                {short.map((name, i) => (
                  <div key={name}>
                    {name}
                    <b
                      className={
                        data.activity.some((l) => l.index === i) ? "yellow" : ""
                      }
                    >
                      {data.activity.some((l) => l.index === i) ? (
                        <Check />
                      ) : data.today === i ? (
                        "●"
                      ) : (
                        "–"
                      )}
                    </b>
                  </div>
                ))}
              </div>
              <p>
                {data.daily
                  ? "Latihan hari ini selesai. Lanjutkan besok."
                  : "Selesaikan latihan sebelum tengah malam WIB."}
              </p>
              <a className="btn yellow" href="#belajar">
                Buka misi
              </a>
            </div>
          ) : page === "teman" || page === "mengikuti" ? (
            guest?<div className="stack">{friends.map((f,i)=>page==="teman"||following.includes(i)?<a key={i} className="btn" href={"#pengguna/"+i}>{f.name} · Bot</a>:null)}</div>:<Connections me={u.id} following={page === "mengikuti"} />
          ) : page === "koleksi" ? (
            <div className="stack bluePanel">
              {lessons.length === 0 && <p>Belum ada file.</p>}
              {lessons.map((l) => (
                <div className="row wrap strip" key={l.id}>
                  <b>{l.fileName}</b>
                  <a href={"/api/campus?file=" + l.id} className="btn">
                    Unduh asli
                  </a>
                </div>
              ))}
              <a href="#materi" className="btn yellow">
                Buka materi
              </a>
            </div>
          ) : (
            <div className="paper stack">
              <div className="row wrap">
                <Rank index={rank.tierNumber - 1} />
                <h2>
                  {page === "level" ? "Level " + level : rank.fullRankLabel} ·{" "}
                  {fmt(u.xp)} XP
                </h2>
              </div>
              <Progress
                value={
                  page === "level"
                    ? (u.xp % 1000) / 1000
                    : rank.progressInSubRankPct / 100
                }
              />
              <p>
                {page === "level"
                  ? "Level pribadi naik setiap 1.000 XP. Ini terpisah dari rank dan HP Battle."
                  : "Satu jawaban tepat memberi 10 XP, atau 12 XP dalam latihan Campuran. Tiap rank memiliki empat tahap."}
              </p>
              {page === "rank" &&
                SUMUHUN_TIERS.map((t, i) => (
                  <div
                    className={
                      "row rankRow " +
                      (t.tierNumber === rank.tierNumber ? "mint" : "")
                    }
                    key={t.name}
                  >
                    <Rank index={i} size={38} />
                    <b>{t.name}</b>
                    <span>{fmt(t.minXp)} XP</span>
                  </div>
                ))}
              <a className="btn yellow" href="#belajar">
                Buka misi
              </a>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};
export function Missions({ data: d }: { data: Home }) {
  const battles = useSyncExternalStore(
    subscribe,
    () => Number(localStorage.getItem("duel:" + d.user.id + d.week) || 0),
    () => 0,
  );
  const hasBattle = useSyncExternalStore(
    subscribe,
    () =>
      Boolean(sessionStorage.getItem("duel:" + d.user.id + d.week + ":report")),
    () => false,
  );
  const ready = d.lessons.some((l) => l.status === "READY");
  const daily = [
    ["Jawab 5 soal", d.answered, 5],
    ["Selesaikan 1 latihan", Number(d.daily), 1],
    ["Jawab benar 2 kali", d.correct, 2],
  ] as const;
  const week = [
    ["Main 3 Battle", battles, 3],
    ["Jawab 30 soal", d.weekAnswers, 30],
    ["Belajar 4 hari", d.weekly, 4],
  ] as const;
  return (
    <>
      <div className="sea missionWrap">
        {[daily, week].map((arr, i) => (
          <section className="bluePanel stack" key={i}>
            <h1>
              {i ? <Trophy /> : <Sun />} Misi {i ? "mingguan" : "harian"}
            </h1>
            {arr.map(([title, n, max], j) => (
              <a
                key={title}
                className={"missionItem" + (n >= max ? " accomplished" : "")}
                href={i && j === 0 ? "#battle" : ready ? "#latihan" : "#materi"}
              >
                <div className="row between">
                  <b className="missionName">
                    <span>
                      {n >= max ? (
                        <Star fill="#ffdc43" />
                      ) : i && j === 0 ? (
                        <Swords />
                      ) : j === 1 ? (
                        <ListChecks />
                      ) : j === 2 ? (
                        <CircleCheck />
                      ) : (
                        <Target />
                      )}
                    </span>
                    {title}
                  </b>
                  <strong>
                    {n >= max && <Check size={17} />} {Math.min(n, max)} / {max}
                  </strong>
                </div>
                <Progress value={n / max} theme={n >= max ? "green" : "sun"} />
              </a>
            ))}
            <a
              className="btn yellow"
              href={i ? "#battle" : ready ? "#latihan" : "#materi"}
            >
              {i ? "Buka Battle" : ready ? "Pilih modul" : "Siapkan modul"}
              <ArrowRight />
            </a>
          </section>
        ))}
      </div>
      <div className="missionFoot">
        <a className="paper" href="#plan">
          <Target />
          Atur target di Plan
          <ArrowUpRight />
        </a>
        {d.last && (
          <a className="paper" href="#hasil">
            <Medal />
            Hasil & saran Mentor
            <ArrowUpRight />
          </a>
        )}
        {hasBattle && (
          <a className="paper" href="#hasil-battle">
            <Swords />
            Hasil battle terakhir
            <ArrowUpRight />
          </a>
        )}
        <a className="paper" href="#video">
          <BookOpen />
          Koleksi YouTube
          <ArrowUpRight />
        </a>
      </div>
    </>
  );
}
