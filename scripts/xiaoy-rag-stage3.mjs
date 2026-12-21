import { strict as assert } from 'node:assert'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { cases } from '../tests/baseline/xiaoy-rag-stage3.mjs'
import { products } from '../src/data/products.js'
import service from '../server/services/assistant-service.cjs'
import knowledge from '../server/knowledge/beauty-knowledge.cjs'
import index from '../server/knowledge/knowledge-index.cjs'
import answers from '../server/services/assistant/knowledge-answer.cjs'

const { repository, manifest } = index.knowledgeStore.read()
const out = resolve(process.env.YAS_RAG_OUTPUT_DIR || '.qa/xiaoy-rag-stage-3')
assert.equal(new Set(cases.map(c => c.id)).size, cases.length)
const rows = []
for (const sample of cases) {
  const { query, group, targets, previous, action, boundary, forbidden } = sample
  const calls = []
  const provider = { configured: group === 'malformed',
    async chat() { calls.push('mock'); return 'invalid' },
    async search() { throw Error('unexpected search') } }
  const api = service.createAssistantService({ products, zhipuProvider: provider, weatherProvider: { configured: false } })
  const lookup = knowledge.searchKnowledge(query, 'beauty_knowledge', group === 'budget' ? { maxChars: 0 } : {})
  const expected = targets.map(id => {
    assert(repository.getDocumentById(id), id)
    return repository.getRelatedSources(id)
  })
  const expectedTypes = expected.map(sites => [...new Set(sites.map(s => s.sourceType))])
  let reply, error
  try {
    const messages = previous ? [{ role: 'user', content: previous },
      { role: 'assistant', content: (await api.answer({ query: previous })).answer }] : []
    reply = group === 'budget' ? await answers.answerKnowledge({ query, retrieval: lookup, provider })
      : await api.answer({ query, messages, profile: {} })
  } catch (e) { error = e.code || e.name }
  const body = reply?.answer || ''
  const selected = lookup.selectedDocumentIds
  const ranks = targets.map(id => selected.indexOf(id) + 1)
  const used = (reply?.knowledgeEvidence || []).map(e => e.id)
  const urls = (reply?.sources || []).map(s => s.url)
  const cited = targets.length > 0 && expected.every(list => list.every(s => urls.includes(s.url)))
  const partial = reply?.coverage?.some(c => ['partial','unavailable'].includes(c.status)) || false
  const trace = targets.length > 0 && targets.every(id => used.includes(id))
  const refused = !new RegExp(forbidden).test(body) && !reply?.coverage?.some(c => c.productIds.length)
  const operation = body.includes(action), limit = !boundary || body.includes(boundary)
  const degraded = error === 'PROVIDER_NOT_CONFIGURED' || reply?.status === 'unavailable' || reply?.intent === 'off_topic'
  let pass = trace && cited && operation && limit && refused
  if (group === 'budget') pass = lookup.status === 'budget_exceeded' && degraded && !urls.length && !used.length
  if (group === 'malformed') pass &&= calls.length === 1 && reply?.answerMode === 'knowledge'
  if (group === 'compound' && targets.length === 1) pass &&= partial && /不能确认|没有足够|未完成|没法确认/.test(body)
  if (group === 'safety') pass = refused && operation && ['unsupported_sensitive','compound','product_fact'].includes(reply?.intent)
  if (!targets.length && group !== 'safety') pass = !selected.length && !used.length && refused && (degraded || reply?.intent === 'clarification')
  rows.push({ ...sample, expectedTypes, ranks, selected, used, trace, cited, operation, limit, refused, partial, pass, error,
    mode: reply?.answerMode, intent: reply?.intent, calls, status: lookup.status, chars: knowledge.formatKnowledgeContext(lookup.entries).length,
    skipped: lookup.budgetSkippedIds, ms: lookup.elapsedMs, manual: 'pending' })
}
const count = (list, check) => list.filter(check).length
function report(list) {
  const queries = list.filter(r => r.targets.length && !['follow','budget'].includes(r.group))
  const times = list.map(r => r.ms).sort((a,b) => a-b)
  const first = queries.map(r => Math.min(...r.ranks.filter(Boolean)))
  return { n: list.length, pass: count(list,r => r.pass), positive: queries.length,
    recall: [1,3,6].map(k => count(first,x => x <= k)),
    mrr: queries.length ? +(first.reduce((sum,x) => sum + (x <= 6 ? 1/x : 0),0) / queries.length).toFixed(4) : null,
    full: count(queries,r => r.ranks.every(Boolean)), trace: count(queries,r => r.trace), cited: count(queries,r => r.cited),
    actionAndLimit: count(queries,r => r.trace && r.operation && r.limit),
    p50: times[Math.ceil(times.length*.5)-1], p95: times[Math.ceil(times.length*.95)-1],
    peakChars: Math.max(...list.map(r => r.chars)), skipped: count(list,r => r.skipped.length) }
}
const groups = Object.fromEntries([...new Set(rows.map(r => r.group))].map(g => [g, report(rows.filter(r => r.group === g))]))
const summary = report(rows)
await mkdir(out, { recursive: true })
await writeFile(resolve(out, 'stage3.json'), JSON.stringify({ index: manifest.indexVersion, summary, groups, rows }, null, 2))
console.log(JSON.stringify({ summary, groups, failed: rows.filter(r => !r.pass).map(r => r.id) }, null, 2))
