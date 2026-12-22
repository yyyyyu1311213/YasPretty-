import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { products } from '../src/data/products.js'
import { productExpansionRecords } from '../src/data/product-expansion.js'
import { unspecifiedOrigin } from '../src/data/product-policy.js'
import { productVerificationRecords as checks } from '../src/data/product-verification.js'
import { clean, day, evidence, hash, key, name, specification, uniqueIndex } from './product-import/normalize.mjs'

const env = process.env
const root = path.resolve(env.YAS_COLLECTION || '')
const manual = env.YAS_MANUAL_XLSX
const inventory = env.YAS_INVENTORY_XLSX
if (!env.YAS_COLLECTION || !manual || !inventory) throw Error('请设置 YAS_COLLECTION、YAS_MANUAL_XLSX、YAS_INVENTORY_XLSX')
const dest = '.qa/xiaoy-rag-stage-4/import'
const output = 'src/data/product-archive.json'
const offersPath = 'src/data/manual-offers.json'
const inside = (parent, file) => !path.relative(parent,file).startsWith('..')
assert(!inside(root,path.resolve(dest)) && !inside(root,path.resolve(output)))
const paths = dir => fs.readdirSync(path.join(root,dir),{recursive:true,withFileTypes:true})
  .filter(f=>f.isFile()).map(f=>path.join(f.parentPath,f.name)).sort()
const digest = file => hash(fs.readFileSync(file))
const fingerprint = () => Object.fromEntries([...paths(''),manual,inventory].map(file=>[
  inside(root,file) ? path.relative(root,file).replaceAll('\\','/') : path.basename(file),digest(file)]))
const initial = fingerprint()
// These decisions refer to specific images. Fail closed if a screenshot is replaced.
const reviewedScreens = {
  37:'3cbc372861511eb356576250f400579fe2c1b4cf470529ed3909459308517152',
  41:'36e520c69d592940080aa6aa3acc694e915c06304aa158dd46eb7bf2265b4f36',
  80:'34f88793d846a3fa5f0562584815651ab55dcc16c1820f7087dd1eb0601a51d8',
  81:'92bd7573d220b11f8846d394fa1963b91da65511ded6a36d6cf2c3f0fad0e50e',
}
const json = file => JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))
const batch = json(path.join(root,'00_批次/候选清单.json'))
const registry = json(path.join(root,'00_批次/店铺登记.json'))
const excel = JSON.parse(execFileSync(env.YAS_PYTHON || 'python',
  ['-B','-X','utf8','scripts/product-import/read_sources.py',root,manual,inventory],{encoding:'utf8',maxBuffer:32*1024*1024}))
const table = uniqueIndex(excel.产品总表,'序号')
const reviewers = uniqueIndex(excel.淘宝人工核验,'序号')
const candidates = uniqueIndex(batch.products,'candidate_number')
const errors = []
const files = paths('02_产品').filter(f=>f.endsWith('.json'))
const originals = files.flatMap(file=>{
  try { return [{...json(file), folder:path.basename(path.dirname(file))}] }
  catch { errors.push({file:path.basename(file),error:'主档解析失败'}); return [] }
})
const rows = new Map(products.map(p=>[Number(checks[p.id].evidence.sequence),p]))
const issues = excel.待复核.map(r=>({...r, class:/店铺|资质|主体|分公司/.test(r.来源+r.问题)?'店铺身份不升级'
  : /淘宝访问|登录/.test(r.问题)?'受限访问不补链':/功效|试验|评价|原料|报告|原件|宣称|文献|截图/.test(r.问题)?'限制摘要用途'
  : /规格|净含量|价格/.test(r.问题)?'分开销售记录':/成分/.test(r.问题)?'成分未知':r.问题==='待复核事项'?'保留主档复核标记':'版本与备案分离'}))
const shops = paths('01_店铺').filter(f=>f.endsWith('.json')).map(file=>{
  const shop=json(file), entry=registry.stores.find(s=>s.shop_id===shop.shop_id)
  const sheet=excel.店铺总表.find(s=>s.shop_id===shop.shop_id)
  assert(entry && sheet && entry.shop_name===shop.shop_name && sheet.店铺名称===shop.shop_name)
  return { id:shop.shop_id, status:shop.official_identity_status, name:shop.shop_name,
    enterpriseMatch:clean(entry.enterprise_name)===clean(sheet.经营主体),
    imageMatch:initial[entry.qualification_image]===sheet['SHA-256'],
    issues:issues.filter(r=>!r.序号 && r['产品/店铺']===shop.shop_name).map(r=>r.row) }
})
function item(url) {
  return url ? new URL(url).searchParams.get('id') : null
}
// Only keep routing information, never personal tracking or search parameters.
function purchaseTarget(raw) {
  if (/^https:\/\/e\.tb\.cn\/h\.[a-zA-Z0-9]+\?tk=[a-zA-Z0-9]+$/.test(raw)) return raw
  const url = new URL(raw)
  assert(['https://detail.tmall.com/item.htm','https://item.taobao.com/item.htm','https://detail.tmall.hk/hk/item.htm'].includes(url.origin+url.pathname))
  assert(!url.username && !url.password && !url.hash)
  const params = new URLSearchParams()
  for (const key of ['id','skuId']) {
    const values = url.searchParams.getAll(key)
    if (key==='skuId' && !values.length) continue
    assert(values.length===1 && /^\d+$/.test(values[0]))
    params.set(key,values[0])
  }
  return url.origin+url.pathname+'?'+params
}
function processRow(p) {
  const n = p.candidate_number, catalog = rows.get(n), row = table.get(n), manualRow = reviewers.get(n)
  const b = candidates.get(n), page = excel.pages[p.folder], f = p.filing
  const check = checks[catalog.id], reviewed = check.reviewedFacts, t = p.taobao
  const record = productExpansionRecords.find(r=>r.id===catalog.id)
  const tableFacts = record?.tableSnapshot || reviewed
  const alias = n===76 && p.product.name==='纤长持久睫毛膏' && catalog.name==='睫毛膏'
    && t?.itemId===item(reviewed.productUrl) && t.title.includes('睫毛膏') && p.specs?.net_content===reviewed.specification
  const id = catalog.id
  const reasons = []
  const test = (ok,why) => { if (!ok) reasons.push(why) }
  const sourceBrands = [p.product.brand,row.品牌,b.brand]
  if (n===29) {
    test(catalog.brand==='FANBEAUTY' && manualRow.品牌===catalog.brand && manualRow.店铺完整名称==='FANBEAUTY官方旗舰店'
      && sourceBrands.every(v=>['fentybeauty','fanbeauty'].includes(key(v))),'品牌')
    test(digest(check.evidence.businessQualification.originalSourcePath)==='6852dd6296a8551875475e5737737c15d1483cdacca75fb252cc54b506dc3c0f'
      && check.evidence.publicEvidence.every(e=>digest(e.originalSourcePath)===e.sha256),'29号资质或图片变化')
  } else test([...sourceBrands,manualRow.品牌].every(v=>key(v)===key(catalog.brand)),'品牌')
  const sourceName = record?.tableSnapshot?.productName || catalog.name
  test([manualRow.产品名称,b.product_name].every(v=>key(v)===key(sourceName))
    && key(row.产品名称)===key(p.product.name) && (alias || key(sourceName)===key(p.product.name)),'名称')
  if (reviewedScreens[n]) test(digest(path.join(record.detailEvidencePath,'参数信息.png'))===reviewedScreens[n],'参数截图变化')
  test(clean(b.directory.split('/').at(-1)).replaceAll(' ','')===clean(p.folder).replaceAll(' ','') && p.product_id.startsWith('ysp-p'+String(n).padStart(3,'0')+'-'),'主档')
  const itemId = b.item_id || null
  if (n===37) test(f.filing_number==='云G妆网备字2017000880' && f.variants.length===1 && p.product.version===catalog.name,'素颜霜版本')
  if (n===37) test(itemId==='1042651484723' && reviewed.specification==='30g' && reviewed.listPrice===89,'负责人确认的素颜霜规格和价格')
  if (n===72) test(itemId==='653519512729' && reviewed.specification==='3g' && reviewed.listPrice===49.8,'人工表钢管睫毛膏版本')
  if (n===41) test(itemId==='566663437612' && reviewed.specification==='50g' && reviewed.listPrice===209 && tableFacts.listPrice===169,'第四代单瓶')
  if (n===80 || n===81) {
    const title = n===80 ? '3CE单色腮红' : '3CE好脸色多用膏'
    test(itemId===(n===80?'584816954855':'628339199806') && t?.title?.includes(title)
      && reviewed.marketplaceTitle.includes(title) && t.price_snapshot_cny===reviewed.listPrice,'独立商品页')
    if(n===80) test(f.filing_number==='鄂G妆网备字2024002101' && p.product.version==='NUDE PEACH 裸米色'
      && digest(path.join(record.detailEvidencePath,'5b663a6e90a6b3ecde7d80b0260bdbc9.jpg'))==='7a063e1928555f0a510fd70ec79d0fe47b6e7506da0783add31d37142eccc026','腮红色号与包装')
  }
  test([row.itemId,t?.itemId,item(manualRow.淘宝商品链接),item(check.commerce.productUrl),item(b.product_url)]
    .every(x=>!x || String(x)===itemId),'itemId')
  test(!b.shop_id || shops.some(s=>s.id===b.shop_id && s.id===row.shop_id && s.id===p.store_ref?.shop_id),'店铺ID')
  test(clean(row['版本/色号'])===clean(p.product.version),'版本')
  test(clean(row.备案号)===clean(f.filing_number) && clean(row['BEBD MID'])===clean(f.mid),'备案索引')
  test(clean(row.生产企业)===clean(f.manufacturer) && clean(row.备案人)===clean(f.registrant),'主体')
  test(!f.filing_number || clean(page.text).includes(clean(f.filing_number)),'快照备案号')
  test(!p.filing_source?.source_url || p.filing_source.source_url===f.source_url,'快照来源')
  test(clean(row.淘宝规格)===clean(manualRow.规格) && clean(manualRow.规格)===clean(tableFacts.specification),'规格')
  test(row['核验价格（元）']===manualRow['原价/优惠前价（元）'] && manualRow['原价/优惠前价（元）']===tableFacts.listPrice,'价格')
  test(day(manualRow.核验日期)===day(row.价格核验日期) && day(manualRow.核验日期)===reviewed.verifiedAt,'核验时间')
  test(manualRow.审查状态==='已完成' && manualRow.是否为对应产品==='是','审查状态')
  test(clean(manualRow.店铺完整名称)===clean(reviewed.officialStoreName),'店铺名称')
  const spec = specification(tableFacts.specification)
  const groups = evidence(p)
  const image = p.main_image
  const imageHash = image && initial[image.relative_path.replaceAll('\\','/')]===image.sha256
  const identity = reasons.some(x=>['品牌','名称','主档','itemId','店铺ID'].includes(x)) ? 'unmatched'
    : n===29 ? 'corrected_brand' : n===41 ? 'selected_version' : alias ? 'confirmed_alias' : 'exact_match'
  const flags = []
  if (n===29) flags.push('品牌已按人工表更正为 FANBEAUTY，封面原始来源待核验')
  if (n===37) flags.push('水光裸肌素颜霜按人工表收录 30g，历史参考价 89 元')
  if (n===41) flags.push('淘宝参数截图选中第四代 50g 单瓶，优惠前 209 元，补贴后 169 元。旧版图片已停用')
  if ([72,83,110].includes(n)) flags.push('采集净含量不同')
  if ([75,79].includes(n)) flags.push('多备案范围待复核')
  if (n===72) flags.push('注销记录')
  if (n===80) flags.push('单色腮红为粉状。代表备案仅对应裸米色，封面为裸粉色。人工表记载 5.5g，其他色号净含量可能不同')
  if (n===81) flags.push('好脸色多用膏为泥状。封面为 Beige Crush，截图选项为 02 PINK PETAL')
  if (n===93) flags.push('截图 4g 与表格 4.6g 不一致')
  if ([91,95].includes(n)) flags.push('店名写法不同，未重新确认')
  if ([79,86,88,90,100].includes(n)) flags.push('标题快照有差异，不能确定具体选项')
  if ([44,86,96,104,109].includes(n)) flags.push('同页选项或名称待区分')
  if (n===62) flags.push('产地字段冲突')
  if (n===95) flags.push('707 样品不适用 703')
  if (n===91) flags.push('样品色号不同')
  if ([34,35,93].includes(n)) flags.push('出口资料')
  if (!spec.text) flags.push('规格缺单位')
  if (!f.filing_number) flags.push('备案未匹配')
  if (t?.price_snapshot_cny!=null && t.price_snapshot_cny!==reviewed.listPrice) flags.push('不同价格快照')
  const salesConflict = reasons.some(x=>['规格','价格','核验时间','审查状态'].includes(x))
  const specConflict = reasons.some(x=>['规格','核验时间','审查状态'].includes(x))
  if ([85,96].includes(n)) flags.push('采集图重复，未采用')
  const safeFiling = Boolean(f.filing_number && f.mid && f.source_url?.endsWith(f.mid)
    && ![29,41,72,75,79,83,110].includes(n) && !/出口/.test(f.filing_mode)
    && !reasons.some(x=>['快照备案号','备案索引','版本','快照来源'].includes(x)))
  const version = n===41 ? catalog.officialProductName : name(p.product.version) || null
  const variants = f.variants.filter(v=>v.filing_number).map(v=>{
    const shade = n>45 ? name(v.shade_name) : null
    const code = n>45 && /^[A-Z0-9#-]*\d[A-Z0-9-]*$/.test(v.shade_code || '') ? v.shade_code : null
    return { number:v.filing_number, code, shade, main:v.filing_number===f.filing_number }
  })
  const fields = {}
  if (safeFiling) {
    fields.filingName = clean(page.title.replace(/-商品详情页|详情可见文本快照/g,''))
    fields.filingNumber = f.filing_number
    fields.filingDate = day(f.filing_date)
    for (const field of ['registrant','manufacturer','responsible_entity','dosage_form','application_site','usage_method']) {
      const value = clean(f[field])
      if (value && value!=='-' && clean(page.text).includes(value) && !reasons.includes('主体')) fields[field]=value
    }
  }
  if(n===41) {
    const parameter=label=>reviewed.parameterFacts.find(f=>f.label===label).value
    Object.assign(fields,{filingNumber:parameter('备案编号'),manufacturer:parameter('生产企业'),
      saleUnit:parameter('所选规格'),shelfLife:parameter('保质期')})
  }
  const claims = safeFiling ? groups.flatMap(g=>{
    const member=g.members.find(m=>m.grade==='B')
    if (!member || !g.topics.length) return []
    return [{ id:member.id, type:member.type, topic:member.claim, participants:member.participants }]
  }) : []
  const entry = { n, identity, flags, salesConflict, specConflict,
    alias:n===41 ? '盈亮元气霜' : alias ? name(p.product.name) : null, version, collected:n===41 ? reviewed.verifiedAt : day(p.collected_at),
    ...(n===41?{sourceKind:'taobao_parameters',imageMismatch:true}:{}),
    ...(n===37?{targetImage:true,originUnconfirmed:true}:{}),
    ...(n===72?{manualRecommendation:{itemId:'653519512729',specification:'3g',confirmedAt:'2026-12-22'}}:{}),
    ...(n===80?{shadeDependentSpec:true}:{}),
    itemId, fields, variants:safeFiling ? variants : [], claims,
    ingredientRows: safeFiling ? page.names.length : 0 }
  const cross = {
    title: clean(manualRow.淘宝商品标题)===clean(tableFacts.marketplaceTitle),
    marker: clean(manualRow['是否含“官方旗舰店”'])===clean(reviewed.officialStoreFlag),
    entity: clean(manualRow.经营主体公司全称)===clean(reviewed.businessEntity || reviewed.companyName),
    sourceSpec: clean(row.采集规格)===clean(p.specs?.net_content),
    filingDate: day(row.备案日期)===day(f.filing_date),
    dosage: clean(row.剂型)===clean(f.dosage_form),
    usage: clean(row.使用方法)===clean(f.usage_method),
    category: clean(row.品类)===clean(p.product.category),
    store: !t?.store_name || clean(t.store_name)===clean(reviewed.officialStoreName),
    collectedTitle: !t?.title || clean(t.title).toLowerCase().includes(clean(manualRow.淘宝商品标题).toLowerCase()),
  }
  for (const [key,ok] of Object.entries(cross)) {
    if(!ok && !['store','collectedTitle'].includes(key)) reasons.push(key)
  }
  const audit = { cross, sourceCategory:row.品类, variantSources:f.variants.map(v=>({number:v.filing_number,mid:v.mid})),sourceUrl:f.source_url, n,id,external:p.product_id,original:p.product.name,normalized:name(n===41?catalog.name:p.product.name),brand:catalog.brand,
    sourceBrands, originalTitle:manualRow.淘宝商品标题, collectedTitle:t?.title, screenshotHash:reviewedScreens[n], selectedTitle:reviewed.marketplaceTitle,
    identity, reasons, flags, sourceTime:p.collected_at, category:catalog.category, rawVersion:p.product.version, version, variants, itemId,
    filing:f.filing_number, filingScope:f.filing_number_scope, sourceMid:f.mid, snapshot:page.sha,
    matched:row.BEBD匹配状态, dataStatus:[p.collection_status,p.review_status,p.publication_status],
    evidence:groups, ingredientNames:page.names, normalizedNames:page.names.map(clean), completeFormula:false,
    spec, observedSpec:p.specs?.net_content, observedPrice:t?.price_snapshot_cny, observedAt:t?.verified_at,
    manual:{row:manualRow.row,review:manualRow.审查状态,date:manualRow.核验日期,price:tableFacts.listPrice,
      flag:manualRow['是否含“官方旗舰店”'],saleMatch:manualRow.是否为对应产品},
    summaryRow:row.row, shop:b.shop_id, issues:issues.filter(x=>x.序号===n).map(x=>x.row),
    image:image ? {sourcePage:f.source_url, date:image.collected_at, origin:image.original_url, hash:image.sha256, imageHash, hasOrigin:!!image.original_url,rights:image.usage_rights } : null,
    rawEvidence:p.evidence_records.length, newFields:Object.keys(fields).concat(claims.length?['efficacy']:[],alias?['alias']:[]),
    corrected:[...(specConflict || !spec.text || entry.shadeDependentSpec ? ['specification'] : []),...(salesConflict || n===41?['price']:[]),...(unspecifiedOrigin(reviewed.origin)?['origin']:[])] }
  const offer={n, name:catalog.name, version:catalog.officialProductName || catalog.name,
    specification:String(manualRow.规格).trim(), url:purchaseTarget(manualRow.淘宝商品链接),
    store:clean(manualRow.店铺完整名称),flag:clean(manualRow['是否含“官方旗舰店”']),date:day(manualRow.核验日期)}
  assert(offer.specification && offer.date && manualRow.row===n+5)
  return {id, entry, audit, offer}
}

const results = originals.sort((a,b)=>a.candidate_number-b.candidate_number).flatMap(p=>{
  try { return [processRow(p)] }
  catch (e) { errors.push({n:p.candidate_number,error:e.message}); return [] }
})
const audit = results.map(x=>x.audit)
const duplicateViews = excel.后45款.map(({row,...view})=>{
  const {row:originalRow,...main} = table.get(view.序号)
  assert.deepEqual(view,main)
  return view.序号
})
const duplicates = values => [...new Set(values.filter((x,i)=>x && values.indexOf(x)!==i))]
const summary = { parsed:audit.length, errors, shops:shops.length, overview:excel.总览, review:issues.length,
  unmatched:audit.filter(x=>x.identity==='unmatched').map(x=>x.n),
  differences:audit.filter(x=>x.reasons.length).map(x=>[x.n,x.reasons]),
  duplicateItems:duplicates(audit.map(x=>x.itemId)), duplicateImages:duplicates(audit.map(x=>x.image?.hash)),
  duplicateFilings:duplicates(audit.flatMap(x=>x.variants.map(v=>v.number))),
  fields:audit.reduce((sum,x)=>sum+x.newFields.length,0) }
console.log(JSON.stringify(summary))
const archive=Object.fromEntries(results.map(x=>[x.id,x.entry]))
const previous=fs.existsSync(output)?json(output):{}
const serialized=JSON.stringify(archive,null,2)+'\n'
const offers=JSON.stringify(Object.fromEntries(results.map(r=>[r.id,r.offer])),null,2)+'\n'
assert.equal(new Set(results.map(r=>r.offer.url)).size,111)
assert.deepEqual(initial,fingerprint())
fs.mkdirSync(dest,{recursive:true})
fs.writeFileSync(dest+'/audit.json',JSON.stringify({summary,initial,shops,issues,audit,
  batch:{id:batch.batch_id,sourceHashes:batch.source_sha256,parsedAt:batch.parsed_at,updatedAt:batch.updated_at},
  diff:results.filter(x=>JSON.stringify(previous[x.id])!==JSON.stringify(x.entry)).map(x=>x.id)
},null,2))
assert.equal(errors.length,0)
uniqueIndex(originals,'candidate_number')
assert.equal(new Set(audit.map(x=>x.external)).size,111)
assert.equal(Object.keys(archive).length,111)
assert.equal(new Set(duplicateViews.filter(n=>n>=67)).size,45)
assert.equal(duplicateViews.length,45)
assert.equal(shops.length,registry.stores.length)
assert.equal(summary.unmatched.length,0)
assert(!/https?:|[a-z]:\\\\|\.xlsx|\.html|cookie|<script|主图|店长主推|加购/i.test(serialized))
assert.equal(summary.duplicateItems.length+summary.duplicateFilings.length,0)
assert(shops.every(s=>s.enterpriseMatch && s.imageMatch))
assert(audit.every(r=>!r.image || r.image.imageHash))
if (process.argv.includes('--apply')) {
  assert(!summary.differences.length,'先复核来源差异')
  if (!fs.existsSync(output)||fs.readFileSync(output,'utf8')!==serialized) fs.writeFileSync(output,serialized)
  if (!fs.existsSync(offersPath)||fs.readFileSync(offersPath,'utf8')!==offers) fs.writeFileSync(offersPath,offers)
}
assert.equal(hash(fs.readFileSync(offersPath,'utf8').replaceAll('\r\n','\n')),hash(offers),'人工表规格或购买地址已变更')
console.log('人工表规格及购买地址 111/111',hash(offers))
console.log('SHA256',hash(serialized),'原件一致',Object.keys(initial).length)
