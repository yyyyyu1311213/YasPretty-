import { describe, expect, it, vi } from 'vitest'
import indexModule from '../../knowledge/product-facts-index.cjs'
import controlled from './controlled-product-source.cjs'
import facts from './fact-answer.cjs'
import research from './research-request.cjs'
import service from '../assistant-service.cjs'

const product = { id: 'sample', brand: '合成品牌', name: '合成气垫（哑光）', category: '气垫', price: 20, skins: [], scenes: [], shades: [] }
const record = { productId: product.id,
  reviewedFacts: { productId: product.id, productName: product.name, productMatch: true, reviewStatus: 'verified', verifiedAt: '2026-11-01', specification: '15g', source: {} },
  commerce: { status: 'verified', officialStoreFlag: '是', officialStoreName: '合成品牌天猫官方旗舰店', productUrl: 'https://detail.tmall.com/item.htm?id=100', verifiedAt: '2026-11-01' }, issues: [] }
const result = { title: '合成品牌 合成气垫（哑光）', content: '合成品牌 合成气垫（哑光）价格：20元。', url: record.commerce.productUrl, publisher: '', accessedAt: '2026-12-17T09:00:00.000Z' }
const indexFor = (value = record) => indexModule.createProductFactsIndex([product], { sample: value })
const authorization = () => indexFor().productLink('sample')

describe('controlled product sources across fact and research paths', () => {
  it('reads an existing verified flagship record without upgrading recorded fact status', () => {
    const index = indexFor(), auth = index.productLink('sample')
    expect(auth).toMatchObject({ productId: 'sample', url: result.url, publisher: record.commerce.officialStoreName })
    expect(index.read('sample', ['netContent']).fields[0].status).toBe('recorded')
    const accepted = facts.eligibleSearchResults([result], [{ productId: 'sample', productLink: auth }])
    expect(accepted[0].publisher).toBe(record.commerce.officialStoreName)
    expect(accepted[0]).not.toHaveProperty('status', 'verified')
    expect(research.filterProductResearchResults([result], product, '现在多少钱', [auth])).toHaveLength(1)
  })
  it.each([
    ['brand page', { url: 'https://brand.test/products/sample' }],
    ['aggregator', { url: 'https://bebd.bevol.com/product/sample' }],
    ['other marketplace', { url: 'https://item.jd.com/100.html' }],
    ['unverified store/item', { url: 'https://detail.tmall.com/item.htm?id=101' }],
    ['search page', { url: 'https://s.taobao.com/search?q=sample' }],
    ['short link', { url: 'https://e.tb.cn/h.synthetic' }],
    ['SKU link', { url: result.url + '&skuId=OTHER' }],
    ['duplicate item parameter', { url: result.url + '&id=101' }],
    ['duplicate SKU parameters', { url: result.url + '&skuId=OTHER&skuId=OTHER' }],
    ['SKU text', { content: result.content + 'SKU:OTHER' }],
    ['SKU field', { sku: 'OTHER' }],
    ['version field', { version: '2027版' }],
    ['version text', { content: result.content + '2027版' }],
    ['different finish', { content: '合成气垫（水光）价格：20元。' }],
    ['another product', { productId: 'other' }],
    ['missing date', { accessedAt: '' }],
  ])('rejects %s through both source consumers', (_, overrides) => {
    const candidate = { ...result, ...overrides }, auth = authorization()
    expect(controlled.matchControlledProductSource(candidate, auth)).toBe(false)
    expect(facts.eligibleSearchResults([candidate], [{ productId: 'sample', productLink: auth }])).toEqual([])
    expect(research.filterProductResearchResults([candidate], product, '现在多少钱', [auth])).toEqual([])
  })
  it.each(['pending', 'recorded', 'missing store', 'unverified identity', 'different name', 'different product', 'different version', 'different link', 'missing date'])('does not authorize a URL with %s controlled evidence', (problem) => {
    const value = structuredClone(record)
    if (['pending', 'recorded'].includes(problem)) value.commerce.status = problem
    if (problem === 'missing store') value.commerce.officialStoreName = ''
    if (problem === 'unverified identity') value.reviewedFacts.reviewStatus = 'pending'
    if (problem === 'different name') value.reviewedFacts.productName = '另一版本'
    if (problem === 'different product') value.productId = 'other'
    if (problem === 'different version') value.reviewedFacts.version = '2027版'
    if (problem === 'different link') value.reviewedFacts.productUrl = 'https://detail.tmall.com/item.htm?id=999'
    if (problem === 'missing date') value.commerce.verifiedAt = null
    const index = indexFor(value)
    expect(index.productLink('sample')).toBeNull()
    expect(index.read('sample', ['purchaseLink']).fields[0].value).toBeNull()
    expect(controlled.matchControlledProductSource(result, index.productLink('sample'))).toBe(false)
  })
  it('keeps known SKU and version scopes isolated and accepts their exact evidence', () => {
    const value = structuredClone(record); value.reviewedFacts.sku = 'A15'
    const index = indexFor(value), auth = index.productLink('sample', { sku: 'A15' })
    expect(index.productLink('sample', { sku: 'B30' })).toBeNull()
    expect(index.productLink('sample', { version: '2027版' })).toBeNull()
    expect(controlled.matchControlledProductSource(result, auth)).toBe(false)
    expect(controlled.matchControlledProductSource({ ...result, content: result.content + 'SKU:A15', url: result.url + '&skuId=A15' }, auth)).toBe(true)
  })
  it('requires the controlled version to be present when it differs from the catalog name', () => {
    const auth = { ...authorization(), version: product.name + '2026版' }
    expect(controlled.matchControlledProductSource(result, auth)).toBe(false)
    expect(controlled.matchControlledProductSource({ ...result, content: result.content + auth.version }, auth)).toBe(true)
    expect(controlled.matchControlledProductSource({ ...result, content: result.content + product.name + '2027版' }, auth)).toBe(false)
  })
  it('cannot use supplemental recorded evidence to authorize another item URL', () => {
    const index = indexFor(), initial = index.records().find((item) => item.field === 'netContent')
    const extra = { ...initial, field: 'refill', value: '含替换芯', evidence: [{ ...initial.evidence[0], id: 'extra', url: 'https://detail.tmall.com/item.htm?id=999' }] }
    const output = indexModule.createProductFactsIndex([product], { sample: record }, [extra]).read('sample', ['refill'])
    expect(output.sources[0].url).toBeNull()
  })
  it.each(['commerce', 'reviewedFacts'])('rejects a conflicting SKU URL in %s verification', (field) => {
    const value = structuredClone(record)
    value.reviewedFacts.sku = 'A15'
    value[field].productUrl = result.url + '&skuId=B30'
    expect(indexFor(value).productLink('sample')).toBeNull()
  })
  it('does not publish a supplemental citation URL for another SKU on the same item', () => {
    const value = structuredClone(record); value.reviewedFacts.sku = 'A15'
    const initial = indexFor(value).records().find((item) => item.field === 'netContent')
    const extra = { ...initial, field: 'refill', value: '含替换芯', evidence: [{ ...initial.evidence[0], id: 'other-sku', url: result.url + '&skuId=B30' }] }
    const output = indexModule.createProductFactsIndex([product], { sample: value }, [extra]).read('sample', ['refill'])
    expect(output.sources[0].url).toBeNull()
    const matching = { ...extra, evidence: [{ ...extra.evidence[0], url: result.url + '&skuId=A15' }] }
    const accepted = indexModule.createProductFactsIndex([product], { sample: value }, [matching]).read('sample', ['refill'])
    expect(accepted.sources[0].url).toBe(result.url)
  })
  it('preserves tutorials and non-product authoritative research without flagship restrictions', () => {
    const sources = [
      { ...result, title: '刷具清洁教程', url: 'https://tutorial.test/brushes', content: '一般刷具清洁方法。' },
      { ...result, title: '化妆品法规', url: 'https://www.nmpa.gov.cn/rules', content: '企业资质与化妆品法规。' },
    ]
    expect(research.filterProductResearchResults(sources, null, '化妆品法规与刷具清洁')).toEqual(sources)
  })
  it.each(['missing key', 'failed search', 'insufficient evidence'])('provides honest factual degradation with %s', async (kind) => {
    const provider = { configured: kind !== 'missing key', chat: vi.fn(), search: vi.fn(async () => {
      if (kind === 'failed search') throw Error('synthetic unavailable')
      return [{ ...result, url: 'https://brand.test/sample' }]
    }) }
    const api = service.createAssistantService({ products: [product], verificationRecords: { sample: record }, zhipuProvider: provider })
    const answer = await api.answer({ query: '合成气垫（哑光）最新价格是多少？' })
    expect(answer.usedWebSearch).toBe(false)
    expect(answer.answer).toMatch(/没法|没有|无法/)
    expect(answer.answer).toContain('历史参考价')
    expect(provider.chat).not.toHaveBeenCalled()
    expect(answer.sources.every((source) => source.kind === 'product')).toBe(true)
  })
})
