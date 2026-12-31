import {Arcade} from "./Arcade";
import type {Action} from "./boxing";
import { useEffect, useState,useRef } from "react";
import { Copy, Swords } from "lucide-react";
import { request, useLive, type Person } from "./Activity";
import {ChoiceGrid} from "./practice";
import { Modal, Progress } from "./ui";
import { computeRankFromXp } from "@/lib/study/rank-system";

type Duel = {
 id:string;peer:string;incoming:boolean;name:string;tier:string;publicMatch:boolean;
 mine:{answered:number;hits:number};other:{answered:number;hits:number};
 score:number|null;rival:number|null;
 questions:{prompt:string;choices:number[]}[];
};
export function Challenges({peer,player,mode}:{peer?:string;player:{id:string;xp:number;isPublicProfile:boolean};mode:string}) {
 const {data,error,load}=useLive<{waiting:number;matches:Duel[]}>("duels",12000);
 const [search,type]=useState(""),[query,find]=useState(""),[note,say]=useState(""),[busy,lock]=useState(false);
 const [selected,open]=useState<Duel>();
 const [punch,animate]=useState<Action>();
 const match=data?.matches.find(d=>d.id===selected?.id);
 const previous=useRef<{id:string;hits:number;answered:number}|undefined>(undefined);
 useEffect(()=>{
   if(!match){previous.current=undefined;return}
   const prev=previous.current;
   if(prev?.id===match.id&&match.other.answered>prev.answered)
     animate({side:"red",correct:match.other.hits>prev.hits,hand:prev.answered%2,start:performance.now()});
   previous.current={id:match.id,...match.other};
 },[match]);
 const [target,focus]=useState(peer===player.id?"":peer||"");
 const pub=mode==="Publik";
 const rank=computeRankFromXp(player.xp);
 useEffect(()=>{const t=setTimeout(()=>find(search.trim()),300);return ()=>clearTimeout(t)},[search]);
 useEffect(()=>say(""),[mode]);
 const people=useLive<Person[]>(pub?"":"opponents&id="+encodeURIComponent(target)+"&q="+encodeURIComponent(query));
 const rows=(data?.matches||[]).filter(d=>!!d.publicMatch===pub)
   .sort((a,b)=>Number(a.score!==null)-Number(b.score!==null)||Number(b.peer===target)-Number(a.peer===target));
 const index=match?.mine.answered??0;
 const q=match?.questions[index];
 async function answer(choice:number){
  if(busy||!match)return;
  lock(true);say("");
  try{
   const result=await request<{correct:boolean}>("",{action:"playRound",id:match.id,index,choice});
   animate({side:"blue",hand:index%2,start:performance.now(),correct:result.correct});
   say(result.correct?"Tepat! Satu poin untukmu.":"Belum tepat. Jawaban sudah tercatat.");
  }catch(e){say((e as Error).message)}finally{await load();lock(false)}
 }
 const waiting=(data?.waiting||0)>0;
 async function submit(payload:object){
  if(busy)return;
  lock(true);say("");
  try{
   const r=await request<{existing?:boolean}>("",payload);
   if(!pub)say(r.existing?"Duel kalian masih aktif.":"Tantangan terkirim ke notifikasi teman.");
   await load();
  }catch(e){say((e as Error).message)}finally{lock(false)}
 }
 if(!player.isPublicProfile)return <section className="paper stack"><p>Aktifkan profil publik untuk bermain bersama anggota lain, atau pilih Bot.</p><a className="btn" href="#edit-profil">Edit profil</a></section>;
 function panel(name:string,progress:Duel['mine'],score:number|null,right=false){
 const hits=score??progress.hits;
 return <div className="player stack compact-gap">
 <strong>{name}</strong><b key={hits}>{hits} / 5 poin</b>
 <Progress value={hits/5} theme={right?"danger":"royal"}/>
 <div className="checks">{Array.from({length:5},(_,i)=><span key={i} className={i<progress.answered?"played":""}>{i+1}</span>)}</div>
 <small>{score!==null?"Selesai":progress.answered+" / 5 dijawab"}</small></div>
 }
 return <section className="stack duelDesk">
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
 <button className="yellow" disabled={busy||!data||active?.score!=null} onClick={()=>active?(open(active),animate(undefined),say("")):submit({action:"invite",id:p.id})}>{active?active.score===null?"Main":"Menunggu":"Tantang"}</button></div>})}
 {people.data?.length===0&&<p>Teman belum ditemukan. Coba nama lain atau bagikan tautan.</p>}
 </div></>}
 {(note||error||people.error)&&<p role="status">{note||error||people.error}</p>}
 {rows.length>0&&<h3>Pertandinganmu</h3>}
 {rows.map(d=><div key={d.id} className="row between wrap duelRow"><div><b>{d.name}</b><small>{d.tier||"Duel"} · {pub?"Publik":d.incoming?"Undangan masuk":"Tantanganmu"}</small></div>
 {d.score===null?<button disabled={busy} className="blue" onClick={()=>{animate(undefined);open(d);say("")}}>Main sekarang</button>:<b>Kamu {d.score}/5 · {d.rival===null?"Menunggu lawan":d.rival+"/5 lawan · "+(d.score===d.rival?"Seri":d.score>d.rival?"Menang":"Kalah")}</b>}</div>)}
 {match&&<Modal variant="floatSheet gameSheet liveDuel" title={(pub?"Arena publik":"Duel teman")+" · "+match.tier} close={()=>open(undefined)}>
 <div className="sheetScroll duel stack">
 <div className="paper stage">
 {panel("Kamu",match.mine,match.score)}
 <div className="ring-area"><Arcade mine={match.score??match.mine.hits} rival={match.rival??match.other.hits} max={5} action={punch}/>
 {punch&&<b key={punch.start} className={"pointFlash "+(punch.correct?"yellow":"pink")}>{punch.side==="blue"?"Kamu":"Lawan"} {punch.correct?"+1":"meleset"}</b>}</div>
 {panel(match.name,match.other,match.rival,true)}
 </div>
 <div className="paper stack battle-question">
 {q?<><h3 aria-live="polite" key={index}><span className="roundTag">{index+1} / 5</span> {q.prompt}</h3>
 <ChoiceGrid key={index} choices={q.choices.map(String)} locked={busy} pick={answer}/>
 </>:<><h3 className="liveResult">{match.rival===null?"Menunggu lawan":match.rival===match.score?"Seri":match.score!>match.rival?"Kamu menang!":"Lawan menang"}</h3><button onClick={()=>open(undefined)}>Kembali ke lobi</button></>}
 <small role="status">{busy?"Mencatat jawaban…":error||note||"Skor diperbarui setiap ronde."}</small>{error&&<button onClick={load}>Muat ulang progres</button>}</div></div></Modal>}
 </section>
}
