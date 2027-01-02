const test=require("node:test"),assert=require("node:assert/strict");
const {propose,weekInfo}=require("../src/lib/agent/planner.ts");
const {topicsDemo,goalsDemo}=require("../src/lib/agent/scenario.ts");
const {briefGroups}=require("../src/lib/study/brief.ts");
const {createQuiz}=require("../src/lib/study/practice.ts");
const monday=new Date("2026-12-28T02:00:00Z");
test("Tujuan eksplisit tetap benar saat model menyarankan pilihan di luar batas",async()=>{
 for(const [i,goal] of goalsDemo.entries()){
 const p=await propose(goal,topicsDemo,["Senin"],async()=>"3,2,1",monday);
 assert.equal(p.topic.title,topicsDemo[i].title);assert.equal(p.session.day,"Selasa");
 assert.equal(p.engine,"Aturan cadangan");
 }
});
test("Aksi terbatas pada hari kosong dan pilihan yang sah",async()=>{
 const p=await propose("Berlatih",topicsDemo,["Senin","Selasa"],async()=>"2,3,1",monday);
 assert.equal(p.engine,"Qwen lokal");assert.equal(p.session.minutes,15);assert.equal(p.session.day,"Rabu");
 assert.equal(weekInfo(new Date("2027-01-03T15:00:00Z")).first,7);
 assert.equal(await propose("Belajar",topicsDemo,[],async()=>"1,2,1",new Date("2027-01-03T15:00:00Z")),null)
});
test("Ringkasan dan soal menolak petunjuk dan daftar isi dalam poin lama",()=>{
 const points=[{page:2,title:"Median",text:"Daftar isi modul memuat ringkasan yang panjang. Pelajari uraian materi dengan saksama. Median adalah nilai tengah data yang telah diurutkan."}];
 assert.deepEqual(briefGroups(points,null).flat().map(s=>s.text),["Median adalah nilai tengah data yang telah diurutkan."]);
 const [q]=createQuiz([{id:"m",fileName:"Data",points,status:"READY"}],[{id:"m",points:[0],count:1}],1,true);
 assert.equal(q.key,"median");assert.match(q.excerpt,/^Median/);
});
