import { applicable, eligible, sensitiveConflict, requestedForm, ingredientExclusion, hardAttributeGap, candidateContext } from '../../data/product-policy.js'

export const RULE_VERSION = 'recommendation.v9.1'
export const WEIGHTS = Object.freeze({ skin:20, finish:16, scene:10, wear:7, coverage:6 })
export function moneyCents(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null
  const m = String(value).match(/^(\d+)(?:\.(\d{1,2}))?$/)
  if (!m) return null
  const n = BigInt(m[1])*100n + BigInt((m[2] || '').padEnd(2,'0'))
  return n <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(n) : null
}
export const normalizeBrand = v => String(v || '').normalize('NFKC').toLowerCase().replace(/[.\s·'’]/g,'').replace(/^(?:est[ée]elauder|雅诗兰黛)$/,'雅诗兰黛')
export function requestedQuantity(query='', conditions={}) {
  if (conditions.productsDenied || /(?:不要|不用|无需|不需要)(?:推荐)?(?:商品|产品)|只要教程/.test(query)) return { primary:0, alternatives:0 }
  const number = v => ({一:1,二:2,两:2,三:3}[v] || Number(v))
  const explicit = query.match(/(?:推荐|给我|只留|只要|选|比较|对比)\s*([一二两三123])\s*(?:款|个)/) || query.match(/([一二两三123])\s*款(?:比较|对比|主选)/)
  const alt = query.match(/([一二两123])\s*(?:个|款)?备选/)
  const total = explicit ? number(explicit[1]) : /最符合|换一款/.test(query) ? 1 : Number.isInteger(conditions.requestedCount) ? conditions.requestedCount : 3
  return { primary: Math.max(0,Math.min(3,total)), alternatives:alt ? Math.min(2,number(alt[1])) : 0 }
}
export function normalizeRequest(conditions={}, query='', use='recommend') {
  const c=conditions
  const limits = [c.itemBudget, c.totalBudget, c.budget > 0 ? c.budget : null].filter(v => v != null)
  return { ...c, query, use,
    skinValues:c.skinValues?.length ? c.skinValues : c.skin && c.skin!=='unknown' ? [c.skin] : [],
    categories:c.categories?.length ? c.categories : c.category ? [c.category] : [],
    finishes:c.finishes || (c.finish ? [c.finish] : []),
    budgetLimit:c.zeroBudget ? 0 : limits.length ? Math.min(...limits) : null,
    quantity:requestedQuantity(query,c),
  }
}
export function filterReasons(p,c) {
  const reasons=[]
  if (!eligible(p,c.use)) reasons.push('eligibility')
  if (c.productsDenied || c.quantity.primary===0) reasons.push('products_declined')
  if (c.categories.length && !c.categories.includes(p.category)) reasons.push('category')
  if (c.brands?.length && !c.brands.some(b=>normalizeBrand(b)===normalizeBrand(p.brand))) reasons.push('brand_required')
  if (c.excludedBrands?.some(b=>normalizeBrand(b)===normalizeBrand(p.brand))) reasons.push('brand_excluded')
  if (c.productIds?.length && !c.productIds.includes(p.id) || c.excludedProductIds?.includes(p.id)) reasons.push('identity')
  const price=moneyCents(p.price)
  if (c.use==='plan' && price===null || c.budgetLimit!==null && (price===null || moneyCents(c.budgetLimit)===null || price>moneyCents(c.budgetLimit))) reasons.push('price')
  if (c.baseBudget != null && ['粉底液','气垫','素颜霜'].includes(p.category)
    && (price===null || moneyCents(c.baseBudget)===null || price>moneyCents(c.baseBudget))) reasons.push('base_price')
  if (applicable(p,'skins') && c.skinValues.length && !c.skinValues.some(s=>p.skins?.includes(s))) reasons.push('skin')
  if (sensitiveConflict(p,c.sensitive || c.skinValues.includes('敏感肌'))) reasons.push('sensitive_conflict')
  if (c.sensitive && applicable(p,'skins') && !p.skins?.includes('敏感肌')) reasons.push('sensitive_gap')
  if (c.sensitivities?.length || c.excludedIngredients?.length || ingredientExclusion(c.query)) reasons.push('ingredient_gap')
  if (c.excludedFinishes?.some(v=>[p.name,p.texture,p.finish].some(x=>x?.includes(v)))) reasons.push('rejected_attribute')
  if (c.requiredFinishes?.length && applicable(p,'finish') && !c.requiredFinishes.includes(p.finish)) reasons.push('required_finish')
  if (c.rejectedActions?.includes(p.category)) reasons.push('rejected_action')
  if (!requestedForm(p,[c.query,c.form,c.color].filter(Boolean).join(' '))) reasons.push('form')
  if (hardAttributeGap(c.query)) reasons.push('unsupported_requirement')
  return [...new Set(reasons)]
}
export function scoreCandidate(p,c) {
  const matchedConditions=[], unmatchedConditions=[], unknownConditions=[], contributions=[]
  const add=(field,ok,weight,label,known=true)=>{
    if (!known) { unknownConditions.push(field); return }
    if (ok) { matchedConditions.push(label); contributions.push({field,points:weight,evidenceId:p.id+':catalog'}) }
    else unmatchedConditions.push(field)
  }
  if(c.skinValues.length && applicable(p,'skins')) add('skins',c.skinValues.some(s=>p.skins?.includes(s)),WEIGHTS.skin,'适用肤质记录包含'+c.skinValues.filter(v=>p.skins?.includes(v)).join('、'),p.skins?.length>0)
  if(c.finishes.length && applicable(p,'finish')) add('finish',c.finishes.includes(p.finish),WEIGHTS.finish,'符合妆效偏好 '+p.finish,!!p.finish&&!/待核验|未知/.test(p.finish))
  if(c.scene) add('scene',p.scenes?.includes(c.scene),WEIGHTS.scene,'场景记录包含 '+c.scene,p.scenes?.length>0)
  if(c.wearHours || c.longWear) add('wear',p.wear>=(c.wearHours || 8),WEIGHTS.wear,'参考持妆 '+p.wear+' 小时，编辑记录仅供对照，非效果保证',applicable(p,'wear')&&Number.isFinite(p.wear))
  if(c.coverage && applicable(p,'coverage')) add('coverage',p.coverage===c.coverage,WEIGHTS.coverage,'符合遮盖偏好 '+p.coverage,!!p.coverage)
  if(c.categories.length) matchedConditions.push('品类为'+p.category)
  if(c.budgetLimit!==null) matchedConditions.push('参考价在预算内')
  const preference = c.productPreferences?.find(entry => entry.productId === p.id)?.preference
  const personalPreference = preference === 'prefer' ? 1 : preference === 'less' ? -1 : 0
  if (personalPreference) matchedConditions.push('本人确认反馈为' + (personalPreference > 0 ? '更偏好，同分时优先' : '较少考虑，同分时后排') + '，仅作个人偏好')
  const context=candidateContext(p,matchedConditions)
  const labels={scene:'场景',finish:'妆效',wear:'参考持妆',coverage:'遮盖',skins:'肤质'}
  const tradeoffs=[...unmatchedConditions.map(v=>'资料未匹配偏好 '+labels[v]),...unknownConditions.map(v=>'资料缺少 '+labels[v])].slice(0,8)
  return { ...context, personalPreference, ruleVersion:RULE_VERSION, score:contributions.reduce((n,x)=>n+x.points,0), matchedConditions:matchedConditions.slice(0,8), unmatchedConditions,
    unknownConditions:[...new Set([...context.unknownConditions,...unknownConditions])].slice(0,30), contributions, tradeoffs }
}
export function rankCandidates(products,conditions={},query='',use='recommend') {
  const request=normalizeRequest(conditions,query,use)
  const trace=products.map(product=>({product,reasons:filterReasons(product,request)}))
  const ranked=trace.filter(x=>!x.reasons.length).map(({product})=>{const detail=scoreCandidate(product,request);return {product,...detail,evidence:detail.matchedConditions}})
    .sort((a,b)=>b.score-a.score || b.personalPreference-a.personalPreference) // Confirmed feedback only breaks equal rule scores.
  return {request,trace,ranked}
}
export function selectRecommendations(products,conditions={},query='') {
  const {ranked,request}=rankCandidates(products,conditions,query)
  const seen=new Set()
  return ranked.filter(x=>{const id=x.product.id;if(seen.has(id))return false;seen.add(id);return true})
    .slice(0,Math.min(3,request.quantity.primary+request.quantity.alternatives)).map((x,i)=>({...x,role:i<request.quantity.primary?'primary':'alternative'}))
}
