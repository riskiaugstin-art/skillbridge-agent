import { focusPoints } from "./coach";
import "server-only";
import { db } from "@/lib/db";
import { day, splitPoints, type Result, type Question } from "./practice";
import { STUDY_DOCUMENTS_BUCKET } from "@/lib/storage/supabase";
import { agentSnapshot } from "./agent-snapshot";
export const documentScope = {
  storageBucket: STUDY_DOCUMENTS_BUCKET,
  deletedAt: null,
};
export async function library(userId: string, ids?: string[], light = false) {
  const docs = await db.studyDocument.findMany({
    where: { ...documentScope, userId, ...(ids ? { id: { in: ids } } : {}) },
    select: {
      id: true,
      fileName: true, isShared: true,
      processedAt: true, updatedAt:true,
      analyses: {
        where: { status: "COMPLETED", isWinner: true },
        take: 1,
        select: { id: true },
      },
      status: true,
      pages: {
        take: light ? 0 : undefined,
        select: { pageNumber: true, text: true },
        orderBy: { pageNumber: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  return docs.map(({ pages, analyses, processedAt, updatedAt,...d }) => ({
    ...d,
    delayed:d.status==="QUEUED"&&Date.now()-updatedAt.getTime()>86400000,
    hasAnalysis: analyses.length > 0,
    status:
      d.status === "QUEUED" || (d.status === "UPLOADED" && !processedAt)
        ? "PROCESSING"
        : d.status,
    points: splitPoints(pages),
  }));
}
export function result(a: {
  id: string;
  questions: unknown;
  answers: unknown;
  mixed: boolean;
  points: number;
}): Result {
  return {
    id: a.id,
    questions: a.questions as Question[],
    answers: a.answers as string[],
    mixed: a.mixed,
    points: a.points,
  };
}
export async function home(userId: string, light = false) {
  const today = day(),
    monday = new Date(today);
  monday.setUTCDate(today.getUTCDate() - ((today.getUTCDay() + 6) % 7));
  // During a rolling deploy, existing users can still read their modules before the new table lands.
  const [migration] = await db.$queryRaw<
    { ready: boolean }[]
  >`SELECT to_regclass('"StudyAttempt"') IS NOT NULL AS ready`;
  const [profile, lessons, logs, history, sessions, agent, saved] =
    await Promise.all([
      db.user.findUniqueOrThrow({
        where: { id: userId, isSuspended: false },
        select: {
          id: true,
          displayName: true,
          isPublicProfile: true,
          bio: true,
          avatarUrl: true,
          createdAt: true,
          totalXp: true,
          lastActiveDate: true,
          currentStreakDays: true,
        },
      }),
      library(userId, undefined, light),
      db.studyActivityLog.findMany({
        where: { userId, activityDate: { gte: monday } },
      }),
      migration.ready
        ? db.studyAttempt.findMany({
            take: 5,
            where: { userId, finishedAt: { not: null } },
            orderBy: { finishedAt: "desc" },
          })
        : [],
      migration.ready
        ? db.studyAttempt.findMany({
            where: {
              userId,
              finishedAt: { gte: new Date(monday.getTime() - 7 * 3600000) },
            },
            select: {
              finishedAt: true,
              points: true,
              mixed: true,
              answers: true,
            },
          })
        : [],
      agentSnapshot(userId),
      db.learningData.findMany({
        where: {
          userId,
          slot: { in: ["videos", monday.toISOString().slice(0, 10)] },
        },
        select: { slot: true, version: true, data: true },
      }),
    ]);
  const todays = sessions.filter(
    (s) => s.finishedAt && day(s.finishedAt).getTime() === today.getTime(),
  );
  const count = (list: typeof sessions) =>
    list.reduce(
      (n, s) => n + (Array.isArray(s.answers) ? s.answers.length : 0),
      0,
    );
  // Re-anchor attempts saved before the PDF reader removed metadata.
  const attempts=history.map(result);
  if(!light)for(const attempt of attempts)for(const q of attempt.questions){
    const points=lessons.find(l=>l.id===q.id)?.points;
    if(!points||!q.excerpt||points[q.point]?.text.includes(q.excerpt))continue;
    const index=points.findIndex(p=>p.text.includes(q.excerpt));
    if(index>=0){q.point=index;q.source=q.source.replace(/Poin \d+/,"Poin "+(index+1))}
  }
  const { legacyAvatar, ...planData } = agent;
  return {
    attemptsReady: migration.ready,
    agent: planData,
    activity: logs.map((l) => ({
      index: (l.activityDate.getUTCDay() + 6) % 7,
      xp: l.xpEarned,
    })),
    today: (today.getUTCDay() + 6) % 7,
    answered: count(todays),
    correct: todays.reduce((n, s) => n + s.points / (s.mixed ? 12 : 10), 0),
    weekAnswers: count(sessions),
    user: {
      id: profile.id,
      name: profile.displayName,
      isPublicProfile: profile.isPublicProfile,
      bio: profile.bio || "",
      avatar: profile.avatarUrl || legacyAvatar || "/maskot.svg",
      joined: profile.createdAt.toLocaleDateString("id-ID", {
        dateStyle: "long",
        timeZone: "Asia/Jakarta",
      }),
      xp: profile.totalXp,
      streak:
        profile.lastActiveDate &&
        today.getTime() - profile.lastActiveDate.getTime() <= 86400000
          ? profile.currentStreakDays
          : 0,
    },
    light,
    lessons,
    saved,
    recommendations: focusPoints(attempts).slice(0, 7),
    last: attempts[0]??null,
    daily: logs.some((l) => l.activityDate.getTime() === today.getTime()),
    weekly: logs.length,
    week: monday.toISOString().slice(0, 10),
    ai: Boolean(
      process.env.GEMINI_API_KEY ||
      process.env.GROQ_API_KEY ||
      process.env.OPENROUTER_API_KEY,
    ),
  };
}
export type Home = Awaited<ReturnType<typeof home>>;
