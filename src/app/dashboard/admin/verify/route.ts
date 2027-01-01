import { getSession } from "@/lib/auth/session";
import { verifyAdmin } from "@/lib/security/admin";
import { guardWrite } from "@/lib/security/request";

export async function POST(req: Request) {
  const blocked = guardWrite(req, "auth");
  if (blocked) return blocked;
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return new Response(null, { status: 403 });
  const body = await req.json().catch(() => null);
  return new Response(null, { status: verifyAdmin(session, body?.code), headers: {"Cache-Control":"no-store"} });
}
