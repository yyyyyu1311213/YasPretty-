import { describe, expect, it, vi } from 'vitest'
import rules from './makeup-plan-rules.cjs'
import plans from './makeup-plan-service.cjs'
import schemas from '../schemas.cjs'
import parameters from './assistant/parameters.cjs'
import assistant from './assistant-service.cjs'

const product = (id, category, price = 10, extra = {}) => ({ id, category, price, brand: '合成品牌', name: `合成${id}`,
  skins: ['油皮'], finish: '自然光泽', scenes: ['通勤'], wear: 8, shades: [], cautions: [], recommendationReady: true, ...extra })
const catalog = ['粉底液', '遮瑕', '散粉', '眉妆', '腮红', '唇妆'].map((category, i) => product(`p${i}`, category))
const select = (products = catalog, budgetTotal = 0, extra = {}) => plans.selectCandidates({ budgetTotal, ...extra }, {}, products)
const local = (products = catalog, budgetTotal = 0, extra = {}) => plans.buildLocalPlan(select(products, budgetTotal, extra))
const draftOf = (plan) => Object.fromEntries(['title', 'summary', 'externalContextSummary', 'steps', 'recommendedProductIds', 'confidence', 'limitations'].map((key) => [key, structuredClone(plan[key])]))
const allIds = (plan) => plan.steps.flatMap((step) => [step.primaryProductId, ...step.alternativeProductIds]).filter(Boolean)
const valid = (plan, selection, products = catalog) => rules.validatePlanBusiness(plan, selection, products)

describe('whole-plan currency and shared business validation', () => {
  it.each([[0.1, 10], [0.2, 20], [12.34, 1234], [200, 20000], [null, null], [1.001, null], [-1, null], [NaN, null]])('parses %s as exact cents %s', (value, expected) => {
    expect(rules.moneyCents(value)).toBe(expected)
  })
  it.each([[60, 6000], [60.01, 6000], [59.99, 5000], [0, 6000], [1, 0]])('selects a complete sequence within total budget %s', (budget, expected) => {
    const selection = select(catalog, budget), plan = plans.buildLocalPlan(selection)
    expect(rules.totalCents(plan.steps, catalog)).toBe(expected)
    expect(plan.steps.map((step) => step.id)).toEqual(Object.keys(rules.PLAN_STEPS).filter((id) => id !== 'contour'))
    expect(valid(plan, selection)).toBe(true)
    expect(plan.recommendedProductIds).toEqual(rules.primaryIds(plan.steps))
    expect(plan.candidateEvidence.map((item) => item.productId).sort()).toEqual([...new Set(allIds(plan))].sort())
    for (const step of plan.steps.filter((step) => step.id !== 'prep' && !step.primaryProductId)) expect(step.reasons.join('')).toMatch(/预算|资料/)
    expect(plan.limitations.join('')).toContain('不代表实时成交价')
  })
  it('adds decimals without floating point error and rejects an over-budget model combination', () => {
    const products = [product('a', '粉底液', 0.1), product('b', '遮瑕', 0.2)]
    const selection = select(products, 0.3), plan = plans.buildLocalPlan(selection)
    expect(rules.totalCents(plan.steps, products)).toBe(30)
    expect(valid(plan, selection, products)).toBe(true)
    expect(plans.validateModelDraft(draftOf(plan), select(products, 0.29), products)).toBeNull()
    expect(schemas.userProfileSchema.safeParse({ budgetTotal: 0.301 }).success).toBe(false)
  })
  it('deduplicates primary IDs, ignores alternatives in the main sum, and checks each replacement', () => {
    const products = [...catalog, product('alt', '粉底液', 10.01)]
    const selection = select(products, 60), plan = plans.buildLocalPlan(selection)
    expect(rules.totalCents([{ primaryProductId: 'p0' }, { primaryProductId: 'p0', alternativeProductIds: ['alt'] }], products)).toBe(1000)
    plan.steps.find((step) => step.id === 'base').alternativeProductIds = ['alt']
    const draft = draftOf(plan)
    expect(rules.totalCents(draft.steps, products)).toBe(6000)
    expect(plans.validateModelDraft(draft, selection, products)).toBeNull()
    expect(plans.validateModelDraft(draft, select(products, 60.01), products)).not.toBeNull()
    expect(rules.totalCents([{ primaryProductId: 'unknown' }], products)).toBeNull()
  })
  it.each(['missing', 'duplicate', 'unknown', 'wrong category', 'wrong product category', 'missing recommendation', 'extra recommendation', 'alternative without primary', 'same main and alternative'])('rejects %s', (problem) => {
    const selection = select(), draft = draftOf(local())
    const base = draft.steps.find((step) => step.id === 'base')
    if (problem === 'missing') draft.steps.pop()
    if (problem === 'duplicate') draft.steps[6] = structuredClone(base)
    if (problem === 'unknown') draft.steps[6].id = 'invented'
    if (problem === 'wrong category') base.category = '唇妆'
    if (problem === 'wrong product category') base.primaryProductId = 'p5'
    if (problem === 'missing recommendation') draft.recommendedProductIds.pop()
    if (problem === 'extra recommendation') draft.recommendedProductIds.push('p0')
    if (problem === 'alternative without primary') { base.primaryProductId = null; base.alternativeProductIds = ['p0'] }
    if (problem === 'same main and alternative') base.alternativeProductIds = ['p0']
    expect(plans.validateModelDraft(draft, selection, catalog)).toBeNull()
  })
  it('accepts seven legal steps and the supported optional handwork contour', () => {
    const selection = select(), draft = draftOf(local())
    expect(plans.validateModelDraft(draft, selection, catalog)).not.toBeNull()
    draft.steps.push({ ...structuredClone(draft.steps[0]), id: 'contour', category: '可选轻修容' })
    expect(plans.validateModelDraft(draft, selection, catalog)).not.toBeNull()
    draft.steps[7].primaryProductId = 'p0'
    expect(plans.validateModelDraft(draft, selection, catalog)).toBeNull()
    const repeated = Array.from({ length: 5 }, () => structuredClone(draft.steps[1]))
    expect(schemas.makeupPlanSchema.shape.steps.safeParse(repeated).success).toBe(false)
  })
  it.each(['眼影', '眼线', '睫毛膏', '眉妆'])('selects %s for eyes-brows and rejects it in base', (category) => {
    const products = [product('eye', category)], selection = select(products), plan = plans.buildLocalPlan(selection)
    expect(plan.steps.find((step) => step.id === 'eyes-brows').primaryProductId).toBe('eye')
    const draft = draftOf(plan)
    draft.steps.find((step) => step.id === 'base').primaryProductId = 'eye'
    expect(plans.validateModelDraft(draft, selection, products)).toBeNull()
  })
  it('retains excluded-brand, skin, finish and readiness hard conditions in both paths', () => {
    const products = [...catalog, product('excluded', '眉妆', 1, { brand: '禁用品牌' }), product('dry', '粉底液', 1, { skins: ['干皮'] }),
      product('finish', '粉底液', 1, { finish: '哑光' }), product('pending', '眉妆', 1, { recommendationReady: false }), product('unknown-price', '眉妆', null)]
    const selection = select(products, 0, { skinType: '油皮', finishPreferences: ['自然光泽'], excludedBrands: ['禁用品牌'] })
    const plan = plans.buildLocalPlan(selection)
    expect(selection.candidates.map(({ product }) => product.id)).toEqual(expect.arrayContaining(catalog.map((product) => product.id)))
    for (const id of ['excluded', 'dry', 'finish', 'pending', 'unknown-price']) {
      expect(allIds(plan)).not.toContain(id)
      const draft = draftOf(plan); draft.steps.find((step) => step.id === 'eyes-brows').primaryProductId = id
      draft.recommendedProductIds = rules.primaryIds(draft.steps)
      expect(plans.validateModelDraft(draft, selection, products)).toBeNull()
    }
  })
  it('rejects unrelated or omitted evidence on a complete local/tool plan', () => {
    const selection = select(), plan = local()
    plan.candidateEvidence.pop()
    expect(valid(plan, selection)).toBe(false)
  })
})

describe('request-scoped model candidates and honest fallback', () => {
  const products = [...Array.from({ length: 15 }, (_, i) => product(`base${i}`, '粉底液')), ...catalog.slice(1)]
  it('reserves bounded candidates by step and rejects catalog IDs absent from the actual prompt', () => {
    const selection = select(products), draft = draftOf(local(products))
    expect(selection.modelCandidates.length).toBeLessThanOrEqual(12)
    expect(new Set(selection.modelCandidates.map(({ product }) => product.category))).toEqual(new Set(catalog.map((product) => product.category)))
    draft.steps.find((step) => step.id === 'base').primaryProductId = 'base14'
    draft.recommendedProductIds = rules.primaryIds(draft.steps)
    expect(valid(draft, selection, products)).toBe(true)
    expect(plans.buildPlanPrompt(selection)).not.toContain('base14')
    expect(plans.validateModelDraft(draft, selection, products)).toBeNull()
  })
  it('uses exactly the same candidate snapshot for repair and then a validated local fallback', async () => {
    const invalid = draftOf(local(products)); invalid.steps.find((step) => step.id === 'base').primaryProductId = 'base14'
    invalid.recommendedProductIds = rules.primaryIds(invalid.steps)
    const provider = { configured: true, chat: vi.fn(async () => JSON.stringify(invalid)) }
    const result = await plans.createMakeupPlanService({ products, zhipuProvider: provider }).create({ userProfile: { budgetTotal: 20 } })
    expect(provider.chat).toHaveBeenCalledTimes(2)
    const [first, repair] = provider.chat.mock.calls.map(([messages]) => messages[0].content)
    expect(repair.startsWith(first)).toBe(true)
    expect(first).not.toContain('base14')
    expect(result.sourceMode).toBe('local')
    expect(valid(result, select(products, 20), products)).toBe(true)
  })
  it('accepts a legal simulated provider result and rejects its over-budget version on both attempts', async () => {
    const draft = draftOf(local()), provider = { configured: true, chat: vi.fn(async () => JSON.stringify(draft)) }
    const api = plans.createMakeupPlanService({ products: catalog, zhipuProvider: provider })
    expect((await api.create({ userProfile: { budgetTotal: 60 } })).sourceMode).toBe('model')
    provider.chat.mockClear()
    const result = await api.create({ userProfile: { budgetTotal: 50 } })
    expect(result.sourceMode).toBe('local')
    expect(provider.chat).toHaveBeenCalledTimes(2)
    expect(rules.totalCents(result.steps, catalog)).toBeLessThanOrEqual(5000)
  })
  it.each(['missing key', 'provider error'])('returns a validated useful local plan for %s', async (kind) => {
    const provider = { configured: kind !== 'missing key', chat: vi.fn(async () => { throw Error('synthetic failure') }) }
    const result = await plans.createMakeupPlanService({ products: catalog, zhipuProvider: provider }).create({ userProfile: { budgetTotal: 1 } })
    expect(result.sourceMode).toBe('local'); expect(valid(result, select(catalog, 1))).toBe(true)
    expect(result.steps).toHaveLength(7); expect(result.recommendedProductIds).toEqual([])
    if (kind === 'missing key') expect(provider.chat).not.toHaveBeenCalled()
    else expect(result.limitations.join('')).toContain('暂时不可用')
  })
  it('maps chat decimal total budget to the same workbench profile and plan service', async () => {
    const query = '油皮，整套预算20.01元，帮我生成完整妆容方案'
    const params = await parameters.extractParameters(query, {}, catalog)
    const input = parameters.planInput(query, { ...params.profile, ...params.recommendation }, params.recommendation)
    expect(input.userProfile.budgetTotal).toBe(20.01)
    const create = vi.fn(async (value) => plans.buildLocalPlan(plans.selectCandidates(value.userProfile, value.makeupRequest, catalog)))
    const api = assistant.createAssistantService({ products: catalog, zhipuProvider: { configured: false }, makeupPlanService: { create } })
    const result = await api.answer({ query })
    expect(result.intent).toBe('makeup_plan')
    expect(create.mock.calls[0][0].userProfile.budgetTotal).toBe(20.01)
    expect(result.answer).toContain('20.01')
  })
})
