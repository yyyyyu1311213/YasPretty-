import {describe,it,expect} from 'vitest'
import {publicProducts as products} from '../../src/data/products.js'
import {rankCandidates,selectRecommendations} from '../../src/features/recommendation/engine.js'
import {chooseCombination} from './plan-combination.cjs'
import {selectCandidates,buildLocalPlan} from './makeup-plan-service.cjs'
import {conditionChanges} from '../../src/features/assistant/condition-policy.js'
import {planInput} from './assistant/parameters.cjs'
import {createPlanSession,referenceOf,TTL,parseAdjustment} from './plan-session.cjs'
import {makeupPlanSchema} from '../schemas.cjs'
import {buildApp} from '../app.cjs'
import {loadConfig} from '../config.cjs'
const context={sessionId:'synthetic-stage-eight',subject:'self',taskId:'workbench'}
const local=(budgetTotal=500)=>buildLocalPlan(selectCandidates({budgetTotal,finishMode:'preference'},{},products))
const color={type:'color',targetStep:'lips',value:'低饱和日常豆沙方向，先少量试色'}
const group=(id,values)=>({id,candidates:values.map(([id,price,score])=>({product:{id,price},evidence:{score}}))})
describe('R.111 stage 8',()=>{
  it('keeps base-only caps separate and checks all main and alternative candidates',()=>{
    const query='整套预算300，底妆单品不超过150'
    const {changes}=conditionChanges(query)
    expect(changes).toMatchObject({baseBudget:150,totalBudget:300})
    expect(changes.itemBudget).toBeUndefined()
    const {userProfile,makeupRequest}=planInput(query,{},changes)
    const pool=selectCandidates(userProfile,makeupRequest,products)
    const baseCategories=['粉底液','气垫','素颜霜']
    expect(pool.candidates.some(x=>!baseCategories.includes(x.product.category)&&x.product.price>150)).toBe(true)
    const p=buildLocalPlan(pool)
    const base=p.steps.find(s=>s.id==='base')
    expect(base.primaryProductId).toBeTruthy()
    for(const id of [base.primaryProductId,...base.alternativeProductIds])expect(products.find(p=>p.id===id).price).toBeLessThanOrEqual(150)
    expect(p.budgetSummary.totalCents).toBeLessThanOrEqual(30000)
    expect(conditionChanges('取消预算',changes).clear).toContain('baseBudget')
  })
  it('keeps skipped steps free of old instructions and sources, then restores',()=>{
    const sessions=createPlanSession({products}),base=sessions.save(local(),context)
    const skipped=sessions.adjust({reference:referenceOf(base),type:'skip',targetStep:'base'}).plan
    expect(skipped.steps[1]).toMatchObject({status:'skipped',cautions:[],primaryProductId:null})
    expect(skipped.knowledgeEvidence.every(entry=>!entry.stepIds.includes('base'))).toBe(true)
    expect(skipped.summary).not.toContain('少量底妆')
    expect(sessions.adjust({reference:referenceOf(skipped),type:'restore',targetStep:'base'}).plan.steps[1].status).toBe('active')
    expect(parseAdjustment('保留底妆和眉妆，只替换腮红商品')).toEqual({type:'replace',targetStep:'cheeks'})
  })
  it('requires a fresh plan after a referenced price changes',()=>{
    const catalog=structuredClone(products),sessions=createPlanSession({products:catalog})
    const base=sessions.save(local(),context),reference=referenceOf(base)
    catalog.find(p=>p.id===base.recommendedProductIds[0]).price+=1
    expect(sessions.adjust({reference,...color}).status).toBe('conflict')
    expect(sessions.get(reference)).toEqual(base)
  })
  it('keeps observed skin ranges separate from self-reports and obeys the lower cap',()=>{
    const choices=selectRecommendations(products,{category:'粉底液',skin:'油皮',totalBudget:200,itemBudget:1000})
    expect(choices).toEqual([])
    const selection=selectCandidates({skinPreferences:['干皮','混干皮'],sensitive:true},{},products)
    expect(selection.userProfile.skinType).toBe('unknown')
    const foundations=selection.candidates.filter(x=>x.product.category==='粉底液')
    expect(foundations.every(x=>x.product.skins.includes('敏感肌')&&x.product.skins.some(s=>['干皮','混干皮'].includes(s)))).toBe(true)
  })
  it('applies quantity, decline, stable ties, and ingredient uncertainty before ranking',()=>{
    const c={category:'粉底液',skin:'油皮',budget:1000}
    const a=selectRecommendations(products,c,'只推荐一款粉底液')
    expect(a).toHaveLength(1);expect(a[0].product.id).toBe('estee-lauder-double-wear')
    expect(selectRecommendations(products,c,'推荐一款，再给一个备选').map(x=>x.role)).toEqual(['primary','alternative'])
    expect(selectRecommendations(products,c,'不要推荐商品')).toEqual([])
    expect(selectRecommendations(products,c,'不要香精')).toEqual([])
    expect(rankCandidates(products,c).ranked.map(x=>x.product.id)).toEqual(rankCandidates(products,c).ranked.map(x=>x.product.id))
  })
  it('uses a confirmed product preference only to break an otherwise equal recommendation score',()=>{
    const candidates=products.filter(p=>['estee-lauder-double-wear','dior-forever-matte'].includes(p.id))
    const baseline=rankCandidates(candidates,{category:'粉底液',budget:1000}).ranked
    expect(baseline).toHaveLength(2)
    expect(baseline[0].score).toBe(baseline[1].score)
    const personalized=rankCandidates(candidates,{category:'粉底液',budget:1000,productPreferences:[{productId:baseline[1].product.id,preference:'prefer'}]}).ranked
    expect(personalized.map(x=>x.product.id)[0]).toBe(baseline[1].product.id)
    expect(personalized[0].score).toBe(personalized[1].score)
    expect(personalized[0].matchedConditions.join(' ')).toContain('本人确认反馈')
  })
  it('uses personal feedback after rule score in complete-plan tie decisions',()=>{
    const groups=[group('base',[['a',10,5],['b',10,5]])]
    const result=chooseCombination(groups,10000)
    const preferred=chooseCombination([{id:'base',candidates:groups[0].candidates.map(x=>x.product.id==='b'?{...x,evidence:{...x.evidence,personalPreference:1}}:x)}],10000)
    expect(result.ids.base).toBe('a')
    expect(preferred.ids.base).toBe('b')
    expect(preferred.score).toBe(result.score)
  })
  it('distinguishes zero, unlimited, unknown and decimal amounts',()=>{
    expect(local(0).recommendedProductIds.length).toBeGreaterThan(0)
    expect(buildLocalPlan(selectCandidates({budgetMode:'limited',budgetTotal:0},{},products)).recommendedProductIds).toEqual([])
    const groups=[group('a',[['unknown',null,100],['one',0.1,1]]),group('b',[['two',0.2,1]])]
    expect(chooseCombination(groups,30)).toMatchObject({coverage:2,cost:30,ids:{a:'one',b:'two'}})
    expect(chooseCombination(groups,29).coverage).toBe(1)
    expect(chooseCombination([group('a',[['same',1,1]]),group('b',[['same',1,1]])],100).cost).toBe(100)
  })
  it('finds an affordable combination outside the first ranked candidates',()=>{
    const groups=[group('a',[['expensive',99,15],['second',89,12],['cheap',30,8]]),group('b',[['other',70,10]])]
    const best=chooseCombination(groups,10000)
    expect(best.ids).toEqual({a:'cheap',b:'other'});expect(best.coverage).toBe(2)
    expect(chooseCombination(groups,11000).coverage).toBeGreaterThanOrEqual(best.coverage)
  })
  it('keeps an unchanged plan when locked or unavailable and blocks stale versions and subjects',()=>{
    let now=100000
    const sessions=createPlanSession({products,clock:()=>now}),base=sessions.save(local(),context),reference=referenceOf(base)
    const before=structuredClone(base)
    expect(sessions.adjust({reference,type:'budget',value:1,lockedSteps:['base']}).status).toBe('conflict')
    expect(sessions.adjust({reference,type:'replace',targetStep:'base',productId:'outside'}).status).toBe('unchanged')
    expect(sessions.get(reference)).toEqual(before)
    expect(()=>sessions.get({...reference,subject:'other'})).toThrow()
    expect(()=>sessions.get({...reference,sessionId:'unrelated-session'})).toThrow()
    expect(()=>sessions.get({...reference,version:9})).toThrow()
    const change=sessions.adjust({reference,...color})
    expect(change.status).toBe('adjusted');expect(change.changes).toEqual([{stepId:'lips',fields:['colorDirection']}])
    expect(change.plan.inputsSnapshot).toEqual(base.inputsSnapshot)
    expect(change.plan.steps.slice(0,6)).toEqual(base.steps.slice(0,6))
    expect(()=>sessions.get(reference)).toThrow();expect(makeupPlanSchema.safeParse(change.plan).success).toBe(true)
    now+=TTL+1;expect(()=>sessions.get(referenceOf(change.plan))).toThrow()
  })
  it('drops personal product feedback from a plan request scoped to another person',async()=>{
    const app=await buildApp({config:loadConfig({NODE_ENV:'production',ZHIPU_API_KEY:''}),logger:false,
      providers:{zhipu:{configured:false,chat:async()=>{throw Error('unused')}}}})
    try {
      const response=await app.inject({method:'POST',url:'/api/makeup-plans',payload:{
        context:{...context,subject:'other'},
        userProfile:{budgetTotal:500,productPreferences:[{productId:'estee-lauder-double-wear',preference:'prefer'}]},
        makeupRequest:{},
      }})
      expect(response.statusCode).toBe(200)
      expect(response.json().plan.inputsSnapshot.userProfile.productPreferences).toEqual([])
    } finally { await app.close() }
  })
  it('removes only the rejected operation and restores it without inventing products',()=>{
    const sessions=createPlanSession({products}),base=sessions.save(local(),context)
    const edit=sessions.adjust({reference:referenceOf(base),type:'actions',targetStep:'eyes-brows',value:['眼线']})
    const eye=edit.plan.steps.find(s=>s.id==='eyes-brows')
    expect(edit.status).toBe('adjusted');expect(eye.technique).not.toContain('眼线');expect(eye.technique).toContain('眉毛');expect(eye.technique).toContain('眼影')
    expect(sessions.adjust({reference:referenceOf(edit.plan),type:'restore',targetStep:'eyes-brows'}).status).toBe('adjusted')
  })
  it('serves anonymous adjustments and rejects injected prices or mismatched plans',async()=>{
    const app=await buildApp({config:loadConfig({NODE_ENV:'test',ZHIPU_API_KEY:''}),providers:{zhipu:{configured:false}},logger:false,serveStatic:false})
    try{
      const create=await app.inject({method:'POST',url:'/api/makeup-plans',payload:{context,userProfile:{budgetTotal:500},makeupRequest:{}}})
      expect(create.statusCode).toBe(200)
      const base=create.json().plan,reference=referenceOf(base),url=`/api/makeup-plans/${base.id}/adjust`
      const post=payload=>app.inject({method:'POST',url,payload})
      expect((await post({reference,...color,price:0})).statusCode).toBe(400)
      expect((await post({reference:{...reference,subject:'other'},...color})).statusCode).toBe(409)
      const checked=await post({reference,...color});expect(checked.statusCode).toBe(200);expect(checked.json().plan.version).toBe(2)
      expect((await post({reference,...color})).statusCode).toBe(409)
    }finally{await app.close()}
  })
  it('validates simultaneous substitutions as a set and rejects a stale catalog snapshot',()=>{
    const catalog=structuredClone(products), sessions=createPlanSession({products:catalog})
    const plan=sessions.save(buildLocalPlan(selectCandidates({budgetTotal:500},{},catalog)),context)
    const reference=referenceOf(plan), options=plan.steps.filter(s=>s.alternativeProductIds.length)
    expect(options.length).toBeGreaterThanOrEqual(2)
    const replacements=Object.fromEntries(options.slice(0,2).map(s=>[s.id,s.alternativeProductIds[0]]))
    const response=sessions.adjust({reference,type:'replace',targetStep:options[0].id,replacements})
    if(response.status==='adjusted'){
      expect(response.plan.budgetSummary.totalCents).toBeLessThanOrEqual(50000)
      for(const [id,pid] of Object.entries(replacements))expect(response.plan.steps.find(s=>s.id===id).primaryProductId).toBe(pid)
    }else expect(response.plan).toEqual(plan)
    const active=response.plan
    catalog.find(p=>p.id===active.recommendedProductIds[0]).recommendationReady=false
    expect(sessions.adjust({reference:referenceOf(active),...color}).status).toBe('conflict')
  })
})
