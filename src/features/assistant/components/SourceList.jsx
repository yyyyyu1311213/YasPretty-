import { publicProducts } from '../../../data/public-catalog'
import { getProductVerification } from '../../../data/product-verification'
import { purchase } from '../../../data/product-policy'
import { ChevronRight } from 'lucide-react'
import { toPlainAssistantText } from '../assistantUtils'

function sourceUrl(source) {
  try {
    const url = new URL(source.url)
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null
    if (source.kind === 'product') {
      const p = publicProducts.find(item=>item.id===source.productId)
      if (!p || source.version!==(p.officialProductName || p.name) || source.sku) return null
      return purchase(p,getProductVerification(p.id))===source.url ? source.url : null
    }
    if (/(^|\.)(?:taobao\.com|tmall\.(?:com|hk))$|tb\.cn$/i.test(url.hostname)) return null
    return url.href
  } catch { return null }
}

export default function SourceList({ sources }) {
  const visibleSources = sources?.map((source, index) => ({ source, index })).filter(({ source }) => source.kind !== 'product' || publicProducts.some(p=>p.id===source.productId && source.supports?.length && source.id?.startsWith(p.id+':')))
  if (!visibleSources?.length) return null
  return (
    <div className="xiaoy-sources">
      <span>参考来源</span>
      {visibleSources.map(({ source, index }) => {
        const url = sourceUrl(source)
        const label = toPlainAssistantText(source.title) + (source.kind==='product' ? ' · '+source.supports.join('、')+' · '+(source.accessedAt || '日期未知')
          : source.accessedAt ? ' · ' + (source.kind === 'knowledge' ? '资料访问 ' : '获取于 ') + source.accessedAt.slice(0, 10) : '')
        const title = url ? <a key={`${source.url}-${index}`} href={url} target="_blank" rel="noreferrer">
          <b>[{index + 1}]</b>{label}<ChevronRight size={14} />
        </a> : <span><b>[{index + 1}]</b> {label}（内部记录，无公开链接）</span>
        const detail = source.detail
        if (detail) return <div key={index}>{title}
          <details>
            <summary>查看{detail.cached ? '缓存' : '检索'}摘要与时间</summary>
            <p>{source.publisher || '发布方未知'} · {detail.identity === 'registered' ? '已登记来源' :
              detail.identity === 'domain_and_publisher' ? '机构域名与署名匹配' : '发布方身份未核验'}</p>
            <p>发布于 {detail.publishedAt || '未知'}{detail.eventAt && ' · 事件日期 ' + detail.eventAt}</p>
            <p>获取于 {source.accessedAt}</p>
            <p>{detail.noticeKind && detail.noticeKind + ' · '}仅搜索摘要，未读取完整页面，未独立核验。</p>
            <blockquote>{detail.excerpt}</blockquote>
          </details>
        </div>
        return url ? title : <div key={index}>{title}</div>
      })}
    </div>
  )
}
