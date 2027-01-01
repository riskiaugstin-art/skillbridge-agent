import {useEffect,useState} from "react";
import {ArrowRight,ChevronLeft,BookOpen} from "lucide-react";
import texts from "@/lib/study/workbooks.json";
import volumes from "@/lib/study/volumes.json";

const root="#materi/smk";
const link=(id:string)=>root+"/"+id;
const byId=new Map(texts.map(t=>[t.id,t]));
const index=volumes.map(v=>({...v,chapters:v.chapters.map(c=>({
 ...c, sections:c.keys.map(k=>byId.get(k)!)
}))}));
const findBook=(id?:string)=>index.find(b=>b.id===id||b.chapters.some(c=>c.keys.includes(id||"")));

function Reading({value,terms}:{value:string;terms:string[][]}){
 const [open,show]=useState<number>();
 const dict=new Map(terms.map(([word,meaning])=>[word.toLowerCase(),meaning]));
 const words=[...dict.keys()].sort((a,b)=>b.length-a.length).map(w=>w.replace(/[.*+?^$(){}|[\]\\]/g,"\\$&"));
 const parts=value.split(new RegExp("(?<![\\p{L}\\p{N}])("+words.join("|")+")(?![\\p{L}\\p{N}])","giu"));
 return <>{parts.map((part,i)=>i%2?<span key={i}><button type="button" className="termHint" aria-expanded={open===i} onClick={()=>show(open===i?undefined:i)}>{part}</button>{open===i&&<span className="termMeaning" role="status"> ({dict.get(part.toLowerCase())})</span>}</span>:part)}</>
}

export function Smk({id,user}:{id?:string;user:string}){
 const book=findBook(id);
 const [query,search]=useState("");
 const [last,resume]=useState("");
 const [large,size]=useState(false);
 const key="reader:v1:"+user;
 useEffect(()=>{
  try{
   if(book&&book.id!==id&&id)localStorage.setItem(key,id);
   resume(localStorage.getItem(key)||"");
   size(localStorage.getItem(key+":large")==="1");
  }catch{}
  if(id)document.getElementById("readingStart")?.scrollIntoView({block:"start"});
 },[id,key,book]);
 const previous=findBook(last);
 const saved=previous?.chapters.find(c=>c.keys.includes(last));
 if(!book){
  const matches=index.filter(v=>JSON.stringify(v).toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="smk stack">
   <header className="sea stack"><small>PERPUSTAKAAN SUMUHUN</small><h1>Buku pelajaran</h1>
   <p>{index.length} buku rintisan · 5 bab per buku</p>
   <small>Matematika disusun per fase. Buku tematik menghubungkan beberapa mata pelajaran sebagai bacaan pengayaan.</small></header>
   {previous&&saved&&<a className="btn yellow" href={link(last)}>Lanjut membaca · {saved.title} <ArrowRight/></a>}
   <input type="search" aria-label="Cari buku" placeholder="Cari judul, mata pelajaran atau istilah" value={query} onChange={e=>search(e.target.value)}/>
   {!matches.length&&<p className="paper">Buku belum ditemukan. Coba kata lain.</p>}
   <div className="smkList">{matches.map(v=><a key={v.id} href={link(v.id)}><span><BookOpen/></span><div><small>{v.subject}</small><h3>{v.title}</h3><small>{v.label}</small></div><ArrowRight/></a>)}</div>
  </div>
 }
 const pos=book.chapters.findIndex(c=>c.keys.includes(id||""));
 const chapter=book.chapters[pos];
 const toc=<nav className="bookContents" aria-label="Daftar isi">{book.chapters.map((c,i)=><a key={c.title} aria-current={i===pos?"page":undefined} href={link(c.keys[0])}><b>{i+1}</b><span>{c.title}<small>{c.sections.map(t=>t.title).join(" · ")}</small></span></a>)}</nav>;
 const back=<a className="btn" href={root}><ChevronLeft/>Semua buku</a>;
 if(!chapter)return <div id="readingStart" className="smk stack">
   {back}<header className="sea stack"><small>{book.subject} · {book.label}</small><h1>{book.title}</h1><p>{book.intro}</p></header>
   <section className="paper stack"><h2>Daftar isi</h2>{toc}
   {book.id.startsWith("mat-")&&<a href="https://repositori.kemendikdasmen.go.id/33608/1/5.%20Final%20Panduan%20Mata%20Pelajaran%20Matematika_12_09_2025_Revisi%203.pdf#page=23" target="_blank" rel="noopener noreferrer">Acuan topik · Panduan Matematika fase E dan F (PDF)</a>}</section>
 </div>
 const terms=chapter.sections.flatMap(s=>[...s.points,...s.glossary]);
 const read=(value:string,local=terms)=><Reading value={value} terms={local}/>;
 return <div id="readingStart" className="smk stack">
  <div className="row between wrap"><a className="btn" href={link(book.id)}><ChevronLeft/>Daftar isi</a>
   <button aria-pressed={large} onClick={()=>{size(!large);try{localStorage.setItem(key+":large",large?"0":"1")}catch{}}}>{large?"Huruf normal":"Perbesar huruf"}</button></div>
  <article className={"paper workbook readerPage"+(large?" largeText":"")}>
   <small>{book.subject} · Bab {pos+1} dari {book.chapters.length}</small>
   <h1>{chapter.title}</h1><p className="readerGoal">{chapter.goal}</p>
   <small>Ketuk istilah bergaris bawah untuk membaca artinya.</small>
   {chapter.lead&&<p>{read(chapter.lead)}</p>}
   <h2>{chapter.h1}</h2><p>{read(chapter.body)}</p>
   {chapter.sections.map((s,i)=>{
    const local=[...s.points,...s.glossary];
    return <section key={s.id}>
     <h2>{String.fromCharCode(65+i)}. {s.title}</h2>
     <p>{read(s.lead,local)}</p>
     {s.points.map(([term,meaning,example])=><div key={term}><h3><bdi>{term}</bdi></h3><p>{read(meaning,local)}</p><p className="bookExample"><b>Contoh</b> · {read(example,local)}</p></div>)}
     <p>{read(s.depth,local)}</p><aside>{read(s.pitfall,local)}</aside>
     <details><summary>Kamus · {local.length} istilah</summary><dl>{local.map(([t,m])=><div key={t}><dt><bdi>{t}</bdi></dt><dd>{m}</dd></div>)}</dl></details>
    </section>
   })}
   <h2>{chapter.h2}</h2><p>{read(chapter.detail)}</p>
   <div className="readerTable" role="region" aria-label={chapter.caption} tabIndex={0}>
    <table><caption>{chapter.caption}</caption>
    <thead><tr>{chapter.table[0].map(t=><th key={t} scope="col">{t}</th>)}</tr></thead>
    <tbody>{chapter.table.slice(1).map(row=><tr key={row[0]}>{row.map((t,i)=><td key={i}><bdi>{t}</bdi></td>)}</tr>)}</tbody></table>
   </div>
   <p>{read(chapter.interpretation)}</p>
   <h2>Contoh penerapan</h2>
   <p>{read(chapter.caseStudy)}</p>
   <section className="bookRecap"><h2>Rangkuman</h2><p>{read(chapter.summary)}</p>{chapter.sections.map(s=><div key={s.id}><h3>{s.title}</h3><ul>{s.points.map(([t,m])=><li key={t}><bdi><b>{t}</b></bdi> · {m}</li>)}</ul></div>)}</section>
   <div className="row between wrap">{pos>0?<a className="btn" href={link(book.chapters[pos-1].keys[0])}>Bab sebelumnya</a>:back}
   <a className="btn yellow" href={link(book.chapters[pos+1]?.keys[0]||book.id)}>{pos===4?"Daftar isi":"Bab berikutnya"}<ArrowRight/></a></div>
  </article>
 </div>
}
