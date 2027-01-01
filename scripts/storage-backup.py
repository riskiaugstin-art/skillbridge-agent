#!/usr/bin/python3
"""Incremental private Storage snapshots. Run as root under systemd."""
import base64, datetime, hashlib, json, os, shutil, subprocess, sys, tempfile
from pathlib import Path
os.umask(0o077)
out=Path(os.environ['BACKUP_DIR'])
out.mkdir(mode=0o700,parents=True,exist_ok=True)
cert=os.environ['RECOVERY_CERT']
key=os.environ['RECOVERY_KEY']
def run(args,data=b''):
    return subprocess.run(args,input=data,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,check=True,timeout=150).stdout
def unpack(path):
    return run(['openssl','cms','-decrypt','-binary','-inform','DER','-in',str(path),'-recip',cert,'-inkey',key])
def pack(path,data):
    if shutil.disk_usage(out).free < 2*1024**3+len(data)*2: raise RuntimeError()
    with tempfile.NamedTemporaryFile(dir=out) as tmp:
        run(['openssl','cms','-encrypt','-binary','-aes-256-cbc','-outform','DER','-out',tmp.name,cert],data)
        if unpack(tmp.name)!=data: raise RuntimeError()
        os.fsync(tmp.fileno())
        os.link(tmp.name,path)
def node(script,data=b''):
    return run(['docker','exec','-i','sumuhun-smk','node','-e',script],data)
def index():
    return json.loads(node("""
const db=new (require('pg').Client)({connectionString:process.env.DATABASE_URL})
;(async()=>{await db.connect()
const r=await db.query("select id,name,version,updated_at,metadata from storage.objects where bucket_id='study-documents' order by id")
process.stdout.write(JSON.stringify(r.rows))})().catch(()=>process.exitCode=1).finally(()=>db.end())
"""))
get_objects="""
const s=require('@supabase/supabase-js').createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY)
;(async()=>{for(const name of JSON.parse(require("fs").readFileSync(0,'utf8'))){
 const {data,error}=await s.storage.from("study-documents").download(name)
 if(error||!data)throw Error()
 process.stdout.write(Buffer.from(await data.arrayBuffer()).toString("base64")+"\\n")
}})().catch(()=>process.exitCode=1)
"""
def sha(data): return hashlib.sha256(data).hexdigest()
def main():
    items=index()
    if not items: raise RuntimeError()
    refs={}
    prior=sorted(out.glob('snapshot-*.cms'))
    if prior: refs=json.loads(unpack(prior[-1]))['hashes']
    hashes={}
    pending=[]
    for obj in items:
        name=sha(json.dumps(obj,sort_keys=True).encode())
        path=out/(name+'.cms')
        if path.exists():
            raw=unpack(path)
            if len(raw)!=int(obj['metadata']['size']) or (name in refs and refs[name]!=sha(raw)): raise RuntimeError()
            hashes[name]=sha(raw)
        else: pending.append((obj,name,path))
    while pending:
        group=[]
        size=0
        while pending and len(group)<12 and size<6000000:
            group.append(pending.pop())
            size+=int(group[-1][0]['metadata']['size'])
        lines=node(get_objects,json.dumps([o['name'] for o,_,_ in group]).encode()).splitlines()
        for (obj,name,path),line in zip(group,lines,strict=True):
            data=base64.b64decode(line,validate=True)
            if len(data)!=int(obj['metadata']['size']): raise RuntimeError()
            pack(path,data)
            hashes[name]=sha(data)
    if index()!=items or len(hashes)!=len(items): raise RuntimeError()
    now=datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    pack(out/('snapshot-'+now+'.cms'),json.dumps(dict(objects=items,hashes=hashes,bucket='study-documents')).encode())
    print('snapshot verified',len(items),'objects',sum(int(o['metadata']['size']) for o in items),'bytes')
try: main()
except Exception as exc:
    print('storage snapshot failed',type(exc).__name__,getattr(exc,'lineno',''),sys.exc_info()[2].tb_next.tb_lineno if sys.exc_info()[2].tb_next else 0)
    sys.exit(1)
