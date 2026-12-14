// src/app/api/agent/approvals/[id]/decision/route.ts
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth/session";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUserId = await getSessionUserId();
    if (!sessionUserId) {
      return NextResponse.json(
        { error: "Sesi login tidak ditemukan. Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }

    const { id: gateId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const decision =
      body.decision === "APPROVED" || body.decision === "REJECTED"
        ? body.decision
        : null;

    if (!gateId || !decision) {
      return NextResponse.json(
        {
          error:
            "Parameter id gate dan decision (APPROVED/REJECTED) wajib valid.",
        },
        { status: 400 }
      );
    }

    const gate = await db.agentApprovalGate.findFirst({
      where: { id: gateId, userId: sessionUserId },
      select: { id: true, userId: true, status: true },
    });

    if (!gate) {
      return NextResponse.json(
        { error: "Approval gate tidak ditemukan atau bukan milik akun ini." },
        { status: 404 }
      );
    }

    // Lanjutkan transaksi update gate & roadmap milik `sessionUserId`
    return NextResponse.json({
      id: gate.id,
      decision,
      userId: sessionUserId,
    });
  } catch (err) {
    console.error("POST /api/agent/approvals/[id]/decision error:", err);
    return NextResponse.json(
      { error: "Gagal memproses keputusan persetujuan." },
      { status: 500 }
    );
  }
}