import { useState } from 'react'
import { Bot, Copy, LoaderCircle, RotateCcw, UserRound } from 'lucide-react'
import { isSkinQuestion } from '../skinObservation'
import { products } from '../../../data/products'
import AssistantProduct from './AssistantProduct'
import SourceList from './SourceList'
import { toPlainAssistantText } from '../assistantUtils'

function TraceReference({ traceId }) {
  const [status, setStatus] = useState('')
  if (!/^trace-[a-f0-9-]{36}$/.test(traceId || '')) return null
  async function copy() {
    try { await navigator.clipboard.writeText(traceId); setStatus('已复制') }
    catch { setStatus('请选中编号后复制') }
  }
  return <details className="xiaoy-sources xiaoy-trace">
    <summary>排查编号</summary>
    <code>{traceId}</code>
    <button type="button" aria-label="复制排查编号" title="复制排查编号" onClick={copy}><Copy size={14} aria-hidden="true" /></button>
    {status && <span role="status">{status}</span>}
  </details>
}

export default function AssistantMessages({ messages, profile, busy, activity, messageEndRef, onOpenProduct, onChoose, onRetry }) {
  const lastMessage = messages.at(-1)
  const activeQuestionId = !busy && lastMessage?.role === 'assistant' && lastMessage.question ? lastMessage.id : null
  return (
    <div className="xiaoy-messages" aria-live="polite">
      {messages.map((message) => (
        <article key={message.id} className={`xiaoy-message ${message.role}`}>
          <span className="xiaoy-message-icon">{message.role === 'assistant' ? <Bot size={17} /> : <UserRound size={17} />}</span>
          <div className="xiaoy-message-body">
            <p>{message.role === 'assistant' ? toPlainAssistantText(message.content) : message.content}</p>
            {message.question && (
              <div className="xiaoy-choice-group" role="group" aria-label="小Y引导选项">
                {message.question.options.map((option) => (
                  <button key={option.value} type="button" disabled={activeQuestionId !== message.id}
                    onClick={() => onChoose?.(option.label, option.value, message.id)}>
                    {option.label}
                  </button>
                ))}
                <span className="xiaoy-choice-note">
                  第 {message.question.step}/{isSkinQuestion(message.question) ? 5 : 3} 轮 · 可直接输入，也可以选“不确定”或跳过
                  {message.question.options.some(({ value }) => value.startsWith('route-')) ? ' · 路线只用于本次建议，不会记录性别' : ''}
                </span>
              </div>
            )}
            {message.retry && <div className="xiaoy-choice-group">
              <button type="button" disabled={busy || lastMessage?.id !== message.id} onClick={() => onRetry?.(message.id)}>
                <RotateCcw size={14} aria-hidden="true" /> {message.retry.kind === 'followup' ? '重试这次追问' : '重试这次选择'}
              </button>
            </div>}
            {message.productIds?.length > 0 && (
              <div className="xiaoy-products">
                {message.productIds.map((id) => {
                  const product = products.find((item) => item.id === id)
                  return product ? <AssistantProduct key={id} product={product} profile={profile} onOpenProduct={onOpenProduct}
                    factOnly={message.sources?.some((source) => source.kind === 'product' && source.productId === id)} /> : null
                })}
              </div>
            )}
            {message.skinGuidance ? <details className="xiaoy-sources">
              <summary>观察依据与局限</summary>
              <p>根据你描述的日常出油位置、两颊干燥程度和出现频率，判断当前肤质倾向。季节、环境和护理可能影响感受，可以随实际变化调整。</p>
              <SourceList sources={message.sources} />
            </details> : <SourceList sources={message.sources} />}
            {message.role === 'assistant' && <TraceReference traceId={message.traceId} />}
          </div>
        </article>
      ))}
      {busy && <article className="xiaoy-message assistant loading"><span className="xiaoy-message-icon"><Bot size={17} /></span><div className="xiaoy-message-body"><p><LoaderCircle size={16} />{activity}</p></div></article>}
      <div ref={messageEndRef} />
    </div>
  )
}
