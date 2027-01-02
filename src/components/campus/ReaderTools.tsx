import { useState } from "react";
import { Modal } from "./Modal";
import { api } from "./Study";
import type { Lesson } from "@/lib/study/practice";
import { BookOpenText, Download } from "lucide-react";

type Answer = {
  source?: string;
  reply?: string;
  message?: string;
  image?: string;
  links?: { url: string; title: string; excerpt: string }[];
};
function download(title: string, body: string, map = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 1120;
  canvas.height = 400;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "27px Arial";
  const lines: string[] = [];
  const nodes: number[] = [];
  let line = "";
  for (const word of body.split(/\s+/)) {
    if (map && /[.!?]$/.test(line)) {
      lines.push(line, "");
      line = "";
    }
    if (map && !line) nodes.push(lines.length);
    if (ctx.measureText(line + " " + word).width > (map ? 760 : 860)) {
      lines.push(line);
      line = "";
    }
    line = (line + " " + word).trim();
  }
  lines.push(line);
  canvas.height = 250 + lines.length * 43;
  ctx.fillStyle = "#063a80";
  ctx.fillRect(0, 0, 1120, canvas.height);
  ctx.fillStyle = "#ffd635";
  ctx.font = "bold 22px Arial";
  ctx.fillText(
    map ? "SUMUHUN    /    PETA KONSEP" : "SUMUHUN    /    CATATAN BELAJAR",
    66,
    60,
  );
  ctx.fillStyle = "white";
  ctx.font = "bold 39px Arial";
  ctx.fillText(title, 66, 130, 990);
  ctx.fillStyle = "#fffbee";
  ctx.beginPath();
  ctx.roundRect(60, 170, 1000, lines.length * 43 + 42, 22);
  ctx.fill();
  ctx.fillStyle = "#14263e";
  ctx.font = "27px Arial";
  lines.forEach((l, i) =>
    ctx.fillText(l, map ? 184 : 105, 221 + i * 43, map ? 840 : 900),
  );
  if (map) {
    ctx.strokeStyle = "#0068cf";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(118, 212);
    ctx.lineTo(118, 212 + (nodes.at(-1) || 0) * 43);
    ctx.stroke();
    nodes.forEach((n, i) => {
      const y = 212 + n * 43;
      ctx.fillStyle = "#ffd635";
      ctx.beginPath();
      ctx.arc(118, y, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#14263e";
      ctx.textAlign = "center";
      ctx.fillText(String(i + 1), 118, y + 9, 38);
    });
  }
  const a = document.createElement("a");
  a.href = canvas.toDataURL();
  a.download = map ? "sumuhun-peta.png" : "sumuhun-catatan.png";
  a.click();
}
export function ReaderTools({
  lesson,
  point,
  word,
  close,
}: {
  lesson: Lesson;
  point: number;
  word: string;
  close: () => void;
}) {
  const p = lesson.points[point];
  const [term, set] = useState(word),
    [local, choose] = useState(true),
    [busy, wait] = useState(false),
    [note, edit] = useState(""),
    [result, show] = useState<Answer>({}),
    [target, select] = useState("arti");
  async function run(mode: string) {
    wait(true);
    show({});
    if (["arti", "ringkas", "tanya"].includes(mode)) select(mode);
    try {
      show(
        await api({
          action: "tool",
          id: lesson.id,
          point,
          mode,
          term,
          note,
          local,
          target,
        }),
      );
      edit("");
    } catch (e) {
      show({ message: e instanceof Error ? e.message : "Coba lagi." });
    } finally {
      wait(false);
    }
  }
  return (
    <Modal title="Meja belajar" close={close} variant="floatSheet gameSheet">
      <div className="sheetScroll stack" style={{ overflowWrap: "anywhere" }}>
        <strong>
          Hal. {p.page} · {p.title}
        </strong>
        <details>
          <summary>Baca teks sumber</summary>
          <p>{p.text}</p>
        </details>
        <details><summary>{local?"Qwen lokal":"AI daring"} · Ganti mesin</summary><label>
          Gunakan{" "}
          <select
            disabled={busy}
            value={local ? "local" : "online"}
            onChange={(e) => {
              choose(e.target.value === "local");
              show({});
            }}
          >
            <option value="local">Qwen lokal</option>
            <option value="online">AI daring</option>
          </select>
        </label>
        <small>
          {local
            ? "Diproses di server SUMUHUN."
            : "Poin dan pertanyaan dikirim ke penyedia AI."}{" "}
          Periksa jawaban dengan sumber.
        </small></details>
        <input
          aria-label="Istilah atau pertanyaan"
          placeholder="Ketik istilah atau pertanyaan"
          maxLength={150}
          value={term}
          disabled={busy}
          onChange={(e) => {
            set(e.target.value);
            show({});
            edit("");
          }}
        />
        <div className="row wrap deskActions">
          <button
            className="btn yellow"
            disabled={busy || !term.trim()}
            onClick={() => run("arti")}
          >
            <BookOpenText size={18} />
            Arti kata
          </button>
          <button
            className="btn"
            disabled={busy || !term.trim()}
            onClick={() => run("tanya")}
          >
            Tanya
          </button>
          <button
            className="btn"
            disabled={busy}
            onClick={() => run("ringkas")}
          >
            Ringkas poin
          </button>
        </div>
        <div role="status">{busy ? "Sedang memproses…" : result.message}</div>
        {result.reply && (
          <>
            <b>{result.source}</b>
            <div style={{ whiteSpace: "pre-wrap" }}>{result.reply}</div>
            <details>
              <summary>Perbaiki jawaban</summary>
              <small>
                Untuk akun terdaftar, koreksi disimpan privat di VPS. Qwen lokal dapat memakainya saat istilah ini muncul dalam pertanyaan lain di modul yang sama. Buka kembali pertanyaan ini untuk menghapusnya.
              </small>
              <textarea
                aria-label="Koreksi"
                value={note}
                maxLength={650}
                onChange={(e) => edit(e.target.value)}
              />
              <button
                className="btn"
                disabled={!note.trim()}
                onClick={() => run("koreksi")}
              >
                Ingat koreksi
              </button>
              {result.source === "Koreksimu" && (
                <button className="btn" onClick={() => run("hapus")}>
                  Hapus koreksi
                </button>
              )}
            </details>
          </>
        )}
        {result.links?.map((link) => (
          <a
            key={link.url}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <b>{link.title} ↗</b>
            <p>{link.excerpt}</p>
          </a>
        ))}
        {result.image && (
          <a
            className="btn"
            href={"data:image/png;base64," + result.image}
            download="ilustrasi.png"
          >
            Unduh ilustrasi PNG
          </a>
        )}
        <button
          className="btn"
          disabled={busy}
          onClick={() => download(p.title, result.reply || p.text)}
        >
          <Download size={18} />
          Unduh kartu belajar PNG
        </button>
        <details>
          <summary>Cari referensi atau buat ilustrasi</summary>
          <button
            className="btn"
            disabled={busy}
            onClick={() => download(p.title, result.reply || p.text, true)}
          >
            Unduh peta konsep PNG
          </button>
          <p>
            Hanya isi kotak di atas yang dikirim ke Wikipedia atau Crossref sesuai tombol pencarian yang kamu pilih.
            Hindari data pribadi.
          </p>
          <div className="row wrap">
            <button
              disabled={busy || !term.trim()}
              className="btn"
              onClick={() => run("web")}
            >
              Cari Wikipedia
            </button>
            <button disabled={busy || !term.trim()} className="btn" onClick={()=>run("journal")}>Cari jurnal · Crossref</button>
            <button
              disabled={busy || !term.trim()}
              className="btn"
              onClick={() => run("gambar")}
            >
              Gambar dari teks lokal
            </button>
          </div>
        </details>
      </div>
    </Modal>
  );
}
