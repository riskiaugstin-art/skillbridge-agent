#!/usr/bin/python3 -I
import subprocess, json, time, os
from pathlib import Path
out=Path('/var/lib/sumuhun-backup-status')
for job,unit,pattern in [('database','sumuhun-production-backup','production/*.dump.cms.sha256'),('storage','sumuhun-storage','storage72/snapshot-*.cms')]:
    def prop(target,key):
        return subprocess.check_output(['systemctl','show',target,'-p',key,'--value'],text=True,timeout=6).strip()
    timer=unit+'.timer'
    upcoming=prop(timer,'NextElapseUSecRealtime')
    when=int(subprocess.check_output(['date','-d',upcoming,'+%s'],timeout=5))*1000 if upcoming and upcoming!='n/a' and prop(timer,'ActiveState')=='active' else 0
    last=max((int(p.stat().st_mtime*1000) for p in Path('/var/backups/sumuhun').glob(pattern)),default=0)
    data=dict(at=int(time.time()*1000),next=when,last=last,failed=prop(unit+'.service','Result') not in ('success','exec-condition'))
    tmp=out/(job+'.tmp')
    tmp.write_text(json.dumps(data))
    os.chmod(tmp,0o644)
    os.replace(tmp,out/(job+'.json'))
