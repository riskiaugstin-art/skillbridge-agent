import {useMemo,useState} from "react";
import {chapters,extract,glossary,levels} from "@/lib/study/ebook";
import type {Lesson} from "@/lib/study/practice";
import {api} from "./Study";
import styles from "./ebook.module.css";

type Reading={section:number;level:number;done:number[];marks:number[]};
function initial(key:string,count:number):Reading{
  try{
    const r=JSON.parse(localStorage.getItem(key)||"null");
    const valid=(i:number)=>Number.isInteger(i)&&i>=0&&i<count;
    if(r&&valid(r.section)&&[0,1,2].includes(r.level)&&Array.isArray(r.done)&&Array.isArray(r.marks))
      return {...r,done:r.done.filter(valid),marks:r.marks.filter(valid)};
  }catch{}
  return {section:0,level:1,done:[],marks:[]};
}
function Figure({url,page}:{url:string;page:number}){
  const [error,fail]=useState(false);
  return <details><summary>Lihat ilustrasi atau halaman asli</summary>
    {error?<p>Pratinjau tidak tersedia. Buka file asli di halaman {page}.</p>:<img loading="lazy" alt={"Tampilan sumber halaman "+page} src={url} onError={()=>fail(true)}/>}
  </details>;
}
function Explain({id,point}:{id:string;point:number}){
  const [answer,set]=useState(""),[busy,wait]=useState(false);
  return <div>
    <button disabled={busy} onClick={async()=>{
      if(answer){set("");return;}
      wait(true);
      try{
        const r=await api({action:"tool",id,point,mode:"tanya",term:"Jelaskan konsep utama dengan bahasa sederhana, hubungannya dan contoh sehari-hari. Tandai contoh tambahan.",local:true});
        set(r.reply||r.message||"Coba lagi nanti.");
      }catch{set("Belum ada jawaban. Tutup lalu coba lagi.");}finally{wait(false);}
    }}>{busy?"Qwen sedang menjelaskan…":answer?"Tutup penjelasan":"Jelaskan dengan AI lokal"}</button>
    {answer&&<aside><b>Tambahan AI · Periksa dengan sumber</b><p>{answer}</p></aside>}
  </div>;
}
export function Ebook({lesson,owner,desk}:{lesson:Lesson;owner:string;desk:(i:number,w:string)=>void}){
  const {points,id}=lesson;
  const list=useMemo(()=>chapters(points),[points]);
  const words=useMemo(()=>glossary(points),[points]);
  const key="ebook:v1:"+owner+":"+id;
  const [r,set]=useState(()=>initial(key,list.length));
  const [error,warn]=useState(false);
  const [filter,search]=useState("");
  const active=list[r.section];
  if(!active)return <p>Belum ada teks yang terbaca. Buka file asli untuk memeriksa dokumen.</p>;
  function save(next:Reading){
    set(next);
    try{localStorage.setItem(key,JSON.stringify(next));}catch{warn(true);}
  }
  function move(section:number,done=r.done){
    save({...r,section,done});
    document.getElementById("book-start")?.scrollIntoView({block:"start"});
  }
  const marked=r.marks.includes(r.section);
  const done=Array.from(new Set([...r.done,r.section]));
  const matches=words.filter(w=>w.term.toLowerCase().includes(filter.toLowerCase()));
  return <div className={styles.book} id="book-start">
    <small>{r.done.length} dari {list.length} bagian selesai · Tersimpan di perangkat ini</small>
    <progress value={r.done.length} max={list.length}/>
    {error&&<p role="alert">Perangkat tidak dapat menyimpan progres.</p>}
    <div className={styles.choices}>{levels.map((name,i)=><button key={name} aria-pressed={r.level===i} onClick={()=>save({...r,level:i})}>{name}</button>)}</div>
    <small>{["Kalimat inti tiap topik.","Inti dan rincian pendukung tiap topik.","Lebih banyak rincian dan konteks asli tiap topik."][r.level]} Panjang mengikuti isi sumber.</small>
    <details><summary>Daftar isi · {list.length} bagian</summary>
      {list.map((c,i)=><button key={i} aria-current={r.section===i?"step":undefined} onClick={e=>{e.currentTarget.closest("details")?.removeAttribute("open");move(i)}}>
      {r.done.includes(i)?"✓ ":""}{r.marks.includes(i)?"★ ":""}{i+1}. {c.title} · Hal. {points[c.start].page}</button>)}
    </details>
    <details><summary>Glosarium sumber · {words.length} istilah</summary>
      <input placeholder="Cari istilah" aria-label="Cari istilah" value={filter} onChange={e=>search(e.target.value)}/>
      {!matches.length&&<p>Tidak ada definisi yang cocok. Gunakan Arti kata pada topik.</p>}
      {matches.slice(0,30).map(w=><p key={w.term}><b>{w.term}</b> — {w.meaning} <button onClick={()=>desk(w.index,w.term)}>Hal. {points[w.index].page} ↗</button></p>)}
      {matches.length>30&&<small>30 hasil pertama. Persempit pencarian untuk melihat istilah lain.</small>}
    </details>
    <div className="row between wrap"><b>{active.auto?"Bagian otomatis":"Bab terdeteksi"} · {r.section+1}/{list.length}</b>
      <button aria-pressed={marked} onClick={()=>save({...r,marks:marked?r.marks.filter(x=>x!==r.section):[...r.marks,r.section]})}>{marked?"★ Ditandai":"☆ Tandai"}</button></div>
    {points.slice(active.start,active.end).map((p,n)=>{
      const i=n+active.start,lines=extract(p,r.level);
      return <article key={i}>
        <small>SUMBER · HAL. {p.page} / TOPIK {i+1}</small><h2>{p.title}</h2>
        {(lines.length?lines:[p.text]).map((line,j)=><p key={j}>{line}</p>)}
        {lines.length>0&&lines.join(" ")!==p.text&&<details open={r.level===2} key={r.level}><summary>Konteks asli</summary><p>{p.text}</p></details>}
        {(!n||points[i-1].page!==p.page)&&<Figure page={p.page} url={"/api/campus?file="+encodeURIComponent(id)+"&illustration="+p.page}/>}
        <div className="row wrap"><Explain id={id} point={i}/><button onClick={()=>desk(i,"")}>Arti kata & referensi</button></div>
      </article>;
    })}
    <div className="row between wrap"><button disabled={!r.section} onClick={()=>move(r.section-1)}>Kembali</button>
      <button className="yellow" onClick={()=>move(Math.min(r.section+1,list.length-1),done)}>{r.section+1<list.length?"Selesai & lanjut":"Tandai selesai"}</button></div>
  </div>;
}
