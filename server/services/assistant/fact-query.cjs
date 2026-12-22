const { productNameVariants } = require('./product-resolver.cjs')
const { isProductResearchRequired, isPurchaseLinkRequest } = require('./product-research-policy.cjs')

const fieldPatterns = {
  filingName: /备案(?:名称|名|信息|资料)/,
  filingNumber: /备案(?!人|日期|时间|名称)|注册号/,
  filingDate: /备案(?:日期|时间|信息)/,
  manufacturer: /生产企业|生产厂家|生产商|谁生产|哪[家个]公司生产/,
  registrant: /备案人|注册人/,
  responsible_entity: /境内责任人/,
  dosage_form: /剂型/,
  application_site: /使用部位|用在哪|(?:用|涂)(?:于|在)?(?:脸上|面部)|上脸|(?:面部|脸上)(?:可以|能)?用/,
  usage_method: /使用方式|使用方法|使用类型/,
  versions: /备案变体|版本记录|备案版本|备案色号/,
  ingredientScope: /成分资料|成分记录/,
  texture: /质地|质感/,
  form: /产品形式|商品形式|产品形态/,
  palette: /颜色数|几色|几个颜色/,
  tip: /笔头|线条粗细/,
  waterproof: /防水/,
  scenes: /使用场景|适用场景/,
  category: /类别|品类|类型/,
  cautions: /注意事项|使用提醒/,
  specification: /规格|容量|多少(?:克|毫升)|\d+\s*(?:g|ml|克|毫升)/i,
  netContent: /净含量|多少(?:克|毫升)/,
  packagingContents: /包装|里面|内含|含不含|包含|有没有替换|带替换/,
  fullSize: /正装|小样|中样|试用装/,
  saleUnit: /销售单元/,
  refill: /替换芯|替换装|补充装/,
  setContents: /套装|组合|几件|几盒|几只/,
  usageDuration: /能用多久|可以用多久|大概用多久|用多长时间|用几天|用多少天|多久.*用完|用完.*多久/,
  price: /参考价|价格|多少钱|售价|现价|到手价/,
  ingredients: /成分|配方/,
  promotion: /促销|优惠|折扣|活动/,
  launch: /上市|发售|新品/,
  versionChange: /改版|改款|换代|版本(?:更新|变化|升级)?|新版|旧版|新旧版本|配方(?:变化|更新|升级|改了)|换配方|包装(?:更新|变化|升级)|升级版/,
  reviews: /口碑|测评|销量|排行/,
  purchaseLink: /哪里买|有链接|购买链接|购买入口|商品链接|商品详情外链|productUrl|官网|官方旗舰店链接/i,
  shelfLife: /保质期|有效期/,
  efficacy: /功效/,
  shades: /色号|颜色/,
  wear: /持妆|带妆/,
  coverage: /遮瑕|遮盖/,
  finish: /妆效|(?:哑光|水光|光泽)(?:吗|么|[？?])/,
  origin: /产地|产自(?:哪里|何处|哪国)?|哪国生产/,
  businessEntity: /经营主体|经营公司|哪家公司(?!生产)|公司主体|背后.*(?:公司|主体)/,
  officialStoreName: /官方(?:旗舰店|店铺名称)|对应哪家(?:官方)?店|哪家(?:官方)?店铺|哪家官方旗舰店/,
  officialStoreFlag: /是否官方|官方(?:认证|标记)|旗舰店身份/,
  verificationDate: /核验日期|核验时间|什么时候核验|哪天核验/,
  skins: /肤质|适合|卡粉|脱妆|暗沉/,
}
function variantSelector(question) {
  return {
    otherVariant: /(?:SKU|货号|商品编号)(?!\s*[:：]?\s*[a-z0-9-])/i.test(question) || /(?:其他|其它|另一个|另一|不同|别的)\s*(?:款|个|的)?\s*(?:SKU|货号|商品编号|版本|规格|色号|颜色)/i.test(question),
    sku: question.match(/(?:SKU|货号|商品编号)\s*[:：]?\s*([a-z0-9-]+)/i)?.[1] || null,
    version: question.match(/20\d{2}年?版|第[一二三四五六七八九十\d]+代|\d+(?:\.\d+)+版/)?.[0] || null,
  }
}
function factQuery(query, products) {
  let question = String(query).normalize('NFKC')
  for (const name of products.flatMap(productNameVariants).sort((a, b) => b.length - a.length)) {
    question = question.replaceAll(name.normalize('NFKC'), '')
  }
  const fields = Object.entries(fieldPatterns).filter(([key, pattern]) => key !== 'versionChange' && pattern.test(question)).map(([field]) => field)
  if (isPurchaseLinkRequest(question) && !fields.includes('purchaseLink')) fields.push('purchaseLink')
  if (fields.includes('netContent') && !fields.includes('specification')) fields.unshift('specification')
  const overview = fields.length === 0
  const historical = /价格什么时候核验|功效评价|功效证据|历史参考价|成分资料|成分记录|版本记录|备案版本/.test(question) && !/最新|实时|现在|今天|目前|促销|改版|在售|联网/.test(question)
  const timelyFields = !historical && (fieldPatterns.versionChange.test(question) || fields.some((field) => ['price', 'ingredients', 'promotion', 'launch', 'reviews'].includes(field)))
  const archivalRecordQuestion = !timelyFields && (fields.includes('purchaseLink')
    || fields.some((field) => ['origin', 'businessEntity', 'officialStoreName', 'officialStoreFlag', 'verificationDate'].includes(field))
      && /核验|受控|记录|已记录|官方旗舰店/.test(String(query || '')))
  const summaryFields = products.length>1 && products.every(p=>p.parameters?.texture)
    ? ['category','texture','specification','finish'] : ['category','skins','finish','coverage','cautions']
  return { fields: overview ? summaryFields : fields,
    overview, online: !historical && !archivalRecordQuestion && (isProductResearchRequired({ query, intent: 'product_fact', productMatched: products.length > 0 })
      || timelyFields || fields.includes('purchaseLink') || /最新|最近|目前|今年|20\d{2}/.test(question)),
    ...variantSelector(question),
    selectorText: question,
    shadeCode: question.match(/(?:色号|颜色)\s*[:：]?\s*(#?[a-z]?\d{1,3}(?:\.\d+)?)/i)?.[1] || question.match(/(?:色号\s*[:：]?\s*|(?<![\da-z.]))(#?[A-Z]?\d{1,3}(?:\.\d+)?)(?=号(?:色)?|色|的?备案|的?购买链接|$)/i)?.[1] || null,
    quantity: question.match(/\d+(?:\.\d+)?\s*(?:g|ml|克|毫升)/i)?.[0] || null,
    advice: /便携|方便携带|放包|补妆/.test(question) }
}

module.exports = { factQuery, variantSelector }
