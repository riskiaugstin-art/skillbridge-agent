import { norm, type Result } from "./practice";
export function focusPoints(attempts: Result[]) {
  const map = new Map<
    string,
    {
      id: string;
      point: number;
      source: string;
      total: number;
      miss: number;
      weight: number;
      index: number;
    }
  >();
  for (const [a, r] of attempts.entries()) {
    r.questions.forEach((q, i) => {
      const key = q.id + ":" + q.point;
      const row = map.get(key) ?? {
        id: q.id,
        point: q.point,
        source: q.source,
        total: 0,
        miss: 0,
        weight: 0,
        index: i,
      };
      const missed = norm(r.answers[i] || "") !== q.key;
      row.total++;
      if (missed) {
        if (!row.miss) row.index = i;
        row.miss++;
      }
      row.weight += (missed ? 2 : -1) / (1 + a);
      map.set(key, row);
    });
  }
  return Array.from(map.values()).sort(
    (a, b) => b.weight - a.weight || b.miss - a.miss,
  );
}
