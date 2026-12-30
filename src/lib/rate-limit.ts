
import { NextRequest } from "next/server";

type RateLimitOptions = {
  key: string;
  limit: number;
  windowMs: number;
};

type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

// Menyimpan data rate limit selama proses server berjalan.
const rateLimitStore = new Map<string, RateLimitEntry>();

export function getClientIp(req: Request): string {
  const headers = req.headers;

  const forwardedFor = headers.get("x-forwarded-for");

  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }

  const realIp = headers.get("x-real-ip");

  if (realIp) {
    return realIp.trim();
  }

  return "unknown";
}

export function checkRateLimit({
  key,
  limit,
  windowMs,
}: RateLimitOptions): RateLimitResult {
  const now = Date.now();

  // Bersihkan data yang sudah kedaluwarsa.
  for (const [storedKey, entry] of rateLimitStore.entries()) {
    if (now >= entry.resetAt) {
      rateLimitStore.delete(storedKey);
    }
  }

  const existing = rateLimitStore.get(key);

  // Jika belum ada data atau jendela waktu sudah habis.
  if (!existing || now >= existing.resetAt) {
    rateLimitStore.set(key, {
      count: 1,
      resetAt: now + windowMs,
    });

    return {
      allowed: true,
      retryAfterSeconds: 0,
    };
  }

  // Jika batas permintaan sudah tercapai.
  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000)
      ),
    };
  }

  // Tambahkan jumlah permintaan.
  existing.count += 1;
  rateLimitStore.set(key, existing);

  return {
    allowed: true,
    retryAfterSeconds: 0,
  };
}
