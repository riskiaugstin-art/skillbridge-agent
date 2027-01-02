const {test}=require("node:test");
const a=require("node:assert/strict");
process.env.SECURITY_DB_PATH=":memory:";
const {verifiedDraft,enqueue,progress,rewriteOne}=require("../src/lib/study/rewrite.ts");
const source="Energi tidak hilang ketika benda bergerak sejauh 20 meter.";
test("penyaring draf menolak perubahan angka dan negasi",()=>{
 a.equal(verifiedDraft(source,source.replace("20","30")),"");
 a.equal(verifiedDraft(source,source.replace("tidak ","")),"");
 a.equal(verifiedDraft(source,"Tidak tahu."),"");
 a.equal(verifiedDraft(source,source),source);
 a.equal(verifiedDraft("Akar menyerap air. Daun menyerap karbon dioksida melalui stomata.","Akar menyerap karbon dioksida melalui stomata."),"");
});
test("antrean persisten per topik, penolakan draf dan pemisahan akun",async()=>{
 const points=[1,2].map(page=>({page,text:source,title:"Energi"}))
 enqueue("a","d",points);
 a.equal(progress("b","d",0),null);
 await rewriteOne(async()=>points,async()=>source);
 enqueue("a","d",points);
 a.equal(progress("a","d",0).pos,1);
 await rewriteOne(async()=>points,async()=>source.replace("20","99"),Date.now()+2000);
 const p=progress("a","d",0);
 a.equal(p.pos,2);a.equal(p.failed,1);a.equal(p.parts[0].body,source);
 a.equal(p.parts[1].body,"");
});
test("jika Qwen sibuk, topik dicoba lagi tanpa kehilangan sumber",async()=>{
 const points=[{page:1,text:source,title:"Energi"}]
 enqueue("a","retry",points);
 await rewriteOne(async()=>points,async()=>undefined);
 a.ok(progress("a","retry",0).retry);
 await rewriteOne(async()=>points,async()=>source,Date.now()+32000);
 a.equal(progress("a","retry",0).pos,1);
});
