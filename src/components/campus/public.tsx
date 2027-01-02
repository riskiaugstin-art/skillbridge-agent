"use client";
import { useState } from "react";
import { SkyFlight } from "./SkyFlight";
import { WatchDemo } from "./WatchDemo";
import {
  ArrowRight,
  CloudUpload,
  CheckCircle2,
  BookOpen,
  Menu,
  X,
} from "lucide-react";
import { Logo, Cake, Rank, Progress } from "./ui";
import { SUMUHUN_TIERS } from "@/lib/study/rank-system";
import { fmt } from "./model";
export function Sticker({ i }: { i: number }) {
  return (
    <svg
      className="sticker"
      viewBox="0 0 134 108"
      fill="none"
      stroke="#142338"
      strokeWidth="3.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <ellipse
        cx="66"
        cy="90"
        rx="47"
        ry="7"
        fill="#142338"
        opacity=".12"
        stroke="none"
      />
      <circle
        cx="67"
        cy="51"
        r="43"
        fill={["#BDECE5", "#FFE694", "#FFD0D7"][i]}
        stroke="none"
      />
      {i === 0 ? (
        <g transform="rotate(-9 65 57)">
          <path
            fill="#4584f5"
            d="M23 23Q42 19 66 31Q88 19 110 23V84Q88 80 66 90Q44 80 23 84Z"
          />
          <path
            fill="#fff"
            d="M29 16Q50 14 66 25Q83 14 104 16V74Q83 72 66 82Q49 72 29 74Z"
          />
          <path
            d="M66 25V81M37 29Q48 28 58 34M37 40Q48 39 58 45M37 51Q46 50 52 54M75 33L95 28M75 43L95 38"
            strokeWidth="2.5"
          />
          <path d="M99 76L113 92" strokeWidth="13" />
          <path d="M99 76L113 92" strokeWidth="7" stroke="#ffb139" />
          <circle cx="85" cy="61" r="22" fill="#ffd32b" />
          <circle cx="85" cy="61" r="16" fill="#abdcff" />
          <path d="M76 60Q76 54 83 52" stroke="white" strokeWidth="4" />
        </g>
      ) : i === 1 ? (
        <g>
          <g transform="rotate(-12 59 55)">
            <rect x="29" y="19" width="61" height="70" rx="7" fill="#648dfb" />
            <rect x="34" y="14" width="61" height="69" rx="6" fill="#fff" />
            <path d="M46 14V8M59 14V8M72 14V8M85 14V8M43 32L47 36L54 27M43 50L47 54L54 45M61 32H83M61 50H80M43 67H70" />
          </g>
          <g transform="rotate(34 88 55)">
            <rect x="77" y="8" width="22" height="68" rx="5" fill="#ffbf25" />
            <rect x="77" y="8" width="22" height="16" rx="5" fill="#ff8780" />
            <path d="M77 24H99V31H77Z" fill="#fff" />
            <path d="M77 75L88 94L99 75Z" fill="#ffe4bd" />
            <path d="M88 87V91M85 34V70" strokeWidth="2.3" />
          </g>
        </g>
      ) : (
        <g>
          <path
            fill="#ffd328"
            d="M61 3L72 20L86 12L80 32L66 38L48 27L47 11L58 18Z"
          />
          {[0, 1].map((s) => (
            <g key={s} transform={s ? "translate(134 0) scale(-1 1)" : ""}>
              <g transform="rotate(27 43 62)">
                <path
                  d="M24 80Q13 67 15 44Q16 29 32 29H47Q62 30 61 47V59Q61 68 53 77L54 84Z"
                  fill={s ? "#ff6866" : "#5795ff"}
                />
                <path d="M22 47Q22 37 33 37" stroke="white" strokeWidth="4" />
                <path
                  d="M53 71Q68 61 64 54Q61 50 55 55L48 60"
                  fill={s ? "#ff6866" : "#5795ff"}
                />
                <rect
                  x="22"
                  y="74"
                  width="35"
                  height="18"
                  rx="4"
                  fill={s ? "#eb4140" : "#216adc"}
                />
                <path d="M28 81H39" stroke="#fff" />
              </g>
            </g>
          ))}
        </g>
      )}
      <path d="M17 12V26M10 19H24M115 56V66M110 61H120" strokeWidth="3.6" />
      <path
        d="M110 15L113 22L120 25L113 28L110 35L107 28L100 25L107 22Z"
        strokeWidth="2.4"
        fill="#ffd229"
      />
    </svg>
  );
}
export const points = [
  [
    "Arti pecahan",
    "Apa arti ¾?",
    "Tiga dari empat bagian sama besar.",
    "Angka di atas menghitung bagian yang diambil. Angka di bawah menunjukkan banyaknya bagian yang sama besar.",
  ],
  [
    "Sisa kue",
    "Berapa bagian yang tersisa?",
    "Tiga dari empat bagian masih ada.",
    "Kue utuh berisi empat potong yang sama besar. Setelah satu potong dimakan, tersisa tiga potong.",
  ],
  [
    "Pecahan senilai",
    "Mengapa 3/4 sama dengan 6/8?",
    "Luas yang diarsir tetap sama.",
    "Kalikan pembilang dan penyebut dengan dua. Jumlah potongannya berubah, tetapi luas bagian kue yang diambil tetap sama.",
  ],
  [
    "Menyederhanakan",
    "Bagaimana menyederhanakan 6/8?",
    "Bagi kedua angka dengan dua.",
    "Enam dan delapan sama-sama bisa dibagi dua. Hasilnya 3/4. Tidak ada lagi pembagi bersama yang lebih besar dari satu.",
  ],
];
export function Pieces({ index }: { index: number }) {
  return index < 2 ? (
    <div className="cakeBox">
      <Cake />
      <b>
        3<span />4
      </b>
    </div>
  ) : (
    <div className="fracBars">
      {[4, 8].map((n) => (
        <div key={n}>
          {Array.from({ length: n }, (_, i) => (
            <i key={i} className={i < n * 0.75 ? "yellow" : ""} />
          ))}
          <b>
            {n * 0.75}/{n}
          </b>
        </div>
      ))}
    </div>
  );
}
const steps = [
  [
    "Pilih sumber materi",
    "Buka Materi, lalu unggah modul yang ingin dipelajari.",
  ],
  [
    "Periksa hasilnya",
    "Bandingkan teks yang terbaca dengan file asli. Setujui jika sudah sesuai.",
  ],
  [
    "Buka Review",
    "Pilih poin, pelajari isinya, lalu uji pemahamanmu dengan latihan.",
  ],
];
export function Landing() {
  const [active, choose] = useState(1),
    [step, show] = useState(0),
    [answer, check] = useState(-1),
    [badge, pick] = useState(0),
    [menu, open] = useState(false);
  const tabs = ["Fitur utama", "Alur belajar", "Contoh soal", "Arena XP"];
  const list = (
    <div className="demoPoints">
      <b>Daftar poin</b>
      {points.map(([name], i) => (
        <button key={i} aria-pressed={i === active} onClick={() => choose(i)}>
          {"0" + (i + 1)} {name}
        </button>
      ))}
    </div>
  );
  const signup = (
    <a className="btn yellow" href="/auth?mode=signup">
      Mulai belajar
      <ArrowRight />
    </a>
  );
  const nav = tabs.map((t, i) => (
    <a key={t} onClick={() => open(false)} href={"#part" + i}>
      {t}
    </a>
  ));
  return (
    <div className="front">
      <header>
        <div className="limit">
          <Logo />
          <nav className={menu ? "reveal" : ""}>{nav}</nav>
          <div className="row">
            <a className="btn" href="/auth">
              Masuk
            </a>
            <a className="btn red" href="/auth?mode=signup">
              Daftar akun
            </a>
            <button
              aria-expanded={menu}
              aria-label="Menu"
              className="navSwitch"
              onClick={() => open(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main>
        <section className="frontHero" id="part0">
          <div className="limit">
            <div className="showGrid">
              <div className="lead">
                <strong>Belajar dari materimu sendiri</strong>
                <h1>
                  Siap ujian tanpa
                  <br />
                  kebut <span>semalam.</span>
                </h1>
                <p>
                  Ubah catatanmu jadi latihan soal. Baca per bagian, coba jawab,
                  lalu pelajari lagi yang belum kamu kuasai.
                </p>
                <div className="row wrap">
                  <a className="btn yellow" href="/demo">
                    Coba tanpa login <ArrowRight />
                  </a>
                  <WatchDemo />
                </div>
              </div>
              <SkyFlight />
            </div>
            <div className="frontCards">
              {["Unggah materi", "Review modul", "Latihan soal"].map((t, i) => (
                <a
                  key={t}
                  href={["#part1", "#demo", "#part2"][i]}
                  onClick={() => show(i)}
                >
                  <div className="row between">
                    {i === 0 ? <CloudUpload /> : <Sticker i={i - 1} />}
                  </div>
                  <h2>{t}</h2>
                  <p>
                    {
                      [
                        "Pilih PDF, DOCX, teks atau foto catatanmu.",
                        "Lompat ke poin yang ingin kamu pelajari.",
                        "Jawab soal dari modul dan lihat pembahasannya.",
                      ][i]
                    }
                  </p>
                </a>
              ))}
            </div>
          </div>
        </section>
        <section id="part1" className="frontFlow">
          <div className="limit">
            <strong>Alur belajar</strong>
            <h2>Dari satu file ke satu sesi belajar</h2>
            <div className="showGrid">
              <div className="bluePanel">
                <b>
                  MATERI &nbsp; / &nbsp; {["UPLOAD", "PERIKSA", "REVIEW"][step]}
                </b>
                <div className="examplePanel" key={step}>
                  {step === 0 ? (
                    <CloudUpload size={60} />
                  ) : step === 1 ? (
                    <CheckCircle2 size={60} />
                  ) : (
                    <BookOpen size={60} />
                  )}
                  <h3>Pecahan sederhana.pdf</h3>
                  <p>
                    {
                      [
                        "PDF · 2,4 MB",
                        "4 poin terbaca · Siap diperiksa",
                        "Pilih salah satu dari 4 poin",
                      ][step]
                    }
                  </p>
                  {step < 2 ? (
                    <button className="blue" onClick={() => show(step + 1)}>
                      {step ? "Setujui contoh" : "Simpan dan ajukan"}
                    </button>
                  ) : (
                    <a className="btn blue" href="#demo">
                      Lihat isi contoh
                    </a>
                  )}
                </div>
              </div>
              <div className="stack">
                {steps.map(([t, d], i) => (
                  <button
                    aria-pressed={step === i}
                    key={t}
                    onClick={() => show(i)}
                  >
                    <b>{i + 1}</b>
                    <div>
                      <h3>{t}</h3>
                      <p>{d}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
        <section id="demo">
          <div className="limit">
            <strong>Review modul</strong>
            <h2>Baca bagian yang kamu butuhkan</h2>
            <div className="moduleDemo">
              <b>Pecahan sederhana.pdf · Contoh tampilan</b>
              <div>
                {list}
                <div key={active} className="visual">
                  <h3>{points[active][0]}</h3>
                  <Pieces index={active} />
                  <small>{points[active][2]}</small>
                </div>
                <div className="explain">
                  <b>{points[active][1]}</b>
                  <p>{points[active][3]}</p>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section id="part2">
          <div className="limit showGrid">
            <div>
              <strong>Contoh latihan / Matematika</strong>
              <h2>Berapa sisa kuenya?</h2>
              <p>
                Satu kue dipotong menjadi empat bagian sama besar. Kalau satu
                potong dimakan, berapa bagian yang tersisa?
              </p>
              <div className="row wrap">
                {["1/4", "1/2", "3/4"].map((s, i) => (
                  <button
                    key={i}
                    aria-pressed={answer === i}
                    className={
                      answer === i ? (i === 2 ? "yellow" : "pink") : ""
                    }
                    onClick={() => check(i)}
                  >
                    {"ABC"[i]} &nbsp; {s}
                  </button>
                ))}
              </div>
            </div>
            <div className="explain" aria-live="polite">
              <Cake />
              <h3>
                {answer === -1
                  ? "Pilih jawabanmu"
                  : answer === 2
                    ? "Tepat sekali!"
                    : "Belum tepat"}
              </h3>
              <p>
                {answer === -1
                  ? "Coba hitung potongan kue yang masih ada."
                  : "Mulai dengan 4/4 bagian kue. Kurangi 1/4 yang dimakan, tersisa 3/4 bagian."}
              </p>
            </div>
          </div>
        </section>
        <section id="part3">
          <div className="limit">
            <strong>Arena XP / 10 tingkat peringkat</strong>
            <h2>Dari Beginner sampai Legend</h2>
            <p>
              Kumpulkan XP dari latihan. Setiap tingkat punya empat tahap, dari
              I sampai IV.
            </p>
            <div className="medalList">
              {SUMUHUN_TIERS.map((t, i) => (
                <button
                  key={i}
                  aria-pressed={badge === i}
                  onClick={() => pick(i)}
                >
                  <Rank index={i} size={78} />
                  <b>{t.name}</b>
                  <small>{fmt(t.minXp)} XP</small>
                </button>
              ))}
            </div>
            <div className="tierDetail" aria-live="polite">
              {SUMUHUN_TIERS[badge].name} ·{" "}
              {["I", "II", "III", "IV"]
                .map(
                  (n, i) =>
                    n +
                    " mulai " +
                    fmt(
                      SUMUHUN_TIERS[badge].minXp +
                        ((SUMUHUN_TIERS[badge].maxXp -
                          SUMUHUN_TIERS[badge].minXp) *
                          i) /
                          4,
                    ) +
                    " XP",
                )
                .join(" · ")}
            </div>
          </div>
        </section>
        <section className="previewFriends">
          <div className="limit">
            <strong>Profil / Beranda</strong>
            <h2>Lihat kemajuanmu dan kabar teman</h2>
            <div className="showGrid">
              <div className="sea stack">
                <h2>Contoh profil Dira</h2>
                <div className="paper row">
                  <Rank index={1} />
                  <div className="grow">
                    <h3>Learner II</h3>
                    <p>13.750 / 15.000 XP</p>
                    <Progress value={0.5} />
                  </div>
                </div>
                <p>7 hari belajar berturut-turut</p>
              </div>
              <div className="stack">
                <h3>Contoh aktivitas teman</h3>
                <div className="strip">Raka · Naik ke peringkat Explorer</div>
                <div className="strip mint">
                  Nisa · Menyelesaikan modul Fotosintesis
                </div>
              </div>
            </div>
          </div>
        </section>
        <section id="faq">
          <div className="limit">
            <h2>Sebelum mulai belajar</h2>
            {[
              [
                "Bisa coba tanpa akun?",
                "Bisa. Pilih Coba tanpa login untuk membuka dasbor tamu selama dua jam. Kamu bisa latihan, mencoba Asisten dan duel dengan bot. Masuk untuk menyimpan progres jangka panjang.",
              ],
              [
                "File apa yang bisa aku unggah?",
                "PDF, DOCX, TXT, MD, JPG dan PNG hingga 20 MB per file.",
              ],
              [
                "Apa bedanya file asli dan Review?",
                "File asli berisi dokumen yang kamu unggah. Review menyajikan isi yang terbaca per poin agar mudah dipelajari.",
              ],
              [
                "Kalau jawabanku salah, apakah XP berkurang?",
                "Tidak. Jawaban benar bernilai 10 XP atau 12 XP dalam Campuran. Jawaban salah tidak mengurangi XP.",
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="frontEnd">
          <div className="limit">
            <h2>Siap membuka modul pertamamu?</h2>
            {signup}
          </div>
        </section>
      </main>
      <footer className="limit">
        <Logo />
        {nav}
        <a href="#faq">Pertanyaan umum</a>
        <a href="/demo">Coba tanpa login</a>
      </footer>
    </div>
  );
}
