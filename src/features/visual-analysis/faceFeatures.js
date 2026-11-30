// Uncalibrated, conservative editorial rules for projected 68-point geometry.
// These are makeup tendencies, not trained classifications or depth measurements.
export const FACE_RULE_VERSION = 'face-features.v5'
export const FACE_RULE_THRESHOLDS = Object.freeze({
  eyeOpening: { elongatedBelow: 0.23, roundAbove: 0.34 },
  eyeSpacing: { wideFrom: 1.5 },
  noseWidth: { wideFrom: 1.05 },
  lipBalance: { upperFullAbove: 1.15, lowerFullBelow: 0.85 },
})
export const FEATURE_OPTIONS = {
  brow: { straight: '平直眉', curved: '弯眉', rising: '上扬眉' },
  eyes: { round: '偏圆眼型', almond: '杏仁眼', elongated: '细长眼型', elongatedUp: '细长上扬眼型' },
  eyeSpacing: { narrow: '偏窄眼距', wide: '偏宽眼距' },
  nose: { narrow: '鼻翼偏窄', wide: '鼻翼偏宽' },
  lips: { upperFull: '上唇相对饱满', balanced: '上下唇比例接近', lowerFull: '下唇相对饱满' },
  contour: { round: '圆脸', square: '方脸', oval: '椭圆脸', long: '偏长脸' },
}
const definitions = [
  ['brow', '眉形', 19, 'left', 17], ['eyes', '眼型', 39, 'right', 27],
  ['eyeSpacing', '眼距', 42, 'right', 32],
  ['nose', '鼻翼宽度', 33, 'left', 52], ['lips', '唇形比例', 51, 'right', 72],
]
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const mean = (values) => values.reduce((sum, x) => sum + x, 0) / values.length
const midpoint = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]

/** @typedef {{code: string, reason: string, reference?: string}} FeatureEstimate */
/** Returns scalar observations and tendencies; does not retain a photo. */
export function analyzeFaceFeatures(result) {
  const unknown = (reason) => ({ code: 'unknown', reason, reference: '' })
  const allUnknown = (reason) => Object.fromEntries(definitions.map(([id]) => [id, unknown(reason)]))
  const raw = result?.landmarks
  if (!Array.isArray(raw) || raw.length !== 68 || !raw.every((p) => Array.isArray(p) && p.length >= 2 && p.slice(0, 2).every(Number.isFinite))) return allUnknown('关键点不完整，暂不判断形态。')
  const captureCaveat = !Number.isFinite(result.yaw) || Math.abs(result.yaw) > 30 || !Array.isArray(result.qualityIssues) || result.qualityIssues.length
    ? ' 姿态或画质可能影响测量，请结合照片自行核对。' : ''
  // Roll-normalize around eye centers. Scale/translation/roll cannot change labels.
  const eyeLeft = midpoint(raw[36], raw[39]), eyeRight = midpoint(raw[42], raw[45])
  const axis = distance(eyeLeft, eyeRight)
  if (axis < 1e-6) return allUnknown('眼部关键点重合，暂不判断形态。')
  const ux = (eyeRight[0] - eyeLeft[0]) / axis, uy = (eyeRight[1] - eyeLeft[1]) / axis
  const p = raw.map(([x, y]) => [(x - eyeLeft[0]) * ux + (y - eyeLeft[1]) * uy, -(x - eyeLeft[0]) * uy + (y - eyeLeft[1]) * ux])
  const d = (a, b) => distance(p[a], p[b])
  const faceWidth = d(0, 16), eyeWidths = [d(36, 39), d(42, 45)], eyeWidth = mean(eyeWidths)
  if (faceWidth < 1e-6 || Math.min(...eyeWidths) < 1e-6 || eyeWidth / faceWidth < .08 || eyeWidth / faceWidth > .4 || p[8][1] <= p[27][1]) return allUnknown('轮廓关键点异常，暂不判断形态。')
  const out = allUnknown('测量点不可用。')
  const eyeGap = d(39, 42) / eyeWidth
  if (Number.isFinite(eyeGap) && eyeGap > 0.2 && eyeGap < 3) {
    const code = eyeGap >= FACE_RULE_THRESHOLDS.eyeSpacing.wideFrom - 1e-6 ? 'wide' : 'narrow'
    const value = FEATURE_OPTIONS.eyeSpacing[code]
    out.eyeSpacing = {
      code,
      reason: `检测到内眼角间距约为平均眼宽的 ${eyeGap.toFixed(2)} 倍，按 ${FACE_RULE_THRESHOLDS.eyeSpacing.wideFrom.toFixed(3)} 倍分界归为${value}。${captureCaveat}`,
      reference: `眼距 / 平均眼宽 = ${eyeGap.toFixed(2)}（< ${FACE_RULE_THRESHOLDS.eyeSpacing.wideFrom.toFixed(3)} 偏窄；≥ ${FACE_RULE_THRESHOLDS.eyeSpacing.wideFrom.toFixed(3)} 偏宽）`,
    }
  }
  const apertures = [mean([d(37, 41), d(38, 40)]) / eyeWidths[0], mean([d(43, 47), d(44, 46)]) / eyeWidths[1]]
  const tilts = [(p[39][1] - p[36][1]) / eyeWidths[0], (p[42][1] - p[45][1]) / eyeWidths[1]]
  const aperture = mean(apertures), tilt = mean(tilts)
  if (Number.isFinite(aperture) && aperture >= 0 && eyeGap > .2 && eyeGap < 3) {
    const code = aperture < FACE_RULE_THRESHOLDS.eyeOpening.elongatedBelow - 1e-6
      ? tilt > .12 ? 'elongatedUp' : 'elongated'
      : aperture > FACE_RULE_THRESHOLDS.eyeOpening.roundAbove + 1e-6 ? 'round' : 'almond'
    const shape = code === 'round' ? '眼裂较圆' : code === 'almond' ? '眼裂高宽较均衡' : code === 'elongatedUp' ? '眼裂较细长且眼尾有上扬趋势' : '眼裂较细长'
    out.eyes = { code, reason: `检测到${shape}；左右眼分别测量后取平均。${captureCaveat}`, reference: `平均眼裂高宽比 = ${aperture.toFixed(2)}（< ${FACE_RULE_THRESHOLDS.eyeOpening.elongatedBelow.toFixed(2)} 细长；${FACE_RULE_THRESHOLDS.eyeOpening.elongatedBelow.toFixed(2)}–${FACE_RULE_THRESHOLDS.eyeOpening.roundAbove.toFixed(2)} 杏仁倾向；> ${FACE_RULE_THRESHOLDS.eyeOpening.roundAbove.toFixed(2)} 偏圆）` }
  }
  const browShape = (outer, inner, middle) => {
    const length = d(outer, inner)
    if (length / faceWidth < .08) return { code: 'unknown', reason: '眉部关键点间距不足', arch: null, rise: null }
    const a = p[outer], b = p[inner]
    const arch = mean(middle.map((i) => Math.abs((b[0] - a[0]) * (p[i][1] - a[1]) - (b[1] - a[1]) * (p[i][0] - a[0])) / length)) / length
    const rise = (b[1] - a[1]) / length
    const code = arch > .16 && arch < .4 ? 'curved' : arch < .10 && rise > .16 && rise < .45 ? 'rising' : arch < .08 && Math.abs(rise) < .10 ? 'straight' : 'unknown'
    return { code: code === 'unknown' ? arch >= .12 ? 'curved' : rise >= 0 ? 'rising' : 'straight' : code, arch, rise }
  }
  const brows = [browShape(17, 21, [18, 19, 20]), browShape(26, 22, [23, 24, 25])]
  const availableBrows = brows.filter(({ arch }) => Number.isFinite(arch))
  const knownBrows = availableBrows
  const browCode = knownBrows.map(({ code }) => code).sort((a, b) => knownBrows.filter(({ code }) => code === b).length - knownBrows.filter(({ code }) => code === a).length)[0] || 'straight'
  const browVisibility = availableBrows.length === 1 ? '一侧可用' : '两侧可用'
  const browMeasurements = brows.map((side, index) => side.arch === null
    ? `${index ? '另一侧' : '一侧'}关键点间距不足`
    : `${index ? '另一侧' : '一侧'}弧度 ${side.arch.toFixed(2)}、走向 ${side.rise.toFixed(2)}`).join('；')
  const browDescription = browCode === 'curved' ? `${browVisibility}眉部轨迹弧度明显，判为弯眉。`
    : browCode === 'rising' ? `${browVisibility}眉尾相对眉头有上扬趋势。`
      : `${browVisibility}眉部轨迹弧度较低，判为平直眉。`
  out.brow = {
    code: browCode,
    reason: `${availableBrows.length ? browDescription : '眉部点位不足，暂以平直眉作为保守基准，不代表模型已识别眉形。'} ${browMeasurements}.${captureCaveat}`,
    reference: `${browMeasurements}（弧度 > 0.16 倾向弯眉；弧度 < 0.08 且走向绝对值 < 0.10 倾向平直；弧度 < 0.10 且走向 0.16–0.45 倾向上扬）` + '；不判断眉毛浓密、粗细或眉骨高低。',
  }
  const noseRatio = d(31, 35) / d(39, 42)
  if (Number.isFinite(noseRatio) && noseRatio > .2 && noseRatio < 3) {
    const code = noseRatio >= FACE_RULE_THRESHOLDS.noseWidth.wideFrom - 1e-6 ? 'wide' : 'narrow'
    out.nose = { code, reason: `检测到鼻翼宽度与内眼角间距之比为 ${noseRatio.toFixed(2)}，按 ${FACE_RULE_THRESHOLDS.noseWidth.wideFrom.toFixed(3)} 倍分界归为${FEATURE_OPTIONS.nose[code]}；不推断鼻梁高低。${captureCaveat}`, reference: `鼻翼宽 / 内眼角间距 = ${noseRatio.toFixed(2)}（< ${FACE_RULE_THRESHOLDS.noseWidth.wideFrom.toFixed(3)} 偏窄；≥ ${FACE_RULE_THRESHOLDS.noseWidth.wideFrom.toFixed(3)} 偏宽）` }
  }
  const upperLip = mean([d(50, 61), d(51, 62), d(52, 63)])
  const lowerLip = mean([d(66, 57), d(67, 58)])
  const lipRatio = upperLip / lowerLip
  if (Number.isFinite(lipRatio) && lipRatio > .1 && lipRatio < 3) {
    const code = lipRatio > FACE_RULE_THRESHOLDS.lipBalance.upperFullAbove ? 'upperFull'
      : lipRatio < FACE_RULE_THRESHOLDS.lipBalance.lowerFullBelow ? 'lowerFull' : 'balanced'
    out.lips = { code, reason: `检测到上唇厚度与下唇厚度之比为 ${lipRatio.toFixed(2)}，归为${FEATURE_OPTIONS.lips[code]}；拍摄表情会影响唇部轮廓。${captureCaveat}`, reference: `上唇 / 下唇厚度 = ${lipRatio.toFixed(2)}（> 1.15 上唇相对饱满；< 0.85 下唇相对饱满；其余上下唇接近）` }
  }
  return out
}

/** User choices stay separate from estimates, including explicit unknown/occluded. */
export function describeFaceFeatures(result, { overrides = {} } = {}) {
  const estimated = analyzeFaceFeatures(result)
  return definitions.map(([id, title, index, side, top], number) => {
    const choice = overrides[id]
    const manual = choice === 'unknown' || choice === 'occluded' || Object.hasOwn(FEATURE_OPTIONS[id], choice ?? '')
    const code = manual ? choice : estimated[id].code
    const known = Object.hasOwn(FEATURE_OPTIONS[id], code)
    const value = code === 'occluded' ? '看不清或有遮挡' : known ? `${FEATURE_OPTIONS[id][code]}${manual ? '（自选）' : ''}` : '暂无法判断'
    return { id, title, index, side, top, number: number + 1, code, value,
      limited: !known, source: manual ? 'user' : known ? 'geometry' : 'unknown',
      status: manual ? '用户修正' : known ? '照片估算' : '信息不足',
      reason: manual ? code === 'occluded' ? '该部位暂不使用形态结论。' : code === 'unknown' ? '你选择暂不判断，该部位只提供通用手法。' : '按你的观察选择，报表采用此项；不表示模型已验证。' : estimated[id].reason,
      reference: !manual ? estimated[id].reference || '' : '',
      estimate: estimated[id], ruleVersion: FACE_RULE_VERSION }
  })
}

/** Face shape is exclusively self-selected; it is never classified or anchored on the mesh. */
export function describeFaceContour(choice) {
  const known = Object.hasOwn(FEATURE_OPTIONS.contour, choice ?? '')
  return { id: 'contour', title: '脸型自选', number: 4, code: known ? choice : 'unknown',
    value: known ? `${FEATURE_OPTIONS.contour[choice]}（自选）` : '选择你的脸型',
    source: known ? 'user' : 'unknown', status: '自主选择', limited: !known,
    reason: '按自己的观察选择，用于安排腮红和修容位置。', reference: '' }
}
