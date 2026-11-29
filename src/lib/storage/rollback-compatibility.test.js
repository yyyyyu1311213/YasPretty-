import { afterEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { readVersioned as baselineRead } from '../../../tests/fixtures/xiaoy-phase1-storage/migrations.js'
import provenance from '../../../tests/fixtures/xiaoy-phase1-storage/provenance.json'
import { writeTaskState, writeVersioned } from './storageClient.js'
import { clearAssistantConversation } from './clearUserData.js'
import { MESSAGES_KEY, PROFILE_KEY, TASK_STATE_KEY } from './storageKeys.js'
import { transitionTaskState } from '../../features/assistant/task-state.js'

afterEach(() => vi.unstubAllGlobals())

it('uses byte-exact archived phase-1 readers, not a reimplemented compatibility assumption', () => {
  expect(provenance.commit).toBe('248b525aabdee558445ad59a2073c84d5ff498b0')
  for (const [name, hash] of Object.entries(provenance.sha256)) {
    expect(createHash('sha256').update(readFileSync(new URL(`../../../tests/fixtures/xiaoy-phase1-storage/${name}`, import.meta.url))).digest('hex')).toBe(hash)
  }
})

it('baseline readers retain new messages, profile and extra metadata without clearing any data', () => {
  const values = new Map()
  vi.stubGlobal('localStorage', { getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,v), removeItem: k => values.delete(k) })
  const messages = [{ id: 'synthetic', role: 'assistant', content: '合成对话', productIds: [], sources: [],
    traceId: 'trace-12345678-1234-1234-1234-123456789abc', coverage: [{ status: 'clarification' }] }]
  const profile = { skin: '干皮', budget: 300 }
  const task = transitionTaskState(null, { query: '推荐粉底液，预算300元', response: { intent: 'catalog_recommendation' } })
  writeVersioned(MESSAGES_KEY, messages); writeVersioned(PROFILE_KEY, profile); writeTaskState(TASK_STATE_KEY, task)
  const before = [...values]
  expect(baselineRead(MESSAGES_KEY, 'unused-legacy-message', [])).toEqual(messages)
  expect(baselineRead(PROFILE_KEY, 'unused-legacy-profile', {})).toEqual(profile)
  expect([...values]).toEqual(before)
})

it('future versions remain byte-identical until explicit user clearing, which includes new task storage', () => {
  const raw = JSON.stringify({ version: 99, value: { sentinel: 'synthetic future' } })
  const values = new Map([[MESSAGES_KEY, raw], [PROFILE_KEY, raw], [TASK_STATE_KEY, raw], ['unrelated', 'keep']])
  vi.stubGlobal('localStorage', { getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,v), removeItem: k => values.delete(k) })
  writeVersioned(MESSAGES_KEY, []); writeVersioned(PROFILE_KEY, {}); writeTaskState(TASK_STATE_KEY, {})
  expect([...values.values()].slice(0, 3)).toEqual([raw, raw, raw])
  clearAssistantConversation()
  expect([...values]).toEqual([['unrelated', 'keep']])
})
