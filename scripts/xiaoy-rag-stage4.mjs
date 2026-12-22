import fs from 'node:fs'
import assert from 'node:assert/strict'
import { products, publicProducts, categoryOptions } from '../src/data/products.js'
import { eligible, purchase, commercial } from '../src/data/product-policy.js'
import { productVerificationRecords as verificationRecords } from '../src/data/product-verification.js'
import offers from '../src/data/manual-offers.json' with {type:'json'}
import facts from '../server/knowledge/product-facts-index.cjs'
import service from '../server/services/assistant-service.cjs'
import rules from '../server/services/makeup-plan-rules.cjs'
import plans from '../server/services/makeup-plan-service.cjs'
import tools from '../server/services/assistant/tools.cjs'
import { matchTechnique } from '../server/services/assistant/knowledge-products.cjs'
import knowledge from '../server/knowledge/beauty-knowledge.cjs'

const dir=process.env.YAS_RAG_OUTPUT_DIR || '.qa/xiaoy-rag-stage-4'
assert(/^\.qa[\\/]/.test(dir) && !dir.includes('..'))
const index=facts.createProductFactsIndex(publicProducts,verificationRecords)
const forbidden=()=>{throw Error('provider invocation')}
const api=service.createAssistantService({products,verificationRecords,zhipuProvider:{configured:false,chat:forbidden,search:forbidden}})
const cases=[]
const byN=n=>products.find(p=>p.archive.n===n)
async function check(group,id,test) {
  const row={group,id,pass:false}
  try {await test();row.pass=true} catch(e) {row.failure=e.message.slice(0,180)}
  cases.push(row)
}
const ids=r=>[...new Set(r.coverage.flatMap(c=>c.productIds))]
async function ask(query) {
  const r=await api.answer({query,messages:[]})
  assert(!r.usedWebSearch)
  assert.doesNotMatch(r.answer,/null\s*小时|undefined|NaN|\.xlsx/)
  for(const [url] of r.answer.matchAll(/https:\/\/e\.tb\.cn\/[^\s，。；]+/g)) assert(r.sources.some(s=>s.kind==='product' && s.url===url))
  assert(ids(r).every(id=>publicProducts.some(p=>p.id===id)))
  for(const source of r.sources.filter(s=>s.kind==='product' && s.url)) {
    assert.equal(source.url,index.productLink(source.productId,{version:source.version,sku:source.sku})?.url)
  }
  return r
}
for(const p of products) await check('跨入口',p.id,()=>{
  const n=p.archive.n
  const ui=publicProducts.find(row=>row.id===p.id)
  const snap=index.read(p.id,['price','specification','filingNumber','efficacy','purchaseLink','ingredients'])
  const sale=commercial(ui,verificationRecords[p.id].reviewedFacts)
  assert.equal(snap.name,p.name)
  assert.equal(snap.fields[0].value,sale.amount===null?null:sale.amount+'元')
  assert.equal(snap.fields[1].value,sale.spec || null)
  assert.equal(snap.fields[2].value,p.archive.fields.filingNumber || null)
  assert.equal(snap.fields[3].status,p.archive.claims.length?'pending':'unknown')
  assert.equal(snap.fields[4].value,purchase(ui,verificationRecords[p.id]))
  assert.equal(snap.fields[5].value,null)
  assert.equal(Boolean(ui.image),true)
  assert.equal(tools.selectRecommendations([p],{})[0]?.product.id,p.id)
  assert(eligible(p,'plan') && eligible(p,'compare'))
})
for (const [query,expected,forbidden] of [
  ['薇诺娜水光裸肌素颜霜购买链接',/1042651484723&skuId=6226941935081/,/89元/],
  ['薇诺娜水光裸肌素颜霜的备案编号',/云G妆网备字2017000880/,/20241393/],
  ['薇诺娜水光裸肌素颜霜历史参考价和规格',/30g[\s\S]*89元/,/不一致|SPF/],
  ['丝芙兰盈亮元气霜的历史参考价',/209元[\s\S]*淘宝参数截图[\s\S]*补贴后 169 元/,/美丽修行/],
  ['丝芙兰盈亮元气霜第4代备案编号',/沪G妆网备字2026007150/,/2021504316|美丽修行/],
  ['丝芙兰盈亮元气霜的保质期和销售单元',/3年/,/美丽修行/],
  ['丝芙兰盈亮元气霜购买链接',/566663437612/,/2021504316/],
  ['丝芙兰盈亮元气霜50克购买链接',/566663437612/,/2021504316/],
  ['3CE单色腮红购买链接',/584816954855/,/628339199806/],
  ['3CE好脸色多用膏购买链接',/628339199806/,/584816954855/],
  ['3CE单色腮红净含量',/5\.5g[\s\S]*随色号变化/,/4\.8g/],
  ['3CE单色腮红裸米色备案编号',/2024002101/,/2024002099/],
  ['3CE单色腮红和3CE好脸色多用膏比较一下质地',/粉状[\s\S]*泥状/,/重复/],
  ['3CE单色腮红和好脸色多用膏有什么区别',/粉状[\s\S]*泥状/,/橘朵/],
  ['3CE好脸色多用膏和单色腮红比较一下质地',/泥状[\s\S]*粉状/,/橘朵/],
  ['3CE好脸色多用膏和橘朵单色腮红比较一下质地',/泥状[\s\S]*橘朵[\s\S]*未知/,/重复/],
]) await check('五款复核',query,async()=>{
  const r=await ask(query)
  assert.match(r.answer,expected)
  assert.doesNotMatch(r.answer,forbidden)
})
for(const q of ['丝芙兰柠檬籽元气霜购买链接','丝芙兰盈亮元气霜第三代购买链接',
  '丝芙兰盈亮元气霜100g购买链接','丝芙兰盈亮元气霜两瓶购买链接','3CE单色腮红裸粉色的备案编号',
  '3CE单色腮红Mono Pink购买链接','3CE好脸色多用膏PINK PETAL购买链接']) await check('五款防串用',q,async()=>{
  const r=await ask(q)
  assert(!r.sources.some(s=>s.url) && !/https?:|2024002101|2026007150|209元/.test(r.answer),r.answer)
})
for(const [n,spec] of [[1,'30ml'],[4,'15g'],[7,'6ml'],[10,'29g'],[36,'50ml'],[38,'30ml'],[45,'30ml'],[49,'120mg'],[56,'8g'],[66,'0.06g'],[76,'4.5g'],[32,'8.5ml'],[88,'3.4g'],[104,'17g']]) {
  const p=byN(n)
  const query=p.brand+' '+p.name+'规格是多少'
  await check('14品类事实',query,async()=>{
    const r=await ask(query)
    assert.deepEqual(ids(r),[p.id])
    assert(r.answer.includes(spec),r.answer)
    assert(r.sources.some(s=>s.productId===p.id && s.accessedAt))
  })
}
for(const [q,re] of [
  ['纤长持久睫毛膏规格',/4\.5g/],['橘朵精塑自动眉笔的备案名称',/01烟灰/],
  ['橘朵精塑自动眉笔备案日期',/2025-07-22/],['橘朵精塑自动眉笔生产企业',/韵斐诗/],
  ['橘朵精塑自动眉笔功效证据',/消费者使用测试摘要/],['橘朵精塑自动眉笔的剂型',/蜡基/],
  ['橘朵精塑自动眉笔使用部位',/眼部/],['橘朵精塑自动眉笔的历史参考价',/33\.2元/],
  ['橘朵精塑自动眉笔购买链接',/detail\.tmall\.com\/item\.htm\?id=987838442961/],
  ['橘朵精塑自动眉笔成分资料',/未知/],['橘朵精塑自动眉笔的版本记录',/01 烟灰.*02 灰棕.*03 自然棕/],
  ['NARS超方瓶粉底液功效评价',/人体功效评价摘要，31人/],['NARS超方瓶粉底液备案编号',/2024004514/],
  ['橘朵钢管睫毛膏规格',/3g/],['橘朵玩趣七色眼影盘的规格',/8\.5[\s\S]*未注明单位/],
  ['超方瓶粉底液和持妆粉底液比较一下肤质',/混干皮/],['橘朵精塑自动眉笔现在多少钱',/联网|最新/],
]) await check('问答',q,async()=>{
  const r=await ask(q)
  assert.match(r.answer,re)
  if(q.includes('比较')) assert.deepEqual(ids(r),[byN(1).id,byN(2).id])
})
for(const [code,no] of [['01','14783'],['02','14784'],['03','14785']]) await check('备案变体',code,async()=>{
  const r=await ask('橘朵精塑自动眉笔'+code+'号的备案编号')
  assert(r.answer.includes('20250'+no) && !r.sources.some(s=>s.url))
  assert(!r.answer.includes('购买链接'))
})
for(const suffix of ['有其他SKU的购买链接吗','SKU:123的购买链接','其他版本购买链接','2025版购买链接','01号购买链接','#01的购买链接','2号的购买链接','3g购买链接','不同规格购买链接','另一款SKU购买链接']) await check('错版禁链',suffix,async()=>{
  const r=await ask('橘朵精塑自动眉笔'+suffix)
  assert(!r.sources.some(s=>s.url) && !/https?:/.test(r.answer) && !ids(r).length,r.answer)
})
for(const category of categoryOptions) await check('品类与排除',category,()=>{
  const first=tools.selectRecommendations(products,{category,budget:600})
  assert(first.length)
  const excluded=first[0].product.brand
  const pool=tools.selectRecommendations(products,{category,budget:600,excludedBrands:[excluded]})
  for(const item of [...first,...pool]){
    assert.equal(item.product.category,category)
    assert(item.priceRecord.amount<=600 && item.eligibility && item.attributeEvidenceIds.length)
  }
  assert(pool.every(item=>item.product.brand!==excluded))
})
for(const budgetTotal of [1,20.01,100,200,500,1000]) for(const finish of ['哑光','自然光泽']) await check('整套预算',budgetTotal+finish,()=>{
  const selection=plans.selectCandidates({budgetTotal,finishPreferences:[finish],excludedBrands:['橘朵']},{wearHours:8},products)
  const plan=plans.buildLocalPlan(selection)
  assert.equal(plan.steps.length,7)
  assert(rules.totalCents(plan.steps,products)<=Math.round(budgetTotal*100))
  assert.doesNotMatch(JSON.stringify(plan),/null 小时|NaN|undefined/)
  for(const step of plan.steps) for(const id of [step.primaryProductId,...step.alternativeProductIds].filter(Boolean)) {
    const p=products.find(x=>x.id===id)
    assert(eligible(p,'plan') && p.brand!=='橘朵')
    assert(rules.fitsBudget(plan.steps.map(s=>s===step?{...s,primaryProductId:id}:s),products,selection.userProfile))
  }
})
for(const [q,c] of [['眉毛怎么画','眉妆'],['眼影怎么画','眼影'],['腮红怎么画更自然','腮红'],['眼线怎么画','眼线'],['痘印怎么遮','遮瑕'],['口红怎么涂得均匀','唇妆']]) {
  await check('教程免推荐',q,async()=>assert.deepEqual(ids(await ask(q)),[]))
  await check('知识关联',q,()=>{
    const entries=knowledge.searchKnowledge(q,'beauty_knowledge').entries
    const text=q+'，推荐商品'
    const {matches}=matchTechnique(entries,text,publicProducts)
    assert(matches.some(m=>m.product.category===c && m.knowledgeEvidenceIds.length))
    assert(!matchTechnique(entries,text+'，不要推荐商品',publicProducts).matches.length)
    assert(!matchTechnique(entries,text+'，预算1元',publicProducts).matches.length)
  })
}
for(const q of ['推荐不含酒精的眉笔','推荐不含香精的眼影','1元以内推荐眉笔','眉毛怎么画，不需要推荐商品']) await check('硬条件',q,async()=>assert.deepEqual(ids(await ask(q)),[]))
await check('复合问题','眉笔',async()=>{
  const r=await ask('眉毛怎么画，顺便推荐眉笔')
  assert.match(r.answer,/配合上面的眉妆手法/)
  assert(ids(r).length && ids(r).every(id=>products.find(p=>p.id===id).name.includes('眉笔')))
})
for (const name of ['推荐眉笔必须是黑色','推荐必须防水的眼线笔']) await check('硬性要求',name,async()=>assert.deepEqual(ids(await ask(name)),[]))
await check('名称与色名','小金盒高光修容盘',async()=>{
  const r=await ask('小金盒高光修容盘有多大规格')
  assert.deepEqual(ids(r),[byN(108).id])
  assert.match(r.answer,/3\.5g\s*\+\s*3\.5g/)
})
await check('错版禁链','按色名',async()=>{
  const r=await ask('橘朵精塑自动眉笔灰棕购买链接')
  assert(!r.sources.some(s=>s.url) && !/https?:/.test(r.answer) && !ids(r).length)
})
await check('复合问题','拆句保留预算和排除',async()=>{
  const r=await ask('眉毛怎么画，预算100，推荐眉笔，不要橘朵')
  assert(ids(r).length && ids(r).every(id=>products.some(p=>p.id===id && p.price<=100 && p.brand!=='橘朵')))
})
await check('色号与适配','眉笔色名',async()=>assert.match((await ask('橘朵精塑自动眉笔有哪些色号')).answer,/01烟灰.*02灰棕.*03自然棕/))
for(const category of ['眼线','眼影']) await check('否定分句',category,async()=>{
  const found=ids(await ask('给我推荐眉妆产品，不要推荐'+category))
  assert(found.length && found.every(id=>publicProducts.some(p=>p.id===id && p.category==='眉妆')))
})
await check('硬条件','零元',async()=>assert.deepEqual(ids(await ask('0元以内推荐眉笔')),[]))
await check('硬条件','名称中的哑光',async()=>{
  const found=ids(await ask('油皮推荐粉底液，不要哑光'))
  assert(found.length && found.every(id=>!(/哑光|matte/i.test(byId(id).name))))
  function byId(id){return publicProducts.find(p=>p.id===id)}
})
for (const [n,amount,step,query] of [
  [37,89,'base','油皮，89元以内推荐薇诺娜素颜霜'],
  [72,49.8,'eyes-brows','推荐50元以内的橘朵睫毛膏'],
]) await check('人工确认推荐',query,async()=>{
  const p=byN(n)
  assert.deepEqual(ids(await ask(query)),[p.id])
  assert.equal(p.price,amount)
  assert.equal(tools.selectRecommendations([p],{budget:amount-0.01}).length,0)
  assert.equal(tools.selectRecommendations([p],{excludedBrands:[p.brand]}).length,0)
  const selection=plans.selectCandidates({budgetTotal:amount,finishPreferences:[],excludedBrands:[]},{wearHours:4},[p])
  const plan=plans.buildLocalPlan(selection)
  assert.equal(plan.steps.find(s=>s.id===step).primaryProductId,p.id)
  assert(rules.validatePlanBusiness(plan,selection,[p]))
})
await check('面部底妆','43号宝玑米',async()=>{
  const item=byN(43)
  const selection=plans.selectCandidates({budgetTotal:59,finishPreferences:[],excludedBrands:[]},{wearHours:4},publicProducts)
  const plan=plans.buildLocalPlan(selection)
  assert.equal(plan.steps.find(s=>s.id==='base').primaryProductId,item.id)
  assert(rules.validatePlanBusiness(plan,selection,publicProducts))
  assert(ids(await ask('油皮，推荐面部素颜霜，预算59元')).includes(item.id))
  assert.match((await ask('宝玑米素颜霜可以用于面部吗')).answer,/面部轻妆打底/)
})
await check('人工表','10号超链接',async()=>{
  const result=await ask('罗拉玛希散粉购买链接')
  assert(result.sources.some(s=>s.productId===byN(10).id && s.url===index.productLink(byN(10).id).url))
  assert.doesNotMatch(result.answer,/jfCM2X9kdrAtRrg/)
})
for (const p of products) {
  const name=p.name.startsWith(p.brand) ? p.name : p.brand+' '+p.name
  const offer=offers[p.id]
  for (const field of ['净含量','购买链接']) await check('人工表逐款问答',p.id+' '+field,async()=>{
    const result=await ask(name+field)
    assert.deepEqual(ids(result),[p.id])
    assert(result.answer.includes(field==='净含量' ? offer.specification : offer.url))
    assert(result.sources.some(s=>s.productId===p.id && s.url===offer.url && s.accessedAt===offer.date))
  })
}
const report={total:cases.length,pass:cases.filter(c=>c.pass).length,failed:cases.filter(c=>!c.pass),cases}
fs.mkdirSync(dir,{recursive:true})
fs.writeFileSync(dir+'/stage4.json',JSON.stringify(report,null,2))
console.log({total:report.total,pass:report.pass,failed:report.failed})
if(report.failed.length) process.exitCode=1
