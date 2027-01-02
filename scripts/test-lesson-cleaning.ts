import assert from "node:assert/strict";
import { splitPoints } from "../src/lib/study/practice";
import { briefGroups } from "../src/lib/study/brief";

const pages=[
 "Modul Statistika Kelas XII PENYUSUN Tim Akademik",
 "DAFTAR ISI\nPenyusun .......... 2\nBab I ............ 6",
 "Pembelajaran ....... 6\nDaftar Pustaka .......... 11",
 "GLOSARIUM Histogram : Diagram batang",
 "PENDAHULUAN A. Identitas Modul\nPelajari uraian materi yang disediakan.",
 "KEGIATAN PEMBELAJARAN 1 Data A. Tujuan Pembelajaran Setelah belajar Anda akan mengetahui mean. B. Uraian Materi Mean adalah jumlah seluruh data dibagi banyaknya data. Rata-rata sangat dipengaruhi oleh nilai ekstrem.",
 "7 | IPA - Biologi Median merupakan nilai tengah setelah data diurutkan. Median lebih tahan terhadap nilai ekstrem.",
 "EVALUASI 1. Perhatikan soal berikut!",
 "KUNCI JAWABAN EVALUASI 1. A 2. B",
 "DAFTAR PUSTAKA Penulis. 2020. Penerbit.",
 "Penerbit lain. 2017. Jakarta.",
 "BAB II Variasi data\nModus adalah nilai dengan frekuensi terbesar. Modus dapat lebih dari satu.",
 "Rentang adalah selisih nilai terbesar dan terkecil.\nDAFTAR PUSTAKA\nPenulis. 2019.",
].map((text,i)=>({pageNumber:i+1,text:"--- HALAMAN "+(i+1)+" ---\n"+text+"\n--- HALAMAN MEMILIKI KANDIDAT INFORMASI VISUAL ---"}));
const points=splitPoints(pages);
assert.deepEqual(points.map(p=>p.page),[6,7,12,13]);
assert(!points.some(p=>/Daftar Pustaka|HALAMAN|tujuan pembelajaran|IPA - Biologi|Penerbit/i.test(p.text)));
for(const group of briefGroups(points,null)){
  for(const choice of group)assert(points[choice.point].text.includes(choice.text));
}
assert.equal(splitPoints([{pageNumber:1,text:"DAFTAR PUSTAKA\nPenulis, 2020."}]).length,0);
assert.equal(splitPoints([{pageNumber:1,text:"Referensi sel merupakan alamat sel pada lembar kerja."}]).length,1);
console.log("Penyaringan bagian nonmateri dan referensi kalimat OK");
