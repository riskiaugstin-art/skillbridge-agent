import { NextResponse } from "next/server";
import { ApprovalStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth/session";

function extractProposedHours(
  payloadJson: Prisma.JsonValue | null,
  impactSummary: string
): number | null {
  if (
    payloadJson &&
    typeof payloadJson === "object" &&
    !Array.isArray(payloadJson)
  ) {
    const raw = (payloadJson as Record<string, unknown>).proposedWeeklyHours;
    if (typeof raw === "number" && Number.isFinite(raw)) {
      return raw;
    }
  }

  const match = impactSummary.match(/menjadi\s+(\d{1,3})\s*jam/i);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed)) return parsed;
  }

  return null;
}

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
    if (!gateId || !gateId.trim()) {
      return NextResponse.json(
        { error: "ID persetujuan tidak valid." },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const decision =
      body.decision === "APPROVED" || body.decision === "REJECTED"
        ? body.decision
        : null;

    if (!decision) {
      return NextResponse.json(
        { error: "Keputusan harus berupa APPROVED atau REJECTED." },
        { status: 400 }
      );
    }

    const outcome = await db.$transaction(async (tx) => {
      const gate = await tx.agentApprovalGate.findFirst({
        where: {
          id: gateId.trim(),
          userId: sessionUserId,
        },
        select: {
          id: true,
          userId: true,
          agentRunId: true,
          status: true,
          impactSummary: true,
          payloadJson: true,
        },
      });

      if (!gate) {
        return { kind: "NOT_FOUND" as const };
      }

      if (gate.status !== ApprovalStatus.PENDING) {
        return {
          kind: "ALREADY_RESOLVED" as const,
          currentStatus: gate.status,
        };
      }

      const nextGateStatus =
        decision === "APPROVED"
          ? ApprovalStatus.APPROVED
          : ApprovalStatus.REJECTED;
      const nextRunStatus = decision === "APPROVED" ? "COMPLETED" : "CANCELED";

      await tx.agentApprovalGate.update({
        where: { id: gate.id },
        data: {
          status: nextGateStatus,
          resolvedAt: new Date(),
        },
      });

      await tx.agentRun.update({
        where: { id: gate.agentRunId },
        data: {
          status: nextRunStatus,
          finalSummary:
            decision === "APPROVED"
              ? `${gate.impactSummary} (Disetujui oleh pengguna).`
              : `${gate.impactSummary} (Ditolak oleh pengguna).`,
        },
      });

      let updatedWeeklyHours: number | undefined;

      if (decision === "APPROVED") {
        const proposedHours = extractProposedHours(
          gate.payloadJson,
          gate.impactSummary
        );

        const payloadObj =
          gate.payloadJson &&
          typeof gate.payloadJson === "object" &&
          !Array.isArray(gate.payloadJson)
            ? (gate.payloadJson as Record<string, unknown>)
            : null;
        const targetRoadmapId =
          payloadObj && typeof payloadObj.roadmapId === "string"
            ? payloadObj.roadmapId
            : undefined;

        const targetRoadmap = targetRoadmapId
          ? await tx.roadmap.findFirst({
              where: { id: targetRoadmapId, userId: sessionUserId },
              select: { id: true, weeklyHoursTarget: true },
            })
          : await tx.roadmap.findFirst({
              where: { userId: sessionUserId },
              orderBy: { createdAt: "desc" },
              select: { id: true, weeklyHoursTarget: true },
            });

        if (
          targetRoadmap &&
          typeof proposedHours === "number" &&
          proposedHours >= 1 &&
          proposedHours <= 60
        ) {
          const updatedRoadmap = await tx.roadmap.update({
            where: { id: targetRoadmap.id },
            data: { weeklyHoursTarget: proposedHours },
            select: { weeklyHoursTarget: true },
          });
          updatedWeeklyHours = updatedRoadmap.weeklyHoursTarget;
        } else if (targetRoadmap) {
          updatedWeeklyHours = targetRoadmap.weeklyHoursTarget;
        }
      }

      return {
        kind: "OK" as const,
        status: decision,
        weeklyHoursTarget: updatedWeeklyHours,
      };
    });

    if (outcome.kind === "NOT_FOUND") {
      return NextResponse.json(
        { error: "Permintaan persetujuan tidak ditemukan." },
        { status: 404 }
      );
    }

    if (outcome.kind === "ALREADY_RESOLVED") {
      return NextResponse.json(
        {
          error: `Permintaan persetujuan ini sudah diproses (${outcome.currentStatus}).`,
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        status: outcome.status,
        weeklyHoursTarget: outcome.weeklyHoursTarget,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("POST /api/agent/approvals/[id]/decision error:", err);
    return NextResponse.json(
      { error: "Gagal memproses keputusan persetujuan." },
      { status: 500 }
    );
  }
}