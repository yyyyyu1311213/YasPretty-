const { deniesNetwork, deniesWeather, outsideScope } = require('../../../src/features/assistant/dialogue-policy.js')
const { requestsWebSearch } = require('./research-request.cjs')
const { isProductResearchRequired } = require('./product-research-policy.cjs')

const currentWeatherPattern = /(?:今天|今日|明天|明日|后天|现在|此刻|实时|当前|今晚|明早|明晚).{0,12}(?:天气|气温|温度|降不降温|升不升温|降温|升温|下雨|降雨|下雪|湿度|干燥|干不干|干吗|潮不潮|热不热|冷不冷|几度|多少度)|(?:天气|气温|温度|降不降温|升不升温|降温|升温|下雨|降雨|下雪|湿度|干燥|干不干|干吗|潮不潮|热不热|冷不冷|几度|多少度).{0,12}(?:今天|今日|明天|明日|后天|现在|此刻|实时|当前|今晚|明早|明晚)/
const beautyScopePattern = /美妆|彩妆|化妆|护肤|肤质|皮肤|妆|粉底|气垫|散粉|遮瑕|修容|眼影|眉笔|腮红|口红|化妆品|产品|商品|品牌|价格|多少钱|成分|色号|上市|促销|口碑|配方|新闻/
const freshnessPattern = /最新|当前|实时|现在|今天|今日|明天|明日|今晚|明早|今年|新品|上市|发售|促销|价格|多少钱|现价|到手价|成分|配方|口碑|测评|销量|排行|改版|改款|换代|新版|旧版|(?:最近|近期).{0,12}(?:价格|促销|成分|配方|口碑|测评|上市|新品|改版|改款|换代)/
const currentFactPattern = /(?:最新|当前|实时|今天|今日|明天|明日|今晚|明早|今年|新品|上市|发售|促销|价格|售价|现价|到手价|成分|配方|口碑|测评|销量|排行|改版|改款|换代|新版|旧版)|(?:最近|近期).{0,12}(?:价格|促销|成分|配方|口碑|测评|上市|新品|改版|改款|换代)/

function decideResearchPolicy({ query = '', intent = '', weather = false, matchedCatalogProduct = false } = {}) {
  const text = String(query || '')
  const freshness = freshnessPattern.test(text) ? 'current' : 'stable'
  if (deniesNetwork(text) || weather && deniesWeather(text) || outsideScope(text) || ['off_topic', 'unsupported_sensitive', 'greeting_help', 'clarification'].includes(intent)) {
    return { shouldSearch: false, tool: 'none', freshness, reason: '该意图不允许调用外部检索。', fallback: 'local_or_refusal' }
  }
  if (weather && currentWeatherPattern.test(text)) {
    return { shouldSearch: true, tool: 'weather', freshness: 'current', reason: '用户询问当前或指定日期天气，使用天气 provider。', fallback: 'state_unavailable_without_guessing' }
  }
  if (ordinaryTutorial(text) || /历史参考价|只看已记录|价格什么时候核验/.test(text))
    return {shouldSearch:false,tool:'none',freshness:'stable',reason:'仅用站内资料。',fallback:'controlled_knowledge_or_local'}
  const explicitSearch = requestsWebSearch(text)
  const dailyContext = /今天|今日|明天|明日|今晚|明早/.test(text) && !/最新|实时|价格|成分|新品|改版|上市|促销|公告|口碑|测评|配方|销量|排行/.test(text)
    && ['beauty_knowledge','catalog_recommendation','makeup_plan'].includes(intent)
  const needsCurrentBeautyEvidence = !dailyContext && currentFactPattern.test(text) && beautyScopePattern.test(text)
  const productFactNeedsEvidence = isProductResearchRequired({ query: text, intent, productMatched: matchedCatalogProduct })
  const shouldSearch = explicitSearch || intent === 'external_research' || needsCurrentBeautyEvidence || productFactNeedsEvidence
  if (!shouldSearch) return { shouldSearch: false, tool: 'none', freshness, reason: '未检测到需要外部证据的美妆时效问题。', fallback: 'controlled_knowledge_or_local' }
  return { shouldSearch: true, tool: 'web_search', freshness: 'current',
    reason: explicitSearch ? '用户明确要求联网检索。' : '该问题涉及需要检索核验的美妆时效事实。',
    fallback: 'state_unavailable_without_guessing' }
}

function ordinaryTutorial(text) {
  return /教程|怎么洗|怎么清洁|如何清洗|怎么画|怎么涂|怎么用|怎么化|手法|步骤|原理|定义/.test(text)
    && !/最新|近期研究|趋势|召回|新闻|法规|新品|上市|实时价格|现价|新配方/.test(text)
}
module.exports = { decideResearchPolicy, ordinaryTutorial }
