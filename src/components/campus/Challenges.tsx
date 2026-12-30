import { useEffect, useState } from "react";
import { Copy, Swords } from "lucide-react";
import { request, useLive, type Person } from "./Activity";
import { Modal } from "./ui";
import { computeRankFromXp } from "@/lib/study/rank-system";

type Duel = {
 id:string;peer:string;incoming:boolean;name:string;tier:string;publicMatch:boolean;
 score:number|null;rival:number|null;
 questions:{prompt:string;choices:number[]}[];
};
export function Challenges({peer,player,mode}:{peer?:string;player:{id:string;xp:number;isPublicProfile:boolean};mode:string}) {
 const {data,error,load}=useLive<{waiting:number;matches:Duel[]}>("duels",12000);
 const [search,type]=useState(""),[query,find]=useState(""),[note,say]=useState(""),[busy,lock]=useState(false);
 const [match,open]=useState<Duel>(),[answers,save]=useState<number[]>([]);
 const [target,focus]=useState(peer===player.id?"":peer||"");
 const pub=mode==="Publik";
 const rank=computeRankFromXp(player.xp);
 useEffect(()=>{const t=setTimeout(()=>find(search.trim()),300);return ()=>clearTimeout(t)},[search]);
 useEffect(()=>say(""),[mode]);
 const people=useLive<Person[]>(pub?"":"opponents&id="+encodeURIComponent(target)+"&q="+encodeURIComponent(query));
 const rows=(data?.matches||[]).filter(d=>!!d.publicMatch===pub)
   .sort((a,b)=>Number(a.score!==null)-Number(b.score!==null)||Number(b.peer===target)-Number(a.peer===target));
 const q=match?.questions[answers.length];
 const waiting=(data?.waiting||0)>0;
 async function submit(payload:object){
  if(busy)return;
  lock(true);say("");
  try{
   const r=await request<{existing?:boolean}>("",payload);
   if(match){open(undefined);save([]);say("Skor tersimpan.")}
   else if(!pub)say(r.existing?"Duel kalian masih aktif.":"Tantangan terkirim ke notifikasi teman.");
   await load();
  }catch(e){say((e as Error).message)}finally{lock(false)}
 }
 if(!player.isPublicProfile)return <section className="paper stack"><p>Aktifkan profil publik untuk bermain bersama anggota lain, atau pilih Bot.</p><a className="btn" href="#edit-profil">Edit profil</a></section>;
 return <section className="paper stack duelDesk">
 <div className="row wrap between"><h2><Swords/> {pub?"Arena publik":"Duel teman"}</h2><span className="tag mint">{rank.tierName} · 5 soal</span></div>
 {pub?<><p>Temukan pemain di tier {rank.tierName}. Pencarian aktif selama dua menit atau sampai dibatalkan.</p>
 {waiting&&<b role="status">Menunggu pemain di tier kamu…</b>}
 {(waiting||!rows.some(d=>d.score===null))&&<button className="yellow" disabled={!data||busy} onClick={()=>submit({action:"queueDuel",join:!waiting})}>{waiting?"Batalkan pencarian":"Cari lawan"}</button>}</>:<>
 <p>Teman boleh berbeda tier. Kalian mengerjakan soal yang sama sesuai tier penantang, tanpa XP.</p>
 <div className="row wrap">
 <input className="grow" type="search" placeholder="Cari nama teman" aria-label="Cari nama teman" value={search} onChange={e=>{type(e.target.value);focus("")}}/>
 <button onClick={async()=>{try{await navigator.clipboard.writeText(location.origin+"/dashboard#battle/"+player.id);say("Tautan disalin. Kirim ke teman yang sudah masuk agar bisa menantangmu.")}catch{say(location.origin+"/dashboard#battle/"+player.id)}}}><Copy size={17}/> Salin tautan duel</button>
 {target&&<button onClick={()=>focus("")}>Semua teman</button>}
 </div>
 <div className="duelPeople">
 {people.data?.map(p=>{
 const active=rows.find(d=>d.peer===p.id&&(d.score===null||d.rival===null));
 return <div key={p.id} className="row between"><div><b>{p.displayName}</b><small>{computeRankFromXp(p.totalXp).fullRankLabel}</small></div>
 <button className="yellow" disabled={busy||!data||active?.score!=null} onClick={()=>active?(open(active),save([]),say("")):submit({action:"invite",id:p.id})}>{active?active.score===null?"Main":"Menunggu":"Tantang"}</button></div>})}
 {people.data?.length===0&&<p>Teman belum ditemukan. Coba nama lain atau bagikan tautan.</p>}
 </div></>}
 {(note||error||people.error)&&<p role="status">{note||error||people.error}</p>}
 {rows.length>0&&<h3>Pertandinganmu</h3>}
 {rows.map(d=><div key={d.id} className="row between wrap duelRow"><div><b>{d.name}</b><small>{d.tier||"Duel"} · {pub?"Publik":d.incoming?"Undangan masuk":"Tantanganmu"}</small></div>
 {d.score===null?<button disabled={busy} className="blue" onClick={()=>{save([]);open(d);say("")}}>Main sekarang</button>:<b>Kamu {d.score}/5 · {d.rival===null?"Menunggu lawan":d.rival+"/5 lawan · "+(d.score===d.rival?"Seri":d.score>d.rival?"Menang":"Kalah")}</b>}</div>)}
 {match&&q&&<Modal variant="floatSheet gameSheet" title={"Duel dengan "+match.name} close={()=>open(undefined)}>
 <div className="sheetScroll stack"><b>Soal {answers.length+1} dari 5</b><progress value={answers.length+1} max={5}/>
 <h3>{q.prompt}</h3>
 <div className="duelChoices">{q.choices.map((v,i)=><button key={v} disabled={busy} onClick={()=>answers.length===4?submit({action:"submitDuel",id:match.id,answers:[...answers,i]}):save([...answers,i])}>{v}</button>)}</div>
 {note&&<p role="alert">{note}</p>}</div></Modal>}
 </section>
}
