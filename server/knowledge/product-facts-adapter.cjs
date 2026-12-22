const { factRecordSchema, officialItemUrl, matchesProductItemUrl } = require('./product-facts-schema.cjs')
const { archiveLabels } = require('./product-facts-schema.cjs')
const { listedShades, archiveValues, commercial, purchase, manualOffer, applicability, unresolvedOrigin } = require('../../src/data/product-policy.js')

const text = (value) => value === null || value === undefined ? null : Array.isArray(value) ? value.filter(Boolean).join('、') || null : String(value).trim() || null
const date = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') ? value : null
const known = (value) => value && !/^(?:待核验|未知|unknown|以包装批次为准)$/.test(value)
// Catalog inclusion policy confirmed by the owner; this is not a merchant SKU or packaging claim.
const catalogSize = '正装'
const fullSizePolicy = { id: 'full-size-policy', title: 'YasPretty 产品收录说明', publisher: 'YasPretty', accessedAt: '2026-11-21',
  status: 'recorded', url: null, location: 'docs/product-data-accuracy-audit.md#ai-r03-full-size', label: '产品库收录规则',
  limitations: ['仅描述站内收录的正装规格，不代表店铺所售套装、赠品或替换芯。'] }

// Values are derived on startup from the existing catalog and verification exports.
// This adapter adds field/source mappings, not a second manually maintained catalog.
function productFactRecords(product, verification = {}) {
  const reviewed = verification.reviewedFacts || {}
  const commerce = verification.commerce || {}
  const version = product.officialProductName || product.name
  const identityMatches = (!verification.productId || verification.productId === product.id)
    && (!reviewed.productId || reviewed.productId === product.id)
    && (!reviewed.productName || reviewed.productName === product.name)
    && [reviewed.version, reviewed.officialProductName, commerce.version].every(value => !value || value === version)
    && (!commerce.sku || commerce.sku === reviewed.sku)
  const identityConflict = !identityMatches || (verification.issues || []).some((issue) => /品牌.*(?:拼写|不一致|归属)|店铺.*拼写/.test(issue))
  const recorded = identityMatches && reviewed.reviewStatus === 'verified' && reviewed.productMatch !== false
  const sku = reviewed.sku || null
  const verifiedAt = date(reviewed.verifiedAt)
  const row = reviewed.source?.row ? '第' + reviewed.source.row + '行' : reviewed.source?.rowSequence ? '序号' + reviewed.source.rowSequence : ''
  const directUrl = controlledProductLink(product, verification)?.url || null
  const offer = directUrl && manualOffer(product)
  const manualSource = {
    id: product.id + ':manual', title: product.name + ' · 既有人工核验记录', publisher: commerce.officialStoreName || reviewed.officialStoreName || 'YasPretty 资料档案',
    accessedAt: verifiedAt, status: recorded ? 'recorded' : 'pending', url: directUrl,
    location: [reviewed.source?.workbookPath, reviewed.source?.sheet, row].filter(Boolean).join('#'),
    label: ['内部归档：人工核验表', row].filter(Boolean).join(' · '),
    limitations: ['继承已有记录；未在本次重新核验，不证明当前在售 SKU。', ...(!directUrl ? ['未取得符合规则的官方旗舰店直接商品链接；内部归档不是公开网页。'] : []), ...(product.onlineVerification?.status === 'unverified' ? ['既有在线复核未取得可读的商品证据，保留人工记录与在线缺口的区别。'] : [])],
  }
  const catalogSource = { id: product.id + ':catalog', title: product.name + ' · 站内资料', publisher: 'YasPretty', accessedAt: null,
    status: 'pending', url: null, location: 'src/data/products.js#' + product.id, label: '内部记录：产品库', limitations: ['编辑标签与使用表现不是独立实测，不保证个人效果。'] }
  const make = (field, value, status, evidence, limitations = []) => factRecordSchema.parse({
    productId: product.id, version, sku, field, value: known(text(value)) ? text(value) : null,
    status: identityConflict ? 'conflict' : known(text(value)) ? status : 'unknown', verifiedAt: evidence?.accessedAt || null,
    evidence: evidence ? [evidence] : [], limitations: identityConflict ? ['商品身份或版本记录存在冲突，不能合并事实。'] : limitations,
  })
  const records = []
  const offerSource = offer ? { ...manualSource, status:'recorded', accessedAt:offer.date,
    title:product.name+' · 淘宝人工核验表', location:'产品核验信息/YasPretty-111款产品淘宝人工核验表.xlsx#淘宝人工核验#'+(offer.n+5),
    label:'淘宝人工核验表 · 第'+(offer.n+5)+'行', limitations:['仅对应表内规格和购买地址，当前在售情况以店铺为准。'] } : manualSource
  if (offer) {
    manualSource.id=product.id+':historical'
    manualSource.url=null
  }
  const archivedSource = { ...manualSource, id: product.id + ':audit', title: product.name + ' · 人工核验记录' }
  records.push(make('fullSize', catalogSize, 'recorded', { ...fullSizePolicy, id: product.id + ':' + fullSizePolicy.id }, fullSizePolicy.limitations))
  const sale = commercial(product, reviewed)
  const catalogSpec = text(product.specification)
  const reviewedSpec = offer ? offer.specification : recorded ? text(reviewed.specification) : null
  const specConflict = product.archive?.specConflict || catalogSpec && reviewedSpec && catalogSpec !== reviewedSpec
  const spec = product.archive ? sale.spec : reviewedSpec || catalogSpec
  const specSource = reviewedSpec ? offerSource : catalogSource
  records.push(make('specification', spec, specConflict ? 'conflict' : reviewedSpec ? 'recorded' : 'pending', specSource,
    specConflict ? ['产品库规格与核验记录冲突，不能选择其中一个当作确定事实。'] : ['规格原文不证明正装、替换芯或套装内容。']))
  // Preserve the workbook expression for kits; never add quantities or infer a unit.
  const netContent = offer ? spec : /^\d+(?:\.\d+)?\s*(?:mg|kg|g|ml|L|克|毫升)$/i.test(spec || '') ? spec : null
  records.push(make('netContent', netContent, specConflict ? 'conflict' : reviewedSpec ? 'recorded' : 'pending', netContent ? specSource : null, ['仅是净含量记录，不说明包装内件数或是否含替换芯。']))
  for (const field of ['packagingContents', 'saleUnit', 'refill', 'setContents', 'usageDuration', 'ingredients', 'promotion', 'launch', 'reviews', 'shelfLife', 'efficacy']) records.push(make(field, null, 'unknown', null,
    [field === 'usageDuration' ? '缺少每次用量与使用频率证据，无法估算可用天数。' : '现有记录没有支持该字段及对应 SKU 的明确证据。']))
  records.push(make('purchaseLink', directUrl, offer || recorded ? 'recorded' : 'pending', directUrl ? offerSource : null, ['购买地址仅对应所列商品，未确认当前在售状态。']))
  const priceConflict = product.archive?.salesConflict || recorded && Number.isFinite(reviewed.listPrice) && Number.isFinite(product.price) && reviewed.listPrice !== product.price
  records.push(make('price', product.price === null || product.price === undefined ? null : product.price + '元', priceConflict ? 'conflict' : recorded ? 'recorded' : 'pending', recorded ? manualSource : catalogSource, [priceConflict ? '产品库与核验记录的价格冲突，无法确认。' : '历史参考价不能冒充实时价格；价格问题需要先检索。']))
  const origin = recorded ? reviewed.origin : product.madeIn
  records.push(unresolvedOrigin(product,origin)
    ? make('origin',null,'unknown',null,['未能确定对应版本的实际生产地。'])
    : make('origin',origin, recorded && reviewed.originStatus === 'verified_parameter_screenshot' ? 'recorded' : 'pending', recorded ? manualSource : catalogSource))
  records.push(make('businessEntity', recorded ? reviewed.businessEntity || reviewed.companyName : null, recorded ? 'recorded' : 'unknown', recorded ? archivedSource : null,
    ['该信息来自既有人工核验记录，仅代表记录时的经营主体。']))
  records.push(make('officialStoreName', recorded ? reviewed.officialStoreName || commerce.officialStoreName : null, recorded ? 'recorded' : 'unknown', recorded ? archivedSource : null))
  records.push(make('officialStoreFlag', recorded ? reviewed.officialStoreFlag || commerce.officialStoreFlag : null, recorded ? 'recorded' : 'unknown', recorded ? archivedSource : null))
  records.push(make('verificationDate', recorded ? reviewed.verifiedAt : null, recorded ? 'recorded' : 'unknown', recorded ? archivedSource : null))
  for (const [field, value] of Object.entries({ category: product.category, skins: product.skins, finish: product.finish, coverage: product.coverage,
    wear: Number.isFinite(product.wear) ? product.wear + '小时' : null, cautions: product.cautions,
    shades: product.archive ? product.archive.salesConflict ? null : listedShades(product).map(s=>s.name) : product.shadeRecommendationReady !== false ? (product.shades || []).map((shade) => shade.name) : null })) {
    records.push(make(field, value, 'pending', catalogSource, ['站内资料记录，适用性与使用表现未做独立实测。']))
  }
  if (product.archive) {
    const a = product.archive
    const values = archiveValues(product)
    const scope = values.filingName || '代表版本待核对'
    const screenshot = a.sourceKind==='taobao_parameters'
    const source = screenshot ? {
      id:product.id+':screenshot', title:product.name+' · 淘宝参数截图', publisher:manualSource.publisher,
      accessedAt:a.collected, status:'recorded', url:null, location:'R.111/'+a.n,
      label:values.saleUnit, limitations:['仅限截图所选单瓶，未复核当前备案、在售规格与价格。'],
    } : { id: product.id+':archive', title: product.name+' · 采集摘要', publisher:'美丽修行 BEBD 归档摘要',
      accessedAt:a.collected, status:'pending', url:null, location:'R.111/'+a.n, label:'代表样品 '+scope,
      limitations:['仅限该摘要所列样品。未核原件、销售 SKU 和当前备案状态，不能推及其他色号。'] }
    for (const record of records) {
      if (screenshot && !identityConflict && recorded && ['saleUnit','shelfLife','origin','price'].includes(record.field)) {
        const value = values[record.field] || record.value
        const limits = record.field==='price' && reviewed.priceNote ? [reviewed.priceNote,...source.limitations] : source.limitations
        if (value && record.status!=='conflict') Object.assign(record,make(record.field,value,'recorded',source,limits))
      }
      if (a.shadeDependentSpec && ['specification','netContent'].includes(record.field)) {
        record.limitations=['净含量随色号变化，需按所选色号核对包装。']
      }
      if (a.flags?.includes('规格缺单位') && ['specification','netContent'].includes(record.field)) {
        record.limitations=['原表未注明单位。']
      }
      if (!identityConflict && ((a.salesConflict && record.field==='price') || a.specConflict && ['specification','netContent'].includes(record.field))) {
        record.status='conflict'
        record.value=null
        record.limitations=['记录存在版本或规格差异，不能作为确定事实。']
      }
      if (applicability(product.category,record.field)==='not_applicable' && record.status!=='conflict') {
        Object.assign(record,{value:null,status:'unknown',evidence:[],verifiedAt:null,limitations:['该品类不使用此项判断。']})
      }
    }
    const archiveRecord = (field,value) => ({ ...make(field,value,'pending',value ? source : null,source.limitations), verifiedAt:null })
    const parameterSource={...catalogSource,id:product.id+':parameters',title:product.name+' · 历史商品参数截图',label:'页面标注，未核当前在售状态',limitations:['参数截图不等于独立试验或个人适配结论。']}
    for (const field of Object.keys(archiveLabels)) {
      if (product.parameters?.[field]) {
        records.push(make(field,product.parameters[field],'pending',parameterSource,parameterSource.limitations))
        continue
      }
      if (field==='scenes') {
        records.push(make(field,product.scenes,'pending',catalogSource,catalogSource.limitations))
        continue
      }
      if (field==='texture') records.push(make(field,product.editorialProfile?.texture,'pending',catalogSource,['编辑整理，非独立实测。']))
      else records.push(archiveRecord(field,values[field]))
    }
    const shades=records.find(r=>r.field==='shades')
    if (shades.value) shades.evidence=[parameterSource]
    if (values.efficacy) records[records.findIndex(r=>r.field==='efficacy')]=archiveRecord('efficacy',values.efficacy)
    for (const variant of a.variants) {
      const versionId = product.id+':'+variant.number
      const record=archiveRecord('filingNumber',variant.number)
      records.push({...record,version:versionId,sku:null,evidence:[{...source,label:'仅限该备案变体 '+[variant.code,variant.shade,variant.number].filter(Boolean).join(' ')}]})
    }
  } else for (const field of Object.keys(archiveLabels)) records.push(make(field,null,'unknown',null))
  return records
}

function controlledProductLink(product, verification = {}) {
  const approved = product.archive && purchase(product,verification)
  if (product.archive && !approved) return null
  if (approved && manualOffer(product)) return { productId:product.id, name:product.name, brand:product.brand,
    version:product.officialProductName || product.name, sku:null, url:approved,
    publisher:verification.commerce.officialStoreName, verifiedAt:verification.commerce.verifiedAt }
  const reviewed = verification.reviewedFacts || {}
  const commerce = verification.commerce || {}
  const version = product.officialProductName || product.name
  if (verification.productId !== product.id || reviewed.productName !== product.name
    || (reviewed.productId && reviewed.productId !== product.id)
    || (reviewed.productName && reviewed.productName !== product.name)
    || (reviewed.version && reviewed.version !== version)
    || (reviewed.officialProductName && reviewed.officialProductName !== version)
    || (commerce.version && commerce.version !== version)
    || (commerce.sku && commerce.sku !== reviewed.sku)
    || reviewed.reviewStatus !== 'verified' || reviewed.productMatch === false
    || commerce.status !== 'verified' || commerce.officialStoreFlag !== '是'
    || !date(reviewed.verifiedAt) || !date(commerce.verifiedAt)
    || !commerce.officialStoreName
    || (verification.issues || []).some((issue) => /品牌.*(?:拼写|不一致|归属)|店铺.*拼写/.test(issue))) return null
  const url = officialItemUrl(commerce.productUrl)
  if (!url) return null
  const authorization = { productId: product.id, name: product.name, brand: product.brand, version, sku: reviewed.sku || null,
    url, publisher: commerce.officialStoreName, verifiedAt: commerce.verifiedAt }
  if (!matchesProductItemUrl(commerce.productUrl, authorization)
    || (reviewed.productUrl && !matchesProductItemUrl(reviewed.productUrl, authorization))) return null
  return authorization
}

async function loadVerificationRecords() {
  return (await import('../../src/data/product-verification.js')).productVerificationRecords
}

module.exports = { productFactRecords, loadVerificationRecords, catalogSize, controlledProductLink }
