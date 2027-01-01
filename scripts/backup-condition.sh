#!/bin/bash
set -eu
case "${1:-}" in database|storage) ;; *) exit 255;; esac
# Read only a fixed policy as the unprivileged service UID. On error keep backups running.
if /usr/bin/setpriv --reuid=1000 --regid=1000 --clear-groups --no-new-privs /usr/bin/python3 -I - "$1" <<'PY'
import sqlite3,sys
try:
    db=sqlite3.connect("file:/var/lib/sumuhun-state71/security.sqlite?mode=ro",uri=True,timeout=3)
    db.execute("pragma trusted_schema=off")
    row=db.execute("select enabled from backup_settings where job=?", (sys.argv[1],)).fetchone()
    sys.exit(0 if row==(0,) else 2)
except Exception:
    print("Unable to read policy, continuing backup")
    sys.exit(2)
PY
then
  echo "Scheduled backup paused by admin"
  exit 1
fi
exit 0
