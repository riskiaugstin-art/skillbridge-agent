const {test}=require('node:test')
const assert=require('node:assert/strict')
const volumes=require('../src/lib/study/volumes.json')
const texts=require('../src/lib/study/workbooks.json')
const exercises=require('../src/lib/study/exercises.json')
test('Lima bab per buku, semua bacaan dan soal terpisah',()=>{
 const ids=[]
 for(const v of volumes){
  assert.equal(v.chapters.length,5)
  for(const c of v.chapters){
   assert.ok(c.caseStudy.length>=140,c.title)
   assert.ok(c.title&&c.goal&&c.body&&c.detail&&c.summary&&c.keys.length)
   assert.ok(c.caption&&c.interpretation&&c.table.length>=3&&c.table.every(row=>row.length===c.table[0].length))
   ids.push(...c.keys)
  }
 }
 assert.equal(new Set([...ids,...volumes.map(v=>v.id)]).size,ids.length+volumes.length)
 assert.deepEqual(ids.sort(),texts.map(t=>t.id).sort())
 assert.deepEqual(ids,Object.keys(exercises).sort())
 for(const t of texts){
  assert.ok(!('task' in t)&&!('solution' in t)&&t.points.every(p=>p.length===3))
  assert.equal(exercises[t.id].scenarios.length,t.points.length)
 }
})
