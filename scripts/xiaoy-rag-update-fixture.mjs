import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createUpdates } from '../server/knowledge/updates.cjs'
import { watch } from '../server/knowledge/release-state.cjs'
import { createPublishedStore } from '../server/knowledge/knowledge-index.cjs'

export const fixture = {
  candidateId:'synthetic-pad', documentId:'synthetic-pad-care', title:'合成粉扑清洁演练',
  keywords:['粉扑清洁演练','合成刷具'],conditions:'仅用于隔离演练。',limitation:'非真实资料。',safety:'不适时停止使用。',
  statement:'合成粉扑清洁演练步骤。',excerpt:'合成粉扑清洁演练步骤。',locator:'模拟第1段',risks:[],
  source:{id:'synthetic-site',url:'https://example.test/clean',title:'模拟资料',publisher:'合成发布方',version:'test-v1',
    type:'editorial',identity:'verified',lifecycle:'available',method:'manual_excerpt',
    retrievedAt:'2026-12-23T00:00:00.000Z',publishedAt:null,validUntil:'2026-12-26T00:00:00.000Z',
    license:'隔离演练自有合成内容',reuse:'permitted'},
}
export async function exerciseUpdates(output,check) {
  const dir=mkdtempSync(join(output,'release-'))
  let time=Date.parse('2026-12-24T00:00:00.000Z')
  const clock=()=>time
  const live=watch(dir,clock)
  const store=createPublishedStore(live,clock)
  const update=createUpdates({dir,clock})
  const run=(cmd,args)=>update(cmd,args,true)
  const fails=fn=>{try {fn();return false} catch{return true}}
  const c=structuredClone(fixture)
  const args={id:c.candidateId,reviewer:'合成审核夹具',reason:'隔离演练',human:true}
  const visible=()=>store.read().repository.getDocumentById(c.documentId)?.techniques[0]
  const ingest=()=>{args.hash=run('import',{input:c}).hash}
  const approve=()=>{run('in_review',args);run('approved',args)}
  const record=(name,value)=>check('lifecycle',name,value)
  writeFileSync(join(dir,'input.json'),JSON.stringify(c))
  record('strict-private',fails(()=>update('validate',{input:{...c,memory:'synthetic'}})))
  record('no-dialogue',fails(()=>update('validate',{input:{...c,excerpt:'聊天记录'}})))
  record('no-product',fails(()=>update('validate',{input:{...c,source:{...c.source,url:'https://detail.tmall.com/item.htm?id=123'}}})))
  record('dry-import',update('import',{input:c}).status==='pending' && fails(()=>update('diff',args)))
  ingest()
  record('pending-hidden',!visible() && update('diff',args).diff.claimId.includes(c.documentId))
  record('pending-no-publish',fails(()=>run('publish',args)))
  record('skip-review',fails(()=>run('approved',args)))
  record('model-reviewer',fails(()=>run('in_review',{...args,reviewer:'model'})))
  run('in_review',args)
  record('human-required',fails(()=>run('approved',{...args,human:false})))
  run('rejected',args)
  record('rejection-reason',update('diff',args).history.at(-1).reason===args.reason && fails(()=>run('publish',args)))
  for (const [name,change] of Object.entries({conflict:{risks:['conflict']},excerpt:{excerpt:'其他文字。'},
    rights:{source:{...c.source,reuse:'pending'}},unknown:{source:{...c.source,identity:'pending'}},
    'expired-candidate':{source:{...c.source,validUntil:'2026-12-23T10:00:00Z'}}})) {
    args.hash=run('import',{input:{...c,...change}}).hash
    run('in_review',args)
    record(name,fails(()=>run('approved',args)))
  }
  ingest();approve()
  const file=join(dir,'candidate-'+args.id+'.json')
  const row=JSON.parse(readFileSync(file))
  row.input.statement='其他内容。'
  writeFileSync(file,JSON.stringify(row))
  record('tampered-approval',fails(()=>run('publish',args))&&!visible())
  ingest();approve()
  const old={...args}
  c.source.version='test-v2'
  ingest()
  record('reimport-revokes',args.hash!==old.hash && fails(()=>run('publish',old)) && fails(()=>run('publish',args)))
  approve()
  record('publish-dry',update('publish',args).manifest.result==='ready' && !visible())
  const v1=run('publish',args).active
  record('published-index',visible()===c.statement && store.read().repository.getSupportedClaim(row.diff.claimId))
  record('no-repeat',fails(()=>run('publish',args)))
  const observation={url:c.source.url,reason:'模拟复查'}
  for(const outcome of ['reachable','unchanged','changed','moved','restricted','network_failure']) {
    const report=run('recheck',{observation:{...observation,outcome,excerpt:outcome==='changed'?'新内容。':c.excerpt,
      destination:'https://example.test/moved',retryAt:'2026-12-25T00:00:00Z'}})
    record('recheck-'+outcome,report.outcome===outcome && visible()===c.statement)
  }
  c.statement=c.excerpt='模拟刷具演练新步骤。'
  ingest();run('in_review',args)
  record('source-version-required',fails(()=>run('approved',args)))
  c.source.version='test-v3'
  ingest();approve()
  const broken=createUpdates({dir,clock,write(){throw Error('simulated write failure')}})
  record('atomic-failure',fails(()=>broken('publish',args,true)) && update('status').active===v1 && visible()===fixture.statement)
  const v2=run('publish',args).active
  record('superseded',visible()===c.statement && update('status').releases[0].items[0].status==='superseded')
  record('rollback',run('rollback',{...args,release:v1}).active===v1 && visible()===fixture.statement)
  run('rollback',{...args,release:v2})
  const duplicate=mkdtempSync(join(output,'withdraw-'))
  writeFileSync(join(duplicate,'active.json'),readFileSync(join(dir,'active.json')))
  const independent=createUpdates({dir:duplicate,clock})
  const other=createPublishedStore(watch(duplicate,clock),clock)
  const before=other.read()
  independent('withdrawn',{url:c.source.url,reason:'隔离撤回'},true)
  record('withdraw-live',before.repository.getDocumentById(c.documentId) && !other.read().repository.getDocumentById(c.documentId))
  independent('rollback',{release:v1,reason:'旧版'},true)
  record('rollback-live',!other.read().repository.getSourceById(c.source.id))
  time+=3*86400000
  record('clock-expiry',!visible() && !live().allowed(c.source.url))
  run('recheck',{observation:{...observation,outcome:'expired'}})
  record('recheck-expired',!visible() && update('status').blocked.length===1)
  run('recheck',{observation:{...observation,outcome:'withdrawn'}})
  record('withdrawn',!visible() && update('status').history.at(-1).action==='withdrawn')
  run('rollback',{...args,release:v1})
  record('no-revival',!visible() && !store.read().repository.getSourceById(c.source.id))
  record('unknown-release',fails(()=>run('rollback',{...args,release:'missing'})))
}
