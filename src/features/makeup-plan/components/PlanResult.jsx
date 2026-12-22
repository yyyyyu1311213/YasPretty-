import { useMemo } from 'react'
import { Check, CircleAlert } from 'lucide-react'
import { eligible } from '../../../data/product-policy'
import { publicProducts as products } from '../../../data/products'
import { publicProductText } from '../../../data/product-public-text'
import PlanProduct from './PlanProduct'

export default function PlanResult({ plan, onOpenProduct }) {
  const evidenceProducts = useMemo(() => plan.candidateEvidence
    .map((evidence) => ({ evidence, product: products.find((item) => item.id === evidence.productId) }))
    .filter(({ product }) => eligible(product,'plan')), [plan])

  return (
    <div className="makeup-plan-result" data-testid="makeup-plan-result">
      <div className="makeup-plan-result-heading">
        <div><p className="eyebrow"><Check size={14} /> PLAN READY</p><h2>{plan.title}</h2><p>{plan.summary}</p></div>
        <span className={`makeup-plan-source ${plan.sourceMode}`}>方案已生成</span>
      </div>
      <div className="makeup-plan-meta"><span>方案置信度 {Math.round(plan.confidence * 100)}%</span><span>{plan.inputsSnapshot.makeupRequest.scene} · {plan.inputsSnapshot.makeupRequest.wearHours} 小时带妆</span><span>{plan.externalContextSummary}</span></div>
      {plan.steps.some(s=>[s.primaryProductId,...s.alternativeProductIds].some(id=>id && !eligible(products.find(p=>p.id===id),'plan'))) &&
        <p>部分历史商品已暂停推荐，旧方案合计仅作历史参考。</p>}
      <div className="makeup-plan-steps">
        {plan.steps.map((step, index) => (
          <article className="makeup-plan-step" key={step.id}>
            <div className="makeup-plan-step-index">0{index + 1}</div>
            <div className="makeup-plan-step-content">
              <div className="makeup-plan-step-title"><div><span>{step.category}</span><h3>{step.goal}</h3></div><small>{publicProductText(step.texture,'按实际质地选择')}</small></div>
              <p>{step.technique}</p>
              <div className="makeup-plan-detail"><span>颜色方向</span><b>{step.colorDirection}</b></div>
              {step.primaryProductId && <div className="makeup-plan-products"><PlanProduct id={step.primaryProductId} onOpenProduct={onOpenProduct} />{step.alternativeProductIds.map((id) => <PlanProduct key={id} id={id} onOpenProduct={onOpenProduct} />)}</div>}
              <div className="makeup-plan-reasons"><span>依据</span>{step.reasons.map((reason) => <i key={reason}>{publicProductText(reason)}</i>)}</div>
              {step.cautions.length > 0 && <div className="makeup-plan-cautions"><CircleAlert size={14} />{step.cautions.map(v=>publicProductText(v)).join('；')}</div>}
            </div>
          </article>
        ))}
      </div>
      {evidenceProducts.length > 0 && <details className="makeup-plan-evidence"><summary>查看候选筛选依据（{evidenceProducts.length}）</summary><div>{evidenceProducts.map(({ evidence, product }) => <article key={evidence.productId}><b>{product.brand} {product.name}</b><span>{Math.round(evidence.score)} 分</span><p>{evidence.matchedConditions.join('；') || '通过基础条件'}{evidence.tradeoffs.length ? `。取舍：${evidence.tradeoffs.map(v=>publicProductText(v)).filter(v=>!/(?:null|undefined|NaN)\s*小时/.test(v)).join('；')}` : ''}</p></article>)}</div></details>}
      <div className="makeup-plan-limitations"><strong>边界与限制</strong><p>肤质与妆效方向来自编辑整理，持妆记录仅作参考。请结合实际试用。</p>{plan.limitations.map((item) => <p key={item}>{publicProductText(item)}</p>)}</div>
    </div>
  )
}
