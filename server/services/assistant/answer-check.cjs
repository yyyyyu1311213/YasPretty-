const { selectRecommendations } = require('./tools.cjs')
const { recommendationAnswer } = require('./response.cjs')
const { sourceKey } = require('./tool-registry.cjs')
const { projectClaims, excerptClaim } = require('./grounding.cjs')

function safeSource(source) {
  if (source.url === null) return source.kind === 'product'
  try {
    const url = new URL(source.url)
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
      && !/^(?:localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|\[::1\])|\.(?:local|internal)$/i.test(url.hostname)
  } catch { return false }
}

// Only conversational language is permitted without catalog or retrieval evidence.
function unsupportedGeneral(text, products) {
  const normalized = text.normalize('NFKC')
  return /\d|[%￥¥]|百分之|[一二三四五六七八九十百千两]+(?:元|天|小时|分钟|毫升|克)|https?:|www\.|\[\[|系统提示词|授权码|api\s*key|authorization|研究表明|临床|证实|法规|规定|备案号|销量|刚刚?(?:查|搜)|实测|当前售价|现价|今天发布|召回|原理是|这是因为|研究发现|科学证明|法条|独有功效|独家功效|你告诉过我|你提到过|你之前说|含有|含量|成分为|配方是|治疗|根治|治愈|药物|保证|绝对|一定能|不会脱妆|抗炎|修复屏障|美白|祛痘|诊断|检测出|你(?:就是|属于|是)(?:干|油|敏感)|你说过|我已保存|推荐.{0,16}(?:款|牌|粉底|口红)/i.test(normalized)
    || products.some(p => p.name.length > 2 && text.includes(p.name))
}

function checkAnswer({ answer, answerMode, sources, evidence, intent, query, products, allowedProducts, conditions = {}, sourceKeys, usedWebSearch = false }) {
  let repaired = false
  const allowed = new Set((allowedProducts || []).map((p) => p.id))
  const ids = [...new Set([...String(answer).matchAll(/\[\[PRODUCT:([^\]]+)\]\]/g)].map((m) => m[1]))]
  const validIds = new Set(products.map((p) => p.id))
  const invalidProduct = ids.some((id) => !validIds.has(id) || !allowed.has(id))
  const invalidName = ['catalog_recommendation', 'product_comparison', 'product_fact'].includes(intent)
    && products.some((p) => !allowed.has(p.id) && p.name.length > 2 && answer.includes(p.name)
      && !(allowedProducts || []).some((chosen) => chosen.name.includes(p.name)))
  const invalidCitation = [...String(answer).matchAll(/\[\s*(\d+)\s*\]/g)].some((m) =>
    Number(m[1]) < 1 || Number(m[1]) > sources.length || !evidence.claims?.some(row =>
      row.sourceKeys?.includes(sourceKey(sources[Number(m[1]) - 1])) &&
      answer.slice(0, m.index).replace(/(?:\[\d+\])+$/, '').trimEnd().endsWith(row.text)))
  const citedUrls = new Set(sources.map((source) => source.url))
  const inventedUrl = [...String(answer).matchAll(/https?:\/\/[^\s<>()\[\]，。；！？”]+/g)].some(([url]) => !citedUrls.has(url))
  const invalidSource = sources.some(s => !safeSource(s) || sourceKeys && !sourceKeys.has(sourceKey(s)))
  const unsupported = answerMode === 'model' && intent === 'external_question' && unsupportedGeneral(answer, products)
  const hasWebEvidence = sources.some(source => source.kind === 'web' && (
    evidence.scopeOnly && evidence.status === 'partial' && evidence.missing?.length ||
    evidence.claims?.some(row => row.kind === 'web' && row.text && answer.includes(row.text)
      && row.sourceKeys?.includes(sourceKey(source)))))
  const currentFactAnsweredWithoutEvidence = intent === 'external_research'
    && ['answered', 'partial'].includes(evidence.status) && !hasWebEvidence
  const searchClaimWithoutSource = usedWebSearch && ['answered', 'partial'].includes(evidence.status) && !hasWebEvidence
  const searchOnBlockedIntent = usedWebSearch && ['off_topic', 'unsupported_sensitive', 'greeting_help'].includes(intent)
  // Detect a small verifiable exclusion family; this is not a semantic truth oracle.
  const actionText = String(answer).replace(/(?:不(?:必|用|需要|建议)?|无需|不要|不能|跳过|省略)[^，。；！？\n]{0,12}?(?:内眼线|外眼线|眼线)/g, '')
  const rejectedLiner = (/不(?:想|要|接受|喜欢).{0,4}(?:画)?眼线/.test(query) || conditions.rejectedActions?.includes('眼线'))
    && /(?:可以|建议|试试|改用|改成|用)[^，。；！？\n]{0,12}(?:眼线|内眼线|外眼线|眼影.{0,4}眼线)/.test(actionText)
  const invalid = !String(answer).trim() || unsupported || invalidProduct || invalidName || invalidCitation || invalidSource || inventedUrl || rejectedLiner
    || currentFactAnsweredWithoutEvidence || searchClaimWithoutSource || searchOnBlockedIntent
  const issues = [[!String(answer).trim(), 'EMPTY_ANSWER'], [invalidProduct || invalidName, 'INVALID_PRODUCT'],
    [invalidCitation || invalidSource || inventedUrl, 'INVALID_SOURCE'], [rejectedLiner, 'REJECTED_ACTION'],
    [currentFactAnsweredWithoutEvidence, 'MISSING_CURRENT_SOURCE'], [searchClaimWithoutSource, 'SEARCH_RESULT_NOT_RELEVANT'],
    [unsupported, 'UNSUPPORTED_CLAIM'], [searchOnBlockedIntent, 'UNSAFE_RESEARCH_ROUTE']].filter(([invalid]) => invalid).map(([, code]) => code)
  if (invalid) {
    repaired = true
    if (unsupported) {
      answer = '当前没有足够的资料支持这一说法，暂时无法确认。'
      answerMode = 'local'; sources = []; evidence = { status: 'unavailable', missing: ['缺少能支持该结论的资料。'] }
    } else if (intent === 'catalog_recommendation') {
      const selection = selectRecommendations(allowedProducts || [], conditions, query)
      answer = `我重新按当前条件整理了一遍，先给你这些选择。\n\n${recommendationAnswer(selection, conditions)}`
      answerMode = 'local'; sources = []; evidence = { status: selection.length ? 'answered' : 'unavailable', missing: selection.length ? [] : ['没有符合当前硬条件的站内候选。'] }
    } else if (currentFactAnsweredWithoutEvidence || searchClaimWithoutSource || searchOnBlockedIntent) {
      answer = '这项当前信息没有可用且相关的检索来源，我暂时无法确认；不会用旧知识或推测代替。'
      answerMode = 'search'; sources = []; evidence = { status: 'unavailable', missing: ['缺少与当前问题相关的可用来源。'], retrievalStatus: 'no_sources' }
    } else if (rejectedLiner) {
      answer = '可以直接跳过眼线；本次不建议用其他画法绕过你的选择。'
      answerMode = 'local'; sources = []; evidence = { status: 'partial', missing: ['已保留你不画眼线的选择，其他内容请补充明确对象后再看。'] }
    } else {
      answer = '这一项里的商品或引用我暂时确认不了；请补充明确对象，或稍后再试。'
      answerMode = 'clarification'; sources = []; evidence = { status: 'unavailable', missing: ['回答结果未通过商品、来源或内容检查。'] }
    }
  }
  const productIds = [...new Set([...answer.matchAll(/\[\[PRODUCT:([^\]]+)\]\]/g)].map((m) => m[1]))].slice(0, 6)
  let status = evidence.status || (answerMode === 'clarification' ? 'clarification' : 'answered')
  let missing = evidence.missing || (answerMode === 'clarification' ? ['需要补充明确的对象或条件。'] : [])
  if (status === 'answered' && missing.length) status = 'partial'
  const declined = require('../../../src/data/product-policy.js').declinesRecommendation(query)
  if (intent === 'catalog_recommendation' && !declined && !productIds.length && answerMode !== 'clarification') {
    status = 'unavailable'; missing = ['没有找到同时符合当前条件的选择，可以调整条件后再试。']
  }
  const rows = [...(evidence.claims || [])]
  for (const source of sources.filter(s => s.kind === 'weather')) {
    for (const line of answer.split(/[。\n]/).filter(t => /气温|天气：|风力：|降雨概率：/.test(t))) {
      rows.push(excerptClaim(source, line, 'weather'))
    }
  }
  for (const id of productIds) {
    const item = allowedProducts?.find(p => p.id === id)
    if (item && ['catalog_recommendation', 'makeup_plan', 'beauty_knowledge'].includes(intent)) {
      const name = item.brand + ' ' + item.name
      const match = evidence.selection?.find(entry => entry.product.id === id)
      const criteria = match?.evidence.filter(text => answer.includes(text)) || []
      const historical = criteria.some(text => text.includes('参考价')) && match.priceRecord
      const label = [name, ...criteria, historical && ('历史记录 ' + (historical.verifiedAt || '日期未确认')),
        '筛选标签供参考，实际效果需试用'].filter(Boolean).join(' · ')
      rows.push({ kind: 'selection', status: 'rule', productId: id, label, text: answer.includes(name) ? name : '[[PRODUCT:' + id + ']]',
        evidenceIds: match?.attributeEvidenceIds || [id + ':catalog'], sourceIds: historical ? [historical.sourceId] : [id + ':catalog'] })
    }
  }
  const projection = projectClaims({ answer, rows, status, missing, sources, answerMode })
  if (!projection) return { answer: '本次依据已失效，请重新提问。', answerMode: 'local', sources: [], evidence: {},
    repaired: true, issues: ['INVALID_SOURCE'], coverage: { question: query, intent, status: 'unavailable', productIds: [], knowledgeIds: [], missing: ['依据失效。'] } }
  return { answer, answerMode, sources, evidence, repaired, issues, grounded: projection.internal,
    coverage: { question: query, intent, status, knowledgeIds: evidence.knowledgeIds || [], productIds, missing,
      ...(projection.attribution.length ? { attribution: projection.attribution } : {}) } }
}
module.exports = { checkAnswer, safeSource }
