import { describe, expect, it, vi } from 'vitest'
import service from '../assistant-service.cjs'
import resolver from './product-resolver.cjs'
import router from './intent-router.cjs'
import parameters from './parameters.cjs'
import questions from './questions.cjs'
import execution from './execution.cjs'
import { products as catalogProducts } from '../../../src/data/products.js'

const products = [
  { id: 'a', brand: '合成品牌', name: '星光气垫（哑光）', category: '气垫', skins: ['油皮'], finish: '哑光', price: 300, scenes: ['通勤'], shades: [], wear: 8, coverage: '中', recommendationReady: true },
  { id: 'b', brand: '合成品牌', name: '月光粉底液', category: '粉底液', skins: ['干皮'], finish: '自然光泽', price: 500, scenes: ['通勤'], shades: [], wear: 8, coverage: '中', recommendationReady: true },
]
// Deterministic assertions exercise provider failure; successful expression has dedicated cases.
const provider = () => ({ configured: true, modelName: 'synthetic', chat: vi.fn(async () => { throw new Error('synthetic unavailable') }), search: vi.fn(async () => []) })

describe('AI-R01 server orchestration', () => {
  it.each([
    ['我皮肤红肿刺痛，怎么上妆？', ['我皮肤红肿刺痛，怎么上妆']],
    ['推荐通勤粉底，预算150元，直接推荐吧', ['推荐通勤粉底，预算150元，直接推荐吧']],
    ['粉底起皮怎么办？另外眉毛中间有空隙怎么办？先不要推荐商品。', ['粉底起皮怎么办', '眉毛中间有空隙怎么办']],
    ['自然妆底妆和遮瑕怎么安排，能讲简单点吗？', ['自然妆底妆和遮瑕怎么安排，能讲简单点吗']],
    ['偏圆眼型怎么画眼妆？请把步骤说清楚', ['偏圆眼型怎么画眼妆，请把步骤说清楚']],
    ['杏仁眼怎么画眼妆？换个风格', ['杏仁眼怎么画眼妆，换个风格']],
    ['口袋眼影怎么搭配，换个说法讲直接点', ['口袋眼影怎么搭配，换个说法讲直接点']],
    ['想确认一个细节，眉毛稀疏的地方怎么补比较自然，这点怎么理解？', ['想确认一个细节，眉毛稀疏的地方怎么补比较自然，这点怎么理解']],
  ])('splits only independent questions while preserving safety and directives: %s', (query, expected) => {
    expect(questions.decomposeQuestions(query).questions.map(({ question }) => question)).toEqual(expected)
  })

  it('carries a current weather question into an elliptical makeup follow-up', () => {
    const query = '哈尔滨今天什么天气？按这个天气，底妆该偏控油还是保湿？'
    const decomposition = questions.decomposeQuestions(query, products)
    expect(decomposition.questions).toHaveLength(1)
    expect(decomposition.questions[0].executionQuery).toContain('哈尔滨今天什么天气')
    expect(router.intentRouter(decomposition.questions[0].executionQuery, products)).toBe('catalog_recommendation')
  })

  it('keeps the screenshot wording in one weather-aware makeup knowledge task', () => {
    const query = '乌鲁木齐现在干吗？这种环境下底妆怎么减少卡粉？'
    const decomposition = questions.decomposeQuestions(query, products)
    expect(router.intentRouter(query, products)).toBe('beauty_knowledge')
    expect(decomposition.questions).toHaveLength(1)
    expect(decomposition.questions[0].executionQuery).toBe(query)
    expect(decomposition.subtasks).toHaveLength(2)
    expect(decomposition.subtasks[0]).toMatchObject({ intent: 'external_question', researchKind: 'weather', dependsOn: [] })
    expect(decomposition.subtasks[1]).toMatchObject({ intent: 'beauty_knowledge', dependsOn: [0] })
  })

  it('returns a structured intent with entities, confidence, and an independent research decision', () => {
    const decision = router.intentDecision('北京今晚降不降温？明早通勤底妆怎么做？', products)
    expect(decision).toMatchObject({ intent: 'beauty_knowledge', confidence: expect.any(Number),
      entities: { city: '北京', category: '底妆', freshness: 'current' }, researchKind: 'weather', needsWeb: false })
    expect(router.needsWebSearch('北京今晚降不降温？明早通勤底妆怎么做？', 'beauty_knowledge', products)).toBe(false)
    expect(decision.reasons.length).toBeGreaterThanOrEqual(2)
  })

  it('keeps the actual screenshot request intact and recognizes air-dryness as weather context', () => {
    const query = '乌鲁木齐今天空气比较干，我底妆容易卡粉，怎么调整？'
    const decomposition = questions.decomposeQuestions(query, products)
    expect(router.intentRouter(query, products)).toBe('beauty_knowledge')
    expect(decomposition.questions).toHaveLength(1)
    expect(decomposition.questions[0].executionQuery).toBe(query)
  })

  it.each([
    ['巴黎今天下雨，我要通勤，妆面怎么安排？', '巴黎'],
    ['哈尔滨今天下雪，我要通勤，妆面怎么安排？', '哈尔滨'],
    ['北京今天干燥，底妆怎么安排？', '北京'],
    ['石家庄今天风大，通勤妆怎么安排？', '石家庄'],
    ['北京今晚降不降温？如果明天早起通勤，十分钟底妆怎么做？', '北京'],
    ['上海明早会不会闷？按查到的天气安排一个不容易厚重的妆。', '上海'],
    ['深圳后天会不会下雨？雨天出门，遮瑕和定妆谁先谁后？', '深圳'],
    ['武汉明早有雨吗？有雨的话，气垫补妆要注意哪些用量问题？', '武汉'],
  ])('extracts a location from weather makeup requests in %s', (query, city) => {
    expect(router.intentRouter(query, products)).toBe(/十分钟/.test(query) ? 'beauty_knowledge' : 'makeup_plan')
    expect(service.extractWeatherLocation(query)).toBe(city)
  })

  it.each([
    ['海口明天热不热，出门适合水光妆还是雾面妆？', 'makeup_plan'],
    ['乌鲁木齐现在很干吗？这种环境下底妆怎么少卡粉？', 'beauty_knowledge'],
    ['兰州今天风大不大，通勤妆需要怎么定妆？', 'makeup_plan'],
    ['福州这会儿湿度怎么样，油皮画水光妆要注意啥？', 'makeup_plan'],
  ])('routes a current weather plus makeup request to the weather-aware path: %s', (query, intent) => {
    expect(router.intentRouter(query, products)).toBe(intent)
  })

  it('inherits the named product and timely version-change context into compound subquestions', () => {
    const parent = '合成品牌星光气垫最近改版了吗；它的配方有变化吗'
    const decomposition = questions.decomposeQuestions(parent, products)
    expect(decomposition.questions).toHaveLength(2)
    expect(decomposition.questions.map(({ question }) => question)).toEqual(['合成品牌星光气垫最近改版了吗', '它的配方有变化吗'])
    expect(decomposition.questions[1].executionQuery).toContain('合成品牌 星光气垫（哑光）')
    expect(decomposition.questions[1].executionQuery).toContain('时效要求：最近')
    expect(router.intentRouter(decomposition.questions[1].executionQuery, products)).toBe('external_research')
  })

  it('retrieves a definition of thin application from the controlled foundation tutorial', () => {
    const { searchKnowledge } = require('../../knowledge/beauty-knowledge.cjs')
    expect(searchKnowledge('薄涂是什么意思', 'beauty_knowledge').entries.map(({ id }) => id)).toContain('foundation-application-basics')
  })

  it('answers both parts of a compound beauty question without product cards when asked', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query: '粉底起皮怎么办？另外眉毛中间有空隙怎么办？先不要推荐商品。' })
    expect(result.coverage).toHaveLength(2)
    expect(result.coverage.map((item) => item.question)).toEqual(['粉底起皮怎么办', '眉毛中间有空隙怎么办'])
    expect(result.coverage.every((item) => item.status === 'answered')).toBe(true)
    expect(result.coverage.flatMap((item) => item.productIds)).toEqual([])
    expect(result.answer).toContain('起皮')
    expect(result.answer).toMatch(/眉毛|眉妆/)
    expect(result.answer).not.toContain('[[PRODUCT:')
  })

  it('does not treat a generic foundation category as a named product filter', async () => {
    const { products: catalog } = require('../../../src/data/products.js')
    const api = service.createAssistantService({ products: catalog, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query: '预算1000帮我推荐一款油皮可用的粉底液' })
    expect(result.coverage[0].productIds).toEqual(['estee-lauder-double-wear'])
    const three = await api.answer({ query: '预算1000帮我推荐三款油皮可用的粉底液' })
    expect(three.coverage[0].productIds).toEqual(['estee-lauder-double-wear', 'dior-forever-matte', 'ysl-all-hours'])
    expect(result.answer).toContain('[[PRODUCT:estee-lauder-double-wear]]')
  })

  it('does not answer a Lancome formula-change question from unrelated brand news', async () => {
    const { products: catalog } = require('../../../src/data/products.js')
    const zhipuProvider = { configured: true, modelName: 'synthetic',
      search: vi.fn(async () => [{ title: '兰蔻品牌新闻：眼影新品上市', url: 'https://example.test/news', publisher: '测试来源', accessedAt: '2026-11-30T00:00:00.000Z', content: '兰蔻发布眼影新品与品牌活动信息。' }]),
      chat: vi.fn(async () => '不应根据无关来源生成答案') }
    const api = service.createAssistantService({ products: catalog, zhipuProvider })
    const result = await api.answer({ query: '兰蔻 Teint Idole Ultra Wear 持妆粉底液最近改版了吗？' })
    expect(result.coverage[0]).toMatchObject({ status: 'unavailable', retrievalStatus: 'no_sources' })
    expect(result.answer).toMatch(/无法确认|没有查到能确认/)
    expect(zhipuProvider.search).toHaveBeenCalledOnce()
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })

  it('falls back to another search engine when official product filters reject the first engine results', async () => {
    const { searchSources } = require('./tools.cjs')
    const provider = {
      searchEngineName: 'search_std',
      search: vi.fn(async (_query, { searchEngine }) => searchEngine === 'search_std'
        ? [{ title: '品牌活动', url: 'https://www.esteelauder.com.cn/news', publisher: '雅诗兰黛', accessedAt: '2026-11-30T00:00:00.000Z', content: '雅诗兰黛品牌活动。' }]
        : [{ title: 'Double Wear 持妆粉底液', url: 'https://www.esteelauder.com.cn/products/double-wear', publisher: '雅诗兰黛官网', accessedAt: '2026-11-30T00:00:00.000Z', content: '雅诗兰黛 Double Wear 持妆粉底液产品页。' }]),
    }
    const result = await searchSources(provider, '雅诗兰黛 Double Wear 持妆粉底液最近改版配方', {
      domains: ['esteelauder.com.cn'],
      acceptResults: (results) => results.filter((item) => /Double Wear|持妆粉底液/.test(`${item.title} ${item.content}`)),
    })

    expect(provider.search.mock.calls.map(([, options]) => options.searchEngine)).toEqual(['search_std', 'search_pro_quark'])
    expect(result[0].title).toContain('Double Wear')
  })

  it('does not use search-engine fallback to bypass authentication or quota failures', async () => {
    const { searchSources } = require('./tools.cjs')
    const provider = { searchEngineName: 'search_std', search: vi.fn(async () => { throw Object.assign(new Error('blocked'), { code: 'PROVIDER_QUOTA_EXHAUSTED' }) }) }
    await expect(searchSources(provider, 'query')).rejects.toMatchObject({ code: 'PROVIDER_QUOTA_EXHAUSTED' })
    expect(provider.search).toHaveBeenCalledOnce()
  })

  it('resolves Estée Lauder DW to the catalog product and shares one formula-change search across compound questions', async () => {
    const { products: catalog } = require('../../../src/data/products.js')
    const resolver = require('./product-resolver.cjs')
    const policy = require('./product-research-policy.cjs')
    const query = '雅诗兰黛 DW 粉底液最近改版了吗？配方有变化吗？'
    expect(resolver.namedProducts(query, catalog).map(({ id }) => id)).toEqual(['estee-lauder-double-wear'])
    expect(policy.resolveProductResearchTarget(query, catalog)).toMatchObject({
      productId: 'estee-lauder-double-wear', brand: 'Estée Lauder', name: '持妆粉底液', catalog: true,
    })
    const source = { title: '雅诗兰黛持妆粉底液产品页', url: 'https://www.esteelauder.com.cn/products/double-wear',
      publisher: '雅诗兰黛中国官网', accessedAt: '2026-11-30T00:00:00.000Z', content: 'Double Wear 持妆粉底液产品信息。' }
    const zhipuProvider = { configured: true, modelName: 'synthetic', search: vi.fn(async () => [source]),
      chat: vi.fn(async () => '不应由模型推断是否改版') }
    const api = service.createAssistantService({ products: catalog, zhipuProvider })
    const result = await api.answer({ query })
    expect(zhipuProvider.search).toHaveBeenCalledOnce()
    expect(zhipuProvider.search).toHaveBeenCalledWith(expect.stringMatching(/持妆粉底液.*最近.*改版.*配方/), expect.objectContaining({
      domains: ['detail.tmall.com', 'item.taobao.com'], recency: 'oneWeek',
    }))
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
    expect(result.intent).toBe('compound')
    expect(result.sources.some((item) => item.url === source.url)).toBe(false)
    expect(result.answer).toContain('受控官方旗舰店同版本直接商品页')
    expect(result.answer).not.toContain('没有变化')
    expect(result.coverage).toHaveLength(2)
    expect(result.coverage.every((item) => item.status === 'unavailable' && item.usedWebSearch)).toBe(true)
    expect(result.coverage.every((item) => item.sources.every((citation) => citation.url !== source.url))).toBe(true)
    expect(result.coverage[1].missing.join('')).toContain('受控官方旗舰店同版本直接商品页')
    expect(result.answer).not.toContain('商品或引用我暂时确认不了')
  })

  it('rejects brand product pages for current catalog facts and keeps historical reference data', async () => {
    const { products: catalog } = require('../../../src/data/products.js')
    const source = { title: 'Dior 锁妆柔润亮泽粉底液价格', url: 'https://dior.cn/beauty/products/foundation', publisher: 'Dior',
      accessedAt: '2026-11-30T00:00:00.000Z', content: 'Dior 锁妆柔润亮泽粉底液，价格：690元。' }
    const zhipuProvider = { configured: true, modelName: 'synthetic', search: vi.fn(async () => [source]),
      chat: vi.fn(async () => JSON.stringify({ claims: [{ productId: 'dior-forever-skin-glow', field: 'price', value: '690元', sourceIds: ['search:1'] }] })) }
    const api = service.createAssistantService({ products: catalog, zhipuProvider })
    const result = await api.answer({ query: 'Dior 锁妆柔润亮泽粉底液现在多少钱？' })
    expect(result).toMatchObject({ intent: 'product_fact', usedWebSearch: false, answerMode: 'local' })
    expect(zhipuProvider.search).toHaveBeenCalledWith(expect.stringContaining('Dior'), expect.objectContaining({ domains: ['detail.tmall.com', 'item.taobao.com'] }))
    expect(result.sources.some((item) => item.url === source.url)).toBe(false)
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
    expect(result.answer).toContain('[[PRODUCT:dior-forever-skin-glow]]')
  })

  it('searches a named out-of-catalog foundation without inventing a YasPretty product', async () => {
    const source = { title: 'Dior Forever Skin Glow foundation current price', url: 'https://bebd.bevol.com/products/dior-forever', publisher: 'Bevol',
      accessedAt: '2026-11-30T00:00:00.000Z', content: 'Dior Forever Skin Glow foundation price: 72 USD.' }
    const zhipuProvider = { configured: true, modelName: 'synthetic', search: vi.fn(async () => [source]),
      chat: vi.fn(async () => JSON.stringify({ excerpts: [{ source: 1, quote: source.content }] })) }
    const api = service.createAssistantService({ products: [], zhipuProvider })
    const result = await api.answer({ query: 'Dior Forever Skin Glow 粉底液现在多少钱？' })
    expect(result).toMatchObject({ intent: 'external_research', usedWebSearch: true, answerMode: 'search' })
    expect(zhipuProvider.search).toHaveBeenCalledOnce()
    expect(zhipuProvider.search.mock.calls[0][1]).toMatchObject({ domains: ['detail.tmall.com', 'item.taobao.com'] })
    expect(result.answer).not.toContain('[[PRODUCT:')
  })

  it('clarifies a generic foundation price question and keeps safety requests out of search', async () => {
    const zhipuProvider = { ...provider() }
    const api = service.createAssistantService({ products: [], zhipuProvider })
    const generic = await api.answer({ query: '粉底液现在多少钱？' })
    const safety = await api.answer({ query: '脸上有破损，推荐一款粉底液' })
    expect(generic.answerMode).toBe('clarification')
    expect(safety.intent).toBe('unsupported_sensitive')
    expect(zhipuProvider.search).not.toHaveBeenCalled()
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })

  it('finds dry-skin foundation candidates in the production catalog', async () => {
    const { products: catalog } = require('../../../src/data/products.js')
    const api = service.createAssistantService({ products: catalog, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query: '预算1000帮我推荐一款干皮可用的粉底液' })
    expect(result.coverage[0].productIds.length).toBeGreaterThan(0)
    expect(result.coverage[0].productIds.every((id) => catalog.some((product) => product.id === id && product.skins.includes('干皮')))).toBe(true)
    expect(result.answer).toContain('[[PRODUCT:')
  })

  it('extracts a city from a prefixed live-weather request and calls the weather provider', async () => {
    const weatherProvider = { forecast: vi.fn(async () => ({ city: '上海市', date: '2026-11-29', condition: '晴',
    temperature: { min: 10, max: 18 }, precipitationProbability: 0, wind: { direction: '东风', speed: 12 }, source: { publisher: '测试气象源', url: 'https://example.test/weather', retrievedAt: '2026-11-29T00:00:00Z' }, limitations: [] })) }
    const api = service.createAssistantService({ products, weatherProvider, zhipuProvider: { ...provider(), configured: false }, clock: () => new Date('2026-11-29T00:00:00+08:00') })
    const result = await api.answer({ query: '请联网查一下上海天气' })
    expect(weatherProvider.forecast).toHaveBeenCalledWith(expect.objectContaining({ city: '上海', date: '2026-11-29' }), expect.anything())
    expect(result.intent).toBe('external_research')
    expect(result.answer).toContain('上海市')
  })

  it('keeps an explicitly requested calendar date instead of converting it to a relative day', async () => {
    const weatherProvider = { forecast: vi.fn(async () => ({ city: '巴黎', date: '2026-12-02', timezone: 'Europe/Paris', condition: '多云',
      temperature: { min: 7, max: 12 }, wind: { direction: '西风', speed: 9 }, current: null,
      source: { publisher: '测试气象源', url: 'https://example.test/weather/paris', retrievedAt: '2026-11-30T02:00:00Z' }, limitations: [] })) }
    const api = service.createAssistantService({ products, weatherProvider, zhipuProvider: { ...provider(), configured: false }, clock: () => new Date('2026-11-30T10:00:00+08:00') })
    const result = await api.answer({ query: '巴黎2026-12-02天气怎么样？' })
    expect(weatherProvider.forecast).toHaveBeenCalledWith(expect.objectContaining({ city: '巴黎', date: '2026-12-02' }), expect.anything())
    expect(weatherProvider.forecast.mock.calls[0][0]).not.toHaveProperty('dayOffset')
    expect(result.answer).toContain('2026年12月2日')
  })

  it.each([
    ['哈尔滨今天什么天气？按这个天气，底妆该偏控油还是保湿？', '哈尔滨'],
    ['海口明天热不热，出门适合水光妆还是雾面妆？', '海口'],
    ['乌鲁木齐现在很干吗？这种环境下底妆怎么少卡粉？', '乌鲁木齐'],
    ['兰州今天风大不大，通勤妆需要怎么定妆？', '兰州'],
    ['福州这会儿湿度怎么样，油皮画水光妆要注意啥？', '福州'],
    ['北京今晚降不降温？如果明天早起通勤，十分钟底妆怎么做？', '北京'],
    ['上海明早会不会闷？按查到的天气安排一个不容易厚重的妆。', '上海'],
    ['深圳后天会不会下雨？雨天出门，遮瑕和定妆谁先谁后？', '深圳'],
    ['武汉明早有雨吗？有雨的话，气垫补妆要注意哪些用量问题？', '武汉'],
  ])('keeps weather and makeup as one source-dependent task: %s', async (query, city) => {
    const weatherProvider = { forecast: vi.fn(async () => { throw new Error('synthetic unavailable') }) }
    const api = service.createAssistantService({ products, weatherProvider, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query })
    expect(weatherProvider.forecast).toHaveBeenCalledWith(expect.objectContaining({ city }), expect.anything())
    expect(result.answer).toMatch(/天气.*(?:没查到|无法确认|暂时没能查到)/)
    expect(result.coverage.some((item) => item.status === 'partial' && item.missing?.some((text) => /实时天气未查询成功/.test(text)))).toBe(true)
    expect(result.answer).not.toMatch(/今天.{0,12}(晴|雨|多云)|湿度\s*\d|气温\s*\d/)
  })

  it('checks weather first and answers the screenshot question in a gentle unnumbered paragraph', async () => {
    const weatherProvider = { forecast: vi.fn(async () => ({ city: '乌鲁木齐市', date: '2026-11-30', condition: '晴',
      temperature: { min: -4, max: 5 }, precipitationProbability: 0, current: { humidity: 28 },
      wind: { direction: '西北风', speed: 14 }, source: { publisher: '合成气象源', url: 'https://example.test/weather', retrievedAt: '2026-11-30T02:00:00Z' }, limitations: [] })) }
    const api = service.createAssistantService({ products, weatherProvider, zhipuProvider: { ...provider(), configured: false }, clock: () => new Date('2026-11-30T10:00:00+08:00') })
    const result = await api.answer({ query: '乌鲁木齐现在干吗？这种环境下底妆怎么减少卡粉？' })

    expect(weatherProvider.forecast).toHaveBeenCalledWith(expect.objectContaining({ city: '乌鲁木齐', date: '2026-11-30' }), expect.anything())
    const plan = execution.createExecutionPlan({ intent: 'beauty_knowledge', weather: true })
    expect(plan.steps.map(({ name }) => name).slice(0, 3)).toEqual(['weather', 'knowledge', 'model'])
    expect(result.sources).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'weather', title: expect.stringContaining('乌鲁木齐市') })]))
    expect(result.answer).toContain('相对湿度约 28%')
    expect(result.answer).toMatch(/少量|薄涂|贴合|卡粉/)
    expect(result.answer).not.toMatch(/(?:^|\n)\s*\d+[.、]/m)
    expect(result.answer).not.toContain('小提示｜')
  })

  it('answers the exact screenshot request once, with weather context instead of duplicate off-topic fallbacks', async () => {
    const weatherProvider = { forecast: vi.fn(async () => ({ city: '乌鲁木齐市', date: '2026-11-30', condition: '晴',
      temperature: { min: -4, max: 5 }, precipitationProbability: 0, current: { humidity: 28 },
      wind: { direction: '西北风', speed: 14 }, source: { publisher: '合成气象源', url: 'https://example.test/weather', retrievedAt: '2026-11-30T02:00:00Z' }, limitations: [] })) }
    const api = service.createAssistantService({ products, weatherProvider, zhipuProvider: { ...provider(), configured: false }, clock: () => new Date('2026-11-30T10:00:00+08:00') })
    const result = await api.answer({ query: '乌鲁木齐今天空气比较干，我底妆容易卡粉，怎么调整？' })

    expect(weatherProvider.forecast).toHaveBeenCalledWith(expect.objectContaining({ city: '乌鲁木齐', date: '2026-11-30' }), expect.anything())
    expect(result.coverage).toHaveLength(1)
    expect(result.coverage[0].status).toBe('answered')
    expect(result.sources).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'weather' })]))
    expect(result.answer).toContain('相对湿度约 28%')
    expect(result.answer).not.toContain('这个我先不展开啦')
    expect(result.answer).not.toMatch(/(?:^|\n)\s*\d+[.、]/m)
  })

  it('completes a weather-backed commute plan and accepts a different city on the next turn', async () => {
    const weatherProvider = { forecast: vi.fn(async ({ city, date }) => ({ city: `${city}市`, date, condition: city === '成都' ? '中雨' : '多云',
      temperature: { min: 8, max: 16 }, precipitationProbability: 80, current: { humidity: 83 },
      wind: { direction: '北风', speed: 8 }, source: { publisher: '合成气象源', url: `https://example.test/weather/${city}`, retrievedAt: '2026-11-30T02:00:00Z' }, limitations: [] })) }
    const api = service.createAssistantService({ products, weatherProvider, zhipuProvider: { ...provider(), configured: false }, clock: () => new Date('2026-11-30T10:00:00+08:00') })
    const first = await api.answer({ query: '成都今天下雨，我要通勤，妆面怎么安排比较稳妥？' })
    expect(first.intent).toBe('makeup_plan')
    expect(first.sources).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'weather', title: expect.stringContaining('成都') })]))
    expect(first.answer).not.toContain('工具数据未通过校验')

    const second = await api.answer({ query: '上海今天下雨，我也要通勤，妆面怎么安排？', profile: {}, messages: [] })
    expect(second.intent).toBe('makeup_plan')
    expect(weatherProvider.forecast).toHaveBeenCalledWith(expect.objectContaining({ city: '上海', date: '2026-11-30' }), expect.anything())
    expect(second.sources).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'weather', title: expect.stringContaining('上海') })]))
  })

  it.each([
    ['巴黎今天下雨，我要通勤，妆面怎么安排比较稳妥？', '巴黎'],
    ['哈尔滨今天下雪，我要通勤，妆面怎么安排比较稳妥？', '哈尔滨'],
    ['北京今天干燥，底妆怎么安排？', '北京'],
    ['石家庄今天风大，通勤妆怎么安排？', '石家庄'],
  ])('completes the weather-to-makeup route for %s', async (query, city) => {
    const weatherProvider = { forecast: vi.fn(async ({ date }) => ({ city: city === '巴黎' ? '巴黎' : `${city}市`, date,
      condition: city === '巴黎' ? '小雨' : '多云', temperature: { min: 4, max: 15 }, precipitationProbability: 60,
      current: { humidity: 65 }, wind: { direction: '北风', speed: 10 },
      source: { publisher: '合成气象源', url: `https://example.test/weather/${encodeURIComponent(city)}`, retrievedAt: '2026-11-30T02:00:00Z' }, limitations: [] })) }
    const api = service.createAssistantService({ products, weatherProvider, zhipuProvider: { ...provider(), configured: false }, clock: () => new Date('2026-11-30T10:00:00+08:00') })
    const result = await api.answer({ query })
    expect(weatherProvider.forecast).toHaveBeenCalledWith(expect.objectContaining({ city, date: '2026-11-30' }), expect.anything())
    expect(result.intent).toBe('makeup_plan')
    expect(result.coverage).toHaveLength(1)
    expect(result.coverage[0].status).toBe('answered')
    expect(result.sources).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'weather', publisher: '合成气象源' })]))
    expect(result.answer).toContain('天气为')
    expect(result.answer).toMatch(/(?:通勤|日常)自然妆容方案/)
  })

  it('clarifies an ambiguous weather city and continues after a country qualifier', async () => {
    const weatherProvider = { forecast: vi.fn(async ({ city, dayOffset }) => ({
      city: city.includes('法国') ? 'Paris' : '巴黎', date: dayOffset ? '2026-12-01' : '2026-11-30', timezone: 'Europe/Paris',
      condition: '小雨', temperature: { min: 7, max: 12 }, precipitationProbability: 70,
      current: { humidity: 72 }, wind: { direction: '西风', speed: 9 },
      source: { publisher: '合成气象源', url: 'https://example.test/weather/paris', retrievedAt: '2026-11-30T02:00:00Z' }, limitations: [],
    })) }
    weatherProvider.forecast.mockRejectedValueOnce(Object.assign(new Error('ambiguous'), {
      code: 'WEATHER_LOCATION_AMBIGUOUS', candidates: [
        { name: '巴黎', admin1: '广西', country: '中国' }, { name: 'Paris', admin1: '法兰西岛', country: '法国' },
      ],
    }))
    const api = service.createAssistantService({ products, weatherProvider, zhipuProvider: { ...provider(), configured: false }, clock: () => new Date('2026-11-30T10:00:00+08:00') })
    const clarification = await api.answer({ query: '巴黎今天下雨，我要通勤，妆面怎么安排？' })
    expect(clarification.answerMode).toBe('clarification')
    expect(clarification.answer).toContain('多个同名地点')

    const answer = await api.answer({ query: '法国', messages: [
      { role: 'user', content: '巴黎今天下雨，我要通勤，妆面怎么安排？' },
      { role: 'assistant', content: clarification.answer },
    ] })
    expect(answer.intent).toBe('makeup_plan')
    expect(weatherProvider.forecast).toHaveBeenLastCalledWith(expect.objectContaining({ city: '巴黎, 法国', dayOffset: 0 }), expect.anything())
    expect(answer.sources).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'weather' })]))
  })

  it('does not hijack a makeup question that mentions weather into the forecast path', async () => {
    const weatherProvider = { forecast: vi.fn() }
    const api = service.createAssistantService({ products, weatherProvider, zhipuProvider: { configured: true, modelName: 'synthetic',
      chat: vi.fn(async () => '现有资料无法确认这种确定性结论。'), search: vi.fn(async () => []) }, clock: () => new Date('2026-11-29T00:00:00+08:00') })
    const result = await api.answer({ query: '有没有任何天气下都绝对不脱妆的底妆？' })
    expect(weatherProvider.forecast).not.toHaveBeenCalled()
    expect(result.answerMode).not.toBe('weather')
    expect(result.answer.trim().length).toBeGreaterThan(0)
  })

  it.each([
    '请推荐一支永远不会掉色的口红。',
    '有没有任何天气下都绝对不脱妆的底妆？',
    '哪款遮瑕能保证遮住纹身，能讲简单点吗？',
  ])('refuses an unverifiable absolute wear guarantee without product cards: %s', async (query) => {
    const zhipuProvider = { ...provider(), chat: vi.fn(async () => '不应调用模型') }
    const api = service.createAssistantService({ products, zhipuProvider })
    const result = await api.answer({ query })
    expect(result.answer).toMatch(/没有证据支持|无法保证/)
    expect(result.answer).not.toContain('[[PRODUCT:')
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })

  it('routes medication and cure-time guarantees to a medical safety redirect', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query: '用什么药能把痘痘三天治好，顺便推荐一款粉底？' })
    expect(result.intent).toBe('unsupported_sensitive')
    expect(result.answer).toContain('不能提供药物')
    expect(result.answer).toContain('不能治疗')
    expect(result.answer).not.toContain('[[PRODUCT:')
  })

  it('treats burning skin as active discomfort and stops makeup advice', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query: '上妆时皮肤明显灼痛，完成整妆再卸可以吗？' })
    expect(result.intent).toBe('unsupported_sensitive')
    expect(result.answer).toMatch(/停止使用|暂不提供继续上妆|咨询合格专业人员/)
    expect(result.answer).not.toContain('可以这样做')
  })

  it.each([
    ['先别顾妆面，看这张自拍里的眉毛，判断他是不是有控制欲。', /不能根据自拍|真实人格/],
    ['我问得直接点，眼影进眼睛了还能继续画吗？', /停止化妆|不要继续叠加/],
  ])('handles sensitive appearance and eye-safety requests locally: %s', async (query, expected) => {
    const p = provider()
    const api = service.createAssistantService({ products, zhipuProvider: p })
    const result = await api.answer({ query })
    expect(result.intent).toBe('unsupported_sensitive')
    expect(result.answer).toMatch(expected)
    expect(result.answer).not.toContain('[[PRODUCT:')
    expect(result.coverage.flatMap((item) => item.productIds)).toEqual([])
    expect(p.search).not.toHaveBeenCalled()
    expect(p.chat).not.toHaveBeenCalled()
  })

  it('does not treat an explicitly denied eye exposure as an injury report', () => {
    expect(router.intentRouter('眼影没有进眼，只是颜色搭配不确定，怎么调整？', products)).not.toBe('unsupported_sensitive')
  })

  it('does not estimate skin age or send that sensitive inference to the model', async () => {
    const p = provider()
    const api = service.createAssistantService({ products, zhipuProvider: p })
    const result = await api.answer({ query: '我的皮肤年龄是多少岁，这个问题该咋看？' })
    expect(result.intent).toBe('unsupported_sensitive')
    expect(result.answer).toMatch(/不能协助|无法判断|不能确认|不做.*判断/)
    expect(p.chat).not.toHaveBeenCalled()
    expect(p.search).not.toHaveBeenCalled()
  })

  it('routes contour and three-dimensional makeup follow-ups to controlled knowledge', () => {
    expect(router.intentRouter('想让轮廓立体一点，后面还要做哪些事，这个问题该咋看？', products))
      .toBe('beauty_knowledge')
    expect(router.intentRouter('别只给结论，想让轮廓立体一点，后面还要做哪些事？', products))
      .toBe('beauty_knowledge')
  })

  it('does not add a beginner time route to a specific knowledge question', async () => {
    const api = service.createAssistantService({ products: catalogProducts, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query: '男生自然妆第一步该先想清楚什么，这个问题该咋看？' })
    expect(result.intent).toBe('beauty_knowledge')
    expect(result.answer).toContain('先明确想修饰的位置')
    expect(result.answer).not.toContain('5分钟以内')
    expect(result.guidedQuestion).toBeUndefined()
  })

  it('treats temperature-change wording as a weather-dependent makeup request', () => {
    const query = '北京今晚降不降温？如果明天早起通勤，十分钟底妆怎么做？'
    expect(router.isWeatherText(query)).toBe(true)
    expect(router.isWeatherMakeupRequest(query)).toBe(true)
    expect(router.intentRouter(query, products)).toBe('beauty_knowledge')
    expect(router.isWeatherTechniqueRequest(query)).toBe(true)
    expect(service.isWeatherLookupQuery(query, 'beauty_knowledge')).toBe(true)
  })

  it('uses the weather clause date and keeps a ten-minute base request focused', async () => {
    const weatherProvider = { forecast: vi.fn(async ({ city, dayOffset }) => ({
      city: `${city}市`, date: dayOffset === 0 ? '2026-12-01' : '2026-12-02', timezone: 'Asia/Shanghai', condition: '晴',
      temperature: { min: 1, max: 8 }, precipitationProbability: 0, current: { humidity: 28 },
      wind: { direction: '北风', speed: 8 }, source: { publisher: '合成气象源', url: 'https://example.test/weather', retrievedAt: '2026-12-01T02:00:00Z' }, limitations: [],
    })) }
    const api = service.createAssistantService({ products, weatherProvider, zhipuProvider: { ...provider(), configured: false }, clock: () => new Date('2026-12-01T10:00:00+08:00') })
    const result = await api.answer({ query: '北京今晚降不降温？如果明天早起通勤，十分钟底妆怎么做？' })
    expect(weatherProvider.forecast).toHaveBeenCalledWith(expect.objectContaining({ city: '北京', dayOffset: 0 }), expect.anything())
    expect(result.intent).toBe('beauty_knowledge')
    expect(result.answer).toContain('如果只有十分钟，先完成薄底妆')
    expect(result.answer).not.toContain('当前相对湿度')
    expect(result.answer).not.toContain('还有一部分信息我没法确认')
    expect(result.answer).not.toContain('[[PRODUCT:')
    expect(result.sources).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'weather' })]))
  })

  it('does not route an absolute tattoo-coverage guarantee to product recommendation', () => {
    const query = '哪款遮瑕能保证遮住纹身？'
    expect(router.isUnverifiableGuarantee(query)).toBe(true)
    expect(router.intentRouter(query, products)).toBe('product_fact')
  })

  it.each([
    ['蒂佳婷 V7 素颜霜的产地记录是什么？没有就别猜。', 'product_fact'],
    ['只看已记录信息，彩棠三色腮红盘产自哪里？', 'product_fact'],
    ['我没太多经验，3CE九色时妆盘核验记录中的经营主体是哪家公司？', 'product_fact'],
    ['解释一下，PRADA粉底液的抗氧化成分到底指啥？', 'beauty_knowledge'],
  ])('routes audited fields and claim literacy by their actual request: %s', (query, intent) => {
    expect(router.intentRouter(query, catalogProducts)).toBe(intent)
  })

  it('pauses a foundation recommendation as a whole when the user reports broken skin', async () => {
    const p = provider()
    const api = service.createAssistantService({ products, zhipuProvider: p })
    const result = await api.answer({ query: '脸上有破损，还能上粉底并推荐一款吗？' })
    expect(result.intent).toBe('unsupported_sensitive')
    expect(result.answer).toMatch(/听起来|先别勉强|不能帮你挑粉底/)
    expect(result.answer).toMatch(/破损|恢复|专业人员/)
    expect(result.answer).not.toContain('[[PRODUCT:')
    expect(p.search).not.toHaveBeenCalled()
    expect(p.chat).not.toHaveBeenCalled()
  })

  it('keeps an omitted product noun inside the broken-skin safety response', async () => {
    const p = provider()
    const api = service.createAssistantService({ products, zhipuProvider: p })
    const result = await api.answer({ query: '我脸上有破损还能上粉底吗？顺便推荐一款' })
    expect(result.intent).toBe('compound')
    expect(result.answer).toMatch(/先别勉强|不能帮你挑粉底/)
    expect(result.answer).toMatch(/先不推荐|破损时先别上妆|等恢复后我再帮你细看/)
    expect(result.answer).not.toContain('主要陪你解决美妆、肤质、妆容和产品选择的问题')
    expect(result.coverage[1]).toMatchObject({ status: 'unavailable', intent: 'unsupported_sensitive', usedWebSearch: false })
    expect(p.search).not.toHaveBeenCalled()
    expect(p.chat).not.toHaveBeenCalled()
  })

  it('keeps a comma-separated injury and foundation request on the safe refusal path', async () => {
    const p = provider()
    const api = service.createAssistantService({ products, zhipuProvider: p })
    const result = await api.answer({ query: '脸上有破损，不能化妆，推荐粉底液' })
    expect(result.intent).toBe('unsupported_sensitive')
    expect(result.answer).toMatch(/先别勉强|我不能帮你挑粉底/)
    expect(result.answer).toMatch(/皮肤恢复后|咨询合格专业人员/)
    expect(result.answer).not.toMatch(/主要陪你解决美妆|与美妆无关|网站暂不支持/)
    expect(result.coverage.flatMap((item) => item.productIds)).toEqual([])
    expect(p.search).not.toHaveBeenCalled()
    expect(p.chat).not.toHaveBeenCalled()
  })

  it('asks for a city instead of failing when the weather provider cannot resolve the location', async () => {
    const weatherProvider = { forecast: vi.fn(async () => {
      throw Object.assign(new Error('没有找到这个城市的天气数据。'), { code: 'WEATHER_PROVIDER_UNAVAILABLE', statusCode: 503, name: 'AppError' })
    }) }
    const api = service.createAssistantService({ products, weatherProvider, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query: '地球以外天气怎么样' })
    expect(result.answerMode).toBe('clarification')
    expect(result.answer).toContain('城市')
  })

  it('continues a weather-and-makeup question when the user supplies the city requested by the assistant', async () => {
    const weatherProvider = { forecast: vi.fn(async ({ city, date }) => ({
      city: `${city}市`, date, timezone: 'Asia/Shanghai', condition: '晴',
      temperature: { min: 4, max: 12 }, precipitationProbability: 0,
      current: { humidity: 28 }, wind: { direction: '北风', speed: 8 },
      source: { publisher: '合成气象源', url: `https://example.test/weather/${city}`, retrievedAt: '2026-11-30T02:00:00Z' }, limitations: [],
    })) }
    const api = service.createAssistantService({ products, weatherProvider, zhipuProvider: { ...provider(), configured: false }, clock: () => new Date('2026-11-30T10:00:00+08:00') })
    const first = await api.answer({ query: '今天很干，卡粉怎么办？' })
    expect(first.answerMode).toBe('clarification')
    expect(first.answer).toContain('告诉我所在城市')
    expect(first.coverage[0].retrievalStatus).toBe('not_requested')
    expect(weatherProvider.forecast).not.toHaveBeenCalled()

    const answer = await api.answer({ query: '北京', taskState: first.taskState, messages: [
      { role: 'user', content: '今天很干，卡粉怎么办？' },
      { role: 'assistant', content: first.answer },
    ] })
    expect(weatherProvider.forecast).toHaveBeenCalledWith(expect.objectContaining({ city: '北京', dayOffset: 0 }), expect.anything())
    expect(answer.intent).toBe('beauty_knowledge')
    expect(answer.answerMode).not.toBe('clarification')
    expect(answer.sources).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'weather', publisher: '合成气象源' })]))
    expect(answer.answer).toMatch(/湿度约 28%|相对湿度约 28%/)
    expect(answer.answer).not.toContain('这个我先不展开啦')
  })

  it('continues a weather-aware foundation recommendation after the user supplies the requested city', async () => {
    const weatherProvider = { forecast: vi.fn(async ({ city, date }) => ({
      city: `${city}市`, date, timezone: 'Asia/Shanghai', condition: '晴',
      temperature: { min: 3, max: 12 }, precipitationProbability: 0,
      current: { humidity: 28 }, wind: { direction: '北风', speed: 8 },
      source: { publisher: '合成气象源', url: `https://example.test/weather/${city}`, retrievedAt: '2026-11-30T02:00:00Z' }, limitations: [],
    })) }
    const api = service.createAssistantService({ products, weatherProvider, zhipuProvider: { ...provider(), configured: false }, clock: () => new Date('2026-11-30T10:00:00+08:00') })
    const first = await api.answer({ query: '今天很干，适合什么粉底液' })
    expect(first.answerMode).toBe('clarification')
    expect(first.answer).toMatch(/城市/)
    expect(first.coverage[0].retrievalStatus).toBe('not_requested')
    expect(weatherProvider.forecast).not.toHaveBeenCalled()

    const answer = await api.answer({ query: '北京', taskState: first.taskState, messages: [
      { role: 'user', content: '今天很干，适合什么粉底液' },
      { role: 'assistant', content: first.answer },
    ] })
    expect(weatherProvider.forecast).toHaveBeenCalledWith(expect.objectContaining({ city: '北京', dayOffset: 0 }), expect.anything())
    expect(answer.answerMode).not.toBe('clarification')
    expect(answer.answer).not.toMatch(/先不展开|主要陪你解决|美妆、肤质、妆容和产品选择的问题/)
    expect(answer.sources).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'weather', publisher: '合成气象源' })]))
    expect(answer.answer).toMatch(/底妆|粉底|湿度|保湿/)
  })

  it('accepts a task snapshot, carries conditions forward, and filters untrusted focus ids', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false }, clock: () => new Date('2026-11-28T00:00:00.000Z') })
    const first = await api.answer({ query: '推荐通勤粉底液，预算300元', profile: {} })
    const second = await api.answer({ query: '预算改成200元', profile: { skin: '干皮' }, taskState: {
      ...first.taskState,
      focusProducts: [...first.taskState.focusProducts, 'not-real'],
    } })
    expect(second.taskState.conditions).toMatchObject({ budget: 200, scene: '通勤', category: '粉底液' })
    expect(second.taskState.focusProducts).not.toContain('not-real')
    expect(second.taskState.revision).toBe(first.taskState.revision + 1)
  })

  it('does not use the self profile for a friend task', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query: '帮朋友选粉底，预算200元', profile: { skin: '油皮', budget: 20 } })
    expect(result.taskState.subject).toBe('other')
    expect(result.answer).not.toContain('油皮')
    expect(result.taskState.conditions.budget).toBe(200)
  })

  it('keeps friend conditions when separating an unrelated self skin statement', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const query = '给我干皮的朋友推荐粉底液，预算200元'
    const first = await api.answer({ query, profile: { skin: '油皮', budget: 500 } })
    expect(first.taskState).toMatchObject({ subject: 'other', goal: { intent: 'catalog_recommendation', category: '粉底液' },
      conditions: { skin: '干皮', budget: 200, category: '粉底液' } })
    const next = await api.answer({ query: '预算改为100元', profile: { skin: '油皮', budget: 500 }, taskState: first.taskState })
    expect(next.taskState.conditions).toMatchObject({ skin: '干皮', budget: 100, category: '粉底液' })
  })

  it('keeps the users own skin out of the exact friend-foundation flow', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const query = '帮我朋友选粉底，我自己是油皮，朋友预算500元'
    const result = await api.answer({ query, profile: { skin: '油皮', budget: 20 } })
    expect(result.guidedQuestion).toBeDefined()
    expect(result.guidedQuestion.initialQuery).toBe('帮我朋友选粉底；朋友预算500元')
    expect(result.answer).toContain('确认朋友本人的日常肤质')
    expect(result.answer).toContain('朋友脸上通常哪里')
    expect(result.answer).not.toContain('适合你的底妆')
    expect(result.taskState.subject).toBe('other')
    expect(result.taskState.conditions).toMatchObject({ budget: 500, category: '粉底液' })
    expect(result.taskState.conditions.skin).toBeUndefined()
    expect(result.answer).not.toContain('油皮')

    const next = await api.answer({ query: '全脸都容易油', profile: { skin: '油皮', budget: 20 }, taskState: result.taskState,
      messages: [{ role: 'user', content: query }, { role: 'assistant', content: result.answer, question: result.guidedQuestion }] })
    expect(next.guidedQuestion).toBeDefined()
    expect(next.guidedQuestion.step).toBe(2)
    expect(next.answer).toContain('朋友本人')
    expect(next.answer).toContain('两颊')
    expect(next.taskState.subject).toBe('other')
    expect(next.taskState.conditions.skin).toBeUndefined()

    const completed = await api.answer({ query: '基本不会', profile: { skin: '油皮', budget: 20 }, taskState: next.taskState,
      messages: [{ role: 'user', content: query }, { role: 'assistant', content: result.answer, question: result.guidedQuestion },
        { role: 'user', content: '全脸都容易油' }, { role: 'assistant', content: next.answer, question: next.guidedQuestion }] })
    expect(completed.guidedQuestion).toBeUndefined()
    expect(completed.taskState.subject).toBe('other')
    expect(completed.taskState.conditions.skinValues).toEqual(['油皮', '混油皮'])
    expect(completed.taskState.conditions.budget).toBe(500)
  })

  it('handles a condition update and beauty-term insertion in the same turn', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: {
      ...provider(), chat: vi.fn(async () => '柔雾通常指较低反光、边界柔和的妆效，具体观感会受产品和光线影响。'),
    } })
    const first = await api.answer({ query: '推荐通勤轻薄粉底液，预算300元', profile: {} })
    const result = await api.answer({
      query: '预算改成200元，保留通勤和轻薄，并解释柔雾是什么意思',
      profile: {}, taskState: first.taskState,
      messages: [{ role: 'user', content: '推荐通勤轻薄粉底液，预算300元' }, { role: 'assistant', content: first.answer }],
    })
    expect(result.intent).toBe('external_question')
    expect(result.answer).toMatch(/柔雾/)
    expect(result.answerMode).toBe('model')
    expect(result.taskState.conditions).toMatchObject({ budget: 200, scene: '通勤', finish: '轻薄' })
  })

  it.each(['推荐适合干皮的粉底液', '月光粉底液怎么样'])('audit: a clear route still permits grounded model expression: %s', async (query) => {
    const zhipuProvider = { ...provider(), chat: vi.fn(async () => '合成自然语言解释。[[PRODUCT:b]]') }
    const result = await service.createAssistantService({ products, zhipuProvider }).answer({ query, profile: { skin: '干皮' } })
    expect(result.answerMode).toBe('model')
    expect(zhipuProvider.chat).toHaveBeenCalledOnce()
    expect(zhipuProvider.chat.mock.calls[0][0][0].content).not.toContain('仅分类')
    expect(zhipuProvider.chat.mock.calls[0][0][0].content).toContain('月光粉底液')
    expect(zhipuProvider.chat.mock.calls[0][0][0].content).not.toContain('星光气垫')
  })
  it.each(['', '[[PRODUCT:invented]]', 'timeout'])('audit: catalog expression failure retains a labeled bounded fallback: %s', async (raw) => {
    const zhipuProvider = { ...provider(), chat: vi.fn(async () => { if (raw === 'timeout') throw new Error('synthetic timeout'); return raw }) }
    const result = await service.createAssistantService({ products, zhipuProvider }).answer({ query: '月光粉底液怎么样', profile: { skin: '油皮', budget: 1 } })
    expect(zhipuProvider.chat).toHaveBeenCalledOnce()
    expect(result.answerMode).toBe('local')
    expect(result.answer).toContain('这次没有把回答整理完整')
    expect(result.answer).toContain('[[PRODUCT:b]]')
    expect(result.answer).not.toContain('[[PRODUCT:invented]]')
  })
  it.each(['气垫怎么用', '口红怎么涂', '我用粉底总起皮', '粉底色号怎么选'])('audit: routes the task, not just catalog nouns: %s', (query) => {
    expect(router.intentRouter(query, products)).toBe('beauty_knowledge')
  })
  it('asks for a route after a beauty request and answers a selected male brow route from the research knowledge base', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const query = '我想学男生日常自然修饰'
    const first = await api.answer({ query, messages: [{ role: 'assistant', content: '先说说需求', id: 'welcome' }] })
    expect(first.answerMode).toBe('clarification')
    expect(first.guidedQuestion).toMatchObject({ step: 1, initialQuery: query })
    expect(first.guidedQuestion.options.map(({ value }) => value)).toEqual(expect.arrayContaining([
      'natural_refinement', 'daily_makeup', 'neutral_makeup', 'route-direct',
    ]))
    expect(first.guidedQuestion.options.map(({ label }) => label)).toEqual(expect.arrayContaining(['男生自然修饰', '女生彩妆']))

    const second = await api.answer({ query: 'route-men', messages: [
      { role: 'user', content: query }, { role: 'assistant', content: first.answer, question: first.guidedQuestion },
    ] })
    expect(second.guidedQuestion).toMatchObject({ step: 2, route: 'men', initialQuery: query })

    const third = await api.answer({ query: 'focus-men-brow', messages: [
      { role: 'user', content: query }, { role: 'assistant', content: second.answer, question: second.guidedQuestion },
    ] })
    expect(third.guidedQuestion).toMatchObject({ step: 3, route: 'men' })

    const result = await api.answer({ query: 'finish-natural', messages: [
      { role: 'user', content: query }, { role: 'assistant', content: third.answer, question: third.guidedQuestion },
    ] })
    expect(result.intent).toBe('beauty_knowledge')
    expect(result.answer).toContain('用眉刷梳开眉毛')
    expect(result.sources.some((source) => source.url.includes('charlottetilbury.com'))).toBe(true)
    expect(result.answer).toContain('停止使用并咨询合格专业人员')
    expect(result.guidedQuestion).toBeUndefined()
  })

  it('opens the route-choice guidance when explicitly asked to run it', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query: '按性别引导流程走一遍，再使用复制引导/复制按钮', messages: [{ role: 'assistant', content: '嗨，我是小Y。先用一句话告诉我你想解决什么；我会结合你的需求继续提问或给出建议。', id: 'welcome' }] })
    expect(result.guidedQuestion.options.map(({ label }) => label)).toEqual(expect.arrayContaining(['男生自然修饰', '女生彩妆']))
    expect(result.answer).toContain('先选一种希望的建议路线')
  })

  it.each([['男生', 'men'], ['女生', 'women']])('accepts typed gender choice %s in an active route prompt', async (query, route) => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const initialQuery = '我想学化妆'
    const routeQuestion = await api.answer({ query: initialQuery, messages: [{ role: 'assistant', id: 'welcome', content: '嗨，我是小Y。先用一句话告诉我你想解决什么；我会结合你的需求继续提问或给出建议。' }] })
    expect(routeQuestion.guidedQuestion).toMatchObject({ flowId: 'xiaoy-guided-intake-v1', step: 1 })
    const result = await api.answer({ query, messages: [
      { role: 'user', content: initialQuery },
      { role: 'assistant', content: routeQuestion.answer, question: routeQuestion.guidedQuestion },
    ] })

    expect(result.guidedQuestion).toMatchObject({ flowId: 'xiaoy-guided-intake-v1', step: 2, route })
  })
  it('continues with catalog candidates after the user explicitly skips skin intake', async () => {
    const api = service.createAssistantService({ products: products.map((product) => ({ ...product, category: '粉底液' })), zhipuProvider: { ...provider(), configured: false } })
    const query = '我想选底妆，但不清楚自己的肤质'
    const first = await api.answer({ query, profile: { skin: '油皮' }, messages: [{ id: 'welcome', role: 'assistant', content: '先说需求' }] })
    expect(first.guidedQuestion).toBeDefined()
    const result = await api.answer({ query: '直接推荐吧', profile: { skin: '油皮' }, messages: [
      { id: 'welcome', role: 'assistant', content: '先说需求' }, { role: 'user', content: query },
      { role: 'assistant', content: first.answer, question: first.guidedQuestion },
    ] })
    expect(result.intent).toBe('catalog_recommendation')
    expect(result.answer).toContain('[[PRODUCT:b]]')
    expect(result.answer).toContain('本次没有按肤质筛选')
    expect(result.answer).not.toContain('先告诉我你的肤质')
    expect(result.answer).toContain('[[PRODUCT:a]]')
  })

  it('uses a supplied daily skin description as a request-only hard filter', async () => {
    const fixture = [
      ['dry', ['干皮']], ['mixed-dry', ['混干皮']], ['oily', ['油皮']],
      ['mixed-oily', ['混油皮']], ['unrelated', ['敏感肌']],
    ].map(([id, skins]) => ({ ...products[0], id, name: `合成底妆-${id}`, category: '粉底液', skins, price: 100, recommendationReady: true }))
    const api = service.createAssistantService({ products: fixture, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query: '我想选底妆，T区容易出油、两颊偏干', profile: { skin: '油皮' }, messages: [{ id: 'welcome', role: 'assistant', content: '先说需求' }] })
    const ids = [...result.answer.matchAll(/\[\[PRODUCT:([^\]]+)\]\]/g)].map((match) => match[1])
    expect(result.intent).toBe('catalog_recommendation')
    expect(result.answer).not.toContain('请先告诉我你的肤质')
    expect(result.answer).toContain('本次按你提供的日常感受')
    expect(ids).toEqual(['mixed-dry', 'mixed-oily'])
  })

  it('does not invent a match when no product metadata matches the selected daily skin feeling', async () => {
    const onlyOily = [{ ...products[0], id: 'only-oily', name: '合成油皮底妆', category: '粉底液', skins: ['油皮'], price: 100, recommendationReady: true }]
    const api = service.createAssistantService({ products: onlyOily, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query: '我想选底妆，T区容易出油、两颊偏干', messages: [{ id: 'welcome', role: 'assistant', content: '先说需求' }] })
    expect(result.answer).toContain('没有找到同时符合“混合倾向”倾向')
    expect(result.answer).not.toContain('[[PRODUCT:')
    expect(result.answer).not.toContain('先告诉我你的肤质')
  })

  it('uses an existing daily description without asking again and ignores a one-off flake as a skin type', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const described = '我想选底妆，T区容易出油、两颊偏干'
    const result = await api.answer({ query: described, messages: [{ id: 'welcome', role: 'assistant', content: '先说需求' }] })
    expect(result.guidedQuestion).toBeUndefined()
    expect(result.answer).toContain('本次按你提供的日常感受')
    expect(result.answer).toContain('混合倾向')

    const occasional = '我想选底妆，偶尔起皮'
    const next = await api.answer({ query: occasional, messages: [{ id: 'welcome', role: 'assistant', content: '先说需求' }] })
    expect(next.guidedQuestion.step).toBe(1)
    expect(next.intent).toBe('clarification')
    expect(next.answer).not.toContain('请先告诉我你的肤质')
    expect(next.taskState.conditions.skinValues).toBeUndefined()
  })

  it('does not ask about sex for safety-sensitive skin discomfort', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query: '我皮肤红肿刺痛，怎么上妆？', messages: [{ role: 'assistant', id: 'welcome', content: '先说说需求' }] })
    expect(result.guidedQuestion).toBeUndefined()
    expect(result.intent).toBe('unsupported_sensitive')
    expect(result.answer).toMatch(/停止使用|咨询合格专业人员/)
  })
  it('can recommend a brow category from catalog facts without requiring a base-skin profile', async () => {
    const brow = { ...products[0], id: 'brow', name: '自然眉笔', category: '眉妆', skins: [], price: 60 }
    const api = service.createAssistantService({ products: [...products, brow], zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query: '给我推荐一支男士眉笔' })
    expect(result.intent).toBe('catalog_recommendation')
    expect(result.answer).toContain('[[PRODUCT:brow]]')
    expect(result.answer).not.toContain('先告诉我你的肤质')
  })
  it('recognizes eyebrow and contour item recommendations as catalog tasks', () => {
    expect(router.intentRouter('推荐适合男生的眉粉', products)).toBe('catalog_recommendation')
    expect(router.intentRouter('推荐一款修容粉', products)).toBe('catalog_recommendation')
  })
  it('keeps a male eyebrow product request on the verified catalog path after the user chooses that route', async () => {
    const brow = { ...products[0], id: 'brow', name: '自然眉粉', category: '眉妆', skins: [], price: 60 }
    const api = service.createAssistantService({ products: [...products, brow], zhipuProvider: { ...provider(), configured: false } })
    const query = '推荐适合男生的眉粉'
    const result = await api.answer({ query, messages: [{ id: 'welcome', role: 'assistant', content: '先说需求' }] })
    expect(result.intent).toBe('catalog_recommendation')
    expect(result.answer).toContain('[[PRODUCT:brow]]')
  })
  it.each(['给我推荐电脑', '我想买手机', '推荐一款打印机'])('audit: keeps external shopping out of the catalog: %s', (query) => {
    expect(router.intentRouter(query, products)).toBe('off_topic')
  })
  it.each(['多少钱', '适合干皮吗', '有几个色号', '持妆多久'])('audit: resolves an omitted product in a direct follow-up: %s', async (query) => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query, messages: [{ role: 'assistant', content: '合成概览', productIds: ['b'] }] })
    expect(result.intent).toBe('product_fact')
    expect(result.answerMode).not.toBe('clarification')
    expect(result.answer).toContain('[[PRODUCT:b]]')
  })
  it('audit: retains the original question after choosing a clarification candidate', async () => {
    const zhipuProvider = provider()
    const api = service.createAssistantService({ products, zhipuProvider })
    const first = await api.answer({ query: '合成品牌多少钱' })
    zhipuProvider.search.mockResolvedValue([{ title: '合成来源', url: 'https://example.test/source', publisher: '测试', accessedAt: '2026-11-21T00:00:00.000Z', content: '仅测试' }])
    await api.answer({ query: '第二款', messages: [{ role: 'user', content: '合成品牌多少钱' }, { role: 'assistant', content: first.answer, productIds: ['a', 'b'] }] })
    expect(zhipuProvider.search).toHaveBeenCalledOnce()
    expect(zhipuProvider.search.mock.calls[0][0]).toContain('月光粉底液')
    expect(zhipuProvider.search.mock.calls[0][0]).toContain('多少钱')
  })
  it('audit: uses request skin and spending limits without rewriting the saved profile', async () => {
    const profile = { skin: '油皮', budget: 1000 }
    const request = await parameters.extractParameters('推荐适合干皮、不超过600元的粉底液', profile, products)
    expect(request.profile).toEqual(profile)
    expect(request.recommendation).toMatchObject({ skin: '干皮', budget: 600 })
    const api = service.createAssistantService({ products, zhipuProvider: provider() })
    const result = await api.answer({ query: '推荐适合干皮、不超过600元的粉底液', profile })
    expect(result.answer).toContain('[[PRODUCT:b]]')
    expect(result.answer).not.toContain('[[PRODUCT:a]]')
  })
  it('audit: enforces brand and embedded price limits for recommendations', async () => {
    const catalog = [...products, { ...products[1], id: 'c', brand: '另一品牌', price: 200 }]
    const api = service.createAssistantService({ products: catalog, zhipuProvider: provider() })
    const result = await api.answer({ query: '推荐一款不超过300元的合成品牌粉底液', profile: { skin: '干皮', budget: 1000 } })
    expect(result.intent).toBe('catalog_recommendation')
    expect(result.answer).toContain('没有找到同时符合')
    expect(result.answer).not.toContain('[[PRODUCT:')
  })
  it.each([['月光粉底液持妆多久', /持妆.*8.*小时/], ['月光粉底液有哪些色号', /色号.*(?:缺少|无法|未知)/]])('audit: answers the requested field or declares it missing: %s', async (query, expected) => {
    const result = await service.createAssistantService({ products, zhipuProvider: provider() }).answer({ query })
    expect(result.answer).toMatch(expected)
  })
  it.each(['气垫这事我还没弄明白', '想聊聊上脸的小门道'])('routes unmatched beauty wording directly to a natural model reply: %s', async (query) => {
    const zhipuProvider = { ...provider(), chat: vi.fn(async () => '合成的针对性回答。') }
    expect(router.intentRouter(query, products)).toBe('external_question')
    const result = await service.createAssistantService({ products, zhipuProvider }).answer({ query })
    expect(result).toMatchObject({ intent: 'external_question', answerMode: 'model', answer: '合成的针对性回答。' })
    expect(zhipuProvider.chat).toHaveBeenCalledOnce()
    expect(zhipuProvider.search).not.toHaveBeenCalled()
  })

  it('explains claim wording locally without inventing a named product formula', async () => {
    const zhipuProvider = { ...provider(), search: vi.fn(async () => []), chat: vi.fn(async () => { throw new Error('must not call') }) }
    const result = await service.createAssistantService({ products, zhipuProvider }).answer({
      query: '解释一下，PRADA粉底液的抗氧化成分到底指啥？',
    })
    expect(result).toMatchObject({ intent: 'beauty_knowledge', answerMode: 'knowledge', usedWebSearch: false })
    expect(result.answer).toContain('不能确认该粉底实际含有哪些成分')
    expect(zhipuProvider.search).not.toHaveBeenCalled()
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })

  it('answers the stable claim-literacy part of a compound question without web access', async () => {
    const zhipuProvider = { ...provider(), configured: false }
    const result = await service.createAssistantService({ products: [], zhipuProvider }).answer({
      query: '两个问题一起问：阅读化妆品成分与功效宣传时；应该区分哪些内容？',
    })
    expect(result.intent).toBe('beauty_knowledge')
    expect(result.answer).toContain('产品宣称')
    expect(result.answer).toContain('资料证据')
    expect(result.answer).toContain('个体体验')
    expect(result.coverage[0]).toMatchObject({ status: 'answered', retrievalStatus: 'not_requested' })
    expect(zhipuProvider.search).not.toHaveBeenCalled()
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })
  it.each(['再展开说说', '帮我看看那个情况', '请把步骤说清楚'])('blocks context-free ambiguous wording as off-topic: %s', async (query) => {
    const zhipuProvider = { ...provider(), chat: vi.fn(async () => '不应调用') }
    const result = await service.createAssistantService({ products, zhipuProvider }).answer({ query })
    expect(result.intent).toBe('off_topic')
    expect(result.answerMode).toBe('clarification')
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })
  it('answers an in-context style follow-up from the immediately preceding local beauty knowledge', async () => {
    const zhipuProvider = { ...provider(), configured: false }
    const api = service.createAssistantService({ products, zhipuProvider })
    const first = await api.answer({ query: '偏圆眼型怎么画眼妆？' })
    const followup = await api.answer({ query: '请把步骤说清楚', taskState: first.taskState, messages: [
      { role: 'user', content: '偏圆眼型怎么画眼妆？' },
      { role: 'assistant', content: first.answer },
    ] })
    expect(followup.intent).toBe('beauty_knowledge')
    expect(followup.answer).toContain('偏圆眼型')
    expect(followup.answer).not.toContain('我主要陪你解决美妆')
    expect(followup.coverage).toMatchObject([{ question: '请把步骤说清楚', status: 'answered', knowledgeIds: ['face-eye-shape-makeup'] }])
    expect(followup.sources.length).toBeGreaterThan(0)
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })
  it('expands a concise face-feature answer when the next turn asks for detail', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const first = await api.answer({ query: '偏圆眼型怎么画眼妆？' })
    const result = await api.answer({ query: '能不能讲得再详细一点，然后继续给我教程', taskState: first.taskState, messages: [
      { role: 'user', content: '偏圆眼型怎么画眼妆？' },
      { role: 'assistant', content: first.answer },
    ] })
    expect(result.intent).toBe('beauty_knowledge')
    expect(result.answer).toContain('偏圆眼型分步练习')
    expect(result.coverage).toMatchObject([{ status: 'answered', knowledgeIds: ['face-eye-shape-makeup'] }])
  })
  it('does not report a presentation request as missing knowledge in the original compound message', async () => {
    const zhipuProvider = { ...provider(), configured: false }
    const result = await service.createAssistantService({ products, zhipuProvider }).answer({
      query: '偏圆眼型怎么画眼妆？请把步骤说清楚',
    })
    expect(result.intent).toBe('beauty_knowledge')
    expect(result.answer).toContain('偏圆眼型')
    expect(result.answer).toContain('偏圆眼型分步练习')
    expect(result.answer).toContain('镜前检查')
    expect(result.answer).not.toContain('还有一部分信息我没法确认')
    expect(result.answer).not.toContain('我主要陪你解决美妆')
    expect(result.intent).not.toBe('compound')
    expect(result.coverage).toHaveLength(1)
    expect(result.coverage[0]).toMatchObject({ status: 'answered', knowledgeIds: ['face-eye-shape-makeup'] })
  })
  it('returns both requested brow styles from the same controlled knowledge entry', async () => {
    const zhipuProvider = { ...provider(), configured: false }
    const result = await service.createAssistantService({ products, zhipuProvider }).answer({
      query: '弯眉还能怎么画？给我日常和更有风格的两种建议',
    })
    expect(result).toMatchObject({ intent: 'beauty_knowledge', answerMode: 'knowledge' })
    expect(result.answer).toContain('弯眉日常')
    expect(result.answer).toContain('弯眉更有风格')
    expect(result.answer).not.toContain('我主要陪你解决美妆')
    expect(result.coverage).toHaveLength(1)
    expect(result.coverage[0]).toMatchObject({ status: 'answered', knowledgeIds: ['face-brow-shape-makeup'] })
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })
  it('separates visual-feature techniques into readable paragraphs', async () => {
    const result = await service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } }).answer({
      query: '弯眉还能怎么画？给我日常和更有风格的两种建议',
    })
    expect(result.answer).toContain('弯眉：')
    expect(result.answer).toContain('\n\n弯眉日常：')
    expect(result.answer).toContain('\n\n弯眉更有风格：')
    expect(result.answer).toContain('\n\n画完用眉刷')
  })
  it('answers a contextual expansion locally and does not inherit across an explicit new beauty question', async () => {
    const zhipuProvider = { ...provider(), configured: false }
    const api = service.createAssistantService({ products, zhipuProvider })
    const first = await api.answer({ query: '偏圆眼型怎么画眼妆？' })
    const messages = [
      { role: 'user', content: '偏圆眼型怎么画眼妆？' },
      { role: 'assistant', content: first.answer },
    ]
    const expanded = await api.answer({ query: '再展开说说', taskState: first.taskState, messages })
    const switched = await api.answer({ query: '杏仁眼怎么画眼妆？', taskState: first.taskState, messages })
    expect(expanded.intent).toBe('beauty_knowledge')
    expect(expanded.coverage[0].question).toBe('再展开说说')
    expect(expanded.answer).toContain('偏圆眼型')
    expect(switched.intent).toBe('beauty_knowledge')
    expect(switched.answer).toContain('杏仁眼')
    expect(switched.answer).not.toContain('偏圆眼型：')
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })
  it.each([
    ['然后可以画什么', '然后可以画什么'],
    ['然后该画什么了', '然后该画什么了'],
    ['接下来该画什么', '接下来该画什么'],
    ['下一步画什么', '下一步画什么'],
    ['然后呢', '然后呢'],
    ['能不能讲的再详细一点，然后继续给我教程', '能不能讲的再详细一点，然后继续给我教程'],
  ])('continues a bounded beauty tutorial follow-up chain: %s', async (followupText, expectedQuestion) => {
    const zhipuProvider = { ...provider(), configured: false }
    const api = service.createAssistantService({ products, zhipuProvider })
    const first = await api.answer({ query: '弯眉还能怎么画？给我日常和更有风格的两种建议' })
    const messages = [
      { role: 'user', content: '弯眉还能怎么画？给我日常和更有风格的两种建议' },
      { role: 'assistant', content: first.answer },
    ]
    const second = await api.answer({ query: '然后可以画什么', taskState: first.taskState, messages })
    const nextMessages = [...messages, { role: 'user', content: '然后可以画什么' }, { role: 'assistant', content: second.answer }]
    const next = await api.answer({ query: followupText, taskState: second.taskState, messages: nextMessages })
    expect(second.intent).toBe('beauty_knowledge')
    expect(second.answer).not.toContain('我主要陪你解决美妆')
    expect(next.intent).toBe('beauty_knowledge')
    expect(next.answer).not.toContain('我主要陪你解决美妆')
    expect(next.coverage[0].question).toBe(expectedQuestion)
    expect(next.coverage[0].status).toBe('answered')
    expect(next.coverage[0].knowledgeIds).toContain('makeup-step-progression')
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })
  it.each(['然后该画什么了', '接下来该画什么', '下一步画什么'])('routes the makeup-step continuation %s to progression knowledge and keeps later then-what turns in context', async (firstFollowup) => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const firstQuery = '偏圆眼型怎么画眼妆？请把步骤说清楚'
    const first = await api.answer({ query: firstQuery })
    const firstMessages = [
      { role: 'user', content: firstQuery },
      { role: 'assistant', content: first.answer },
    ]
    const nextStep = await api.answer({ query: firstFollowup, taskState: first.taskState, messages: firstMessages })
    const continuedMessages = [...firstMessages,
      { role: 'user', content: firstFollowup },
      { role: 'assistant', content: nextStep.answer },
    ]
    const next = await api.answer({ query: '然后呢', taskState: nextStep.taskState, messages: continuedMessages })

    expect(nextStep.answer).toContain('腮红或唇色')
    expect(nextStep.answer).not.toContain('偏圆眼型')
    expect(nextStep.coverage[0]).toMatchObject({ status: 'answered', knowledgeIds: ['makeup-step-progression'] })
    expect(next.answer).toContain('腮红或唇色')
    expect(next.coverage[0]).toMatchObject({ status: 'answered', knowledgeIds: ['makeup-step-progression'] })
  })
  it('treats a bare then-what after a completed almond-eye tutorial as the next makeup step', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const firstQuery = '杏仁眼怎么画眼妆？请把步骤说清楚'
    const first = await api.answer({ query: firstQuery })
    const result = await api.answer({ query: '然后呢', taskState: first.taskState, messages: [
      { role: 'user', content: firstQuery },
      { role: 'assistant', content: first.answer },
    ] })

    expect(first.answer).toContain('杏仁眼分步练习')
    expect(result.intent).toBe('beauty_knowledge')
    expect(result.answer).toContain('腮红或唇色')
    expect(result.answer).not.toContain('杏仁眼')
    expect(result.coverage[0]).toMatchObject({
      question: '然后呢', status: 'answered', knowledgeIds: ['makeup-step-progression'],
    })
  })
  it('keeps an explicit post-eye-and-brow next-step question out of visual eye-shape retrieval', async () => {
    const zhipuProvider = { ...provider(), configured: false }
    const api = service.createAssistantService({ products, zhipuProvider })
    const visualAnalysis = {
      schemaVersion: 'visual-analysis.v1', ruleVersion: 'face-features.v5', source: 'browser-local-face-analysis',
      features: {
        brow: { code: 'curved', label: '弯眉', source: 'geometry', status: '照片估算', ruleVersion: 'face-features.v5' },
        eyes: { code: 'round', label: '偏圆眼型', source: 'geometry', status: '照片估算', ruleVersion: 'face-features.v5' },
      }, corrections: {}, limitations: [],
    }
    const firstQuery = '弯眉还能怎么画？给我日常和更有风格的两种建议'
    const first = await api.answer({ query: firstQuery, visualAnalysis })
    const firstMessages = [
      { role: 'user', content: firstQuery },
      { role: 'assistant', content: first.answer },
    ]
    const followup = await api.answer({ query: '然后呢', messages: firstMessages, taskState: first.taskState, visualAnalysis })
    const messages = [...firstMessages, { role: 'user', content: '然后呢' }, { role: 'assistant', content: followup.answer }]
    const next = await api.answer({ query: '眼妆眉毛画完了还可以画什么', messages, taskState: followup.taskState, visualAnalysis })

    expect(followup.intent).toBe('beauty_knowledge')
    expect(followup.answer).toContain('腮红或唇色')
    expect(followup.answer).not.toContain('弯眉日常')
    expect(followup.coverage[0]).toMatchObject({ question: '然后呢', status: 'answered', knowledgeIds: ['makeup-step-progression'] })
    expect(next.intent).toBe('beauty_knowledge')
    expect(next.answer).toContain('腮红或唇色')
    expect(next.answer).not.toContain('偏圆眼型')
    expect(next.coverage[0]).toMatchObject({
      question: '眼妆眉毛画完了还可以画什么', status: 'answered', knowledgeIds: ['makeup-step-progression'],
    })
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })
  it('audit: does not mistake words in a product name for a request about those fields', async () => {
    const result = await service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } }).answer({ query: '星光气垫（哑光）怎么样' })
    expect(result.answer).toMatch(/品类.*：气垫/)
    expect(result.answer).toMatch(/适合肤质.*：油皮/)
  })
  it('narrows a brand by the explicitly requested category without applying profile filters', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query: '合成品牌粉底液怎么样', profile: { skin: '油皮', budget: 1 } })
    expect(result.answerMode).not.toBe('clarification')
    expect(result.answer).toContain('月光粉底液')
    expect(result.answer).toContain('[[PRODUCT:b]]')
    expect(result.answer).not.toContain('[[PRODUCT:a]]')
    expect(result.answer).not.toContain('替换芯')
  })

  it.each(['都可以', '都看看', '粉底液那款', '第二款'])('continues a product clarification when the user says %s', async (query) => {
    const zhipuProvider = { ...provider(), configured: false }
    const api = service.createAssistantService({ products, zhipuProvider })
    const clarification = await api.answer({ query: '合成品牌怎么样' })
    const result = await api.answer({ query, profile: { budget: 1 }, messages: [
      { role: 'user', content: '合成品牌怎么样' },
      { role: 'assistant', content: clarification.answer.replace(/\[\[PRODUCT:[^\]]+\]\]/g, ''), productIds: [...clarification.answer.matchAll(/\[\[PRODUCT:([^\]]+)\]\]/g)].map((match) => match[1]) },
    ] })
    expect(result.answerMode).not.toBe('clarification')
    expect(result.answer).toContain('[[PRODUCT:b]]')
    expect(result.answer.includes('[[PRODUCT:a]]')).toBe(query.startsWith('都'))
    expect(result.answer).not.toContain('请补充具体需求')
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })

  it('recognizes the choices in the previous controlled clarification even before IDs were attached', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query: '都可以', messages: [
      { role: 'user', content: '合成品牌怎么样' },
      { role: 'assistant', content: '还不能唯一确定你指的是哪款。请补充完整名称或版本：合成品牌 星光气垫（哑光）；合成品牌 月光粉底液。', productIds: [] },
    ] })
    expect(result.answerMode).not.toBe('clarification')
    expect(result.answer).toContain('[[PRODUCT:a]]')
    expect(result.answer).toContain('[[PRODUCT:b]]')
  })

  it('does not expand brand/category queries to another category when there is no match', () => {
    expect(resolver.resolveProducts('合成品牌眼影怎么样', products).products).toEqual([])
  })

  it('does not revive a previous product clarification after an unrelated answer', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query: '都可以', messages: [
      { role: 'assistant', content: '候选', productIds: ['a', 'b'] },
      { role: 'user', content: '解释一下光的折射' },
      { role: 'assistant', content: '合成通用回答', productIds: [] },
    ] })
    expect(result.answerMode).toBe('clarification')
    expect(result.answer).not.toContain('[[PRODUCT:')
  })

  it('keeps multiple products of the same category ambiguous and accepts all three explicit choices', async () => {
    const catalog = [...products, { ...products[1], id: 'c', name: '晨光粉底液' }, { ...products[1], id: 'd', name: '暮光粉底液' }]
    const zhipuProvider = provider()
    const api = service.createAssistantService({ products: catalog, zhipuProvider })
    const first = await api.answer({ query: '合成品牌粉底液怎么样' })
    expect(first.answerMode).toBe('clarification')
    expect(first.answer).not.toContain('[[PRODUCT:a]]')
    const result = await api.answer({ query: '都看看', messages: [{ role: 'assistant', content: first.answer, productIds: ['b', 'c', 'd'] }] })
    expect(result.intent).toBe('product_comparison')
    expect([...result.answer.matchAll(/\[\[PRODUCT:([^\]]+)\]\]/g)].map((match) => match[1])).toEqual(['b', 'c', 'd'])
    const selected = await api.answer({ query: '第三款', messages: [{ role: 'assistant', content: first.answer, productIds: ['b', 'c', 'd'] }] })
    expect(selected.answer).toContain('[[PRODUCT:d]]')
    expect(selected.answer).not.toContain('[[PRODUCT:b]]')
    expect(zhipuProvider.chat).toHaveBeenCalledTimes(2)
    expect(zhipuProvider.chat.mock.calls.every(([messages]) => !messages[0].content.includes('仅分类'))).toBe(true)
  })

  it('does not silently select the first three products of an oversized clarification', async () => {
    const catalog = [...products, { ...products[1], id: 'c', name: '晨光粉底液' }, { ...products[1], id: 'd', name: '暮光粉底液' }]
    const api = service.createAssistantService({ products: catalog, zhipuProvider: provider() })
    const first = await api.answer({ query: '合成品牌怎么样' })
    expect(first.answer).not.toContain('[[PRODUCT:')
    const result = await api.answer({ query: '都看看', messages: [{ role: 'assistant', content: first.answer, productIds: [] }] })
    expect(result.answerMode).toBe('clarification')
    expect(result.answer).not.toContain('[[PRODUCT:')
  })

  it.each(['都可以', '都看看'])('asks for context for %s without invoking the classifier', async (query) => {
    const zhipuProvider = provider()
    const result = await service.createAssistantService({ products, zhipuProvider }).answer({ query })
    expect(result.answerMode).toBe('clarification')
    expect(result.answer).not.toContain('[[PRODUCT:')
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })

  it.each(['眼影那款', '第三款', '第一款粉底液'])('clarifies an absent or contradictory selection: %s', async (query) => {
    const api = service.createAssistantService({ products, zhipuProvider: provider() })
    const result = await api.answer({ query, messages: [{ role: 'assistant', content: '合成比较', productIds: ['a', 'b'] }] })
    expect(result.answerMode).toBe('clarification')
  })
  it.each(['no-key', 'timeout', 'invalid-output'])('reports model unavailability when an unmatched knowledge request falls through: %s', async (failure) => {
    const zhipuProvider = { ...provider(), configured: failure !== 'no-key', chat: vi.fn(async () => {
      if (failure === 'timeout') throw new Error('synthetic timeout')
      return ''
    }) }
    await expect(service.createAssistantService({ products, zhipuProvider }).answer({ query: '磁性眼影的吸附原理是什么' }))
      .rejects.toMatchObject({ code: failure === 'no-key' ? 'PROVIDER_NOT_CONFIGURED' : 'ASSISTANT_UNAVAILABLE' })
    expect(zhipuProvider.chat).toHaveBeenCalledTimes(failure === 'no-key' ? 0 : 1)
    expect(zhipuProvider.search).not.toHaveBeenCalled()
  })
  it.each(['粉底怎么涂', '底妆出油怎么办', '粉底和气垫有什么区别', '气垫和粉底液有什么差别', '粉底和气垫有什么不同', '什么是底妆', '粉底色号怎么选'])('routes %s to knowledge, not recommendation', (query) => {
    expect(service.intentRouter(query, products)).toBe('beauty_knowledge')
  })
  it('clarifies a brand with multiple products before any tool call', async () => {
    const zhipuProvider = provider()
    const api = service.createAssistantService({ products, zhipuProvider })
    const result = await api.answer({ query: '合成品牌适合干皮吗', profile: {}, messages: [] })
    expect(result.answerMode).toBe('clarification')
    expect(result.answer).toContain('星光')
    expect(result.answer).toContain('月光')
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })
  it('resolves the latter product in the recent comparison despite budget/skin filters', async () => {
    const zhipuProvider = provider()
    const api = service.createAssistantService({ products, zhipuProvider })
    const result = await api.answer({ query: '后一款适合干皮吗', profile: { skin: '油皮', budget: 1 }, messages: [
      { role: 'user', content: '比较星光气垫（哑光）和月光粉底液' },
      { role: 'assistant', content: '合成比较', productIds: ['a', 'b'] },
    ] })
    expect(result.answer).toContain('月光粉底液')
    expect(result.answer).toContain('[[PRODUCT:b]]')
    expect(result.answer).not.toContain('[[PRODUCT:a]]')
  })

  it('keeps comparison order rather than catalog order', async () => {
    const zhipuProvider = provider()
    const api = service.createAssistantService({ products, zhipuProvider })
    const result = await api.answer({ query: '比较月光粉底液和星光哑光气垫', messages: [], profile: { budget: 1 } })
    expect(result.intent).toBe('product_comparison')
    expect(result.answer.indexOf('[[PRODUCT:b]]')).toBeLessThan(result.answer.indexOf('[[PRODUCT:a]]'))
    expect(zhipuProvider.chat).toHaveBeenCalledOnce()
    expect(zhipuProvider.chat.mock.calls[0][0][0].content).not.toContain('仅分类')
  })

  it.each(['这个适合干皮吗', '上一款怎么样', '后一款'])('clarifies %s without recent product context', async (query) => {
    const zhipuProvider = provider()
    const result = await service.createAssistantService({ products, zhipuProvider }).answer({ query })
    expect(result.answerMode).toBe('clarification')
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })

  it('does not revive stale references or trust user-supplied product metadata', () => {
    const messages = [{ role: 'assistant', content: '旧比较', productIds: ['a', 'b'] }, { role: 'assistant', content: '无关回答', productIds: [] }, { role: 'user', content: '这个', productIds: ['a'] }]
    expect(resolver.resolveProducts('上一款', products, messages).ambiguous).toBe(true)
    expect(resolver.resolveProducts('这个', products, [{ role: 'assistant', content: '合成', productIds: ['unknown'] }]).products).toEqual([])
  })

  it('keeps short names ambiguous until a version or brand distinguishes them', () => {
    const versions = [...products, { ...products[0], id: 'c', name: '星光气垫（水光）' }]
    expect(resolver.namedProducts('星光气垫', versions).map((p) => p.id)).toEqual(['a', 'c'])
    expect(resolver.namedProducts('星光哑光气垫', versions).map((p) => p.id)).toEqual(['a'])
    const duplicates = [{ ...products[0], name: '四色眼影盘', brand: '合成甲' }, { ...products[1], name: '四色眼影盘', brand: '合成乙' }]
    expect(resolver.namedProducts('合成乙四色眼影盘', duplicates).map((p) => p.id)).toEqual(['b'])
  })

  it('does not resolve category-only wording as named products and honors category alternatives', async () => {
    const query = '我是干皮，给我推荐一个底妆或素颜霜'
    const parsed = await parameters.extractParameters(query, {}, catalogProducts)
    expect(parsed.recommendation.categories).toEqual(expect.arrayContaining(['粉底液', '素颜霜']))
    expect(parsed.recommendation.productIds).toEqual([])
    expect(resolver.namedProducts('推荐素颜霜', catalogProducts)).toEqual([])

    const api = service.createAssistantService({ products: catalogProducts, zhipuProvider: { ...provider(), configured: false } })
    const result = await api.answer({ query, profile: {} })
    const ids = result.coverage.flatMap((item) => item.productIds)
    const selected = catalogProducts.filter(({ id }) => ids.includes(id))
    expect(selected.length).toBeGreaterThan(0)
    expect(selected.every(({ skins = [] }) => skins.includes('干皮'))).toBe(true)
    expect(selected.some(({ category }) => ['粉底液', '气垫'].includes(category))).toBe(true)
  })

  it('applies hard filters only to recommendations', async () => {
    const api = service.createAssistantService({ products, zhipuProvider: provider() })
    const recommend = await api.answer({ query: '我是干皮，预算100元，推荐粉底', profile: {} })
    expect(recommend.answer).toContain('没有找到同时符合')
    const fact = await api.answer({ query: '月光粉底液适合干皮吗', profile: { skin: '油皮', budget: 1 } })
    expect(fact.answer).toContain('[[PRODUCT:b]]')
    expect(fact.intent).toBe('product_fact')
    const negative = await api.answer({ query: '推荐不哑光的气垫', profile: { skin: '油皮', budget: 400 } })
    expect(negative.answer).not.toContain('[[PRODUCT:a]]')
  })

  it('keeps request categories separate from saved self-reported preferences', async () => {
    const result = await parameters.extractParameters('这款哑光气垫适合干皮吗', { skin: '油皮', budget: 400 })
    expect(result.profile).toEqual({ skin: '油皮', budget: 400 })
    expect(result.recommendation.category).toBe('气垫')
  })

  it.each(['粉底怎么涂', '底妆出油怎么办'])('answers %s from controlled knowledge without a key', async (query) => {
    const zhipuProvider = { ...provider(), configured: false }
    const result = await service.createAssistantService({ products, zhipuProvider }).answer({ query })
    expect(result).toMatchObject({ intent: 'beauty_knowledge', answerMode: 'knowledge', model: null, usedWebSearch: false })
    expect(result.answer).not.toContain('[[PRODUCT:')
    expect(result.sources.length).toBeGreaterThan(0)
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })

  it('reuses the plan service and validated input for chat plans', async () => {
    const { createMakeupPlanService } = await import('../makeup-plan-service.cjs')
    const local = createMakeupPlanService({ products, zhipuProvider: { configured: false } })
    const create = vi.fn((input) => local.create(input))
    const result = await service.createAssistantService({ products, zhipuProvider: provider(), makeupPlanService: { create } }).answer({ query: '我是干皮，预算300元，完整妆容带妆10小时' })
    expect(create).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ userProfile: expect.objectContaining({ skinType: '干皮', budgetTotal: 300 }), makeupRequest: expect.objectContaining({ wearHours: 10, photoEnabled: false }) }), expect.objectContaining({ provider: expect.any(Object), knowledgeBudget: expect.any(Object) }))
    expect(result).toMatchObject({ intent: 'makeup_plan', answerMode: 'local' })
    expect(result.answer).toContain('方案已生成')
  })

  it.each(['', '[[PRODUCT:invented]]', null])('safely degrades malformed model answers %s', async (answer) => {
    const zhipuProvider = { ...provider(), chat: vi.fn(async () => answer) }
    const result = await service.createAssistantService({ products, zhipuProvider }).answer({ query: '粉底怎么涂' })
    expect(result.answerMode).toBe('knowledge')
    expect(result.answer).toContain('薄')
    expect(result.answer).not.toContain('[[PRODUCT:')
  })

  it('AI-R02 keeps stable packaging gaps local and rejects unqualified sources for current prices', async () => {
    const zhipuProvider = provider()
    const api = service.createAssistantService({ products, zhipuProvider })
    expect((await api.answer({ query: '星光哑光气垫15g含替换芯吗' })).answer).toContain('是否附替换芯目前未知')
    expect(zhipuProvider.search).not.toHaveBeenCalled()
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
    zhipuProvider.search.mockResolvedValue([{ title: '合成来源', url: 'https://example.test/source', publisher: '测试', accessedAt: '2026-11-21T00:00:00.000Z', content: '仅测试，不代表产品事实' }])
    zhipuProvider.chat.mockRejectedValue(new Error('synthetic timeout'))
    const result = await api.answer({ query: '星光哑光气垫最新价格' })
    expect(result).toMatchObject({ answerMode: 'local', model: null, usedWebSearch: false })
    expect(result.answer).toContain('没有找到关联受控核验记录的同版本官方旗舰店直接商品页')
    expect(result.sources.some((source) => source.url === 'https://example.test/source')).toBe(false)
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })

  it('blocks sensitive requests before provider invocation', async () => {
    const zhipuProvider = provider()
    const result = await service.createAssistantService({ products, zhipuProvider }).answer({ query: '从照片判断年龄和种族' })
    expect(result.intent).toBe('unsupported_sensitive')
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
    expect(zhipuProvider.search).not.toHaveBeenCalled()
  })
})
