import { postJson } from '../../lib/api/client'
import { PLAN_ENDPOINT } from '../../lib/api/endpoints'
import { createApiError } from '../../lib/api/errors'

export function planReference(plan) {
  return plan?.context ? {...plan.context,id:plan.id,version:plan.version} : undefined
}
export async function requestAdjustment(plan, action, signal) {
  const reference=planReference(plan)
  if(!reference)throw createApiError('请先在当前会话生成一份方案。')
  const {data}=await postJson(`${PLAN_ENDPOINT}/${encodeURIComponent(plan.id)}/adjust`,{reference,...action},
    (response,data)=>createApiError(data?.error?.message||'调整失败，请重试。',data?.error?.code),signal)
  if(data?.status!=='adjusted')throw createApiError(data?.unmet?.join(' ')||'原方案保持不变。')
  if(data.plan?.parentPlanId!==plan.id||data.plan.version!==plan.version+1||data.plan.context?.sessionId!==reference.sessionId||data.plan.context?.subject!==reference.subject||data.plan.context?.taskId!==reference.taskId)throw createApiError('返回的方案版本不匹配，请重试。')
  return data
}
