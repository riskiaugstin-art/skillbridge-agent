import {Ebook} from "./Ebook";
import {PointPicker} from "./PointPicker";
import {SavedAnalysis} from "./SavedAnalysis";
import {briefGroups, factKind, summaryFacts, type Brief} from "@/lib/study/brief";
import {Shelf} from "./Shelf";
import {ReaderTools} from "./ReaderTools"
import { useState, useEffect, useRef, useMemo } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CloudUpload,
  Download,
  FileText,
  Search,
  Send,
  Sparkles,
} from "lucide-react";
import type { Lesson } from "@/lib/study/practice";
import type { Home } from "@/lib/study/campus";
import { catalog,friends,go } from "./model";
import { api, type Task } from "./Study";
import {Smk} from "./Smk";
import { Tabs } from "./ui";
const status = [
  ["UPLOADED", "Menunggu"],
  ["READY", "Selesai"],
  ["ARCHIVED", "Ditolak"],
  ["PROCESSING", "Diproses"],
  ["FAILED", "Gagal"],
];
function Summary({lesson,focus,preview=false}:{lesson:Lesson;focus:number|null;preview?:boolean}){
  const groups=useMemo(()=>briefGroups(lesson.points,focus),[lesson.points,focus]);
  const [result,show]=useState<Brief>();
  const [retry,again]=useState(0);
  const needsModel=groups.some(group=>group.length>1);
  useEffect(()=>{
    if(!needsModel)return;
    let active=true;
    show(undefined);
    const timer=setTimeout(()=>{
      api({action:"brief",id:lesson.id,focus}).then(data=>{if(active)show(data)})
        .catch(()=>{if(active)show({source:"busy",selected:[]})});
    },350);
    return ()=>{active=false;clearTimeout(timer)};
  },[lesson.id,focus,needsModel,retry]);
  const facts=summaryFacts(lesson.points,groups,result);
  const evidence=({text,details}:typeof facts[number])=><>
    <p>{text}</p>
    {details.map(detail=><p key={detail} className="briefDetail"><strong>{factKind(detail)}</strong> {detail}</p>)}
  </>;
  const busy=needsModel&&!result;
  return <div className="lessonBrief">
    {facts.length>0&&<div className="briefLabel" role="status" aria-busy={busy}>
      {busy?"Menampilkan kutipan sambil Qwen memilih kalimat inti…":result?.source==="qwen"?"Kalimat inti pilihan Qwen lokal":result?.source==="busy"?"Qwen belum tersedia. Menampilkan kutipan sumber.":"Kutipan sumber"}
    </div>}
    {result?.source==="busy"&&<button type="button" onClick={()=>again(n=>n+1)}>Coba Qwen lagi</button>}
    {focus===null?<>
      {!facts.length&&<p>Belum ada kalimat lengkap yang bisa diringkas. Pilih topik untuk membaca sumber.</p>}
      {facts.map(fact=>{
        const {point,text}=fact;
        const p=lesson.points[point];
        return <article key={point} className="briefFact">
          <small>Halaman {p.page} · Topik {point+1}</small>
          {p.title!==text&&!p.title.endsWith("…")&&<h2>{p.title}</h2>}
          {evidence(fact)}
          {!preview&&<a href={"#review/"+lesson.id+"/"+point}>Baca topik <ArrowRight size={16}/></a>}
        </article>
      })}
    </>:<article className="briefFact">
      <small>Halaman {lesson.points[focus].page} · Topik {focus+1}</small>
      {facts.length>0?evidence(facts[0]):<p>Belum ada kalimat yang cukup jelas. Buka teks sumber untuk memeriksa bagian ini.</p>}
    </article>}
  </div>
}

function Read({ l, start, ai,owner }: {owner:string; l: Home["lessons"][number]; start: number|null; ai: boolean }) {
  const [desk,openDesk]=useState<{i:number;word:string}|null>(null);
  const jump=(n:number)=>go("review/"+l.id+"/"+n);
  const point=start===null?null:l.points[start];
  const source=useRef<HTMLDivElement>(null);
  return (
    <>
      <div className="readerBar row between wrap">
        <a href="#materi" aria-label="Kembali ke Materi"><ArrowLeft /> Materi</a>
        <a href={"/api/campus?file=" + l.id} className="btn"><Download size={16}/> File asli</a>
      </div>
      {desk&&<ReaderTools lesson={l} point={desk.i} word={desk.word} close={()=>openDesk(null)}/>}
      <div className="readGrid">
        <div className="bluePanel pointNav" id="poin-nav">
          {point&&<a className="btn" href={"#review/"+l.id}>Ringkasan modul</a>}
          <PointPicker points={l.points} current={start??-1} pick={jump}/>
          {start===null?<button className="yellow" onClick={()=>jump(0)}>Mulai dari awal <ArrowRight size={16}/></button>:
          <div className="row between">
            <button disabled={!start} onClick={()=>jump(start-1)}>Sebelumnya</button>
            <button disabled={start+1>=l.points.length} onClick={()=>jump(start+1)}>Lanjut</button>
          </div>}
        </div>
        <section className="readerSheet stack">
          <h1>{point?point.title:l.fileName}</h1>
          {start===null&&<Ebook lesson={l} owner={owner} desk={(i,word)=>openDesk({i,word})}/>}
          <div ref={source} className="lessonBrief">
            {start!==null&&<Summary key={l.id+"/"+start} lesson={l} focus={start}/>}
            {start===null&&l.hasAnalysis&&<SavedAnalysis id={l.id}/>}
            {start!==null&&point&&<>
              <details><summary>Baca teks sumber · Hal. {point.page}</summary><p>{point.text}</p></details>
              <div className="briefActions">
                <button onClick={()=>{const sel=window.getSelection();openDesk({i:start,word:sel?.anchorNode&&source.current?.contains(sel.anchorNode)?sel.toString().trim().slice(0,150):""})}}>Arti kata & ringkasan</button>
                <a className="btn" href={"#ai/"+l.id+"/"+start}>{ai?<Sparkles size={16}/>:<Search size={16}/>}{ai?"Tanya AI":"Cari di modul"}</a>
                <a href={"#latihan/"+l.id+"/"+start} className="btn yellow">Latihan topik ini</a>
              </div>
              {start+1<l.points.length&&<button onClick={()=>jump(start+1)}>Topik berikutnya <ArrowRight size={16}/></button>}
            </>}
          </div>
        </section>
      </div>
    </>
  );
}
type Messages = Record<string, { q: string; a: string; source?: { point: number; page: number; quote: string } }[]>;
export const example =
  "Fotosintesis. Tumbuhan hijau menggunakan energi cahaya matahari untuk menghasilkan glukosa. Akar menyerap air dari tanah dan daun mengambil karbon dioksida dari udara. Proses fotosintesis berlangsung di kloroplas yang mengandung pigmen klorofil. Oksigen dilepaskan sebagai hasil samping.\n\nRespirasi sel. Sel menggunakan oksigen untuk memecah glukosa dan menghasilkan energi. Mitokondria berperan dalam respirasi aerob. Hasil samping respirasi meliputi air dan karbon dioksida.";
export function Library({
  page,
  id,
  index,
  data,
  run,
  busy,
  reload,
}: {
  page: string;
  id: string;
  index: string;
  data: Home;
  run: Task;
  busy: boolean;
  reload: () => Promise<void>;
}) {
  const [query, search] = useState(""),
    [file, select] = useState<File>(),
    [drag, hover] = useState(false),
    [loading, mark] = useState("");
  const guest=data.user.id.startsWith("guest_");
  const [sharing,share]=useState<File>();
  const [consent,agree]=useState<File>();
  const [preview,previewAt]=useState(0);
  const [depth,chooseDepth]=useState(1);
  const [visual, enableVisual] = useState(false);
  const [history, save] = useState<Messages>({});
  const lesson = data.lessons.find((x) => x.id === id);
  const input = useRef<HTMLInputElement>(null);
  const processing = data.lessons.some((l) => l.status === "PROCESSING");
  const send = (f: File) =>
    run(async () => {
      const form = new FormData();
      form.set("file", f);
      if(sharing===f && consent===f){form.set("visibility","public");form.set("rights","yes")}
      form.set(
        "moduleName",
        f.name
          .replace(/\.[^.]+$/, "")
          .trim()
          .slice(0, 120) || f.name,
      );
      form.set("reviewRequired", "yes");
      if (visual) form.set("visual", "yes");
      mark(f.name);
      try {
        const uploaded=await api(form);
        if(uploaded?.document?.id){
          try{localStorage.setItem("ebook:v1:"+data.user.id+":"+uploaded.document.id,JSON.stringify({section:0,level:depth,marks:[],done:[]}));}catch{}
        }
        await reload();
        select(undefined);share(undefined);agree(undefined);
        enableVisual(false);
        search("");
        if(location.hash==="#upload"||location.hash.startsWith("#materi"))go("materi/PROCESSING");
      } catch (e) {
        await reload();
        throw e;
      } finally {
        mark("");
      }
    });
  if (
    lesson &&
    lesson.status === "READY" &&
    ["review", "ai", "periksa"].includes(page)
  ) {
    if(!lesson.points.length)return <div className="paper stack">Teks belum terbaca.{lesson.hasAnalysis&&<SavedAnalysis id={lesson.id}/>}<a className="btn" href={"/api/campus?file="+lesson.id}>Periksa file asli</a></div>;
    const point = lesson.points[Number(index)] ? Number(index) : 0,
      source = lesson.points[point],
      key = id + "-" + point;
    if (page !== "ai")
      return <Read owner={data.user.id} key={id+"-"+index} l={lesson} start={index ? point : null} ai={data.ai} />;
    return (
      <>
        <div className="readerBar row between wrap">
          <a href={"#review/" + id + "/" + point}>
            <ArrowLeft /> Review
          </a>
          <b>{data.ai ? "Mentor SUMUHUN" : "Pencarian lokal"}</b>
          <a href={"#latihan/" + id + "/" + point} className="btn">
            Latihan
          </a>
        </div>
        <div className="readGrid">
          <div className="bluePanel stack">
            <h2>Riwayat</h2>
            <small>Selama halaman materi terbuka</small>
            {lesson.points.map((p, i) =>
              history[id + "-" + i]?.length ? (
                <a key={i} className="btn" href={"#ai/" + id + "/" + i}>
                  {p.title}
                </a>
              ) : null,
            )}
          </div>
          <section className="readerSheet stack">
            <h1>{lesson.fileName}</h1>
            <PointPicker points={lesson.points} current={point} pick={i=>go("ai/"+id+"/"+i)}/>
            <details>
              <summary>Lihat kutipan sumber</summary>
              <p>{source.text}</p>
            </details>
            <small>
              {data.ai
                ? "Mentor menggunakan tiga percakapan terakhir di poin ini dan hingga tiga kutipan modul. Bagian tersebut dikirim ke penyedia AI."
                : "AI tidak terhubung. Cari kata kunci untuk menampilkan kalimat asli dari poin ini."}
            </small>
            {history[key]?.map(({ q, a, source }, i) => (
              <div className="chatPair" key={i}>
                <b>{q}</b>
                <p>{a}</p>
                {source && <details>
                  <summary>Sumber · Hal. {source.page} · Poin {source.point+1}</summary>
                  <blockquote>{source.quote}</blockquote>
                  <a href={"#review/"+id+"/"+source.point}>Buka di modul</a>
                </details>}
              </div>
            ))}
            {history[key]?.length > 0 && <button type="button" disabled={busy} onClick={() => save(prev=>({...prev,[key]:[]}))}>Bersihkan percakapan poin ini</button>}
            <form
              key={key}
              className="row wrap"
              onSubmit={(e) => {
                e.preventDefault();
                const el = e.currentTarget,
                  q = String(new FormData(el).get("query")).trim();
                if (!q) return;
                run(async () => {
                  const matches = source.text
                    .split(/(?<=[.!?])\s+/)
                    .filter((s) => s.toLowerCase().includes(q.toLowerCase()));
                  const response = data.ai ? await api({
                    action:"ask", id, point, query:q,
                    history:(history[key] || []).slice(-3).map(({q,a}) => ({q,a})),
                  }) : null;
                  const a = response?.reply || matches.join(" ") || "Kata ini tidak ditemukan di poin terpilih.";
                  save(prev => ({
                    ...prev, [key]: [...(prev[key] || []).slice(-19), { q, a, source:response }],
                  }));
                  el.reset();
                });
              }}
            >
              <input
                name="query"
                required
                minLength={2}
                maxLength={400}
                aria-label="Pertanyaan"
                placeholder={
                  data.ai ? (history[key]?.length ? "Tanyakan lanjutannya…" : "Tanyakan isi materi") : "Ketik kata kunci"
                }
                className="grow"
              />
              <button disabled={busy} className="blue">
                {data.ai ? "Tanya" : "Cari"}
                <Send size={17} />
              </button>
            </form>
          </section>
        </div>
      </>
    );
  }
  if (lesson && page === "periksa" && lesson.status === "UPLOADED") {
    const decide = (ok: boolean) =>
      run(async () => {
        await api({ id, action: ok ? "approve" : "reject" });
        await reload();
        go(ok ? "review/" + id : "materi/ARCHIVED");
      });
    return (
      <>
        <div className="row between wrap">
          {lesson.isShared && <b>Jika disetujui, file asli dapat diunduh saat profilmu publik.</b>}
          <a href="#materi" className="btn">
            <ArrowLeft />
            Materi
          </a>
          <a href={"/api/campus?file=" + id} className="btn">
            <Download />
            Unduh file asli
          </a>
        </div>
        <section className="sea stack">
          <h1>Periksa hasil</h1>
          <strong>{lesson.fileName}</strong>
          <p>
            Bandingkan teks dengan file asli. Hanya materi yang disetujui yang
            muncul di latihan.
          </p>
          <div className="paper stack">
            {lesson.points.length>0&&<><b>Pratinjau singkat · Ebook lengkap tersedia setelah disetujui</b><Summary lesson={lesson} focus={null} preview/><b>Periksa teks sumber</b></>}
            <PointPicker points={lesson.points} current={preview} pick={previewAt}/>
            {!lesson.points.length&&<p>Teks belum terbaca. Coba file dengan teks yang bisa disalin atau foto yang lebih jelas.</p>}
            {lesson.points.slice(preview,preview+5).map((p, i) => (
              <article key={i}>
                <small>
                  Poin {preview+i+1} · Halaman {p.page}
                </small>
                <p>{p.text}</p>
              </article>
            ))}
          </div>
          {(preview>0||lesson.points.length>5)&&<div className="row between">
            <button disabled={!preview} onClick={()=>previewAt(Math.max(0,preview-5))}>Sebelumnya</button>
            <button disabled={preview+5>=lesson.points.length} onClick={()=>previewAt(preview+5)}>Lanjut</button>
          </div>}
          <div className="row between wrap">
            <button
              disabled={busy}
              onClick={() => decide(false)}
              className="red"
            >
              Tolak
            </button>
            <button
              className="yellow"
              onClick={() => decide(true)}
              disabled={!lesson.points.length || busy}
            >
              Setujui & buka Review <ArrowRight />
            </button>
          </div>
        </section>
      </>
    );
  }
  const approved = data.lessons.filter(
    (l) =>
      l.status === "READY" &&
      l.fileName.toLowerCase().includes(query.toLowerCase()),
  );
  const chosen = page === "upload" ? "upload" : id || "smk";
  const options = status.filter(
    ([value]) =>
      value !== "FAILED" || data.lessons.some((l) => l.status === value),
  );
  const rows = data.lessons.filter((l) => l.status === chosen);
  const item = (l: (typeof rows)[number], review = false) => (
    <article className="strip row wrap" key={l.id}>
      <FileText size={25} />
      <div className="grow">
        <b>{l.fileName}</b>
        <small>
          {l.status==="PROCESSING"?"File diterima · Menunggu atau sedang dibaca…":data.light?status.find(([key])=>key===l.status)?.[1]:l.points.length+" poin"}
        </small>
      </div>
      {!guest&&(review||l.isShared)&&<button disabled={busy||(!l.isShared&&!data.user.isPublicProfile)} onClick={()=>{
 if(!l.isShared&&!window.confirm("Bagikan "+l.fileName+"? Semua anggota bisa mengunduh file asli. Pastikan kamu punya izin dan tidak ada data pribadi. Salinan yang sudah diunduh tidak bisa ditarik."))return;
 run(async()=>{await api({action:"visibility",id:l.id,shared:!l.isShared,rights:!l.isShared});await reload()})
 }}>{l.isShared?"Jadikan privat":data.user.isPublicProfile?"Bagikan gratis":"Profil privat"}</button>}
      {review ? (
        <>
          <a className="btn yellow" href={"#ai/" + l.id + "/0"}>
            {data.ai ? <Sparkles /> : <Search />}
            {data.ai ? "Tanya AI" : "Cari isi"}
          </a>
          <a className="btn" href={"/api/campus?file="+l.id}>Unduh asli</a>
          <a className="btn blue" href={"#review/" + l.id}>
            Baca ebook
          </a>
        </>
      ) : l.status === "UPLOADED" ? (
        <a className="btn blue" href={"#periksa/" + l.id}>
          Periksa
        </a>
      ) : l.status === "READY" ? (
        <a className="btn" href={"/api/campus?file=" + l.id}>
          Unduh asli
        </a>
      ) : l.status === "PROCESSING" ? (
        l.delayed?<button disabled={busy} onClick={()=>run(async()=>{await api({action:"retry",id:l.id});await reload()})}>Antrean lama · Ajukan ulang</button>:<button onClick={() => run(reload)}>Perbarui</button>
      ) : (
        <button
          disabled={busy}
          onClick={() =>
            run(async () => {
              const retry = l.status === "FAILED";
              await api({ id: l.id, action: retry ? "retry" : "reopen" });
              await reload();
              go(retry ? "materi/PROCESSING" : "periksa/" + l.id);
            })
          }
        >
          {l.status === "FAILED" ? "Proses ulang" : "Periksa lagi"}
        </button>
      )}
    </article>
  );
  return (
    <>
      <a className={"btn "+(chosen==="smk"?"yellow":"")} href="#materi/smk" aria-current={chosen==="smk"?"page":undefined}>Buku pelajaran · SMA, MA, SMK & MAK</a>
      <Tabs
        page={chosen === "upload" ? "upload" : "materi/" + chosen}
        items={[
          ...options.map(([v, label]) => ["materi/" + v, label]),
          ["materi/gratis","Rak Gratis"],
          ["upload", "Upload"],
        ]}
      />
      {chosen==="smk"?<Smk key={index} id={index} user={data.user.id}/>:chosen==="gratis"?guest?<section className="sea stack"><h2>Rak Gratis · Bot</h2>{catalog.map((lesson,i)=>{
        const text=lesson.points.map(p=>p.name+"\n"+p.detail+" "+p.example).join("\n\n");
        return <article className="paper stack" key={lesson.title}><h3>{lesson.title}</h3><span>{friends[i%friends.length].name} · Bot</span><div className="row wrap"><button className="yellow" disabled={busy} onClick={()=>send(new File([text],lesson.title+".txt",{type:"text/plain"}))}>Simpan ke materi</button><a className="btn" download={lesson.title+".txt"} href={"data:text/plain;charset=utf-8,"+encodeURIComponent(text)}>Unduh</a></div></article>
      })}</section>:<Shelf/>:page === "upload" ? (
        <section className="sea stack">
          <h1>Unggah materi</h1>
          <p>
            Tunggu hingga unggahan diterima. Setelah itu kamu bisa membuka menu lain. Dokumen panjang atau hasil scan perlu waktu lebih lama. Periksa dan setujui hasilnya untuk membuka ebook.
          </p>
          <label className="stack">Kedalaman ebook
            <select value={depth} onChange={e=>chooseDepth(Number(e.target.value))}>
              <option value={0}>Ringkas · inti tiap topik</option>
              <option value={1}>Mendalam · inti dan rincian</option>
              <option value={2}>Lengkap · dengan konteks asli</option>
            </select>
            <small>Bisa diganti saat membaca. Pilihan tersimpan di perangkat ini.</small>
          </label>
          {!guest&&data.ai && <label className="tick row">
            <input type="checkbox" checked={visual} onChange={event => enableVisual(event.target.checked)} />
            Izinkan Gemini membaca gambar dan grafik (hingga 4 halaman PDF atau satu foto). Jika layanan visual tidak tersedia, analisis memakai teks.
          </label>}
          <div className="halves">
            <button
              className={"dropPad " + (drag ? "isOver" : "")}
              onClick={() => input.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                hover(true);
              }}
              onDragLeave={() => hover(false)}
              onDrop={(e) => {
                e.preventDefault();
                hover(false);
                select(e.dataTransfer.files[0]);
              }}
            >
              <CloudUpload size={64} />
              <b>{file ? file.name : "Tarik dan letakkan di sini"}</b>
              <span className="btn blue">
                {file ? "Ganti file" : "Pilih file"}
              </span>
            </button>
            <input
              ref={input}
              type="file"
              hidden
              accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg"
              onChange={(e) => select(e.target.files?.[0])}
            />
            <div className="bluePanel stack">
              <h2>Detail modul</h2>
              {guest?<p>Privat · Maksimal 3 unggahan, masing-masing 5 MB. Hindari data pribadi.</p>:<label>Akses modul
              <select disabled={!file||busy} value={file&&sharing===file?"public":"private"} onChange={e=>{share(e.target.value==="public"?file:undefined);agree(undefined)}}>
              <option value="private">Privat - hanya saya</option>
              <option value="public" disabled={!data.user.isPublicProfile}>Publik - Rak Gratis dan profil</option>
              </select></label>}
              {!guest&&!data.user.isPublicProfile&&<p>Aktifkan profil publik untuk berbagi.</p>}
              {file&&sharing===file&&<label><input type="checkbox" checked={consent===file} onChange={e=>agree(e.target.checked?file:undefined)}/> Saya berhak membagikan file ini. Setelah saya setujui, semua anggota bisa mengunduh file asli beserta namanya. Salinan yang sudah diunduh tidak bisa ditarik.</label>}
              <p>{file ? file.name : "Nama modul mengikuti nama file."}</p>
              <small>
                {file
                  ? (file.size / 1024 / 1024).toFixed(2) + " MB"
                  : guest?"PDF, DOCX, TXT, MD, JPG atau PNG · Maks. 5 MB":"PDF, DOCX, TXT, MD, JPG atau PNG · Maks. 20 MB"}
              </small>
              <button
                className="yellow"
                disabled={!file || busy || (sharing===file && consent!==file)}
                onClick={() => file && send(file)}
              >
                Simpan dan ajukan
              </button>
              <a className="btn" href="#video">
                Koleksi tautan YouTube
              </a>
            </div>
          </div>
          {loading && <p role="status">Diproses · {loading}</p>}
        </section>
      ) : (
        <>
          <section className="bluePanel stack">
            {chosen==="PROCESSING"&&processing&&<p role="status">Antrean diperbarui otomatis.</p>}
            <div className="row wrap between">
              <h2>
                {status.find((s) => s[0] === chosen)?.[1]} · {rows.length}
              </h2>
              <a className="btn yellow" href="#upload">
                <CloudUpload />
                Unggah file
              </a>
            </div>
            {chosen==="READY"&&rows.length ? <p>Pilih modul di bawah untuk belajar atau berbagi.</p> : rows.length ? (
              <div className="stack fileRows">{rows.map((l) => item(l))}</div>
            ) : (
              <div className="paper stack center moduleEmpty">
                <BookOpen size={34}/>
                <h3>{chosen==="ARCHIVED"?"Tidak ada modul yang ditolak":chosen==="PROCESSING"?"Antrean kosong":chosen==="READY"?"Belum ada modul selesai":"Tidak ada modul yang perlu diperiksa"}</h3>
                {chosen==="PROCESSING"&&data.lessons.some(l=>l.status==="UPLOADED")?
                  <a className="btn yellow" href="#materi/UPLOADED">Periksa hasil</a>:
                  <a className="btn yellow" href="#materi/gratis">Jelajahi Rak Gratis</a>}
                {!data.lessons.length&&<button disabled={busy} onClick={()=>send(new File([example],"Biologi tumbuhan.txt",{type:"text/plain"}))}>Gunakan contoh biologi</button>}
              </div>
            )}
          </section>
          {chosen==="READY"&&rows.length>0&&<section className="sea stack">
            <div className="row between wrap">
              <h2>Review modul</h2>
              <label className="finder">
                <Search size={17} />
                <input
                  value={query}
                  type="search"
                  onChange={(e) => search(e.target.value)}
                  aria-label="Cari materi"
                  placeholder="Cari cepat"
                />
              </label>
            </div>
            {approved.length ? (
              <div className="bluePanel stack fileRows">
                {approved.map((l) => item(l, true))}
              </div>
            ) : (
              <div className="paper stack center">
                <BookOpen size={42} />
                <h3>
                  {query
                    ? "Materi tidak ditemukan"
                    : "Belum ada modul yang disetujui"}
                </h3>
              </div>
            )}
          </section>}
        </>
      )}
    </>
  );
}
