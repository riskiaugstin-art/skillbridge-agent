import { guardWrite } from "@/lib/security/request";
import { db } from "@/lib/db";
import { hashPassword, hashOtpCode } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import {audit,digest,securityStore} from "@/lib/security/state";
export async function POST(req: Request) {
  const blocked = guardWrite(req, "auth");
  if (blocked) return blocked;
  const body = await req.json().catch(() => null);
  const email = String(body?.email || "")
      .toLowerCase()
      .trim(),
    code = String(body?.code || ""),
    password = String(body?.password || "");
  const fail = (error: string, status = 400) =>
    Response.json({ error }, { status });
  if (
    !email ||
    !/^\d{6}$/.test(code) ||
    password.length < 8 ||
    password.length > 128 ||
    password !== body?.confirmPassword
  )
    return fail("Periksa kode dan kedua kata sandi.");
  if (
    !checkRateLimit({
      key: "reset:" + email,
      limit: 8,
      windowMs: 900000,
    }).allowed
  )
    return fail("Terlalu banyak percobaan. Coba lagi dalam 15 menit.", 429);
  const changed = await db.user.updateManyAndReturn({
    select:{id:true},
    where: {
      email,
      isSuspended: false,
      passwordResetCodeHash: hashOtpCode(code),
      passwordResetExpiresAt: { gt: new Date() },
    },
    data: {
      passwordHash: hashPassword(password),
      passwordResetCodeHash: null,
      passwordResetExpiresAt: null,
    },
  });
  if(changed.length===1){
    securityStore().prepare("DELETE FROM sessions WHERE actor=?").run(digest(changed[0].id));
    audit("reset",changed[0].id);
  }
  return changed.length === 1
    ? Response.json({ ok: true })
    : fail("Kode tidak cocok atau sudah kedaluwarsa.");
}
