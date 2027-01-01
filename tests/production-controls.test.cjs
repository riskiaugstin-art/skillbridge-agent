const {test}=require("node:test");
const assert=require("node:assert/strict");
const {securityStore,consume,audit}=require("../src/lib/security/state.ts");
const {reserveAI}=require("../src/lib/security/ai-budget.ts");
const {validOffice}=require("../src/lib/security/office.ts");
const JSZip=require("jszip");
test("Batas konsisten sampai jendela berakhir dan log tanpa identitas mentah",()=>{
 const now=Date.now();
 assert.ok(consume("qa",1,3000,now).allowed);
 assert.equal(consume("qa",1,3000,now+10).allowed,false);
 assert.ok(consume("qa",1,3000,now+3001).allowed);
 audit("login","person-test");
 assert.equal(securityStore().prepare("SELECT count(*) AS n FROM events WHERE actor=?").get("person-test").n,0);
});
test("AI daring perlu izin, kuota dan akun terdaftar",()=>{
 delete process.env.ALLOW_PAID_AI;
 assert.equal(reserveAI("one"),false);
 process.env.ALLOW_PAID_AI="true";
 process.env.AI_DAILY_CALLS="1";
 assert.equal(reserveAI("guest_1"),false);
 assert.ok(reserveAI("one"));
 assert.equal(reserveAI("two"),false);
});
test("Struktur Office sesuai ekstensi dan metadata wajib",async()=>{
 const z=new JSZip();
 z.file("[Content_Types].xml","<Types/>");z.file("_rels/.rels","<Relationships/>");
 const build=()=>z.generateAsync({type:"nodebuffer"});
 assert.equal(await validOffice(await build(),".docx"),false);
 z.file("word/document.xml","<document/>");
 assert.equal(await validOffice(await build(),".docx"),true);
 assert.equal(await validOffice(await build(),".pptx"),false);
 z.file("word/vbaProject.bin","fixture");
 assert.equal(await validOffice(await build(),".docx"),false);
});
