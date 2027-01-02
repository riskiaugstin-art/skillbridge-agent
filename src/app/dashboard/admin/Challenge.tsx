"use client";
import { useState } from "react";

export default function Challenge() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return <form onSubmit={async e => {
    e.preventDefault();
    const code = new FormData(e.currentTarget).get("code");
    e.currentTarget.reset();
    setBusy(true);
    try {
      const r = await fetch("/dashboard/admin/verify", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({code}) });
      if (r.status === 200) return location.reload();
      setMessage(r.status === 429 ? "Tunggu 5 menit sebelum mencoba lagi." : "Verifikasi gagal. Masukkan kode baru atau masuk kembali.");
    } catch { setMessage("Koneksi terputus. Silakan coba lagi."); }
    finally { setBusy(false); }
  }}>
    <label htmlFor="code">Masukkan 6 angka dari aplikasi autentikator. Akses berlaku 15 menit.</label>
    <div><input id="code" name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required />
    <button disabled={busy}>{busy ? "Memeriksa…" : "Verifikasi"}</button></div>
    <p role="alert">{message}</p>
  </form>;
}
