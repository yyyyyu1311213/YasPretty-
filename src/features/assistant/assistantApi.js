import { postJson } from '../../lib/api/client'
import { ASSISTANT_ENDPOINT } from '../../lib/api/endpoints'
import { createApiError } from '../../lib/api/errors'
import { requestMakeupPlan as requestPlan } from '../makeup-plan/makeupPlanApi'
import { formatPlanReply, parseAssistantResult, planPayloadFromConversation, toPlainAssistantText } from './assistantUtils'

/**
 * @param {{text: string, messages: import('../../contracts/index.js').AssistantMessage[], profile: import('../../contracts/index.js').AssistantProfile, taskState?: import('../../contracts/index.js').TaskState}} request
 */
export async function requestAssistant({ text, messages, profile, taskState, visualAnalysis, planContext,currentPlan,lockedPlanSteps, productPreferences, useSiteRules, signal }) {
  const byteLength = (value) => new TextEncoder().encode(value).length
  const bounded = (value, limit = 3000) => {
    let result = String(value || '')
    while (byteLength(result) > limit) result = result.slice(0, Math.max(1, result.length - 80))
    return result
  }
  const { data } = await postJson(ASSISTANT_ENDPOINT, {
    query: text,
    ...(useSiteRules ? { useSiteRules: true } : {}),
    ...(planContext?{planContext}:{}),...(currentPlan?{currentPlan,lockedPlanSteps}:{}),
    profile,
    ...(productPreferences?.length ? { productPreferences } : {}),
    ...(taskState ? { taskState } : {}),
    ...(visualAnalysis ? { visualAnalysis } : {}),
    messages: messages.slice(-8).map((message) => ({ role: message.role,
      content: bounded(message.role === 'assistant' ? toPlainAssistantText(message.content) : message.content),
      ...(message.role === 'assistant' ? { productIds: (message.productIds || []).slice(0, 3), ...(message.focusProducts ? { focusProducts: message.focusProducts.slice(0, 3) } : {}), ...(message.question ? { question: message.question } : {}), ...(message.beginnerContext ? { beginnerContext: message.beginnerContext } : {}) } : {}) })),
  }, (response, data) => createApiError(
    data?.error?.message || `请求失败（${response.status}）`,
    data?.error?.code || 'REQUEST_FAILED',
    data?.error,
  ), signal)
  if (!data?.answer) throw createApiError('这次没有收到回答内容', undefined, data || {})
  return {
    ...parseAssistantResult(data.answer),
    ...(data.plan?{plan:data.plan,planAdjustment:data.planAdjustment}:{}),
    sources: data.sources || [],
    answerMode: data.answerMode || 'model',
    model: data.model || '',
    ...(/^trace-[a-f0-9-]{36}$/.test(data.traceId || '') ? { traceId: data.traceId } : {}),
    ...(data.requestId ? { requestId: data.requestId } : {}),
    ...(data.intent ? { intent: data.intent } : {}),
    ...(data.coverage ? { coverage: data.coverage } : {}),
    ...(data.knowledgeEvidence ? { knowledgeEvidence: data.knowledgeEvidence } : {}),
    ...(data.dialogueDecision ? { dialogueDecision: data.dialogueDecision } : {}),
    ...(data.guidedQuestion ? { question: data.guidedQuestion } : {}),
    ...(data.beginnerContext ? { beginnerContext: data.beginnerContext } : {}),
    ...(data.taskState ? { taskState: data.taskState } : {}),
  }
}

/**
 * 会话输入/输出适配；方案 HTTP 请求复用 makeup-plan 的唯一实现。
 * @param {{text: string, profile: import('../../contracts/index.js').AssistantProfile}} request
 */
export async function requestMakeupPlan({ text, profile }) {
  const plan = await requestPlan(planPayloadFromConversation(text, profile))
  return formatPlanReply(plan)
}
