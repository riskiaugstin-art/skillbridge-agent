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
   if(!flat||skipIntro&&i<start)return blank;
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
   if(region==="references" && (/\b(?:19|20)\d\d\b|https?:|doi\b/i.test(flat)||!strong.test(flat)))return blank;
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
   return {pageNumber:p.pageNumber,text};
 });
}

export function isInstruction(s:string){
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
 const parts=text.split(/(?<=[.!?])\s+(?=[A-Z0-9])/).map(s=>s.trim()).filter(s=>
   s.length>=25 && s.length<=440 && (s.match(/\p{L}{2,}/gu)?.length||0)>=4 &&
   !isInstruction(s)&&!/(?:^|\s)(?:glosarium|peta konsep|daftar isi|daftar gambar|daftar tabel|identitas modul|petunjuk penggunaan|daftar rujukan|bibliografi)\b|\.{3,}\s*\d+/i.test(s)&&!/\?|\b(?:gambar|tabel)\s*\d+\s*[.:]|\b(?:kunci jawaban|hak cipta|latihan soal|tujuan pembelajaran|daftar pustaka)\b|https?:\/\//i.test(s));
 return parts.map((s,i)=>({s,i,score:(strong.test(s)?5:0)+(/\b(?:karena|jika|dengan cara|terjadi|dipengaruhi|menghasilkan|berperan|misalnya)\b/i.test(s)?2:0)+(s.length>=50&&s.length<=240?2:0)+(/[.!]$/.test(s)?1:0) - (/^(?:perhatikan|pada gambar|di atas|lihat|berdasarkan (?:gambar|tabel)|kita|anda|berikut|seperti|untuk lebih|hal ini|oleh karena itu)/i.test(s)?5:0)}))
 .sort((a,b)=>b.score-a.score||a.i-b.i);
}
export function keySentences(text:string){
 const core=usefulSentences(text).slice(0,2).sort((a,b)=>a.i-b.i).map(v=>v.s);
 return core.length?core:[text];
}
