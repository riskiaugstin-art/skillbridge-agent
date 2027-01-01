import "server-only";
import { readFileSync } from "node:fs";
import { audit, securityStore } from "./state";

export const jobs = ["database","storage"] as const;
type Job = typeof jobs[number];

export function policy(job: Job) {
  const row = securityStore().prepare("SELECT enabled,rev FROM backup_settings WHERE job=?").get(job);
  return {enabled:row?.enabled !== 0, rev:Number(row?.rev ?? 0)};
}

export function schedule(job: Job) {
  try {
    const info=JSON.parse(readFileSync("/backup-status/"+job+".json","utf8"));
    if (!Number.isFinite(info.at) || Math.abs(Date.now()-info.at)>180000 ||
        !Number.isFinite(info.next) || !Number.isFinite(info.last)) return null;
    return {next:Number(info.next),last:Number(info.last),failed:info.failed===true};
  } catch { return null; }
}

export function updatePolicy(job:Job, enabled:boolean, rev:number, actor:string) {
  const db=securityStore();
  db.exec("BEGIN IMMEDIATE");
  try {
    const prev=policy(job);
    if(prev.rev!==rev || prev.enabled===enabled) {
      db.exec("ROLLBACK");
      return false;
    }
    db.prepare("INSERT OR REPLACE INTO backup_settings VALUES (?,?,?)").run(job,Number(enabled),rev+1);
    audit(enabled ? (job==="database"?"database_on":"storage_on") : (job==="database"?"database_off":"storage_off"),actor);
    db.exec("COMMIT");
    return true;
  } catch(e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
