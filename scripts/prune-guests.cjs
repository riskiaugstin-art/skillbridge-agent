// Run under the web container environment. Defaults to dry run.
const {Client}=require("pg")
const {createClient}=require("@supabase/supabase-js")
const apply=process.argv.includes("--apply")
const db=new Client({connectionString:process.env.DATABASE_URL})
const scope=`u.id ~ '^guest_[a-f0-9-]{36}$' AND u.email=u.id||'@guest.invalid'
  AND u.username=u.id AND u."passwordHash" IS NULL AND u."emailVerifiedAt" IS NULL
  AND u."googleId" IS NULL AND u.role='USER' AND NOT u."isPublicProfile"
  AND u."createdAt"<now()-interval '130 minutes'
  AND NOT EXISTS (SELECT FROM "StudyDocument" d JOIN "DocumentJob" j ON j."documentId"=d.id
  WHERE d."userId"=u.id AND j.status IN ('RUNNING','QUEUED'))`
async function main(){
 await db.connect()
 const candidates=await db.query('SELECT id FROM "User" u WHERE '+scope+' ORDER BY u."createdAt" LIMIT 100')
 console.log("Expired guest candidates",candidates.rowCount)
 if(!apply)return
 const store=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}})
 for(const {id} of candidates.rows){
  await db.query("BEGIN")
  try{
   const lock=await db.query('SELECT id FROM "User" u WHERE u.id=$1 AND '+scope+' FOR UPDATE SKIP LOCKED',[id])
   if(!lock.rowCount){await db.query("ROLLBACK");continue}
   const paths=await db.query(`SELECT "storageBucket" bucket,"storagePath" path,"userId"||'/' prefix FROM "StudyDocument" WHERE "userId"=$1
    UNION ALL SELECT a."storageBucket",a."storagePath",d.id||'/assets/' FROM "DocumentAsset" a JOIN "StudyDocument" d ON d.id=a."documentId" WHERE d."userId"=$1`,[id])
   if(paths.rows.some(r=>r.bucket!=="study-documents"||!r.path.startsWith(r.prefix)||r.path.includes("..")))throw Error("Unknown storage prefix")
   const keys=paths.rows.map(r=>r.path).filter(k=>k!==id+"/contoh.txt")
   if(keys.length){
     const {error}=await store.storage.from("study-documents").remove(keys)
     if(error)throw error
   }
   await db.query('DELETE FROM "User" u WHERE u.id=$1 AND '+scope,[id])
   await db.query("COMMIT")
  }catch(e){await db.query("ROLLBACK");console.error("Guest cleanup deferred");process.exitCode=1}
 }
}
main().catch(()=>{console.error("Guest cleanup failed");process.exitCode=1}).finally(()=>db.end())