const { z } = require('zod')
const { factFieldSchema, officialItemUrl } = require('./product-facts-schema.cjs')
const offers = require('../../src/data/manual-offers.json')

const schemaVersion = 'knowledge-schema.v1'
const text = z.string().refine(s => s.trim().length > 0)
const list = z.array(text)
const required = list.min(1)
const date = z.union([z.iso.date(), z.iso.datetime({ offset: true })]).nullable()
const hash = z.string().regex(/^[0-9a-f]{64}$/)
const lifecycle = z.enum(['draft', 'pending', 'available', 'expired', 'withdrawn', 'archived', 'conflict'])
const verification = z.enum(['unknown', 'pending', 'recorded', 'verified', 'conflict'])
const review = z.enum(['unknown', 'pending', 'reviewed', 'conflict'])
const context = { topics: required, keywords: required, applicableConditions: required,
  excludedConditions: list, limitations: required, safetyBoundaries: list }
const base = { id: text, lifecycleStatus: lifecycle }
const document = z.strictObject({
  ...base, ...context, title: text, summary: text.nullable(), categories: list, aliases: list,
  documentType: z.enum(['tutorial', 'technique', 'general_knowledge', 'research', 'style', 'safety', 'product_usage']),
  referenceIds: required, version: text, schemaVersion: z.literal(schemaVersion), reviewStatus: review,
  reviewedAt: date, createdAt: date, updatedAt: date, contentHash: hash,
  techniques: required, opening: text.nullable(), priority: z.number().finite(), suggestedProductIds: list,
  reviewNote: text.nullable(), safetyLast: z.boolean(), retrievalRole: text.nullable(), relatedStepIds: list,
})
const chunk = z.strictObject({
  ...base, ...context, documentId: text, documentVersion: text, title: text, content: text,
  chunkType: z.enum(['introduction', 'condition', 'procedure', 'technique', 'explanation',
    'troubleshooting', 'safety', 'limitation', 'research_observation']),
  sequence: z.int().nonnegative(), relatedCategories: list, relatedStepIds: list,
  claimIds: list, evidenceIds: list, parentChunkId: text.nullable(), contentHash: hash,
  sourceLocator: z.strictObject({ field: z.enum(['opening', 'conditions', 'techniques', 'limitations', 'safetyBoundaries']),
    start: z.int().nonnegative(), count: z.int().positive() }),
})
const webUrl = z.url({ protocol: /^https?$/, hostname: z.regexes.domain }).refine(value => {
  const url = new URL(value)
  return !url.username && !url.password && !url.port && !/\.(?:local|internal)$/i.test(url.hostname)
})
const source = z.strictObject({
  ...base, title: text, url: webUrl.nullable(), publisher: text,
  sourceType: z.enum(['institution', 'academic', 'regulatory', 'commercial', 'artist',
    'editorial', 'product_record', 'flagship', 'web']),
  accessedAt: date, reviewedAt: date, publishedAt: date, scope: text, supportedTopics: list,
  verificationStatus: verification, authorizationStatus: z.enum(['unknown', 'pending', 'authorized', 'denied']),
  usageLimitations: list, version: text, locator: text.nullable(),
}).refine(s => ['product_record', 'editorial'].includes(s.sourceType) ? Boolean(s.url || s.locator) : !!s.url)
  .refine(s => !['flagship', 'product_record'].includes(s.sourceType) || !s.url || !!officialItemUrl(s.url)
    || (s.sourceType==='product_record' && s.id.endsWith(':manual') && offers[s.id.slice(0,-7)]?.url===s.url))
const claim = z.strictObject({
  ...base, documentId: text, chunkIds: required, statement: text, evidenceIds: list,
  claimType: z.enum(['technique', 'editorial', 'research_observation', 'product_fact', 'brand_claim', 'safety', 'timely']),
  conditions: required, limitations: required, reviewStatus: review, version: text,
})
const evidence = z.strictObject({
  ...base, sourceId: text, sourceVersion: text, documentId: text.nullable(), chunkIds: list,
  supportedClaimIds: list, supportedFields: z.array(factFieldSchema),
  evidenceType: z.enum(['registration', 'excerpt', 'observation', 'product_record', 'web']),
  excerpt: text.nullable(), locator: text.nullable(), supportScope: text,
  supportLevel: z.enum(['document', 'chunk', 'claim', 'field', 'unconfirmed', 'conflict']),
  verificationStatus: verification, verifiedAt: date, limitations: list,
  productId: text.nullable(), productVersion: text.nullable(), sku: text.nullable(),
  validFrom: date, validUntil: date,
}).refine(e => !e.validFrom || !e.validUntil || Date.parse(e.validFrom) <= Date.parse(e.validUntil))
  .refine(e => e.verificationStatus !== 'verified' || Boolean(e.verifiedAt && (e.excerpt || e.locator)))
  .refine(e => e.evidenceType !== 'registration' || (e.supportLevel === 'document' &&
    e.verificationStatus === 'pending' && !e.excerpt && !e.verifiedAt))
  .refine(e => e.productId !== null
    ? Boolean(e.productVersion && e.supportedFields.length && !e.documentId && !e.chunkIds.length && !e.supportedClaimIds.length
      && e.evidenceType === 'product_record' && ['field', 'unconfirmed', 'conflict'].includes(e.supportLevel))
    : e.productVersion === null && e.sku === null && !e.supportedFields.length && e.supportLevel !== 'field'
      && (e.supportLevel !== 'document' || !!e.documentId && !e.chunkIds.length && !e.supportedClaimIds.length)
      && (e.supportLevel !== 'chunk' || e.chunkIds.length > 0)
      && (e.supportLevel === 'claim') === Boolean(e.supportedClaimIds.length))
const productFact = z.strictObject({
  productId: text, name: text, brand: text.nullable(), version: text, sku: text.nullable(), field: factFieldSchema,
  value: text.nullable(), status: z.enum(['recorded', 'pending', 'unknown', 'conflict']),
  fieldState: z.enum(['missing', 'not_applicable', 'pending', 'recorded', 'conflict']),
  verifiedAt: date, limitations: list, evidenceIds: list, publicStatus: text.nullable(),
  imageAuthorizationStatus: text.nullable(), factVerificationStatus: text.nullable(),
  recommendationReady: z.boolean().nullable(), shadeRecommendationReady: z.boolean().nullable(),
  purchaseReady: z.boolean(),
}).refine(f => f.status === 'conflict' ? f.fieldState === 'conflict' && f.value === null
  : f.status === 'unknown' ? f.value === null && ['missing', 'not_applicable'].includes(f.fieldState)
    : f.status === f.fieldState && f.value !== null &&
      (f.status !== 'recorded' || Boolean(f.verifiedAt && f.evidenceIds.length)))

const retrievalQuery = z.object({
  original: z.string(), normalized: z.string(), intent: z.string(), mode: z.enum(['joint','knowledge']),
  maxChars: z.int().min(0).max(7200), maxEntries: z.int().min(0).max(8),
  excludedSubjects: list, rejectedOperations: list, productTasks: list, productIds:list, category:z.string(), contextUsed: z.boolean(),
  constraints: z.object({ budget: z.number().optional(), excludeProducts: z.boolean(), excludedBrands: list }),
  questions: z.array(z.object({ id: text, text, matchText: text, subjects:list, purpose:text, blocked:z.boolean() })),
})
const retrievalCandidate = z.object({
  candidateId:text, documentId:text, chunkId:text, contentType:text, retrievalChannels:required,
  matchedTerms:list, matchedFields:list, originalScores:z.record(text,z.object({body:z.number(),metadata:z.number(),fused:z.number()})),
  relevanceScore:z.number(), rankingReasons:z.array(z.object({qid:text,reasons:z.array(z.object({reason:text,value:z.number()}))})),
  matchedSubqueries:required, evidenceIds:list, sourceIds:required, eligibility:z.boolean(), exclusionReasons:list, indexVersion:hash,
})
const retrievalTrace = z.object({
  analysis:retrievalQuery, candidates:z.array(retrievalCandidate), skippedChunks:list,
  packed:z.record(text,text), received:z.array(z.object({consumer:text,chunkIds:list})), citations:list,
  timings:z.record(text,z.number().nonnegative()),
})
const retrieval = z.object({
  retrievalVersion: hash.optional(), analysis: retrievalQuery.optional(), trace: retrievalTrace.optional(),
  contextChars: z.int().min(0).max(7200), relatedChunkIds: list, directEvidenceIds: list,
  status: z.enum(['usable', 'partial', 'no_match', 'budget_exceeded', 'failed']),
  matchedDocumentIds: list, matchedChunkIds: list, selectedDocumentIds: list, selectedChunkIds: list,
  evidenceIds: list, supportedClaimIds: list, missing: list, budgetSkippedIds: list,
  coverage: z.array(z.object({ question: text, status: z.enum(['covered', 'budget_exceeded', 'no_match']),
    matchedIds: list, selectedIds: list })),
  ranking: z.array(z.object({ documentId: text, score: z.number().finite() })),
  indexVersion: text, schemaVersion: z.literal(schemaVersion), elapsedMs: z.number().nonnegative(),
})
const links = { claimIds: list, evidenceIds: list, productIds: list, sourceIds: list }
const groundedAnswer = z.strictObject({
  answerStatus: z.enum(['answered', 'partial', 'unavailable', 'clarification']),
  sections: z.array(z.strictObject({ text, documentIds: list, chunkIds: list, ...links })),
  ...links, limitations: list, missingInformation: list, sourceMode: text, schemaVersion: z.literal(schemaVersion),
})
// Stage 7 contract only. A citation does not automatically support any claim.
function mapAnswer({ sections, ...metadata }) {
  return groundedAnswer.parse({ ...metadata, schemaVersion, sections,
    ...Object.fromEntries(Object.keys(links).map(key => [key, [...new Set(sections.flatMap(s => s[key]))]])) })
}
const count = z.int().nonnegative()
const manifest = z.strictObject({
  schemaVersion: z.literal(schemaVersion), indexVersion: text, builderVersion: text, sourceVersions: list,
  documents: count, chunks: count, sources: count, evidence: count, claims: count,
  available: count, unavailable: count, contentHash: hash, builtAt: z.iso.datetime(),
  result: z.enum(['ready', 'degraded', 'failed']), integrity: z.strictObject({ errors: count, warnings: count, info: count }),
})

/** @typedef {z.infer<typeof document>} KnowledgeDocument */
/** @typedef {z.infer<typeof chunk>} KnowledgeChunk */
/** @typedef {z.infer<typeof source>} SourceCitation */
/** @typedef {z.infer<typeof claim>} Claim */
/** @typedef {z.infer<typeof evidence>} Evidence */
/** @typedef {z.infer<typeof productFact>} ProductFact */
/** @typedef {z.infer<typeof retrieval>} RetrievalResult */
/** @typedef {z.infer<typeof groundedAnswer>} GroundedAnswer */
/** @typedef {z.infer<typeof manifest>} IndexManifest */
module.exports = { retrievalQuery, retrievalCandidate, retrievalTrace, schemaVersion, document, chunk, source, claim, evidence, productFact, retrieval, groundedAnswer, mapAnswer, manifest }
