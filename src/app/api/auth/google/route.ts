import { guardWrite } from "@/lib/security/request";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { generateSixDigitCode, hashOtpCode } from "@/lib/auth/session";
import { sendSixDigitCodeEmail } from "@/lib/auth/mailer";
import { getClientIp, checkRateLimit } from "@/lib/auth/rate-limit";
import { completeLogin, googleAccount } from "@/lib/auth/identity";

const google = new OAuth2Client();
const nonceName = "su_nonce",
  challenge = "su_email";
const options = {
  httpOnly: true,
  path: "/api/auth/google",
  sameSite: "lax" as const,
  secure:
    process.env.FORCE_HTTPS === "true" ||
    (process.env.NODE_ENV === "production" &&
      process.env.ALLOW_HTTP_SESSION !== "true"),
  maxAge: 600,
};
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
export async function GET() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return Response.json({ enabled: false });
  const nonce = randomBytes(32).toString("base64url");
  (await cookies()).set(nonceName, nonce, options);
  return Response.json(
    { clientId, nonce },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req: Request) {
  const blocked = guardWrite(req, "auth");
  if (blocked) return blocked;
  const jar = await cookies(),
    nonce = jar.get(nonceName)?.value,
    audience = process.env.GOOGLE_CLIENT_ID;
  const { credential, code } = (await req.json().catch(() => null)) ?? {};
  if (
    !nonce ||
    !audience ||
    typeof credential !== "string" ||
    credential.length > 8192
  )
    return fail("Muat ulang halaman untuk mencoba lagi.");
  if (
    !checkRateLimit({
      key: "g:" + getClientIp(req),
      limit: 20,
      windowMs: 600000,
    }).allowed
  )
    return fail("Terlalu banyak percobaan. Coba lagi nanti.", 429);
  const ticket = await google
    .verifyIdToken({ idToken: credential, audience })
    .catch(() => null);
  const payload = ticket?.getPayload();
  if (
    !payload?.sub ||
    !payload.email ||
    !payload.email_verified ||
    !("nonce" in payload) ||
    payload.nonce !== nonce
  )
    return fail("Google belum bisa memverifikasi akunmu.", 401);
  const { sub, email, hd, name } = payload;
  const digest = (value: string) =>
    hashOtpCode(nonce + ":" + sub + ":" + value);
  const confirmed =
    typeof code === "string" &&
    /^\d{6}$/.test(code) &&
    jar.get(challenge)?.value === digest(code);
  if (code && !confirmed) return fail("Kode salah atau kedaluwarsa.", 401);
  try {
    const id = await googleAccount({ sub, email, name, hd }, confirmed);
    if (id === "otp") {
      if (
        !checkRateLimit({
          key: "googleotp:" + email,
          limit: 3,
          windowMs: 600000,
        }).allowed
      )
        return fail("Coba lagi dalam 10 menit.", 429);
      const value = generateSixDigitCode();
      await sendSixDigitCodeEmail({
        to: email,
        code: value,
        purpose: "VERIFY_EMAIL",
      });
      jar.set(challenge, digest(value), options);
      return Response.json({ verify: true, email });
    }
    if (!id)
      return fail(
        "Akun ini tidak dapat ditautkan. Gunakan metode masuk sebelumnya.",
        403,
      );
    await completeLogin(id, "Google", req);
    for (const key of [challenge, nonceName])
      jar.set(key, "", { ...options, maxAge: 0 });
    return Response.json({ ok: true });
  } catch {
    return fail("Tidak bisa masuk sekarang. Coba lagi sebentar.", 503);
  }
}
