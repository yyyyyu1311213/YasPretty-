const topicPatterns = [
  ['formula_change', /改版|改款|换代|版本(?:更新|变化|升级)?|新版|旧版|新旧版本|配方.{0,4}(?:变化|更新|升级|改了)|换配方|升级版/],
  ['current_price', /价格|多少钱|售价|现价|到手价|实时价格|最新价格/],
  ['availability', /在售|还卖|有货|缺货|停产|下架|买得到|是否销售|还能买/],
  ['shade_update', /色彩(?:更新|变化)|新色|最新色号|色号(?:更新|变化|增加|新增)/],
  ['promotion', /促销|优惠|折扣|活动|券后价/],
  ['ingredient_fact', /成分|配方|原料/],
  ['review_current', /口碑|测评|评价|销量|排行|热度/],
  ['launch', /上市|发售|新品/],
  ['purchase_link', /哪里买|购买链接|商品链接|官方旗舰店/],
]

const identityNoise = /(?:请问|麻烦|帮我|帮忙|给我|替我|搜索|检索|联网|上网|网上|网络|查一下|查一查|搜一下|搜一搜|查|搜|想了解|想知道|现在|目前|当前|实时|最新|最近|近期|今年|今年的|多少钱|价格|售价|现价|到手价|成分|配方|原料|色号|色彩|在售|还卖|有货|缺货|停产|下架|买得到|是否销售|还能买|促销|优惠|折扣|活动|券后价|口碑|测评|评价|销量|排行|热度|上市|发售|新品|改版|改款|换代|版本|更新|变化|升级|新版|旧版|新旧|吗|么|呢|多少|有哪些|是什么|如何|怎么样|好吗|好用吗|的|粉底液|粉底|底妆|气垫|遮瑕|散粉|蜜粉|眼影|眉笔|眉粉|腮红|口红|唇膏|睫毛膏|化妆品|产品|商品|这款|那款|它)/g
const categoryPattern = /粉底液|粉底|底妆|气垫|遮瑕(?:液|膏)?|散粉|蜜粉|眼影|眉笔|眉粉|腮红|口红|唇膏|睫毛膏|护肤品|化妆品/

function classifyProductResearchTopic(query) {
  const text = String(query || '').normalize('NFKC')
  return topicPatterns.find(([, pattern]) => pattern.test(text))?.[0] || null
}

function hasProductFactQuestion(query) {
  return Boolean(classifyProductResearchTopic(query))
    || /适合.{0,8}(?:肤质|干皮|油皮|混油|敏感肌)|持妆多久|会不会卡粉|妆效/.test(String(query || ''))
}

function isProductResearchRequired({ query, intent, product, productMatched = Boolean(product) }) {
  const { requestsWebSearch } = require('./research-request.cjs')
  if (['unsupported_sensitive', 'off_topic', 'greeting_help', 'clarification'].includes(intent)) return false
  if (requestsWebSearch(query)) return true
  if (intent === 'external_research') return true
  return Boolean(classifyProductResearchTopic(query))
}

function resolveProductResearchTarget(query, products = []) {
  const text = String(query || '').normalize('NFKC')
  const { namedProducts } = require('./product-resolver.cjs')
  const named = namedProducts(text, products)
  if (named.length === 1) return { brand: named[0].brand, name: named[0].name, productId: named[0].id, catalog: true }
  const matches = Array.isArray(products) ? products.filter((product) => {
    const brand = String(product.brand || '').normalize('NFKC')
    const name = String(product.name || '').normalize('NFKC')
    return brand && name && text.toLowerCase().includes(brand.toLowerCase())
      && text.toLowerCase().includes(name.toLowerCase())
  }) : []
  if (matches.length === 1) return { brand: matches[0].brand, name: matches[0].name, productId: matches[0].id, catalog: true }

  const category = text.match(categoryPattern)
  if (!category || matches.length > 1) return null
  const prefix = text.slice(0, category.index).replace(/^\s*20\d{2}\s*/, '')
  const identity = prefix.replace(identityNoise, '').replace(/[：:，,；。！？?（）()「」·'’\-]/g, ' ').replace(/[,;]/g, ' ').replace(/\s+/g, ' ').trim()
  const normalized = identity.toLowerCase().replace(/\s+/g, '')
  const distinct = normalized.replace(/[^\p{Script=Han}a-z0-9]/giu, '')
  if ([...distinct].length < 4 || /^(?:粉底液|粉底|底妆|气垫|遮瑕|散粉|蜜粉)$/.test(distinct)) return null
  if (products.some((product) => String(product.brand || '').normalize('NFKC').toLowerCase() === normalized)) return null
  const knownBrand = Object.keys(knownOfficialDomains)
    .sort((a, b) => b.length - a.length)
    .find((brand) => normalized.includes(brand.toLowerCase()))
  if (knownBrand) {
    const brand = knownBrand
    const name = identity.replace(new RegExp(brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '').replace(/\s+/g, ' ').trim()
    return { brand, name: name || identity, catalog: false }
  }
  return { brand: '', name: identity, catalog: false }
}

function topicEvidenceMatches(topic, text) {
  const value = String(text || '')
  switch (topic) {
    case 'formula_change': return /配方|成分|改版|改款|换代|版本|formula|reformulat|new formula/i.test(value)
    case 'current_price': return /价格|售价|现价|到手价|券后价|price|¥|￥|\d+(?:\.\d{1,2})?\s*元/i.test(value)
    case 'availability': return /在售|有货|缺货|停产|下架|销售|买得到|available|discontinued|out of stock/i.test(value)
    case 'shade_update': return /色号|色彩|新色|色调|色卡|shade|color/i.test(value)
    case 'promotion': return /促销|优惠|折扣|活动|券后价|优惠券|满减/i.test(value)
    case 'ingredient_fact': return /成分|配方|原料|ingredient|formula/i.test(value)
    case 'review_current': return /口碑|测评|评价|销量|排行|热度|评测|review|rating/i.test(value)
    case 'launch': return /上市|发售|新品|发布|推出|launch|released/i.test(value)
    case 'purchase_link': return /官方旗舰店|官方店|天猫|淘宝|购买|商品链接/i.test(value)
    default: return true
  }
}

const knownOfficialDomains = {
  'lancôme': ['lancome.com.cn'], lancome: ['lancome.com.cn'], '兰蔻': ['lancome.com.cn'],
  dior: ['dior.cn'], '迪奥': ['dior.cn'], 'estée lauder': ['esteelauder.com.cn'], esteelauder: ['esteelauder.com.cn'], '雅诗兰黛': ['esteelauder.com.cn'],
  ysl: ['yslbeautycn.com'], '圣罗兰': ['yslbeautycn.com'], mac: ['maccosmetics.com.cn'], '魅可': ['maccosmetics.com.cn'],
  chanel: ['chanel.cn'], chanelbeauty: ['chanel.cn'], '香奈儿': ['chanel.cn'],
  nars: ['narscosmetics.com.cn'], '娜斯': ['narscosmetics.com.cn'],
  'bobbi brown': ['bobbibrown.com.cn'], bobbibrown: ['bobbibrown.com.cn'], '芭比波朗': ['bobbibrown.com.cn'],
  'giorgio armani': ['armanibeauty.cn'], armani: ['armanibeauty.cn'], '阿玛尼': ['armanibeauty.cn'],
  laneige: ['laneige.com.cn'], '兰芝': ['laneige.com.cn'],
  'make up for ever': ['makeupforever.com.cn'], mufe: ['makeupforever.com.cn'], '玫珂菲': ['makeupforever.com.cn'],
  shiseido: ['shiseido.com.cn'], '资生堂': ['shiseido.com.cn'],
}

function officialResearchDomains(target, products = []) {
  const brand = String(target?.brand || '').normalize('NFKC').toLowerCase().trim()
  const domains = new Set(['bebd.bevol.com', ...(knownOfficialDomains[brand] || [])])
  const matchingProducts = products.filter((product) => String(product.brand || '').normalize('NFKC').toLowerCase().trim() === brand)
  for (const product of matchingProducts) {
    for (const source of product.informationSources || []) {
      try {
        const host = new URL(source.url).hostname.toLowerCase().replace(/^www\./, '')
        if (host && !/taobao|tmall|tb\.cn|jd\.com|pinduoduo/.test(host)) domains.add(host)
      } catch { /* Invalid catalog links are not search allowlist entries. */ }
    }
  }
  return [...domains]
}

function isAllowedOfficialSource(url, domains) {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '')
    return domains.some((domain) => host === domain || host.endsWith('.' + domain))
  } catch { return false }
}

module.exports = { classifyProductResearchTopic, hasProductFactQuestion, isProductResearchRequired, resolveProductResearchTarget, topicEvidenceMatches, officialResearchDomains, isAllowedOfficialSource }
