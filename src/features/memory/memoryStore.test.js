import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearMemory, memoryContext, MEMORY_TTL_MS, readMemory, rememberFeedback, rememberPreference, removeMemoryEntry } from './memoryStore'

let values
afterEach(() => vi.unstubAllGlobals())
beforeEach(() => {
  values = new Map()
  vi.stubGlobal('localStorage', {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  })
})

describe('本人可控的 30 天本机记忆', () => {
  it('starts empty and saves a preference only after the explicit confirmation call', () => {
    expect(readMemory(1000)).toEqual({ preferences: [], feedback: [] })
    const saved = rememberPreference('skin', '油皮', 'self', 1000)
    expect(saved.preferences[0]).toMatchObject({ field: 'skin', value: '油皮', subject: 'self', source: 'user_confirmed', expiresAt: 1000 + MEMORY_TTL_MS })
    expect(memoryContext(saved, 'self', 1000).profile).toEqual({ skin: '油皮' })
  })

  it('rejects non-self subjects and values outside the preference and feedback allowlists', () => {
    expect(() => rememberPreference('skin', '油皮', 'other', 1000)).toThrow()
    expect(() => rememberPreference('city', '上海', 'self', 1000)).toThrow()
    expect(() => rememberFeedback('visual', 'face', 'keep', 'self', 1000)).toThrow()
    expect(() => rememberFeedback('product', 'prod-1', 'keep', 'self', 1000)).toThrow()
    expect(() => rememberFeedback('product', 'prod-1', 'prefer', 'other', 1000)).toThrow()
    expect(memoryContext({ preferences: [{ field: 'skin', value: '油皮', subject: 'self', createdAt: 0, expiresAt: 99999 }] }, 'other'))
      .toEqual({ profile: {}, productPreferences: [] })
  })

  it('expires entries at 30 days and drops expired or malformed records on read', () => {
    rememberPreference('skin', '油皮', 'self', 1000)
    rememberFeedback('product', 'prod-1', 'prefer', 'self', 1000)
    expect(readMemory(1000 + MEMORY_TTL_MS - 1).preferences).toHaveLength(1)
    expect(readMemory(1000 + MEMORY_TTL_MS).preferences).toHaveLength(0)
    expect(readMemory(1000 + MEMORY_TTL_MS).feedback).toHaveLength(0)
  })

  it('replaces and removes individual preference and feedback records', () => {
    rememberPreference('skin', '油皮', 'self', 1000)
    rememberPreference('skin', '干皮', 'self', 2000)
    rememberFeedback('product', 'prod-1', 'prefer', 'self', 2000)
    rememberFeedback('plan', 'plan-1', 'helpful', 'self', 2000)
    expect(readMemory(2000).preferences).toHaveLength(1)
    removeMemoryEntry('preference', 'skin', 2000)
    removeMemoryEntry('feedback', 'product:prod-1', 2000)
    expect(readMemory(2000)).toMatchObject({ preferences: [], feedback: [{ type: 'plan', targetId: 'plan-1' }] })
  })

  it('uses an independent 30-day expiry for each confirmation and keeps feedback bounded', () => {
    rememberPreference('skin', '油皮', 'self', 1000)
    rememberPreference('tone', '暖调', 'self', 5000)
    expect(readMemory(1000 + MEMORY_TTL_MS).preferences.map(entry => entry.field)).toEqual(['tone'])
    for (let i = 0; i < 24; i++) rememberFeedback('product', 'product_' + i, 'prefer', 'self', 6000 + i)
    expect(readMemory(6100).feedback).toHaveLength(20)
  })

  it('discards unconfirmed, expired, forged and photo-shaped fields on read', () => {
    values.set('yaspretty-xiaoy-memory-v1', JSON.stringify({ version: 1, value: {
      preferences: [{ field: 'skin', value: '油皮', subject: 'self', source: 'unconfirmed', createdAt: 1000, expiresAt: 99999999 }],
      feedback: [{ type: 'product', targetId: 'x', value: 'prefer', subject: 'self', source: 'user_confirmed', createdAt: 1, expiresAt: 2 }],
      photo: 'data:image/png;base64,secret',
    } }))
    expect(readMemory(1000)).toEqual({ preferences: [], feedback: [] })
    expect(values.get('yaspretty-xiaoy-memory-v1')).not.toContain('base64')
  })

  it('does not overwrite unknown versions or claim a blocked write succeeded', () => {
    const key = 'yaspretty-xiaoy-memory-v1'
    values.set(key, JSON.stringify({ version: 2, value: {} }))
    expect(() => rememberPreference('skin', '油皮')).toThrow()
    expect(JSON.parse(values.get(key)).version).toBe(2)
    values.clear()
    localStorage.setItem = () => { throw new Error('storage unavailable') }
    expect(() => rememberFeedback('plan', 'plan-1', 'adjust')).toThrow()
    expect(readMemory().feedback).toHaveLength(0)
  })

  it('withdraws all saved records and has no fields for photos, landmarks or visual summaries', () => {
    rememberPreference('tone', '暖调', 'self', 1000)
    rememberFeedback('product', 'prod-1', 'less', 'self', 1000)
    clearMemory()
    expect(readMemory(1000)).toEqual({ preferences: [], feedback: [] })
    expect(JSON.stringify(readMemory(1000))).not.toMatch(/photo|base64|landmark|visual|blob:/i)
  })
})
