#!/usr/bin/env bash
set -euo pipefail
network=sumu-qa72
for name in qa72-web qa72-db;do if docker container inspect "$name" >/dev/null 2>&1;then exit 1;fi;done
docker network create --internal "$network" >/dev/null
docker run --name qa72-db --network "$network" -d --memory 480m --cpus .7 --tmpfs /var/lib/postgresql/data:rw,size=300m -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-bookworm >/dev/null
trap 'docker rm -f qa72-web qa72-db >/dev/null 2>&1 || :; docker network rm "$network" >/dev/null 2>&1 || :' EXIT
sleep 4
export DATABASE_URL=postgresql://postgres@qa72-db:5432/postgres
docker run --rm --network "$network" --memory 512m -e DATABASE_URL "${SUMUHUN_QA_IMAGE:?Set SUMUHUN_QA_IMAGE to the local release image}" node_modules/.bin/prisma db push
export SESSION_SECRET=$(openssl rand -hex 42)
export ADMIN_TOTP_SECRET=$(python3 -c 'import base64,os;print(base64.b32encode(os.urandom(20)).decode())')
docker run -e ADMIN_TOTP_SECRET --name qa72-web --network "$network" -d --memory 950m --cpus 1 --tmpfs /state:rw,uid=1000,gid=1000 -e ADMIN_USER_ID=qa-admin -e SECURITY_DB_PATH=/state/qa.db -e DATABASE_URL -e SESSION_SECRET -e SUPABASE_URL=https://qa.invalid -e SUPABASE_SERVICE_ROLE_KEY=qa-placeholder "${SUMUHUN_QA_IMAGE:?Set SUMUHUN_QA_IMAGE to the local release image}" >/dev/null
sleep 5
docker exec qa72-web node -p 'require("ws/package.json").version'
docker exec -i qa72-web node <<'JS'
const a=require("node:assert/strict")
a.equal(new URL(process.env.DATABASE_URL).hostname,"qa72-db")
const call=(cookie="",path="study/documents",data)=>fetch("http://127.0.0.1:3000/api/"+path,{headers:{cookie,"content-type":"application/json"},method:data?"POST":"GET",body:JSON.stringify(data)})
async function run(){
 const db=new (require("pg").Client)({connectionString:process.env.DATABASE_URL})
 await db.connect()
 const c=require("node:crypto")
 for(const [id,role] of [["qa-admin","ADMIN"],["qa-user","USER"]]){
  const pass=c.randomBytes(24).toString("hex"),salt=c.randomBytes(16).toString("hex"),email=id+"@example.invalid"
  const hash=salt+":"+c.scryptSync(pass,salt,64).toString("hex")
  await db.query('INSERT INTO "User" ("id", "email", "username", "displayName","role","passwordHash","emailVerifiedAt","updatedAt") VALUES ($1,$2,$1,$1,$3,$4,now(),now())',[id,email,role,hash])
  if(role==="USER"){
    const code=String(c.randomInt(100000,1000000))
    const digest=c.createHmac("sha256",process.env.SESSION_SECRET).update(code).digest("hex")
    await db.query('UPDATE "User" SET "emailVerifiedAt"=NULL, "emailVerificationCodeHash"=$1, "emailVerificationExpiresAt"=now()+make_interval(mins => 5) WHERE id=$2',[digest,id])
    const otp=await call("","auth/verify-email",{email,code})
    a.equal(otp.status,200)
    a.equal((await otp.json()).verified,true)
    const cleared=await db.query('SELECT "emailVerificationCodeHash" IS NULL AND "emailVerifiedAt" IS NOT NULL AS ok FROM "User" WHERE id=$1',[id])
    a.equal(cleared.rows[0].ok,true)
    console.log("isolated email OTP accepted and cleared")
  }
  const cs=[]
  for(let n=0;n<2;n++){
   const login=await call("","auth/login",{email,password:pass});a.equal(login.status,200)
   cs.push(login.headers.get("set-cookie").split(";")[0])
  }
  a.equal((await call(cs[1])).status,200)
  const view=async cookie=> (await fetch("http://127.0.0.1:3000/dashboard/admin",{headers:{cookie}})).text()
  const change=async (cookie,enabled,rev,confirm=true,job="database")=>(await call(cookie,"../dashboard/admin/backup",{enabled,rev,confirm,job})).status
  a.equal(await change(cs[0],false,0),403)
  const verify=async (cookie,code)=> (await call(cookie,"../dashboard/admin/verify",{code})).status
  const code=new (require("otpauth").TOTP)({secret:process.env.ADMIN_TOTP_SECRET}).generate()
  a.equal((await view(cs[0])).includes("Riwayat keamanan"),false)
  if(role==="ADMIN"){
   a.equal(await verify(cs[0],code),200)
   a.equal(await verify(cs[1],code),403)
   a.equal(await change(cs[1],false,0),403)
   a.equal(await change(cs[0],false,0,false),400)
   a.equal(await change(cs[0],false,0,true,"unknown"),400)
   for (const job of ["database","storage"]){
     a.equal(await change(cs[0],false,0,true,job),204)
     a.equal(await change(cs[0],true,0,true,job),409)
     a.equal((await view(cs[0])).includes("Nonaktif"),true)
     a.equal(await change(cs[0],true,1,true,job),204)
   }
   console.log("backup guards, isolation, pause/resume, stale changes OK")
   a.equal((await view(cs[0])).includes("Riwayat keamanan"),true)
   a.equal((await view(cs[1])).includes("Riwayat keamanan"),false)
  }else a.equal(await verify(cs[0],code),403)
  a.equal((await call(cs[0],"auth/logout?all=1",{})).status,200)
  a.equal((await call(cs[1])).status,401)
 }
 await db.end()
 console.log("admin, user, multi-session logout OK")
 const cookies=[], ids=new Set()
 for(let j=0;j<10;j++){
  const r=await call("","campus?guest=1",{})
  a.equal(r.status,200)
  const cookie=r.headers.get("set-cookie").split(";")[0]
  cookies.push(cookie)
  const docs=await (await call(cookie)).json()
  a.equal(docs.total,1)
  ids.add(docs.documents[0].id)
 }
 a.equal(ids.size,10)
 const times=[]
 for(let i=0;i<10;i++)await Promise.all([...cookies,...cookies,...cookies,...cookies].map(async (c,j)=>{
  const t=Date.now(),r=await call(c);a.equal(r.status,200)
  const d=await r.json();a.equal(d.documents[0].id,[...ids][j%10]);times.push(Date.now()-t)
 }))
 console.log("10 guests, 400 reads concurrency 40 p95(ms)",times.sort((a,b)=>a-b)[379])
 a.equal((await call(cookies[0],"auth/logout",{})).status,200)
 a.equal((await call(cookies[0])).status,401)
 a.equal((await call(cookies[1])).status,200)
 a.equal((await call(cookies[1],"study/grade",{})).status,410)
 console.log("isolation/logout/retirement OK")
}
run().catch(e=>{console.log(e.name,e.code,Number(e.actual),Number(e.expected),e.stack.split("\n").find(l=>l.includes("at run")));process.exit(1)})
JS
