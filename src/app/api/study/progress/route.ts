import { guardWrite } from "@/lib/security/request";
// src/app/api/study/progress/route.ts
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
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
  try {
    const sessionUserId = await getSessionUserId();
    if (!sessionUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const xpPoints = Math.max(
      0,
      Math.floor(Number(body.xpPoints ?? 0) || 0)
    );
    const solvedQuestionIds = Array.isArray(body.solvedQuestionIds)
      ? body.solvedQuestionIds.map((x: unknown) => String(x)).slice(-300)
      : [];
    const materials = Array.isArray(body.materials)
      ? body.materials.slice(0, 30)
      : [];
    const modules = Array.isArray(body.modules)
      ? body.modules.slice(0, 50)
      : [];
    const avatarUrl =
      typeof body.avatarUrl === "string" && body.avatarUrl.length <= 2_000_000
        ? body.avatarUrl
        : null;

    const saved = await db.studyProgress.upsert({
      where: { userId: sessionUserId },
      create: {
        userId: sessionUserId,
        xpPoints,
        solvedQuestionIds: solvedQuestionIds as Prisma.InputJsonValue,
        materialsJson: materials as Prisma.InputJsonValue,
        modulesJson: modules as Prisma.InputJsonValue,
        avatarUrl,
      },
      update: {
        xpPoints,
        solvedQuestionIds: solvedQuestionIds as Prisma.InputJsonValue,
        materialsJson: materials as Prisma.InputJsonValue,
        modulesJson: modules as Prisma.InputJsonValue,
        avatarUrl,
      },
    });

    return NextResponse.json({
      xpPoints: saved.xpPoints,
      solvedQuestionIds: saved.solvedQuestionIds,
      materials: saved.materialsJson,
      modules: saved.modulesJson,
      avatarUrl: saved.avatarUrl,
    });
  } catch (err) {
    console.error("PUT /api/study/progress error:", err);
    return NextResponse.json(
      {
        error:
          "Gagal menyimpan progres ke database. Pastikan tabel StudyProgress sudah di-push (npx prisma db push).",
      },
      { status: 503 }
    );
  }
}
