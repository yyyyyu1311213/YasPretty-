const { selectRecommendations } = require('./tools.cjs')
const { recommendationAnswer } = require('./response.cjs')
const { sourceKey } = require('./tool-registry.cjs')

function checkAnswer({ answer, answerMode, sources, evidence, intent, query, products, allowedProducts, conditions = {}, sourceKeys }) {
  let repaired = false
  const allowed = new Set((allowedProducts || []).map((p) => p.id))
  const ids = [...new Set([...String(answer).matchAll(/\[\[PRODUCT:([^\]]+)\]\]/g)].map((m) => m[1]))]
  const validIds = new Set(products.map((p) => p.id))
  const invalidProduct = ids.some((id) => !validIds.has(id) || !allowed.has(id))
  const invalidName = ['catalog_recommendation', 'product_comparison', 'product_fact'].includes(intent)
    && products.some((p) => !allowed.has(p.id) && p.name.length > 2 && answer.includes(p.name)
      && !(allowedProducts || []).some((chosen) => chosen.name.includes(p.name)))
  const invalidCitation = [...String(answer).matchAll(/\[(\d+)\]/g)].some((m) => Number(m[1]) < 1 || Number(m[1]) > sources.length)
  const citedUrls = new Set(sources.map((source) => source.url))
  const inventedUrl = [...String(answer).matchAll(/https?:\/\/[^\s<>()\[\]，。；！？”]+/g)].some(([url]) => !citedUrls.has(url))
  const invalidSource = sources.some((s) => sourceKeys && !sourceKeys.has(sourceKey(s))
    || s.url !== null && (() => { try { return !['https:', 'http:'].includes(new URL(s.url).protocol) } catch { return true } })())
  // Detect a small verifiable exclusion family; this is not a semantic truth oracle.
  const actionText = String(answer).replace(/(?:不(?:必|用|需要|建议)?|无需|不要|不能|跳过|省略)[^，。；！？\n]{0,12}?(?:内眼线|外眼线|眼线)/g, '')
  const rejectedLiner = (/不(?:想|要|接受|喜欢).{0,4}(?:画)?眼线/.test(query) || conditions.rejectedActions?.includes('眼线'))
    && /(?:可以|建议|试试|改用|改成|用)[^，。；！？\n]{0,12}(?:眼线|内眼线|外眼线|眼影.{0,4}眼线)/.test(actionText)
  const invalid = !String(answer).trim() || invalidProduct || invalidName || invalidCitation || invalidSource || inventedUrl || rejectedLiner
  const issues = [[!String(answer).trim(), 'EMPTY_ANSWER'], [invalidProduct || invalidName, 'INVALID_PRODUCT'],
    [invalidCitation || invalidSource || inventedUrl, 'INVALID_SOURCE'], [rejectedLiner, 'REJECTED_ACTION']].filter(([invalid]) => invalid).map(([, code]) => code)
  if (invalid) {
    repaired = true
    if (intent === 'catalog_recommendation') {
      const selection = selectRecommendations(products, conditions, query)
      answer = `智能回答未通过检查，已根据当前条件重新读取站内候选。\n\n${recommendationAnswer(selection, conditions)}`
      answerMode = 'local'; sources = []; evidence = { status: selection.length ? 'answered' : 'unavailable', missing: selection.length ? [] : ['没有符合当前硬条件的站内候选。'] }
    } else if (rejectedLiner) {
      answer = '可以直接跳过眼线；本次不建议用其他画法绕过你的选择。'
      answerMode = 'local'; sources = []; evidence = { status: 'partial', missing: ['已保留拒绝眼线的条件；原回答的其他结论未通过检查，尚未完成。'] }
    } else {
      answer = '这一项回答中的商品或引用未通过检查，当前无法确认，尚未完成；请补充明确对象或稍后重试。'
      answerMode = 'clarification'; sources = []; evidence = { status: 'unavailable', missing: ['回答结果未通过商品、来源或内容检查。'] }
    }
  }
  const productIds = [...new Set([...answer.matchAll(/\[\[PRODUCT:([^\]]+)\]\]/g)].map((m) => m[1]))].slice(0, 6)
  let status = evidence.status || (answerMode === 'clarification' ? 'clarification' : 'answered')
  let missing = evidence.missing || (answerMode === 'clarification' ? ['需要补充明确的对象或条件，当前尚未完成回答。'] : [])
  if (status === 'answered' && missing.length) status = 'partial'
  if (intent === 'catalog_recommendation' && !productIds.length && answerMode !== 'clarification') {
    status = 'unavailable'; missing = ['没有找到同时符合当前硬条件的站内候选；可以调整条件后再试。']
  }
  return { answer, answerMode, sources, evidence, repaired, issues,
    coverage: { question: query, intent, status, knowledgeIds: evidence.knowledgeIds || [], productIds, missing } }
}
module.exports = { checkAnswer }
