const { eligible, hardAttributeGap, sensitiveConflict, ingredientExclusion, requestedForm, candidateContext } = require('../../../src/data/product-policy.js')
const { extractSpendingLimit } = require('../../../src/features/assistant/profileUtils.js')
const needs = {
  粉底液:/粉底|底妆/,气垫:/气垫/,遮瑕:/遮瑕|痘印|黑眼圈/,散粉:/散粉|定妆(?:粉)?/,隔离:/隔离/,
  眉妆:/画眉|眉毛|眉笔|眉粉|眉刷|眉形/,眼影:/眼影|眼窝/,眼线:/眼线/,睫毛膏:/睫毛/,
  腮红:/腮红/,唇妆:/全唇|唇部上色|唇妆|口红|唇膏|唇釉|唇泥/,修容:/修容|鼻影/,素颜霜:/素颜霜/,有色面霜:/有色面霜/,
}
// Intersect the user's need with the retrieved technique and the already hard-filtered pool.
function matchTechnique(entries,text,pool) {
  if (!/(?:推荐|有没有|搭配|配套|有哪些|选购|用什么).{0,12}(?:商品|产品|单品|买|粉底|眉笔|眉粉|遮瑕|眼影|腮红|眼线|口红|唇|睫毛|散粉|修容|气垫|隔离)/.test(text)
    || /(?:不|无需|别|不要|不用|拒绝).{0,5}(?:推荐|商品|产品|购买)|只.{0,3}(?:教程|手法)/.test(text)) return {note:'',matches:[]}
  const limit = extractSpendingLimit(text)
  const matches=[]
  for (const p of pool) {
    const rule=needs[p.category]
    if (!rule?.test(text) || !eligible(p,'recommend') || hardAttributeGap(text) || sensitiveConflict(p,/敏感肌/.test(text)) || ingredientExclusion(text) || !requestedForm(p,text)) continue
    if (limit !== undefined && (!Number.isFinite(p.price) || p.price>limit)) continue
    const ids=entries.filter(e=>rule.test([e.title,...(e.tags || []),...e.techniques].join(' '))).map(e=>e.id)
    if (ids.length) matches.push({ product:p,...candidateContext(p,['手法所需品类为'+p.category],ids) })
    if (matches.length>=Math.min(2,require('../../../src/features/recommendation/engine.js').requestedQuantity(text).primary)) break
  }
  const note=matches.length ? '\n\n按上述手法匹配站内品类，具体妆效需试用：\n'+matches.map(({product:p})=>
    p.category+' · '+p.brand+' '+p.name+' [[PRODUCT:'+p.id+']]').join('\n') : '\n\n暂无符合条件且资料足够的商品，可以先参考上述手法。'
  return {matches,note}
}
module.exports={matchTechnique}
