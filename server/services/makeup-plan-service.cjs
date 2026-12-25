const {
  makeupPlanSchema,
  makeupRequestSchema,
  userProfileSchema,
} = require('../schemas.cjs')
const { selectPlanKnowledge, applyPlanKnowledge } = require('../knowledge/plan-knowledge.cjs')
const { formatKnowledgeContext, isCurrentEntry } = require('../knowledge/beauty-knowledge.cjs')

const { PLAN_STEPS, primaryIds,
  totalCents, fitsBudget, validatePlanBusiness, modelCandidateSnapshot } = require('./makeup-plan-rules.cjs')
const BASE_CATEGORIES = new Set(PLAN_STEPS.base.products)
const EYE_CATEGORIES = new Set(PLAN_STEPS['eyes-brows'].products)

function unique(values) {
  return [...new Set(values.filter(Boolean))]
}

function selectCandidates(userProfileInput, makeupRequestInput, products, { forModel = true } = {}) {
  const userProfile=userProfileSchema.parse(userProfileInput || {})
  const makeupRequest=makeupRequestSchema.parse(makeupRequestInput || {})
  const {rankCandidates}=require('../../src/features/recommendation/engine.js')
  const {planConditions}=require('./makeup-plan-rules.cjs')
  const ranked=rankCandidates(products,planConditions(userProfile,makeupRequest),'','plan')
  const candidates=ranked.ranked.map(({product,evidence:_,role,...evidence})=>({product,evidence}))
  const selection={userProfile,makeupRequest,candidates,candidateEvidence:candidates.map(x=>({productId:x.product.id,...x.evidence})),filterTrace:ranked.trace.map(x=>({id:x.product.id,reasons:x.reasons}))}
  if (forModel) selection.modelCandidates=Object.freeze(modelCandidateSnapshot(selection).map(x=>Object.freeze(structuredClone(x))))
  return selection
}

function colorDirection(profile, request) {
  if (profile.undertone === '冷调') return '偏冷的玫瑰、豆沙或灰粉方向，先少量叠加'
  if (profile.undertone === '暖调') return '偏暖的杏桃、奶茶或砖红方向，注意与底妆边界自然'
  if (request.style.includes('浓') || request.style.includes('氛围')) return '根据场合选择低饱和棕、莓果或砖红方向'
  return '低饱和裸粉、杏桃或棕调方向，优先少量叠加并观察整体平衡'
}

function buildSteps(selection) {
  const { userProfile: profile, makeupRequest: request, candidates } = selection
  const groups=Object.entries(PLAN_STEPS).filter(([,r])=>r.products.length).map(([id,r])=>({id,
    priority:request.priorities.some(v=>id==='base' && /底妆|遮瑕/.test(v) || id==='eyes-brows' && /眼/.test(v) || id==='lips' && /唇/.test(v))?2:id==='base'?1:0,
    candidates:candidates.filter(x=>r.products.includes(x.product.category))}))
  const result=require('./plan-combination.cjs').chooseCombination(groups,require('./makeup-plan-rules.cjs').budgetCents(profile),{locked:selection.locked || {}})
  selection.selectionTrace={algorithm:result.algorithm,nodes:result.nodes,truncated:result.truncated,maxNodes:result.maxNodes}
  if(!result.feasible)throw Object.assign(new Error('无法满足锁定条件和预算。'),{code:'PLAN_LOCK_CONFLICT'})
  const byStep=id=>candidates.find(x=>x.product.id===result.ids?.[id])?.product || null
  const base=byStep('base'),concealer=byStep('conceal'),powder=byStep('set'),eyeProduct=byStep('eyes-brows'),cheeks=byStep('cheeks'),lips=byStep('lips')
  const baseReasons = selection.candidateEvidence.find((item) => item.productId === base?.id)?.matchedConditions || []
  const concealerReasons = selection.candidateEvidence.find((item) => item.productId === concealer?.id)?.matchedConditions || []
  const powderReasons = selection.candidateEvidence.find((item) => item.productId === powder?.id)?.matchedConditions || []
  const noProduct = '当前预算或受控资料不足，暂不推荐该步骤商品，保留手法和颜色方向。'

  return [
    {
      id: 'prep',
      category: '妆前',
      goal: '让底妆有均匀、可调整的起点',
      technique: profile.skinType === '油皮' || profile.skinType === '混油皮'
        ? '薄涂保湿，T 区等候成膜后再上底妆；不要一次叠太多妆前。'
        : '分区保湿，干燥处等候吸收后再上底妆，避免厚重打底。',
      texture: '轻薄乳液或凝露',
      colorDirection: '不涉及颜色',
      primaryProductId: null,
      alternativeProductIds: [],
      reasons: ['依据自述肤质安排分区妆前，不进行医疗判断。'],
      cautions: ['如果出现刺痛、红肿或明显不适，应停止使用并咨询合格专业人员。'],
    },
    {
      id: 'base',
      category: '底妆',
      goal: '均匀肤色并保留适度真实肌理',
      technique: base ? '从面中向外少量点涂，再用海绵或刷具薄薄铺开；需要遮盖处分次叠加。' : '先在面中少量试用，确认色号与妆效后再扩大范围。',
      texture: base?.category==='素颜霜' ? '素颜霜薄涂' : base?.finish || '轻薄液体或气垫质地',
      colorDirection: profile.undertone === 'unknown' ? '先在自然光下比较明度和冷暖，不把文字建议当作最终试色。' : `${profile.undertone}方向，先试最接近肤色的一枚代表色号。`,
      primaryProductId: base?.id || null,
      alternativeProductIds: candidates.filter(({ product }) => BASE_CATEGORIES.has(product.category) && product.id !== base?.id).slice(0, 2).map(({ product }) => product.id),
      reasons: base ? unique([base.category==='素颜霜' ? '按预算和品牌筛选，作为面部轻妆打底候选，具体肤质适配需试用' : '已检查预算和排除品牌，肤质方向参考站内编辑记录', ...baseReasons]).slice(0, 5) : [noProduct],
      cautions: base?.cautions?.slice(0, 2) || ['目前没有能对应上的底妆选择，先在自然光下少量试用，确认颜色和妆效后再扩大范围。'],
    },
    {
      id: 'conceal',
      category: '局部遮瑕',
      goal: '只处理需要修饰的局部，避免全脸变厚',
      technique: concealer ? '点涂在局部，等待片刻后用边缘余量晕开；眼下从少量开始。' : '用少量底妆余量局部叠加，先观察是否真的需要专门遮瑕。',
      texture: concealer?.finish || '薄层遮瑕质地',
      colorDirection: '眼下通常可比底妆亮半级，但仍需在自然光下确认。',
      primaryProductId: concealer?.id || null,
      alternativeProductIds: candidates.filter(({ product }) => product.category === '遮瑕' && product.id !== concealer?.id).slice(0, 2).map(({ product }) => product.id),
      reasons: concealer ? unique(['候选通过硬条件筛选', ...concealerReasons]).slice(0, 5) : [noProduct],
      cautions: concealer?.cautions?.slice(0, 2) || ['敏感或不适部位不要强行遮盖。'],
    },
    {
      id: 'set',
      category: '定妆',
      goal: '在需要的位置增加稳定度，而不是把全脸压成同一种质感',
      technique: powder ? '用少量散粉按压 T 区、鼻翼或容易移位的位置，干燥处少量或跳过。' : '使用现有定妆方式少量按压，先观察妆面变化。',
      texture: powder?.finish || '轻薄粉体',
      colorDirection: '透明或接近肤色的方向，避免过量造成泛白。',
      primaryProductId: powder?.id || null,
      alternativeProductIds: candidates.filter(({ product }) => product.category === '散粉' && product.id !== powder?.id).slice(0, 2).map(({ product }) => product.id),
      reasons: powder ? unique(['根据带妆时长和场景评分', ...powderReasons]).slice(0, 5) : [noProduct],
      cautions: powder?.cautions?.slice(0, 2) || ['干皮或局部起皮时不要全脸反复叠粉。'],
    },
    {
      id: 'eyes-brows',
      category: '眉眼',
      goal: '建立轮廓，但保留适合日常的轻重关系',
      technique: request.style.includes('浓') || request.style.includes('氛围') ? '眉尾和眼尾逐步加深，边缘用刷具晕开；先完成一侧再对照。' : '用贴近眉毛和睫毛根部的颜色轻轻填补空隙，眼尾只加一点深度。',
      texture: eyeProduct?.finish || '细粉或柔滑笔触',
      colorDirection: colorDirection(profile, request),
      primaryProductId: eyeProduct?.id || null,
      alternativeProductIds: candidates.filter(({ product }) => EYE_CATEGORIES.has(product.category) && product.id !== eyeProduct?.id).slice(0, 2).map(({ product }) => product.id),
      reasons: eyeProduct
        ? unique(['候选通过预算、排除品牌等硬条件；眉形与眼影颜色仍需用户自行纠正', ...(selection.candidateEvidence.find((item) => item.productId === eyeProduct.id)?.matchedConditions || [])]).slice(0, 5)
        : ['目前没有能放心推荐的眉妆、眼影、睫毛膏或眼线产品，我先给你方法和颜色方向。'],
      cautions: eyeProduct?.cautions?.slice(0, 2) || ['眼周出现刺痛、红肿或不适时立即停止使用。'],
    },
    {
      id: 'cheeks',
      category: '腮红',
      goal: '把气色放在面部结构需要的位置',
      technique: '微笑后从颧骨高点向外上方少量晕开，先轻后重，避免一开始集中在鼻翼附近。',
      texture: '粉状或膏状均可，优先选择容易少量叠加的质地',
      colorDirection: colorDirection(profile, request),
      primaryProductId: cheeks?.id || null,
      alternativeProductIds: candidates.filter(({ product }) => product.category === '腮红').slice(1, 3).map(({ product }) => product.id),
      reasons: cheeks
        ? ['按站内品类和预算筛选，具体色号仍需试色。']
        : ['目前没有能放心推荐的腮红产品，我先给你可调整的手法和颜色方向。'],
      cautions: cheeks?.cautions?.slice(0, 2) || ['颜色方向受光线影响明显，完成后请在自然光下复核。'],
    },
    {
      id: 'lips',
      category: '唇妆',
      goal: '让整体色彩完成闭环',
      technique: '先薄涂一层确认边界，再决定是否叠加；需要更自然时用指腹轻拍边缘。',
      texture: '根据场景选择润泽或柔雾质地',
      colorDirection: colorDirection(profile, request),
      primaryProductId: lips?.id || null,
      alternativeProductIds: candidates.filter(({ product }) => product.category === '唇妆').slice(1, 3).map(({ product }) => product.id),
      reasons: lips
        ? ['按站内品类和预算筛选，颜色还要结合你的唇色确认。']
        : ['目前没有能放心推荐的唇妆产品，所以先不列具体商品或价格。'],
      cautions: lips?.cautions?.slice(0, 2) || ['唇部干燥、破损或不适时先暂停使用相关产品。'],
    },
  ]
}

function buildLocalPlan(selection, fallbackReason = '我先按你提供的条件整理了一版方案。', now = new Date()) {
  const { userProfile, makeupRequest, candidates } = selection
  const catalog = candidates.map(({ product }) => product)
  const steps = buildSteps(selection)
  for (const step of steps) {
    step.alternativeProductIds = step.primaryProductId ? candidates.filter(({ product }) =>
      PLAN_STEPS[step.id].products.includes(product.category) && product.id !== step.primaryProductId
      && fitsBudget(steps.map((item) => item === step ? { ...item, primaryProductId: product.id } : item), catalog, userProfile))
      .slice(0, 2).map(({ product }) => product.id) : []
    if (!step.primaryProductId && PLAN_STEPS[step.id].products.length) step.reasons = ['当前预算或受控资料不足，暂不推荐该步骤商品，保留手法和颜色方向。']
  }
  const recommendedProductIds = primaryIds(steps)
  const limitations = [
    ...(fallbackReason ? [fallbackReason] : []),
    ...(selection.weatherContext ? ['天气只作为场景参考，不代表任何产品的实测效果。', ...selection.weatherContext.limitations] : []),
    '部分产品的价格、评分、外部信息或图片授权仍待核验；有官网来源也不代表已获得图片再利用授权。',
    '不上传照片也可以完成本方案；本阶段没有进行人脸分析或医疗判断。',
  ]
  const plan = makeupPlanSchema.parse(applyPlanKnowledge({
    id: `plan-${require('node:crypto').randomUUID()}`,
    title: `${makeupRequest.scene}${makeupRequest.style}妆容方案`,
    summary: `根据${userProfile.skinType === 'unknown' ? '当前自述条件' : userProfile.skinType}、${makeupRequest.scene}和${makeupRequest.style}偏好，先用少量底妆建立均匀度，再按需要局部遮瑕、定妆和补足眉眼腮红唇色。`,
    inputsSnapshot: { userProfile, makeupRequest },
    externalContextSummary: selection.weatherContext?.summary || '方案依据你提供的肤质、场景和偏好整理。',
    steps,
    recommendedProductIds,
    candidateEvidence: evidenceForSteps(steps, candidates),
    confidence: candidates.length ? 0.72 : 0.42,
    limitations,
    sourceMode: 'local',
    createdAt: now.toISOString(),
    selectionTrace:selection.selectionTrace,
    schemaVersion: 'makeup-plan.v1',
  }, selection.knowledge || selectPlanKnowledge(userProfile, makeupRequest)))
  applyPlanningConstraints(plan, selection)
  addPlanBoundaries(plan, selection, catalog)
  if (!validatePlanBusiness(plan, selection, catalog)) throw new Error('Invalid local plan')
  return makeupPlanSchema.parse(plan)
}

function evidenceForSteps(steps, candidates) {
  const ids = new Set(steps.flatMap((step) => [step.primaryProductId, ...step.alternativeProductIds]).filter(Boolean))
  return candidates.filter(({ product }) => ids.has(product.id)).map(({ product, evidence }) => ({ productId: product.id, ...evidence }))
}

function addPlanBoundaries(plan, selection, products) {
  const amount = (totalCents(plan.steps, products) / 100).toFixed(2)
  const limit = require('./makeup-plan-rules.cjs').budgetCents(selection.userProfile)
  plan.budgetSummary={totalCents:totalCents(plan.steps,products),limitCents:limit,gapSteps:plan.steps.filter(s=>PLAN_STEPS[s.id].products.length && !s.primaryProductId && s.status!=='skipped').map(s=>s.id),priceDates:[...new Set(products.filter(p=>primaryIds(plan.steps).includes(p.id)).map(p=>p.priceVerifiedAt || null))],label:'历史参考价合计，非实时结算价。备选仅按单步替换校验，多步需重新校验。'}
  const gaps = plan.steps.filter((step) => PLAN_STEPS[step.id].products.length && !step.primaryProductId && step.status!=='skipped')
  const notes = [`主选商品去重历史参考价合计 ${amount} 元${limit!==null ? `，整套预算 ${limit/100} 元` : '，未设置预算上限'}。参考价沿用站内核验日期，不代表实时成交价。备选按单步替换校验，不与主选重复累计。`,
    ...(gaps.length ? [`${gaps.map((step) => step.category).join('、')}因预算或受控资料不足未配商品，步骤保留，不需为凑齐而购买。`] : [])]
  plan.limitations = [...notes, ...plan.limitations].slice(0,12)
}

function applyPlanningConstraints(plan,selection) {
  const request=selection.makeupRequest, short=request.minutes && request.minutes<=10
  for(const step of plan.steps) {
    const rejected=request.rejectedActions || []
    step.omittedActions=step.id==='eyes-brows'?rejected.filter(x=>['眉妆','眼影','眼线','睫毛膏'].includes(x)):[]
    if (rejected.includes(step.category) || step.id==='eyes-brows' && step.omittedActions.length===4) {
      Object.assign(step,{status:'skipped',goal:'按要求跳过',cautions:[],primaryProductId:null,alternativeProductIds:[],technique:'按你的要求跳过本步骤。',texture:'不使用',colorDirection:'不涉及颜色',reasons:['用户明确跳过。']})
    } else if(step.id==='eyes-brows' && step.omittedActions.length) {
      const actions=[['眉妆','用少量颜色填补眉毛空隙。'],['眼影','选择低饱和眼影少量晕开。'],['眼线','按需要轻描睫毛根部。'],['睫毛膏','按需要少量刷涂。']].filter(([name])=>!rejected.includes(name))
      step.technique=actions.map(x=>x[1]).join('')
      step.reasons=['仅保留你允许的眉眼操作。',...step.reasons].slice(0,6)
    }
    if(step.id==='base' && step.status!=='skipped' && /正式|答辩|面试|婚礼/.test(request.scene))step.technique+=' 重要场合建议先在接近现场的光线下核对面部与颈部边界。'
    if(step.id==='lips' && step.status!=='skipped' && request.priorities.some(v=>/眼唇/.test(v)))step.technique+=' 眼唇重点时先确定唇色深浅，再检查与眼妆的平衡。'
    if(step.id==='cheeks' && step.status!=='skipped' && selection.userProfile.skillLevel==='新手')step.technique+=' 新手可先在手背减去余粉，再对照两侧。'
    if(short && ['base','conceal','cheeks','lips'].includes(step.id) && step.status!=='skipped') step.technique='时间有限时，'+step.technique+' 本步从一层开始，确认需要后再叠加。'
  }
  const activeIds=new Set(plan.steps.filter(s=>s.status!=='skipped').map(s=>s.id))
  if (activeIds.size!==plan.steps.length) {
    plan.summary='按当前场景和偏好保留以下步骤。已跳过的部分不计入商品清单。'
    plan.knowledgeEvidence=plan.knowledgeEvidence.map(entry=>({...entry,stepIds:entry.stepIds.filter(id=>activeIds.has(id))})).filter(entry=>entry.stepIds.length)
  }
  plan.recommendedProductIds=primaryIds(plan.steps)
  plan.candidateEvidence=evidenceForSteps(plan.steps,selection.candidates).map(e=>({...e,knowledgeEvidenceIds:(plan.knowledgeEvidence||[]).filter(k=>plan.steps.some(s=>k.stepIds?.includes(s.id)&&[s.primaryProductId,...s.alternativeProductIds].includes(e.productId))).map(k=>k.id)}))
  if(plan.sourceMode==='model' && !plan.recommendedProductIds.length && selection.candidates.length)plan.limitations.unshift('本次模型没有选定商品，仅提供手法。可在工作台重新生成以核对可用组合。')
  if(request.minutes) plan.limitations.push('化妆时间 '+request.minutes+' 分钟仅作规划参考，完成速度因熟练度而异。')
  if(selection.userProfile.skillLevel==='新手') plan.limitations.push('新手建议先练习一侧并核对边界，避免一次堆叠。')
}

const modelDraftSchema = makeupPlanSchema.pick({
  title: true,
  summary: true,
  externalContextSummary: true,
  steps: true,
  recommendedProductIds: true,
  confidence: true,
  limitations: true,
}).extend({ limitations: makeupPlanSchema.shape.limitations.max(10) }).strict()

function extractJson(raw) {
  const text = String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  try {
    return JSON.parse(text)
  } catch { return null }
}

function productDigest(candidates) {
  return candidates.map(({ product, evidence }) => ({
    id: product.id,
    brand: product.brand,
    name: product.name,
    category: product.category,
    finish: product.finish,
    price: product.price,
    skins: product.skins,
    scenes: product.scenes,
    evidence,
  }))
}

function buildPlanPrompt(selection) {
  const weather = selection.weatherContext
  const weatherBlock = weather ? `\n天气参考（只用于场景调整，不是产品实测证据）：${JSON.stringify(weather)}\n天气调整：高温潮湿时建议轻薄少叠层、按需定妆并提醒补妆；干燥大风时加强妆前保湿，避免过度控油；下雨高湿时可选择防水或持妆方向；温差大时提醒留意起皮和斑驳。不得把天气写成某款产品的功效证明，商品只能从候选中选择。` : ''
  return `你是 YasPretty 的结构化妆容方案编排器。只返回一个 JSON 对象，不要 Markdown，不要解释。
规则：
1. 只能使用候选清单中的 product id；不得创造产品、价格、色号、来源或功效事实。
2. 用户的肤质、预算、明确拒绝项和排除品牌是硬条件，妆效偏好用于排序，不能越过。
3. 方案必须包含妆前、底妆、局部遮瑕、定妆、眉眼、腮红、唇妆 7 个步骤；没有对应产品时 primaryProductId 必须为 null，只写手法和颜色方向。
4. 不做医疗诊断、敏感属性推断或绝对化承诺；使用“建议”“先试”“受光线影响”等表达。
5. 不要把编辑示例评分写成真实用户统计。

用户自述：${JSON.stringify({ ...selection.userProfile, city: undefined, concerns: undefined, sensitivities: undefined })}
妆容需求：${JSON.stringify(selection.makeupRequest)}
${weatherBlock}
候选产品和确定性 evidence：${JSON.stringify(productDigest(selection.modelCandidates))}
${formatKnowledgeContext((selection.knowledge || selectPlanKnowledge(selection.userProfile, selection.makeupRequest)).map(({ entry }) => entry))}
知识仅支持一般手法，不能改变候选、价格或其他商品事实；必要安全边界必须保留。

使用以下步骤 id/category 映射 ${JSON.stringify(Object.fromEntries(Object.entries(PLAN_STEPS).map(([id, rule]) => [id, rule.category])))}。contour 可选且只提供手法。每步最多两个备选。
budgetTotal 为整套总预算，结合 budgetMode 区分显式0与未填。主选去重参考价合计及每个备选单独替换后的合计均不得超过预算。预算不足的步骤留空并说明限制。参考价不是实时成交价。
只选择各步骤的主选和备选，按顺序返回 {"choices":[{"id":"步骤id","primaryProductId":null,"alternativeProductIds":[]}]}，包含全部基础步骤。不要输出说明、链接、价格或任何自由文本。手法与限制由服务端绑定。`
}

function validateModelDraft(draft, selection, products) {
  const parsed = modelDraftSchema.safeParse(draft)
  if (!parsed.success) return null
  if (!validatePlanBusiness(parsed.data, selection, products, selection.modelCandidates)) return null
  return parsed.data
}

// Only choices survive. Product-dependent copy must follow the chosen candidate.
const choicesSchema = require('zod').z.strictObject({
  choices: require('zod').z.array(makeupPlanSchema.shape.steps.element.pick({
    id: true, primaryProductId: true, alternativeProductIds: true,
  })).length(7),
})
function materializeChoices(raw, selection, products) {
  const choices = choicesSchema.safeParse(raw)
  const local = buildLocalPlan(selection)
  if (!choices.success) {
    const draft = validateModelDraft(raw, selection, products)
    if (!draft) return null
    const same = require('node:util').isDeepStrictEqual
    const template = draft.recommendedProductIds.length ? local : buildLocalPlan({ ...selection, candidates: [], candidateEvidence: [] })
    if (draft.title !== template.title || draft.summary !== template.summary || draft.externalContextSummary !== template.externalContextSummary
      || draft.steps.some((step, i) => {
        const expected = template.steps[i]
        return !expected || ['id','goal','technique','texture','colorDirection','cautions'].some(key => !same(step[key], expected[key]))
          || step.reasons.some(text => !expected.reasons.includes(text))
      }) || draft.limitations.some(text => !template.limitations.includes(text) && !text.startsWith('主选商品去重历史参考价合计 '))) return null
  }
  const choicesByStep = choices.success ? choices.data.choices : raw.steps.filter(s => s.id !== 'contour')
  const templates = buildSteps(selection)
  if (choicesByStep.length !== templates.length || templates.some((s, i) => choicesByStep[i].id !== s.id)) return null
  const steps = templates.map((step, i) => {
    const { primaryProductId, alternativeProductIds } = choicesByStep[i]
    if (step.primaryProductId === primaryProductId) return { ...step, alternativeProductIds }
    const chosen = selection.modelCandidates.find(c => c.product.id === primaryProductId)
    return { ...step, primaryProductId, alternativeProductIds,
      texture: chosen?.product.finish || '按需选择容易薄涂的质地',
      reasons: chosen ? ['通过品类与预算筛选。', ...chosen.evidence.matchedConditions].slice(0, 5) : ['仅提供手法，未指定商品。'],
      cautions: chosen?.product.cautions?.slice(0, 2) || ['先少量试用。'] }
  })
  const { title, summary, externalContextSummary, confidence } = local
  return validateModelDraft({ title, summary, externalContextSummary, confidence, steps, recommendedProductIds: primaryIds(steps),
    limitations: ['手法为一般参考，未关联资料的步骤来自本地模板。商品按站内条件筛选，适配需试用。'] }, selection, products)
}

function createAssistantPlan(draft, selection, now) {
  const weatherLimit = '天气只作为场景参考，不代表任何产品的实测效果。'
  const plan = makeupPlanSchema.parse(applyPlanKnowledge({
    ...draft,
    externalContextSummary: selection.weatherContext?.summary || draft.externalContextSummary,
    limitations: [...new Set([...(draft.limitations || []), ...(selection.weatherContext ? [weatherLimit, ...selection.weatherContext.limitations] : [])])].slice(0, 10),
    id: `plan-${require('node:crypto').randomUUID()}`,
    inputsSnapshot: { userProfile: selection.userProfile, makeupRequest: selection.makeupRequest },
    candidateEvidence: evidenceForSteps(draft.steps, selection.modelCandidates),
    sourceMode: 'model',
    createdAt: now.toISOString(),
    schemaVersion: 'makeup-plan.v1',
  }, selection.knowledge || []))
  applyPlanningConstraints(plan, selection)
  addPlanBoundaries(plan, selection, selection.candidates.map(({ product }) => product))
  if (!validatePlanBusiness(plan, selection, selection.candidates.map(({ product }) => product), selection.modelCandidates)) throw new Error('Invalid model plan')
  return makeupPlanSchema.parse(plan)
}

function createMakeupPlanService({ zhipuProvider, products, clock = () => new Date() }) {
  return {
    async create(input, context = {}) {
      const provider = context.provider || zhipuProvider
      const forModel = provider?.configured && !input.userProfile?.productPreferences?.length
      const selection = selectCandidates(input.userProfile, input.makeupRequest, products, { forModel: Boolean(forModel) })
      selection.weatherContext = input.weatherContext
      selection.knowledge = selectPlanKnowledge(selection.userProfile, selection.makeupRequest, context.knowledgeBudget)
      if (!forModel) return buildLocalPlan(selection, undefined, clock())

      try {
        const prompt = buildPlanPrompt(selection)
        const stillCurrent = () => selection.knowledge.every(({ entry }) => isCurrentEntry(entry))
          && selection.modelCandidates.every(({ product }) => require('node:util').isDeepStrictEqual(product, products.find(p => p.id === product.id)))
        const generate = async content => {
          if (context.signal?.aborted || Date.now() >= context.deadline) throw new Error('Plan request expired')
          const raw = await provider.chat([{ role: 'system', content }], {
            maxAttempts: 1, signal:context.signal, deadline:context.deadline,
          })
          return stillCurrent() ? materializeChoices(extractJson(raw), selection, products) : null
        }
        let draft = await generate(prompt)
        if (!draft && stillCurrent()) {
          draft = await generate(prompt + '\n上一次输出无法通过 schema。请修复步骤唯一性、必需步骤、品类、主备选一致性、候选 product id、硬条件和整套预算，仍然只返回 JSON。')
        }
        if (draft && stillCurrent()) return createAssistantPlan(draft, selection, clock())
      } catch {
        // Provider errors intentionally degrade to the deterministic local plan.
      }
      const current = selectCandidates(input.userProfile, input.makeupRequest, products, { forModel: false })
      current.knowledge = selection.knowledge.filter(({ entry }) => isCurrentEntry(entry))
      current.weatherContext = selection.weatherContext
      return buildLocalPlan(current, '完整方案服务暂时不可用，我先按现有条件整理一版。', clock())
    },
  }
}

module.exports = {
  buildLocalPlan,
  buildPlanPrompt,
  createMakeupPlanService,
  evidenceForSteps, addPlanBoundaries, applyPlanningConstraints,
  selectCandidates,
  validateModelDraft,
}
