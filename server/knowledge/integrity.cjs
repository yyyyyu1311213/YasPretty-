const { isDeepStrictEqual: equal } = require('node:util')
const schemas = require('./contracts.cjs')
const { contentHash, sourceType } = require('./normalize.cjs')

// Only the original 14 documents without a separate safety field may keep [].
// Do not invent a warning sentence or silently lose one on a later edit.
const historicalEmpty = new Set([
  'makeup-step-progression', 'cosmetic-claim-boundary', 'foundation-application-basics',
  'foundation-shade-and-undertone', 'makeup-basics-framework', 'concealer-and-foundation-order',
  'brush-and-tool-selection', 'oily-skin-base-and-setting', 'quick-everyday-makeup',
  'soft-glam-style-language', 'glowy-makeup-style-language', 'foundation-and-cushion',
  'contour-contrast-visual-perception', 'eyebrow-eye-face-perception',
])

function isActive(record, now) {
  if (record?.lifecycleStatus !== 'available' || record.verificationStatus === 'conflict' ||
    record.reviewStatus === 'conflict' || record.authorizationStatus === 'denied') return false
  return (!record.validFrom || Date.parse(record.validFrom) <= now)
    && (!record.validUntil || now < Date.parse(record.validUntil))
}

function checkIntegrity(data, { previous, productIds } = {}) {
  const issues = []
  const report = (level, code, id, documentId) => issues.push({ level, code, id, documentId })
  const error = (code, record) => report('ERROR', code, record.id, record.documentId)
  const tables = {}
  for (const kind of ['document', 'source', 'chunk', 'claim', 'evidence']) {
    const table = kind === 'evidence' ? kind : kind + 's'
    const rows = data[table]
    const index = tables[kind] = new Map()
    const before = new Map(previous?.[table]?.map(r => [r.id, r]))
    for (const record of rows) {
      if (index.has(record.id)) error('duplicate_' + kind, record)
      if (!schemas[kind].safeParse(record).success) {
        error('invalid_' + kind, record)
        continue
      }
      index.set(record.id, record)
      if (record.contentHash && record.contentHash !== contentHash(record)) error('hash_mismatch', record)
      const prior = before.get(record.id)
      if (prior && ['withdrawn', 'archived', 'expired', 'conflict'].includes(prior.lifecycleStatus)
        && record.lifecycleStatus === 'available' && (prior.version ?? prior.documentVersion ?? prior.sourceVersion)
        === (record.version ?? record.documentVersion ?? record.sourceVersion)) error('illegal_reactivation', record)
      if (prior && kind === 'document' && prior.version === record.version &&
        ['techniques', 'opening', 'safetyBoundaries', 'applicableConditions', 'excludedConditions', 'limitations', 'referenceIds']
          .some(key => !equal(prior[key], record[key]))) error('version_conflict', record)
      if (prior && kind === 'source' && prior.version === record.version &&
        ['url', 'scope', 'publisher'].some(key => prior[key] !== record[key])) error('source_version_conflict', record)
    }
  }
  const { document: docs, chunk: chunks, source: sources, claim: claims, evidence } = tables
  const used = new Set()
  for (const doc of docs.values()) {
    if (!doc.safetyBoundaries.length) {
      if (historicalEmpty.has(doc.id)) report('WARNING', 'legacy_empty_safety', doc.id)
      else error('missing_safety', doc)
    }
    if (doc.lifecycleStatus === 'available' && (!doc.reviewedAt || doc.reviewStatus !== 'reviewed')) error('unreviewed', doc)
    for (const id of doc.referenceIds) {
      used.add(id)
      if (!sources.has(id)) report('ERROR', 'missing_source', id, doc.id)
      if (!evidence.has('ref:' + doc.id + ':' + id)) error('missing_registration', doc)
    }
    if (productIds && doc.suggestedProductIds.some(id => !productIds.has(id))) error('unknown_product', doc)
    const parts = [...chunks.values()].filter(c => c.documentId === doc.id)
    if (parts.some((c, i) => c.sequence !== i)) error('invalid_order', doc)
    for (const field of ['opening', 'conditions', 'techniques', 'limitations', 'safetyBoundaries']) {
      const original = field === 'opening' ? (doc.opening ? [doc.opening] : [])
        : field === 'conditions' ? doc.applicableConditions : doc[field]
      let offset = 0
      for (const c of parts.filter(c => c.sourceLocator.field === field)) {
        const { start, count } = c.sourceLocator
        if (start !== offset || c.content !== original.slice(start, start + count).join('')) error('content_loss', c)
        offset += count
      }
      if (offset !== original.length) error('incomplete_' + field, doc)
    }
  }
  for (const site of sources.values()) {
    if (!used.has(site.id)) report('INFO', 'unreferenced_source', site.id)
    if (site.url?.startsWith('http:')) report('WARNING', 'http_source', site.id)
    if (site.verificationStatus === 'verified' && !site.reviewedAt) error('missing_source_review', site)
    if (!site.url || !site.accessedAt || site.sourceType === 'web' ||
      (sourceType(site.id) === 'commercial' && site.sourceType !== 'commercial')) error('invalid_reference', site)
  }
  for (const c of chunks.values()) {
    const doc = docs.get(c.documentId)
    if (!doc) { error('orphan_chunk', c); continue }
    if (doc.version !== c.documentVersion) error('document_version', c)
    if (['applicableConditions', 'excludedConditions', 'safetyBoundaries', 'limitations']
      .some(key => !equal(c[key], doc[key]))) error('lost_boundary', c)
    const visited = new Set([c.id])
    let parent = c.parentChunkId
    while (parent) {
      if (visited.has(parent)) { error('parent_cycle', c); break }
      if (chunks.get(parent)?.documentId !== doc.id) { error('missing_parent', c); break }
      visited.add(parent)
      parent = chunks.get(parent).parentChunkId
    }
    for (const id of c.claimIds) if (!claims.get(id)?.chunkIds.includes(c.id)) error('missing_claim', c)
    for (const id of c.evidenceIds) if (!evidence.get(id)?.chunkIds.includes(c.id)) error('missing_chunk_evidence', c)
  }
  for (const claim of claims.values()) {
    const doc = docs.get(claim.documentId)
    if (!doc || doc.version !== claim.version || claim.chunkIds.some(id => chunks.get(id)?.documentId !== claim.documentId ||
      !chunks.get(id)?.claimIds.includes(claim.id))) error('invalid_claim_context', claim)
    if (claim.statement !== claim.chunkIds.map(id => chunks.get(id)?.content).join('')) error('claim_text_mismatch', claim)
    if (claim.evidenceIds.some(id => !evidence.get(id)?.supportedClaimIds.includes(claim.id))) error('missing_claim_evidence', claim)
    if (claim.reviewStatus === 'reviewed' && !claim.evidenceIds.some(id => evidence.get(id)?.verificationStatus === 'verified'))
      error('unsupported_claim', claim)
  }
  for (const e of evidence.values()) {
    const site = sources.get(e.sourceId)
    if (!site || site.version !== e.sourceVersion) error('missing_or_stale_source', e)
    if (!docs.get(e.documentId)?.referenceIds.includes(e.sourceId)) error('unregistered_source', e)
    if (e.evidenceType === 'registration' && (e.id !== 'ref:' + e.documentId + ':' + e.sourceId ||
      e.supportScope !== site?.scope)) error('registration_mismatch', e)
    if (e.id.startsWith('ref:') && e.evidenceType !== 'registration') error('registration_promoted', e)
    if (e.verificationStatus === 'verified' && site?.verificationStatus !== 'verified') error('unverified_source', e)
    if (e.chunkIds.some(id => chunks.get(id)?.documentId !== e.documentId || !chunks.get(id)?.evidenceIds.includes(e.id)))
      error('invalid_chunk_support', e)
    if (e.id.startsWith('support:') && (e.id !== 'support:' + e.chunkIds[0] + ':' + e.sourceId
      || e.chunkIds.length !== 1 || e.verificationStatus !== 'verified')) error('invalid_pinned_support', e)
    if (e.supportLevel === 'claim') {
      const linked = new Set(e.supportedClaimIds.flatMap(id => claims.get(id)?.chunkIds ?? []))
      if (linked.size !== e.chunkIds.length || [...linked].some(id => !e.chunkIds.includes(id)))
        error('claim_chunk_mismatch', e)
    }
    if (e.supportedClaimIds.some(id => claims.get(id)?.documentId !== e.documentId || !claims.get(id)?.evidenceIds.includes(e.id)
      || (site?.sourceType === 'commercial' && claims.get(id)?.claimType === 'research_observation'))) error('invalid_claim_support', e)
  }
  return issues
}

module.exports = { isActive, checkIntegrity }
