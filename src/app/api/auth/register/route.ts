import { guardWrite } from "@/lib/security/request";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  generateSixDigitCode,
  hashOtpCode,
  hashPassword,
} from "@/lib/auth/session";
import { sendSixDigitCodeEmail } from "@/lib/auth/mailer";
import { getClientIp, checkRateLimit } from "@/lib/auth/rate-limit";

function buildBaseUsername(email: string, displayName: string): string {
  const prefix = email.split("@")[0] || displayName || "sumuhun_user";
  const cleaned = prefix
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 16);

  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `${cleaned || "user"}_${suffix}`;
}

export async function POST(req: Request) {
  const blocked = guardWrite(req, "auth");
  if (blocked) return blocked;
  try {
    const body = await req.json();

    const displayName = String(body.displayName ?? body.name ?? "").trim();
    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();
    const password = String(body.password ?? "");
    const confirmPassword = String(
      body.confirmPassword ?? body.passwordConfirmation ?? "",
    );

    if (displayName.length < 2 || displayName.length > 80) {
      return NextResponse.json(
        { error: "Nama lengkap minimal 2 karakter." },
        { status: 400 },
      );
    }

    if (email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Format email tidak valid." },
        { status: 400 },
      );
    }

    // RATE LIMIT REGISTER
    const ip = getClientIp(req);
    const rl = checkRateLimit({
      key: `otp:register:${ip}:${email}`,
      limit: 5,
      windowMs: 10 * 60 * 1000,
    });

    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak permintaan kode. Tunggu ${rl.retryAfterSeconds} detik lalu coba lagi.`,
        },
        { status: 429 },
      );
    }

    if (password.length > 128) return NextResponse.json({error:"Maksimal 128 karakter."},{status:400});
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password minimal 8 karakter." },
        { status: 400 },
      );
    }

    if (password !== confirmPassword) {
      return NextResponse.json(
        { error: "Konfirmasi password tidak cocok." },
        { status: 400 },
      );
    }

    const existingUser = await db.user.findUnique({
      where: { email },
      select: { id: true, emailVerifiedAt: true },
    });

    if (existingUser) {
      if (!existingUser.emailVerifiedAt)
        return NextResponse.json({ needsVerification: true }, { status: 409 });
      return NextResponse.json(
        { error: "Email sudah terdaftar. Silakan login." },
        { status: 409 },
      );
    }

    const verificationCode = generateSixDigitCode();
    const verificationCodeHash = hashOtpCode(verificationCode);
    const verificationExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    const username = buildBaseUsername(email, displayName);

    const user = await db.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          username,
          displayName,
          passwordHash: hashPassword(password),
          emailVerificationCodeHash: verificationCodeHash,
          emailVerificationExpiresAt: verificationExpiresAt,
        },
        select: {
          id: true,
          email: true,
          displayName: true,
        },
      });

      await tx.roadmap.create({
        data: {
          userId: created.id,
          title: "Rencana belajar",
          targetRole: "Belajar mandiri",
          weeklyHoursTarget: 10,
        },
      });

      return created;
    });

    try {
      await sendSixDigitCodeEmail({
        to: email,
        code: verificationCode,
        purpose: "VERIFY_EMAIL",
      });
    } catch {
      return NextResponse.json(
        {
          needsVerification: true,
          message: "Akun dibuat. Email belum terkirim, pilih kirim ulang.",
        },
        { status: 503 },
      );
    }

    return NextResponse.json(
      {
        message:
          "Akun berhasil dibuat. Kode verifikasi 6 digit telah dikirim ke email Anda.",
        userId: user.id,
        email: user.email,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("POST /api/auth/register error:", err instanceof Error ? err.name : "unknown");
    return NextResponse.json(
      { error: "Gagal mendaftarkan akun baru." },
      { status: 500 },
    );
  }
}
