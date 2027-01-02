
// src/lib/auth/session.ts
import { audit, digest, securityStore } from "../security/state";
import { db } from "@/lib/db";
import crypto from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "sb_session";
const sessionAge=(id:string)=>id.startsWith("guest_")?7200:SESSION_MAX_AGE_SECONDS;
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 hari

export type SessionRole = "USER" | "ADMIN";

export type SessionPayload = {
  userId: string;
  role: SessionRole;
  exp: number;
  sid: string;
};

// --- SESSION SECRET ---

const developmentSecret = crypto.randomBytes(32).toString("hex");

function getSessionSecret(): string {
  const secret =
    process.env.SESSION_SECRET ||
    process.env.AUTH_SESSION_SECRET;

  if (secret && secret.length >= 32 && !secret.startsWith("ganti-dengan-")) {
    return secret;
  }

  if (process.env.NODE_ENV !== "production") {
    return developmentSecret;
  }

  throw new Error(
    "SESSION_SECRET wajib diatur di environment produksi (minimal 32 karakter)."
  );
}

// --- BASE64 URL ---

function base64UrlEncode(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

// --- HMAC SIGNATURE ---

function signHmacHex(value: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(value)
    .digest("hex");
}

function signHmacBase64Url(value: string): string {
  const signing=process.env.SESSION_SIGNING_KEY;
  if(signing && signing.length<32)throw Error("Kunci sesi terlalu pendek");
  return crypto
    .createHmac("sha256", signing || getSessionSecret())
    .update(value)
    .digest("base64url");
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);

  if (bufA.length !== bufB.length) return false;

  return crypto.timingSafeEqual(bufA, bufB);
}

// --- PASSWORD & KODE OTP 6 DIGIT ---

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");

  return `${salt}:${derived}`;
}

export function verifyPassword(
  password: string,
  storedHash: string | null | undefined
): boolean {
  if (!storedHash) return false;

  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;

  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;

  const derivedHex = crypto.scryptSync(password, salt, 64).toString("hex");

  return safeEqualText(derivedHex, originalHex);
}

export function generateSixDigitCode(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

export function hashOtpCode(code: string): string {
  return signHmacHex(code.trim());
}

export function verifyOtpCode(
  code: string,
  storedHash: string | null | undefined
): boolean {
  if (!storedHash) return false;

  return safeEqualText(hashOtpCode(code), storedHash);
}

// --- TOKEN & COOKIE SESI ---

export function createSessionToken(
  userId: string,
  role: SessionRole = "USER"
): string {
  const payload: SessionPayload = {
    userId,
    role,
    sid: crypto.randomUUID(),
    exp: Math.floor(Date.now() / 1000) + sessionAge(userId),
  };

  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = signHmacBase64Url(encodedPayload);

  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(
  token: string | undefined | null
): SessionPayload | null {
  if (!token || token.length > 2048) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = signHmacBase64Url(encodedPayload);

  if (!safeEqualText(providedSig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      base64UrlDecode(encodedPayload)
    ) as SessionPayload;

    if (
      typeof parsed.sid !== "string" || typeof parsed.userId !== "string" ||
      (parsed.role !== "USER" && parsed.role !== "ADMIN") ||
      !Number.isSafeInteger(parsed.exp) || !parsed.userId
    ) {
      return null;
    }

    if (parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export async function getSession(allowGuest=false): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  const session = verifySessionToken(rawToken);
  if (!session || !rawToken) return null;
  if(!securityStore().prepare("SELECT 1 FROM sessions WHERE k=? AND actor=? AND expires>?")
    .get(digest(rawToken),digest(session.userId),Date.now()))return null;
  const guest=session.userId.startsWith('guest_');
  if(guest&&!allowGuest)return null;
  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: { role: true, isSuspended: true, emailVerifiedAt: true },
  });
  if (!user || user.isSuspended || (guest ? user.emailVerifiedAt || user.role !== 'USER' : !user.emailVerifiedAt)) return null;
  if(user.role==="ADMIN" && process.env.NODE_ENV==="production" && process.env.ADMIN_USER_ID!==session.userId){
    audit("admin_denied",session.userId);
    return null;
  }
  return { ...session, role: user.role === "ADMIN" ? "ADMIN" : "USER" };
}

export async function getSessionUserId(allowGuest=false): Promise<string | null> {
  const session = await getSession(allowGuest);

  return session?.userId ?? null;
}

// --- SET SESSION COOKIE ---

export async function setSessionCookie(
  userId: string,
  role: SessionRole = "USER"
): Promise<void> {
  const cookieStore = await cookies();
  const token = createSessionToken(userId, role);
  const state=securityStore();
  const previous=cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if(previous)state.prepare("DELETE FROM sessions WHERE k=?").run(digest(previous));
  state.prepare("INSERT INTO sessions VALUES (?,?,?)").run(digest(token),digest(userId),Date.now()+sessionAge(userId)*1000);
  audit("login",userId);

  const useSecureCookie =
    process.env.ALLOW_HTTP_SESSION === "true" &&
    process.env.NODE_ENV === "production" &&
    process.env.FORCE_HTTPS !== "true"
      ? false
      : process.env.FORCE_HTTPS === "true" ||
        process.env.NODE_ENV === "production";

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: useSecureCookie,
    path: "/",
    maxAge: sessionAge(userId),
  });
}

// --- CLEAR SESSION COOKIE ---

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();

  const token=cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if(token){
    const actor=verifySessionToken(token)?.userId;
    securityStore().prepare("DELETE FROM sessions WHERE k=?").run(digest(token));
    if(actor)audit("logout",actor);
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}
