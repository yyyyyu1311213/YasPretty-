import { beginnerFollowup } from './beginnerContext.js'
import { asksSkinGuidance, isSkinSkip, isSkinUncertain, readSkinObservation } from './skinObservation.js'

// One active subject and one explicitly resumable task; no unbounded history search.
export const isTaskResume = (text) => /回到刚才|继续刚才|恢复(?:推荐|任务)/.test(text)
export const isTaskEnd = (text) => /结束(?:这个)?(?:任务|流程|教程)|不用继续了|到这里就好|^结束$/.test(text)
export const isTaskSwitch = (text) => /先不聊这个|先不说这个|暂停一下|换个话题|换个问题/.test(text)
export const isConditionCorrection = (text) => /^(?:预算|肤质|皮肤|妆效|场景|排除|不要|不考虑|不用排除|不再排除|取消排除|改为|改成|想要(?:哑光|水光)|我是(?:干|油|混)|她是|他是)/.test(text)
export function taskSubject(text, previous = 'unknown') {
  if (/(?:帮|给|为)(?:我)?[^，。；,;]{0,12}(?:朋友|同事|家人|别人|妈妈|姐姐|妹妹)|^(?:她|他)(?:是|的|想|要)/.test(text)) return 'other'
  if (/换成我自己|给我自己|回到我自己|我自己的/.test(text)) return 'self'
  if (previous === 'other') return 'other'
  return /我(?:的|是|想|要)|给我/.test(text) ? 'self' : previous
}

export function prepareTaskContext(state, text, messages = [], profile = {}) {
  const resume = isTaskResume(text)
  const ended = isTaskEnd(text)
  const switched = isTaskSwitch(text) || /天气|气候|气温|温度|降不降温|升不升温|降温|升温|下雨|降雨|下雪|湿度|干燥|潮湿|干吗|新闻|电脑|手机|数学|旅游/.test(text) && !/化妆|妆容|拍照|粉底|底妆|眼影|卡粉|上妆/.test(text) || /^(?:你好|嗨|hello|hi)[！!。？?\s]*$/i.test(text) || /红肿|刺痛|破损/.test(text)
    || /^(?:现在|接着)?(?:帮|给|为).*(?:朋友|同事|家人|别人)/.test(text) && state?.subject !== 'other'
    || state?.subject === 'other' && taskSubject(text, 'other') === 'self'
  let task = state
  let history = messages
  if (resume && state?.suspended) {
    task = { ...state.suspended, suspended: null, status: 'active' }
    history = []
  } else if (ended || switched || state?.status === 'completed') {
    const { suspended: ignored, ...snapshot } = state || {}
    task = state ? { ...state, taskId: `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      status: ended ? 'completed' : 'active', subject: 'unknown', goal: { intent: '', category: '' }, conditions: {}, conditionMeta: {},
      focusProducts: [], pending: null, progress: { flow: '', step: 0, completed: [] },
      continuation: null, suspended: ended || state.status === 'completed' ? null : snapshot } : null
    history = []
  }
  const subject = taskSubject(text, task?.subject)
  if (task) task = { ...task, subject }
  const continuation = task?.continuation
  const question = continuation?.question
  const choice = question?.options?.some(({ label, value }) => [label, value].includes(text))
  const skinReply = asksSkinGuidance(text) || isSkinSkip(text) || isSkinUncertain(text) || Object.keys(readSkinObservation(text)).length
  const followup = beginnerFollowup(text)
  const aside = /什么是|是什么意思|解释|为什么|区别|原理/.test(text)
  if (aside) history = history.map(({ question: ignoredQuestion, beginnerContext: ignoredBeginner, ...message }) => message)
  if (continuation && !ended && !aside && (resume || choice || question && (skinReply || followup || isConditionCorrection(text)) || continuation.beginnerContext && followup)) {
    history = [...history, { role: 'assistant', content: task.pending?.prompt || '继续当前任务。',
      ...(question ? { question } : {}), ...(continuation.beginnerContext ? { beginnerContext: continuation.beginnerContext } : {}) }].slice(-8)
  }
  // Restore the retained product ordering through the existing resolver boundary.
  if (task?.focusProducts?.length && /第[一二三123](?:款|个)|前一款|后一款|这款|那款|它/.test(text)) {
    history = [...history, { role: 'assistant', content: '当前已确认的商品对象。', productIds: task.focusProducts }].slice(-8)
  }
  return { taskState: task, messages: history, profile: subject === 'other' ? {} : profile,
    resume, ended, switched, subject, missingResume: resume && !state?.suspended && !state?.continuation && !state?.focusProducts?.length && state?.goal?.intent !== 'catalog_recommendation' }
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
