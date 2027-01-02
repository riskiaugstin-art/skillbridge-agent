const {test}=require('node:test')
const assert=require('node:assert/strict')
const {smk}=require('../src/lib/study/smk.ts')
test('Katalog SMK punya lima mapel, ID unik dan latihan valid',()=>{
 assert.equal(new Set(smk.map(t=>t.id)).size,smk.length)
 for(const name of ['Matematika','Bahasa Inggris','Informatika','PAI','Bahasa Indonesia'])assert.ok(smk.some(t=>t.subject===name))
 for(const t of smk){
  assert.match(t.id,/^[a-z0-9-]+$/)
  assert.ok(t.term&&t.definition&&t.steps.length&&t.checks.length>=2)
  for(const q of t.checks){
   assert.ok(q.choices[q.answer]&&q.why)
   assert.equal(new Set(q.choices).size,q.choices.length)
  }
 }
})