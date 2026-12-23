const { AppError } = require('../../errors.cjs')

const { selectRecommendations } = require('../../../src/features/recommendation/engine.js')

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
