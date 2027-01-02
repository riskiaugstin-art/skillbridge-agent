import { guardWrite } from "@/lib/security/request";
// src/app/api/study/progress/route.ts
import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth/session";

export async function GET() {
  try {
    const sessionUserId = await getSessionUserId();
    if (!sessionUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const row = await db.studyProgress.findUnique({
      where: { userId: sessionUserId },
    });

    if (!row) {
      return NextResponse.json({
        xpPoints: 0,
        solvedQuestionIds: [],
        materials: [],
        modules: [],
        avatarUrl: null,
      });
    }

    return NextResponse.json({
      xpPoints: row.xpPoints,
      solvedQuestionIds: Array.isArray(row.solvedQuestionIds)
        ? row.solvedQuestionIds
        : [],
      materials: Array.isArray(row.materialsJson) ? row.materialsJson : [],
      modules: Array.isArray(row.modulesJson) ? row.modulesJson : [],
      avatarUrl: row.avatarUrl ?? null,
    });
  } catch (err) {
    console.error("GET /api/study/progress error:", err);
    return NextResponse.json(
      { error: "Gagal memuat progres belajar." },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  const blocked = guardWrite(req, "json");
  if (blocked) return blocked;
  return Response.json({ error: "Fitur lama dinonaktifkan. Gunakan dashboard SUMUHUN terbaru." },
    { status: 410, headers: { "Cache-Control": "no-store" } });
}
