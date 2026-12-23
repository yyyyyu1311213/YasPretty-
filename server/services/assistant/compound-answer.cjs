const { assistantResponseSchema } = require('../../schemas.cjs')
const { buildDialogueDecision } = require('./dialogue-decision.cjs')

function requestBudget(reserveSafety = false) { return { knowledgeChars: reserveSafety ? 6200 : 7200, knowledgeEntries: reserveSafety ? 7 : 8 } }

function summarizeAnswerMode(results) {
  const modes = new Set(results.map((result) => result.answerMode))
  if (results.some((result) => result.usedWebSearch || result.answerMode === 'search'
    || result.coverage?.some((item) => ['search_failed', 'no_sources', 'sources_rejected', 'source_conflict'].includes(item.retrievalStatus)))) return 'search'
  if (modes.size === 1) return results[0]?.answerMode || 'clarification'
  if (results.some((result) => result.answerMode === 'weather' || result.sources.some((source) => source.kind === 'weather'))) return 'weather'
  if (modes.has('model')) return 'model'
  if (modes.has('knowledge')) return 'knowledge'
  if (modes.has('clarification')) return 'clarification'
  return 'local'
}

function combineAnswers(results, deferred = []) {
  const sources = [], keys = new Map(), evidence = new Map()
  const answerMode = summarizeAnswerMode(results)
  const sectionLimit = Math.floor(14000 / results.length)
  // Reject a whole oversized section; never cut a sentence or silently mark it completed.
  results = results.map((result) => result.answer.length <= sectionLimit ? result : {
    ...result,
    answer: `这一项内容较多，请单独问我这一项，我再认真展开。${(result.knowledgeEvidence || []).flatMap((entry) => entry.safetyBoundaries || []).join('')}`,
    sources: [], knowledgeEvidence: [],
    coverage: result.coverage.map((item) => ({ ...item, attribution: [], sources: [], sourceCount: 0, productIds: [], knowledgeIds: [], status: 'unavailable', missing: [...item.missing.slice(0, 23), '这一项请单独提问，我再认真展开。'] })),
  })
  const sectionRows = results.map((result) => {
    const referenceNumbers = result.sources.map((source) => {
      const key = JSON.stringify(source)
      if (!keys.has(key)) { keys.set(key, sources.length + 1); sources.push(source) }
      return keys.get(key)
    })
    for (const item of result.knowledgeEvidence || []) evidence.set(item.id, item)
    for (const part of result.coverage) {
      if (part.attribution) part.attribution = part.attribution.map(row => ({
        ...row, sourceNumbers: row.sourceNumbers.map(n => referenceNumbers[n - 1]),
      }))
    }
    const body = result.answer.replace(/\[(\d+)\]/g, (match, number) => referenceNumbers[Number(number) - 1] ? `[${referenceNumbers[Number(number) - 1]}]` : match)
    return { question: result.coverage[0].question, body }
  })
  const mergedRows = []
  for (const row of sectionRows) {
    const previous = mergedRows.at(-1)
    if (previous && previous.body === row.body) previous.question = `${previous.question}、${row.question}`
    else mergedRows.push({ ...row })
  }
  const sections = mergedRows.map((row) => row.body)
  const coverage = results.flatMap((result) => result.coverage)
  if (deferred.length) {
    const question = deferred.join('；')
    coverage.push({ question, intent: 'clarification', status: 'unavailable', knowledgeIds: [], productIds: [], missing: ['一次最多处理6个问题，剩下的请分开问。'],
      answerMode: 'clarification', usedWebSearch: false, retrievalStatus: 'not_requested', sourceCount: 0, sources: [] })
    sections.push(`还有这些问题未处理，请分开提问。${question}` )
  }
  const incomplete = coverage.filter((item) => item.status !== 'answered')
  if (incomplete.length) {
    const additions = incomplete.map((item) => {
      const missing = item.missing.filter((entry) => entry && !answerAlreadyContains(sections, entry))
      return missing.length ? `“${item.question}”：${missing.join('；')}` : ''
    }).filter(Boolean)
    if (additions.length) sections.push(`有一处我还不能确认：${additions.join('；')}`)
  }
  const answer = sections.join('\n\n')
  const attemptedWebSearch = results.some((result) => result.usedWebSearch || result.answerMode === 'search'
    || result.coverage?.some((item) => ['search_failed', 'no_sources', 'sources_rejected', 'source_conflict'].includes(item.retrievalStatus)))
  return assistantResponseSchema.parse({
    answer, intent: 'compound', answerMode,
    sources, usedWebSearch: attemptedWebSearch, model: null, coverage, knowledgeEvidence: [...evidence.values()],
    dialogueDecision: buildDialogueDecision({ query: results.map((result) => result.coverage[0]?.question).join('；'),
      intent: 'compound', answerMode, sources, evidence: {} }),
  })
}

function answerAlreadyContains(sections, text) {
  const body = sections.join('\n')
  return body.includes(text)
}

module.exports = { requestBudget, combineAnswers, summarizeAnswerMode }
