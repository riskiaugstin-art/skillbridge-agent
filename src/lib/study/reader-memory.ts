import "server-only";
import { securityStore,digest } from "../security/state";

export function readerMemory(user:string,doc:string){
  const db=securityStore();
  db.exec("CREATE TABLE IF NOT EXISTS reader_notes(owner TEXT, book TEXT, slot TEXT, term TEXT, note TEXT, updated INTEGER, PRIMARY KEY(owner,book,slot))");
  const keys=[digest(user),digest(doc)];
  return {
    save(slot:string,term:string,note:string){
      db.prepare("INSERT OR REPLACE INTO reader_notes VALUES(?,?,?,?,?,?)").run(...keys,slot,term,note,Date.now());
    },
    get(slot:string){
      return db.prepare("SELECT note FROM reader_notes WHERE owner=? AND book=? AND slot=?").get(...keys,slot)?.note as string|undefined;
    },
    relevant(question:string){
      const rows=db.prepare("SELECT term,note FROM reader_notes WHERE owner=? AND book=? AND length(term)>=4 ORDER BY updated DESC LIMIT 80").all(...keys);
      return rows.filter(r=>question.toLowerCase().includes(String(r.term).toLowerCase())).slice(0,2).map(r=>String(r.note).slice(0,300));
    },
    remove(slot:string){db.prepare("DELETE FROM reader_notes WHERE owner=? AND book=? AND slot=?").run(...keys,slot);}
  };
}
