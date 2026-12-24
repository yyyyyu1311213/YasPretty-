const schemas = require('./contracts.cjs')
const { aliasVersion } = require('./knowledge-aliases.cjs')
const { digest, contentHash: hashRecord, freeze, normalizeDocument, normalizeSource, splitDocument, registrations } = require('./normalize.cjs')
const { isActive, checkIntegrity } = require('./integrity.cjs')
const builderVersion = 'knowledge-builder.v1'
const byId = rows => new Map(rows.map(row => [row.id, row]))

// Explicit support is opt-in. A source registration cannot populate these links.
// Pin reviews to the exact document content, including the order of its units.
function linkReviews(doc, chunks, claims, review, data, issues) {
  if (!review) return
  if (review.documentHash !== doc.contentHash || !Array.isArray(review.evidence)) {
    issues.push({ level: 'ERROR', code: 'stale_review', id: doc.id })
    return
  }
  const originalHashes = new Map(chunks.map(c => [c.id, c.contentHash]))
  for (const item of review.evidence) {
    const parsed = schemas.evidence.safeParse(item)
    if (!parsed.success || item.documentId !== doc.id || !['claim', 'chunk'].includes(item.supportLevel)
      || item.evidenceType === 'web' || item.id.startsWith('ref:')) {
      issues.push({ level: 'ERROR', code: 'invalid_review', id: doc.id })
      continue
    }
    if ((review.chunkHashes || item.id.startsWith('support:')) &&
      item.chunkIds.some(id => !originalHashes.has(id) || review.chunkHashes?.[id] !== originalHashes.get(id))) {
      issues.push({ level: 'ERROR', code: 'stale_chunk_review', id: doc.id })
      continue
    }
    data.evidence.push(item)
    for (const c of chunks) if (item.chunkIds.includes(c.id)) {
      c.evidenceIds.push(item.id)
      c.contentHash = hashRecord(c)
    }
    for (const claim of claims) if (item.supportedClaimIds.includes(claim.id)) {
      claim.evidenceIds.push(item.id)
      if (item.verificationStatus === 'verified') {
        claim.reviewStatus = 'reviewed'
        claim.lifecycleStatus = 'available'
      }
    }
  }
}

// Rebuild from controlled files in a fresh process. No persisted or last-good fallback.
// Optional restrictions on a legacy entry are keyed by source ID and can only narrow use.
function assemble(entries, sites, issues, metrics) {
  const data = { documents: [], sources: [], chunks: [], claims: [], evidence: [] }
  const start = performance.now()
  function collect(rows, kind, normalize) {
    const seen = new Set()
    for (const row of rows) {
      const id = typeof row?.id === 'string' ? row.id : '(missing)'
      if (seen.has(id)) issues.push({ level: 'ERROR', code: 'duplicate_' + kind, id })
      seen.add(id)
      try {
        const record = normalize(row)
        if (!schemas[kind].safeParse(record).success) throw Error()
        data[kind + 's'].push(record)
      } catch { issues.push({ level: 'ERROR', code: 'invalid_' + kind, id }) }
    }
  }
  collect(sites, 'source', normalizeSource)
  collect(entries, 'document', normalizeDocument)
  const normalized = performance.now()
  const sources = byId(data.sources), original = byId(entries.filter(Boolean))
  for (const doc of data.documents) {
    const { chunks, claims } = splitDocument(doc)
    data.chunks.push(...chunks)
    data.claims.push(...claims)
    linkReviews(doc, chunks, claims, original.get(doc.id).supportReview, data, issues)
    const restrictions = original.get(doc.id).referenceRestrictions ?? {}
    for (const key of Object.keys(restrictions)) {
      if (!doc.referenceIds.includes(key)) issues.push({ level: 'ERROR', code: 'unknown_restriction', id: doc.id })
    }
    for (const e of registrations(doc, sources)) {
      const rule = restrictions[e.sourceId] ?? {}
      if (Object.keys(rule).some(k => !['validFrom', 'validUntil', 'lifecycleStatus'].includes(k))) {
        issues.push({ level: 'ERROR', code: 'invalid_restriction', id: doc.id })
      }
      data.evidence.push({ ...e, validFrom: rule.validFrom ?? null, validUntil: rule.validUntil ?? null,
        lifecycleStatus: rule.lifecycleStatus ?? e.lifecycleStatus })
    }
  }
  metrics.normalizeMs = normalized - start
  metrics.splitAndLinkMs = performance.now() - normalized
  return data
}

function project(data, entries, sites, issues, now) {
  const rejected = new Set(issues.filter(i => i.level === 'ERROR').map(i => i.documentId || i.id))
  const allowed = r => !rejected.has(r.id) && isActive(r, now)
  const sources = byId(data.sources.filter(allowed))
  const valid = data.evidence.filter(e => allowed(e) && sources.has(e.sourceId))
  const active = new Set(valid.map(e => e.id))
  const parts = new Map(data.documents.map(doc => [doc.id, []]))
  for (const chunk of data.chunks) parts.get(chunk.documentId)?.push(chunk)
  const documents = new Map(), evidence = new Map(), chunks = new Map(), claims = new Map()
  const legacy = byId(entries.filter(Boolean))
  const knowledgeEntries = []
  const lostSupport = new Set(data.claims.filter(claim => claim.reviewStatus === 'reviewed' &&
    !valid.some(e => e.verificationStatus === 'verified' && e.supportedClaimIds.includes(claim.id)
      && active.has('ref:' + claim.documentId + ':' + e.sourceId))).map(claim => claim.documentId))
  for (const e of data.evidence) {
    if (e.supportLevel === 'chunk' && e.verificationStatus === 'verified'
      && (!active.has(e.id) || !active.has('ref:' + e.documentId + ':' + e.sourceId))) lostSupport.add(e.documentId)
    if (e.verificationStatus === 'conflict' || e.lifecycleStatus === 'conflict') lostSupport.add(e.documentId)
  }
  for (const doc of data.documents) {
    if (!allowed(doc) || lostSupport.has(doc.id) || !parts.get(doc.id).every(allowed)) continue
    const referenceIds = doc.referenceIds.filter(id => active.has('ref:' + doc.id + ':' + id))
    if (!referenceIds.length) continue
    documents.set(doc.id, doc)
    for (const chunk of parts.get(doc.id)) chunks.set(chunk.id, chunk)
    // Preserve the old key order, body and budget. Only active citations enter service adapters.
    const entry = { ...legacy.get(doc.id), techniques: doc.techniques, conditions: doc.applicableConditions,
      referenceIds, limitations: doc.limitations, safetyBoundaries: doc.safetyBoundaries }
    delete entry.referenceRestrictions
    delete entry.supportReview
    knowledgeEntries.push(entry)
  }
  for (const e of valid) if (documents.has(e.documentId) && active.has('ref:' + e.documentId + ':' + e.sourceId))
    evidence.set(e.id, e)
  for (const claim of data.claims) if (allowed(claim) && documents.has(claim.documentId)
    && claim.reviewStatus === 'reviewed' && claim.evidenceIds.some(id => evidence.get(id)?.verificationStatus === 'verified'))
    claims.set(claim.id, claim)
  const referenceSites = sites.filter(site => site && sources.has(site.id))
  const available = [documents, sources, chunks, evidence, claims].reduce((n, map) => n + map.size, 0)
  const unavailable = Object.values(data).reduce((n, rows) => n + rows.length, 0) - available
  return { documents, chunks, sources, evidence, claims, parts, knowledgeEntries, referenceSites, available, unavailable }
}

function buildKnowledgeIndex(options = {}) {
  const start = performance.now()
  const entries = structuredClone(options.entries ?? require('./catalog.cjs').reviewedEntries)
  const sites = structuredClone(options.sites ?? require('./catalog.cjs').sites)
  const issues = [], metrics = {}
  if (!entries.length || !sites.length) issues.push({ level: 'ERROR', code: 'empty_input', id: 'index' })
  const data = assemble(entries, sites, issues, metrics)
  issues.push(...checkIntegrity(data, options))
  const now = options.now ?? Date.now()
  const view = project(data, entries, sites, issues, now)
  for (const doc of data.documents) if (!view.documents.has(doc.id))
    issues.push({ level: 'WARNING', code: 'unavailable_document', id: doc.id })
  for (const e of data.evidence) if (!view.evidence.has(e.id))
    issues.push({ level: 'WARNING', code: 'unavailable_evidence', id: e.id })
  if (data.claims.some(c => c.reviewStatus === 'pending')) issues.push({ level: 'WARNING', code: 'pending_claims', id: 'claims' })
  const errors = issues.filter(i => i.level === 'ERROR').length
  const contentHash = digest([schemas.schemaVersion, builderVersion, aliasVersion, data, [...view.evidence.keys()], issues])
  const manifest = schemas.manifest.parse({
    schemaVersion: schemas.schemaVersion, builderVersion, indexVersion: 'knowledge:' + contentHash, contentHash,
    sourceVersions: [...new Set([aliasVersion, ...data.documents.map(d => d.version), ...data.sources.map(s => s.version)])],
    ...Object.fromEntries(Object.entries(data).map(([key, rows]) => [key, rows.length])),
    available: view.available, unavailable: view.unavailable, builtAt: new Date().toISOString(),
    result: !view.documents.size ? 'failed' : errors || view.documents.size < entries.length ? 'degraded' : 'ready',
    integrity: { errors, warnings: issues.filter(i => i.level === 'WARNING').length, info: issues.filter(i => i.level === 'INFO').length },
  })
  const nextChange = Math.min(Infinity, ...data.evidence.flatMap(e => [e.validFrom, e.validUntil])
    .filter(Boolean).map(Date.parse).filter(t => t > now))
  const getChunksByDocumentId = id => view.documents.has(id) ? view.parts.get(id) : []
  const getRelatedSources = id => (view.documents.get(id)?.referenceIds || [])
    .filter(s => view.evidence.has('ref:' + id + ':' + s)).map(s => view.sources.get(s))
  const repository = freeze({
    knowledgeEntries: view.knowledgeEntries, referenceSites: view.referenceSites,
    getDocumentById: id => view.documents.get(id), getChunkById: id => view.chunks.get(id),
    getChunksByDocumentId, getRelatedSources, getSourceById: id => view.sources.get(id),
    getEvidenceById: id => view.evidence.get(id), getSupportedClaim: id => view.claims.get(id),
    getEvidenceByClaim: id => (view.claims.get(id)?.evidenceIds || []).map(e => view.evidence.get(e))
      .filter(e => e?.verificationStatus === 'verified'),
    getEvidenceByChunk: id => (view.chunks.get(id)?.evidenceIds || []).map(e => view.evidence.get(e)).filter(Boolean),
    getContext(id) {
      const chunk = view.chunks.get(id)
      if (!chunk) return null
      const siblings = getChunksByDocumentId(chunk.documentId)
      return { document: view.documents.get(chunk.documentId), chunk,
        previous: siblings[chunk.sequence - 1], next: siblings[chunk.sequence + 1], sources: getRelatedSources(chunk.documentId) }
    },
  })
  for (const parts of view.parts.values()) freeze(parts)
  freeze(data)
  metrics.buildMs = performance.now() - start
  return freeze({ repository, manifest, issues, data, metrics, nextChange })
}

// A broken file must not take the catalog down or restore the previous snapshot.
function createKnowledgeStore(build = buildKnowledgeIndex, clock = Date.now) {
  let current
  function rebuild() {
    try { current = build({ now: clock(), previous: prior }) }
    catch {
      current = freeze({ ...buildKnowledgeIndex({ entries: [], sites: [] }),
        issues: [{ level: 'ERROR', code: 'build_failed', id: 'index' }] })
    }
    if (!current.manifest.integrity.errors) prior = current.data
    if (current.manifest.result !== 'ready') console.warn('Knowledge index:', current.manifest.result,
      current.issues.filter(i => i.level === 'ERROR').map(i => i.code))
    return current
  }
  let prior
  return { rebuild, read: () => !current || clock() >= current.nextChange ? rebuild() : current }
}
function createPublishedStore(live = require('./release-state.cjs').live, clock = Date.now) {
  const { catalogFor } = require('./release-state.cjs')
  let revision
  const store = createKnowledgeStore(({now}) => {
    const view = live()
    const built = buildKnowledgeIndex({...catalogFor(view),now})
    if (built.manifest.integrity.errors) throw Error('INVALID_RELEASE')
    revision = view.revision
    return built
  },clock)
  return { rebuild:store.rebuild, read() {
    try { return revision === live().revision ? store.read() : store.rebuild() }
    catch { return store.rebuild() }
  }}
}
const knowledgeStore = createPublishedStore()
module.exports = { buildKnowledgeIndex, createKnowledgeStore, createPublishedStore, knowledgeStore }
