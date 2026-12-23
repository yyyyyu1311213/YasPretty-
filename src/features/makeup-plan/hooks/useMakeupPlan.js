import { applyTaskRestrictions, formConditions } from '../../assistant/workbenchConditions'
import { requestAdjustment } from '../adjustmentApi'
import { useEffect, useState } from 'react'
import { requestMakeupPlan } from '../makeupPlanApi'
import { legacyToForm, toPlanPayload } from '../makeupPlanUtils'

export function useMakeupPlan(profile, context, conditions, onConditionChange, productPreferences = [], privacyScope = '') {
  const [form, setForm] = useState(() => legacyToForm(profile))
  const [plan, setPlan] = useState(null)
  const [status, setStatus] = useState('ready')
  const [error, setError] = useState('')
  const [lastChange,setLastChange]=useState(null)
  const [retryAction,setRetryAction]=useState(null)
  const [pending]=useState(()=>({epoch:0,controller:null}))
  const [lockedSteps,setLockedSteps]=useState([])
  function cancel(){pending.epoch++;pending.controller?.abort();setStatus('ready')}
  function reset(){pending.shared=null;cancel();setForm(legacyToForm({}));setPlan(null);setLastChange(null);setError('');setLockedSteps([]);setRetryAction(null)}
  // Capture at chat dispatch, after any subject reset. A later workbench action wins.
  const currentEpoch = () => pending.epoch
  function acceptPlan(next,adjustment=null,epoch=pending.epoch,subject=context?.subject){
    if(epoch!==pending.epoch || (subject && next?.context?.subject!==subject))return false
    if(!next || context && (next.context?.sessionId!==context.sessionId || next.context?.taskId!==context.taskId))return false
    if(adjustment && (next.parentPlanId!==plan?.id || next.version!==plan?.version+1))return false
    cancel()
    if (!adjustment) setLockedSteps([])
    setRetryAction(null)
    setPlan(next)
    setLastChange(adjustment)
    setStatus('success')
    setError('')
    return true
  }
  useEffect(()=>()=>{pending.epoch++;pending.controller?.abort()},[pending])
  useEffect(() => {
    if (pending.privacyScope !== undefined && pending.privacyScope !== privacyScope) {
      cancel()
      if (pending.privacyScope && plan?.context?.subject === 'self') {
        setPlan(null)
        setLastChange(null)
        setLockedSteps([])
        setRetryAction(null)
      }
    }
    pending.privacyScope = privacyScope
  }, [privacyScope])
  useEffect(() => {
    if (!context) return
    const key = JSON.stringify([context.subject, context.sessionId, context.taskId])
    if (pending.scope && key !== pending.scope) {
      if (!plan || plan.context?.subject !== context.subject || plan.context?.sessionId !== context.sessionId
        || plan.context?.taskId !== context.taskId) reset()
    }
    pending.scope = key
  }, [context?.subject, context?.sessionId, context?.taskId])
  async function adjust(action){
    if(!plan)return
    setRetryAction(action)
    const epoch=++pending.epoch
    pending.controller?.abort();pending.controller=new AbortController()
    setStatus('loading');setError('')
    try{
      const result=await requestAdjustment(plan,{lockedSteps,...action},pending.controller.signal)
      if (epoch !== pending.epoch) return
      if (!acceptPlan(result.plan,result,epoch)) throw new Error('方案版本已变化，请重试。')
      if (action.type === 'budget') onConditionChange?.('budgetTotal', String(action.value))
      if (action.type === 'time') onConditionChange?.('minutes', String(action.value))
      if (action.targetStep === 'eyes-brows' && ['actions','restore'].includes(action.type)) {
        onConditionChange?.('noLiner', result.plan.inputsSnapshot.makeupRequest.rejectedActions.includes('眼线'))
      }
    }catch(e){if(epoch===pending.epoch){setStatus('error');setError(e.message || '调整失败，请重试。')}}
  }

  const shared = conditions ? formConditions(profile, conditions) : null
  const syncKey = JSON.stringify(shared)
  useEffect(() => {
    if (!shared) {
      setForm(current => ({ ...current, ...legacyToForm(profile) }))
      return
    }
    const previous = pending.shared
    pending.shared = shared
    const changed = Object.entries(shared).filter(([name, value]) => previous?.[name] !== value)
    setForm(current => {
      const patch = Object.fromEntries(changed)
      // Leave a partially typed decimal alone when it represents the same amount.
      for (const name of ['budgetTotal','baseBudget','itemBudget']) {
        if (patch[name] && current[name] && Number(patch[name]) === Number(current[name])) delete patch[name]
      }
      return { ...current, ...patch }
    })
  }, [syncKey, profile?.skin, profile?.finish, profile?.budget, context?.subject, context?.sessionId])

  function update(name, value) {
    onConditionChange?.(name, value)
    setForm((current) => ({ ...current, [name]: value }))
  }

  function togglePriority(value) {
    setForm((current) => ({
      ...current,
      priorities: current.priorities.includes(value)
        ? current.priorities.filter((item) => item !== value)
        : [...current.priorities, value].slice(0, 4),
    }))
  }

  async function createPlan(event) {
    event.preventDefault()
    const epoch=++pending.epoch
    pending.controller?.abort();pending.controller=new AbortController()
    setStatus('loading')
    setError('')
    try {
      const payload=toPlanPayload(form)
      if (context?.subject === 'self' && privacyScope) payload.useSiteRules = true
      if (context?.subject === 'self' && productPreferences.length) payload.userProfile.productPreferences = productPreferences
      if (conditions) applyTaskRestrictions(payload, conditions)
      if(context){payload.context=context;payload.userProfile.finishMode='preference'}
      const plan = await (context ? requestMakeupPlan(payload,pending.controller.signal) : requestMakeupPlan(payload))
      if(epoch!==pending.epoch)return
      if (!acceptPlan(plan, null, epoch)) throw new Error('当前方案与请求不匹配，请重新生成。')
    } catch (requestError) {
      if(epoch!==pending.epoch)return
      setStatus('error')
      setError(requestError.message || '方案服务暂时不可用。')
    }
  }

  return { form, plan, status, error, update, togglePriority, createPlan,adjust,cancel,reset,acceptPlan,currentEpoch,lastChange,lockedSteps,setLockedSteps:next=>{pending.epoch++;setLockedSteps(next)},retryAction }
}
