const test=require("node:test");
const assert=require("node:assert/strict");
const {splitPoints}=require("../src/lib/study/practice.ts");
const {briefGroups,summaryFacts}=require("../src/lib/study/brief.ts");
const {keySentences}=require("../src/lib/study/lesson-text.ts");
const pages=(...texts)=>texts.map((text,i)=>({pageNumber:10+i,text}));

test("Daftar isi menyatu dengan uraian dalam satu baris OCR",()=>{
 const points=splitPoints(pages("DAFTAR ISI Bab I ...... 5 Bab II ...... 9 B. Uraian Materi Modus adalah nilai yang paling sering muncul."));
 assert.deepEqual(points.map(p=>p.text),["Modus adalah nilai yang paling sering muncul."]);
});

test("Contoh angka mendampingi definisi alih-alih menggantikannya",()=>{
 const points=splitPoints(pages("Median adalah nilai tengah data terurut. Misalnya, median data 1, 3, 8 adalah 3."));
 const groups=briefGroups(points,null);
 assert.equal(groups[0].length,1);
 const [f]=summaryFacts(points,groups);
 assert.match(f.text,/^Median/);
 assert.match(f.details[0],/^Misalnya/);
});

test("Satu halaman berisi daftar isi, materi, rumus dan pustaka",()=>{
 const points=splitPoints(pages(
  "DAFTAR ISI\nBab I ......... 1\nBab II ........ 4\nBAB I Kecepatan\nKecepatan rata-rata merupakan perpindahan dibagi selang waktu.\nv = Δx / Δt\nMisalnya, perpindahan 30 m dalam 5 s menghasilkan kecepatan rata-rata 6 m/s.\nDAFTAR PUSTAKA\nNama. 2020.",
  "Penerbit Pendidikan Nasional, 2018.",
  "BAB II Energi\nEnergi kinetik adalah energi yang dimiliki benda karena geraknya."
 ));
 assert.deepEqual(points.map(p=>p.page),[10,12]);
 assert.doesNotMatch(JSON.stringify(points),/penerbit|pustaka|daftar isi|2020/i);
 const groups=briefGroups(points,null);
 for(const choice of [0,1]){
  const facts=summaryFacts(points,groups,{selected:[choice,0],source:"qwen"});
  assert.equal(facts[0].details.length,2);
  for(const f of facts)for(const s of [f.text,...f.details])assert.ok(points[f.point].text.includes(s));
  assert.match(JSON.stringify(facts),/v = Δx \/ Δt/);
 }
});
test("Tidak mengembalikan catatan pembaca sebagai ringkasan cadangan",()=>{
 for(const s of ["--- HALAMAN MEMILIKI KANDIDAT INFORMASI VISUAL ---","Periksa gambar halaman untuk menemukan tabel, grafik, diagram.","Pelajari uraian materi yang disediakan pada setiap kegiatan.","DAFTAR PUSTAKA"]){
  assert.deepEqual(keySentences(s),[]);
 }
});
test("Kalimat singkat, angka desimal, negasi dan halaman asli tetap terbaca",()=>{
 const [p]=splitPoints(pages("PENDAHULUAN\nB. Uraian Materi\nAir tidak mendidih pada suhu 37,5 °C pada tekanan 1 atm.\nAir adalah senyawa.\nLATIHAN SOAL\nJawablah pertanyaan berikut!"));
 assert.equal(p.page,10);
 assert.match(p.text,/tidak mendidih pada suhu 37,5/);
 assert.doesNotMatch(p.text,/latihan|pendahuluan|jawablah/i);
 assert.ok(keySentences(p.text).includes("Air adalah senyawa."));
});
test("Ringkasan satu topik tetap menyertakan dua fakta sejenis",()=>{
 const points=splitPoints(pages("Median adalah nilai tengah data terurut. Modus adalah nilai yang paling sering muncul."));
 const [f]=summaryFacts(points,briefGroups(points,0));
 assert.ok(f.details.some(s=>s.includes("Modus")));
});
