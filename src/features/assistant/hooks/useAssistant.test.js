import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { products } from '../../../data/products'
import { requestAssistant, requestMakeupPlan } from '../assistantApi'
import { useAssistant } from './useAssistant'

// Exercise state/effect boundaries with real storage and domain functions.
// This harness does not replace the real React DOM and browser interaction suite.
const lifecycle = vi.hoisted(() => ({ states: [], deps: [], effects: [], cursor: 0, dirty: false }))
vi.mock('react', async (importOriginal) => ({
  ...await importOriginal(),
  useState(initial) {
    const index = lifecycle.cursor++
    if (!(index in lifecycle.states)) lifecycle.states[index] = typeof initial === 'function' ? initial() : initial
    return [lifecycle.states[index], (value) => {
      const next = typeof value === 'function' ? value(lifecycle.states[index]) : value
      if (!Object.is(next, lifecycle.states[index])) lifecycle.dirty = true
      lifecycle.states[index] = next
    }]
  },
  useRef(initial) {
    const index = lifecycle.cursor++
    if (!(index in lifecycle.states)) lifecycle.states[index] = { current: initial }
    return lifecycle.states[index]
  },
  useMemo(create) {
    lifecycle.cursor++
    return create()
  },
  useEffect(effect, deps) {
    const index = lifecycle.cursor++
    const previous = lifecycle.deps[index]
    if (!previous || deps.some((value, i) => !Object.is(value, previous[i]))) lifecycle.effects.push(effect)
    lifecycle.deps[index] = deps
  },
}))
vi.mock('../assistantApi', () => ({ requestAssistant: vi.fn(), requestMakeupPlan: vi.fn() }))

function mount() {
  Object.assign(lifecycle, { states: [], deps: [], effects: [], cursor: 0, dirty: false })
}

let hookOptions = {}
function render(options = hookOptions) {
  hookOptions = options
  for (let count = 0; count < 10; count++) {
    Object.assign(lifecycle, { cursor: 0, effects: [], dirty: false })
    const value = useAssistant(options)
    lifecycle.effects.forEach((effect) => effect())
    if (!lifecycle.dirty) return value
  }
  throw new Error('Unexpected render loop')
}

function deferred() {
  let resolve
  let reject
  const promise = new Promise((complete, fail) => { resolve = complete; reject = fail })
  return { promise, resolve, reject }
}

const source = (kind) => ({ kind, title: '合成来源', url: 'https://example.test/source', publisher: '测试', accessedAt: '2026-11-17T00:00:00.000Z' })
const answer = (overrides = {}) => ({ text: '合成回答', productIds: [], sources: [], answerMode: 'model', model: 'synthetic-model', ...overrides })
const latest = () => render().messages.at(-1)
let values
const saved = (key) => JSON.parse(values.get(`yaspretty-xiaoy-${key}-v1`)).value

beforeEach(() => {
  hookOptions = {}
  mount()
  values = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  })
  vi.mocked(requestAssistant).mockReset()
  vi.mocked(requestMakeupPlan).mockReset()
})
afterEach(() => vi.unstubAllGlobals())

describe('小Y状态与发送流程', () => {
  it.each(['success', 'failure'])('old %s and finally cannot clear a newer request after reset', async (kind) => {
    const old = deferred(), current = deferred()
    vi.mocked(requestAssistant).mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise)
    const oldSend = render().sendMessage('旧的合成请求')
    render().resetConversation(); render()
    const newSend = render().sendMessage('新的合成请求')
    await render().sendMessage('重复点击不得发送')
    expect(requestAssistant).toHaveBeenCalledTimes(2)
    if (kind === 'success') old.resolve(answer({ text: '旧成功不得出现' }))
    else old.reject(new Error('旧失败不得出现'))
    await oldSend
    expect(render().busy).toBe(true)
    expect(render().messages.map(m => m.content).join('')).not.toMatch(/旧成功|旧失败/)
    current.resolve(answer({ text: '新结果' })); await newSend
    expect(render().busy).toBe(false)
    expect(latest().content).toBe('新结果')
    expect(saved('messages').at(-1).content).toBe('新结果')
  })
  it.each([true, false])('persists and restores trace IDs through createMessage for success=%s', async (success) => {
    const traceId = 'trace-12345678-1234-1234-1234-123456789abc', requestId = 'req-test'
    if (success) vi.mocked(requestAssistant).mockResolvedValueOnce(answer({ traceId, requestId }))
    else vi.mocked(requestAssistant).mockRejectedValueOnce(Object.assign(new Error('合成失败'), { traceId, requestId, code: 'ASSISTANT_UNAVAILABLE' }))
    await render().sendMessage('聊聊读书')
    expect(latest()).toMatchObject({ traceId, requestId })
    expect(saved('messages').at(-1)).toMatchObject({ traceId, requestId })
    mount()
    expect(latest()).toMatchObject({ traceId, requestId })
    render().resetConversation(); render()
    expect(saved('messages').some((message) => message.traceId)).toBe(false)
  })
  it('retains advice progress across reload and failed follow-up retry without updating the profile', async () => {
    const beginnerContext = { version: 1, initialQuery: '我想化妆', route: 'women', goal: 'goal-base', time: null, updates: [], lastStep: 'base' }
    vi.mocked(requestAssistant).mockResolvedValueOnce(answer({ beginnerContext }))
    await render().sendMessage('我想化妆')
    render()
    expect(saved('messages').at(-1).beginnerContext).toEqual(beginnerContext)
    mount()
    vi.mocked(requestAssistant).mockRejectedValueOnce(new TypeError('offline'))
    await render().sendMessage('预算改为300元')
    const failed = latest()
    expect(failed.retry.kind).toBe('followup')
    expect(saved('profile')).toEqual({})
    const failedRequest = vi.mocked(requestAssistant).mock.calls.at(-1)[0]
    mount()
    vi.mocked(requestAssistant).mockResolvedValueOnce(answer({ beginnerContext: { ...beginnerContext, updates: ['预算改为300元'] } }))
    await render().retryMessage(failed.id)
    expect(vi.mocked(requestAssistant).mock.calls.at(-1)[0]).toEqual({ ...failedRequest, signal: expect.any(AbortSignal) })
    expect(latest().beginnerContext.lastStep).toBe('base')
    expect(render().messages.filter(({ role, content }) => role === 'user' && content === '预算改为300元')).toHaveLength(1)
    render().resetConversation()
    render()
    expect(saved('messages').some((message) => message.beginnerContext)).toBe(false)
  })
  const routeQuestion = { flowId: 'xiaoy-guided-intake-v1', step: 1, route: null, selections: [], initialQuery: '我想化妆',
    options: [{ label: '我是女生，按日常彩妆建议', value: 'route-women' }, { label: '按需求选择，不区分性别', value: 'route-general' }] }
  const seedQuestion = (question = routeQuestion) => {
    values.set('yaspretty-xiaoy-messages-v1', JSON.stringify({ version: 1, value: [
      { id: 'request', role: 'user', content: question.initialQuery }, { id: 'question', role: 'assistant', content: '请选择', question },
    ] }))
  }

  it('blocks duplicate clicks before React rerenders and rejects completed or stale question IDs', async () => {
    seedQuestion()
    const pending = deferred()
    vi.mocked(requestAssistant).mockReturnValue(pending.promise)
    const value = render()
    const first = value.sendMessage('我是女生，按日常彩妆建议', 'route-women', 'question')
    await value.sendMessage('我是女生，按日常彩妆建议', 'route-women', 'question')
    expect(requestAssistant).toHaveBeenCalledTimes(1)
    expect(render().busy).toBe(true)
    pending.resolve(answer())
    await first
    await value.sendMessage('我是女生，按日常彩妆建议', 'route-women', 'question')
    await render().sendMessage('我是女生，按日常彩妆建议', 'route-women', 'old-question')
    expect(requestAssistant).toHaveBeenCalledTimes(1)
  })

  it.each(['network', 'timeout', 'offline'])('retains failed selection and retries exactly its original request after %s', async (failure) => {
    seedQuestion()
    if (failure === 'offline') vi.stubGlobal('navigator', { onLine: false })
    vi.mocked(requestAssistant).mockRejectedValueOnce(failure === 'network' ? new TypeError('Failed to fetch') : new Error('请求超时'))
    await render().sendMessage('我是女生，按日常彩妆建议', 'route-women', 'question')
    const failed = latest()
    expect(failed).toMatchObject({ retry: { selectedValue: 'route-women', questionId: 'question' } })
    expect(failed.content).toContain('这次选择还没处理完')
    expect(render().messages[1].question).toEqual(routeQuestion)
    expect(render().mode).toBe('error')
    if (failure === 'offline') { vi.stubGlobal('navigator', { onLine: true }); vi.mocked(requestAssistant).mockReset() }
    vi.mocked(requestAssistant).mockResolvedValueOnce(answer({ text: '你现在最想学什么？' }))
    // Persisted error metadata also supports retry after a page refresh.
    mount()
    await render().retryMessage(failed.id)
    expect(requestAssistant).toHaveBeenLastCalledWith(expect.objectContaining({ text: 'route-women', messages: [
      expect.objectContaining({ content: '我想化妆' }), expect.objectContaining({ id: 'question', question: routeQuestion }),
    ] }))
    expect(latest().content).toContain('最想学什么')
    expect(render().messages.filter((message) => message.role === 'user')).toHaveLength(2)
    expect(render().messages.some((message) => message.retry)).toBe(false)
  })

  it('accepts a free correction after failure with the original question and does not save it as a profile', async () => {
    const question = { ...routeQuestion, step: 3, route: 'women', selections: ['route-women', 'goal-daily'],
      options: [{ label: '5分钟以内', value: 'time-five' }, { label: '10分钟左右', value: 'time-ten' }] }
    seedQuestion(question)
    vi.mocked(requestAssistant).mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce(answer())
    await render().sendMessage('5分钟以内', 'time-five', 'question')
    await render().sendMessage('我是干皮，预算改为300元，每天10分钟')
    expect(requestAssistant).toHaveBeenLastCalledWith(expect.objectContaining({ messages: expect.arrayContaining([
      expect.objectContaining({ question }),
    ]) }))
    expect(saved('profile')).toEqual({})
  })

  it('audit: does not persist a friend’s conditions after sending from the chat', async () => {
    vi.mocked(requestAssistant).mockResolvedValue(answer())
    await render().sendMessage('我朋友说，预算200元，想要哑光气垫')
    expect(render().profile).toEqual({})
    expect(requestAssistant).toHaveBeenCalledWith(expect.objectContaining({ profile: {} }))
  })
  it('audit: does not recommend makeup when an external shopping request fails', async () => {
    vi.mocked(requestAssistant).mockRejectedValue(new TypeError('Failed to fetch'))
    await render().sendMessage('给我推荐电脑')
    expect(latest().productIds).toEqual([])
    expect(latest().content).not.toContain('先确认你的肤质')
    expect(render().mode).toBe('ready')
  })
  it.each(['PROVIDER_NOT_CONFIGURED', 'UPSTREAM_TIMEOUT', 'network', 'offline'])('does not ask for skin or recommend after category knowledge fails: %s', async (failure) => {
    if (failure === 'offline') vi.stubGlobal('navigator', { onLine: false })
    vi.mocked(requestAssistant).mockRejectedValue(failure === 'network' ? new TypeError('Failed to fetch') : Object.assign(new Error('合成服务不可用'), { code: failure }))
    await render().sendMessage('粉底和气垫有什么区别')
    expect(latest().content).not.toMatch(/需要先确认你的肤质|你是油皮|根据目前记录的需求/)
    expect(latest().productIds).toEqual([])
    expect(render().profile).toEqual({})
    expect(render().mode).toBe('error')
  })

  it('does not infer recommendation fallback from a category word alone', async () => {
    vi.mocked(requestAssistant).mockRejectedValue(new TypeError('Failed to fetch'))
    await render().sendMessage('粉底有哪些质地')
    expect(latest().content).not.toContain('先确认你的肤质')
    expect(latest().productIds).toEqual([])
    expect(render().mode).toBe('error')
  })
  it('keeps an explicit brand exclusion during offline fallback without starting skin guidance', async () => {
    vi.mocked(requestAssistant).mockRejectedValue(new TypeError('Failed to fetch'))
    await render().sendMessage('推荐底妆，排除雅诗兰黛，直接推荐吧')
    const result = latest()
    expect(result.question).toBeUndefined()
    expect(result.productIds.length).toBeGreaterThan(0)
    expect(result.productIds).not.toContain('estee-lauder-double-wear')
    expect(result.content).not.toContain('雅诗兰黛')
    expect(result.content).toContain('网络不可用，我先给你一条本地建议')
  })
  it.each(['粉底怎么涂', '底妆出油怎么办', '我是干皮，推荐粉底', '给我完整妆容'])('AI-R01 sends every online chat through assistant API: %s', async (text) => {
    vi.mocked(requestAssistant).mockResolvedValue(answer())
    await render().sendMessage(text)
    expect(requestAssistant).toHaveBeenCalledOnce()
    expect(requestMakeupPlan).not.toHaveBeenCalled()
    expect(latest().content).toBe('合成回答')
  })
  it('keeps welcome, composer, activity and mode defaults and persists through shared storage', () => {
    const value = render()
    expect(value).toMatchObject({ profile: {}, profileTags: 0, input: '', busy: false, mode: 'ready', activeModel: '', activity: '小Y正在识别需求并查询...' })
    expect(value.messages).toEqual([{
      id: 'welcome', role: 'assistant',
      content: '嗨，我是小Y。先用一句话告诉我你想解决什么；我会结合你的需求继续提问或给出建议。',
      productIds: [],
    }])
    expect(saved('messages')).toEqual(value.messages)
    expect(saved('profile')).toEqual({})
  })

  it('waits for the user’s first request before showing route choices and keeps the first request in the guided turn', async () => {
    const firstQuestion = {
      flowId: 'xiaoy-guided-intake-v1', step: 1, route: null, selections: [], initialQuery: '我想学男生修眉让眉眼看着自然',
      options: [{ label: '我是男生，想看自然修饰', value: 'route-men' }, { label: '我是女生，按日常彩妆建议', value: 'route-women' }],
    }
    vi.mocked(requestAssistant).mockResolvedValue(answer({ text: '收到，我会结合你的问题继续。', question: firstQuestion }))
    expect(render().messages[0].question).toBeUndefined()
    await render().sendMessage('我想学男生修眉让眉眼看着自然')
    expect(latest().question).toEqual(firstQuestion)
    vi.mocked(requestAssistant).mockResolvedValue(answer({ text: '按你的路线给出建议。' }))
    await render().sendMessage('我是男生，想看自然修饰', 'route-men')
    expect(requestAssistant).toHaveBeenLastCalledWith(expect.objectContaining({
      text: 'route-men',
      messages: expect.arrayContaining([expect.objectContaining({
        role: 'assistant', question: firstQuestion,
      })]),
    }))
    expect(latest()).toMatchObject({ role: 'assistant', content: '按你的路线给出建议。' })
    expect(render().profile).toEqual({})
  })

  it('restores a legacy gender prompt so its route choice can still be submitted', async () => {
    values.set('yaspretty-xiaoy-messages-v1', JSON.stringify({ version: 1, value: [
      { id: 'welcome', role: 'assistant', content: '先说需求' },
      { id: 'legacy-route', role: 'assistant', content: '好的，首先请选择你的性别，方便我继续引导。' },
    ] }))
    vi.mocked(requestAssistant).mockResolvedValue(answer({ text: '已进入路线。' }))
    expect(render().messages.at(-1).question.options.map(({ value }) => value)).toContain('natural_refinement')
    await render().sendMessage('男生自然修饰', 'natural_refinement', 'legacy-route')
    expect(requestAssistant).toHaveBeenCalledWith(expect.objectContaining({ text: 'natural_refinement' }))
  })

  it('submits typed gender answers with the restored legacy route question', async () => {
    values.set('yaspretty-xiaoy-messages-v1', JSON.stringify({ version: 1, value: [
      { id: 'welcome', role: 'assistant', content: '先说需求' },
      { id: 'legacy-route', role: 'assistant', content: '好的，首先请选择你的性别，方便我继续引导。' },
    ] }))
    vi.mocked(requestAssistant).mockResolvedValue(answer({ text: '进入自然修饰路线。' }))

    await render().sendMessage('男生')

    expect(requestAssistant).toHaveBeenCalledWith(expect.objectContaining({
      text: '男生',
      messages: expect.arrayContaining([expect.objectContaining({
        id: 'legacy-route', question: expect.objectContaining({
          flowId: 'xiaoy-guided-intake-v1', step: 1,
          options: expect.arrayContaining([expect.objectContaining({ value: 'natural_refinement' })]),
        }),
      })]),
    }))
    expect(saved('profile')).toEqual({})
  })

  it('applies a clicked skin option to this request without changing the saved profile', async () => {
    const original = '我想选底妆，但不清楚自己的肤质'
    const routeQuestion = { flowId: 'xiaoy-guided-intake-v1', step: 1, route: null, selections: [], initialQuery: original,
      options: [{ label: '按需求选择，不区分性别', value: 'route-general' }] }
    const skinQuestion = { flowId: 'xiaoy-guided-intake-v1', step: 2, route: 'general', selections: ['route-general'], initialQuery: original,
      options: [{ label: '洗脸后常紧绷或起皮', value: 'skin-dry' }, { label: '不确定，先按原问题继续', value: 'skin-unknown' }] }
    values.set('yaspretty-xiaoy-profile-v1', JSON.stringify({ version: 1, value: { skin: '油皮', budget: 300 } }))
    vi.mocked(requestAssistant)
      .mockResolvedValueOnce(answer({ text: '我会结合你的问题继续。', question: routeQuestion }))
      .mockResolvedValueOnce(answer({ text: '选择日常感受。', question: skinQuestion }))
      .mockResolvedValueOnce(answer({ text: '按这次日常感受筛选。', productIds: ['dry-product'], intent: 'catalog_recommendation' }))

    await render().sendMessage(original)
    render()
    await render().sendMessage('按需求选择，不区分性别', 'route-general')
    render()
    await render().sendMessage('洗脸后常紧绷或起皮', 'skin-dry')

    expect(requestAssistant).toHaveBeenLastCalledWith(expect.objectContaining({
      text: 'skin-dry',
      profile: { skin: '油皮', budget: 300 },
      messages: expect.arrayContaining([expect.objectContaining({ role: 'assistant', question: skinQuestion })]),
    }))
    expect(render().profile).toEqual({ skin: '油皮', budget: 300 })
    expect(saved('profile')).toEqual({ skin: '油皮', budget: 300 })
    expect(latest()).toMatchObject({ content: '按这次日常感受筛选。', productIds: ['dry-product'] })
  })

  it('ignores blank sends without clearing a draft or changing the conversation', async () => {
    render().setInput('尚未发送的草稿')
    const before = render().messages
    await render().sendMessage(' \n ')
    expect(render()).toMatchObject({ messages: before, input: '尚未发送的草稿', busy: false, mode: 'ready' })
    expect(requestAssistant).not.toHaveBeenCalled()
    expect(requestMakeupPlan).not.toHaveBeenCalled()
  })

  it.each([
    ['鼻子油两边干', false, ['混油皮', '混干皮']],
    ['我是干皮', false, ['干皮']],
    ['先跳过', false, []],
    ['偶尔会', true, []],
    ['经常会', true, ['干皮', '混干皮']],
    ['现在脸红，还刺痛', false, null],
  ])('keeps offline skin reply %s request-only with original category and budget', async (text, cheeks, allowed) => {
    const profile = { skin: '油皮', budget: 1000, category: '粉底液' }
    const initialQuery = '想买气垫，两百以内'
    const question = { flowId: 'xiaoy-guided-intake-v1', step: cheeks ? 3 : 2, route: 'general',
      selections: cheeks ? ['route-general', 'skin-low-oil'] : ['route-general'], initialQuery,
      options: cheeks ? [{ label: '经常会', value: 'cheek-often' }, { label: '偶尔会', value: 'cheek-sometimes' }]
        : [{ label: '全脸都容易油', value: 'skin-oily' }, { label: '没注意过，先跳过', value: 'skin-unknown' }] }
    values.set('yaspretty-xiaoy-profile-v1', JSON.stringify({ version: 1, value: profile }))
    values.set('yaspretty-xiaoy-messages-v1', JSON.stringify({ version: 1, value: [
      { role: 'user', content: initialQuery }, { role: 'assistant', content: '选择日常感受', question },
    ] }))
    vi.mocked(requestAssistant).mockRejectedValue(new TypeError('Failed to fetch'))
    await render().sendMessage(text)
    expect(saved('profile')).toEqual(profile)
    expect(render().profile).toEqual(profile)
    const candidates = latest().productIds.map((id) => products.find((p) => p.id === id))
    if (allowed === null) {
      expect(candidates).toEqual([])
      expect(latest().content).toContain('停止使用')
    } else {
      expect(candidates.every((p) => p.category === '气垫' && p.price <= 200)).toBe(true)
      if (allowed.length) expect(candidates.every((p) => p.skins.some((skin) => allowed.includes(skin)))).toBe(true)
      else if (text === '偶尔会') {
        expect(candidates.every((p) => p.category === '气垫' && p.price <= 200)).toBe(true)
        expect(latest().question.step).toBe(4)
        expect(latest().productIds).toEqual([])
      } else expect(latest().content).toContain('未按肤质筛选')
    }
  })

  it('does not persist an explicit skin answer to an online observation question', async () => {
    const profile = { skin: '油皮', budget: 300 }
    values.set('yaspretty-xiaoy-profile-v1', JSON.stringify({ version: 1, value: profile }))
    values.set('yaspretty-xiaoy-messages-v1', JSON.stringify({ version: 1, value: [
      { role: 'user', content: '推荐个粉底' }, { role: 'assistant', content: '请告诉我你的肤质。' },
    ] }))
    vi.mocked(requestAssistant).mockResolvedValue(answer({ knowledgeEvidence: [{ id: 'self-reported-skin-type' }] }))
    await render().sendMessage('我是干皮')
    expect(saved('profile')).toEqual(profile)
    expect(latest().skinGuidance).toBe(true)
  })

  it('bounds unknown offline skin observations at five rounds and does not claim an unobserved type', async () => {
    const profile = { skin: '油皮', budget: 1000 }
    values.set('yaspretty-xiaoy-profile-v1', JSON.stringify({ version: 1, value: profile }))
    values.set('yaspretty-xiaoy-messages-v1', JSON.stringify({ version: 1, value: [{ role: 'assistant', content: '哪里容易出油？',
      question: { flowId: 'xiaoy-guided-intake-v1', step: 2, route: 'general', selections: ['route-general'],
        initialQuery: '推荐个粉底，预算500元', options: [{ label: '全脸都容易油', value: 'skin-oily' },
          { label: '没注意过，换个问法', value: 'skin-unknown' }] } }] }))
    vi.stubGlobal('navigator', { onLine: false })
    await render().sendMessage('不知道')
    expect(latest().question.step).toBe(3)
    expect(latest().content).toContain('换个好回想的问法')
    await render().sendMessage('还是想不起来', 'skin-clue-unknown')
    expect(latest().question.step).toBe(4)
    await render().sendMessage('不知道')
    expect(latest().question.step).toBe(5)
    await render().sendMessage('不知道')
    expect(latest().question).toBeUndefined()
    expect(latest().content).not.toContain('偏向干性肤质')
    expect(latest().productIds.every((id) => {
      const product = products.find((item) => item.id === id)
      return product.price <= 500 && product.category === '粉底液'
    })).toBe(true)
    expect(saved('profile')).toEqual(profile)
    expect(requestAssistant).not.toHaveBeenCalled()
  })

  it.each([
    ['你好', '你好，我是小Y。先用一句话告诉我你想解决什么', false],
    ['推荐通勤底妆', '本地肤质引导', false],
    ['我是男生', '只知道性别还无法判断', false],
    ['我是油皮，预算 400 元，想要柔雾通勤底妆', '根据目前记录的需求', true],
  ])('keeps a labeled local fallback after request failure for %s', async (text, expected, hasProducts) => {
    vi.mocked(requestAssistant).mockRejectedValue(new TypeError('Failed to fetch'))
    await render().sendMessage(text)
    expect(latest().content).toContain(expected)
    expect(latest().productIds.length > 0).toBe(hasProducts)
    expect(latest().productIds.every((id) => products.some((product) => product.id === id))).toBe(true)
    expect(render()).toMatchObject({ busy: false, mode: 'local', activeModel: '', input: '' })
    expect(render().messages[1]).toMatchObject({ role: 'user', content: text, productIds: [], sources: [] })
    expect(requestAssistant).toHaveBeenCalledOnce()
    if (text !== '我是男生') expect(latest().content).toContain('网络不可用')
    expect(requestMakeupPlan).not.toHaveBeenCalled()
    expect(saved('messages')).toEqual(render().messages)
    if (text.startsWith('我是油皮')) {
      expect(render().profile).toEqual({ skin: '油皮', budget: 400, finish: '柔雾', scene: '通勤' })
      expect(render().profileTags).toBe(4)
      for (const id of latest().productIds) {
        const product = products.find((item) => item.id === id)
        expect(product.price).toBeLessThanOrEqual(400)
        expect(product.skins).toContain('油皮')
      }
    }
  })

  it('keeps an unrelated identity answer on the pending offline skin question', async () => {
    const profile = { budget: 150 }
    const initialQuery = '我是男生，想选粉底液，预算150元'
    const question = { flowId: 'xiaoy-guided-intake-v1', step: 1, route: 'general', selections: [], initialQuery,
      options: [{ label: '全脸都容易油', value: 'skin-oily' }, { label: '主要是额头和鼻子', value: 'skin-zone' },
        { label: '不太出油', value: 'skin-low-oil' }, { label: '没注意过，换个问法', value: 'skin-unknown' }] }
    values.set('yaspretty-xiaoy-profile-v1', JSON.stringify({ version: 1, value: profile }))
    values.set('yaspretty-xiaoy-messages-v1', JSON.stringify({ version: 1, value: [
      { role: 'user', content: initialQuery }, { role: 'assistant', content: '平时到下午哪里容易出油？', question },
    ] }))
    vi.stubGlobal('navigator', { onLine: false })
    await render().sendMessage('我是男生')
    expect(latest().question).toEqual(question)
    expect(latest().content).toContain('性别不能代替肤质信息')
    expect(latest().productIds).toEqual([])
    expect(saved('profile')).toEqual(profile)
  })

  it('captures pre-send history, persists the user/profile before completion and rejects sends after rendering busy', async () => {
    const history = [{ id: 'old', role: 'assistant', content: '合成旧消息', productIds: [], sources: [] }]
    const profile = { skin: '混油皮', budget: 400, city: '杭州' }
    values.set('yaspretty-xiaoy-messages-v1', JSON.stringify({ version: 1, value: history }))
    values.set('yaspretty-xiaoy-profile-v1', JSON.stringify({ version: 1, value: profile }))
    const waiting = deferred()
    vi.mocked(requestAssistant).mockReturnValue(waiting.promise)
    render().setInput('  解释一下光的折射  ')
    const pending = render().sendMessage(render().input)
    expect(requestAssistant).toHaveBeenCalledExactlyOnceWith({ text: '解释一下光的折射', messages: history, profile, signal: expect.any(AbortSignal) })
    expect(render()).toMatchObject({ busy: true, input: '', mode: 'ready', activity: '小Y正在组织回答...', profile, profileTags: 3 })
    expect(saved('messages')).toHaveLength(2)
    expect(saved('messages')[1]).toMatchObject({ role: 'user', content: '解释一下光的折射' })
    expect(saved('profile')).toEqual(profile)
    await render().sendMessage('重复问题')
    expect(requestAssistant).toHaveBeenCalledTimes(1)
    expect(render().messages).toHaveLength(2)
    const result = answer({ productIds: [products[0].id], sources: [source('knowledge')] })
    waiting.resolve(result)
    await pending
    expect(latest()).toMatchObject({ role: 'assistant', content: result.text, productIds: result.productIds, sources: result.sources })
    expect(render()).toMatchObject({ busy: false, mode: 'knowledge', activeModel: 'synthetic-model' })
    expect(saved('messages')).toEqual(render().messages)
  })

  it('sends the reported product question to the API and preserves the existing budget', async () => {
    const text = '这个兰芝NEO小方块哑光气垫，15g是正装还是带替换芯？一个大概能用多久？平时放包里补妆方便吗？'
    values.set('yaspretty-xiaoy-profile-v1', JSON.stringify({ version: 1, value: { skin: '油皮', budget: 400 } }))
    vi.mocked(requestAssistant).mockResolvedValue(answer({ text: '合成产品事实回答', sources: [source('web')] }))
    await render().sendMessage(text)
    expect(requestAssistant).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ text, profile: expect.objectContaining({ budget: 400 }) }))
    expect(latest()).toMatchObject({ content: '合成产品事实回答', sources: [source('web')] })
    expect(saved('profile').budget).toBe(400)
    expect(render()).toMatchObject({ mode: 'web', busy: false })
    expect(requestMakeupPlan).not.toHaveBeenCalled()
  })

  it.each(['AI_NOT_CONFIGURED', 'SEARCH_EMPTY', 'UPSTREAM_TIMEOUT'])('does not fall back to unrelated recommendations when product research fails: %s', async (code) => {
    vi.mocked(requestAssistant).mockRejectedValue(Object.assign(new Error('合成产品查询失败'), { code }))
    await render().sendMessage('这个兰芝NEO小方块哑光气垫，15g是正装还是带替换芯？')
    expect(latest().content).toContain('这次没有收到完整回答')
    expect(latest().content).not.toContain('没有同时满足')
    expect(latest().productIds).toEqual([])
    expect(saved('profile')).not.toHaveProperty('budget')
    expect(render()).toMatchObject({ mode: 'error', busy: false })
  })

  it.each([
    [{ answerMode: 'weather' }, 'weather'],
    [{ sources: [source('web'), source('weather')] }, 'weather'],
    [{ sources: [source('web')], answerMode: 'clarification' }, 'web'],
    [{ sources: [source('knowledge')], answerMode: 'clarification' }, 'ready'],
    [{ sources: [source('knowledge')] }, 'knowledge'],
    [{ sources: [], answerMode: 'model' }, 'ai'],
  ])('retains source and answerMode precedence for %j', async (response, mode) => {
    vi.mocked(requestAssistant).mockResolvedValue(answer(response))
    await render().sendMessage('解释一下光的折射')
    expect(render()).toMatchObject({ mode, activeModel: 'synthetic-model', busy: false })
    expect(latest().sources).toEqual(response.sources || [])
  })

  it('sends updated explicit profile without pre-classifying research on the client', async () => {
    const waiting = deferred()
    vi.mocked(requestAssistant).mockReturnValue(waiting.promise)
    const pending = render().sendMessage('我是干皮，预算 300 元，NARS 最新价格')
    expect(render()).toMatchObject({ busy: true, activity: '小Y正在组织回答...', profile: { skin: '干皮', budget: 300 } })
    expect(requestAssistant).toHaveBeenCalledWith(expect.objectContaining({ profile: { skin: '干皮', budget: 300 } }))
    expect(requestMakeupPlan).not.toHaveBeenCalled()
    waiting.resolve(answer({ sources: [source('web')] }))
    await pending
    expect(render()).toMatchObject({ mode: 'web', activeModel: 'synthetic-model', busy: false })
  })

  it.each(['local', 'model'])('uses the assistant API for conversational plans and retains %s mode', async (sourceMode) => {
    vi.mocked(requestAssistant).mockResolvedValue(answer())
    await render().sendMessage('我是混油皮，预算 500 元，想要柔雾通勤底妆')
    await render().sendMessage('我是干皮，预算 300 元，想要奶油肌拍照底妆')
    const profile = render().profile
    const waiting = deferred()
    vi.mocked(requestAssistant).mockClear().mockReturnValue(waiting.promise)
    const pending = render().sendMessage('给我完整妆容')
    expect(requestAssistant).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ text: '给我完整妆容', profile }))
    expect(render()).toMatchObject({ busy: true, activity: '小Y正在组织回答...' })
    waiting.resolve(answer({ text: '合成方案', productIds: [products[0].id], answerMode: sourceMode, model: sourceMode === 'model' ? 'synthetic-model' : '' }))
    await pending
    expect(latest()).toMatchObject({ content: '合成方案', productIds: [products[0].id], sources: [] })
    expect(render()).toMatchObject({ busy: false, mode: sourceMode === 'model' ? 'ai' : 'local', activeModel: sourceMode === 'model' ? 'synthetic-model' : '' })
    expect(profile).toMatchObject({ skin: '干皮', budget: 300, finish: '奶油肌', scene: '拍照' })
    expect(requestMakeupPlan).not.toHaveBeenCalled()
  })

  it('keeps a labeled complete basic plan when the assistant API fails', async () => {
    vi.mocked(requestAssistant).mockRejectedValue(new TypeError('合成网络失败'))
    await render().sendMessage('我是油皮，预算 400 元，给我完整妆容')
    expect(latest().content).toContain('1. 妆前')
    expect(latest().content).toContain('7. 唇妆')
    expect(latest().content).toContain('这是本地基础方案，没有使用照片分析或联网资料')
    expect(latest().productIds).toEqual([])
    expect(latest().content).toContain('离线状态无法完成整套商品与预算校验')
    expect(latest().productIds.every((id) => products.some((product) => product.id === id))).toBe(true)
    expect(render()).toMatchObject({ busy: false, mode: 'local', activeModel: '' })
    expect(requestAssistant).toHaveBeenCalledOnce()
    expect(requestMakeupPlan).not.toHaveBeenCalled()
    expect(latest().content).toContain('网络不可用，我先给你一条本地建议')
  })

  it.each([
    ['粉底怎么涂', 'AI_NOT_CONFIGURED', '这次没有收到完整回答：合成服务错误。可以稍后重试，或先问我不依赖实时信息的美妆问题。'],
    ['今天上海天气怎么样', 'WEATHER_PROVIDER_UNAVAILABLE', '今天的天气我这边没查到：合成服务错误。我不会用猜测或旧资料代替实时天气；可以先按肤质和场景给你建议。'],
    ['NARS 最新价格', 'UPSTREAM_TIMEOUT', '现在没查到实时信息：合成服务错误。我不会用未经确认的信息冒充最新结果；可以先问不依赖实时信息的美妆建议。'],
  ])('preserves error precedence and recovery for %s', async (text, code, expected) => {
    vi.mocked(requestAssistant).mockResolvedValueOnce(answer())
    await render().sendMessage('粉底怎么涂')
    expect(render().activeModel).toBe('synthetic-model')
    vi.mocked(requestAssistant).mockRejectedValueOnce(Object.assign(new Error(' 合成服务错误。。! '), { code }))
    await render().sendMessage(text)
    expect(latest()).toMatchObject({ content: expected, productIds: [], sources: [] })
    expect(render()).toMatchObject({ mode: 'error', activeModel: '', busy: false })
    expect(requestMakeupPlan).not.toHaveBeenCalled()
    vi.mocked(requestAssistant).mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await render().sendMessage('我是油皮，预算 400 元，推荐粉底')
    expect(latest().content).toContain('在预算内')
    expect(render()).toMatchObject({ mode: 'local', activeModel: '', busy: false })
  })

  it('resets messages/profile and rejects a response from the cleared conversation', async () => {
    await render().sendMessage('我是干皮，预算 300 元，推荐粉底')
    render().setInput('保留的草稿')
    render().resetConversation()
    expect(render()).toMatchObject({ input: '保留的草稿', profile: {}, profileTags: 0, mode: 'ready', activeModel: '' })
    expect(render().messages.map(({ id }) => id)).toEqual(['welcome'])
    const waiting = deferred()
    vi.mocked(requestAssistant).mockReturnValue(waiting.promise)
    const pending = render().sendMessage('解释一下光的折射')
    render().resetConversation()
    expect(render()).toMatchObject({ busy: false, mode: 'ready', activity: '小Y正在识别需求并查询...' })
    expect(render().messages).toHaveLength(1)
    waiting.resolve(answer())
    await pending
    expect(render()).toMatchObject({ busy: false, mode: 'ready', activeModel: '' })
    expect(render().messages).toHaveLength(1)
    expect(latest().id).toBe('welcome')
  })

  it('retains all mounted messages but persists the last twenty and restores that slice on remount', async () => {
    for (let index = 0; index < 11; index++) await render().sendMessage('你好')
    const messages = render().messages
    expect(messages).toHaveLength(23)
    expect(saved('messages')).toEqual(messages.slice(-20))
    mount()
    expect(render().messages).toEqual(messages.slice(-20))
    expect(render().messages).toHaveLength(20)
  })

  it('keeps the same end ref and scrolls only after message or busy changes', async () => {
    const ref = render().messageEndRef
    const scrollIntoView = vi.fn()
    ref.current = { scrollIntoView }
    render().setInput('草稿')
    expect(render().messageEndRef).toBe(ref)
    expect(scrollIntoView).not.toHaveBeenCalled()
    const waiting = deferred()
    vi.mocked(requestAssistant).mockReturnValue(waiting.promise)
    const pending = render().sendMessage('解释一下光的折射')
    render()
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ behavior: 'smooth', block: 'nearest' })
    waiting.resolve(answer())
    await pending
    render()
    expect(scrollIntoView).toHaveBeenCalledTimes(2)
  })

  it.each(['getItem', 'setItem', 'removeItem'])('still propagates %s storage failures at initialization/effect boundaries', (method) => {
    const error = new Error(`synthetic ${method} failure`)
    localStorage[method] = () => { throw error }
    expect(() => render()).toThrow(error)
  })
})

describe('R.111-6 客户端提交边界',()=>{
  it.each(['revision','schemaVersion','subject'])('rejects mismatched %s without overwriting the task',async key=>{
    requestAssistant.mockResolvedValueOnce(answer({intent:'beauty_knowledge'}))
    await render().sendMessage('眉毛怎么画')
    const previous=render().taskState
    const invalid={...previous,revision:previous.revision+1,[key]:{revision:previous.revision,schemaVersion:9,subject:'other'}[key]}
    requestAssistant.mockResolvedValueOnce(answer({taskState:invalid,text:'失效的合成回答'}))
    await render().sendMessage('展开讲讲')
    expect(render().taskState).toEqual(previous)
    expect(latest().retry).toBeDefined()
    expect(latest().content).not.toContain('失效的合成回答')
  })
  it('resets while pending, accepts the new result first and ignores a late success',async()=>{
    const old=deferred()
    requestAssistant.mockReturnValueOnce(old.promise).mockResolvedValueOnce(answer({intent:'beauty_knowledge',text:'新的教程'}))
    const pending=render().sendMessage('我是干皮，推荐气垫')
    await render().sendMessage('重新开始')
    await render().sendMessage('教我画眉毛')
    old.resolve(answer({text:'旧气垫'}))
    await pending
    expect(latest().content).toBe('新的教程')
    expect(render().profile).toEqual({})
    expect(render().taskState.revision).toBe(1)
  })
  it('isolates offline corrections from other people and preserves a network veto',async()=>{
    vi.stubGlobal('navigator',{onLine:false})
    await render().sendMessage('我是油皮，推荐粉底液，预算600')
    await render().sendMessage('换成气垫')
    expect(render().taskState.conditions).toMatchObject({budget:600,skin:'油皮',category:'气垫'})
    await render().sendMessage('不要联网查最新粉底价格')
    expect(render().taskState.conditions.networkDenied).toBe(true)
    await render().sendMessage('给朋友推荐气垫')
    expect(render().taskState.subject).toBe('other')
    expect(render().taskState.conditions.skin).toBeUndefined()
    expect(render().taskState.conditions.budget).toBeUndefined()
    expect(render().profile).toMatchObject({skin:'油皮',budget:600})
    expect(requestAssistant).not.toHaveBeenCalled()
  })
  it('removes misattributed conditions from the personal profile',async()=>{
    requestAssistant.mockResolvedValue(answer({intent:'catalog_recommendation'}))
    await render().sendMessage('我是油皮，预算300')
    await render().sendMessage('这些是我朋友的情况，不是我的')
    expect(render().profile).toEqual({})
    expect(requestAssistant.mock.calls.at(-1)[0]).toMatchObject({profile:{},messages:[]})
  })
})

describe('R.111-8 表单与聊天共享当前条件', () => {
  it('uses explicit edits before the first message, without saving defaults as personal facts', async () => {
    render().updateCondition('skinType', '油皮')
    render().updateCondition('budgetTotal', '1000')
    requestAssistant.mockResolvedValueOnce(answer({intent:'catalog_recommendation'}))
    await render().sendMessage('排除雅诗兰黛和Dior的产品 给我推荐粉底液')
    const sent = requestAssistant.mock.calls[0][0]
    expect(sent.profile).toEqual({skin:'油皮',budget:1000})
    expect(sent.taskState.conditions).toMatchObject({skin:'油皮',totalBudget:1000})
    expect(sent.taskState.conditionMeta.skin).toMatchObject({source:'explicit',scope:'task'})
    expect(saved('profile')).toEqual({})
  })

  it('keeps edits made during an in-flight answer, even after a remount', async () => {
    render().updateCondition('skinType', '油皮')
    const waiting = deferred()
    requestAssistant.mockReturnValueOnce(waiting.promise)
    const pending = render().sendMessage('推荐粉底液')
    render().updateCondition('skinType', '干皮')
    render().updateCondition('budgetTotal', '0.00')
    waiting.resolve(answer({intent:'catalog_recommendation'}))
    await pending
    expect(render().taskState.conditions).toMatchObject({skin:'干皮',totalBudget:0,zeroBudget:true})
    mount()
    expect(render().taskState.conditions).toMatchObject({skin:'干皮',totalBudget:0,zeroBudget:true})
    expect(render().profile).toEqual({})
  })

  it('clears old task and profile fallbacks for the next request', async () => {
    values.set('yaspretty-xiaoy-profile-v1', JSON.stringify({version:1,value:{skin:'干皮',budget:400}}))
    render().updateCondition('skinType','unknown')
    render().updateCondition('budgetTotal','')
    requestAssistant.mockResolvedValueOnce(answer())
    await render().sendMessage('给我推荐粉底液')
    expect(requestAssistant.mock.calls[0][0].profile).toEqual({})
    expect(render().taskState.conditions).toMatchObject({skinCleared:true,budgetCleared:true})
    render().resetConversation()
    expect(render().taskState).toBeNull()
  })
})

describe('R.111-9 记忆与视觉隔离', () => {
  const remembered = {profile:{skin:'油皮'},productPreferences:[{productId:'estee-lauder-double-wear',preference:'prefer'}]}
  it('uses confirmed memory without copying it into the legacy profile or task conditions', async () => {
    requestAssistant.mockResolvedValueOnce(answer({intent:'catalog_recommendation'}))
    await render({remembered}).sendMessage('推荐粉底液')
    expect(requestAssistant.mock.calls[0][0]).toMatchObject({profile:{skin:'油皮'},productPreferences:remembered.productPreferences})
    expect(saved('profile')).toEqual({})
    expect(render().taskState.conditions.skin).toBeUndefined()
    expect(render().taskState.conditions.productPreferences).toBeUndefined()
    expect(render().messages.at(-1).subject).toBe('self')
  })
  it('keeps private prompts and clarification state out of persistent conversation storage', async () => {
    const waiting = deferred()
    requestAssistant.mockReturnValueOnce(waiting.promise)
    const pending = render({ remembered }).sendMessage('推荐粉底液')
    expect(values.has('yaspretty-xiaoy-task-state-v1')).toBe(false)
    waiting.resolve(answer({ text: '请再告诉我预算', answerMode: 'clarification', intent: 'clarification' }))
    await pending
    expect(render().messages.at(-1).sessionOnly).toBe(true)
    expect(values.has('yaspretty-xiaoy-task-state-v1')).toBe(false)
    expect(saved('messages').some(message => /推荐粉底液|请再告诉我预算/.test(message.content))).toBe(false)
  })
  it('keeps personal memory and visual summaries out of a subsequent external request', async () => {
    const visualAnalysis = { features: { eyes: { code:'almond', source:'geometry' } } }
    requestAssistant.mockResolvedValueOnce(answer({text:'参考杏仁眼',intent:'beauty_knowledge'}))
      .mockResolvedValueOnce(answer({intent:'external_research'}))
    await render({remembered,visualAnalysis}).sendMessage('眼妆怎么画')
    expect(requestAssistant.mock.calls[0][0]).toMatchObject({visualAnalysis,useSiteRules:true})
    await render().sendMessage('明天上海天气如何')
    const request = requestAssistant.mock.calls[1][0]
    expect(request.profile).toEqual({})
    expect(JSON.stringify(request)).not.toMatch(/almond|杏仁眼|productPreferences|油皮|useSiteRules/)
    expect([...values.values()].join('')).not.toContain('杏仁眼')
  })
  it('R111-10 isolates recall research after personal visual and memory advice', async () => {
    const visualAnalysis={features:{eyes:{code:'almond',source:'geometry'}}}
    requestAssistant.mockResolvedValueOnce(answer({text:'合成视觉建议',intent:'beauty_knowledge'}))
      .mockResolvedValueOnce(answer({text:'合成网页原文',intent:'external_research',answerMode:'search'}))
      .mockResolvedValueOnce(answer({intent:'beauty_knowledge'}))
    await render({remembered,visualAnalysis}).sendMessage('眼妆怎么画')
    await render().sendMessage('现在有哪些化妆品召回公告？')
    const external=requestAssistant.mock.calls[1][0]
    expect(JSON.stringify(external)).not.toMatch(/almond|合成视觉建议|productPreferences|油皮|useSiteRules/)
    expect(external.profile).toEqual({})
    await render().sendMessage('化妆刷怎么洗')
    expect(JSON.stringify(requestAssistant.mock.calls[2][0].messages)).not.toContain('合成网页原文')
  })
  it('keeps feedback out of offline task conditions and storage', async () => {
    vi.stubGlobal('navigator', { onLine:false })
    await render({remembered}).sendMessage('推荐一款粉底液')
    expect(latest().content).toContain('网络不可用')
    expect(render().taskState.conditions).not.toHaveProperty('productPreferences')
    expect([...values.values()].join('')).not.toMatch(/productPreferences|油皮/)
    expect(requestAssistant).not.toHaveBeenCalled()
  })
  it('does not send personal memory for another person', async () => {
    requestAssistant.mockResolvedValueOnce(answer({intent:'catalog_recommendation'}))
    await render({remembered}).sendMessage('帮朋友推荐粉底液')
    expect(requestAssistant.mock.calls[0][0].profile).toEqual({})
    expect(requestAssistant.mock.calls[0][0].productPreferences).toBeUndefined()
    expect(render().messages.at(-1).subject).toBe('other')
  })
  it('withdrawal cancels a pending answer and ignores its late success', async () => {
    const slow=deferred()
    requestAssistant.mockReturnValueOnce(slow.promise)
    const pending=render({remembered}).sendMessage('推荐粉底液')
    const signal=requestAssistant.mock.calls[0][0].signal
    render({remembered:{profile:{},productPreferences:[]}})
    expect(signal.aborted).toBe(true)
    slow.resolve(answer({text:'已撤回条件的旧回答'}))
    await pending
    expect(latest().content).toContain('已停止接收旧回答')
    expect(render().busy).toBe(false)
  })
  it('clearing a visual summary blocks a late response and leaves no visual storage payload', async () => {
    const slow=deferred(),visualAnalysis={features:{eyes:{code:'almond',source:'geometry'}}}
    requestAssistant.mockReturnValueOnce(slow.promise)
    const pending=render({visualAnalysis}).sendMessage('眼妆怎么画')
    render({visualAnalysis:null})
    slow.resolve(answer({text:'旧视觉回答'}))
    await pending
    expect(latest().content).not.toContain('旧视觉回答')
    expect([...values.values()].join('')).not.toContain('"features"')
  })
})
