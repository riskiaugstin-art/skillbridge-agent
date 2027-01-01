import "server-only";
import { TOTP } from "otpauth";
import { audit, consume, digest, securityStore } from "./state";
import type { SessionPayload } from "../auth/session";

function factor(s: SessionPayload) {
  const secret = process.env.ADMIN_TOTP_SECRET;
  if (s.role !== "ADMIN" || process.env.ADMIN_USER_ID !== s.userId ||
      !secret || !/^[A-Z2-7]{32}$/.test(secret)) return null;
  return { secret, owner: digest(s.userId + ":" + secret), key: digest(s.sid + ":" + secret) };
}

export function adminVerified(s: SessionPayload, now = Date.now()) {
  const f = factor(s);
  return !!f && !!securityStore().prepare("SELECT 1 FROM admin_grants WHERE k=? AND expires>?").get(f.key, now);
}

export function verifyAdmin(s: SessionPayload, code: unknown, now = Date.now()) {
  const f = factor(s);
  if (!f) return 403;
  if (!consume("admin-mfa:" + s.userId, 5, 300000, now).allowed) return 429;
  const delta = typeof code === "string" && /^\d{6}$/.test(code)
    ? new TOTP({ secret: f.secret }).validate({ token: code, timestamp: now, window: 1 }) : null;
  const db = securityStore();
  // Accept each time step once, including simultaneous requests across processes.
  if (delta === null || !db.prepare(
    "INSERT INTO admin_steps VALUES (?,?) ON CONFLICT(k) DO UPDATE SET step=excluded.step WHERE step<excluded.step RETURNING step"
  ).get(f.owner, Math.floor(now / 30000) + delta)) {
    audit("mfa_denied", s.userId);
    return 403;
  }
  db.prepare("INSERT OR REPLACE INTO admin_grants VALUES (?,?)").run(f.key, now + 900000);
  audit("mfa_ok", s.userId);
  return 200;
}
