import { guardWrite } from "@/lib/security/request";
export async function POST(req: Request) {
  const blocked = guardWrite(req, "json");
  if (blocked) return blocked;
  return Response.json({ error: "Fitur lama dinonaktifkan. Gunakan dashboard SUMUHUN terbaru." },
    { status: 410, headers: { "Cache-Control": "no-store" } });
}
