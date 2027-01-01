
// src/lib/agent/orchestrator.ts
import { GoogleGenAI, Type, type FunctionDeclaration } from "@google/genai";
import {
  AgentRunStatus,
  ApprovalActionType,
  ApprovalStatus,
} from "@prisma/client";
import { db } from "@/lib/db";
import {
  AgentGoalInputSchema,
  isHighImpactAction,
  validatePromptGuardrails,
  validateWeeklyHoursTarget,
} from "./guardrails";

const proposeWeeklyHoursTool: FunctionDeclaration = {
  name: "propose_weekly_hours_update",
  description:
    "Mengusulkan perubahan target jam belajar mingguan pada roadmap aktif pengguna. Memerlukan persetujuan manusia sebelum diterapkan.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      proposedWeeklyHours: {
        type: Type.NUMBER,
        description: "Target jam belajar per minggu baru (1-60).",
      },
      rationale: {
        type: Type.STRING,
        description: "Alasan singkat penyesuaian jam belajar berdasarkan progres.",
      },
    },
    required: ["proposedWeeklyHours", "rationale"],
  },
};

function currentPeriodKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function runSkillBridgeOrchestrator(rawInput: unknown) {
  const parsed = AgentGoalInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error("Input orkestrator tidak valid.");
  }

  const { userId, roadmapId, goalPrompt } = parsed.data;
  const guard = validatePromptGuardrails(goalPrompt);
  if (!guard.ok) {
    throw new Error(guard.reason ?? "Ditolak oleh guardrails.");
  }

  const periodKey = currentPeriodKey();
  const quota = await db.usageQuota.findUnique({
    where: { userId_periodKey: { userId, periodKey } },
  });
  if (quota && quota.agentRunsUsed >= 20) {
    throw new Error("Kuota agent runs untuk periode ini sudah habis.");
  }

  const roadmap = roadmapId
    ? await db.roadmap.findFirst({
        where: { id: roadmapId, userId },
        include: { checkpoints: { orderBy: { weekNumber: "asc" } } },
      })
    : await db.roadmap.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" },
        include: { checkpoints: { orderBy: { weekNumber: "asc" } } },
      });

  if (!roadmap) {
    throw new Error("Roadmap pengguna tidak ditemukan.");
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY belum diatur di file .env.");
  }

  const {reserveAI}=await import("../security/ai-budget");
  if(!reserveAI(userId))throw Error("Kuota AI tidak tersedia.");
  const ai = new GoogleGenAI({ apiKey });
  const startedAt = Date.now();

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Tujuan pengguna: "${guard.sanitizedPrompt}".
Roadmap saat ini: "${roadmap.title}" (target peran: ${roadmap.targetRole}, jam/minggu saat ini: ${roadmap.weeklyHoursTarget}).
Jumlah checkpoint: ${roadmap.checkpoints.length}.
Jika tujuan meminta mengubah target jam belajar mingguan, panggil tool propose_weekly_hours_update.`,
          },
        ],
      },
    ],
    config: {
      systemInstruction:
        "Kamu adalah SkillBridge Agent orchestrator. Jawab ringkas dalam bahasa Indonesia dan gunakan tool saat mengusulkan perubahan jadwal belajar.",
      tools: [{ functionDeclarations: [proposeWeeklyHoursTool] }],
    },
  });

  const functionCalls = response.functionCalls ?? [];
  const toolCallRecord = functionCalls.find(
    (fc) => fc.name === "propose_weekly_hours_update"
  );

  let approvalGateId: string | null = null;
  let nextStatus: AgentRunStatus = AgentRunStatus.COMPLETED;
  let finalSummary =
    response.text?.trim() || "Rencana belajar berhasil dievaluasi.";

  const toolCallsCreate = toolCallRecord
    ? [
        {
          toolName: toolCallRecord.name ?? "propose_weekly_hours_update",
          argumentsJson: (toolCallRecord.args ?? {}) as Record<
            string,
            string | number | boolean
          >,
          resultJson: { queuedForApproval: true },
          isSuccess: true,
          durationMs: Date.now() - startedAt,
        },
      ]
    : [];

  if (toolCallRecord) {
    const args = (toolCallRecord.args ?? {}) as {
      proposedWeeklyHours?: number;
      rationale?: string;
    };
    const proposedHours = Number(args.proposedWeeklyHours);
    const hoursCheck = validateWeeklyHoursTarget(proposedHours);
    if (!hoursCheck.ok) {
      throw new Error(hoursCheck.reason ?? "Target jam tidak valid.");
    }

    const actionType = ApprovalActionType.COMMIT_SCHEDULE;
    const needsGate = isHighImpactAction(actionType);
    nextStatus = needsGate
      ? AgentRunStatus.WAITING_FOR_APPROVAL
      : AgentRunStatus.COMPLETED;

    const run = await db.agentRun.create({
      data: {
        userId,
        roadmapId: roadmap.id,
        goalPrompt: guard.sanitizedPrompt,
        reasoningTrace: [
          `Memeriksa roadmap "${roadmap.title}" (${roadmap.weeklyHoursTarget} jam/minggu).`,
          `Menerima usulan perubahan menjadi ${proposedHours} jam/minggu (${args.rationale ?? "penyesuaian beban belajar"}).`,
          "Menahan penerapan langsung hingga disetujui di Human Approval Gate.",
        ],
        finalSummary: `Usulan target belajar ${proposedHours} jam/minggu menunggu persetujuan Anda.`,
        status: nextStatus,
        tokensUsed: response.usageMetadata?.totalTokenCount ?? 0,
        toolCalls: { create: toolCallsCreate },
      },
    });

    if (needsGate) {
      const gate = await db.agentApprovalGate.create({
        data: {
          userId,
          agentRunId: run.id,
          roadmapId: roadmap.id,
          actionType,
          impactSummary: `Mengubah weeklyHoursTarget dari ${roadmap.weeklyHoursTarget} menjadi ${proposedHours} jam/minggu.`,
          payloadJson: {
            roadmapId: roadmap.id,
            previousWeeklyHours: roadmap.weeklyHoursTarget,
            proposedWeeklyHours: proposedHours,
          },
          status: ApprovalStatus.PENDING,
          expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 48),
        },
      });
      approvalGateId = gate.id;
      finalSummary = run.finalSummary ?? finalSummary;
    }

    await db.usageQuota.upsert({
      where: { userId_periodKey: { userId, periodKey } },
      update: { agentRunsUsed: { increment: 1 } },
      create: {
        userId,
        periodKey,
        agentRunsUsed: 1,
        replanCountUsed: 0,
      },
    });

    return {
      agentRunId: run.id,
      approvalGateId,
      status: nextStatus,
      summary: finalSummary,
    };
  }

  const run = await db.agentRun.create({
    data: {
      userId,
      roadmapId: roadmap.id,
      goalPrompt: guard.sanitizedPrompt,
      reasoningTrace: [
        `Memeriksa roadmap "${roadmap.title}" tanpa perubahan jadwal berisiko.`,
        "Menghasilkan ringkasan panduan belajar.",
      ],
      finalSummary,
      status: nextStatus,
      tokensUsed: response.usageMetadata?.totalTokenCount ?? 0,
    },
  });

  await db.usageQuota.upsert({
    where: { userId_periodKey: { userId, periodKey } },
    update: { agentRunsUsed: { increment: 1 } },
    create: {
      userId,
      periodKey,
      agentRunsUsed: 1,
      replanCountUsed: 0,
    },
  });

  return {
    agentRunId: run.id,
    approvalGateId: null,
    status: nextStatus,
    summary: finalSummary,
  };
}

export async function resolveApprovalGate(params: {
  approvalGateId: string;
  userId: string;
  decision: "APPROVED" | "REJECTED";
}) {
  const gate = await db.agentApprovalGate.findFirst({
    where: { id: params.approvalGateId, userId: params.userId },
  });

  if (!gate) {
    throw new Error("Approval gate tidak ditemukan.");
  }
  if (gate.status !== ApprovalStatus.PENDING) {
    throw new Error("Approval gate sudah diproses sebelumnya.");
  }

  if (params.decision === "REJECTED") {
    await db.$transaction([
      db.agentApprovalGate.update({
        where: { id: gate.id },
        data: { status: ApprovalStatus.REJECTED, resolvedAt: new Date() },
      }),
      db.agentRun.update({
        where: { id: gate.agentRunId },
        data: {
          status: AgentRunStatus.CANCELED,
          finalSummary: "Usulan perubahan ditolak oleh pengguna.",
        },
      }),
    ]);
    return { status: ApprovalStatus.REJECTED };
  }

  const payload = (gate.payloadJson ?? {}) as {
    roadmapId?: string;
    proposedWeeklyHours?: number;
  };
  const targetRoadmapId = payload.roadmapId ?? gate.roadmapId;
  const proposedHours = Number(payload.proposedWeeklyHours);
  const check = validateWeeklyHoursTarget(proposedHours);
  if (!targetRoadmapId || !check.ok) {
    throw new Error("Payload persetujuan tidak valid.");
  }

  await db.$transaction([
    db.roadmap.update({
      where: { id: targetRoadmapId },
      data: { weeklyHoursTarget: proposedHours },
    }),
    db.agentApprovalGate.update({
      where: { id: gate.id },
      data: { status: ApprovalStatus.APPROVED, resolvedAt: new Date() },
    }),
    db.agentRun.update({
      where: { id: gate.agentRunId },
      data: {
        status: AgentRunStatus.COMPLETED,
        finalSummary: `Target jam belajar diperbarui menjadi ${proposedHours} jam/minggu setelah disetujui.`,
      },
    }),
  ]);

  return { status: ApprovalStatus.APPROVED, weeklyHoursTarget: proposedHours };
}
