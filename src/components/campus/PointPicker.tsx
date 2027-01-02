import { useState } from "react";
import { List, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { Modal } from "./Modal";
import type { Point } from "@/lib/study/practice";

const size = 6;
export function PointPicker({points,current,pick}:{points:Point[];current:number;pick:(n:number)=>void}){
 const [open,toggle]=useState(false),[query,search]=useState(""),[offset,page]=useState(0);
 const term=query.trim().toLowerCase();
 const results=open?points.flatMap((p,i)=>!term||(/^\d+$/.test(term)?p.page===Number(term):(p.title+" "+p.text).toLowerCase().includes(term))?[i]:[]):[];
 const point=points[current];
 return <>
 <button type="button" className="topicPicker" disabled={!points.length} aria-haspopup="dialog"
 onClick={()=>{search("");page(point?Math.floor(current/size)*size:0);toggle(true)}}>
 <List size={19}/><span>{point?"Hal. "+point.page+" · "+point.title:"Cari topik"}</span></button>
 {open&&<Modal variant="floatSheet gameSheet topicDialog" title="Cari topik" close={()=>toggle(false)}>
 <div className="topicSearch"><Search size={18}/><input type="search" aria-label="Kata atau nomor halaman" placeholder="Kata atau nomor halaman" value={query} onChange={e=>{search(e.target.value);page(0)}}/></div>
 <div className="topicOptions" key={term+"-"+offset}>
 {!results.length&&<p role="status">Topik tidak ditemukan. Coba kata lain.</p>}
 {results.slice(offset,offset+size).map(i=><button type="button" className="topicEntry" aria-current={i===current?"true":undefined} key={i} onClick={()=>{toggle(false);pick(i)}}>
 <small>Halaman {points[i].page} · Topik {i+1}</small><span>{points[i].title}</span></button>)}
 </div>
 {results.length>size&&<div className="topicPager">
 <button type="button" disabled={!offset} onClick={()=>page(offset-size)} aria-label="Topik sebelumnya"><ChevronLeft size={18}/></button>
 <strong aria-live="polite">{offset+1}–{Math.min(offset+size,results.length)} dari {results.length}</strong>
 <button type="button" disabled={offset+size>=results.length} onClick={()=>page(offset+size)} aria-label="Topik berikutnya"><ChevronRight size={18}/></button></div>}
 </Modal>}
 </>
}
