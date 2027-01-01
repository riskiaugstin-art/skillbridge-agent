import {useState} from "react";
import volumes from "@/lib/study/volumes.json";
import {draw,library} from "@/lib/study/workbooks";

export default function BookPractice(){
  const [volume,select]=useState(0);
  const book=volumes[volume];
  const [key,choose]=useState(book.chapters[0].keys[0]);
  const topic=library.find(b=>b.id===key)!;
  const [items,setItems]=useState<ReturnType<typeof draw>>([]);
  const [answers,save]=useState<number[]>([]);
  const [step,move]=useState(0);
  const current=items[step];
  const answer=answers[step];
  function start(){
    setItems(draw(topic,items.map(q=>q.prompt)));
    save([]);
    move(0);
  }
  return <section className="paper stack bookPractice">
    <div className="row between wrap"><h1>Latihan buku</h1><a className="btn" href="#latihan">Ke latihan modul</a></div>
    {!items.length?<>

      <p>Enam soal dengan pembahasan langsung. Nilai hanya untuk sesi ini dan tidak menambah XP.</p>
      <label className="stack">Buku
        <select value={volume} onChange={e=>{
          const index=Number(e.target.value);
          select(index);
          choose(volumes[index].chapters[0].keys[0]);
        }}>{volumes.map((v,i)=><option key={v.id} value={i}>{v.subject} · {v.title}</option>)}</select>
      </label>
      <label className="stack">Topik
        <select value={key} onChange={e=>choose(e.target.value)}>
          {book.chapters.map((c,i)=><optgroup label={"Bab "+(i+1)+" · "+c.title} key={c.title}>
            {c.keys.map(k=><option key={k} value={k}>{library.find(b=>b.id===k)!.title}</option>)}
          </optgroup>)}
        </select>
      </label>
      <p>{topic.title}</p>
      <button className="yellow" onClick={start}>Mulai latihan</button>
    </>:current?<div className="stack" key={step}>
      <small>{topic.title} · Soal {step+1} dari {items.length}</small>
      <h2 aria-live="polite">{current.prompt}</h2>
      {current.choices.map((value,i)=><button key={i} aria-pressed={answer===i}
        disabled={answer!==undefined} onClick={()=>save([...answers,i])}>{value}</button>)}
      {answer!==undefined&&<aside role="status" className="stack">
        <strong>{answer===current.answer?"Benar!":"Jawaban yang tepat — "+current.choices[current.answer]}</strong>
        <p>{current.why}</p>
        <button className="yellow" onClick={()=>move(step+1)}>{step+1===items.length?"Lihat hasil":"Soal berikutnya"}</button>
      </aside>}
    </div>:<>
      <h2 role="status">{items.filter((q,i)=>answers[i]===q.answer).length} dari {items.length} benar</h2>
      <button className="yellow" onClick={start}>Coba soal lain</button>
      <button onClick={()=>setItems([])}>Pilih topik lain</button>
      <a className="btn" href={"#materi/smk/"+key}>Baca kembali materi</a>
    </>}
  </section>
}
