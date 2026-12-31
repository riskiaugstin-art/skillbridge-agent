import { guardWrite } from "@/lib/security/request";
import { db } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import { propose, description, type Session } from "@/lib/agent/planner";
import { localReply } from "@/lib/study/tool";
import { home } from "@/lib/study/campus";
import { z } from "zod";

const fail=(error:string,status=400)=>Response.json({error},{status});
export async function POST(req:Request){
  const blocked = guardWrite(req,"auth");
  if(blocked)return blocked;
  const userId=await getSessionUserId(true);
  if(!userId)return fail("Masuk untuk menjalankan asisten.",401);
  const input=z.object({goalPrompt:z.string().trim().min(3).max(500),roadmapId:z.string().max(100).optional()}).safeParse(await req.json().catch(()=>null));
  if(!input.success)return fail("Tulis tujuan belajar dengan 3–500 karakter.");
  if(!checkRateLimit({key:"plan:"+userId,limit:6,windowMs:60000}).allowed)return fail("Tunggu sebentar sebelum mengajukan lagi.",429);
  const {goalPrompt,roadmapId}=input.data;
  const target=goalPrompt.match(/\b(?:menjadi|ke|jadi|target(?:\s+jam)?(?:\s+belajar)?(?:\s+mingguan)?(?:\s+menjadi|\s+ke|\s*:)?)\s*(\d+)\s*(?:jam|j\b)/i);
  try{
    const data=await home(userId,!!target);
    const roadmap=data.agent.roadmap;
    if(!roadmap||roadmapId&&roadmap.id!==roadmapId)return fail("Susun rencana terlebih dahulu atau muat ulang Plan.",409);
    if(data.agent.used>=20)return fail("Kuota asisten bulan ini habis.",429);
    const hours=target?Number(target[1]):null;
    if(hours!==null&&(hours<1||hours>60||hours===roadmap.weeklyHoursTarget))return fail("Pilih target baru antara 1 dan 60 jam.");
    const record=data.saved.find(s=>s.slot===data.week);
    const booked=(record?.data as Session[]||[]).map(s=>s.day);
    const topics=data.recommendations.flatMap(t=>{
      const doc=data.lessons.find(l=>l.id===t.id&&l.status==="READY");
      const point=doc?.points[t.point];
      return point?[{id:t.id,point:t.point,miss:t.miss,total:t.total,title:point.title}]:[];
    });
    if(!target&&!topics.length)return fail("Selesaikan latihan dari modul yang disetujui dahulu agar asisten dapat memilih topik.");
    const proposal=target?null:await propose(goalPrompt,topics,booked,localReply);
    if(!target&&!proposal)return fail("Tidak ada hari kosong pukul 19.00 WIB minggu ini. Atur sesi lewat Jadwal.");
    const summary=proposal?description(proposal):"Ubah target dari "+roadmap.weeklyHoursTarget+" menjadi "+hours+" jam per minggu.";
    const periodKey=data.agent.periodKey;
    const output=await db.$transaction(async tx=>{
      const quota=await tx.usageQuota.upsert({where:{userId_periodKey:{userId,periodKey}},create:{userId,periodKey,agentRunsUsed:1},update:{agentRunsUsed:{increment:1}}});
      if(quota.agentRunsUsed>20)throw Error("quota");
      const tools=proposal?[
        {toolName:"Baca hasil latihan",argumentsJson:{limit:5},resultJson:{topik:topics.length}},
        {toolName:"Cek jadwal minggu ini",argumentsJson:{week:data.week},resultJson:{kosong:proposal.available}},
        {toolName:"Usulkan sesi · "+proposal.engine,argumentsJson:{minutes:proposal.session.minutes},resultJson:{menunggu:true}},
      ]:[{toolName:"Usulkan target mingguan",argumentsJson:{hours:hours!},resultJson:{menunggu:true}}];
      const run=await tx.agentRun.create({data:{userId,roadmapId:roadmap.id,goalPrompt,status:"WAITING_FOR_APPROVAL",finalSummary:summary,reasoningTrace:{steps:tools.map(t=>t.toolName)},toolCalls:{create:tools}}});
      const gate=await tx.agentApprovalGate.create({data:{userId,roadmapId:roadmap.id,agentRunId:run.id,actionType:"COMMIT_SCHEDULE",impactSummary:summary,
        payloadJson:proposal?{roadmapId:roadmap.id,slot:data.week,version:record?.version||0,session:proposal.session,title:proposal.topic.title}:{roadmapId:roadmap.id,previousWeeklyHours:roadmap.weeklyHoursTarget,proposedWeeklyHours:hours},
        status:"PENDING",expiresAt:new Date(Date.now()+86400000)}});
      return {agentRunId:run.id,approvalGateId:gate.id,status:run.status,summary,steps:tools.map(t=>t.toolName)};
    });
    return Response.json(output);
  }catch(e){
    if(e instanceof Error&&e.message==="quota")return fail("Kuota asisten bulan ini habis.",429);
    return fail("Asisten belum bisa menyiapkan usulan. Coba lagi.",503);
  }
}
