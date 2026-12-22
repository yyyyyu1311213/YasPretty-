import assert from 'node:assert/strict'
import fs from 'node:fs'
import { products, publicProducts, categoryOptions, restrictedImage } from '../src/data/products.js'
import { productVerificationRecords as checks } from '../src/data/product-verification.js'
import { eligible, purchase, applicability, attributes } from '../src/data/product-policy.js'
import api from '../server/knowledge/product-facts-index.cjs'
import schema from '../server/knowledge/product-facts-schema.cjs'
import { uniqueIndex, hash } from './product-import/normalize.mjs'
import { unspecifiedOrigin } from '../src/data/product-policy.js'
import offers from '../src/data/manual-offers.json' with {type:'json'}

const mode=process.argv[2]
const dir=process.env.YAS_RAG_OUTPUT_DIR || '.qa/xiaoy-rag-stage-4'
const labels={...schema.fieldLabels,...schema.archiveLabels}
const keys=Object.keys(labels)
const count=(list,test)=>list.filter(test).length
const tally=(list,field)=>list.reduce((m,x)=>{const k=x[field];m[k]=(m[k]||0)+1;return m},{})
const index=api.createProductFactsIndex(products,checks)
const catalog=api.createProductFactsIndex(publicProducts,checks)
uniqueIndex(products.map(p=>p.archive),'n')
assert.equal(new Set(products.map(p=>p.id)).size,111)
assert.deepEqual(new Set(products.map(p=>p.category)),new Set(Object.keys(attributes)))
const rows=products.toSorted((a,b)=>a.archive.n-b.archive.n).map(p=>{
  const a=p.archive
  assert.equal(Number(checks[p.id].evidence.sequence),a.n)
  const link=purchase(p,checks[p.id])
  assert.equal(link,index.productLink(p.id)?.url || null,p.id)
  const uses=Object.fromEntries(['display','image','recommend','shade','plan','visual','compare'].map(k=>[k,eligible(p,k)]))
  uses.purchase=!!link
  const visible=catalog.read(p.id,keys)
  assert.equal(Boolean(visible),uses.display)
  const record=index.read(p.id,keys)
  assert.equal(link,offers[p.id].url)
  for (const field of ['specification','netContent']) {
    const fact=record.fields.find(f=>f.field===field)
    assert.equal(fact.value,offers[p.id].specification,p.id)
    assert.equal(fact.status,'recorded')
    assert.equal(fact.evidence[0].id,p.id+':manual')
  }
  if (visible) assert.deepEqual(visible.fields.map(f=>f.value),record.fields.map(f=>f.value))
  if (uses.image) assert(fs.existsSync('public'+p.image) && !restrictedImage(p.image))
  else assert(restrictedImage(p.image))
  assert(!index.productLink(p.id,{otherVariant:true}))
  for (const v of index.variants(p.id)) {
    const x=index.read(p.id,['filingNumber','price','purchaseLink'],{version:v.variantId})
    assert.deepEqual(x.fields.map(f=>f.value),[v.number,null,null])
    assert(x.sources.every(s=>!s.url))
  }
  const facts=Object.fromEntries(record.fields.map(f=>{
    assert(!f.value || f.evidence.length)
    const archived=f.evidence.some(s=>s.id.endsWith(':archive'))
    if (archived) assert(!f.verifiedAt && !f.evidence.some(s=>s.url))
    return [f.field,{status:applicability(p.category,f.field)==='not_applicable'?'not_applicable':f.status,
      dated:!!(f.value && f.verifiedAt),source:f.status==='recorded' && f.evidence.some(s=>s.status==='recorded' && s.accessedAt),
      added:!!f.value && (archived || a.sourceKind==='taobao_parameters' && ['saleUnit','shelfLife'].includes(f.field) || Object.hasOwn(schema.archiveLabels,f.field) || f.field==='shades' && !p.shadeRecommendationReady),
      corrected:(a.specConflict || a.shadeDependentSpec || a.flags.includes('规格缺单位')) && f.field==='specification' || (a.salesConflict || a.sourceKind==='taobao_parameters') && f.field==='price'
        || f.field==='origin' && unspecifiedOrigin(checks[p.id].reviewedFacts.origin)}]
  }))
  return {id:p.id,n:a.n,category:p.category,identity:a.identity,uses,facts}
})
const totals={products:rows.length,brands:new Set(products.map(p=>p.brand)).size,categories:categoryOptions.length,
  sku:count(products,p=>index.read(p.id,['price']).sku),identity:tally(rows,'identity'),
  representative:count(products,p=>p.archive.fields.filingNumber),variants:products.flatMap(p=>p.archive.variants).length,
  multiple:count(products,p=>p.archive.variants.length>1),codes:products.flatMap(p=>p.archive.variants.filter(v=>v.code)).length,
  claims:products.flatMap(p=>p.archive.claims).length,formulas:count(products,p=>p.archive.ingredientRows),
  uses:Object.fromEntries(Object.keys(rows[0].uses).map(k=>[k,count(rows,r=>r.uses[k])])),
  sha256:hash(fs.readFileSync('src/data/product-archive.json'))}
const states=['recorded','pending','unknown','not_applicable','conflict']
function matrix(scope) {
  return Object.fromEntries(keys.map(k=>{
    const fields=scope.map(r=>r.facts[k])
    const cells=Object.fromEntries(states.map(s=>[s,count(fields,f=>f.status===s)]))
    assert.equal(Object.values(cells).reduce((a,b)=>a+b),scope.length)
    return [k,{applicable:scope.length-cells.not_applicable,...cells,...Object.fromEntries(['source','dated','added','corrected'].map(x=>[x,count(fields,f=>f[x])]))}]
  }))
}
const fields=matrix(rows)
const category=Object.fromEntries(categoryOptions.map(k=>[k,matrix(rows.filter(r=>r.category===k))]))
const sum=k=>Object.values(fields).reduce((s,f)=>s+f[k],0)
for(const k of ['added','corrected',...states]) totals[k]=sum(k)
console.log(totals)
if (mode==='validate') process.exit(0)
assert(/^\.qa[\\/]/.test(dir) && !dir.includes('..'))
fs.mkdirSync(dir,{recursive:true})
fs.writeFileSync(dir+'/product-audit.json',JSON.stringify({totals,fields,category,rows},null,2))
if (mode!=='report') process.exit(0)
const {audit,issues,shops,diff}=JSON.parse(fs.readFileSync(dir+'/import/audit.json'))
assert.equal(diff.length,0)
const groups=audit.flatMap(r=>r.evidence), members=groups.flatMap(g=>g.members)
const out=[]
const line=(s='')=>out.push(s)
const table=(title,headers,data)=>{
  line('\n## '+title+'\n')
  line('| '+headers.join(' | ')+' |')
  line('|'+headers.map(()=>'---').join('|')+'|')
  for (const row of data) line('| '+row.map(x=>String(x??'—').replaceAll('|','／').replace(/\s+/g,' ')).join(' | ')+' |')
}
line('# R.111 · 专项阶段 4 商品清洗与字段审计\n')
line('北京时间 2026-12-22，阶段 4 已归档。本次 YAS-2026-0082 以 712bed37cd5dac604f1092dddc798eee4c567c30 为基线，负责人已通过人工验收。R111-03、08、11、13。运行 npm run products:audit -- report 从本机隔离审计生成本表。字段覆盖不表示事实准确率。')
line('\n正式归档 SHA256 为 '+totals.sha256+'。以 111 个稳定 ID 为母集，品牌按站内原名计 '+totals.brands+'，14 类。主档读取、解析、映射、执行清洗及接入状态各 111，身份匹配分布 '+JSON.stringify(totals.identity)+'，未匹配 '+(totals.identity.unmatched||0)+'，销售资料冲突 '+count(products,p=>p.archive.salesConflict)+'。采集表标记匹配 '+count(audit,r=>r.matched==='已匹配')+'，未匹配 5。主档原始备案变体 '+audit.flatMap(r=>r.variants).length+'，正式代表编号 '+totals.representative+' 件（淘宝参数截图 '+(totals.identity.selected_version||0)+' 件，其余为采集摘要），变体 '+totals.variants+' 条，其中有明确编号 '+totals.codes+' 条，多变体商品 '+totals.multiple+'。选定截图版本 '+(totals.identity.selected_version||0)+'，未核当前在售，商家 SKU 编号 '+totals.sku+'，未新增在售色号绑定。')
line('\n使用资格以 111 为分母。'+Object.entries(totals.uses).map(([k,v])=>k+' '+v).join('，')+'。负责人确认现有目录图片均可用于前端展示；内部来源和授权状态继续留档，这项展示确认不等于取得明确再利用许可。新采集图 '+count(audit,r=>r.image)+' 张，原件摘要匹配 '+count(audit,r=>r.image?.imageHash)+'，85 与 96 相同，全部不发布。')
line('\n净含量原文和默认购买地址逐条对齐人工表。10 号采用 P15 跳转目标。淘宝分享地址 '+Object.values(offers).filter(o=>o.url.startsWith('https://e.tb.cn/')).length+' 条，商品页中带 skuId 的地址 '+Object.values(offers).filter(o=>o.url.includes("skuId=")).length+' 条，仅用于跳转。59 号原表未列单位。37 号水光裸肌素颜霜按表收录 30g、89 元。72 号钢管睫毛膏按表收录 3g、49.8 元，保留历史备案注销提示。两款均按负责人确认参与推荐。43 号可用于面部轻妆推荐。未据此变更店铺身份、当前在售或图片授权结论。')
line('\n原始 '+members.length+' 条按同商品报告号、相同方法样品时间结论指纹或共用文献归为 '+groups.length+' 组，不等于独立试验数。原始分类 '+JSON.stringify(tally(members,'type'))+'。档案状态 '+JSON.stringify(tally(members,'archive'))+'。分级 '+JSON.stringify(tally(members,'grade'))+'。仅 '+totals.claims+' 组支持展示摘要类型或主题，其余 '+(groups.length-totals.claims)+' 组仅内部留痕。完整报告核实 0。')
line('\n名称、品牌分别 111 项来自现有目录，交叉核对及裁定以身份分布为准，无新外部确认。下表为每一默认商品的 '+keys.length+' 个索引字段。已记录含人工表与收录政策，有据仅计已记录且有日期的来源，日期列只统计有值和核验日期。新增按归档、新字段和原来因适配关闭而未展示的截图色名有值计 '+totals.added+'，另有检索别名 '+count(products,p=>p.archive.alias)+'。清洗主档 '+audit.reduce((n,r)=>n+r.newFields.length,0)+' 项只计摘要基础字段、功效和别名。纠正 '+totals.corrected+' 项为规格、价格或产地调整，保留原表值。')
table('字段覆盖',['字段','适用','已记录','待核验','未知','不适用','冲突','有据','有核验日期','新增','纠正'],keys.map(k=>[labels[k]+' '+k,...Object.values(fields[k])]))
table('品类支持范围',['品类','件数','通常属性（未列项按规则可选）','可查记录或待核验值的件数','全缺字段','不适用'],categoryOptions.map(c=>{
  const list=rows.filter(r=>r.category===c)
  const relevant=keys.filter(k=>attributes[c].includes(k)||['price','specification','filingNumber','versions','efficacy','ingredients','texture','usage_method'].includes(k))
  const n=k=>category[c][k].pending+category[c][k].recorded
  return [c,list.length,attributes[c].join('、'),relevant.filter(n).map(k=>labels[k]+n(k)).join('、'),relevant.filter(k=>!n(k)).map(k=>labels[k]).join('、'),keys.filter(k=>!category[c][k].applicable).map(k=>labels[k]).join('、')]
}))
table('待复核行逐类处置（保留全部行号）',['处理方式','行数','采集总表待复核页行号'],Object.entries(Object.groupBy(issues,r=>r.class)).map(([k,v])=>[k,v.length,v.map(x=>x.row).join('、')]))
line('\n店铺表 '+shops.length+' 条，登记名称、企业和资质文件摘要对齐。表内状态与站内可购资格独立。保留未结事项，不以台账代替平台资质。')
line('\n下表变体为采集／正式。证据为原始／去重组。新增为主档映射，纠正见调整列。待核字段包含有值待核及冲突，无值项见机器审计 rows。每件均需核实当前 SKU、在售价格、完整成分、图片授权及摘要原件。疑点列末尾为待复核页行号。')
table('逐商品处理',['序号','站内 ID','外部 ID','原名','标准名','品牌','代表版本','身份','变体','证据','新增','调整','待核','冲突','公开／推荐／直链','融合','疑点与未结行'],audit.map((r,i)=>{
  const row=rows[i], p=products.find(p=>p.id===r.id)
  assert.equal(row.id,r.id)
  const list=s=>keys.filter(k=>row.facts[k].status===s).map(k=>labels[k]).join('、') || '—'
  return [r.n,r.id,r.external,r.original,r.normalized,r.brand,r.version,r.identity,r.variants.length+'/'+p.archive.variants.length,r.rawEvidence+'/'+r.evidence.length,[...new Set([...r.newFields,...keys.filter(k=>row.facts[k].added)])].join('、')||'—',r.corrected.join('、')||'—',list('pending'),list('conflict'),['display','recommend','purchase'].map(k=>row.uses[k]?'是':'否').join('／'),p.archive.sourceKind==='taobao_parameters'?'截图待核':p.archive.fields.filingNumber?'摘要待核':row.uses.display?'资格与缺口':'隔离',r.flags.concat(r.issues).join('、')||'共通待核']
}))
fs.writeFileSync('docs/xiaoy-rag-stage-4-product-audit.md',out.join('\n')+'\n')
