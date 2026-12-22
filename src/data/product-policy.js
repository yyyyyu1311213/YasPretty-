import offers from './manual-offers.json' with {type:'json'}

export function manualOffer(p) {
  const row=offers[p?.id]
  return row && row.n===p.archive?.n && row.name===p.name && row.version===(p.officialProductName || p.name) ? row : null
}

export function matchesManualUrl(productId, version, url) {
  const row=offers[productId]
  return Boolean(row && row.version===version && row.url===url)
}

// R.111: "optional" describes applicability, never an observed property.
export const attributes = {
  粉底液: ['oxidation','texture','finish','coverage','skins','tools','shades','wear'],
  气垫: ['oxidation','refill','saleUnit','packagingContents','finish','shades','touchUp','tools','skins','wear','coverage'],
  遮瑕: ['form','application_site','shades','texture','coverage','tools','usage_method','skins','wear'],
  散粉: ['form','shades','transparency','finish','application_site','usage_method','skins'],
  素颜霜: ['form','correction','texture','usage_method','cautions'],
  隔离: ['form','sequence','correction','texture','application_site','efficacy'],
  有色面霜: ['form','texture','shades','usage_method','finish','skins','coverage'],
  眉妆: ['form','shades','tip','brush','usage_method'],
  眼影: ['palette','shades','finish','texture','application_site'],
  眼线: ['form','shades','tip','waterproof','removal','cautions'],
  睫毛膏: ['brush','shades','form','length','volume','waterproof','usage_method','removal'],
  腮红: ['form','shades','finish','texture','usage_method','tools'],
  唇妆: ['form','shades','finish','texture','usage_method','cautions'],
  修容: ['form','texture','shades','application_site','tools'],
}
export function applicability(category, field) {
  const list = attributes[category]
  if (!list) return 'unknown'
  if (['shades','ingredients','filingNumber','efficacy','price','specification','netContent','purchaseLink'].includes(field)) return 'variant'
  if (list.includes(field)) return 'usual'
  return ['coverage','skins','wear','refill','finish','oxidation'].includes(field) ? 'not_applicable' : 'optional'
}

export const applicable = (p,field) => applicability(p.category,field) !== 'not_applicable'

export function eligible(p, use='display') {
  // The project owner confirmed that every catalog image may be displayed.
  // Fact, recommendation and purchase eligibility remain independently gated.
  if (use==='image') return Boolean(p?.image) && !['rejected','denied'].includes(p.imageAuthorizationStatus)
  if (!p || (p.publicStatus && !p.publicStatus.startsWith('public_')) || p.archive?.identity==='conflict') return false
  if (use==='display') return true
  if (p.archive?.specConflict || p.factVerificationStatus==='rejected') return false
  if (use==='purchase') return !p.archive?.salesConflict || Boolean(manualOffer(p))
  if (p.archive?.salesConflict) return false
  if (use==='compare') return true
  if (p.recommendationReady===false) return false
  if (p.archive?.flags?.includes('注销记录')) {
    const approval=p.archive.manualRecommendation
    const offer=manualOffer(p)
    if (!approval || !offer || approval.itemId!==p.archive.itemId || approval.specification!==offer.specification
      || p.specification!==offer.specification || p.factVerificationStatus!=='verified') return false
  }
  if (use==='shade') return p.shadeRecommendationReady===true
  if (use==='plan') return Number.isFinite(p.price)
  if (use==='visual') return (!p.archive || eligible(p,'image')) && p.recommendationReady===true && p.factVerificationStatus==='verified'
    && Boolean(p.publicStatus?.startsWith('public_') && p.informationSources?.length)
  return use==='recommend'
}

export function parameterValues(record) {
  const values={}
  for (const f of record?.parameterFacts || []) {
    const key=/防水/.test(f.label) ? 'waterproof' : /质地/.test(f.label) ? 'texture'
      : /笔头|线条粗细/.test(f.label) ? 'tip' : f.label==='颜色数' ? 'palette'
      : /商品类别|产品分类/.test(f.label) ? 'form' : null
    if (key && f.value) values[key]=f.value
  }
  return values
}
export function listedShades(p) {
  return (p.shades || []).filter(s=>s.verificationStatus==='verified_parameter_screenshot').map(s=>({
    ...s, name:s.name.replace(/[（(][^()（）]*(?:肤色推荐|适合.{0,6}肤色|店长主推)[）)]?$/,'').trim(),
    badge:'',sourceLabel:'历史参数截图记录，实际效果因人而异',
  }))
}
export function hardAttributeGap(text) {
  return /(?:必须|一定要|只要|务必|要求|保证).{0,8}(?:防水|持妆|不脱妆|哑光|保湿|无刺激|不致痘|敏感肌|高遮瑕|小时|色号|黑色|棕色|灰色|裸色|红色|粉色)/.test(text)
}
export function sensitiveConflict(p,enabled) {
  return Boolean(enabled && p.sensitiveExcluded)
}
export const unspecifiedOrigin = value => /^其他\s*\/\s*other|未明确具体产地|具体产地未明确/i.test(value || '')
export const unresolvedOrigin = (p, value) => p.archive?.salesConflict || p.archive?.originUnconfirmed || p.archive?.flags?.includes('产地字段冲突') || unspecifiedOrigin(value)
export function publicCatalog(products) {
  return products.filter(p=>eligible(p)).map(p=>{
    if (!p.archive) return p
    const listed=listedShades(p)
    if (listed.length && listed.some((s,i)=>s.name!==p.shades[i]?.name || p.shades[i].badge)) p={...p,shades:listed}
    if (unresolvedOrigin(p,p.madeIn)) p={...p,madeIn:'暂无记录',originPending:true}
    if (p.archive.salesConflict) return { ...p,shades:[],colorDisplay:'未单独列示',pros:[],informationSources:[],
      specification:manualOffer(p)?.specification ?? null,price:null,priceLabel:'暂无参考价',priceVerifiedAt:null,
      recommendationReady:false,cardTags:['素颜霜'],cardNote:p.archive.flags[0] }
    if (p.archive.imageMismatch) p={...p,cardTags:['第四代','50g 单瓶'],
      priceLabel:p.price+' 元（历史优惠前价）',cardNote:'第四代盈亮元气霜，按淘宝参数截图收录 50g 单瓶。'}
    if (p.archive.n===43) p={...p,cardTags:['面部打底','素颜霜'],cardNote:'日常面部轻妆可先局部试用，再少量薄涂。'}
    if (p.archive.specConflict) p={...p,specification:null,pros:p.pros?.filter(t=>!t.includes('规格')) || []}
    return p
  })
}

export function directItem(value) {
  try {
    const u = new URL(value)
    if (u.protocol!=='https:' || u.username || u.password || u.port || !['detail.tmall.com','item.taobao.com'].includes(u.hostname)
      || u.pathname!=='/item.htm' || u.searchParams.getAll('id').length!==1 || !/^\d+$/.test(u.searchParams.get('id') || '')) return null
    return u.origin+'/item.htm?id='+u.searchParams.get('id')
  } catch { return null }
}
export function purchase(p, verification={}) {
  const { reviewedFacts:r, commerce:c }=verification
  const row=manualOffer(p)
  if (row) {
    if (!eligible(p,'purchase') || verification.productId!==p.id || r?.productName!==row.name
      || (r.productId && r.productId!==p.id) || r.productMatch===false || r.sku || c?.sku
      || [r.version,r.officialProductName,c?.version].some(v=>v && v!==row.version)
      || r.reviewStatus!=='verified'
      || c?.status!=='verified' || c.officialStoreFlag!==row.flag
      || [c,r].some(v=>v.officialStoreName!==row.store || v.verifiedAt!==row.date || v.productUrl!==row.url)
      || p.archive.itemId!==new URL(row.url).searchParams.get('id')) return null
    return row.url
  }
  if (offers[p?.id]) return null
  const url=directItem(c?.productUrl)
  const version=p.officialProductName || p.name
  if (!url || !eligible(p,'purchase') || verification.productId!==p.id || r?.productName!==p.name
    || (r.productId && r.productId!==p.id) || r.reviewStatus!=='verified' || r.productMatch===false
    || [r.version,r.officialProductName,c.version].some(v=>v && v!==version)
    || c.status!=='verified' || c.officialStoreFlag!=='是' || !c.officialStoreName
    || (c.sku && c.sku!==r.sku) || [c.verifiedAt,r.verifiedAt].some(d=>!/^\d{4}-\d{2}-\d{2}$/.test(d))
    || (verification.issues || []).some(i=>/品牌.*(?:拼写|不一致|归属)|店铺.*拼写/.test(i))
    || p.archive?.flags?.includes('店名写法不同，未重新确认')
    || (p.archive && (p.archive.itemId!==new URL(url).searchParams.get('id') || !c.officialMarkerType
      || !c.officialStoreName.includes('旗舰店') || c.officialStoreName!==r.officialStoreName))
    || [c.productUrl,r.productUrl].some(v=>v && (directItem(v)!==url || new URL(v).searchParams.has('skuId')))) return null
  return url
}
export function commercial(p,r) {
  const blocked = p.archive?.salesConflict
  const amount = !blocked && Number.isFinite(p.price) ? p.price : null
  const spec = p.archive?.specConflict ? null : manualOffer(p)?.specification ?? r?.specification ?? p.specification
  const specLabel = p.archive?.flags?.includes('规格缺单位') ? spec+'（原表未注明单位）'
    : p.archive?.shadeDependentSpec ? spec+'（其他色号可能不同）' : spec
  const date=amount===null ? null : p.priceVerifiedAt || null
  const status=blocked?'conflict':amount===null?'unknown':date?'recorded':'pending'
  const sourceId=p.id+(p.archive?.sourceKind==='taobao_parameters'?':screenshot':manualOffer(p)?':historical':':manual')
  const priceRecord=amount===null ? null : {productId:p.id,variantId:p.id+':catalog',sku:null,amount,currency:p.priceCurrency || 'CNY',
    priceType:'historical_reference',verifiedAt:date,sourceId,evidenceIds:[sourceId],status,limitations:['历史参考价，不代表当前成交价。']}
  return {amount,spec,specLabel,date,status,priceRecord}
}
export function archiveValues(p) {
  const a = p.archive
  if (!a || !eligible(p)) return {}
  return { ...a.fields,
    versions:a.variants.map(v=>[v.code,v.shade,v.number].filter(Boolean).join(' ')).join('、') || null,
    efficacy:a.claims.map(c=>c.topic+'（'+c.type+'摘要'+(Number.isInteger(c.participants)?'，'+c.participants+'人':'')+'）').join('、') || null,
    ingredientScope:a.ingredientRows ? '有部分成分名称记录，完整性及当前配方未确认' : null }
}
export const declinesRecommendation = text => /^(?:请)?(?:不要|不用|别|无需|不需要|不想要)\s*(?:再|给我)?推荐[^，。；,;]*[。！!？?]?$/.test(String(text).trim())
export function requestedForm(p,text) {
  if (declinesRecommendation(text)) return false
  // Legacy numeric zero means no budget supplied. An explicit zero-price request is different.
  if (/(?:预算|不超过|最多)\s*(?:为|是)?\s*(?:0|零)(?:元|$|[，,。])|(?:^|[^\d.])(?:0|零)元(?:以内|以下)/.test(text)) return false
  if (/不(?:要|喜欢|想要)?哑光/.test(text) && /哑光|matte/i.test([p.name,p.finish].join(' '))) return false
  const exclusions=String(text).matchAll(/(?:不要|不用|别|无需|不需要|不想要|排除)\s*(?:再|给我)?(?:推荐|画|用)?\s*([^，。；,;\s]{1,12})/g)
  for (const [,term] of exclusions) {
    if (term.startsWith(p.category) || ['眉笔','眉粉','唇釉','唇泥','口红'].some(form=>term.startsWith(form) && p.name.includes(form))) return false
  }
  const forms = String(text).match(/眉笔|眉粉|染眉膏|眼线胶笔|眼线液|遮瑕膏|遮瑕液|唇釉|唇泥|修容笔|修容盘|液体腮红/g)
  const texture=String(text).match(/(粉状|膏状|液体|泥状)腮红/)?.[1]
  if (texture && !p.name.includes(texture) && p.parameters?.texture!==texture) return false
  const color=String(text).match(/黑色|灰棕|自然棕|烟灰|棕色|裸色|豆沙色|橘色/)?.[0]
  if (color && !listedShades(p).some(s=>s.name.includes(color))) return false
  return !forms || forms.some(form=>p.name.includes(form) || p.parameters?.form?.includes(form) || p.archive?.alias?.includes(form))
}
export const ingredientExclusion = text => /(?:不要|不含|排除|避开|不能有|无|不接受|不想要).{0,6}(?:酒精|乙醇|香精|香料|防腐剂|成分|硅油|水杨酸|烟酰胺|视黄醇|羊毛脂|滑石粉|矿物油|色素|致敏物)|(?:必须|要求|保证).{0,5}不含/.test(text)
export function candidateContext(p, matchedConditions, knowledgeEvidenceIds=[]) {
  const {priceRecord}=commercial(p)
  const applicableAttributes = attributes[p.category] || []
  const known={...p,...p.archive?.fields,...p.parameters,shades:listedShades(p)}
  const unknownConditions = applicableAttributes.filter(k=>!known[k] || known[k]==='待核验' || (Array.isArray(known[k]) && !known[k].length))
  return { productId:p.id, variantId:p.id+':catalog', unmatchedConditions:[], excludedConditions:[], tradeoffs:[], matchedConditions, applicableAttributes, unknownConditions,
    attributeEvidenceIds:[p.id+':catalog',...(p.archive && priceRecord ? [priceRecord.sourceId,...(Object.keys(p.parameters || {}).length ? [p.id+':parameters'] : [])] : [])],
    knowledgeEvidenceIds, priceRecord,
    eligibility:eligible(p,'recommend'), limitations:['妆效与使用方向为编辑参考，价格为历史记录。'] }
}
