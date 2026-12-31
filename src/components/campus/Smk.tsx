import {useEffect,useState} from "react";
import {ArrowRight,ChevronLeft,CheckCircle2} from "lucide-react";
import {smk} from "@/lib/study/smk";
import {library,visible,bank,draw,termName} from "@/lib/study/workbooks";

function Reading({value,terms}:{value:string;terms:string[][]}){
 const [open,show]=useState<number>();
 const dict=new Map(terms.map(([word,meaning])=>[word.toLowerCase(),meaning]));
 const words=[...dict.keys()].sort((a,b)=>b.length-a.length).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,"\\function ids"));
 const parts=value.split(new RegExp("(?<![\\p{L}\\p{N}])("+words.join("|")+")(?![\\p{L}\\p{N}])","giu"));
 return <>{parts.map((part,i)=>i%2?<span key={i}><button type="button" className="termHint" aria-expanded={open===i} onClick={()=>show(open===i?undefined:i)}>{part}</button>{open===i&&<span className="termMeaning" role="status"> ({dict.get(part.toLowerCase())})</span>}</span>:part)}</>
}
function ids(key:string){
 try{
  const v=JSON.parse(localStorage.getItem(key)||"[]");
  return Array.isArray(v)?v.filter(x=>typeof x==="string") as string[]:[];
 }catch{return []}
}
export function Smk({id,user}:{id?:string;user:string}){
 const topic=library.find(t=>t.id===id);
 const old=smk.find(t=>t.id===id);
 const key="smk:v1:"+user;
 const recent=key+":last:"+id;
 const [done,mark]=useState<string[]>([]);
 const [warn,warning]=useState(false);
 const [limit,more]=useState(18);
 const [filters,set]=useState(["","","","",""]);
 const [school,grade,semester,group,query]=filters;
 const [quiz,prepare]=useState<ReturnType<typeof draw>>([]);
 const [stage,next]=useState(0),[choice,pick]=useState<number>();
 const [notes,write]=useState("");
 const [missed,miss]=useState<number[]>([]);
 useEffect(()=>{
  mark(ids(key));
  try{const saved=JSON.parse(sessionStorage.getItem(key+":filter")||"null");if(Array.isArray(saved)&&saved.length===5&&saved.every(s=>typeof s==="string"))set(saved)}catch{}
 },[key]);
 function filter(values:string[]){
  more(18);set(values);try{sessionStorage.setItem(key+":filter",JSON.stringify(values))}catch{}
 }
 const rows=library.filter(t=>visible(t,school)&&t.term.startsWith(grade)&&t.term.endsWith(semester)&&
 (!group||(group==="bidang")===(t.track==="field"))&&
 [t.subject,t.title,...[...t.points,...t.glossary].map(p=>p[0])].join(" ").toLowerCase().includes(query.toLowerCase().trim()));
 if(!topic)return <div className="smk stack">
 <header className="sea stack"><small>SMA · MA · SMK · MAK</small><h1>Buku latihan</h1>
 <p>{library.filter(t=>t.track!=="field").length} bab pelajaran dan {library.filter(t=>t.track==="field").length} pengantar bidang keahlian. Pilih bab untuk membaca dan berlatih tanpa unggah.</p>
 <small>Materi rintisan. Kelas dan semester hanya saran belajar. Ikuti urutan dari gurumu.</small></header>
 <div className="paper stack bookFilters">
 <input type="search" aria-label="Cari bab" placeholder="Cari mapel, bab, atau istilah" value={query} onChange={e=>filter([...filters.slice(0,4),e.target.value])}/>
 <div>{[["Sekolah","SMA","MA","SMK","MAK"],["Kelas","10","11","12"],["Semester","Ganjil","Genap"],["Kategori","Pelajaran","Bidang keahlian"]].map(([label,...opts],i)=>
 <label key={label}>{label}<select value={filters[i]} onChange={e=>filter(filters.map((v,j)=>j===i?e.target.value:v))}><option value="">Semua</option>{opts.map((o,j)=><option key={o} value={i===2?["a","b"][j]:i===3?["mapel","bidang"][j]:o}>{o}</option>)}</select></label>)}</div>
 <div className="row between wrap"><b>{rows.length} bab · {rows.filter(t=>done.includes(t.id)).length} selesai di sini</b><button onClick={()=>filter(["","","","",""])}>Atur ulang</button></div></div>
 {!rows.length&&<p className="paper">Belum ada bab untuk pilihan ini. Coba tampilkan semua semester atau atur ulang penyaring.</p>}
 <div className="smkList">{rows.slice(0,limit).map(t=><a key={t.id} href={"#materi/smk/"+t.id}><span>{t.track==="field"?"⚙":t.term.slice(0,2)}</span><div><small>{t.subject}</small><h3>{t.title}</h3><small>{termName(t)} · {done.includes(t.id)?"Ulangi":"Buka"}</small></div>{done.includes(t.id)?<CheckCircle2/>:<ArrowRight/>}</a>)}</div>{rows.length>limit&&<button onClick={()=>more(limit+18)}>Lihat {Math.min(18,rows.length-limit)} bab berikutnya</button>}</div>;
 const book=topic;
 const terms=[...book.points,...book.glossary];
 const read=(value:string)=><Reading value={value} terms={terms}/>;
 function go(n:number){pick(undefined);next(n);window.scrollTo(0,0)}
 function start(){
  const last=ids(recent);
  const batch=draw(book,last.length===6?last:[]);
  try{localStorage.setItem(recent,JSON.stringify(batch.map(q=>q.prompt)))}catch{warning(true)}
  prepare(batch);miss([]);go(2);
 }
 const index=stage-2,q=quiz[index];
 function finish(){
  const list=Array.from(new Set([...ids(key),...done,book.id]));
  mark(list);try{localStorage.setItem(key,JSON.stringify(list))}catch{warning(true)}
  go(stage+1);
 }
 return <div className="smk stack">
 <a href="#materi/smk" className="btn"><ChevronLeft/>Kembali ke buku latihan</a>
 <header className="sea stack"><small>{book.subject} · {termName(book)} · Rintisan</small><h2>{book.title}</h2>
 <progress value={stage+1} max={9}/></header>
 <section className="paper stack workbook">
 {stage===0?<><h3>Pahami konsep</h3><small>Ketuk istilah bergaris bawah untuk melihat artinya.</small><strong>{read(book.lead)}</strong>
 {old&&<><p>{read(old.intro)} {read(old.concept)}</p><details><summary>{old.term}</summary>{old.definition}</details></>}
 {book.points.map(([name,meaning,example],i)=><article key={name}><h3>{i+1}. <bdi>{name}</bdi></h3><div>{read(meaning)}</div><p><b>Contoh</b> · {read(example)}</p></article>)}
 <article><h3>Hubungkan konsep</h3><p>{read(book.depth)}</p><h3>Cek pemahaman</h3><p>{read(book.pitfall)}</p></article>
 <article><h3>Kamus bab · {terms.length} istilah</h3><dl>{terms.map(([name,meaning])=><div key={name}><dt><bdi>{name}</bdi></dt><dd>{meaning}</dd></div>)}</dl></article>
 {book.subject==="Matematika"&&book.id!=="mtk-diskon"&&<a target="_blank" rel="noopener noreferrer" href="https://repositori.kemendikdasmen.go.id/33608/1/5.%20Final%20Panduan%20Mata%20Pelajaran%20Matematika_12_09_2025_Revisi%203.pdf#page=23">Acuan topik · Panduan Matematika fase {book.term.startsWith("10")?"E":"F"} (PDF)</a>}
 <button className="yellow" onClick={()=>go(1)}>Buka lembar kerja <ArrowRight/></button></>:
 stage===1?<><h3>Terapkan pemahamanmu</h3>
 {old&&<><h3>{old.example}</h3>{old.steps.map((s,i)=><div key={i}>{i+1}. {s}</div>)}</>}
 <strong>{read(book.task)}</strong><label>Jawabanmu<textarea rows={4} value={notes} maxLength={2500} placeholder="Tulis alasan atau langkah hitungmu…" onChange={e=>write(e.target.value)}/></label>
 <small>Catatan sementara di halaman ini. Bandingkan jawabanmu sendiri.</small>
 <details><summary>Lihat contoh penyelesaian</summary><p>{read(book.solution)}</p></details>
 <small>6 soal per sesi dari {bank(book).length} variasi. Urutan pilihan diacak.</small>
 <div className="row between wrap"><button onClick={()=>go(0)}>Baca ulang</button><button className="yellow" onClick={start}>Mulai latihan</button></div></>:
 q?<><small>Soal {index+1} dari {quiz.length}</small><h3 aria-live="polite">{q.prompt}</h3>
 {q.choices.map((v,i)=><button className={choice===i?"yellow":""} aria-pressed={choice===i} key={v} disabled={choice===q.answer} onClick={()=>{pick(i);if(i!==q.answer&&!missed.includes(index))miss([...missed,index])}}><bdi>{v}</bdi></button>)}
 {choice!==undefined&&<p role="status"><b>{choice===q.answer?"Tepat! ":"Coba lagi. "}</b>{q.why}</p>}
 <button className="yellow" disabled={choice!==q.answer} onClick={()=>index===quiz.length-1?finish():go(stage+1)}>{index===quiz.length-1?"Selesaikan":"Lanjut"}</button></>:
 <><h2>Bab selesai</h2><p>{quiz.length-missed.length} dari {quiz.length} benar pada percobaan pertama.</p>
 {missed.map(i=><details key={i}><summary>Bahas soal {i+1}</summary>{quiz[i].prompt}<p>{quiz[i].why}</p></details>)}
 <button className="yellow" onClick={start}>Latihan dengan soal lain</button><button onClick={()=>go(0)}>Baca ulang</button></>}
 {warn&&<small>Penyimpanan perangkat tidak tersedia. Riwayat bisa hilang.</small>}
 </section></div>
}
