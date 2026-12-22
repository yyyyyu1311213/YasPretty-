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
  if (!p || (p.publicStatus && !p.publicStatus.startsWith('public_')) || p.archive?.identity==='conflict') return false
  if (use==='display') return true
  if (use==='image') return Boolean(p.image && p.imageSource?.sourcePageUrl && p.imageSource?.rightsholder
    && p.imageSource?.acquiredAt && p.imageAuthorizationStatus !== 'rejected' && !p.archive?.imageMismatch
    && (!p.archive?.salesConflict || p.archive.targetImage))
  if (p.archive?.salesConflict || p.archive?.specConflict || p.factVerificationStatus==='rejected') return false
  if (use==='compare' || use==='purchase') return true
  if (p.recommendationReady===false || p.archive?.n===43) return false // Body cream, no supported facial use.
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
    badge:'',sourceLabel:'历史参数截图，当前在售与适配待核验',
  }))
}
export function hardAttributeGap(text) {
  return /(?:必须|一定要|只要|务必|要求|保证).{0,8}(?:防水|持妆|不脱妆|哑光|保湿|无刺激|不致痘|敏感肌|高遮瑕|小时|色号|黑色|棕色|灰色|裸色|红色|粉色)/.test(text)
}
export function sensitiveConflict(p,enabled) {
  return Boolean(enabled && p.sensitiveExcluded)
}
export const unspecifiedOrigin = value => /^其他\s*\/\s*other|未明确具体产地|具体产地未明确/i.test(value || '')
export const unresolvedOrigin = (p, value) => p.archive?.salesConflict || p.archive?.flags?.includes('产地字段冲突') || unspecifiedOrigin(value)
export function publicCatalog(products) {
  return products.filter(p=>eligible(p)).map(p=>{
    if (!p.archive) return p
    const listed=listedShades(p)
    if (listed.length && listed.some((s,i)=>s.name!==p.shades[i]?.name || p.shades[i].badge)) p={...p,shades:listed}
    if (unresolvedOrigin(p,p.madeIn)) p={...p,madeIn:'待核验',originPending:true}
    if (p.archive.salesConflict) return { ...p,...(eligible(p,'image') ? {} : {image:null,imageSource:null}),shades:[],colorDisplay:'待核验',pros:[],informationSources:[],
      specification:null,price:null,priceLabel:'版本待核验',priceVerifiedAt:null,
      recommendationReady:false,cardTags:['素颜霜','销售资料待核验'],cardNote:p.archive.flags[0] }
    if (p.archive.imageMismatch) p={...p,image:null,imageSource:null,cardTags:['第四代','50g 单瓶'],
      priceLabel:p.price+' 元（历史优惠前价）',cardNote:'第四代盈亮元气霜，按淘宝参数截图收录 50g 单瓶。'}
    if (p.archive.n===43) p={...p,cardTags:['身体用'],cardNote:'归档样本为身体素颜霜，未确认适合用于面部。'}
    if (p.archive.specConflict || p.archive.flags.includes('规格缺单位') || p.archive.shadeDependentSpec) p={...p,specification:null,pros:p.pros?.filter(t=>!t.includes('规格')) || []}
    return eligible(p,'image') ? p : {...p,image:null}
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
  const spec = p.archive?.specConflict || p.archive?.flags?.includes('规格缺单位') || p.archive?.shadeDependentSpec ? null : r?.specification || p.specification
  const date=amount===null ? null : p.priceVerifiedAt || null
  const status=blocked?'conflict':amount===null?'unknown':date?'recorded':'pending'
  const sourceId=p.id+(p.archive?.sourceKind==='taobao_parameters'?':screenshot':':manual')
  const priceRecord=amount===null ? null : {productId:p.id,variantId:p.id+':catalog',sku:null,amount,currency:p.priceCurrency || 'CNY',
    priceType:'historical_reference',verifiedAt:date,sourceId,evidenceIds:[sourceId],status,limitations:['历史参考价，不代表当前成交价。']}
  return {amount,spec,date,status,priceRecord}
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
  const applicableAttributes = attributes[p.category] || []
  const known={...p,...p.archive?.fields,...p.parameters,shades:listedShades(p)}
  const unknownConditions = applicableAttributes.filter(k=>!known[k] || known[k]==='待核验' || (Array.isArray(known[k]) && !known[k].length))
  return { productId:p.id, variantId:p.id+':catalog', unmatchedConditions:[], excludedConditions:[], tradeoffs:[], matchedConditions, applicableAttributes, unknownConditions,
    attributeEvidenceIds:[p.id+':catalog',...(p.archive && !p.archive.salesConflict ? [p.id+(p.archive.sourceKind==='taobao_parameters'?':screenshot':':manual'),...(Object.keys(p.parameters || {}).length ? [p.id+':parameters'] : [])] : [])],
    knowledgeEvidenceIds, priceRecord:commercial(p).priceRecord,
    eligibility:eligible(p,'recommend'), limitations:['妆效与使用方向为编辑参考，价格为历史记录。'] }
}
