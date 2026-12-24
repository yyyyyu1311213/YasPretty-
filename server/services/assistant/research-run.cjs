const { searchSources } = require('./tools.cjs')
const { definitions } = require('./tool-registry.cjs')
const { planResearch } = require('./research-plan.cjs')
const { inspect, distinct, conflictPair, citation } = require('./external-source.cjs')
const { filterProductResearchResults } = require('./research-request.cjs')
const { officialResearchDomains } = require('./product-research-policy.cjs')
const { extractResearch, researchMessages, noChangeEvidenceAnswer, cleanExcerpt } = require('./research-answer.cjs')
const { searchFallbackAnswer } = require('./response.cjs')
const { knowledgeStore } = require('../../knowledge/knowledge-index.cjs')
const { shanghaiDate } = require('../../providers/external-policy.cjs')
const gaps = { stale:'资料日期超出范围或时效已过。', undated:'缺少可确认的发布或事件日期。',
  blocked:'链接或内容不符合使用条件。', invalid:'资料字段不完整。', entity:'对象、版本或批次无法对应。',
  insufficient:'摘要不足以支持该问题。', irrelevant:'摘要与问题不符。' }

async function runResearch({ question, clock, product, facts, provider, scope, context, reply, cache, live }) {
  const plan = planResearch(question,clock(),{product, subject:context.subject})
  if (plan.clarification.length) return reply('请补充' + plan.clarification.join('、') + '，再核对资料。','clarification')
  const { topic, variant, time } = plan
  const scopeText = '检索范围为' + time.label + '。'
  const revision = live().revision
  const key = JSON.stringify([revision,provider.searchEngineName,plan.key])
  const cached = context.researchCache?.get(key) || cache.get(key,+clock())
  let rows = [], failure, gap
  const current = () => live().revision === revision && shanghaiDate(clock()) === time.asOf &&
    rows.every(r=>live().allowed(r.url) && Date.parse(r.expiresAt) > +clock())
  const unavailable = (message,status,items=[])=>reply((cached?'复用缓存，保留原获取时间。':'')+scopeText + message,'search',items.map(citation),true,null,
    { status:'unavailable', missing:[message], retrievalStatus:status })
  const changed = () => unavailable('检索资料已变化或过期，本次无法确认。','sources_rejected')
  if (cached && cached.expiresAt > +clock()) {
    rows = scope.sync('search',{...definitions.search,remote:false},plan.query,
      ()=>cached.rows.map(row=>({...row,cached:true})))
  } else {
    const isProduct = product && topic !== 'recall' && topic !== 'regulation'
    const link = isProduct && facts.productLink(product.id || product.productId,{
      ...variant,sku:variant.sku ?? undefined,version:variant.version ?? undefined })
    try {
      rows = await searchSources(provider,plan.query,{
        ...plan.options, count:plan.budget.results, ...(isProduct ? {domains:officialResearchDomains()} : {}),
        acceptResults(results) {
          const view = live()
          const sources = knowledgeStore.read().data.sources
          const accepted = results.slice(0,plan.budget.results).flatMap(raw=>{
            const checked = inspect(cleanExcerpt(raw),plan,+clock(),view,sources)
            if (!checked.row) { gap = checked.gap; return [] }
            return [checked.row]
          })
          if (!isProduct) return accepted
          return filterProductResearchResults(accepted,product,question,[link].filter(Boolean))
            .map(r=>({...r,type:'flagship',identity:'registered'}))
        },
      })
      // Coalesce identical subquestions inside this request only, including a completed empty selection.
      context.researchCache?.set(key,{rows,expiresAt:Math.min(...rows.map(r=>Date.parse(r.expiresAt)))})
    } catch (error) {
      if (/^EXECUTION_/.test(error.code)) throw error
      failure = error
    }
  }
  if (!current()) return changed()
  if (!rows.length) {
    const empty = failure?.code === 'SEARCH_EMPTY'
    const message = failure
      ? '这次没查到可用的可靠来源，当前无法确认这项时效信息。' +
        (empty ? '本次范围没有可用结果。' : failure.code==='PROVIDER_AUTH_ERROR' ? '服务权限不足。' : '查询服务暂时不可用，请稍后重试。')
      : plan.date ? '现在没有查到目标日期的可靠来源，请稍后重试或调整日期；我不会把旧资料当作今日结果。'
      : product && topic !== 'recall' ? '现在没有查到能确认相关事实的受控官方旗舰店同版本直接商品页，相关信息仍待核验。'
      : (gaps[gap] || '现在没有查到足以回答该问题的可靠来源。')
    return unavailable(message + (topic==='recall' ? '不能据此判断没有召回或产品安全。' : ''),
      failure && (!empty || !['recall','regulation'].includes(topic)) ? 'search_failed' : gap==='blocked' ? 'sources_rejected' : 'no_sources')
  }
  const conflict = conflictPair(rows,topic)
  if (conflict.length) {
    const message = '摘要存在冲突或更正，不能确认当前结论。请核对原公告及后续撤销范围。'
    const claims = conflict.map(r=>require('./grounding.cjs').excerptClaim(r,r.content))
    const quotes = conflict.map((r,i)=>r.publishDate+' · '+r.content+' ['+(i+1)+']').join('\n')
    return reply(scopeText+message+'\n'+quotes,'search',conflict.map(citation),true,null,
      {status:'unavailable',missing:[message],retrievalStatus:'source_conflict',claims})
  }
  rows = distinct(rows)
  if (product && topic==='formula_change' && !rows.some(r=>r.evidenceKind==='change_evidence')) {
    return reply(noChangeEvidenceAnswer(rows),'search',rows.map(citation),true,null,
      {status:'partial',scopeOnly:true,retrievalStatus:'source_excerpt_fallback',missing:['本次检索未找到可核验的改版或配方变化公告。']})
  }
  let result
  try {
    const prompt = /^(?:请|帮我)?(?:联网)?(?:搜索|查)?(?:今天|今日|最近|最新)?的?(?:彩妆|美妆|护肤|粉底液?)(?:新品|成分|新闻)(?:，并给出来源)?[？?]?$/.test(question) ? question : plan.query
    const raw = await provider.chat(researchMessages(prompt,rows),{timeoutMs:12000,maxAttempts:1})
    if (!current()) return changed()
    result = extractResearch(raw,rows,question)
  } catch (error) {
    if (error.code === 'EXECUTION_CANCELLED') throw error
    if (!current()) return changed()
    return unavailable(searchFallbackAnswer(rows),'source_excerpt_fallback',rows)
  }
  const note = topic==='recall' ? '仅列来源提及的范围，未确认其他产品、批次、地区或后续变化。'
    : topic==='regulation' ? '摘要不能单独证明现行效力。' : '仅覆盖所列摘录。'
  const response = reply((cached?'复用缓存，保留原获取时间。':'')+scopeText+'\n'+result.answer+'\n'+note,
    'search',result.used.map(citation),true,null,{claims:result.claims,status:'partial',
      retrievalStatus:'source_excerpt_fallback',missing:[note+'未独立核验网页事实。']})
  context.execution.check()
  if (!cached && current() && response.sources.length && rows.every(r=>r.identity!=='unconfirmed') &&
    ['recall','regulation'].includes(topic)) {
    cache.set(key,{rows,expiresAt:Math.min(...rows.map(r=>Date.parse(r.expiresAt)))})
  }
  return response
}
module.exports = { runResearch }
