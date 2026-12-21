const { isDeepStrictEqual: equal } = require('node:util')
const schemas = require('./contracts.cjs')
const { matchesProductItemUrl, fieldLabels } = require('./product-facts-schema.cjs')
const { freeze, digest } = require('./normalize.cjs')

function resolveProductVariant(product, records, selector = {}) {
  const version = selector.version || product.officialProductName || product.name
  const requested = selector.sku ? 'sku' : selector.version ? 'version' : selector.otherVariant ? 'unspecified_other' : 'default'
  const sku = requested === 'unspecified_other' ? null : selector.sku ?? records[0].sku
  const scoped = requested === 'unspecified_other' ? [] : records.filter(r => r.version === version && r.sku === sku)
  const conflict = scoped.length > 0 && scoped.every(r => r.status === 'conflict')
  const status = requested === 'unspecified_other' ? requested : !scoped.length ? 'not_found' : conflict ? 'conflict' : 'matched'
  return { version: requested === 'unspecified_other' ? 'unspecified-other' : version, sku, requested, status, scoped }
}
function fieldState(record, applicable = true) {
  if (record.status === 'conflict') return 'conflict'
  if (!applicable && record.value === null) return 'not_applicable'
  return record.value === null || record.status === 'unknown' ? 'missing' : record.status
}
function applicable(category, field) {
  if (field === 'refill') return category === '气垫'
  if (!['coverage', 'skins'].includes(field)) return true
  return ['粉底液', '气垫', '遮瑕', '有色面霜', '素颜霜', '隔离'].includes(category) || field === 'skins' && category === '散粉'
}
function scopedUrl(source, record, authorization) {
  return authorization && record.productId === authorization.productId && record.version === authorization.version &&
    record.sku === authorization.sku && matchesProductItemUrl(source.url, authorization) ? authorization.url : null
}

// A field association can itself be pending, unknown or disputed. Source IDs refer
// to archive records, not to a newly inspected merchant page. Never copy location.
function projectProductFacts(product, snapshot, authorization) {
  const evidence = [], sources = new Map()
  const facts = snapshot.fields.map(record => {
    const evidenceIds = record.evidence.map(raw => {
      const url = scopedUrl(raw, record, authorization)
      const site = { id: raw.id, title: raw.title, publisher: raw.publisher, url,
        sourceType: 'product_record', accessedAt: raw.accessedAt, reviewedAt: null, publishedAt: null,
        scope: raw.label, supportedTopics: [], verificationStatus: raw.status, authorizationStatus: 'unknown',
        usageLimitations: raw.limitations, lifecycleStatus: 'available', locator: raw.label,
        version: digest([raw.id, raw.title, raw.publisher, raw.accessedAt, raw.label, url, raw.status, raw.limitations]) }
      if (sources.has(site.id) && !equal(sources.get(site.id), site)) throw Error('Conflicting product source')
      sources.set(site.id, schemas.source.parse(site))
      const id = 'field:' + digest([product.id, record.version, record.sku, record.field, site.id])
      evidence.push(schemas.evidence.parse({ id, sourceId: site.id, sourceVersion: site.version, documentId: null,
        evidenceType: 'product_record', chunkIds: [], supportedClaimIds: [], supportedFields: [record.field],
        excerpt: null, locator: raw.label, supportScope: fieldLabels[record.field],
        supportLevel: record.status === 'conflict' ? 'conflict' : record.value === null ? 'unconfirmed' : 'field',
        verificationStatus: record.status, verifiedAt: record.verifiedAt,
        limitations: [...record.limitations, ...raw.limitations], productId: record.productId, productVersion: record.version,
        sku: record.sku, validFrom: null, validUntil: null, lifecycleStatus: record.status === 'conflict' ? 'conflict' : 'available' }))
      return id
    })
    return schemas.productFact.parse({ productId: record.productId, name: product.name, brand: product.brand || null,
      version: record.version, sku: record.sku, field: record.field, value: record.value, status: record.status,
      fieldState: fieldState(record, applicable(product.category, record.field)), verifiedAt: record.verifiedAt,
      limitations: record.limitations, evidenceIds, publicStatus: product.publicStatus ?? null,
      imageAuthorizationStatus: product.imageAuthorizationStatus ?? null, factVerificationStatus: product.factVerificationStatus ?? null,
      recommendationReady: product.recommendationReady ?? null, shadeRecommendationReady: product.shadeRecommendationReady ?? null,
      purchaseReady: Boolean(authorization && !snapshot.mismatch && authorization.version === record.version && authorization.sku === record.sku) })
  })
  return freeze({ facts, evidence, sources: [...sources.values()] })
}

// Independent check against the current controlled read, including source identity
// and variant. A valid-looking URL or a syntactically valid status is insufficient.
function checkProductEvidence(graph, product, snapshot, authorization) {
  const errors = []
  if (!product || !snapshot || snapshot.productId !== product.id) return ['unknown_product']
  const expected = projectProductFacts(product, snapshot, authorization)
  for (const [key, schema] of [['facts', schemas.productFact], ['sources', schemas.source], ['evidence', schemas.evidence]]) {
    const ids = new Set()
    for (const record of graph[key]) {
      const id = record.id ?? record.field
      if (ids.has(id)) errors.push('duplicate_' + key)
      ids.add(id)
      if (!schema.safeParse(record).success) errors.push('invalid_' + key)
    }
    if (!equal(graph[key], expected[key])) errors.push('mismatch_' + key)
  }
  for (const e of graph.evidence) {
    const f = graph.facts.find(f => f.evidenceIds.includes(e.id))
    if (!f || f.productId !== product.id || e.productId !== product.id || e.productVersion !== snapshot.version ||
      e.sku !== snapshot.sku || !equal(e.supportedFields, [f.field]) || f.status !== e.verificationStatus ||
      !graph.sources.some(s => s.id === e.sourceId && s.version === e.sourceVersion)) errors.push('wrong_field_or_variant')
  }
  return errors
}
module.exports = { resolveProductVariant, fieldState, projectProductFacts, checkProductEvidence }
