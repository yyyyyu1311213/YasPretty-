import { conditionChanges } from './condition-policy.js'
import { resolveSubject, taskQueryForSubject, pauseRequested, restartRequested, dialogueAct } from './dialogue-policy.js'
import { normalizeContinuation, prepareTaskContext, isTaskEnd, taskSubject } from './task-context.js'
export const TASK_STATE_VERSION = 1
const MAX_TEXT = 240
const MAX_LIST = 12
const conditionType = Object.fromEntries(Object.entries({
  list:'categories skinValues excludedBrands rejectedActions excludedFinishes excludedIngredients brands',
  number:'budget itemBudget baseBudget totalBudget wearHours minutes requestedCount',
  boolean:'zeroBudget budgetCleared skinCleared toneCleared skinSkipped sensitive networkDenied weatherDenied visualDenied productsDenied longWear',
  string:'skin skinLabel category finish coverage scene tone targetStep preserveStep color skill form period cheek tZone',
}).flatMap(([type,keys])=>keys.split(' ').map(key=>[key,type])))
const topicPattern=/化妆刷|粉扑|卸妆|黑眼圈|遮瑕|鼻翼|补妆|眼影|眼线|睫毛|眉毛|眉笔|眉粉|眼妆|口红|唇妆|唇釉|腮红|修容|高光|试色|粉底|定妆|妆前|底妆|奶油肌|肤质|化妆/
function normalizeDialogue(value={}, allowed) {
  const list=entries=>Array.isArray(entries)?entries:[]
  return {
    role:boundedText(value?.role,10),topic:boundedText(value?.topic,24).match(topicPattern)?.[0]||'',
    city:/^[\p{Script=Han}a-zA-Z ]{2,40}$/u.test(value?.city||'')?value.city:'',
    day:['今天','明天','后天'].includes(value?.day)?value.day:'',
    displayed:[...new Set(list(value?.displayed).filter(id=>typeof id==='string' && (!allowed||allowed.has(id))))].slice(0,3),
    planSteps:list(value?.planSteps).slice(0,12).map(v=>boundedText(v,30)).filter(Boolean),
    aside:value?.aside===true,attempts:[1,2].includes(value?.attempts)?value.attempts:0,
  }
}

function boundedText(value, max = MAX_TEXT) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}
export function normalizeTaskState(value, validProductIds = null) {
  if (!value || value.schemaVersion !== TASK_STATE_VERSION || typeof value.taskId !== 'string'
    || !value.taskId.trim() || !Number.isSafeInteger(value.revision) || value.revision>=Number.MAX_SAFE_INTEGER || value.revision < 0
    || !['active', 'awaiting_input', 'paused', 'completed'].includes(value.status)
    || !['self', 'other', 'unknown'].includes(value.subject)) return null
  const allowed = validProductIds ? new Set(validProductIds) : null
  const conditions = {}
  const conditionMeta = {}
  const sourceValues = ['explicit', 'profile', 'inferred']
  const scopes = ['task', 'profile']
  for (const [key, item] of Object.entries(value.conditions || {}).slice(0, 42)) {
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(key) || item === undefined || item === null) continue
    const type = conditionType[key]
    if (!type || (type==='list' ? !Array.isArray(item) : typeof item!==type)) continue
    if (type==='string' && item.length>40) continue
    if (value.subject==='other' && value.conditionMeta?.[key]?.source==='profile') continue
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
    if (nested && nested.subject===value.subject && (nested.subject!=='other' || nested.dialogue.role===value.dialogue?.role)) {
      const { suspended: ignored, ...snapshot } = nested
      suspended = snapshot
    }
  }
  return { schemaVersion: TASK_STATE_VERSION, taskId: boundedText(value.taskId, 80), revision: value.revision,
    dialogue:normalizeDialogue(value.dialogue,allowed), status: value.status, subject: value.subject, goal, conditions, conditionMeta, focusProducts, pending, progress, continuation: normalizeContinuation(value.continuation), suspended }
}

function extractConditionUpdate(text, revision) {
  const update = {}
  const meta = {}
  const set = (key, value) => { update[key] = value; meta[key] = { source: 'explicit', scope: 'task', modifiedRevision: revision } }
  const finish = String(text).match(/柔雾|哑光|水光|清透|自然光泽|奶油肌|轻薄/)
  if (finish && !/不要|不喜欢|不想要|避开|不接受/.test(text)) set('finish', finish[0] === '水光' ? '自然光泽' : finish[0])
  const scene = String(text).match(/通勤|面试|约会|拍照|日常|婚礼|舞台|正式活动|夏季|秋冬|答辩|长时间带妆/)
  if (scene) set('scene', scene[0])
  const category = String(text).match(/粉底液|粉底|底妆|气垫|遮瑕|散粉|眉笔|眉粉|眼影|腮红|口红|唇膏/)
  if (category) set('category', category[0])
  const brandTokens = String(text).match(/(?:排除|不考虑)\s*([\p{Script=Han}A-Za-z0-9·＆&]{2,24})/u)
  if (brandTokens && !/成分|酒精|哑光|香精|皮|妆效|天气|粉底|气垫/.test(brandTokens[1])) set('excludedBrands', [...new Set([...(update.excludedBrands || []), brandTokens[1]])])
  const removeBrand = String(text).match(/不用排除\s*([\p{Script=Han}A-Za-z0-9·＆&]{2,24})/u)
  if (removeBrand) {
    const current = Array.isArray(update.excludedBrands) ? update.excludedBrands : []
    set('excludedBrands', current.filter((brand) => brand !== removeBrand[1]))
    update.removeExcludedBrand = removeBrand[1]
    delete meta.removeExcludedBrand
  }
  return { update, meta }
}

export function createTaskState(subject, now = Date.now()) {
  return { schemaVersion: TASK_STATE_VERSION, taskId: `task-${now}-${Math.random().toString(36).slice(2, 8)}`, revision: 0,
    status: 'active', subject, goal: { intent: '', category: '' }, conditions: {}, conditionMeta: {}, focusProducts: [], pending: null,
    progress: { flow: '', step: 0, completed: [] }, continuation: null, suspended: null }
}

export function transitionTaskState(previousValue, { query, response, validProductIds = [], now = Date.now(), prepared = false } = {}) {
  const previous = normalizeTaskState(previousValue, validProductIds)
  const text = boundedText(query, 2000)
  const revision = (previous?.revision || 0) + 1
  const context = prepared ? { taskState: previous } : prepareTaskContext(previous, text)
  const intent = response?.intent || ''
  const explicitEnd = isTaskEnd(text) || dialogueAct(text,previous)==='cancel' && !previous?.pending
  const base = context.taskState || createTaskState('unknown', now)
  const scoped = taskQueryForSubject(text,taskSubject(text,base.subject))
  const conditionText = scoped.replace(/(?:，|,|；|;)\s*并?(?:请)?(?:解释|说明|讲讲|告诉我).+$/, '').replace(/^.*(?:什么是|是什么意思|为什么|原理).*$/, '')
  const update = extractConditionUpdate(base.goal.intent === 'catalog_recommendation' && ['beauty_knowledge', 'external_question'].includes(intent) && !/^(?:预算|妆效|场景|肤质|排除)/.test(text) ? '' : conditionText, revision)
  // A step name or a local shade description does not replace the plan's global goal.
  if (intent === 'plan_adjustment') {
    for (const key of ['category', 'scene', 'finish']) {
      if (key === 'scene' && /(?:场景|整套|全妆|方案).{0,6}(?:改成|换成|调整为)/.test(text)) continue
      delete update.update[key]
      delete update.meta[key]
    }
  }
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
    if (JSON.stringify(conditions[key])===JSON.stringify(value)) continue
    conditions[key] = Array.isArray(value) ? value.slice(0, MAX_LIST) : value
    conditionMeta[key] = { source: 'explicit', scope: 'task', modifiedRevision: revision }
  }
  const policy = conditionChanges(conditionText,base.conditions)
  const permissionDelta = conditionChanges(text).changes
  for (const key of ['networkDenied','weatherDenied','visualDenied','productsDenied']) {
    if (permissionDelta[key]!==undefined) policy.changes[key]=permissionDelta[key]
  }
  if (response?.taskConditions?.skinValues || response?.taskConditions?.skinSkipped) policy.clear=policy.clear.filter(key=>!['skinValues','skinLabel','skinSkipped'].includes(key))
  if (response?.taskConditions?.skinValues || response?.taskConditions?.skinSkipped) delete policy.changes.skin
  if (['product_fact','product_comparison'].includes(intent)) {
    for(const key of ['category','categories','finish','budget','skin']) {
      delete policy.changes[key]
      if(base.conditions[key]===undefined) delete conditions[key]
      else conditions[key]=base.conditions[key]
    }
  }
  for(const [key,value] of Object.entries(policy.changes)){
    conditions[key]=value
    conditionMeta[key]={source:'explicit',scope:'task',modifiedRevision:revision}
  }
  for (const key of policy.clear) delete conditions[key]
  for (const key of Object.keys(conditionMeta)) if(conditions[key]===undefined) delete conditionMeta[key]
  const coverage = response?.coverage || []
  // An empty catalog is a valid result after the user has answered intake.
  // Do not restore the earlier skin question just because no candidate qualified.
  const intakeAnswered = intent === 'catalog_recommendation' && base.pending?.kind === 'guided'
    && Boolean(conditions.skin || conditions.skinValues?.length || conditions.skinSkipped)
  const failed = !intakeAnswered && coverage.length > 0 && coverage.every((item) => item.status === 'unavailable')
  const products = coverage.filter((item) => item.status !== 'unavailable').flatMap((item) => item.productIds || [])
  const acceptedProducts = [...new Set(products.filter((id) => validProductIds.includes(id)))].slice(0, 3)
  const dialogue = normalizeDialogue(base.dialogue,new Set(validProductIds))
  const isCatalog=intent==='catalog_recommendation' || coverage.some(p=>p.intent==='catalog_recommendation')
  const isFact=['product_fact','product_comparison'].includes(intent)
  const knowledge=intent==='beauty_knowledge' || coverage.some(p=>p.intent==='beauty_knowledge')
  const aside=knowledge && !isCatalog && ['catalog_recommendation','product_comparison','product_fact'].includes(base.goal.intent) && /什么意思|什么是|是什么意思|原理/.test(text)
  const focusProducts=failed && products.length===0 && coverage.some(p=>p.productIds?.length) ? base.focusProducts : acceptedProducts.length || isCatalog || !aside && !isFact && intent!=='clarification' ? acceptedProducts : base.focusProducts
  if(isCatalog || isFact && !dialogue.displayed.length || intent==='makeup_plan') dialogue.displayed=acceptedProducts
  else if(!isFact && !aside && intent!=='clarification') dialogue.displayed=[]
  dialogue.role=resolveSubject(text,base).role
  dialogue.topic=knowledge ? /试色/.test(text)?'试色':text.match(topicPattern)?.[0] || dialogue.topic : ''
  dialogue.aside=aside
  dialogue.city=response?.weatherCity||''
  dialogue.day=dialogue.city ? response?.weatherDay||'今天':''
  if(response?.planSteps) dialogue.planSteps=response.planSteps.slice(0,12)
  else if(!['plan_adjustment','clarification'].includes(intent)) dialogue.planSteps=[]
  const tutorialMarkers = []
  if (dialogue.topic === '眼影' && /先用|先涂|颜色|配色/.test(text)) tutorialMarkers.push('eye-color')
  else if (/^(?:然后呢|下一步呢|接下来呢)/.test(text) && /眼影|眼线/.test(dialogue.topic)
      && !base.progress.completed.includes('after-eyes') && !base.progress.completed.includes('eye-color')) tutorialMarkers.push('after-eyes')
  const cancelled=['cancel','reject'].includes(dialogueAct(text,base))
  const asked=!cancelled && response?.answerMode==='clarification' && !['off_topic','unsupported_sensitive'].includes(intent)
  dialogue.attempts=asked ? Math.min(2,dialogue.attempts+1):0
  const question = failed ? null : response?.guidedQuestion || response?.question
  const beginner = failed ? null : response?.beginnerContext
  const nextStatus = explicitEnd ? 'completed' : failed ? base.status : asked && !pauseRequested(text) && !restartRequested(text) ? 'awaiting_input'
    : pauseRequested(text) ? 'paused' : 'active'
  const keepGoal=(aside || isFact || intent==='clarification' || intent==='plan_adjustment' || base.continuation && knowledge) && base.goal.intent
  const guidedCatalog=question?.initialQuery && /推荐|买|选.*(?:粉底|底妆|气垫)|粉底|气垫/.test(question.initialQuery)
  const goalIntent=explicitEnd||restartRequested(text)?'':guidedCatalog||isCatalog?'catalog_recommendation':keepGoal||intent
  return { schemaVersion: TASK_STATE_VERSION, taskId: base.taskId, revision, status: nextStatus, dialogue,
    subject: taskSubject(text, base.subject),
    goal: {intent:goalIntent,category:knowledge && !aside && update.update.category || conditions.category || base.goal.category}, conditions, conditionMeta, focusProducts,
    pending: explicitEnd || cancelled || pauseRequested(text) ? null : failed ? base.pending : question ? { kind: 'guided', prompt: (response.answer || '').slice(0, 200), awaiting: true }
      : asked && !restartRequested(text) ? {kind:'clarify',prompt:boundedText(response.answer,200),awaiting:true} : null,
    continuation: explicitEnd ? null : normalizeContinuation(question ? { question } : beginner ? { beginnerContext: beginner } : isCatalog || !knowledge ? null : base.continuation),
    progress: failed ? base.progress : knowledge && !beginner && !base.continuation ? {flow:'tutorial', step:dialogue.topic===base.dialogue?.topic?Math.min(12,base.progress.step+1):1,completed:tutorialMarkers} : beginner ? { flow: 'beginner', step: ['base','brow','eye-lip','daily','color','finish','done'].indexOf(beginner.lastStep) + 1,
      completed: ['base','brow','eye-lip','daily','color','finish'].slice(0, ['base','brow','eye-lip','daily','color','finish','done'].indexOf(beginner.lastStep)) }
    : question ? { ...base.progress, flow: 'guided-intake', step: question.step }
      : base.progress.flow === 'guided-intake' && (intakeAnswered || conditions.skinValues?.length || conditions.skinSkipped)
        ? { flow: '', step: 0, completed: [...new Set([...base.progress.completed, 'skin-observation'])].slice(-8) }
        : base.progress,
    suspended: explicitEnd ? null : base.suspended || null }
}
