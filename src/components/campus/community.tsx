import { FriendLayout } from "./PeerProfile";
import { useState, useRef, useEffect } from "react";
import { FriendFeed, WritePost, SentPost } from "./FriendPost";
import { XpArena } from "./XpArena";
import {
  ArrowRight,
  MessagesSquare,
  NotebookText,
  Percent,
  PieChart,
  Scale,
  MailPlus,
  Check,
  ChevronRight,
  Flame,
  MessageCircle,
  Pencil,
  Send,
  ThumbsUp,
  Trophy,
  UserPlus,
} from "lucide-react";
import { friends, useApp, rankOf, tiers, thresholds, fmt, go } from "./model";
import {
  Photo,
  Rank,
  Modal,
  Progress,
  Header,
  Tabs,
  SearchBox,
  Empty,
} from "./ui";
function Edit() {
  const { profile, setProfile, notify } = useApp(),
    [draft, change] = useState(profile);
  return (
    <form
      className="paper stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (draft.name.trim().length < 3 || draft.bio.trim().length < 5)
          return notify("Periksa nama dan bio kamu.");
        setProfile(draft);
        go("profil");
        notify("Profil diperbarui.");
      }}
    >
      <div className="row wrap">
        <Photo src={draft.avatar} size={85} />
        <label className="btn sky">
          Ubah Foto
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                if (
                  !["image/jpeg", "image/png", "image/webp"].includes(
                    file.type,
                  ) ||
                  file.size > 5000000
                )
                  return notify("Pilih foto JPG, PNG atau WebP di bawah 5 MB.");
                change({ ...draft, avatar: URL.createObjectURL(file) });
              }
            }}
          />
        </label>
      </div>
      <label>
        Nama pengguna
        <input
          minLength={3}
          maxLength={30}
          value={draft.name}
          required
          onChange={(e) => change({ ...draft, name: e.target.value })}
        />
      </label>
      <label>
        Bio
        <textarea
          minLength={5}
          maxLength={160}
          value={draft.bio}
          required
          onChange={(e) => change({ ...draft, bio: e.target.value })}
        />
      </label>
      <div className="row end">
        <a href="#profil" className="btn">
          Batal
        </a>
        <button className="yellow">Simpan</button>
      </div>
    </form>
  );
}
function Ranks() {
  const { xp } = useApp();
  return (
    <div className="paper stack">
      <div className="rank-list">
        {tiers.map((s, i) => (
          <div
            key={s}
            className={"row " + (rankOf(xp).index === i ? "yellow" : "")}
          >
            <Rank index={i} size={40} />
            <b>{s}</b>
            <span>
              {fmt(thresholds[i])}
              {i === 9 ? "+" : " – " + fmt(thresholds[i + 1])} XP
            </span>
          </div>
        ))}
      </div>
      <p>
        Setiap rank punya empat tingkat, dari I sampai IV. Jawaban tepat
        mendapat 10 XP dan mode Campuran memberi bonus 20%.
      </p>
      <a className="btn blue" href="#level">
        Lihat Level
      </a>
    </div>
  );
}
function Stats({ page }: { page: string }) {
  const { xp } = useApp();
  return (
    <div className="paper stack center">
      {page === "runtunan" ? (
        <>
          <Flame className="big-icon" fill="#ff8126" />
          <h2>7 hari berturut-turut</h2>
          <div className="week">
            {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((day) => (
              <div key={day}>
                {day}
                <span>
                  <Check />
                </span>
              </div>
            ))}
          </div>
          <p>
            Latihan hari ini sudah tercatat. Lanjutkan besok supaya runtunanmu
            tetap terjaga!
          </p>
          <a href="#belajar" className="btn yellow">
            Lihat Misi
          </a>
        </>
      ) : (
        <>
          <Rank index={rankOf(xp).index} size={90} />
          <h2>
            {rankOf(xp).title} · Level {Math.floor(xp / 1000)}
          </h2>
          <b>{fmt(xp)} XP terkumpul</b>
          <Progress value={(xp % 1000) / 1000} />
          <p>
            {fmt(1000 - (xp % 1000))} XP lagi menuju level{" "}
            {Math.floor(xp / 1000) + 1}. Setiap 1.000 XP kamu naik satu level.
          </p>
          <div className="row wrap center">
            <a href="#rank" className="btn sky">
              Lihat Rank
            </a>
            <a href="#runtunan" className="btn">
              Runtunan Hari
            </a>
            <a className="btn yellow" href="#latihan">
              Mulai Berlatih
            </a>
          </div>
        </>
      )}
    </div>
  );
}
export function Profile({ page }: { page: string }) {
  const { profile, xp, lessons, following, setActive, setFriend } = useApp(),
    rank = rankOf(xp);
  const overlays: Record<string, string> = {
    "edit-profil": "Edit profil",
    runtunan: "Runtunan hari",
    level: "Level",
    "total-xp": "Total XP",
    rank: "Rank & XP",
  };
  if (page === "koleksi")
    return (
      <>
        <Header to="profil" title="Materi saya" />
        <div className="surface stack">
          {lessons.map((m, i) => (
            <div className="file-row" key={i}>
              <strong>{m.filename}</strong>
              <button
                onClick={() => {
                  setActive(i);
                  go("asli");
                }}
              >
                Lihat Isi
              </button>
              <button
                className="blue"
                onClick={() => {
                  setActive(i);
                  go("review");
                }}
              >
                Review
              </button>
            </div>
          ))}
        </div>
      </>
    );
  if (["teman", "mengikuti"].includes(page))
    return (
      <>
        <Header to="profil" title="Teman" />
        <Tabs
          page={page}
          items={[
            ["teman", "Pengikut"],
            ["mengikuti", "Mengikuti"],
          ]}
        />
        <div className="surface stack">
          {friends.map((f, i) =>
            page === "teman" || following.includes(i) ? (
              <div className="paper row wrap" key={i}>
                <Photo src={f.avatar} name={f.name} />
                <b className="grow">{f.name}</b>
                <button
                  className="yellow"
                  onClick={() => {
                    setFriend(i);
                    go("pengguna");
                  }}
                >
                  Lihat Profil
                </button>
                <Follow id={i} />
              </div>
            ) : null,
          )}
          {!following.length && page === "mengikuti" && (
            <Empty>Kamu belum mengikuti siapa pun.</Empty>
          )}
        </div>
      </>
    );
  return (
    <>
      <div className="profile-grid">
        <section className="surface stack profile-card">
          <div className="row between">
            <h2>Profil</h2>
            <span className="tag yellow">Lv. {Math.floor(xp / 1000)}</span>
          </div>
          <div className="center stack compact-gap">
            <Photo src={profile.avatar} size={114} />
            <h1>{profile.name}</h1>
          </div>
          <div>
            <h3>Bio</h3>
            <p>{profile.bio}</p>
          </div>
          <div>
            <h3>Bergabung</h3>
            <b>19 Desember 2026</b>
          </div>
          <div className="stats inset">
            {[
              [lessons.length, "Materi", "koleksi"],
              [friends.length, "Pengikut", "teman"],
              [following.length, "Mengikuti", "mengikuti"],
            ].map(([n, s, id]) => (
              <a key={id} href={"#" + id}>
                <strong>{n}</strong>
                {s}
              </a>
            ))}
          </div>
        </section>
        <div className="stack">
          <section className="surface stack rank-box">
            <div className="row between">
              <h2>Rank</h2>
              <a href="#rank" className="btn compact">
                Keterangan
                <ChevronRight />
              </a>
            </div>
            <div className="row center">
              <Rank index={rank.index} size={94} />
              <div>
                <h2>{rank.title}</h2>
                <span>{fmt(rank.next - xp)} XP ke tingkat berikutnya</span>
              </div>
            </div>
            <b>
              XP {fmt(xp)} / {fmt(rank.next)}
            </b>
            <Progress value={rank.progress} />
          </section>
          <section className="surface stack grow">
            <h2>Statistik</h2>
            <div className="stats">
              <a href="#runtunan">
                <Flame fill="#ff9c33" />
                <strong>7</strong>Runtunan hari
              </a>
              <a href="#total-xp">
                <span className="xp">XP</span>
                <strong>{fmt(xp)}</strong>Total XP
              </a>
              <a href="#level">
                <Trophy fill="#ffd329" />
                <strong>{Math.floor(xp / 1000)}</strong>Level
              </a>
            </div>
          </section>
          <div className="row wrap end">
            <a href="#edit-profil" className="btn">
              <Pencil />
              Edit Profil
            </a>
            <a href="#belajar" className="btn yellow">
              Mulai Belajar
              <ArrowRight />
            </a>
          </div>
        </div>
      </div>
      {overlays[page] && (
        <Modal title={overlays[page]} close={() => go("profil")}>
          {page === "edit-profil" ? (
            <Edit />
          ) : page === "rank" ? (
            <Ranks />
          ) : (
            <Stats page={page} />
          )}
        </Modal>
      )}
    </>
  );
}
function Follow({ id }: { id: number }) {
  const { following, setFollowing } = useApp(),
    on = following.includes(id);
  return (
    <button
      aria-pressed={on}
      className={on ? "sky" : "mint"}
      onClick={() =>
        setFollowing(
          on ? following.filter((v) => v !== id) : [...following, id],
        )
      }
    >
      {on ? <Check /> : <UserPlus />}
      {on ? "Mengikuti" : "Ikuti Balik"}
    </button>
  );
}
const backPages: Record<string, string> = {
  arena: "Arena XP",
  teman: "Pengikut",
  mengikuti: "Mengikuti",
  beranda: "Beranda",
  chat: "Chat",
};
const covers = [PieChart, Percent, Scale];
const sampleLikes = [12, 7, 19, 11, 24, 5, 15, 9, 18, 21, 6, 14];
function FriendCard({ origin }: { origin?: string }) {
  const { friend, lessons, setActive, likes, comments } = useApp();
  const f = friends[friend];
  const from = origin && Object.hasOwn(backPages, origin) ? origin : "beranda";
  const [open, inspect] = useState(-1);
  const selected = lessons[open];
  const ordered = [friend % 3, (friend + 1) % 3, (friend + 2) % 3];
  return (
    <FriendLayout
      key={friend}
      name={f.name}
      xp={f.xp}
      avatar={f.avatar}
      bio={f.bio}
      joined={
        [
          "12 Oktober 2026",
          "6 November 2026",
          "19 Agustus 2026",
          "2 September 2026",
        ][friend]
      }
      week={[5, 4, 3, 6][friend]}
      streak={[8, 4, 2, 12][friend]}
      counts={[ordered.length, 12 + friend, 5 + friend]}
      back={from === "beranda" ? "contoh" : from}
      backLabel={backPages[from]}
      actions={
        <>
          <Follow id={friend} />
          <a className="btn yellow" href="#pesan">
            <MessagesSquare />
            Kirim pesan
          </a>
        </>
      }
    >
      <div className="sharedLessons stack">
        <div className="row between">
          <h2>
            <NotebookText />
            Materi dari {f.name}
          </h2>
          <b>{ordered.length} modul</b>
        </div>
        {ordered.map((i) => {
          const m = lessons[i],
            Icon = covers[i],
            key = friend * 3 + i;
          return (
            <button
              key={i}
              className={"shelfEntry subject" + i}
              onClick={() => inspect(i)}
            >
              <span className="subjectCover">
                <Icon />
              </span>
              <span className="entryTitle">
                <b>{m.title}</b>
                <small>
                  {m.filename.split(".").pop()?.toUpperCase()} ·{" "}
                  {m.points.length} poin
                </small>
              </span>
              <span className="entryStats">
                <ThumbsUp />
                {sampleLikes[key] + Number(likes.includes(key))}
                <MessageCircle />
                {2 + (comments[key]?.length || 0)}
              </span>
              <ChevronRight />
            </button>
          );
        })}
      </div>
      {selected && (
        <Modal
          title={selected.title}
          close={() => inspect(-1)}
          variant="floatSheet"
        >
          <div className="sheetScroll friendRead">
            <small>
              {f.name} · {selected.filename}
            </small>
            {selected.points.map((p, i) => (
              <details key={i} open={i === 0}>
                <summary>
                  {i + 1}. {p.name}
                </summary>
                <p>{p.detail}</p>
                <b>{p.example}</b>
              </details>
            ))}
          </div>
          <div className="sheetActions">
            <button onClick={() => inspect(-1)}>Kembali</button>
            <button
              className="yellow"
              onClick={() => {
                setActive(open);
                go("interaksi/" + from);
              }}
            >
              <MessageCircle />
              Buka diskusi
            </button>
          </div>
        </Modal>
      )}
    </FriendLayout>
  );
}
export function Community({
  page,
  origin,
  weekXP,
}: {
  page: string;
  origin?: string;
  weekXP: number;
}) {
  const {
    friend,
    setFriend,
    comments,
    setComments,
    likes,
    setLikes,
    messages,
    setMessages,
    lessons,
    setActive,
    lesson,
  } = useApp();
  const [to, write] = useState<number | null>(null);
  const chat = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight;
  }, [friend, messages, page]);
  const [search, q] = useState(""),
    [draft, set] = useState(""),
    f = friends[friend];
  const see = (i: number, dest = "pengguna") => {
    setFriend(i);
    go(
      dest === "pengguna"
        ? "pengguna/" + i + "/" + (page === "pesan" ? "chat" : page)
        : dest,
    );
  };
  const discuss = (id: number) => {
    setActive(id % 3);
    see(id, "interaksi");
  };
  const like = (i: number) =>
    setLikes(likes.includes(i) ? likes.filter((n) => n !== i) : [...likes, i]);
  const ordered = friends
    .map((p, i) => ({ ...p, i }))
    .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
  const thread = friend * 3 + lessons.indexOf(lesson);
  const interact = (i: number, key = i * 3 + (i % 3)) => (
    <div className="row wrap">
      <button
        aria-pressed={likes.includes(key)}
        className={likes.includes(key) ? "yellow" : ""}
        onClick={() => like(key)}
      >
        <ThumbsUp />
        {sampleLikes[key] + Number(likes.includes(key))} <span>Suka</span>
      </button>
      <button
        onClick={() => {
          if (page === "interaksi") {
            document.getElementById("reply")?.focus();
            return;
          }
          setActive(i % 3);
          see(i, "interaksi");
        }}
      >
        <MessageCircle />
        {2 + (comments[key]?.length || 0)} <span>Komentar</span>
      </button>
    </div>
  );
  if (page === "pengguna") return <FriendCard origin={origin} />;
  if (page === "interaksi")
    return (
      <>
        <Header
          to={origin ? "pengguna/" + friend + "/" + origin : "contoh"}
          title={"Interaksi · " + f.name}
        />
        <div className="surface">
          <div className="paper stack">
            <div className="row between wrap">
              <h2>{lesson.filename}</h2>
              <a href="#asli" className="btn yellow">
                Lihat Isi
              </a>
            </div>
            <div className="commentTools">{interact(friend, thread)}</div>
            <div className="chat-stream comments">
              <p>
                <b>Dimas</b> Contohnya membantu. Terima kasih!
              </p>
              <p>
                <b>{f.name}</b> Sama-sama!
              </p>
              {comments[thread]?.map((s, i) => (
                <p key={i}>
                  <b>Kamu</b> {s}
                </p>
              ))}
            </div>
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                if (draft.trim()) {
                  setComments({
                    ...comments,
                    [thread]: [...(comments[thread] || []), draft],
                  });
                  set("");
                }
              }}
            >
              <input
                required
                id="reply"
                aria-label="Komentar"
                value={draft}
                onChange={(e) => set(e.target.value)}
                placeholder="Tulis balasan…"
              />
              <button className="yellow">Balas</button>
            </form>
          </div>
        </div>
      </>
    );
  return (
    <>
      <Tabs
        page={page === "pesan" ? "chat" : page === "aturan" ? "arena" : page}
        items={[
          ["beranda", "Beranda"],
          ["arena", "Arena XP"],
          ["chat", "Chat"],
        ]}
      />
      {to !== null && (
        <WritePost
          id={to}
          initial={page === "arena" ? "prize" : undefined}
          close={() => write(null)}
        />
      )}
      {page === "arena" || page === "aturan" ? (
        <XpArena
          weekXP={weekXP}
          visit={see}
          write={write}
          showRules={page === "aturan"}
        />
      ) : page === "beranda" ? (
        <FriendFeed
          visit={see}
          discuss={discuss}
          write={write}
          reactTo={interact}
          follow={(i) => <Follow id={i} />}
        />
      ) : (
        <>
          <div className="row wrap between">
            <SearchBox value={search} set={q} placeholder="Cari teman" />
            <a href="#chat" className="btn blue">
              Buka chat pribadi
            </a>
          </div>
          <div className="surface ocean chat-grid">
            <div className="stack">
              {!ordered.length && <Empty>Teman tidak ditemukan.</Empty>}
              {ordered.map(({ name, i, avatar }) => (
                <button
                  key={i}
                  aria-pressed={friend === i}
                  className={friend === i ? "yellow" : ""}
                  onClick={() => {
                    set("");
                    see(i, "pesan");
                  }}
                >
                  <Photo name={name} src={avatar} size={31} />
                  {name}
                </button>
              ))}
            </div>
            <div className="paper stack">
              <div className="row between wrap">
                <h2>{f.name}</h2>
                <button onClick={() => go("pengguna/" + friend + "/chat")}>
                  Lihat Profil
                </button>
              </div>
              <div className="chat-stream grow" ref={chat}>
                <p>Hai! Sudah lihat modul ini?</p>
                <button
                  className="sky"
                  onClick={() => {
                    setActive(friend % 3);
                    go("interaksi");
                  }}
                >
                  {lessons[friend % 3].filename}
                  <ArrowRight />
                </button>
                {messages[friend]?.map((s, i) =>
                  typeof s === "string" ? (
                    <div key={i}><p className="mine">{s}</p><p>{f.name} · Bot — {/duel|main|battle/i.test(s)?<a href="#battle">Yuk, pilih tier dan mulai duel!</a>:/materi|modul/i.test(s)?<a href="#materi/READY">Ayo baca modul di koleksi.</a>:<a href="#latihan">Sudah coba latihan hari ini?</a>}</p></div>
                  ) : (
                    <SentPost card={s} friend={friend} key={i} />
                  ),
                )}
              </div>
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (draft.trim()) {
                    setMessages({
                      ...messages,
                      [friend]: [...(messages[friend] || []), draft],
                    });
                    set("");
                  }
                }}
              >
                <button
                  type="button"
                  className="chatCompose"
                  onClick={() => write(friend)}
                  aria-label={"Kirim ucapan ke " + f.name}
                  title="Kirim kartu ucapan"
                >
                  <MailPlus />
                </button>
                <input
                  aria-label="Pesan"
                  value={draft}
                  onChange={(e) => set(e.target.value)}
                  placeholder="Ketik pesan…"
                />
                <button aria-label="Kirim pesan" className="blue">
                  <Send />
                </button>
              </form>
            </div>
          </div>
        </>
      )}
    </>
  );
}
