"use client";
import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
  KeyRound,
  LoaderCircle,
} from "lucide-react";
import GoogleAccess from "./GoogleAccess";
import Link from "next/link";
import { Logo } from "../campus/ui";
type Mode = "signup" | "login" | "forgot" | "reset" | "verify";
const copy = {
  login: ["Selamat datang!", "Masuk untuk melanjutkan belajarmu.", "Masuk"],
  signup: [
    "Buat akun",
    "Mulai perjalanan belajarmu di SUMUHUN.",
    "Daftar akun",
  ],
  verify: [
    "Periksa email",
    "Masukkan kode 6 digit untuk mengaktifkan akun.",
    "Verifikasi akun",
  ],
  forgot: [
    "Lupa kata sandi?",
    "Masukkan email akunmu untuk meminta kode pemulihan.",
    "Kirim kode",
  ],
  reset: [
    "Kata sandi baru",
    "Masukkan kode pemulihan dan kata sandi baru.",
    "Simpan kata sandi",
  ],
};
function Password({ confirm = false, login = false }) {
  const [visible, set] = useState(false);
  return (
    <label>
      {confirm ? "Ulangi kata sandi" : "Kata sandi"}
      <span className="entry">
        <LockKeyhole />
        <input
          name={confirm ? "confirmPassword" : "password"}
          type={visible ? "text" : "password"}
          placeholder={
            confirm
              ? "Ketik sekali lagi"
              : login
                ? "Masukkan kata sandi"
                : "Minimal 8 karakter"
          }
          autoComplete={login ? "current-password" : "new-password"}
          minLength={login ? 1 : 8}
          maxLength={128}
          required
        />
        <button
          type="button"
          aria-label={
            (visible ? "Sembunyikan" : "Tampilkan") +
            " kata sandi" +
            (confirm ? " kedua" : "")
          }
          onClick={() => set(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </span>
    </label>
  );
}
export function SumuhunAuthForm({ initialMode }: { initialMode: Mode }) {
  const [mode, set] = useState(initialMode),
    [email, mail] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [info, tell] = useState("");
  const signup = mode === "signup",
    login = mode === "login",
    otp = mode === "reset" || mode === "verify";
  function change(m: Mode, message = "") {
    set(m);
    fail("");
    tell(message);
  }
  async function send(e?: FormEvent<HTMLFormElement>) {
    e?.preventDefault();
    const fields = e ? Object.fromEntries(new FormData(e.currentTarget)) : {};
    if (fields.confirmPassword !== fields.password && !login)
      return fail("Kata sandi belum sama. Coba ketik ulang.");
    wait(true);
    fail("");
    tell("");
    try {
      const endpoint = e
        ? {
            signup: "register",
            login: "login",
            verify: "verify-email",
            forgot: "forgot-password",
            reset: "reset-password",
          }[mode]
        : mode === "verify"
          ? "resend-code"
          : "forgot-password";
      const r = await fetch("/api/auth/" + endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, email: email.trim().toLowerCase() }),
      });
      const data = await r.json();
      if (data.needsVerification)
        return change(
          "verify",
          data.message || "Klik kirim ulang jika belum menerima kode.",
        );
      if (!r.ok) return fail(data.error || "Coba lagi sebentar.");
      if (!e) return change(mode, "Kode diminta ulang.");
      if (login) {
        location.replace("/dashboard#profil");
        return;
      }
      if (signup || mode === "forgot")
        return change(
          signup ? "verify" : "reset",
          data.message || "Periksa kode yang dikirim ke emailmu.",
        );
      change(
        "login",
        mode === "verify"
          ? "Akun aktif. Silakan masuk."
          : "Kata sandi disimpan. Silakan masuk.",
      );
    } catch {
      fail("Koneksi terputus. Coba lagi.");
    } finally {
      wait(false);
    }
  }
  return (
    <main className="gate">
      <header>
        <Logo />
        <Link href="/">
          <ArrowLeft size={18} />
          Halaman awal
        </Link>
      </header>
      <section className="pass">
        <div className="skybook">
          <h2>
            Belajar sedikit,
            <br />
            <em>maju tiap hari.</em>
          </h2>
          <img alt="" src="/terbang.svg" />
        </div>
        <div className="gate-body">
          <h1>{copy[mode][0]}</h1>
          <p>{copy[mode][1]}</p>
          {(login || signup) && <GoogleAccess />}
          <form key={mode} onSubmit={send}>
            {signup && (
              <label>
                Nama lengkap
                <span className="entry">
                  <UserRound />
                  <input
                    autoComplete="name"
                    name="displayName"
                    required
                    minLength={2}
                    maxLength={80}
                    placeholder="Nama kamu"
                  />
                </span>
              </label>
            )}
            {otp ? (
              <>
                <strong>{email}</strong>

                <label>
                  Kode verifikasi
                  <span className="entry">
                    <KeyRound />
                    <input
                      name="code"
                      required
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      pattern="[0-9]{6}"
                      placeholder="6 digit"
                    />
                  </span>
                </label>
              </>
            ) : (
              <label>
                Email
                <span className="entry">
                  <Mail />
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    name="email"
                    placeholder="nama@email.com"
                    value={email}
                    onChange={(e) => mail(e.target.value)}
                  />
                </span>
              </label>
            )}
            {(signup || login || mode === "reset") && (
              <Password login={login} />
            )}
            {(signup || mode === "reset") && <Password confirm />}
            {login && (
              <button
                type="button"
                disabled={busy}
                className="bare forgot"
                onClick={() => change("forgot")}
              >
                Lupa kata sandi?
              </button>
            )}
            {error && <p role="alert">{error}</p>}
            {info && <p role="status">{info}</p>}
            <button className="yellow proceed" disabled={busy}>
              {busy ? (
                <LoaderCircle />
              ) : (
                <>
                  {copy[mode][2]}
                  <ArrowRight />
                </>
              )}
            </button>
            {otp && (
              <button
                disabled={busy}
                type="button"
                className="bare"
                onClick={() => send()}
              >
                Kirim ulang kode
              </button>
            )}
          </form>
          {login && (
            <Link className="guestEntry" href="/demo">
              Coba tanpa login <ArrowRight />
            </Link>
          )}
          <div className="switch">
            {login ? "Belum punya akun? " : signup ? "Sudah punya akun? " : ""}
            <button
              className="bare"
              disabled={busy}
              onClick={() => change(login ? "signup" : "login")}
            >
              {login
                ? "Daftar sekarang"
                : signup
                  ? "Masuk"
                  : "Kembali ke Masuk"}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
