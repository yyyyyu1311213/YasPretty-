import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFile} from 'node:fs/promises'
import { mkdir, writeFile } from 'node:fs/promises'
import { groups } from '../tests/baseline/xiaoy-rag-dialogues.mjs'
const root=process.argv.includes('--baseline')?'../.qa/xiaoy-rag-stage-6/base-61a404c/':'../'
const {products}=await import(root+'src/data/products.js')
const {eligible}=await import(root+'src/data/product-policy.js')
const {default:adapter}=await import(root+'server/knowledge/product-facts-adapter.cjs')
const {default:assistant}=await import(root+'server/services/assistant-service.cjs')
const {default:schemas}=await import(root+'server/schemas.cjs')
const {transitionTaskState}=await import(root+'src/features/assistant/task-state.js')
import { isDeepStrictEqual as equal } from 'node:util'
const dir = process.env.YAS_RAG_OUTPUT_DIR || '.qa/xiaoy-rag-stage-6/run-'+Date.now()
const verificationRecords = await adapter.loadVerificationRecords()
const rows = []
const clock = () => new Date('2026-12-18T04:00:00Z')
const visualAnalysis = {schemaVersion:'visual-analysis.v1',ruleVersion:'synthetic',source:'browser-local-face-analysis',
  features:{brow:{code:'straight',label:'平直眉',ruleVersion:'synthetic',source:'geometry'}}}
const valid = products.filter(p=>eligible(p)).map(p=>p.id)
for(const group of groups) {
  let state, displayed=[], messages=[], events, calls, fault, trace
  const api = assistant.createAssistantService({products,verificationRecords,clock,traceSink:e=>events.push(e),
    dialogueSink:data=>{trace=data},
    zhipuProvider:{configured:false,chat:async()=>{calls.push('model');throw Error()},search:async()=>{calls.push('search');throw Error()}},
    weatherProvider:{configured:true,async forecast({city,date,dayOffset}) {
      calls.push({city,date,dayOffset})
      if(fault==='weather') throw Error('synthetic')
      return {city,date:'2026-12-'+(18+dayOffset),condition:'晴',timezone:'Asia/Shanghai',temperature:{min:10,max:18},
        wind:{direction:'东风',speed:12},source:{url:'https://example.test/weather',publisher:'合成',retrievedAt:clock().toISOString()},limitations:['合成测试']}
    }}})
  let turn=0
  for(const expected of group.turns) {
    events=[]; calls=[]; trace=null; fault=expected.fault
    const {query,keep,intents,ref}=expected
    const before=state
    const options = {cancel:{signal:AbortSignal.abort()},timeout:{timeoutMs:0},limit:{limits:{local:0}}}[fault]
    let r, error
    if(fault==='legacy') state={...state,continuation:null}
    const input={query,messages,profile:{},taskState:fault==='damaged'?{...state,status:'unknown'}:state,
      ...(group.topic.includes('视觉')?{visualAnalysis}:{})}
    const rawStart=performance.now()
    const raw=assistant.intentRouter(query,products)
    const rawMs=performance.now()-rawStart
    const transitionStart=performance.now()
    transitionTaskState(before,{query,validProductIds:valid,response:{intent:raw,coverage:[]}})
    const transitionMs=performance.now()-transitionStart
    const start=performance.now()
    try { r=await api.answer(schemas.assistantRequestSchema.parse(input),options) }
    catch(e){if(!e.code && e.name!=='ZodError') throw e;error=e.code||e.name}
    const ms=performance.now()-start
    const ids=[...new Set(r?.coverage.flatMap(c=>c.productIds)||[])]
    const cards=[...new Set(Array.from(r?.answer.matchAll(/\[\[PRODUCT:([^\]]+)\]\]/g)||[],m=>m[1]))].slice(0,3)
    const tools=events.filter(e=>e.operation==='tool').map(e=>e.tool)
    const failures=[]
    const check=(key,value)=>{if(!value) failures.push(key)}
    if(r) {
      state=r.taskState
      messages=[...messages,{role:'user',content:query},{role:'assistant',content:r.answer.slice(0,800),productIds:cards,
        question:r.guidedQuestion,beginnerContext:r.beginnerContext}].slice(-8)
    }
    const c=state?.conditions||{}
    const rejected=Boolean(options||fault==='damaged')
    if(rejected) check('failure',equal(before,state)&&error===({cancel:'EXECUTION_CANCELLED',timeout:'EXECUTION_TIMEOUT',limit:'EXECUTION_BUDGET_EXCEEDED',damaged:'ZodError'})[fault])
    else {
      check('answer',Boolean(r?.answer))
      check('intent',intents.includes(r?.intent))
      check('act',trace?.act===expected.act)
      check('subject',state?.subject===expected.subject)
      check('transition',state && state.revision>(before?.revision||0) && (!expected.status||state.status===expected.status) && !state.suspended?.suspended)
      check('keep',Object.entries(keep).every(([k,v])=>equal(c[k],v)||k==='skin' && c.skinValues?.includes(v)))
      check('remove',expected.remove.every(k=>c[k]===undefined))
      check('isolate',expected.isolate.every(k=>c[k]===undefined)&&(!expected.isolate.length||!state?.focusProducts.length))
      if(expected.clarify!==null) check('clarify',(r?.answerMode==='clarification'&&!['off_topic','unsupported_sensitive'].includes(r.intent))===expected.clarify)
      if(expected.parts) check('parts',equal(r?.coverage.map(p=>p.intent),expected.parts))
      if(expected.rag) check('rag',tools.includes('knowledge') && (trace?.rag||r?.coverage.map(p=>p.question)||[]).some(q=>q.includes(expected.rag)))
      if(expected.city) check('weather',calls.some(o=>o.city===expected.city && o.dayOffset===expected.dayOffset))
      if(ref) check('reference',ref.every(i=>displayed.at(i))&&equal(ids,ref.map(i=>displayed.at(i))))
      if(expected.focus==='cards') {
        check('catalog',tools.includes('catalog') && cards.every(id=>eligible(products.find(p=>p.id===id),'recommend')))
        check('focus',equal(state?.focusProducts,cards))
        displayed=cards
      } else if(expected.focus==='none') check('focus',!state?.focusProducts.length)
      else if(ref) check('focus',equal(state?.focusProducts,ids))
      if(!expected.products) check('products',!cards.length)
      if(expected.act==='restart'||expected.act==='switch_subject'||expected.act==='end') displayed=[]
      if(expected.subject==='other'||c.visualDenied) check('visual',!trace?.visualUsed && !trace?.rag.some(q=>q.includes('参考眉形')))
    }
    check('tools',tools.every(t=>expected.allowed.includes(t))&&calls.every(t=>expected.allowed.includes(typeof t==='string'?t:'weather')))
    check('identity',ids.every(id=>valid.includes(id)) && state?.focusProducts.every(id=>valid.includes(id))!==false)
    // Preserve original labels. Separately evaluate documented contract equivalents.
    const equivalent = failures.filter(key=>{
      if(key==='act') return false // no legacy act output, reported separately
      if(key==='keep' && keep.excludedBrands && equal([...keep.excludedBrands].sort(),[...(c.excludedBrands||[])].sort())) return false
      if(intents.includes('makeup_plan') && r?.intent==='makeup_plan' && ['products','focus'].includes(key))
        return !equal(cards,state?.focusProducts)||cards.some(id=>!eligible(products.find(p=>p.id===id),'plan'))
      if(key==='focus' && !ids.length && ['product_fact','clarification','beauty_knowledge'].includes(r?.intent)
        && !expected.isolate.length && !expected.status && !['restart','switch_subject','cancel'].includes(expected.act))
        return !equal(before?.focusProducts,state?.focusProducts)
      if(key==='clarify' && intents.length>1 && intents.includes('clarification') && r?.intent==='clarification')
        return !r.answer.includes('品类') || !c.skin
      if(key==='rag' && expected.rag==='遮瑕' && query.includes('黑眼圈')) return !r?.coverage.some(p=>p.knowledgeIds.includes('conceal-under'))
      return true
    })
    if(r && r.intent==='catalog_recommendation' && cards.some(id=>{
      const p=products.find(p=>p.id===id)
      return c.categories?.length && !c.categories.includes(p.category) || c.budget!==undefined && p.price>c.budget
    })) equivalent.push('hard')
    if(fault==='weather' && !(r?.coverage.some(p=>p.status==='unavailable')&&r.coverage.some(p=>p.status==='answered'))) equivalent.push('partial')
    rows.push({transitionMs,equivalent,comparable:!equivalent.length,group:group.id,topic:group.topic,split:group.split,turn:++turn,expected,before,state,raw,rawMs,ms,trace,error,
      tools,calls,ids,cards,intent:r?.intent,answer:r?.answer.slice(0,180),mode:r?.answerMode,coverage:r?.coverage.map(p=>[p.intent,p.status,p.knowledgeIds]),
      plans:events.filter(e=>['plan','denied'].includes(e.operation)),failures,pass:!failures.length,bytes:Buffer.byteLength(JSON.stringify(state||{}))})
  }
}
const summary={comparable:rows.filter(r=>r.comparable).length,completeComparable:groups.filter(g=>rows.filter(r=>r.group===g.id).every(r=>r.comparable)).length,turns:rows.length,passed:rows.filter(r=>r.pass).length,groups:groups.length,
  complete:groups.filter(g=>rows.filter(r=>r.group===g.id).every(r=>r.pass)).length,
  failures:rows.flatMap(r=>r.failures).reduce((a,k)=>({...a,[k]:(a[k]||0)+1}),{})}
await mkdir(dir,{recursive:true})
await writeFile(dir+'/stage6.json',JSON.stringify({manifest:{baseline:process.argv.includes('--baseline'),head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),node:process.version,generatedAt:new Date().toISOString(),labels:'synthetic, pending human review',dataset:createHash('sha256').update(await readFile(new URL('../tests/baseline/xiaoy-rag-dialogues.mjs',import.meta.url))).digest('hex'),runner:createHash('sha256').update(await readFile(new URL(import.meta.url))).digest('hex')},summary,rows},null,2),{flag:'wx'})
console.log(dir,summary)
