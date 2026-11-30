import { describe, expect, it, vi } from 'vitest'
import research from './research-request.cjs'
import service from '../assistant-service.cjs'
import extracts from './research-answer.cjs'
import productResearch from './product-research-policy.cjs'

const now = new Date('2026-11-25T16:30:00.000Z')
const source = { title: '合成彩妆粉底液成分与新品发布资料', url: 'https://example.test/reference', content: '合成彩妆粉底液成分及彩妆新品发布资料，仅用于回归。', publisher: '合成来源', accessedAt: now.toISOString(), publishDate: '2026-11-26' }
const provider = () => ({ configured: true, modelName: 'synthetic', search: vi.fn(async () => [source]), chat: vi.fn(async () => JSON.stringify({ excerpts: [{ source: 1, quote: source.content }] })) })

describe('external research requests', () => {
  it('removes search instructions and anchors today to the Shanghai date', () => {
    expect(research.buildResearchRequest('请联网搜索今天的彩妆新品，并给出来源', now)).toEqual({
      query: '2026年11月26日 彩妆新品', options: { recency: 'oneDay' }, date: { iso: '2026-11-26', label: '2026年11月26日' },
    })
  })
  it.each([
    ['帮我上网查一下粉底液最新成分，附上链接', '粉底液最新成分', {}],
    ['请搜索最近的彩妆新品', '最近的彩妆新品', { recency: 'oneWeek' }],
    ['2024年彩妆新品', '2024年彩妆新品', {}],
    ['最新粉底液新品', '最新粉底液新品', { recency: 'oneMonth' }],
  ])('preserves topic and date constraints: %s', (query, expected, options) => {
    expect(research.buildResearchRequest(query, now)).toMatchObject({ query: expected, options, date: null })
  })
  it('rejects stale and undated results for today even if retrieval succeeded', () => {
    const request = research.buildResearchRequest('今日彩妆新品', now)
    expect(research.filterResearchResults([
      source,
      { ...source, publishDate: '2024-11-26' },
      { ...source, publishDate: '', title: '今日彩妆新品' },
      { ...source, publishDate: '', title: '彩妆新品 2026.11.26' },
      { ...source, publishDate: '2024-11-26', title: '彩妆新品 2026.11.26' },
    ], request)).toHaveLength(2)
  })
  it('requires topic and event evidence for broad timely beauty queries', () => {
    const results = [
      { title: '眼部彩妆行业赛道报告', content: '眼部彩妆行业的市场规模和渠道趋势分析。' },
      { title: '2026年11月30日品牌日报', content: 'CareBears推出低咖啡因新品；多个品牌联名系列发布。' },
      { title: '平台劳动规则新闻', content: '美团和淘宝闪购处理超时扣款争议。' },
      { title: '品牌发布三色眼影新品', content: '品牌发布全新三色眼影盘，今日正式上市。' },
    ]
    expect(research.filterTopicalResearchResults(results, '今天有哪些彩妆新品？'))
      .toEqual([results[3]])
  })
  it('filters product version research to the named brand, model and change evidence', () => {
    const product = { brand: 'LANCÔME', name: 'Teint Idole Ultra Wear 持妆粉底液' }
    const results = research.filterProductResearchResults([
      { title: '兰蔻品牌新闻与护肤新品', url: 'https://example.test/brand', content: '兰蔻发布其他护肤产品信息。' },
      { title: '兰蔻 Teint Idole Ultra Wear 持妆粉底液版本说明', url: 'https://example.test/foundation', content: 'Teint Idole Ultra Wear 持妆粉底液的配方已调整。' },
      { title: '兰蔻持妆粉底液｜兰蔻官网', url: 'https://example.test/foundation-cn', content: '持妆粉底液产品信息。' },
      { title: '兰蔻 Teint Idole 持妆粉底液参数', url: 'https://example.test/foundation-facts', content: 'Teint Idole 持妆粉底液的规格与妆效信息。' },
      { title: '兰蔻 Teint Idole 眼影', url: 'https://example.test/eyes', content: 'Teint Idole 眼影新品上市。' },
      { title: '兰蔻护肤新品｜兰蔻官网', url: 'https://example.test/skincare', content: '全新精华与面霜上市。' },
    ], product, '兰蔻持妆粉底液最近改版了吗，它的配方有变化吗')
    expect(results.map(({ url }) => url)).toEqual(['https://example.test/foundation'])
  })
  it('retains only an identity-matched official current product page as limited formula-change evidence', () => {
    const product = { brand: 'Estée Lauder', name: '持妆粉底液' }
    const results = research.filterProductResearchResults([
      { title: '雅诗兰黛持妆粉底液产品页', url: 'https://www.esteelauder.com.cn/products/double-wear', content: 'Double Wear 持妆粉底液产品信息。' },
      { title: '雅诗兰黛护肤产品页', url: 'https://www.esteelauder.com.cn/skincare', content: '雅诗兰黛精华与面霜产品信息。' },
    ], product, '雅诗兰黛持妆粉底液最近改版了吗', ['bebd.bevol.com', 'esteelauder.com.cn'])
    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({ evidenceKind: 'current_product_page', url: 'https://www.esteelauder.com.cn/products/double-wear' })
  })
  it('resolves named out-of-catalog products and limits research to Bevol and the matching brand site', () => {
    expect(productResearch.resolveProductResearchTarget('Dior Forever 粉底液现在多少钱', [])).toMatchObject({
      brand: 'dior', name: expect.stringMatching(/Forever/i), catalog: false,
    })
    expect(productResearch.officialResearchDomains({ brand: 'dior' }, [])).toEqual(expect.arrayContaining(['bebd.bevol.com', 'dior.cn']))
    expect(productResearch.resolveProductResearchTarget('粉底液现在多少钱', [])).toBeNull()
  })
  it('rejects mismatched official-source results even when the brand is correct', () => {
    const product = { brand: 'Dior', name: '锁妆柔润亮泽粉底液' }
    const results = research.filterProductResearchResults([
      { title: 'Dior 眼影新品价格', url: 'https://dior.cn/eyes', content: 'Dior 眼影价格 300元。' },
      { title: 'Dior 锁妆柔润亮泽粉底液价格', url: 'https://dior.cn/foundation', content: 'Dior 锁妆柔润亮泽粉底液售价 690元。' },
    ], product, 'Dior 锁妆柔润亮泽粉底液现在多少钱', ['bebd.bevol.com', 'dior.cn'])
    expect(results.map(({ url }) => url)).toEqual(['https://dior.cn/foundation'])
  })
  it('routes explicit research without a classifier or beginner intake', async () => {
    const zhipuProvider = provider()
    const api = service.createAssistantService({ products: [], zhipuProvider, clock: () => now })
    const result = await api.answer({ query: '帮我联网搜索粉底液最新成分，并给出来源', messages: [{ role: 'assistant', content: '先用一句话告诉我你想解决什么' }] })
    expect(result).toMatchObject({ intent: 'external_research', usedWebSearch: true, answerMode: 'search' })
    expect(zhipuProvider.search).toHaveBeenCalledExactlyOnceWith('粉底液最新成分', expect.objectContaining({ signal: expect.any(AbortSignal), beforeAttempt: expect.any(Function) }))
    expect(zhipuProvider.chat).toHaveBeenCalledOnce()
    expect(zhipuProvider.search.mock.invocationCallOrder[0]).toBeLessThan(zhipuProvider.chat.mock.invocationCallOrder[0])
    expect(result.sources[0].url).toBe(source.url)
  })
  it('sends date-constrained evidence and keeps the original question for generation', async () => {
    const zhipuProvider = provider()
    const query = '请联网搜索今天的彩妆新品，并给出来源'
    await service.createAssistantService({ products: [], zhipuProvider, clock: () => now }).answer({ query })
    expect(zhipuProvider.search).toHaveBeenCalledExactlyOnceWith('2026年11月26日 彩妆新品', expect.objectContaining({ recency: 'oneDay', signal: expect.any(AbortSignal) }))
    expect(JSON.parse(zhipuProvider.chat.mock.calls[0][0].at(-1).content)).toMatchObject({ question: query, sources: [{ publishDate: '2026-11-26' }] })
    expect(zhipuProvider.chat.mock.calls[0][0][0].content).toContain('不要自行联网')
  })
  it('clearly reports unavailable current facts when only stale sources return', async () => {
    const zhipuProvider = provider()
    zhipuProvider.search.mockResolvedValue([{ ...source, publishDate: '2024-11-26' }])
    const result = await service.createAssistantService({ products: [], zhipuProvider, clock: () => now }).answer({ query: '今天的彩妆新品' })
    expect(result.coverage[0]).toMatchObject({ status: 'unavailable', retrievalStatus: 'no_sources' })
    expect(result.answer).toContain('不会把旧资料当作今日结果')
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })
  it('returns a clear non-assertive unavailable response when current-source search fails', async () => {
    const zhipuProvider = provider()
    zhipuProvider.search.mockRejectedValue(Object.assign(new Error('quota'), { code: 'PROVIDER_QUOTA_EXHAUSTED' }))
    const result = await service.createAssistantService({ products: [], zhipuProvider, clock: () => now }).answer({
      query: 'PRADA粉底液现在有优惠券吗？',
    })
    expect(result).toMatchObject({ answerMode: 'search', usedWebSearch: true })
    expect(result.answer).toMatch(/没查到可用的可靠来源.*无法确认/)
    expect(result.coverage[0]).toMatchObject({ status: 'unavailable', retrievalStatus: 'search_failed' })
    expect(result.sources).toEqual([])
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })
  it('does not pass same-day but off-topic pages into the answer for beauty launches', async () => {
    const zhipuProvider = provider()
    zhipuProvider.search.mockResolvedValue([
      { ...source, title: '眼部彩妆行业赛道报告', content: '眼部彩妆行业的市场规模和渠道趋势分析。' },
      { ...source, url: 'https://example.test/brand-daily', title: '2026年11月30日品牌日报', content: 'CareBears推出低咖啡因新品；多个品牌联名系列发布。' },
      { ...source, url: 'https://example.test/platform-news', title: '平台劳动规则新闻', content: '美团和淘宝闪购处理超时扣款争议。' },
    ])
    const result = await service.createAssistantService({ products: [], zhipuProvider, clock: () => new Date('2026-11-30T03:00:00.000Z') })
      .answer({ query: '今天有哪些彩妆新品？' })
    expect(result.coverage[0]).toMatchObject({ status: 'unavailable', retrievalStatus: 'no_sources' })
    expect(result.answer).toContain('没有查到目标日期的可靠来源')
    expect(result.sources).toEqual([])
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })
  it('retains sources when model organization fails and does not invent sources on empty search', async () => {
    const zhipuProvider = provider()
    zhipuProvider.chat.mockRejectedValue(new Error('synthetic timeout'))
    const api = service.createAssistantService({ products: [], zhipuProvider, clock: () => now })
    expect(await api.answer({ query: '联网搜索粉底液最新成分' })).toMatchObject({ answerMode: 'search', usedWebSearch: true, sources: [{ url: source.url }] })
    zhipuProvider.search.mockResolvedValue([])
    const unavailable = await api.answer({ query: '联网搜索粉底液最新成分' })
    expect(unavailable.coverage[0]).toMatchObject({ status: 'unavailable', retrievalStatus: 'search_failed' })
  })
  it('asks for a search topic without calling providers', async () => {
    const zhipuProvider = provider()
    const result = await service.createAssistantService({ products: [], zhipuProvider }).answer({ query: '请联网搜索' })
    expect(result.answerMode).toBe('clarification')
    expect(zhipuProvider.search).not.toHaveBeenCalled()
    expect(zhipuProvider.chat).not.toHaveBeenCalled()
  })
  it.each(['作为AI，我无法直接联网搜索实时信息。[1]', '我没有能力访问互联网。[1]', '请自己搜索彩妆新品。', '根据来源回答。[99]'])('falls back safely when the model cannot organize relevant sources: %s', async (answer) => {
    const zhipuProvider = provider()
    zhipuProvider.chat.mockResolvedValue(answer)
    const result = await service.createAssistantService({ products: [], zhipuProvider, clock: () => now }).answer({ query: '请联网搜索今天的彩妆新品，并给出来源' })
    expect(result.answerMode).toBe('search')
    expect(result.answer).toContain('没能可靠整理出与问题直接对应的答案')
    expect(result.answer).not.toContain(source.content)
    expect(result.answer).not.toContain(answer)
    expect(result.coverage[0].status).toBe('partial')
    expect(result.sources[0].url).toBe(source.url)
  })
  it('keeps sensitive requests ahead of explicit search', () => {
    expect(service.intentRouter('请联网搜索治疗皮肤红肿的药')).toBe('unsupported_sensitive')
    expect(research.requestsWebSearch('不要联网搜索，解释粉底原理')).toBe(false)
  })
  it.each([
    { excerpts: [{ source: 1, quote: '编造的彩妆新品及链接 https://fake.test' }] },
    { excerpts: [{ source: 99, quote: source.content }] },
    { excerpts: [{ source: 1, quote: source.content, url: 'https://fake.test' }] },
    { excerpts: [{ source: 1, quote: source.content }, { source: 1, quote: source.content }] },
    { excerpts: [] },
  ])('rejects invented, unreferenced or empty excerpts: %j', (value) => {
    expect(() => extracts.researchAnswer(JSON.stringify(value), [source])).toThrow()
  })
  it('renders only original titles and verbatim excerpts with matching reference numbers', () => {
    const result = extracts.researchAnswer(JSON.stringify({ excerpts: [{ source: 1, quote: source.content }] }), [source])
    expect(result).toContain(`${source.title}\n${source.content} [1]`)
    expect(result).toContain('原文摘录')
  })
})
