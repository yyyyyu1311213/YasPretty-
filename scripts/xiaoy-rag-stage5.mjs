import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { cpus } from 'node:os'
import { baseline,base } from './xiaoy-rag-stage5-baseline.mjs'
import { samples } from '../tests/baseline/xiaoy-rag-stage5.mjs'
import store from '../server/knowledge/knowledge-index.cjs'
import lexical from '../server/knowledge/retrieval/lexical.cjs'
import service from '../server/knowledge/retrieval/service.cjs'
import queryModule from '../server/knowledge/retrieval/query.cjs'
import knowledge from '../server/knowledge/beauty-knowledge.cjs'
import normalize from '../server/knowledge/normalize.cjs'
import { products } from '../src/data/products.js'

const out = resolve(process.env.YAS_RAG_OUTPUT_DIR || '.qa/xiaoy-rag-stage-5/eval')
const snapshot = store.knowledgeStore.read(), repo = snapshot.repository
assert.equal(new Set(samples.map(s=>s.query)).size,samples.length)
for (const s of samples) for (const id of s.chunks) assert(repo.getChunkById(id),id)
const dev = samples.filter(s=>s.split==='development')
const round = n => +n.toFixed(4)
const sum = a => a.reduce((x,y)=>x+y,0)
const mean = a => a.length ? round(sum(a)/a.length) : null
const pct = (a,p) => round(a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*p)-1])
function run(sample,mode,index) {
  const {query,maxChars=3200,maxEntries=6,chunks,excluded,budgetOnly} = sample
  const opts = { maxChars,maxEntries }
  const start = performance.now()
  let result
  if (mode==='A' || mode==='B') {
    const expanded = mode==='B' ? queryModule.planQuery(query,'beauty_knowledge',opts).questions.map(q=>q.matchText).join('；') : query
    result = baseline.searchKnowledge(expanded,'beauty_knowledge',opts)
  } else result = service.retrieve(query,'beauty_knowledge',opts,{mode,index})
  const ms = performance.now()-start
  const context = (mode==='A' || mode==='B' ? baseline : knowledge).formatKnowledgeContext(result.entries)
  const ids = result.selectedDocumentIds
  const targets = chunks.map(c=>repo.getChunkById(c).documentId)
  const ranks = targets.map(t=>ids.includes(t) ? ids.indexOf(t)+1 : 0)
  const selected = result.selectedChunkIds
  const supported = chunks.filter(c=>selected.includes(c) && context.includes(repo.getChunkById(c).content))
  const invalid = result.evidenceIds.filter(id=>{
    const e = repo.getEvidenceById(id)
    return !e || !ids.includes(e.documentId) || repo.getSourceById(e.sourceId)?.version!==e.sourceVersion
      || e.supportLevel!=='document' && !e.chunkIds.some(c=>selected.includes(c))
  })
  return { ...sample,ids,targets,ranks,supported,matched:result.matchedChunkIds,selected,
    status:result.status,evidence:result.evidenceIds,claims:result.supportedClaimIds,invalid,
    leak:excluded.some(id=>result.matchedIds.includes(id)||ids.includes(id)),
    chars:context.length,cap:maxChars,overflow:context.length>maxChars || ids.length>maxEntries,
    incorrect:!targets.length && !budgetOnly && !!ids.length,ms }
}
function summarize(rows) {
  const pos=rows.filter(r=>r.targets.length), neg=rows.filter(r=>!r.targets.length&&!r.budgetOnly)
  const multi=pos.filter(r=>r.targets.length>1),single=pos.filter(r=>r.targets.length===1)
  const count=(a,condition)=>a.filter(condition).length
  const times=rows.map(r=>r.ms)
  const rank=r=>Math.min(...r.ranks.filter(Boolean))
  const metrics = {n:rows.length,positive:pos.length,single:single.length,multi:multi.length,negative:neg.length,
    hit:[1,3,6].map(k=>count(pos,r=>rank(r)<=k)),
    singleHit:[1,3,6].map(k=>count(single,r=>rank(r)<=k)),
    recall:[1,3,6].map(k=>mean(pos.map(r=>count(r.ranks,n=>n>0&&n<=k)/r.ranks.length))),
    multiRecall:[1,3,6].map(k=>mean(multi.map(r=>count(r.ranks,n=>n>0&&n<=k)/r.ranks.length))),
    mrr:mean(pos.map(r=>rank(r)<=6?1/rank(r):0)),chunkHit:count(pos,r=>r.supported.length>0),
    direct:sum(pos.map(r=>count(r.chunks,id=>r.matched.includes(id)))),
    chunks:sum(pos.map(r=>r.chunks.length)),packed:sum(pos.map(r=>r.supported.length)),
    goals:sum(multi.map(r=>r.chunks.length)),covered:sum(multi.map(r=>r.supported.length)),
    complete:count(multi,r=>r.supported.length===r.chunks.length),
    wrong:count(neg,r=>r.incorrect),rejected:count(neg,r=>r.status==='no_match'),
    excluded:count(rows,r=>r.excluded.length),leaks:count(rows,r=>r.leak),
    evidence:sum(rows.map(r=>r.evidence.length)),invalid:sum(rows.map(r=>r.invalid.length)),
    over:count(rows,r=>r.overflow),chars:sum(rows.map(r=>r.chars)),cap:sum(rows.map(r=>r.cap)),
    meanChars:mean(pos.map(r=>r.chars)),p50:pct(times,.5),p95:pct(times,.95),compoundMs:mean(multi.map(r=>r.ms)) }
  return metrics
}
global.gc?.()
const memory = process.memoryUsage().heapUsed
const index = lexical.getLexical(snapshot)
global.gc?.()
const heapDelta = process.memoryUsage().heapUsed-memory
const cold = run(dev[0],'F',index).ms
const grid=[]
for (const [k1,b,threshold,maxSupplement] of [[.8,.4,6,1],[1.2,.65,9,2],[1.6,.85,14,2],[1.2,.65,18,1],[1.2,.65,9,0]]) {
  const candidate=lexical.buildLexical(snapshot,{...lexical.defaults,k1,b,threshold,maxSupplement})
  const metrics=summarize(dev.map(s=>run(s,'F',candidate)))
  grid.push({k1,b,threshold,maxSupplement,hit:metrics.hit,mrr:metrics.mrr,packed:metrics.packed,wrong:metrics.wrong,chars:metrics.chars})
}
console.table(grid)
if (process.argv.includes('--tune')) process.exit(0)
const report={ base, node:process.version, cpu:cpus()[0].model, corpus:snapshot.manifest.indexVersion,
  products:normalize.digest(products),dataset:normalize.digest(samples),config:lexical.defaults,version:index.version,
  metrics:index.metrics,heapDelta,gc:!!global.gc,cold,grid,results:{} }
const data={}
for (const mode of 'ABCDEF') {
  for(const s of dev.slice(0,15)) run(s,mode,index)
  const rows=samples.map(s=>run(s,mode,index))
  data[mode]=rows
  const summary=summarize(rows)
  report.results[mode]={all:summary,development:summarize(rows.filter(r=>r.split==='development')),
    validation:summarize(rows.filter(r=>r.split==='validation'))}
  await mkdir(resolve(out,mode),{recursive:true})
  await writeFile(resolve(out,mode,'rows.json'),JSON.stringify(rows,null,2))
}
// Keep the trace of every step, including regressions hidden by a later pass.
report.steps = {}
for (const [i,mode] of [...'BCDEF'].entries()) {
  const prior = 'ABCDE'[i]
  const delta = data[mode].flatMap((row,j)=>{
    const old = data[prior][j]
    if (row.ids.join()===old.ids.join() && row.supported.join()===old.supported.join() && row.status===old.status) return []
    return [{ id:row.id, before:old.ids, after:row.ids, rankBefore:old.ranks, rankAfter:row.ranks,
      gained:row.supported.filter(c=>!old.supported.includes(c)), lost:old.supported.filter(c=>!row.supported.includes(c)),
      falsePositive:row.incorrect && !old.incorrect, status:[old.status,row.status] }]
  })
  report.steps[prior+mode] = { changed:delta.length, lost:delta.filter(d=>d.lost.length).map(d=>d.id),
    falsePositives:delta.filter(d=>d.falsePositive).map(d=>d.id) }
  await writeFile(resolve(out,mode,'delta.json'),JSON.stringify(delta,null,2))
}
const changes=[]
for (const [i,old] of data.A.entries()) {
  const row=data.F[i]
  const same=old.ids.join()===row.ids.join() && old.supported.join()===row.supported.join()
  if (same && row.supported.length===row.chunks.length && !row.incorrect && old.status===row.status) continue
  const {trace}=knowledge.searchKnowledge(row.query,'beauty_knowledge',{trace:true,maxChars:row.maxChars,maxEntries:row.maxEntries})
  const found=trace.candidates.filter(c=>row.ids.includes(c.documentId))
  const reason=old.supported.length>row.supported.length ? 'regression'
    : row.incorrect ? 'false positive' : row.supported.length<row.chunks.length ? row.status==='no_match'?'no match':'ranking/packing'
      : row.leak ? 'exclusion' : !row.ids.length ? 'reject'
        : trace.analysis.questions.some(q=>q.expansions.length)?'expansion'
          : trace.analysis.questions.length>1?'decomposition/coverage':found.some(c=>c.retrievalChannels.includes('body'))?'body/rerank':'terms/rerank'
  changes.push({id:row.id,query:row.query,from:old.ids,to:row.ids,direct:row.matched,packed:row.supported,claims:row.claims,reason,
    channels:found.map(c=>c.retrievalChannels),orders:trace.orders})
}
await writeFile(resolve(out,'changes.json'),JSON.stringify(changes,null,2))
await writeFile(resolve(out,'summary.json'),JSON.stringify(report,null,2))
console.table(Object.fromEntries(Object.entries(report.results).map(([k,v])=>[k,{...v.all,hit:v.all.hit.join('/'),recall:v.all.recall.join('/')}])) )
console.log({changed:changes.length,failures:changes.filter(r=>/regression|positive|no match|packing/.test(r.reason)).map(r=>r.id)})
assert.equal(report.results.F.all.invalid+report.results.F.all.over+report.results.F.all.leaks,0)
