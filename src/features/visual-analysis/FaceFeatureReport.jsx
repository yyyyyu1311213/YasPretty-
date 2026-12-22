import { useState } from 'react'
import { FaceProductMatches } from './FaceProductMatches'
import { FEATURE_OPTIONS } from './faceFeatures'
import { buildFaceMakeupReport, buildOverallMakeupPlan, FACE_LOOK_OPTIONS, resolveFaceMakeupMethods } from './faceMakeupReport'
import { getCatalogProducts } from '../catalog/catalogService'
import { buildFaceProductOverview } from './faceProducts'

export default function FaceFeatureReport({ features = [], overrides = {}, onCorrect, onOpenProduct }) {
  const report = buildFaceMakeupReport(features)
  const [selectedMethods, setSelectedMethods] = useState({})
  const [lookId, setLookId] = useState('natural')
  const resolvedReport = resolveFaceMakeupMethods(report, selectedMethods)
  const overall = buildOverallMakeupPlan(features, report, selectedMethods, lookId)
  const productOverview = buildFaceProductOverview(features, getCatalogProducts())
  return <section className="face-feature-report" aria-labelledby="face-features-title">
    <section className="face-overall-plan" aria-labelledby="face-overall-plan-title">
      <div className="face-overall-plan__heading">
        <div>
          <span className="face-overall-plan__eyebrow">LOOK COORDINATION · 整体妆容</span>
          <h2 id="face-overall-plan-title">{overall.title}</h2>
          <p>{overall.subtitle}</p>
        </div>
        <span className="face-overall-plan__palette">{overall.palette}</span>
      </div>
      <div className="face-look-picker" role="group" aria-label="整体妆容方向">
        {FACE_LOOK_OPTIONS.map((look) => <button key={look.id} type="button" aria-pressed={lookId === look.id} onClick={() => setLookId(look.id)}><strong>{look.label}</strong><span>{look.description}</span></button>)}
      </div>
      <div className="face-look-colours" aria-label="可选配色示意">{overall.colours.map((colour, index) => <span key={colour}><i style={{ backgroundColor: colour }} aria-hidden="true" />{overall.colourNames[index]}</span>)}<small>风格示意，实际颜色请试色</small></div>
      <p className="face-plan-update" role="status">当前组合 · {overall.balance.join(' / ')}</p>
      <details className="face-plan-basis"><summary>查看本次方案依据</summary><p>{overall.basis.length ? overall.basis.map((item) => `${item.label}（${item.source}）`).join(' · ') : '尚无可用形态结论，使用通用建议。'}</p></details>
      <div className="face-overall-plan__balance" aria-label="整体协调重点">
        <div><span>视觉重心</span><strong>{overall.emphasis}</strong></div>
        {overall.pairings.map((item) => <div key={item.title}><span>{item.title}</span><p>{item.detail}</p></div>)}
      </div>
      <div className="face-overall-plan__columns">
        <div>
          <h3>按当前手法整理的完整步骤</h3>
          <ol className="face-overall-plan__sequence">
            {overall.sequence.map((step, index) => <li key={step.title}><span>{String(index + 1).padStart(2, '0')}</span><div><strong>{step.title}</strong><p>{step.detail}</p></div></li>)}
          </ol>
        </div>
        <div className="face-overall-plan__checks">
          <h3>完成后看这三处</h3>
          {overall.checks.map((item) => <p key={item}>{item}</p>)}
        </div>
      </div>
      <p className="face-overall-limitation">{overall.limitation}</p>
    </section>
    <section className="face-product-overview" aria-labelledby="face-product-overview-title">
      <header><h2 id="face-product-overview-title">根据分析结果，为您推荐产品</h2></header>
      {productOverview.length ? <div className="face-overview-list">{productOverview.map(({ product, reason }) => <button className="face-overview-product" key={product.id} type="button" onClick={() => onOpenProduct(product)}>
        <img src={product.image} alt="" loading="lazy" />
        <span className="face-overview-copy"><small>{product.brand} · {product.category}</small><strong>{product.name}</strong><span>{reason}</span></span>
        <span className="face-overview-open" aria-hidden="true">查看</span>
      </button>)}</div> : <p className="face-overview-empty">当前分析没有匹配到可展示的站内产品，可先查看下方妆容手法。</p>}
    </section>
    <header className="face-report-heading"><h2 id="face-features-title">属于您的妆容方案</h2></header>
    <div className="face-advice">
      {features.map((entry, index) => <article className="face-feature-row" key={entry.id} data-feature={entry.id} style={{ '--feature-index': index }}>
        <div className="face-feature-observation">
          <span className="face-feature-status">{String(entry.number).padStart(2, '0')}</span>
          <h3>{entry.title}</h3><strong className="face-feature-value">{entry.value}</strong>
          <details className="face-feature-evidence"><summary>查看分析依据</summary><p>{entry.reason}</p>{entry.reference && <p>参考：{entry.reference}</p>}</details>
          <label className="face-feature-choice"><span>{entry.id === 'contour' ? '选择脸型' : `修正${entry.title}`}</span><select aria-label={entry.id === 'contour' ? '选择脸型' : `修正${entry.title}`} value={overrides[entry.id] ?? 'auto'} onChange={(e) => onCorrect(entry.id, e.target.value)}>
            <option value="auto">{entry.id === 'contour' ? '请选择（可跳过）' : '采用本次分析'}</option>
            {Object.entries(FEATURE_OPTIONS[entry.id]).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
            {entry.id !== 'contour' && <><option value="unknown">暂不判断</option><option value="occluded">看不清或有遮挡</option></>}
          </select></label>
        </div>
        <div className="face-feature-plan" aria-label={`${entry.title}的妆容方案`}>
          {resolvedReport.filter((step) => step.featureId === entry.id).map((step) => {
            const selected = step.selectedMethod
            return <section key={step.id} data-report-step={step.id}>
              <div className="face-makeup-step-title"><h3>{step.title}</h3><span>{step.source}</span><span className="face-step-basis">{step.basis}</span></div>
              <p className="face-look"><strong>当前手法</strong> {selected.label}</p>
              <div className="face-method-picker" role="group" aria-label={`${step.title}的上妆手法`}>
                <span>选择上妆手法</span>
                <div>{step.methods.map((method) => <button key={method.id} type="button" className="face-method-button" aria-pressed={method.id === selected.id} onClick={() => setSelectedMethods((previous) => ({ ...previous, [step.id]: method.id }))}>{method.label}</button>)}</div>
              </div>
              <p className="face-technique">{selected.technique}</p>
              {(selected.reason || step.finish) && <details className="face-plan-detail"><summary>查看补充说明</summary>{selected.reason && <p>{selected.reason}</p>}{step.finish && <p><strong>镜前检查</strong> {step.finish}</p>}</details>}
              <FaceProductMatches step={step} entry={entry} onOpenProduct={onOpenProduct} />
            </section>
          })}
        </div>
      </article>)}
    </div>
    <p className="face-feature-note">形态名称来自照片几何估算，可随时修正；受遮挡或画质影响时仅提供基础手法。产品依步骤用途匹配，未结合肤质、肤色、预算和个人偏好；色号请自行试色。</p>
  </section>
}
