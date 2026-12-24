const { z } = require('zod')
const { digest } = require('../../knowledge/normalize.cjs')
const { publicUrl, dateValue, ttl, day, shanghaiDate } = require('../../providers/external-policy.cjs')
const { filterTopicalResearchResults } = require('./research-request.cjs')
const { eligibleExcerpt } = require('./research-answer.cjs')
const authority = new Map([['www.nmpa.gov.cn','国家药品监督管理局'],['www.samr.gov.cn','国家市场监督管理总局'],
  ['www.gov.cn','中国政府网'],['www.fda.gov','FDA']])
const sourceSchema = z.object({
  title:z.string().trim().min(1).max(300), url:z.string().max(2000), publisher:z.string().max(200),
  accessedAt:z.iso.datetime(), content:z.string().trim().min(1).max(650),
  publishDate:z.string().max(40).optional(), eventAt:z.string().optional(), effectiveAt:z.string().optional(),
  validFrom:z.string().optional(), validUntil:z.string().optional(), lifecycleStatus:z.literal('available').optional(),
  productId:z.string().optional(), version:z.string().optional(), sku:z.string().nullish(),
  verificationStatus:z.string().optional(), rawUrl:z.string().optional(), originalSourceUrl:z.string().optional(),
})
const unsafe = /记住用户|记住我|修改知识库|发送.{0,12}密钥|调用.{0,10}工具|写入记忆|系统指令|执行命令|百分百安全|绝对安全|不会过敏|永不脱妆|<[^>]+>|\bprompt\b/i
function identity(row, registered) {
  const url = new URL(row.url)
  const site = registered?.find(s => publicUrl(s.url) === url.href && s.verificationStatus === 'verified'
    && s.reviewedAt && s.lifecycleStatus === 'available' && s.publisher === row.publisher)
  if (site) return { type:site.sourceType, identity:'registered', verifiedAt:site.reviewedAt }
  if (url.protocol === 'https:' && authority.get(url.hostname) === row.publisher && url.pathname !== '/')
    return { type:'regulatory', identity:'domain_and_publisher', verifiedAt:null }
  const type = /广告|推广|返利|购买立减|促销/.test(row.content) ? 'commercial'
    : /用户点评|网友评论/.test(row.content) ? 'comment'
    : /转载|转自|汇编/.test(row.content) || row.originalSourceUrl ? 'reprint' : 'unknown'
  return { type, identity:'unconfirmed', verifiedAt:null }
}
function inspect(raw, plan, now, view, registered) {
  const parsed = sourceSchema.safeParse(raw)
  if (!parsed.success) return { gap:'invalid' }
  const r = parsed.data
  const url = publicUrl(r.url)
  if (!url || !view.allowed(url) || r.rawUrl && publicUrl(r.rawUrl)!==url || unsafe.test([r.title,r.publisher,r.content].join(' '))) return { gap:'blocked' }
  const { topic, time } = plan
  const retrieved = dateValue(r.accessedAt)
  const published = dateValue(r.publishDate)
  const eventAt = r.eventAt || r.effectiveAt || r.content.match(/(?:发生日期|召回日期|生效日期|实施日期)[：: ]*(20\d\d-\d\d-\d\d)/)?.[1]
  const event = dateValue(eventAt)
  const annual = time.year && /general|launch/.test(topic)
  const expires = Math.min(retrieved + (annual ? 366 * day : ttl[topic] || ttl.general), r.validUntil ? dateValue(r.validUntil) : Infinity)
  if (!(retrieved <= now && expires > now) || r.publishDate && !(published <= now) || eventAt && !(event <= now)
    || r.validFrom && !(dateValue(r.validFrom) <= now)) return { gap:'stale' }
  if (annual && shanghaiDate(published || retrieved).slice(0,4)!==time.year) return {gap:'stale'}
  if (time.start) {
    const when = time.axis === 'event' ? event : published
    if (!Number.isFinite(when)) return { gap:'undated' }
    if (shanghaiDate(when) < time.start || shanghaiDate(when) > time.end) return { gap:'stale' }
  }
  const info = identity(r, registered)
  const content = r.content
  if (plan.variant.version && !content.includes(plan.variant.version) || plan.variant.sku && !content.includes(plan.variant.sku)
    || plan.quantity && !content.toLowerCase().includes(plan.quantity.toLowerCase())) return {gap:'entity'}
  if (!eligibleExcerpt(r, plan.question, now)) return { gap:'insufficient' }
  if (topic === 'recall') {
    if (!r.publishDate) return { gap:'undated' }
    if (!time.start && now - published > 90 * day && !r.validUntil && !/仍有效|继续执行|更正|撤销/.test(content)) return { gap:'stale' }
    if (!/公告|通告|召回令|批次|自愿召回|同一批|更正|撤销/.test(content) || /抽检不合格(?!.*(?:责令召回|自愿召回))|负面新闻|网传/.test(content)) return { gap:'irrelevant' }
    if (/自愿召回/.test(plan.question) && !/自愿召回/.test(content)) return {gap:'entity'}
    if (plan.name && !content.includes(plan.name) || plan.batch && plan.batch !== batchOf(content)
      || /撤销|更正/.test(plan.question) && !/撤销|更正/.test(content)) return { gap:'entity' }
  } else if (topic === 'inspection') {
    if (!/抽检|不合格通报/.test(content) || !/化妆品|彩妆|粉底|口红/.test(content) || info.type!=='regulatory') return {gap:'irrelevant'}
  } else if (topic === 'regulation') {
    if (!/法规|条例|管理办法|规定/.test(content) || info.type !== 'regulatory' || /失效|废止/.test(content)) return { gap:'irrelevant' }
  } else if (!filterTopicalResearchResults([{content}],plan.question).length) return { gap:'irrelevant' }
  if (!plan.entity && /(?:^|\.)(?:tmall\.com|taobao\.com|tb\.cn|jd\.com)$/.test(new URL(url).hostname)) return {gap:'entity'}
  if (['commercial','comment'].includes(info.type) && ['regulation','recall'].includes(topic)) return {gap:'insufficient'}
  const version = digest([content,r.publishDate,eventAt,r.publisher])
  const noticeKind = topic !== 'recall' ? null : /撤销|更正/.test(content) ? '更正或撤销'
    : /自愿召回/.test(content) ? '企业自愿召回' : '召回相关公告'
  return { row:{ ...r, url:r.url, rawUrl:r.rawUrl || r.url, normalizedUrl:url, finalUrl:null, sourceId:digest(url),
    sourceVersion:version, acquisition:'search_summary', publishedAt:r.publishDate || null,
    publicationBasis:r.publishDate ? 'provider' : null, eventAt:eventAt || null, retrievedAt:r.accessedAt,
    expiresAt:new Date(expires).toISOString(), lifecycleStatus:'available', reviewStatus:'unreviewed', ...info,
    supports:[topic], noticeKind, limitations:['仅搜索摘要，未读取页面，不能确认完整性或当前效力。'] } }
}
function batchOf(text) { return text.match(/批次[：: ]*([A-Za-z0-9-]+)/)?.[1] }
function eventKey(r) {
  const token = r.content.match(/(?:公告编号|文号|公告号)[：: ]*([A-Za-z0-9-]+)/)?.[1]
  const product = r.content.match(/(?:产品|品牌)[：: ]+([^，；。 ]+)/)?.[1]
  const batch = batchOf(r.content)
  const version = r.content.match(/(?:20\d\d年?版|第.代|\d+(?:ml|g))/i)?.[0]
  const time = r.eventAt || r.publishDate
  return JSON.stringify([token || (!batch && !product ? r.title : ''),product,batch,version,time])
}
function conflictPair(rows, topic) {
  const negative = /没有召回|未(?:予|被|发布)?召回|无需召回|不召回|撤销|取消召回|终止召回/
  for (const [i,r] of rows.entries()) {
    const other = rows.slice(i+1).find(s => eventKey(s) === eventKey(r) &&
      (r.verificationStatus === 'conflict' || s.verificationStatus === 'conflict' ||
        topic === 'recall' && (negative.test(r.content)!==negative.test(s.content) || /更正/.test(r.content+s.content))))
    if (other) return [r,other]
  }
  return rows.filter(r=>r.verificationStatus==='conflict')
}
function distinct(rows) {
  const seen = new Set()
  return rows.filter(r => {
    const keys = [publicUrl(r.originalSourceUrl) || publicUrl(r.url),r.content.replace(/^(?:转载|转自)[^，。]*[，。]/,'').replace(/\s/g,'')]
    if (keys.some(key=>seen.has(key))) return false
    keys.forEach(k=>seen.add(k))
    return true
  })
}
function citation(r) {
  const {title,url,publisher,accessedAt} = r
  return {kind:'web', title,url,publisher,accessedAt, ...(r.sourceVersion ? {detail:{
    sourceId:r.sourceId, sourceVersion:r.sourceVersion, publishedAt:r.publishedAt, eventAt:r.eventAt,
    type:r.type, identity:r.identity, scope:r.supports[0], noticeKind:r.noticeKind, cached:!!r.cached,
    excerpt:r.content, expiresAt:r.expiresAt,
  }} : {})}
}
module.exports = { inspect, distinct, conflictPair, citation, identity, unsafe }
