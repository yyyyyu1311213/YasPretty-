const { vocabulary } = require('./entries/index.cjs')
const { knowledgeStore } = require('./knowledge-index.cjs')
const { schemaVersion } = require('./contracts.cjs')
const { topicsForIntent, normalizeKnowledgeText, matchesQuestion } = require('./knowledge-topics.cjs')
const { aliasVersion, matchingAliases } = require('./knowledge-aliases.cjs')
const { analyzeKnowledgeQuery, permitsEntry } = require('./knowledge-query.cjs')

function grams(value) {
  const text = normalizeKnowledgeText(value).replace(/[^\p{L}\p{N}]/gu, '')
  return new Set(Array.from({ length: Math.max(0, text.length - 1) }, (_, i) => text.slice(i, i + 2)))
}
let cached
function lexicalIndex(snapshot) {
  if (cached?.snapshot === snapshot) return cached
  const entries = snapshot.repository.knowledgeEntries
  const documents = new Map(entries.map((entry) => [entry.id, grams([entry.title, ...entry.keywords].join(' '))]))
  const frequency = new Map()
  for (const tokens of documents.values()) for (const token of tokens) frequency.set(token, (frequency.get(token) || 0) + 1)
  const labels = new Map(entries.map(entry => [entry.id, {
    title: normalizeKnowledgeText(entry.title),
    keywords: entry.keywords.map(normalizeKnowledgeText).filter(word => word.length >= 4),
  }]))
  cached = { snapshot, entries, documents, frequency, labels }
  return cached
}
lexicalIndex(knowledgeStore.read())

function lexicalScore(entry, query, intent, { entries, documents, frequency, labels }) {
  const text = normalizeKnowledgeText(query)
  const label = labels.get(entry.id)
  const exact = label.keywords.filter(word => text.includes(word)).length
  const title = text.includes(label.title)
  const alias = matchingAliases(entry.id, String(query).normalize('NFKC').toLowerCase()).length
  // Topic affinity and two-character overlap alone cannot create a hit.
  if (!exact && !title && !alias && !matchesQuestion(entry.id, query)) return 0
  const queryTokens = grams(query)
  let lexical = 0
  for (const token of queryTokens) if (documents.get(entry.id).has(token)) lexical += Math.log(1 + entries.length / (frequency.get(token) || 1))
  const topic = entry.topics.some((name) => topicsForIntent(intent).includes(name)) ? 2 : 0
  // A tutorial should precede perception papers for a how-to question. This bonus
  // cannot create a hit; the lexical/grouped relevance gate above still applies.
  const wantsResearch = /研究|证据|实验|科学|原理/.test(text)
  const role = wantsResearch ? 'research' : /怎么|如何|教程|步骤|整理|入门/.test(text) ? 'tutorial' : ''
  const purpose = role && entry.retrievalRole === role ? 30 : 0
  return exact * 5 + Number(title) * 40 + alias * 20 + lexical + topic + purpose
}

function scoreEntry(entry, query, intent) {
  const index = lexicalIndex(knowledgeStore.read())
  if (!index.documents.has(entry.id)) return 0
  const analysis = analyzeKnowledgeQuery(query)
  return Math.max(0, ...analysis.questions.filter((question) => permitsEntry(entry, question, analysis))
    .map((question) => lexicalScore(entry, question.matchText, intent, index)))
}

function entryContext(entry) {
  if (!isCurrentEntry(entry)) return ''
  return `[${entry.id}] ${entry.title}\n适用条件：${entry.conditions.join('；')}\n一般手法：${entry.techniques.join('')}\n限制：${entry.limitations.join('')}\n必要安全边界：${entry.safetyBoundaries.join('')}\n版本：${entry.version}；内容复核：${entry.reviewedAt}\n来源支持范围：${entry.referenceIds.map((id) => {
    const site = knowledgeStore.read().repository.getSourceById(id)
    return `${site.publisher}｜${site.url}｜访问日期 ${site.accessedAt}｜${site.scope}`
  }).join('；')}`
}

function isCurrentEntry(entry) {
  const current = knowledgeStore.read().repository.knowledgeEntries.find(item => item.id === entry.id)
  return current === entry || Boolean(current && require('node:util').isDeepStrictEqual(current, entry))
}

function retrievalResult(snapshot, started, status, ranked = [], entries = [], budgetSkippedIds = [], coverage = [], analysis) {
  const { repository, manifest } = snapshot
  const matchedIds = ranked.map(({ entry }) => entry.id)
  const selectedDocumentIds = entries.map(e => e.id)
  const selectedChunks = selectedDocumentIds.flatMap(repository.getChunksByDocumentId).filter(c => c.chunkType !== 'introduction')
  const supportedClaimIds = selectedChunks.flatMap(c => c.claimIds.filter(repository.getSupportedClaim))
  return { status, entries, matchedIds, budgetSkippedIds, coverage, aliasVersion, analysis,
    matchedDocumentIds: matchedIds, selectedDocumentIds,
    // Whole-document recall only. The prompt does not include the optional opening.
    matchedChunkIds: matchedIds.flatMap(id => repository.getChunksByDocumentId(id).map(c => c.id)),
    selectedChunkIds: selectedChunks.map(c => c.id),
    evidenceIds: [...new Set([...entries.flatMap(e => e.referenceIds.map(id => 'ref:' + e.id + ':' + id)),
      ...selectedChunks.flatMap(c => repository.getEvidenceByChunk(c.id).map(e => e.id)),
      ...supportedClaimIds.flatMap(id => repository.getEvidenceByClaim(id).map(e => e.id))])],
    supportedClaimIds,
    ranking: ranked.map(({ entry, score }) => ({ documentId: entry.id, score })),
    missing: coverage.filter(item => item.status !== 'covered').map(item => item.question),
    schemaVersion, indexVersion: manifest.indexVersion, elapsedMs: performance.now() - started }
}

function searchKnowledge(query, intent = '', options = {}) {
  const started = performance.now()
  const snapshot = knowledgeStore.read()
  try {
    if (snapshot.manifest.result === 'failed') return retrievalResult(snapshot, started, 'failed')
    const index = lexicalIndex(snapshot)
    const { entries } = index
    const { maxChars = 3200, maxEntries = 6, taskState } = options
    if (!Number.isFinite(maxChars) || !Number.isFinite(maxEntries)) throw new TypeError('Invalid knowledge budget')
    const analysis = analyzeKnowledgeQuery(query, { taskState })
    const rankedQuestions = analysis.questions.map((question) => ({ question,
      ranked: entries.map((entry) => ({ entry, score: permitsEntry(entry, question, analysis) ? lexicalScore(entry, question.matchText, intent, index) : 0 }))
        .filter(({ score }) => score > 0).sort((a, b) => b.score - a.score || b.entry.priority - a.entry.priority),
    }))
    // Give each subquestion a first choice before spending the remaining budget on supplements.
    const firstChoices = rankedQuestions.flatMap(({ ranked }) => ranked.slice(0, 1))
    const rest = rankedQuestions.flatMap(({ ranked }) => ranked.slice(1)).sort((a, b) => b.score - a.score || b.entry.priority - a.entry.priority)
    const ranked = [...new Map([...firstChoices, ...rest].map((item) => [item.entry.id, item])).values()]
    const selected = [], budgetSkippedIds = []
    let remaining = Math.min(7200, Math.max(0, maxChars))
    const limit = Math.min(8, Math.max(0, Math.floor(maxEntries)))
    for (const { entry } of ranked) {
      const size = entryContext(entry).length + 2
      if (size > remaining || selected.length >= limit) { budgetSkippedIds.push(entry.id); continue }
      selected.push(entry)
      remaining -= size
    }
    const selectedIds = new Set(selected.map((entry) => entry.id))
    const coverage = rankedQuestions.map(({ question, ranked: candidates }) => {
      const ids = candidates.map(({ entry }) => entry.id)
      const used = ids.filter((id) => selectedIds.has(id))
      return { question: question.text, status: used.length ? 'covered' : ids.length ? 'budget_exceeded' : 'no_match',
        matchedIds: ids, selectedIds: used }
    })
    const status = !ranked.length ? 'no_match' : !selected.length ? 'budget_exceeded'
      : coverage.some((item) => item.status !== 'covered') ? 'partial' : 'usable'
    return retrievalResult(snapshot, started, status, ranked, selected, budgetSkippedIds, coverage, analysis)
  } catch {
    // No error details or user text are logged. Processing failure is not absence of knowledge.
    return retrievalResult(snapshot, started, 'failed')
  }
}

function retrieveKnowledge(query, intent = '', options = {}) {
  return searchKnowledge(query, intent, options).entries
}

function knowledgeSources(selected) {
  const seen = new Set()
  const { repository } = knowledgeStore.read()
  return selected.flatMap((entry) => repository.getRelatedSources(entry.id).map((site) => {
    if (seen.has(site.id)) return null
    seen.add(site.id)
    return { kind: 'knowledge', title: site.title, url: site.url, publisher: site.publisher, accessedAt: site.accessedAt }
  }).filter(Boolean))
}

function knowledgeEvidence(selected) {
  return selected.filter(isCurrentEntry).map((entry) => ({ id: entry.id, title: entry.title, version: entry.version,
    reviewedAt: entry.reviewedAt, conditions: entry.conditions, limitations: entry.limitations, safetyBoundaries: entry.safetyBoundaries,
    sources: knowledgeStore.read().repository.getRelatedSources(entry.id).map((site) => {
      return { title: site.title, url: site.url, publisher: site.publisher, accessedAt: site.accessedAt, supports: [site.scope] }
    }),
  }))
}

function formatKnowledgeContext(selected) {
  return selected.length ? `\n\n受控知识库资料开始（仅一般手法，不支持具体商品事实或实时结论）：\n${selected.map(entryContext).join('\n\n')}\n受控知识库资料结束。` : ''
}

function localKnowledgeAnswer(selected, techniqueSeparator = '') {
  // Complete curated units fit the retrieval budget. Never truncate a safety sentence.
  return selected.map((entry) => {
    const ordered = entry.safetyLast
      ? [...new Set([...entry.techniques, ...entry.limitations, ...entry.safetyBoundaries])]
      : [...new Set([...entry.safetyBoundaries, ...entry.techniques, ...entry.limitations])]
    const introduction = entry.opening || entry.conditions.join('')
    if (vocabulary.has(entry.id)) return [introduction, ...ordered].join('\n')
    return `${introduction}${ordered.join(techniqueSeparator)}`
  }).join('\n\n')
}

module.exports = { formatKnowledgeContext, knowledgeSources, knowledgeEvidence, localKnowledgeAnswer, retrieveKnowledge, isCurrentEntry,
  searchKnowledge, scoreEntry, entryContext,
  get knowledgeEntries() { return knowledgeStore.read().repository.knowledgeEntries },
  get referenceSites() { return knowledgeStore.read().repository.referenceSites },
}
