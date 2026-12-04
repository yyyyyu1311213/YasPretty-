/**
 * Build the only visual payload that may cross the assistant boundary.
 * Photos, object URLs, landmarks and mesh vertices intentionally stay local.
 */
export const VISUAL_ANALYSIS_SCHEMA_VERSION = 'visual-analysis.v1'

const FEATURE_IDS = ['brow', 'eyes', 'eyeSpacing', 'nose', 'lips', 'contour']

/** @typedef {{code: string, label: string, source: 'geometry'|'user'|'unknown', status: string, reason?: string, reference?: string, ruleVersion: string}} VisualFeatureSummary */
/** @typedef {{schemaVersion: 'visual-analysis.v1', ruleVersion: string, source: 'browser-local-face-analysis', features: Partial<Record<'brow'|'eyes'|'eyeSpacing'|'nose'|'lips'|'contour', VisualFeatureSummary>>, corrections: Record<string, string>, limitations: string[]}} VisualAnalysisContext */

export function buildVisualAnalysisContext(features = [], overrides = {}) {
  const entries = Array.isArray(features) ? features : []
  const mapped = Object.fromEntries(entries
    .filter((entry) => FEATURE_IDS.includes(entry?.id) && typeof entry?.code === 'string')
    .map((entry) => [entry.id, {
      code: entry.code,
      label: String(entry.value || '').replace(/（自选）$/, ''),
      source: entry.source === 'user' ? 'user' : entry.source === 'geometry' ? 'geometry' : 'unknown',
      status: String(entry.status || '').slice(0, 40),
      ...(entry.reason ? { reason: String(entry.reason).slice(0, 320) } : {}),
      ...(entry.reference ? { reference: String(entry.reference).slice(0, 320) } : {}),
      ruleVersion: String(entry.ruleVersion || 'face-features.v5'),
    }]))
  return {
    schemaVersion: VISUAL_ANALYSIS_SCHEMA_VERSION,
    ruleVersion: entries.find((entry) => entry?.ruleVersion)?.ruleVersion || 'face-features.v5',
    source: 'browser-local-face-analysis',
    features: mapped,
    corrections: Object.fromEntries(Object.entries(overrides || {}).filter(([id, value]) => FEATURE_IDS.includes(id) && typeof value === 'string')),
    limitations: ['结果受光线、角度、表情和遮挡影响；仅作妆容参考，可由用户修正。', '不包含照片、原始关键点或三维网格。'],
  }
}

export const visualAnalysisFeatureIds = FEATURE_IDS
