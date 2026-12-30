"use client";
import { useEffect, useRef, useState } from "react";
type Identity = {
  initialize: (config: {
    client_id: string;
    nonce: string;
    callback: (r: { credential: string }) => void;
  }) => void;
  renderButton: (
    el: HTMLElement,
    options: Record<string, string | number>,
  ) => void;
};
type GoogleWindow = Window & { google?: { accounts: { id: Identity } } };
let script: Promise<Identity> | undefined;
function loadGoogle() {
  return (script ??= new Promise((resolve, reject) => {
    const tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://accounts.google.com/gsi/client";
    tag.onload = () => {
      const sdk = (window as GoogleWindow).google?.accounts.id;
      if (sdk) resolve(sdk);
      else reject();
    };
    tag.onerror = () => reject();
    document.head.appendChild(tag);
  }));
}
export default function GoogleAccess() {
  const mount = useRef<HTMLDivElement>(null),
    token = useRef("");
  const [email, ask] = useState(""),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false),
    [disabled, off] = useState(false);
  async function login(credential: string, code?: string) {
    fail("");
    setBusy(true);
    try {
      const r = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential, code }),
      });
      const data = await r.json();
      if (!r.ok) return fail(data.error);
      if (data.verify) {
        token.current = credential;
        ask(data.email);
        return;
      }
      location.replace("/dashboard#profil");
    } catch {
      fail("Koneksi terputus. Coba masuk dengan email.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    let active = true;
    fetch("/api/auth/google")
      .then((r) => r.json())
      .then(async ({ nonce, clientId }) => {
        if (!clientId) {
          if (active) off(true);
          return;
        }
        const sdk = await loadGoogle();
        if (!active || !mount.current) return;
        sdk.initialize({
          client_id: clientId,
          nonce,
          callback: ({ credential }) => void login(credential),
        });
        sdk.renderButton(mount.current, {
          theme: "outline",
          shape: "pill",
          size: "large",
          text: "continue_with",
          locale: "id",
          width: Math.min(400, mount.current.clientWidth),
        });
      })
      .catch(() => {
        if (active) fail("Google tidak tersedia. Gunakan email.");
      });
    return () => {
      active = false;
    };
  }, []);
  if (disabled) return null;
  return (
    <div className="gAccess">
      <div ref={mount} hidden={!!email || busy} />
      {email && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void login(
              token.current,
              String(new FormData(e.currentTarget).get("code")),
            );
          }}
        >
          <label>
            Verifikasi alamat {email} dengan kode dari email dalam 10 menit.
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              required
            />
          </label>
          <button className="blue" disabled={busy}>
            Konfirmasi email
          </button>
        </form>
      )}
      {busy && <span role="status">Memeriksa akun…</span>}
      {error && <small role="alert">{error}</small>}
      <small>atau gunakan email</small>
    </div>
  );
}
