import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { buildApp } = require('../../app.cjs')
const { loadConfig } = require('../../config.cjs')
const { planInput } = require('../../services/assistant/parameters.cjs')
const { answerKnowledge } = require('../../services/assistant/knowledge-answer.cjs')
const { definitions } = require('../../services/assistant/tool-registry.cjs')
const { knowledgeStore, buildKnowledgeIndex } = require('../knowledge-index.cjs')
const { reviewedEntries, sites } = require('../catalog.cjs')
const { retrieval } = require('../contracts.cjs')
const { planQuery, expand } = require('./query.cjs')
const { tokens, bm25, getLexical, buildLexical, defaults } = require('./lexical.cjs')
const { retrieve } = require('./service.cjs')
const { formatKnowledgeContext, isCurrentEntry, localKnowledgeAnswer } = require('../beauty-knowledge.cjs')
const { extractSpendingLimit } = require('../../../src/features/assistant/profileUtils.js')
const snapshot = knowledgeStore.read()
const search = (query, opts) => retrieve(query, 'beauty_knowledge', { trace: true, ...opts })
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })

describe('R.111 stage 5 query and independent lexical recall', () => {
  it('keeps user text, named versions, decimals and non-price quantities separate', () => {
    const text = 'ＬＡＮＥＩＧＥ NEO ０２号，１５ｇ，１.５ml，预算２００元'
    const q = planQuery(text, 'product_fact', { entities: { productIds: ['catalog-049'] } })
    expect(q.original).toBe(text)
    expect(q.normalized).toBe('laneige neo 02号,15g,1.5ml,预算200元')
    expect(q.constraints.budget).toBe(200)
    expect(q.questions.every(x => x.blocked)).toBe(true)
    expect(extractSpendingLimit('02号 15g 12小时 150ml')).toBeUndefined()
    expect(['一百','一百零五','一百五','一百五十','两百六十二'].map(s=>extractSpendingLimit(s+'元以内'))).toEqual([100,105,150,150,262])
    expect(tokens(text)).toEqual(expect.arrayContaining(['laneige','neo','02','15g','1.5ml','预算','200']))
  })
  it('keeps manifestations conditional and only carries shared skin to relevant questions', () => {
    expect(expand('浮粉')).toEqual([])
    expect(expand('鼻子两侧一块块')).toEqual([expect.objectContaining({ type:'manifestation', weight:.6 })])
    const q = planQuery('我不是干皮，我是混油皮，怎么上底妆；眼影怎么画；再推荐一百元以内的产品','beauty_knowledge')
    expect(q.excludedConditions).toEqual(['干皮'])
    expect(q.questions.map(i => i.inherited)).toEqual(['混油皮',''])
    expect(q.productTasks).toHaveLength(1)
    expect(q.constraints.budget).toBe(100)
  })
  it('computes BM25, rebuilds deterministically and invalidates changed configuration', () => {
    expect(bm25(2,2,10,4,4)).toBeCloseTo(Math.log(1+8.5/2.5)*4.4/3.2,10)
    const idx = getLexical(snapshot)
    expect(getLexical(snapshot)).toBe(idx)
    expect(buildLexical(snapshot).version).toBe(idx.version)
    expect(buildLexical(snapshot,{ ...defaults,b:.1 }).version).not.toBe(idx.version)
    expect(idx.metrics.bodies).toBeGreaterThan(124)
    const result = search('黑眼圈怎么遮，遮完之后怎么定妆？')
    expect(result.ranking).toEqual(search(result.analysis.original).ranking)
    expect(result.selectedDocumentIds.slice(0,2)).toEqual(['conceal-under','set-powder'])
    expect(retrieval.parse(result).trace.candidates.length).toBeGreaterThan(1)
    expect(result.trace.raw.length).toBeGreaterThan(result.trace.candidates.length)
  })
  it.each([['颧骨反光太明显怎么减淡','highlight'],['鼻侧有明显粉边怎么衔接','touch-nose'],
    ['怎么在眼窝转折上方扫过渡色','shadow-transition']])('uses body postings for %s', (query,id) => {
    const r = search(query)
    expect(r.selectedDocumentIds[0]).toBe(id)
    const channels = r.trace.candidates[0].retrievalChannels
    expect(channels).toContain('body')
    if (id === 'highlight') expect(channels).not.toContain('terminology')
  })
  it.each(['','   ','油画画布怎么铺底','磁性眼影原理是什么','口红的库存','皮肤红肿想继续上粉底','怎么画'])('rejects unsupported %s', query => {
    expect(search(query)).toMatchObject({ status:'no_match', selectedChunkIds:[], evidenceIds:[] })
  })
  it('keeps product-only and ambiguous requests out of the knowledge prompt', () => {
    expect(search('YSL All Hours 恒久无瑕粉底液遮瑕如何').selectedDocumentIds).toEqual([])
    expect(search('持妆粉底液最近口碑怎么样').selectedDocumentIds).toEqual([])
    expect(search('眼线或者口红怎么画')).toMatchObject({ reason:'ambiguous', selectedChunkIds:[], budgetSkippedIds:[] })
    expect(search('眉毛眼妆画完了下一步做什么').selectedDocumentIds[0]).toBe('makeup-step-progression')
  })
  it('bounds repeated terms and large requests before scoring', () => {
    expect(search('眉毛'.repeat(10000)).status).toBe('failed')
    expect(search('怎么涂粉底；'.repeat(26)).status).toBe('failed')
    expect(search('眼线'.repeat(2000)+'怎么画').contextChars).toBeLessThanOrEqual(3200)
    vi.stubEnv('NODE_ENV','production')
    expect(search('眼线怎么画').trace).toBeUndefined()
  })
})

describe('R.111 stage 5 packing, provenance and consumption', () => {
  it('deduplicates two feature goals without importing unrelated variants', () => {
    const r = search('平直眉怎么画；弯眉怎么画')
    expect(r.selectedDocumentIds).toEqual(['face-brow-shape-makeup'])
    expect(r.coverage.map(c=>c.status)).toEqual(['covered','covered'])
    expect(r.matchedChunkIds).toEqual(['face-brow-shape-makeup:techniques:0','face-brow-shape-makeup:techniques:1'])
    expect(r.selectedChunkIds).not.toContain('face-brow-shape-makeup:techniques:2')
    expect(new Set(r.selectedChunkIds).size).toBe(r.selectedChunkIds.length)
    expect(r.supportedClaimIds).toEqual([])
  })
  it('distinguishes direct support from the following step and source registration', () => {
    const r = search('眼线怎么画')
    expect(r.supportedClaimIds).toEqual(['claim:liner-start:techniques:0'])
    expect(r.relatedChunkIds).toContain('liner-start:techniques:1')
    expect(r.evidenceIds.length).toBeGreaterThan(r.directEvidenceIds.length)
    for (const id of r.evidenceIds) {
      const e = snapshot.repository.getEvidenceById(id)
      expect(e.sourceVersion).toBe(snapshot.repository.getSourceById(e.sourceId).version)
    }
    expect(definitions.knowledge.validate(r)).toBe(true)
    expect(definitions.knowledge.validate({ ...r, selectedChunkIds:[] })).toBe(false)
    expect(isCurrentEntry(structuredClone(r.entries[0]))).toBe(false)
    expect(localKnowledgeAnswer([{ ...r.entries[0], techniques:['伪造'] }])).toBe('')
  })
  it('counts wrappers, boundaries and citations even for exact and zero T035 budgets', async () => {
    const query = '粉底怎么涂'
    const size = search(query).contextChars
    expect(formatKnowledgeContext(search(query,{maxChars:size}).entries)).toHaveLength(size)
    for (const opts of [{maxChars:0},{maxEntries:0},{maxChars:10},{maxChars:size-1}]) {
      const r = search(query, opts)
      expect(r).toMatchObject({status:'budget_exceeded',contextChars:0,evidenceIds:[],selectedDocumentIds:[]})
      expect(r.matchedChunkIds.length).toBeGreaterThan(0)
      const chat = vi.fn()
      expect((await answerKnowledge({query,retrieval:r,provider:{configured:true,chat}})).answerMode).toBe('clarification')
      expect(chat).not.toHaveBeenCalled()
    }
  })
  it('leaves a real gap for a third goal or an unsupported cause', () => {
    const r = search('鼻翼怎么补妆；眼影怎么画；口红怎么涂',{maxChars:1300,maxEntries:2})
    expect(r.status).toBe('partial')
    expect(r.coverage.map(c=>c.status)).toEqual(['covered','covered','budget_exceeded'])
    expect(search('怎么判断底妆是卡粉还是浮粉').status).toBe('partial')
    expect(search('粉底怎么涂；磁性眼影原理是什么').missing).toHaveLength(1)
  })
  it('sends exactly the selection and falls back on reordered steps with complete boundaries', async () => {
    const query = '眼线怎么画'
    const r = search(query)
    const entry = r.entries[0]
    const provider = { configured:true, chat:vi.fn(async()=>JSON.stringify({sections:[{id:entry.id,techniques:[...entry.techniques].reverse()}]})) }
    const result = await answerKnowledge({query, retrieval:r, provider})
    expect(provider.chat.mock.calls[0][0][0].content.endsWith(formatKnowledgeContext(r.entries))).toBe(true)
    expect(result.answerMode).toBe('knowledge')
    for (const s of [...entry.conditions,...entry.techniques,...entry.limitations,...entry.safetyBoundaries]) expect(result.answer).toContain(s)
    expect(r.trace.received.map(c=>c.consumer)).toEqual(['model_input','local_render'])
    expect(r.trace.citations).toEqual(result.sources.map(s=>s.url))
  })
  it('keeps unselected siblings out of the actual model prompt', async () => {
    const query = '化妆刷多久洗一次'
    const r = search(query)
    const full = snapshot.repository.knowledgeEntries.find(e=>e.id==='makeup-hygiene')
    const omitted = full.techniques.filter(s=>!r.entries.flatMap(e=>e.techniques).includes(s))
    expect(omitted.length).toBeGreaterThan(0)
    const chat = vi.fn(async()=>{ throw Error('offline') })
    const answer = await answerKnowledge({query,retrieval:r,provider:{configured:true,chat}})
    for (const line of omitted) {
      expect(answer.answer).not.toContain(line)
      expect(chat.mock.calls[0][0][0].content).not.toContain(line)
    }
  })
  it.each(['expired','withdrawn','version','conflict','text','claim'])('quarantines %s and rejects prior index/selection', change => {
    const entry = structuredClone(reviewedEntries.find(e=>e.id==='liner-start'))
    const refs = structuredClone(entry.referenceIds.map(id=>sites.find(s=>s.id===id)))
    const proof = entry.supportReview.evidence[0]
    if (change==='expired') proof.validUntil='2020-01-01T00:00:00.000Z'
    if (change==='withdrawn') refs[0].lifecycleStatus='withdrawn'
    if (change==='conflict') refs[0].verificationStatus='conflict'
    if (change==='version') refs[0].title+='修订'
    if (change==='text') entry.techniques.reverse()
    if (change==='claim') proof.supportedClaimIds=['claim:liner-start:techniques:1']
    const query = '眼线怎么画'
    const r = search(query)
    const changed = buildKnowledgeIndex({ entries:[entry], sites:refs })
    vi.spyOn(knowledgeStore,'read').mockReturnValue(changed)
    expect(search(query).selectedChunkIds).toEqual([])
    expect(formatKnowledgeContext(r.entries)).toBe('')
    expect(retrieve(query,'',{}, {index:getLexical(snapshot)}).status).toBe('failed')
  })
  it('fails closed on rollover mid-search and while awaiting the model', async () => {
    const query = '眼线怎么画'
    const r = search(query)
    const next = buildKnowledgeIndex()
    const spy = vi.spyOn(knowledgeStore,'read').mockReturnValueOnce(snapshot).mockReturnValue(next)
    expect(search(query).reason).toBe('snapshot_changed')
    expect(retrieve(query,'',{}, {index:getLexical(snapshot)}).reason).toBe('stale_index')
    spy.mockReturnValue(snapshot)
    const chat = async () => { spy.mockReturnValue(next); return '{}' }
    expect(await answerKnowledge({query, retrieval:r, provider:{configured:true,chat}})).toMatchObject({status:'unavailable',sources:[],knowledgeIds:[]})
  })
})

it('exercises Fastify knowledge, P024, V006, product conditions and plan regeneration without a key', async () => {
  const config = loadConfig({NODE_ENV:'test',ZHIPU_API_KEY:'',AI_RATE_LIMIT_MAX:1000})
  const app = await buildApp({config, logger:false, providers:{zhipu:{configured:false},weather:{configured:false}}})
  const post = async (url,payload) => {
    const response = await app.inject({method:'POST',url,payload})
    expect(response.statusCode).toBe(200)
    expect(response.body).not.toMatch(/retrievalChannels|selectedChunkIds|sourceLocator|originalScores|retrievalVersion/)
    return response.json()
  }
  const ask = (query,extra={})=>post('/api/assistant',{query,...extra})
  try {
    const first = await ask('我的眉毛中间有空隙')
    const second = await ask('不说眉毛了，只教我怎么上粉底',{taskState:first.taskState,
      messages:[{role:'user',content:'我的眉毛中间有空隙'},{role:'assistant',content:first.answer}]})
    expect(second.knowledgeEvidence.map(e=>e.id)).toEqual(['foundation-application-basics'])
    const dry = await ask('干皮怎么化底妆？')
    expect(dry.knowledgeEvidence.map(e=>e.id)).toContain('prep-dry')
    const correction = await ask('我刚刚说错了，我是混油皮。',{taskState:dry.taskState,
      messages:[{role:'user',content:'干皮怎么化底妆？'},{role:'assistant',content:dry.answer}]})
    expect(correction.taskState.conditions.skin).toBe('混油皮')
    expect(correction.coverage.flatMap(c=>c.productIds)).toEqual([])
    expect(correction.knowledgeEvidence.map(e=>e.id)).not.toContain('prep-dry')
    expect(correction.knowledgeEvidence.map(e=>e.id)).toContain('prep-mixed')
    const visualAnalysis = {schemaVersion:'visual-analysis.v1',ruleVersion:'synthetic',source:'browser-local-face-analysis',
      features:{brow:{code:'straight',label:'平直眉',source:'geometry',ruleVersion:'synthetic'}},corrections:{},limitations:['合成摘要，无照片']}
    const face = await ask('眉毛如何画',{visualAnalysis})
    expect(face.answer).toContain('平直眉')
    expect(face.answer).not.toMatch(/弯眉|上扬眉|上传/)
    const limited = await ask('不要推荐橘朵，给我推荐预算200元以内的眉笔')
    expect(limited.coverage.flatMap(c=>c.productIds)).toEqual(['catalog-052'])
    const joint = await ask('教我怎么遮黑眼圈，再推荐一百元以内的遮瑕')
    expect(joint.coverage.flatMap(c=>c.productIds)).toEqual(['the-saem-tip-concealer'])
    expect(joint.coverage.flatMap(c=>c.knowledgeIds)).toContain('conceal-under')
    const none = await ask('教我怎么遮黑眼圈，再推荐1元以内的遮瑕')
    expect(none.coverage.flatMap(c=>c.productIds)).toEqual([])
    const input = planInput('自然修饰妆容方案', {}, {routePreference:'natural_refinement'})
    for (const skinType of ['干皮','油皮']) {
      const {plan} = await post('/api/makeup-plans',{...input,userProfile:{...input.userProfile,skinType}})
      expect(plan.knowledgeEvidence.map(e=>e.id)).toContain(skinType==='干皮'?'set-dry':'oily-skin-base-and-setting')
      expect(plan.steps.find(s=>s.id==='base').technique).toBe(search('底妆怎么涂').entries[0].techniques.join(''))
    }
  } finally { await app.close() }
})
