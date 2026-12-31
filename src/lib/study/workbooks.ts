import books from "./workbooks.json";
import {smk, type LessonSMK} from "./smk";

export type Book = typeof books[number];
export const library=books;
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
