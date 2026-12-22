const { vocabulary } = require('./entries/index.cjs')
const { knowledgeStore } = require('./knowledge-index.cjs')
const { retrieve } = require('./retrieval/service.cjs')
const { entryContext, formatKnowledgeContext, isCurrentEntry } = require('./retrieval/context.cjs')

function searchKnowledge(query,intent,options) {
  return retrieve(query,intent,options)
}
function scoreEntry(entry,query,intent) {
  return searchKnowledge(query,intent,{ maxEntries:0 }).ranking.find(r=>r.documentId === entry.id)?.score || 0
}

function retrieveKnowledge(query, intent = '', options = {}) {
  return searchKnowledge(query, intent, options).entries
}

function knowledgeSources(selected) {
  const seen = new Set()
  const { repository } = knowledgeStore.read()
  return selected.filter(isCurrentEntry).flatMap((entry) => repository.getRelatedSources(entry.id).map((site) => {
    if (seen.has(site.id)) return null
    seen.add(site.id)
    return { kind: 'knowledge', title: site.title, url: site.url, publisher: site.publisher, accessedAt: site.accessedAt }
  }).filter(Boolean))
}

// Older catalog readers pass whole source records across module boundaries.
// Only render a byte-identical whole record by resolving it back to the live
// repository. Copies are never valid selections for tools or model inputs.
function resolveCatalogRecord(entry) {
  if (isCurrentEntry(entry)) return entry
  const current = knowledgeStore.read().repository.knowledgeEntries.find(e => e.id === entry?.id)
  return current && require('node:util').isDeepStrictEqual(current, entry) ? current : null
}

function knowledgeEvidence(selected) {
  return selected.map(resolveCatalogRecord).filter(Boolean).map((entry) => ({ id: entry.id, title: entry.title, version: entry.version,
    reviewedAt: entry.reviewedAt, conditions: entry.conditions, limitations: entry.limitations, safetyBoundaries: entry.safetyBoundaries,
    sources: knowledgeStore.read().repository.getRelatedSources(entry.id).map((site) => {
      return { title: site.title, url: site.url, publisher: site.publisher, accessedAt: site.accessedAt, supports: [site.scope] }
    }),
  }))
}

function localKnowledgeAnswer(selected, techniqueSeparator = '') {
  // Complete curated units fit the retrieval budget. Never truncate a safety sentence.
  return selected.map(resolveCatalogRecord).filter(Boolean).map((entry) => {
    const ordered = entry.safetyLast
      ? [...new Set([...entry.techniques, ...entry.limitations, ...entry.safetyBoundaries])]
      : [...new Set([...entry.safetyBoundaries, ...entry.techniques, ...entry.limitations])]
    // Feature-specific prose stays concise. Full conditions and source limitations
    // remain in knowledgeEvidence and in the bounded model context.
    if (entry.id.startsWith('face-') && entry.id.endsWith('makeup') || entry.id === 'face-shape-makeup-layout')
      return [...entry.techniques,...entry.safetyBoundaries].join(techniqueSeparator)
    const introduction = [entry.opening, ...entry.conditions].filter(Boolean).join('')
    if (vocabulary.has(entry.id)) return [introduction, ...ordered].join('\n')
    return `${introduction}${ordered.join(techniqueSeparator)}`
  }).join('\n\n')
}

module.exports = { formatKnowledgeContext, knowledgeSources, knowledgeEvidence, localKnowledgeAnswer, retrieveKnowledge, isCurrentEntry,
  searchKnowledge, scoreEntry, entryContext,
  get knowledgeEntries() { return knowledgeStore.read().repository.knowledgeEntries },
  get referenceSites() { return knowledgeStore.read().repository.referenceSites },
}
