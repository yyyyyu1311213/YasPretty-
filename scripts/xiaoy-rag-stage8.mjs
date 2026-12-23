import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {publicProducts as products} from '../src/data/products.js'
import {rankCandidates,selectRecommendations} from '../src/features/recommendation/engine.js'
import {chooseCombination} from '../server/services/plan-combination.cjs'
import {selectCandidates,buildLocalPlan,createMakeupPlanService} from '../server/services/makeup-plan-service.cjs'
import {validatePlanBusiness,totalCents,fitsBudget} from '../server/services/makeup-plan-rules.cjs'
import {createPlanSession,referenceOf} from '../server/services/plan-session.cjs'
import {makeupPlanSchema} from '../server/schemas.cjs'
const output=process.env.YAS_RAG_OUTPUT_DIR || '.qa/r111-stage8-'+Date.now()
await mkdir(output,{recursive:true})
const rows=[],metrics={},time={recommend:[],combination:[],adjust:[]}
const count=(name,pass)=>{const m=metrics[name]??={hits:0,n:0};m.n++;if(pass)m.hits++}
const timed=(group,fn)=>{const start=performance.now();const value=fn();time[group].push(performance.now()-start);return value}
const scenario=async(split,id,fn)=>{try{await fn();rows.push({split,id,pass:true})}catch(e){rows.push({split,id,pass:false,reason:e.message.slice(0,200)})}}
const categories=['粉底液','气垫','遮瑕','散粉','眼影','眉妆','腮红','唇妆','睫毛膏','素颜霜']
for(const [i,category] of categories.entries())for(const [j,conditions] of [
  {skin:'油皮',budget:200},{skin:'干皮',budget:700},{skin:'混油皮',scene:'通勤'},
  {skin:'敏感肌',finish:'柔雾'},{excludedIngredients:['香精']},{zeroBudget:true},
  {excludedBrands:['雅诗兰黛','Dior'],itemBudget:500},{excludedFinishes:['哑光'],scene:'拍照'},
].entries())await scenario(i<7?'development':'validation',category+'-'+j,()=>{
  const c={category,...conditions},query=['推荐一款','推荐两款','推荐三款','一款主选，再给一个备选'][j%4]
  const result=timed('recommend',()=>selectRecommendations(products,c,query))
  const {ranked,request,trace}=rankCandidates(products,c,query)
  const ids=result.map(x=>x.product.id),limit=request.quantity.primary+request.quantity.alternatives
  const valid=result.every(x=>x.product.category===category && trace.find(t=>t.product.id===x.product.id).reasons.length===0)
  count('hardConditions',valid);assert(valid)
  count('quantity',result.length===Math.min(limit,ranked.length));assert.equal(result.length,Math.min(limit,ranked.length))
  if(!ranked.length){count('empty',!result.length);assert(!result.length)}
  count('noDuplicates',new Set(ids).size===ids.length);assert.equal(new Set(ids).size,ids.length)
  count('stable',JSON.stringify(ids)===JSON.stringify(selectRecommendations(products,c,query).map(x=>x.product.id)))
  for(const x of result)for(const item of x.contributions)count('evidence',x.attributeEvidenceIds.includes(item.evidenceId))
})
for(const [i,budgetTotal] of [0,1,39,59,89,150,200,300,399.99,500,700,1000].entries())for(const [j,skinType] of ['油皮','干皮','unknown'].entries())await scenario(i<8?'development':'validation',`plan-${budgetTotal}-${skinType}`,()=>{
  const selection=selectCandidates({skinType,budgetTotal,finishMode:'preference',budgetMode:i===0?'limited':'legacy'},
    {scene:j===0?'通勤':j===1?'正式活动':'日常',minutes:j===0?10:30,priorities:j===0?['底妆优先']:['眼唇重点']},products)
  const plan=timed('combination',()=>buildLocalPlan(selection))
  assert(makeupPlanSchema.safeParse(plan).success);assert(validatePlanBusiness(plan,selection,products))
  const sum=totalCents(plan.steps,products);count('budget',sum!==null&&sum<=Math.round(budgetTotal*100));assert(sum<=Math.round(budgetTotal*100))
  count('gapExplanation',!plan.budgetSummary.gapSteps.length||plan.limitations.some(x=>x.includes('受控资料不足')))
  for(const s of plan.steps)for(const id of s.alternativeProductIds){const ok=fitsBudget(plan.steps.map(v=>v===s?{...s,primaryProductId:id}:v),products,selection.userProfile);count('alternativeBudget',ok);assert(ok)}
})
for(let seed=1;seed<=20;seed++)await scenario(seed<=12?'development':'validation','oracle-'+seed,()=>{
  const groups=Array.from({length:3},(_,g)=>({id:'step'+g,candidates:Array.from({length:3},(_,k)=>({product:{id:`p${g}-${k}`,price:((seed+g*7+k*11)%23)+1},evidence:{score:(seed*3+k*5+g)%12}}))}))
  const limit=(10+seed)*100,best=chooseCombination(groups,limit)
  let oracle={coverage:0,score:0}
  for(const a of [null,...groups[0].candidates])for(const b of [null,...groups[1].candidates])for(const c of [null,...groups[2].candidates]){
    const set=[a,b,c].filter(Boolean),cost=set.reduce((n,x)=>n+x.product.price*100,0),score=set.reduce((n,x)=>n+x.evidence.score,0)
    if(cost<=limit&&(set.length>oracle.coverage||set.length===oracle.coverage&&score>oracle.score))oracle={coverage:set.length,score}
  }
  const ok=oracle.coverage===best.coverage&&oracle.score===best.score;count('oracle',ok);assert(ok)
})
const context={sessionId:'synthetic-stage-eight',subject:'self',taskId:'workbench'}
for(const [i,action] of [
  {type:'color',targetStep:'lips',value:'低饱和日常豆沙方向，先少量试色'},
  {type:'time',value:10},{type:'actions',targetStep:'eyes-brows',value:['眼线']},
  {type:'skip',targetStep:'cheeks'},{type:'finish',targetStep:'base',value:'柔雾'},
  {type:'replace',targetStep:'base'},{type:'budget',value:150},{type:'budget',value:0,lockedSteps:['base']},
].entries())await scenario(i<5?'development':'validation','edit-'+action.type+'-'+i,()=>{
  const sessions=createPlanSession({products}),base=sessions.save(buildLocalPlan(selectCandidates({budgetTotal:500},{},products)),context),reference=referenceOf(base)
  const r=timed('adjust',()=>sessions.adjust({reference,...action}))
  if(action.lockedSteps){count('lockConflict',r.status==='conflict');assert.equal(r.status,'conflict');assert.deepEqual(r.plan,base);return}
  count('adjustment',r.status==='adjusted');assert.equal(r.status,'adjusted')
  assert.equal(r.plan.parentPlanId,base.id);assert.equal(r.plan.version,2)
  for(const id of r.preservedSteps){const same=JSON.stringify(base.steps.find(x=>x.id===id))===JSON.stringify(r.plan.steps.find(x=>x.id===id));count('preserved',same);assert(same)}
  assert.throws(()=>sessions.get(reference));count('oldVersion',true)
  assert.throws(()=>sessions.get({...referenceOf(r.plan),subject:'other'}));count('subjectIsolation',true)
})
let calls=0
for(const configured of [false,true])await scenario('validation','provider-'+configured,async()=>{
  const provider={configured,chat:async()=>{calls++;throw Error('synthetic timeout')}}
  const p=await createMakeupPlanService({products,zhipuProvider:provider}).create({userProfile:{budgetTotal:300},makeupRequest:{}})
  count('localFallback',p.sourceMode==='local'&&makeupPlanSchema.safeParse(p).success);assert.equal(p.sourceMode,'local')
})
// Fixed comparison grid, independent of the 146 scenario assertions. Keep the eligible
// pool constant and measure observed top-one field matches, not the internal score.
const comparison = { total:0, nonempty:0, eligible:0, policies:{} }
for(const category of ['粉底液','气垫','遮瑕','散粉'])
for(const skin of ['干皮','混油皮','油皮','混干皮'])
for(const finish of ['哑光','自然光泽','奶油肌','柔雾'])
for(const scene of ['通勤','拍照','约会'])
for(const coverage of ['高','低']){
  comparison.total++
  const {ranked}=rankCandidates(products,{category,skin,finish,scene,coverage,wearHours:10})
  comparison.eligible+=ranked.length
  if(!ranked.length)continue
  comparison.nonempty++
  const pool=ranked.slice().sort((a,b)=>products.indexOf(a.product)-products.indexOf(b.product))
  for(const [key,score] of Object.entries({
    filterOnly:()=>0,equal:x=>x.contributions.length,withoutCoverage:x=>x.contributions.filter(c=>c.field!=='coverage').reduce((n,c)=>n+c.points,0),v81:x=>x.score,
  })){
    const p=pool.reduce((a,b)=>score(a)>=score(b)?a:b).product
    const counts=comparison.policies[key]??={finish:0,scene:0,wear:0,coverage:0}
    if(p.finish===finish)counts.finish++
    if(p.scenes?.includes(scene))counts.scene++
    if(Number.isFinite(p.wear)&&p.wear>=10)counts.wear++
    if(p.coverage===coverage)counts.coverage++
  }
}
const performanceMs=Object.fromEntries(Object.entries(time).map(([k,v])=>{v.sort((a,b)=>a-b);return [k,{n:v.length,p50:v[Math.ceil(.5*v.length)-1],p95:v[Math.ceil(.95*v.length)-1]}]}))
const summary={provenance:'synthetic scenarios, catalog and rules at 73b873e + stage 8 worktree; pending human review',executed:rows.length,passed:rows.filter(x=>x.pass).length,failed:rows.filter(x=>!x.pass),metrics,comparison,performanceMs,calls:{syntheticChat:calls,external:0}}
await writeFile(output+'/stage8.json',JSON.stringify({summary,rows},null,2)+'\n');console.log(JSON.stringify(summary,null,2));if(summary.failed.length || Object.values(metrics).some(m=>m.hits!==m.n))process.exitCode=1
