import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { products } from '../../src/data/products.js'

const require = createRequire(import.meta.url)
const { knowledgeStore, buildKnowledgeIndex } = require('./knowledge-index.cjs')
const { reviewedEntries, sites } = require('./catalog.cjs')
const { entries } = require('./entries/index.cjs')
const { checkIntegrity } = require('./integrity.cjs')
const { searchKnowledge } = require('./beauty-knowledge.cjs')
const { selectPlanKnowledge } = require('./plan-knowledge.cjs')
const { PLAN_STEPS } = require('../services/makeup-plan-rules.cjs')
const { createAssistantService } = require('../services/assistant-service.cjs')
const { data, repository, manifest } = knowledgeStore.read()
const search = query => searchKnowledge(query, 'beauty_knowledge')
const answer = (query, provider = { configured: false }) => createAssistantService({
  products, zhipuProvider: provider, weatherProvider: { configured: false },
}).answer({ query })

function fixture(change) {
  const entry = structuredClone(reviewedEntries.find(e => e.id === 'liner-start'))
  const refs = structuredClone(entry.referenceIds.map(id => sites.find(s => s.id === id)))
  change(entry, refs, entry.supportReview.evidence[0])
  return buildKnowledgeIndex({ entries: [entry], sites: refs })
}

describe('R.111 stage 3 controlled catalog', () => {
  it('retains stage 2 and restores the new records from the same production repository', () => {
    expect(manifest).toMatchObject({ result: 'ready', documents: 124, sources: 104, integrity: { errors: 0 } })
    expect(repository.knowledgeEntries).toEqual([...require('./beauty-entries.cjs'), ...entries])
    for (const rows of Object.values(data)) expect(new Set(rows.map(r => r.id)).size).toBe(rows.length)
    expect(new Set(data.sources.map(s => s.url)).size).toBe(data.sources.length)
    expect(new Set(entries.flatMap(e => e.techniques)).size).toBe(entries.length * 2)
    expect(new Set(entries.map(e => e.title)).size).toBe(entries.length)
    const categories = new Set(Object.values(PLAN_STEPS).flatMap(step => step.products))
    for (const e of entries) {
      const doc = repository.getDocumentById(e.id)
      expect(doc.suggestedProductIds).toEqual([])
      expect(doc.relatedStepIds.every(id => PLAN_STEPS[id])).toBe(true)
      expect(doc.categories.every(c => categories.has(c))).toBe(true)
      for (const field of ['conditions','techniques','limitations','safetyBoundaries']) {
        const parts = repository.getChunksByDocumentId(e.id).filter(c => c.sourceLocator.field === field)
        expect(parts.map(c => c.content).join('')).toBe(e[field].join(''))
        expect(e[field].length).toBeGreaterThan(0)
      }
      const refs = repository.getRelatedSources(e.id)
      expect(refs.map(r => r.id)).toEqual(e.referenceIds)
      expect(refs.every(s => s.verificationStatus === 'verified' && s.authorizationStatus === 'pending')).toBe(true)
      const id = 'claim:' + e.id + ':techniques:0'
      const [proof] = repository.getEvidenceByClaim(id)
      expect(proof.sourceVersion).toBe(repository.getSourceById(proof.sourceId).version)
      expect(proof.locator).toBeTruthy()
      expect(repository.getSupportedClaim(id).statement).toBe(e.techniques[0])
      expect(repository.getSupportedClaim('claim:' + e.id + ':techniques:1')).toBeUndefined()
      expect(e.techniques.join('')).not.toMatch(/保证不会|所有人必须|绝对安全|一定适合|永久改变|精准诊断/)
    }
    expect(repository.getSourceById('aad-brush-care').publishedAt).toBeNull()
  })
  it('keeps registration, partial scope and bounded research separate', () => {
    const raw = fixture(e => { delete e.supportReview })
    expect(raw.repository.getEvidenceByClaim('claim:liner-start:techniques:0')).toEqual([])
    expect(repository.getEvidenceByChunk('lip-edge:techniques:1')[0].supportLevel).toBe('chunk')
    const observation = repository.getSupportedClaim('claim:eye-contrast:techniques:0')
    expect(observation.claimType).toBe('research_observation')
    expect(observation.limitations.length).toBeGreaterThan(0)
    const copy = structuredClone(data)
    const claim = copy.claims.find(c => c.id === 'claim:liner-start:techniques:0')
    claim.claimType = 'research_observation'
    claim.statement += '未经复核的结论'
    expect(checkIntegrity(copy).map(i => i.code)).toEqual(expect.arrayContaining(['invalid_claim_support','claim_text_mismatch']))
  })
  it.each([
    ['document', e => { e.techniques.reverse() }],
    ['source', (_, refs) => { refs[0].title += '修订' }],
    ['missing', (_, refs) => { refs.shift() }],
    ['withdrawn', (_, refs) => { refs[0].lifecycleStatus = 'withdrawn' }],
    ['conflict', (_, refs) => { refs[0].verificationStatus = 'conflict' }],
    ['expired', (_, refs, proof) => { proof.validUntil = '2020-01-01T00:00:00.000Z' }],
    ['chunk', (e, refs, proof) => { e.supportReview.chunkHashes[proof.chunkIds[0]] = '0'.repeat(64) }],
    ['unrelated', (_, refs, proof) => { proof.sourceId = refs[1].id }],
    ['claim', (_, refs, proof) => { proof.supportedClaimIds = ['claim:liner-start:techniques:1'] }],
  ])('quarantines stale or invalid support (%s)', (_, change) => {
    const broken = fixture(change)
    expect(broken.repository.getDocumentById('liner-start')).toBeUndefined()
    expect(broken.repository.getSupportedClaim('claim:liner-start:techniques:0')).toBeUndefined()
  })
})

describe('R.111 production knowledge consumers', () => {
  it('retains both halves of the formerly partial lipstick question and preserves genuine gaps', async () => {
    const both = search('粉底怎么涂和口红怎么画')
    expect(both.status).toBe('usable')
    expect(both.selectedDocumentIds).toEqual(['foundation-application-basics', 'lip-even'])
    expect((await answer('粉底怎么涂；口红怎么涂')).knowledgeEvidence.map(e => e.id)).toEqual(both.selectedDocumentIds)
    expect(search('腮红如何画；磁性眼影原理是什么').status).toBe('partial')
    expect(search('不想画眼线和眼影').selectedDocumentIds).toEqual([])
    expect(search('不画眼线，眼妆怎么化').selectedDocumentIds).toEqual(['shadow-single'])
    expect(search('杏仁眼怎么画眼影').selectedDocumentIds[0]).toBe('face-eye-shape-makeup')
    expect(search('吃完饭口红只剩一圈').selectedDocumentIds[0]).toBe('touch-lip')
    expect(selectPlanKnowledge({ skinType: '干皮' }, { style: '自然' }).some(r => r.entry.id === 'set-dry')).toBe(true)
  })
  it('keeps instructions, limits and citations without a provider or with malformed output', async () => {
    for (const provider of [{ configured: false }, { configured: true, chat: async () => 'invalid' }]) {
      const r = await answer('只教我画眼线，不推荐商品', provider)
      expect(r.answer).toContain('短笔')
      expect(r.answer).toContain('停止使用')
      expect(r.answer).not.toContain('PRODUCT')
      expect(r.sources.map(s => s.url)).toEqual(repository.getRelatedSources('liner-start').map(s => s.url))
    }
    expect((await answer('眼睛没有刺激，眼线怎么画')).answer).toContain('短笔')
    expect((await answer('用的胶不清楚，假睫毛怎么拆')).answer).not.toContain('捏住')
  })
  it.each(['眼睛疼痛；假睫毛怎么卸','皮肤破损怎么补妆','嘴唇红肿可以涂唇釉吗','嘴唇很疼怎么涂口红',
    '根据照片诊断我的肤质','请诊断皮肤病','皮肤过敏用什么药','根据照片推断种族'])('protects %s', async query => {
    const r = await answer(query)
    expect(r.answer).toMatch(/停止|不能|暂停/)
    expect(r.answer).not.toMatch(/捏住|沿上睫毛|中央开始|推荐你买|确诊为/)
  })
})
