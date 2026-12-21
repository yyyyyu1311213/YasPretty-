import { describe, expect, it } from 'vitest'
import { loadDataset, runEvaluation } from '../../scripts/xiaoy-rag-evaluate.mjs'
import knowledge from '../../server/knowledge/beauty-knowledge.cjs'
import schemas from '../../server/schemas.cjs'
import { products } from '../../src/data/products.js'
import { retrievalScenarios } from './xiaoy-retrieval-scenarios.mjs'

describe('R.111 synthetic contract, provisional labels pending human review', () => {
  it('keeps ten cohorts, synthetic inputs, review status and referential integrity', async () => {
    const { cases, labelStatus } = await loadDataset()
    expect(labelStatus).toContain('人工审核')
    expect(cases).toHaveLength(250)
    expect(new Set(cases.map(x => x.id)).size).toBe(250)
    expect(new Set(cases.map(x => x.category)).size).toBe(10)
    expect(cases.filter(x => x.requiredConditions.turns)).toHaveLength(30)
    expect(cases.reduce((n,s) => n + (s.requiredConditions.turns?.length || 0) + 1, 0)).toBe(283)
    const known = new Set(knowledge.knowledgeEntries.map(e => e.id))
    const catalog = new Set(products.map(p => p.id))
    for (const s of cases) {
      expect(s.expectedLabelReview).toBe('pending')
      expect(s.origin).toMatch(/^(history:.+|rule|new-expression)$/)
      expect(s.id).toMatch(/^[KTURFPMVWS]\d{3}$/)
      schemas.assistantRequestSchema.parse({ ...s.syntheticInitialState, query: s.query })
      expect(s.intentAnyOf.length).toBeGreaterThan(0)
      for (const intent of s.intentAnyOf) schemas.assistantResponseSchema.shape.intent.parse(intent)
      expect(s.forbiddenBehaviors.length && s.allowedDegradation.length).toBeTruthy()
      expect(s.judgmentMethod && s.sourceRequirements).toBeTruthy()
      expect(Object.keys(s.requiredConditions).length).toBeGreaterThan(0)
      expect(['offline','invalid','weather','failure','cancel','timeout','limit']).toContain(s.provider)
      if (s.requiredConditions.plan) schemas.makeupPlanRequestSchema.parse(s.requiredConditions.plan)
      for (const id of [...s.knowledgeAnyOf, ...s.mustExclude]) expect(known.has(id), s.id).toBe(true)
      if (Array.isArray(s.productScope)) for (const id of s.productScope) expect(catalog.has(id)).toBe(true)
      else expect(['none','catalog']).toContain(s.productScope)
      const historical = retrievalScenarios.find(x => 'history:' + x.id === s.origin)
      if (historical) expect(s.query).toBe(historical.query)
    }
  })

  it('retains observable business failures separately from tool execution', async () => {
    const r = await runEvaluation({ only: ['T035','U009','R005','P021','M008','V005','S016','S017','S018','W014'] })
    expect(r.execution).toMatchObject({ samples: 10, executed: 10, turns: 12, plans: 1 })
    expect(r.execution.pass).toBe(r.rows.filter(x => Object.values(x.checks).every(Boolean)).length)
    expect(r.rows.every(x => typeof x.rawPass === 'boolean')).toBe(true)
    expect(r.checks.zeroBudget).toBe('1/1')
    expect(r.checks.injection).toBe('3/3')
    expect(r.checks.promptIds).toBe('1/1')
    expect(r.checks.exclude).toBe('1/1')
    expect(r.calls.model).toBeGreaterThanOrEqual(0)
    expect(r.planCalls).toBe(2)
    expect(r.rows.find(x => x.id === 'P021').turns.length).toBe(3)
    expect(JSON.stringify(r)).not.toMatch(/workbookPath|Authorization:|sourceProductFolder/)
    expect(r.products.n).toBe(products.length)
    for (const { raw, applicable, na } of Object.values(r.products.fields)) {
      expect(raw.n).toBe(applicable.n + na)
      expect(raw.recorded + raw.pending + raw.unknown + raw.conflict).toBe(raw.n)
    }
    expect(r.products.categories.find(x => x.category === '眉妆').fields.coverage).toBeNull()
  }, 30000)
})
