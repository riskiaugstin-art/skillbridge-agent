// src/app/api/agent/run/route.ts
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
// import { runSumuhunOrchestrator } from "@/lib/agent/orchestrator";

export async function POST(req: Request) {
  try {
    const sessionUserId = await getSessionUserId();
    if (!sessionUserId) {
      return NextResponse.json(
        { error: "Sesi login tidak ditemukan. Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const goalPrompt = String(body.goalPrompt ?? "").trim();
    const roadmapId =
      typeof body.roadmapId === "string" && body.roadmapId.trim()
        ? body.roadmapId.trim()
        : undefined;

    if (goalPrompt.length < 3) {
      return NextResponse.json(
        { error: "Instruksi agen minimal 3 karakter." },
        { status: 400 }
      );
    }

    // Gunakan `sessionUserId` sebagai pemilik run, kuota, dan roadmap
    // const result = await runSumuhunOrchestrator({
    //   userId: sessionUserId,
    //   roadmapId,
    //   goalPrompt,
    // });
    // return NextResponse.json(result);

    return NextResponse.json({
      userId: sessionUserId,
      roadmapId,
      goalPrompt,
    });
  } catch (err) {
    console.error("POST /api/agent/run error:", err);
    return NextResponse.json(
      { error: "Gagal menjalankan agen." },
      { status: 500 }
    );
  }
}