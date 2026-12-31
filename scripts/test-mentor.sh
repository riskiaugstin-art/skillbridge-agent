#!/bin/bash
set -eu
image=${IMAGE:-sumuhun:mentor}
docker network inspect sumu-agent-test >/dev/null 2>&1 && exit 1
docker network create --internal sumu-agent-test
work=$(mktemp -d)
trap 'docker stop agent-test-web agent-test-db >/dev/null 2>&1 || true; docker network rm sumu-agent-test >/dev/null; rm -f "$work/mock.cjs"; rmdir "$work"' EXIT
docker run --rm -d --name agent-test-db --network sumu-agent-test -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16-alpine
sleep 5
url=postgresql://postgres@agent-test-db/postgres
docker run --rm --network sumu-agent-test -e DATABASE_URL=$url "$image" node_modules/.bin/prisma migrate deploy | tail -3
cat > "$work/mock.cjs" <<'JS'
const fs=require("node:fs"),real=global.fetch;
global.fetch=async (url,opt)=>{
if(String(url)==="https://api.brevo.com/v3/smtp/email"){
 const body=JSON.parse(opt.body);
 if(body.to[0].email!=="nara@example.invalid")throw Error("Test only");
 fs.writeFileSync("/tmp/test-code",body.textContent.match(/\b\d{6}\b/)[0],{mode:0o600});
 return Response.json({messageId:"mock"},{status:201});
}
return real(url,opt)
}
JS
docker run --rm -d --name agent-test-web --network sumu-agent-test -v "$work/mock.cjs:/mock.cjs:ro" -e NODE_OPTIONS=--require=/mock.cjs -e SUMUHUN_LOCAL_DOCKER=true -e BREVO_API_KEY=mock -e EMAIL_FROM=test@example.invalid -e DATABASE_URL=$url -e FORCE_HTTPS=false -e ALLOW_HTTP_SESSION=true -e SUPABASE_URL=https://test.invalid -e SUPABASE_SERVICE_ROLE_KEY=test -e SESSION_SECRET="$(openssl rand -hex 40)" "$image"
if [ "${QWEN_NETWORK:-}" != "" ]; then docker network connect "$QWEN_NETWORK" agent-test-web; fi
sleep 5
docker cp scripts/prune-guests.cjs agent-test-web:/app/prune-guests.cjs
docker exec -i agent-test-web node <<'JS'
const {Client}=require("pg"),a=require("node:assert/strict"),fs=require("node:fs"),c=require("node:crypto");
(async()=>{
a.equal(new URL(process.env.DATABASE_URL).hostname,"agent-test-db");
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
const api="http://127.0.0.1:3000/api/";
let cookie="";
const call=async (path,data,status=200)=>{
 const response=await fetch(api+path,{method:"POST",headers:{cookie,"Content-Type":"application/json"},body:JSON.stringify(data)});
 const json=await response.json();
 if(response.status!==status)throw Error(path+" "+response.status+" "+String(json.error||json.message));
 if(response.headers.get("set-cookie"))cookie=response.headers.get("set-cookie").split(";")[0];
 return json;
};
const email="nara@example.invalid",password=c.randomBytes(18).toString("hex");
const code=()=>fs.readFileSync("/tmp/test-code","utf8");
await call("auth/register",{email,password,displayName:"Nara",confirmPassword:password},201);
await call("auth/resend-code",{email});
await call("auth/verify-email",{email,code:code()});
await call("auth/login",{email,password});
await call("auth/forgot-password",{email});
const second=c.randomBytes(18).toString("hex");
await call("auth/reset-password",{email,code:code(),password:second,confirmPassword:second});
await call("auth/login",{email,password:second});
console.log("Register, resend, verify, login, reset, login OK (mock mail)");
const uid=(await db.query('SELECT id FROM "User" WHERE email=$1',[email])).rows[0].id;
const home=async()=>{let r=await fetch(api+"campus",{headers:{cookie}});a.equal(r.status,200);return r.json()};
const request=goalPrompt=>call("agent/run",{goalPrompt});
const decide=(run,decision,status)=>call("agent/approvals/"+run.approvalGateId+"/decision",{decision},status);
let run=await request("Ubah target menjadi 4 jam");
a.equal((await home()).agent.pending.length,1);
await decide(run,"REJECTED");a.notEqual((await home()).agent.roadmap.weeklyHoursTarget,4);
run=await request("Ubah target menjadi 4 jam");
await decide(run,"APPROVED");await decide(run,"APPROVED",409);
a.equal((await home()).agent.roadmap.weeklyHoursTarget,4);
console.log("Reject, approve, prevent duplicate OK");
await db.query(`INSERT INTO "StudyDocument"(id,"userId","moduleName","fileName","mimeType","fileSize",sha256,"storagePath",status,"updatedAt") VALUES ('sample',$1,'Data','Statistika.pdf','application/pdf',5,'dummy','sample','READY',now())`,[uid]);
const text="Median adalah nilai tengah dari data yang telah diurutkan. Modus adalah nilai yang paling sering muncul dalam data.";
await db.query(`INSERT INTO "DocumentPage"(id,"documentId","pageNumber",text,"updatedAt") VALUES ('p','sample',1,$1,now())`,[text]);
const attempt=await call("campus",{action:"start",total:1,picks:[{id:"sample",points:[0],count:1}],typed:true});
await call("campus",{action:"finish",id:attempt.id,answers:["belum tahu"]});
const start=Date.now();
run=await request("Ulangi kesalahan saya dengan latihan singkat");
console.log(run.steps, Date.now()-start,"ms");
a.equal((await home()).saved.length,0);
await decide(run,"APPROVED");
a.equal((await home()).saved[0].data[0].id,"sample");
console.log("Practice -> focus -> session saved only after approval OK");
const regular=cookie;
const t=Date.now();
const proposal=await call("juri",{action:"plan",goal:0});
console.log("Judge",proposal.plan.engine,proposal.plan.topic.title, Date.now()-t,"ms");
a.equal(proposal.plan.topic.title,"Median");a.equal(proposal.plan.session.minutes,15);
await call("juri",{action:"reject",expires:proposal.expires});
await call("juri",{action:"approve",expires:proposal.expires},409);
const next=await call("juri",{action:"plan",goal:1});
a.equal(next.plan.topic.title,"Rata-rata");
await call("juri",{action:"approve",expires:next.expires});
a.equal((await call("juri",{action:"answer",answer:1,expires:next.expires})).state,"done");
const last=await call("juri",{action:"plan",goal:2});
a.equal(last.plan.topic.title,"Modus");a.equal(last.plan.session.minutes,40);
console.log("3 goals OK",next.plan.engine,last.plan.engine);
console.log("Judge review, reject, new session, save and answer OK");
cookie=regular;
await call("campus?guest=1",{});a.ok(cookie===regular);
cookie="";
await call("campus?guest=1",{});
const g=await home();a.match(g.user.id,/^guest_/);a.equal(g.user.isPublicProfile,false);a.ok(g.lessons[0].points.length);
a.ok(g.recommendations.length);
const guestDoc=g.lessons[0].id;
await call("campus?guest=1",{});a.equal((await home()).user.id,g.user.id);
await call("campus",{action:"visibility",id:guestDoc,shared:true,rights:true},403);
const read=path=>fetch(api+path,{headers:{cookie}});
a.equal((await read("campus?file="+guestDoc)).status,200);
a.equal((await read("campus?shelf=")).status,403);
a.ok([401,403].includes((await read("community?view=counts")).status));
a.equal((await read("community/live")).status,401);
const gr=await request("Ubah target menjadi 6 jam");
await decide(gr,"APPROVED");a.equal((await home()).agent.roadmap.weeklyHoursTarget,6);
const qa=await call("campus",{action:"start",total:1,picks:[{id:guestDoc,points:[0],count:1}],typed:true});
await call("campus",{action:"finish",id:qa.id,answers:["median"]});
await call("auth/logout",{});a.equal((await read("campus")).status,401);
await call("campus?guest=1",{});a.notEqual((await home()).user.id,g.user.id);
a.equal((await read("campus?file="+guestDoc)).status,404);
a.equal((await read("campus?file=sample")).status,404);
console.log("Guest isolation, community denial, practice, scheduling, logout and member preservation OK");
const fresh=(await home()).user.id;
await db.query('UPDATE "User" SET "createdAt"=now()-interval \'3 hours\' WHERE id=$1',[g.user.id]);
require("node:child_process").execFileSync("node",["prune-guests.cjs","--apply"]);
const remaining=(await db.query('SELECT id FROM "User"')).rows.map(u=>u.id);
a.ok(!remaining.includes(g.user.id)&&remaining.includes(fresh)&&remaining.includes(uid));
console.log("Only expired guest removed OK");
await db.end();
})().catch(e=>{console.error(e.message,e.stack?.split("\n")[1]);process.exit(1)});
JS
