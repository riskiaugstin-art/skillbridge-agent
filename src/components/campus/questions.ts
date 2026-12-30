import { type Answer, type Lesson, type Config, fmt } from "./model";
export function question(
  lesson: Lesson,
  id: number,
  point: number,
  n: number,
): Answer {
  const t = lesson.points[point];
  let question = "",
    solution = "",
    explain = "",
    wrong: string[] = [];
  const num = (a: number, suffix = "", prefix = "") => {
    const str = (x: number) => prefix + fmt(x) + suffix;
    solution = str(a);
    wrong = [a - 1, a + 1, a + 2].map(str);
  };
  const k = n + 2;
  switch (t.rule) {
    case 0:
      question = "Berapa penyebut pecahan " + k + "/" + (k + 3) + "?";
      num(k + 3);
      explain =
        "Penyebut adalah angka di bawah garis pecahan, yaitu " + solution + ".";
      break;
    case 1:
      question =
        "Satu kue dibagi " +
        (k + 2) +
        " bagian sama besar. Satu bagian dimakan. Berapa sisanya?";
      num(k + 1, "/" + (k + 2));
      explain =
        "Sisa kue adalah " +
        (k + 2) +
        " − 1 = " +
        (k + 1) +
        " bagian. Penyebutnya tetap sama.";
      break;
    case 2:
      question =
        "Pecahan mana yang senilai dengan " + (k + 1) + "/" + (k + 2) + "?";
      num(2 * (k + 1), "/" + 2 * (k + 2));
      explain =
        "Kalikan pembilang dan penyebut dengan 2. Hasilnya " + solution + ".";
      break;
    case 3:
      question =
        "Apa bentuk paling sederhana dari " +
        2 * (k + 1) +
        "/" +
        2 * (k + 2) +
        "?";
      num(k + 1, "/" + (k + 2));
      explain = "Bagi pembilang dan penyebut dengan FPB keduanya, yaitu 2.";
      break;
    case 4: {
      const v = ((n * 7 + 25) % 97) + 1;
      question =
        "Berapa persen nilai " + (v / 100).toLocaleString("id-ID") + "?";
      num(v, "%");
      explain = "Kalikan nilai desimal dengan 100 lalu tambahkan tanda persen.";
      break;
    }
    case 5:
      question = "Berapakah 20% dari " + 5 * k + "?";
      num(k);
      explain = "20% sama dengan seperlima. Bagi " + 5 * k + " dengan 5.";
      break;
    case 6:
      question =
        "Sebuah buku seharga Rp" +
        fmt(k * 20000) +
        " didiskon 25%. Berapa harga akhirnya?";
      solution = "Rp" + fmt(k * 15000);
      wrong = [5000, 10000, 18000].map((v) => "Rp" + fmt(v * k));
      explain = "Kamu membayar 75% dari harga awal, yaitu " + solution + ".";
      break;
    case 7:
      question =
        "Ada " +
        k +
        " apel dan " +
        (k + 1) +
        " jeruk. Berapa rasio apel terhadap jeruk?";
      num(k, " : " + (k + 1));
      explain = "Tulis jumlah apel terlebih dahulu, diikuti jumlah jeruk.";
      break;
    default:
      question = "Dua buku seharga Rp6.000. Berapa harga " + (k + 2) + " buku?";
      solution = "Rp" + fmt((k + 2) * 3000);
      wrong = [1500, 2000, 4000].map((v) => "Rp" + fmt((k + 2) * v));
      explain = "Harga satu buku Rp3.000. Kalikan dengan banyak buku.";
  }
  wrong.splice((n * 3 + point + 1) % 4, 0, solution);
  return {
    topic: t.name,
    question,
    choices: wrong,
    solution,
    explain,
    lesson: id,
    point,
    answer: "",
    correct: false,
  };
}
export function buildQuiz(config: Config, lessons: Lesson[]) {
  return config.selection.flatMap(({ lesson, points, count }) =>
    Array.from({ length: count }, (_, n) =>
      question(
        lessons[lesson],
        lesson,
        points[n % points.length],
        Math.floor(n / points.length),
      ),
    ),
  );
}
export const pointsFor = (answers: Answer[], config: Config) =>
  Math.round(
    answers.filter((a) => a.correct).length *
      (config.essay ? 15 : 10) *
      (config.mode === "Campuran" ? 1.2 : 1),
  );
