// src/lib/auth/rbac.ts
import { adminVerified } from "../security/admin";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";

export class AuthError extends Error {
  statusCode: number;
  code: "UNAUTHENTICATED" | "FORBIDDEN" | "SUSPENDED";

  constructor(
    message: string,
    statusCode: number,
    code: "UNAUTHENTICATED" | "FORBIDDEN" | "SUSPENDED"
  ) {
    super(message);
    this.name = "AuthError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;

  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      email: true,
      username: true,
      displayName: true,
      bio: true,
      avatarUrl: true,
      role: true,
      isPublicProfile: true,
      isSuspended: true,
      totalXp: true,
      rankTier: true,
      currentStreakDays: true,
      longestStreakDays: true,
      subscription: {
        select: {
          planTier: true,
          status: true,
          currentPeriodEnd: true,
        },
      },
    },
  });

  if (!user) return null;
  if (user.isSuspended) {
    throw new AuthError(
      "Akun Anda sedang dibekukan sementara oleh administrator.",
      403,
      "SUSPENDED"
    );
  }

  return user;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError(
      "Silakan masuk terlebih dahulu untuk mengakses fitur ini.",
      401,
      "UNAUTHENTICATED"
    );
  }
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  const session = await getSession();
  if (user.role !== "ADMIN" || !session || session.userId !== user.id || !adminVerified(session)) {
    throw new AuthError(
      "Akses ditolak: tindakan ini khusus untuk administrator.",
      403,
      "FORBIDDEN"
    );
  }
  return user;
}