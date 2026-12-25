const { randomUUID }=require('node:crypto')
const { isDeepStrictEqual }=require('node:util')
const { AppError }=require('../errors.cjs')
const { makeupPlanSchema,planAdjustmentSchema,adjustmentResultSchema }=require('../schemas.cjs')
const { PLAN_STEPS,primaryIds,validatePlanBusiness,fitsBudget,moneyCents }=require('./makeup-plan-rules.cjs')
const { selectCandidates,buildLocalPlan,evidenceForSteps,addPlanBoundaries }=require('./makeup-plan-service.cjs')
const { selectPlanKnowledge }=require('../knowledge/plan-knowledge.cjs')
const { isCurrentEntry }=require('../knowledge/beauty-knowledge.cjs')
const { checkAnswer }=require('./assistant/answer-check.cjs')
const { planClaims }=require('./assistant/grounding.cjs')
const TTL=30*60*1000, CAPACITY=128
const referenceOf=plan=>({...plan.context,id:plan.id,version:plan.version})
const changedFields=(a,b)=>Object.keys(b).filter(k=>!isDeepStrictEqual(a[k],b[k]))
function result(status,plan,changes=[],unmet=[]) {
  return adjustmentResultSchema.parse({status,plan,changes,unmet,preservedSteps:plan.steps.filter(s=>!changes.some(c=>c.stepId===s.id)).map(s=>s.id)})
}
function parseAdjustment(query) {
  const targetQuery=query.match(/(?:只替换|只换|只调整|只修改|只改)(.+)/)?.[1] || query
  const match=targetQuery.match(/底妆|粉底|眉眼|眉毛|眼影|眼线|腮红|唇色|唇妆|口红|遮瑕|定妆|妆前|第[一二三四五六七1-7]步/)
  let targetStep=match && ({底妆:'base',粉底:'base',眉眼:'eyes-brows',眉毛:'eyes-brows',眼影:'eyes-brows',眼线:'eyes-brows',腮红:'cheeks',唇色:'lips',唇妆:'lips',口红:'lips',遮瑕:'conceal',定妆:'set',妆前:'prep'}[match[0]])
  if(match?.[0].startsWith('第')) targetStep=Object.keys(PLAN_STEPS)[Number(match[0][1])?Number(match[0][1])-1:'一二三四五六七'.indexOf(match[0][1])]
  if(/(?:去掉|不画|跳过|删掉|不要).*?(?:眼线|眼影)|(?:眼线|眼影).*?(?:去掉|删掉|跳过)/.test(query))return {type:'actions',targetStep:'eyes-brows',value:[query.includes('眼线')?'眼线':'眼影']}
  if(/恢复/.test(query)&&targetStep)return {type:'restore',targetStep}
  if(/去掉|跳过|删掉/.test(query)&&targetStep)return {type:'skip',targetStep}
  if(/便宜|平价/.test(query)&&targetStep)return {type:'cheaper',targetStep}
  if(/唇色|颜色/.test(query)&&targetStep)return {type:'color',targetStep,value:/日常|自然/.test(query)?'低饱和日常豆沙方向，先少量试色':'柔和杏桃方向，先少量试色'}
  if(/妆效/.test(query)&&targetStep==='base')return {type:'finish',targetStep,value:/哑光/.test(query)?'哑光':/柔雾/.test(query)?'柔雾':'自然光泽'}
  const budget=query.match(/预算.{0,5}?(\d+(?:\.\d{1,2})?)/)
  if(budget)return {type:'budget',value:Number(budget[1])}
  const time=query.match(/(\d+|十|五)分钟/)
  if(time)return {type:'time',value:Number(time[1])||({十:10,五:5}[time[1]])}
  if(/换|替换/.test(targetQuery) || /只替换|只换/.test(query))if(targetStep)return {type:'replace',targetStep}
  return null
}
function createPlanSession({products,clock=()=>Date.now()}) {
  const cache=new Map()
  function save(plan,context) {
    if(!context)return plan
    const value=makeupPlanSchema.parse({...plan,context})
    for(const [key,row] of cache)if(row.expires<=clock())cache.delete(key)
    while(cache.size>=CAPACITY)cache.delete(cache.keys().next().value)
    cache.set(value.id,{plan:structuredClone(value),expires:clock()+TTL})
    return value
  }
  function get(ref) {
    const row=cache.get(ref.id)
    if(row?.superseded)throw new AppError('PLAN_VERSION_CONFLICT','方案已更新，请使用最新版本。',409)
    if(!row||row.expires<=clock()||!isDeepStrictEqual(row.plan.context,{sessionId:ref.sessionId,subject:ref.subject,taskId:ref.taskId}))throw new AppError('PLAN_UNAVAILABLE','当前会话没有这份有效方案，请重新生成。',409)
    if(row.plan.version!==ref.version)throw new AppError('PLAN_VERSION_CONFLICT','方案版本已变化，请使用最新方案重试。',409)
    return structuredClone(row.plan)
  }
  function adjust(raw) {
    const input=planAdjustmentSchema.parse(raw),base=get(input.reference)
    const {repository} = require('../knowledge/knowledge-index.cjs').knowledgeStore.read()
    if (base.knowledgeEvidence.some(item => repository.getDocumentById(item.id)?.version !== item.version ||
      item.sources.some(s=>!repository.getRelatedSources(item.id).some(r=>r.url===s.url && r.accessedAt===s.accessedAt))))
      throw new AppError('PLAN_VERSION_CONFLICT','旧方案的依据已更新或撤回，请重新生成。',409)
    const {type,targetStep,value,lockedSteps}=input
    const old=base.steps.find(s=>s.id===targetStep)
    const fail=(msg,status='unchanged')=>result(status,base,[],[msg])
    if(!['budget','time'].includes(type)&&!old)return fail('请指定要调整的步骤。')
    if(old?.status==='skipped' && type!=='restore')return fail('该步骤已跳过，请先恢复。')
    if(type==='finish' && base.inputsSnapshot.makeupRequest.excludedFinishes.includes(value))return fail('该妆效已明确排除，保持原方案。','conflict')
    if(lockedSteps.includes(targetStep))return fail('该步骤已锁定，请先解除锁定。','conflict')
    const profile=structuredClone(base.inputsSnapshot.userProfile),request=structuredClone(base.inputsSnapshot.makeupRequest)
    if(type==='budget'){
      if(typeof value!=='number'||moneyCents(value)===null)return fail('请填写有效的整套预算。')
      profile.budgetMode='limited';profile.budgetTotal=value
    }
    if(type==='time'){
      if(!Number.isInteger(value)||value<1||value>240)return fail('请填写有效的化妆分钟数。')
      request.minutes=value
    }
    if(type==='actions'){
      if(targetStep!=='eyes-brows'||!Array.isArray(value)||!value.every(x=>['眉妆','眼影','眼线','睫毛膏'].includes(x)))return fail('请明确要省略的眉眼操作。')
      request.rejectedActions=[...new Set([...request.rejectedActions,...value])]
    }
    if(type==='skip') request.rejectedActions=[...new Set([...request.rejectedActions,old.category,...PLAN_STEPS[old.id].products])]
    if(type==='restore') request.rejectedActions=request.rejectedActions.filter(v=>v!==old.category&&!PLAN_STEPS[old.id].products.includes(v))
    const selection=selectCandidates(profile,request,products,{forModel:false})
    for(const evidence of base.candidateEvidence){
      const current=products.find(p=>p.id===evidence.productId)
      if(!current || evidence.priceRecord && (moneyCents(current.price)!==moneyCents(evidence.priceRecord.amount)
        || evidence.priceRecord.verifiedAt!==(current.priceVerifiedAt || null)))return fail('商品价格记录已变化，请重新生成。','conflict')
    }
    selection.knowledge=selectPlanKnowledge(profile,request)
    if(type==='budget')selection.locked=Object.fromEntries(base.steps.filter(s=>lockedSteps.includes(s.id)).map(s=>[s.id,s.primaryProductId]))
    let fresh
    try{fresh=buildLocalPlan(selection)}catch(error){
      if(error.code==='PLAN_LOCK_CONFLICT')return fail('新预算与锁定商品冲突，请提高预算或明确解除锁定。','conflict')
      throw error
    }
    const next=structuredClone(base)
    next.inputsSnapshot={userProfile:profile,makeupRequest:request}
    const changes=[]
    if(type==='budget'||type==='time') {
      for(const step of next.steps){
        if(lockedSteps.includes(step.id))continue
        const renewed=fresh.steps.find(s=>s.id===step.id)
        if(type==='budget'&&renewed)Object.assign(step,renewed)
        if(type==='time'&&renewed)step.technique=renewed.technique
      }
      if(!fitsBudget(next.steps,products,profile))return fail('新预算与保留的商品冲突，请提高预算或明确解除锁定。','conflict')
    }else{
      const step=next.steps.find(s=>s.id===targetStep)
      if(['skip','restore','actions'].includes(type)){
        const renewed=fresh.steps.find(s=>s.id===targetStep)
        if(!renewed)return fail('该步骤不可恢复。')
        Object.assign(step,renewed)
      }
      if(type==='color'){
        if(typeof value!=='string'||!['低饱和日常豆沙方向，先少量试色','柔和杏桃方向，先少量试色','低饱和玫瑰色方向，先少量试色'].includes(value))return fail('请选择受支持的颜色方向。')
        step.colorDirection=value
      }
      if(type==='finish'){
        if(targetStep!=='base'||!['自然光泽','哑光','柔雾','奶油肌'].includes(value))return fail('请选择底妆妆效。')
        step.texture=value+'方向，先在局部试用确认效果'
        step.reasons=['仅调整底妆目标，商品实际妆效以资料和试用为准。']
      }
      if(type==='replace'||type==='cheaper'){
        const replacements=input.replacements||{[targetStep]:input.productId}
        if(!Object.hasOwn(replacements,targetStep)||Object.keys(replacements).length>6)return fail('请确认需要替换的步骤。')
        for(const [id,chosen] of Object.entries(replacements)){
          const s=next.steps.find(v=>v.id===id)
          if(!s||lockedSteps.includes(id)||!s.primaryProductId)return fail('所选步骤没有可替换商品或已经锁定。','conflict')
          const current=products.find(p=>p.id===s.primaryProductId)
          const candidate=selection.candidates.find(x=>PLAN_STEPS[id].products.includes(x.product.category)&&x.product.id!==current?.id&&(!chosen||x.product.id===chosen)&&
            (type!=='cheaper'||x.product.price<current.price)&&(input.replacements || fitsBudget(next.steps.map(v=>v===s?{...v,primaryProductId:x.product.id}:v),products,profile)))
          if(!candidate)return fail('没有满足所有条件和整套预算的替换商品，保留原方案。')
          s.primaryProductId=candidate.product.id
          s.reasons=['通过当前资格与整套预算校验。',...candidate.evidence.matchedConditions].slice(0,6)
          s.cautions=candidate.product.cautions?.slice(0,2)||[]
          s.texture=candidate.product.finish||'请按商品资料和试用结果确认质地'
        }
      }
    }
    if(!fitsBudget(next.steps,products,profile))return fail('组合替换后超出整套预算，原方案保持不变。','conflict')
    for(const s of next.steps){
      const valid=id=>selection.candidates.some(x=>x.product.id===id && PLAN_STEPS[s.id].products.includes(x.product.category))&&id!==s.primaryProductId&&fitsBudget(next.steps.map(v=>v===s?{...v,primaryProductId:id}:v),products,profile)
      if(s.primaryProductId && (!s.alternativeProductIds.every(valid)||s.primaryProductId!==base.steps.find(v=>v.id===s.id)?.primaryProductId))s.alternativeProductIds=selection.candidates.map(x=>x.product.id).filter(valid).slice(0,2)
      const fields=changedFields(base.steps.find(v=>v.id===s.id),s)
      if(fields.length)changes.push({stepId:s.id,fields})
      if(lockedSteps.includes(s.id)&&fields.length)return fail('锁定步骤与新条件冲突，请解除锁定或更改条件。','conflict')
    }
    if(!isDeepStrictEqual(base.inputsSnapshot,next.inputsSnapshot))changes.push({stepId:'inputs',fields:changedFields(base.inputsSnapshot,next.inputsSnapshot)})
    if(!changes.length)return fail('当前方案已符合该设置，没有产生变化。')
    if(type==='budget')next.selectionTrace=fresh.selectionTrace
    next.recommendedProductIds=primaryIds(next.steps)
    next.candidateEvidence=evidenceForSteps(next.steps,selection.candidates)
    next.knowledgeEvidence=fresh.knowledgeEvidence.map(e=>({...e,stepIds:e.stepIds.filter(id=>next.steps.some(s=>s.id===id&&s.status!=='skipped'))})).filter(e=>e.stepIds.length)
    next.candidateEvidence=next.candidateEvidence.map(e=>({...e,knowledgeEvidenceIds:next.knowledgeEvidence.filter(k=>next.steps.some(s=>k.stepIds.includes(s.id)&&[s.primaryProductId,...s.alternativeProductIds].includes(e.productId))).map(k=>k.id)}))
    const claims=next.steps.flatMap(step=>planClaims(next.knowledgeEvidence.filter(e=>e.stepIds.includes(step.id)),step))
    const sources=next.knowledgeEvidence.flatMap(entry=>entry.sources.map(source=>({...source,kind:'knowledge'})))
    const checkedEvidence=checkAnswer({
      answer:next.steps.map(step=>step.technique).join('\n'),answerMode:'local',intent:'makeup_plan',
      query:'调整方案',conditions:request,products,sources,evidence:{claims},
    })
    if(checkedEvidence.repaired)return fail('手法或来源校验未通过，请重新生成。','conflict')
    if(['skip','restore','actions'].includes(type))next.summary=fresh.summary
    next.limitations=fresh.limitations.filter(x=>!x.startsWith('主选商品去重')&&!x.includes('因预算或受控资料不足未配商品'))
    next.version=base.version+1;next.parentPlanId=base.id;next.id='plan-'+randomUUID();next.createdAt=new Date(clock()).toISOString();next.sourceMode='local'
    addPlanBoundaries(next,selection,products)
    if(!validatePlanBusiness(next,selection,products)||!selection.knowledge.every(({entry})=>isCurrentEntry(entry)))return fail('当前资料、预算或证据校验未通过，原方案保持不变。','conflict')
    const checked=result('adjusted',makeupPlanSchema.parse(next),changes)
    get(input.reference)
    cache.set(base.id,{superseded:true,expires:clock()+TTL})
    save(checked.plan,base.context)
    return checked
  }
  return {save,get,adjust}
}
module.exports={createPlanSession,referenceOf,parseAdjustment,TTL,CAPACITY}
