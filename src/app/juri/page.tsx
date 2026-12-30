"use client";
import {useState,useEffect} from "react";
import { ArrowRight, BookOpen, Check, CircleCheck, CalendarDays, RotateCcw, Sparkles, Target, X } from "lucide-react";
import {goalsDemo,topicsDemo} from "@/lib/agent/scenario";
import type {Proposal} from "@/lib/agent/planner";
import "./juri.css";
type Row={plan:Proposal;state:string;answer?:number;expires:number};
export default function Jury(){
 const [goal,choose]=useState(0),[busy,set]=useState(true),[error,say]=useState(""),[row,update]=useState<Row|null>(null);
 useEffect(()=>{fetch("/api/juri",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(update).catch(()=>say("Sesi belum termuat. Coba lagi.")).finally(()=>set(false))},[]);
 async function act(action:string,answer?:number){
  if(busy)return;
  set(true);say("");
  try{
   const r=await fetch("/api/juri",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,goal,answer,expires:row?.expires})});
   const data=await r.json();
   if(!r.ok)throw Error(data.error);
   update(data);
  }catch(e){say(e instanceof Error?e.message:"Koneksi terputus. Muat ulang halaman.")}
  finally{set(false)}
 }
 const p=row?.plan,topic=p&&topicsDemo[p.topic.point],saved=row?.state==="approved"||row?.state==="done";
 return <main className="jury">
 <header><a href="/"><img src="/sumuhun.svg" alt="" width="32" height="32"/>SUMUHUN</a><a href="/demo">Latihan tamu <ArrowRight size={16}/></a></header>
 <section className="jh"><div><b>DEMO JURI · ANALISIS DATA</b><h1>Dari salah jawab ke jadwal belajar</h1><p>Bantu Nara, siswa SMK, bersiap untuk ujian statistika.</p></div><img src="/maskot.svg" alt="" width="125" height="125"/></section>
 <div className="jg">
 <article><h2><Target/> Hasil 12 soal</h2><p>Kesalahan Nara pada latihan terakhir</p>
 {topicsDemo.map(t=><div className="jstat" key={t.title}><strong>{t.title}</strong><span>{t.miss} dari 4 salah</span><div><i style={{width:t.miss*25+"%"}}/></div></div>)}
 <h2><CalendarDays/> Jadwal minggu ini</h2>
 <div className="jtime">Senin · 19.00 <strong>Grafik</strong></div>
 {saved&&p&&<div className="jtime added">Selasa · 19.00 <strong>{p.topic.title} · {p.session.minutes} menit</strong></div>}
 <div className="jtime">Rabu · 19.00 <strong>Presentasi</strong></div>
 <small>Data simulasi · Waktu Indonesia Barat<br/>Sesi terpisah selama 30 menit atau sampai server dimulai ulang.</small></article>
 <article aria-live="polite">
 {!p?<><h2><Sparkles/> Pilih tujuan Nara</h2><p>Agen akan memeriksa hasil latihan dan mencari waktu kosong. Kamu yang memutuskan apakah jadwal berubah.</p>
 {goalsDemo.map((s,i)=><button key={s} className="jgoal" aria-pressed={goal===i} disabled={busy} onClick={()=>choose(i)}>{s}{goal===i&&<CircleCheck/>}</button>)}
 <button className="jgo" disabled={busy} onClick={()=>act("plan")}>{busy?"Memeriksa data…":"Buat usulan"}<ArrowRight/></button>{busy&&<p>Model lokal memerlukan beberapa detik.</p>}</>:<>
 <h2><Sparkles/> {p.engine}</h2>
 <p className="jlog">✓ Membaca 3 topik dan 12 jawaban<br/>✓ Memeriksa 2 hari terisi dan {p.available} hari kosong<br/>✓ Menyiapkan sesi sesuai tujuan dan hasil</p>
 <section className="jcard"><b>{p.session.day} · 19.00 · {p.session.minutes} menit</b><h2>{p.topic.title}</h2><p>{p.topic.miss} dari {p.topic.total} jawaban salah. {p.method}</p></section>
 {row?.state==="pending"&&<><strong>Jadwal belum berubah.</strong><div className="ja"><button disabled={busy} onClick={()=>act("reject")}><X/> Tolak</button><button disabled={busy} className="jgo" onClick={()=>act("approve")}><Check/> Setujui</button></div></>}
 {row?.state==="rejected"&&<strong>Usulan ditolak. Dua sesi awal tetap sama.</strong>}
 {saved&&topic&&<><strong className="jok">✓ Tersimpan di jadwal simulasi</strong><h2><BookOpen/> Coba latihan</h2><p>{topic.example}</p><strong>{topic.quiz}</strong><div className="ja">{topic.options.map((v,i)=><button key={v} aria-pressed={row?.answer===i} disabled={busy||row?.state==="done"} onClick={()=>act("answer",i)}>{v}</button>)}</div>
 {row?.state==="done"&&<p className="jlog">{row.answer===topic.answer?"Tepat!":"Coba perhatikan langkahnya."} {topic.why}</p>}</>}
 {row?.state!=="pending"&&<button disabled={busy} onClick={()=>act("reset")}><RotateCcw/> Ulangi demo</button>}</>}
 {error&&<p role="alert">{error} <a href="/juri">Muat ulang</a></p>}
 </article></div></main>
}