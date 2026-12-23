/**
 * Build the only visual payload that may cross the assistant boundary.
 * Photos, object URLs, landmarks and mesh vertices intentionally stay local.
 */
export const VISUAL_ANALYSIS_SCHEMA_VERSION = 'visual-analysis.v1'

const FEATURE_IDS = ['brow', 'eyes', 'eyeSpacing', 'nose', 'lips', 'contour']
const FEATURE_LABELS = {
  brow: { straight: '平直眉', curved: '弯眉', rising: '上扬眉', unknown: '暂不判断', occluded: '看不清或有遮挡' },
  eyes: { round: '偏圆眼型', almond: '杏仁眼', elongated: '细长眼型', elongatedUp: '细长上扬眼型', unknown: '暂不判断', occluded: '看不清或有遮挡' },
  eyeSpacing: { narrow: '偏窄眼距', wide: '偏宽眼距', unknown: '暂不判断', occluded: '看不清或有遮挡' },
  nose: { narrow: '鼻翼偏窄', wide: '鼻翼偏宽', unknown: '暂不判断', occluded: '看不清或有遮挡' },
  lips: { upperFull: '上唇相对饱满', balanced: '上下唇比例接近', lowerFull: '下唇相对饱满', unknown: '暂不判断', occluded: '看不清或有遮挡' },
  contour: { round: '圆脸', square: '方脸', oval: '椭圆脸', long: '偏长脸', unknown: '暂不判断' },
}

/** @typedef {{code: string, label: string, source: 'geometry'|'user'|'unknown', status: string, reason?: string, reference?: string, ruleVersion: string}} VisualFeatureSummary */
/** @typedef {{schemaVersion: 'visual-analysis.v1', ruleVersion: string, source: 'browser-local-face-analysis'|'yaspretty-server-face-analysis', confidence: 'uncalibrated', processingLocation: 'browser'|'yaspretty-server', qualityIssues: string[], features: Partial<Record<'brow'|'eyes'|'eyeSpacing'|'nose'|'lips'|'contour', VisualFeatureSummary>>, corrections: Record<string, string>, limitations: string[]}} VisualAnalysisContext */

export function buildVisualAnalysisContext(features = [], overrides = {}, quality = {}) {
  const entries = Array.isArray(features) ? features : []
  const mapped = Object.fromEntries(entries
    .filter((entry) => FEATURE_IDS.includes(entry?.id) && Object.hasOwn(FEATURE_LABELS[entry.id], entry.code))
    .map((entry) => [entry.id, {
      code: entry.code,
      label: FEATURE_LABELS[entry.id][entry.code],
      source: entry.source === 'user' ? 'user' : entry.source === 'geometry' ? 'geometry' : 'unknown',
      status: entry.source === 'user' ? '用户修正' : entry.source === 'geometry' ? '照片估算' : '信息不足',
      ruleVersion: 'face-features.v5',
    }]))
  return {
    qualityIssues: [...new Set((quality.issues || []).map(issue =>
      ['照片整体偏暗', '照片整体偏亮', '照片可能模糊', '请正对镜头', '光线不足'].includes(issue) ? issue : '画质无法确认'))],
    confidence: 'uncalibrated',
    processingLocation: quality.engine === 'PRNET' ? 'yaspretty-server' : 'browser',
    schemaVersion: VISUAL_ANALYSIS_SCHEMA_VERSION,
    ruleVersion: 'face-features.v5',
    source: quality.engine === 'PRNET' ? 'yaspretty-server-face-analysis' : 'browser-local-face-analysis',
    features: mapped,
    corrections: Object.fromEntries(Object.entries(overrides || {}).filter(([id, value]) => mapped[id]?.source === 'user' && mapped[id].code === value)),
    limitations: ['结果受光线、角度、表情和遮挡影响；仅作妆容参考，可由用户修正。', '不包含照片、原始关键点或三维网格。'],
  }
}

export const visualAnalysisFeatureIds = FEATURE_IDS

export function correctVisualFeature(context, id, code) {
  if (!context?.features?.[id] || !FEATURE_IDS.includes(id) || !Object.hasOwn(FEATURE_LABELS[id], code)) return context
  return {
    ...context,
    features: { ...context.features, [id]: { code, label: FEATURE_LABELS[id][code], source: 'user', status: '用户修正', ruleVersion: context.features[id].ruleVersion } },
    corrections: { ...(context.corrections || {}), [id]: code },
  }
}

export function visualFeatureOptions(id) {
  return FEATURE_LABELS[id] || {}
}
