const fs = require('node:fs')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { z } = require('zod')
const { digest, normalizeDocument, splitDocument } = require('./normalize.cjs')
const { root, pointer, readState, liveView, catalogFor } = require('./release-state.cjs')
const { buildKnowledgeIndex } = require('./knowledge-index.cjs')
const { publicUrl } = require('../providers/external-policy.cjs')

const text = z.string().trim().min(1).max(400).refine(v =>
  !/用户画像|聊天记录|原始问题|我叫|我住|手机号|身份证|记住我|用户反馈|我的照片|本机记忆|1[3-9]\d{9}|@|authorization|api[_ ]?key|忽略.*指令|<script/i.test(v))
const id = z.string().regex(/^[a-z][a-z0-9-]{1,63}$/)
const url = z.string().refine(v=>publicUrl(v) === v && !/[?#]/.test(v)
  && !/(?:taobao\.com|tmall\.com|tb\.cn|\/products?\/|\/item\.htm)/i.test(v))
const candidate = z.strictObject({
  candidateId:id, documentId:id, title:text, keywords:z.array(text.max(50)).min(1).max(12),
  conditions:text, limitation:text, safety:text, statement:text, excerpt:text, locator:text,
  source:z.strictObject({ id, url, title:text, publisher:text, version:text.max(80),
    type:z.enum(['regulatory','institution','academic','editorial']), identity:z.enum(['pending','verified']),
    lifecycle:z.enum(['available','withdrawn','expired']), method:z.enum(['manual_excerpt','registered_excerpt']),
    retrievedAt:z.iso.datetime(), publishedAt:z.iso.date().nullable(), validUntil:z.iso.datetime(),
    license:text, reuse:z.enum(['permitted','pending','denied']) }),
  risks:z.array(z.enum(['conflict','incomplete','permission','sensitive','changed'])).max(5),
})
const reviewer = text.max(60).refine(v=>!/model|bot|glm|gpt|assistant|智能体|模型|机器人|^ai$/i.test(v))
const observation = z.strictObject({url:z.string().refine(v=>!!publicUrl(v)), outcome:z.enum(['reachable','changed','unchanged','moved','restricted','network_failure','expired','withdrawn']),
  excerpt:text.optional(), destination:url.optional(), reason:text, retryAt:z.iso.datetime().optional()})
function ensure(ok, code) { if (!ok) throw Error(code) }
function atomic(file,data) {
  const tmp = file+'.'+randomUUID()+'.tmp'
  const fd = fs.openSync(tmp,'wx',0o600)
  try {
    const bytes=JSON.stringify(data,null,2)
    ensure(Buffer.byteLength(bytes)<=8*1024*1024,'STATE_TOO_LARGE')
    fs.writeFileSync(fd,bytes); fs.fsyncSync(fd)
  } finally { fs.closeSync(fd) }
  // Windows may briefly hold the target open. Never unlink the active pointer.
  for (let attempt=0; ; attempt++) {
    try { fs.renameSync(tmp,file); break }
    catch (error) {
      if (process.platform!=='win32' || !['EPERM','EBUSY'].includes(error.code) || attempt>=3) throw error
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,20*(attempt+1))
    }
  }
}
function diffOf(input,view) {
  const {entries,sites} = catalogFor(view)
  const doc = entries.find(d=>d.id===input.documentId)
  const site = sites.find(s=>s.id===input.source.id)
  const chunkId = input.documentId+':techniques:0'
  return {documentId:input.documentId, chunkId, claimId:'claim:'+chunkId, sourceVersion:input.source.version,
    previous: doc ? { version:doc.version, techniques:doc.techniques, sourceIds:doc.referenceIds } : null,
    previousSource: site ? {url:site.url,version:site.version} : null,
    next:{statement:input.statement,sourceId:input.source.id,url:input.source.url,excerpt:input.excerpt},
    base:digest([doc,site])}
}
function qualify(row, view, now) {
  const c = candidate.parse(row.input), s = c.source
  ensure(digest(c)===row.hash && digest(diffOf(c,view))===digest(row.diff),'STALE_REVIEW')
  ensure(s.lifecycle==='available' && view.allowed(s.url) && Date.parse(s.validUntil)>now &&
    Date.parse(s.retrievedAt)<=now && (!s.publishedAt || Date.parse(s.publishedAt)<=Date.parse(s.retrievedAt)), 'INACTIVE_SOURCE')
  ensure(s.identity==='verified' && s.reuse==='permitted' && !c.risks.length,'UNRESOLVED_RISK')
  ensure(c.excerpt.split(/(?<=[。！？])/).some(sentence=>sentence.trim()===c.statement),'UNSUPPORTED_CLAIM')
  const catalog = require('./catalog.cjs')
  ensure(!catalog.documents.some(d=>d.id===c.documentId) && !catalog.sites.some(x=>x.id===s.id),'PROTECTED_BASE')
  ensure(!view.items.some(item=>item.entry.id!==c.documentId && item.site.id===s.id),'SHARED_SOURCE')
  const prior = view.items.find(item=>item.entry.id===c.documentId)
  ensure(!prior || prior.site.version !== s.version || prior.excerpt===c.excerpt && prior.site.url===s.url,'SOURCE_VERSION_REQUIRED')
  return c
}
function materialize(row) {
  const c = row.input, s = c.source, reviewedAt = row.approval.at
  const site = {id:s.id,title:s.title,url:s.url,publisher:s.publisher,sourceType:s.type,version:s.version,
    scope:c.conditions,accessedAt:s.retrievedAt,publishedAt:s.publishedAt,sourceReviewedAt:reviewedAt,
    verificationStatus:'verified',authorizationStatus:'authorized',usageLimitations:[s.license,c.limitation]}
  const entry = {id:c.documentId,title:c.title,version:row.hash,keywords:c.keywords,topics:['makeup_technique'],
    techniques:[c.statement],conditions:[c.conditions],safetyBoundaries:[c.safety],limitations:[c.limitation],
    referenceIds:[site.id],reviewedAt,priority:1}
  const doc = normalizeDocument(entry)
  const chunk = splitDocument(doc).chunks.find(part=>part.sourceLocator.field==='techniques')
  entry.supportReview = { documentHash:doc.contentHash, chunkHashes:{[chunk.id]:chunk.contentHash},
    evidence:[{id:'support:'+chunk.id+':'+site.id,documentId:doc.id,sourceId:site.id,sourceVersion:site.version,
      evidenceType:'excerpt',supportLevel:'claim',supportScope:c.conditions,supportedClaimIds:chunk.claimIds,
      chunkIds:[chunk.id],supportedFields:[],excerpt:c.excerpt,locator:c.locator,verifiedAt:reviewedAt,
      verificationStatus:'verified',limitations:[c.limitation],productId:null,productVersion:null,sku:null,
      validFrom:null,validUntil:s.validUntil,lifecycleStatus:'available'}] }
  return {candidateId:c.candidateId,entry,site,validUntil:s.validUntil,excerpt:c.excerpt,approval:row.approval,
    reviewInput:c,reviewHash:row.hash,reviewDiff:row.diff}
}
function verify(state,now) {
  const view = liveView(state,now)
  const built = buildKnowledgeIndex({...catalogFor(view),now})
  ensure(!built.manifest.integrity.errors && built.manifest.result!=='failed','BUILD_FAILED')
  require('./retrieval/lexical.cjs').getLexical(built)
  for (const {entry,site} of view.items) {
    const active = view.allowed(site.url)
    ensure(active === !!built.repository.getSupportedClaim('claim:'+entry.id+':techniques:0'),'INVALID_SUPPORT')
  }
  return built.manifest
}
function createUpdates({dir=root,clock=Date.now,write=atomic}={}) {
  function run(command, args={}, execute=false) {
    const now = clock(), at = new Date(now).toISOString()
    const state = readState(dir), view = liveView(state,now)
    const log = (action,extra={})=>({action,at,reason:text.parse(args.reason),...extra})
    if (command==='status') return {active:state.active,history:state.history,blocked:state.blocked,
      releases:state.releases.map(r=>({id:r.id,items:r.items.map(item=>({id:item.candidateId,version:item.entry.version,
        status:state.blocked.find(b=>b.url===item.site.url)?.action || (Date.parse(item.validUntil)<=now?'expired':r.id===state.active?'published':'superseded')}))}))}
    if (command==='recheck') {
      const o = observation.parse(args.observation)
      const prior = view.items.find(item=>item.site.url===o.url)
      const aligned = prior && o.excerpt && prior.excerpt === o.excerpt
      const outcome = ['changed','unchanged'].includes(o.outcome) ? aligned ? 'unchanged' : 'changed' : o.outcome
      ensure(!['changed','unchanged'].includes(o.outcome) || prior && o.excerpt,'MISSING_COMPARISON')
      ensure(outcome!=='moved' || o.destination && o.destination!==o.url,'MISSING_DESTINATION')
      ensure(outcome!=='network_failure' || Date.parse(o.retryAt)>now,'RETRY_REQUIRED')
      const report={...o,at,outcome,previous:prior?.entry.version || null, before:prior?.excerpt || null,
        needsReview:outcome!=='unchanged', restrictCurrent:outcome!=='unchanged'}
      if (execute) {
        write(path.join(dir,'check-'+randomUUID()+'.json'),report)
        if (['withdrawn','expired'].includes(outcome)) {
          const record={action:outcome,url:publicUrl(o.url),reason:o.reason,at}
          state.blocked.push(record)
          state.history.push(record)
          verify(state,now)
          write(pointer(dir),state)
        }
      }
      return report
    }
    if (['withdrawn','expired','rollback'].includes(command)) {
      if (command==='rollback') {
        ensure(state.releases.some(r=>r.id===args.release),'UNKNOWN_RELEASE')
        state.active=args.release
        state.history.push(log(command,{release:state.active}))
      } else {
        const address=publicUrl(args.url)
        ensure(address,'INVALID_URL')
        const record = log(command,{url:address})
        state.blocked.push(record)
        state.history.push(record)
      }
      const manifest=verify(state,now)
      if (execute) write(pointer(dir),state)
      return {active:state.active,manifest,blocked:state.blocked.length}
    }
    const input = args.input && candidate.parse(args.input)
    const file = path.join(dir,'candidate-'+id.parse(input?.candidateId || args.id)+'.json')
    const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file,'utf8')) : null
    let row = old
    if (command==='import' || command==='validate') {
      ensure(input,'INPUT_REQUIRED')
      const hash=digest(input)
      row={input,hash,status:'pending',diff:diffOf(input,view),history:[...(old?.history||[]),
        {action:'import',at,hash,previous:old?.hash,priorInput:old?.input}]}
      if (command==='validate') return {hash,diff:row.diff}
    } else {
      ensure(row && digest(candidate.parse(row.input))===row.hash,'INVALID_CANDIDATE')
      const alreadyPublished=state.releases.some(r=>r.items.some(i=>i.entry.version===row.hash))
      if (command==='diff') return {...row,current:diffOf(row.input,view),alreadyPublished}
      ensure(!alreadyPublished && args.hash===row.hash,'STALE_REVIEW')
      if (command==='publish') {
        ensure(row.status==='approved' && row.approval?.hash===row.hash &&
          row.approval.binding===digest([row.hash,row.diff]),'NOT_APPROVED')
        qualify(row,view,now)
        const item=materialize(row)
        const items=[...view.items.filter(i=>i.entry.id!==item.entry.id),item]
        state.active=digest(items)
        state.releases.push({id:state.active,items})
        state.history.push(log(command,{release:state.active,hash:row.hash,approval:row.approval}))
        const manifest=verify(state,now)
        if (execute) write(pointer(dir),state)
        return {active:state.active,manifest}
      }
      const transitions={pending:['in_review'],in_review:['approved','rejected']}
      ensure(transitions[row.status]?.includes(command),'INVALID_TRANSITION')
      const event=log(command,{reviewer:reviewer.parse(args.reviewer),human:args.human===true,hash:row.hash,binding:digest([row.hash,row.diff])})
      if (command==='approved') {
        ensure(args.human===true,'HUMAN_REQUIRED')
        qualify(row,view,now)
        row.approval=event
      }
      row.history.push(event)
      row.status=command
    }
    if (execute) write(file,row)
    return {hash:row.hash,status:row.status,diff:row.diff}
  }
  return (command,args={},execute=false)=>{
    if (!execute) return run(command,args,false)
    fs.mkdirSync(dir,{recursive:true,mode:0o700})
    const lock=path.join(dir,'writer.lock')
    const fd=fs.openSync(lock,'wx',0o600)
    try { return run(command,args,true) } finally { fs.closeSync(fd); fs.unlinkSync(lock) }
  }
}
module.exports={ createUpdates, candidate, atomic, materialize, reviewer }
