import {cleanPages,isInstruction,topic,usefulSentences} from "./lesson-text";
export type Point = { title: string; text: string; page: number };
export type Lesson = {
  id: string;
  fileName: string;
  status: string;
  points: Point[];
};
export type PickSet = { id: string; points: number[]; count: number };
export type Question = {
  prompt: string;
  choices: string[];
  source: string;
  point: number;
  id: string;
  excerpt: string;
  key: string;
  explanation?: string;
};
export type Attempt = {
  id: string;
  questions: Omit<Question, "key">[];
  mixed: boolean;
};
export type Result = {
  id: string;
  questions: Question[];
  answers: string[];
  points: number;
  mixed: boolean;
};
export const norm = (s: string) =>
  s.trim().toLocaleLowerCase("id").replace(/\s+/g, " ");
const skip = new Set(
  "adalah untuk yang atau dalam dengan bisa pada sebagai oleh dari juga agar lebih akan suatu antara dapat tidak maka setiap secara yaitu ketika maupun merupakan seperti kepada saat menjadi karena sebuah melalui adanya perlu sesuai setelah terhadap bahwa berikut sampai sedangkan harus salah hanya penting sangat sering besar kecil halaman bagian banyak".split(
    " ",
  ),
);
function terms(line: string) {
  return [
    ...new Set(
      (line.match(/[\p{L}\d]+/gu) || []).filter(
        (v) => v.length >= 4 && !skip.has(norm(v)) && /\p{L}/u.test(v),
      ),
    ),
  ];
}
export function splitPoints(pages: { text: string; pageNumber: number }[]) {
  const points: Point[] = [];
  const seen=new Set<string>();
  for (const page of cleanPages(pages)) {
    const text = page.text
      .replace(/\r/g, "")
      .replace(/^-- \d+ of \d+ --$/gm, "")
      .trim();
    const boundary = points.length;
    for (const para of text.split(/\n\s*\n+/)) {
      const sentences = para
        .split(/(?<!\b[A-Za-z0-9]\.)(?<=[.!?])\s+|\n(?=\d+[.)]\s)/)
        .flatMap(
          (s) =>
            s.replace(/\n/g, " ").match(/.{1,850}(?:\s+|$)|.{1,850}/g) || [],
        );
      for (const sentence of sentences) {
        const s = sentence.trim().replace(/\s+/g, " ");
        if (!s || isReaderNote(s) || isInstruction(s) || /^\d+$/.test(s)) continue;
        const prev = points.at(-1);
        if (
          points.length > boundary &&
          prev &&
          prev.page === page.pageNumber &&
          prev.text.length + s.length < 1250
        )
          prev.text += (/[=≈≤≥]/.test(s)||/[=≈≤≥]/.test(prev.text.split("\n").at(-1)!)?"\n":" ") + s;
        else points.push({ page: page.pageNumber, text: s, title: "" });
      }
    }
  }
  return points.filter(p=>{
    const key=norm(p.text);
    if(seen.has(key)||/\.{4,}\s*\d+$/.test(p.text)||isInstruction(p.text))return false;
    const candidates=usefulSentences(p.text);
    if(!candidates.length && (p.text.match(/\p{L}{2,}/gu)?.length??0)<3 && !/[=±÷×]/u.test(p.text))return false;
    seen.add(key);p.title=topic(candidates.find(s=>s.score>=6)?.s||p.text);
    return true;
  });
}
function shuffle<T>(arr: T[]) {
  for (let i = arr.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[k]] = [arr[k], arr[i]];
  }
  return arr;
}
// The PDF reader adds guidance for the model in separate paragraphs.
// Guard legacy excerpts and quiz input as well as newly parsed text.
export function isReaderNote(text: string) {
  return /^(?:--- (?:HALAMAN (?:\d+|MEMILIKI KANDIDAT INFORMASI VISUAL)|HASIL EKSTRAKSI TABEL YANG LOLOS PEMERIKSAAN|STATUS EKSTRAKSI TABEL: GAGAL) ---|\[Tidak ditemukan teks yang dapat diekstrak\.\]|Parser tabel mengalami kegagalan pada halaman ini\.|Periksa gambar halaman untuk menemukan tabel, grafik, diagram, rumus, ilustrasi, label, angka, dan hubungan visual yang tidak tertangkap oleh ekstraksi teks\.)/i.test(
    text.trim(),
  );
}
export function createQuiz(
  lessons: Lesson[],
  picks: PickSet[],
  total: number,
  typed: boolean,
) {
  if (
    !Number.isInteger(total) ||
    total < 1 ||
    total > 50 ||
    !picks.length ||
    new Set(picks.map((p) => p.id)).size !== picks.length ||
    picks.reduce((n, p) => n + p.count, 0) !== total
  )
    throw Error("Periksa pembagian jumlah soal.");
  return shuffle(
    picks.flatMap((p) => {
      const l = lessons.find((x) => x.id === p.id && x.status === "READY");
      if (
        !l ||
        !p.points.length ||
        !Number.isInteger(p.count) ||
        p.count < 1 ||
        p.points.some((i) => !Number.isInteger(i) || !l.points[i]) ||
        new Set(p.points).size !== p.points.length
      )
        throw Error(
          "Pilih materi yang disetujui beserta poin dan jumlah soal.",
        );
      const lines = p.points.flatMap((i) =>
        isReaderNote(l.points[i].text)
          ? []
          : l.points[i].text
              .split(/(?<=[.!?])\s+|\n+/)
              .filter((x) => x.length >= 18 && x.length<=440 && !isInstruction(x.trim()) && !/\?|\.{3,}|\b(?:kunci jawaban|daftar pustaka|latihan soal|hak cipta|glosarium|daftar isi|petunjuk penggunaan)\b/i.test(x))
              .map((excerpt) => ({ excerpt, point: i })),
      );
      // Keep identifiers stable while removing repeated headers and OCR fragments.
      const unique = new Map<string, (typeof lines)[number]>();
      for (const line of lines) {
        const clean = line.excerpt.trim();
        if (isReaderNote(clean) || (clean.match(/\p{L}{2,}/gu)?.length ?? 0) < 3 || /https?:\/\//i.test(clean)) continue;
        if (!unique.has(norm(clean))) unique.set(norm(clean), { ...line, excerpt: clean });
      }
      const pool = [
        ...new Set([...unique.values()].flatMap((x) => terms(x.excerpt)).map(norm)),
      ];
      const used = new Set<string>();
      const variants = shuffle([...unique.values()]).map(({ excerpt, point }) =>
        shuffle(terms(excerpt)).sort((a,b) => {
          const weight=(t:string)=>t.length+(norm(l.points[point].title).includes(norm(t))?24:0)
            + (norm(excerpt).startsWith(norm(t)+" adalah")?16:0);
          return weight(a)-weight(b);
        }).map((term) => {
          const key = norm(term);
          const other = shuffle(
            pool.filter((t) => t !== key && !norm(excerpt).includes(t)),
          ).slice(0, 3);
          const choices =
            typed || other.length < 2 ? [] : shuffle([...other, key]);
          const prompt = excerpt.replace(
            new RegExp("(?<![\\p{L}\\d])" + term + "(?![\\p{L}\\d])", "giu"),
            "_____",
          );
          return {
            prompt,
            choices,
            key,
            point,
            id: l.id,
            source:
              l.fileName +
              " · Poin " +
              (point + 1) +
              " · Hal. " +
              l.points[point].page,
            excerpt,
          };
        }),
      );
      const result: Question[] = [];
      while (variants.some((a) => a.length) && result.length < p.count) {
        for (const row of variants) {
          const item = row.pop();
          if (!item || used.has(norm(item.prompt)) || !item.prompt.includes("_____")) continue;
          used.add(norm(item.prompt));
          result.push(item);
          if (result.length === p.count) break;
        }
      }
      if (result.length < p.count)
        throw Error(
          l.fileName +
            " hanya mendukung " +
            result.length +
            " soal berbeda pada poin ini. Kurangi jumlah atau tambah poin.",
        );
      return result;
    }),
  );
}
export function score(
  questions: Question[],
  answers: string[],
  mixed: boolean,
) {
  return questions.reduce(
    (n, q, i) => n + (norm(answers[i]) === q.key ? (mixed ? 12 : 10) : 0),
    0,
  );
}
export const day = (now = new Date()) =>
  new Date(
    new Date(now.getTime() + 7 * 3600000).toISOString().slice(0, 10) +
      "T00:00:00Z",
  );
export function streak(last: Date | null, n: number, today: Date) {
  if (!last) return 1;
  const diff = today.getTime() - last.getTime();
  return diff === 0 ? n : diff === 86400000 ? n + 1 : 1;
}
