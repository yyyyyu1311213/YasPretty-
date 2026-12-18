// Keep search instructions out of keywords; preserve the requested topic and date.
function requestsWebSearch(query) {
  const text = String(query || '')
  if (/(?:不用|不要|无需|不必|别)(?:再)?(?:联网|上网|搜索|检索)/.test(text)) return false
  return /(?:联网|上网|网上|网络)(?:搜索|检索|查询|查|搜)|(?:搜索|检索|搜一下|搜一搜)/.test(text)
}

function buildResearchRequest(query, now = new Date()) {
  let keywords = String(query || '').trim()
    .replace(/^(?:(?:请|麻烦|帮我|帮忙|给我|替我)\s*)+/, '')
    .replace(/^(?:(?:联网|上网|网上|网络)?(?:搜索|检索|查询|查一下|查一查|搜一下|搜一搜|查|搜)(?:一下|一下子)?\s*[：:]?\s*)+/, '')
    .replace(/[，,；;。\s]*(?:(?:并|并且|同时|请|帮我)\s*)*(?:给出|提供|附上|列出|注明)(?:参考)?(?:来源|链接|出处)(?:和(?:来源|链接|出处))?[。！!？?\s]*$/, '')
    .replace(/[。！!？?]+$/, '').trim()
  const options = {}
  let date = null
  if (/今天|今日/.test(keywords)) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: 'numeric', day: 'numeric',
    }).formatToParts(now).map(({ type, value }) => [type, value]))
    const { year, month, day } = parts
    date = { iso: `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`, label: `${year}年${month}月${day}日` }
    keywords = keywords.replace(/(?:今天|今日)(?:的)?/g, `${date.label} `)
    options.recency = 'oneDay'
  } else if (/最近|近期|本周/.test(keywords)) options.recency = 'oneWeek'
  else if (/最新|本月/.test(keywords) && !/20\d{2}/.test(keywords)) options.recency = 'oneMonth'
  return { query: keywords.replace(/\s+/g, ' ').trim(), options, date }
}

function filterResearchResults(results, request) {
  if (!request.date) return results
  // A successful search alone does not prove that an article is from today.
  return results.filter((result) => {
    const published = String(result.publishDate || '').match(/^\d{4}-\d{2}-\d{2}/)?.[0]
    if (published) return published === request.date.iso
    const title = String(result.title || '')
    const [year, month, day] = request.date.iso.split('-').map(Number)
    return new RegExp(`${year}(?:年|[-/.])0?${month}(?:月|[-/.])0?${day}(?:日|\\b|\\s|$)`).test(title)
  })
}

const researchTopicRules = [
  { pattern: /彩妆|眼妆|唇妆|眉妆|眼影|口红|唇膏|粉底|气垫|腮红|修容|遮瑕|睫毛|眉笔|彩妆品/, evidence: /彩妆|眼妆|唇妆|眉妆|眼影|口红|唇膏|粉底|气垫|腮红|修容|遮瑕|睫毛|眉笔/ },
  { pattern: /护肤|护肤品|面霜|精华|乳液|爽肤水|洁面|防晒/, evidence: /护肤|面霜|精华|乳液|爽肤水|洁面|防晒|护肤品/ },
  { pattern: /美妆|化妆品/, evidence: /美妆|化妆品|彩妆|眼影|口红|粉底|气垫|腮红|修容|遮瑕|睫毛|眉笔|面霜|精华|乳液|防晒/ },
]
const researchEventRules = [
  { pattern: /新品|上新|上市|发售|发布|推出|上架/, evidence: /新品|上新|上市|发售|发布|推出|上架|联名系列/ },
  { pattern: /促销|优惠|折扣|活动|双十二|双11|618/, evidence: /促销|优惠|折扣|活动|双十二|双11|618|券|满减/ },
  { pattern: /价格|售价|多少钱|现价/, evidence: /价格|售价|多少钱|元|¥|￥/ },
  { pattern: /成分|配方|抗氧化/, evidence: /成分|配方|原料|抗氧化/ },
  { pattern: /口碑|测评|评价|销量|排行/, evidence: /口碑|测评|评价|销量|排行|榜单/ },
]

function filterTopicalResearchResults(results, query = '') {
  const text = String(query || '')
  const topicRules = researchTopicRules.filter((rule) => rule.pattern.test(text))
  const eventRules = researchEventRules.filter((rule) => rule.pattern.test(text))
  if (!topicRules.length && !eventRules.length) return results
  return results.filter((result) => {
    const evidence = `${result.title || ''} ${result.content || ''}`
    if (topicRules.length && !topicRules.some((rule) => rule.evidence.test(evidence))) return false
    if (eventRules.length && !eventRules.some((rule) => rule.evidence.test(evidence))) return false
    return true
  })
}

function filterProductResearchResults(results, product, query = '', authorizations = []) {
  if (!product) {
    const { isPurchaseLinkRequest } = require('./product-research-policy.cjs')
    return isPurchaseLinkRequest(query) ? [] : results
  }
  const { classifyProductResearchTopic, topicEvidenceMatches } = require('./product-research-policy.cjs')
  const { brandAliases } = require('./product-resolver.cjs')
  const searchable = (result) => `${result.title || ''} ${result.content || ''} ${result.url || ''}`
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const brandTerms = brandAliases(product.brand)
    .filter(Boolean).map((term) => term.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())
  const modelTerms = String(product.name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .match(/[a-z0-9]{3,}/g) || []
  const distinctiveTerms = modelTerms.filter((term) => !['ultra', 'wear', 'foundation', 'liquid'].includes(term))
  const chineseNameTerms = String(product.name || '').match(/[\u4e00-\u9fff]{2,}/g) || []
  const chineseProductName = chineseNameTerms.find((term) => term.length >= 4)
  const identity = String(product.name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[\s（）()「」·'’\-]/g, '')
  if (!brandTerms.length && !identity) return []
  const asksAboutChange = /改版|改款|换代|版本|新版|旧版|新旧|配方|成分变化|升级版/.test(String(query || ''))
  const topic = classifyProductResearchTopic(query)
  return results.flatMap((result) => {
    const { matchControlledProductSource } = require('./controlled-product-source.cjs')
    const authorization = authorizations.find((item) => item && item.productId === (product.id || product.productId) && matchControlledProductSource(result, item))
    if (!authorization) return []
    result = { ...result, url: authorization.url, publisher: authorization.publisher || '发布方未知' }
    const text = searchable(result)
    const normalizedText = text.replace(/[\s（）()「」·'’\-]/g, '')
    const identifiesModel = identity && !distinctiveTerms.length && !chineseProductName
      ? normalizedText.includes(identity)
      : distinctiveTerms.length
      ? distinctiveTerms.every((term) => text.includes(term)) || Boolean(chineseProductName && text.includes(chineseProductName))
      : text.includes(chineseProductName)
    const identifiesBrand = brandTerms.length ? brandTerms.some((term) => text.includes(term)) : identifiesModel
    if (!identifiesBrand || !identifiesModel) return []
    const evidenceText = `${result.title || ''} ${result.content || ''}`
    const changeEvidence = /(?:配方|成分).{0,20}(?:调整|变化|更新|升级|改变|改版)|(?:调整|变化|更新|升级|改变|改版).{0,20}(?:配方|成分)|(?:新旧|新版|旧版|新版本|旧版本).{0,12}(?:配方|成分|版本|型号)|(?:版本|型号).{0,12}(?:更新|升级|变化|改版)|reformulat(?:ed|ion)|new formula|formula change|version update/i.test(text)
    if (topic && !topicEvidenceMatches(topic, evidenceText)) {
      // The official current product page can establish product identity, but
      // never establishes that a formula or version changed.
      if (topic === 'formula_change' && asksAboutChange && Boolean(authorization)) return { ...result, evidenceKind: 'current_product_page' }
      return []
    }
    if (!asksAboutChange) return [result]
    if (changeEvidence) return [{ ...result, evidenceKind: 'change_evidence' }]
    // A current product page is retained as bounded negative evidence.
    return Boolean(authorization) ? [{ ...result, evidenceKind: 'current_product_page' }] : []
  })
}

module.exports = { requestsWebSearch, buildResearchRequest, filterResearchResults, filterTopicalResearchResults, filterProductResearchResults }
