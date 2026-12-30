// src/lib/agent/guardrails.ts
import { z } from "zod";
import { ApprovalActionType } from "@prisma/client";

export const AgentGoalInputSchema = z.object({
  userId: z.string().min(1),
  roadmapId: z.string().min(1).optional(),
  goalPrompt: z.string().trim().min(3).max(1000),
});

const INJECTION_PATTERNS = [
  /ignore (all|previous|above) instructions/i,
  /system prompt/i,
  /drop table/i,
  /delete from/i,
  /bypass approval/i,
  /abaikan instruksi sebelumnya/i,
];

export function validatePromptGuardrails(rawPrompt: string): {
  ok: boolean;
  sanitizedPrompt: string;
  reason?: string;
} {
  const cleaned = rawPrompt.replace(/\u0000/g, "").trim();
  if (cleaned.length < 3) {
    return { ok: false, sanitizedPrompt: cleaned, reason: "Tujuan terlalu pendek." };
  }
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(cleaned)) {
      return {
        ok: false,
        sanitizedPrompt: cleaned,
        reason: "Permintaan terdeteksi mengandung pola instruksi tidak aman.",
      };
    }
  }
  return { ok: true, sanitizedPrompt: cleaned };
}

export function validateWeeklyHoursTarget(hours: number): {
  ok: boolean;
  reason?: string;
} {
  if (!Number.isFinite(hours) || hours < 1 || hours > 60) {
    return {
      ok: false,
      reason: "Target jam belajar mingguan harus berada di antara 1 sampai 60 jam.",
    };
  }
  return { ok: true };
}

export function isHighImpactAction(actionType: ApprovalActionType): boolean {
  return (
    actionType === ApprovalActionType.COMMIT_SCHEDULE ||
    actionType === ApprovalActionType.UPDATE_CAREER_GOAL ||
    actionType === ApprovalActionType.ARCHIVE_ROADMAP ||
    actionType === ApprovalActionType.UNLOCK_ADVANCED_SPRINT
  );
}