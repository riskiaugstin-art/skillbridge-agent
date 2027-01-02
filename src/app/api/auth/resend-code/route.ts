import { guardWrite } from "@/lib/security/request";

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  generateSixDigitCode,
  hashOtpCode,
} from "@/lib/auth/session";
import { sendSixDigitCodeEmail } from "@/lib/auth/mailer";
import { getClientIp, checkRateLimit } from "@/lib/auth/rate-limit";

type ResendPurpose = "VERIFY_EMAIL" | "RESET_PASSWORD";

export async function POST(req: Request) {
  const blocked = guardWrite(req, "auth");
  if (blocked) return blocked;
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body.email ?? "").trim().toLowerCase();

    const purpose: ResendPurpose =
      body.purpose === "RESET_PASSWORD" ? "RESET_PASSWORD" : "VERIFY_EMAIL";

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Masukkan alamat email yang valid." },
        { status: 400 }
      );
    }

    // RATE LIMIT RESEND CODE
    const ip = getClientIp(req);
    const rl = checkRateLimit({
      key: `otp:resend-code:${ip}:${email}`,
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
      select: {
        id: true,
        email: true,
        emailVerifiedAt: true,
      },
    });

    if (!user) {
      return NextResponse.json({
        message:
          "Jika email terdaftar, kode 6 digit baru telah dikirimkan ke kotak masuk Anda.",
      });
    }

    if (purpose === "VERIFY_EMAIL" && user.emailVerifiedAt) {
      return NextResponse.json(
        { error: "Email ini sudah terverifikasi. Silakan langsung login." },
        { status: 400 }
      );
    }

    const code = generateSixDigitCode();
    const codeHash = hashOtpCode(code);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    if (purpose === "VERIFY_EMAIL") {
      await db.user.update({
        where: { id: user.id },
        data: {
          emailVerificationCodeHash: codeHash,
          emailVerificationExpiresAt: expiresAt,
        },
      });
    } else {
      await db.user.update({
        where: { id: user.id },
        data: {
          passwordResetCodeHash: codeHash,
          passwordResetExpiresAt: expiresAt,
        },
      });
    }

    await sendSixDigitCodeEmail({
      to: user.email,
      code,
      purpose,
    });

    return NextResponse.json({
      message:
        purpose === "VERIFY_EMAIL"
          ? "Kode verifikasi 6 digit baru telah dikirim ulang ke email Anda."
          : "Kode reset password 6 digit baru telah dikirim ulang ke email Anda.",
    });
  } catch (err) {
    console.error("POST /api/auth/resend-code error:", err instanceof Error ? err.name : "unknown");
    return NextResponse.json(
      { error: "Gagal mengirim ulang kode email. Periksa konfigurasi Brevo." },
      { status: 500 }
    );
  }
}
