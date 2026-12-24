const { buildResearchRequest } = require('./research-request.cjs')
const { classifyProductResearchTopic } = require('./product-research-policy.cjs')
const { variantSelector } = require('./fact-query.cjs')
const { shanghaiDate, day, dateValue, policyVersion } = require('../../providers/external-policy.cjs')

const terms = /化妆品|化妆刷|美妆|彩妆|护肤品?|粉底液?|底妆|气垫|散粉|遮瑕|口红|眼影|唇膏|防晒|乳液|面霜|精华|眉笔|腮红|睫毛膏|香水|烟酰胺|视黄醇|美容|眼妆|美白|召回|自愿|更正|撤销|撤回|公告|法规|生效|有效|条例|政策|通报|监管|抽检|备案|新闻|研究|市场|上市|新品|发布|发售|改版|版本|变化|升级|口碑|测评|销量|排行|评价|热度|成分|配方|原料|最新|近期|最近|促销|优惠券?|活动|折扣|价格|现价|到手价|售价|多少钱|在售|下架|新色|色号|趋势|流行|报道|联名|抗氧化|安全|规则|规定|20\d{2}年/g
const topics = { formula_change:'最近 改版 配方 成分', current_price:'多少钱 价格', availability:'在售',
  shade_update:'最新色号', promotion:'促销 优惠', ingredient_fact:'成分 配方', review_current:'口碑 测评',
  launch:'新品 上市', inspection:'化妆品 抽检 不合格 通报', recall:'化妆品 召回 公告 更正 撤销', regulation:'化妆品 法规 有效', general:'美妆 新闻' }
function planResearch(question, now, { product, subject = 'self', fields = [], requested = true } = {}) {
  const legacy = buildResearchRequest(question, now)
  const asOf = shanghaiDate(now)
  const topic = /召回/.test(question) ? 'recall' : /抽检|不合格通报/.test(question) ? 'inspection' : /法规|条例|监管规定/.test(question) ? 'regulation'
    : classifyProductResearchTopic(question) || 'general'
  const variant = variantSelector(question)
  const quantity = question.match(/\d{1,3}(?:\.\d+)?\s*(?:ml|g|毫升|克)/i)?.[0]
  const batch = question.match(/批次\s*[:：]?\s*([A-Za-z0-9-]{1,20})/i)?.[1]
  const explicit = question.match(/(20\d\d)[年-](\d{1,2})[月-](\d{1,2})/)
  const clarification = []
  const date = explicit && [explicit[1], explicit[2].padStart(2,'0'), explicit[3].padStart(2,'0')].join('-')
  if (date && (!Number.isFinite(dateValue(date)) || date > asOf)) clarification.push('有效日期')
  const year = !date && !variant.version && (question.match(/(?:^|\s)(20\d\d)(?:年|\s|$)/)?.[1] || (/今年/.test(question) ? asOf.slice(0,4) : null))
  if (year > asOf.slice(0,4)) clarification.push('年份')
  if ([variant.sku,batch].some(code=>code && (code.length>24 || /\d{10}/.test(code)))) clarification.push('有效的公开商品编号')
  const effective = /有效|现行|查询到|查到|可查/.test(question)
  const event = /发生|实施|生效日期/.test(question)
  const month = /近(?:一|1|个)*月|近30[天日]/.test(question)
  const days = month ? 30 : /最近|近期|近一周/.test(question) ? 7 : 0
  const target = date || (legacy.date && !effective ? asOf : null)
  const start = target || (days && !effective ? shanghaiDate(+now - (days - 1) * day) : null)
  const end = target || asOf
  const axis = event ? 'event' : start ? 'publication' : 'available'
  const label = (year ? year+' 年度资料（历史摘录，不能确认最新状态）' : start ? start + (start === end ? '' : ' 至 ' + end) + (event ? '发生' : '发布')
    : '截至 ' + asOf + ' 可查询的资料') + '（北京时间）'
  const options = event || effective ? {} : month ? { recency:'oneMonth' } : legacy.options
  const words = [...new Set(question.match(terms) || [])].join('')
  // Construct from catalog identifiers and a finite vocabulary. No free-form
  // prefix, user profile, task reference or chat history crosses this boundary.
  const named = product?.id ? [product.brand, product.name].join(' ') : ''
  if (product && !product.id && !product.name?.trim()) clarification.push('可对应的完整商品名称和版本')
  const spec = [variant.version, variant.sku && 'SKU ' + variant.sku, quantity, batch && '批次 ' + batch].filter(Boolean)
  if (['recall','inspection','regulation'].includes(topic) && !named) {
    const clause=question.split(/[，,；;。！？?]/).find(s=>/召回|抽检|法规|条例/.test(s)) || ''
    const prefix=(clause.match(/^(.*?)(?:化妆品|美妆|彩妆|召回|抽检|法规|条例)/)?.[1] || '')
      .replace(terms,'').replace(/请|帮我|联网|检索|搜索|查询|查到|发布的|发布|有什么|有哪些|有没有|有|哪些|什么|现在|目前|当前|今天|今日|今年|现行的?|截至|近一个月|近|一周|一个月|天|日|月|年|的|仍|可|是|否|[\d\s年-]/g,'')
    if (prefix) clarification.push('具体对象或公告范围')
  }
  const topicText = ['recall','regulation','inspection'].includes(topic) || product
    ? topics[topic] : words
  const query = [year && year+'年',target && (legacy.date?.iso === target ? legacy.date.label : target), named, ...spec,
    topicText, ...fields.map(f=>({ingredients:'成分',price:'多少钱',launch:'上市',promotion:'促销'})[f])]
    .filter(Boolean).join(' ').trim().replace(/\s+/g,' ')
  if (!query || query.length > 70 || variant.otherVariant || /(?:这款|该产品|某款)/.test(question) && !named) clarification.push('具体商品、版本或主题')
  if (topic === 'recall' && !named && /是否|在不在|属于|被召回|批次|这款|品牌/.test(question) && !batch) clarification.push('商品全名和批次')
  const qualifier = question.match(/更正|撤销|自愿召回|撤回|抽检/)?.[0]
  const key = JSON.stringify([policyVersion, subject, topic, product?.id, spec, qualifier, query, axis, start, end, asOf, options])
  return { question, topic, entity:product?.id || null, name:product?.id ? product.name : null, variant, quantity, batch,
    query, options, key, clarification, allowedTools: requested ? ['search'] : [], pageRead:false,
    budget:{ attempts:3, results:5 }, requiredSource:['recall','regulation','inspection'].includes(topic)?'regulatory':product?'flagship':'attributed',
    time:{ asOf, year, axis, start, end, label }, date:target && { iso:target } }
}
module.exports = { planResearch }
