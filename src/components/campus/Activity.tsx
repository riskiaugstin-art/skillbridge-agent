import { useState, useCallback, useEffect, useRef } from "react";
import {
  Bell,
  CheckCheck,
  Heart,
  MessageCircle,
  ShieldCheck,
  UserPlus,
  ArrowRight,
} from "lucide-react";
import { Modal } from "./Modal";
export type Person = {
  id: string;
  displayName: string;
  totalXp: number;
  following?: boolean;
  unread?: number;
  at?: string;
  last?: string;
};
type Notice = {
  id: string;
  createdAt: string;
  readAt: string | null;
  actor: Person | null;
  kind: "LOGIN" | "COMMENT" | "LIKE" | "FOLLOW" | "DUEL";
  detail: string;
  postId?: string;
};
export const stamp = (date: string, day = true) =>
  new Date(date).toLocaleString("id-ID", {
    ...(day ? { day: "numeric", month: "short" } : {}),
    hour: "2-digit",
    minute: "2-digit",
  });
export const refresh = () => window.dispatchEvent(new Event("sumuhun:inbox"));
export async function request<T = unknown>(
  query: string,
  payload?: object,
): Promise<T> {
  const r = await fetch(
    "/api/community" + (query ? "?view=" + query : ""),
    payload
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      : { cache: "no-store" },
  );
  const result = await r.json();
  if (!r.ok) throw Error(result.error || "Data belum bisa dimuat.");
  return result;
}
let connected = false;
function useInboxStream() {
  useEffect(() => {
    if (!window.EventSource) return;
    let source: EventSource | undefined;
    let reconnect: ReturnType<typeof setTimeout>;
    const stop = () => {
      clearTimeout(reconnect);
      source?.close();
      source = undefined;
      connected = false;
    };
    function start() {
      stop();
      if (document.hidden) return;
      source = new EventSource("/api/community/live");
      source.onmessage = event => {
        connected = true;
        window.dispatchEvent(new CustomEvent("sumuhun:live", { detail: event.data }));
      };
      source.onerror = () => {
        stop();
        reconnect = setTimeout(start, 5000 + Math.random() * 4000);
      };
    }
    start();
    document.addEventListener("visibilitychange", start);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", start);
    };
  }, []);
}

export function useLive<T>(query: string, interval = 0) {
  const [entry, save] = useState<{ query: string; result: T }>(),
    [error, warn] = useState("");
  const rev = useRef(0);
  const load = useCallback(async () => {
    if (!query) return;
    const current = ++rev.current;
    try {
      const result = await request<T>(query);
      if (rev.current === current) {
        save({ query, result });
        warn("");
      }
    } catch (err) {
      if (rev.current === current)
        warn(err instanceof Error ? err.message : "Coba lagi.");
    }
  }, [query]);
  useEffect(() => {
    const tick = () => {
      if (!document.hidden) void load();
    };
    tick();
    const kind = query.split("&")[0];
    const subscribed = ["people", "thread", "duels", "count", "inbox"].includes(kind);
    let pending: ReturnType<typeof setTimeout>;
    const onEvent = (event: Event) => {
      const topic = (event as CustomEvent<string>).detail;
      if (topic === "chat" && (kind === "duels" || kind === "inbox")) return;
      if (topic === "duel" && (kind === "thread" || kind === "people")) return;
      clearTimeout(pending);
      pending = setTimeout(tick, 180);
    };
    if (subscribed) window.addEventListener("sumuhun:live", onEvent);
    let last = Date.now();
    const timer = interval ? setInterval(() => {
      if (connected && subscribed && kind !== "duels" && Date.now() - last < 90000) return;
      last = Date.now();
      tick();
    }, interval) : undefined;
    document.addEventListener("visibilitychange", tick);
    if (query === "count") window.addEventListener("sumuhun:inbox", tick);
    return () => {
      rev.current++;
      clearInterval(timer);
      clearTimeout(pending);
      window.removeEventListener("sumuhun:live", onEvent);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("sumuhun:inbox", tick);
    };
  }, [load, query, interval]);
  return {
    data: entry?.query === query ? entry?.result : undefined,
    load,
    error,
  };
}
const labels = {
  DUEL: ["menantangmu berduel", ShieldCheck],
  LOGIN: ["Login baru", ShieldCheck],
  COMMENT: ["mengomentari postinganmu", MessageCircle],
  LIKE: ["menyukai postinganmu", Heart],
  FOLLOW: ["mengikutimu", UserPlus],
} as const;
export function BellMenu() {
  const [open, show] = useState(false),
    [only, filter] = useState(false),
    [cursor, page] = useState<string[]>([]),
    [error, warn] = useState("");
  useInboxStream();
  const { data: count } = useLive<{ notices: number; messages: number }>(
    "count",
    45000,
  );
  const {
    data: list,
    load,
    error: loadError,
  } = useLive<Notice[]>(
    open
      ? "inbox&filter=" +
          (only ? "unread" : "all") +
          "&before=" +
          (cursor.at(-1) || "")
      : "",
  );
  const close = () => {
    show(false);
    page([]);
    warn("");
  };
  async function read(n?: Notice) {
    try {
      await request("", { action: "read", id: n?.id });
      refresh();
      if (n?.postId || n?.actor) {
        location.hash =
          n.kind === "DUEL"
            ? n.detail==="Lawan publik ditemukan."?"battle/public":"battle/"+n.actor?.id
            : n.postId
              ? "diskusi/" + n.postId
              : "chat/" + n.actor?.id;
        close();
      } else {
        page([]);
        await load();
      }
    } catch {
      warn("Gagal memperbarui notifikasi.");
    }
  }
  const n = count?.notices ?? 0;
  return (
    <>
      <button
        className="suBell"
        aria-label={"Notifikasi, " + n + " belum dibaca"}
        title="Notifikasi"
        onClick={() => show(true)}
      >
        <Bell size={21} strokeWidth={2.6} />
        {n > 0 && <b>{n > 99 ? "99+" : n}</b>}
      </button>
      {open && (
        <Modal variant="inboxSheet" title="Notifikasi" close={close}>
          <div className="inboxTools">
            <button
              aria-pressed={!only}
              onClick={() => {
                filter(false);
                page([]);
              }}
            >
              Semua
            </button>
            <button
              aria-pressed={only}
              onClick={() => {
                filter(true);
                page([]);
              }}
            >
              Belum dibaca
            </button>
            <button
              title="Tandai semua dibaca"
              aria-label="Tandai semua dibaca"
              onClick={() => read()}
            >
              <CheckCheck />
            </button>
          </div>
          {(error || loadError) && <p role="alert">{error || loadError}</p>}
          <div className="noticeList">
            {!list && !loadError && <p>Memuat kabar…</p>}
            {list?.length === 0 && (
              <p>{only ? "Semua sudah kamu baca." : "Belum ada kabar baru."}</p>
            )}
            {list?.map((item) => {
              const [title, Icon] = labels[item.kind];
              return (
                <button
                  key={item.id}
                  className={"noticeItem " + item.kind}
                  data-fresh={!item.readAt}
                  onClick={() => read(item)}
                >
                  <span className="noticeIcon">
                    <Icon size={20} />
                  </span>
                  <span>
                    <b>
                      {item.actor?.displayName} {title}
                    </b>
                    <span>{item.detail}</span>
                    <small>{stamp(item.createdAt)}</small>
                  </span>
                  {item.postId || item.actor ? (
                    <ArrowRight size={16} />
                  ) : !item.readAt ? (
                    <i />
                  ) : null}
                </button>
              );
            })}
          </div>
          <div className="row wrap">
            {cursor.length > 0 && (
              <button onClick={() => page(cursor.slice(0, -1))}>
                Lebih baru
              </button>
            )}
            {list?.length === 25 && (
              <button onClick={() => page([...cursor, list[24].id])}>
                Lebih lama
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
