import type { Point } from "./practice";
import { usefulSentences } from "./lesson-text";

type Choice = { point: number; text: string; score: number; order: number };
export type Brief = { selected: number[]; source: "qwen" | "excerpt" | "busy" };

export function factKind(s:string){
  if(/^(?:misal(?:nya)?|contoh(?:nya)?|sebagai contoh)\b/i.test(s))return "Contoh";
  if(/[=≈≤≥]/.test(s))return "Rumus";
  if(/\b(?:adalah|merupakan|ialah|berarti|didefinisikan)\b/i.test(s))return "Pengertian";
  if(/\b(?:karena|sehingga|akibatnya|menyebabkan|jika)\b/i.test(s))return "Hubungan";
  return "Inti";
}
const fingerprint=(s:string)=>s.replace(/\s+/g," ").replace(/[.!]$/,"").toLowerCase();

// Keep the model's choice grounded. Add complementary evidence from the
// same point without allowing a generated number or untraceable quotation.
export function supportingFacts(point:Point,main:string,seen:Set<string>){
  const kinds=new Set([factKind(main)]);
  const details:string[]=[];
  const candidates=usefulSentences(point.text);
  for(const {s,score} of candidates){
    const kind=factKind(s);
    if(score<1||kinds.has(kind)||seen.has(fingerprint(s))||/(?:…|\.\.\.)$/.test(s))continue;
    kinds.add(kind);
    seen.add(fingerprint(s));
    details.push(s);
    if(details.length===2)break;
  }
  if(!details.length){
    const next=candidates.find(({s,score})=>score>=3&&!seen.has(fingerprint(s))&&!/(?:…|\.\.\.)$/.test(s));
    if(next){
      details.push(next.s);
      seen.add(fingerprint(next.s));
    }
  }
  return details;
}
export function summaryFacts(points:Point[],groups:Choice[][],result?:Brief){
  const selected=groups.map((g,i)=>g[result?.selected[i]??0]||g[0])
    .sort((a,b)=>a.point-b.point||a.order-b.order);
  const seen=new Set(selected.map(c=>fingerprint(c.text)));
  return selected.map(c=>({...c,details:supportingFacts(points[c.point],c.text,seen)}));
}

// Divide the entire document into bands. Shortlist key statements within
// each band, so the last chapter can compete even in a very long book.
export function briefGroups(points: Point[], focus: number | null) {
  const count = focus === null ? points.length : 1;
  const bands = Math.min(6,count);
  const groups: Choice[][] = [];
  const seen = new Set<string>();
  for (let b=0;b<bands;b++) {
    const choices: Choice[] = [];
    const lo=focus??Math.floor(b*count/bands);
    const hi=focus===null?Math.floor((b+1)*count/bands):focus+1;
    for(let p=lo;p<hi;p++){
      for(const {s,i,score} of usefulSentences(points[p].text)){
        if(score<1 || seen.has(fingerprint(s)) || /(?:…|\.\.\.)$/.test(s))continue;
        seen.add(fingerprint(s));
        choices.push({point:p,text:s,order:i,score});
      }
    }
    choices.sort((a,b)=>b.score-a.score || a.point-b.point || a.order-b.order);
    if(!choices.length)continue;
    if(choices.some(c=>factKind(c.text)==="Pengertian")){
      for(let i=choices.length-1;i>=0;i--){
        if(factKind(choices[i].text)==="Contoh")choices.splice(i,1);
      }
    }
    if(focus===null){
      const pool=choices.filter(c=>c.score>=Math.max(2,choices[0].score-3));
      // A short prompt also fits the local 2K context model on CPU.
      const best=pool.slice(0,1);
      const alternative=pool.find(c=>c.point!==best[0]?.point)??pool[1];
      if(alternative&&best.length&&alternative.text.length+best[0].text.length<=480)best.push(alternative);
      if(!best.length && choices[0].score>0)best.push(choices[0]);
      if(best.length)groups.push(best);
    }else{
      groups.push(choices.slice(0,3));
    }
  }
  return groups;
}
