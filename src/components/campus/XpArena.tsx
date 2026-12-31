import { useLive } from "./Activity";
import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  CircleHelp,
  MailPlus,
  PartyPopper,
  Trophy,
  Zap,
} from "lucide-react";
import { friends, fmt, rankOf, thresholds, tiers, go, useApp } from "./model";
import { Photo, Rank, Modal, Progress } from "./ui";

type Player = {
  id: number;
  name: string;
  avatar: string;
  xp: number;
  score: number;
  place: number;
};
function Ceremony({
  winners,
  visit,
}: {
  winners: Player[];
  visit: (id: number) => void;
}) {
  const [show, replay] = useState(0);
  return (
    <section className="ceremony" aria-label="Podium tiga besar">
      <div className="stageGlow" aria-hidden="true" />
      <div className="ceremonyHeading">
        <h2>
          <Trophy /> Tiga besar
        </h2>
        <button
          title="Rayakan bersama"
          aria-label="Rayakan bersama"
          onClick={() => replay((n) => n + 1)}
        >
          <PartyPopper />
        </button>
      </div>
      <div className="podium">
        {winners.map(({ name, avatar, id, place, score }, i) => (
          <button
            key={id}
            className="medallist"
            onClick={() => visit(id)}
            data-place={place}
            data-slot={i}
            aria-label={
              "Peringkat " +
              place +
              ", " +
              (id < 0 ? "kamu" : name) +
              ", " +
              fmt(score) +
              " XP"
            }
          >
            <span className="winnerAvatar">
              <Photo src={avatar} size={100} />
              {place === 1 && (
                <svg
                  className="royalCrown"
                  viewBox="0 0 90 57"
                  fill="#ffd02c"
                  stroke="#14243e"
                  strokeWidth="3.5"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m14 49-8-35 23 14L45 5l16 23 23-14-8 35Z" />
                  <path
                    d="m14 49-3-18 19 8 15-10 16 10 18-8-4 18"
                    fill="#ff9830"
                    stroke="none"
                  />
                  <circle cx="45" cy="7" r="5" />
                  <circle cx="7" cy="15" r="5" />
                  <circle cx="83" cy="15" r="5" />
                  <rect x="12" y="43" rx="5" width="66" height="11" />
                  <path
                    d="m45 22 6 8-6 7-6-7Z"
                    fill="#ff5e68"
                    strokeWidth="2"
                  />
                </svg>
              )}
            </span>
            <span className="winnerName">{id === -1 ? "Kamu" : name}</span>
            <span className="winnerScore">{fmt(score)} XP</span>
            <span className="columnBase">
              <svg viewBox="0 0 102 55" fill="currentColor" aria-hidden="true">
                {[0, 1].map((side) => (
                  <g
                    key={side}
                    transform={
                      side ? "translate(102 0) scale(-1 1)" : undefined
                    }
                  >
                    <path
                      d="M35 47Q13 36 14 14"
                      stroke="currentColor"
                      fill="none"
                      strokeWidth="2.5"
                    />
                    <path d="M15 21Q4 12 12 3q7 7 3 18M17 29Q7 30 4 18q11 1 13 11M22 37Q8 39 7 30q10-1 15 7M34 45Q19 50 15 41q14-2 19 4M17 29q-3-12 7-15 1 9-7 15M22 38q-4-11 5-14 2 7-5 14M32 44q-6-9 2-13 4 8-2 13" />
                  </g>
                ))}
              </svg>
              <b>{place}</b>
            </span>
          </button>
        ))}
      </div>
      <div aria-hidden="true" className="partyBits" key={show}>
        {Array.from({ length: 32 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37) % 100) + "%",
              animationDelay: (i % 8) * 0.093 + "s",
              background: ["#ffce29", "#ff818b", "#65f0d5", "#fff8bc"][i % 4],
            }}
          />
        ))}
      </div>
    </section>
  );
}

function Rules({ xp }: { xp: number }) {
  return (
    <Modal
      title="Cara kerja Arena XP"
      variant="floatSheet leagueRules"
      close={() => go("arena")}
    >
      <div className="sheetScroll">
        <h3>Peringkat di arena</h3>
        <p>
          Pilih Total XP untuk semua hasil latihan atau Minggu ini untuk XP
          sejak Senin pukul 00.00 WIB. Jika XP sama, peringkatnya sama. Podium
          memuat tiga peserta teratas.
        </p>
        <h3>Tingkat belajar</h3>
        <p>
          Setiap jawaban benar bernilai 10 XP, atau 12 XP di mode Campuran.
          Tingkatmu mengikuti total XP. Setiap tingkat punya empat tahap, dari I
          sampai IV.
        </p>
        <ol>
          {tiers.map((tier, i) => (
            <li
              key={tier}
              aria-current={i === rankOf(xp).index ? "step" : undefined}
            >
              <Rank index={i} size={38} />
              <b>{tier}</b>
              <span>
                {fmt(thresholds[i])}
                {i === tiers.length - 1
                  ? "+"
                  : " – " + fmt(thresholds[i + 1] - 1)}{" "}
                XP
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="sheetActions">
        <button onClick={() => go("arena")}>Kembali</button>
        <a className="btn yellow" href="#latihan">
          Mulai berlatih
        </a>
      </div>
    </Modal>
  );
}
export function XpArena({
  weekXP,visit,write,
  showRules,
}: {
  weekXP: number;
  visit: (id: number) => void;
  write: (id: number) => void;
  showRules: boolean;
}) {
  const { guest,profile,xp, weekView, setWeekView } = useApp();
  const { data:live, error } = useLive<
    {
      id: string;
      name: string;
      score: number;
      place: number;
      xp: number;
      self: boolean;
    }[]
  >(guest?"":"league&period=" + (weekView ? "week" : "all"), 30000);
  const data=guest?[...friends.map((f,i)=>({id:String(i),name:f.name+" · Bot",score:weekView?90-15*i:f.xp,xp:f.xp,self:false,place:0})),{id:"me",name:profile.name,score:weekView?weekXP:xp,xp,self:true,place:0}].sort((a,b)=>b.score-a.score).map((p,i)=>({...p,place:i+1})):live;
  if (!data)
    return (
      <div className="paper" role="status">
        {error || "Menyiapkan klasemen…"}
      </div>
    );
  const players = data.map((p, i) => ({
    ...p,
    id: p.self ? -1 : i,
    avatar: "/teman" + (i % 4) + ".svg",
  }));
  const me = players.find((p) => p.id === -1);
  const above = me
    ? players.filter((p) => p.score > me.score).at(-1)
    : undefined;
  const rank = rankOf(xp);
  const highest = xp >= thresholds.at(-1)!;
  const open = (id: number) =>
    id < 0 ? go("profil") : guest?visit(Number(data[id].id)):go("teman-belajar/" + data[id].id + "/arena");
  return (
    <>
      <div className="clubHeading">
        <div>
          <h1>Arena XP</h1>
          <small>
            {guest?"Klasemen tamu bersama bot":"Peringkat profil publik · Pilih teman untuk melihat profil."}
          </small>
        </div>
        <div className="scoreSwitcher" role="group" aria-label="Rentang XP">
          <button aria-pressed={!weekView} onClick={() => setWeekView(false)}>
            Total XP
          </button>
          <button aria-pressed={weekView} onClick={() => setWeekView(true)}>
            Minggu ini
          </button>
        </div>
      </div>
      <div className="leagueArea">
        <Ceremony
          key={weekView ? "week" : "all"}
          winners={players.slice(0, 3)}
          visit={open}
        />
        <section className="leagueTable">
          <header>
            <h2>Klasemen</h2>
            <a href="#aturan">
              <CircleHelp /> Aturan XP
            </a>
          </header>
          <ol>
            {players.map(({ id, name, avatar, xp, place, score }) => (
              <li key={id} className={id === -1 ? "localPlayer" : ""}>
                <button
                  className="participantLink"
                  onClick={() => open(id)}
                  aria-label={place + ". " + name + ", " + fmt(score) + " XP"}
                >
                  <span className="placePin" data-place={place}>
                    {place}
                  </span>
                  <Photo src={avatar} size={43} />
                  <span className="playerInfo">
                    <b>{id < 0 ? "Kamu" : name}</b>
                    <small>{rankOf(xp).title}</small>
                  </span>
                  <b className="xpAmount">
                    {fmt(score)} <span>XP</span>
                  </b>
                </button>
                {id === -1 ? (
                  <a
                    href="#profil"
                    className="leagueMail"
                    aria-label="Buka profilmu"
                  >
                    <ChevronRight />
                  </a>
                ) : (
                  <button
                    className="leagueMail"
                    onClick={() => guest?write(Number(data[id].id)):go("chat/" + data[id].id)}
                    title={"Kirim ucapan ke " + name}
                    aria-label={"Kirim ucapan ke " + name}
                  >
                    <MailPlus />
                  </button>
                )}
              </li>
            ))}
          </ol>
          <div className="myStanding" role="status">
            <Zap fill="#ffd329" />
            <span>
              <b>
                {me ? "Posisimu #" + me.place : "Peringkat teratas komunitas"}.
              </b>{" "}
              {above && me
                ? fmt(above.score - me.score) +
                  " XP lagi untuk menyamai " +
                  above.name +
                  "."
                : me
                  ? "Kamu di posisi teratas!"
                  : "Kumpulkan XP dengan latihan."}
            </span>
          </div>
        </section>
        <section className="leagueTrack">
          <div className="rankBadge">
            <Rank index={rank.index} size={96} />
            <div>
              <small>Tingkatmu</small>
              <h2>{rank.title}</h2>
            </div>
          </div>
          <div className="leagueMeter">
            <div className="row between">
              <b>{fmt(xp)} XP</b>
              {!highest && <span>{fmt(rank.next)} XP</span>}
            </div>
            <Progress value={rank.progress} />
            <small>
              {highest
                ? "Tingkat tertinggi sudah tercapai."
                : fmt(rank.next - xp) +
                  " XP lagi menuju " +
                  (rank.next === thresholds.at(-1)
                    ? "batas tingkat tertinggi"
                    : rankOf(rank.next).title)}
            </small>
          </div>
          <a className="btn yellow" href="#latihan">
            <BookOpen />
            Mulai berlatih <ArrowRight />
          </a>
        </section>
      </div>
      {showRules && <Rules xp={xp} />}
    </>
  );
}
