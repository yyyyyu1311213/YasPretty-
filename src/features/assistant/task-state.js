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
    status: value.status, subject: value.subject, goal, conditions, conditionMeta, focusProducts, pending, progress, suspended }
}

function extractConditionUpdate(text, revision) {
  const update = {}
  const meta = {}
  const set = (key, value) => { update[key] = value; meta[key] = { source: 'explicit', scope: 'task', modifiedRevision: revision } }
  const budget = String(text).match(/(?:预算(?:改成|改为|换成|调整为|是)?\s*)[¥￥]?\s*(\d{1,6})\s*(?:元|块)?/)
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

export function transitionTaskState(previousValue, { query, response, validProductIds = [], now = Date.now() } = {}) {
  const previous = normalizeTaskState(previousValue, validProductIds)
  const text = boundedText(query, 2000)
  const revision = (previous?.revision || 0) + 1
  const resume = /回到刚才|继续刚才|恢复(?:推荐|任务)/.test(text) && previous?.suspended
  if (resume) return { ...previous.suspended, revision, status: 'active', suspended: null }
  const explicitPause = /先不聊这个|先不说这个|暂停一下|换个话题|换个问题/.test(text)
  const explicitEnd = /结束(?:这个)?(?:任务|流程)|不用继续了|到这里就好/.test(text)
  const other = /帮(?:我)?(?:朋友|同事|家人|别人)|给(?:朋友|同事|家人|别人)/.test(text)
  const update = extractConditionUpdate(text, revision)
  const intent = response?.intent || ''
  const topicSwitch = explicitPause || explicitEnd || (previous && intent === 'external_question'
    && /天气|新闻|电脑|手机|API|历史|数学|旅游/.test(text))
  let base
  if (topicSwitch && previous) {
    const { suspended: ignored, ...previousTask } = previous
    const suspended = previousTask
    base = { schemaVersion: TASK_STATE_VERSION, taskId: `task-${now}-${Math.random().toString(36).slice(2, 8)}`, revision,
      status: explicitEnd ? 'completed' : explicitPause ? 'paused' : 'active', subject: 'unknown', goal: { intent: '', category: '' }, conditions: {}, conditionMeta: {},
      focusProducts: [], pending: null, progress: { flow: '', step: 0, completed: [] }, suspended }
    if (explicitPause || explicitEnd) return base
  } else base = previous || { schemaVersion: TASK_STATE_VERSION, taskId: `task-${now}-${Math.random().toString(36).slice(2, 8)}`, revision: 0,
    status: 'active', subject: 'unknown', goal: { intent: '', category: '' }, conditions: {}, conditionMeta: {}, focusProducts: [], pending: null,
    progress: { flow: '', step: 0, completed: [] }, suspended: null }
  const conditions = { ...base.conditions }
  const conditionMeta = { ...base.conditionMeta }
  if (update.update.removeExcludedBrand) {
    conditions.excludedBrands = (conditions.excludedBrands || []).filter((item) => item !== update.update.removeExcludedBrand)
    conditionMeta.excludedBrands = update.meta.excludedBrands || { source: 'explicit', scope: 'task', modifiedRevision: revision }
  }
  for (const [key, value] of Object.entries(update.update)) {
    if (key === 'removeExcludedBrand') continue
    conditions[key] = key === 'excludedBrands' && !update.update.removeExcludedBrand
      ? [...new Set([...(conditions[key] || []), ...value])] : value
    conditionMeta[key] = update.meta[key]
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
  const nextStatus = failed ? base.status : response?.answerMode === 'clarification' && question ? 'awaiting_input'
    : explicitEnd ? 'completed' : /先不聊|暂停/.test(text) ? 'paused' : 'active'
  return { schemaVersion: TASK_STATE_VERSION, taskId: base.taskId, revision, status: nextStatus,
    subject: other ? 'other' : /我(?:的|是|想|要)|给我/.test(text) ? 'self' : base.subject,
    goal: { intent: intent || base.goal.intent, category: update.update.category || conditions.category || base.goal.category }, conditions, conditionMeta, focusProducts,
    pending: failed ? base.pending : question ? { kind: 'guided', prompt: (response.answer || '').slice(0, 200), awaiting: true }
      : null,
    progress: failed ? base.progress : beginner ? { flow: 'beginner', step: ['base','brow','eye-lip','daily','color','finish','done'].indexOf(beginner.lastStep) + 1,
      completed: ['base','brow','eye-lip','daily','color','finish'].slice(0, ['base','brow','eye-lip','daily','color','finish','done'].indexOf(beginner.lastStep)) }
    : question ? { ...base.progress, flow: 'guided-intake', step: question.step }
      : base.progress.flow === 'guided-intake' && (conditions.skinValues?.length || conditions.skinSkipped)
        ? { flow: '', step: 0, completed: [...new Set([...base.progress.completed, 'skin-observation'])].slice(-8) }
        : base.progress,
    suspended: base.suspended || null }
}
