"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type AuthTab = "login" | "signup" | "verify" | "forgot";

export function SumuhunAuthForm({
  initialMode = "login",
}: {
  initialMode?: "login" | "signup";
}) {
  const router = useRouter();
  const [tab, setTab] = useState<AuthTab>(initialMode);
  const [showVerifyTab, setShowVerifyTab] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [displayName, setDisplayName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [verifyEmail, setVerifyEmail] = useState("");
  const [verifyCode, setVerifyCode] = useState("");

  const [forgotEmail, setForgotEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [resetRequested, setResetRequested] = useState(false);

  function switchTab(next: AuthTab) {
    setTab(next);
    setError(null);
    setMessage(null);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal login.");

      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          email: signupEmail,
          password: signupPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mendaftar.");

      setVerifyEmail(signupEmail);
      setShowVerifyTab(true);
      setMessage(
        data.message ||
          "Akun berhasil dibuat. Kode verifikasi 6 digit telah dikirim ke email Anda."
      );
      setTab("verify");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyEmail(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: verifyEmail, code: verifyCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Kode verifikasi tidak valid.");

      setLoginEmail(verifyEmail);
      setShowVerifyTab(false);
      setMessage(data.message || "Email terverifikasi. Silakan login.");
      setTab("login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResendCode(purpose: "VERIFY_EMAIL" | "RESET_PASSWORD") {
    const targetEmail = (
      purpose === "VERIFY_EMAIL" ? verifyEmail : forgotEmail
    )
      .trim()
      .toLowerCase();

    if (!targetEmail || !targetEmail.includes("@")) {
      setError("Masukkan alamat email terlebih dahulu sebelum mengirim ulang kode.");
      return;
    }

    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch("/api/auth/resend-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, purpose }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal mengirim ulang kode.");
      }
      if (purpose === "VERIFY_EMAIL") {
        setShowVerifyTab(true);
        setTab("verify");
      }
      setMessage(data.message || "Kode baru telah dikirimkan ke email Anda.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestResetCode(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(data.error || "Gagal mengirim kode reset password.");

      setResetRequested(true);
      setMessage(
        data.message ||
          "Jika email terdaftar di SUMUHUN, kode reset password 6 digit telah dikirimkan."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: forgotEmail,
          code: resetCode,
          newPassword,
          confirmPassword: confirmNewPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(data.error || "Gagal memperbarui password.");

      setLoginEmail(forgotEmail);
      setResetRequested(false);
      setMessage(data.message || "Password diperbarui. Silakan login.");
      setTab("login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  function handleGoogleOAuthPlaceholder() {
    setError(
      "Jalur Google OAuth siap dihubungkan ke kredensial Google Cloud / callback OAuth Anda."
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10 text-[#0F172A]">
      <div className="mb-6 flex items-center gap-3">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
            <svg className="h-8 w-8" viewBox="0 0 100 100" fill="none" aria-hidden="true">
              <path
                d="M10 50 C25 25, 45 35, 48 40 C45 20, 20 18, 15 18"
                stroke="#0B5DAB"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <path
                d="M90 50 C75 25, 55 35, 52 40 C55 20, 80 18, 85 18"
                stroke="#0B5DAB"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <path d="M42 35 L58 35 L55 58 L50 65 L45 58 Z" fill="#FF7A18" />
            </svg>
          </div>
          <span className="text-xl font-black tracking-wider text-[#0B5DAB]">
            SUMUHUN
          </span>
        </Link>
      </div>

      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div
          className={`mb-6 grid rounded-xl bg-slate-100 p-1 text-xs font-bold ${
            showVerifyTab ? "grid-cols-3" : "grid-cols-2"
          }`}
        >
          <button
            type="button"
            onClick={() => switchTab("login")}
            className={`rounded-lg py-2 transition ${
              tab === "login"
                ? "bg-white text-[#0B5DAB] shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => switchTab("signup")}
            className={`rounded-lg py-2 transition ${
              tab === "signup"
                ? "bg-white text-[#0B5DAB] shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Sign Up
          </button>
          {showVerifyTab && (
            <button
              type="button"
              onClick={() => switchTab("verify")}
              className={`rounded-lg py-2 transition ${
                tab === "verify"
                  ? "bg-white text-[#FF7A18] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Verifikasi
            </button>
          )}
        </div>

        {message && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
            {message}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700"
          >
            {error}
          </div>
        )}

        {tab === "login" && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Email
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="nama@email.com"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0B5DAB] focus:outline-none"
              />
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => switchTab("forgot")}
                  className="text-xs font-semibold text-[#FF7A18] hover:underline"
                >
                  Lupa Password?
                </button>
              </div>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0B5DAB] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#0B5DAB] py-2.5 text-sm font-bold text-white transition hover:bg-[#094d8f] disabled:opacity-50"
            >
              {loading ? "Memproses..." : "Masuk"}
            </button>
          </form>
        )}

        {tab === "signup" && (
          <form onSubmit={handleSignup} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Contoh: Budi Santoso"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0B5DAB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Email
              </label>
              <input
                type="email"
                required
                value={signupEmail}
                onChange={(e) => setSignupEmail(e.target.value)}
                placeholder="nama@email.com"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0B5DAB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={signupPassword}
                onChange={(e) => setSignupPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0B5DAB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Konfirmasi Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi password"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0B5DAB] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#FF7A18] py-2.5 text-sm font-bold text-white transition hover:bg-[#e5680d] disabled:opacity-50"
            >
              {loading ? "Mendaftarkan..." : "Daftar & Kirim Kode Verifikasi"}
            </button>
          </form>
        )}

        {tab === "verify" && (
          <form onSubmit={handleVerifyEmail} className="space-y-4">
            <p className="text-xs text-slate-600">
              Masukkan email dan kode 6 digit yang dikirimkan ke kotak masuk
              Anda.
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Email
              </label>
              <input
                type="email"
                required
                value={verifyEmail}
                onChange={(e) => setVerifyEmail(e.target.value)}
                placeholder="nama@email.com"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0B5DAB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Kode Verifikasi (6 Digit)
              </label>
              <input
                type="text"
                required
                maxLength={6}
                pattern="[0-9]{6}"
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                placeholder="123456"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-center font-mono text-base tracking-widest focus:border-[#0B5DAB] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#0B5DAB] py-2.5 text-sm font-bold text-white transition hover:bg-[#094d8f] disabled:opacity-50"
            >
              {loading ? "Memverifikasi..." : "Verifikasi Email"}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleResendCode("VERIFY_EMAIL")}
              className="w-full rounded-xl border border-slate-300 bg-white py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Kirim Ulang Kode Verifikasi
            </button>
          </form>
        )}

        {tab === "forgot" && (
          <div className="space-y-4">
            <form onSubmit={handleRequestResetCode} className="space-y-3">
              <p className="text-xs text-slate-600">
                Masukkan email akun untuk menerima kode reset password 6 digit.
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Email Akun
                </label>
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0B5DAB] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#FF7A18] py-2 text-xs font-bold text-white transition hover:bg-[#e5680d] disabled:opacity-50"
              >
                {loading ? "Mengirim..." : "Kirim Kode Reset"}
              </button>
            </form>

            {resetRequested && (
              <form
                onSubmit={handleResetPassword}
                className="space-y-3 border-t border-slate-200 pt-4"
              >
                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    Kode Reset (6 Digit)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="123456"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0B5DAB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    Password Baru
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0B5DAB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    Konfirmasi Password Baru
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Ulangi password baru"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0B5DAB] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-[#0B5DAB] py-2.5 text-sm font-bold text-white transition hover:bg-[#094d8f] disabled:opacity-50"
                >
                  {loading ? "Menyimpan..." : "Simpan Password Baru"}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleResendCode("RESET_PASSWORD")}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Kirim Ulang Kode Reset
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={() => switchTab("login")}
              className="w-full text-center text-xs font-semibold text-slate-600 hover:text-[#0B5DAB]"
            >
              Kembali ke Login
            </button>
          </div>
        )}

        <div className="mt-6 border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={handleGoogleOAuthPlaceholder}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-800 transition hover:bg-slate-50"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.5 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3.01h3.88c2.27-2.09 3.56-5.17 3.56-8.84Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.22v3.11A12 12 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.29 14.28A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.28V6.61H1.22A12 12 0 0 0 0 12c0 1.94.46 3.77 1.22 5.39l4.07-3.11Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.77c1.76 0 3.34.6 4.58 1.79l3.43-3.43C17.94 1.19 15.23 0 12 0A12 12 0 0 0 12 6.61l4.07 3.11c.94-2.84 3.59-4.95 6.71-4.95Z"
              />
            </svg>
            Lanjutkan dengan Google
          </button>
        </div>
      </div>
    </div>
  );
}