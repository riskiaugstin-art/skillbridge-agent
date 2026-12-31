import {useState,useEffect} from "react";
import {BookOpen,ArrowRight,ChevronLeft,CheckCircle2} from "lucide-react";
import {smk} from "@/lib/study/smk";

export function Smk({id,user}:{id?:string;user:string}){
 const topic=smk.find(t=>t.id===id);
 const [stage,next]=useState(0),[choice,pick]=useState<number>(),[done,mark]=useState<string[]>([]);
 const [warn,warning]=useState(false);
 const key="smk:v1:"+user;
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(key)||"[]");if(Array.isArray(saved))mark(saved)}catch{warning(true)}},[key]);
 const count=smk.filter(t=>done.includes(t.id)).length;
 if(!topic)return <div className="smk stack">
 <header className="sea stack"><small>SMK · Materi rintisan</small><h1>Mau belajar apa?</h1><p>Pilih pelajaran, baca contoh, lalu coba dua soal.</p><progress value={count} max={smk.length}/><b>{count} dari {smk.length} topik selesai di perangkat ini</b></header>
 <div className="smkList">{smk.map(t=><a key={t.id} href={"#materi/smk/"+t.id}><span>{t.icon}</span><div><small>{t.subject}</small><h3>{t.title}</h3><small>{done.includes(t.id)?"Selesai · Ulangi":"Baca & latihan"}</small></div>{done.includes(t.id)?<CheckCircle2/>:<ArrowRight/>}</a>)}</div></div>;
 const q=topic.checks[stage-2],end=stage>=topic.checks.length+2;
 function advance(n:number){
  if(!topic)return;
  if(n===topic.checks.length+2){
    const updated=Array.from(new Set([...done,topic.id]));mark(updated);
    try{localStorage.setItem(key,JSON.stringify(updated))}catch{warning(true)}
  }
  pick(undefined);next(n);window.scrollTo(0,0);
 }
 return <div className="smk stack">
 <a href="#materi/smk" className="btn"><ChevronLeft/>Semua mapel</a>
 <header className="sea stack"><small>{topic.subject} · SMK</small><h2>{topic.title}</h2>
 <progress value={stage+1} max={topic.checks.length+3}/></header>
 <section className="paper stack" aria-live="polite">
 {stage===0?<><h3>01 · Pahami konsep</h3><strong>{topic.intro}</strong><p>{topic.concept}</p><details><summary>{topic.term} · Lihat arti</summary><p>{topic.definition}</p></details></>:
 stage===1?<><h3>02 · {topic.example}</h3>{topic.steps.map((s,i)=><p key={s}><b>{i+1}. </b>{s}</p>)}</>:
 end?<><h2>Topik selesai!</h2><p>Kamu sudah menjawab kedua soal dengan benar.</p><a className="btn yellow" href="#materi/smk">Pilih topik lain</a><button onClick={()=>advance(0)}>Baca ulang</button></>:
 <><small>Latihan {stage-1} dari {topic.checks.length}</small><h3>{q.prompt}</h3>{q.choices.map((v,i)=><button className={choice===i?"yellow":""} aria-pressed={choice===i} key={v} onClick={()=>pick(i)}>{v}</button>)}
 {choice!==undefined&&<p><b>{choice===q.answer?"Tepat! ":"Coba lagi. "}</b>{q.why}</p>}</>}
 {warn&&<p>Progres tidak dapat disimpan di perangkat ini.</p>}
 {!end&&<div className="row between wrap">{stage>0&&<button onClick={()=>advance(stage-1)}>Kembali</button>}<button className="yellow" disabled={!!q&&choice!==q.answer} onClick={()=>advance(stage+1)}>{stage===0?"Lihat contoh":stage===1?"Mulai latihan":stage===topic.checks.length+1?"Selesaikan":"Lanjut"} <ArrowRight/></button></div>}
 </section></div>
}