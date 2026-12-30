/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS fixture for the provider adapter */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createQuiz, score } = require("../src/lib/study/practice.ts");
const { focusPoints } = require("../src/lib/study/coach.ts");
const { matchQuestions } = require("../src/lib/study/duel.ts");
const excerpt = "Penyebut menunjukkan banyaknya bagian yang sama besar.";
const lesson = {
  id: "test",
  fileName: "Uji.pdf",
  status: "READY",
  points: [
    { text: excerpt, page: 4, title: "Pecahan" },
    {
      text: "--- HALAMAN MEMILIKI KANDIDAT INFORMASI VISUAL ---",
      page: 4,
      title: "Meta",
    },
  ],
};
const [q] = createQuiz(
  [lesson],
  [{ id: "test", points: [0, 1], count: 1 }],
  1,
  false,
);
test("Latihan menautkan halaman dan mengabaikan teks ekstraksi", () => {
  assert.equal(q.point, 0);
  assert.match(q.source, /Hal. 4/);
  assert.equal(score([q], [q.key.toUpperCase()], false), 10);
  assert.equal(score([q], [q.key], true), 12);
});
test("Mentor mendahulukan kesalahan yang lebih baru", () => {
  const other = { ...q, point: 1 };
  const list = focusPoints([
    { questions: [q, other], answers: [q.key, "-"] },
    { questions: [q, other], answers: ["-", q.key] },
  ]);
  assert.equal(list[0].point, 1);
  assert.equal(list[0].miss, 1);
});
test("Duel memiliki empat pilihan unik dan jawaban sesuai rasio", () => {
  for (let round = 0; round < 40; round++)
    for (const item of matchQuestions()) {
      const [n, u, m] = item.prompt
        .replaceAll(".", "")
        .match(/\d+/g)
        .map(Number);
      assert.equal(new Set(item.choices).size, 4);
      assert.equal(
        item.choices[item.key],
        item.prompt.startsWith("Harga") ? (u / 1000 / n) * m : u * m,
      );
    }
});
test("Validasi respons AI menggunakan penyedia simulasi", async () => {
  const mockId = require.resolve("../src/lib/ai/multi-provider-analyzer.ts");
  const row = {
    prompt: "Apa fungsi penyebut dalam pecahan?",
    choices: ["Jumlah bagian setara", "Harga", "Volume", "Berat"],
    answer: 0,
    quote: excerpt,
    why: "Semua bagian penyusun satu unit memiliki ukuran sama.",
  };
  require.cache[mockId] = {
    id: mockId,
    filename: mockId,
    loaded: true,
    exports: {
      runMultiProviderAnalysis: async () => ({
        rawText: JSON.stringify([row]),
      }),
    },
  };
  const { conceptQuiz } = require("../src/lib/study/mentor-ai.ts");
  const [generated] = await conceptQuiz("test", [q]);
  assert.equal(score([generated], [row.choices[0]], false), 10);
  row.quote = "Kutipan palsu dari luar materi.";
  assert.equal(await conceptQuiz("test", [q]), undefined);
  row.quote = excerpt;
  row.choices[1] = row.choices[0];
  assert.equal(await conceptQuiz("test", [q]), undefined);
});

test("Mentor menyaring JSON dan menampilkan panduan saat AI tidak menjawab", async () => {
  const {
    mentorText,
    explainAnswer,
  } = require("../src/lib/study/mentor-ai.ts");
  assert.equal(
    mentorText(JSON.stringify({ reply: "Cek kembali penyebut." })),
    "Cek kembali penyebut.",
  );
  assert.equal(mentorText("{keliru"), undefined);
  const mockId = require.resolve("../src/lib/ai/multi-provider-analyzer.ts");
  require.cache[mockId].exports.runMultiProviderAnalysis = async () => null;
  const feedback = await explainAnswer("test", q, "-");
  assert.equal(feedback.generated, false);
  assert(feedback.reply.includes(q.excerpt));
});
