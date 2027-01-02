import {audit} from "@/lib/security/state";
import { guardWrite } from "@/lib/security/request";
// src/app/api/auth/login/route.ts
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { completeLogin } from "@/lib/auth/identity";
import { verifyPassword } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";

export async function POST(req: Request) {
  const blocked = guardWrite(req, "auth");
  if (blocked) return blocked;
  try {
    const body = await req.json();
    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();
    const password = String(body.password ?? "");

    if (!email || !password || email.length > 254 || password.length > 1024) {
      return NextResponse.json(
        { error: "Email dan password wajib diisi." },
        { status: 400 },
      );
    }

    const ip = getClientIp(req);
    const rl = checkRateLimit({
      key: `login:${ip}:${email}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });

    if (!rl.allowed || !checkRateLimit({ key: "account-login:" + email, limit: 15, windowMs: 900000 }).allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan login. Coba lagi dalam ${rl.retryAfterSeconds || 900} detik.`,
        },
        { status: 429 },
      );
    }

    const user = await db.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        displayName: true,
        username: true,
        passwordHash: true,
        isSuspended: true,
        emailVerifiedAt: true,
      },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      audit("login_denied",user?.id);
      return NextResponse.json(
        { error: "Email atau password salah." },
        { status: 401 },
      );
    }

    if (user.isSuspended) {
      return NextResponse.json(
        { error: "Akun Anda sedang ditangguhkan." },
        { status: 403 },
      );
    }

    if (!user.emailVerifiedAt) {
      return NextResponse.json(
        {
          error:
            "Email belum diverifikasi. Masukkan kode OTP 6 digit yang dikirim ke email Anda.",
          needsVerification: true,
          email: user.email,
        },
        { status: 403 },
      );
    }

    await completeLogin(user.id, "Email", req);

    return NextResponse.json({
      message: "Login berhasil.",
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        username: user.username,
        emailVerified: true,
      },
    });
  } catch (err) {
    console.error("POST /api/auth/login error:", err instanceof Error ? err.name : "unknown");
    return NextResponse.json(
      { error: "Terjadi kesalahan saat proses login." },
      { status: 500 },
    );
  }
}
