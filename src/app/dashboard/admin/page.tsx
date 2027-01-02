import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { adminVerified } from "@/lib/security/admin";
import { audit, securityStore } from "@/lib/security/state";
import BackupButton from "./BackupButton";
import { jobs, schedule, policy } from "@/lib/security/backups";
import Challenge from "./Challenge";
import styles from "./panel.module.css";

const labels:Record<string,string> = {
  database_on:"Backup database diaktifkan", database_off:"Backup database dinonaktifkan",
  storage_on:"Backup dokumen diaktifkan", storage_off:"Backup dokumen dinonaktifkan",
  login:"Masuk", login_denied:"Login ditolak", logout:"Keluar", logout_all:"Keluar di semua perangkat",
  reset:"Sandi diatur ulang", ai_limit:"Batas AI tercapai", admin_denied:"Akses admin ditolak",
  mfa_denied:"Kode admin ditolak", mfa_ok:"Verifikasi admin berhasil", admin_view:"Riwayat dibuka"
};

async function Panel() {
  await connection();
  const s = await getSession();
  if (!s) redirect("/auth");
  if (s.role !== "ADMIN") redirect("/dashboard");
  if (!adminVerified(s)) return <Challenge/>;
  audit("admin_view", s.userId);
  const db = securityStore();
  const since = Date.now()-86400000;
  const metrics = [
    ["Sesi aktif",db.prepare("SELECT count(*) n FROM sessions WHERE expires>?").get(Date.now())],
    ["Masuk · 24 jam",db.prepare("SELECT count(*) n FROM events WHERE kind='login' AND at_ms>=?").get(since)],
    ["Ditolak · 24 jam",db.prepare("SELECT count(*) n FROM events WHERE kind IN ('admin_denied','login_denied','mfa_denied') AND at_ms>=?").get(since)]
  ] as const;
  const logs = db.prepare("SELECT at_ms,kind,substr(actor,1,10) ref FROM events WHERE at_ms>=? ORDER BY at_ms DESC,rowid DESC LIMIT 100").all(Date.now()-30*86400000);
  const fmt = new Intl.DateTimeFormat("id-ID",{ timeZone:"Asia/Jakarta",dateStyle:"short",timeStyle:"medium" });
  return <>
    <section>{metrics.map(([label,row])=><div key={label}>{label}<strong>{Number(row?.n)}</strong></div>)}</section>
    <h2>Backup otomatis</h2>
    <p>Jadwal harian dalam WIB. Perubahan berlaku untuk proses berikutnya. Cadangan lama tetap tersimpan.</p>
    {jobs.map(job=>{
      const name=job==="database"?"Database":"Dokumen";
      const info=schedule(job);
      const setting=policy(job);
      return <article key={job}>
        <div><h3>{name} · {setting.enabled?(info?.next?"Aktif":"Status belum tersedia"):"Nonaktif"}</h3>
        <p>Setiap hari pukul {job==="database"?"10.15":"10.35"} WIB</p>
        {info ? <>
          <p>Cadangan terakhir · {info.last?fmt.format(info.last):"Belum tercatat"}</p>
          {setting.enabled && info.next>0 && <p>Berikutnya · {fmt.format(info.next)}</p>}
          {info.failed && <p role="alert">Proses terakhir gagal. Periksa layanan VPS.</p>}
        </>:<p>Data layanan belum tersedia. Muat ulang sebentar lagi.</p>}
        {!setting.enabled && <p>Data baru belum terlindungi oleh jadwal ini.</p>}</div>
        <BackupButton name={name} job={job} {...setting}/>
      </article>;
    })}
    <h2>Riwayat keamanan</h2><p>100 aktivitas terbaru dalam 30 hari · WIB · Identitas disamarkan</p>
    <ol>{logs.map((r,i)=><li key={i}><time>{fmt.format(Number(r.at_ms))}</time>
      <b>{labels[String(r.kind)] ?? "Aktivitas lain"}</b><code>{String(r.ref??"—")}</code></li>)}</ol>
  </>;
}
export default function Admin() {
  return <main className={styles.panel}><a href="/dashboard">← Kembali ke SUMUHUN</a>
    <h1>Keamanan admin</h1><Suspense fallback={<p>Memeriksa sesi…</p>}><Panel/></Suspense></main>;
}
