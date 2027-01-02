import "server-only";
import { createHash } from "node:crypto";
import { localReply } from "./tool";
import { briefGroups, type Brief } from "./brief";
import type { Point } from "./practice";
import { checkRateLimit } from "@/lib/auth/rate-limit";

// Only cache the choices, never store another copy of a learner's document.
const cache=new Map<string,number[]>();
const inflight=new Map<string,Promise<Brief>>();
export async function localBrief(userId:string,points:Point[],focus:number|null):Promise<Brief>{
  const groups=briefGroups(points,focus);
  const fallback:Brief={selected:groups.map(()=>0),source:"excerpt"};
  if(!groups.some(g=>g.length>1))return fallback;
  const key=createHash("sha256").update(JSON.stringify([userId,groups])).digest("hex");
  const hit=cache.get(key);
  if(hit)return {selected:hit,source:"qwen"};
  const pending=inflight.get(key);
  if(pending)return pending;
  if(inflight.size>=2 || !checkRateLimit({key:"localBrief:"+userId,limit:24,windowMs:600000}).allowed)
    return {...fallback,source:"busy"};
  const job=(async():Promise<Brief>=>{
    const blocks=groups.map((g,i)=>"Bagian "+(i+1)+"\n"+g.map((c,j)=>(j+1)+". "+c.text).join("\n"));
    const grammar="root ::= "+groups.map(g=>g.length===1?'"1"':"[1-"+g.length+"]").join(' "," ');
    const prompt="Pilih satu kalimat paling informatif per bagian. Utamakan definisi, prinsip atau akibat. Jawab "+groups.length+" nomor berurutan dipisah koma.\n"+blocks.join("\n\n");
    const reply=await localReply(prompt,grammar).catch(()=>undefined);
    if(!reply)return {...fallback,source:"busy"};
    const selected=reply.split(",").map(n=>Number(n)-1);
    if(selected.length!==groups.length || selected.some((n,i)=>!Number.isInteger(n)||!groups[i][n]))return fallback;
    if(cache.size>=1000)cache.delete(cache.keys().next().value!);
    cache.set(key,selected);
    return {selected,source:"qwen"};
  })();
  inflight.set(key,job);
  try{return await job}finally{inflight.delete(key)}
}
