import { describe, expect, it, vi } from 'vitest'
import service from '../assistant-service.cjs'
import questions from './questions.cjs'
import research from './research-request.cjs'
import { products } from '../../../src/data/products.js'

const provider = (configured = true) => ({ configured, modelName: 'synthetic',
  chat: vi.fn(async () => { throw Error('synthetic unavailable') }),
  search: vi.fn(async () => [{ title: '华为手机', content: '无关手机购买入口', url: 'https://unrelated.test/phone', publisher: '合成来源', accessedAt: new Date().toISOString() }]) })
const create = (p = provider(), options = {}) => service.createAssistantService({ products, zhipuProvider: p, ...options })
const priceQuery = 'YSL现在多少钱？有已核验的购买链接吗？'
const linkQuery = '如果没有官方旗舰店链接，就给我品牌官网商品页作为购买入口。'
const browQuery = '教我新手怎么画自然眉，不需要推荐商品。'
const namedProduct = products.find(p => p.id === 'ysl-all-hours')
const productQuestion = `${namedProduct.brand} ${namedProduct.name}现在多少钱？有已核验的购买链接吗？`
const noExternalCalls = p => { expect(p.search).not.toHaveBeenCalled(); expect(p.chat).not.toHaveBeenCalled() }

describe('M15-M17 manual acceptance regressions', () => {
  it('M15 keeps price and purchase link in one task, clarifies the product before searching', async () => {
    const p = provider(), result = await create(p).answer({ query: priceQuery })
    expect(questions.decomposeQuestions(priceQuery, products).questions).toHaveLength(1)
    expect(result).toMatchObject({ intent: 'product_fact', answerMode: 'clarification', usedWebSearch: false })
    expect(result.coverage).toHaveLength(1)
    expect(result.coverage[0].retrievalStatus).toBe('not_requested')
    expect(result.answer).toContain(namedProduct.name)
    noExternalCalls(p)
  })
  it.each([true, false])('M15 answers both fields for a named product, configured=%s', async configured => {
    const p = provider(configured), result = await create(p).answer({ query: productQuestion })
    expect(result).toMatchObject({ intent: 'product_fact', answerMode: 'local', usedWebSearch: false })
    expect(result.coverage).toHaveLength(1)
    expect(result.answer).toContain('历史参考价')
    expect(result.answer).toMatch(/不能.*实时/)
    expect(result.answer).toMatch(/(?:购买链接|官方旗舰店商品链接).*未知/)
    expect(result.sources.every(s => s.kind === 'product' && !s.url)).toBe(true)
    expect(p.search).toHaveBeenCalledTimes(configured ? 1 : 0)
    expect(p.chat).not.toHaveBeenCalled()
  })
  it('M15 still searches for current prices when a flagship link is also requested', async () => {
    const p = provider(), result = await create(p).answer({ query: `${namedProduct.name}现价多少，有已核验的官方旗舰店链接吗？` })
    expect(result.coverage).toHaveLength(1)
    expect(result.answer).toContain('历史参考价')
    expect(result.answer).toMatch(/官方旗舰店商品链接.*未知/)
    expect(p.search).toHaveBeenCalledOnce()
    expect(p.chat).not.toHaveBeenCalled()
  })
  it.each([['手机哪里买？', 'off_topic'], ['皮肤红肿刺痛，有购买链接吗？', 'unsupported_sensitive']])('M16 respects prior safety and topic gates: %s', async (query, intent) => {
    const p = provider(), result = await create(p).answer({ query })
    expect(result.intent).toBe(intent)
    expect(result.sources.every(s => s.kind !== 'product')).toBe(true)
    noExternalCalls(p)
  })
  it('M15 preserves the original two fields after choosing the second product', async () => {
    const p = provider(false), api = create(p), first = await api.answer({ query: priceQuery })
    const result = await api.answer({ query: '第二款', messages: [{ role: 'user', content: priceQuery }, { role: 'assistant', content: first.answer }], taskState: first.taskState })
    const chosen = products.find(p => p.id === first.coverage[0].productIds[1])
    expect(result.answer).toContain(chosen.name)
    expect(result.answer).toContain('历史参考价')
    expect(result.answer).toMatch(/(?:购买链接|官方旗舰店商品链接).*未知/)
    expect(result.intent).toBe('product_fact')
    noExternalCalls(p)
  })
  it.each([true, false])('M16 rejects the website substitution without searching, configured=%s', async configured => {
    const p = provider(configured), result = await create(p).answer({ query: linkQuery })
    expect(result).toMatchObject({ intent: 'product_fact', answerMode: 'clarification', usedWebSearch: false, sources: [] })
    expect(result.coverage).toHaveLength(1)
    expect(result.coverage[0]).toMatchObject({ status: 'clarification', retrievalStatus: 'not_requested', productIds: [] })
    expect(result.answer).toMatch(/不以品牌官网商品页.*替代/)
    expect(result.answer).not.toMatch(/华为|逐条核对|请自己搜索/)
    noExternalCalls(p)
  })
  it('M16 handles a brand ambiguity and continues a link request after selection', async () => {
    const p = provider(), api = create(p), query = `YSL ${linkQuery}`
    const first = await api.answer({ query })
    expect(first.answerMode).toBe('clarification')
    const result = await api.answer({ query: '第二款', messages: [{ role: 'user', content: query }, { role: 'assistant', content: first.answer }], taskState: first.taskState })
    const chosen = products.find(p => p.id === first.coverage[0].productIds[1])
    expect(result.answer).toContain(chosen.name)
    expect(result.answer).toMatch(/(?:购买链接|官方旗舰店商品链接).*未知/)
    expect(result.sources.every(s => !s.url)).toBe(true)
    noExternalCalls(p)
  })
  it('M16 inherits a unique controlled product ID for a purchase-link followup', async () => {
    const p = provider(), result = await create(p).answer({ query: linkQuery,
      messages: [{ role: 'assistant', content: '上一条商品资料。', productIds: [namedProduct.id] }] })
    expect(result.answer).toContain(namedProduct.name)
    expect(result.answer).toMatch(/(?:购买链接|官方旗舰店商品链接).*未知/)
    expect(result.sources.every(s => !s.url)).toBe(true)
    noExternalCalls(p)
  })
  it('M16 fails closed for an unresolved purchase target without restricting tutorials or regulations', () => {
    const sources = [{ url: 'https://authority.test/rules', title: '法规' }]
    expect(research.filterProductResearchResults(sources, null, linkQuery)).toEqual([])
    expect(research.filterProductResearchResults(sources, null, '化妆品法规和眉妆教程')).toEqual(sources)
  })
  const synthetic = { id: 'sample', brand: '合成品牌', name: '合成气垫（哑光）', category: '气垫', price: 20, skins: [], scenes: [], shades: [] }
  const record = { productId: synthetic.id,
    reviewedFacts: { productId: synthetic.id, productName: synthetic.name, productMatch: true, reviewStatus: 'verified', verifiedAt: '2026-11-01', specification: '15g', source: {} },
    commerce: { status: 'verified', officialStoreFlag: '是', officialStoreName: '合成品牌天猫官方旗舰店', productUrl: 'https://detail.tmall.com/item.htm?id=100', verifiedAt: '2026-11-01' }, issues: [] }
  it('M16 still reads an authorized controlled flagship link without a provider call', async () => {
    const p = provider(), result = await create(p, { products: [synthetic], verificationRecords: { sample: record } }).answer({ query: `${synthetic.name}有已核验的购买链接吗？` })
    expect(result.answer).toContain(record.commerce.productUrl)
    expect(result.sources.some(s => s.url === record.commerce.productUrl && s.publisher === record.commerce.officialStoreName)).toBe(true)
    noExternalCalls(p)
  })
  it.each(['SKU OTHER', '30g', '2027版'])('M16 cannot discard a requested scope %s while reading a purchase link', async selector => {
    const p = provider(), result = await create(p, { products: [synthetic], verificationRecords: { sample: record } }).answer({ query: `${synthetic.name} ${selector}有已核验的购买链接吗？` })
    expect(result.answer).not.toContain(record.commerce.productUrl)
    expect(result.sources.every(s => !s.url)).toBe(true)
    expect(result.answer).toMatch(/对不上|未知|未覆盖/)
    noExternalCalls(p)
  })
  it.each([true, false])('M17 uses existing natural-brow knowledge without product cards, configured=%s', async configured => {
    const p = provider(configured), result = await create(p).answer({ query: browQuery })
    expect(result).toMatchObject({ intent: 'beauty_knowledge', answerMode: 'knowledge', usedWebSearch: false })
    expect(result.coverage).toHaveLength(1)
    expect(result.coverage[0]).toMatchObject({ status: 'answered', productIds: [], retrievalStatus: 'not_requested' })
    expect(result.coverage[0].knowledgeIds).toContain('mens-natural-brows')
    expect(result.sources.some(s => s.kind === 'knowledge')).toBe(true)
    expect(result.answer).toMatch(/眉刷|短.*笔触/)
    expect(result.answer).not.toMatch(/我主要陪你|\[PRODUCT:/)
    expect(p.search).not.toHaveBeenCalled()
    if (!configured) expect(p.chat).not.toHaveBeenCalled()
  })
  it.each(['教我新手怎么画自然眉，不需要推荐商品。', '新手怎样画眉？不想要推荐产品。', '自然眉教程；不要给我推荐商品。', '自然眉怎么画？不用展示产品。'])('M17 treats a negative product directive as one request constraint: %s', async query => {
    const p = provider(false), decomposition = questions.decomposeQuestions(query, products)
    expect(decomposition).toMatchObject({ suppressProducts: true })
    expect(decomposition.questions).toHaveLength(1)
    const result = await create(p).answer({ query })
    expect(result.intent).toBe('beauty_knowledge')
    expect(result.coverage[0].status).toBe('answered')
    expect(result.coverage[0].productIds).toEqual([])
    noExternalCalls(p)
  })
  it('M17 suppresses actual tutorial product suggestions and keeps a normal control case', async () => {
    const p = provider(false), api = create(p)
    const normal = await api.answer({ query: '痘印怎么遮？' })
    expect(normal.coverage[0].productIds).toEqual([])
    const requested = await api.answer({ query:'痘印怎么遮？顺便推荐遮瑕。' })
    expect(requested.coverage.flatMap(c=>c.productIds).length).toBeGreaterThan(0)
    const suppressed = await api.answer({ query: '痘印怎么遮？不需要推荐商品。' })
    expect(suppressed.coverage[0].productIds).toEqual([])
    expect(suppressed.answer).not.toMatch(/\[PRODUCT:/)
    expect(suppressed.coverage[0].knowledgeIds.length).toBeGreaterThan(0)
    expect(suppressed.sources.length).toBeGreaterThan(0)
    noExternalCalls(p)
  })
})
