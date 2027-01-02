import { getSessionUserId } from "@/lib/auth/session";
import { streamFor } from "@/lib/live";

export async function GET(req: Request) {
  if (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin")
    return new Response(null, { status: 403 });
  const user = await getSessionUserId();
  return user ? streamFor(user, req.signal) : new Response(null, { status: 401 });
}
