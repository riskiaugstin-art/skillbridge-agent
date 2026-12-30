import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { setSessionCookie } from "./session";

type GoogleProfile = { sub: string; email: string; name?: string; hd?: string };

export async function completeLogin(
  userId: string,
  source: "Google" | "Email",
  request: Request,
) {
  const agent = request.headers.get("user-agent") ?? "";
  const device = /Android/i.test(agent)
    ? "Android"
    : /iPhone|iPad/i.test(agent)
      ? "iOS"
      : /Windows/.test(agent)
        ? "Windows"
        : /Macintosh/.test(agent)
          ? "Mac"
          : "browser";
  await db.campusNotice.create({
    data: { userId, kind: "LOGIN", detail: source + " · " + device },
  });
  await setSessionCookie(userId);
}

// Only call with a verified Google ID token. sub remains stable across address changes.
export async function googleAccount(profile: GoogleProfile, confirmed = false) {
  const { sub, hd } = profile,
    email = profile.email.trim().toLowerCase();
  return db.$transaction(async (tx) => {
    const linked = await tx.user.findUnique({
      where: { googleId: sub },
      select: { id: true, isSuspended: true },
    });
    if (linked) return linked.isSuspended ? null : linked.id;
    if (!confirmed && !email.endsWith("@gmail.com") && !hd) return "otp";
    const existing = await tx.user.findUnique({
      where: { email },
      select: {
        id: true,
        isSuspended: true,
        googleId: true,
        emailVerifiedAt: true,
      },
    });
    if (existing) {
      if (existing.isSuspended || existing.googleId) return null;
      const saved = await tx.user.updateMany({
        where: { id: existing.id, googleId: null, isSuspended: false },
        data: {
          googleId: sub,
          emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
          ...(!existing.emailVerifiedAt ? { passwordHash: null } : {}),
          emailVerificationCodeHash: null,
          emailVerificationExpiresAt: null,
          passwordResetCodeHash: null,
          passwordResetExpiresAt: null,
        },
      });
      return saved.count === 1 ? existing.id : null;
    }
    const user = await tx.user.create({
      data: {
        googleId: sub,
        email,
        emailVerifiedAt: new Date(),
        username: "s_" + randomUUID().replaceAll("-", "").slice(0, 16),
        displayName: profile.name?.trim().slice(0, 80) || "Pelajar",
        roadmaps: {
          create: {
            title: "Rencana belajar",
            targetRole: "Belajar mandiri",
            weeklyHoursTarget: 3,
          },
        },
      },
      select: { id: true },
    });
    return user.id;
  });
}
