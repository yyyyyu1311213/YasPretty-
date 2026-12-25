import { planReference } from '../../makeup-plan/adjustmentApi'
import {
  ChevronRight,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import AssistantMessages from './AssistantMessages'
import { currentPreferences } from '../workbenchConditions'
import ProfileSummary, { preferenceRows } from './ProfileSummary'
import { useAssistant } from '../hooks/useAssistant'
import { useLocalMemory } from '../../memory/useLocalMemory'
import { visualFeatureOptions } from '../../../contracts/visualAnalysis'
import { memoryContext } from '../../memory/memoryStore'
import MemoryControls from '../../memory/MemoryControls'
import MakeupWorkbench from '../../makeup-plan/components/MakeupWorkbench'
import PlanResult from '../../makeup-plan/components/PlanResult'
import { useMakeupPlan } from '../../makeup-plan/hooks/useMakeupPlan'
import '../assistant.css'

const quickPrompts = [
  '我是混油皮，想要柔雾通勤底妆',
  '请介绍一个美妆库里没有的护肤成分问题',
  '预算 400 元以内，想要高遮瑕',
  '帮我比较 NARS 超方瓶和雅诗兰黛持妆粉底液',
]

const visualPromptBuilders = {
  brow: (label) => `${label}还能怎么画？给我日常和更有风格的两种建议`,
  eyes: (label) => `${label}怎么画眼妆？请把步骤说清楚`,
  eyeSpacing: (label) => `${label}的眼妆重点是什么？`,
  nose: (label) => `${label}怎么修饰更自然？`,
  lips: (label) => `${label}怎么画唇妆？给我两种风格`,
  contour: (label) => `${label}的腮红和修容怎么画？`,
}

export function visualFollowupPrompts(visualAnalysis) {
  const features = Object.entries(visualAnalysis?.features || {}).filter(([, feature]) => feature?.label
    && !['unknown','occluded'].includes(feature.code) && feature.source !== 'unknown'
    && (!visualAnalysis.qualityIssues?.length || feature.source === 'user'))
  if (!features.length) return []
  return [
    '结合这些面部特征，给我一个日常妆容方向',
    ...features.flatMap(([id, feature]) => visualPromptBuilders[id] ? [visualPromptBuilders[id](feature.label)] : []),
  ].slice(0, 3)
}

export function VisualAnalysisContext({ visualAnalysis, busy = false, onChoose, onClear, onCorrect }) {
  if (!visualAnalysis) return null
  const labels = Object.entries(visualAnalysis.features || {}).filter(([, feature]) => feature?.label)
  const prompts = visualFollowupPrompts(visualAnalysis)
  return <section className="xiaoy-visual-context" aria-labelledby="xiaoy-visual-context-title">
    <div className="xiaoy-visual-context__header">
      <Sparkles size={19} aria-hidden="true" />
      <div>
        <strong id="xiaoy-visual-context-title">已读取本次视觉分析</strong>
        <span>小Y会在你没有另行说明时参考这些特征；你在问题里的描述始终优先。照片估算未标定置信度，不能作为测色或诊断。</span>
      </div>
      <button className="xiaoy-visual-context__clear" type="button" onClick={onClear} aria-label="清除视觉分析上下文" title="清除视觉分析上下文"><X size={16} /></button>
    </div>
    {visualAnalysis.qualityIssues?.length > 0 && <p role="status">画质或姿态存在问题，自动估算暂不参与建议。你确认修正的部位仍可作为自述参考。</p>}
    <div className="xiaoy-visual-context__tags" aria-label="已读取的面部特征">
      {labels.length ? labels.map(([id, feature]) => <span key={id}>{feature.label} · {feature.source === 'user' ? '本人修正' : feature.source === 'geometry' ? '照片估算' : '信息不足'}</span>) : <span>暂无可用特征</span>}
    </div>
    <div className="xiaoy-visual-context__corrections" aria-label="纠正视觉分析">
      {Object.entries(visualAnalysis.features || {}).filter(([, feature]) => feature?.label).map(([id, feature]) => <label key={id}>{feature.label}
        <select value={visualAnalysis.corrections?.[id] || feature.code} disabled={busy} onChange={(event) => onCorrect?.(id, event.target.value)} aria-label={`纠正${feature.label}`}>
          {Object.entries(visualFeatureOptions(id)).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </select>
      </label>)}
    </div>
    {prompts.length > 0 && <div className="xiaoy-visual-context__prompts" aria-label="视觉分析快捷追问">
      {prompts.map((prompt) => <button type="button" key={prompt} disabled={busy} onClick={() => onChoose?.(prompt)}>{prompt}<ChevronRight size={14} aria-hidden="true" /></button>)}
    </div>}
    <small><ShieldCheck size={13} aria-hidden="true" />{visualAnalysis.processingLocation === 'yaspretty-server' ? '本站服务端分析' : '浏览器本地分析'} · 本轮只使用结构化特征摘要，不包含照片和原始关键点。离开小Y后清除摘要。</small>
  </section>
}

export default function XiaoYAssistant({ onOpenProduct, visualAnalysis, onClearVisualAnalysis, onCorrectVisual }) {
  const memory = useLocalMemory()
  const remembered = memoryContext(memory.memory)
  const planBridge=useRef(null)
  const session=useRef(null)
  if(!session.current)session.current=globalThis.crypto.randomUUID()
  const { messages, profile: savedProfile, taskState, focusProduct, input, setInput, busy, mode, activeModel, activity, messageEndRef, updateCondition, sendMessage, retryMessage, resetConversation } = useAssistant({ visualAnalysis, onClearVisualAnalysis, planBridge, remembered })
  const other=Boolean(taskState && taskState.subject!=='self')
  const conditions = taskState?.status === 'completed' ? {} : taskState?.conditions || {}
  const profile = currentPreferences({ ...savedProfile, ...remembered.profile }, taskState)
  const rows = preferenceRows(profile, conditions)
  const context={sessionId:session.current,subject:other?'other':'self',taskId:'workbench'}
  const memoryScope = Object.keys(remembered.profile).length || remembered.productPreferences.length ? JSON.stringify(remembered) : ''
  const workbench=useMakeupPlan(profile,context,conditions,updateCondition,other ? [] : remembered.productPreferences,memoryScope)
  const {form,plan,status:planStatus,error:planError,update,togglePriority,createPlan}=workbench
  planBridge.current={context,lockedSteps:workbench.lockedSteps,reference:planReference(plan),acceptPlan:workbench.acceptPlan,currentEpoch:workbench.currentEpoch,reset:workbench.reset}
  const planSectionRef = useRef(null)

  function restartConversation() {
    session.current=globalThis.crypto.randomUUID()
    resetConversation()
  }

  useEffect(() => {
    // Leave the current control in place during local edits.
    if (plan?.version === 1 && planStatus === 'success') {
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      planSectionRef.current?.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'start' })
    }
  }, [plan, planStatus])

  return (
    <section className="xiaoy-page content-section">
      <div className="xiaoy-heading">
        <div>
          <p className="eyebrow"><Sparkles size={14} /> YASPRETTY AI BEAUTY ADVISOR</p>
          <h1>和小Y一起，找到适合你的妆容方向。</h1>
          <p>先用一句话描述你想解决的问题，小Y会结合需求继续引导；肤质、肤色或色调不清楚也可以边聊边选。</p>
        </div>
        <div className="xiaoy-heading-actions">
          <span className={`xiaoy-mode ${mode}`}>{mode === 'weather' ? '天气数据' : mode === 'web' ? '联网思考' : mode === 'knowledge' ? '美妆知识' : mode === 'ai' ? activeModel || '对话' : mode === 'local' ? '为你挑选' : mode === 'tool' ? '实时工具' : mode === 'error' ? '连接异常' : '已就绪'}</span>
          <button onClick={restartConversation} aria-label="重新开始" title="重新开始"><RefreshCw size={18} /></button>
        </div>
      </div>

      <div className="xiaoy-layout">
        <aside className="xiaoy-sidebar">
          <div className="xiaoy-avatar"><span>Y</span><div><b>小Y</b><small>YasPretty Beauty Advisor</small></div></div>
          <div className="xiaoy-profile-group">
            <ProfileSummary profile={profile} rows={rows} />
            <p className="xiaoy-profile-count">{other ? '正在为他人提供建议，未使用本人偏好' : '当前使用 '+rows.length+' 项偏好'}</p>
            <MemoryControls key={context.subject} controls={memory} subject={other ? 'other' : 'self'} />
          </div>
          <div className="xiaoy-privacy"><ShieldCheck size={17} /><p><b>你的偏好由你掌控</b><span>当前条件用于本次对话和方案，“重新开始”清除对话和任务。本机记忆请单独撤回。</span></p></div>
        </aside>

        <MakeupWorkbench cancel={workbench.cancel} form={form} status={planStatus} error={planError} update={update} togglePriority={togglePriority} createPlan={createPlan} />

        <div className="xiaoy-main">
          <VisualAnalysisContext visualAnalysis={other||taskState?.conditions?.visualDenied?null:visualAnalysis} busy={busy} onChoose={sendMessage} onClear={onClearVisualAnalysis}
            onCorrect={(id, code) => onCorrectVisual?.(id, code)} />
          <div className="xiaoy-chat">
            <AssistantMessages messages={messages} profile={profile} busy={busy} activity={activity} messageEndRef={messageEndRef} onOpenProduct={product=>{focusProduct(product); onOpenProduct(product)}} onChoose={sendMessage} onRetry={retryMessage} onFeedback={other ? undefined : memory.addFeedback} />

            {messages.length === 1 && messages[0].id !== 'welcome' && !messages[0].question && <div className="xiaoy-prompts">{quickPrompts.map((prompt) => <button key={prompt} onClick={() => sendMessage(prompt)}>{prompt}<ChevronRight size={15} /></button>)}</div>}

            <form className="xiaoy-composer" onSubmit={(event) => { event.preventDefault(); sendMessage(input) }}>
              <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="例如：我是混油皮，想找 500 元内的通勤底妆" aria-label="向小Y描述你的需求" disabled={busy} />
              <button type="submit" disabled={busy || !input.trim()} aria-label="发送" title="发送"><Send size={18} /></button>
            </form>
            <p className="xiaoy-disclaimer">推荐用于缩小选择范围，不替代线下试色或专业皮肤诊断。</p>
          </div>

          {plan && plan.context?.subject===context.subject && (
            <section className="xiaoy-plan-section" ref={planSectionRef} aria-label="生成的妆容方案">
              <PlanResult plan={plan} onOpenProduct={onOpenProduct} controls={workbench} onFeedback={other ? undefined : memory.addFeedback} />
            </section>
          )}
        </div>
      </div>
    </section>
  )
}
