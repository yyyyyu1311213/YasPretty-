// Curated instructions and vocabulary share one stable ID. No product IDs or live data.
// Do not expand reviewed tutorial scope when the planner admits new products.
const reviewedCategories = {
  prep: [], base: ['粉底液', '气垫'], conceal: ['遮瑕'], set: ['散粉'],
  'eyes-brows': ['眼影', '眼线', '睫毛膏', '眉妆'], cheeks: ['腮红'], lips: ['唇妆'], contour: [],
}
const units = [
  ...require('./base.cjs'), ...require('./eyes.cjs'), ...require('./detail.cjs'),
  ...require('./repair.cjs'), ...require('./looks.cjs'),
]
const vocabulary = new Map(units.map(unit => [unit.id, {
  title: unit.title.toLowerCase(), groups: unit.terms.map(group => group.toLowerCase().split(' ')),
  subjects: unit.subjects.split(' ').filter(Boolean),
}]))
const types = {
  安全: 'skin_safety', 卫生: 'skin_safety', 五官: 'makeup_knowledge', 色彩: 'makeup_knowledge',
  场景: 'makeup_style', 风格: 'makeup_style', 品类: 'product_use', 补妆: 'makeup_tip', 补救: 'makeup_tip',
}
const eyeCategories = { 眼线: '眼线', 眼影: '眼影', 眉妆: '眉妆', 睫毛: '睫毛膏', 工具: '眼影' }
const entries = units.map(unit => {
  const { id, topic } = unit
  const relatedStepIds = unit.steps.split(' ').filter(Boolean)
  const eye = relatedStepIds.length === 1 && unit.steps === 'eyes-brows' || id === 'conceal-under'
  const lips = unit.steps === 'lips'
  const research = id === 'eye-contrast'
  const safety = research ? '不以此判断外貌优劣、身份或人格。'
    : eye ? '眼周出现刺激或不适时停止使用，及时咨询眼科专业人员。'
      : lips ? '唇部红肿、破损或不适时停止使用，咨询合格专业人员。'
        : '有红肿、破损、刺痛或明显不适时停止使用并咨询合格专业人员。'
  const area = ['眼线', '眼影', '睫毛', '眉妆', '腮红', '修容', '唇妆'].includes(topic) ? '局部彩妆'
    : ['妆前', '底妆', '遮瑕', '定妆'].includes(topic) ? '底妆流程'
      : ['补救', '补妆'].includes(topic) ? '带妆调整'
        : ['场景', '风格'].includes(topic) ? '整体设计'
          : ['工具', '卫生', '安全', '卸妆'].includes(topic) ? '使用与清洁' : '原理与选择'
  const categories = eyeCategories[topic] ? [eyeCategories[topic]]
    : eye && !['conceal-under', 'mascara-check'].includes(id) ? []
      : id === 'mascara-check' ? ['睫毛膏'] : relatedStepIds.flatMap(step => reviewedCategories[step])
  return {
    id, title: unit.title, topics: [types[topic] || 'makeup_tutorial', area, topic],
    keywords: unit.keywords.split(' '), relatedStepIds, categories,
    conditions: [unit.condition], techniques: unit.techniques, limitations: [unit.limit],
    excludedConditions: research ? ['个人外貌评判'] : ['红肿、破损、明显刺激或不适'],
    safetyBoundaries: [safety], safetyLast: true, referenceIds: unit.refs, priority: 1,
    retrievalRole: research ? 'research' : 'tutorial', version: 'knowledge.v2', reviewedAt: '2026-12-21',
    reviewNote: 'R.111 阶段3公开资料对照。只有逐条固定的支持关系经过核对，编辑建议待独立人工复核。',
  }
})
module.exports = { entries, vocabulary, reviewedCategories }
