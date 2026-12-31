const {test}=require('node:test')
const assert=require('node:assert/strict')
const {library,bank,draw,visible}=require('../src/lib/study/workbooks.ts')
test("Semua bab, bidang dan paket soal",()=>{
 assert.equal(new Set(library.map(b=>b.id)).size,library.length)
 assert.equal(library.filter(b=>b.track==='field').length,10)
 let count=0
 for(const b of library){
  assert.ok(b.lead&&b.task&&b.solution&&b.points.length>=3)
  const pool=bank(b)
  count+=pool.length
  assert.equal(new Set(pool.map(q=>q.prompt)).size,pool.length,b.id)
  for(const q of pool)assert.ok(q.choices[q.answer]&&new Set(q.choices).size===3&&q.why)
  let prev=[]
  for(let j=0;j<12;j++){
   const batch=draw(b,prev)
   assert.equal(batch.length,6)
   for(const q of batch){
    assert.ok(!prev.includes(q.prompt))
    const orig=pool.find(o=>o.prompt===q.prompt)
    assert.equal(q.choices[q.answer],orig.choices[orig.answer])
   }
   prev=batch.map(q=>q.prompt)
  }
 }
 console.log('Variasi',count)
 for(const b of library){
   assert.ok(b.depth.length>160 && b.pitfall && b.glossary.length>=2,b.id)
   const terms=[...b.points,...b.glossary]
   assert.equal(new Set(terms.map(t=>t[0].toLowerCase())).size,terms.length,b.id)
   for(const [term,meaning] of terms)assert.ok(term.trim()&&meaning.trim(),b.id)
   if(b.subject==='Matematika')assert.ok(bank(b).length>=27,b.id)
 }
 for(const school of ['SMA','MA','SMK','MAK'])for(const term of ['10a','10b','11a','11b','12a','12b'])assert.ok(library.some(b=>b.term===term&&visible(b,school)),school+term)
})
