import { afterEach, describe, expect, it, vi } from 'vitest'
import executionModule from './execution.cjs'
import registry from './tool-registry.cjs'
import service from '../assistant-service.cjs'
import providerModule from '../../providers/zhipu-provider.cjs'
import checks from './answer-check.cjs'
import { transitionTaskState } from '../../../src/features/assistant/task-state.js'

const { createExecution, createExecutionPlan } = executionModule
const { definitions, bindProvider } = registry
const products = [
  { id: 'a', brand: '甲品牌', name: '甲款粉底', category: '粉底液', price: 100, skins: ['干皮'], finish: '自然光泽', scenes: ['通勤'], shades: [], wear: 6, coverage: '中' },
  { id: 'b', brand: '乙品牌', name: '乙款粉底', category: '粉底液', price: 500, skins: ['干皮'], finish: '哑光', scenes: [], shades: [], wear: 8, coverage: '高' },
]
const provider = (overrides = {}) => ({ configured: true, modelName: 'synthetic', chat: vi.fn(async () => '合成自然回答'), search: vi.fn(async () => []), ...overrides })
const response = (status, body) => ({ ok: status === 200, status, headers: { get: () => null }, json: async () => body })
const okChat = { choices: [{ message: { content: '完整回答' }, finish_reason: 'stop' }] }
afterEach(() => vi.useRealTimers())

describe('phase 4 execution and validation', () => {
  it.each(['可以不画眼线，直接跳过这一步就好。', '建议省略眼线。', '不建议用内眼线。'])('preserves a compliant refusal reply: %s', (answer) => {
    const result = checks.checkAnswer({ answer, answerMode: 'model', sources: [], evidence: {}, intent: 'external_question', query: '我不想画眼线', products, allowedProducts: [] })
    expect(result.repaired).toBe(false)
    expect(result.coverage.status).toBe('answered')
    expect(result.answer).toBe(answer)
  })
  it('still rejects an alternative liner suggestion after acknowledging refusal', () => {
    const result = checks.checkAnswer({ answer: '可以不画眼线，但建议用内眼线。', answerMode: 'model', sources: [], evidence: {}, intent: 'external_question', query: '我不想画眼线', products, allowedProducts: [] })
    expect(result.repaired).toBe(true)
    expect(result.coverage.status).toBe('partial')
  })
  it('repairs rejected catalog prose even when it has no product marker or brand prefix', () => {
    const result = checks.checkAnswer({ answer: '推荐乙款粉底，理由是妆效。[[PRODUCT:a]]', answerMode: 'model', sources: [], evidence: {},
      intent: 'catalog_recommendation', query: '推荐干皮粉底，预算100元', products, allowedProducts: [products[0]], conditions: { skin: '干皮', budget: 100 } })
    expect(result.repaired).toBe(true)
    expect(result.answer).not.toContain('乙款粉底')
    expect(result.coverage.productIds).toEqual(['a'])
  })
  it('keeps an explicit action refusal in the active task and checks the following model reply', async () => {
    const p = provider({ chat: vi.fn(async () => '建议画眼线，比较自然。') })
    const api = service.createAssistantService({ products, zhipuProvider: p })
    const first = await api.answer({ query: '我不想画眼线' })
    expect(first.answer).not.toContain('建议画眼线')
    const next = await api.answer({ query: '再说说适合我的建议', taskState: first.taskState })
    expect(next.answer).not.toContain('建议画眼线')
    expect(next.coverage[0].status).toBe('partial')
    expect(p.chat).toHaveBeenCalledTimes(2)
  })
  it('rejects a well-formed but unacquired source and a forged knowledge version', () => {
    const result = checks.checkAnswer({ answer: '伪造支持 [1]', answerMode: 'model', sources: [{ url: 'https://example.test', accessedAt: '2026-11-29T00:00:00Z' }],
      evidence: {}, intent: 'external_question', query: '聊聊', products, allowedProducts: [], sourceKeys: new Set() })
    expect(result.coverage.status).toBe('unavailable'); expect(result.answer).not.toContain('伪造支持')
    const scope = createExecution().scope(createExecutionPlan({ intent: 'beauty_knowledge' }))
    expect(() => scope.sync('knowledge', definitions.knowledge, { query: '粉底怎么涂', intent: 'beauty_knowledge', maxChars: 3200, maxEntries: 6 },
      () => ({ status: 'usable', entries: [{ id: 'forged', version: 'invented', techniques: [], limitations: [], referenceIds: [] }], coverage: [] }))).toThrow('受控版本')
  })
  it('rejects invented inline links and never marks an exclusion-only repair as a fully answered compound request', () => {
    const input = { answerMode: 'model', sources: [], evidence: {}, intent: 'external_question', query: '聊聊', products, allowedProducts: [] }
    expect(checks.checkAnswer({ ...input, answer: '可以参考 https://invented.example/test' }).coverage.status).toBe('unavailable')
    const repaired = checks.checkAnswer({ ...input, query: '不想画眼线，睫毛怎么办', answer: '建议用内眼线' })
    expect(repaired.coverage.status).toBe('partial'); expect(repaired.coverage.missing.length).toBeGreaterThan(0)
  })
  it.each(['malformed', 'outside-candidates'])('rejects %s plan output before advancing task state', async (kind) => {
    const { createMakeupPlanService } = await import('../makeup-plan-service.cjs')
    const realPlans = createMakeupPlanService({ products, zhipuProvider: { configured: false } })
    const create = vi.fn(async (input) => {
      if (kind === 'malformed') return { steps: [] }
      const result = await realPlans.create(input)
      result.recommendedProductIds = ['unknown']
      return result
    })
    const events = []
    const api = service.createAssistantService({ products, zhipuProvider: provider(), makeupPlanService: { create }, traceSink: (event) => events.push(event) })
    await expect(api.answer({ query: '我是干皮，预算200元，给我完整妆容方案' })).rejects.toMatchObject({ code: 'TOOL_OUTPUT_INVALID' })
    expect(create).toHaveBeenCalledOnce(); expect(events.some((event) => event.operation === 'result')).toBe(false)
  })
  it('preserves finish metadata compatibly and forwards native cancellation', async () => {
    const fetchImpl = vi.fn(async () => response(200, okChat))
    const p = providerModule.createZhipuProvider({ apiKey: 'synthetic', model: 'test', timeoutMs: 1000, fetchImpl })
    expect(await p.chat([{ role: 'user', content: 'q' }])).toBe('完整回答')
    expect(await p.chat([{ role: 'user', content: 'q' }], { includeMetadata: true })).toEqual({ text: '完整回答', finishReason: 'stop' })
    const controller = new AbortController()
    let received, started
    const ready = new Promise((resolve) => { started = resolve })
    fetchImpl.mockImplementationOnce((url, options) => new Promise((resolve, reject) => {
      received = options.signal; started(); received.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
    }))
    const request = p.chat([{ role: 'user', content: 'q' }], { signal: controller.signal }).catch((error) => error)
    await ready; controller.abort()
    expect(await request).toMatchObject({ code: 'EXECUTION_CANCELLED' }); expect(received.aborted).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(3)
  })
  it('executes the compiled steps before accepting a result; ordinary chat adds no classifier or self-check', async () => {
    const events = [], p = provider()
    const result = await service.createAssistantService({ products, zhipuProvider: p, traceSink: (e) => events.push(e) }).answer({ query: '磁性眼影的吸附原理是什么' })
    expect(result.answer).toBe('合成自然回答')
    expect(p.chat).toHaveBeenCalledOnce(); expect(p.search).not.toHaveBeenCalled()
    expect(events[0]).toMatchObject({ operation: 'plan', path: 'knowledge-or-direct', steps: ['knowledge', 'model', 'lesson'] })
    expect(events.filter((e) => e.operation === 'tool').map((e) => e.tool)).toEqual(['knowledge', 'model'])
    expect(events.at(-2).operation).toBe('result')
    expect(result.traceId).toMatch(/^trace-/)
  })
  it('blocks unplanned capabilities and invalid inputs before invoking code', async () => {
    const runtime = createExecution(), plan = createExecutionPlan({ intent: 'greeting_help' }), invoke = vi.fn()
    await expect(runtime.scope(plan).run('search', definitions.search, 'q', invoke)).rejects.toMatchObject({ code: 'UNPLANNED_TOOL' })
    const scope = runtime.scope(createExecutionPlan({ intent: 'external_research', online: true }))
    await expect(scope.run('search', definitions.search, '', invoke)).rejects.toMatchObject({ code: 'TOOL_INPUT_INVALID' })
    expect(invoke).not.toHaveBeenCalled()
  })
  it('enforces dependency ordering and validates malformed tool outputs', async () => {
    const scope = createExecution().scope(createExecutionPlan({ intent: 'external_research', online: true }))
    await expect(scope.run('model', definitions.model, [{ role: 'user', content: 'q' }], async () => 'answer')).rejects.toMatchObject({ code: 'UNPLANNED_TOOL' })
    await expect(scope.run('search', definitions.search, 'q', async () => [{ url: 'https://example.test' }])).rejects.toMatchObject({ code: 'TOOL_OUTPUT_INVALID' })
  })
  it('counts physical provider retries in one budget without adding wrapper retries', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(response(503, {})).mockResolvedValueOnce(response(200, { search_result: [{ title: '资料', link: 'https://example.test', content: '摘录' }] }))
    const p = providerModule.createZhipuProvider({ apiKey: 'synthetic', model: 'test', timeoutMs: 1000, fetchImpl, waitImpl: async () => {} })
    const events = [], runtime = createExecution({ sink: (e) => events.push(e) })
    const scope = runtime.scope(createExecutionPlan({ intent: 'external_research', online: true }))
    const onSearchAttempt = vi.fn()
    await bindProvider(scope, p, { onSearchAttempt }).search('合成查询')
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    expect(onSearchAttempt).toHaveBeenCalledTimes(2)
    expect(runtime.counts).toMatchObject({ search: 2, total: 2 })
    expect(events.find((e) => e.operation === 'tool')).toMatchObject({ tool: 'search', attempts: 2 })
  })
  it('never retries parameter errors and stops physical calls at the total budget', async () => {
    const fetchImpl = vi.fn(async () => response(503, {}))
    const p = providerModule.createZhipuProvider({ apiKey: 'synthetic', model: 'test', timeoutMs: 1000, fetchImpl, waitImpl: async () => {} })
    const runtime = createExecution({ limits: { total: 1 } })
    const scope = runtime.scope(createExecutionPlan({ intent: 'external_research', online: true }))
    await expect(bindProvider(scope, p).search('查询')).rejects.toMatchObject({ code: 'EXECUTION_BUDGET_EXCEEDED' })
    await expect(bindProvider(scope, p).search('查询')).rejects.toMatchObject({ code: 'EXECUTION_BUDGET_EXCEEDED' })
    expect(fetchImpl).toHaveBeenCalledOnce()
    fetchImpl.mockReset().mockResolvedValue(response(400, {}))
    const scope2 = createExecution().scope(createExecutionPlan({ intent: 'external_research', online: true }))
    await expect(bindProvider(scope2, p).search('查询')).rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' })
    expect(fetchImpl).toHaveBeenCalledOnce()
  })
  it.each(['timeout', 'cancel'])('discards late uncancellable results after %s and never accepts a task update', async (mode) => {
    vi.useFakeTimers()
    let release, receivedSignal, started
    const ready = new Promise((resolve) => { started = resolve })
    const events = [], controller = new AbortController()
    const p = provider({ chat: vi.fn((_, options) => { receivedSignal = options.signal; started(); return new Promise((resolve) => { release = resolve }) }) })
    const api = service.createAssistantService({ products, zhipuProvider: p, traceSink: (e) => events.push(e), executionOptions: { timeoutMs: 50 } })
    const promise = api.answer({ query: '聊聊我的化妆习惯' }, { signal: controller.signal })
    const outcome = promise.catch((error) => error)
    await ready
    if (mode === 'cancel') controller.abort(); else await vi.advanceTimersByTimeAsync(60)
    expect(await outcome).toMatchObject({ code: mode === 'cancel' ? 'EXECUTION_CANCELLED' : 'EXECUTION_TIMEOUT' })
    expect(receivedSignal.aborted).toBe(true)
    const count = events.length
    release('迟到的成功 [[PRODUCT:a]]')
    await Promise.resolve(); await Promise.resolve()
    expect(events).toHaveLength(count)
    expect(events.some((e) => e.operation === 'result')).toBe(false)
  })
  it('cancels the existing nested plan model call when the parent plan times out', async () => {
    vi.useFakeTimers()
    let started, received, release
    const ready = new Promise((resolve) => { started = resolve })
    const p = provider({ chat: vi.fn((_, options) => { received = options.signal; started(); return new Promise((resolve) => { release = resolve }) }) })
    const runtime = createExecution(), scope = runtime.scope(createExecutionPlan({ intent: 'makeup_plan' }))
    const outcome = scope.run('plan', definitions.plan, { userProfile: {}, makeupRequest: {} }, async () => {
      await bindProvider(scope, p).chat([{ role: 'user', content: 'q' }])
      return {}
    }, { timeoutMs: 20 }).catch((error) => error)
    await ready; await vi.advanceTimersByTimeAsync(21)
    expect(await outcome).toMatchObject({ code: 'EXECUTION_TIMEOUT' }); expect(received.aborted).toBe(true)
    release('late'); await Promise.resolve()
    await expect(bindProvider(scope, p).chat([{ role: 'user', content: 'q' }])).rejects.toMatchObject({ code: 'UNPLANNED_TOOL' })
    expect(p.chat).toHaveBeenCalledOnce()
  })
  it('keeps knowledge no-match distinct from exhausted evidence budgets', async () => {
    const p = provider(), api = service.createAssistantService({ products, zhipuProvider: p })
    const ordinary = await api.answer({ query: '磁性眼影的原理是什么' })
    expect(ordinary.intent).toBe('external_question'); expect(p.chat).toHaveBeenCalledOnce()
    const runtime = createExecution(), scope = runtime.scope(createExecutionPlan({ intent: 'beauty_knowledge' }))
    scope.sync('knowledge', definitions.knowledge, { query: '粉底怎么涂', intent: 'beauty_knowledge', maxChars: 0, maxEntries: 0 },
      () => ({ status: 'budget_exceeded', entries: [], coverage: [{ question: '粉底怎么涂', status: 'budget_exceeded' }] }))
    await expect(bindProvider(scope, p).chat([{ role: 'user', content: 'q' }])).rejects.toMatchObject({ code: 'EXECUTION_BUDGET_EXCEEDED' })
    expect(p.chat).toHaveBeenCalledOnce()
  })
  it('does not label failed retrieval as budget exhaustion or retry into free generation', async () => {
    const p = provider(), scope = createExecution().scope(createExecutionPlan({ intent: 'beauty_knowledge' }))
    scope.sync('knowledge', definitions.knowledge, { query: '粉底怎么涂', intent: 'beauty_knowledge', maxChars: 3200, maxEntries: 6 },
      () => ({ status: 'failed', entries: [], coverage: [] }))
    await expect(bindProvider(scope, p).chat([{ role: 'user', content: 'q' }])).rejects.toMatchObject({ code: 'KNOWLEDGE_RETRIEVAL_FAILED' })
    expect(p.chat).not.toHaveBeenCalled()
  })
  it('retains successful compound parts and reports unavailable live facts separately', async () => {
    const p = provider({ chat: vi.fn(async () => '{}'), search: vi.fn(async () => { throw new Error('synthetic live failure') }) })
    const result = await service.createAssistantService({ products, zhipuProvider: p }).answer({ query: '粉底怎么涂；今天有哪些彩妆新品' })
    expect(result.coverage.map((c) => c.status)).toEqual(['answered', 'unavailable'])
    expect(result.answer).toContain('少量'); expect(result.answer).not.toContain('synthetic live failure')
    expect(result.sources.every((s) => s.kind === 'knowledge')).toBe(true)
  })
  it('keeps compound execution metadata and never falls back to chat after live-search failure', async () => {
    const p = provider({
      chat: vi.fn(async () => '不应以旧知识回答'),
      search: vi.fn(async () => { throw Object.assign(new Error('synthetic search failure'), { code: 'SEARCH_UNAVAILABLE' }) }),
    })
    const result = await service.createAssistantService({ products, zhipuProvider: p }).answer({
      query: '合成品牌星光气垫最近改版了吗；它的配方有变化吗',
    })
    expect(p.search).toHaveBeenCalledTimes(2)
    expect(p.chat).not.toHaveBeenCalled()
    expect(result.answerMode).toBe('search')
    expect(result.usedWebSearch).toBe(true)
    expect(result.coverage).toHaveLength(2)
    expect(result.coverage.every((item) => item.answerMode === 'search' && item.usedWebSearch === true)).toBe(true)
    expect(result.coverage.every((item) => item.retrievalStatus === 'search_failed' && item.sources.length === 0)).toBe(true)
  })
  it('reports an unconfigured compound search without claiming a search attempt', async () => {
    const p = provider({ configured: false })
    const result = await service.createAssistantService({ products, zhipuProvider: p }).answer({
      query: '合成品牌星光气垫最近改版了吗；它的配方有变化吗',
    })
    expect(p.search).not.toHaveBeenCalled()
    expect(p.chat).not.toHaveBeenCalled()
    expect(result.usedWebSearch).toBe(false)
    expect(result.coverage).toHaveLength(2)
    expect(result.coverage.every((item) => item.status === 'unavailable'
      && item.answerMode === 'clarification'
      && item.usedWebSearch === false
      && item.retrievalStatus === 'not_configured')).toBe(true)
  })
  it('reports exhausted search budget without claiming a search attempt', async () => {
    const p = provider()
    const result = await service.createAssistantService({ products, zhipuProvider: p,
      executionOptions: { limits: { search: 0 } } }).answer({
      query: '合成品牌星光气垫最近改版了吗；它的配方有变化吗',
    })
    expect(p.search).not.toHaveBeenCalled()
    expect(p.chat).not.toHaveBeenCalled()
    expect(result.answerMode).toBe('clarification')
    expect(result.usedWebSearch).toBe(false)
    expect(result.coverage).toHaveLength(2)
    expect(result.coverage.every((item) => item.status === 'unavailable'
      && item.answerMode === 'clarification'
      && item.usedWebSearch === false
      && item.retrievalStatus === 'budget_exceeded')).toBe(true)
  })
  it('limits all compound model attempts to four and preserves explicit gaps', async () => {
    const p = provider()
    const result = await service.createAssistantService({ products, zhipuProvider: p }).answer({ query: Array(6).fill('磁性眼影的吸附原理是什么').join('；') })
    expect(p.chat).toHaveBeenCalledTimes(4)
    expect(result.coverage.slice(4).every((c) => c.status === 'unavailable')).toBe(true)
  })
  it.each(['length', 'content_filter'])('rejects upstream finishReason=%s and rebuilds catalog from controlled candidates', async (finishReason) => {
    const p = provider({ chat: vi.fn(async () => ({ text: '未完成推荐 [[PRODUCT:b]]', finishReason })) })
    const result = await service.createAssistantService({ products, zhipuProvider: p }).answer({ query: '我是干皮，推荐预算200元的粉底液' })
    expect(result.answerMode).toBe('local'); expect(result.answer).not.toContain('未完成推荐')
    expect(result.coverage[0].productIds).toEqual(['a'])
    expect(result.taskState.focusProducts).toEqual(['a'])
  })
  it('does not guess completeness from punctuation or require a citation on ordinary chat', async () => {
    const p = provider({ chat: vi.fn(async () => ({ text: '可以这样考虑', finishReason: 'stop' })) })
    const result = await service.createAssistantService({ products, zhipuProvider: p }).answer({ query: '聊聊我的化妆习惯' })
    expect(result.answer).toBe('可以这样考虑'); expect(result.coverage[0].status).toBe('answered')
    expect(result.sources).toEqual([])
  })
  it.each(['[[PRODUCT:unknown]]', '甲品牌 甲款粉底 [99]', '乙品牌 乙款粉底 [[PRODUCT:a]]'])('rebuilds the whole inconsistent recommendation: %s', (bad) => {
    const checked = checks.checkAnswer({ answer: bad, answerMode: 'model', sources: [], evidence: {}, intent: 'catalog_recommendation', query: '预算200元，不要乙品牌',
      products, allowedProducts: [products[0]], conditions: { budget: 200, excludedBrands: ['乙品牌'] } })
    expect(checked.repaired).toBe(true); expect(checked.coverage.productIds).toEqual(['a'])
    expect(checked.answer).not.toContain('乙款'); expect(checked.answer).not.toContain('unknown'); expect(checked.answer).not.toContain('[99]')
    expect(checked.coverage.status).toBe('answered')
  })
  it('rejects invalid citations in ordinary text without deleting content to fake success', async () => {
    const result = await service.createAssistantService({ products, zhipuProvider: provider({ chat: vi.fn(async () => '错误结论 [99]') }) }).answer({ query: '聊聊我的化妆习惯' })
    expect(result.answer).not.toContain('错误结论'); expect(result.answer.length).toBeGreaterThan(10)
    expect(result.coverage[0].status).toBe('unavailable')
  })
  it('does not turn unavailable results into completed guided progress or replace focus', () => {
    const original = transitionTaskState(null, { query: '推荐粉底', response: { intent: 'catalog_recommendation', coverage: [{ status: 'answered', productIds: ['a'] }] }, validProductIds: ['a', 'b'] })
    const failed = transitionTaskState(original, { query: '预算改成200元', response: { intent: 'catalog_recommendation', coverage: [{ status: 'unavailable', productIds: ['b'] }],
      beginnerContext: { lastStep: 'done' } }, validProductIds: ['a', 'b'] })
    expect(failed.focusProducts).toEqual(['a']); expect(failed.progress).toEqual(original.progress)
    expect(failed.conditions.budget).toBe(200)
  })
  it('never logs synthetic sensitive inputs, upstream errors, URLs or client task IDs', async () => {
    const secret = 'SYNTHETIC_PRIVATE_SENTINEL', events = []
    const taskState = transitionTaskState(null, { query: '', validProductIds: [] })
    taskState.taskId = secret
    const api = service.createAssistantService({ products, traceSink: (e) => events.push(e), zhipuProvider: provider({ chat: vi.fn(async () => { throw new Error(secret) }) }) })
    await expect(api.answer({ query: `磁性眼影的吸附原理是什么 ${secret}`, taskState, profile: { city: secret }, messages: [{ role: 'user', content: secret }] })).rejects.toThrow()
    expect(JSON.stringify(events)).not.toContain(secret)
    expect(JSON.stringify(events)).not.toContain('https:')
    expect(events[0].taskRef).toMatch(/^[a-f0-9]{16}$/)
  })
  it.each(['throw', 'reject'])('keeps answering when the trace sink fails by %s', async (mode) => {
    const api = service.createAssistantService({ products, zhipuProvider: provider(), traceSink: () => {
      if (mode === 'reject') return Promise.reject(new Error('disk unavailable'))
      throw new Error('disk unavailable')
    } })
    expect((await api.answer({ query: '聊聊我的化妆习惯' })).answer).toBe('合成自然回答')
  })
})
