import {consume} from "../security/state";
export function getClientIp(req: Request): string {
  if (process.env.TRUST_PROXY !== "true") return "local";
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

export function checkRateLimit(options: {
  key: string;
  limit: number;
  windowMs: number;
}): { allowed: boolean; retryAfterSeconds: number } {
  return consume(options.key,options.limit,options.windowMs);
}
