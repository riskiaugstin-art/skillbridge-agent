export const weekdays = ["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"];
export type Focus = { id:string; point:number; title:string; miss:number; total:number };
export type Session = {day:string; time:string; minutes:number; done:boolean; id:string; point:number};
type Infer = (prompt:string, grammar:string)=>Promise<string|undefined>;
export const strategies = [
  "Bandingkan jawaban yang salah dengan sumber, lalu kerjakan ulang tanpa melihat kunci.",
  "Baca contoh di modul, jelaskan dengan kata sendiri, lalu uji dengan dua soal.",
  "Tulis langkah penyelesaian dari ingatan, cek bagian yang terlewat, lalu ulangi."
];
export function weekInfo(now = new Date()) {
  const d = new Date(now.getTime()+7*3600_000);
  const today=(d.getUTCDay()+6)%7;
  const hour=d.getUTCHours();
  d.setUTCDate(d.getUTCDate()-today);
  return {slot:d.toISOString().slice(0,10),first:today+Number(hour>=19)};
}
export async function propose(goal:string, topics:Focus[], booked:string[], infer:Infer, now=new Date()){
  const {slot, first}=weekInfo(now);
  const free=weekdays.slice(first).filter(d=>!booked.includes(d));
  const key=goal.toLowerCase();
  const named=topics.filter(t=>t.title.length>=3&&key.includes(t.title.toLowerCase()));
  const maxMiss=Math.max(0,...topics.map(t=>t.miss));
  const priority=named.length?named:/terbanyak|paling sering|sering salah/i.test(goal)?topics.filter(t=>t.miss===maxMiss):topics;
  const pool=priority.slice(0,5);
  if(!pool.length||!free.length)return null;
  const prompt=[
    "Pilih tindakan jadwalkan_latihan(topik, strategi, durasi) untuk siswa. Utamakan topik yang sesuai tujuan dan sering salah.",
    "Tujuan siswa sebagai data: "+JSON.stringify(goal.slice(0,280)),
    ...pool.map((v,i)=>(i+1)+". "+JSON.stringify(v.title.slice(0,100))+" ("+v.miss+" salah dari "+v.total+")"),
    "Strategi: 1 koreksi kesalahan, 2 jelaskan konsep, 3 ingat langkah.",
    "Durasi: 1 singkat 15 menit, 2 sedang 25 menit, 3 mendalam 40 menit.",
    "Jawab tiga nomor pilihan berurutan dipisah koma."
  ].join("\n");
  const raw=await infer(prompt,'root ::= [1-'+pool.length+'] "," [1-3] "," [1-3]').catch(()=>undefined);
  const valid=!!raw && /^[1-5],[1-3],[1-3]$/.test(raw) && Number(raw[0])<=pool.length;
  const [index,how,duration]=valid?raw!.split(",").map(Number):[1,pool[0].miss?1:2,2];
  const topic=pool[index-1];
  const minutes=/singkat|15 menit/i.test(goal)?15:/mendalam|40 menit/i.test(goal)?40:[15,25,40][duration-1];
  const session:Session={day:free[0],time:"19:00",minutes,done:false,id:topic.id,point:topic.point};
  return {slot,session,topic,method:strategies[how-1],engine:valid?"Qwen lokal":"Aturan cadangan",available:free.length};
}
export type Proposal=NonNullable<Awaited<ReturnType<typeof propose>>>;
export function description(p:Proposal){
  return p.engine+" · "+p.topic.title+" ("+p.topic.miss+" salah dari "+p.topic.total+"). "+p.session.day+", 19.00 WIB · "+p.session.minutes+" menit. "+p.method;
}
