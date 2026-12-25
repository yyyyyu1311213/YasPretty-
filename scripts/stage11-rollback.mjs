import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { resolve, sep } from 'node:path'
import { realpathSync, existsSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import './xiaoy-rag-isolate.cjs'

const [old,next]=process.argv.slice(2).map(p=>realpathSync(p))
assert(old && next && old!==next)
for(const folder of [old,next]){
  assert(folder.startsWith(realpathSync('.qa')+sep))
  for(const file of ['.env','.runtime/knowledge','server/key.txt'])assert(!existsSync(resolve(folder,file)))
  assert(existsSync(resolve(folder,'dist/index.html')))
}
const socket=createServer().listen(0,'127.0.0.1')
await once(socket,'listening')
const port=String(socket.address().port)
socket.close()
await once(socket,'close')
const base='http://127.0.0.1:'+port
const args=['--require','./scripts/xiaoy-rag-isolate.cjs','server/fishtalk-server.cjs','--no-open']
const env={...process.env,NODE_ENV:'production',YASPRETTY_HOST:'127.0.0.1',FISHTALK_PORT:port,TRUST_PROXY:'false',
  FACE_RECONSTRUCTION_ENABLED:'false',ZHIPU_API_KEY:'',PUBLIC_ORIGIN:'',NODE_OPTIONS:''}
const invalid=spawnSync(process.execPath,args,{cwd:next,env:{...env,FISHTALK_PORT:'0'},timeout:10000,encoding:'utf8'})
assert.equal(invalid.status,1)
assert(!invalid.stderr.includes(next))
const result={invalid:invalid.status,starts:[]}
const context={sessionId:'synthetic-rollback-session',subject:'self',taskId:'workbench'}
const post=(path,body)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(8000)})
let previous
for(const [label,cwd] of [['candidate',next],['restart',next],['baseline',old],['restored',next]]){
  const child=spawn(process.execPath,args,{env,cwd,stdio:'ignore',windowsHide:true})
  const exit=once(child,'exit')
  try {
    let ready
    for(let n=0;n<80 && child.exitCode===null;n++){
      try {ready=await (await fetch(base+'/api/health',{signal:AbortSignal.timeout(500)})).json();break}
      catch {await new Promise(done=>setTimeout(done,100))}
    }
    assert(ready?.ok && !ready.services.assistant)
    const html=await (await fetch(base)).text()
    assert.match(html,/assets\/main-/)
    const hash=createHash('sha256').update(html).digest('hex')
    const response=await post('/api/makeup-plans',{context,userProfile:{budgetTotal:500}})
    const plan=(await response.json()).plan
    assert(plan?.steps.length===7 && plan.budgetSummary.totalCents<=50000)
    let stale
    if(previous){
      stale=(await post('/api/makeup-plans/'+previous.id+'/adjust',{reference:previous,type:'budget',value:300})).status
      assert.equal(stale,409)
    }
    previous={...context,id:plan.id,version:plan.version}
    const model=(await fetch(base+'/models/mediapipe/face_landmarker.task',{method:'HEAD'})).status
    if(cwd===next)assert.equal(model,404)
    result.starts.push({label,hash,model,stale,steps:plan.steps.length})
  } finally {
    if(child.exitCode===null)child.kill()
    await exit
  }
}
const hashes=result.starts.map(s=>s.hash)
assert(hashes[0]===hashes[1]&&hashes[0]===hashes[3]&&hashes[2]!==hashes[0])
console.log(result)
writeFileSync(resolve(process.env.YAS_RAG_OUTPUT_DIR,'rollback.json'),JSON.stringify(result,null,2),{flag:'wx'})
