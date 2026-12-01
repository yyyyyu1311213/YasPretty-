import { describe, expect, it } from 'vitest'
import policy from './research-policy.cjs'

describe('independent external research policy', () => {
  it('uses weather provider for a current weather query, not web search', () => {
    expect(policy.decideResearchPolicy({ query: '乌鲁木齐现在很干吗', intent: 'external_question', weather: true }))
      .toMatchObject({ shouldSearch: true, tool: 'weather', fallback: 'state_unavailable_without_guessing' })
  })

  it('does not search for an ordinary appearance or technique concern', () => {
    expect(policy.decideResearchPolicy({ query: '最近总觉得妆很脏，怎么调整', intent: 'beauty_knowledge' }))
      .toMatchObject({ shouldSearch: false, tool: 'none' })
  })

  it('requires current web evidence for time-sensitive beauty facts', () => {
    expect(policy.decideResearchPolicy({ query: '这款粉底现在多少钱', intent: 'product_fact' }))
      .toMatchObject({ shouldSearch: true, tool: 'web_search', fallback: 'state_unavailable_without_guessing' })
  })

  it('never searches off-topic or sensitive requests', () => {
    expect(policy.decideResearchPolicy({ query: '最近的电脑推荐', intent: 'off_topic' }).shouldSearch).toBe(false)
    expect(policy.decideResearchPolicy({ query: '怎样治疗过敏', intent: 'unsupported_sensitive' }).tool).toBe('none')
  })
})
