import {Shelf} from "./Shelf";
import { useState, useRef, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Flame,
  CalendarCheck,
  MessageCircle,
  UserPlus,
  Swords,
  ChevronRight,
  Users,
  Star,
  CalendarDays,
} from "lucide-react";
import { computeRankFromXp, SUMUHUN_TIERS } from "@/lib/study/rank-system";
import { Photo, Progress, Rank, Modal } from "./ui";
import { fmt } from "./model";
import { useLive, request, type Person } from "./Activity";

export function Connections({
  owner = "",
  following = false,
  me,
}: {
  owner?: string;
  following?: boolean;
  me: string;
}) {
  const [pages, move] = useState<string[]>([]);
  const { data, error } = useLive<Person[]>(
    "connections&side=" +
      (following ? "following" : "followers") +
      "&id=" +
      encodeURIComponent(owner) +
      "&before=" +
      (pages.at(-1) || ""),
  );
  return (
    <div className="bluePanel stack">
      {!data && <p role="status">{error || "Membuka daftar…"}</p>}
      {data?.length === 0 && <p>Belum ada profil publik dalam daftar ini.</p>}
      {data?.map((p) => (
        <a
          key={p.id}
          className="peerLink"
          href={
            p.id === me
              ? "#profil"
              : "#teman-belajar/" +
                p.id +
                (owner ? "" : following ? "/mengikuti" : "/teman")
          }
        >
          <Photo name={p.displayName} size={38} />
          <span>
            {p.displayName}
            <small>{fmt(p.totalXp)} XP</small>
          </span>
          <ChevronRight />
        </a>
      ))}
      <div className="row wrap">
        {pages.length > 0 && (
          <button onClick={() => move(pages.slice(0, -1))}>Sebelumnya</button>
        )}
        {data?.length === 40 && (
          <button onClick={() => move([...pages, data[39].id])}>
            Berikutnya
          </button>
        )}
      </div>
    </div>
  );
}
type ProfileProps = {
  name: string;
  avatar: string;
  xp: number;
  streak: number;
  week: number;
  bio: string;
  joined: string;
  counts: [number, number, number];
  actions: ReactNode;
  children: ReactNode;
  owner?: string;
  me?: string;
  back: string;
  backLabel: string;
  followsYou?: boolean;
};
export function FriendLayout({
  name,
  avatar,
  xp,
  streak,
  week,
  bio,
  joined,
  counts,
  actions,
  children,
  owner,
  me,
  back,
  backLabel,
  followsYou,
}: ProfileProps) {
  const rank = computeRankFromXp(xp),
    level = Math.floor(xp / 1000);
  const [detail, open] = useState("");
  const section = useRef<HTMLElement>(null);
  const labels = [owner ? "Kabar" : "Materi", "Pengikut", "Mengikuti"];
  return (
    <>
      <div className="row between wrap peerNav">
        <a href={"#" + back} className="btn">
          <ArrowLeft size={18} />
          {backLabel}
        </a>
        {followsYou && (
          <span>
            <Users size={16} /> Mengikutimu
          </span>
        )}
      </div>
      <div className="boardGrid peerGrid">
        <section className="sea identity">
          <div className="row between">
            <h2>Profil teman</h2>
            <span className="tag">Lv. {level}</span>
          </div>
          <div className="identityPhoto">
            <div className="peerPortrait">
              <Star size={25} />
              <Photo src={avatar} size={108} />
              <Star size={18} />
            </div>
            <h1>{name}</h1>
          </div>
          <div>
            <h3>Bio</h3>
            <p>{bio || "Belum menulis bio."}</p>
          </div>
          <div>
            <h3>Bergabung</h3>
            <p>{joined}</p>
          </div>
          <div className="numbers">
            {labels.map((text, i) => {
              const value = (
                <>
                  <b>{fmt(counts[i])}</b>
                  {text}
                </>
              );
              return i && !owner ? (
                <span key={text}>{value}</span>
              ) : (
                <button
                  key={text}
                  onClick={() => (i ? open(text) : section.current?.focus())}
                >
                  {value}
                </button>
              );
            })}
          </div>
          <div className="peerActions">{actions}</div>
        </section>
        <div className="rightStack">
          <section className="sea quick" aria-label="Ringkasan belajar">
            <span>
              <i className="xp">XP</i>
              {fmt(xp)}
            </span>
            <span>
              <Flame fill="#ff942f" />
              {streak}
            </span>
            <span>
              <CalendarCheck fill="#ffe066" />
              {week}/7
            </span>
          </section>
          <section className="sea grade">
            <div className="row between">
              <h2>Rank</h2>
              <button
                className="peerDetail"
                onClick={() => open("Detail rank")}
              >
                Detail rank <ArrowUpRight size={16} />
              </button>
            </div>
            <div className="crest">
              <Rank index={rank.tierNumber - 1} size={96} />
              <div>
                <h3>{rank.fullRankLabel}</h3>
                <p>
                  {rank.xpToNextSubRank
                    ? fmt(rank.xpToNextSubRank) + " XP ke tahap berikutnya"
                    : "Tahap tertinggi"}
                </p>
              </div>
            </div>
            <div className="rankMeter">
              <div className="row between">
                <b>{fmt(xp)} XP</b>
                <b>
                  {rank.xpToNextSubRank
                    ? fmt(rank.subDivisionMaxXp) + " XP"
                    : "Maks."}
                </b>
              </div>
              <Progress value={rank.progressInSubRankPct / 100} />
            </div>
          </section>
          <section className="sea infoStats">
            <h2>Statistik</h2>
            <div className="numbers">
              <span>
                <b>{streak}</b>Hari beruntun
              </span>
              <span>
                <b>{fmt(xp)}</b>Total XP
              </span>
              <span>
                <b>{level}</b>Level
              </span>
            </div>
            <div className="peerWeek">
              <CalendarDays size={18} />
              <span>{week} dari 7 hari aktif minggu ini</span>
              <div aria-hidden="true">
                {Array.from({ length: 7 }, (_, i) => (
                  <i key={i} className={i < week ? "lit" : ""} />
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
      <section ref={section} tabIndex={-1} className="paper stack peerStories">
        {children}
      </section>
      {detail && (
        <Modal title={detail} close={() => open("")}>
          {detail === "Detail rank" ? (
            <div className="paper stack">
              <h3>
                {name} · {rank.fullRankLabel}
              </h3>
              <p>
                Setiap rank memiliki empat tahap. Level naik setiap 1.000 XP.
              </p>
              {SUMUHUN_TIERS.map((tier, i) => (
                <div
                  key={tier.name}
                  className={
                    "row rankRow " + (i === rank.tierNumber - 1 ? "yellow" : "")
                  }
                >
                  <Rank index={i} size={38} />
                  <b>{tier.name}</b>
                  <small>{fmt(tier.minXp)} XP</small>
                </div>
              ))}
            </div>
          ) : (
            <Connections
              owner={owner}
              me={me || ""}
              following={detail === "Mengikuti"}
            />
          )}
        </Modal>
      )}
    </>
  );
}
type PublicProfile = Person & {
  joined: string;
  bio: string | null;
  avatarUrl: string | null;
  currentStreakDays: number;
  followsYou: boolean;
  posts: { id: string; body: string }[];
  _count: {
    posts: number;
    followers: number;
    following: number;
    activityLogs: number;
  };
};
export function Peer({
  id,
  origin,
  me,
}: {
  id: string;
  origin?: string;
  me: string;
}) {
  const {
    data: u,
    error,
    load,
  } = useLive<PublicProfile>("profile&id=" + encodeURIComponent(id));
  const [pending, lock] = useState(false),
    [failure, warn] = useState("");
  const [back, label] =
    origin === "arena"
      ? ["arena", "Arena XP"]
      : origin === "chat"
        ? ["chat/" + id, "Chat"]
        : origin === "teman"
          ? ["teman", "Pengikut"]
          : origin === "mengikuti"
            ? ["mengikuti", "Mengikuti"]
            : ["beranda", "Beranda"];
  async function follow() {
    if (!u || pending) return;
    lock(true);
    warn("");
    try {
      await request("", { action: "follow", id, on: !u.following });
      await load();
    } catch (e) {
      warn((e as Error).message);
    } finally {
      lock(false);
    }
  }
  if (!u || error)
    return (
      <section className="paper stack">
        <a href={"#" + back}>← {label}</a>
        <p role="status">{error || "Memuat profil…"}</p>
      </section>
    );
  return (
    <FriendLayout
      name={u.displayName}
      xp={u.totalXp}
      avatar={u.avatarUrl || "/maskot.svg"}
      bio={u.bio || ""}
      joined={u.joined}
      streak={u.currentStreakDays}
      week={u._count.activityLogs}
      counts={[u._count.posts, u._count.followers, u._count.following]}
      me={me}
      owner={id}
      followsYou={u.followsYou}
      back={back}
      backLabel={label}
      actions={
        id === me ? (
          <a href="#profil" className="btn">
            Profil saya
          </a>
        ) : (
          <>
            <button
              className={u.following ? "sky" : "mint"}
              aria-pressed={u.following}
              onClick={follow}
              disabled={pending}
            >
              {u.following ? <Check /> : <UserPlus />}
              {u.following
                ? "Mengikuti"
                : u.followsYou
                  ? "Ikuti balik"
                  : "Ikuti"}
            </button>
            <a className="btn yellow" href={"#chat/" + id}>
              <MessageCircle />
              Kirim pesan
            </a>
            <a className="btn" href={"#battle/" + id}>
              <Swords />
              Ajak duel
            </a>
            {failure && <p role="alert">{failure}</p>}
          </>
        )
      }
    >
      <Shelf owner={id}/>
      <h2>Kabar terbaru</h2>
      {u.posts.length ? (
        u.posts.map((p) => (
          <a className="peerLink" key={p.id} href={"#diskusi/" + p.id}>
            <MessageCircle />
            <span>{p.body}</span>
            <ChevronRight />
          </a>
        ))
      ) : (
        <p>Belum ada kabar yang dibagikan.</p>
      )}
    </FriendLayout>
  );
}
