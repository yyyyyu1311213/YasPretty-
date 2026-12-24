import { currentPreferences, editTaskCondition } from '../workbenchConditions.js'
import { restartRequested, taskQueryForSubject, outsideScope, deniesProducts } from '../dialogue-policy.js'
import { conditionChanges,applyChanges } from '../condition-policy.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { clearAssistantConversation, clearLegacyCredentials } from '../../../lib/storage/clearUserData'
import { readVersioned } from '../../../lib/storage/migrations'
import { readTaskState, writeTaskState, writeVersioned, removeStoredValue } from '../../../lib/storage/storageClient'
import { LEGACY_MESSAGES_KEY, LEGACY_PROFILE_KEY, MESSAGES_KEY, PROFILE_KEY, TASK_STATE_KEY } from '../../../lib/storage/storageKeys'
import { requestAssistant } from '../assistantApi'
import { cleanErrorMessage, exclusionsFor, extractProfile, localMakeupReply, localReply } from '../assistantUtils'
import { canRecommendOffline, detectIntent, needsOnlineResearch } from '../intentUtils'
import { beginnerFollowup, readBeginnerContext } from '../beginnerContext'
import { publicProducts as products } from '../../../data/public-catalog'
import { extractRequestConditions } from '../profileUtils.js'
import { prepareTaskContext, isConditionCorrection } from '../task-context.js'
import { normalizeTaskState, transitionTaskState } from '../task-state.js'
import { assessSkin, readSkinObservation, observationFromChoice, skinConditions, skinConversationContext,
  skinObservationFromQuestion, skinQuestionSpec, needsBaseSkinGuidance, isSkinQuestion, isSkinUncertain, isSkinSkip,
  asksSkinGuidance, skinChoiceFromReply, leavesSkinGuidance, advanceSkinObservation } from '../skinObservation'

const welcomeMessage = {
  id: 'welcome',
  role: 'assistant',
  content: '嗨，我是小Y。先用一句话告诉我你想解决什么；我会结合你的需求继续提问或给出建议。',
  productIds: [],
}

const legacyRouteQuestion = () => ({ flowId: 'xiaoy-guided-intake-v1', step: 1, route: null, selections: [],
  options: [
    { label: '男生自然修饰', value: 'natural_refinement' },
    { label: '女生彩妆', value: 'daily_makeup' },
    { label: '按需求搭配、不区分性别', value: 'neutral_makeup' },
    { label: '先按原问题直接回答', value: 'route-direct' },
  ] })

function questionForMessage(message) {
  if (message?.question) return message.question
  if (message?.role === 'assistant' && /请选择(?:你的)?性别|选择(?:你的)?性别|性别.*引导流程/.test(message.content || '')) {
    return legacyRouteQuestion()
  }
  return null
}

function restoreLegacyQuestion(message) {
  const question = questionForMessage(message)
  if (!question || message?.question) return message
  return { ...message, question }
}

function createMessage(role, content, productIds = [], sources = [], question = undefined, skinGuidance = false, beginnerContext = undefined, metadata = {}) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role,
    content,
    productIds,
    sources,
    ...(question ? { question } : {}),
    ...(skinGuidance ? { skinGuidance: true } : {}),
    ...(beginnerContext ? { beginnerContext } : {}),
    ...(metadata.intent ? { intent: metadata.intent } : {}),
    ...(metadata.sessionOnly ? { sessionOnly: true } : {}),
    ...(metadata.answerMode ? { answerMode: metadata.answerMode } : {}),
    ...(['self','other','unknown'].includes(metadata.subject) ? { subject: metadata.subject } : {}),
    ...(metadata.knowledgeEvidence ? { knowledgeEvidence: metadata.knowledgeEvidence } : {}),
    ...(metadata.coverage ? { coverage: metadata.coverage } : {}),
    ...(metadata.dialogueDecision ? { dialogueDecision: metadata.dialogueDecision } : {}),
    ...(metadata.focusProducts?.length ? { focusProducts: metadata.focusProducts } : {}),
    ...(/^trace-[a-f0-9-]{36}$/.test(metadata.traceId || '') ? { traceId: metadata.traceId } : {}),
    ...(metadata.requestId ? { requestId: metadata.requestId } : {}),
  }
}

function withoutPrivatePrompts(task) {
  if (!task) return task
  const result = { ...task, pending: null, continuation: null }
  if (task.suspended) result.suspended = withoutPrivatePrompts(task.suspended)
  return result
}

function readConversation() {
  const saved = readVersioned(MESSAGES_KEY, LEGACY_MESSAGES_KEY, [welcomeMessage])
  if (!Array.isArray(saved) || !saved.length) return [welcomeMessage]
  return saved.filter((message) => message && ['user', 'assistant'].includes(message.role) && typeof message.content === 'string').map((message) => {
    if (message?.id === 'welcome') return welcomeMessage
    return restoreLegacyQuestion(message)
  })
}

export function useAssistant({ visualAnalysis = null, onClearVisualAnalysis, planBridge, remembered = { profile: {}, productPreferences: [] } } = {}) {
  const [messages, setMessages] = useState(readConversation)
  const [profile, setProfile] = useState(() => { const value = readVersioned(PROFILE_KEY, LEGACY_PROFILE_KEY, {}); return value && typeof value === 'object' && !Array.isArray(value) ? value : {} })
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState('ready')
  const [activeModel, setActiveModel] = useState('')
  const [activity, setActivity] = useState('小Y正在识别需求并查询...')
  const [taskState, setTaskState] = useState(() => normalizeTaskState(readTaskState(TASK_STATE_KEY, null),products.map(p=>p.id)))
  const messageEndRef = useRef(null)
  const sendLockRef = useRef(false)
  const messagesRef = useRef(messages)
  messagesRef.current = messages
  const completedQuestionsRef = useRef(new Set())
  const sessionRef = useRef(null)
  const requestRef = useRef(null)
  const privacyScope = JSON.stringify([visualAnalysis, remembered])
  const privacyScopeRef = useRef(privacyScope)
  privacyScopeRef.current = privacyScope
  if (!sessionRef.current) sessionRef.current = `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

  useEffect(() => {
    const pending = requestRef.current
    if (pending && pending.privacyScope !== privacyScope) {
      requestRef.current = null
      pending.controller.abort()
      sendLockRef.current = false
      setBusy(false)
      setMessages(current => [...current, createMessage('assistant', '偏好或视觉上下文已改变，已停止接收旧回答。请按当前条件重新提问。')])
    }
  }, [privacyScope])

  useEffect(() => () => { requestRef.current?.controller.abort(); requestRef.current = null }, [])

  useEffect(() => {
    clearLegacyCredentials()
  }, [])

  useEffect(() => {
    writeVersioned(PROFILE_KEY, profile)
  }, [profile])

  useEffect(() => {
    writeVersioned(MESSAGES_KEY, messages.filter(message => !message.sessionOnly).slice(-20))
  }, [messages])

  useEffect(() => {
    if (messages.some(message => message.sessionOnly)) removeStoredValue(TASK_STATE_KEY)
    else if (taskState) writeTaskState(TASK_STATE_KEY, taskState)
  }, [taskState, messages])

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages, busy])

  const profileTags = useMemo(() => Object.values(profile).filter(Boolean).length, [profile])

  function updateCondition(name, value) {
    setTaskState(state => editTaskCondition(state, name, value))
    // Reapply edits made while a reply was in flight, without reviving its old subject.
    if (requestRef.current) requestRef.current.edits.push([name, value])
  }

  async function sendMessage(value, selectedValue = '', questionId = '', retry = null) {
    const text = value.trim()
    if (restartRequested(text)) return resetConversation()
    if (!text || sendLockRef.current) return
    const visibleMessages = messagesRef.current
    const rawHistory = retry?.messages || (visibleMessages.at(-1)?.retry ? visibleMessages.slice(0, -2) : visibleMessages)
    const history = rawHistory.map(restoreLegacyQuestion)
    const activeQuestion = history.at(-1)
    const activeQuestionData = questionForMessage(activeQuestion)
    if (selectedValue && !retry && visibleMessages.at(-1)?.id !== activeQuestion?.id) return
    if (selectedValue && (activeQuestion?.role !== 'assistant' || !activeQuestionData
      || questionId && activeQuestion.id !== questionId || completedQuestionsRef.current.has(activeQuestion.id)
      || !activeQuestionData.options.some(({ value }) => value === selectedValue))) return
    sendLockRef.current = true
    const attemptId = `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const requestContext = { edits: [], attemptId, sessionId: sessionRef.current, revision: taskState?.revision || 0, controller: new AbortController() }
    requestRef.current = requestContext
    const isCurrentAttempt = () => requestRef.current?.attemptId === attemptId && requestContext.sessionId===sessionRef.current
    const intentHint = detectIntent(text)
    const external = needsOnlineResearch(text, intentHint) || /天气|气温|降雨/.test(text)
    const personalRequest = !external && (['catalog_recommendation', 'makeup_plan'].includes(intentHint)
      || Boolean(activeQuestionData) || isConditionCorrection(text) || /帮我选|搭配|选妆|适合我/.test(text))
    const prepared = prepareTaskContext(taskState, text, history, personalRequest ? { ...profile, ...remembered.profile } : profile)
    const clearVisual = Boolean(visualAnalysis && (prepared.changed || prepared.ended || conditionChanges(text).changes.visualDenied))
    const useVisual = Boolean(visualAnalysis && !external && !clearVisual && prepared.allowVisual && /眉|眼|鼻|唇|脸型|修容|腮红|妆容|面部|妆面|风格/.test(text))
    const useMemory = personalRequest && prepared.subject === 'self' && (Object.keys(remembered.profile).length > 0 || remembered.productPreferences.length > 0)
    const privateHistory = history.some(message => message.sessionOnly)
    const privateContinuation = !external && prepared.subject === 'self' && !prepared.switched && privateHistory
      && Boolean(activeQuestionData || taskState?.continuation || taskState?.pending?.awaiting)
    const sessionOnly = useVisual || useMemory || privateContinuation
    const sentPrivacyScope = clearVisual ? JSON.stringify([null, remembered]) : privacyScope
    requestContext.privacyScope = sentPrivacyScope
    if (clearVisual) { privacyScopeRef.current = sentPrivacyScope; onClearVisualAnalysis?.() }
    // A private prompt may contain a feature label or a remembered answer.
    // Never replay its free text outside the current site-only turn.
    const safeTask = privateHistory && !privateContinuation
      ? withoutPrivatePrompts(prepared.changed ? prepared.taskState : taskState)
      : prepared.changed ? prepared.taskState : taskState
    const context = skinConversationContext(prepared.messages)
    const bridge=planBridge?.current
    const resetPlan = prepared.changed || prepared.ended || prepared.restart || prepared.switched
    if (resetPlan) bridge?.reset()
    const planEpoch = bridge?.currentEpoch()
    const planContext=bridge && prepared.subject!=='unknown' ? {...bridge.context,subject:prepared.subject} : null
    const currentPlan=!resetPlan && bridge?.reference?.subject===prepared.subject ? bridge.reference : undefined
    const choice = selectedValue || skinChoiceFromReply(text, context?.question)
    const hasObservation = Object.keys(readSkinObservation(text)).length > 0
    const skinTurn = context && !leavesSkinGuidance(text) && (isSkinQuestion(context.question)
      || (choice && context.baseSelection) || isSkinUncertain(text) || isSkinSkip(text) || asksSkinGuidance(text) || hasObservation)
    const guidedTurn = activeQuestionData?.flowId === 'xiaoy-guided-intake-v1' && !leavesSkinGuidance(text)
    const beginnerTurn = Boolean(beginnerFollowup(text) && readBeginnerContext(history))
    const otherSubject = prepared.subject !== 'self'
    const scopedText = taskQueryForSubject(text,prepared.subject)
    const explicitSkin = Boolean(readSkinObservation(text).explicit)
    const keepProfile = selectedValue || guidedTurn || beginnerTurn || (skinTurn && !explicitSkin)
    const personal = prepared.profile
    const canExtract = !otherSubject && !keepProfile && !outsideScope(text) && !/假设|假如|可能|不确定|不是我的/.test(text)
    // Confirmed memory is a fallback, never copied into legacy conversation storage.
    const savedNext = canExtract ? extractProfile(text, profile) : { ...profile }
    const effective = otherSubject ? {} : currentPreferences(personal, prepared.taskState)
    const nextProfile = canExtract ? extractProfile(text, effective) : effective
    if (/预算不限|取消预算/.test(text)) {
      delete savedNext.budget
      delete nextProfile.budget
    }
    setInput('')
    if (otherSubject && /这些是我.{0,6}的情况|不是我的/.test(text)) {
      const corrected={...profile}
      for(const key of Object.keys(taskState?.conditions||{})) if(corrected[key]===taskState.conditions[key]) delete corrected[key]
      setProfile(corrected)
    }
    if (!selectedValue && !guidedTurn && !beginnerTurn && (!skinTurn || explicitSkin) && !otherSubject) setProfile(savedNext)
    const userMessage = createMessage('user', text)
    if (sessionOnly) userMessage.sessionOnly = true
    setMessages((current) => retry ? current.filter(({ id }) => id !== retry.id) : [...current, userMessage])
    setBusy(true)
    setActivity('小Y正在组织回答...')
    try {
      if (globalThis.navigator?.onLine === false) throw new TypeError('浏览器已断网')
      const transport = prepared.changed || otherSubject || prepared.restart || prepared.ended || taskState ? prepared.transportMessages : history
      const result = await requestAssistant({ ...(planContext?{planContext,currentPlan,lockedPlanSteps:currentPlan ? bridge.lockedSteps : []}:{}), text: selectedValue || text,
        messages: transport.filter(message => !message.sessionOnly && message.answerMode!=='search' && !message.sources?.some(s=>s.kind==='web')), profile: nextProfile,
        signal: requestContext.controller.signal,
        ...(sessionOnly ? { useSiteRules: true } : {}),
        ...(useMemory && remembered.productPreferences.length ? { productPreferences: remembered.productPreferences } : {}),
        ...(safeTask ? { taskState: safeTask } : {}), ...(useVisual ? { visualAnalysis } : {}) })
      if (!isCurrentAttempt()) return
      if (privacyScopeRef.current !== sentPrivacyScope) return
      const accepted=normalizeTaskState(result.taskState,products.map(p=>p.id))
      if (result.taskState && (!accepted || accepted.revision!==requestContext.revision+1 || accepted.subject!==prepared.subject)) {
        throw Object.assign(new Error('任务状态已失效，请重试'),{code:'INVALID_TASK_STATE'})
      }
      if(result.plan && bridge && (result.plan.context?.subject!==prepared.subject || !bridge.acceptPlan(result.plan,result.planAdjustment,planEpoch,prepared.subject)))throw Object.assign(new Error('方案版本已变化，请重试。'),{code:'INVALID_TASK_STATE'})
      if (activeQuestionData) completedQuestionsRef.current.add(activeQuestion.id)
      setMessages((current) => [...current, createMessage('assistant', result.text, result.productIds, result.sources, result.question,
        result.knowledgeEvidence?.some(({ id }) => id === 'self-reported-skin-type'), result.beginnerContext,
        { knowledgeEvidence: result.knowledgeEvidence, intent: result.intent, answerMode: result.answerMode, coverage: result.coverage, dialogueDecision: result.dialogueDecision, focusProducts: result.taskState?.focusProducts || result.productIds,
          traceId: result.traceId, requestId: result.requestId, subject: prepared.subject, sessionOnly })])
      const nextTask = accepted || transitionTaskState(taskState, { query: selectedValue || text, response: result })
      setTaskState(resetPlan ? nextTask : requestContext.edits.reduce(
        (state, [name, value]) => editTaskCondition(state, name, value), nextTask))
      setMode(result.answerMode === 'local' ? result.intent && result.intent !== 'catalog_recommendation' ? 'ready' : 'local'
        : result.answerMode === 'weather' || result.sources.some((source) => source.kind === 'weather') ? 'weather'
          : result.sources.some((source) => source.kind === 'web') ? 'web'
            : result.answerMode === 'clarification' ? 'ready' : result.sources.length ? 'knowledge' : 'ai')
      setActiveModel(result.model)
    } catch (error) {
      if (!isCurrentAttempt()) return
      if (privacyScopeRef.current !== sentPrivacyScope) return
      if (error.code==='INVALID_TASK_STATE') {
        setMessages(current=>[...current,{...createMessage('assistant',error.message),...(sessionOnly ? {sessionOnly} : {}),retry:{text,selectedValue,questionId,kind:'followup'}}])
        setMode('error')
        return
      }
      if (prepared.changed) setTaskState(prepared.taskState)
      const veto = conditionChanges(text).changes
      if (veto.networkDenied || veto.weatherDenied || veto.visualDenied || veto.productsDenied) {
        const safe = prepared.taskState || transitionTaskState(null,{query:'',response:{intent:'clarification'}})
        const conditions = {...safe.conditions}
        for (const key of ['networkDenied','weatherDenied','visualDenied','productsDenied']) if(veto[key]) conditions[key]=true
        setTaskState({...safe,conditions,subject:prepared.subject,revision:requestContext.revision})
      }
      // A failed attempt must not advance the accepted task revision. The
      // confirmed snapshot remains available for a distinct retry attempt.
      // These rules run only after transport/service failure; online intent belongs to the server.
      const observation = choice ? observationFromChoice(choice, skinObservationFromQuestion(context?.question))
        : readSkinObservation(text, skinObservationFromQuestion(context?.question))
      const progress = skinTurn ? advanceSkinObservation(context.question, choice || text) : null
      const assessment = progress?.assessment || (skinTurn ? assessSkin(observation, isSkinSkip(text) || choice === 'route-direct') : null)
      const skinChoice = assessment ? { ...skinConditions(assessment), sensitive: assessment.sensitive || nextProfile.skin === '敏感肌' } : null
      const fallbackQuery = progress?.initialQuery || (skinTurn ? context.initialQuery : scopedText)
      const needsInitialSkin = !otherSubject && !context && needsBaseSkinGuidance(text, { ...nextProfile, ...prepared.taskState?.conditions })
      const intent = !outsideScope(text) && !deniesProducts(text) && detectIntent(text)!=='unsupported_sensitive' && prepared.taskState?.goal?.intent === 'catalog_recommendation' && isConditionCorrection(text) ? 'catalog_recommendation' : detectIntent(fallbackQuery)
      const errorMessage = cleanErrorMessage(error.message)
      const offline = globalThis.navigator?.onLine === false || error instanceof TypeError
      const reason = offline ? '网络不可用' : '这次没有收到完整回答'
      const failedMessage = (...args) => ({ ...createMessage(...args), subject: prepared.subject, ...(sessionOnly ? { sessionOnly } : {}),
        ...(/^trace-[a-f0-9-]{36}$/.test(error.traceId || '') ? { traceId: error.traceId } : {}),
        ...(error.requestId ? { requestId: error.requestId } : {}) })
      const acceptLocal = (message, taskConditions = {}) => {
        setTaskState(transitionTaskState(prepared.taskState, { prepared: true, query: text, validProductIds: products.map(p => p.id),
          response: { intent, answerMode: message.question ? 'clarification' : 'local', answer: message.content,
            guidedQuestion: message.question, taskConditions, coverage: [{ status: 'answered', productIds: message.productIds }] } }))
        return message
      }
      if (prepared.act==='pause') {
        const message=acceptLocal(failedMessage('assistant','好的，已暂停当前任务。'))
        setMessages(current=>[...current,message])
        setMode('ready')
      } else if (prepared.ended) {
        const message = acceptLocal(failedMessage('assistant', '好的，这个流程已结束。可以直接提出新的问题。'))
        setMessages(current => [...current, message])
        setMode('ready')
      } else if (intent === 'unsupported_sensitive') {
        setMessages(current=>[...current,failedMessage('assistant','无法提供诊断、身份或敏感属性推断。如有不适，请停止使用并咨询合格专业人员。')])
        setMode('ready')
      } else if (intent === 'off_topic') {
        const message = acceptLocal(failedMessage('assistant', '这个我先不展开啦，我主要陪你解决美妆、肤质、妆容和产品选择的问题。想聊底妆、选色号、化妆手法，随时问我。'))
        setMessages((current) => [...current, message])
        setMode('ready')
      } else if (/红肿|刺痛|破损|皮肤破|明显不适/.test(text)) {
        setMessages((current) => [...current, failedMessage('assistant', '先停止使用让你不适的产品，并咨询合格专业人员。现在有明显不适，先暂停上妆和产品推荐。')])
        setMode('ready')
      } else if (needsInitialSkin) {
        const spec = skinQuestionSpec('oil')
        const question = { flowId: 'xiaoy-guided-intake-v1', step: 1, route: 'general', selections: [], initialQuery: text, options: spec.options }
        const message = acceptLocal(failedMessage('assistant', `${reason}，我先用本地肤质引导帮你判断，暂不推荐产品。${spec.answer}`, [], [], question, true))
        setMessages((current) => [...current, message])
        setMode('local')
      } else if (intent === 'clarification') {
        setMessages((current) => [...current, failedMessage('assistant', '只知道性别还无法判断你想解决什么问题，我也不会按性别直接挑产品。你可以告诉我想了解的品类或遇到的具体问题。')])
        setMode('local')
      } else if (beginnerTurn || guidedTurn && !isSkinQuestion(activeQuestionData)) {
        const failed = failedMessage('assistant', `${reason}，这次${beginnerTurn ? '追问' : '选择'}还没处理完。已保留原问题和“${text}”，可以重试，也可以直接输入新的要求。`)
        failed.retry = { text, selectedValue, questionId: activeQuestion.id, ...(beginnerTurn ? { kind: 'followup' } : {}) }
        setMessages((current) => [...current, failed])
        setMode('error')
      } else if (progress?.question) {
        const message = acceptLocal(failedMessage('assistant', `${reason}，可以继续本地观察。\n\n${progress.answer}`, [], [], progress.question, true))
        setMessages((current) => [...current, message])
        setMode('local')
      } else if (skinTurn && !context.baseSelection) {
        setMessages((current) => [...current, failedMessage('assistant', `${reason}。${assessment.summary}`, [], [], undefined, true)])
        setMode('local')
      } else if ((intent === 'catalog_recommendation' && (canRecommendOffline(fallbackQuery) || prepared.taskState?.goal?.category)) || skinTurn && context.baseSelection || intent === 'greeting_help' || intent === 'makeup_plan') {
        const taskConditions = extractRequestConditions(scopedText, prepared.taskState?.conditions || {})
        applyChanges(taskConditions,conditionChanges(scopedText,prepared.taskState?.conditions))
        taskConditions.excludedBrands = exclusionsFor(scopedText, taskConditions.excludedBrands || [])
        if(/换一款/.test(text)&&prepared.taskState?.focusProducts?.length)taskConditions.excludedProductIds=[prepared.taskState.focusProducts[0]]
        const result = intent === 'makeup_plan' ? localMakeupReply(fallbackQuery, nextProfile) : localReply(fallbackQuery, nextProfile, { ...taskConditions, ...skinChoice,
          ...(useMemory ? { productPreferences: remembered.productPreferences } : {}) })
        const message = acceptLocal(failedMessage('assistant', `${reason}，我先给你一条本地建议。\n\n${assessment ? `${assessment.summary}\n\n` : ''}${result.text}`, result.products.map((p) => p.id), [], undefined, Boolean(assessment)), { ...taskConditions, ...skinChoice })
        setMessages((current) => [...current, message])
        setMode('local')
      } else {
        const message = error.code === 'WEATHER_PROVIDER_UNAVAILABLE'
          ? `今天的天气我这边没查到：${errorMessage}。我不会用猜测或旧资料代替实时天气；可以先按肤质和场景给你建议。`
          : needsOnlineResearch(text, intent)
            ? `现在没查到实时信息：${errorMessage}。我不会用未经确认的信息冒充最新结果；可以先问不依赖实时信息的美妆建议。`
            : `这次没有收到完整回答：${errorMessage}。可以稍后重试，或先问我不依赖实时信息的美妆问题。`
        const failed = failedMessage('assistant', message)
        failed.retry = { text, selectedValue, questionId: activeQuestion?.id, kind: 'followup' }
        setMessages((current) => [...current, failed])
        setMode('error')
      }
      setActiveModel('')
    } finally {
      if (isCurrentAttempt()) {
        requestRef.current = null
        sendLockRef.current = false
        setBusy(false)
      }
    }
  }

  function retryMessage(id) {
    const current = messagesRef.current
    const failed = current.at(-1)
    if (failed?.id !== id || !failed.retry || sendLockRef.current) return
    const { text, selectedValue, questionId } = failed.retry
    return sendMessage(text, selectedValue, questionId, { id, messages: current.slice(0, -2) })
  }

  function resetConversation() {
    planBridge?.current?.reset()
    sessionRef.current = `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    requestRef.current?.controller.abort()
    requestRef.current = null
    sendLockRef.current = false
    onClearVisualAnalysis?.()
    clearAssistantConversation()
    completedQuestionsRef.current.clear()
    setMessages([welcomeMessage])
    setProfile({})
    setBusy(false)
    setMode('ready')
    setActivity('小Y正在识别需求并查询...')
    setActiveModel('')
    setTaskState(null)
  }

  function focusProduct(product) {
    if(!sendLockRef.current && taskState?.dialogue?.displayed.includes(product.id)) {
      setTaskState({...taskState,focusProducts:[product.id],revision:taskState.revision+1})
    }
  }

  return { messages, profile, updateCondition, focusProduct, taskState, input, setInput, busy, mode, activeModel, activity, messageEndRef, profileTags, sendMessage, retryMessage, resetConversation }
}
