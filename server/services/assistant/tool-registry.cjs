const { z } = require('zod')
const { makeupPlanRequestSchema, makeupPlanSchema } = require('../../schemas.cjs')
const { factFieldSchema, factRecordSchema, assistantProductSourceSchema } = require('../../knowledge/product-facts-schema.cjs')
const knowledge = require('../../knowledge/beauty-knowledge.cjs')
const { knowledgeSources, knowledgeEvidence } = knowledge
const { retrieval } = require('../../knowledge/contracts.cjs')
// Provenance identity, not a claim that a URL proves arbitrary prose. Fact fields
// and extractive web claims still use their existing dedicated validators.
function sourceKey(source) {
  let url = source.url
  if (source.kind !== 'weather' && source.kind !== 'product') {
    const { officialItemUrl } = require('../../knowledge/product-facts-schema.cjs')
    url = officialItemUrl(url) || url
  }
  return JSON.stringify([url, source.accessedAt, source.productId || '', source.id || ''])
}
function validKnowledgeEvidence(result) {
  return (result.knowledgeEvidence || []).every((item) => {
    const entry = knowledge.knowledgeEntries.find((entry) => entry.id === item.id && entry.version === item.version)
    const { stepIds, ...evidence } = item
    return entry && require('node:util').isDeepStrictEqual(evidence, knowledgeEvidence([entry])[0])
  })
}
const text = z.string().min(1)
const source = z.object({ title: text, url: z.string().url(), publisher: z.string(), accessedAt: z.string().datetime() }).passthrough()
const localSource = source.extend({ accessedAt: z.union([z.string().date(), z.string().datetime()]) })
const knowledgeOutput = z.object({
  status: z.enum(['usable', 'partial', 'no_match', 'budget_exceeded', 'failed']),
  entries: z.array(z.object({ id: text, version: text, techniques: z.array(text), limitations: z.array(text), referenceIds: z.array(text) }).passthrough()),
  coverage: z.array(z.object({ question: text, status: z.enum(['covered', 'no_match', 'budget_exceeded']) }).passthrough()),
}).passthrough()
const definitions = {
  knowledge: { purpose: '检索受控资料并保持覆盖/预算状态', remote: false, retry: false,
    input: z.object({ query: text, intent: z.string(), maxChars: z.number().finite(), maxEntries: z.number().finite() }).passthrough(), output: knowledgeOutput },
  catalog: { purpose: '使用当前有效条件筛选真实候选', remote: false, retry: false,
    input: z.object({ conditions: z.object({ budget: z.number().finite().nonnegative().optional(), excludedBrands: z.array(text).optional() }).passthrough(), query: z.string() }),
    output: z.array(z.object({ product: z.object({ id: text }).passthrough(), evidence: z.array(text), score: z.number().finite() }).passthrough()) },
  facts: { purpose: '读取指定版本的受控产品事实', remote: false, retry: false,
    input: z.object({ productId: text, fields: z.array(factFieldSchema).min(1), selector: z.object({
      version: z.string().optional(), sku: z.string().nullable().optional(), otherVariant: z.boolean().optional(),
    }).strict() }),
    output: z.object({ productId: text, fields: z.array(factRecordSchema), sources: z.array(assistantProductSourceSchema), mismatch: z.boolean() }).passthrough() },
  search: { purpose: '取得当轮外部来源', remote: true, retry: 'provider_only', input: text, output: z.array(source.extend({ content: text })).max(10) },
  weather: { purpose: '适配已有天气查询', remote: true, retry: 'provider_only',
    input: z.object({ city: text, date: z.string().date().optional(), dayOffset: z.number().int().min(0).max(2).optional() }),
    output: z.object({ city: text, date: z.string().date(), condition: text, temperature: z.object({ min: z.number().finite(), max: z.number().finite() }),
      wind: z.object({ direction: z.string(), speed: z.number().finite().nullable() }), source: z.object({ url: z.string().url(), publisher: text, retrievedAt: z.string().datetime() }), limitations: z.array(text) }).passthrough() },
  plan: { purpose: '复用既有schema、一次修复及本地方案降级', remote: false, retry: false, input: makeupPlanRequestSchema, output: makeupPlanSchema },
  model: { purpose: '原回答生成或结构化组织，不分类或自检', remote: true, retry: 'provider_only',
    input: z.array(z.object({ role: z.enum(['system', 'user', 'assistant']), content: text })).min(1), output: z.string().trim().min(1).max(20000) },
  lesson: { purpose: '已有引导与入门建议', remote: false, retry: false, input: z.object({}), output: z.object({ answer: text, answerMode: text, sources: z.array(localSource) }).passthrough() },
}

definitions.knowledge.sources = (result) => knowledgeSources(result.entries)
definitions.knowledge.validate = (result) => (!result.schemaVersion || retrieval.safeParse(result).success)
  && result.entries.every(knowledge.isCurrentEntry)
  && (!result.schemaVersion || (result.contextChars === knowledge.formatKnowledgeContext(result.entries).length
    && require('node:util').isDeepStrictEqual(result.selectedChunkIds,
      result.entries.flatMap(require('../../knowledge/retrieval/context.cjs').chunksFor).map(c => c.id))))
definitions.facts.sources = (result) => result.sources
definitions.search.sources = (result) => result
definitions.weather.sources = (result) => [{ url: result.source.url, accessedAt: result.source.retrievedAt }]
for (const name of ['plan', 'lesson']) {
  definitions[name].validate = validKnowledgeEvidence
  definitions[name].sources = (result) => result.sources || (result.knowledgeEvidence || []).flatMap((item) => item.sources)
}

function bindProvider(scope, provider, { onSearchAttempt } = {}) {
  return { configured: Boolean(provider?.configured), modelName: provider?.modelName, searchEngineName: provider?.searchEngineName,
    chat: (messages, options = {}) => scope.run('model', definitions.model, messages,
      async (control) => {
        const result = await provider.chat(messages, { ...options, ...control, maxAttempts: options.maxAttempts || 2, includeMetadata: true })
        if (typeof result === 'string') return result // Legacy/mock providers remain supported.
        if (result?.finishReason && !['stop'].includes(result.finishReason)) {
          const { AppError } = require('../../errors.cjs')
          throw new AppError('PROVIDER_TRUNCATED', '智能回答没有完整结束，未采用该结果。', 502)
        }
        return result?.text
      }, { managedAttempts: provider?.executionControls === true, timeoutMs: options.timeoutMs || 20000 }),
    search: (query, options = {}) => scope.run('search', definitions.search, query,
      (control) => {
        const markAttempt = () => {
          ;(options.onAttempt || onSearchAttempt)?.()
        }
        if (provider?.executionControls === true) {
          return provider.search(query, {
            ...options,
            ...control,
            beforeAttempt: () => {
              control.beforeAttempt?.()
              markAttempt()
            },
          })
        }
        markAttempt()
        return provider.search(query, { ...options, ...control })
      }, { managedAttempts: provider?.executionControls === true, timeoutMs: 12000 }),
  }
}
module.exports = { definitions, bindProvider, sourceKey }
