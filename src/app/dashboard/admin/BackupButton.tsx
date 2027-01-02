"use client";
import { useState } from "react";

export default function BackupButton({job,name,enabled,rev}:{job:string;name:string;enabled:boolean;rev:number}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function change(){
    if(enabled && !window.confirm("Nonaktifkan backup otomatis "+name+"? Data baru tidak akan dicadangkan sampai kamu mengaktifkannya lagi. Cadangan lama tetap tersimpan.")) return;
    setBusy(true);
    try {
      const r=await fetch("/dashboard/admin/backup",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({job,enabled:!enabled,rev,confirm:enabled})});
      if(r.status===204) return location.reload();
      setError(r.status===403?"Verifikasi ulang 2FA dengan memuat ulang halaman.":r.status===409?"Status berubah. Muat ulang halaman.":"Belum tersimpan. Coba lagi sebentar.");
    } catch {setError("Koneksi terputus. Muat ulang untuk memeriksa status.");}
    finally {setBusy(false);}
  }
  return <div><button type="button" onClick={change} disabled={busy} aria-label={(enabled?"Nonaktifkan":"Aktifkan")+" backup "+name}>
    {busy?"Menyimpan…":enabled?"Nonaktifkan":"Aktifkan"}</button>
    {error && <p role="alert">{error}</p>}</div>;
}
