// src/app/dashboard/page.tsx
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ApprovalStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth/session";
import {
  SumuhunDashboard,
  type PendingGateItem,
  type RecentRunItem,
} from "@/components/agent/SumuhunDashboard";

function getCurrentPeriodKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

async function DashboardDataLoader() {
  await connection();

  const sessionUserId = await getSessionUserId();
  if (!sessionUserId) {
    redirect("/auth?mode=login");
  }

  const periodKey = getCurrentPeriodKey();

  const [user, roadmap, quota, pendingGatesRaw, recentRunsRaw] =
    await Promise.all([
      db.user.findUnique({
        where: { id: sessionUserId },
        select: { id: true, displayName: true, username: true, email: true },
      }),
      db.roadmap.findFirst({
        where: { userId: sessionUserId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          targetRole: true,
          weeklyHoursTarget: true,
        },
      }),
      db.usageQuota.findUnique({
        where: { userId_periodKey: { userId: sessionUserId, periodKey } },
        select: { agentRunsUsed: true },
      }),
      db.agentApprovalGate.findMany({
        where: { userId: sessionUserId, status: ApprovalStatus.PENDING },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          agentRunId: true,
          actionType: true,
          impactSummary: true,
          payloadJson: true,
          createdAt: true,
        },
      }),
      db.agentRun.findMany({
        where: { userId: sessionUserId },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          goalPrompt: true,
          status: true,
          finalSummary: true,
          createdAt: true,
        },
      }),
    ]);

  if (!user) {
    redirect("/auth?mode=login");
  }

  const initialPendingGates: PendingGateItem[] = pendingGatesRaw.map((g) => {
    const payload = (g.payloadJson ?? {}) as { proposedWeeklyHours?: number };
    return {
      id: g.id,
      agentRunId: g.agentRunId,
      actionType: g.actionType,
      impactSummary: g.impactSummary,
      proposedWeeklyHours:
        typeof payload.proposedWeeklyHours === "number"
          ? payload.proposedWeeklyHours
          : undefined,
      createdAt: g.createdAt.toISOString(),
    };
  });

  const initialRecentRuns: RecentRunItem[] = recentRunsRaw.map((r) => ({
    id: r.id,
    goalPrompt: r.goalPrompt,
    status: r.status,
    summary: r.finalSummary ?? "Eksekusi tercatat di database.",
    createdAt: r.createdAt.toISOString(),
  }));

  const resolvedName = user.displayName || user.username || "Pengguna SUMUHUN";

  return (
    <SumuhunDashboard
      userId={user.id}
      userName={resolvedName}
      userEmail={user.email}
      isLoggedIn={true}
      roadmapId={roadmap?.id}
      initialWeeklyHours={roadmap?.weeklyHoursTarget ?? 10}
      roadmapTitle={roadmap?.title ?? "Roadmap Belajar SUMUHUN"}
      targetRole={roadmap?.targetRole ?? "Full-Stack Developer"}
      initialRunsUsed={quota?.agentRunsUsed ?? 0}
      maxRunsPerPeriod={20}
      initialPendingGates={initialPendingGates}
      initialRecentRuns={initialRecentRuns}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm font-medium text-slate-600">
          Memuat dashboard SUMUHUN...
        </div>
      }
    >
      <DashboardDataLoader />
    </Suspense>
  );
}