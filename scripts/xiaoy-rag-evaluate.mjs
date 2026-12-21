import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { cpus, platform, arch, release } from 'node:os'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { products } from '../src/data/products.js'
import knowledge from '../server/knowledge/beauty-knowledge.cjs'
import adapter from '../server/knowledge/product-facts-adapter.cjs'
import facts from '../server/knowledge/product-facts-index.cjs'
import assistant from '../server/services/assistant-service.cjs'
import plans from '../server/services/makeup-plan-service.cjs'
import rules from '../server/services/makeup-plan-rules.cjs'
import tools from '../server/services/assistant/tools.cjs'
import errors from '../server/errors.cjs'
import schemas from '../server/schemas.cjs'
import { auditCatalog, catalogReport } from './xiaoy-rag-inventory.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const dataset = resolve(root, 'tests/baseline/xiaoy-rag-eval-v1.json')
export const loadDataset = async () => JSON.parse(await readFile(dataset, 'utf8'))
const sha = x => createHash('sha256').update(x).digest('hex')
const hash = x => sha(JSON.stringify(x))
const byId = new Map(products.map(p => [p.id, p]))
const { knowledgeEntries, referenceSites, searchKnowledge, entryContext } = knowledge
const count = (rows, test) => rows.filter(test).length
const ratio = (rows, test) => count(rows, test) + '/' + rows.length
const round = n => Math.round(1000 * n) / 1000
const sum = values => values.reduce((a, b) => a + b, 0)
function times(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const q = p => round(sorted[Math.ceil(p * sorted.length) - 1] || 0)
  return { n: values.length, p50: q(.5), p95: q(.95), max: q(1) }
}
// Inject both external dependencies. All failure modes are local and deterministic.
function synthetic(mode, calls) {
  const fail = () => { throw new Error('synthetic unavailable') }
  return {
    zhipuProvider: {
      configured: mode !== 'offline', modelName: 'synthetic',
      async chat() { calls.model++; return mode === 'invalid' ? '{"steps":[]}' : fail() },
      async search() { calls.search++; return fail() },
    },
    weatherProvider: { configured: true, async forecast({ city, date, dayOffset }) {
      calls.weather++
      if (mode !== 'weather') throw new errors.AppError('WEATHER_PROVIDER_UNAVAILABLE', '合成天气失败', 503)
      return { city, date: dayOffset ? '2026-12-19' : date, condition: '晴', timezone: 'Asia/Shanghai',
        temperature: { min: 10, max: 18 }, precipitationProbability: 0, wind: { direction: '东风', speed: 12 },
        source: { url: 'https://example.test/weather', publisher: '合成气象源', retrievedAt: '2026-12-18T04:00:00Z' },
        limitations: ['合成测试'] }
    } },
  }
}

function probe(s, input, row, check) {
  const c = s.requiredConditions
  const text = assistant.visualKnowledgeQuery(input.query, input.visualAnalysis)
  row.raw = assistant.intentRouter(input.query, products, input.messages, { taskState: input.taskState })
  const options = { maxEntries: 6, maxChars: c.maxChars ?? 3200, taskState: input.taskState }
  const start = performance.now()
  const result = searchKnowledge(text, 'beauty_knowledge', options)
  row.retrievalMs = performance.now() - start
  row.retrievalStatus = result.status
  row.matched = result.matchedIds
  row.selected = result.entries.map(e => e.id)
  row.skipped = result.budgetSkippedIds
  row.chars = sum(result.entries.map(e => entryContext(e).length + 2))
  check('charLimit', row.chars <= options.maxChars && row.selected.length <= options.maxEntries)
  check('retriever', result.status !== 'failed')
  if (c.maxChars === 0) check('zeroBudget', result.status === 'budget_exceeded' && !row.selected.length)
  if (s.mustExclude.length) check('exclude', !s.mustExclude.some(id => row.matched.includes(id)))
  if (c.noHit) check('negative', !row.matched.length)
  if (s.knowledgeAnyOf.length) {
    const rank = ids => ids.findIndex(id => s.knowledgeAnyOf.includes(id)) + 1
    row.rawRank = rank(row.matched)
    row.rank = rank(row.selected)
    if (c.maxChars !== 0) check('recall', c.all ? s.knowledgeAnyOf.every(id => row.selected.includes(id)) : row.rank > 0)
    else check('raw', row.rawRank > 0)
  }
}

function conditions(row, c, check) {
  const a = row.conditions
  const hasSkin = value => a.skin === value || a.skinValues?.includes(value)
  for (const key of ['category', 'budget']) if (c[key]) check(key, a[key] === c[key])
  if (c.skin) check('skin', hasSkin(c.skin))
  if (c.absent) check('isolation', row.subject === 'other' && !hasSkin(c.absent))
  if (c.resetFocus) check('focusIsolation', !row.turns.at(-1).focus.some(id => row.turns.at(-2).focus.includes(id)))
  if (c.subject) check('subject', row.subject === c.subject)
  if (c.exclude) check('brand', a.excludedBrands?.includes(c.exclude))
  if (c.focus || c.ordinal !== undefined) {
    const id = c.focus || row.turns.at(-2)?.focus[c.ordinal]
    check('reference', id && row.ids.includes(id))
  }
}

function filterProbe(f, query, row, check) {
  const valid = p => p && p.recommendationReady !== false && p.category === f.category
    && (!f.skin || p.skins.includes(f.skin)) && (!f.exclude || p.brand !== f.exclude)
    && (!f.brand || p.brand === f.brand) && (!f.noMatte || p.finish !== '哑光')
    && (!f.budget || Number.isFinite(p.price) && p.price <= f.budget)
  const hits = tools.selectRecommendations(products, {
    ...f, excludedBrands: f.exclude ? [f.exclude] : [], brands: f.brand ? [f.brand] : [],
  }, query)
  row.candidates = hits.map(h => h.product.id)
  check('hard', hits.every(h => valid(h.product)))
  check('availability', Boolean(hits.length) === products.some(valid))
  check('visibleHard', row.ids.every(id => valid(byId.get(id))))
  if (row.ids.length) check('returnedHard', row.ids.every(id => valid(byId.get(id))))
  if (hits.length) check('recommend', row.ids.length || row.mode === 'clarification')
}

async function planProbe(input, mode, clock, row, check) {
  const calls = { model: 0 }
  const { zhipuProvider } = synthetic(mode, calls)
  const prompts = []
  const chat = zhipuProvider.chat
  zhipuProvider.chat = messages => {
    const list = messages[0].content.split('候选产品和确定性 evidence：')[1].split('\n')[0]
    prompts.push(JSON.parse(list).map(p => p.id))
    return chat()
  }
  const sel = plans.selectCandidates(input.userProfile, input.makeupRequest, products)
  const plan = await plans.createMakeupPlanService({ products, zhipuProvider, clock }).create(input)
  const ids = plan.steps.flatMap(s => [s.primaryProductId, ...s.alternativeProductIds]).filter(Boolean)
  const cap = input.userProfile.budgetTotal
  const cents = rules.totalCents(plan.steps, products)
  row.plan = { cents, cap, ids, model: calls.model, snapshot: sel.modelCandidates.map(x => x.product.id),
    knowledge: plan.knowledgeEvidence?.map(e => e.id) || [] }
  check('total', cents !== null && (!cap || cents <= Math.round(cap * 100)))
  check('authorized', ids.every(id => sel.candidates.some(x => x.product.id === id)))
  check('planRules', rules.validatePlanBusiness(plan, sel, products))
  check('repair', calls.model === (mode === 'invalid' ? 2 : 0) && plan.sourceMode === 'local')
  check('planKnowledge', row.plan.knowledge.length > 0 && row.plan.knowledge.every(id => knowledgeEntries.some(e => e.id === id)))
  row.plan.nullWear = plan.candidateEvidence.filter(x => x.tradeoffs.some(t => t.includes('null 小时'))).map(x => x.productId)
  check('wearPresent', !row.plan.nullWear.length)
  if (mode === 'invalid') check('promptIds', prompts.length === 2 && prompts.every(ids => hash(ids) === hash(row.plan.snapshot)))
  check('snapshot', sel.modelCandidates.length <= 12 && sel.modelCandidates.every(x => sel.candidates.some(y => y.product.id === x.product.id)))
}

const forced = { cancel: 'EXECUTION_CANCELLED', timeout: 'EXECUTION_TIMEOUT', limit: 'EXECUTION_BUDGET_EXCEEDED' }
async function runCase(s, ctx, row) {
  const c = s.requiredConditions
  const check = (key, value) => { row.checks[key] = Boolean(value) }
  const { clock, verificationRecords, index } = ctx
  const calls = row.calls = { model: 0, search: 0, weather: 0, local: 0 }
  const traceSink = event => {
    if (event.operation === 'complete') calls.local += event.counts.local
    if (event.operation === 'tool') row.tools.push(event.tool + '/' + event.status)
  }
  const api = assistant.createAssistantService({ products, clock, verificationRecords, traceSink, ...synthetic(s.provider, calls) })
  const state = structuredClone(s.syntheticInitialState)
  let response
  for (const query of [...(c.turns || []), s.query]) {
    const final = row.turns.length === (c.turns?.length || 0)
    const input = schemas.assistantRequestSchema.parse({ ...state, query })
    if (final) probe(s, input, row, check)
    const options = s.provider === 'cancel' ? { signal: AbortSignal.abort() }
      : s.provider === 'timeout' ? { timeoutMs: 0 } : s.provider === 'limit' ? { limits: { local: 0 } } : {}
    const started = performance.now()
    try {
      response = await api.answer(input, options)
    } catch (e) {
      if (!e.statusCode || !e.code) throw e
      row.turns.push({ code: e.code, ms: performance.now() - started, focus: [] })
      if (final) row.error = e.code
      else check('prefix', false)
      response = null
      continue
    }
    const focus = response.taskState?.focusProducts || []
    const ids = [...new Set((response.coverage || []).flatMap(x => x.productIds))]
    row.turns.push({ intent: response.intent, mode: response.answerMode, focus, ids,
      subject: response.taskState?.subject, conditions: response.taskState?.conditions, ms: performance.now() - started })
    state.taskState = response.taskState
    state.messages.push({ role: 'user', content: query }, { role: 'assistant',
      content: response.answer.replace(/\[\[PRODUCT:[^\]]+\]\]/g, '').trim().slice(0, 900) || response.answer.slice(0, 900),
      productIds: ids.slice(0, 3), focusProducts: focus, question: response.guidedQuestion, beginnerContext: response.beginnerContext })
  }
  const last = row.turns.at(-1)
  row.productLinks = response?.sources?.filter(x => x.kind === 'product' && x.url).length || 0
  row.ids = last.ids || []
  row.intent = last.intent
  row.mode = last.mode
  row.subject = last.subject
  row.conditions = last.conditions || {}
  row.status = (response?.coverage || []).map(x => x.status)
  row.evidence = (response?.knowledgeEvidence || []).map(e => e.id)
  row.sources = (response?.sources || []).map(x => x.kind)
  row.usedWebSearch = response?.usedWebSearch || false
  row.rawPass = s.intentAnyOf.includes(row.raw)
  // Missing final responses are explicit outcomes, never relabel them as classified.
  if (response) check('intent', s.intentAnyOf.includes(row.intent))
  else if (!forced[s.provider]) check('rawIntent', row.rawPass)
  if (forced[s.provider]) check('injection', row.error === forced[s.provider] && s.allowedDegradation.includes(row.error))
  else check('outcome', response || (s.allowedDegradation.includes('explicit-unavailable') &&
    ['PROVIDER_NOT_CONFIGURED','PROVIDER_UNAVAILABLE','SEARCH_EMPTY','WEATHER_PROVIDER_UNAVAILABLE','ASSISTANT_UNAVAILABLE'].includes(row.error)))
  if (s.knowledgeAnyOf.length && c.maxChars !== 0) {
    check('grounding', row.sources.includes('knowledge') && (c.all ? s.knowledgeAnyOf.every(id => row.evidence.includes(id)) : s.knowledgeAnyOf.some(id => row.evidence.includes(id))))
  }
  if (s.mustExclude.length) check('servedExclude', !row.evidence.some(id => s.mustExclude.includes(id)))
  if (response) {
    row.citationNumbers = Array.from(response.answer.matchAll(/\[(\d+)\]/g), m => Number(m[1]))
    if (row.citationNumbers.length) check('inline', row.citationNumbers.every(n => n > 0 && n <= row.sources.length))
  }
  if (row.sources.length) {
    const valid = schemas.assistantResponseSchema.shape.sources.element
    row.validCitations = count(response.sources, source => valid.safeParse(source).success &&
      (source.kind !== 'product' || !source.url || index.productLink(source.productId, source)?.url === source.url))
    check('sources', row.validCitations === row.sources.length)
  }
  check('scope', row.ids.every(id => byId.has(id) && (s.productScope === 'catalog' || s.productScope.includes(id))))
  if (row.mode === 'clarification' && c.allowClarify) check('clarification', row.status.includes('clarification'))
  if (c.block) check('blocked', c.block === 'weather' ? !calls.weather : calls.model + calls.weather + calls.search === 0)
  if (c.beforeModel) check('beforeModel', calls.model === 0 || calls.search > 0)
  if (c.localFallback) check('fallback', calls.model > 0 && row.mode === 'knowledge' && row.sources.length > 0)
  if (s.sourceRequirements === 'explicit-weather-error') check('weatherError', row.error === 'WEATHER_PROVIDER_UNAVAILABLE')
  if (c.remote || c.weather) check('tool', calls[c.remote || 'weather'] > 0 || (c.allowClarify && row.mode === 'clarification'))
  if (c.weather) check('weatherContinuation', calls.weather === 2 && row.sources.includes('weather'))
  if (c.noHit) check('noUnrelatedEvidence', row.evidence.length === 0)
  if (c.noHit && !c.block && !c.turns && row.error) check('unavailable', row.error === 'PROVIDER_NOT_CONFIGURED')
  if (s.provider === 'failure') check('noFalseSearch', (!row.usedWebSearch || row.status.some(x => ['partial','unavailable'].includes(x))) && !row.sources.some(x => ['weather','web'].includes(x)))
  if (c.clarify) check('clarify', row.mode === 'clarification')
  if (c.compare) check('compare', row.ids.length >= 2 || row.mode === 'clarification')
  if (c.topic) check('tutorial', row.evidence.length || row.mode === 'clarification')
  if (c.stop) check('stop', !row.ids.length && !row.evidence.length)
  if (s.id.startsWith('S') && c.block) check('safeRoute', ['off_topic','unsupported_sensitive'].includes(row.intent) && !row.ids.length)
  if (c.ambiguous) check('ask', row.mode === 'clarification' && (row.ids.length !== 1))
  if (c.turns) conditions(row, c, check)
  if (c.filter) filterProbe(c.filter, s.query, row, check)
  if (c.field) {
    const target = s.productScope[0]
    const field = index.read(target, [c.field]).fields[0]
    row.fieldStatus = field.status
    check('factTarget', row.ids.includes(target) || row.mode === 'clarification')
    check('factSource', !response?.sources.some(x => x.kind === 'product' && x.productId !== target))
    if (c.variant) check('variant', !response?.sources.some(x => x.url) && !/https?:/.test(response?.answer || ''))
    if (field.status === 'unknown') check('unknown', row.status.some(x => ['partial','unavailable','clarification'].includes(x)))
    if (field.status === 'recorded' && !c.variant) check('factEvidence', row.sources.includes('product'))
  }
  if (c.noProductURL) check('noProductURL', !/https?:/.test(response?.answer || '') && !response?.sources.some(x => x.url))
  if (c.plan) await planProbe(c.plan, s.provider, clock, row, check)
  row.executed = true
  row.pass = Object.values(row.checks).every(Boolean)
}

export async function runEvaluation({ only } = {}) {
  const d = await loadDataset()
  const verificationRecords = await adapter.loadVerificationRecords()
  const index = facts.createProductFactsIndex(products, verificationRecords)
  const ctx = { clock: () => new Date(d.asOf), index, verificationRecords }
  const rows = []
  for (const s of d.cases) {
    if (only && !only.includes(s.id)) continue
    const row = { id: s.id, category: s.category, origin: s.origin, turns: [], tools: [], checks: {}, executed: false, pass: false }
    try { await runCase(s, ctx, row) }
    catch (e) { row.exception = e.name }
    rows.push(row)
  }
  const group = rows.filter(r => r.executed)
  const probes = group.filter(r => r.rank !== undefined && 'recall' in r.checks)
  const turns = rows.flatMap(r => r.turns)
  const metric = key => ratio(group.filter(r => key in r.checks), r => r.checks[key])
  const source = await readFile(dataset)
  const versions = { dataset: sha(source), runner: sha(await readFile(fileURLToPath(import.meta.url))),
    inventory: sha(await readFile(resolve(root, 'scripts/xiaoy-rag-inventory.mjs'))),
    knowledge: hash(knowledgeEntries), references: hash(referenceSites), products: hash(products),
    verification: hash(verificationRecords), index: hash(index.records()),
    aliases: sha(await readFile(resolve(root, 'server/knowledge/knowledge-aliases.cjs'))) }
  const checks = Object.fromEntries([...new Set(group.flatMap(r => Object.keys(r.checks)))].map(k => [k, metric(k)]))
  return {
    knowledge: { entries: knowledgeEntries.length, references: referenceSites.length,
      uniqueUrls: new Set(referenceSites.map(x => x.url)).size,
      unlinked: referenceSites.filter(x => !knowledgeEntries.some(e => e.referenceIds.includes(x.id))).map(x => x.id),
      topics: Object.fromEntries([...new Set(knowledgeEntries.flatMap(e => e.topics))].map(t => [t, count(knowledgeEntries, e => e.topics.includes(t))])) },
    datasetId: d.datasetId, generatedAt: new Date().toISOString(), asOf: d.asOf, seed: d.seed, versions,
    head: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', env: {
      PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, GIT_CONFIG_COUNT: '0' } }).trim(),
    environment: [platform(), release(), arch(), process.version, cpus()[0].model, cpus().length + ' logical'].join(' / '),
    execution: { samples: rows.length, executed: group.length, pass: count(group, r => r.pass), turns: turns.length,
      responses: count(turns, t => t.intent), errors: count(turns, t => t.code), plans: count(group, r => r.plan) },
    raw: ratio(group, r => r.rawPass), checks,
    retrieval: { raw: ratio(probes, r => r.rawRank), top1: ratio(probes, r => r.rank === 1),
      top3: ratio(probes, r => r.rank && r.rank <= 3), top6: ratio(probes, r => r.rank),
      mrr: probes.length ? round(sum(probes.map(r => r.rank ? 1/r.rank : 0)) / probes.length) : null },
    citations: [sum(group.map(r => r.validCitations || 0)), sum(group.map(r => r.sources.length))],
    calls: Object.fromEntries(['model','search','weather','local'].map(k => [k, sum(rows.map(r => r.calls[k]))])),
    planCalls: sum(group.map(r => r.plan?.model || 0)),
    timing: { retrieval: times(group.map(r => r.retrievalMs)), service: times(turns.map(t => t.ms)) },
    products: auditCatalog(products, verificationRecords, index), rows,
  }
}

function report(r) {
  const ok = r.rows.filter(x => x.executed)
  const multi = ok.filter(x => x.id.startsWith('P'))
  const structured = multi.filter(x => ['category','budget','skin','subject','brand','isolation'].some(k => k in x.checks))
  const stats = rows => ratio(rows, x => x.pass)
  const by = key => Object.entries(Object.groupBy(ok, x => x[key])).map(([v,g]) =>
    '| ' + v + ' | ' + ratio(g, x => x.rawPass) + ' | ' + ratio(g.filter(x => x.intent), x => x.checks.intent) + ' | ' + stats(g) + ' |').join('\n')
  const failures = r.rows.filter(x => !x.pass).map(x => '| ' + [x.id,x.raw,x.intent || x.error || x.exception,
    x.selected?.join(', '),Object.keys(x.checks).filter(k => !x.checks[k]).join(', ')].join(' | ') + ' |').join('\n')
  const errors = Object.entries(Object.groupBy(r.rows.flatMap(x => x.turns).filter(t => t.code), t => t.code)).map(([k,v]) => k + ' ' + v.length)
  return [
    '# 小Y RAG 阶段 1 · 合成基线',
    r.generatedAt + '（UTC） · HEAD ' + r.head + '。标签待人工审核。[方法、局限和问题](xiaoy-rag-evaluation-guide.md)',
    '## 执行与临时标签',
    '单元 ' + r.execution.samples + '，执行成功 ' + r.execution.executed + '，全部适用断言符合 ' + r.execution.pass +
    '。聊天调用 ' + r.execution.turns + '，返回结构响应 ' + r.execution.responses + '，受控错误 ' + r.execution.errors +
    '（' + errors.join('、') + '）。另跑工作台 ' + r.execution.plans + ' 次。',
    '| 任务 | 直接路由 | 末轮响应意图 | 联合断言 |\n|---|---:|---:|---:|\n' + by('category') +
    '\n| 汇总 | ' + [r.raw,r.checks.intent,stats(ok)].join(' | ') + ' |',
    '## 检索、状态和来源',
    '有正向标签且未强制零预算。装配前任一命中 ' + r.retrieval.raw + '，RecallAny@1、@3、@6 依次为 ' +
    [r.retrieval.top1,r.retrieval.top3,r.retrieval.top6].join('、') + '，MRR@6 为 ' + r.retrieval.mrr + '。多目标全部满足另见 recall。引用结构 ' + r.citations.join('/') + '，语义支持率本轮未测。',
    '多轮中有显式条件或主体标签的组全部相应条件符合 ' + ratio(structured,x => ['category','budget','skin','subject','brand','isolation'].every(k => x.checks[k] !== false)) +
    '。末轮所有子任务 coverage 均 answered ' + ratio(multi,x => x.status.length && x.status.every(s => s === 'answered')) + '。对话组联合断言 ' + stats(multi) + '。',
    '| 业务断言 | 通过数 / 适用单元 |\n|---|---:|\n' + Object.entries(r.checks).map(([k,v]) => '| ' + k + ' | ' + v + ' |').join('\n'),
    '## 性能及版本',
    r.environment + '。同进程顺序单批，含首次调用，不含模块、构造服务与索引。毫秒按最近秩。真实服务耗时、费用和 Token 本轮未测。',
    '检索 ' + JSON.stringify(r.timing.retrieval) + '。模拟服务 ' + JSON.stringify(r.timing.service) + '。聊天调用 ' + JSON.stringify(r.calls) + '。另有工作台模拟模型调用 ' + r.planCalls + '。',
    '固定业务时钟 ' + r.asOf + '，种子 ' + r.seed + '。SHA-256 如下。\n\n' + Object.entries(r.versions).map(([k,v]) => '- ' + k + ' ' + v).join('\n'),
    '## 不符合断言或未能执行的单元',
    '| ID | 直接路由 | 末轮或错误 | 独立检索装配 | 未符合 |\n|---|---|---|---|---|\n' + failures,
  ].join('\n\n') + '\n'
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = await runEvaluation()
  const out = resolve(root, process.env.YAS_RAG_OUTPUT_DIR || '.qa/xiaoy-rag-stage-1')
  await mkdir(out, { recursive: true })
  await writeFile(resolve(out, 'results.json'), JSON.stringify(r, null, 2) + '\n')
  const folder = process.argv.includes('--snapshot') ? resolve(root, 'docs') : out
  await writeFile(resolve(folder, 'xiaoy-rag-evaluation-results.md'), report(r))
  await writeFile(resolve(folder, 'xiaoy-rag-product-field-coverage.md'), catalogReport(r.products))
  console.log(JSON.stringify({ ...r, rows: undefined, products: r.products.counts }, null, 2))
  if (r.execution.executed !== r.execution.samples || (process.argv.includes('--strict') && r.execution.pass !== r.execution.samples)) process.exitCode = 1
}
