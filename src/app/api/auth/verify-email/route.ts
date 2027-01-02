import { guardWrite } from "@/lib/security/request";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyOtpCode } from "@/lib/auth/session";

export async function POST(req: Request) {
  const blocked = guardWrite(req, "auth");
  if (blocked) return blocked;
  try {
    const body = await req.json();
    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();
    const code = String(body.code ?? "").trim();

    if (!email || code.length !== 6) {
      return NextResponse.json(
        { error: "Email dan kode verifikasi 6 digit wajib diisi." },
        { status: 400 },
      );
    }

    if (
      !checkRateLimit({
        key: "verify:" + email,
        limit: 10,
        windowMs: 900000,
      }).allowed
    )
      return NextResponse.json(
        { error: "Tunggu 15 menit sebelum mencoba lagi." },
        { status: 429 },
      );
    const user = await db.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        emailVerifiedAt: true,
        emailVerificationCodeHash: true,
        emailVerificationExpiresAt: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Akun dengan email tersebut tidak ditemukan." },
        { status: 404 },
      );
    }

    if (user.emailVerifiedAt) {
      return NextResponse.json({
        message: "Email sudah terverifikasi sebelumnya.",
        verified: true,
      });
    }

    const codeHash = user.emailVerificationCodeHash ?? null;
    const expiresAt = user.emailVerificationExpiresAt
      ? new Date(user.emailVerificationExpiresAt)
      : null;

    if (!codeHash || !expiresAt || expiresAt.getTime() < Date.now()) {
      return NextResponse.json(
        {
          error:
            "Kode verifikasi sudah kedaluwarsa. Silakan daftar ulang atau minta kode baru.",
        },
        { status: 400 },
      );
    }

    const isValid = verifyOtpCode(code, codeHash);
    if (!isValid) {
      return NextResponse.json(
        { error: "Kode verifikasi tidak valid." },
        { status: 400 },
      );
    }

    const verified = await db.user.updateMany({
      where: { id: user.id, isSuspended: false, emailVerifiedAt: null, emailVerificationCodeHash: codeHash, emailVerificationExpiresAt: { gt: new Date() } },
      data: {
        emailVerifiedAt: new Date(),
        emailVerificationCodeHash: null,
        emailVerificationExpiresAt: null,
      },
    });

    if (!verified.count) return NextResponse.json({ error: "Kode sudah tidak berlaku." }, { status: 400 });
    return NextResponse.json({
      message: "Email berhasil diverifikasi. Sekarang Anda bisa login.",
      verified: true,
    });
  } catch (err) {
    console.error("POST /api/auth/verify-email error:", err instanceof Error ? err.name : "unknown");
    return NextResponse.json(
      { error: "Gagal memverifikasi email." },
      { status: 500 },
    );
  }
}
