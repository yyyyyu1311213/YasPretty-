const { intentRouter, intentDecision, isWeatherText, isCatalogSizeQuestion, hasSkinDiscomfort, isContextualFollowup } = require('./intent-router.cjs')
const { namedProducts, resolveProducts } = require('./product-resolver.cjs')
const { factQuery } = require('./fact-query.cjs')
const { isDiscussionExclusion } = require('../../knowledge/knowledge-query.cjs')

function isQuestion(text) {
  if (isDiscussionExclusion(text)) return false
  return /怎么|如何|什么|是否|能否|能不能|有(?:没有|几个|哪些)|多少|多大|多久|哪里|哪款|哪个|吗|么|呢|区别|差别|不同|顺序|先.*还是|教程|步骤|技巧|原理|怎么办|推荐|比较|对比|解释|介绍|教我|方案|完整妆容|起皮|卡粉|刺痛|红肿|破损|瘙痒|天气|气温|温度|下雨|降雨|下雪|湿度|干不干|热不热|冷不冷|风大|几度/.test(text)
}

// These clauses change the requested presentation, rather than adding an
// independent question. Keeping them attached prevents a harmless request
// such as "能讲简单点吗" from becoming an off-topic refusal section.
function isAnswerStyleModifier(text) {
  return /^(?:再|更)(?:讲|说)(?:详细|具体)(?:一点|点|些)?$/.test(text) || /^(?:能不能|能|可以|请|麻烦)?(?:讲|说|解释|回答|写|表达)(?:得|的)?(?:再)?(?:简单|简短|直接|清楚|通俗|白话|接地气|详细|具体)(?:一点|点|些)?(?:吗|呢)?$/u.test(text)
    || /^(?:请)?把步骤说清楚(?:一点)?(?:吧)?$/u.test(text)
    || /^(?:再|更)?(?:详细|具体)(?:一点|点|些)?(?:说|讲|解释)?(?:吧|呢)?$/u.test(text)
    || /^(?:换个|换一种|再给我一种|还有别的)(?:化妆)?风格(?:吧|呢)?$/u.test(text)
    || /^(?:然后|接下来|接着)?(?:继续|接着|再)(?:给我|为我)?(?:讲|说|教|提供)?(?:一个|一下|一份)?(?:教程|步骤|详细教程)$/u.test(text)
    || /^(?:简单点|简单一点|说简单点|讲简单点|直接点|说直接点|怎么理解|换个说法|通俗点|短一点|简短点|(?:这点|这个|这里|这句话|这个问题)(?:该|要)?(?:怎么理解|什么意思|啥意思|咋看|怎么看))$/u.test(text)
}

function isTutorialContinuation(text) {
  return /^(?:然后|接下来|接着)?(?:继续|接着|再)(?:给我|为我)?(?:讲|说|教|提供)?(?:一个|一下|一份)?(?:教程|步骤|详细教程)$/u.test(String(text || '').trim())
}

function isMakeupProgressionFollowup(text) {
  return /^(?:(?:然后|接下来|接着|下一步)?(?:可以|还能|还可以)?(?:该|要)?(?:画|化|做|加|补)什么(?:了|呢)?|(?:然后|接下来|接着|下一步)(?:呢|可以呢)?)[。！!？?\s]*$/u.test(String(text || '').trim())
}

function isContextualRequest(text) {
  const trimmed = String(text || '').trim()
  if (/^(?:再|更)(?:讲|说)(?:详细|具体)/.test(trimmed) || isAnswerStyleModifier(trimmed) || isContextualFollowup(trimmed) || isTutorialContinuation(trimmed)) return true
  const parts = String(text || '').split(/(?:然后|接下来|接着|并且|同时)/u)
    .map((part) => part.replace(/^[，,；;。！？!?\s]+|[，,；;。！？!?\s]+$/gu, '').trim()).filter(Boolean)
  return parts.length > 0 && parts.every((part) => isAnswerStyleModifier(part) || isContextualFollowup(part) || isTutorialContinuation(part))
}

function stripAnswerStyleModifiers(text, splitConnectors = false) {
  const parts = splitConnectors
    ? String(text || '').split(/[，,；;。！？!?\n]+|(?:然后|接下来|接着)(?:呢|可以呢)?|并且|同时/u)
    : String(text || '').split(/([，,；;。！？!?\n])/u)
  if (!splitConnectors) {
    return parts.filter((part) => /[，,；;。！？!?\n]/u.test(part) || !isAnswerStyleModifier(part.trim()))
      .join('').replace(/[，,；;\s]+$/u, '').trim()
  }
  return parts.map((part) => part.trim()).filter((part) => part && !isAnswerStyleModifier(part) && !isContextualFollowup(part) && !isTutorialContinuation(part)).join('；')
}

function inheritKnowledgeFollowup(query, messages = [], products = [], taskState = null) {
  const text = String(query || '').trim()
  // Only substitute a self-correction on an active base tutorial. Never
  // concatenate the previous (now contradicted) skin or a product request.
  const correction = text.match(/^(?:我)?(?:刚刚|刚才)?(?:说错了?|更正一下|改成)[，,：: ]*(?:我)?(?:是|属于)?(干皮|油皮|混油皮|混干皮)[。！! ]*$/)
  if (correction && taskState?.status === 'active' && taskState.subject !== 'other'
    && taskState.goal?.intent === 'beauty_knowledge' && taskState.goal.category === '底妆'
    && !taskState.pending && !taskState.continuation && messages.at(-1)?.role === 'assistant') {
    return { query: correction[1] + '怎么上底妆', correctedSkin: true }
  }
  if (!isContextualRequest(text)) return null
  // A pending guided question or tutorial owns short continuations such as
  // "继续". Do not let a knowledge aside steal that task's next turn.
  if (taskState?.continuation?.question || taskState?.continuation?.beginnerContext) return null
  if (messages.at(-1)?.role !== 'assistant') return null
  const recent = messages.slice(-8)
  let skippedFollowups = 0
  for (let index = recent.length - 2; index >= 0; index -= 1) {
    const message = recent[index]
    if (message?.role !== 'user') continue
    const previousQuery = String(message.content || '').trim()
    if (!previousQuery) continue
    if (/(?:换(?:个|一个)?(?:话题|问题)|先不聊|暂停一下|结束(?:这个)?(?:任务|流程))/.test(previousQuery)) return null
    if (isMakeupProgressionFollowup(previousQuery)) {
      // Keep the progression topic as one retrieval unit. Joining it with a
      // later short follow-up would split into a compound task and lose the
      // dedicated next-step entry.
      return { query: previousQuery, inheritedFrom: previousQuery, skippedFollowups }
    }
    if (isContextualRequest(previousQuery)) {
      skippedFollowups += 1
      continue
    }
    if (intentRouter(previousQuery, products, recent.slice(0, index), { taskState }) === 'beauty_knowledge') {
      return { query: `${previousQuery}；${text}`, inheritedFrom: previousQuery, skippedFollowups }
    }
    return null
  }
  return null
}

function suppressesProductSuggestions(text) {
  return String(text || '').split(/[，,；;。！？!?\n]+/u).some((part) => isProductDirective(part.trim()))
}

function isProductDirective(text) {
  return /^(?:我)?(?:(?:先|暂时)?(?:不(?:需要|想要|要|想|用)?|别|不用)(?:再)?(?:(?:向|给)我)?(?:推荐|展示|列出|提供)(?:任何|站内)?(?:商品|产品)|暂时不买(?:任何)?(?:商品|产品)?)(?:吧|了)?$/u.test(text)
}

function needsProductContext(text) {
  return /(?:购买链接|购买入口|商品链接|官方旗舰店链接|规格|净含量|容量|多少克|多少毫升|包装|SKU|货号|价格|多少钱|成分|产地|功效|哪里买|官网|保质期|能用多久|用多久|多久能用完|替换芯|替换装|补充装|套装|色号|这款|这个产品|这个商品|它的|该产品|该款|有没有|是否有|含不含|对比|比较|区别|哪个好|哪个更)/i.test(text)
}

function inheritCompoundContext(parent, question, products = [], messages = [], previousProducts = [], previousSubject = '') {
  if (namedProducts(question, products).length) return question
  const inheritedProducts = previousProducts.length ? previousProducts : []
  const hasTemporalContext = /最新|近期|最近|当前|实时|今年|20\d{2}|今天|今日|明天|新版|旧版|改版|改款|换代|配方.{0,4}(?:变化|更新|升级|改了)|升级版/.test(parent)
  const questionNeedsTemporalContext = /最新|近期|最近|当前|实时|今年|20\d{2}|新版|旧版|改版|改款|换代|配方.{0,4}(?:变化|更新|升级|改了)|升级版|新品|上市|发售|促销|价格|售价|成分|配方|口碑|新闻/.test(question)
  // Generic tutorials should stay generic even when an earlier clause named a
  // product. Carry the product only for explicit facts, references, or timely
  // product research; otherwise the prefix would change the route to product_fact.
  const carryProduct = (inheritedProducts.length || previousSubject) && (needsProductContext(question) || questionNeedsTemporalContext)
  if (!carryProduct) return question
  const productContext = inheritedProducts.length
    ? inheritedProducts.map((product) => `${product.brand} ${product.name}`).join('、')
    : previousSubject.replace(/(?:最近|近期|最新|当前|实时).*/, '').replace(/[吗呢？?。！!]+$/, '').trim()
  const timeContext = hasTemporalContext && questionNeedsTemporalContext
    ? `时效要求：${parent.match(/(?:最新|近期|最近|当前|实时|今年|20\d{2}|今天|今日|明天|新版|旧版|改版|改款|换代|配方.{0,4}(?:变化|更新|升级|改了)|升级版)/g)?.join('、') || '近期信息'}。`
    : ''
  return `商品：${productContext}。${timeContext}${question}`
}

function inheritWeatherContext(parent, question) {
  if (!/(?:根据|结合|按照|按|参考)(?:这个|这种)天气|(?:这种|这个)环境下/.test(question)) return question
  const weatherQuestion = String(parent).split(/[？?；;。\n]+/)
    .map((part) => part.trim())
    .find((part) => /(?:天气|气温|温度|下雨|降雨|下雪|湿度|干不干|很干|闷不闷|热不热|冷不冷|风大|多少度|几度)/.test(part))
  return weatherQuestion ? `${weatherQuestion}；${question}` : question
}

// A generic product clause can inherit a category from the same tutorial only.
// Never rewrite a named item, a field request or a stand-alone recommendation.
function jointTutorial(text, products) {
  if (!/(?:推荐|有没有).{0,14}(?:产品|商品)/.test(text)
    || /不要推荐|不推荐|成分|配方|规格|价格|活动|促销|最新|天气|现在|链接|是否|这款/.test(text)
    || namedProducts(text,products).length) return text
  const parts = text.split(/[，,；;。？！?!]/).map(p=>p.trim()).filter(Boolean)
  const at = parts.findIndex(p=>/^(?:再|还|请|然后)?(?:推荐|有没有).{0,14}(?:产品|商品)$/.test(p))
  if (at < 1) return text
  const tutorial = parts.slice(0,at).join('，')
  const category = tutorial.match(/定妆|遮瑕|黑眼圈|底妆|粉底液?|气垫|腮红|眉毛|眼影|眼线|口红/g)?.at(-1)
  if (!category || !/怎么|如何|想学|教我|卡粉|浮粉|斑驳/.test(tutorial)) return text
  const target = ({ 定妆:'散粉',黑眼圈:'遮瑕',底妆:'粉底液',眉毛:'眉笔' })[category] || category
  const follow = parts.slice(at+1)
  const use = /^(?:应该)?怎么用$/.test(follow[0]) ? '，'+category+follow.shift() : ''
  return [tutorial+use,parts[at].replace('有没有','推荐').replace(/产品$|商品$/,target),...follow].join('；')
}

function decomposeQuestions(query, products = [], messages = []) {
  const suppressProducts = suppressesProductSuggestions(query)
  const fullQuery = suppressProducts ? String(query).trim() : jointTutorial(String(query).trim(),products)
  const weatherMakeupTask = isWeatherText(fullQuery) && !/；[^；]*天气/.test(fullQuery)
    && ['makeup_plan', 'catalog_recommendation', 'beauty_knowledge'].includes(intentRouter(fullQuery, products, messages))
  const chunks = (weatherMakeupTask ? [fullQuery] : fullQuery
    .replace(/(?:另外|此外|还有|并且|同时|顺便|以及|还想知道|再问)(?:说说|问一下)?/g, '；')
    .replace(/(?:和|并)(?=怎么|如何|是否|能否|为什么|什么是)/g, '；')
    .replace(/[，,]\s*(?=并(?:请)?(?:解释|说明|讲讲|告诉我))/g, '；')
    .split(/[？?；;。\n]+/).map((text) => text.trim()).filter((text) => text && !isProductDirective(text)))
  const questions = []
  for (const chunk of chunks) {
    const normalizedChunk = chunk.replace(/^[，,]+|[，,]+$/gu, '').trim()
    if (questions.length && isAnswerStyleModifier(normalizedChunk)) {
      questions[questions.length - 1] += `，${normalizedChunk}`
      continue
    }
    let pending = ''
    const pieces = weatherMakeupTask ? [chunk] : chunk.split(/[，,]/).map((text) => text.trim()).filter(Boolean)
    for (const piece of pieces) {
      if (isProductDirective(piece)) continue
      const directDirective = /^(?:直接|先按这些条件|不用再问|你先说结论)(?:推荐|选|回答|给我建议|吧|了)/u.test(piece)
      if (pending && (isAnswerStyleModifier(piece) || /^(?:应该|要|该)?怎么(?:化|画|办|练|处理|改善|补救)$/.test(piece))) {
        pending = `${pending}，${piece}`
        continue
      }
      if (pending && isQuestion(pending) && isQuestion(piece) && !hasSkinDiscomfort(pending) && !directDirective) {
        questions.push(pending)
        pending = piece
      } else pending = pending ? `${pending}，${piece}` : piece
    }
    if (pending) questions.push(pending)
  }
  // Attach descriptive conditions to their question; do not turn every comma into a task.
  const merged = []
  for (const question of questions) {
    if (merged.length && !isQuestion(merged.at(-1))) merged[merged.length - 1] += `；${question}`
    else merged.push(question)
  }
  if (merged.length > 1 && !isQuestion(merged.at(-1))) merged[merged.length - 2] += `；${merged.pop()}`
  // Multiple clauses asking about the same evidence field are already handled by factQuery.
  const grouped = []
  for (const question of merged) {
    const previous = grouped.at(-1)
    const fact = factQuery(question, products)
    const factualFollowup = intentRouter(question, products, messages) === 'product_fact'
      || !/怎么|如何|教程|手法|技巧/.test(question) && (fact.advice || fact.fields.some((field) => ['specification', 'netContent', 'packagingContents', 'fullSize', 'saleUnit', 'refill', 'setContents', 'usageDuration', 'price', 'ingredients', 'purchaseLink'].includes(field)))
    if (previous && !isCatalogSizeQuestion(previous) && !isCatalogSizeQuestion(question) && intentRouter(previous, products, messages) === 'product_fact'
      && factualFollowup && !namedProducts(question, products).length
      && !/最新|近期|最近|当前|实时|新版|旧版|改版|改款|换代|配方.{0,4}(?:变化|更新|升级|改了)|升级版|新品|上市|发售|促销|价格|售价|成分|配方|口碑|新闻/.test(question)) grouped[grouped.length - 1] += `，${question}`
    else grouped.push(question)
  }
  let previousProducts = []
  const initialProducts = resolveProducts(grouped[0] || '', products, messages).products
  let previousSubject = grouped[0]?.split(/[，,；;。？！?!]/)[0]?.trim() || ''
  const compoundWeatherQuestion = grouped.find((question) => /(?:天气|气温|温度|下雨|降雨|下雪|湿度|干不干|很干|闷不闷|热不热|冷不冷|风大|多少度|几度)/.test(question))
  const prepared = grouped.slice(0, 6).map((question, index) => {
    const withWeatherContext = index > 0 && compoundWeatherQuestion ? inheritWeatherContext(compoundWeatherQuestion, question) : question
    const executionQuery = index === 0 ? question : inheritCompoundContext(String(query), withWeatherContext, products, messages, previousProducts,
      previousSubject)
    const routedQuery = stripAnswerStyleModifiers(executionQuery)
    const directProducts = namedProducts(question, products)
    const contextualProducts = directProducts.length ? directProducts
      : needsProductContext(question) || /最新|近期|最近|当前|实时|新版|旧版|改版|改款|换代|配方.{0,4}(?:变化|更新|升级|改了)|升级版/.test(question)
        ? (previousProducts.length ? previousProducts : initialProducts) : []
    previousProducts = contextualProducts
    previousSubject = contextualProducts.length || directProducts.length || /最新|近期|最近|当前|实时|新版|旧版|改版|改款|换代|配方.{0,4}(?:变化|更新|升级|改了)|升级版/.test(question)
      ? (directProducts.length ? question : previousSubject) : ''
    const decision = intentDecision(routedQuery, products, messages)
    const dependsOn = index > 0 && /(?:这个|这种)天气|这种环境下/.test(routedQuery)
      ? [Math.max(0, grouped.findIndex((candidate) => isWeatherText(candidate)))] : []
    return { question, executionQuery: routedQuery, intent: decision.intent, entities: decision.entities, dependsOn,
      researchKind: decision.researchKind, needsWeb: decision.needsWeb }
  })
  const weatherAwareCompound = weatherMakeupTask && prepared.length === 1
    ? (() => {
      const parts = fullQuery.split(/[？?；;。\n]+/).map((part) => part.trim()).filter(Boolean)
      const weatherPart = parts.find((part) => isWeatherText(part))
      const makeupPart = parts.find((part) => part !== weatherPart && /妆|粉底|气垫|散粉|遮瑕/.test(part))
      if (!weatherPart || !makeupPart) return []
      const first = intentDecision(weatherPart, products, messages)
      const second = intentDecision(makeupPart, products, messages)
      return [
        { question: weatherPart, executionQuery: weatherPart, intent: first.intent, entities: first.entities, dependsOn: [], researchKind: first.researchKind, needsWeb: first.needsWeb },
        { question: makeupPart, executionQuery: inheritWeatherContext(weatherPart, makeupPart), intent: second.intent, entities: second.entities, dependsOn: [0], researchKind: second.researchKind, needsWeb: second.needsWeb },
      ]
    })() : []
  return { questions: prepared, subtasks: weatherAwareCompound.length ? weatherAwareCompound : prepared,
  deferred: grouped.slice(6), suppressProducts }
}

module.exports = { suppressesProductSuggestions, decomposeQuestions, inheritKnowledgeFollowup, isAnswerStyleModifier, isContextualRequest, stripAnswerStyleModifiers }
