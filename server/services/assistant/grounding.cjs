const { knowledgeStore } = require('../../knowledge/knowledge-index.cjs')
const { isCurrentEntry, chunksFor } = require('../../knowledge/retrieval/context.cjs')
const { mapAnswer } = require('../../knowledge/contracts.cjs')
const { sourceKey } = require('./tool-registry.cjs')
const { isDeepStrictEqual: equal } = require('node:util')

const unique = values => [...new Set(values)]
const active = (item, now) => item?.lifecycleStatus === 'available'
  && (!item.validFrom || Date.parse(item.validFrom) <= now)
  && (!item.validUntil || Date.parse(item.validUntil) > now)
  && item.verificationStatus !== 'conflict'

// Only a live, bidirectional, exact statement link grants claim-level support.
// Legacy registrations describe the topic. They never enter this support set.
function directSupport(repository, chunk, now = Date.now()) {
  const links = []
  const document = repository.getDocumentById(chunk?.documentId)
  if (!active(document, now) || document.version !== chunk.documentVersion || !active(chunk, now) || repository.getChunkById(chunk.id) !== chunk) return links
  for (const evidence of repository.getEvidenceByChunk(chunk.id)) {
    const source = repository.getSourceById(evidence.sourceId)
    const registration = repository.getEvidenceById('ref:' + chunk.documentId + ':' + evidence.sourceId)
    if (repository.getEvidenceById(evidence.id) !== evidence || !active(source, now) || source.id !== evidence.sourceId || !active(evidence, now)
      || source.version !== evidence.sourceVersion || source.verificationStatus !== 'verified'
      || evidence.verificationStatus !== 'verified' || evidence.documentId !== chunk.documentId
      || !evidence.chunkIds.includes(chunk.id) || !chunk.evidenceIds.includes(evidence.id)
      || !document.referenceIds.includes(source.id) || registration?.sourceVersion !== source.version
      || registration.sourceId !== source.id || registration.documentId !== chunk.documentId || !active(registration, now)) continue
    if (evidence.supportLevel === 'chunk') links.push({ evidence, source })
    if (evidence.supportLevel !== 'claim') continue
    for (const id of chunk.claimIds) {
      const claim = repository.getSupportedClaim(id)
      if (active(claim, now) && claim.id === id && claim.reviewStatus === 'reviewed' && claim.statement === chunk.content
        && claim.documentId === chunk.documentId && claim.version === chunk.documentVersion && claim.chunkIds.includes(chunk.id)
        && evidence.supportedClaimIds.includes(id) && claim.evidenceIds.includes(evidence.id)
        && repository.getEvidenceByClaim(id).includes(evidence)) links.push({ claim, evidence, source })
    }
  }
  return links
}

function selectedClaims(retrieval, rendered) {
  const { repository, manifest } = knowledgeStore.read()
  if (retrieval.indexVersion !== manifest.indexVersion || !retrieval.entries.every(isCurrentEntry)) return null
  const chunks = retrieval.entries.flatMap(chunksFor)
  if (!equal(chunks.map(c => c.id), retrieval.selectedChunkIds)) return null
  const rows = []
  for (const entry of retrieval.entries) {
    for (const source of repository.getRelatedSources(entry.id)) {
      const id = 'ref:' + entry.id + ':' + source.id
      const registration = repository.getEvidenceById(id)
      if (!retrieval.evidenceIds.includes(id) || !active(source, Date.now()) || !active(registration, Date.now())
        || registration.sourceVersion !== source.version || registration.documentId !== entry.id) return null
    }
  }
  for (const chunk of chunks) {
    if (!rendered.includes(chunk.content)) continue
    const links = directSupport(repository, chunk)
    if (links.some(({ evidence, claim }) => !retrieval.directEvidenceIds.includes(evidence.id)
      || claim && !retrieval.supportedClaimIds.includes(claim.id))) return null
    if (chunk.evidenceIds.some(id => !links.some(link => link.evidence.id === id))) return null
    rows.push({ text: chunk.content, kind: chunk.chunkType === 'research_observation' ? 'research'
      : chunk.sourceLocator.field === 'techniques' ? 'technique' : 'boundary',
      status: links.some(link => link.claim) ? 'supported' : links.length ? 'passage' : 'editorial',
      documentId: chunk.documentId, chunkId: chunk.id,
      conditions: chunk.applicableConditions, limitations: chunk.limitations,
      claimIds: unique(links.flatMap(x => x.claim ? [x.claim.id] : [])), evidenceIds: links.map(x => x.evidence.id),
      sourceIds: links.map(x => x.source.id), sourceKeys: links.map(({ source }) => sourceKey({ url: source.url, accessedAt: source.accessedAt })) })
  }
  return rows
}

// Only exact methods in a document associated with this step qualify.
function planClaims(matches, step) {
  const { repository } = knowledgeStore.read()
  return matches.flatMap(entry => repository.getChunksByDocumentId(entry.id).flatMap(chunk => {
    if (chunk.documentVersion !== entry.version || chunk.sourceLocator.field !== 'techniques'
      || !step.technique.includes(chunk.content)) return []
    const links = directSupport(repository, chunk)
    if (!links.length || !links.every(link => entry.sources.some(s => s.url === link.source.url))) return []
    return [{ text: chunk.content, label: step.category + ' · ' + chunk.content, kind: 'technique',
      status: links.some(l => l.claim) ? 'supported' : 'passage', documentId: entry.id, chunkId: chunk.id,
      claimIds: links.flatMap(l => l.claim ? [l.claim.id] : []), evidenceIds: links.map(l => l.evidence.id),
      sourceIds: links.map(l => l.source.id), limitations: chunk.limitations,
      sourceKeys: links.map(({source}) => sourceKey({url:source.url, accessedAt:source.accessedAt})) }]
  }))
}

function fieldClaim(snapshot, fact, text) {
  const graph = snapshot.productEvidence
  const record = graph?.facts.find(f => f.field === fact.field)
  const links = graph?.evidence.filter(e => record?.evidenceIds.includes(e.id)
    && active(e, Date.now()) && e.supportLevel === 'field' && e.supportedFields.includes(fact.field)
    && e.productId === snapshot.productId && e.productVersion === snapshot.version && e.sku === snapshot.sku
    && graph.sources.some(s => active(s, Date.now()) && s.id === e.sourceId && s.version === e.sourceVersion)) || []
  if (!links.length || !record || record.productId !== snapshot.productId || record.name !== snapshot.name
    || record.brand !== (snapshot.brand || null) || record.version !== snapshot.version || record.sku !== snapshot.sku
    || fact.productId !== record.productId || fact.version !== record.version || fact.sku !== record.sku
    || record.verifiedAt !== fact.verifiedAt || record.value !== fact.value || record.status !== fact.status
    || !fact.value || !text.includes(fact.value)) return null
  const sources = snapshot.sources.filter(s => s.productId === snapshot.productId && s.version === snapshot.version
    && s.sku === snapshot.sku && s.status !== 'conflict' && links.some(e => e.sourceId === s.id)
    && graph.sources.some(site => site.id === s.id && site.url === s.url && site.title === s.title
      && site.publisher === s.publisher && site.accessedAt === s.accessedAt))
  if (sources.length !== links.length) return null
  return { kind: 'product', text, productId: snapshot.productId, field: fact.field,
    version: snapshot.version, sku: snapshot.sku, limitations: fact.limitations,
    status: fact.status === 'pending' ? 'pending' : fact.field === 'price' ? 'historical' : 'recorded',
    sourceIds: sources.map(s => s.id), sourceKeys: sources.map(sourceKey), evidenceIds: links.map(e => e.id) }
}

function excerptClaim(source, text, kind = 'web') {
  return { text, kind, status: 'excerpt', sourceKeys: [sourceKey(source)], sourceIds: [sourceKey(source)],
    evidenceIds: [sourceKey(source)], limitations: ['只支持本次摘录或预报范围。'] }
}

function projectClaims({ rows, answer, sources, status, missing, answerMode }) {
  const references = sources.map(sourceKey)
  const visible = rows.filter(row => row.text && answer.includes(row.text))
  const attribution = []
  const sections = []
  for (const row of visible) {
    const numbers = unique((row.sourceKeys || []).map(key => references.indexOf(key) + 1))
    if (numbers.includes(0) || numbers.some(n => sources[n - 1].kind !==
      (['product','web','weather'].includes(row.kind) ? row.kind : 'knowledge'))) return null
    sections.push({ text: row.text, documentIds: row.documentId ? [row.documentId] : [],
      chunkIds: row.chunkId ? [row.chunkId] : [], productIds: row.productId ? [row.productId] : [],
      claimIds: row.claimIds || [], evidenceIds: row.evidenceIds || [], sourceIds: row.sourceIds || [] })
    if (row.kind === 'boundary' && !numbers.length && row.documentId !== 'cosmetic-claim-boundary') continue
    attribution.push({ kind: row.kind, status: row.status, label: (row.label || row.text).slice(0, 240), sourceNumbers: numbers })
  }
  const internal = mapAnswer({ sections, sourceMode: answerMode, answerStatus: status, missingInformation: missing,
    limitations: unique(visible.flatMap(row => row.limitations || [])) })
  return { internal, attribution }
}

module.exports = { planClaims, directSupport, selectedClaims, fieldClaim, excerptClaim, projectClaims }
