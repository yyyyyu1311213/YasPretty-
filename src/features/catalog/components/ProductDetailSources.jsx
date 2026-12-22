import { archiveValues, purchase } from '../../../data/product-policy'
import { getProductVerification } from '../../../data/product-verification'
import { ChevronRight, ExternalLink } from 'lucide-react'
import { imageRightsContactUrl, productImageNotice } from '../../../data/product-image-sources'

/** Shared disclosure for both detail views and all product cohorts. */
export default function ProductDetailSources({ product }) {
  const source = !product.archive?.imageMismatch && product.image && product.imageSource
  const url = purchase(product,getProductVerification(product.id))
  const fields = archiveValues(product)
  const labels = { filingName:'代表样本',filingNumber:'备案或注册编号',filingDate:'备案日期',registrant:'备案人',manufacturer:'生产企业',responsible_entity:'境内责任人',dosage_form:'剂型',application_site:'部位',usage_method:'使用方式',versions:'备案变体',efficacy:'功效评价资料',ingredientScope:'成分范围' }
  const sources = product.informationSources || []
  if (product.archive?.sourceKind==='taobao_parameters') Object.assign(labels,{saleUnit:'截图所选规格',shelfLife:'标注保质期'})
  return (
    <div className="product-detail-sources">
      {product.archive && <details className="detail-source-records" style={{overflowWrap:'anywhere'}}>
        <summary>备案与资料范围（待核验）</summary>
        <p>{product.archive.sourceKind==='taobao_parameters' ? '淘宝参数截图，历史价格按选中规格的优惠前价记录。' : '销售资料以对应版本的人工核验记录为限。'}使用方向为编辑参考，历史记录不保证当前在售。</p>
        <p>{product.archive.sourceKind==='taobao_parameters' ? '淘宝参数截图 · 记录于' : '美丽修行归档摘要 · 采集于'} {product.archive.collected}。仅限所列样本，未核对报告原件、当前备案状态或在售 SKU。色号记录仅供试色参考。</p>
        {Object.keys(product.parameters || {}).length>0 && <p>历史参数截图（待核验） · {Object.entries(product.parameters).map(([k,v])=>({tip:'笔头或线条',texture:'质地',form:'形式',palette:'颜色数',waterproof:'防水标注'}[k]+' '+v)).join('、')}。页面标注不能代替实测。</p>}
        {product.archive.flags.length>0 && <p>{product.archive.flags.join('、')}</p>}
        <dl className="detail-source-facts">{Object.entries(labels).map(([k,label])=><div key={k}><dt>{label}</dt><dd>{fields[k] || '暂无可确认资料'}</dd></div>)}</dl>
      </details>}
      <dl className="detail-source-facts">
        <div><dt>图片来源</dt><dd>{source?.sourcePageUrl
          ? <span style={{overflowWrap:'anywhere'}}>{new URL(source.sourcePageUrl).hostname} · {source.acquiredAt} · 来源已归档，链接待核验</span>
          : source ? '原始来源页暂缺' : '暂未展示图片'}</dd></div>
        <div><dt>权利人 / 发布方</dt><dd>{source?.rightsholder || '暂未记录'}</dd></div>
      </dl>
      <p className="detail-source-notice">{product.image && product.imageAuthorizationStatus==='pending' && '来源已披露、授权待核验。'}{productImageNotice}</p>
      <a className="source-contact-link" href={imageRightsContactUrl} target="_blank" rel="noopener noreferrer">权利人联系删除 <ChevronRight size={15} /></a>
      {(sources.length > 0 || source?.note) && <details className="detail-source-records">
        <summary>资料来源与图片备注</summary>
        {source?.note && <p>{source.note}</p>}
        {sources.length > 0 && <ul>{sources.map((item, index) => <li key={`${item.title}-${index}`}>
          {item.url && item.url===url ? <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title} <ExternalLink size={13} /></a> : <span>{item.title}</span>}
          <small>{[item.publisher, item.accessedAt && `记录日期：${item.accessedAt}`].filter(Boolean).join(' · ')}</small>
        </li>)}</ul>}
      </details>}
    </div>
  )
}
