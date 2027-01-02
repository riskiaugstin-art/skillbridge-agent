import { guardWrite } from "@/lib/security/request";
import { randomUUID } from "node:crypto";
import { checkRateLimit,getClientIp } from "@/lib/auth/rate-limit";
import { topicsDemo, goalsDemo } from "@/lib/agent/scenario";
import { propose, type Proposal } from "@/lib/agent/planner";
import { localReply } from "@/lib/study/tool";
import { NextResponse, type NextRequest } from "next/server";

type Demo={plan:Proposal;state:"pending"|"approved"|"rejected"|"done";expires:number;answer?:number};
const runs=new Map<string,Demo>();
const computing=new Map<number,Promise<Proposal|null>>();
const headers={"Cache-Control":"private, no-store"};
const bad=(error:string,status=400)=>Response.json({error},{status,headers});
const current=(req:NextRequest)=>runs.get(req.cookies.get("sumu_trial")?.value||"");
export async function GET(req:NextRequest){
 const row=current(req);
 return Response.json(row&&row.expires>Date.now()?row:null,{headers});
}
export async function POST(req:NextRequest){
 const blocked = guardWrite(req,"auth");
 if(blocked)return blocked;
 const input=await req.json().catch(()=>null);
 const row=current(req);
 if(input?.action==="plan"&&Number.isInteger(input.goal)&&goalsDemo[input.goal]){
   for(const [id,v] of runs)if(v.expires<Date.now())runs.delete(id);
   if(runs.size>=2000||!checkRateLimit({key:"trial:"+getClientIp(req),limit:8,windowMs:600000}).allowed||!checkRateLimit({key:"trial:server",limit:30,windowMs:600000}).allowed)return bad("Demo sedang ramai. Coba lagi dalam beberapa menit.",429);
   const goal:number=input.goal;
   let job=computing.get(goal);
   if(!job){
    // This scenario has a fixed school week. Only the three built-in goals reach the model.
    const pool=topicsDemo.map(({title,miss,total,id,point})=>({title,miss,total,id,point}));
    job=propose(goalsDemo[goal],pool,["Senin","Rabu"],localReply,new Date("2026-12-28T02:00:00Z")).finally(()=>computing.delete(goal));
    computing.set(goal,job);
   }
   const plan=await job;
   if(!plan)return bad("Jadwal penuh.",409);
   const id=randomUUID();
   const record:Demo={plan,state:"pending",expires:Date.now()+1800000};
   runs.set(id,record);
   const res=NextResponse.json(record,{headers});
   res.cookies.set("sumu_trial",id,{httpOnly:true,secure:process.env.FORCE_HTTPS==="true",sameSite:"strict",path:"/api/juri",maxAge:1800});
   return res;
 }
 if(!row||row.expires<=Date.now()||input?.expires!==row.expires)return bad("Sesi demo berubah. Muat ulang halaman.",409);
 if(input.action==="reset"){runs.delete(req.cookies.get("sumu_trial")!.value);return Response.json(null,{headers})}
 if(row.state==="pending"&&["approve","reject"].includes(input.action))row.state=input.action==="approve"?"approved":"rejected";
 else if(row.state==="approved"&&Number.isInteger(input.answer)&&[0,1,2].includes(input.answer)&&input.action==="answer"){row.state="done";row.answer=input.answer}
 else return bad("Langkah sudah diproses. Muat ulang halaman.",409);
 return Response.json(row,{headers});
}