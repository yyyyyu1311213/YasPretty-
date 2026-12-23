import { useState } from 'react'
import { Lock, Unlock, RefreshCw } from 'lucide-react'
export default function PlanControls({step,controls}) {
  const {adjust,status,lockedSteps,setLockedSteps}=controls
  const locked=lockedSteps.includes(step.id),busy=status==='loading'
  const run=(type,value,productId)=>adjust({type,targetStep:step.id,value,productId})
  return <div className="plan-adjust-actions">
    <button type="button" disabled={busy} aria-pressed={locked} onClick={()=>setLockedSteps(list=>locked?list.filter(id=>id!==step.id):[...list,step.id])}>{locked?<Unlock size={13}/>:<Lock size={13}/>} {locked?'解除锁定':'锁定'}{step.category}</button>
    <button type="button" disabled={locked||busy} onClick={()=>run(step.status==='skipped'?'restore':'skip')}>{step.status==='skipped'?'恢复':'跳过'}{step.category}</button>
    {step.status!=='skipped' && <>
      {step.primaryProductId && <button type="button" disabled={locked||busy} onClick={()=>run('cheaper')}><RefreshCw size={13}/> 换更便宜的{step.category}</button>}
      {step.id==='lips' && <button type="button" disabled={locked||busy} onClick={()=>run('color','低饱和日常豆沙方向，先少量试色')}>改为日常唇色</button>}
      {step.id==='base' && <button type="button" disabled={locked||busy} onClick={()=>run('finish','柔雾')}>底妆改柔雾</button>}
      {step.id==='eyes-brows' && <button type="button" disabled={locked||busy} onClick={()=>run('actions',['眼线'])}>省略眼线</button>}
    </>}
  </div>
}
export function PlanOverview({plan,controls}) {
  const [budget,setBudget]=useState('')
  const [replacements,setReplacements]=useState({})
  const [minutes,setMinutes]=useState('')
  const {status,error,lastChange,adjust,cancel}=controls
  return <section className="plan-overview" aria-label="调整当前方案">
    <strong>当前方案 · 第 {plan.version} 版</strong>
    {plan.budgetSummary && <p>主选历史参考价合计 ¥{(plan.budgetSummary.totalCents/100).toFixed(2)} · {plan.budgetSummary.limitCents===null?'未设上限':`整套上限 ¥${(plan.budgetSummary.limitCents/100).toFixed(2)}`}。记录日期 {plan.budgetSummary.priceDates.filter(Boolean).join('、') || '暂无'}。{plan.budgetSummary.label}</p>}
    <div className="plan-adjust-actions">
      <label>新整套预算<input type="number" min="0" max="100000" step="0.01" value={budget} onChange={e=>setBudget(e.target.value)} /></label>
      <button type="button" disabled={status==='loading'||budget===''} onClick={()=>adjust({type:'budget',value:Number(budget)})}>重新核算预算</button>
      <label>新时间（分钟）<input type="number" min="1" max="240" value={minutes} onChange={e=>setMinutes(e.target.value)} /></label>
      <button type="button" disabled={status==='loading'||minutes===''} onClick={()=>adjust({type:'time',value:Number(minutes)})}>调整时间</button>
      {status==='loading' && <button type="button" onClick={cancel}>取消本次调整</button>}
    </div>
    <details><summary>同时切换多个备选</summary>
      {plan.steps.filter(s=>s.alternativeProductIds.length).map(s=><label key={s.id} style={{display:'block'}}>{s.category}
        <select aria-label={'组合替换'+s.category} disabled={status==='loading'||controls.lockedSteps.includes(s.id)} value={replacements[s.id] || ''} onChange={e=>setReplacements(v=>({...v,[s.id]:e.target.value}))}>
          <option value="">保留主选</option>{s.alternativeProductIds.map((id,i)=><option key={id} value={id}>备选 {i+1}</option>)}
        </select></label>)}
      <button type="button" className="plan-switch" disabled={status==='loading'||Object.values(replacements).filter(Boolean).length<2} onClick={()=>{
        const selected=Object.fromEntries(Object.entries(replacements).filter(([,v])=>v))
        adjust({type:'replace',targetStep:Object.keys(selected)[0],replacements:selected})
      }}>核算并应用组合替换</button>
    </details>
    {error && <p role="alert">{error} 原方案仍可查看。</p>}
    {error && controls.retryAction && <button type="button" className="plan-switch" onClick={()=>adjust(controls.retryAction)}>重试本次调整</button>}
    {lastChange && <p role="status">已更新 {lastChange.changes.map(c=>plan.steps.find(s=>s.id===c.stepId)?.category || '方案条件').join('、')}，保留 {lastChange.preservedSteps.length} 个步骤。</p>}
  </section>
}
