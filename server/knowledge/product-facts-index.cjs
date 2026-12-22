const { productFactRecords, controlledProductLink } = require('./product-facts-adapter.cjs')
const { factRecordSchema, fieldLabels: base, archiveLabels, assistantProductSourceSchema } = require('./product-facts-schema.cjs')
const fieldLabels = { ...base, ...archiveLabels }
const { resolveProductVariant, projectProductFacts } = require('./product-evidence.cjs')

function createProductFactsIndex(products, verificationRecords = {}, supplementalRecords = []) {
  const catalog = new Map(products.map((product) => [product.id, product]))
  const records = new Map(products.map((product) => [product.id, productFactRecords(product, verificationRecords[product.id])]))
  for (const raw of supplementalRecords) {
    const record = factRecordSchema.parse(raw)
    if (!catalog.has(record.productId)) throw new Error('Supplement references an unknown product')
    records.get(record.productId).push(record)
  }
  const index = {
    variants(productId) {
      const p = catalog.get(productId)
      return (p?.archive?.variants || []).map(v=>{
        const variantId=productId+':'+v.number
        const sourceId=productId+':archive'
        const shadeId=variantId+':shade'
        return { ...v, productId,variantId,filingNumber:v.number,sku:null,model:null,
          officialProductName:null,versionName:v.main ? p.archive.fields.filingName : v.shade,
          specification:null,netContent:null,saleUnit:null,packagingContents:null,refill:null,setContents:null,
          shadeIds:v.code || v.shade ? [shadeId] : [],priceRecords:[],evidenceIds:[sourceId],
          shadeRecord:v.code || v.shade ? {shadeId,productId,variantId,officialShadeCode:v.code,officialShadeName:v.shade,
            sku:null,colorFamily:null,undertone:null,depth:null,finish:null,evidenceIds:[sourceId],verificationStatus:'pending',
            recommendationReady:false,limitations:['采集变体不能证明在售色号或适配。']} : null,
          status:'pending', sourceId, recommendationReady:false }
      })
    },
    resolveProductVariant(productId, selector = {}) {
      const product = catalog.get(productId)
      if (!product) return null
      const { version, sku, requested, status } = resolveProductVariant(product, records.get(productId), selector)
      return { version, sku, requested, status }
    },
    getProductEvidence(productId, fields, selector = {}) {
      return index.read(productId, fields, selector)?.productEvidence ?? null
    },
    productLink(productId, selector = {}) {
      const product = catalog.get(productId)
      if (!product || index.resolveProductVariant(productId, selector).status !== 'matched') return null
      const link = controlledProductLink(product, verificationRecords[productId])
      if (!link || (selector.version && selector.version !== link.version)
        || (selector.sku !== undefined && selector.sku !== link.sku)) return null
      return link
    },
    read(productId, fields, selector = {}) {
      const product = catalog.get(productId)
      if (!product) return null
      const all = records.get(productId)
      const { version, sku, scoped } = resolveProductVariant(product, all, selector)
      const mismatch = scoped.length === 0
      const selected = fields.map((field) => {
        const candidates = scoped.filter((r) => r.field === field)
        const valued = candidates.filter((r) => r.value !== null && r.status !== 'unknown')
        const different = new Set(valued.map((r) => r.value)).size > 1
        const record = valued[0] || candidates[0] || all.find((r) => r.field === field)
        if (!record) throw new Error('Unknown fact field')
        if (!candidates.length) return { ...record, version, sku, value: null, status: 'unknown', evidence: [], verifiedAt: null,
          limitations: ['所问版本或 SKU 的该字段未覆盖，无法确认；不能借用默认版本记录。'] }
        const conflict = different || candidates.some(r => r.status === 'conflict')
        return { ...record, status: conflict ? 'conflict' : record.status,
          value: conflict ? null : record.value,
          limitations: different ? ['同一版本的字段证据冲突，无法确认。'] : record.limitations }
      })
      const snapshot = { productId, brand: product.brand, name: product.name, version, sku,
        mismatch, fields: structuredClone(selected) }
      const graph = projectProductFacts(product, snapshot, index.productLink(productId, selector))
      const sources = new Map()
      for (const record of selected) for (const source of record.evidence) {
        if (mismatch || record.value === null && record.status !== 'conflict') continue
        const current = sources.get(source.id)
        if (current) { current.supports.push(fieldLabels[record.field]); continue }
        sources.set(source.id, assistantProductSourceSchema.parse({ kind: 'product', id: source.id, productId, version, sku,
          title: source.title, publisher: source.publisher,
          url: graph.sources.find(site => site.id === source.id)?.url ?? null,
          accessedAt: source.accessedAt,
          status: record.status === 'conflict' ? 'conflict' : source.status, evidenceLabel: source.label,
          supports: [fieldLabels[record.field]], limitations: source.limitations }))
      }
      // Keep internal links out of legacy serialization, tool logs and model context.
      return Object.defineProperty({ ...snapshot, sources: [...sources.values()] }, 'productEvidence', { value: graph })
    },
    // Audit/debug callers can inspect mappings without modifying original product files.
    records: () => structuredClone([...records.values()].flat()),
  }
  return Object.freeze(index)
}

module.exports = { createProductFactsIndex }
