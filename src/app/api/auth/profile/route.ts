import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth/session";

export async function PATCH(req: Request) {
  try {
    const sessionUserId = await getSessionUserId();
    if (!sessionUserId) {
      return NextResponse.json(
        { error: "Sesi login tidak ditemukan. Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const displayName = String(body.displayName ?? "").trim();

    if (displayName.length < 2) {
      return NextResponse.json(
        { error: "Nama tampilan minimal 2 karakter." },
        { status: 400 }
      );
    }

    if (displayName.length > 80) {
      return NextResponse.json(
        { error: "Nama tampilan maksimal 80 karakter." },
        { status: 400 }
      );
    }

    const updated = await db.user.update({
      where: { id: sessionUserId },
      data: { displayName },
      select: { id: true, displayName: true, email: true },
    });

    return NextResponse.json({
      id: updated.id,
      displayName: updated.displayName,
      email: updated.email,
    });
  } catch (err) {
    console.error("PATCH /api/auth/profile error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui nama profil." },
      { status: 500 }
    );
  }
}