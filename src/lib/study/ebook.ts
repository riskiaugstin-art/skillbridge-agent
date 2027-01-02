import type { Point } from "./practice";
import { usefulSentences } from "./lesson-text";

export const levels=["Ringkas","Mendalam","Lengkap"] as const;
export function chapters(points:Point[]){
  const groups:{title:string;start:number;end:number;auto:boolean}[]=[];
  for(const [i,p] of points.entries()){
    const heading=p.text.match(/^(?:bab\s+(?:[ivxl]+|\d+)|kegiatan pembelajaran\s+\d+)\b/i)?.[0];
    const last=groups.at(-1);
    if(!last || heading || i-last.start>=10){
      const title=p.title||"Materi halaman "+p.page;
      groups.push({title:heading && !title.toLowerCase().startsWith(heading.toLowerCase())?heading+" · "+title:title,start:i,end:i+1,auto:!heading});
    }else last.end=i+1;
  }
  return groups;
}
export function extract(p:Point,depth:number){
  const seen=new Set<string>();
  const ranked=usefulSentences(p.text).filter(({s})=>{
    const key=s.toLowerCase().trim();
    if(seen.has(key))return false;
    seen.add(key);return true;
  });
  const n=Math.max([1,2,3][depth]??1,Math.ceil(ranked.length*([.1,.3,.6][depth]??.1)));
  return ranked.slice(0,n).sort((a,b)=>a.i-b.i).map(x=>x.s);
}
export function glossary(points:Point[]){
  const found=new Map<string,{term:string;meaning:string;index:number}>();
  points.forEach((p,index)=>{
    for(const line of p.text.split(/(?<=[.!?])\s+|\n+/)){
      const m=line.trim().match(/^([\p{L}][\p{L}\d ()/-]{1,50}?)\s+(?:adalah|ialah|merupakan|berarti|yaitu|didefinisikan sebagai)\s+(.{5,400})$/iu);
      if(m && !found.has(m[1].toLowerCase()))found.set(m[1].toLowerCase(),{term:m[1],meaning:m[2],index});
    }
  });
  return [...found.values()].sort((a,b)=>a.term.localeCompare(b.term,"id"));
}
