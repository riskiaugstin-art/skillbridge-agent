#!/usr/bin/python3
"""Verify one encrypted snapshot in memory. No file names or payloads in logs."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys


def decrypt(path):
    return subprocess.run(
        ['openssl', 'cms', '-decrypt', '-binary', '-inform', 'DER',
         '-in', str(path), '-recip', os.environ['RECOVERY_CERT'],
         '-inkey', os.environ['RECOVERY_KEY']],
        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
        timeout=90, check=True
    ).stdout


def verify(manifest):
    meta = json.loads(decrypt(manifest))
    if meta['bucket'] != 'study-documents' or not meta['objects']:
        raise ValueError()
    checked = set()
    total = 0
    for obj in meta['objects']:
        ref = hashlib.sha256(json.dumps(obj, sort_keys=True).encode()).hexdigest()
        data = decrypt(manifest.parent / (ref + '.cms'))
        if (ref in checked or len(data) != int(obj['metadata']['size'])
                or hashlib.sha256(data).hexdigest() != meta['hashes'][ref]):
            raise ValueError()
        checked.add(ref)
        total += len(data)
    if checked != meta['hashes'].keys():
        raise ValueError()
    print('Verified', len(checked), 'objects and', total, 'bytes')


if __name__ == '__main__':
    try:
        verify(Path(sys.argv[1]))
    except Exception as error:
        print('Verification failed', type(error).__name__, file=sys.stderr)
        sys.exit(1)
