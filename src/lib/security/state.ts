import "server-only";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";

// Single VPS. All Next processes share one local volume. Never store raw credentials.
let store: DatabaseSync | undefined;
export function digest(value:string){
  return createHash("sha256").update(value).digest("hex");
}
export function securityStore(){
  if(store)return store;
  const file=process.env.SECURITY_DB_PATH;
  if(process.env.NODE_ENV==="production" && !file)throw Error("SECURITY_DB_PATH wajib diatur");
  const db=new DatabaseSync(file || ":memory:");
  db.exec(`PRAGMA busy_timeout=3000;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS limits(k TEXT PRIMARY KEY,n INTEGER,until_ms INTEGER);
    CREATE INDEX IF NOT EXISTS expiry ON limits(until_ms);
    CREATE TABLE IF NOT EXISTS sessions(k TEXT PRIMARY KEY,actor TEXT,expires INTEGER);
    CREATE INDEX IF NOT EXISTS user_sessions ON sessions(actor);
    CREATE TABLE IF NOT EXISTS admin_steps(k TEXT PRIMARY KEY,step INTEGER);
    CREATE TABLE IF NOT EXISTS admin_grants(k TEXT PRIMARY KEY,expires INTEGER);
    CREATE TABLE IF NOT EXISTS backup_settings(job TEXT PRIMARY KEY,enabled INTEGER NOT NULL,rev INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS events(at_ms INTEGER,kind TEXT,actor TEXT);
    CREATE INDEX IF NOT EXISTS event_time ON events(at_ms);`);
  store=db;
  return db;
}
export function audit(kind:"login"|"logout"|"login_denied"|"reset"|"logout_all"|"ai_limit"|"admin_denied"|"mfa_denied"|"mfa_ok"|"admin_view"|"database_on"|"database_off"|"storage_on"|"storage_off",user?:string){
  securityStore().prepare("INSERT INTO events VALUES (?,?,?)").run(Date.now(),kind,user?digest(user):null);
}
let cleanAt=0;
export function consume(key:string,limit:number,windowMs:number,now=Date.now()){
  const db=securityStore();
  if(now>=cleanAt){
    db.prepare("DELETE FROM limits WHERE until_ms<=?").run(now);
    db.prepare("DELETE FROM sessions WHERE expires<=?").run(now);
    db.prepare("DELETE FROM events WHERE at_ms<?").run(now-30*86400000);
    db.prepare("DELETE FROM admin_grants WHERE expires<=?").run(now);
    cleanAt=now+60000;
  }
  const k=digest(key);
  const row=db.prepare(`INSERT INTO limits VALUES (?,1,?)
    ON CONFLICT(k) DO UPDATE SET
    n=CASE WHEN until_ms<=? THEN 1 ELSE n+1 END,
    until_ms=CASE WHEN until_ms<=? THEN excluded.until_ms ELSE until_ms END
    WHERE until_ms<=? OR n<? RETURNING n`).get(k,now+windowMs,now,now,now,limit);
  if(row)return {allowed:true,retryAfterSeconds:0};
  const until=db.prepare("SELECT until_ms FROM limits WHERE k=?").get(k)?.until_ms;
  return {allowed:false,retryAfterSeconds:Math.max(1,Math.ceil((Number(until??now)-now)/1000))};
}
