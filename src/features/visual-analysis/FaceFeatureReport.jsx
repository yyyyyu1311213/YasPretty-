import { FaceProductMatches } from './FaceProductMatches'
import { FEATURE_OPTIONS } from './faceFeatures'
import { buildFaceMakeupReport } from './faceMakeupReport'
import { getCatalogProducts } from '../catalog/catalogService'
import { buildFaceProductOverview } from './faceProducts'

export default function FaceFeatureReport({ features, overrides, onCorrect, onOpenProduct }) {
  const report = buildFaceMakeupReport(features)
  const productOverview = buildFaceProductOverview(features, getCatalogProducts())
  return <section className="face-feature-report" aria-labelledby="face-features-title">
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
          {report.filter((step) => step.featureId === entry.id).map((step) => {
            return <section key={step.id} data-report-step={step.id}>
              <div className="face-makeup-step-title"><h3>{step.title}</h3><span>{step.source}</span></div>
              {step.style && <p className="face-look"><strong>推荐妆造</strong> {step.style}</p>}
              <p className="face-technique">{step.technique}</p>
              {(step.reason || step.finish) && <details className="face-plan-detail"><summary>查看补充说明</summary>{step.reason && <p>{step.reason}</p>}{step.finish && <p><strong>镜前检查</strong> {step.finish}</p>}</details>}
              <FaceProductMatches step={step} entry={entry} onOpenProduct={onOpenProduct} />
            </section>
          })}
        </div>
      </article>)}
    </div>
    <p className="face-feature-note">形态名称来自照片几何估算，可随时修正；受遮挡或画质影响时仅提供基础手法。产品依步骤用途匹配，未结合肤质、肤色、预算和个人偏好；色号请自行试色。</p>
  </section>
}
