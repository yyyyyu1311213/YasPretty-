import { normalizeContinuation, prepareTaskContext, isTaskEnd, taskSubject } from './task-context.js'
export const TASK_STATE_VERSION = 1
const MAX_TEXT = 240
const MAX_LIST = 12

function boundedText(value, max = MAX_TEXT) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}
export function normalizeTaskState(value, validProductIds = null) {
  if (!value || value.schemaVersion !== TASK_STATE_VERSION || typeof value.taskId !== 'string'
    || !Number.isInteger(value.revision) || value.revision < 0
    || !['active', 'awaiting_input', 'paused', 'completed'].includes(value.status)
    || !['self', 'other', 'unknown'].includes(value.subject)) return null
  const allowed = validProductIds ? new Set(validProductIds) : null
  const conditions = {}
  const conditionMeta = {}
  const sourceValues = ['explicit', 'profile', 'inferred']
  const scopes = ['task', 'profile']
  for (const [key, item] of Object.entries(value.conditions || {}).slice(0, 12)) {
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(key) || item === undefined || item === null) continue
    if (Array.isArray(item)) conditions[key] = item.slice(0, MAX_LIST).map((entry) => boundedText(entry)).filter(Boolean)
    else if (typeof item === 'number' && Number.isFinite(item)) conditions[key] = Math.max(0, Math.min(100000, item))
    else if (typeof item === 'string') conditions[key] = boundedText(item)
    else if (typeof item === 'boolean') conditions[key] = item
    else continue
    const meta = value.conditionMeta?.[key]
    conditionMeta[key] = {
      source: sourceValues.includes(meta?.source) ? meta.source : 'explicit',
      scope: scopes.includes(meta?.scope) ? meta.scope : 'task',
      modifiedRevision: Number.isInteger(meta?.modifiedRevision) ? Math.max(0, meta.modifiedRevision) : value.revision,
    }
  }
  const focusProducts = [...new Set((Array.isArray(value.focusProducts) ? value.focusProducts : [])
    .filter((id) => typeof id === 'string' && (!allowed || allowed.has(id))).slice(0, 3))]
  const goal = value.goal && typeof value.goal === 'object' ? {
    intent: boundedText(value.goal.intent, 40), category: boundedText(value.goal.category, 40),
  } : { intent: '', category: '' }
  const pending = value.pending && typeof value.pending === 'object' ? {
    kind: boundedText(value.pending.kind, 40), prompt: boundedText(value.pending.prompt, 200),
    awaiting: value.pending.awaiting === true,
  } : null
  const progress = value.progress && typeof value.progress === 'object' ? {
    flow: boundedText(value.progress.flow, 50), step: Math.max(0, Math.min(12, Number(value.progress.step) || 0)),
    completed: (Array.isArray(value.progress.completed) ? value.progress.completed : []).slice(0, 8).map((item) => boundedText(item, 50)),
  } : { flow: '', step: 0, completed: [] }
  let suspended = null
  if (value.suspended && typeof value.suspended === 'object' && !value.suspended.suspended) {
    const nested = normalizeTaskState({ ...value.suspended, suspended: null }, validProductIds)
    if (nested) {
      const { suspended: ignored, ...snapshot } = nested
      suspended = snapshot
    }
  }
  return { schemaVersion: TASK_STATE_VERSION, taskId: boundedText(value.taskId, 80), revision: value.revision,
    status: value.status, subject: value.subject, goal, conditions, conditionMeta, focusProducts, pending, progress, continuation: normalizeContinuation(value.continuation), suspended }
}

function extractConditionUpdate(text, revision) {
  const update = {}
  const meta = {}
  const set = (key, value) => { update[key] = value; meta[key] = { source: 'explicit', scope: 'task', modifiedRevision: revision } }
  const budget = String(text).match(/(?:预算(?:改成|改为|换成|调整为|给到|提高到|提到|上调到|调到|升到|是)?\s*)[¥￥]?\s*(\d{1,6})\s*(?:元|块)?/)
  if (budget) set('budget', Number(budget[1]))
  const skin = String(text).match(/油皮|混油皮|干皮|混干皮|敏感肌/)
  if (skin) set('skin', skin[0])
  const finish = String(text).match(/柔雾|哑光|水光|清透|自然光泽|轻薄/)
  if (finish) set('finish', finish[0])
  const scene = String(text).match(/通勤|面试|约会|拍照|日常|婚礼|舞台/)
  if (scene) set('scene', scene[0])
  const category = String(text).match(/粉底液|粉底|底妆|气垫|遮瑕|散粉|眉笔|眉粉|眼影|腮红|口红|唇膏/)
  if (category) set('category', category[0])
  const brandTokens = String(text).match(/(?:不要|排除|不考虑|不用排除)\s*([\p{Script=Han}A-Za-z0-9·＆&]{2,24})/u)
  if (brandTokens && /不要|排除|不考虑/.test(text)) set('excludedBrands', [...new Set([...(update.excludedBrands || []), brandTokens[1]])])
  const removeBrand = String(text).match(/不用排除\s*([\p{Script=Han}A-Za-z0-9·＆&]{2,24})/u)
  if (removeBrand) {
    const current = Array.isArray(update.excludedBrands) ? update.excludedBrands : []
    set('excludedBrands', current.filter((brand) => brand !== removeBrand[1]))
    update.removeExcludedBrand = removeBrand[1]
    delete meta.removeExcludedBrand
  }
  return { update, meta }
}

export function transitionTaskState(previousValue, { query, response, validProductIds = [], now = Date.now(), prepared = false } = {}) {
  const previous = normalizeTaskState(previousValue, validProductIds)
  const text = boundedText(query, 2000)
  const revision = (previous?.revision || 0) + 1
  const context = prepared ? { taskState: previous } : prepareTaskContext(previous, text)
  const intent = response?.intent || ''
  const explicitEnd = isTaskEnd(text)
  const base = context.taskState || { schemaVersion: TASK_STATE_VERSION, taskId: `task-${now}-${Math.random().toString(36).slice(2, 8)}`, revision: 0,
    status: 'active', subject: 'unknown', goal: { intent: '', category: '' }, conditions: {}, conditionMeta: {}, focusProducts: [], pending: null,
    progress: { flow: '', step: 0, completed: [] }, continuation: null, suspended: null }
  let conditionText = text.replace(/(?:，|,|；|;)\s*并?(?:请)?(?:解释|说明|讲讲|告诉我).+$/, '').replace(/^.*(?:什么是|是什么意思|为什么|原理).*$/, '')
  if (taskSubject(text, previous?.subject) === 'other') {
    conditionText = conditionText.split(/[，,；;]/).filter((clause) => !/我自己.{0,12}(?:肤质|油皮|干皮|混油|混干|敏感肌|出油)/.test(clause)).join('；')
  }
  const update = extractConditionUpdate(base.goal.intent === 'catalog_recommendation' && ['beauty_knowledge', 'external_question'].includes(intent) && !/^(?:预算|妆效|场景|肤质|排除)/.test(text) ? '' : conditionText, revision)
  // Discussion exclusions are not brand names. Catalog parsing below supplies
  // canonical brands; keep knowledge-only exclusions out of product filters.
  if (intent !== 'catalog_recommendation' && base.goal.intent !== 'catalog_recommendation') {
    delete update.update.excludedBrands
    delete update.update.removeExcludedBrand
    delete update.meta.excludedBrands
  }
  if (/不(?:想|要|接受|喜欢).{0,4}(?:画)?眼线/.test(text)) update.update.rejectedActions = ['眼线']
  else if (/现在(?:想|要)画眼线|取消(?:眼线)?排除/.test(text)) update.update.rejectedActions = []
  const conditions = { ...base.conditions }
  if (update.update.skin) { delete conditions.skinValues; delete conditions.skinLabel; delete conditions.skinSkipped }
  const conditionMeta = { ...base.conditionMeta }
  if (update.update.removeExcludedBrand) {
    conditions.excludedBrands = (conditions.excludedBrands || []).filter((item) => item !== update.update.removeExcludedBrand)
    conditionMeta.excludedBrands = update.meta.excludedBrands || { source: 'explicit', scope: 'task', modifiedRevision: revision }
  }
  for (const [key, value] of Object.entries(update.update)) {
    if (key === 'removeExcludedBrand') continue
    conditions[key] = key === 'excludedBrands' && !update.update.removeExcludedBrand
      ? [...new Set([...(conditions[key] || []), ...value])] : value
    conditionMeta[key] = update.meta[key] || { source: 'explicit', scope: 'task', modifiedRevision: revision }
  }
  if (response?.taskConditions?.skinSkipped || response?.taskConditions?.skinValues?.length) {
    delete conditions.skin
    delete conditionMeta.skin
  }
  for (const [key, value] of Object.entries(response?.taskConditions || {})) {
    if (value === undefined) continue
    conditions[key] = Array.isArray(value) ? value.slice(0, MAX_LIST) : value
    conditionMeta[key] = { source: 'explicit', scope: 'task', modifiedRevision: revision }
  }
  const coverage = response?.coverage || []
  const failed = coverage.length > 0 && coverage.every((item) => item.status === 'unavailable')
  const products = coverage.filter((item) => item.status !== 'unavailable').flatMap((item) => item.productIds || [])
  const acceptedProducts = [...new Set(products.filter((id) => validProductIds.includes(id)))].slice(0, 3)
  const focusProducts = acceptedProducts.length ? acceptedProducts : base.focusProducts
  const question = failed ? null : response?.guidedQuestion
  const beginner = failed ? null : response?.beginnerContext
  const nextStatus = explicitEnd ? 'completed' : failed ? base.status : response?.answerMode === 'clarification' && question ? 'awaiting_input'
    : explicitEnd ? 'completed' : /先不聊|暂停/.test(text) ? 'paused' : 'active'
  return { schemaVersion: TASK_STATE_VERSION, taskId: base.taskId, revision, status: nextStatus,
    subject: taskSubject(text, base.subject),
    goal: { intent: explicitEnd ? '' : question?.initialQuery && /推荐|选.*(?:粉底|底妆)/.test(question.initialQuery) ? 'catalog_recommendation' : base.goal.intent && ['beauty_knowledge', 'external_question', 'clarification'].includes(intent) ? base.goal.intent : intent || base.goal.intent, category: update.update.category || conditions.category || base.goal.category }, conditions, conditionMeta, focusProducts,
    pending: explicitEnd ? null : failed ? base.pending : question ? { kind: 'guided', prompt: (response.answer || '').slice(0, 200), awaiting: true }
      : beginner || intent === 'catalog_recommendation' ? null : base.pending,
    continuation: explicitEnd ? null : normalizeContinuation(question ? { question } : beginner ? { beginnerContext: beginner } : intent === 'catalog_recommendation' ? null : base.continuation),
    progress: failed ? base.progress : beginner ? { flow: 'beginner', step: ['base','brow','eye-lip','daily','color','finish','done'].indexOf(beginner.lastStep) + 1,
      completed: ['base','brow','eye-lip','daily','color','finish'].slice(0, ['base','brow','eye-lip','daily','color','finish','done'].indexOf(beginner.lastStep)) }
    : question ? { ...base.progress, flow: 'guided-intake', step: question.step }
      : base.progress.flow === 'guided-intake' && (conditions.skinValues?.length || conditions.skinSkipped)
        ? { flow: '', step: 0, completed: [...new Set([...base.progress.completed, 'skin-observation'])].slice(-8) }
        : base.progress,
    suspended: explicitEnd ? null : base.suspended || null }
}
