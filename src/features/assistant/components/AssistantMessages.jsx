import { useState } from 'react'
import { FeedbackControl } from '../../memory/MemoryControls'
import { Bot, Copy, LoaderCircle, RotateCcw, UserRound } from 'lucide-react'
import { isSkinQuestion } from '../skinObservation'
import { publicProducts as products } from '../../../data/public-catalog'
import AssistantProduct from './AssistantProduct'
import SourceList from './SourceList'
import { toPlainAssistantText } from '../assistantUtils'

const legacyRouteOptions = [
  { label: '男生自然修饰', value: 'natural_refinement' },
  { label: '女生彩妆', value: 'daily_makeup' },
  { label: '按需求搭配、不区分性别', value: 'neutral_makeup' },
  { label: '先按原问题直接回答', value: 'route-direct' },
]

function questionForMessage(message) {
  if (message?.question) return message.question
  // Older saved messages only contained the gender prompt text. Reattach the
  // bounded route choices at render time so the pending flow remains usable.
  if (message?.role === 'assistant' && /请选择(?:你的)?性别|选择(?:你的)?性别|性别.*引导流程/.test(message.content || '')) {
    return { flowId: 'xiaoy-guided-intake-v1', step: 1, route: null, selections: [], options: legacyRouteOptions }
  }
  return null
}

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

function legacyProductMessage(message) {
  if (message.role!=='assistant') return false
  const ids=message.productIds || []
  return (ids.includes('catalog-041') && /柠檬籽|透亮元气霜|2021504316/.test(message.content))
    || (ids.includes('catalog-037') && /焕亮修颜防晒乳|SPF50|50\s*g/i.test(message.content))
    || (ids.includes('fenty-pro-filtr') && /fenty|pro fil[t’']?r|蕾哈娜/i.test(message.content))
}

function publicAssistantContent(content) {
  return toPlainAssistantText(content).replace(/待核验/g,'未确认').replace(/https?:\/\/[^\s，。；）]+/gi, '请在来源中核对链接').replace(
    /本轮(?:(?:处理|调用))?预算已用完[^。！？\n]*(?:[。！？]|$)/gu,
    '这次查询还没有完成，暂时无法核实；请稍后重试或单独提问。',
  )
}

const descriptions = {
  supported: '原句有对应资料', passage: '有片段依据，未逐项核实', editorial: '站内建议，逐句支持待复核', pending: '待核验记录',
  recorded: '站内记录', historical: '历史参考', excerpt: '本次摘录', self_reported: '自述条件',
  context: '辅助参考', rule: '按站内条件筛选',
}

function Attribution({ coverage = [], sources = [] }) {
  const rows = coverage.flatMap(item => item.attribution || [])
  const gaps = [...new Set(coverage.flatMap(item => ['partial','unavailable'].includes(item.status) ? item.missing || [] : []))]
  if (!rows.length && !gaps.length && !sources.length) return null
  const cited = new Set(rows.flatMap(row => row.sourceNumbers))
  return <div className="xiaoy-attribution">
    {gaps.length > 0 && <p role="status">尚不能确认 · {gaps.map(publicAssistantContent).join(' ')}</p>}
    {!rows.length && sources.length > 0 && <p>以下来源仅供查阅，未用于确认具体结论。</p>}
    {rows.length > 0 && <details>
      <summary>查看回答依据和限制</summary>
      {rows.map((row, index) => <p key={index}>
        <strong>{row.kind === 'weather' ? '天气预报，仅作场景参考' : descriptions[row.status]}</strong>
        {row.sourceNumbers.filter(n => sources[n - 1]).map(n => ' [' + n + ']').join(' ')}
        <br />{publicAssistantContent(row.label)}
      </p>)}
      {sources.some((_, i) => !cited.has(i + 1)) && <p>未标到具体内容的来源只作主题参考，不能证明整段回答。</p>}
    </details>}
  </div>
}

function RetrievalStatus({ coverage = [] }) {
  const messages = coverage.flatMap((item) => {
    const status = item.retrievalStatus
    if (!['search_failed', 'no_sources', 'not_configured', 'budget_exceeded'].includes(status)) return []
    const question = String(item.question || '').slice(0, 120)
    const prefix = question ? `“${question}”：` : ''
    const label = status === 'search_failed' ? '联网查询没有完成，暂时无法核实；请稍后重试。'
      : status === 'no_sources' ? '暂时没有找到足以核实的可靠来源。'
        : status === 'not_configured' ? '联网服务暂未配置，暂时无法核实最新信息。'
          : '这次查询没有完成，暂时无法核实；请稍后重试或单独提问。'
    return [{ status, label: `${prefix}${label}` }]
  })
  if (!messages.length) return null
  return <ul className="xiaoy-retrieval-status" role="status" aria-label="联网查询状态">
    {messages.map(({ status, label }, index) => <li className={status} key={`${status}-${index}`}>{label}</li>)}
  </ul>
}

export default function AssistantMessages({ messages, profile, busy, activity, messageEndRef, onOpenProduct, onChoose, onRetry, onFeedback }) {
  const lastMessage = messages.at(-1)
  const activeQuestion = questionForMessage(lastMessage)
  const activeQuestionId = !busy && lastMessage?.role === 'assistant' && activeQuestion ? lastMessage.id : null
  return (
    <div className="xiaoy-messages" aria-live="polite">
      {messages.map((message) => legacyProductMessage(message) ? (
        <article key={message.id} className="xiaoy-message assistant">
          <span className="xiaoy-message-icon"><Bot size={17} /></span>
          <p>这条历史回答引用了旧版商品资料，请重新查询对应版本。</p>
        </article>
      ) : (
        <article key={message.id} className={`xiaoy-message ${message.role}`}>
          <span className="xiaoy-message-icon">{message.role === 'assistant' ? <Bot size={17} /> : <UserRound size={17} />}</span>
          <div className="xiaoy-message-body">
            <p>{message.role === 'assistant' ? publicAssistantContent(message.content) : message.content}</p>
            {questionForMessage(message) && (
              <div className="xiaoy-choice-group" role="group" aria-label="小Y引导选项">
                {questionForMessage(message).options.map((option) => (
                  <button key={option.value} type="button" disabled={activeQuestionId !== message.id}
                    onClick={() => onChoose?.(option.label, option.value, message.id)}>
                    {option.label}
                  </button>
                ))}
                <span className="xiaoy-choice-note">
                  第 {questionForMessage(message).step}/{isSkinQuestion(questionForMessage(message)) ? 5 : 3} 轮 · 可直接输入，也可以选“不确定”或跳过
                  {questionForMessage(message).options.some(({ value }) => ['route-men', 'route-women', 'route-general', 'natural_refinement', 'daily_makeup', 'neutral_makeup'].includes(value)) ? ' · 路线只用于本次建议，不会记录性别' : ''}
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
                  return product ? <div key={id}><AssistantProduct product={product} profile={profile} onOpenProduct={onOpenProduct}
                    factOnly={message.sources?.some((source) => source.kind === 'product' && source.productId === id)} />
                    <FeedbackControl type="product" targetId={id} onFeedback={message.subject === 'self' ? onFeedback : undefined} /></div> : null
                })}
              </div>
            )}
            <Attribution coverage={message.coverage} sources={message.sources} />
            {message.skinGuidance ? <details className="xiaoy-sources">
              <summary>观察依据与局限</summary>
              <p>根据你描述的日常出油位置、两颊干燥程度和出现频率，判断当前肤质倾向。季节、环境和护理可能影响感受，可以随实际变化调整。</p>
              <SourceList sources={message.sources} />
            </details> : <SourceList sources={message.sources} />}
            <RetrievalStatus coverage={message.coverage} />
            {message.role === 'assistant' && <TraceReference traceId={message.traceId} />}
          </div>
        </article>
      ))}
      {busy && <article className="xiaoy-message assistant loading"><span className="xiaoy-message-icon"><Bot size={17} /></span><div className="xiaoy-message-body"><p><LoaderCircle size={16} />{activity}</p></div></article>}
      <div ref={messageEndRef} />
    </div>
  )
}
