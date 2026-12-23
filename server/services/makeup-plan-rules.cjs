// Shared by schema, deterministic selection and model/tool output validation.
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

const { moneyCents, rankCandidates } = require('../../src/features/recommendation/engine.js')
function validStepStructure(steps) {
  const ids = steps.map((step) => step.id)
  return new Set(ids).size === ids.length
    && Object.entries(PLAN_STEPS).every(([id, rule]) => rule.optional || ids.includes(id))
    && steps.every((step) => PLAN_STEPS[step.id]?.category === step.category)
}

function planConditions(profile, request={}) {
  return { productPreferences:profile.productPreferences, skin:profile.skinType, skinValues:profile.skinType==='unknown' ? profile.skinPreferences : undefined,
    sensitive:profile.sensitive, finishes:profile.finishPreferences, requiredFinishes:profile.finishMode==='preference' ? profile.requiredFinishes : profile.finishPreferences,
    excludedBrands:profile.excludedBrands,sensitivities:profile.sensitivities, itemBudget:profile.itemBudget,baseBudget:profile.baseBudget,
    budget:profile.budgetMode==='unlimited' ? undefined : profile.budgetTotal,zeroBudget:profile.budgetMode==='limited' && profile.budgetTotal===0,
    excludedFinishes:request.excludedFinishes,rejectedActions:request.rejectedActions,productsDenied:request.productsDenied,
    scene:request.scene,wearHours:request.wearHours }
}
function matchesHardConditions(product,profile,request={}) {
  return rankCandidates([product],planConditions(profile,request),'','plan').ranked.length>0
}
function budgetCents(profile) {
  return profile.budgetMode==='unlimited' ? null : profile.budgetMode==='limited' || profile.budgetTotal>0 ? moneyCents(profile.budgetTotal) : null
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
  return total !== null && (budgetCents(profile)===null || total <= budgetCents(profile))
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
        || !matchesHardConditions(product, selection.userProfile, selection.makeupRequest)) return false
    }
    for (const id of step.alternativeProductIds) {
      const replacement = plan.steps.map((item) => item === step ? { ...item, primaryProductId: id } : item)
      if (!fitsBudget(replacement, products, selection.userProfile)) return false
    }
  }
  return fitsBudget(plan.steps, products, selection.userProfile)
}

// Search uses the complete pool. Only the prompt is bounded, after finding a feasible set.
function modelCandidateSnapshot(selection) {
  const groups=Object.entries(PLAN_STEPS).filter(([,rule])=>rule.products.length).map(([id,rule])=>({id,
    candidates:selection.candidates.filter(({product})=>rule.products.includes(product.category))}))
  const chosen=require('./plan-combination.cjs').chooseCombination(groups,budgetCents(selection.userProfile))
  return groups.flatMap(group=>{
    const chosenId=chosen.ids?.[group.id]
    const main=group.candidates.find(x=>x.product.id===chosenId)
    return [main,...group.candidates.filter(x=>x!==main)].filter(Boolean).slice(0,2)
  })
}

module.exports = { PLAN_STEPS, moneyCents, validStepStructure, matchesHardConditions, primaryIds,
  totalCents, fitsBudget, validatePlanBusiness, modelCandidateSnapshot, planConditions, budgetCents }
