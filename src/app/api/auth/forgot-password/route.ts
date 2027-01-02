import { guardWrite } from "@/lib/security/request";

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  generateSixDigitCode,
  hashOtpCode,
} from "@/lib/auth/session";
import { sendSixDigitCodeEmail } from "@/lib/auth/mailer";
import { getClientIp, checkRateLimit } from "@/lib/auth/rate-limit";

export async function POST(req: Request) {
  const blocked = guardWrite(req, "auth");
  if (blocked) return blocked;
  try {
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Masukkan alamat email yang valid." },
        { status: 400 }
      );
    }

    // RATE LIMIT FORGOT PASSWORD
    const ip = getClientIp(req);
    const rl = checkRateLimit({
      key: `otp:forgot-password:${ip}:${email}`,
      limit: 5,
      windowMs: 10 * 60 * 1000,
    });

    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak permintaan kode. Tunggu ${rl.retryAfterSeconds} detik lalu coba lagi.`,
        },
        { status: 429 }
      );
    }

    const user = await db.user.findUnique({
      where: { email },
      select: { id: true, email: true },
    });

    if (user) {
      const resetCode = generateSixDigitCode();
      const resetCodeHash = hashOtpCode(resetCode);
      const resetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

      await db.user.update({
        where: { id: user.id },
        data: {
          passwordResetCodeHash: resetCodeHash,
          passwordResetExpiresAt: resetExpiresAt,
        },
      });

      await sendSixDigitCodeEmail({
        to: user.email,
        code: resetCode,
        purpose: "RESET_PASSWORD",
      });
    }

    return NextResponse.json({
      message:
        "Jika email terdaftar di SUMUHUN, kode reset password 6 digit telah dikirimkan.",
    });
  } catch (err) {
    console.error("POST /api/auth/forgot-password error:", err instanceof Error ? err.name : "unknown");
    return NextResponse.json(
      { error: "Gagal memproses permintaan lupa password." },
      { status: 500 }
    );
  }
}