import { beginnerFollowup } from './beginnerContext.js'
import { asksSkinGuidance, isSkinSkip, isSkinUncertain, readSkinObservation } from './skinObservation.js'


import { resolveSubject, dialogueAct, pauseRequested, resumeRequested, endRequested, restartRequested, outsideScope,
  deniesVisual, deniesNetwork, deniesWeather, changesCatalog } from './dialogue-policy.js'
export const isTaskResume = resumeRequested
export const isTaskEnd = endRequested
export const isTaskSwitch = text => pauseRequested(text) || /换个话题|换个问题/.test(text)
export const isConditionCorrection = changesCatalog
export const taskSubject = (text, subject) => resolveSubject(text,{subject}).subject
const boundary = /天气|气候|气温|温度|降不降温|升不升温|降温|升温|下雨|降雨|下雪|湿度|干燥|潮湿|干吗|新闻|电脑|手机|数学|旅游/
export function prepareTaskContext(state, text, messages = [], profile = {}) {
  const act = dialogueAct(text,state)
  const {subject,role,changed} = resolveSubject(text,state)
  const restart = restartRequested(text)
  const resume = isTaskResume(text) && !changed && state?.status!=='completed'
  const ended = isTaskEnd(text) || act==='cancel' && !state?.pending
  const switched = changed || restart || isTaskSwitch(text) || outsideScope(text)
    || boundary.test(text) && !/化妆|妆容|拍照|粉底|底妆|眼影|卡粉|上妆/.test(text) && !state?.dialogue?.city
    || /^(?:你好|嗨|hello|hi)[！!。？? ]*$/i.test(text) || /红肿|刺痛|破损/.test(text)
  let task = state
  let history = messages
  if(state) {
    const boundaryIndex=messages.findLastIndex(m=>m.role==='user' && (resolveSubject(m.content,state).changed || restartRequested(m.content)||endRequested(m.content)||isTaskSwitch(m.content)))
    if(boundaryIndex>=0) history=messages.slice(boundaryIndex+2)
  }
  const clear = ended || restart || state?.status==='completed'
  const snapshot = state?.suspended
  const canRestore = snapshot && snapshot.subject===subject && (subject!=='other' || snapshot.dialogue?.role===role) && snapshot.status!=='completed'
    && (!/推荐/.test(text) || snapshot.goal.intent==='catalog_recommendation')
    && (!/方案|通勤妆/.test(text) || snapshot.goal.intent==='makeup_plan')
  const permissions = {}
  for(const key of ['networkDenied','visualDenied','weatherDenied']) if(state?.conditions?.[key]) permissions[key]=true
  if (resume && canRestore) {
    task = { ...snapshot, revision:state.revision, conditions:{...snapshot.conditions,...permissions}, suspended:null, status:'active' }
    if (state.conditions.budgetCleared || state.conditions.skinSkipped) {
      task.conditions={...task.conditions}
      if (state.conditions.budgetCleared) {
        for (const key of ['budget','itemBudget','baseBudget','totalBudget','zeroBudget']) delete task.conditions[key]
        task.conditions.budgetCleared=true
      }
      if (state.conditions.skinSkipped) {
        for (const key of ['skin','skinValues','skinLabel']) delete task.conditions[key]
        task.conditions.skinSkipped=true
      }
    }
    history = []
  } else if (clear || switched) {
    const { suspended: ignored, ...retained } = state || {}
    task = state ? {schemaVersion:1, revision:state.revision, taskId:'task-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),
      status: ended ? 'completed' : 'active', subject, goal:{intent:'',category:''}, conditions:permissions,conditionMeta:{},
      focusProducts:[],pending:null,progress:{flow:'',step:0,completed:[]},continuation:null,
      suspended:clear || changed ? null : state.status==='paused' ? snapshot : retained } : null
    history = []
  } else if (subject==='other') {
    // Never replay an earlier self turn to a provider. Restore the structured question below.
    history = []
  }
  if (task) task = { ...task, subject }
  const effectiveProfile=subject!=='self' || restart ? {} : {...profile}
  if (task?.conditions?.budgetCleared || /预算不限/.test(text)) delete effectiveProfile.budget
  if (task?.conditions?.skinSkipped || /跳过肤质/.test(text)) delete effectiveProfile.skin
  const allowVisual = subject==='self' && !/其实我|按我的|更想要|不是.*眉/.test(text) && !deniesVisual(text) && !task?.conditions?.visualDenied
  const localOnly = deniesNetwork(text) || task?.conditions?.networkDenied && !/允许联网|可以联网/.test(text)
  const noWeather = deniesWeather(text) || task?.conditions?.weatherDenied && !/允许查天气|可以查天气/.test(text)
  if (task && !task.focusProducts?.length && !task.dialogue?.displayed?.length) {
    history = history.map(m => m.role==='assistant' && (m.productIds?.length || m.focusProducts?.length) ? {...m,productIds:[],focusProducts:[]} : m)
  }
  const transportMessages = history
  const continuation = task?.continuation
  const question = continuation?.question
  const choice = question?.options?.some(({ label, value }) => [label, value].includes(text))
  const skinReply = asksSkinGuidance(text) || isSkinSkip(text) || isSkinUncertain(text) || Object.keys(readSkinObservation(text)).length
  const followup = beginnerFollowup(text)
  const aside = /什么是|是什么意思|解释|为什么|区别|原理/.test(text)
  if (aside) history = history.map(({ question: ignoredQuestion, beginnerContext: ignoredBeginner, ...message }) => message)
  if (continuation && !ended && !aside && (resume || choice || question && (subject==='other' || skinReply || followup || isConditionCorrection(text)) || continuation.beginnerContext && followup)) {
    history = [...history, { role: 'assistant', content: task.pending?.prompt || '继续当前任务。',
      ...(question ? { question } : {}), ...(continuation.beginnerContext ? { beginnerContext: continuation.beginnerContext } : {}) }].slice(-8)
  }
  const ordered = task?.dialogue?.displayed?.length ? task.dialogue.displayed : task?.focusProducts
  const ordinal = /第[一二三123](?:款|个)|前[一两2]款|后[一两2]款|最后一个|这两|这两个|便宜一点的那个|刚推荐|上一个|上面那款|刚才那个|哪一款更/.test(text)
  const candidates = ordinal ? ordered : task?.focusProducts
  if (!question && candidates?.length && (ordinal || /这款|那款|它|另一个版本/.test(text))) {
    history = [...history, { role:'assistant', content:'当前已确认的商品对象。', productIds:candidates }].slice(-8)
  }
  return { taskState: task, transportMessages, messages: history, profile:effectiveProfile, act, role, changed, restart, allowVisual, localOnly, noWeather,
    resume, ended, switched, subject, missingResume: resume && !canRestore && !state?.continuation && !state?.focusProducts?.length && !['makeup_plan','catalog_recommendation'].includes(state?.goal?.intent) }
}

// Optional v1 extension: old messages/profile envelopes remain unchanged. Invalid
// continuation metadata is dropped independently of the other task fields.
export function normalizeContinuation(value) {
  if (!value || typeof value !== 'object') return null
  const text = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : ''
  const list = (v, n) => Array.isArray(v) ? v.slice(0, n).filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 1000)) : []
  const routes = ['men', 'women', 'general', 'skin', 'plan']
  const q = value.question, b = value.beginnerContext
  if (q?.flowId === 'xiaoy-guided-intake-v1' && Number.isInteger(q.step) && q.step >= 1 && q.step <= 5 && Array.isArray(q.options)) {
    const options = q.options.slice(0, 6).filter((o) => o && text(o.label, 80) && text(o.value, 80)).map((o) => ({ label: text(o.label, 80), value: text(o.value, 80) }))
    if (options.length >= 2) return { question: { flowId: q.flowId, step: q.step, route: routes.includes(q.route) ? q.route : null,
      selections: list(q.selections, 4).map((x) => x.slice(0, 80)), initialQuery: text(q.initialQuery, 1000), updates: list(q.updates, 4), options } }
  }
  if (b?.version === 1 && text(b.initialQuery, 1000) && ['goal-base', 'goal-brow', 'goal-eye-lip', 'goal-daily'].includes(b.goal)
    && ['base', 'brow', 'eye-lip', 'daily', 'color', 'finish', 'done'].includes(b.lastStep)) {
    const conditions = {}
    for (const key of ['skin', 'finish', 'scene', 'category', 'coverage', 'tone']) if (text(b.conditions?.[key], 20)) conditions[key] = text(b.conditions[key], 20)
    if (Number.isFinite(b.conditions?.budget)) conditions.budget = Math.max(0, Math.min(100000, b.conditions.budget))
    if (Array.isArray(b.conditions?.excludedBrands)) conditions.excludedBrands = list(b.conditions.excludedBrands, 12).map((x) => x.slice(0, 120))
    return { beginnerContext: { version: 1, initialQuery: text(b.initialQuery, 1000), route: routes.includes(b.route) ? b.route : 'general', goal: b.goal,
      time: ['time-five', 'time-ten', 'time-learn'].includes(b.time) ? b.time : null, updates: list(b.updates, 4), conditions, lastStep: b.lastStep } }
  }
  return null
}
