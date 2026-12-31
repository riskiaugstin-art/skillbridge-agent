#!/usr/bin/env bash
set -euo pipefail
# Run on an isolated Docker network with the built image, never against user data.
docker network inspect sumu-duel-test >/dev/null 2>&1 && exit 1
docker container inspect duel-test-db >/dev/null 2>&1 && exit 1
docker container inspect duel-test-web >/dev/null 2>&1 && exit 1
docker network create --internal sumu-duel-test
docker run --rm -d --name duel-test-db --network sumu-duel-test -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16-alpine
sleep 4
url=postgresql://postgres@duel-test-db/postgres
docker run --rm --network sumu-duel-test -e DATABASE_URL=$url sumuhun:duels node_modules/.bin/prisma migrate deploy | tail -3
docker run --rm -d --name duel-test-web --network sumu-duel-test -e DATABASE_URL=$url -e FORCE_HTTPS=false -e ALLOW_HTTP_SESSION=true -e APP_ORIGIN=http://127.0.0.1:3897 -e SUPABASE_URL=https://test.invalid -e SUPABASE_SERVICE_ROLE_KEY=test -e SESSION_SECRET="$(openssl rand -hex 40)" sumuhun:duels

sleep 5
docker exec -i duel-test-web node <<'JS'
const {Client}=require('pg'),assert=require('node:assert/strict'),c=require('node:crypto');
(async()=>{
assert.equal(new URL(process.env.DATABASE_URL).hostname,'duel-test-db');
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
const base='http://127.0.0.1:3000/api/';
const post=(path,data,cookie='')=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',cookie},body:JSON.stringify(data)});
const users=[];
for(const id of ['murid','teman','tinggi','baru']){
 const email=id+'@example.invalid',password=c.randomBytes(24).toString('hex'),salt=c.randomBytes(16).toString('hex');
 await db.query('INSERT INTO "User"(id,email,username,"displayName","emailVerifiedAt","updatedAt","passwordHash","totalXp") VALUES ($1,$2,$1,$3,now(),now(),$4,$5) ON CONFLICT DO NOTHING',[id,email,id==='teman'?'Teman Belajar Dengan Nama Panjang':id,salt+':'+c.scryptSync(password,salt,64).toString('hex'),id==='tinggi'?21000:0]);
 const res=await post('auth/login',{email,password});assert.equal(res.status,200);
 users.push(res.headers.get('set-cookie').split(';')[0]);
}
const get=async(i,path)=>(await fetch(base+path,{headers:{cookie:users[i]}})).json();
const act=async(i,action,obj={})=>{const res=await post('community',{action,...obj},users[i]);const json=await res.json();if(!res.ok)throw Error(JSON.stringify(json));return json};
const duels=i=>get(i,"community?view=duels");
await db.query(`INSERT INTO "StudyDocument"(id,"userId","moduleName","fileName","mimeType","fileSize",sha256,"storagePath",status,"updatedAt") VALUES ('example','murid','test','Modul Biologi.pdf','application/pdf',5,'dummy','example','READY',now()) ON CONFLICT DO NOTHING`);
for(let i=1;i<=15;i++){
const text="--- HALAMAN "+i+" ---\n\nDirektorat Jenderal Guru dan Tenaga Kependidikan\n\n@2021, Direktorat SMA, Direktorat Jenderal PAUD, DIKDAS dan DIKMEN "+i+" Fotosintesis adalah proses tumbuhan membuat gula. Uji nomor "+i+" menghasilkan "+(2*i)+" gelembung per menit.\n\n--- HALAMAN MEMILIKI KANDIDAT INFORMASI VISUAL ---\n\nPeriksa gambar halaman untuk menemukan tabel, grafik, diagram, rumus, ilustrasi, label, angka, dan hubungan visual yang tidak tertangkap oleh ekstraksi teks.";
await db.query('INSERT INTO "DocumentPage" (id,"documentId","pageNumber",text,"updatedAt") VALUES ($1,\'example\',$2,$3,now()) ON CONFLICT DO NOTHING',["p"+i,i,text])}
const home=await get(0,'campus');assert.equal(home.lessons[0].points.length,15);assert.equal(home.lessons[0].points[14].page,15);
assert(!home.lessons[0].points.some(p=>/--- HALAMAN|KANDIDAT INFORMASI VISUAL|Periksa gambar halaman|Direktorat Jenderal/i.test(p.text)));
console.log('PDF clean OK')
await act(1,'invite',{id:'murid'});assert.equal((await act(0,'invite',{id:'teman'})).existing,true);
const row=(await duels(1)).matches[0];assert.equal(row.questions.length,5);assert(!('key' in row.questions[0]));
await act(1,'submitDuel',{id:row.id,answers:[1,1,1,1,1]});
console.log('friend OK');
const queue=i=>act(i,'queueDuel',{join:true});
assert((await queue(0)).until);assert((await queue(2)).until);
assert.equal((await queue(3)).until,0);
const pair=(await duels(0)).matches.find(d=>d.publicMatch);assert.equal(pair.peer,'baru');assert.equal((await duels(2)).matches.length,0);
await act(2,'queueDuel',{join:false});assert.equal((await duels(2)).waiting,0);
for(let index=0;index<5;index++){
 await Promise.all([0,3].map(i=>act(i,'playRound',{id:pair.id,index,choice:1})));
 const round=(await duels(0)).matches.find(d=>d.id===pair.id);
 assert.equal(round.mine.answered,index+1);assert.equal(round.other.answered,index+1);
 assert(!round.questions.some(q=>"blue" in q||"red" in q||"key" in q));
 if(index===0)await assert.rejects(act(0,'playRound',{id:pair.id,index,choice:2}));
}
const final=(await duels(0)).matches.find(d=>d.publicMatch);assert.equal(final.rival,final.score);
console.log('tier pairing + cancellation + scores OK');await db.end()
})().catch(e=>{console.error(e.message,e.stack?.split('\n')[1]);process.exit(1)})
JS
docker stop duel-test-web duel-test-db
docker network rm sumu-duel-test
