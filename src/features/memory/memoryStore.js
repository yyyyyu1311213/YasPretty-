import { MEMORY_KEY } from '../../lib/storage/storageKeys'
import { readJsonValue, writeVersioned, removeStoredValue } from '../../lib/storage/storageClient'

export const MEMORY_TTL_MS = 30 * 24 * 60 * 60 * 1000
export const MEMORY_FIELDS = {
  skin: { label: '自述肤质', values: ['油皮', '混油皮', '干皮', '混干皮', '敏感肌'] },
  finish: { label: '妆效偏好', values: ['自然光泽', '奶油肌', '柔雾', '哑光'] },
  scene: { label: '常用场景', values: ['日常', '通勤', '面试', '约会', '拍照', '正式活动', '答辩'] },
  tone: { label: '自述色调', values: ['冷调', '中性调', '暖调'] },
}
const empty = () => ({ preferences: [], feedback: [] })
const validTime = (entry, now) => Number.isFinite(entry?.createdAt) && entry.createdAt >= 0 && Number.isFinite(entry?.expiresAt)
  && entry.createdAt <= now && entry.expiresAt > now && entry.expiresAt <= entry.createdAt + MEMORY_TTL_MS
const safeId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(id)

export function normalizeMemory(value, now = Date.now()) {
  const preferences = Array.isArray(value?.preferences) ? value.preferences.filter(entry =>
    MEMORY_FIELDS[entry?.field]?.values?.includes(entry.value) && entry.subject === 'self' && entry.source === 'user_confirmed' && validTime(entry, now))
    .map(({ field, value, createdAt, expiresAt }) => ({ field, value, subject: 'self', source: 'user_confirmed', createdAt, expiresAt })) : []
  const feedback = Array.isArray(value?.feedback) ? value.feedback.filter(entry =>
    entry?.subject === 'self' && entry.source === 'user_confirmed' && validTime(entry, now) && safeId(entry.targetId)
    && (entry.type === 'product' && ['prefer', 'less'].includes(entry.value)
      || entry.type === 'plan' && ['helpful', 'adjust'].includes(entry.value)))
    .map(({ type, targetId, value, createdAt, expiresAt }) => ({ type, targetId, value, subject: 'self', source: 'user_confirmed', createdAt, expiresAt })) : []
  return {
    preferences: [...new Map(preferences.slice(-12).map(entry => [entry.field, entry])).values()],
    feedback: [...new Map(feedback.slice(-40).map(entry => [entry.type + entry.targetId, entry])).values()].slice(-20),
  }
}

export function readMemory(now = Date.now()) {
  try {
    const stored = readJsonValue(MEMORY_KEY, null)
    if (!stored || stored.version !== 1) return empty()
    const value = normalizeMemory(stored.value, now)
    if (JSON.stringify(value) !== JSON.stringify(stored.value)) writeVersioned(MEMORY_KEY, value)
    return value
  } catch { return empty() }
}

function save(value) {
  if (!writeVersioned(MEMORY_KEY, value)) throw new Error('记忆格式来自其他版本，未覆盖现有数据。')
  return value
}

export function rememberPreference(field, value, subject = 'self', now = Date.now()) {
  if (subject !== 'self' || !MEMORY_FIELDS[field]?.values.includes(value)) throw new Error('只能确认保存本人的有效偏好。')
  const current = readMemory(now)
  const entry = { field, value, subject: 'self', source: 'user_confirmed', createdAt: now, expiresAt: now + MEMORY_TTL_MS }
  return save({ ...current, preferences: [...current.preferences.filter(item => item.field !== field), entry] })
}

export function rememberFeedback(type, targetId, value, subject = 'self', now = Date.now()) {
  const entry = { type, targetId, value, subject, source: 'user_confirmed', createdAt: now, expiresAt: now + MEMORY_TTL_MS }
  if (normalizeMemory({ feedback: [entry] }, now).feedback.length !== 1) throw new Error('反馈未通过格式或主体检查。')
  const current = readMemory(now)
  return save({ ...current, feedback: [...current.feedback.filter(item => item.type !== type || item.targetId !== targetId),
    { ...entry, source: 'user_confirmed' }].slice(-20) })
}

export function removeMemoryEntry(kind, key, now = Date.now()) {
  const current = readMemory(now)
  if (kind === 'preference') current.preferences = current.preferences.filter(entry => entry.field !== key)
  else current.feedback = current.feedback.filter(entry => entry.type + ':' + entry.targetId !== key)
  return save(current)
}

export function clearMemory() {
  removeStoredValue(MEMORY_KEY)
  return empty()
}

export function memoryContext(memory, subject = 'self', now = Date.now()) {
  if (subject !== 'self') return { profile: {}, productPreferences: [] }
  const current = normalizeMemory(memory, now)
  return {
    profile: Object.fromEntries(current.preferences.map(entry => [entry.field, entry.value])),
    productPreferences: current.feedback.filter(entry => entry.type === 'product')
      .map(entry => ({ productId: entry.targetId, preference: entry.value })),
  }
}
