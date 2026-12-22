import { describe, it, expect } from 'vitest'
import { products } from '../../src/data/products.js'
import { productVerificationRecords as verification } from '../../src/data/product-verification.js'
import facts from './product-facts-index.cjs'
import productEvidence from './product-evidence.cjs'
import schemas from './contracts.cjs'
import fields from './product-facts-schema.cjs'
import query from '../services/assistant/fact-query.cjs'
import service from '../services/assistant-service.cjs'

const index = facts.createProductFactsIndex(products, verification)
const product = products.find(p => p.id === 'catalog-049')
const id = product.id
const keys = Object.keys(fields.fieldLabels)
const snapshot = index.read(id, keys)
const graph = index.getProductEvidence(id, keys)
const link = index.productLink(id)

describe('R111-03/08/11 product projection', () => {
  it.each([{ version: 'unmatched' }, { sku: 'unmatched' }])('rejects a conflicting commerce record %j', patch => {
    const record = structuredClone(verification[id])
    Object.assign(record.commerce, patch)
    const conflicting = facts.createProductFactsIndex([product], { [id]: record })
    expect(conflicting.resolveProductVariant(id).status).toBe('conflict')
    expect(conflicting.read(id, ['price']).fields[0]).toMatchObject({ value: null, status: 'conflict' })
    expect(conflicting.productLink(id)).toBeNull()
  })
  it('preserves identity, value, date and field status across the entire default catalog', () => {
    expect(snapshot.productEvidence).toEqual(graph)
    expect(JSON.stringify(snapshot)).not.toContain('productEvidence')
    let count = 0
    for (const p of products) {
      const current = index.read(p.id, keys)
      const mapped = index.getProductEvidence(p.id, keys)
      expect(mapped.facts.map(f => [f.productId, f.version, f.sku, f.field, f.value, f.status, f.verifiedAt, f.limitations]))
        .toEqual(current.fields.map(f => [f.productId, f.version, f.sku, f.field, f.value, f.status, f.verifiedAt, f.limitations]))
      expect(mapped.facts.every(f => f.publicStatus === p.publicStatus && f.imageAuthorizationStatus === p.imageAuthorizationStatus
        && f.recommendationReady === p.recommendationReady && f.shadeRecommendationReady === p.shadeRecommendationReady
        && f.purchaseReady === !!index.productLink(p.id))).toBe(true)
      expect(JSON.stringify(mapped)).not.toMatch(/workbookPath|\.xlsx|src\/data|docs\/|产品核验信息/)
      count += mapped.facts.length
    }
    expect(count).toBe(3108)
    expect(() => { graph.facts[0].value = 'invented' }).toThrow()
    const copy = index.read(id, ['price'])
    copy.fields[0].evidence.length = 0
    expect(index.read(id, ['price']).fields[0].evidence.length).toBeGreaterThan(0)
  })
  it.each([
    [{}, 'default', 'matched'],
    [{ otherVariant: true }, 'unspecified_other', 'unspecified_other'],
    [{ sku: 'X' }, 'sku', 'not_found'],
    [{ version: 'unknown' }, 'version', 'not_found'],
    [{ version: product.officialProductName || product.name }, 'version', 'matched'],
  ])('resolves %j without borrowing another version', (selector, requested, status) => {
    expect(index.resolveProductVariant(id, selector)).toMatchObject({ requested, status })
    const [field] = index.getProductEvidence(id, ['purchaseLink'], selector).facts
    if (status !== 'matched') {
      expect(index.productLink(id, selector)).toBeNull()
      expect(field).toMatchObject({ value: null, status: 'unknown', evidenceIds: [], purchaseReady: false })
    } else expect(field.value).toBe(link.url)
  })
  it('keeps conflicts distinct from ordinary absence, and never interprets null as zero hours', () => {
    expect(index.resolveProductVariant('fenty-pro-filtr').status).toBe('matched')
    expect(index.productLink('fenty-pro-filtr').url).toMatch(/^https:\/\/e\.tb\.cn\/h\.j6eBOirPoqo7MK7\?tk=/)
    expect(index.getProductEvidence('catalog-037', ['price']).facts[0]).toMatchObject({ fieldState: 'recorded', value: '89元' })
    expect(productEvidence.fieldState({value:null,status:'conflict'})).toBe('conflict')
    expect(index.getProductEvidence('fenty-pro-filtr', ['wear']).facts[0]).toMatchObject({ fieldState: 'missing', value: null })
    expect(graph.facts.find(f => f.field === 'wear')).toMatchObject({ fieldState: 'not_applicable', value: null })
    expect(graph.facts.find(f => f.field === 'refill').fieldState).toBe('not_applicable')
    expect(productEvidence.fieldState({ value: '8小时', status: 'recorded' })).toBe('recorded')
    expect(productEvidence.fieldState({ value: '8小时', status: 'pending' })).toBe('pending')
    expect(productEvidence.fieldState({ value: null, status: 'unknown' }, false)).toBe('not_applicable')
    expect(schemas.productFact.safeParse({ ...graph.facts.find(f => f.field === 'wear'), status: 'recorded' }).success).toBe(false)
  })
  it.each(['其他SKU', '另一个版本', '不同规格', '别的货号'])('does not infer an identifier from %s', variant => {
    const question = query.factQuery(product.name + '有' + variant + '的购买链接吗', [product])
    expect(question.otherVariant).toBe(true)
    expect(index.productLink(id, question)).toBeNull()
    expect(question.fields.every(f => keys.includes(f))).toBe(true)
  })
  it('keeps explicit SKU, identity, and prior controlled purchase behavior in production', async () => {
    const api = service.createAssistantService({ products, verificationRecords: verification,
      zhipuProvider: { configured: false }, weatherProvider: { configured: false } })
    const ask = query => api.answer({ query, messages: [] })
    const standard = await ask('橘朵 精塑自动眉笔的购买链接是什么？')
    expect(standard.sources.some(s => s.url === link.url)).toBe(true)
    for (const q of ['橘朵 精塑自动眉笔有其他SKU的购买链接吗', '橘朵 精塑自动眉笔SKU X100 的购买链接是什么？']) {
      const answer = await ask(q)
      expect(answer.answer).not.toContain(link.url)
      expect(answer.sources.some(s => s.url)).toBe(false)
      expect(answer.coverage[0].status).toBe('partial')
    }
  })
  it.each([
    g => { g.evidence[0].sku = 'other' },
    g => { g.evidence[0].productVersion = 'other' },
    g => { g.evidence[0].productId = 'unknown' },
    g => { g.evidence[0].supportedFields = ['ingredients'] },
    g => { g.evidence[0].sourceId = 'missing' },
    g => { g.sources[0].url = 'https://detail.tmall.com/item.htm?id=999' },
    g => { g.facts.find(f => f.field === 'wear').value = '0小时' },
    g => { g.facts.find(f => f.status === 'pending').status = 'recorded' },
    g => { g.facts[0].imageAuthorizationStatus = 'authorized' },
    g => { g.evidence.push(g.evidence[0]) },
  ])('rejects mismatched or promoted field evidence %#', corrupt => {
    const copy = structuredClone(graph)
    corrupt(copy)
    expect(productEvidence.checkProductEvidence(copy, product, snapshot, link).length).toBeGreaterThan(0)
  })
})
