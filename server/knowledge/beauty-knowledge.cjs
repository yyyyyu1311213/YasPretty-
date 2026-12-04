const { referenceSites } = require('./reference-sites.cjs')
const entries = require('./beauty-entries.cjs')
const { topicsForIntent, normalizeKnowledgeText, matchesQuestion } = require('./knowledge-topics.cjs')
const { aliasVersion, matchingAliases } = require('./knowledge-aliases.cjs')
const { analyzeKnowledgeQuery, permitsEntry } = require('./knowledge-query.cjs')
const referenceById = new Map(referenceSites.map((site) => [site.id, site]))
const knowledgeEntries = Object.freeze(entries)

function grams(value) {
  const text = normalizeKnowledgeText(value).replace(/[^\p{L}\p{N}]/gu, '')
  return new Set(Array.from({ length: Math.max(0, text.length - 1) }, (_, i) => text.slice(i, i + 2)))
}
const documents = new Map(entries.map((entry) => [entry.id, grams([entry.title, ...entry.keywords].join(' '))]))
const frequency = new Map()
for (const tokens of documents.values()) for (const token of tokens) frequency.set(token, (frequency.get(token) || 0) + 1)

function lexicalScore(entry, query, intent) {
  const text = normalizeKnowledgeText(query)
  const exact = entry.keywords.filter((word) => normalizeKnowledgeText(word).length >= 4 && text.includes(normalizeKnowledgeText(word))).length
  const title = text.includes(normalizeKnowledgeText(entry.title))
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
  const analysis = analyzeKnowledgeQuery(query)
  return Math.max(0, ...analysis.questions.filter((question) => permitsEntry(entry, question, analysis))
    .map((question) => lexicalScore(entry, question.matchText, intent)))
}

function entryContext(entry) {
  return `[${entry.id}] ${entry.title}\n适用条件：${entry.conditions.join('；')}\n一般手法：${entry.techniques.join('')}\n限制：${entry.limitations.join('')}\n必要安全边界：${entry.safetyBoundaries.join('')}\n版本：${entry.version}；内容复核：${entry.reviewedAt}\n来源支持范围：${entry.referenceIds.map((id) => {
    const site = referenceById.get(id)
    return `${site.publisher}｜${site.url}｜访问日期 ${site.reviewedAt}｜${site.scope}`
  }).join('；')}`
}

function searchKnowledge(query, intent = '', options = {}) {
  const started = performance.now()
  try {
    const { maxChars = 3200, maxEntries = 6, taskState } = options
    if (!Number.isFinite(maxChars) || !Number.isFinite(maxEntries)) throw new TypeError('Invalid knowledge budget')
    const analysis = analyzeKnowledgeQuery(query, { taskState })
    const rankedQuestions = analysis.questions.map((question) => ({ question,
      ranked: entries.map((entry) => ({ entry, score: permitsEntry(entry, question, analysis) ? lexicalScore(entry, question.matchText, intent) : 0 }))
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
    return { status, entries: selected, matchedIds: ranked.map(({ entry }) => entry.id), budgetSkippedIds, coverage,
      aliasVersion, analysis, elapsedMs: performance.now() - started }
  } catch {
    // No error details or user text are logged. Processing failure is not absence of knowledge.
    return { status: 'failed', entries: [], matchedIds: [], budgetSkippedIds: [], coverage: [], aliasVersion, elapsedMs: performance.now() - started }
  }
}

function retrieveKnowledge(query, intent = '', options = {}) {
  return searchKnowledge(query, intent, options).entries
}

function knowledgeSources(selected) {
  const seen = new Set()
  return selected.flatMap((entry) => entry.referenceIds.map((id) => {
    const site = referenceById.get(id)
    if (!site || seen.has(id)) return null
    seen.add(id)
    return { kind: 'knowledge', title: site.title, url: site.url, publisher: site.publisher, accessedAt: site.reviewedAt }
  }).filter(Boolean))
}

function knowledgeEvidence(selected) {
  return selected.map((entry) => ({ id: entry.id, title: entry.title, version: entry.version,
    reviewedAt: entry.reviewedAt, conditions: entry.conditions, limitations: entry.limitations, safetyBoundaries: entry.safetyBoundaries,
    sources: entry.referenceIds.map((id) => {
      const site = referenceById.get(id)
      return { title: site.title, url: site.url, publisher: site.publisher, accessedAt: site.reviewedAt, supports: [site.scope] }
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
    return `${introduction}${ordered.join(techniqueSeparator)}`
  }).join('\n\n')
}

module.exports = { formatKnowledgeContext, knowledgeEntries, knowledgeSources, knowledgeEvidence, localKnowledgeAnswer, retrieveKnowledge, searchKnowledge, referenceSites, scoreEntry, entryContext }
