import { Peer } from "./PeerProfile";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Heart,
  MessageCircle,
  MessageSquarePlus,
  Reply,
  Send,
  Smile,
  UserPlus,
  X,
  MailPlus,
  Users,
  PenLine,
} from "lucide-react";
import { fmt, go, type Postcard } from "./model";
import { PostArt } from "./PostArt";
import { request, refresh, stamp, useLive, type Person } from "./Activity";
import { Tabs, SearchBox, Modal } from "./ui";
type Theme = Postcard["theme"];
type Post = {
  id: string;
  author: Person;
  theme: Theme;
  body: string;
  createdAt: string;
  liked: boolean;
  _count: { comments: number; likes: number };
};
type Comment = Pick<Post, "id" | "body" | "author" | "createdAt">;
type Message = {
  id: string;
  senderId: string;
  theme?: Theme;
  body: string;
  createdAt: string;
  readAt: string | null;
  reply?: { senderId: string; body: string };
};
const art = {
  thanks: "Terima kasih",
  spark: "Semangat",
  launch: "Selamat",
  prize: "Hebat",
};
const titles = {
  thanks: "Catatan belajar",
  spark: "Target hari ini",
  launch: "Pencapaian",
  prize: "Hasil latihan",
};
const themes = Object.keys(art) as Theme[];
const esc = encodeURIComponent;
function Avatar({ who }: { who: Person }) {
  return (
    <span
      className="suAvatar"
      data-color={who.id.charCodeAt(who.id.length - 1) % 4}
    >
      {who.displayName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
function Card({ theme, children }: { theme: Theme; children: ReactNode }) {
  return (
    <div className="suArt" data-art={theme}>
      <PostArt theme={theme} />
      <div>{children}</div>
    </div>
  );
}
function Selector({
  value,
  onChange,
  post = false,
}: {
  value?: Theme;
  onChange: (v: Theme) => void;
  post?: boolean;
}) {
  return (
    <div className="suChoices">
      {themes.map((k) => (
        <button
          type="button"
          key={k}
          aria-pressed={value === k}
          onClick={() => onChange(k)}
        >
          {post ? titles[k] : art[k]}
        </button>
      ))}
    </div>
  );
}
function useSubmit() {
  const [busy, lock] = useState(false),
    [error, warn] = useState("");
  async function run(action: () => Promise<void>) {
    if (busy) return;
    lock(true);
    warn("");
    try {
      await action();
    } catch (e) {
      warn(e instanceof Error ? e.message : "Coba lagi sebentar.");
    } finally {
      lock(false);
    }
  }
  return { busy, run, error };
}
function Compose({ close, saved }: { close: () => void; saved: () => void }) {
  const [value, change] = useState(""),
    [theme, pick] = useState<Theme>("thanks");
  const { busy, run, error } = useSubmit();
  return (
    <Modal title="Bagikan kabar" close={close} variant="socialSheet">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await request("", { action: "post", theme, body: value });
            saved();
          });
        }}
      >
        <Card theme={theme}>
          <b>{titles[theme]}</b>
          <p>{value || "Apa yang kamu pelajari hari ini?"}</p>
        </Card>
        <Selector post value={theme} onChange={pick} />
        <textarea
          autoFocus
          rows={3}
          maxLength={500}
          required
          value={value}
          aria-label="Isi postingan"
          onChange={(e) => change(e.target.value)}
          placeholder="Tulis kabar belajarmu…"
        />
        <small>
          Terlihat oleh pengguna SUMUHUN. Materi pribadimu tetap tersimpan di
          akun.
        </small>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy || !value.trim()} className="yellow">
          <Send size={18} />
          Bagikan
        </button>
      </form>
    </Modal>
  );
}
function Comments({
  postId,
  changed,
}: {
  postId: string;
  changed: () => void;
}) {
  const [draft, set] = useState(""),
    [older, more] = useState<Comment[]>([]);
  const {
    data,
    load,
    error: loadError,
  } = useLive<Comment[]>("comments&id=" + esc(postId));
  const { busy, run, error } = useSubmit();
  const items = [...(data || []), ...older];
  return (
    <div className="suReplies">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await request("", { action: "comment", id: postId, body: draft });
            set("");
            more([]);
            await load();
            changed();
          });
        }}
      >
        <input
          value={draft}
          aria-label="Komentar"
          maxLength={350}
          onChange={(e) => set(e.target.value)}
          placeholder="Tulis komentar…"
          required
        />
        <button
          className="blue"
          aria-label="Kirim komentar"
          disabled={busy || !draft.trim()}
        >
          <Send size={18} />
        </button>
      </form>
      {(error || loadError) && <p role="alert">{error || loadError}</p>}
      {items.map((c) => (
        <div className="suComment" key={c.id}>
          <Avatar who={c.author} />
          <div>
            <b>{c.author.displayName}</b> <small>{stamp(c.createdAt)}</small>
            <p>{c.body}</p>
          </div>
        </div>
      ))}
      {items.length > 0 && items.length % 30 === 0 && (
        <button
          disabled={busy}
          onClick={() =>
            run(async () => {
              more([
                ...older,
                ...(await request<Comment[]>(
                  "comments&id=" + postId + "&before=" + items.at(-1)?.id,
                )),
              ]);
            })
          }
        >
          Komentar sebelumnya
        </button>
      )}
    </div>
  );
}
function usePeople(id = "", interval = 0) {
  const [text, set] = useState(""),
    [query, search] = useState("");
  useEffect(() => {
    const t = setTimeout(() => search(text), 280);
    return () => clearTimeout(t);
  }, [text]);
  const list = useLive<Person[]>(
    "people&id=" + esc(id) + "&q=" + esc(query),
    interval,
  );
  return {
    ...list,
    searchBox: <SearchBox value={text} set={set} placeholder="Cari teman" />,
  };
}
function Directory() {
  const { data, load, error, searchBox } = usePeople();
  const { busy, run, error: failure } = useSubmit();
  return (
    <section className="paper suDirectory">
      <h2>
        <Users size={22} />
        Teman belajar
      </h2>
      {searchBox}
      {(error || failure) && <p role="alert">{error || failure}</p>}
      {data?.length === 0 && <small>Belum ada teman yang cocok.</small>}
      {data?.map((u) => (
        <div key={u.id} className="suPerson">
          <Avatar who={u} />
          <span>
            <b>
              <a href={"#teman-belajar/" + u.id}>{u.displayName}</a>
            </b>
            <small>{fmt(u.totalXp)} XP</small>
          </span>
          <button
            aria-label={
              (u.following ? "Berhenti mengikuti " : "Ikuti ") + u.displayName
            }
            title={u.following ? "Mengikuti" : "Ikuti"}
            className={u.following ? "sky" : ""}
            disabled={busy}
            onClick={() =>
              run(async () => {
                await request("", {
                  action: "follow",
                  id: u.id,
                  on: !u.following,
                });
                await load();
              })
            }
          >
            {u.following ? <Check size={17} /> : <UserPlus size={17} />}
          </button>
          <a
            className="btn"
            title="Kirim pesan"
            aria-label={"Chat dengan " + u.displayName}
            href={"#chat/" + u.id}
          >
            <MessageCircle size={17} />
          </a>
        </div>
      ))}
    </section>
  );
}
function Feed({ me, id }: { me: string; id: string }) {
  const [revision, edit] = useState<{ id: string; body: string }>();
  const [composer, show] = useState(false),
    [following, filter] = useState(false),
    [thread, open] = useState(id),
    [pages, set] = useState<string[]>([]);
  const { data, load, error } = useLive<Post[]>(
    "feed&id=" +
      esc(id) +
      "&filter=" +
      (following ? "follow" : "all") +
      "&before=" +
      (pages.at(-1) || ""),
  );
  const { run, busy, error: failure } = useSubmit();
  return (
    <>
      <header className="suHeading">
        <h1>{id ? "Diskusi" : "Kabar belajar"}</h1>
        <div className="row wrap">
          <a href={id ? "#beranda" : "#contoh"} className="btn">
            {id ? "Ke beranda" : "Lihat contoh"}
          </a>
          <button className="yellow" onClick={() => show(true)}>
            <PenLine size={17} />
            Tulis kabar
          </button>
        </div>
      </header>
      {revision && (
        <Modal title="Edit kabar" close={() => edit(undefined)}>
          <div className="paper stack">
            <textarea
              aria-label="Isi kabar"
              maxLength={500}
              value={revision.body}
              onChange={(e) => edit({ ...revision, body: e.target.value })}
            />
            <button
              className="yellow"
              disabled={busy || !revision.body.trim()}
              onClick={() =>
                run(async () => {
                  await request("", { action: "revise", ...revision });
                  edit(undefined);
                  await load();
                })
              }
            >
              Simpan
            </button>
            <button
              disabled={busy}
              className="red"
              onClick={() => {
                if (
                  window.confirm(
                    "Hapus kabar ini beserta komentar dan sukanya?",
                  )
                )
                  run(async () => {
                    await request("", {
                      action: "removePost",
                      id: revision.id,
                    });
                    edit(undefined);
                    if (id) go("beranda");
                    else await load();
                  });
              }}
            >
              Hapus kabar
            </button>
            {failure && <p role="alert">{failure}</p>}
          </div>
        </Modal>
      )}
      {composer && (
        <Compose
          close={() => show(false)}
          saved={() => {
            show(false);
            filter(false);
            set([]);
            if (id) go("beranda");
            else void load();
          }}
        />
      )}
      <div className="suFeedGrid">
        <div className="stack">
          {!id && (
            <div className="suFilter">
              {["Terbaru", "Diikuti"].map((t, i) => (
                <button
                  key={t}
                  aria-pressed={following === !!i}
                  onClick={() => {
                    filter(!!i);
                    set([]);
                    void load();
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
          {(error || failure) && <p role="alert">{error || failure}</p>}
          {!data && !error && <p role="status">Memuat kabar…</p>}
          {data?.length === 0 && (
            <section className="paper suEmpty">
              <Card theme="launch">
                <h2>
                  {id
                    ? "Kabar tidak tersedia"
                    : following
                      ? "Belum ada kabar teman"
                      : "Apa yang kamu pelajari hari ini?"}
                </h2>
                <p>
                  {id
                    ? "Cek kabar lain dari beranda."
                    : following
                      ? "Ikuti teman untuk melihat kabarnya di sini."
                      : "Bagikan satu hal yang baru kamu pahami."}
                </p>
              </Card>
              {!id && (
                <button className="yellow" onClick={() => show(true)}>
                  Tulis kabar pertama
                </button>
              )}
            </section>
          )}
          {data?.map((post) => (
            <article key={post.id} className="paper suPost">
              <div className="suPerson">
                <Avatar who={post.author} />
                <span>
                  <b>
                    <a
                      href={
                        post.author.id === me
                          ? "#profil"
                          : "#teman-belajar/" + post.author.id
                      }
                    >
                      {post.author.displayName}
                    </a>
                  </b>
                  <small>
                    {stamp(post.createdAt)} · {fmt(post.author.totalXp)} XP
                  </small>
                </span>
                {post.author.id === me && (
                  <button
                    onClick={() => edit({ id: post.id, body: post.body })}
                  >
                    Edit
                  </button>
                )}
                {post.author.id !== me && (
                  <a className="btn" href={"#chat/" + post.author.id}>
                    <MessageCircle size={16} />
                    Chat
                  </a>
                )}
              </div>
              <Card theme={post.theme}>
                <b>{titles[post.theme]}</b>
                <p>{post.body}</p>
              </Card>
              <div className="row wrap">
                <button
                  aria-pressed={post.liked}
                  className={post.liked ? "isLiked" : ""}
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await request("", {
                        action: "like",
                        id: post.id,
                        on: !post.liked,
                      });
                      await load();
                    })
                  }
                >
                  <Heart
                    size={17}
                    fill={post.liked ? "currentColor" : "none"}
                  />
                  {post._count.likes} Suka
                </button>
                <button
                  aria-expanded={thread === post.id}
                  onClick={() => open(thread === post.id ? "" : post.id)}
                >
                  <MessageCircle size={17} />
                  {post._count.comments} Komentar
                </button>
              </div>
              {thread === post.id && (
                <Comments postId={post.id} changed={load} />
              )}
            </article>
          ))}
          <div className="row wrap">
            {pages.length > 0 && (
              <button onClick={() => set(pages.slice(0, -1))}>
                Lebih baru
              </button>
            )}
            {data?.length === 12 && (
              <button onClick={() => set([...pages, data[11].id])}>
                Kabar sebelumnya
              </button>
            )}
          </div>
        </div>
        <Directory />
      </div>
    </>
  );
}

function Thread({
  id,
  me,
  changed,
}: {
  id: string;
  me: string;
  changed: () => void;
}) {
  const path = "thread&id=" + esc(id);
  const { data, error, load } = useLive<{ peer: Person; messages: Message[] }>(
    path,
    5500,
  );
  const [draft, input] = useState(""),
    [reply, quote] = useState<Message>(),
    [mode, panel] = useState<"emoji" | "cards">(),
    [theme, pick] = useState<Theme>();
  const [older, more] = useState<Message[]>([]),
    [end, stop] = useState(false);
  const { busy, run, error: failure } = useSubmit();
  const stream = useRef<HTMLDivElement>(null),
    box = useRef<HTMLTextAreaElement>(null),
    bottom = useRef(true),
    dedupe = useRef("");
  const rows = data?.messages,
    last = rows?.at(-1),
    incoming = rows?.findLast((m) => m.senderId === id && !m.readAt),
    peer = data?.peer;
  const [newer, miss] = useState(false);
  const lastId = last?.id,
    lastSender = last?.senderId;
  useEffect(() => {
    const el = stream.current;
    if (!el || !lastId) return;
    if (bottom.current || lastSender === me) el.scrollTop = el.scrollHeight;
    else miss(true);
  }, [lastId, lastSender, me]);
  const seen = incoming?.id;
  useEffect(() => {
    if (!seen || newer || !bottom.current || document.hidden) return;
    request("", { action: "seen", id, message: seen })
      .then(() => {
        refresh();
        changed();
      })
      .catch(() => {});
  }, [seen, id, newer, changed]);
  const send = () =>
    run(async () => {
      const body = draft.trim() || (theme ? art[theme] + "!" : "");
      if (!body) return;
      if (!dedupe.current) dedupe.current = crypto.randomUUID();
      await request("", {
        action: "send",
        id,
        theme,
        body,
        replyTo: reply?.id,
        clientId: dedupe.current,
      });
      dedupe.current = "";
      input("");
      quote(undefined);
      panel(undefined);
      pick(undefined);
      bottom.current = true;
      await load();
      changed();
      box.current?.focus();
    });
  if (!peer)
    return (
      <div className="suIntro">
        <a className="btn" href="#chat">
          Kembali
        </a>
        <p>{error || "Memuat percakapan…"}</p>
      </div>
    );
  return (
    <div className="suThread">
      <header>
        <a
          className="btn suBack"
          href="#chat"
          aria-label="Kembali ke daftar chat"
        >
          <ArrowLeft />
        </a>
        <Avatar who={peer} />
        <span>
          <b>
            <a href={"#teman-belajar/" + id + "/chat"}>{peer.displayName}</a>
          </b>
          <small>Percakapan pribadi</small>
        </span>
        <button
          className="yellow"
          title="Kirim kartu"
          aria-label="Kirim kartu"
          onClick={() => panel(mode === "cards" ? undefined : "cards")}
        >
          <MailPlus size={19} />
        </button>
      </header>
      <div
        className="suStream"
        ref={stream}
        role="log"
        aria-label="Pesan"
        onScroll={(e) => {
          const el = e.currentTarget;
          bottom.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 64;
          if (bottom.current) miss(false);
        }}
      >
        {!end && rows?.length === 40 && (
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                const el = stream.current!,
                  height = el.scrollHeight;
                const before = older[0]?.id || rows[0].id;
                const prev = await request<{ messages: Message[] }>(
                  path + "&before=" + before,
                );
                more([...prev.messages, ...older]);
                stop(prev.messages.length < 40);
                requestAnimationFrame(() => {
                  el.scrollTop += el.scrollHeight - height;
                });
              })
            }
          >
            Pesan terdahulu
          </button>
        )}
        {!last && (
          <div className="suStart">
            <Card theme="thanks">
              <h2>Sapa {peer.displayName}</h2>
              <p>Mulai dengan satu pertanyaan atau kirim kartu.</p>
            </Card>
            {["Hai, lagi belajar apa?", "Mau latihan bareng?"].map((s) => (
              <button
                key={s}
                onClick={() => {
                  input(s);
                  box.current?.focus();
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}
        {[...older, ...(rows || [])].map((m) => {
          const mine = m.senderId === me;
          return (
            <article key={m.id} className={"suBubble " + (mine ? "out" : "in")}>
              {m.reply && (
                <blockquote>
                  <b>{m.reply.senderId === me ? "Kamu" : peer.displayName}</b>
                  {m.reply.body}
                </blockquote>
              )}
              {m.theme ? (
                <Card theme={m.theme}>
                  <b>{art[m.theme]}</b>
                  <p>{m.body}</p>
                </Card>
              ) : (
                <p>{m.body}</p>
              )}
              <footer>
                <small>{stamp(m.createdAt)}</small>
                {mine &&
                  (m.readAt ? (
                    <CheckCheck size={17} aria-label="Dibaca" />
                  ) : (
                    <Check size={16} aria-label="Terkirim" />
                  ))}
                <button
                  title="Balas"
                  aria-label={"Balas " + m.body.slice(0, 30)}
                  onClick={() => {
                    quote(m);
                    box.current?.focus();
                  }}
                >
                  <Reply size={16} />
                </button>
              </footer>
            </article>
          );
        })}
      </div>
      {newer && (
        <button
          className="yellow"
          onClick={() => {
            stream.current!.scrollTop = stream.current!.scrollHeight;
            miss(false);
          }}
        >
          Lihat pesan baru
        </button>
      )}
      <div className="suComposer">
        {(failure || error) && <small role="alert">{failure || error}</small>}
        {reply && (
          <div className="suQuote">
            <span>Balas · {reply.body}</span>
            <button
              aria-label="Batal membalas"
              onClick={() => quote(undefined)}
            >
              <X size={16} />
            </button>
          </div>
        )}
        {mode === "emoji" && (
          <div className="suEmoji">
            {["👋", "😊", "✨", "🔥", "🙌", "💡", "🥳", "📚"].map((e) => (
              <button
                key={e}
                onClick={() => {
                  input((s) => (s + e).slice(0, 1500));
                  box.current?.focus();
                }}
              >
                {e}
              </button>
            ))}
          </div>
        )}
        {mode === "cards" && (
          <Selector
            value={theme}
            onChange={(v) => {
              pick(v);
              panel(undefined);
              box.current?.focus();
            }}
          />
        )}
        {theme && (
          <div className="suDraftCard">
            <Card theme={theme}>
              <b>{art[theme]}</b>
              <p>{draft || art[theme] + "!"}</p>
            </Card>
            <button aria-label="Hapus kartu" onClick={() => pick(undefined)}>
              <X size={18} />
            </button>
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <button
            type="button"
            aria-label="Emoji"
            onClick={() => panel(mode === "emoji" ? undefined : "emoji")}
          >
            <Smile size={21} />
          </button>
          <textarea
            ref={box}
            aria-label="Pesan"
            rows={1}
            maxLength={1500}
            value={draft}
            disabled={busy}
            placeholder="Tulis pesan…"
            onChange={(e) => {
              dedupe.current = "";
              input(e.target.value);
            }}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                matchMedia("(pointer:fine)").matches
              ) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <button
            className="blue"
            aria-label="Kirim pesan"
            disabled={busy || (!draft.trim() && !theme)}
          >
            <Send size={20} />
          </button>
        </form>
      </div>
    </div>
  );
}
function Chat({ me, id }: { me: string; id: string }) {
  const { data, load, error, searchBox } = usePeople(id, 20000);
  return (
    <section className={"suMessenger " + (id ? "selected" : "")}>
      <div className="suRoster">
        <header>
          <h1>Chat</h1>
          <button
            title="Pesan baru"
            aria-label="Pesan baru"
            onClick={() =>
              document
                .querySelector<HTMLInputElement>(".suRoster input")
                ?.focus()
            }
          >
            <MessageSquarePlus size={20} />
          </button>
        </header>
        {searchBox}
        <div className="suContactList">
          {error && <p role="alert">{error}</p>}
          {!data && !error && <small>Memuat teman…</small>}
          {data?.length === 0 && <p>Belum ada teman yang cocok.</p>}
          {data?.map((u) => (
            <a
              key={u.id}
              className="suPerson"
              href={"#chat/" + u.id}
              aria-current={id === u.id ? "page" : undefined}
            >
              <Avatar who={u} />
              <span>
                <b>{u.displayName}</b>
                <small>{u.last || "Mulai obrolan"}</small>
              </span>
              <span className="suTime">
                {u.at && <small>{stamp(u.at, false)}</small>}
                {!!u.unread && <i>{u.unread}</i>}
              </span>
            </a>
          ))}
        </div>
        <a className="btn" href="#pesan">
          Coba chat simulasi{" "}
          <ArrowLeft size={16} style={{ transform: "rotate(180deg)" }} />
        </a>
      </div>
      {id ? (
        <Thread key={id} id={id} me={me} changed={load} />
      ) : (
        <div className="suIntro">
          <Card theme="thanks">
            <h2>Ruang obrolan</h2>
            <p>Pilih teman untuk saling bertanya atau berkirim kartu.</p>
          </Card>
          {data?.[0] && (
            <a className="btn yellow" href={"#chat/" + data[0].id}>
              <MessageCircle size={18} />
              Sapa {data[0].displayName}
            </a>
          )}
        </div>
      )}
    </section>
  );
}
export default function Social({
  origin,
  page,
  id = "",
  me,
}: {
  page: string;
  id?: string;
  origin?: string;
  me: string;
}) {
  return (
    <>
      <Tabs
        page={page === "chat" ? "chat" : "beranda"}
        items={[
          ["beranda", "Beranda"],
          ["arena", "Arena XP"],
          ["chat", "Chat"],
        ]}
      />
      {page === "teman-belajar" ? (
        <Peer key={id} id={id} origin={origin} me={me} />
      ) : page === "chat" ? (
        <Chat me={me} id={id} />
      ) : (
        <Feed key={id} me={me} id={id} />
      )}
    </>
  );
}
