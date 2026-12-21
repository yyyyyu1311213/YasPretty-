import { describe, expect, it, vi } from 'vitest'
import contracts from './contracts.cjs'
import { createRequire } from 'node:module'
import integrity from './integrity.cjs'
import entries from './beauty-entries.cjs'
import refs from './reference-sites.cjs'
import parameters from '../services/assistant/parameters.cjs'
import configModule from '../config.cjs'

// Use the same native CommonJS module cache as the Fastify service under test.
const require = createRequire(import.meta.url)
const builder = require('./knowledge-index.cjs')
const knowledge = require('./beauty-knowledge.cjs')
const planKnowledge = require('./plan-knowledge.cjs')
const beginner = require('../services/assistant/beginner-guidance.cjs')
const appModule = require('../app.cjs')
const { buildKnowledgeIndex, knowledgeStore } = builder
// Keep the exact 35/45/73 migration baseline and lifecycle fixtures isolated from later additions.
const build = options => buildKnowledgeIndex({ entries, sites: refs.referenceSites, ...options })
const first = build()
const { data, repository: repo } = first
const edit = (id, changes) => entries.map(e => e.id === id ? { ...e, ...changes } : e)
const sites = (id, changes) => refs.referenceSites.map(s => s.id === id ? { ...s, ...changes } : s)
const brow = 'mens-natural-brows'
const reg = 'ref:' + brow + ':ct-men-brows'

describe('R.111 stage 2 controlled migration', () => {
  it('restores every legacy field in original order and shares no mutable arrays', () => {
    expect(repo.knowledgeEntries).toStrictEqual(entries)
    expect(repo.referenceSites).toStrictEqual(refs.referenceSites)
    expect(first.manifest).toMatchObject({ documents: 35, sources: 45, evidence: 73, integrity: { errors: 0 } })
    expect(first.issues.filter(i => i.code === 'unreferenced_source').map(i => i.id)).toEqual(['zeng-brow-preference-2024'])
    for (const site of refs.referenceSites) {
      expect(repo.getSourceById(site.id)).toMatchObject({ accessedAt: site.reviewedAt, reviewedAt: null,
        publishedAt: null, verificationStatus: 'pending', authorizationStatus: 'pending', scope: site.scope })
    }
    for (const e of entries) {
      const doc = repo.getDocumentById(e.id)
      expect(doc).toMatchObject({ title: e.title, keywords: e.keywords, version: e.version, reviewedAt: e.reviewedAt,
        createdAt: null, updatedAt: null, techniques: e.techniques, applicableConditions: e.conditions,
        excludedConditions: e.excludedConditions || [], limitations: e.limitations, safetyBoundaries: e.safetyBoundaries })
      expect(repo.getRelatedSources(e.id).map(s => s.id)).toEqual(e.referenceIds)
      const parts = repo.getChunksByDocumentId(e.id)
      expect(parts.filter(c => c.sourceLocator.field === 'techniques').map(c => c.content).join('')).toBe(e.techniques.join(''))
      for (const [i, c] of parts.entries()) {
        expect(repo.getChunkById(c.id)).toBe(c)
        expect(c.sequence).toBe(i)
        expect(c.safetyBoundaries).toBe(doc.safetyBoundaries)
        expect(c.limitations).toBe(doc.limitations)
        expect(c.applicableConditions).toBe(doc.applicableConditions)
        expect(c.excludedConditions).toBe(doc.excludedConditions)
        expect(c.evidenceIds).toEqual([])
        expect(repo.getContext(c.id).document).toBe(doc)
        expect(repo.getContext(c.id).previous).toBe(parts[i - 1])
        expect(repo.getContext(c.id).next).toBe(parts[i + 1])
      }
    }
    expect(() => repo.knowledgeEntries[0].techniques.push('x')).toThrow()
    expect(() => repo.getChunksByDocumentId(brow).pop()).toThrow()
    expect(() => { repo.getSourceById('ct-men-brows').scope = 'x' }).toThrow()
    expect(data.claims.every(c => c.reviewStatus === 'pending' && !c.evidenceIds.length)).toBe(true)
    expect(data.evidence.every(e => e.supportLevel === 'document' && !e.supportedClaimIds.length)).toBe(true)
  })

  it('preserves negation, features, multi-step observations, research limitations and long text', () => {
    const eye = repo.getChunksByDocumentId('face-eye-shape-makeup')
    expect(eye.some(c => c.content.startsWith('偏圆眼型分步练习') && c.content.includes('不沿整个眼眶加深'))).toBe(true)
    expect(eye.some(c => c.content.startsWith('杏仁眼：') && c.limitations.join('').includes('角度'))).toBe(true)
    const study = repo.getChunksByDocumentId('mens-makeup-evidence').find(c => c.chunkType === 'research_observation')
    expect(study.content).toMatch(/200名.*3.76.*4张/)
    expect(study.limitations.length).toBeGreaterThan(0)
    const long = '不要'.repeat(3000) + '把全脸堆厚。'
    const changed = build({ entries: edit(brow, { techniques: [long], excludedConditions: ['合成排除'], version: 'test.2' }), previous: data })
    const chunk = changed.repository.getChunkById(brow + ':techniques:0')
    expect(chunk.content).toBe(long)
    expect(chunk.excludedConditions).toEqual(['合成排除'])
    expect(changed.manifest.indexVersion).not.toBe(first.manifest.indexVersion)
    expect(changed.data.chunks.filter(c => c.documentId !== brow)).toEqual(data.chunks.filter(c => c.documentId !== brow))
    expect(build().data).toEqual(data)
    expect(build().manifest.contentHash).toBe(first.manifest.contentHash)
  })

  it.each([
    ['document', data.documents[0], { title: undefined }],
    ['document', data.documents[0], { reviewedAt: '2026-02-30' }],
    ['chunk', data.chunks[0], { lifecycleStatus: 'verified' }],
    ['source', data.sources[0], { url: 'file:///private/a' }],
    ['source', data.sources[0], { url: 'https://user:pass@example.test' }],
    ['source', data.sources[0], { url: 'http://127.0.0.1/test' }],
    ['claim', data.claims[0], { statement: '' }],
    ['evidence', data.evidence[0], { supportLevel: 'claim', supportedClaimIds: ['invented'] }],
    ['evidence', data.evidence[0], { verificationStatus: 'verified' }],
    ['evidence', data.evidence[0], { validUntil: '2025-01-01', validFrom: '2026-01-01' }],
  ])('checks valid and invalid %s records', (kind, record, changes) => {
    expect(contracts[kind].safeParse(record).success).toBe(true)
    expect(contracts[kind].safeParse({ ...record, ...changes }).success).toBe(false)
  })

  it.each([
    ['duplicate_document', d => d.documents.push(d.documents[0])],
    ['duplicate_source', d => d.sources.push(d.sources[0])],
    ['duplicate_chunk', d => d.chunks.push(d.chunks[0])],
    ['duplicate_evidence', d => d.evidence.push(d.evidence[0])],
    ['orphan_chunk', d => { d.chunks[0].documentId = 'missing' }],
    ['parent_cycle', d => { d.chunks[0].parentChunkId = d.chunks[0].id }],
    ['hash_mismatch', d => { d.chunks[0].content += 'x' }],
    ['missing_source', d => { d.sources.length = 0 }],
    ['missing_registration', d => d.evidence.pop()],
    ['invalid_claim_context', d => { d.claims[0].chunkIds = ['gone'] }],
    ['missing_claim_evidence', d => { d.claims[0].evidenceIds = ['gone'] }],
    ['unsupported_claim', d => { d.claims[0].reviewStatus = 'reviewed' }],
    ['lost_boundary', d => { d.chunks[0].safetyBoundaries = [] }],
    ['document_version', d => { d.chunks[0].documentVersion = 'wrong' }],
    ['invalid_reference', d => { d.sources.find(s => s.id === 'ct-men-brows').sourceType = 'academic' }],
    ['missing_or_stale_source', d => { d.evidence[0].sourceVersion = 'wrong' }],
    ['unknown_product', d => { d.documents[0].suggestedProductIds = ['unknown'] }],
  ])('reports %s', (code, corrupt) => {
    const copy = structuredClone(data)
    corrupt(copy)
    expect(integrity.checkIntegrity(copy, { productIds: new Set(['nars-radiant-creamy', 'tarte-shape-tape']) }))
      .toContainEqual(expect.objectContaining({ level: 'ERROR', code }))
  })
})

describe('lifecycle and production consumers', () => {
  it('requires an explicit pinned review and filters expired support independently', () => {
    const entry = { ...entries[0], id: 'synthetic-doc', referenceIds: ['synthetic-a', 'synthetic-b'],
      techniques: ['合成断言。'], reviewNote: '合成测试', version: 'test.1' }
    const sources = entry.referenceIds.map(id => ({ id, publisher: '合成来源', title: id,
      url: 'https://example.test/' + id, scope: '合成范围', reviewedAt: '2026-12-01',
      sourceReviewedAt: '2026-12-02', verificationStatus: 'verified' }))
    const run = () => build({ entries: [entry], sites: sources, now: Date.parse('2026-12-18') })
    const seed = run().data
    const claim = seed.claims[0]
    const evidence = seed.evidence.map((e, i) => ({ ...e, id: 'review-' + i, evidenceType: 'excerpt',
      supportLevel: 'claim', supportedClaimIds: [claim.id], chunkIds: claim.chunkIds,
      excerpt: '合成断言。', verifiedAt: '2026-12-02', verificationStatus: 'verified',
      validUntil: i === 0 ? '2026-12-17' : null }))
    entry.supportReview = { documentHash: seed.documents[0].contentHash, evidence }
    const reviewed = run()
    expect(reviewed.manifest.integrity.errors).toBe(0)
    expect(reviewed.repository.getEvidenceByClaim(claim.id)).toEqual([evidence[1]])
    expect(reviewed.repository.getEvidenceByChunk(claim.chunkIds[0])).toEqual([evidence[1]])
    const unrelated = seed.chunks.find(c => !c.claimIds.includes(claim.id))
    entry.supportReview.evidence = [{ ...evidence[1], chunkIds: [unrelated.id] }]
    const wrong = run()
    expect(wrong.issues.some(i => i.code === 'claim_chunk_mismatch')).toBe(true)
    expect(wrong.repository.getSupportedClaim(claim.id)).toBeUndefined()
    entry.supportReview.evidence = evidence
    sources[1].lifecycleStatus = 'withdrawn'
    expect(run().repository.getSupportedClaim(claim.id)).toBeUndefined()
    expect(run().repository.getDocumentById(entry.id)).toBeUndefined()
    entry.techniques[0] = '修改后的断言。'
    expect(run().issues.some(i => i.code === 'stale_review')).toBe(true)
  })
  it('discards a response and skips model repair when its evidence expires during generation', async () => {
    const answers = require('../services/assistant/knowledge-answer.cjs')
    const plans = require('../services/makeup-plan-service.cjs')
    const stale = build({ entries: [], sites: [] })
    const spy = vi.spyOn(knowledgeStore, 'read')
    const provider = { configured: true, chat: vi.fn(async () => { spy.mockReturnValue(stale); return '{}' }) }
    try {
      const answer = await answers.answerKnowledge({ query: '男生眉毛怎么画', provider })
      expect(answer).toMatchObject({ status: 'unavailable', sources: [], knowledgeEvidence: [] })
      spy.mockReturnValue(first)
      const service = plans.createMakeupPlanService({ products: [], zhipuProvider: provider })
      const plan = await service.create(parameters.planInput('自然修饰妆容方案', {}))
      expect(provider.chat).toHaveBeenCalledTimes(2)
      expect(plan).toMatchObject({ sourceMode: 'local', knowledgeEvidence: [] })
    } finally { spy.mockRestore() }
  })
  it.each(['expired', 'withdrawn', 'draft', 'pending', 'conflict', 'archived'])('excludes %s records without deleting history', status => {
    const result = build({ sites: sites('ct-men-brows', { lifecycleStatus: status }) })
    expect(result.data.sources).toHaveLength(45)
    expect(result.repository.getRelatedSources(brow).map(s => s.id)).toEqual(['aad-makeup-acne'])
    expect(result.repository.getEvidenceById(reg)).toBeUndefined()
    const withdrawn = build({ entries: edit(brow, { lifecycleStatus: status }) })
    expect(withdrawn.repository.getDocumentById(brow)).toBeUndefined()
    expect(withdrawn.repository.getChunkById(brow + ':techniques:0')).toBeUndefined()
    expect(withdrawn.repository.getEvidenceById(reg)).toBeUndefined()
    expect(withdrawn.data.documents).toHaveLength(35)
  })
  it('expires a single edge on the next read and never reuses an earlier snapshot on rebuild failure', () => {
    let now = Date.parse('2026-12-18'), broken = false
    const restricted = edit(brow, { referenceRestrictions: { 'ct-men-brows': { validUntil: '2026-12-19' } } })
    const store = builder.createKnowledgeStore(options => {
      if (broken) throw Error('private')
      return build({ ...options, entries: restricted })
    }, () => now)
    const before = store.read()
    expect(store.read()).toBe(before)
    expect(before.repository.getEvidenceById(reg)).toBeTruthy()
    now = Date.parse('2026-12-19')
    expect(store.read().repository.getEvidenceById(reg)).toBeUndefined()
    expect(store.read().manifest.indexVersion).not.toBe(before.manifest.indexVersion)
    expect(store.read().repository.getRelatedSources(brow)).toHaveLength(1)
    broken = true
    expect(store.rebuild().manifest.result).toBe('failed')
    expect(store.read().repository.knowledgeEntries).toEqual([])
    broken = false
    expect(store.rebuild().repository.getEvidenceById(reg)).toBeUndefined()
  })
  it('quarantines invalid units and same-version changes', () => {
    for (const changes of [{ safetyBoundaries: [] }, { version: '' }, { referenceIds: ['missing'] },
      { techniques: ['合成变更'] }, { referenceRestrictions: { 'ct-men-brows': { validUntil: 'invalid' } } }]) {
      const result = build({ entries: edit(brow, changes), previous: data })
      expect(result.manifest.result).toBe('degraded')
      expect(result.repository.knowledgeEntries).toHaveLength(34)
      expect(result.repository.getDocumentById(brow)).toBeUndefined()
    }
    const prior = build({ entries: edit(brow, { lifecycleStatus: 'withdrawn' }) })
    expect(build({ previous: prior.data }).issues.some(i => i.code === 'illegal_reactivation')).toBe(true)
  })
  it('distinguishes match, inclusion, citation and support even for K022 and zero budget', () => {
    for (const [query, options, status] of [['粉底怎么涂', {}, 'usable'], ['粉底怎么涂；磁性眼影原理是什么', {}, 'partial'],
      ['粉底怎么涂', { maxChars: 0 }, 'budget_exceeded'], ['火车', {}, 'no_match'], ['粉底怎么涂', { maxChars: NaN }, 'failed']]) {
      const r = knowledge.searchKnowledge(query, 'beauty_knowledge', options)
      expect(contracts.retrieval.parse(r).status).toBe(status)
      expect(r.ranking.map(x => x.documentId)).toEqual(r.matchedIds)
      expect(r.supportedClaimIds).toEqual([])
      if (status === 'budget_exceeded') {
        expect(r.matchedChunkIds.length).toBeGreaterThan(0)
        expect(r.selectedChunkIds).toEqual([])
        expect(r.evidenceIds).toEqual([])
      }
    }
    const r = knowledge.searchKnowledge('化妆品功效宣称能当疗效吗')
    expect(r.evidenceIds.length).toBeGreaterThan(0)
    const answer = contracts.mapAnswer({ answerStatus: 'answered', sourceMode: 'local', limitations: [], missingInformation: [],
      sections: [{ text: '合成答复', documentIds: [], chunkIds: [], claimIds: [], evidenceIds: [], productIds: [], sourceIds: [] }] })
    expect(answer.sourceIds).toEqual([])
    expect(answer.claimIds).toEqual([])
  })
  it('uses the live repository in Fastify chat, lesson and workbench with no provider', async () => {
    const config = configModule.loadConfig({ NODE_ENV: 'test', ZHIPU_API_KEY: '' })
    const app = await appModule.buildApp({ config, logger: false, providers: { zhipu: { configured: false }, weather: { configured: false } } })
    const post = async (url, payload) => {
      const response = await app.inject({ method: 'POST', url, payload })
      expect(response.statusCode).toBe(200)
      expect(response.body).not.toMatch(/workbookPath|docs\/|sourceLocator|referenceRestrictions/)
      return response.json()
    }
    const ask = query => post('/api/assistant', { query })
    const input = parameters.planInput('自然修饰妆容方案', {}, { routePreference: 'natural_refinement' })
    const changed = build({ sites: sites('ct-men-brows', { lifecycleStatus: 'withdrawn' }),
      entries: edit('foundation-application-basics', { lifecycleStatus: 'withdrawn' }) })
    const spy = vi.spyOn(knowledgeStore, 'read')
    try {
      const before = await ask('男生眉毛怎么画')
      expect(before.sources).toHaveLength(2)
      const optional = await post('/api/makeup-plans', { ...input, makeupRequest: { ...input.makeupRequest, style: '男生自然' } })
      expect(optional.plan.steps).toHaveLength(8)
      expect(optional.plan.steps.at(-1)).toMatchObject({ id: 'contour', primaryProductId: null })
      expect((await post('/api/makeup-plans', input)).plan.knowledgeEvidence.some(e => e.id === 'foundation-application-basics')).toBe(true)
      spy.mockReturnValue(changed)
      expect((await ask('男生眉毛怎么画')).sources).toHaveLength(1)
      expect((await post('/api/makeup-plans', input)).plan.knowledgeEvidence.some(e => e.id === 'foundation-application-basics')).toBe(false)
      expect(planKnowledge.selectPlanKnowledge({}, { style: '自然' }).some(s => s.entry.id === 'foundation-application-basics')).toBe(false)
      spy.mockReturnValue(build({ entries: [], sites: [] }))
      expect(knowledge.searchKnowledge('粉底怎么涂').status).toBe('failed')
      expect(beginner.beginnerAnswer({ goal: 'goal-brow' }).status).toBe('unavailable')
      expect((await ask('橘朵 精塑自动眉笔有其他SKU的购买链接吗')).sources).toEqual([])
      expect((await ask('油皮推荐粉底液')).intent).toBe('catalog_recommendation')
    } finally { spy.mockRestore(); await app.close() }
  })
})
