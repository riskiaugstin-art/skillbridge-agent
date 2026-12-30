import "server-only";
import { db } from "@/lib/db";

export async function agentSnapshot(userId: string) {
  const periodKey = new Date().toISOString().slice(0, 7);
  const [roadmap, quota, pending, recent, legacy] = await Promise.all([
    db.roadmap.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        targetRole: true,
        weeklyHoursTarget: true,
      },
    }),
    db.usageQuota.findUnique({
      where: { userId_periodKey: { userId, periodKey } },
      select: { agentRunsUsed: true },
    }),
    db.agentApprovalGate.findMany({
      where: { userId, status: "PENDING", expiresAt:{gt:new Date()} },
      orderBy: { createdAt: "desc" },
      select: { id: true, impactSummary: true, agentRun:{select:{toolCalls:{select:{toolName:true},orderBy:{createdAt:"asc"}}}} },
    }),
    db.agentRun.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        goalPrompt: true,
        finalSummary: true,
        status: true,
        createdAt: true,
      },
    }),
    db.studyProgress.findUnique({
      where: { userId },
      select: { avatarUrl: true },
    }),
  ]);
  return {
    roadmap,
    used: quota?.agentRunsUsed ?? 0,
    limit: 20,
    periodKey,
    pending,
    legacyAvatar: legacy?.avatarUrl ?? null,
    recent: recent.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}
