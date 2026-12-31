import books from "./workbooks.json";
import {smk, type LessonSMK} from "./smk";

import exercises from "./exercises.json";
export const library=books.map(b=>{
 const {task,solution,scenarios}=exercises[b.id as keyof typeof exercises];
 return {...b,task,solution,points:b.points.map((p,i)=>[...p,scenarios[i]])};
});
export type Book = typeof library[number];
type Check = LessonSMK["checks"][number];
export const termName=(b:Book)=> "Kelas "+b.term.slice(0,2)+" · "+(b.term.endsWith("a")?"Ganjil":"Genap");
export function visible(b:Book,school:string){
 if(!school)return true;
 const vocational=["SMK","MAK"].includes(school);
 const madrasah=["MA","MAK"].includes(school);
 switch(b.track){
 case "general":return !vocational;
 case "voc":case "field":return vocational;
 case "mad":return madrasah;
 case "regular":return !madrasah;
 default:return true;
 }
}
function calculations(id:string){
 const result:Check[]=[];
 for(let i=1;i<=12;i++){
  const n=2+i, k=i%4+2, total=n*k;
  function add(prompt:string,correct:number,why:string){
   result.push({prompt,choices:[correct,correct+k,correct-1].map(String),answer:0,why});
  }
  switch(id){
   case "pangkat":add("Jika 2^"+n+" × 2^"+k+" = 2^m, berapa m?",n+k,"Basis sama, jumlahkan pangkatnya. "+n+" + "+k+" = "+(n+k));break;
   case "akar":add("Sederhanakan √"+2*n*n+" menjadi a√2. Berapa a positif?",n,"Keluarkan faktor kuadrat sempurna. √("+n+"² × 2) = "+n+"√2.");break;
   case "eksponensial":add("Ada "+n+" sel. Jumlahnya berlipat dua setiap jam. Berapa sel setelah "+k+" jam?",n*2**k,"Kalikan jumlah awal dengan 2 sebanyak "+k+" kali. Hasilnya "+n*2**k+".");break;
   case "spl":add("x + y + z = "+(n+7)+", y + z = 7 dan y − z = 1. Berapa x?",n,"Kurangi persamaan pertama dengan persamaan kedua untuk menghilangkan y dan z.");break;
   case "daerah":add("Dengan x + 2y ≤ "+(n+2*k)+" dan y = "+k+", berapa x terbesar?",n,"Kurangi batas dengan 2 × "+k+". Nilai pada garis batas diizinkan.");break;
   case "kuadrat":add("Berapa akar terbesar dari x² − "+(n+1)+"x + "+n+" = 0?",n,"Faktornya (x − 1)(x − "+n+"). Masing-masing faktor dapat bernilai nol.");break;
   case "parabola":add("Pada y = (x − "+n+")² + "+k+", di nilai x berapa y minimum?",n,"Kuadrat terkecil adalah nol. Ini terjadi saat x = "+n+".");break;
   case "trig":add("Sisi miring segitiga siku-siku "+2*n+" cm. Jika sin A = 0,5, berapa cm sisi di depan A?",n,"Kalikan sinus dengan sisi miring. 0,5 × "+2*n+" = "+n+".");break;
   case "kuartil":add("Q₁ = "+k+" dan Q₃ = "+(k+n)+". Berapa jangkauan interkuartil?",n,"Kurangi kuartil atas dengan kuartil bawah. "+(k+n)+" − "+k+" = "+n+".");break;
   case "histogram":add("Dua kelas bersebelahan pada histogram memiliki frekuensi "+n+" dan "+k+". Berapa total data keduanya?",n+k,"Jumlahkan banyak data pada kedua kelas. Hasilnya "+(n+k)+".");break;
   case "aritmetika":add("Baris pertama "+n+" kursi. Tiap baris bertambah "+k+". Berapa kursi di baris keempat?",n+3*k,"Tiga kali penambahan, sehingga U₄ = "+n+" + 3 × "+k+".");break;
   case "geometri":add("Barisan geometri dimulai dari "+n+" dengan rasio "+k+". Berapa suku ketiga?",n*k*k,"Kalikan suku awal dengan rasio dua kali. Hasilnya "+n*k*k+".");break;
   case "majemuk":add("Modal "+n*100+" ribu tumbuh majemuk 10% per tahun. Berapa ribu setelah dua tahun?",n*121,"Kalikan dengan 1,1 dua kali. Faktor akhirnya 1,21.");break;
   case "komposisi":add("f(x) = x + "+k+" dan g(x) = 2x. Berapa g(f("+n+"))?",2*(n+k),"Hitung f dahulu, lalu gandakan "+(n+k)+".");break;
   case "invers":add("f(x) = 2x + "+k+". Berapa f⁻¹("+(2*n+k)+")?",n,"Kurangi "+k+", kemudian bagi dua untuk membalik operasi.");break;
   case "lingkaran":add("Sudut pusat "+n*10+"°. Berapa derajat sudut keliling yang menghadap busur yang sama?",n*5,"Sudut keliling setengah sudut pusat untuk busur yang sama.");break;
   case "scatter":add("Titik mengikuti pola y = 3x + 2. Saat x = "+n+", berapa y agar titik tepat pada pola?",3*n+2,"Substitusikan "+n+" ke aturan. Hasilnya "+(3*n+2)+".");break;
   case "peluang":add("Dari 100 siswa, "+(n+3)+" suka musik, 20 suka tari, 3 suka keduanya. Berapa persen suka setidaknya satu?",n+20,"Jumlahkan kedua kelompok dan kurangi 3 agar irisan dihitung sekali.");break;
   case "syarat":add("Dari 20 anggota klub, "+n+" naik bus. Jika dipilih acak dari klub, berapa persen peluang ia naik bus?",n*5,"Ruang sampel dibatasi 20 anggota. Hitung "+n+" ÷ 20 × 100%.");break;
   case "kombinasi":add("Dari "+n+" peserta, berapa cara memilih dua wakil setara?",n*(n-1)/2,"Urutan tidak penting. Bagi "+n+" × "+(n-1)+" dengan 2.");break;
   case "mtk-diskon":{
    const rate=[10,15,20,25][i%4],price=n*20000,cut=price*rate/100;
    add("Harga Rp"+price.toLocaleString("id-ID")+" dipotong "+rate+"%. Berapa rupiah yang dibayar?",price-cut,"Potongan "+rate+"% × "+price+" = "+cut+". Harga akhir "+(price-cut)+" rupiah.");break;
   }
   case "info-if":result.push({prompt:"Program menampilkan A jika x "+(i%2?"≤":"<")+" "+n+", selain itu B. Apa hasil saat x = "+n+"?",choices:["A","B","Keduanya"],answer:i%2?0:1,why:i%2?"≤ mencakup nilai yang sama.":"< mensyaratkan nilai lebih kecil."});break;
   case "energi":add("Daya tetap "+n*10+" W selama "+k+" jam. Berapa Wh?",total*10,n*10+" W × "+k+" jam = "+total*10+" Wh.");break;
   case "fisika":add("Pelari menempuh "+total+" m dalam "+k+" detik. Berapa kelajuan rata-rata dalam m/s?",n,total+" dibagi "+k+" = "+n+" m/s.");break;
   case "maritim":add("Pada "+n+" knot selama "+k+" jam, berapa mil laut perjalanan?",total,n+" × "+k+" = "+total+" mil laut.");break;
   case "agri":add("Panen "+total+" kg dari "+n+" m². Berapa kg per m²?",k,total+" ÷ "+n+" = "+k+" kg/m².");break;
   case "geografi":add("Pada skala 1 banding 100.000, berapa km yang diwakili "+n+" cm?",n,"100.000 cm = 1 km. Maka "+n+" cm mewakili "+n+" km.");break;
   case "pkk":add("Terjual "+n+" barang seharga "+k+" ribu rupiah per unit. Berapa ribu rupiah omzetnya?",total,"Omzet = "+n+" × "+k+" = "+total+" ribu rupiah.");break;
   case "mtkl":add("Jika P(x) = x² + "+k+", berapa P("+n+")?",n*n+k,n+" × "+n+" + "+k+" = "+(n*n+k));break;
  }
 }
 return result;
}
export function bank(b:Book):Check[]{
 const col=(i:number)=>b.points.map(p=>p[i]);
 return [...(smk.find(t=>t.id===b.id)?.checks||[]),...b.points.flatMap(([term,meaning,example,scenario],answer)=>{
  const why=term+" — "+meaning+" Misalnya, "+example;
  return [
   {prompt:"Pilih istilah atau ungkapan yang sesuai. "+meaning,choices:col(0),answer,why},
   {prompt:"Manakah contoh yang cocok dengan “"+term+"”?",choices:col(2),answer,why},
   {prompt:scenario+" — Pilih yang paling sesuai.",choices:col(0),answer,why},
   {prompt:"Bagaimana kamu menjelaskan “"+term+"”?",choices:col(1),answer,why},
   {prompt:"Situasi mana yang sesuai dengan “"+term+"”?",choices:col(3),answer,why}
  ];
 }),...calculations(b.id)];
}
function mix<T>(values:T[]){
 const a=values.slice();
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [a[i],a[j]]=[a[j],a[i]];
 }
 return a;
}
export function draw(book:Book,recent:string[]=[]){
 const pool=mix(bank(book)).filter(q=>!recent.includes(q.prompt));
 return pool.slice(0,6).map(q=>{
  const choices=mix(q.choices);
  return {...q,choices,answer:choices.indexOf(q.choices[q.answer])};
 });
}
