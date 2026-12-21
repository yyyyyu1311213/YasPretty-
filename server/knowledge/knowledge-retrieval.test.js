import { describe, expect, it, vi } from 'vitest'
import knowledge from './beauty-knowledge.cjs'
import aliases from './knowledge-aliases.cjs'
import queryModule from './knowledge-query.cjs'
import answers from '../services/assistant/knowledge-answer.cjs'
import serviceModule from '../services/assistant-service.cjs'
import router from '../services/assistant/intent-router.cjs'
import { normalizeTaskState } from '../../src/features/assistant/task-state.js'
import { retrievalScenarios } from '../../tests/baseline/xiaoy-retrieval-scenarios.mjs'

const provider = () => ({ configured: true, modelName: 'synthetic', chat: vi.fn(async () => '{}'), search: vi.fn(async () => []) })
const task = (patch = {}) => normalizeTaskState({ schemaVersion: 1, taskId: 'synthetic-task', revision: 2,
  status: 'active', subject: 'self', goal: { intent: 'beauty_knowledge', category: '粉底' },
  conditions: { category: '粉底', excludedBrands: ['合成品牌'] }, conditionMeta: {}, ...patch })

describe('phase 3 retrieval relevance and evidence boundaries (0069-D06/D07)', () => {
  it('repairs held-out H06 action wording without allowing unrelated painting or refused brows', () => {
    const hit = knowledge.searchKnowledge('眉毛先别说了，我只想学怎么铺底妆', 'beauty_knowledge')
    expect(hit.entries.map(e => e.id)).toContain('foundation-application-basics')
    expect(hit.entries.map(e => e.id)).not.toContain('mens-natural-brows')
    expect(knowledge.searchKnowledge('油画画布怎么铺底', 'beauty_knowledge').entries).toEqual([])
  })
  it.each(retrievalScenarios.filter((s) => !s.heldout && !s.budgetExpected))('$id $query', (sample) => {
    const result = knowledge.searchKnowledge(sample.query, 'beauty_knowledge')
    const ids = result.entries.map((e) => e.id)
    expect(ids).toEqual(expect.arrayContaining(sample.expectedIds))
    if (!sample.expectedIds.length) expect(ids).toEqual([])
    for (const id of sample.forbiddenIds) expect(ids).not.toContain(id)
  })

  it('keeps all existing id/version/source references and independent alias samples valid', () => {
    const ids = new Set(knowledge.knowledgeEntries.map((entry) => entry.id))
    expect(ids.size).toBe(knowledge.knowledgeEntries.length)
    for (const alias of aliases.knowledgeAliases) {
      expect(ids.has(alias.knowledgeId)).toBe(true)
      expect(alias.version).toBe(aliases.aliasVersion)
      expect(alias.topic && alias.conditions && alias.exclude).toBeTruthy()
      expect(alias.patterns.length).toBeGreaterThan(1)
      for (const id of alias.sampleIds) expect(retrievalScenarios.some((s) => s.id === id && !s.heldout)).toBe(true)
    }
    for (const entry of knowledge.knowledgeEntries) {
      expect(entry.referenceIds.every((id) => knowledge.referenceSites.some((s) => s.id === id))).toBe(true)
    }
  })

  it.each([0, 10])('reports budget_exceeded rather than no_match at %s characters', async (maxChars) => {
    const p = provider()
    const budget = { knowledgeChars: maxChars, knowledgeEntries: 6 }
    const result = knowledge.searchKnowledge('粉底怎么涂', 'beauty_knowledge', { maxChars })
    expect(result.status).toBe('budget_exceeded')
    expect(result.matchedIds).toContain('foundation-application-basics')
    expect(result.entries).toEqual([])
    const answer = await answers.answerKnowledge({ query: '粉底怎么涂', intent: 'beauty_knowledge', provider: p, budget })
    expect(answer).toMatchObject({ status: 'unavailable', retrievalStatus: 'budget_exceeded', sources: [], knowledgeEvidence: [] })
    expect(answer.answer).toContain('问题范围太大')
    expect(p.chat).not.toHaveBeenCalled()
    expect(budget.knowledgeChars).toBe(maxChars)
  })

  it('records missing subquestions and budget gaps independently and schedules coverage first', async () => {
    const partial = knowledge.searchKnowledge('粉底怎么涂；磁性眼影原理是什么', 'beauty_knowledge')
    expect(partial.status).toBe('partial')
    expect(partial.coverage.map((item) => item.status)).toEqual(['covered', 'no_match'])
    const budgeted = knowledge.searchKnowledge('眉毛怎么画自然和修容步骤', 'beauty_knowledge', { maxChars: 700 })
    expect(budgeted.status).toBe('partial')
    expect(budgeted.coverage.map((item) => item.status)).toEqual(['covered', 'budget_exceeded'])
    const answer = await answers.answerKnowledge({ query: '粉底怎么涂；磁性眼影原理是什么', provider: { configured: false } })
    expect(answer.status).toBe('partial')
    expect(answer.missing.join('')).toContain('磁性眼影原理是什么')
    expect(answer.answer).toContain('还有一部分信息我没法确认')
    expect(answer.knowledgeIds).toEqual(['foundation-application-basics'])
  })

  it.each(['胡子上粘着粉底，怎么弄', '粉底堆成一块一块，如何改善', '眉毛中间有空隙，这样可以修饰吗'])('does not invent a missing subquestion for same-turn ellipsis: %s', (query) => {
    const result = knowledge.searchKnowledge(query)
    expect(result.status).toBe('usable')
    expect(result.coverage).toHaveLength(1)
    expect(result.coverage[0].status).toBe('covered')
  })

  it('keeps failure separate from absence and does not call a model to repair retrieval', async () => {
    const result = knowledge.searchKnowledge({ toString() { throw new Error('synthetic-private-error') } })
    expect(result.status).toBe('failed')
    const p = provider()
    const answer = await answers.answerKnowledge({ query: '粉底怎么涂', provider: p, budget: { knowledgeChars: NaN, knowledgeEntries: 6 } })
    expect(answer.retrievalStatus).toBe('failed')
    expect(answer.answer).toContain('没能把相关内容整理出来')
    expect(answer.answer).not.toContain('synthetic-private-error')
    expect(p.chat).not.toHaveBeenCalled()
  })

  it('fills an elliptical current task only and ignores unrelated history, stale states and product exclusions', async () => {
    const state = task()
    const result = knowledge.searchKnowledge('怎么涂', 'beauty_knowledge', { taskState: state })
    expect(result.analysis.contextUsed).toBe(true)
    expect(result.matchedIds).toContain('foundation-application-basics')
    for (const status of ['paused', 'completed']) {
      expect(knowledge.searchKnowledge('怎么涂', '', { taskState: task({ status }) }).status).toBe('no_match')
    }
    expect(knowledge.searchKnowledge('换个问题，怎么涂', '', { taskState: state }).status).toBe('no_match')
    expect(knowledge.searchKnowledge('怎么涂', '', { taskState: task({ goal: { intent: 'external_question', category: '粉底' } }) }).status).toBe('no_match')
    const explicit = knowledge.searchKnowledge('眉毛怎么画', '', { taskState: state })
    expect(explicit.analysis.contextUsed).toBe(false)
    expect(explicit.matchedIds).not.toContain('foundation-application-basics')
    const api = serviceModule.createAssistantService({ products: [], zhipuProvider: { configured: false } })
    const response = await api.answer({ query: '怎么涂', taskState: state,
      messages: [{ role: 'user', content: '不要讲眉毛' }, { role: 'assistant', content: '旧话题' }] })
    expect(response.knowledgeEvidence.map((e) => e.id)).toContain('foundation-application-basics')
    const switched = await api.answer({ query: '眉毛怎么画', taskState: state,
      messages: [{ role: 'user', content: '不要讲眉毛' }, { role: 'assistant', content: '旧话题' }] })
    expect(switched.knowledgeEvidence.map((e) => e.id)).toContain('mens-natural-brows')
  })

  it('distinguishes discussion exclusion, rejected operation, lack of understanding and explicit explanation', () => {
    const exclusion = queryModule.analyzeKnowledgeQuery('不要讲眉毛怎么画，只问粉底怎么涂')
    expect(exclusion.excludedSubjects).toEqual(['brows'])
    expect(exclusion.questions).toHaveLength(1)
    expect(queryModule.analyzeKnowledgeQuery('我不懂眉毛怎么画').excludedSubjects).toEqual([])
    const explanation = knowledge.searchKnowledge('我不想画眉毛，但想知道眉形为什么会显凶')
    expect(explanation.status).toBe('usable')
    expect(explanation.entries.map((e) => e.id)).not.toContain('mens-natural-brows')
    expect(explanation.entries.map((e) => e.id)).toContain('eyebrow-social-impression-boundary')
    for (const text of ['不要讲眉毛和修容步骤，只问粉底怎么涂', '不要讲眉毛只问粉底怎么涂']) {
      expect(knowledge.searchKnowledge(text).entries.map((e) => e.id)).toEqual(['foundation-application-basics'])
    }
  })

  it('does not borrow tutorial evidence for product facts or current information', () => {
    const product = { id: 'synthetic', brand: '合成', name: '测试眉笔', category: '眉妆', price: 10 }
    expect(router.intentRouter('合成测试眉笔的规格是什么', [product])).toBe('product_fact')
    expect(router.intentRouter('眉笔最新价格')).toBe('external_research')
    expect(router.intentRouter('眉毛中间有空隙')).toBe('beauty_knowledge')
    expect(router.intentRouter('眉毛生发要用什么药')).not.toBe('beauty_knowledge')
    expect(knowledge.searchKnowledge('眉毛怎么画').entries.every((e) => e.version !== 'knowledge.research.v1')).toBe(true)
  })

  it('preserves selected complete units, exact source scope and original user wording', async () => {
    const p = provider()
    const query = '眉毛中间有空隙'
    const result = await answers.answerKnowledge({ query, intent: 'beauty_knowledge', provider: p })
    expect(p.chat).toHaveBeenCalledOnce()
    expect(p.chat.mock.calls[0][0].at(-1).content).toBe(query)
    expect(result.knowledgeIds).toEqual(['mens-natural-brows'])
    expect(result.knowledgeEvidence).toEqual(knowledge.knowledgeEvidence(knowledge.knowledgeEntries.filter((e) => result.knowledgeIds.includes(e.id))))
    expect(result.sources).toEqual(knowledge.knowledgeSources(knowledge.knowledgeEntries.filter((e) => result.knowledgeIds.includes(e.id))))
    for (const entry of result.knowledgeEvidence) {
      for (const text of [...entry.conditions, ...entry.limitations, ...entry.safetyBoundaries]) expect(result.answer).toContain(text)
    }
    expect(p.search).not.toHaveBeenCalled()
  })

  it.each(['不要讲眉毛怎么画，只问粉底怎么涂', '不要讲眉毛，只问粉底怎么涂'])('API exclusion survives decomposition: %s', async (query) => {
    const p = provider()
    const api = serviceModule.createAssistantService({ products: [], zhipuProvider: p })
    const result = await api.answer({ query, messages: [{ role: 'assistant', id: 'welcome', content: '先用一句话告诉我你想解决什么' }] })
    expect(result.knowledgeEvidence.map((e) => e.id)).toEqual(['foundation-application-basics'])
    expect(result.answer).not.toContain('梳开眉毛')
    expect(result.coverage).toHaveLength(1)
    expect(p.chat).toHaveBeenCalledOnce()
  })

  it('answers an explicit brow question at the welcome entry without route choices', async () => {
    const result = await serviceModule.createAssistantService({ products: [], zhipuProvider: { configured: false } }).answer({
      query: '眉毛怎么画自然', messages: [{ role: 'assistant', id: 'welcome', content: '先用一句话告诉我你想解决什么' }],
    })
    expect(result.guidedQuestion).toBeUndefined()
    expect(result.answer).toContain('短而轻的笔触')
    expect(result.knowledgeEvidence.map((e) => e.id)).toEqual(['mens-natural-brows'])
  })

  it('routes almond-eye makeup questions to the dedicated local knowledge entry', async () => {
    const query = '杏仁眼怎么化妆'
    expect(router.intentRouter(query, [], [{ role: 'assistant', id: 'welcome', content: '先用一句话告诉我你想解决什么' }])).toBe('beauty_knowledge')
    const response = await serviceModule.createAssistantService({ products: [], zhipuProvider: { configured: false } }).answer({ query })
    expect(response.knowledgeEvidence.map((item) => item.id)).toEqual(['face-eye-shape-makeup'])
    expect(response.answer).toContain('杏仁眼')
    expect(response.sources.length).toBeGreaterThan(0)
  })

  it('does not mix the explicitly male contour tutorial into general nose-width retrieval', () => {
    const entries = knowledge.searchKnowledge('鼻翼偏宽怎么画鼻影', 'beauty_knowledge').entries
    expect(entries.map((entry) => entry.id)).toContain('face-nose-width-makeup')
    expect(entries.map((entry) => entry.id)).not.toContain('mens-subtle-contour')
    expect(knowledge.searchKnowledge('男生鼻影怎么画', 'beauty_knowledge').entries.map((entry) => entry.id)).toContain('mens-subtle-contour')
  })

  it.each(['不画眼线也可以吗', '我不想画眼线，但想知道为什么容易晕', '磁性眼影的吸附原理是什么'])('keeps the existing natural fallback for %s', async (query) => {
    const p = provider()
    p.chat.mockResolvedValue('合成自然回答，仅验证流程。')
    const result = await serviceModule.createAssistantService({ products: [], zhipuProvider: p }).answer({ query })
    expect(result.intent).toBe('external_question')
    expect(result.answer).toBe('合成自然回答，仅验证流程。')
    expect(result.sources).toEqual([])
    expect(result.knowledgeEvidence).toEqual([])
    expect(p.chat).toHaveBeenCalledOnce()
    expect(p.chat.mock.calls[0][0].at(-1).content).toBe(query)
    expect(p.search).not.toHaveBeenCalled()
  })

  it('keeps a beauty question in knowledge when followed by unrelated small talk', async () => {
    const p = provider()
    const result = await serviceModule.createAssistantService({ products: [], zhipuProvider: p }).answer({ query: '眉毛怎么整理？有点烦，陪我聊聊' })
    expect(result.intent).toBe('beauty_knowledge')
    expect(result.knowledgeEvidence.length).toBeGreaterThan(0)
    expect(p.search).not.toHaveBeenCalled()
  })

  it('keeps safety first and compound no-match model call limits', async () => {
    const p = provider()
    const api = serviceModule.createAssistantService({ products: [], zhipuProvider: p })
    const safety = await api.answer({ query: '眉毛中间有空隙，眼周红肿刺痛怎么办' })
    expect(safety.intent).toBe('unsupported_sensitive')
    expect(p.chat).not.toHaveBeenCalled()
    const budget = await api.answer({ query: Array(6).fill('眉毛怎么画自然和修容步骤').join('；') })
    expect(p.chat.mock.calls.length).toBeLessThanOrEqual(4)
    expect(budget.coverage.some((item) => item.status !== 'answered')).toBe(true)
    expect(budget.answer).toContain('问题范围太大')
  })
})
