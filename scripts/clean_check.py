"""Validate a packaged source tree in an isolated directory. No user data required."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile

root=Path(__file__).resolve().parent.parent
version=json.loads((root/"package.json").read_text())["version"]
npm=shutil.which("npm.cmd" if os.name=="nt" else "npm")
node=shutil.which("node")
env=os.environ.copy()
for key in ["PUBLIC_ORIGIN","DATA","PORT","MEDIA_OWNER","MEDIA_ROOT","PEER_ORIGIN","PEER_SECRET","FEED_SECRET","CONTAINER"]:
    env.pop(key,None)

def sha(file):
    return hashlib.sha256(file.read_bytes()).digest()

with tempfile.TemporaryDirectory(prefix="timbra-clean-") as temp:
    cwd=Path(temp)
    def run(*args,**kw):
        return subprocess.run(args,cwd=cwd,env=env,check=True,**kw)
    with zipfile.ZipFile(root/"artifacts"/("Timbra-"+version+"-source.zip")) as z:
        z.extractall(cwd)
    run(npm,"ci","--no-audit","--no-fund")
    run(npm,"run","build")
    for file in (cwd/"dist").iterdir():
        if sha(file)!=sha(root/"dist"/file.name):
            raise ValueError("Build mismatch "+file.name)
    print("Clean build matched",len(list((cwd/"dist").iterdir())),"files")
    run(npm,"test")
    run(npm,"run","e2e")
    run(node,"server/admin.js","invite","test-owner",stdout=subprocess.DEVNULL)
    (cwd/"restored").mkdir()
    backup="restored/library.sqlite"
    run(node,"server/admin.js","backup",backup)
    assert subprocess.run([node,"server/admin.js","backup",backup],env=env,cwd=cwd,capture_output=True).returncode!=0
    run(node,"--input-type=module","-e","""
import assert from 'node:assert/strict'
import {database} from './server/store.js'
import {serve} from './server/main.js'
import {once} from 'node:events'
const store=database('restored')
assert.equal(store.get('SELECT name FROM users').name,'test-owner')
const s=serve({port:0,store})
await once(s,'listening')
assert.deepEqual(await (await fetch('http://127.0.0.1:'+s.address().port+'/health')).json(),{ok:true})
s.close()
""")
    print('Restored CLI backup retained account and passed health check')
