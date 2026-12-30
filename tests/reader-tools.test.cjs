/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require("node:test")
const assert=require("node:assert/strict")
process.env.DATABASE_URL="postgresql://localhost:55476/test"
const {memoryKey,definition,toolInput,searchWiki}=require("../src/lib/study/tool.ts")
const text="Klorofil adalah pigmen hijau daun. Air diserap akar."
test("Definisi dari kutipan utuh, hindari potongan kata",()=>{
assert.equal(definition(text,"KLOROFIL"),"Klorofil adalah pigmen hijau daun.")
assert.equal(definition(text,"rofil"),undefined)
assert.equal(definition(text,"Air"),undefined)
})
test("Koreksi tersambung ke pertanyaan dan versi poin yang sama",()=>{
const a=toolInput.parse({id:"a",point:1,term:"Energi",mode:"arti"})
const key=memoryKey(text,a)
assert.equal(key,memoryKey(text,{...a,term:"energi",mode:"koreksi"}))
for(const change of [{id:"b"},{point:2},{mode:"tanya"},{term:"air"}])assert.notEqual(key,memoryKey(text,{...a,...change}))
assert.notEqual(key,memoryKey(text+" Baru",a))
assert.equal(a.local,true)
})
test("Referensi hanya dari Wikipedia dan cuplikan tanpa markup",async t=>{
t.mock.method(global,"fetch",async url=>{
assert.equal(url.hostname,"id.wikipedia.org")
assert.equal(url.searchParams.get("srsearch"),"akar & daun")
return Response.json({query:{search:[{title:"Akar",pageid:123,snippet:"<span>Akar</span>"}]}})
})
assert.deepEqual(await searchWiki("akar & daun"),[{title:"Akar",url:"https://id.wikipedia.org/?curid=123",excerpt:"Akar"}])
})
