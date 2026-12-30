import { guardWrite } from "@/lib/security/request";
// src/app/api/auth/logout/route.ts
import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth/session";

export async function POST(req: Request) {
  const blocked = guardWrite(req, "logout");
  if (blocked) return blocked;
  try {
    await clearSessionCookie();
    return NextResponse.json({ message: "Berhasil keluar dari sesi." });
  } catch (err) {
    console.error("POST /api/auth/logout error:", err instanceof Error ? err.name : "unknown");
    return NextResponse.json(
      { error: "Gagal memproses logout." },
      { status: 500 }
    );
  }
}