import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdir, writeFile, readFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { createZhipuProvider } from '../server/providers/zhipu-provider.cjs'

const mode = process.argv[2] || 'local'
const out=resolve(process.env.YAS_RAG_OUTPUT_DIR || '.qa/r111-11/run-'+Date.now())
await mkdir(out,{recursive:true})
const save=(file,value)=>writeFile(resolve(out,file),JSON.stringify(value,null,2)+'\n',{flag:'wx'})
if(mode==='live') {
  // No dotenv. One synthetic Search-Std request only, after explicit approval of the current price.
  const env=process.env
  assert(env.YAS_LIVE_APPROVAL==='R111-ONE-SEARCH' && env.ZHIPU_API_KEY?.trim()
    && env.YAS_MAX_CALLS==='1' && env.YAS_MAX_CNY==='0.01' && env.YAS_CONFIRMED_UNIT_CNY==='0.01'
    && env.YAS_DEADLINE_MS==='8000','缺少本次联测授权、服务端配置、单价确认或上限，未执行。')
  let calls=0
  const provider=createZhipuProvider({apiKey:env.ZHIPU_API_KEY,timeoutMs:8000,searchEngine:'search_std',
    consumeAttempt:()=>assert(++calls===1)})
  const start=Date.now()
  const report={engine:'search_std',start,cost:null,capCny:0.01}
  try {
    const results=await provider.search('国家药监局 化妆品 召回公告',{maxAttempts:1,count:1,deadline:start+8000})
    report.sources=results.length
    report.dated=results.filter(s=>s.publishDate).length
    report.status='response_received'
  }catch(e){report.status=/^PROVIDER_|^SEARCH_/.test(e.code)?e.code:'failed';process.exitCode=1}
  await save('smoke-'+randomUUID()+'.json',{...report,calls,ms:Date.now()-start})
} else {
  assert(['local','performance','browser','all'].includes(mode),'unknown mode')
  await import('./xiaoy-rag-isolate.cjs')
  process.env.YAS_RAG_OUTPUT_DIR=out
  if(mode==='local'||mode==='all')await local()
  if(mode==='performance'||mode==='all'){
    const perf=spawnSync(process.execPath,['scripts/stage11-performance.mjs'],{stdio:'inherit'})
    if(perf.status!==0)process.exitCode=2
  }
  if(mode==='browser'||mode==='all')await import('../tests/browser/xiaoy-rag-stage11.mjs')
}
async function local(){
  const {buildApp,createDailyQuota}=await import('../server/app.cjs')
  const {loadConfig}=await import('../server/config.cjs')
  const {retrieve}=await import('../server/knowledge/retrieval/service.cjs')
  const {knowledgeStore}=await import('../server/knowledge/knowledge-index.cjs')
  const {publicProducts:products}=await import('../src/data/products.js')
  const {createPlanSession,referenceOf,TTL,CAPACITY}=await import('../server/services/plan-session.cjs')
  const {exerciseUpdates}=await import('./xiaoy-rag-update-fixture.mjs')
  const {RULE_VERSION}=await import('../src/features/recommendation/engine.js')
  const rows=[],review=[],calls=[]
  const scenario=async(group,id,test)=>{
    try {await test();rows.push({group,id,pass:true})}
    catch(e){rows.push({group,id,pass:false,code:e.code||e.name,reason:e.message.slice(0,160)})}
  }
  const baseConfig={NODE_ENV:'production',ZHIPU_API_KEY:'',AI_RATE_LIMIT_MAX:200,API_RATE_LIMIT_MAX:200,
    GLOBAL_API_RATE_LIMIT_MAX:500,TRUST_PROXY:false,PUBLIC_ORIGIN:'',FACE_RECONSTRUCTION_ENABLED:false}
  const blocked=name=>async()=>{calls.push(name);throw Error('unexpected provider')}
  const providers={weather:{configured:false,forecast:blocked('weather')},zhipu:{configured:false,chat:blocked('chat'),search:blocked('search')}}
  const open=(extra={},opts={})=>buildApp({logger:false,config:loadConfig({...baseConfig,...extra}),providers,...opts})
  const app=await open()
  const withApp=async(extra,fn,opts)=>{const a=await open(extra,opts);try{await fn(a)}finally{await a.close()}}
  const ask=async(query,params={})=>{
    const r=await app.inject({method:'POST',url:'/api/assistant',payload:{query,...params}})
    assert.equal(r.statusCode,200,query)
    return r.json()
  }
  const post=(a,payload,headers={})=>a.inject({method:'POST',url:'/api/assistant',payload,headers})
  const health=(a,headers={},remoteAddress)=>a.inject({url:'/api/health',headers,remoteAddress})
  const context={sessionId:randomUUID(),taskId:'workbench',subject:'self'}
  const make=async(budgetTotal=500,extra={})=>{
    const r=await app.inject({url:'/api/makeup-plans',method:'POST',payload:{context,userProfile:{budgetTotal,...extra}}})
    assert.equal(r.statusCode,200)
    return r.json().plan
  }
  const plan=await make()
  const reference=referenceOf(plan)
  const edit=(a,changes)=>a.inject({url:'/api/makeup-plans/'+plan.id+'/adjust',method:'POST',
    payload:{reference,type:'color',targetStep:'lips',value:'柔和杏桃方向，先少量试色',...changes}})
  try {
    for(const [id,bad] of Object.entries({port:{FISHTALK_PORT:0},unknownBoolean:{TRUST_PROXY:'maybe'},
      unsafeProxy:{TRUST_PROXY:true,YASPRETTY_HOST:'0.0.0.0',PUBLIC_ORIGIN:'https://example.test'},
      missingOrigin:{TRUST_PROXY:true},pathOrigin:{PUBLIC_ORIGIN:'https://example.test/path'},
      search:{ZHIPU_SEARCH_ENGINE:'web-search-pro'},quota:{PROVIDER_DAILY_LIMIT:0},timeout:{UPSTREAM_TIMEOUT_MS:-1}}))
      await scenario('config',id,()=>assert.throws(()=>loadConfig({...baseConfig,...bad})))
    await scenario('api','health',async()=>{
      const r=await health(app)
      assert.deepEqual(r.json(),{ok:true,status:'ready',services:{assistant:false}})
      assert.equal(r.headers['cache-control'],'no-store')
      assert.match(r.headers['content-security-policy'],/connect-src 'self'/)
      assert.equal(r.headers['x-content-type-options'],'nosniff')
    })
    await scenario('api','origin',async()=>assert.equal((await post(app,{query:'你好'},{origin:'https://other.test'})).statusCode,403))
    await scenario('api','allowed',()=>withApp({PUBLIC_ORIGIN:'https://example.test'},async a=>{
      assert.equal((await post(a,{query:'你好'},{origin:'https://example.test'})).statusCode,200)
    }))
    for(const [id,input,status] of [['body',{query:'a'.repeat(68000)},413],['schema',{query:'你好',image:'invalid'},400],
      ['empty',{query:''},400],['invalid-json','{',400],['messages',{query:'测试',messages:Array(13).fill({})},400]])
      await scenario('api',id,async()=>assert.equal((await post(app,input,{'content-type':'application/json'})).statusCode,status))
    await scenario('api','aggregate',()=>withApp({GLOBAL_API_RATE_LIMIT_MAX:1},async a=>{
      assert.equal((await health(a)).statusCode,200)
      assert.equal((await post(a,{query:'你好'})).statusCode,429)
    }))
    await scenario('api','trusted-hop',()=>withApp({TRUST_PROXY:true,PUBLIC_ORIGIN:'https://example.test',API_RATE_LIMIT_MAX:1},async a=>{
      assert.equal((await health(a,{'x-forwarded-for':'192.0.2.1'},'127.0.0.1')).statusCode,200)
      assert.equal((await health(a,{'x-forwarded-for':'192.0.2.2'},'127.0.0.1')).statusCode,200)
      assert.equal((await health(a,{'x-forwarded-for':'192.0.2.3, 192.0.2.2'},'127.0.0.1')).statusCode,429)
    }))
    await scenario('api','direct',()=>withApp({API_RATE_LIMIT_MAX:1},async a=>{
      await health(a)
      assert.equal((await health(a,{'x-forwarded-for':'192.0.2.3'})).statusCode,429)
    }))
    for(const key of ['AI_RATE_LIMIT_MAX','AI_DAILY_LIMIT'])await scenario('api',key,()=>withApp({[key]:1},async a=>{
      assert.equal((await post(a,{query:'你好'})).statusCode,200)
      assert.equal((await post(a,{query:'你好'})).statusCode,429)
    }))
    await scenario('api','prnet-disabled',async()=>assert.equal((await app.inject('/api/face-reconstruction/status')).json().available,false))
    await scenario('plan','no-key',()=>assert(plan.sourceMode==='local'&&plan.steps.length===7&&plan.candidateEvidence.length&&plan.budgetSummary.totalCents<=50000))
    await scenario('plan','no-cost',async()=>assert.equal((await make(0,{budgetMode:'limited'})).budgetSummary.totalCents,0))
    await scenario('plan','item-limit',async()=>assert((await make(500,{itemBudget:90})).candidateEvidence.every(e=>e.priceRecord.amount<=90)))
    for(const [field,value] of Object.entries({subject:'other',sessionId:randomUUID(),taskId:'another',version:7,id:'plan-'+randomUUID()}))
      await scenario('plan',field,async()=>assert.equal((await edit(app,{reference:{...reference,[field]:value}})).statusCode,409))
    await scenario('plan','id-only',async()=>assert.equal((await edit(app,{reference:{id:plan.id}})).statusCode,400))
    await scenario('plan','restart',()=>withApp({},async a=>assert.equal((await edit(a)).statusCode,409)))
    await scenario('plan','expiry',()=>{
      let now=0
      const s=createPlanSession({products,clock:()=>now})
      s.save(plan,context);now=TTL
      assert.throws(()=>s.get(reference),{code:'PLAN_UNAVAILABLE'})
    })
    await scenario('plan','evict',()=>{
      const s=createPlanSession({products})
      s.save(plan,context)
      for(let i=0;i<CAPACITY;i++)s.save({...plan,id:'plan-'+randomUUID()},context)
      assert.throws(()=>s.get(reference),{code:'PLAN_UNAVAILABLE'})
    })
    await scenario('plan','locked',async()=>{
      const r=(await edit(app,{lockedSteps:['lips']})).json()
      assert.equal(r.status,'conflict');assert.deepEqual(r.plan,plan)
    })
    await scenario('plan','race',async()=>{
      const responses=await Promise.all([edit(app),edit(app)])
      assert.deepEqual(responses.map(r=>r.statusCode).sort(),[200,409])
      const winner=responses.find(r=>r.statusCode===200).json()
      assert.equal(winner.plan.version,2);assert.equal(winner.preservedSteps.length,6)
      assert.deepEqual(winner.plan.steps.filter(s=>s.id!=='lips'),plan.steps.filter(s=>s.id!=='lips'))
    })
    const multi='鼻翼怎么补妆；眼影怎么画；口红怎么涂'
    await scenario('rag','partial',()=>{const r=retrieve(multi,'beauty_knowledge',{maxEntries:2,maxChars:1300})
      assert(r.status==='partial'&&r.selectedDocumentIds.length===2&&r.contextChars<=1300&&r.missing.length)})
    await scenario('rag','three',()=>assert.deepEqual(retrieve(multi,'beauty_knowledge').selectedDocumentIds.slice(0,3),['touch-nose','shadow-map','lip-even']))
    await scenario('rag','zero',()=>assert(!retrieve(multi,'beauty_knowledge',{maxChars:0}).entries.length))
    await scenario('rag','legacy-partial',async()=>{
      const r=await ask('粉底怎么涂和口红怎么画')
      assert(r.coverage.every(c=>c.status==='answered')&&r.sources.length&&/口红|唇/.test(r.answer)&&/粉底|底妆/.test(r.answer))
    })
    for(const [id,query] of [['stock','帮我查股票行情'],['weather-denied','不要查天气，今天怎么化通勤妆'],['scope','帮我写一段程序']])
      await scenario('tools',id,async()=>{const r=await ask(query);assert(!r.usedWebSearch&&!calls.length)})
    await scenario('dialogue','other',async()=>{
      const r=await ask('我是油皮，预算1000元，只推荐一款粉底液')
      assert.equal(r.taskState.focusProducts.length,1)
      const next=await ask('给朋友推荐粉底液',{taskState:r.taskState})
      assert(next.taskState.subject==='other'&&!next.taskState.conditions.skin&&!next.taskState.conditions.budget)
    })
    await scenario('dialogue','version',async()=>{
      const r=await ask('我是干皮，预算700，推荐两款粉底液')
      const next=await ask('第一款有没有其他版本',{taskState:r.taskState})
      assert(/版本/.test(next.answer)&&!next.usedWebSearch)
    })
    await scenario('dialogue','correction',async()=>{
      const r=await ask('我是干皮，预算500，推荐气垫')
      const next=await ask('改成油皮，预算改为300',{taskState:r.taskState})
      assert(next.taskState.conditions.skin==='油皮'&&next.taskState.conditions.budget===300)
    })
    for(const [name,status,data,code] of [
      ['bad-json',200,'{','PROVIDER_INVALID_RESPONSE'],['empty',200,'{}','PROVIDER_INVALID_RESPONSE'],
      ['limited',429,'{}','PROVIDER_RATE_LIMITED'],['quota',429,'{"code":"1113"}','PROVIDER_QUOTA_EXHAUSTED'],
      ['unavailable',503,'{}','PROVIDER_UNAVAILABLE'],['no-source',200,'{"search_result":[{"title":"test"}]}','SEARCH_EMPTY']]){
      await scenario('provider',name,async()=>{
        let n=0
        const provider=createZhipuProvider({apiKey:'synthetic',timeoutMs:500,fetchImpl:async()=>{n++;return new Response(data,{status})}})
        await assert.rejects(name==='no-source'?provider.search('妆容',{maxAttempts:1}):provider.chat([],{maxAttempts:1}),{code})
        assert.equal(n,1)
      })
    }
    await scenario('provider','attempt-cap',async()=>{
      let n=0
      const quota=createDailyQuota(1)
      const p=createZhipuProvider({apiKey:'synthetic',timeoutMs:500,consumeAttempt:()=>quota.consume('all'),
        waitImpl:async()=>{},fetchImpl:async()=>{n++;return new Response('{}',{status:500})}})
      await assert.rejects(p.chat([]),{code:'DAILY_QUOTA_EXCEEDED'})
      assert.equal(n,1)
    })
    for(const fault of ['deadline','abort','timeout'])await scenario('provider',fault,async()=>{
      const controller=new AbortController()
      const provider=createZhipuProvider({apiKey:'synthetic',timeoutMs:30,fetchImpl:async(_,opts)=>new Promise((_,reject)=>{
        opts.signal.addEventListener('abort',()=>reject(new DOMException('cancel','AbortError')))
        if(fault==='abort')controller.abort()
      })})
      await assert.rejects(provider.chat([],{maxAttempts:1,signal:controller.signal,deadline:fault==='deadline'?Date.now()-1:undefined}),
        {code:{deadline:'EXECUTION_TIMEOUT',abort:'EXECUTION_CANCELLED',timeout:'PROVIDER_TIMEOUT'}[fault]})
    })
    // Frozen review panel v1. Do not use these results to tune retrieval or generation.
    const prompts=['上妆前防晒和粉底怎么安排顺序','遮瑕膏该放在粉底前面还是后面','鼻翼积粉了怎么补救','散粉怎么压在脸上',
      '气垫的粉扑怎么清理','用海绵怎么上底妆','脸颊起皮怎么上妆','眼影边界怎么晕开','眼线怎么画得自然',
      '睫毛夹怎么用才好','眉头画成方块了如何处理','眉尾缺了一截怎么补','腮红颜色太重如何补救','口红涂出唇线怎么办',
      '唇妆起皮怎么处理','眼距偏宽该怎么画眼妆','方脸的修容放在哪儿','男生日常怎么整理眉毛','化妆刷多久洗一次','补妆前要先处理油光吗','散粉和定妆喷雾有什么区别','粉底怎么选色号','鼻翼修容怎么画自然']
    for(const [i,query] of prompts.entries())await scenario('review-structure','R'+(i+1),async()=>{
      const response=await post(app,{query})
      const r=response.json()
      if(!r.ok){
        review.push({id:i+1,query,answer:r.error.message,error:r.error.code,claims:[],sources:[],decision:'pending'})
        assert.fail(r.error.code)
      }
      const claims=r.coverage.flatMap(c=>c.attribution||[])
      review.push({id:i+1,query,answer:r.answer,claims,sources:r.sources,evidence:r.knowledgeEvidence,decision:'pending'})
      assert(r.answer&&r.coverage.length)
      for(const claim of claims)for(const n of claim.sourceNumbers)assert(r.sources[n-1])
    })
    if(mode==='all')await scenario('build','publishable-files',async()=>{
      const files=(await readdir('dist',{recursive:true,withFileTypes:true})).filter(f=>f.isFile())
      assert(files.some(f=>f.name==='index.html'))
      for(const f of files) {
        assert(/\.(js|css|html|png|jpg|webp|svg)$/.test(f.name),f.name)
        if(/\.(js|css|html)$/.test(f.name)) {
          const text=await readFile(resolve(f.parentPath,f.name),'utf8')
          assert(!/ZHIPU_API_KEY|\.xlsx|candidate-synthetic|\.runtime\/|server\/memory|authorization:\s*Bearer /i.test(text),f.name)
        }
      }
    })
    await exerciseUpdates(out,(group,id,pass)=>rows.push({group,id,pass:!!pass}))
    const meta={suite:'r111-final-v1',version:knowledgeStore.read().manifest.indexVersion,rules:RULE_VERSION,
      run:new Date().toISOString(),runner:createHash('sha256').update(await readFile(new URL(import.meta.url))).digest('hex'),
      total:rows.length,failed:rows.filter(r=>!r.pass),calls,review:review.length}
    const table=['# R.111 阶段 11 · 逐主张独立审核表 v1','','仅合成问题和站内回答。R20 首轮无可用回答，保留后追加 R21～23。未用于调参。逐项查看原始页面与适用范围，记录支持、部分支持、不支持或无法判断，填写理由、审核人及北京时间。未列入自动抽取的句子也应审核。']
    const cell=s=>String(s).replaceAll('|','｜').replaceAll('\n','<br>')
    for(const r of review){
      table.push('', '## R'+r.id+' · '+r.query,'',r.answer,'',
        ...(r.sources.length?r.sources.map((s,i)=>(i+1)+'. ['+s.title+']('+s.url+') · '+s.publisher+' · '+s.accessedAt):['无来源，'+(r.error||'待核')]),
        '', '文档 '+(r.evidence?.map(e=>e.id+'@'+e.version).join('、')||'无'),'',
        '|主张或缺口|系统标记|来源序号|独立判定|依据、审核人、日期|','|---|---|---|---|---|',
        ...r.claims.map(c=>'|'+cell(c.label)+'|'+c.status+'|'+(c.sourceNumbers.join(',')||'无')+'|待审核| |'),
        '|完整回答、适用边界及其他语句|未评|全文|待审核| |')
    }
    await writeFile(resolve(out,'review.md'),table.join('\n')+'\n',{flag:'wx'})
    await save('stage11.json',{meta,rows})
    await save('review.json',review)
    console.log(meta)
    if(meta.failed.length||calls.length||review.length!==prompts.length)process.exitCode=1
  }finally{await app.close()}
}
