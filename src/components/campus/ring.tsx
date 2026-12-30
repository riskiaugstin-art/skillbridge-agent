import { useEffect, useRef } from "react";
import { backdrop, drawScene, type Action } from "./boxing";

export function Ring({
  action,
  search = false,
}: {
  action?: Action;
  search?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const current = useRef({ action, search });
  useEffect(() => {
    current.current = { action, search };
  }, [action, search]);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const layer = backdrop(),
      motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      last = -Infinity,
      visible = true;
    function paint(now: number) {
      const { action, search } = current.current;
      const ms = action ? now - action.start : 0;
      if (
        visible &&
        (now - last >= 1000 / (action ? 65 : 30) || motion.matches)
      ) {
        drawScene(
          ctx!,
          layer,
          motion.matches ? 0 : now / 1000,
          action,
          ms,
          search,
          motion.matches,
        );
        last = now;
      }
      if (visible && !motion.matches) frame = requestAnimationFrame(paint);
    }
    function resume() {
      cancelAnimationFrame(frame);
      last = -Infinity;
      if (visible) paint(performance.now());
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      resume();
    });
    observer.observe(canvas);
    motion.addEventListener("change", resume);
    resume();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      motion.removeEventListener("change", resume);
    };
  }, [search]);
  return (
    <div className="ring">
      <canvas
        width="1200"
        height="640"
        ref={ref}
        aria-label={
          search
            ? "Petinju biru menunggu lawan"
            : "Petinju biru dan merah di atas ring"
        }
        role="img"
      />
    </div>
  );
}
