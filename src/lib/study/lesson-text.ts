type Page = {pageNumber:number;text:string};
const marker=/^(?:-{2,}\s*(?:HALAMAN\s+(?:\d+|MEMILIKI KANDIDAT INFORMASI VISUAL)|HASIL EKSTRAKSI TABEL YANG LOLOS PEMERIKSAAN|STATUS EKSTRAKSI TABEL: GAGAL)\s*-{2,}|-- \d+ of \d+ --|\[Tidak ditemukan teks yang dapat diekstrak\.\]|Periksa gambar halaman untuk menemukan tabel, grafik, diagram, rumus, ilustrasi, label, angka, dan hubungan visual yang tidak tertangkap oleh ekstraksi teks\.|Parser tabel mengalami kegagalan pada halaman ini\..*)$/i;
const footer=/^(?:[a-z ]{1,28}\s*\|\s*(?:\d+|[ivx]+)|(?:\d+|[ivx]+)\s*\|\s*[a-z ]{1,28}|(?:halaman|page)\s+\d+|\d+\s+of\s+\d+)$/i;
const editorial=/^(?:direktorat jenderal guru (?:dan )?tenaga|modul belajar mandiri (?:bagi )?calon|hak cipta (?:©|dilindungi)|dilarang (?:keras )?memperbanyak|kementerian pendidikan dan kebudayaan|copyright ©)/i;

// Some PDF extractors merge the page footer with the first line of the lesson.
// Strip the known credit only, leaving any text following the page number.
const credit=/^(?:[@©]\s*(?:\d{4},?\s*)?Direktorat SMA,?\s*Direktorat Jenderal PAUD,?\s*DIKDAS dan DIKMEN\s+(?:\d+|[ivx]+)\b|[@©]\s*(?:\d{4},?\s*)?Direktorat Jenderal Guru dan Tenaga Kependidikan$|Kementerian Pendidikan dan Kebudayaan$)\s*/i;

// Keep original page numbers and the source files intact.
export function cleanPages(pages:Page[]){
 const counts=new Map<string,number>();
 const rows=pages.map(p=>p.text.normalize("NFC").replace(/\u00ad/g,"").split(/\r?\n/).map(line=>line.trim().replace(/[ \t]+/g," ").replace(credit,"")).filter(line=>!marker.test(line)&&!footer.test(line)));
 function edges(lines:string[]){
   const valid=lines.filter(Boolean);
   return new Set([valid[0],valid.at(-1)].filter((line):line is string=>!!line&&line.length<100&&!/[.!?]$/.test(line)));
 }
 for(const lines of rows)for(const line of edges(lines))counts.set(line,(counts.get(line)||0)+1);
 return lessonBodies(rows.map((lines,i)=>{
  const edge=edges(lines);
  const text=lines.filter(line=>!(edge.has(line)&&(counts.get(line)||0)>=Math.max(3,Math.ceil(rows.length*.15))))
    .join("\n").replace(/(\p{Ll})-\n(?=\p{Ll})/gu,"$1").split(/\n\s*\n/).filter(block=>{
     const flat=block.replace(/\s+/g," ").trim();
     return !editorial.test(flat.slice(0,150))||flat.length>500||/\b(?:adalah|merupakan|berfungsi|disebut)\b/i.test(flat);
    }).join("\n\n").trim();
  return {pageNumber:pages[i].pageNumber,text};
 }));
}

// A page label, running head or table of contents is structure, not a lesson.
const sectionStart=/^(?:(?:bab|pembelajaran|kegiatan (?:pembelajaran|belajar))\s+(?:\d+|[ivxlcdm]+)\b|(?:[a-d]\.\s*)?(?:uraian materi|materi pokok|pembahasan materi)\b)/i;
const backMatter=/^(?:daftar (?:pustaka|referensi|rujukan|bacaan)|bibliografi|referensi|references|bibliography|profil (?:penulis|penyusun)|indeks subjek)\b/i;
const nonLesson=/^(?:daftar (?:isi|gambar|tabel|lampiran)|table of contents|kata (?:pengantar|sambutan)|prakata|lembar pengesahan|ucapan terima kasih|glosarium|peta konsep|kunci jawaban|petunjuk (?:belajar|penggunaan)|identitas modul|tim penyusun)\b/i;
const intro=/^(?:pendahuluan\s+(?:[a-d]\.?\s*)?(?:identitas|deskripsi|petunjuk|kompetensi)|(?:[a-e]\.\s*)?(?:tujuan pembelajaran|kompetensi dasar|indikator pencapaian|materi pembelajaran modul|petunjuk penggunaan modul))/i;
const strong=/\b(?:adalah|didefinisikan|merupakan|berfungsi|disebut|terdiri atas|yaitu|ialah|menyebabkan|dihitung|berarti|sehingga)\b/i;
const dots=/(?:\.\s*){5,}|…{2,}/g;
const formula=/[\p{L}\d)]\s*(?:=|≈|≤|≥)\s*[\p{L}\d(√π−-]/u;
const stopHeading=/^(?:[a-h][.)]\s*)?(?:daftar (?:isi|pustaka|referensi|rujukan|gambar|tabel)|bibliografi|references|bibliography|latihan soal|tes formatif|evaluasi|kunci jawaban|penilaian diri|glosarium|peta konsep|petunjuk penggunaan modul|tujuan pembelajaran|kata pengantar)\s*[:.]?$/i;
const auxiliary=/^(?:pendahuluan|(?:[a-h][.)]\s*)?(?:identitas modul|deskripsi singkat materi|kompetensi dasar|petunjuk belajar)|(?:gambar|tabel)\s+\d+(?:\.\d+)*[.:]?|sumber\s*:.*|(?:halaman|page)\s+\d+\s*(?:dari|of)\s*\d+)$/i;

// Split at explicit headings before classifying the page. A page can contain
// the end of the index and the beginning of a chapter, or the reverse.
function teachingLines(raw:string){
 let paused=false;
 const out:string[]=[];
 // Flattened OCR may run the final contents entry into the actual lesson.
 const body=raw.match(/(?:^|\s)(?:[a-h]\.\s*)?uraian materi\b/gi);
 if(body&&(nonLesson.test(raw)||intro.test(raw)||raw.match(dots))){
   const start=raw.lastIndexOf(body.at(-1)!);
   const rest=raw.slice(start).trim();
   if(!rest.match(dots)&&(strong.test(rest)||formula.test(rest)))raw=rest;
 }
 for(const row of raw.split("\n")){
   const line=row.trim();
   if(stopHeading.test(line)){paused=true;continue}
   if(sectionStart.test(line)&&!line.match(dots))paused=false;
   if(paused&&/\buraian materi\b/i.test(line)&&!line.match(dots)&&strong.test(line)){
     paused=false;
     out.push(line.replace(/^.*?\buraian materi\b\s*/i,""));
     continue;
   }
   if(paused||auxiliary.test(line)||editorial.test(line)&&!strong.test(line))continue;
   if(/^(?:pelajari(?:lah)? uraian|bacalah petunjuk|periksa gambar halaman untuk menemukan|setelah mempelajari modul)/i.test(line)&&!strong.test(line))continue;
   if(/^(?:bab|kegiatan pembelajaran|pembelajaran)\s+(?:\d+|[ivxlcdm]+)\b/i.test(line)&&line.length<110&&!strong.test(line)&&!line.match(dots)&&!formula.test(line)&&!/[.!?]$/.test(line))continue;
   if(formula.test(line)&&line.length<=100)out.push("",row,"");
   else out.push(row);
 }
 return out.join("\n").trim();
}
const stripFrame=(s:string)=>s
 .replace(/^(?:[ivx]{1,6}\s+)?(?=(?:daftar|kata |prakata|glosarium|peta konsep|pendahuluan)\b)/i,"")
 .replace(/^(?:[\p{L}]{2,20}\s*[-–]\s*[\p{L}]{2,20}\s*\|\s*\d{1,4}|\d{1,4}\s*\|\s*[\p{L}]{2,20}\s*[-–]\s*[\p{L}]{2,20})\s*/u,"").trim();
function lessonBodies(pages:Page[]){
 let region:"references"|"exercises"|undefined;
 const flattened=pages.map(p=>stripFrame(p.text.replace(/\s+/g," ").trim()));
 const start=flattened.findIndex(s=>sectionStart.test(s)&&!s.match(dots));
 // Skip introductory pages only when there is a clear boundary to the lessons.
 const skipIntro=start>0 && start<=Math.min(40,Math.ceil(pages.length*.25)+4) &&
    flattened.slice(0,start).some(s=>/^(?:daftar isi|kata pengantar|prakata|glosarium|peta konsep)\b/i.test(s)) &&
    flattened.slice(0,start).some(s=>intro.test(s)||/^pendahuluan\b/i.test(s));
 return pages.map((p,i)=>{
   let text=stripFrame(p.text);
   let flat=flattened[i];
   const blank={pageNumber:p.pageNumber,text:""};
   if(!flat||skipIntro&&i<start&&!strong.test(flat)&&!formula.test(flat))return blank;
   const cut=teachingLines(text);
   const tail=text.split("\n").reverse().find(line=>stopHeading.test(line)||sectionStart.test(line));
   const continuation=tail && stopHeading.test(tail)
     ? /pustaka|bibliografi|references|bibliography|rujukan|referensi/i.test(tail)?"references":/latihan|evaluasi|kunci|tes formatif|penilaian/i.test(tail)?"exercises":undefined
     : undefined;
   if(sectionStart.test(flat)||text.split("\n").some(line=>sectionStart.test(line)&&!line.match(dots)))region=undefined;
   if(!cut){if(continuation)region=continuation;return blank}
   text=cut;flat=cut.replace(/\s+/g," ");
   const dotted=flat.match(dots)?.length??0;
   if(dotted>=2 || (dotted && (nonLesson.test(flat)||backMatter.test(flat))))return blank;
   const body=text.search(/(?:^|\n|\s)(?:(?:[a-d]\.\s*)?uraian materi\b|bab\s+(?:\d+|[ivx]+)\b(?=\s+[A-Z])|kegiatan pembelajaran\s+\d+\b)/i);
   if(body>0 && (nonLesson.test(flat)||sectionStart.test(flat)||intro.test(flat)||backMatter.test(flat)||region)){
     text=text.slice(body).trim();flat=text.replace(/\s+/g," ");
   }
   if(sectionStart.test(flat))region=undefined;
   if(backMatter.test(flat)&&!/^referensi (?:adalah|merupakan|sel|relatif|absolut)\b/i.test(flat)){
     region="references";return blank;
   }
   if(/^(?:evaluasi|latihan soal|tes formatif|tes sumatif|kunci jawaban|penilaian diri)(?:\s+(?:\d+[.)]|[a-e]\.|pilih|jawab|evaluasi|kerjakan|berikut|kegiatan)|$)/i.test(flat)){
     region="exercises";return blank;
   }
   if(region==="references" && !formula.test(flat) && (/\b(?:19|20)\d\d\b|https?:|doi\b/i.test(flat)||!strong.test(flat)))return blank;
   if(region==="exercises" && (/\?|(?:\b[a-e][.)]\s+.*){3}|\b(?:pilihlah|kerjakan|jawablah)\b/i.test(flat)||!strong.test(flat)))return blank;
   region=undefined;
   if(nonLesson.test(flat)||intro.test(flat))return blank;
   if((i<3||i===pages.length-1)&&flat.length<480&&!strong.test(flat)&&/\b(?:penyusun|calon guru|belajar mandiri|kementerian pendidikan|tim penulis|disusun oleh|hak cipta)\b/i.test(flat))return blank;
   if(/^penutup\s+modul belajar mandiri/i.test(flat)){region="references";return blank}
   // References or answer keys may begin halfway through the last teaching page.
   text=text.split(/(?:\n\s*|(?<=[.!?])\s+)(?:daftar pustaka|daftar rujukan|bibliografi|kunci jawaban|daftar referensi|latihan soal|penilaian diri)(?=\s|$)/i)[0]
    .replace(/^(?:[a-d]\.\s*)?uraian materi\s*/i,"")
    .replace(/^(?:kegiatan pembelajaran|pembelajaran)\s+\d+[.:]?\s+[\s\S]{0,150}?(?:[a-d]\.\s*)?tujuan pembelajaran\b[\s\S]*?(?:[a-d]\.\s*)?uraian materi\s*/i,"")
    .replace(/^(?:gambar|tabel)\s+\d+(?:[.:-]\d+)*[.:]?\s+.{0,130}?\s+sumber\s*:\s*(?:https?:\/\/|www\.)\S+\s*/i,"")
    .trim();
   if(continuation)region=continuation;
   return {pageNumber:p.pageNumber,text};
 });
}

export function isInstruction(s:string){
 if(marker.test(s)||footer.test(s)||auxiliary.test(s)||stopHeading.test(s)||editorial.test(s)&&!strong.test(s))return true;
 if(/^(?:---\s*halaman|periksa gambar halaman untuk menemukan|parser tabel mengalami|(?:[a-h][.)]\s*)?(?:deskripsi singkat materi|indikator pencapaian|kompetensi dasar|kegiatan pembelajaran \d+\s*$)|pilihlah (?:salah satu|jawaban)|jawablah (?:soal|pertanyaan)|disusun oleh|ISBN\b)/i.test(s))return true;
 return /^(?:[a-e]\.\s*)?(?:pelajari(?:lah)? (?:uraian|materi|modul)|bacalah (?:dengan|petunjuk|modul)|silakan (?:baca|kerjakan)|kerjakan(?:lah)? (?:soal|latihan)|cocokkan(?:lah)? jawaban|selamat belajar|setelah (?:anda|kamu|mempelajari|mengikuti)|tujuan pembelajaran|petunjuk penggunaan|daftar (?:isi|pustaka)|sumber\s*:|https?:\/\/|(?:gambar|tabel)\s+\d+[.:]?\s*$)/i.test(s)
   || /(?:\.{4,}|…{2,})\s*\d+\b|penutup,\s*daftar pustaka|\bdaftar pustaka,\s*dan lampiran/i.test(s);
}

export function topic(text:string){
 const first=text.replace(/^(?:[a-e]\.|[0-9]+[.)])\s+/i,"").replace(/^(?:[a-d]\.\s*)?uraian materi\s*/i,"");
 const sentence=first.split(/(?<=[.!?])\s+/)[0].replace(/[.!?:]$/,"");
 const def=first.match(/(?:^|[.!?]\s+)([^.!?]{3,53}?)\s+(?:adalah|merupakan|ialah|yaitu|berfungsi|didefinisikan)\s/i);
 if(def)return def[1];
 const title=sentence.length>5?sentence:first;
 return title.length<=65?title:title.slice(0,62).replace(/\s+\S*$/,"")+"…";
}

export function usefulSentences(text:string){
 const parts=text.split(/(?<=[.!?])\s+|\n+/).map(s=>s.trim()).filter(s=>
   s.length<=440 && (formula.test(s)||s.length>=18 && (s.match(/\p{L}{2,}/gu)?.length||0)>=3) &&
   !isInstruction(s)&&!/(?:^|\s)(?:glosarium|peta konsep|daftar isi|daftar gambar|daftar tabel|identitas modul|petunjuk penggunaan|daftar rujukan|bibliografi)\b|\.{3,}\s*\d+/i.test(s)&&!/\?|\b(?:gambar|tabel)\s*\d+\s*[.:]|\b(?:kunci jawaban|hak cipta|latihan soal|tujuan pembelajaran|daftar pustaka)\b|https?:\/\//i.test(s));
 return parts.map((s,i)=>({s,i,score:(strong.test(s)?5:0)+(/\b(?:karena|jika|dengan cara|terjadi|dipengaruhi|menghasilkan|berperan|misalnya)\b/i.test(s)?2:0)+(s.length>=50&&s.length<=240?2:0)+(/[.!]$/.test(s)?1:0) - (/^(?:perhatikan|pada gambar|di atas|lihat|berdasarkan (?:gambar|tabel)|kita|anda|berikut|seperti|untuk lebih|hal ini|oleh karena itu)/i.test(s)?5:0)}))
 .map(item=>({...item,score:item.score+(formula.test(item.s)?5:0)}))
 .sort((a,b)=>b.score-a.score||a.i-b.i);
}
export function keySentences(text:string){
 const core=usefulSentences(text).slice(0,2).sort((a,b)=>a.i-b.i).map(v=>v.s);
 return core;
}
