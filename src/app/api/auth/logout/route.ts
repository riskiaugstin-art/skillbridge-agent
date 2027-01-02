import { guardWrite } from "@/lib/security/request";
// src/app/api/auth/logout/route.ts
import { NextResponse } from "next/server";
import {audit,digest,securityStore} from "@/lib/security/state";
import { clearSessionCookie, getSessionUserId } from "@/lib/auth/session";

export async function POST(req: Request) {
  const blocked = guardWrite(req, "logout");
  if (blocked) return blocked;
  try {
    if(new URL(req.url).searchParams.get("all")==="1"){
      const id=await getSessionUserId(true);
      if(!id)return NextResponse.json({error:"Sesi berakhir."},{status:401});
      securityStore().prepare("DELETE FROM sessions WHERE actor=?").run(digest(id));
      audit("logout_all",id);
    }
    await clearSessionCookie();
    return NextResponse.json({ message: "Berhasil keluar dari sesi." });
  } catch (err) {
    console.error("POST /api/auth/logout error:", err instanceof Error ? err.name : "unknown");
    return NextResponse.json(
      { error: "Gagal memproses logout." },
      { status: 500 }
    );
  }
}