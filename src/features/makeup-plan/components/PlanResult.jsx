import PlanControls, { PlanOverview } from './PlanControls'
import { useMemo } from 'react'
import { Check, CircleAlert } from 'lucide-react'
import { eligible } from '../../../data/product-policy'
import { publicProducts as products } from '../../../data/products'
import { publicProductText } from '../../../data/product-public-text'
import PlanProduct from './PlanProduct'
import { FeedbackControl } from '../../memory/MemoryControls'

export default function PlanResult({ plan, onOpenProduct, controls, onFeedback }) {
  const evidenceProducts = useMemo(() => plan.candidateEvidence
    .map((evidence) => ({ evidence, product: products.find((item) => item.id === evidence.productId) }))
    .filter(({ product }) => eligible(product,'plan')), [plan])

  return (
    <div className="makeup-plan-result" data-testid="makeup-plan-result">
      <div className="makeup-plan-result-heading">
        <div><p className="eyebrow"><Check size={14} /> PLAN READY</p><h2>{plan.title}</h2><p>{plan.summary}</p></div>
        <span className={`makeup-plan-source ${plan.sourceMode}`}>方案已生成</span>
      </div>
      <div className="makeup-plan-meta"><span>{plan.sourceMode === 'local' ? '本地方案' : '模型选品 · 站内手法'}</span><span>{plan.inputsSnapshot.makeupRequest.scene} · {plan.inputsSnapshot.makeupRequest.wearHours} 小时带妆</span><span>{plan.externalContextSummary}</span></div>
      {plan.steps.some(s=>[s.primaryProductId,...s.alternativeProductIds].some(id=>id && !eligible(products.find(p=>p.id===id),'plan'))) &&
        <p>部分历史商品已暂停推荐，旧方案合计仅作历史参考。</p>}
      {!!plan.knowledgeEvidence?.length && <p>方案保留生成时的依据，来源可能已更新或失效。调整时会重新检查。</p>}
      {controls && <PlanOverview key={plan.id} plan={plan} controls={controls} />}
      <div className="makeup-plan-steps">
        {plan.steps.map((step, index) => (
          <article className="makeup-plan-step" key={step.id}>
            <div className="makeup-plan-step-index">0{index + 1}</div>
            <div className="makeup-plan-step-content">
              <div className="makeup-plan-step-title"><div><span>{step.category}</span><h3>{step.goal}</h3></div><small>{publicProductText(step.texture,'按实际质地选择')}</small></div>
              <p>{step.technique}</p>
              <details className="plan-step-sources">
                <summary>手法参考与限制</summary>
                <p>未逐句核对的内容来自站内模板。商品另按站内筛选条件匹配。</p>
                {(plan.knowledgeEvidence || []).filter(entry => entry.stepIds?.includes(step.id)).map(entry =>
                  <div key={entry.id}><strong>{entry.title}</strong>
                    <p>{[...entry.conditions, ...entry.limitations].join(' ')}</p>
                    {entry.sources.map(source => /^https:\/\//.test(source.url) &&
                      <p key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.title} · {source.accessedAt.slice(0, 10)}</a></p>)}
                  </div>)}
              </details>
              <div className="makeup-plan-detail"><span>颜色方向</span><b>{step.colorDirection}</b></div>
              {step.primaryProductId && <div className="makeup-plan-products"><div>主选<PlanProduct id={step.primaryProductId} onOpenProduct={onOpenProduct} /></div>{step.alternativeProductIds.map((id,i) => <div key={id}>备选 {i+1}<PlanProduct id={id} onOpenProduct={onOpenProduct} />{controls && <button className="plan-switch" type="button" disabled={controls.status==='loading'||controls.lockedSteps.includes(step.id)} onClick={()=>controls.adjust({type:'replace',targetStep:step.id,productId:id})}>切换为{step.category}备选 {i+1}</button>}</div>)}</div>}
              {controls && <PlanControls step={step} controls={controls} />}
              <div className="makeup-plan-reasons"><span>依据</span>{step.reasons.map((reason) => <i key={reason}>{publicProductText(reason)}</i>)}</div>
              {step.cautions.length > 0 && <div className="makeup-plan-cautions"><CircleAlert size={14} />{step.cautions.map(v=>publicProductText(v)).join('；')}</div>}
            </div>
          </article>
        ))}
      </div>
      {evidenceProducts.length > 0 && <details className="makeup-plan-evidence"><summary>查看候选筛选依据（{evidenceProducts.length}）</summary><div>{evidenceProducts.map(({ evidence, product }) => <article key={evidence.productId}><b>{product.brand} {product.name}</b><p>{evidence.matchedConditions.join('；') || '通过基础条件'}{evidence.tradeoffs.length ? `。取舍：${evidence.tradeoffs.map(v=>publicProductText(v)).filter(v=>!/(?:null|undefined|NaN)\s*小时/.test(v)).join('；')}` : ''}</p></article>)}</div></details>}
      <div className="makeup-plan-limitations"><strong>边界与限制</strong><p>肤质与妆效方向来自编辑整理，持妆记录仅作参考。请结合实际试用。</p>{plan.limitations.map((item) => <p key={item}>{publicProductText(item)}</p>)}</div>
      <FeedbackControl type="plan" targetId={plan.id} onFeedback={onFeedback} />
    </div>
  )
}
