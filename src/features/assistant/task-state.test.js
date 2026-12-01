import { describe, expect, it } from 'vitest'
import { normalizeTaskState, transitionTaskState } from './task-state.js'
import { prepareTaskContext } from './task-context.js'

const productIds = ['base-a', 'base-b', 'lip-a']
const answer = (overrides = {}) => ({
  intent: 'catalog_recommendation',
  answerMode: 'model',
  answer: '建议先看 [[PRODUCT:base-a]]，再比较第二个。',
  coverage: [{ productIds: ['base-a', 'not-real', 'base-b'] }],
  ...overrides,
})

function next(previous, query, response = answer()) {
  return transitionTaskState(previous, { query, response, validProductIds: productIds, now: 1700000000000 })
}

describe('小Y任务状态转换', () => {
  it('does not turn a knowledge discussion exclusion into an excluded brand', () => {
    const state = next(null, '不要讲眉毛，只问粉底怎么涂', answer({ intent: 'beauty_knowledge', coverage: [{ productIds: [] }] }))
    expect(state.conditions.excludedBrands).toBeUndefined()
  })
  it('keeps bounded revisions, condition provenance, and only validated product focus', () => {
    const first = next(null, '我想要通勤柔雾底妆，预算300元')
    const second = next(first, '预算改成200元')
    const third = next(second, '场景改成约会')

    expect(third.conditions).toMatchObject({ budget: 200, finish: '柔雾', category: '底妆', scene: '约会' })
    expect(third.conditionMeta.budget).toEqual({ source: 'explicit', scope: 'task', modifiedRevision: 2 })
    expect(third.conditionMeta.scene.modifiedRevision).toBe(3)
    expect(third.focusProducts).toEqual(['base-a', 'base-b'])
    expect(third.focusProducts).not.toContain('not-real')
    expect(third.revision).toBe(3)
  })

  it('allows an explicit exclusion to be removed without historical reintroduction', () => {
    const excluded = next(null, '推荐粉底，排除雅诗兰黛')
    const removed = next(excluded, '不用排除雅诗兰黛了', answer({ answer: '已更新条件。', coverage: [{ productIds: [] }] }))
    expect(excluded.conditions.excludedBrands).toEqual(['雅诗兰黛'])
    expect(removed.conditions.excludedBrands).toEqual([])
    expect(removed.conditionMeta.excludedBrands.modifiedRevision).toBe(2)
  })

  it('keeps the current task for an insertion and resolves pause/resume through one snapshot', () => {
    const first = next(null, '推荐通勤粉底')
    const aside = next(first, '柔雾是什么意思', answer({ intent: 'beauty_knowledge', answer: '柔雾是低反光妆效。', coverage: [{ productIds: [] }] }))
    expect(aside.taskId).toBe(first.taskId)
    expect(aside.focusProducts).toEqual(first.focusProducts)

    const paused = next(aside, '先不聊这个', answer({ answer: '好的，先暂停。', coverage: [{ productIds: [] }] }))
    expect(paused.status).toBe('paused')
    expect(paused.suspended.taskId).toBe(first.taskId)
    const resumed = next(paused, '回到刚才的推荐', answer({ answer: '继续刚才的推荐。', coverage: [{ productIds: ['base-b'] }] }))
    expect(resumed.status).toBe('active')
    expect(resumed.suspended).toBeNull()
    expect(resumed.taskId).toBe(first.taskId)
  })

  it('isolates a weather question from recommendation conditions and resumes only explicitly', () => {
    const first = next(null, '推荐通勤粉底，预算300元')
    const weather = prepareTaskContext(first, '北京今晚会不会降温？', [
      { role: 'user', content: '推荐通勤粉底，预算300元' },
    ])
    expect(weather.switched).toBe(true)
    expect(weather.taskState.conditions).toEqual({})
    expect(weather.taskState.suspended.taskId).toBe(first.taskId)

    const resumed = prepareTaskContext(weather.taskState, '回到刚才的推荐', [])
    expect(resumed.resume).toBe(true)
    expect(resumed.taskState.taskId).toBe(first.taskId)
    expect(resumed.taskState.conditions).toMatchObject({ budget: 300, scene: '通勤' })
  })

  it('does not copy a friend task into the self profile and supports one-line updates', () => {
    const friend = next(null, '帮朋友选预算200元的气垫', answer({ answer: '给朋友的参考。', coverage: [{ productIds: ['base-a'] }] }))
    expect(friend.subject).toBe('other')
    expect(friend.conditions.budget).toBe(200)
    const updated = next(friend, '预算改成150元，并解释柔雾是什么意思', answer({ intent: 'beauty_knowledge', answer: '柔雾是低反光妆效。', coverage: [{ productIds: [] }] }))
    expect(updated.subject).toBe('other')
    expect(updated.conditions.budget).toBe(150)
    // A definition question must not become a new finish preference.
    expect(updated.conditions.finish).toBeUndefined()
  })

  it('rejects unsupported or recursive snapshots without clearing unrelated chat data', () => {
    expect(normalizeTaskState({ schemaVersion: 99, taskId: 'old', revision: 1, status: 'active', subject: 'self' })).toBeNull()
    const nested = { schemaVersion: 1, taskId: 'nested', revision: 1, status: 'active', subject: 'self', goal: {}, conditions: {}, conditionMeta: {}, focusProducts: [], pending: null, progress: {}, suspended: null }
    nested.suspended = { ...nested, suspended: nested }
    const normalized = normalizeTaskState(nested, productIds)
    expect(normalized).not.toBeNull()
    expect(normalized.suspended).toBeNull()
  })
})
