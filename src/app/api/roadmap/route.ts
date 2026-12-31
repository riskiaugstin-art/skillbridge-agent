import { guardWrite } from "@/lib/security/request";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth/session";

export async function PATCH(req: Request) {
  const blocked = guardWrite(req, "json");
  if (blocked) return blocked;
  try {
    const sessionUserId = await getSessionUserId(true);
    if (!sessionUserId) {
      return NextResponse.json(
        { error: "Sesi login tidak ditemukan. Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const title = String(body.title ?? "").trim();
    const targetRole = String(body.targetRole ?? "").trim();
    const requestedRoadmapId =
      typeof body.roadmapId === "string" && body.roadmapId.trim()
        ? body.roadmapId.trim()
        : undefined;

    if (title.length < 3) {
      return NextResponse.json(
        { error: "Judul roadmap minimal 3 karakter." },
        { status: 400 }
      );
    }

    if (title.length > 120) {
      return NextResponse.json(
        { error: "Judul roadmap maksimal 120 karakter." },
        { status: 400 }
      );
    }

    if (targetRole.length < 2) {
      return NextResponse.json(
        { error: "Peran target minimal 2 karakter." },
        { status: 400 }
      );
    }

    if (targetRole.length > 100) {
      return NextResponse.json(
        { error: "Peran target maksimal 100 karakter." },
        { status: 400 }
      );
    }

    const targetRoadmap = requestedRoadmapId
      ? await db.roadmap.findFirst({
          where: { id: requestedRoadmapId, userId: sessionUserId },
          select: { id: true },
        })
      : await db.roadmap.findFirst({
          where: { userId: sessionUserId },
          orderBy: { createdAt: "desc" },
          select: { id: true },
        });

    if (!targetRoadmap) {
      return NextResponse.json(
        { error: "Roadmap aktif untuk akun ini tidak ditemukan." },
        { status: 404 }
      );
    }

    const updated = await db.roadmap.update({
      where: { id: targetRoadmap.id },
      data: {
        title,
        targetRole,
      },
      select: {
        id: true,
        title: true,
        targetRole: true,
        weeklyHoursTarget: true,
      },
    });

    return NextResponse.json({
      roadmapId: updated.id,
      title: updated.title,
      targetRole: updated.targetRole,
      weeklyHoursTarget: updated.weeklyHoursTarget,
    });
  } catch (err) {
    console.error("PATCH /api/roadmap error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui roadmap aktif." },
      { status: 500 }
    );
  }
}