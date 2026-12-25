import os from 'node:os'
import { monitorEventLoopDelay } from 'node:perf_hooks'
import { setImmediate as tick } from 'node:timers/promises'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import './xiaoy-rag-isolate.cjs'

const require = createRequire(resolve('package.json'))
const t0 = performance.now()
const { buildApp } = require('./server/app.cjs')
const { loadConfig } = require('./server/config.cjs')
const { knowledgeStore, buildKnowledgeIndex } = require('./server/knowledge/knowledge-index.cjs')
const { retrieve } = require('./server/knowledge/retrieval/service.cjs')
const { publicProducts: products } = require('./src/data/products.js')
const { selectCandidates, buildLocalPlan } = require('./server/services/makeup-plan-service.cjs')
const { createPlanSession, referenceOf } = require('./server/services/plan-session.cjs')
const { rankCandidates } = require('./src/features/recommendation/engine.js')
const times = {}
const samples = {}
const timespan = async (name, fn) => {
  const start = performance.now()
  try { return await fn() }
  finally { (samples[name] ??= []).push(performance.now() - start) }
}
const config = loadConfig({NODE_ENV:'production', ZHIPU_API_KEY:'', AI_RATE_LIMIT_MAX:1000, GLOBAL_API_RATE_LIMIT_MAX:1000, API_RATE_LIMIT_MAX:1000, AI_DAILY_LIMIT:1000})
const startApp = () => buildApp({config, logger:false, providers:{weather:{configured:false},zhipu:{configured:false}}})
const app = await timespan('coldApp', startApp)
const base = await app.listen({host:'127.0.0.1',port:0})
const coldListen = performance.now()-t0
const warm = await timespan('warmApp', startApp)
await warm.close()
const snapshot = knowledgeStore.read()
const before = process.memoryUsage()
const loop = monitorEventLoopDelay({resolution:10})
loop.enable()
let truncated=0, totalNodes=0, errors=0, timeouts=0, requests=0
const waves = []
const context = { sessionId:'synthetic-stage-eleven',subject:'self',taskId:'workbench' }
const session = createPlanSession({products})
const questions=['鼻翼怎么补妆','眉毛怎么画','眼影怎么画','怎么涂口红']
async function ask(i) {
  requests++
  try {
    const r=await fetch(base+'/api/assistant',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({query:questions[i%4]}),signal:AbortSignal.timeout(5000)})
    const body=await r.json()
    assert(r.ok && body.ok && body.answer && body.sources?.length,'HTTP '+r.status+' '+(body.error?.code||'missing sources'))
  } catch(e) {
    if(e.name==='TimeoutError')timeouts++
    errors++
    throw e
  }
}
try {
  for(let i=0;i<5;i++) await timespan('index',()=>buildKnowledgeIndex())
  await timespan('coldQuery',()=>ask(0))
  for(let i=0;i<100;i++){
    await tick()
    const k=await timespan('hotIndex',()=>retrieve(questions[i%4],'beauty_knowledge'))
    assert(k.selectedDocumentIds.length)
    await timespan('ranking',()=>rankCandidates(products,{skin:'油皮',budget:500,category:'粉底液'},'推荐一款'))
    const selection=selectCandidates({skinType:'油皮',budgetTotal:[300,500,1000,800][i%4]},{scene:'通勤'},products)
    const local=await timespan('localPlanWithCombination',()=>buildLocalPlan(selection))
    totalNodes+=local.selectionTrace.nodes
    truncated+=Number(local.selectionTrace.truncated)
    const plan=session.save(local,context)
    const edit=await timespan('adjust',()=>session.adjust({reference:referenceOf(plan),type:'color',targetStep:'lips',value:'低饱和日常豆沙方向，先少量试色'}))
    assert.equal(edit.status,'adjusted')
  }
  for(let i=0;i<30;i++){
    const post=(url,payload)=>app.inject({method:'POST',url,payload})
    const made=await timespan('planApi',()=>post('/api/makeup-plans',{context,userProfile:{budgetTotal:500}}))
    assert.equal(made.statusCode,200)
    const current=made.json().plan
    const adjusted=await timespan('adjustApi',()=>post('/api/makeup-plans/'+current.id+'/adjust',{
      reference:referenceOf(current),type:'color',targetStep:'lips',value:'柔和杏桃方向，先少量试色',
    }))
    assert.equal(adjusted.json().status,'adjusted')
  }
  for(const n of [1,2,4]) {
    const start=performance.now()
    for(let i=0;i<100;i+=n){
      assert(performance.now()-start<60000 && process.memoryUsage().rss<1024**3,'load stop')
      await Promise.all(Array.from({length:n},(_,j)=>timespan('http'+n,()=>ask(i+j))))
    }
    waves.push({n,ms:performance.now()-start,rss:process.memoryUsage().rss})
  }
  const stub=await buildApp({config,logger:false,providers:{weather:{configured:false},zhipu:{
    configured:true,modelName:'synthetic',chat:async()=>timespan('stub',async()=>{
      await new Promise(done=>setTimeout(done,10))
      throw Error('synthetic upstream unavailable')
    }),
  }}})
  try {
    for(let i=0;i<30;i++){
      const start=performance.now()
      const r=await stub.inject({method:'POST',url:'/api/makeup-plans',payload:{context,userProfile:{budgetTotal:500}}})
      assert.equal(r.json().plan.sourceMode,'local')
      assert.equal(samples.stub.length,i+1)
      ;(samples.appWithoutStub??=[]).push(performance.now()-start-samples.stub.at(-1))
    }
  } finally {await stub.close()}
} finally {
  loop.disable()
  await app.close()
  for(const [key,values] of Object.entries(samples)){
    values.sort((a,b)=>a-b)
    const n=values.length
    const at=p=>+values[Math.ceil(n*p)-1].toFixed(3)
    times[key]={n,p50:at(.5),p95:n>=20?at(.95):undefined,p99:n>=100?at(.99):undefined}
  }
  const report={node:process.version,os:os.release(),cpu:os.cpus()[0].model,cores:os.cpus().length,ms:performance.now()-t0,
    index:snapshot.manifest.indexVersion,products:products.length,coldListen,times,truncated,totalNodes,requests,errors,timeouts,
    loop95:loop.percentile(95)/1e6,loopMax:loop.max/1e6,before,after:process.memoryUsage(),waves}
  report.completed = samples.appWithoutStub?.length===30 && requests===301 && !errors
  console.log(report)
  await writeFile(resolve(process.env.YAS_RAG_OUTPUT_DIR,'performance.json'),JSON.stringify(report,null,2),{flag:'wx'})
}
