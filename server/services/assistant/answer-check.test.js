import { describe, expect, it } from 'vitest'
import checker from './answer-check.cjs'

const base = {
  answer: '该产品当前售价是 299 元。', answerMode: 'model', sources: [],
  evidence: { status: 'answered', missing: [] }, intent: 'external_research', query: '这款粉底现在多少钱？',
  products: [], allowedProducts: [],
}

describe('回答证据门禁', () => {
  it('downgrades a current-fact answer that has no source evidence', () => {
    const result = checker.checkAnswer(base)
    expect(result.issues).toContain('MISSING_CURRENT_SOURCE')
    expect(result.coverage.status).toBe('unavailable')
    expect(result.answer).toMatch(/无法确认|不会用旧知识/)
    expect(result.sources).toEqual([])
  })

  it('allows an explicit unavailable result when search found no sources', () => {
    const result = checker.checkAnswer({ ...base, answer: '没有查到来源，暂时无法确认。', answerMode: 'search',
      usedWebSearch: true, evidence: { status: 'unavailable', missing: ['没有来源'], retrievalStatus: 'no_sources' } })
    expect(result.repaired).toBe(false)
    expect(result.coverage.status).toBe('unavailable')
  })

  it('rejects a searched answer that claims success without a web source', () => {
    const result = checker.checkAnswer({ ...base, intent: 'beauty_knowledge', usedWebSearch: true })
    expect(result.issues).toContain('SEARCH_RESULT_NOT_RELEVANT')
    expect(result.coverage.status).toBe('unavailable')
  })
})
