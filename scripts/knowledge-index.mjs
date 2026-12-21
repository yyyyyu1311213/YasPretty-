import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { cpus, release } from 'node:os'
import { products } from '../src/data/products.js'
import { productVerificationRecords } from '../src/data/product-verification.js'
import catalog from '../server/knowledge/catalog.cjs'
const { documents: entries, sites: referenceSites } = catalog
import builder from '../server/knowledge/knowledge-index.cjs'
import schema from '../server/knowledge/product-facts-schema.cjs'
import facts from '../server/knowledge/product-facts-index.cjs'
import productEvidence from '../server/knowledge/product-evidence.cjs'
import normalize from '../server/knowledge/normalize.cjs'

const { buildKnowledgeIndex } = builder
const mode = process.argv[2] || 'validate'
assert(['validate', 'build', 'audit', 'benchmark'].includes(mode))
const productIds = new Set(products.map(p => p.id))
const build = () => buildKnowledgeIndex({ productIds })
const first = build()
const { data, manifest, repository, issues } = first
const print = x => console.log(JSON.stringify(x, null, 2))
function stats(series) {
  const sorted = [...series].sort((a,b) => a-b)
  const rank = p => Number(sorted[Math.ceil(p * sorted.length) - 1].toFixed(3))
  return { n: sorted.length, p50: rank(.5), p95: rank(.95) }
}
function benchmark() {
  const cold = Array.from({ length: 7 }, () => JSON.parse(execFileSync(process.execPath,
    ['--expose-gc', '-e', `
      global.gc()
      const h = process.memoryUsage().heapUsed, start = performance.now()
      require('./server/app.cjs')
      const ms = performance.now() - start
      global.gc()
      console.log(JSON.stringify({ ms, bytes: process.memoryUsage().heapUsed - h }))
    `], { encoding: 'utf8' })))
  for (let i = 0; i < 5; i++) build()
  const measurements = Array.from({ length: 30 }, () => build().metrics)
  print({ environment: [process.platform, release(), process.version, cpus()[0].model], index: manifest.indexVersion,
    coldAppMs: stats(cold.map(x => x.ms)), coldAppHeapBytes: stats(cold.map(x => x.bytes)),
    warm: Object.fromEntries(Object.keys(first.metrics).map(key => [key, stats(measurements.map(x => x[key]))])) })
}
function auditProducts() {
  const index = facts.createProductFactsIndex(products, productVerificationRecords)
  const fields = Object.keys(schema.fieldLabels)
  const graphs = [], errors = []
  for (const product of products) {
    const snapshot = index.read(product.id, fields)
    const graph = index.getProductEvidence(product.id, fields)
    for (const code of productEvidence.checkProductEvidence(graph, product, snapshot, index.productLink(product.id)))
      errors.push({ level: 'ERROR', id: product.id, code })
    graphs.push(graph)
  }
  const all = graphs.flatMap(g => g.facts)
  const associations = graphs.flatMap(g => g.evidence)
  const sources = graphs.flatMap(g => g.sources)
  function counts(rows, key) {
    const result = {}
    for (const row of rows) result[row[key]] = (result[row[key]] || 0) + 1
    return result
  }
  return { products: graphs.length, fields: all.length, fieldStatus: counts(all, 'status'),
    fieldState: counts(all, 'fieldState'), wear: counts(all.filter(f => f.field === 'wear'), 'fieldState'),
    sources: new Set(sources.map(s => s.id)).size, associations: associations.length,
    support: counts(associations, 'supportLevel'), verification: counts(associations, 'verificationStatus'),
    purchase: graphs.filter(g => g.facts[0].purchaseReady).length, sku: graphs.filter(g => g.facts[0].sku).length,
    blocked: products.filter(p => p.publicStatus.startsWith('blocked')).map(p => p.id),
    imageAuthorization: counts(products, 'imageAuthorizationStatus'), contentHash: normalize.digest(graphs), errors }
}

if (mode === 'benchmark') benchmark()
else {
  const again = build()
  const comparable = ({ builtAt, ...rest }) => rest
  assert.deepEqual(comparable(manifest), comparable(again.manifest))
  assert.deepEqual(data, again.data)
  const migration = {
    original: { entries: entries.length, sources: referenceSites.length, references: entries.flatMap(e => e.referenceIds).length },
    exactEntryRoundTrip: normalize.digest(entries) === normalize.digest(repository.knowledgeEntries),
    exactSourceRoundTrip: normalize.digest(referenceSites) === normalize.digest(repository.referenceSites),
    activeDocuments: repository.knowledgeEntries.length, activeSources: repository.referenceSites.length,
    pendingClaims: data.claims.filter(c => c.reviewStatus === 'pending').length,
    supportedClaims: data.claims.filter(c => repository.getSupportedClaim(c.id)).length,
    claimEvidence: data.evidence.filter(e => e.supportLevel === 'claim').length,
    chunkEvidence: data.evidence.filter(e => e.supportLevel === 'chunk').length,
    documentEvidence: data.evidence.filter(e => e.supportLevel === 'document').length,
  }
  const catalog = auditProducts()
  print({ manifest, migration, catalog, deterministic: true, metrics: first.metrics, issues,
    ...(mode === 'audit' ? { documents: data.documents.map(d => ({ id: d.id, version: d.version, hash: d.contentHash,
      references: d.referenceIds, active: repository.getRelatedSources(d.id).map(s => s.id),
      chunks: repository.getChunksByDocumentId(d.id).length })) } : {}) })
  if (manifest.integrity.errors || manifest.result === 'failed' || catalog.errors.length) process.exitCode = 1
}
