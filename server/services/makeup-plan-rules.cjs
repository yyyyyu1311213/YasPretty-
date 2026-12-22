// Shared by schema, deterministic selection and model/tool output validation.
const { eligible, applicable, sensitiveConflict } = require('../../src/data/product-policy.js')
const { brandMatches } = require('./assistant/brand-matching.cjs')
const PLAN_STEPS = Object.freeze({
  prep: { category: '妆前', products: [] },
  base: { category: '底妆', products: ['粉底液', '气垫', '素颜霜'] },
  conceal: { category: '局部遮瑕', products: ['遮瑕'] },
  set: { category: '定妆', products: ['散粉'] },
  'eyes-brows': { category: '眉眼', products: ['眼影', '眼线', '睫毛膏', '眉妆'] },
  cheeks: { category: '腮红', products: ['腮红'] },
  lips: { category: '唇妆', products: ['唇妆'] },
  contour: { category: '可选轻修容', products: [], optional: true },
})

// Parse decimal currency before adding. Invalid/unknown prices never become zero.
function moneyCents(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null
  const match = String(value).match(/^(\d+)(?:\.(\d{1,2}))?$/)
  if (!match) return null
  const cents = BigInt(match[1]) * 100n + BigInt((match[2] || '').padEnd(2, '0'))
  return cents <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(cents) : null
}

function validStepStructure(steps) {
  const ids = steps.map((step) => step.id)
  return new Set(ids).size === ids.length
    && Object.entries(PLAN_STEPS).every(([id, rule]) => rule.optional || ids.includes(id))
    && steps.every((step) => PLAN_STEPS[step.id]?.category === step.category)
}

function matchesHardConditions(product, profile) {
  const price = moneyCents(product.price)
  return !profile.sensitivities?.length && !sensitiveConflict(product,profile.skinType==='敏感肌') && eligible(product,'plan') && price !== null
    && (!applicable(product,'skins') || profile.skinType === 'unknown' || product.skins.includes(profile.skinType))
    && (!profile.budgetTotal || price <= moneyCents(profile.budgetTotal))
    && (!applicable(product,'finish') || !profile.finishPreferences.length || profile.finishPreferences.includes(product.finish))
    && !profile.excludedBrands.some((brand) => brandMatches(product.brand, brand))
}

const primaryIds = (steps) => [...new Set(steps.map((step) => step.primaryProductId).filter(Boolean))]
function totalCents(steps, products) {
  let total = 0
  for (const id of primaryIds(steps)) {
    const cents = moneyCents(products.find((product) => product.id === id)?.price)
    if (cents === null || !Number.isSafeInteger(total + cents)) return null
    total += cents
  }
  return total
}
function fitsBudget(steps, products, profile) {
  const total = totalCents(steps, products)
  return total !== null && (!profile.budgetTotal || total <= moneyCents(profile.budgetTotal))
}

function validatePlanBusiness(plan, selection, products, allowedCandidates = selection.candidates) {
  if (!validStepStructure(plan.steps)) return false
  const expected = primaryIds(plan.steps)
  if (expected.length !== plan.recommendedProductIds.length
    || expected.some((id, index) => plan.recommendedProductIds[index] !== id)) return false
  const allowed = new Set(allowedCandidates.map(({ product }) => product.id))
  const referenced = new Set(plan.steps.flatMap((step) => [step.primaryProductId, ...step.alternativeProductIds]).filter(Boolean))
  if (plan.candidateEvidence && (plan.candidateEvidence.length !== referenced.size
    || new Set(plan.candidateEvidence.map((item) => item.productId)).size !== referenced.size
    || plan.candidateEvidence.some((item) => !referenced.has(item.productId)))) return false
  for (const step of plan.steps) {
    const ids = [step.primaryProductId, ...step.alternativeProductIds].filter(Boolean)
    if ((!step.primaryProductId && step.alternativeProductIds.length) || new Set(ids).size !== ids.length) return false
    for (const id of ids) {
      const product = products.find((item) => item.id === id)
      if (!product || !allowed.has(id) || !PLAN_STEPS[step.id].products.includes(product.category)
        || !matchesHardConditions(product, selection.userProfile)) return false
    }
    for (const id of step.alternativeProductIds) {
      const replacement = plan.steps.map((item) => item === step ? { ...item, primaryProductId: id } : item)
      if (!fitsBudget(replacement, products, selection.userProfile)) return false
    }
  }
  return fitsBudget(plan.steps, products, selection.userProfile)
}

// Two slots for each supported product-bearing step, at most twelve products.
function modelCandidateSnapshot(selection) {
  return Object.values(PLAN_STEPS).flatMap((rule) => selection.candidates
    .filter(({ product }) => rule.products.includes(product.category)).slice(0, 2))
}

module.exports = { PLAN_STEPS, moneyCents, validStepStructure, matchesHardConditions, primaryIds,
  totalCents, fitsBudget, validatePlanBusiness, modelCandidateSnapshot }
