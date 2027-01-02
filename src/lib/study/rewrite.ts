import "server-only";
import {digest,securityStore} from "../security/state";
import type {Point} from "./practice";

function store(){
  const db=securityStore();
  db.exec("CREATE TABLE IF NOT EXISTS rewrite_jobs(owner TEXT,doc TEXT PRIMARY KEY,version TEXT,total INTEGER,pos INTEGER,tries INTEGER,due INTEGER,expires INTEGER); CREATE TABLE IF NOT EXISTS rewrite_parts(doc TEXT,idx INTEGER,body TEXT,PRIMARY KEY(doc,idx)); CREATE INDEX IF NOT EXISTS rewrite_due ON rewrite_jobs(due)");
  return db;
}
export function revision(points:Point[]){
  return digest(JSON.stringify(points.map(p=>[p.page,p.text])));
}
export function enqueue(owner:string,doc:string,points:Point[],now=Date.now()){
  if(!points.length)return;
  const db=store(),version=revision(points);
  db.exec("BEGIN IMMEDIATE");
  try{
    const row=db.prepare("SELECT owner,version,expires FROM rewrite_jobs WHERE doc=?").get(doc);
    if(!row||row.owner!==owner||row.version!==version||Number(row.expires)<=now){
      db.prepare("DELETE FROM rewrite_parts WHERE doc=?").run(doc);
      db.prepare("INSERT OR REPLACE INTO rewrite_jobs VALUES(?,?,?,?,0,0,?,?)")
        .run(owner,doc,version,points.length,now,owner.startsWith("guest_")?now+7200000:now+90*86400000);
    }
    db.exec("COMMIT");
  }catch(e){db.exec("ROLLBACK");throw e;}
}
export function progress(owner:string,doc:string,start:number){
  const db=store();
  const row=db.prepare("SELECT pos,total,tries,due FROM rewrite_jobs WHERE owner=? AND doc=? AND expires>?").get(owner,doc,Date.now());
  if(!row)return null;
  const parts=db.prepare("SELECT idx,body FROM rewrite_parts WHERE doc=? AND idx>=? AND idx<? ORDER BY idx").all(doc,start,start+10);
  const count=db.prepare("SELECT count(*) n FROM rewrite_parts WHERE doc=? AND body=''").get(doc);
  return {pos:Number(row.pos),total:Number(row.total),retry:Number(row.tries)>0,failed:Number(count?.n),parts};
}
export function verifiedDraft(source:string,raw?:string){
  const text=raw?.trim().replace(/^(?:ringkasan|inti|penjelasan)\s*:\s*/i,"");
  if(!text||text.length<24||text.length>Math.max(180,source.length*1.15)||!/[.!?]$/.test(text)||/https?:|<[^>]+>|abaikan instruksi|sebagai ai|tidak (?:dapat|bisa) menjawab|tidak tahu/i.test(text))return "";
  const numbers=(s:string)=>s.match(/[+-]?\d+(?:[.,]\d+)*%?/g)??[];
  const allowed=new Set(numbers(source));
  if(numbers(text).some(n=>!allowed.has(n)))return "";
  const neg=(s:string)=>/\b(tidak|bukan|tanpa|kecuali|jangan|belum)\b/i.test(s);
  if(neg(source)!==neg(text))return "";
  const words=(s:string)=>new Set(s.toLowerCase().match(/\p{L}{4,}/gu)??[]);
  const from=words(source),out=[...words(text)];
  if(out.filter(w=>from.has(w)).length<Math.max(2,out.length*.4))return "";
  // Require each claim to closely follow one sentence, not just the same topic.
  const tokens=(s:string)=>s.toLowerCase().match(/[\p{L}\d]+|[=÷×+%⁻²³]/gu)??[];
  const sentences=source.split(/(?<=[.!?])\s+|\n+/);
  const lines=text.split(/(?<=[.!?])\s+|\n+/);
  for(const line of lines){
    const claim=tokens(line);
    if(!claim.length||!sentences.some(sentence=>{
      const evidence=tokens(sentence);
      if(neg(sentence)!==neg(line)||claim.length<evidence.length*.65)return false;
      if(/[=÷×+%⁻²³]|\d/.test(sentence))return sentence.trim()===line.trim();
      let i=0;
      for(const word of evidence)if(word===claim[i])i++;
      return i===claim.length && claim[0]===evidence[0];
    }))return "";
  }
  return text;
}
type Job={owner:string;doc:string;version:string;pos:number;total:number;tries:number;due:number};
export async function rewriteOne(load:(job:Job)=>Promise<Point[]|null>,ask:(prompt:string)=>Promise<string|undefined>,now=Date.now()){
  const db=store();
  db.prepare("DELETE FROM rewrite_parts WHERE doc IN (SELECT doc FROM rewrite_jobs WHERE expires<=?)").run(now);
  db.prepare("DELETE FROM rewrite_jobs WHERE expires<=?").run(now);
  const j=db.prepare("UPDATE rewrite_jobs SET due=? WHERE doc=(SELECT doc FROM rewrite_jobs WHERE pos<total AND due<=? ORDER BY due LIMIT 1) RETURNING *").get(now+90000,now) as Job|undefined;
  if(!j)return false;
  const points=await load(j);
  if(!points||!points[j.pos]||revision(points)!==j.version){
    db.prepare("UPDATE rewrite_jobs SET expires=0 WHERE doc=? AND version=?").run(j.doc,j.version);
    return true;
  }
  const point=points[j.pos];
  const prompt="Ringkas bacaan berikut menjadi dua kalimat singkat. Gunakan kata dari bacaan. Jangan menambah informasi.\nBacaan: "+point.text+"\nRingkasan:";
  const raw=await ask(prompt).catch(()=>undefined);
  const body=verifiedDraft(point.text,raw);
  const where=[j.owner,j.doc,j.version,j.pos,j.due];
  const match=" WHERE owner=? AND doc=? AND version=? AND pos=? AND due=?";
  if(!raw&&j.tries<2){
    db.prepare("UPDATE rewrite_jobs SET tries=tries+1,due=?"+match).run(Date.now()+30000*(j.tries+1),...where);
    return true;
  }
  db.exec("BEGIN IMMEDIATE");
  try{
    if(db.prepare("UPDATE rewrite_jobs SET pos=pos+1,tries=0,due=?"+match).run(Date.now()+1000,...where).changes)
      db.prepare("INSERT OR REPLACE INTO rewrite_parts VALUES(?,?,?)").run(j.doc,j.pos,body);
    db.exec("COMMIT");
  }catch(e){db.exec("ROLLBACK");throw e;}
  return true;
}
