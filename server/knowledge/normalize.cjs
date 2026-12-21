const { createHash } = require('node:crypto')
const { schemaVersion } = require('./contracts.cjs')
const { knowledgeAliases } = require('./knowledge-aliases.cjs')
const { PLAN_STEPS } = require('../services/makeup-plan-rules.cjs')

function digest(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}
function contentHash({ contentHash: ignored, ...record }) { return digest(record) }
function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}

// Step associations are editorial navigation metadata, never product endorsements.
const stepGroups = {
  prep: ['shaving-and-makeup', 'mens-skin-variation', 'self-reported-skin-type'],
  base: ['mens-natural-routine', 'mens-natural-base', 'foundation-application-basics', 'foundation-shade-and-undertone',
    'foundation-and-cushion', 'patchy-base-adjustment', 'oily-skin-base-and-setting', 'quick-everyday-makeup'],
  conceal: ['mens-natural-base', 'concealer-and-foundation-order', 'acne-prone-makeup-and-referral'],
  set: ['oily-skin-base-and-setting', 'makeup-step-progression'],
  'eyes-brows': ['mens-natural-routine', 'mens-natural-brows', 'face-brow-shape-makeup', 'face-eye-shape-makeup',
    'face-eye-spacing-makeup', 'quick-everyday-makeup', 'soft-glam-style-language', 'glowy-makeup-style-language'],
  cheeks: ['face-shape-makeup-layout', 'quick-everyday-makeup', 'soft-glam-style-language', 'glowy-makeup-style-language', 'makeup-step-progression'],
  lips: ['face-lip-shape-makeup', 'quick-everyday-makeup', 'soft-glam-style-language', 'glowy-makeup-style-language', 'makeup-step-progression'],
  contour: ['mens-subtle-contour', 'face-nose-width-makeup', 'face-shape-makeup-layout'],
}
function documentType(entry) {
  if (entry.retrievalRole === 'research' || entry.version === 'knowledge.research.v1') return 'research'
  const types = { makeup_tutorial: 'tutorial', makeup_technique: 'technique', makeup_style: 'style',
    skin_safety: 'safety', product_use: 'product_usage' }
  return types[entry.topics[0]] || 'general_knowledge'
}
function normalizeDocument(entry) {
  const steps = entry.relatedStepIds ?? Object.keys(stepGroups).filter(step => stepGroups[step].includes(entry.id))
  const doc = {
    id: entry.id, title: entry.title, summary: entry.summary ?? null, opening: entry.opening ?? null,
    documentType: entry.documentType ?? documentType(entry), topics: entry.topics, keywords: entry.keywords,
    aliases: entry.aliases ?? knowledgeAliases.filter(a => a.knowledgeId === entry.id).map(a => a.id),
    relatedStepIds: steps, categories: entry.categories ?? [...new Set(steps.flatMap(step => PLAN_STEPS[step].products))],
    applicableConditions: entry.conditions, excludedConditions: entry.excludedConditions ?? [],
    techniques: entry.techniques, safetyBoundaries: entry.safetyBoundaries, limitations: entry.limitations,
    version: entry.version, schemaVersion, referenceIds: entry.referenceIds, priority: entry.priority,
    retrievalRole: entry.retrievalRole ?? null, safetyLast: entry.safetyLast ?? false, suggestedProductIds: entry.suggestedProductIds ?? [],
    reviewNote: entry.reviewNote ?? null, reviewedAt: entry.reviewedAt ?? null,
    reviewStatus: entry.reviewStatus ?? (entry.reviewedAt ? 'reviewed' : 'unknown'),
    createdAt: entry.createdAt ?? null, updatedAt: entry.updatedAt ?? null,
    lifecycleStatus: entry.lifecycleStatus ?? (entry.reviewedAt ? 'available' : 'pending'),
  }
  return { ...doc, contentHash: digest(doc) }
}
function sourceType(id) {
  if (/^fda-/.test(id)) return 'regulatory'
  if (/^(aad|dermnet|nhs|uab|clevelandclinic)-/.test(id)) return 'institution'
  if (/^(maybelline|bobbibrown|ct|loreal)-/.test(id)) return 'commercial'
  if (/^eldridge-/.test(id)) return 'artist'
  if (/^(batres|rahrovan|naini|ward|norman|killian|russell|jones|morikawa|knoll|baker|kempa|witkower|zhu|feser|zeng)-/.test(id)) return 'academic'
  return 'editorial'
}
function normalizeSource(site) {
  // Legacy reviewedAt was supplied as accessedAt by both public adapters.
  const accessedAt = site.accessedAt ?? site.reviewedAt ?? null
  return { id: site.id, title: site.title, url: site.url, publisher: site.publisher,
    sourceType: site.sourceType ?? sourceType(site.id), accessedAt, reviewedAt: site.sourceReviewedAt ?? null,
    publishedAt: site.publishedAt ?? null, scope: site.scope, supportedTopics: site.supportedTopics ?? [],
    verificationStatus: site.verificationStatus ?? 'pending', authorizationStatus: site.authorizationStatus ?? 'pending',
    usageLimitations: site.usageLimitations ?? [site.scope], lifecycleStatus: site.lifecycleStatus ?? (accessedAt ? 'available' : 'pending'),
    version: site.version ?? digest([site.title, site.url, site.publisher, accessedAt, site.scope,
      ...(site.sourceReviewedAt ? [site.sourceType ?? sourceType(site.id), site.sourceReviewedAt, site.publishedAt, site.author] : [])]),
    locator: site.locator ?? null }
}
function registrations(doc, sources) {
  return doc.referenceIds.map(sourceId => {
    const source = sources.get(sourceId)
    return { id: 'ref:' + doc.id + ':' + sourceId, documentId: doc.id, sourceId, sourceVersion: source?.version ?? 'missing',
      evidenceType: 'registration', supportLevel: 'document', supportScope: source?.scope ?? 'missing',
      supportedClaimIds: [], supportedFields: [], chunkIds: [], excerpt: null, locator: null,
      verificationStatus: 'pending', verifiedAt: null, limitations: source?.usageLimitations ?? [],
      productId: null, productVersion: null, sku: null, validFrom: null, validUntil: null, lifecycleStatus: 'available' }
  })
}

// Only these units describe observations. Other prose in the same papers' entries
// includes editorial advice, which must not inherit a research classification.
const observations = {
  'eye-contrast': [0],
  'mens-skin-variation': [2], 'mens-makeup-evidence': [0, 2], 'face-proportions-boundary': [0],
  'selfie-perspective-boundary': [0], 'contour-contrast-visual-perception': [0],
  'eyebrow-eye-face-perception': [0, 2], 'eyebrow-social-impression-boundary': [0],
}
/** @param {import('./contracts.cjs').KnowledgeDocument} doc */
function splitDocument(doc) {
  const chunks = [], claims = []
  function add(field, start, count, chunkType, content) {
    const id = doc.id + ':' + field + ':' + start
    const claimIds = []
    if (field === 'techniques' || field === 'safetyBoundaries') {
      const claimType = chunkType === 'safety' || chunkType === 'research_observation' ? chunkType : 'editorial'
      claimIds.push('claim:' + id)
      claims.push({ id: claimIds[0], documentId: doc.id, chunkIds: [id], claimType, statement: content, evidenceIds: [],
        conditions: doc.applicableConditions, limitations: doc.limitations, reviewStatus: 'pending',
        version: doc.version, lifecycleStatus: 'pending' })
    }
    const chunk = { id, documentId: doc.id, documentVersion: doc.version, chunkType, title: doc.title,
      content, sequence: chunks.length, topics: doc.topics, keywords: doc.keywords,
      applicableConditions: doc.applicableConditions, excludedConditions: doc.excludedConditions,
      relatedCategories: doc.categories, relatedStepIds: doc.relatedStepIds, limitations: doc.limitations,
      safetyBoundaries: doc.safetyBoundaries, claimIds, evidenceIds: [], parentChunkId: null,
      sourceLocator: { field, start, count }, lifecycleStatus: doc.lifecycleStatus }
    chunks.push({ ...chunk, contentHash: digest(chunk) })
  }
  if (doc.opening) add('opening', 0, 1, 'introduction', doc.opening)
  doc.applicableConditions.forEach((s, i) => add('conditions', i, 1, 'condition', s))
  for (let i = 0; i < doc.techniques.length;) {
    const count = doc.id === 'mens-makeup-evidence' && i === 0 ? 2 : 1
    const type = observations[doc.id]?.includes(i) ? 'research_observation'
      : doc.id === 'patchy-base-adjustment' ? 'troubleshooting'
        : doc.documentType === 'general_knowledge' ? 'explanation'
          : doc.documentType === 'tutorial' ? 'procedure' : 'technique'
    add('techniques', i, count, type, doc.techniques.slice(i, i + count).join(''))
    i += count
  }
  doc.limitations.forEach((s, i) => add('limitations', i, 1, 'limitation', s))
  doc.safetyBoundaries.forEach((s, i) => add('safetyBoundaries', i, 1, 'safety', s))
  return { chunks, claims }
}
module.exports = { digest, contentHash, freeze, normalizeDocument, normalizeSource, registrations, splitDocument, sourceType }
