"""Round-trip a disposable database between clean, network-isolated containers."""
import subprocess
import sys

image = sys.argv[1] if len(sys.argv) > 1 else 'opensource--spotify-timbra'
args = ['docker','run','-i','--rm','--network','none','--read-only','--tmpfs','/data:uid=1000,gid=1000',image,'node','--input-type=module','-e']
start = """
import {readFileSync,writeFileSync} from 'node:fs'
import {once} from 'node:events'
import {database,backup} from './server/store.js'
import {serve} from './server/main.js'
import assert from 'node:assert/strict'
async function ready(store){
 const server=serve({port:4173,store})
 await once(server,'listening')
 assert((await fetch('http://127.0.0.1:4173/ready')).ok)
 return server
}
"""
prepare = """
const store=database()
const s=await ready(store)
const code=store.invite('holder')
await backup(store.db,'/data/snapshot.sqlite')
s.close()
console.log(JSON.stringify({code,db:readFileSync('/data/snapshot.sqlite').toString('base64')}))
"""
restore = """
const {code,db}=JSON.parse(readFileSync(0,'utf8'))
writeFileSync('/data/library.sqlite',Buffer.from(db,'base64'))
const s=await ready(database())
const r=await fetch('http://127.0.0.1:4173/api/login',{method:'POST',headers:{'Content-Type':'application/json','x-timbra':'1'},body:JSON.stringify({code})})
assert.equal(r.status,200)
assert.equal((await r.json()).name,'holder')
s.close()
console.log('Source and restored containers ready, restored one-time invitation accepted')
"""
payload = subprocess.check_output(args + [start+prepare]).splitlines()[-1]
subprocess.run(args + [start+restore], input=payload, check=True)
