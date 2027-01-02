import { useState } from "react";
import { ArrowLeft, Camera, Check, Eye, Globe2, LockKeyhole, PenLine, Stars, Undo2 } from "lucide-react";
import type { Home } from "@/lib/study/campus";
import type { Task } from "./Study";
import { Photo } from "./ui";
import { go } from "./model";

async function cropPhoto(file: File) {
  if (!["image/jpeg", "image/png"].includes(file.type) || file.size > 5_000_000)
    throw Error("Pilih foto JPG atau PNG maksimal 5 MB.");
  const image = await createImageBitmap(file).catch(() => {
    throw Error("Foto tidak terbaca. Coba gambar lain.");
  });
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 220;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Gagal menyiapkan foto.");
    const side = Math.min(image.width, image.height);
    ctx.fillStyle = "#fff5ce";
    ctx.fillRect(0, 0, 220, 220);
    ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 220, 220);
    return canvas.toDataURL("image/jpeg", 0.87);
  } finally {
    image.close();
  }
}

type Props = { user: Home["user"]; busy: boolean; run: Task; reload: () => Promise<void> };

export default function ProfileEditor({ user, busy, run, reload }: Props) {
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio);
  const [visible, setVisible] = useState(user.isPublicProfile);
  const [avatar, setAvatar] = useState("");
  const status = visible ? "Publik" : "Privat";
  const PrivacyIcon = visible ? Globe2 : LockKeyhole;
  const dirty = name.trim() !== user.name || bio.trim() !== user.bio || visible !== user.isPublicProfile || !!avatar;

  return (
    <form className="profileStudio" onSubmit={event => {
      event.preventDefault();
      if (!dirty || busy || name.trim().length < 2) return;
      run(async () => {
        const response = await fetch("/api/auth/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ displayName: name.trim(), bio: bio.trim(), isPublicProfile: visible, avatar: avatar || undefined }),
        });
        if (!response.ok) throw Error((await response.json().catch(() => null))?.error || "Profil belum tersimpan. Coba lagi.");
        await reload();
        go("profil");
      });
    }}>
      <div className="studioTop">
        <a className="btn" href="#profil" aria-label="Kembali ke profil"><ArrowLeft /></a>
        <h1>Edit profil</h1>
        <span role="status">{dirty ? "Belum disimpan" : "Tersimpan"}</span>
      </div>
      <div className="studioBody">
        <section className="portraitPanel">
          <h2><Eye /> Pratinjau profil</h2>
          <div className="portraitScene">
            <Stars aria-hidden="true" />
            <Photo src={avatar || user.avatar} name={name} size={124} />
            <Stars aria-hidden="true" />
          </div>
          <h3>{name.trim() || "Namamu"}</h3>
          <span className="portraitStatus"><PrivacyIcon />{status}</span>
          <p>{bio.trim() || "Biomu akan tampil di sini."}</p>
          <div className="portraitTools">
            <label className="btn yellow">
              <Camera /> Ganti foto
              <input type="file" className="sr-only" disabled={busy} accept="image/jpeg,image/png" onChange={event => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) run(async () => setAvatar(await cropPhoto(file)));
              }} />
            </label>
            {avatar && <button type="button" disabled={busy} onClick={() => setAvatar("")}><Undo2 /> Batalkan foto</button>}
            <small>JPG atau PNG · Maks. 5 MB</small>
          </div>
        </section>
        <section className="studioFields">
          <h2><PenLine /> Identitas</h2>
          <label>Nama tampilan
            <input value={name} onChange={e => setName(e.target.value)} minLength={2} maxLength={80} required autoComplete="name" />
          </label>
          {name.trim().length < 2 && <small role="alert">Masukkan minimal dua karakter selain spasi.</small>}
          <label><span>Bio <small>{bio.length}/280</small></span>
            <textarea placeholder="Apa yang sedang kamu pelajari?" value={bio} onChange={e => setBio(e.target.value)} maxLength={280} rows={4} />
          </label>
          <div className="privacyBox">
            <button disabled={user.id.startsWith("guest_")} role="switch" aria-checked={visible} aria-describedby="visibilityHint" type="button" onClick={() => setVisible(!visible)}>
              <PrivacyIcon /> Profil publik <i />
            </button>
            <p id="visibilityHint">{visible ? "Teman bisa menemukan profil dan kabarmu di komunitas serta melihat peringkatmu." : "Profil dan kabarmu disembunyikan dari daftar publik. Interaksi baru dinonaktifkan. Pesan dan notifikasi lama tetap ada."}</p>
          </div>
          <div className="studioActions">
            <a className="btn" href="#profil">Batal</a>
            <button className="yellow" disabled={!dirty || busy || name.trim().length < 2}><Check /> Simpan profil</button>
          </div>
        </section>
      </div>
    </form>
  );
}
