type Topic = "chat" | "duel";
type Listener = (topic: Topic) => void;

// The hosting package runs one web process. Only send invalidations, never records.
const globalLive = globalThis as typeof globalThis & { sumuhunLive?: Map<string, Set<Listener>> };
const rooms = globalLive.sumuhunLive ??= new Map<string, Set<Listener>>();

export function notify(topic: Topic, ...users: string[]) {
  for (const user of new Set(users)) rooms.get(user)?.forEach(send => send(topic));
}

export function streamFor(user: string, signal: AbortSignal) {
  const clients = rooms.get(user) ?? new Set<Listener>();
  if (clients.size >= 5) return new Response(null, { status: 429 });
  let cancelled = false;
  let cleanup: () => void;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      const write = (text: string) => {
        if (controller.desiredSize === null || controller.desiredSize < -5) return cleanup();
        controller.enqueue(encoder.encode(text + "\n\n"));
      };
      const send: Listener = topic => write("data: " + topic);
      const ping = setInterval(() => write(": keepalive"), 20000);
      const renew = setTimeout(cleanupAndClose, 240000);
      function cleanupAndClose() { cleanup(); }
      let closed = false;
      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(ping);
        clearTimeout(renew);
        signal.removeEventListener("abort", cleanup);
        clients.delete(send);
        if (!clients.size) rooms.delete(user);
        if (!cancelled && controller.desiredSize !== null) controller.close();
      };
      if (signal.aborted) return cleanup();
      clients.add(send);
      rooms.set(user, clients);
      signal.addEventListener("abort", cleanup, { once: true });
      write("retry: 2000\ndata: ready");
    },
    cancel() { cancelled = true; cleanup(); },
  });
  return new Response(stream, { headers: {
    "Content-Type": "text/event-stream",
    "Cache-Control": "private, no-store, no-transform",
    "X-Accel-Buffering": "no",
  } });
}
