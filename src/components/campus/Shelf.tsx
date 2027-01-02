import {useEffect,useState} from "react";
import {api} from "./Study";
import {Award,Bookmark,Star,BookOpen,Download,LibraryBig} from "lucide-react";
type Review={rating:number;body:string};
type ShelfData={more:boolean;items:{mine:boolean;saved:boolean;badge:boolean;count:number;average?:string;myReview?:Review;id:string;fileName:string;fileSize:number;user:{id:string;displayName:string}}[]};
export function Shelf({owner=""}:{owner?:string}){
 const [saved,filter]=useState(false),[revision,refresh]=useState(0);
 const [query,search]=useState(""),[page,move]=useState(0),[data,set]=useState<ShelfData>(),[error,fail]=useState(false);
 useEffect(()=>{
 const abort=new AbortController();
 set(undefined);fail(false);
 const timer=setTimeout(async()=>{
 try{
 const res=await fetch("/api/campus?"+(saved?"saved=1&":"")+new URLSearchParams({shelf:owner,q:query,page:String(page)}),{signal:abort.signal,cache:"no-store"});
 if(!res.ok)throw Error();
 const result=await res.json();
 if(!abort.signal.aborted)set(result);
 }catch{if(!abort.signal.aborted)fail(true)}
 },query?300:0);
 return ()=>{clearTimeout(timer);abort.abort()};
 },[owner,page,query,saved,revision]);
 return <section className="sea stack shelf">
 <div className="row between wrap"><h2><LibraryBig/> {owner?"Modul yang dibagikan":"Rak Gratis"}</h2>
 <input type="search" aria-label="Cari modul gratis" placeholder={owner?"Cari modul":"Cari judul atau teman"} maxLength={80} value={query} onChange={e=>{search(e.target.value);move(0)}}/></div>
 {!owner&&<><div className="row wrap">{["Semua modul","Tersimpan"].map((name,i)=><button className={saved===!!i?"yellow":""} key={name} aria-pressed={saved===!!i} onClick={()=>{filter(!!i);move(0);search("")}}>{name}</button>)}</div>
 <small>{saved?"Hanya kamu yang melihat koleksi ini. Modul mengikuti izin pemiliknya.":"Simpan modul teman ke koleksi pribadi atau unduh file aslinya."}</small></>}
 {!owner&&!saved&&!page&&"fotosintesis dan respirasi tumbuhan".includes(query.trim().toLowerCase())&&<article className="strip row wrap"><BookOpen/><div className="grow"><b>Fotosintesis dan respirasi tumbuhan</b><small>SUMUHUN | Biologi | TXT</small></div><a className="btn yellow" download href="/fotosintesis.txt"><Download/> Unduh gratis</a></article>}
 {error?<p role="alert">Rak belum bisa dimuat. Coba buka lagi.</p>:!data?<p role="status">Membuka rak...</p>:<>
 {!data.items.length&&<p>{saved&&!query?"Belum ada modul tersimpan yang tersedia.":query?"Belum ada modul anggota yang cocok.":"Belum ada modul dari anggota."}</p>}
 {data.items.map(m=><article className="strip row wrap" key={m.id}>
 <BookOpen/><div className="grow" style={{minWidth:0,overflowWrap:"anywhere"}}><b>{m.fileName}</b><small>
 <a href={"#teman-belajar/"+m.user.id}>{m.user.displayName}</a>{m.badge&&<strong title="Rata-rata minimal 4 dari 3 pengulas berbeda"><Award size={17}/> Kontributor terbaik</strong>} | {Math.ceil(m.fileSize/1024)} KB</small></div>
 <a className="btn yellow" download href={"/api/campus?file="+encodeURIComponent(m.id)}><Download/> Unduh gratis</a><Feedback m={m} reload={()=>{if(saved&&data.items.length===1&&page)move(page-1);refresh(v=>v+1)}}/></article>)}
 {(page>0||data.more)&&<div className="row between"><button disabled={!page} onClick={()=>move(page-1)}>Sebelumnya</button>{page+1}<button disabled={!data.more} onClick={()=>move(page+1)}>Berikutnya</button></div>}
 </>}
 </section>
}
function Feedback({m,reload}:{m:ShelfData["items"][number];reload:()=>void}){
 const [rating,rate]=useState(m.myReview?.rating||0),[body,write]=useState(m.myReview?.body||"");
 const [busy,wait]=useState(false),[error,warn]=useState("");
 const [list,show]=useState<Review[]>([]),[more,next]=useState(false);
 async function run(work:()=>Promise<void>){
  wait(true);warn("");
  try{await work()}catch(e){warn(e instanceof Error?e.message:"Coba lagi.")}finally{wait(false)}
 }
 function change(fields:object){
  void run(async()=>{await api({id:m.id,...fields});reload()})
 }
 function read(offset:number){
  void run(async()=>{
   const res=await fetch("/api/campus?reviews="+encodeURIComponent(m.id)+"&offset="+offset,{cache:"no-store"});
   if(!res.ok)throw Error("Ulasan tidak tersedia.");
   const data=await res.json();show(offset?[...list,...data.reviews]:data.reviews);next(data.more)
  })
 }
 return <div className="moduleFeedback stack">
 {!m.mine&&<button disabled={busy} aria-pressed={m.saved} className={m.saved?"blue":""} onClick={()=>change({action:"saveModule",saved:!m.saved})}><Bookmark size={17}/>{m.saved?"Hapus dari koleksi":"Simpan ke koleksi"}</button>}
 <details onToggle={e=>{if(e.currentTarget.open&&m.count)read(0)}}>
 <summary>{m.count?"★ "+m.average+" / 5 ("+m.count+")":"Belum dinilai"} · {m.mine?"Lihat ulasan":m.myReview?"Edit ulasan":"Beri ulasan"}</summary>
 {!m.mine&&<div className="stack">
 <div className="row wrap">{[1,2,3,4,5].map(n=><button key={n} aria-label={n+" bintang"} aria-pressed={rating===n} onClick={()=>rate(n)}><Star size={19} fill={n<=rating?"#ffce28":"none"}/></button>)}</div>
 <textarea aria-label="Ulasan publik" placeholder="Apa yang membantumu? (opsional)" maxLength={500} value={body} onChange={e=>write(e.target.value)}/>
 <small>Ulasan terlihat oleh anggota tanpa nama. Jangan tulis data pribadi.</small>
 <button className="yellow" disabled={!rating||busy} onClick={()=>change({action:"reviewModule",rating,body})}>Simpan ulasan</button>
 {m.myReview&&<button disabled={busy} onClick={()=>change({action:"reviewModule",remove:true})}>Hapus ulasan</button>}
 </div>}
 {list.map((r,i)=><p key={i}><b>{r.rating}/5</b> {r.body}</p>)}
 {more&&<button disabled={busy} onClick={()=>read(list.length)}>Ulasan lain</button>}
 </details>
 {error&&<p role="alert">{error}</p>}
 </div>
}
