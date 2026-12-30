import type { Point } from "./practice";
import { usefulSentences } from "./lesson-text";

type Choice = { point: number; text: string; score: number; order: number };
export type Brief = { selected: number[]; source: "qwen" | "excerpt" | "busy" };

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
        if(s.length>300 || score<1 || seen.has(s) || /(?:…|\.\.\.)$/.test(s))continue;
        seen.add(s);
        choices.push({point:p,text:s,order:i,score});
      }
    }
    choices.sort((a,b)=>b.score-a.score || a.point-b.point || a.order-b.order);
    if(!choices.length)continue;
    if(focus===null){
      const pool=choices.filter(c=>c.score>=Math.max(2,choices[0].score-3));
      // A short prompt also fits the local 2K context model on CPU.
      const best=pool.filter((c,i)=>i===0||c.point!==pool[0].point).slice(0,2);
      if(!best.length && choices[0].score>0)best.push(choices[0]);
      if(best.length)groups.push(best);
    }else{
      const core=choices.filter(c=>c.score>=Math.max(1,choices[0].score-3)).slice(0,3);
      groups.push(core);
      const rest=choices.filter(c=>!core.includes(c)).slice(0,3);
      if(rest.length)groups.push(rest);
      else if(core.length>2)groups.push([core.pop()!]);
    }
  }
  return groups;
}
