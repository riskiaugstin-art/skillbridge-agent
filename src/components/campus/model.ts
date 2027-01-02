import { SUMUHUN_TIERS } from "@/lib/study/rank-system";
import { createContext, useContext, useState } from "react";
const avatar = "/avatar.png",
  friend = "/user.png",
  logo = "/sumuhun.svg";
export const assets = { avatar, friend, logo };
export const tiers = SUMUHUN_TIERS.map((t) => t.name);
export const thresholds = [
  ...SUMUHUN_TIERS.map((t) => t.minXp),
  SUMUHUN_TIERS[SUMUHUN_TIERS.length - 1].maxXp,
];
export const fmt = (v: number) => v.toLocaleString("id-ID");
export function rankOf(xp: number) {
  const index = tiers.reduce(
    (prev, _, i) => (xp >= thresholds[i] ? i : prev),
    0,
  );
  const start = thresholds[index],
    step = (thresholds[index + 1] - start) / 4;
  const sub = Math.min(3, Math.floor((xp - start) / step));
  return {
    index,
    title: tiers[index] + " " + ["I", "II", "III", "IV"][sub],
    next: start + step * (sub + 1),
    step,
    progress: (xp - start - sub * step) / step,
  };
}
export const friends = [
  {
    name: "Nisa",
    bio: "Suka belajar matematika. Bagi tips belajarmu, ya!",
    xp: 13750,
    avatar: "/teman0.svg",
  },
  {
    name: "Raka",
    bio: "Satu hari, satu topik baru.",
    xp: 12500,
    avatar: "/teman1.svg",
  },
  {
    name: "Jamal",
    bio: "Lagi belajar soal perbandingan.",
    xp: 11200,
    avatar: "/teman2.svg",
  },
  {
    name: "Dimas",
    bio: "Paling suka belajar lewat kuis.",
    xp: 9700,
    avatar: "/teman3.svg",
  },
];
export type Topic = {
  name: string;
  detail: string;
  example: string;
  term: string;
  meaning: string;
  rule: number;
};
export type Lesson = {
  title: string;
  filename: string;
  points: Topic[];
  url?: string;
  mime?: string;
  custom?: boolean;
};
function point(
  name: string,
  detail: string,
  example: string,
  term: string,
  meaning: string,
  rule: number,
) {
  return { name, detail, example, term, meaning, rule };
}
export const catalog: Lesson[] = [
  {
    title: "Pecahan sederhana",
    filename: "Pecahan sederhana.pdf",
    points: [
      point(
        "Pembilang dan penyebut",
        "Pecahan menyatakan bagian dari satu benda utuh yang dibagi sama besar. Angka di atas garis menunjukkan banyak bagian yang diambil.",
        "Dalam 3/4, pembilangnya 3 dan penyebutnya 4.",
        "Penyebut",
        "Jumlah seluruh bagian sama besar dalam satu benda utuh.",
        0,
      ),
      point(
        "Sisa kue",
        "Bayangkan satu kue dibagi menjadi empat bagian sama besar. Setelah satu bagian dimakan, tiga bagian masih ada.",
        "4/4 − 1/4 = 3/4",
        "Pecahan",
        "Bilangan yang menyatakan bagian dari keseluruhan.",
        1,
      ),
      point(
        "Pecahan senilai",
        "Kalikan pembilang dan penyebut dengan bilangan yang sama selain nol. Nilai pecahan tidak berubah.",
        "3/4 = (3 × 2)/(4 × 2) = 6/8",
        "Senilai",
        "Bentuk angkanya berbeda, tetapi nilainya sama.",
        2,
      ),
      point(
        "Menyederhanakan pecahan",
        "Bagi pembilang dan penyebut dengan faktor persekutuan terbesar supaya pecahan jadi paling sederhana.",
        "6/8 = (6 ÷ 2)/(8 ÷ 2) = 3/4",
        "FPB",
        "Faktor persekutuan terbesar, yaitu bilangan terbesar yang membagi kedua angka tanpa sisa.",
        3,
      ),
    ],
  },
  {
    title: "Persentase dan desimal",
    filename: "Persentase dan desimal.docx",
    points: [
      point(
        "Mengubah desimal ke persen",
        "Kalikan bilangan desimal dengan 100, lalu tambahkan tanda persen.",
        "0,25 × 100% = 25%",
        "Desimal",
        "Sistem penulisan bilangan dengan basis sepuluh. Koma memisahkan bagian bulat dan pecahan.",
        4,
      ),
      point(
        "Menghitung persentase",
        "Untuk mencari sebagian dari suatu jumlah, bagi nilai persen dengan 100 lalu kalikan dengan jumlah keseluruhan.",
        "20% dari 60 = 20/100 × 60 = 12",
        "Persentase",
        "Perbandingan terhadap seratus.",
        5,
      ),
      point(
        "Diskon dan harga akhir",
        "Hitung nominal potongan dari harga awal. Kurangi harga awal dengan nominal itu untuk mendapatkan harga bayar.",
        "Rp40.000 − (25% × Rp40.000) = Rp30.000",
        "Diskon",
        "Potongan dari harga semula.",
        6,
      ),
    ],
  },
  {
    title: "Perbandingan dua bilangan",
    filename: "Perbandingan dua bilangan.pdf",
    points: [
      point(
        "Membaca rasio",
        "Perbandingan menunjukkan hubungan antara dua jumlah. Urutan kedua bilangan menunjukkan urutan benda yang dibandingkan.",
        "2 apel dan 3 jeruk memiliki rasio apel terhadap jeruk 2 : 3.",
        "Rasio",
        "Cara membandingkan dua jumlah dengan pembagian.",
        7,
      ),
      point(
        "Perbandingan senilai",
        "Saat satu jumlah dikalikan suatu bilangan, jumlah pasangannya dikalikan bilangan yang sama.",
        "Jika 2 buku seharga Rp6.000, maka 4 buku seharga Rp12.000.",
        "Senilai",
        "Dua besaran berubah dengan faktor pengali yang sama.",
        8,
      ),
    ],
  },
];
export const modes = ["Modul penuh", "Fokus poin", "Campuran"] as const;
export type Mode = (typeof modes)[number];
export type Config = {
  mode: Mode;
  essay: boolean;
  total: number;
  selection: { lesson: number; points: number[]; count: number }[];
};
export const all = (l: Lesson) => l.points.map((_, i) => i);
export const initial: Config = {
  mode: "Modul penuh",
  essay: false,
  total: 10,
  selection: [{ lesson: 0, points: all(catalog[0]), count: 10 }],
};
export type Pending = {
  lesson: Lesson;
  status: "Menunggu" | "Ditolak" | "Diproses" | "Selesai";
};
export type Video = { title: string; id: string };
export type Answer = {
  question: string;
  choices: string[];
  solution: string;
  explain: string;
  topic: string;
  lesson: number;
  point: number;
  answer: string;
  correct: boolean;
};
export type Postcard = {
  theme: "thanks" | "spark" | "launch" | "prize";
  note: string;
};
export function useModel() {
  const [profile, setProfile] = useState({
    name: "FREEKITYWWW",
    bio: "Kalo ketemu kita jangan dilawan, kabur aja.",
    avatar: assets.avatar,
  });
  const [xp, setXp] = useState(8500);
  const [following, setFollowing] = useState([1, 2]);
  const [friend, setFriend] = useState(0);
  const [lessons, setLessons] = useState(catalog);
  const [active, setActive] = useState(0);
  const [pending, setPending] = useState<Pending[]>([
    {
      lesson: {
        ...catalog[0],
        title: "Pecahan kelas 4",
        filename: "Pecahan kelas 4.pdf",
      },
      status: "Menunggu",
    },
    {
      lesson: {
        ...catalog[2],
        title: "Skala peta",
        filename: "Skala peta.docx",
      },
      status: "Diproses",
    },
    {
      lesson: {
        ...catalog[1],
        title: "Catatan diskon",
        filename: "Catatan diskon.jpg",
      },
      status: "Ditolak",
    },
    ...catalog.map((lesson) => ({ lesson, status: "Selesai" as const })),
  ]);
  const [fileIndex, setFileIndex] = useState(0);
  const [config, setConfig] = useState<Config>(initial);
  const [result, setResult] = useState<Answer[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [messages, setMessages] = useState<
    Record<number, (string | Postcard)[]>
  >({});
  const [weekView, setWeekView] = useState(false);
  const [ai, setAi] = useState<Record<number, string[]>>({});
  const [likes, setLikes] = useState<number[]>([]);
  const [comments, setComments] = useState<Record<number, string[]>>({});
  const [battle, setBattle] = useState({
    arena:0,
    module: -1,
    duration: 180,
    tier: 1,
  });
  const [plan, setPlan] = useState({
    hours: 3,
    focus: "Pecahan senilai",
    done: [0],
    session: 1,
  });
  const [proposal, setProposal] = useState<typeof plan>();
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("dira@example.com");
  const lesson = lessons[active] ?? catalog[0];
  return {
    guest:false,
    profile,
    setProfile,
    xp,
    setXp,
    friend,
    setFriend,
    following,
    setFollowing,
    lessons,
    setLessons,
    active,
    setActive,
    lesson,
    pending,
    setPending,
    fileIndex,
    setFileIndex,
    config,
    setConfig,
    result,
    setResult,
    videos,
    setVideos,
    messages,
    setMessages,
    weekView,
    setWeekView,
    ai,
    setAi,
    likes,
    setLikes,
    comments,
    setComments,
    battle,
    setBattle,
    plan,
    setPlan,
    proposal,
    setProposal,
    notice,
    notify: setNotice,
    email,
    setEmail,
  };
}
export type Model = ReturnType<typeof useModel>;
export const Demo = createContext<Model>(null!);
export const useApp = () => useContext(Demo);
export const go = (to: string) => {
  location.hash = to;
};
export function startFocus(model: Model, point = 1) {
  const index = Math.min(point, model.lesson.points.length - 1);
  model.setConfig({
    mode: "Fokus poin",
    total: 10,
    essay: false,
    selection: [{ lesson: model.active, points: [index], count: 10 }],
  });
  go("latihan");
}
