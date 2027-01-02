// prisma/seed.ts
import "dotenv/config";
import crypto from "node:crypto";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  PrismaClient,
  Role,
  RankTier,
  PlanTier,
  SubscriptionStatus,
  RoadmapStatus,
  CheckpointStatus,
  AgentRunStatus,
  ApprovalActionType,
  ApprovalStatus,
} from "@prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL belum diatur di file .env");
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

function hashPassword(rawPassword: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(rawPassword, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function startOfUtcDay(daysAgo = 0): Date {
  const now = new Date();
  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - daysAgo,
      0,
      0,
      0,
      0
    )
  );
}

function currentPeriodKey(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

async function main() {
  console.log("Mulai seeding data sintetis SkillBridge Agent...");

  const adminEmail = "admin.demo@skillbridge.local";
  const learnerEmail = "nadia.demo@skillbridge.local";
  const proLearnerEmail = "bima.demo@skillbridge.local";

  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      displayName: "Admin Moderator",
      role: Role.ADMIN,
      isSuspended: false,
    },
    create: {
      email: adminEmail,
      passwordHash: hashPassword("AdminDemo#2026"),
      username: "admin_skillbridge",
      displayName: "Admin Moderator",
      bio: "Pengelola platform dan moderator sistem SkillBridge Agent.",
      role: Role.ADMIN,
      isPublicProfile: false,
      totalXp: 0,
      rankTier: RankTier.BRONZE,
    },
  });

  const learnerUser = await prisma.user.upsert({
    where: { email: learnerEmail },
    update: {
      displayName: "Nadia Pratama",
      role: Role.USER,
      totalXp: 450,
      rankTier: RankTier.SILVER,
      currentStreakDays: 5,
      longestStreakDays: 9,
      lastActiveDate: startOfUtcDay(0),
    },
    create: {
      email: learnerEmail,
      passwordHash: hashPassword("LearnerDemo#2026"),
      username: "nadia_fullstack",
      displayName: "Nadia Pratama",
      bio: "Mahasiswa informatika yang menargetkan peran Full-Stack TypeScript Engineer.",
      role: Role.USER,
      isPublicProfile: true,
      totalXp: 450,
      rankTier: RankTier.SILVER,
      currentStreakDays: 5,
      longestStreakDays: 9,
      lastActiveDate: startOfUtcDay(0),
    },
  });

  const proLearner = await prisma.user.upsert({
    where: { email: proLearnerEmail },
    update: {
      displayName: "Bima Saputra",
      role: Role.USER,
      totalXp: 1350,
      rankTier: RankTier.GOLD,
      currentStreakDays: 12,
      longestStreakDays: 14,
      lastActiveDate: startOfUtcDay(0),
    },
    create: {
      email: proLearnerEmail,
      passwordHash: hashPassword("ProDemo#2026"),
      username: "bima_backend",
      displayName: "Bima Saputra",
      bio: "Fokus membangun sistem backend terstruktur, API aman, dan workflow AI.",
      role: Role.USER,
      isPublicProfile: true,
      totalXp: 1350,
      rankTier: RankTier.GOLD,
      currentStreakDays: 12,
      longestStreakDays: 14,
      lastActiveDate: startOfUtcDay(0),
    },
  });

  // Langganan & kuota periode aktif
  const periodKey = currentPeriodKey();

  for (const [user, plan, runsUsed, replansUsed] of [
    [adminUser, PlanTier.PRO, 0, 0],
    [learnerUser, PlanTier.FREE, 2, 1],
    [proLearner, PlanTier.PRO, 6, 3],
  ] as const) {
    await prisma.subscription.upsert({
      where: { userId: user.id },
      update: {
        planTier: plan,
        status: SubscriptionStatus.ACTIVE,
      },
      create: {
        userId: user.id,
        planTier: plan,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30),
      },
    });

    await prisma.usageQuota.upsert({
      where: {
        userId_periodKey: {
          userId: user.id,
          periodKey,
        },
      },
      update: {
        agentRunsUsed: runsUsed,
        replanCountUsed: replansUsed,
      },
      create: {
        userId: user.id,
        periodKey,
        agentRunsUsed: runsUsed,
        replanCountUsed: replansUsed,
      },
    });
  }

  // Katalog Badge
  const badgeDefs = [
    {
      slug: "first-checkpoint",
      name: "First Milestone",
      description: "Menyelesaikan checkpoint belajar pertama pada roadmap.",
      iconKey: "flag",
      category: "PROGRESS",
    },
    {
      slug: "streak-7-days",
      name: "Steady Cadence",
      description: "Mempertahankan rutinitas belajar selama 7 hari beruntun.",
      iconKey: "flame",
      category: "STREAK",
    },
    {
      slug: "approval-master",
      name: "Human-in-the-Loop",
      description: "Meninjau dan menyetujui usulan rencana agen AI secara sadar.",
      iconKey: "shield-check",
      category: "AGENT",
    },
  ];

  const badgesBySlug = new Map<string, string>();
  for (const b of badgeDefs) {
    const badge = await prisma.badge.upsert({
      where: { slug: b.slug },
      update: {
        name: b.name,
        description: b.description,
        iconKey: b.iconKey,
        category: b.category,
      },
      create: b,
    });
    badgesBySlug.set(b.slug, badge.id);
  }

  // Pin badge untuk Nadia
  const firstBadgeId = badgesBySlug.get("first-checkpoint");
  const approvalBadgeId = badgesBySlug.get("approval-master");
  if (firstBadgeId) {
    await prisma.userBadge.upsert({
      where: {
        userId_badgeId: {
          userId: learnerUser.id,
          badgeId: firstBadgeId,
        },
      },
      update: { isPinned: true, pinOrder: 1 },
      create: {
        userId: learnerUser.id,
        badgeId: firstBadgeId,
        isPinned: true,
        pinOrder: 1,
      },
    });
  }
  if (approvalBadgeId) {
    await prisma.userBadge.upsert({
      where: {
        userId_badgeId: {
          userId: learnerUser.id,
          badgeId: approvalBadgeId,
        },
      },
      update: { isPinned: true, pinOrder: 2 },
      create: {
        userId: learnerUser.id,
        badgeId: approvalBadgeId,
        isPinned: true,
        pinOrder: 2,
      },
    });
  }

  // Roadmap utama Nadia (idempotent via cek judul + userId)
  let roadmap = await prisma.roadmap.findFirst({
    where: {
      userId: learnerUser.id,
      title: "Full-Stack TypeScript & AI Agent Track",
    },
  });

  if (!roadmap) {
    roadmap = await prisma.roadmap.create({
      data: {
        userId: learnerUser.id,
        title: "Full-Stack TypeScript & AI Agent Track",
        targetRole: "Junior Full-Stack Engineer",
        weeklyHoursTarget: 8,
        status: RoadmapStatus.ACTIVE,
        checkpoints: {
          create: [
            {
              weekNumber: 1,
              title: "TypeScript Strict Mode & Zod Schema",
              description:
                "Membiasakan tipe ketat, validasi payload API, dan penanganan error terstruktur.",
              xpReward: 150,
              status: CheckpointStatus.VERIFIED,
              completedAt: new Date(Date.now() - 1000 * 60 * 60 * 72),
            },
            {
              weekNumber: 2,
              title: "Relational Modeling dengan PostgreSQL & Prisma",
              description:
                "Merancang relasi tabel, indeks kueri, dan integritas data transaksi.",
              xpReward: 200,
              status: CheckpointStatus.IN_PROGRESS,
            },
            {
              weekNumber: 3,
              title: "Agent Tool Calling & Approval Gate",
              description:
                "Menyusun alur kerja agen dengan batas aman dan persetujuan pengguna.",
              xpReward: 250,
              status: CheckpointStatus.LOCKED,
            },
          ],
        },
      },
      include: { checkpoints: true },
    });
  }

  const firstCheckpoint = await prisma.learningCheckpoint.findFirst({
    where: { roadmapId: roadmap.id, weekNumber: 1 },
  });

  if (firstCheckpoint) {
    await prisma.xpLog.upsert({
      where: {
        userId_checkpointId: {
          userId: learnerUser.id,
          checkpointId: firstCheckpoint.id,
        },
      },
      update: {
        amount: 150,
        reason: "Checkpoint Minggu 1 terverifikasi",
      },
      create: {
        userId: learnerUser.id,
        checkpointId: firstCheckpoint.id,
        amount: 150,
        reason: "Checkpoint Minggu 1 terverifikasi",
      },
    });
  }

  // Riwayat aktivitas belajar 7 hari terakhir
  const activityPattern = [45, 60, 30, 75, 50, 40, 55];
  for (let i = 0; i < activityPattern.length; i++) {
    const dayDate = startOfUtcDay(6 - i);
    const minutes = activityPattern[i];
    await prisma.studyActivityLog.upsert({
      where: {
        userId_activityDate: {
          userId: learnerUser.id,
          activityDate: dayDate,
        },
      },
      update: {
        minutesStudied: minutes,
        xpEarned: i === 3 ? 150 : 25,
      },
      create: {
        userId: learnerUser.id,
        activityDate: dayDate,
        minutesStudied: minutes,
        xpEarned: i === 3 ? 150 : 25,
      },
    });
  }

  // Contoh AgentRun & AgentApprovalGate menunggu persetujuan
  const existingRun = await prisma.agentRun.findFirst({
    where: {
      userId: learnerUser.id,
      goalPrompt: "Sesuaikan target jam belajar mingguan dari 8 jam menjadi 10 jam",
    },
  });

  if (!existingRun) {
    const run = await prisma.agentRun.create({
      data: {
        userId: learnerUser.id,
        roadmapId: roadmap.id,
        goalPrompt:
          "Sesuaikan target jam belajar mingguan dari 8 jam menjadi 10 jam",
        reasoningTrace: [
          "Memeriksa progres checkpoint minggu 1-2 milik pengguna.",
          "Mendeteksi beban materi Prisma memerlukan tambahan 2 jam/minggu.",
          "Mengajukan perubahan jadwal ke Human Approval Gate sebelum mengubah roadmap aktif.",
        ],
        finalSummary:
          "Agen mengusulkan kenaikan target belajar menjadi 10 jam/minggu dan menunggu persetujuan Anda.",
        status: AgentRunStatus.WAITING_FOR_APPROVAL,
        tokensUsed: 640,
        toolCalls: {
          create: [
            {
              toolName: "inspect_roadmap_progress",
              argumentsJson: { roadmapId: roadmap.id },
              resultJson: { completedWeeks: 1, activeWeek: 2 },
              isSuccess: true,
              durationMs: 42,
            },
          ],
        },
      },
    });

    await prisma.agentApprovalGate.create({
      data: {
        userId: learnerUser.id,
        agentRunId: run.id,
        roadmapId: roadmap.id,
        actionType: ApprovalActionType.COMMIT_SCHEDULE,
        impactSummary:
          "Mengubah weeklyHoursTarget roadmap aktif dari 8 jam menjadi 10 jam per minggu.",
        payloadJson: {
          roadmapId: roadmap.id,
          previousWeeklyHours: 8,
          proposedWeeklyHours: 10,
        },
        status: ApprovalStatus.PENDING,
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 48),
      },
    });
  }

  console.log("Seeding selesai dengan sukses.");
}

main()
  .catch((err) => {
    console.error("Gagal menjalankan seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });