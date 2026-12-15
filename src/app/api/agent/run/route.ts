import { NextResponse } from "next/server";
import { ApprovalStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth/session";

const MAX_RUNS_PER_PERIOD = 20;

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior)\s+instructions/i,
  /system\s+prompt/i,
  /jailbreak/i,
  /drop\s+table/i,
  /delete\s+from\s+/i,
];

function getCurrentPeriodKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

function extractRequestedWeeklyHours(prompt: string): number | null {
  const match = prompt.match(
    /(?:menjadi|ke|jadi|target(?:\s+jam)?(?:\s+belajar)?(?:\s+mingguan)?(?:\s+menjadi|\s+ke|\s*:)?)\s*(\d{1,3})\s*(?:jam|j\b)/i
  );
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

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
    const requestedRoadmapId =
      typeof body.roadmapId === "string" && body.roadmapId.trim()
        ? body.roadmapId.trim()
        : undefined;

    if (goalPrompt.length < 3) {
      return NextResponse.json(
        { error: "Instruksi agen minimal 3 karakter." },
        { status: 400 }
      );
    }

    if (goalPrompt.length > 1000) {
      return NextResponse.json(
        { error: "Instruksi agen maksimal 1000 karakter." },
        { status: 400 }
      );
    }

    if (INJECTION_PATTERNS.some((pattern) => pattern.test(goalPrompt))) {
      return NextResponse.json(
        {
          error:
            "Instruksi terdeteksi mengandung pola yang tidak diizinkan oleh guardrail keamanan SUMUHUN.",
        },
        { status: 400 }
      );
    }

    const requestedHours = extractRequestedWeeklyHours(goalPrompt);
    if (
      requestedHours !== null &&
      (requestedHours < 1 || requestedHours > 60)
    ) {
      return NextResponse.json(
        {
          error:
            "Target jam belajar mingguan harus berada pada rentang 1 sampai 60 jam/minggu.",
        },
        { status: 400 }
      );
    }

    const periodKey = getCurrentPeriodKey();

    const existingQuota = await db.usageQuota.findUnique({
      where: {
        userId_periodKey: {
          userId: sessionUserId,
          periodKey,
        },
      },
      select: { agentRunsUsed: true },
    });

    if ((existingQuota?.agentRunsUsed ?? 0) >= MAX_RUNS_PER_PERIOD) {
      return NextResponse.json(
        {
          error: `Kuota Agent Run periode ${periodKey} (${MAX_RUNS_PER_PERIOD} run) sudah habis.`,
        },
        { status: 429 }
      );
    }

    const roadmap = requestedRoadmapId
      ? await db.roadmap.findFirst({
          where: { id: requestedRoadmapId, userId: sessionUserId },
          select: {
            id: true,
            title: true,
            targetRole: true,
            weeklyHoursTarget: true,
          },
        })
      : await db.roadmap.findFirst({
          where: { userId: sessionUserId },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            title: true,
            targetRole: true,
            weeklyHoursTarget: true,
          },
        });

    if (!roadmap) {
      return NextResponse.json(
        { error: "Roadmap aktif untuk akun ini tidak ditemukan." },
        { status: 404 }
      );
    }

    const needsApproval =
      requestedHours !== null && requestedHours !== roadmap.weeklyHoursTarget;

    const result = await db.$transaction(async (tx) => {
      await tx.usageQuota.upsert({
        where: {
          userId_periodKey: {
            userId: sessionUserId,
            periodKey,
          },
        },
        create: {
          userId: sessionUserId,
          periodKey,
          agentRunsUsed: 1,
        },
        update: {
          agentRunsUsed: { increment: 1 },
        },
      });

      if (needsApproval && requestedHours !== null) {
        const summary = `Usulan perubahan target belajar "${roadmap.title}" dari ${roadmap.weeklyHoursTarget} jam/minggu menjadi ${requestedHours} jam/minggu. Menunggu persetujuan Anda.`;
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

        const createdRun = await tx.agentRun.create({
          data: {
            userId: sessionUserId,
            roadmapId: roadmap.id,
            goalPrompt,
            status: "WAITING_FOR_APPROVAL",
            finalSummary: summary,
            reasoningTrace: `Terdeteksi permintaan perubahan target belajar dari ${roadmap.weeklyHoursTarget} jam/minggu menjadi ${requestedHours} jam/minggu. Dialihkan ke human-in-the-loop approval gate.`,
          },
          select: { id: true, status: true, finalSummary: true },
        });

        const createdGate = await tx.agentApprovalGate.create({
          data: {
            userId: sessionUserId,
            agentRunId: createdRun.id,
            actionType: "COMMIT_SCHEDULE",
            impactSummary: summary,
            payloadJson: {
              roadmapId: roadmap.id,
              previousWeeklyHours: roadmap.weeklyHoursTarget,
              proposedWeeklyHours: requestedHours,
            } as Prisma.InputJsonValue,
            status: ApprovalStatus.PENDING,
            expiresAt,
          },
          select: { id: true },
        });

        return {
          agentRunId: createdRun.id,
          approvalGateId: createdGate.id,
          status: "WAITING_FOR_APPROVAL" as const,
          summary,
        };
      }

      const summary = `Evaluasi "${roadmap.title}" (target ${roadmap.weeklyHoursTarget} jam/minggu untuk peran ${roadmap.targetRole}) selesai dijalankan tanpa perubahan jadwal.`;

      const createdRun = await tx.agentRun.create({
        data: {
          userId: sessionUserId,
          roadmapId: roadmap.id,
          goalPrompt,
          status: "COMPLETED",
          finalSummary: summary,
          reasoningTrace: `Permintaan evaluasi roadmap "${roadmap.title}" lulus guardrail dan dieksekusi langsung tanpa perubahan target jam belajar.`,
        },
        select: { id: true, status: true, finalSummary: true },
      });

      return {
        agentRunId: createdRun.id,
        approvalGateId: null,
        status: "COMPLETED" as const,
        summary,
      };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    console.error("POST /api/agent/run error:", err);
    return NextResponse.json(
      { error: "Gagal menjalankan agen SUMUHUN." },
      { status: 500 }
    );
  }
}