import { it,expect } from 'vitest'
import fs from 'node:fs'
import { clean, key, name, day, specification, uniqueIndex, evidence, classify, fieldState, hash } from './normalize.mjs'
import { products, publicProducts, restrictedImage } from '../../src/data/products.js'
import { purchase, eligible, ingredientExclusion, directItem } from '../../src/data/product-policy.js'
import { productVerificationRecords as checks } from '../../src/data/product-verification.js'
import facts from '../../server/knowledge/product-facts-index.cjs'
import { browserProjection } from './browser-projection.mjs'
const archive=products.map(p=>p.archive)
const p=n=>products.find(x=>x.archive.n===n)
const idx=facts.createProductFactsIndex(products,checks)
const one=(n,key,selector={})=>idx.read(p(n).id,[key],selector).fields[0]
const sample=p(49)
const review=checks[sample.id]
const event={evidence_id:'test1',claim_name:'保湿',source_url:'https://example.test/mid',evidence_type:'人体功效评价',report_number:'R',conclusion:'合成摘要'}
const groups=(...events)=>evidence({candidate_number:49,filing:{mid:'mid',filing_number:'test',source_url:event.source_url},evidence_records:events})
it('111 consecutive candidates',()=>expect(uniqueIndex(archive,'n').size).toBe(111))
it('no gaps',()=>expect(()=>uniqueIndex(archive.slice(1),'n')).toThrow())
it('no duplicate keys',()=>expect(()=>uniqueIndex([...archive,archive[0]],'n')).toThrow())
it('both batches mapped',()=>expect([p(1).archive.fields.filingName,p(111).archive.fields.filingName]).toEqual([expect.any(String),expect.any(String)]))
it('later view cannot add another 45 products',()=>expect(archive.filter(r=>r.n>=67)).toHaveLength(45))
it('maps by evidence sequence',()=>products.forEach(r=>expect(+checks[r.id].evidence.sequence).toBe(r.archive.n)))
it('bilingual brand matching retains accents',()=>{expect(key('Ｅｓｔéｅ　Lauder')).toBe(key('Estée Lauder'));expect(key('Fenty')).not.toBe(key('Fanbeauty'))})
it('Unicode punctuation',()=>expect(clean(' 粉底\u200b　（新）')).toBe('粉底 (新)'))
it('removes badges',()=>expect(name('【店长主推】经典版 01 HOT')).toBe('经典版 01'))
it('retains release labels',()=>expect(name('01（第二代）')).toBe('01(第二代)'))
it('preserves leading zeros',()=>expect(sample.archive.variants[0].code).toBe('01'))
it('separates shades',()=>expect(new Set(sample.archive.variants.map(v=>v.number)).size).toBe(3))
it('separates versions',()=>expect(one(49,'price',{version:'旧版'}).value).toBeNull())
it('does not total sets',()=>expect(one(108,'netContent').value).toBeNull())
it('preserves count and unit',()=>expect(specification('80mg*2')).toMatchObject({quantity:2,unit:'mg',combination:true}))
it('no density inference',()=>expect(specification('2克').net).not.toBe(specification('2毫升').net))
it('missing is never zero',()=>expect(specification(null).net).toBeNull())
it('not disclosed is unknown',()=>expect(fieldState('未披露')).toBe('unknown'))
it('keeps pending',()=>expect(fieldState('待核验')).toBe('pending'))
it('selects one filing',()=>expect(one(49,'filingNumber',{version:sample.id+':沪G妆网备字2025014784'}).value).toBe('沪G妆网备字2025014784'))
it('merchant is not manufacturer',()=>expect(one(49,'manufacturer').value).not.toBe(one(49,'businessEntity').value))
it('other and sales mismatches cannot certify origin',()=>{
  for(const n of [2,20,37,62,65,80,88,89,90,102,108]) expect(one(n,'origin').value).toBeNull()
})
it('conflicting versions omit legacy marketing details',()=>{
  for(const row of publicProducts.filter(p=>p.archive.salesConflict)) {
    expect(row).toMatchObject({pros:[],informationSources:[],price:null,specification:null,colorDisplay:'待核验'})
  }
})
it('one report across screenshots',()=>expect(groups(event,{...event,evidence_id:'test2'})).toHaveLength(1))
it('separates consumer and human studies',()=>expect(classify(event)).not.toBe(classify({...event,evidence_type:'消费者使用测试'})))
it('ingredient level is not a product study',()=>expect(groups({...event,source_level:'ingredient'})[0].members[0].grade).toBe('C'))
it('omits platform scores',()=>expect(JSON.stringify(archive)).not.toMatch(/安全评分|致痘评分|刺激性评分|安全等级|safety_score/))
it('missing source rejected',()=>expect(groups({...event,source_url:null})[0].members[0].grade).toBe('D'))
it('summary does not verify efficacy',()=>expect(one(1,'efficacy').status).toBe('pending'))
it('collection is not verification',()=>expect(one(1,'filingNumber').verifiedAt).toBeNull())
it('checks real date',()=>expect(day('2026/02/30')).toBeNull())
it('image authorisation independent',()=>expect(eligible({...sample,imageAuthorizationStatus:'rejected'},'image')).toBe(false))
it('identity alone insufficient',()=>expect(purchase(sample,{...review,identity_match:true,commerce:{...review.commerce,officialStoreFlag:'否'}})).toBeNull())
it('no default URL for other SKU',()=>expect(idx.productLink(sample.id,{otherVariant:true})).toBeNull())
it('no short or duplicate ID links',()=>{expect(directItem('https://e.tb.cn/h.xyz')).toBeNull();expect(directItem('https://detail.tmall.com/item.htm?id=12&id=2')).toBeNull()})
it('re-reading normalized names is stable',()=>archive.forEach(a=>expect(name(name(a.version))).toBe(name(a.version))))
it('public consumption requires no archive paths',()=>expect(publicProducts).toHaveLength(109))
it('corrects FANBEAUTY without changing its stable ID or bypassing missing image provenance',()=>{
  const item=p(29), v=checks[item.id]
  expect(item).toMatchObject({id:'fenty-pro-filtr',brand:'FANBEAUTY',publicStatus:'blocked_missing_original_image_source'})
  expect(v.reviewedFacts.source).toMatchObject({row:34,workbookPath:expect.stringContaining('111款')})
  const qualification=v.evidence.businessQualification.originalSourcePath
  expect(qualification).toContain('FANBEAUTY')
  expect(hash(fs.readFileSync(qualification))).toBe('6852dd6296a8551875475e5737737c15d1483cdacca75fb252cc54b506dc3c0f')
  expect(v.evidence.publicEvidence.every(e=>fs.existsSync(e.originalSourcePath) && hash(fs.readFileSync(e.originalSourcePath))===e.sha256)).toBe(true)
  expect(eligible(item)).toBe(false)
})
it('retains only the tone-up cream picture and filing, without a sunscreen offer',()=>{
  expect(p(37)).toMatchObject({price:null,specification:null,archive:{itemId:null}})
  expect(eligible(p(37),'image')).toBe(true)
  expect(one(37,'filingNumber').value).toBe('云G妆网备字2017000880')
  expect(one(37,'price').status).toBe('conflict')
  expect(idx.productLink(p(37).id)).toBeNull()
})
it('uses one screenshot for the chosen bottle, with no claim of current registration',()=>{
  const snapshot=idx.read(p(41).id,['price','netContent','origin','saleUnit','shelfLife','filingNumber','manufacturer'])
  expect(snapshot.fields.map(f=>f.value)).toEqual(['209元','50g','中国','第四代 50g 单瓶','3年','沪G妆网备字2026007150','辉达生物医药（苏州）有限公司'])
  expect(snapshot.sources.map(s=>s.id)).toEqual(['catalog-041:screenshot'])
  expect(one(41,'filingNumber')).toMatchObject({status:'pending',verifiedAt:null})
  expect(idx.variants(p(41).id)).toEqual([])
  expect(eligible(p(41),'visual')).toBe(false)
})
it('keeps two distinct 3CE pages and does not assume one weight across powder shades',()=>{
  expect([80,81].map(n=>[one(n,'texture').value,one(n,'netContent').value,p(n).archive.itemId])).toEqual([
    ['粉状',null,'584816954855'],['泥状','4.8g','628339199806']])
  expect(one(81,'filingNumber').value).toBeNull()
})
it('empty worksheet values are blank',()=>expect(clean(undefined)).toBe(''))
it('sanitized Vite input',()=>{const plugin=browserProjection();for(const file of ['products','product-verification','product-expansion'])expect(plugin.load('/src/data/'+file+'.js')).not.toMatch(/\.xlsx|e\.tb\.cn|file:|[a-z]:\\\\|meilixiuxing|产品核验信息/i)})
it('value tied to source and date',()=>expect(one(49,'filingNumber').evidence[0]).toMatchObject({id:'catalog-049:archive',accessedAt:sample.archive.collected}))
it('blocks static files even encoded',()=>expect(restrictedImage('/products/%66enty-pro-filtr/cover.webp')).toBe(true))
it('hard exclusions cannot rely on summaries',()=>expect(ingredientExclusion('推荐不含酒精的眉笔')).toBe(true))
it('missing unit and observed conflicts',()=>{expect(one(59,'specification').value).toBeNull();expect(one(72,'specification').status).toBe('conflict')})
it('stable export digest after read',()=>{const file='src/data/product-archive.json';const bytes=fs.readFileSync(file);expect(hash(JSON.stringify(JSON.parse(bytes),null,2)+'\n')).toBe(hash(bytes.toString().replaceAll('\r\n','\n')))})
