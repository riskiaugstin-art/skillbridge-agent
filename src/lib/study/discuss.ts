import { z } from "zod";
import { isReaderNote, norm, type Point } from "./practice";
import { coachAI, mentorText } from "./mentor-ai";

export const discussion = z.object({
  point: z.number().int().nonnegative(),
  query: z.string().trim().min(2).max(400),
  history: z.array(z.object({
    q: z.string().max(400), a: z.string().max(1400),
  })).max(3).default([]),
});

export function references(points: Point[], current: number, query: string) {
  const terms = [...new Set(norm(query).match(/[\p{L}\d]{4,}/gu))].slice(0, 18);
  const related = points.map((p,i) => ({
    i, score: terms.reduce((n,t) => n + Number(norm(p.text).includes(t)),0),
  })).filter(x => x.i !== current && x.score && !isReaderNote(points[x.i].text))
    .sort((a,b) => b.score - a.score || Math.abs(a.i-current)-Math.abs(b.i-current));
  return [current, ...related.slice(0,2).map(x => x.i)].map(i => ({
    point:i, page:points[i].page, text:points[i].text.slice(0,900),
  }));
}

export async function discuss(user: string, points: Point[], input: z.infer<typeof discussion>) {
  const sources = references(points, input.point, input.query);
  const raw = await coachAI(user,
    'Jawab pertanyaan terbaru sebagai tutor. Gunakan riwayat hanya untuk memahami rujukan, bukan sebagai sumber fakta. Hanya gunakan kutipan sumber. Jika tidak cukup bukti, katakan yang belum ada. Terangkan langkah singkat dan ajukan satu pertanyaan cek pemahaman. Maksimal 110 kata. Kembalikan JSON {"reply":"jawaban","quote":"kutipan persis minimal delapan karakter dari satu sumber"}.',
    { sources, history: input.history, question: input.query });
  if (raw) {
    try {
      const parsed = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}")+1));
      const reply = mentorText(JSON.stringify(parsed));
      const quote = z.string().trim().min(8).max(380).parse(parsed.quote);
      const source = sources.find(s => s.text.includes(quote));
      if (reply && source) return {reply, quote, point:source.point, page:source.page, generated:true};
    } catch { /* Never show unverified model output. */ }
  }
  const source = sources[1] ?? sources[0];
  return { reply: "Belum ada jawaban AI dengan kutipan yang cocok. Baca bagian ini lalu coba pertanyaan yang lebih spesifik.",
    quote:source.text.slice(0,380), point:source.point, page:source.page, generated:false };
}
