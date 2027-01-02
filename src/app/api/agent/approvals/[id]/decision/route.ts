import { guardWrite } from "@/lib/security/request";
import { getSessionUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { library } from "@/lib/study/campus";
import { weekInfo,weekdays } from "@/lib/agent/planner";
import { z } from "zod";

const payload=z.union([
 z.object({roadmapId:z.string(),previousWeeklyHours:z.number().int(),proposedWeeklyHours:z.number().int().min(1).max(60)}),
 z.object({roadmapId:z.string(),slot:z.string(),title:z.string(),version:z.number().int().nonnegative(),session:z.object({id:z.string(),point:z.number().int().nonnegative(),time:z.literal("19:00"),day:z.string(),done:z.literal(false),minutes:z.number().int().min(5).max(60)})})
]);
const fail=(error:string,status:number)=>Response.json({error},{status});
export async function POST(req:Request,ctx:{params:Promise<{id:string}>}){
  const blocked = guardWrite(req,"auth");
  if(blocked)return blocked;
  const userId=await getSessionUserId(true);
  if(!userId)return fail("Masuk untuk memutuskan.",401);
  const {id}=await ctx.params;
  const decision=(await req.json().catch(()=>null))?.decision;
  if(decision!=="APPROVED"&&decision!=="REJECTED")return fail("Periksa keputusan.",400);
  const gate=await db.agentApprovalGate.findFirst({where:{userId,id}});
  if(!gate)return fail("Usulan tidak ditemukan.",404);
  const approve=decision==="APPROVED";
  const plan=payload.safeParse(gate.payloadJson).data;
  if(approve&&plan&&"session" in plan){
    const doc=(await library(userId,[plan.session.id]))[0];
    if(doc?.status!=="READY"||doc.points[plan.session.point]?.title!==plan.title)return fail("Materi berubah. Tolak dan buat usulan baru.",409);
  }
  try{
    const result=await db.$transaction(async tx=>{
      const claimed=await tx.agentApprovalGate.updateMany({where:{id,userId,status:"PENDING",...(approve?{expiresAt:{gt:new Date()}}:{})},data:{status:decision,resolvedAt:new Date()}});
      if(!claimed.count)throw Error("stale");
      let weeklyHoursTarget:number|undefined;
      if(approve){
        if(!plan||gate.roadmapId&&plan.roadmapId!==gate.roadmapId)throw Error("stale");
        if("session" in plan){
          const {session,version,slot}=plan;
          const week=weekInfo();
          if(slot!==week.slot||weekdays.indexOf(session.day)<week.first)throw Error("stale");
          const doc=await tx.studyDocument.findFirst({where:{id:session.id,userId,status:"READY",deletedAt:null},select:{id:true}});
          const old=await tx.learningData.findFirst({where:{userId,slot}});
          const rows=old?.data??[];
          if(!doc||!Array.isArray(rows)||(old?.version??0)!==version||rows.length>=7||rows.some(v=>v&&typeof v==="object"&&"day" in v&&v.day===session.day))throw Error("stale");
          const data=[...rows,session];
          const change=version?await tx.learningData.updateMany({where:{userId,slot,version},data:{data,version:{increment:1}}}):await tx.learningData.createMany({data:[{userId,slot,data}],skipDuplicates:true});
          if(change.count!==1)throw Error("stale");
        }else{
          weeklyHoursTarget=plan.proposedWeeklyHours;
          const change=await tx.roadmap.updateMany({where:{id:plan.roadmapId,userId,weeklyHoursTarget:plan.previousWeeklyHours},data:{weeklyHoursTarget}});
          if(!change.count)throw Error("stale");
        }
      }
      await tx.agentRun.update({where:{id:gate.agentRunId,userId},data:{status:approve?"COMPLETED":"CANCELED",completedAt:new Date(),finalSummary:gate.impactSummary+(approve?" Disetujui dan tersimpan.":" Ditolak. Jadwal tetap."),toolCalls:{create:{toolName:approve?"Simpan perubahan":"Batalkan usulan",argumentsJson:{decision},resultJson:{saved:approve}}}}});
      return {status:decision,weeklyHoursTarget,summary:approve?"Tersimpan. Buka Jadwal untuk melihat hasilnya.":"Ditolak. Jadwal tetap."};
    });
    return Response.json(result);
  }catch(e){return e instanceof Error&&e.message==="stale"?fail("Usulan kedaluwarsa, telah diproses, atau jadwal berubah. Perbarui dan ajukan ulang.",409):fail("Keputusan gagal disimpan.",503)}
}
