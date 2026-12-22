const { allowedByTask } = require('../../../src/features/assistant/condition-policy.js')
const { eligible, hardAttributeGap, sensitiveConflict, applicable, ingredientExclusion, requestedForm, candidateContext } = require('../../../src/data/product-policy.js')
const { AppError } = require('../../errors.cjs')
const { brandMatches } = require('./brand-matching.cjs')

function selectRecommendations(products, conditions, query = '') {
  const skinValues = Array.isArray(conditions.skinValues) && conditions.skinValues.length
    ? conditions.skinValues
    : conditions.skin ? [conditions.skin] : []
  const categories = Array.isArray(conditions.categories) && conditions.categories.length
    ? conditions.categories
    : conditions.category ? [conditions.category] : []
  return products.filter((p) => {
    const needsSkinMatch = applicable(p,'skins')
    return allowedByTask(p,conditions) && eligible(p,'recommend') && !hardAttributeGap(query) && !sensitiveConflict(p,conditions.sensitive || skinValues.includes('敏感肌') || /敏感肌/.test(query)) && !ingredientExclusion(query) && requestedForm(p,[query,conditions.form,conditions.color].filter(Boolean).join(' '))
    && (!conditions.brands?.length || conditions.brands.includes(p.brand))
    && (!conditions.productIds?.length || conditions.productIds.includes(p.id))
    && (!categories.length || categories.includes(p.category))
    && (!needsSkinMatch || !skinValues.length || skinValues.some((skin) => p.skins?.includes(skin)))
    && (!needsSkinMatch || !conditions.sensitive || p.skins?.includes('敏感肌'))
    && !conditions.rejectedActions?.includes(p.category)
    && (!conditions.budget || Number.isFinite(p.price) && p.price <= conditions.budget)
    && !conditions.excludedBrands?.some((brand) => brandMatches(p.brand, brand))
    && !(/不(?:要|喜欢|想要)?哑光/.test(query) && p.finish === '哑光')
  })
    .map((product) => {
      const evidence = []
      const matchedSkins = skinValues.filter((skin) => product.skins?.includes(skin))
      if (applicable(product,'skins')) {
        if (conditions.skinLabel && matchedSkins.length) evidence.push(`你选择的日常感受对应适用肤质记录包含${matchedSkins.join('、')}`)
        else if (conditions.skin) evidence.push(`适用肤质记录包含${conditions.skin}`)
      }
      if (conditions.budget) evidence.push('参考价在预算内')
      if (categories.length) evidence.push(`品类为${product.category}`)
      if (/(?:持妆|脱妆|不脱妆|全天|一整天)/.test(query) && applicable(product,'wear') && Number.isFinite(product.wear)) evidence.push(`已有记录的持妆时间约${product.wear}小时`)
      if (applicable(product,'finish') && conditions.finish && conditions.finish === product.finish) evidence.push(`符合${conditions.finish}偏好`)
      if (conditions.scene && product.scenes?.includes(conditions.scene)) evidence.push(`适合${conditions.scene}场景`)
      return { product, evidence, ...candidateContext(product, evidence),
        excludedConditions:conditions.excludedBrands || [],
        unmatchedConditions:conditions.finish && applicable(product,'finish') && product.finish && product.finish!=='待核验' && conditions.finish!==product.finish ? ['妆效偏好'] : [], score: evidence.length }
    }).sort((a, b) => b.score - a.score
      || (/(?:持妆|脱妆|不脱妆|全天|一整天)/.test(query) ? (Number(b.product.wear) || 0) - (Number(a.product.wear) || 0) : 0)).slice(0, 3)
}

async function searchSources(provider, query, options = {}) {
  const configuredEngine = String(provider?.searchEngineName || options.searchEngine || 'search_std')
  const canSelectEngine = typeof provider?.searchEngineName === 'string' || Array.isArray(options.fallbackEngines)
  const engineFallbacks = Array.isArray(options.fallbackEngines) ? options.fallbackEngines
    : canSelectEngine ? ['search_pro_quark', 'search_pro', 'search_std', 'search_pro_sogou'].filter((engine) => engine !== configuredEngine).slice(0, 2) : []
  const engines = [...new Set([configuredEngine, ...engineFallbacks])]
    .filter((engine) => /^(?:search_std|search_pro|search_pro_sogou|search_pro_quark)$/.test(engine))
  const { fallbackEngines, acceptResults, searchEngine, ...searchOptions } = options
  let lastError = null
  let rejectedResults = false
  for (const engine of engines) {
    try {
      const results = await provider.search(query, { ...searchOptions, searchEngine: engine, maxAttempts: 1 })
      if (!Array.isArray(results) || !results.length) {
        lastError = new AppError('SEARCH_EMPTY', '联网检索没有返回可用来源。', 502)
        continue
      }
      const accepted = typeof acceptResults === 'function' ? acceptResults(results, engine) : results
      if (Array.isArray(accepted) && accepted.length) return accepted.slice(0, 6)
      rejectedResults = true
      lastError = new AppError('SEARCH_EMPTY', '联网检索没有返回与问题匹配的可靠来源。', 502)
    } catch (error) {
      lastError = error
      if (!['SEARCH_EMPTY', 'PROVIDER_UNAVAILABLE', 'PROVIDER_TIMEOUT', 'PROVIDER_RATE_LIMITED'].includes(error?.code)) throw error
    }
  }
  if (rejectedResults && (!lastError || lastError.code === 'SEARCH_EMPTY')) return []
  throw lastError || new AppError('SEARCH_EMPTY', '联网检索没有返回可用来源。', 502)
}

module.exports = { selectRecommendations, searchSources }
