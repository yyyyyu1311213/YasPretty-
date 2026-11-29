import fs from 'node:fs/promises'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import knowledge from '../../server/knowledge/beauty-knowledge.cjs'
import answers from '../../server/services/assistant/knowledge-answer.cjs'
import { retrievalScenarios } from './xiaoy-retrieval-scenarios.mjs'

const records = []
for (const sample of retrievalScenarios) {
  const options = { maxChars: sample.maxChars ?? 3200 }
  const started = performance.now()
  const detailed = knowledge.searchKnowledge?.(sample.query, 'beauty_knowledge', options)
  const selected = detailed?.entries ?? knowledge.retrieveKnowledge(sample.query, 'beauty_knowledge', options)
  const retrievalMs = performance.now() - started
  let modelCalls = 0
  const answer = await answers.answerKnowledge({ query: sample.query, intent: 'beauty_knowledge',
    budget: { knowledgeChars: options.maxChars, knowledgeEntries: 6 },
    provider: { configured: true, chat: async () => { modelCalls++; return '{}' } } })
  const ids = selected.map((entry) => entry.id)
  records.push({ ...sample, selectedIds: ids, selectedCount: ids.length,
    hit: sample.expectedIds.length ? sample.expectedIds.every((id) => ids.includes(id)) : null,
    falseHit: sample.forbiddenIds.some((id) => ids.includes(id)) || (!sample.expectedIds.length && ids.length > 0),
    expectedCovered: sample.expectedIds.filter((id) => ids.includes(id)).length,
    status: detailed?.status ?? 'legacy-array', coverage: detailed?.coverage ?? null,
    answerStatus: answer.status, missing: answer.missing, retrievalMs, modelCalls })
}
const eligible = records.filter((r) => r.expectedIds.length && !r.budgetExpected)
const negative = records.filter((r) => !r.expectedIds.length || r.forbiddenIds.length)
const summary = { questions: records.length, hits: eligible.filter((r) => r.hit).length, shouldHit: eligible.length,
  falseHits: negative.filter((r) => r.falseHit).length, negativeQuestions: negative.length,
  expectedUnitsCovered: eligible.reduce((n, r) => n + r.expectedCovered, 0), expectedUnits: eligible.reduce((n, r) => n + r.expectedIds.length, 0),
  selectedUnits: records.reduce((n, r) => n + r.selectedCount, 0),
  retrievalMs: records.reduce((n, r) => n + r.retrievalMs, 0), modelCalls: records.reduce((n, r) => n + r.modelCalls, 0) }
const output = path.resolve(process.argv[2] || '.qa/xiaoy-retrieval-phase-3/after.json')
await fs.mkdir(path.dirname(output), { recursive: true })
await fs.writeFile(output, JSON.stringify({ generatedAt: new Date().toISOString(), knowledgeCount: knowledge.knowledgeEntries.length,
  inventory: knowledge.knowledgeEntries.map((e) => ({ id: e.id, chars: knowledge.entryContext(e).length + 2, version: e.version, references: e.referenceIds })), summary, records }, null, 2))
console.log(JSON.stringify({ output, summary }))
