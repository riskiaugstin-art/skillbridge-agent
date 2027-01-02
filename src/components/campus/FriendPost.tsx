import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  Flame,
  Heart,
  MailCheck,
  MailPlus,
  MessagesSquare,
  Rocket,
  Send,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { friends, fmt, go, rankOf, useApp, type Postcard } from "./model";
import { Photo, Modal, SearchBox } from "./ui";
import { PostArt } from "./PostArt";

const designs = {
  thanks: {
    title: "Terima kasih!",
    label: "Makasih",
    icon: Heart,
    text: "Makasih sudah berbagi catatan. Penjelasanmu bikin aku lebih paham.",
  },
  spark: {
    title: "Semangat terus!",
    label: "Semangat",
    icon: Flame,
    text: "Sedikit demi sedikit juga berarti. Besok kita belajar bareng lagi, yuk!",
  },
  launch: {
    title: "Selamat, ya!",
    label: "Selamat",
    icon: Rocket,
    text: "Aku ikut senang lihat kemajuanmu. Sampai ketemu di tingkat berikutnya!",
  },
  prize: {
    title: "Kamu hebat!",
    label: "Hebat",
    icon: Trophy,
    text: "Latihanmu terbayar! Boleh bagi tips belajarmu kapan-kapan?",
  },
};
const themes = Object.keys(designs) as Postcard["theme"][];
const events = [
  {
    theme: "thanks",
    category: "Materi baru",
    icon: BookOpen,
    title: "Pecahan sederhana",
  },
  {
    theme: "spark",
    category: "Runtunan belajar",
    icon: Flame,
    title: "7 hari beruntun!",
  },
  {
    theme: "launch",
    category: "Naik tingkat",
    icon: Award,
    title: "Kini Learner I",
  },
  {
    theme: "prize",
    category: "Latihan sempurna",
    icon: Trophy,
    title: "10 dari 10 benar!",
  },
] as const;

function CardFace({ card, recipient }: { card: Postcard; recipient: string }) {
  const { profile } = useApp();
  return (
    <div className="mailFace" data-design={card.theme}>
      <div className="mailSky" key={card.theme}>
        <div className="postHeadline">
          <small>Untuk {recipient}</small>
          <strong>{designs[card.theme].title}</strong>
        </div>
        <PostArt theme={card.theme} />
      </div>
      <div className="letterText">
        <span>{card.note.trim() || designs[card.theme].text}</span>
        <b>Dari {profile.name}</b>
      </div>
    </div>
  );
}

export function SentPost({ card, friend }: { card: Postcard; friend: number }) {
  const [open, show] = useState(false);
  return (
    <>
      <button
        className="chatPost"
        onClick={() => show(true)}
        aria-label={"Buka kartu untuk " + friends[friend].name}
      >
        <CardFace card={card} recipient={friends[friend].name} />
      </button>
      {open && (
        <Modal
          variant="floatSheet letterModal"
          title="Kartu ucapan"
          close={() => show(false)}
        >
          <div className="sheetScroll">
            <CardFace card={card} recipient={friends[friend].name} />
          </div>
          <div className="sheetActions">
            <small>Chat simulasi</small>
            <button className="yellow" onClick={() => show(false)}>
              Tutup kartu
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

export function WritePost({
  id,
  close,
  initial,
}: {
  id: number;
  close: () => void;
  initial?: Postcard["theme"];
}) {
  const { setFriend, setMessages } = useApp();
  const [theme, select] = useState<Postcard["theme"]>(
    initial ?? events[id].theme,
  );
  const [note, change] = useState("");
  const [done, finish] = useState(false);
  const to = friends[id].name;
  const card = { theme, note: note.trim() || designs[theme].text };
  function send() {
    if (done) return;
    setMessages((m) => ({ ...m, [id]: [...(m[id] || []), card] }));
    finish(true);
  }
  return (
    <Modal
      variant="floatSheet letterModal"
      title={done ? "Kartu masuk ke Chat" : "Kartu untuk " + to}
      close={close}
    >
      <div className="sheetScroll letterDesk" key={done ? "sent" : "draft"}>
        {done && (
          <div role="status" className="postReceipt">
            <MailCheck />
            Tersimpan di Chat simulasi bersama {to}.
          </div>
        )}
        <CardFace card={card} recipient={to} />
        {done ? (
          <small>
            Kartu hanya terlihat di tab ini dan hilang saat halaman dimuat
            ulang.
          </small>
        ) : (
          <>
            <div
              className="stampChoices"
              role="group"
              aria-label="Pilih desain kartu"
            >
              {themes.map((t) => {
                const { icon: Icon, label } = designs[t];
                return (
                  <button
                    key={t}
                    data-design={t}
                    aria-pressed={theme === t}
                    onClick={() => select(t)}
                  >
                    <Icon />
                    {label}
                    {t === theme && <Check />}
                  </button>
                );
              })}
            </div>
            <label className="noteInput">
              <span>
                Pesanmu <small>{note.length}/180</small>
              </span>
              <textarea
                rows={2}
                maxLength={180}
                aria-label="Pesan di kartu"
                placeholder="Tulis ucapanmu sendiri…"
                value={note}
                onChange={(e) => change(e.target.value)}
              />
            </label>
            <small>
              Kosongkan untuk memakai pesan contoh. Kartu hanya masuk ke Chat
              simulasi.
            </small>
          </>
        )}
      </div>
      <div className="sheetActions">
        <button onClick={close}>{done ? "Selesai" : "Batal"}</button>
        {done ? (
          <button
            className="yellow"
            onClick={() => {
              setFriend(id);
              close();
              go("pesan");
            }}
          >
            <MessagesSquare />
            Lihat di Chat
          </button>
        ) : (
          <button className="yellow" onClick={send}>
            <Send /> Kirim kartu
          </button>
        )}
      </div>
    </Modal>
  );
}

interface FeedProps {
  visit: (id: number) => void;
  discuss: (id: number) => void;
  write: (id: number) => void;
  reactTo: (id: number) => ReactNode;
  follow: (id: number) => ReactNode;
}
export function FriendFeed({
  visit,
  discuss,
  write,
  reactTo,
  follow,
}: FeedProps) {
  const { following, lessons } = useApp();
  const [filter, set] = useState("");
  const [only, toggle] = useState(false);
  const visible = friends
    .map((f, id) => ({ ...f, id }))
    .filter(
      (f) =>
        (!only || following.includes(f.id)) &&
        f.name.toLowerCase().includes(filter.trim().toLowerCase()),
    );
  return (
    <>
      <div className="clubHeading">
        <div>
          <h1>Aktivitas teman</h1>
          <small>
            Komunitas demo · Kartu dan pesan hanya terlihat di tab ini.
          </small>
        </div>
        <div className="findPals">
          <SearchBox value={filter} set={set} placeholder="Cari teman" />
          <button
            aria-pressed={only}
            className={only ? "blue" : ""}
            onClick={() => toggle((v) => !v)}
          >
            <Users />
            Diikuti
          </button>
        </div>
      </div>
      {visible.length ? (
        <div className="friendFeed">
          {visible.map(({ id, avatar, name, xp }) => {
            const { theme, icon: Icon, title, category } = events[id];
            const lesson = lessons[id % 3];
            return (
              <article key={id} className="friendPost" data-design={theme}>
                <header>
                  <button
                    className="postAuthor"
                    onClick={() => visit(id)}
                    aria-label={"Lihat profil " + name}
                  >
                    <Photo src={avatar} size={48} />
                    <span>
                      <b>{name}</b>{" "}
                      <span className="authorTime">
                        · {14 + id * 10} menit lalu
                      </span>
                      <small>
                        {rankOf(xp).title} · {fmt(xp)} XP
                      </small>
                    </span>
                  </button>
                  <button className="postProfile" onClick={() => visit(id)}>
                    Lihat Profil
                  </button>
                  {follow(id)}
                </header>
                <button
                  className="mailSky eventArt"
                  onClick={() => discuss(id)}
                >
                  <span className="postHeadline">
                    <small>
                      <Icon />
                      {category}
                    </small>
                    <strong>{id === 0 ? lesson.title : title}</strong>
                    <span>
                      {id === 0 ? "Buka materi" : lesson.title} <ArrowRight />
                    </span>
                  </span>
                  <PostArt theme={theme} />
                </button>
                <footer>
                  {reactTo(id)}
                  <button className="postCta" onClick={() => write(id)}>
                    <MailPlus />
                    Kirim ucapan
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="paper noPosts">
          <Sparkles />
          <h2>
            {only && !following.length
              ? "Belum ada teman yang kamu ikuti"
              : "Teman tidak ditemukan"}
          </h2>
          <button
            className="yellow"
            onClick={() => {
              toggle(false);
              set("");
            }}
          >
            Lihat semua teman
          </button>
        </div>
      )}
    </>
  );
}
