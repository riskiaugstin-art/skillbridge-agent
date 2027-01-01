import { getSession } from "@/lib/auth/session";
import { adminVerified } from "@/lib/security/admin";
import { guardWrite } from "@/lib/security/request";
import { consume } from "@/lib/security/state";
import { updatePolicy } from "@/lib/security/backups";

export async function POST(req: Request) {
  const blocked = guardWrite(req,"auth");
  if(blocked) return blocked;
  const s=await getSession();
  if(!s || !adminVerified(s)) return new Response(null,{status:403});
  if(!consume("backup:"+s.userId,12,60000).allowed) return new Response(null,{status:429});
  const b=await req.json().catch(()=>null);
  if(!b || (b.job!=="database" && b.job!=="storage") || typeof b.enabled!=="boolean" ||
    !Number.isSafeInteger(b.rev) || b.rev<0 || (!b.enabled && b.confirm!==true))
    return new Response(null,{status:400});
  return new Response(null,{status:updatePolicy(b.job,b.enabled,b.rev,s.userId)?204:409});
}
