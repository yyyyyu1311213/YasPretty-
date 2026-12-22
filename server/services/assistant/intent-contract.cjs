const { resolveProducts } = require('./product-resolver.cjs')
const { decideResearchPolicy } = require('./research-policy.cjs')

const categoryPattern = /粉底液|粉底|底妆|气垫|遮瑕|散粉|蜜粉|眉笔|眉粉|眼影|腮红|口红|唇膏|睫毛膏|修容/
const currentPattern = /召回|最新|近期|最近|当前|实时|现在|今天|今日|明天|明日|今晚|明早|今年|新品|上市|发售|促销|价格|多少钱|现价|成分|配方|口碑|测评|销量|排行|改版|改款|换代|新版|旧版/
const cityPattern = /(?:在|查询|查一下|搜索|看看)([\p{Script=Han}]{2,12}?)(?:市)?(?:今天|明天|后天|现在|今晚|明早|天气|气温|温度)|^([\p{Script=Han}]{2,10}?)(?:市)?(?:今天|明天|后天|今晚|明早|现在|当前|实时)/u

function extractIntentEntities(query, products = [], messages = []) {
  const text = String(query || '').trim()
  const resolved = resolveProducts(text, products, messages)
  const category = text.match(categoryPattern)?.[0] || ''
  const cityMatch = text.match(cityPattern)
  const city = cityMatch?.[1] || cityMatch?.[2] || ''
  return {
    productIds: [...new Set((resolved.products || []).map(({ id }) => id))].slice(0, 6),
    category,
    city,
    freshness: currentPattern.test(text) ? 'current' : 'stable',
  }
}

function createIntentDecision({ query, intent, products = [], messages = [], weather = false, matchedCatalogProduct = false } = {}) {
  const entities = extractIntentEntities(query, products, messages)
  const research = decideResearchPolicy({ query, intent, weather, matchedCatalogProduct: matchedCatalogProduct || entities.productIds.length > 0 })
  const confidence = intent === 'off_topic' ? 0.82
    : intent === 'clarification' ? 0.7
      : entities.productIds.length || entities.city || entities.category ? 0.93
        : ['unsupported_sensitive', 'greeting_help'].includes(intent) ? 0.98 : 0.86
  const reasons = [
    `路由为 ${intent}。`,
    entities.productIds.length ? '识别到站内商品实体。' : '',
    entities.category ? `识别到品类：${entities.category}。` : '',
    entities.city ? `识别到地点：${entities.city}。` : '',
    research.reason,
  ].filter(Boolean)
  return { intent, confidence, confidenceKind: 'rule_score', entities, needsWeb: research.tool === 'web_search', researchKind: research.tool,
    needsClarification: intent === 'clarification', reasons }
}

module.exports = { createIntentDecision, extractIntentEntities }
