const { moneyCents, validStepStructure, PLAN_STEPS } = require('./services/makeup-plan-rules.cjs')
const { z } = require('zod')
const profileSchema = z.object({
  skin: z.string().trim().max(20).optional(),
  finish: z.string().trim().max(20).optional(),
  scene: z.string().trim().max(30).optional(),
  budget: z.number().finite().min(0).max(100000).optional(),
  category: z.string().trim().max(30).optional(),
  coverage: z.string().trim().max(20).optional(),
  tone: z.string().trim().max(20).optional(),
  city: z.string().trim().max(40).optional(),
}).strict()

const guidedQuestionSchema = z.object({
  flowId: z.string().trim().min(1).max(80),
  step: z.number().int().min(1).max(5),
  route: z.enum(['men', 'women', 'general', 'skin', 'plan']).nullable(),
  selections: z.array(z.string().trim().min(1).max(80)).max(4),
  initialQuery: z.string().trim().max(1000).optional(),
  updates: z.array(z.string().trim().min(1).max(1000)).max(4).optional(),
  options: z.array(z.object({
    label: z.string().trim().min(1).max(80),
    value: z.string().trim().min(1).max(80),
  }).strict()).min(2).max(6),
}).strict()

const beginnerContextSchema = z.object({
  version: z.literal(1),
  initialQuery: z.string().trim().min(1).max(1000),
  route: z.enum(['men', 'women', 'general', 'skin', 'plan']),
  goal: z.enum(['goal-base', 'goal-brow', 'goal-eye-lip', 'goal-daily']),
  time: z.enum(['time-five', 'time-ten', 'time-learn']).nullable(),
  updates: z.array(z.string().trim().min(1).max(1000)).max(4),
  conditions: profileSchema.omit({ city: true }).extend({ excludedBrands: z.array(z.string().trim().min(1).max(120)).max(120).optional() }).optional(),
  lastStep: z.enum(['base', 'brow', 'eye-lip', 'daily', 'color', 'finish', 'done']),
}).strict()

const conversationMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(4000),
  productIds: z.array(z.string().trim().min(1).max(120)).max(3).optional(),
  question: guidedQuestionSchema.optional(),
  beginnerContext: beginnerContextSchema.optional(),
  focusProducts: z.array(z.string().trim().min(1).max(120)).max(3).optional(),
}).strict()

const VISUAL_CODES = {
  brow: ['straight', 'curved', 'rising', 'unknown', 'occluded'],
  eyes: ['round', 'almond', 'elongated', 'elongatedUp', 'unknown', 'occluded'],
  eyeSpacing: ['narrow', 'wide', 'unknown', 'occluded'],
  nose: ['narrow', 'wide', 'unknown', 'occluded'],
  lips: ['upperFull', 'balanced', 'lowerFull', 'unknown', 'occluded'],
  contour: ['round', 'square', 'oval', 'long', 'unknown'],
}
const visualFeatureSchema = (codes) => z.object({
  code: z.enum(codes),
  label: z.string().trim().min(1).max(80),
  source: z.enum(['geometry', 'user', 'unknown']),
  status: z.string().trim().max(40).default(''),
  reason: z.string().trim().max(320).optional(),
  reference: z.string().trim().max(320).optional(),
  ruleVersion: z.string().trim().min(1).max(60),
}).strict()

const visualAnalysisSchema = z.object({
  confidence:z.literal('uncalibrated').optional(),
  processingLocation:z.enum(['browser','yaspretty-server']).optional(),
  qualityIssues:z.array(z.enum(['照片整体偏暗','照片整体偏亮','照片可能模糊','请正对镜头','光线不足','画质无法确认'])).max(8).optional(),
  schemaVersion: z.literal('visual-analysis.v1'),
  ruleVersion: z.string().trim().min(1).max(60),
  source: z.enum(['browser-local-face-analysis', 'yaspretty-server-face-analysis']),
  features: z.object({
    brow: visualFeatureSchema(VISUAL_CODES.brow).optional(), eyes: visualFeatureSchema(VISUAL_CODES.eyes).optional(),
    eyeSpacing: visualFeatureSchema(VISUAL_CODES.eyeSpacing).optional(), nose: visualFeatureSchema(VISUAL_CODES.nose).optional(),
    lips: visualFeatureSchema(VISUAL_CODES.lips).optional(), contour: visualFeatureSchema(VISUAL_CODES.contour).optional(),
  }).strict().default({}),
  corrections: z.object(Object.fromEntries(Object.entries(VISUAL_CODES)
    .map(([id, codes]) => [id, z.enum(codes).optional()]))).strict().default({}),
  limitations: z.array(z.string().trim().min(1).max(240)).max(6).default([]),
}).strict()

const taskConditionMetaSchema = z.object({
  source: z.enum(['explicit', 'profile', 'inferred']),
  scope: z.enum(['task', 'profile']),
  modifiedRevision: z.number().int().min(0),
}).strict()
const taskContinuationSchema = z.object({ question: guidedQuestionSchema.optional(), beginnerContext: beginnerContextSchema.optional() }).strict().nullable().optional()
const dialogueSchema = z.object({
  role:z.string().max(10), topic:z.string().max(24), displayed:z.array(z.string().max(120)).max(3),
  city:z.string().max(40), day:z.enum(['','今天','明天','后天']), planSteps:z.array(z.string().max(30)).max(12),
  aside:z.boolean(), attempts:z.number().int().min(0).max(2),
}).strict().optional()
const suspendedTaskSchema = z.object({
  dialogue: dialogueSchema,
  schemaVersion: z.literal(1), taskId: z.string().trim().min(1).max(80), revision: z.number().int().min(0),
  status: z.enum(['active', 'awaiting_input', 'paused', 'completed']), subject: z.enum(['self', 'other', 'unknown']),
  goal: z.object({ intent: z.string().max(40), category: z.string().max(40) }).strict(),
  conditions: z.record(z.string(), z.union([z.string().max(240), z.number().finite(), z.boolean(), z.array(z.string().max(240)).max(12)])).default({}),
  conditionMeta: z.record(z.string(), taskConditionMetaSchema).default({}), focusProducts: z.array(z.string().max(120)).max(3),
  continuation: taskContinuationSchema,
  pending: z.object({ kind: z.string().max(40), prompt: z.string().max(200), awaiting: z.boolean() }).nullable(),
  progress: z.object({ flow: z.string().max(50), step: z.number().int().min(0).max(12), completed: z.array(z.string().max(50)).max(8) }).strict(),
}).strict()
const taskStateSchema = suspendedTaskSchema.extend({
  suspended: suspendedTaskSchema.nullable(),
}).strict()

const planContextSchema = z.object({
  sessionId:z.string().min(8).max(120), subject:z.enum(['self','other']).default('self'), taskId:z.string().max(120).default('workbench'),
}).strict()
const planReferenceSchema = planContextSchema.extend({id:z.string().min(1).max(120),version:z.number().int().positive()}).strict()
const productPreferencesSchema = z.array(z.object({
  productId: z.string().regex(/^[a-zA-Z0-9_-]{1,120}$/), preference: z.enum(['prefer', 'less']),
}).strict()).max(20)
const assistantRequestSchema = z.object({
  useSiteRules: z.literal(true).optional(),
  productPreferences: productPreferencesSchema.optional(),
  planContext:planContextSchema.optional(), currentPlan:planReferenceSchema.optional(),
  lockedPlanSteps:z.array(z.enum(Object.keys(PLAN_STEPS))).max(8).optional(),
  query: z.string().trim().min(1).max(2000),
  messages: z.array(conversationMessageSchema).max(12).default([]),
  profile: profileSchema.default({}),
  taskState: taskStateSchema.optional(),
  visualAnalysis: visualAnalysisSchema.optional(),
}).strict()

const sourceSchema = z.object({
  kind: z.enum(['web', 'knowledge', 'weather']).default('web'),
  title: z.string().trim().min(1).max(300),
  url: z.string().url().max(2000),
  publisher: z.string().trim().max(200).default(''),
  accessedAt: z.string().datetime(),
  detail: z.strictObject({
    sourceId:z.string().length(64), sourceVersion:z.string().length(64),
    publishedAt:z.string().max(40).nullable(), eventAt:z.string().max(40).nullable(),
    type:z.string().max(36), identity:z.enum(['domain_and_publisher','registered','unconfirmed']),
    scope:z.string().max(40), noticeKind:z.string().max(40).nullable(), cached:z.boolean(),
    excerpt:z.string().min(1).max(650), expiresAt:z.iso.datetime(),
  }).optional(),
}).strict()

const dialogueDecisionSourceSchema = z.object({
  kind: z.enum(['user', 'catalog', 'knowledge', 'web']),
  title: z.string().trim().min(1).max(300),
  url: z.string().url().max(2000).nullable(),
  publisher: z.string().trim().max(200).default(''),
  accessedAt: z.string().datetime().nullable(),
  supports: z.array(z.string().trim().min(1).max(160)).max(12).default([]),
}).strict()

const dialogueDecisionSchema = z.object({
  schemaVersion: z.literal('xiaoy-dialogue-v2'),
  issueId: z.literal('YAS-2026-0065'),
  flowVersion: z.literal('answer-first-v1'),
  decisionMode: z.enum(['answer', 'answer_with_assumption', 'ask_one', 'followup_offer', 'safety', 'clarification']),
  intent: z.enum(['catalog_recommendation', 'product_comparison', 'product_fact', 'beauty_knowledge', 'makeup_plan', 'plan_adjustment', 'external_question', 'external_research', 'greeting_help', 'unsupported_sensitive', 'off_topic', 'clarification']),
  confidence: z.number().finite().min(0).max(1),
  missingFields: z.array(z.string().trim().min(1).max(160)).max(8),
  assumptions: z.array(z.string().trim().min(1).max(240)).max(8),
  routePreference: z.enum(['natural_refinement', 'daily_makeup', 'neutral_makeup', 'unspecified']),
  interruptedFlow: z.boolean(),
  reason: z.string().trim().max(500),
  sources: z.array(dialogueDecisionSourceSchema).max(16),
  createdAt: z.string().datetime(),
  timezone: z.literal('Asia/Shanghai'),
  followupOffer: z.string().trim().max(300).optional(),
}).strict()

const productSourceSchema = z.object({
  title: z.string().trim().min(1).max(300),
  url: z.string().url().max(2000).nullable(),
  publisher: z.string().trim().max(200).default(''),
  accessedAt: z.string().date(),
  supports: z.array(z.string().trim().min(1).max(160)).max(12).default([]),
}).strict()

const productRecordSchema = z.object({
  id: z.string().trim().min(1).max(120),
  brand: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(240),
  category: z.string().trim().min(1).max(30),
  price: z.number().finite().nonnegative().nullable(),
  priceCurrency: z.string().trim().length(3),
  priceVerifiedAt: z.string().date().nullable(),
  informationSources: z.array(productSourceSchema).max(8),
  imageSource: z.object({
    url: z.string().url().nullable(),
    sourcePageUrl: z.string().url().max(2000).nullable(),
    rightsholder: z.string().trim().min(1).max(200),
    authorizationStatus: z.enum(['pending', 'verified', 'rejected']),
    acquiredAt: z.string().date(),
    sourcePriority: z.enum(['brand_official', 'retailer', 'media', 'project_owner_provided']),
    publicUseDecision: z.enum(['public_with_source_notice', 'owner_display_pending_source', 'internal_review_pending_source']),
    note: z.string().trim().min(1).max(300),
  }).strict(),
  imageAuthorizationStatus: z.enum(['pending', 'verified', 'rejected']),
  verificationStatus: z.enum(['pending', 'verified', 'rejected', 'not_applicable']),
  factVerificationStatus: z.enum(['pending', 'verified', 'rejected', 'not_applicable']),
  publicStatus: z.string().trim().min(1).max(80),
  recommendationReady: z.boolean(),
}).passthrough()

const knowledgeEvidenceSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().min(1).max(160),
  version: z.string().min(1).max(40),
  reviewedAt: z.string().date(),
  conditions: z.array(z.string().min(1).max(300)).max(4),
  limitations: z.array(z.string().min(1).max(500)).max(8),
  safetyBoundaries: z.array(z.string().min(1).max(500)).max(4).optional(),
  sources: z.array(sourceSchema.omit({ kind: true }).extend({ supports: z.array(z.string().min(1).max(300)).max(8) })).max(4),
  stepIds: z.array(z.string().min(1).max(50)).max(8).optional(),
}).strict()

const assistantCoverageSchema = z.object({
  attribution: z.array(z.object({
    kind: z.enum(['technique', 'boundary', 'research', 'product', 'web', 'weather', 'condition', 'visual', 'selection', 'template']),
    status: z.enum(['supported', 'passage', 'editorial', 'pending', 'recorded', 'historical', 'excerpt', 'self_reported', 'context', 'rule']),
    label: z.string().min(1).max(240),
    sourceNumbers: z.array(z.int().positive().max(48)).max(48),
  }).strict()).max(160).optional(),
  question: z.string().min(1).max(2000),
  intent: z.string().min(1).max(40),
  status: z.enum(['answered', 'partial', 'unavailable', 'clarification']),
  knowledgeIds: z.array(z.string().min(1).max(100)).max(8),
  productIds: z.array(z.string().min(1).max(120)).max(6),
  missing: z.array(z.string().min(1).max(300)).max(24),
  // Compound requests keep the execution truth for each sub-question so the
  // top-level answer cannot hide a web/model/fallback branch as "local".
  answerMode: z.enum(['model', 'knowledge', 'search', 'weather', 'clarification', 'local']).optional(),
  usedWebSearch: z.boolean().optional(),
  retrievalStatus: z.enum(['not_requested', 'not_configured', 'searched', 'source_verified', 'source_excerpt_fallback',
    'no_sources', 'sources_rejected', 'search_failed', 'source_conflict', 'budget_exceeded']).optional(),
  sourceCount: z.number().int().min(0).max(48).optional(),
  sources: z.array(z.union([sourceSchema, require('./knowledge/product-facts-schema.cjs').assistantProductSourceSchema])).max(48).optional(),
}).strict()

const traceIdSchema = z.string().regex(/^trace-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
const assistantErrorResponseSchema = z.object({
  ok: z.literal(false),
  error: z.object({
    code: z.string().min(1), message: z.string().min(1), requestId: z.string().min(1).max(120),
    traceId: traceIdSchema,
    details: z.array(z.object({ path: z.string(), message: z.string() }).strict()).optional(),
  }).strict(),
}).strict()
const assistantResponseSchema = z.object({
  plan:z.lazy(()=>makeupPlanSchema).optional(), planAdjustment:z.lazy(()=>adjustmentResultSchema).optional(),
  traceId: traceIdSchema.optional(),
  requestId: z.string().min(1).max(120).optional(),
  answer: z.string().trim().min(1).max(20000),
  sources: z.array(z.union([sourceSchema, require('./knowledge/product-facts-schema.cjs').assistantProductSourceSchema])).max(48),
  usedWebSearch: z.boolean(),
  answerMode: z.enum(['model', 'knowledge', 'search', 'weather', 'clarification', 'local']),
  model: z.string().trim().min(1).max(80).nullable(),
  intent: z.enum(['catalog_recommendation', 'product_comparison', 'product_fact', 'beauty_knowledge', 'makeup_plan', 'plan_adjustment', 'external_question', 'external_research', 'greeting_help', 'unsupported_sensitive', 'off_topic', 'clarification', 'compound']).optional(),
  guidedQuestion: guidedQuestionSchema.optional(),
  beginnerContext: beginnerContextSchema.optional(),
  coverage: z.array(assistantCoverageSchema).max(7).optional(),
  knowledgeEvidence: z.array(knowledgeEvidenceSchema).max(8).optional(),
  dialogueDecision: dialogueDecisionSchema,
  taskState: taskStateSchema.optional(),
}).strict()

const userProfileSchema = z.object({
  productPreferences: productPreferencesSchema.optional(),
  skinType: z.enum(['油皮', '混油皮', '干皮', '混干皮', '敏感肌', 'unknown']).default('unknown'),
  skinPreferences: z.array(z.enum(['油皮','混油皮','干皮','混干皮','敏感肌'])).max(5).optional(),
  sensitive: z.boolean().optional(),
  skinTypeSource: z.enum(['self_reported', 'unknown']).default('unknown'),
  undertone: z.enum(['冷调', '中性调', '暖调', 'unknown']).default('unknown'),
  finishPreferences: z.array(z.string().trim().min(1).max(20)).max(4).default([]),
  concerns: z.array(z.string().trim().min(1).max(30)).max(6).default([]),
  budgetMode:z.enum(['legacy','limited','unlimited']).default('legacy'),
  baseBudget:z.number().finite().nonnegative().max(100000).refine(v=>moneyCents(v)!==null).optional(),
  itemBudget:z.number().finite().nonnegative().max(100000).refine(v=>moneyCents(v)!==null).optional(),
  finishMode:z.enum(['legacy','preference']).default('legacy'),
  requiredFinishes:z.array(z.string().max(20)).max(4).default([]),
  budgetTotal: z.number().finite().min(0).max(100000).refine((value) => moneyCents(value) !== null, '整套预算最多保留两位小数').default(0),
  skillLevel: z.enum(['新手', '熟练', '进阶', 'unknown']).default('unknown'),
  excludedBrands: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  sensitivities: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
  city: z.string().trim().max(40).default(''),
}).strict()

const makeupRequestSchema = z.object({
  minutes:z.number().int().min(1).max(240).optional(),
  rejectedActions:z.array(z.string().max(30)).max(12).default([]),
  excludedFinishes:z.array(z.string().max(30)).max(12).default([]),
  productsDenied:z.boolean().default(false),
  scene: z.string().trim().min(1).max(40).default('日常'),
  style: z.string().trim().min(1).max(40).default('自然'),
  wearHours: z.number().int().min(1).max(24).default(8),
  timeOfDay: z.enum(['早晨', '白天', '夜晚', 'unknown']).default('unknown'),
  photoEnabled: z.boolean().default(false),
  priorities: z.array(z.string().trim().min(1).max(30)).max(6).default([]),
}).strict()

const planStepSchema = z.object({
  status:z.enum(['active','skipped']).default('active'),
  omittedActions:z.array(z.string().max(30)).max(12).default([]),
  id: z.enum(Object.keys(PLAN_STEPS)),
  category: z.string().trim().min(1).max(30),
  goal: z.string().trim().min(1).max(300),
  technique: z.string().trim().min(1).max(500),
  texture: z.string().trim().min(1).max(80),
  colorDirection: z.string().trim().min(1).max(120),
  primaryProductId: z.string().trim().min(1).max(120).nullable(),
  alternativeProductIds: z.array(z.string().trim().min(1).max(120)).max(2),
  reasons: z.array(z.string().trim().min(1).max(240)).max(6),
  cautions: z.array(z.string().trim().min(1).max(240)).max(6),
}).strict()

const candidateEvidenceSchema = z.object({
  personalPreference:z.number().int().min(-1).max(1).optional(),
  ruleVersion:z.string().max(80).optional(),
  contributions:z.array(z.object({field:z.string().max(80),points:z.number().finite(),evidenceId:z.string().max(180)}).strict()).max(12).optional(),
  variantId: z.string().max(180).optional(),
  unmatchedConditions: z.array(z.string().max(160)).max(12).optional(),
  excludedConditions: z.array(z.string().max(160)).max(12).optional(),
  applicableAttributes: z.array(z.string().max(60)).max(30).optional(),
  unknownConditions: z.array(z.string().max(60)).max(30).optional(),
  attributeEvidenceIds: z.array(z.string().max(180)).max(12).optional(),
  knowledgeEvidenceIds: z.array(z.string().max(180)).max(12).optional(),
  priceRecord: z.object({
    productId:z.string().max(120),variantId:z.string().max(180),sku:z.string().nullable(),amount:z.number().finite().nonnegative(),
    currency:z.string().length(3),priceType:z.literal('historical_reference'),verifiedAt:z.string().date().nullable(),
    sourceId:z.string().max(180),evidenceIds:z.array(z.string().max(180)).max(4),status:z.enum(['pending','recorded']),
    limitations:z.array(z.string().max(160)).max(4),
  }).strict().nullable().optional(),
  eligibility: z.boolean().optional(),
  limitations: z.array(z.string().max(200)).max(8).optional(),
  productId: z.string().trim().min(1).max(120),
  score: z.number().finite().min(0).max(100),
  matchedConditions: z.array(z.string().trim().min(1).max(160)).max(8),
  tradeoffs: z.array(z.string().trim().min(1).max(160)).max(8),
}).strict()

const makeupPlanSchema = z.object({
  version:z.number().int().positive().default(1),
  parentPlanId:z.string().max(120).nullable().default(null),
  context:planContextSchema.optional(),
  budgetSummary:z.object({totalCents:z.number().int().nonnegative(),limitCents:z.number().int().nonnegative().nullable(),gapSteps:z.array(z.string()).max(8),priceDates:z.array(z.string().nullable()).max(18),label:z.string().max(300)}).strict().optional(),
  selectionTrace:z.object({algorithm:z.string(),nodes:z.number().int(),truncated:z.boolean(),maxNodes:z.number().int()}).strict().optional(),
  id: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(120),
  summary: z.string().trim().min(1).max(800),
  inputsSnapshot: z.object({
    userProfile: userProfileSchema,
    makeupRequest: makeupRequestSchema,
  }).strict(),
  externalContextSummary: z.string().trim().min(1).max(500),
  steps: z.array(planStepSchema).min(7).max(8).refine(validStepStructure, '必须包含唯一的七个基础步骤，且步骤类别对应，仅允许额外的可选轻修容'),
  recommendedProductIds: z.array(z.string().trim().min(1).max(120)).max(6),
  candidateEvidence: z.array(candidateEvidenceSchema).max(18),
  knowledgeEvidence: z.array(knowledgeEvidenceSchema).max(8).optional(),
  confidence: z.number().finite().min(0).max(1),
  limitations: z.array(z.string().trim().min(1).max(300)).max(12),
  sourceMode: z.enum(['local', 'model']),
  createdAt: z.string().datetime(),
  schemaVersion: z.literal('makeup-plan.v1'),
}).strict()

const makeupPlanRequestSchema = z.object({
  useSiteRules: z.literal(true).optional(),
  context:planContextSchema.optional(),
  userProfile: userProfileSchema.default({}),
  makeupRequest: makeupRequestSchema.default({}),
  weatherContext: z.object({
    city: z.string().trim().min(1).max(40),
    date: z.string().date(),
    condition: z.string().trim().min(1).max(80),
    temperature: z.string().trim().min(1).max(40),
    humidity: z.number().finite().min(0).max(100).optional(),
    precipitation: z.number().finite().min(0).max(100).optional(),
    summary: z.string().trim().min(1).max(300),
    sourceUrl: z.string().url().max(2000),
    publisher: z.string().trim().min(1).max(200),
    retrievedAt: z.string().datetime(),
    limitations: z.array(z.string().trim().min(1).max(300)).max(8),
  }).strict().optional(),
}).strict()

const makeupPlanResponseSchema = z.object({
  ok: z.literal(true),
  plan: makeupPlanSchema,
}).strict()

const planAdjustmentSchema=z.object({
  reference:planReferenceSchema,
  type:z.enum(['replace','cheaper','color','finish','skip','restore','budget','time','actions']),
  targetStep:z.enum(Object.keys(PLAN_STEPS)).optional(),
  productId:z.string().max(120).optional(),
  replacements:z.record(z.string(),z.string().max(120)).optional(),
  value:z.union([z.string().max(120),z.number().finite().nonnegative().max(100000),z.array(z.string().max(30)).max(12)]).optional(),
  lockedSteps:z.array(z.enum(Object.keys(PLAN_STEPS))).max(8).default([]),
}).strict()
const adjustmentResultSchema=z.object({
  status:z.enum(['adjusted','unchanged','conflict']),
  plan:makeupPlanSchema,changes:z.array(z.object({stepId:z.string(),fields:z.array(z.string()).max(20)}).strict()).max(12),
  preservedSteps:z.array(z.string()).max(8), unmet:z.array(z.string().max(300)).max(12),
}).strict()

module.exports = {
  planContextSchema,planReferenceSchema,planAdjustmentSchema,adjustmentResultSchema,
  assistantErrorResponseSchema,
  assistantRequestSchema,
  visualAnalysisSchema,
  assistantResponseSchema,
  taskStateSchema,
  dialogueDecisionSchema,
  candidateEvidenceSchema,
  makeupPlanRequestSchema,
  makeupPlanResponseSchema,
  makeupPlanSchema,
  makeupRequestSchema,
  planStepSchema,
  productRecordSchema,
  userProfileSchema,
}
