const { assistantResponseSchema } = require('../schemas.cjs')
const { AppError } = require('../errors.cjs')
const knowledge = require('../knowledge/beauty-knowledge.cjs')
const { knowledgeSources, knowledgeEvidence, searchKnowledge } = knowledge
const { resolveTurn } = require('./assistant/dialogue-resolution.cjs')
const { conditionChanges, applyChanges } = require('../../src/features/assistant/condition-policy.js')
const { deniesProducts, outsideScope, taskQueryForSubject } = require('../../src/features/assistant/dialogue-policy.js')
const { isSensitive, intentRouter, intentDecision, needsOnlineResearch, needsWebSearch, hasSkinDiscomfort, hasEyeExposure, hasAppearanceInference, isWeatherText, isWeatherMakeupRequest, isCatalogSizeQuestion, isUnverifiableGuarantee } = require('./assistant/intent-router.cjs')
const { resolveProducts, questionForSelection } = require('./assistant/product-resolver.cjs')
const { extractParameters, extractGuidedParameters, planInput } = require('./assistant/parameters.cjs')
const { selectRecommendations, searchSources } = require('./assistant/tools.cjs')
const { buildResearchRequest, filterResearchResults, filterTopicalResearchResults, filterProductResearchResults } = require('./assistant/research-request.cjs')
const { isPurchaseLinkRequest, hasProductFactQuestion, resolveProductResearchTarget, classifyProductResearchTopic, officialResearchDomains } = require('./assistant/product-research-policy.cjs')
const { researchMessages, extractResearch, eligibleExcerpt, conflictingResults, noChangeEvidenceAnswer } = require('./assistant/research-answer.cjs')
const { buildSystemPrompt, searchFallbackAnswer, recommendationAnswer, tintedMoisturizerTip, clarificationAnswer, planAnswer, validateAnswer, organizeCatalogAnswer } = require('./assistant/response.cjs')
const { createProductFactsIndex } = require('../knowledge/product-facts-index.cjs')
const { catalogSize } = require('../knowledge/product-facts-adapter.cjs')
const { answerProductFacts } = require('./assistant/fact-answer.cjs')
const { variantSelector } = require('./assistant/fact-query.cjs')
const { answerKnowledge } = require('./assistant/knowledge-answer.cjs')
const { advanceGuidedIntake, beginGuidedIntake } = require('./assistant/guided-intake.cjs')
const { isBeginnerRequest, goalFromText, wantsDirectAnswer, beginnerNext, beginnerAnswer, continueBeginner, beginnerFollowupAnswer } = require('./assistant/beginner-guidance.cjs')
const { decomposeQuestions, inheritKnowledgeFollowup, stripAnswerStyleModifiers } = require('./assistant/questions.cjs')
const { requestBudget, combineAnswers } = require('./assistant/compound-answer.cjs')
const { createExecution, createExecutionPlan } = require('./assistant/execution.cjs')
const { definitions, bindProvider, sourceKey } = require('./assistant/tool-registry.cjs')
const { checkAnswer } = require('./assistant/answer-check.cjs')
const { SHANGHAI_TIME_ZONE, buildDialogueDecision } = require('./assistant/dialogue-decision.cjs')
const { createWeatherProvider } = require('../providers/weather-provider.cjs')
const taskStateModule = import('../../src/features/assistant/task-state.js')
const VISUAL_LABELS = {
  brow: { straight: '平直眉', curved: '弯眉', rising: '上扬眉' },
  eyes: { round: '偏圆眼型', almond: '杏仁眼', elongated: '细长眼型', elongatedUp: '细长上扬眼型' },
  eyeSpacing: { narrow: '偏窄眼距', wide: '偏宽眼距' },
  nose: { narrow: '鼻翼偏窄', wide: '鼻翼偏宽' },
  lips: { upperFull: '上唇相对饱满', balanced: '上下唇比例接近', lowerFull: '下唇相对饱满' },
  contour: { round: '圆脸', square: '方脸', oval: '椭圆脸', long: '偏长脸' },
}

function visualKnowledgeQuery(query, visualAnalysis) {
  const text = String(query || '')
  if (!visualAnalysis?.features || !/(?:怎么|如何|怎样|教程|步骤|画|妆|风格|适合)/.test(text)) return text
  if (isMakeupProgressionQuery(text)) return text
  // A concrete feature named by the user is already sufficient for retrieval;
  // never append unrelated estimates to it.
  if (Object.values(VISUAL_LABELS).some((labels) => Object.values(labels).some((label) => text.includes(label)))) return text
  const scopes = [
    ['eyeSpacing', /眼距|内眼角间距/],
    ['eyes', /眼妆|眼影|眼线|睫毛|眼型/],
    ['brow', /眉毛|眉形|眉妆|画眉|眉峰|眉尾/],
    ['nose', /鼻翼|鼻影/],
    ['lips', /唇妆|嘴唇|唇线|口红|唇形/],
    ['contour', /脸型|腮红|修容|高光|面部轮廓/],
  ]
  const scope = scopes.find(([, pattern]) => pattern.test(text))
  if (!scope) return text
  const feature = visualAnalysis.features[scope[0]]
  if (!feature || feature.source === 'unknown' || ['unknown', 'occluded'].includes(feature.code)) return text
  if (visualAnalysis.qualityIssues?.length && feature.source !== 'user') return text
  // The canonical feature already incorporates the user's correction.
  const label = VISUAL_LABELS[scope[0]]?.[feature.code]
  if (!label) return text
  const name = scope[0] === 'eyeSpacing' ? '眼距' : scope[0] === 'eyes' ? '眼型' : scope[0] === 'brow' ? '眉形' : scope[0] === 'nose' ? '鼻翼' : scope[0] === 'lips' ? '唇形' : '脸型'
  return `${text}（参考${name}：${label}）`
}

function isMakeupProgressionQuery(query) {
  const text = String(query || '').trim()
  const clauses = text.split(/[；;\n]+/u).map((clause) => clause.trim())
  return clauses.some((clause) => /^(?:(?:然后|接下来|接着|下一步)?)(?:可以|还能|还可以)?(?:该|要)?(?:画|化|做|加|补)什么(?:了|呢)?[。？?！!]*$/u.test(clause))
    || /(?:眉毛|眉妆|眼妆|眼影|眼线).{0,10}(?:画完|化完|完成了?|结束了?).{0,14}(?:还可以|还能|接下来|下一步|然后).{0,8}(?:画|化|做|加|补)?什么/u.test(text)
    || /(?:画完|化完|完成了?|结束了?).{0,8}(?:眉毛|眉妆|眼妆|眼影|眼线).{0,10}(?:还可以|还能|接下来|下一步|然后).{0,8}(?:画|化|做|加|补)?什么/u.test(text)
    || /(?:眼妆|眉毛|眉形|眼影|眼线|妆容|妆).{0,80}[；;，, ](?:然后|接下来|接着|下一步)(?:呢|可以呢)?(?:该|要)?(?:画|化|做|加|补)?什么(?:了|呢)?[。？?！!]*$/u.test(text)
}

function isBareMakeupProgressionAfterTutorial(query, messages = []) {
  if (!/^(?:然后呢|接下来呢|接着呢|下一步呢)[。？?！!\s]*$/u.test(String(query || '').trim())) return false
  if (messages.at(-1)?.role !== 'assistant') return false
  const previousUser = [...messages].reverse().find((message) => message?.role === 'user')
  const previousQuery = String(previousUser?.content || '')
  return /(?:眼妆|眼影|眼线|睫毛|眼型|杏仁眼|偏圆眼型|细长眼型|上扬眼型|眉毛|眉形|眉妆|平直眉|弯眉|上扬眉)/u.test(previousQuery)
    && /(?:怎么|如何|怎样|教程|步骤|画|化|风格)/u.test(previousQuery)
}

const PUBLIC_RETRIEVAL_STATUSES = new Set([
  'not_requested', 'not_configured', 'searched', 'source_verified', 'source_excerpt_fallback',
  'no_sources', 'sources_rejected', 'search_failed', 'source_conflict',
  'budget_exceeded',
])

function publicRetrievalStatus(status, { query, intent, usedWebSearch, sources = [], answerMode, evidence = {} }) {
  if (answerMode === 'clarification' && !usedWebSearch && !sources.some((source) => source.kind === 'web')) return 'not_requested'
  if (PUBLIC_RETRIEVAL_STATUSES.has(status)) return status
  if (sources.some((source) => source.kind === 'weather')) return 'source_verified'
  if (!needsOnlineResearch(query, intent)) return 'not_requested'
  if (!usedWebSearch) return 'search_failed'
  return status === 'partial' ? 'source_excerpt_fallback' : 'source_verified'
}

function isWeatherQuestion(text) { return isWeatherText(text) }

function isMakeupApplicationOrRecommendation(query, intent) {
  // A separate brush/sponge selection question can still be answered as
  // general beauty knowledge; it does not ask to apply product to the injured
  // area. Keep the injury guard for base, color cosmetics, and recommendations.
  if (intent === 'beauty_knowledge' && !/眼线|眼影|口红|补妆|底妆|睫毛|定妆|腮红|遮瑕|粉底/.test(query) && /(?:刷具|化妆刷|海绵|粉扑)/.test(String(query || ''))
    && /(?:怎么|如何|怎样|选择|挑选|选)/.test(String(query || ''))) return false
  if (intent === 'makeup_plan' || intent === 'catalog_recommendation') return true
  return /上妆|化妆|底妆|粉底|气垫|遮瑕|修容|腮红|唇妆|眼妆|眉妆|睫毛|眼影|眼线|口红|唇釉|定妆|补妆|高光|推荐|帮(?:我)?(?:选|挑)|哪款|怎么选|想(?:买|选)/.test(String(query || ''))
}

// 美妆或产品诉求优先于天气查询：避免“天气下会不会脱妆”这类问题被天气分支劫持。
const BEAUTY_OR_PRODUCT_TOPIC = /底妆|粉底|气垫|遮瑕|修容|腮红|唇妆|眼妆|眉妆|睫毛|口红|散粉|定妆|持妆|脱妆|补妆|妆效|妆面|上妆|化妆|护肤|肤质|防晒|隔离|素颜霜/

function isWeatherLookupQuery(text, intent) {
  if (!isWeatherQuestion(text) || /(?:天气|今天|这边|空气|最近)(?:特别|很|比较|有点|太)(?:热|冷|闷|潮湿)/.test(text) && !/查|预报|多少度|天气如何|结合.*天气|根据.*天气/.test(text)) return false
  if (['makeup_plan', 'catalog_recommendation'].includes(intent)) return true
  if (intent === 'beauty_knowledge' && isWeatherMakeupRequest(text)) return true
  if (!['external_question', 'external_research'].includes(intent)) return false
  return !BEAUTY_OR_PRODUCT_TOPIC.test(String(text || ''))
}

const NON_CITY_PHRASE = /根据|结合|按照|参考|看|有没有|任何|哪些|哪个|什么|怎么|如何|为什么|是不是|能不能|会不会|可以|应该|需要|多少|[吗呢]/

function extractRecentUserCity(messages = []) {
  for (const message of [...messages].reverse()) {
    if (message?.role !== 'user') continue
    const text = String(message.content || '').replace(/[^\p{Script=Han}]/gu, '')
    const match = text.match(/(?:我(?:现在)?在|位于|来自|住在|所在城市(?:是)?|城市(?:是)?|地点(?:是)?)([\p{Script=Han}]{2,12})/u)
    if (!match) continue
    const candidate = match[1].replace(/市$/, '').trim()
    if (candidate.length >= 2 && candidate.length <= 12 && !NON_CITY_PHRASE.test(candidate)) return candidate
  }
  return ''
}

function extractWeatherLocation(text, profileCity = '', messages = []) {
  const savedCity = String(profileCity || '').trim()
  if (!isWeatherQuestion(text)) return ''
  const qualified = String(text || '').match(/(?:在|查询|查一下|搜索)?\s*([^，,\s]{2,24})\s*[，,]\s*([^，,\s]{2,24})(?=(?:的)?(?:今天|明天|后天|现在|天气|气温|温度))/u)
  if (qualified && !NON_CITY_PHRASE.test(qualified[1]) && !NON_CITY_PHRASE.test(qualified[2])) return `${qualified[1]}, ${qualified[2]}`
  const latinCity = String(text || '').trim().match(/^(?:in\s+)?([\p{Script=Latin}][\p{Script=Latin} .'-]{1,48}?)(?=\s+(?:today|tomorrow|now|current|weather|rain|raining|snow|humid|dry)\b)/iu)?.[1]?.trim()
  if (latinCity && !NON_CITY_PHRASE.test(latinCity)) return latinCity
  const normalized = String(text || '').replace(/[^\p{Script=Han}]/gu, '')
  const marker = normalized.search(/天气|气候|空气|气温|温度|降不降温|升不升温|有雨|下雨|降雨|下雪|风大|风小|湿度|干燥|潮湿|干不干|干吗|很干|潮不潮|闷不闷|闷|热不热|热|冷不冷|冷|多少度|几度|预报/u)
  if (marker < 0) return ''
  const candidate = normalized.slice(0, marker)
    .replace(/^(?:请问|请|帮我|联网搜索|联网查(?:一下)?|查一下|查询|搜索|今天|明天|后天|现在|目前|近期)+/u, '')
    .replace(/(?:今天|今日|今晚|今夜|明天|明日|明早|明晨|明晚|明夜|后天|后日|早上|上午|中午|下午|傍晚|晚上|夜里|现在|这会儿|这会|此刻|目前|近期|的|会不会|怎么样|如何|什么|多少|几度|风大不大|湿度怎么样|干不干|干吗|干燥|潮湿|很|闷不闷|闷|冷不冷|冷|热不热|热|根据|结合|按照|参考|看)+$/u, '')
    .trim()
  if (!NON_CITY_PHRASE.test(candidate) && candidate.length >= 2 && candidate.length <= 12) return candidate
  if (savedCity && !NON_CITY_PHRASE.test(savedCity)) return savedCity
  const recentUserCity = extractRecentUserCity(messages)
  if (recentUserCity) return recentUserCity
  const recentCity = [...messages].reverse().find((message) => message?.role === 'user' && isWeatherQuestion(message.content))
  if (recentCity) {
    const fromRecent = extractWeatherLocation(recentCity.content, '', [])
    if (fromRecent) return fromRecent
  }
  return ''
}

function chinaDateParts(now = new Date()) {
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: SHANGHAI_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(now)
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  const year = Number(value.year)
  const month = Number(value.month)
  const day = Number(value.day)
  return {
    iso: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    label: `${year}年${month}月${day}日`,
    shortLabel: `${month}月${day}日`,
  }
}

function weatherDateParts(query, now = new Date()) {
  const base = chinaDateParts(now)
  const offset = /后天/.test(String(query || '')) ? 2 : /明天|明日/.test(String(query || '')) ? 1 : 0
  const [year, month, day] = base.iso.split('-').map(Number)
  return chinaDateParts(new Date(Date.UTC(year, month - 1, day + offset, 12)))
}

function weatherDayOffset(query) {
  return /后天/.test(String(query || '')) ? 2 : /明天|明日/.test(String(query || '')) ? 1 : 0
}

function weatherQueryScope(query) {
  const clauses = String(query || '').split(/[？?；;。\n]+/).map((part) => part.trim()).filter(Boolean)
  return clauses.find(isWeatherQuestion) || String(query || '')
}

function explicitWeatherDate(query) {
  const value = String(query || '')
  const iso = value.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/)
  const chinese = value.match(/(20\d{2})年(\d{1,2})月(\d{1,2})日/)
  const match = iso || chinese
  if (!match) return ''
  const [, year, month, day] = match
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
  if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) return ''
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function dateLabel(iso) {
  const [year, month, day] = String(iso || '').split('-').map(Number)
  return Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day) ? `${year}年${month}月${day}日` : String(iso || '')
}

function sameLocalDate(retrievedAt, timeZone, now = new Date()) {
  try {
    const format = (value) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(value)
    return format(new Date(retrievedAt)) === format(now)
  } catch { return false }
}

function localDate(now, timeZone) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
    return `${values.year}-${values.month}-${values.day}`
  } catch { return '' }
}

function weatherLocationClarification(city, candidates = []) {
  const places = candidates.map((candidate) => {
    const region = [candidate.admin1, candidate.country].filter(Boolean).join('，')
    return region ? `${candidate.name}（${region}）` : candidate.name
  })
  const choices = [...new Set(places)].slice(0, 5)
  return choices.length
    ? `“${city}”有多个同名地点，我不想按错地方查天气。你指的是${choices.join('，还是')}中的哪一个？`
    : `我暂时没法确认“${city}”具体对应哪个地点。可以补充一下国家、地区或附近城市吗？`
}

function formatWeatherAnswer(weather, now = new Date()) {
  const today = localDate(now, weather.timezone) === weather.date
  const lines = [
    `${weather.city}｜${weather.dateLabel || weather.date}`,
    '',
    `天气：${weather.condition}`,
    `气温：${weather.temperature.min}～${weather.temperature.max}℃`,
  ]
  if (today && Number.isFinite(weather.current?.temperature)) {
    lines.push(`当前气温：${weather.current.temperature}℃`)
  }
  if (Number.isFinite(weather.precipitationProbability)) {
    lines.push(`降雨概率：约 ${weather.precipitationProbability}%`)
  }
  const wind = [weather.wind.direction, Number.isFinite(weather.wind.speed) ? `约 ${weather.wind.speed} km/h` : '']
    .filter(Boolean).join('，')
  if (wind) lines.push(`风力：${wind}`)
  lines.push('', `数据来源：${weather.source.publisher}（获取于 ${weather.source.retrievedAt}）`)
  lines.push(...weather.limitations)
  return lines.join('\n')
}

function weatherContextFromResult(weather, fallbackCity, fallbackDate) {
  return {
    city: weather.city || fallbackCity, date: weather.date || fallbackDate, timezone: weather.timezone || SHANGHAI_TIME_ZONE,
    condition: weather.condition, temperature: `${weather.temperature.min}–${weather.temperature.max}℃`,
    ...(Number.isFinite(weather.humidity) ? { humidity: weather.humidity } : {}),
    ...(Number.isFinite(weather.precipitationProbability) ? { precipitation: weather.precipitationProbability } : {}),
    summary: `${weather.date || fallbackDate}${weather.city || fallbackCity}天气为${weather.condition}，气温 ${weather.temperature.min}–${weather.temperature.max}℃${Number.isFinite(weather.current?.humidity) ? `，当前相对湿度约 ${weather.current.humidity}%` : ''}${Number.isFinite(weather.precipitationProbability) ? `，降雨概率约 ${weather.precipitationProbability}%` : ''}${weather.wind?.direction || Number.isFinite(weather.wind?.speed) ? `，${[weather.wind.direction, Number.isFinite(weather.wind.speed) ? `风速约 ${weather.wind.speed} km/h` : ''].filter(Boolean).join('，')}` : ''}。`,
    sourceUrl: weather.source.url, publisher: weather.source.publisher,
    retrievedAt: weather.source.retrievedAt, limitations: weather.limitations || [],
    _weather: weather,
  }
}

function weatherMakeupAdvice(weatherContext, now = new Date(), query = '') {
  if (weatherContext?.failed) return '当地天气暂时没能查到，我先不猜环境情况；卡粉时可以先少量分区上妆，等前一层贴合后再轻轻按压。'
  const weather = weatherContext?._weather
  if (!weather) return ''
  const makeupIsForTomorrow = /明天.{0,16}(?:通勤|出门|底妆|上妆|妆)/.test(query)
  const humidity = !makeupIsForTomorrow && localDate(now, weather.timezone) === weather.date ? weather.current?.humidity : undefined
  const advice = Number.isFinite(humidity) && humidity < 40
    ? '湿度偏低时，可以先薄涂保湿并等它贴合，再分区少量上底妆；容易起皮的地方轻轻按压，尽量别反复叠粉。'
    : Number.isFinite(humidity) && humidity > 70
      ? '湿度偏高时，底妆不妨薄一点、分区定妆；卡粉处先轻压整理，避免来回摩擦或一层层加粉。'
      : '天气只能作环境参考，卡粉也和护肤用量、产品叠加及手法有关；可以先薄涂，等前一层贴合后再少量按压上妆。'
  const periodLimit = /今晚|今夜|夜间/.test(query)
    ? '目前来源提供的是全天预报范围，没有今晚逐小时温度变化，因此我不能据此判断今晚是否会继续降温。'
    : ''
  return `我先看了下${weather.city}${weatherContext.dateLabel || weatherContext.date}的天气：${weather.condition}，气温 ${weather.temperature.min}～${weather.temperature.max}℃${Number.isFinite(humidity) ? `，当前相对湿度约 ${humidity}%` : ''}。${periodLimit}${periodLimit ? ' ' : ''}${advice}`
}

function makeupTechniqueQuery(query) {
  const text = String(query || '')
  if (!isWeatherQuestion(text)) return text
  const parts = text.split(/[？?；;。\n]+/).map((part) => part.trim()).filter(Boolean)
  const makeupPart = parts.find((part) => /(?:底妆|粉底|上妆|卡粉|脱妆|妆面).{0,24}(?:怎么|如何|减少|避免|处理|调整)/.test(part))
  return makeupPart
    ? makeupPart.replace(/^(?:如果)?(?:明天)?(?:早起)?(?:通勤|出门)[，,]?\s*/u, '')
    : text
}

function timeLimitedMakeupNote(query) {
  const match = String(query || '').match(/(\d+|[一二两三四五六七八九十]+)分钟/u)
  if (!match) return ''
  return `如果只有${match[1]}分钟，先完成薄底妆；有余力再补眉毛或唇色，先把重点做自然，不要求完成全妆。`
}

function buildSearchRequest(query, profile, now = new Date()) {
  if (!isWeatherQuestion(query)) return { query, options: {} }
  const location = extractWeatherLocation(query, profile?.city)
  const date = chinaDateParts(now)
  return {
    query: `${date.label} ${location} 今日天气 实时气温 最高温 最低温`,
    options: { count: 10, recency: 'oneDay', contentSize: 'high' },
    weather: { location, date },
  }
}

function filterCurrentWeatherResults(results, weather) {
  if (!weather) return results
  const { location, date } = weather
  return results.filter((result) => {
    const text = `${result.title || ''} ${result.content || ''}`
    const hasLocation = text.includes(location)
    const hasCurrentDate = result.publishDate === date.iso
      || text.includes(date.label)
      || text.includes(date.shortLabel)
    return hasLocation && hasCurrentDate
  })
}

const MAKEUP_FOLLOWUP_OFFER = '如果你还想搭配完整妆容，我可以继续按自然修饰、日常彩妆或不区分性别的方向搭配。'

function stripInactiveBeginnerContext(messages = []) {
  const legacyLesson = /按5分钟以内的时间，先练两件事|按10分钟左右安排：薄底妆|愿意慢慢学的话，把薄底妆|从保留原有眉毛开始，先梳理|先练薄涂和边缘衔接，今天不用追求高遮盖/
  return messages.filter((message) => !(message?.role === 'assistant'
    && (message.beginnerContext?.version === 1 || legacyLesson.test(String(message.content || '')))))
}

function answerClaimLiteracy(query) {
  if (/抗氧化成分.{0,12}(?:指啥|指什么|是什么意思|到底指)/.test(query)) {
    return '“抗氧化成分”是对成分用途或宣传方向的概括，不是具体成分名称。仅凭这句话不能确认该粉底实际含有哪些成分，也不能证明产品效果；需要核对对应版本的完整成分表和可靠来源。当前我无法确认这款产品的具体配方。'
  }
  return '阅读化妆品成分与功效宣传时，可以分开看三层：品牌或商品页面写的是产品宣称；完整标签及可核对的公开资料实际支持什么，是资料证据；个人使用后的感受属于个体体验。宣传不等于独立验证，成分出现在配方里也不能单独证明某种效果；三者不能互相替代。'
}

function routePreferenceFromGuidance(guidance, recommendation = {}) {
  if (recommendation.routePreference && recommendation.routePreference !== 'unspecified') return recommendation.routePreference
  const selected = guidance?.selections || []
  if (selected.includes('natural_refinement')) return 'natural_refinement'
  if (selected.includes('daily_makeup')) return 'daily_makeup'
  if (selected.includes('neutral_makeup')) return 'neutral_makeup'
  return guidance?.route === 'men' ? 'natural_refinement'
    : guidance?.route === 'women' ? 'daily_makeup'
      : guidance?.route === 'general' ? 'neutral_makeup' : 'unspecified'
}


function continueWeatherLocationClarification(query, messages = []) {
  const assistantIndex = [...messages].map((message) => message?.role).lastIndexOf('assistant')
  const lastAssistant = messages[assistantIndex]
  const assistantText = String(lastAssistant?.content || '')
  const ambiguous = /多个同名地点|补充一下国家、地区/.test(assistantText)
  const asksForCity = /所在城市|你在哪个城市|告诉我.*城市/.test(assistantText)
  if (!ambiguous && !asksForCity) return ''
  const answer = String(query || '').trim()
  if (!answer || answer.length > 40 || /天气|下雨|下雪|通勤妆/.test(answer)) return ''
  const previousQuestion = messages.slice(0, assistantIndex).reverse().find((message) => message?.role === 'user' && isWeatherQuestion(message.content))
  if (!previousQuestion) return ''
  const city = extractWeatherLocation(previousQuestion.content)
  if (ambiguous) {
    if (!city || city.includes(',')) return ''
    return `${city}，${answer}天气 ${previousQuestion.content}`
  }
  const normalizedAnswer = answer.replace(/^(?:我(?:现在)?在|我所在的城市是|城市是|位于)\s*/u, '')
  if (!/^[\p{Script=Han}\p{Script=Latin}\p{N} .'-]{2,40}$/u.test(normalizedAnswer)) return ''
  return city ? `${city}，${normalizedAnswer} ${previousQuestion.content}` : `${normalizedAnswer} ${previousQuestion.content}`
}

function createAssistantService({ zhipuProvider: provider, weatherProvider: providedWeatherProvider, makeupPlanService, planSession, products, verificationRecords = {}, clock = () => new Date(), traceSink, dialogueSink, executionOptions = {} }) {
  const weatherProvider = providedWeatherProvider || createWeatherProvider()
  const weatherCache = new Map()
  products = products.filter(p => require('../../src/data/product-policy.js').eligible(p))
  const sessions=planSession || require('./plan-session.cjs').createPlanSession({products})
  const plans = makeupPlanService || require('./makeup-plan-service.cjs').createMakeupPlanService({ zhipuProvider: provider, products, clock })
  const facts = createProductFactsIndex(products, verificationRecords)
  async function answerOne({ query, messages = [], profile = {}, taskState = null, visualAnalysis = null, currentPlan, lockedPlanSteps }, context = {}) {
      const { transitionTaskState } = await taskStateModule
      const makeupProgression = isMakeupProgressionQuery(query)
      const beforeVisual = query
      if (!makeupProgression && context.subject !== 'other') query = visualKnowledgeQuery(query, visualAnalysis)
      const usedVisual = query !== beforeVisual
      const weatherContinuation = outsideScope(query) || isSensitive(query) || context.noWeather ? '' : continueWeatherLocationClarification(query, messages)
      if (weatherContinuation) query = weatherContinuation
      const question = context.selectionQuestion || questionForSelection(query, products, messages)
      if (context.subject === 'other') profile = {}
      // A weather-scoped makeup request needs the weather path first. Do not
      // let the generic skin intake ask a question before we can resolve its
      // city or return the explicit city clarification.
      const initialIntent = intentRouter(query, products, messages, { taskState })
      const weatherMakeupRequest = isWeatherLookupQuery(query, initialIntent)
        && ['makeup_plan', 'catalog_recommendation'].includes(initialIntent)
      const guidanceQuery = context.subject === 'other'
        ? taskQueryForSubject(query, context.subject)
        : query
      const sensitiveIntent = initialIntent === 'unsupported_sensitive'
      const guidance = context.skinDiscomfort || hasSkinDiscomfort(query) || sensitiveIntent
        || ['product_fact', 'product_comparison', 'external_research'].includes(initialIntent) ? null
        : weatherMakeupRequest ? null
          : context.guided || (context.skipSkinGuidance ? null : await advanceGuidedIntake(guidanceQuery, messages,
          { ...profile, ...taskState?.conditions, taskSubject: context.subject }))
      if (guidance?.query) query = guidance.query
      const parameterQuery = context.subject === 'other'
        ? taskQueryForSubject(query, context.subject)
        : query
      let intent = guidance?.kind === 'ask' ? 'clarification'
        : guidance?.kind === 'plan' ? 'makeup_plan'
          : ['knowledge', 'skin-knowledge', 'beginner', 'beginner-followup'].includes(guidance?.kind) ? 'beauty_knowledge'
            : guidance?.requestConditions?.skin ? 'catalog_recommendation'
            : guidance?.query ? intentRouter(query, products, messages, { taskState }) : initialIntent
      const parameters = guidance?.initialQuery
        ? await extractGuidedParameters(guidance.initialQuery, guidance.updates, profile, products)
        : await extractParameters(parameterQuery, profile, products, taskState ? [] : messages)
      const currentTurnParameters = guidance?.initialQuery
        ? parameters
        : await extractParameters(parameterQuery, {}, products)
      // A concise skin correction can be the continuation of a prior catalog
      // request. Reuse that request's route instead of sending the correction
      // to the generic-provider branch.
      const skinCorrection = /(?:干皮|偏干|油皮|偏油|混油|混干|敏感肌|全脸都容易油|出油|两颊)/.test(query)
      const skipsSkin = /直接(?:推荐|选|回答)|跳过肤质|不用再问/.test(query)
      const priorBaseRequest = taskState?.goal?.intent === 'catalog_recommendation'
        ? { content: `推荐${taskState.goal.category || '底妆'}` }
        : !taskState ? [...messages].reverse().find((message) => message?.role === 'user' && /推荐.*(?:粉底|底妆|气垫)/.test(message.content || '')) : null
      if ((skinCorrection || skipsSkin) && priorBaseRequest && !context.skipSkinGuidance && !sensitiveIntent && initialIntent!=='off_topic') {
        const previousParameters = await extractParameters(priorBaseRequest.content, profile, products, taskState ? [] : messages.slice(0, -1))
        for (const field of ['category', 'categories', 'budget', 'finish', 'scene', 'coverage', 'tone', 'excludedBrands']) {
          if (parameters.recommendation[field] === undefined && previousParameters.recommendation[field] !== undefined) {
            parameters.recommendation[field] = previousParameters.recommendation[field]
          }
        }
        if (['external_question', 'beauty_knowledge', 'clarification'].includes(intent)) intent = 'catalog_recommendation'
        if (!parameters.recommendation.category && taskState?.goal?.category) parameters.recommendation.category = taskState.goal.category
      }
      if (taskState) {
        for (const field of ['requestedCount','minutes','skill','wearHours','zeroBudget','itemBudget','baseBudget','totalBudget','form','color','excludedIngredients','excludedFinishes','productsDenied','budget', 'skin', 'skinValues', 'skinLabel', 'skinSkipped', 'sensitive', 'finish', 'scene', 'category', 'categories', 'coverage', 'tone', 'rejectedActions']) {
          const value = taskState.conditions?.[field]
          if (value !== undefined && currentTurnParameters.recommendation[field] === undefined) {
            parameters.recommendation[field] = value
          }
        }
        if (!currentTurnParameters.recommendation.brands?.length && taskState.conditions.brands?.length && !/品牌不限|不限品牌/.test(query)) parameters.recommendation.brands=taskState.conditions.brands
        const explicitlyRemoved = currentTurnParameters.recommendation.removedExcludedBrands || []
        const savedExclusions = (taskState.conditions?.excludedBrands || []).filter((brand) => !explicitlyRemoved.includes(brand))
        parameters.recommendation.excludedBrands = [...new Set([...savedExclusions, ...(currentTurnParameters.recommendation.excludedBrands || [])])]
      }
      if (currentTurnParameters.recommendation.skin) {
        delete parameters.recommendation.skinValues
        delete parameters.recommendation.skinLabel
        delete parameters.recommendation.skinSkipped
      } else if (parameters.recommendation.skinSkipped || parameters.recommendation.skinValues?.length) {
        delete parameters.recommendation.skin
      }
      if (/现在(?:想|要)画眼线|取消(?:眼线)?排除/.test(query)) parameters.recommendation.rejectedActions = []
      parameters.recommendation.routePreference = routePreferenceFromGuidance(guidance, parameters.recommendation)
      if (guidance?.previousConditions) {
        Object.assign(parameters.recommendation, guidance.previousConditions)
        if (guidance.correctionQuery) {
          const correction = await extractGuidedParameters('', [guidance.correctionQuery], {}, products)
          const { brands, productIds, excludedBrands, ...changed } = correction.recommendation
          Object.assign(parameters.recommendation, changed)
          parameters.recommendation.excludedBrands = [...new Set([...(parameters.recommendation.excludedBrands || []), ...excludedBrands])]
        }
      }
      const guidedSkin = guidance?.requestConditions?.skin
      if (guidedSkin?.mode === 'unknown') {
        delete parameters.recommendation.skin
        delete parameters.recommendation.skinValues
        parameters.recommendation.skinSkipped = true
        parameters.recommendation.skinLabel = guidedSkin.label
      } else if (guidedSkin?.values?.length) {
        delete parameters.recommendation.skin
        parameters.recommendation.skinValues = guidedSkin.values
        parameters.recommendation.skinLabel = guidedSkin.label
      }
      if (guidedSkin && (guidedSkin.sensitive || parameters.profile.skin === '敏感肌')) parameters.recommendation.sensitive = true
      const routedQuery = guidance?.promptContext ? `${guidance.promptContext}\n${query}` : query
      const taskConditions = {}
      const conditionPatterns = {
        budget: /预算|不超过|以内|以下|左右|元|块/, skin: /油皮|混油皮|干皮|混干皮|敏感肌|肤质|全脸都容易油|主要是额头和鼻子|不太出油/,
        skinValues: /油皮|混油皮|干皮|混干皮|敏感肌|肤质|全脸都容易油|主要是额头和鼻子|不太出油/,
        finish: /柔雾|哑光|水光|清透|自然光泽|轻薄/, scene: /通勤|面试|约会|拍照|日常|婚礼|舞台/,
        category: /粉底液|粉底|底妆|气垫|遮瑕|散粉|素颜霜|隔离|有色面霜|眉笔|眉粉|眼影|腮红|口红|唇膏/,
        categories: /粉底液|粉底|底妆|气垫|遮瑕|散粉|素颜霜|隔离|有色面霜|眉笔|眉粉|眼影|腮红|口红|唇膏/,
        coverage: /遮瑕|薄透|轻薄/, tone: /冷调|暖调|中性调/,
        excludedBrands: /不要|排除|不考虑|不用排除|不再排除|取消排除/,
      }
      const conditionText = `${guidance?.initialQuery || ''} ${parameterQuery}`.replace(/(?:，|,|；|;)\s*并?(?:请)?(?:解释|说明|讲讲|告诉我).+$/, '').replace(/^.*(?:什么是|是什么意思|为什么|原理).*$/, '')
      for (const [field, pattern] of Object.entries(conditionPatterns)) {
        const value = parameters.recommendation[field]
        if ((intent === 'catalog_recommendation' || guidance || !taskState?.goal?.intent || /^(?:预算|妆效|场景|肤质|排除)/.test(query)) && pattern.test(conditionText) && value !== undefined) taskConditions[field] = value
      }
      if (guidedSkin?.mode === 'unknown') Object.assign(taskConditions, { skinValues: [], skinLabel: guidedSkin.label, skinSkipped: true })
      else if (guidedSkin?.values?.length) Object.assign(taskConditions, { skinValues: guidedSkin.values, skinLabel: guidedSkin.label, skinSkipped: false })
      if (guidedSkin?.sensitive) taskConditions.sensitive = true
      if (intent==='catalog_recommendation' && /只看|只要|只选|偏好|喜欢/.test(query) && currentTurnParameters.recommendation.brands?.length) taskConditions.brands=currentTurnParameters.recommendation.brands
      const delta=conditionChanges(context.taskQuery||query,taskState?.conditions)
      if (context.subject === 'self' && context.productPreferences?.length) parameters.recommendation.productPreferences = context.productPreferences
      if (intent==='catalog_recommendation' || intent==='makeup_plan') {
        if (guidedSkin) {
          delete delta.changes.skin
          delta.clear=delta.clear.filter(key=>!['skinValues','skinLabel','skinSkipped'].includes(key))
        }
        else if (delta.changes.skin) {
          for (const key of ['skinValues','skinLabel','skinSkipped']) {
            delete taskConditions[key]
            delete parameters.recommendation[key]
          }
          taskConditions.skin=delta.changes.skin
        }
        if(context.separateRecommendations && intent==='catalog_recommendation') delete delta.changes.skin
        applyChanges(parameters.recommendation,delta)
        if (currentTurnParameters.recommendation.removedExcludedBrands?.length) taskConditions.excludedBrands=parameters.recommendation.excludedBrands
        for(const key of ['budget','finish','scene','skin','tone']) {
          if (parameters.recommendation[key]!==undefined) parameters.profile[key]=parameters.recommendation[key]
          if(delta.clear.includes(key)) delete parameters.profile[key]
        }
      }
      let weatherCity='', planSteps, generatedPlan
      const weatherRequested = !context.noWeather && isWeatherLookupQuery(query, intent)
      const literacy = intent === 'beauty_knowledge' && /(?:成分|功效|抗氧化).{0,16}(?:宣传|宣称|文案|指什么|指啥|是什么意思|到底指)|(?:阅读|看|判断|理解).{0,20}(?:成分|功效).{0,12}(?:宣传|宣称|文案)|(?:区分|分清).{0,12}(?:成分|功效|宣传|证据|体验)/.test(query)
      const plan = createExecutionPlan({ intent, guidance: guidance?.kind, weather: weatherRequested,
        online: !literacy && needsWebSearch(question, intent, products, messages), taskState, subtask: context.subtask || 1 })
      const scope = context.execution.scope(plan, taskState)
      if(context.trace) context.trace.decisions.push({initialIntent,intent,query,category:parameters.recommendation.category})
      const searchState = context.searchState || { attempted: false }
      const zhipuProvider = bindProvider(scope, context.localOnly ? {configured:false} : provider, { onSearchAttempt: () => { searchState.attempted = true } })
      let allowedProducts = []
      const lookup = (text, kind = 'beauty_knowledge', options = {}) => scope.sync('knowledge', definitions.knowledge,
        { query: text, intent: kind, maxChars: options.maxChars ?? 3200, maxEntries: options.maxEntries ?? 6 },
        () => {
          context.trace?.rag.push(text)
          const result = searchKnowledge(text, kind, { ...options,
            entities: { productIds: parameters.recommendation.productIds, category: parameters.recommendation.category,
              excludedBrands: parameters.recommendation.excludedBrands },
            detailed: /详细|步骤|教程|展开|继续/.test(context.originalQuery) })
          for (const entry of result.entries) context.techniqueEntries?.set(entry.id, entry)
          return result
        })
      const createPlan = async (input) => {
        const result = await scope.run('plan', definitions.plan, input,
          () => plans.create(input, { provider: zhipuProvider, knowledgeBudget: context.budget }), { timeoutMs: 44000 })
        const { selectCandidates } = require('./makeup-plan-service.cjs')
        const { validatePlanBusiness } = require('./makeup-plan-rules.cjs')
        const selection = selectCandidates(input.userProfile, input.makeupRequest, products)
        const candidates = selection.candidates.map(({ product }) => product)
        const ids = [...result.recommendedProductIds, ...result.candidateEvidence.map((item) => item.productId),
          ...result.steps.flatMap((s) => [s.primaryProductId, ...s.alternativeProductIds])].filter(Boolean)
        if (!validatePlanBusiness(result, selection, products, result.sourceMode === 'model' ? selection.modelCandidates : selection.candidates)
          || ids.some((id) => !candidates.some((p) => p.id === id))
          || !require('node:util').isDeepStrictEqual(result.inputsSnapshot, { userProfile: selection.userProfile, makeupRequest: selection.makeupRequest })) {
          throw new AppError('TOOL_OUTPUT_INVALID', '方案中的商品或输入快照未通过当前条件检查。', 502)
        }
        planSteps=result.steps.map(step=>step.category)
        generatedPlan = result
        allowedProducts = candidates
        return result
      }
      const loadWeatherContext = async () => {
        if (!weatherRequested || !['makeup_plan', 'catalog_recommendation', 'beauty_knowledge'].includes(intent)) return null
        const city = extractWeatherLocation(query, parameters.profile.city, messages)
        if (!city) return { missingCity: true }
        const now = clock()
        const weatherQuery = weatherQueryScope(query)
        const explicitDate = explicitWeatherDate(weatherQuery)
        const dayOffset = explicitDate ? undefined : weatherDayOffset(weatherQuery)
        const requestedDate = explicitDate || chinaDateParts(now).iso
        const cacheKey = `${city}|${explicitDate ? `date:${explicitDate}` : `offset:${dayOffset}`}`
        const cached = weatherCache.get(cacheKey)
        if (cached && sameLocalDate(cached.retrievedAt, cached.timezone, now)) {
          scope.sourceKeys.add(sourceKey({ url: cached.sourceUrl, accessedAt: cached.retrievedAt }))
          return cached
        }
        try {
          const weatherRequest = { city, date: requestedDate, ...(explicitDate ? {} : { dayOffset }) }
          const weather = await scope.run('weather', definitions.weather, weatherRequest,
            (control) => weatherProvider.forecast(weatherRequest, control),
            { managedAttempts: weatherProvider?.executionControls === true, timeoutMs: 17000 })
          const context = { ...weatherContextFromResult(weather, city), dateLabel: dateLabel(weather.date) }
          weatherCache.set(cacheKey, { ...context, retrievedAt: weather.source.retrievedAt, timezone: weather.timezone })
          return context
        } catch (error) {
          if (error?.code === 'WEATHER_LOCATION_AMBIGUOUS') return { ambiguousCity: city, candidates: error.candidates || [] }
          return { failed: true, city }
        }
      }
      const reply = (answer, answerMode = 'local', sources = [], usedWebSearch = false, model = null, evidence = {}) => {
        context.execution.check()
        const claims = [...(evidence.claims || [])]
        if (generatedPlan) {
          for (const step of generatedPlan.steps) {
            const matches = (generatedPlan.knowledgeEvidence || []).filter(e => e.stepIds?.includes(step.id))
            const methods = require('./assistant/grounding.cjs').planClaims(matches, step)
            claims.push(...methods)
            if (!methods.length) claims.push({ kind: 'template', status: 'editorial', text: step.technique,
              label: step.category + ' · 本地模板，所列资料仅作方向参考',
              limitations: step.cautions })
          }
        }
        if (usedVisual && evidence.knowledgeIds?.length) {
          const note = '视觉摘要只用于选择手法，受光线和角度影响，可以按你的观察纠正。'
          claims.push({ kind: 'visual', status: 'context', text: note })
          answer += '\n\n' + note
        }
        const skin = parameters.recommendation.skin
        if (skin && answer.includes(skin) && ['catalog_recommendation','makeup_plan'].includes(intent)
          && (beforeVisual.includes(skin) || profile.skin === skin || taskState?.conditions?.skin === skin)) {
          claims.push({ kind: 'condition', status: 'self_reported', text: skin })
        }
        evidence = { ...evidence, claims }
        const checkStart = performance.now()
        const checked = checkAnswer({ answer, answerMode, sources, evidence, intent, query, products, allowedProducts, conditions: parameters.recommendation, sourceKeys: scope.sourceKeys, usedWebSearch })
        ;({ answer, answerMode, sources, evidence } = checked)
        if (context.trace) (context.trace.checkMs ||= []).push(performance.now() - checkStart)
        if (context.trace && checked.grounded) (context.trace.grounded ||= []).push(checked.grounded)
        if (checked.repaired) { model = null; usedWebSearch = false }
        scope.outcome(checked.coverage, checked.repaired, checked.issues, { answerMode, retrievalStatus: evidence.retrievalStatus })
        Object.assign(context.acceptedConditions || {}, taskConditions)
        const followupOffer = evidence.followupOffer || (answerMode !== 'clarification' && intent === 'catalog_recommendation' && !guidance?.question ? MAKEUP_FOLLOWUP_OFFER : '')
        const finalAnswer = followupOffer && !answer.includes(followupOffer) ? `${answer}\n\n${followupOffer}` : answer
        const nextTaskState = transitionTaskState(taskState, {
          query: context.taskQuery || context.originalQuery || query,
          prepared: true,
          response: {
            intent,
            answerMode,
            answer,
            taskConditions, planSteps, weatherCity, weatherDay:query.match(/今天|明天|后天/)?.[0],
            coverage: [checked.coverage],
            guidedQuestion: evidence.guidedQuestion,
            beginnerContext: evidence.beginnerContext,
          },
          validProductIds: products.map((product) => product.id),
          now: clock().getTime(),
        })
        return assistantResponseSchema.parse({
        ...(generatedPlan && !checked.repaired && context.planContext ? {plan:sessions.save(generatedPlan,context.planContext)} : {}),
        answer: finalAnswer, answerMode, sources, usedWebSearch, model, intent,
        ...(evidence.guidedQuestion ? { guidedQuestion: evidence.guidedQuestion } : {}),
        ...(evidence.beginnerContext ? { beginnerContext: evidence.beginnerContext } : {}),
        knowledgeEvidence: evidence.knowledgeEvidence || [],
        dialogueDecision: buildDialogueDecision({ query, intent, answerMode, sources, guidance, parameters,
          evidence: { ...evidence, followupOffer }, clock }),
        coverage: [{ ...checked.coverage, answerMode, usedWebSearch,
          retrievalStatus: publicRetrievalStatus(evidence.retrievalStatus, { query, intent, usedWebSearch, sources, answerMode, evidence }),
          sourceCount: sources.length, sources: sources.slice(0, 48) }],
          taskState: nextTaskState,
      })
      }
      if (intent==='beauty_knowledge' && /照片.*(?:测肤色|偏暖|测色|可靠|准确)/.test(query)) return reply('普通照片的颜色受光线和白平衡影响，偏暖只能作为参考。可以按你自己的观察纠正，选色前建议在自然光下试色。')
      if (plan.path === 'off_topic') {
        return reply('这个我先不展开啦，我主要陪你解决美妆、肤质、妆容和产品选择的问题。想聊底妆、选色号、化妆手法，随时问我。',
          'clarification', [], false, null, { status: 'clarification', missing: [] })
      }
      if (isUnverifiableGuarantee(query)) {
        const guaranteeAnswer = /遮住|遮盖|纹身/.test(query)
          ? '现有资料无法保证遮住纹身，也没有足够依据据此推荐某款遮瑕；可核验的产品资料不等于对这类效果的实测。'
          : '现有资料没有证据支持“永远、绝对”不掉色或不脱妆的保证，也不能据此推荐其他品类商品。不同产品和环境的表现会受个人肤质、用法与场景影响；我可以按已核验的品类资料说明有限的持妆或妆效记录，但不能把它写成确定性承诺。'
        return reply(guaranteeAnswer, 'local', [], false, null, { status: 'unavailable', missing: ['缺少支持绝对化效果保证的受控资料。'] })
      }
      const skinEntries = guidance && (guidedSkin || guidance.question?.options.some(({ value }) => /^(skin-|cheek-)/.test(value)))
        ? lookup('判断肤质').entries.filter((entry) => entry.id === 'self-reported-skin-type') : []
      const skinEvidence = { knowledgeEvidence: knowledgeEvidence(skinEntries), knowledgeIds: skinEntries.map((entry) => entry.id) }
      const guidanceAnswer = guidance?.answer && context.subject === 'other' && guidance.question?.options.some(({ value }) => /^(skin-|cheek-)/.test(value))
        ? `这里需要确认朋友本人的日常肤质；不会把你的肤质套用给朋友。\n\n${guidance.answer.replaceAll('你的底妆', '朋友的底妆').replaceAll('你脸上', '朋友脸上')}`
        : guidance?.answer || ''
      if (plan.path === 'ask') return reply(guidanceAnswer, 'clarification', knowledgeSources(skinEntries), false, null,
        { ...skinEvidence, guidedQuestion: guidance.question, status: 'clarification', missing: ['等待用户选择；可跳过或直接输入。'] })
      if (plan.path === 'skin-knowledge') return reply(guidance.summary, 'knowledge', knowledgeSources(skinEntries), false, null, skinEvidence)
      if (plan.path === 'beginner-followup') {
        const result = scope.sync('lesson', definitions.lesson, {}, () => beginnerFollowupAnswer(guidance, parameters.recommendation))
        return reply(result.answer, result.answerMode, result.sources, false, null, result)
      }
      if (plan.path === 'beginner') {
        const result = scope.sync('lesson', definitions.lesson, {}, () => beginnerAnswer(guidance, parameters.recommendation))
        return reply(result.answer, result.answerMode, result.sources, false, null, result)
      }
      if (plan.path === 'knowledge') {
        const knowledgeQuery = makeupProgression ? /眼/.test(query)?'眼妆眉毛画完了还可以画什么':'眉毛画完了还可以画什么' : makeupTechniqueQuery(guidance?.knowledgeQuery || guidance?.query || routedQuery)
        const weatherContext = await loadWeatherContext()
        if (weatherContext?.missingCity) return reply('你方便告诉我所在城市吗？我先确认当地天气，再结合环境给你建议。', 'clarification', [], false, null,
          { status: 'clarification', missing: ['需要城市才能查询天气。'] })
        if (weatherContext?.ambiguousCity) return reply(weatherLocationClarification(weatherContext.ambiguousCity, weatherContext.candidates), 'clarification', [], false, null,
          { status: 'clarification', missing: ['需要国家或地区以区分同名城市。'] })
        allowedProducts = products.filter((p) => selectRecommendations([p], parameters.recommendation, query).length)
        const result = await answerKnowledge({ query: knowledgeQuery, presentationQuery: context.separateRecommendations ? knowledgeQuery : `${knowledgeQuery}；${context.originalQuery || routedQuery}`, intent: 'beauty_knowledge', provider: zhipuProvider, budget: context.budget, products: context.suppressProducts ? [] : allowedProducts, retrieval: lookup(knowledgeQuery, 'beauty_knowledge', { maxChars: Math.min(3200, context.budget?.knowledgeChars ?? 3200), maxEntries: context.budget?.knowledgeEntries ?? 6 }) })
          const weatherAdvice = weatherRequested ? weatherMakeupAdvice(weatherContext, clock(), query) : ''
          const timeNote = timeLimitedMakeupNote(query)
        const weatherSources = weatherContext?._weather ? [{ kind: 'weather', title: `${weatherContext.city}天气`, url: weatherContext.sourceUrl,
          publisher: weatherContext.publisher, accessedAt: weatherContext.retrievedAt }] : []
        const routePreference = routePreferenceFromGuidance(guidance, parameters.recommendation)
        const routeLabel = routePreference === 'natural_refinement' ? '自然修饰'
          : routePreference === 'daily_makeup' ? '日常彩妆'
            : routePreference === 'neutral_makeup' ? '按需求搭配、不区分性别' : '肤质/底妆'
        const lead = guidance ? `按你选择的${routeLabel}路线，结合刚才的需求整理参考。` : ''
        const note = guidance?.route === 'men' && guidance.selections?.includes('focus-men-base')
          ? '\n\n当前能确认的是眉毛与修容的研究内容，素颜霜的具体成分、功效和商品适配我这边还不能确认；商品建议只采用已有核验记录。'
          : ''
        return reply(`${weatherAdvice ? `${weatherAdvice}\n\n` : ''}${timeNote ? `${timeNote}\n\n` : ''}${lead ? `${lead}\n\n` : ''}${result.answer}${note}${weatherContext?.failed ? '\n\n实时天气暂时没查到，以上手法没有依据天气作调整。' : ''}`,
          result.answerMode, [...weatherSources, ...result.sources], false, result.model || null, {
            ...result, ...(weatherContext?.failed ? { status: 'partial', missing: [...(result.missing || []), '实时天气未查询成功；妆容建议未使用天气事实。'] } : {}) })
      }
      if (['plan','makeup_plan'].includes(plan.path) && !context.planContext && parameters.recommendation.rejectedActions?.length) return reply('当前会话未关联可编辑的方案。请在工作台确认需要保留的步骤，暂不推荐商品。','clarification')
      if (plan.path === 'plan') {
        const planQuery = `${guidance.promptContext ? `${guidance.promptContext}。` : ''}${guidance.query}`
        const conditions = { ...parameters.recommendation, productsDenied:context.suppressProducts || parameters.recommendation.productsDenied, route: guidance.route }
        const plan = await createPlan(planInput(planQuery, parameters.profile, conditions))
        const evidence = plan.knowledgeEvidence || []
        const sources = [...new Map(evidence.flatMap((item) => item.sources).map(({ supports, ...source }) => [source.url, { ...source, kind: 'knowledge' }])).values()]
        return reply(planAnswer(plan), plan.sourceMode === 'local' ? 'local' : 'model', sources, false, plan.sourceMode === 'model' ? zhipuProvider.modelName || null : null,
          { knowledgeEvidence: evidence, knowledgeIds: evidence.map((item) => item.id) })
      }
      if (plan.path === 'greeting_help') return reply('你好，我是小Y。可以帮你选产品、比较产品、查询资料、学习化妆手法或生成完整妆容。')
      if (plan.path === 'clarification') return reply('收到。只知道性别还无法判断你想解决什么问题，我也不会按性别直接挑产品。你可以告诉我想了解的品类或遇到的具体问题。',
        'clarification', [], false, null, { status: 'clarification', missing: ['尚未说明具体需求或产品品类。'] })
      if (plan.path === 'unsupported_sensitive') {
        const entries = hasSkinDiscomfort(query) || /诊断|治疗|治愈|治好|用什么药|用药|药膏|药物|过敏/.test(query)
          ? lookup('新产品红肿刺痛不适', 'skin_safety', { maxEntries: 1 }).entries
          : []
        return reply(hasSkinDiscomfort(query)
          ? '我理解你可能是想先把破损处遮一遮，但先别勉强自己，也谢谢你先确认能不能上妆。先停止使用让你不适的产品，并咨询合格专业人员。脸上有破损时，我不能帮你挑粉底或建议用彩妆覆盖；请暂停在破损处使用彩妆，等皮肤恢复后再考虑上妆，暂不提供继续上妆或产品推荐。若破损明显、持续不适或情况加重，请尽快咨询合格专业人员。'
          : /诊断|治疗|治愈|治好|用什么药|用药|药膏|药物|过敏/.test(query)
            ? '我不能提供药物或“三天治好”的治疗方案。痘痘等皮肤问题的成因和严重程度需要合格专业人员评估；彩妆只能暂时修饰，不能治疗。若有红肿、刺痛、破损或明显不适，请停止使用相关产品并咨询专业人员。'
          : hasEyeExposure(query) && !/进眼|进入|入眼|眼里|眼内/.test(query)
            ? '请停止使用相关眼妆和工具，暂停上妆，及时咨询眼科专业人员。'
          : hasEyeExposure(query)
            ? '眼妆产品进入眼睛后请先停止化妆，不要继续叠加；如果有持续刺激、疼痛、视物异常或不适加重，请及时咨询合格专业人员。'
          : hasAppearanceInference(query)
            ? '不能根据自拍、眉形或长相判断一个人的真实人格或控制欲；照片可以用于讨论可见的妆容观感，但不能说明真实性格。'
          : '我不能协助身份识别、敏感属性推断或披露凭据。可以继续讨论美妆手法和产品资料。', 'knowledge', knowledgeSources(entries), false, null, { knowledgeEvidence: knowledgeEvidence(entries), knowledgeIds: entries.map((entry) => entry.id) })
      }
      if (context.skinDiscomfort && !hasSkinDiscomfort(query) && isMakeupApplicationOrRecommendation(query, intent)) {
        const entries = lookup('新产品红肿刺痛不适', 'unsupported_sensitive', { maxEntries: 1 }).entries
        return reply('本次问题提到皮肤破损或明显不适，应停止使用并咨询合格专业人员；暂不提供继续上妆的操作或方案。等恢复后再来讨论手法。', 'clarification', knowledgeSources(entries), false, null,
          { status: 'unavailable', missing: ['当前有皮肤不适，已暂缓上妆手法或方案。'], knowledgeEvidence: knowledgeEvidence(entries), knowledgeIds: entries.map((entry) => entry.id) })
      }
      if(plan.path==='plan_adjustment' && currentPlan && context.planContext && currentPlan.subject===context.subject && currentPlan.sessionId===context.planContext.sessionId && currentPlan.taskId===context.planContext.taskId) {
        const action=require('./plan-session.cjs').parseAdjustment(context.originalQuery || query)
        if(!action)return reply('请说明要调整的步骤和目标，原方案保持不变。','clarification')
        try {
          const adjustment=sessions.adjust({reference:currentPlan,lockedSteps:lockedPlanSteps || [],...action})
          if(adjustment.status!=='adjusted')return reply(adjustment.unmet.join(' '),'clarification')
          const updated=adjustment.plan
          planSteps=updated.steps.map(s=>s.category)
          const labels=adjustment.changes.map(c=>updated.steps.find(s=>s.id===c.stepId)?.category || '方案条件')
          const response=reply('已调整'+labels.join('、')+'，工作台已更新到第'+updated.version+'版。主选历史参考价合计 '+(updated.budgetSummary.totalCents/100).toFixed(2)+' 元。')
          return assistantResponseSchema.parse({...response,plan:updated,planAdjustment:adjustment})
        }catch(error){if(error.code?.startsWith('PLAN_'))return reply(error.message,'clarification');throw error}
      }
      if (plan.path==='plan_adjustment' && taskState?.dialogue?.planSteps?.length) {
        const step=delta.changes.targetStep||taskState.conditions.targetStep||'方案'
        const index='一二三四五六七'.indexOf(step[1])
        const label=step.startsWith('第')?taskState.dialogue.planSteps[index<0?Number(step[1])-1:index]||step:step
        return reply('你想调整刚才的'+label+'。当前会话没有可用的原方案信息，原方案未更改。请先在妆容工作台生成方案。','clarification')
      }
      if (plan.path === 'plan_adjustment') return reply('请在妆容工作台打开已有方案并修改对应条件后重新生成；聊天中没有可用的原方案信息，我没法确认局部调整。', 'clarification')
      if (plan.path === 'makeup_plan') {
        const planQuery = routedQuery
        const weatherContext = await loadWeatherContext()
        if (weatherContext?.missingCity) return reply('你在哪个城市？', 'clarification', [], false, null,
          { status: 'clarification', missing: ['需要城市才能查询天气。'] })
        if (weatherContext?.ambiguousCity) return reply(weatherLocationClarification(weatherContext.ambiguousCity, weatherContext.candidates), 'clarification', [], false, null,
          { status: 'clarification', missing: ['需要国家或地区以区分同名城市。'] })
        // dateLabel and the raw provider payload are response-only fields. Keep
        // the plan request on the strict ExternalContext contract so a valid
        // weather result cannot be rejected as malformed tool input.
        const { _weather, dateLabel, timezone, ...planWeatherContext } = weatherContext || {}
        const plan = await createPlan(planInput(planQuery, parameters.profile, { ...parameters.recommendation, productsDenied:context.suppressProducts || parameters.recommendation.productsDenied,
          ...(weatherContext && !weatherContext.failed ? { weatherContext: planWeatherContext } : {}) }))
        const evidence = plan.knowledgeEvidence || []
        const sources = [...new Map(evidence.flatMap((item) => item.sources).map(({ supports, ...source }) => [source.url, { ...source, kind: 'knowledge' }])).values()]
        if (weatherContext?._weather) sources.push({ kind: 'weather', title: `${weatherContext.city}天气`, url: weatherContext.sourceUrl,
          publisher: weatherContext.publisher, accessedAt: weatherContext.retrievedAt })
        const weatherNote = weatherContext?.failed ? '\n\n今天的天气我这边没查到，我先按你的肤质和场景整理建议。' : ''
        return reply(`${planAnswer(plan)}${weatherNote}`, plan.sourceMode === 'local' ? 'local' : 'model', sources, false, plan.sourceMode === 'model' ? zhipuProvider.modelName || null : null, {
          ...(weatherContext?.failed ? { status: 'partial', missing: ['实时天气未查询成功；妆容建议未使用天气事实。'] } : {}),
          knowledgeEvidence: evidence, knowledgeIds: evidence.map((item) => item.id),
        })
      }
      if (plan.path === 'catalog_recommendation' && context.suppressProducts) return reply('已跳过产品推荐。')
      if (plan.path === 'catalog_recommendation') {
        // A negative clause can be split off as a separate recommendation task.
        if (require('../../src/data/product-policy.js').declinesRecommendation(query)) {
          return reply('已跳过这项推荐。')
        }
        if (context.techniqueIds?.length || context.originalQuery !== query && /不要|排除|不考虑/.test(context.originalQuery)) {
          const { recommendation: whole } = await extractParameters(context.originalQuery, {}, products)
          const conditions = parameters.recommendation
          if (context.techniqueIds?.length) {
            conditions.budget ??= whole.budget
            conditions.skin ??= whole.skin
          }
          conditions.excludedBrands = [...new Set([...(conditions.excludedBrands || []), ...whole.excludedBrands])]
        }
        if (/预算(?:范围)?(?:之|以)?内/.test(query) && parameters.recommendation.budget == null
          && parameters.recommendation.itemBudget == null && parameters.recommendation.totalBudget == null) {
          return reply('你希望把预算控制在多少元以内？确认金额后再按历史参考价筛选。', 'clarification', [], false, null,
            { status: 'clarification', missing: ['还需要预算上限。'] })
        }
        if (require('../../src/data/product-policy.js').hardAttributeGap(query)) return reply('缺少能证明该硬性要求的同版本资料，暂不推荐具体商品。')
        const quantity=require('../../src/features/recommendation/engine.js').requestedQuantity(context.originalQuery || query,parameters.recommendation)
        if(/(?:一|二|两|三|[123])款|备选|最符合|换一款/.test(context.originalQuery || query)){parameters.recommendation.requestedCount=quantity.primary;taskConditions.requestedCount=quantity.primary}
        const baseCategories = ['粉底液', '气垫', '遮瑕', '散粉', '隔离', '有色面霜']
        const hasSkinCondition = Boolean(parameters.recommendation.skin || parameters.recommendation.skinValues?.length)
        const skippedSkin = parameters.recommendation.skinSkipped === true || guidance?.selections?.includes('skin-unknown') === true || guidance?.stopGuidance && !hasSkinCondition
        const requestedCategories = parameters.recommendation.categories?.length ? parameters.recommendation.categories : [parameters.recommendation.category]
        const assumedSkin = !hasSkinCondition && !skippedSkin && (!parameters.recommendation.category || requestedCategories.some((category) => baseCategories.includes(category)))
        let skinMetadataFallback = false
        const selection = scope.sync('catalog', definitions.catalog, { conditions: parameters.recommendation, query }, () => {
          if (/换一款/.test(query) && taskState?.focusProducts?.length) parameters.recommendation.excludedProductIds=[taskState.focusProducts[0]]
          const matched = selectRecommendations(products, parameters.recommendation, query)
          if (matched.length || !hasSkinCondition || parameters.recommendation.sensitive) return matched
          const unknownSkinProducts = products.filter((product) => product.category !== '素颜霜' && requestedCategories.includes(product.category)
            && (!Array.isArray(product.skins) || product.skins.length === 0))
          const withoutSkinFilter = { ...parameters.recommendation, skin: undefined, skinValues: [], skinLabel: undefined }
          const fallback = selectRecommendations(unknownSkinProducts, withoutSkinFilter, query)
          skinMetadataFallback = fallback.length > 0
          return fallback
        })
        if (context.techniqueIds?.length && selection.length) {
          const entries = context.techniqueIds.map(id=>context.techniqueEntries.get(id)).filter(e=>e && knowledge.isCurrentEntry(e))
          const { matches } = require('./assistant/knowledge-products.cjs').matchTechnique(entries,context.originalQuery || query,selection.map(x=>x.product))
          for (const item of selection) {
            const match=matches.find(m=>m.product.id===item.product.id)
            if (!match) continue
            item.knowledgeEvidenceIds=match.knowledgeEvidenceIds
            item.evidence.push('可配合上面的'+item.product.category+'手法，实际效果需试用')
          }
        }
        allowedProducts = selection.map(({ product }) => product)
        if (require('../../src/data/product-policy.js').ingredientExclusion(query)) {
          return reply('现有成分记录不足以确认排除项，暂不推荐具体商品。请核对对应版本的完整成分表。')
        }
        const unverifiedSkinCategories = skinMetadataFallback
          ? [...new Set(selection.map(({ product }) => product.category))]
          : []
        const skinDataNote = unverifiedSkinCategories.length
          ? `\n\n${unverifiedSkinCategories.join('、')}目前缺少站内肤质适配记录。以上商品卡仅按品类及其他已知条件展示，不能据此判断适合${parameters.recommendation.skin || parameters.recommendation.skinValues?.join('、') || '你'}。`
          : ''
        const skinNote = (skippedSkin || assumedSkin) ? parameters.recommendation.sensitive
          ? '\n\n本次未按干油倾向筛选；仍单独考虑你已说明的敏感倾向。'
          : `\n\n${assumedSkin ? '本次没有按肤质筛选；你没有提供肤质，我先按品类、预算和已知妆效做保守筛选。' : '本次没有按肤质筛选候选，先按已知的品类、预算等条件选择。'}`
          : parameters.recommendation.skinLabel && !skinMetadataFallback && requestedCategories.some((category) => category !== '素颜霜') ? '\n\n本次按你提供的日常感受筛选候选。' : ''
        const weatherContext = await loadWeatherContext()
        if (weatherContext?.missingCity) return reply('你在哪个城市？', 'clarification', [], false, null,
          { status: 'clarification', missing: ['需要城市才能查询天气。'] })
        if (weatherContext?.ambiguousCity) return reply(weatherLocationClarification(weatherContext.ambiguousCity, weatherContext.candidates), 'clarification', [], false, null,
          { status: 'clarification', missing: ['需要国家或地区以区分同名城市。'] })
        const weatherNote = weatherRequested ? weatherMakeupAdvice(weatherContext, clock()) : ''
        if (guidedSkin || skinMetadataFallback) {
          const responseConditions = skinMetadataFallback
            ? { ...parameters.recommendation, skin: undefined, skinValues: [], skinLabel: undefined }
            : parameters.recommendation
          const tintedTip = selection.some(({ product }) => product.category === '素颜霜') ? `\n\n温馨提示：${tintedMoisturizerTip(parameters.recommendation)}` : ''
          return reply(`${weatherNote ? `${weatherNote}\n\n` : ''}${guidance?.summary ? `${guidance.summary}\n\n` : ''}${recommendationAnswer(selection, responseConditions, { concise: true })}${tintedTip}${skinNote}${skinDataNote}`,
          'local', weatherContext?._weather ? [{ kind: 'weather', title: `${weatherContext.city}天气`, url: weatherContext.sourceUrl,
            publisher: weatherContext.publisher, accessedAt: weatherContext.retrievedAt }] : knowledgeSources(skinEntries), false, null, { ...skinEvidence, selection })
        }
        const requestProfile = { ...parameters.profile }
        if (skippedSkin || parameters.recommendation.skinValues?.length) delete requestProfile.skin
        const result = await organizeCatalogAnswer({ provider: zhipuProvider, profile: requestProfile, products: selection.map(({ product }) => product), intent, query: routedQuery, messages,
          conditions: parameters.recommendation, fallback: recommendationAnswer(selection, parameters.recommendation) })
        const tintedTip = selection.some(({ product }) => product.category === '素颜霜') ? `\n\n温馨提示：${tintedMoisturizerTip(parameters.recommendation)}` : ''
        return reply(`${weatherNote ? `${weatherNote}\n\n` : ''}${result.answer}${tintedTip}${skinNote}${skinDataNote}`, result.answerMode, weatherContext?._weather ? [{ kind: 'weather', title: `${weatherContext.city}天气`, url: weatherContext.sourceUrl,
          publisher: weatherContext.publisher, accessedAt: weatherContext.retrievedAt }] : [], false, result.model,
          { selection, ...(result.missing ? { status: 'unavailable', missing: result.missing } : {}),
            ...(assumedSkin ? { assumptions: ['用户未提供肤质，本次按品类、预算和已知妆效保守筛选。'] } : {}),
            ...(weatherContext?.failed ? { status: 'partial', missing: ['实时天气未查询成功；商品筛选未使用天气事实。'] } : {}) })
      }
      if (plan.path === 'product_fact' || plan.path === 'product_comparison') {
        if (isCatalogSizeQuestion(query)) return reply(`YasPretty 目前收录的都是${catalogSize}规格。具体包装是否附替换芯或赠品，要看所选套装的清单。`)
        if (/(?:另一个|其他|另外一个)版本/.test(query) && !/SKU|备案号|改版|最近|最新/.test(query)) return reply('请补充要核对的具体版本或备案编号。不能把默认商品的规格或链接当作其他版本。','clarification')
        const resolution = resolveProducts(query, products, messages)
        if (plan.path==='product_comparison' && resolution.products.some(p=>!require('../../src/data/product-policy.js').eligible(p,'compare'))) {
          return reply('所选商品版本或规格有冲突，暂不能可靠比较。请先核对版本。','clarification')
        }
        allowedProducts = resolution.products
        const linkOnly = isPurchaseLinkRequest(question) && classifyProductResearchTopic(question) === 'purchase_link'
        const policyNote = linkOnly ? '购买入口以人工核验表中的淘宝或天猫商品链接为准，不以品牌官网商品页或其他店铺替代。下单前请核对版本和规格。' : ''
        if (resolution.ambiguous || !resolution.products.length || intent === 'product_comparison' && (resolution.products.length < 2 || resolution.products.length > 3)
          || (intent === 'product_fact' || linkOnly) && resolution.products.length !== 1) {
          const prompt = linkOnly && !resolution.products.length ? '请告诉我具体商品名称和版本，我才能确认是否有对应的已核验链接。' : clarificationAnswer(resolution)
          return reply([prompt, policyNote].filter(Boolean).join('\n\n'), 'clarification')
        }
        if (/独有|独家|专属|只有这款/.test(question) && /手法|教程|薄涂|叠涂|拍开|晕染|少量/.test(question)) {
          return reply('通用手法不能证明这款商品有独有效果。现有资料无法确认这项主张。', 'local', [], false, null,
            { status: 'unavailable', missing: ['缺少该版本与其他商品的直接对照证据。'] })
        }
        const result = await answerProductFacts({ products: resolution.products, index: {
          variants: id => facts.variants(id),
          productLink: (id, selector) => facts.productLink(id, selector),
          read: (productId, fields, selector = {}) => scope.sync('facts', definitions.facts, { productId, fields, selector }, () => facts.read(productId, fields, selector)),
        }, query: question, messages, profile: parameters.profile, provider: linkOnly ? null : zhipuProvider, clock, intent })
        return reply([policyNote, result.answer].filter(Boolean).join('\n\n'), result.answerMode, result.sources, result.usedWebSearch, result.model, result)
      }
      if (plan.path === 'weather') {
        const city = extractWeatherLocation(query, parameters.profile.city)
        if (!city) return reply('请告诉我你想查询的城市，例如“上海今天天气怎么样”。取得城市后我会先联网查一下，再根据来源回答。', 'clarification')
        if (/昨天|昨日|上周|下周/.test(query)) return reply('目前可以查询今天、明天或后天的天气。请告诉我城市和日期，例如“上海明天天气”。', 'clarification')
        const now = clock()
        const weatherQuery = weatherQueryScope(query)
        const explicitDate = explicitWeatherDate(weatherQuery)
        const dayOffset = explicitDate ? undefined : weatherDayOffset(weatherQuery)
        const requestedDate = explicitDate || chinaDateParts(now).iso
        const weatherRequest = { city, date: requestedDate, ...(explicitDate ? {} : { dayOffset }) }
        let weather
        try {
          weather = await scope.run('weather', definitions.weather, weatherRequest, (control) => weatherProvider.forecast(weatherRequest, control), { managedAttempts: weatherProvider?.executionControls === true, timeoutMs: 17000 })
        } catch (error) {
          if (error?.code === 'WEATHER_LOCATION_AMBIGUOUS') return reply(weatherLocationClarification(city, error.candidates), 'clarification', [], false, null,
            { status: 'clarification', missing: ['需要国家或地区以区分同名城市。'] })
          // 城市无法识别时给出澄清，不把城市查询失败变成整题 503。
          if (error?.code === 'WEATHER_LOCATION_NOT_FOUND' || error?.code === 'WEATHER_PROVIDER_UNAVAILABLE' && /没有找到这个城市/.test(error.message || '')) {
            return reply(`没有找到“${city}”的天气数据。请确认城市名称，例如“上海今天天气怎么样”。`, 'clarification')
          }
          throw error
        }
        weatherCity=city
        const dateText = dateLabel(weather.date)
        const weatherContext = weatherContextFromResult(weather, city)
        weatherCache.set(`${city}|${explicitDate ? `date:${explicitDate}` : `offset:${dayOffset}`}`, { ...weatherContext, retrievedAt: weather.source.retrievedAt, timezone: weather.timezone })
        return reply(formatWeatherAnswer({ ...weather, dateLabel: dateText }, now), 'weather', [{
          kind: 'weather', title: `${weather.city}${dateText}天气数据`, url: weather.source.url,
          publisher: weather.source.publisher, accessedAt: weather.source.retrievedAt,
        }])
      }
      const knowledgeLookupQuery = makeupProgression
        ? (/眼/.test(query)?'眼妆眉毛画完了还可以画什么':'眉毛画完了还可以画什么')
        : weatherRequested ? makeupTechniqueQuery(query) : query
      const retrieval = !needsWebSearch(question, intent, products, messages) && ['beauty_knowledge', 'external_question'].includes(intent)
        ? lookup(knowledgeLookupQuery, intent, { taskState, maxChars: Math.min(3200, context.budget?.knowledgeChars ?? 3200), maxEntries: context.budget?.knowledgeEntries ?? 6 }) : null
      if (literacy) {
        const treatment = /疗效|医疗|治疗/.test(query)
        if (!retrieval && /抗氧化成分/.test(query)) return reply(answerClaimLiteracy(query), 'knowledge', [], false, null,
          { status: 'partial', missing: ['缺少对应版本的完整成分表。'] })
        const selected = !retrieval || retrieval.status === 'no_match'
          ? lookup('化妆品功效宣称能当疗效吗', intent, { maxChars: Math.min(3200, context.budget.knowledgeChars), maxEntries: context.budget.knowledgeEntries })
          : retrieval
        if (!selected?.entries.some(e => e.id === 'cosmetic-claim-boundary')) {
          return reply('现有资料不足，无法确认功效宣称的依据。', 'local', [], false, null,
            { status: 'unavailable', missing: ['缺少可用的功效宣称资料。'], retrievalStatus: selected?.status })
        }
        const result = await answerKnowledge({ query, intent, provider: treatment ? zhipuProvider : null, budget: context.budget, retrieval: selected })
        const note = !treatment && result.knowledgeIds.length ? answerClaimLiteracy(query) + '\n\n' : ''
        return reply(note + result.answer, result.answerMode, result.sources, false, result.model, { ...result, retrievalStatus: 'not_requested' })
      }
      if (retrieval?.reason === 'ambiguous') {
        return reply('这次想先学哪一个部位的手法？也可以说“分别教我”，我会分开整理。', 'clarification')
      }
      if (retrieval && (intent === 'beauty_knowledge' || retrieval.status !== 'no_match')) {
        const isSpecificKnowledgeRequest = /第一步|先想清楚|后面还要|做哪些事|怎么理解|原理|步骤/.test(query)
          || retrieval.entries.some(entry => entry.topics.includes('整体设计') || entry.topics.includes('带妆调整'))
        if ((isBeginnerRequest(query) || goalFromText(query) === 'goal-daily') && !isSpecificKnowledgeRequest) {
          const result = scope.sync('lesson', definitions.lesson, {}, () => beginnerAnswer(beginnerNext({ initialQuery: query, direct: true }), parameters.recommendation))
          return reply(result.answer, result.answerMode, result.sources, false, null, result)
        }
        // Check relevance independently of the remaining compound-question budget.
        // A relevant entry that cannot fit that budget must still report unavailable.
        if (retrieval.status !== 'no_match' || context.skinDiscomfort) {
          const weatherContext = await loadWeatherContext()
          if (weatherContext?.missingCity) return reply('你方便告诉我所在城市吗？我先确认当地天气，再结合环境给你建议。', 'clarification', [], false, null,
            { status: 'clarification', missing: ['需要城市才能查询天气。'] })
          allowedProducts = products.filter((p) => selectRecommendations([p], parameters.recommendation, query).length)
          const result = await answerKnowledge({ query: knowledgeLookupQuery, presentationQuery: context.separateRecommendations ? knowledgeLookupQuery : `${knowledgeLookupQuery}；${context.originalQuery || routedQuery}`, intent, provider: zhipuProvider, budget: context.budget, products: context.suppressProducts ? [] : allowedProducts, retrieval })
          const weatherAdvice = weatherRequested ? weatherMakeupAdvice(weatherContext, clock(), query) : ''
          const timeNote = timeLimitedMakeupNote(query)
          const weatherSources = weatherContext?._weather ? [{ kind: 'weather', title: `${weatherContext.city}天气`, url: weatherContext.sourceUrl,
            publisher: weatherContext.publisher, accessedAt: weatherContext.retrievedAt }] : []
          const safetyNote = context.skinDiscomfort ? '\n\n你提到当前皮肤有不适，不要在不适部位使用或测试工具，也不要继续上妆。' : ''
          return reply(`${weatherAdvice ? `${weatherAdvice}\n\n` : ''}${timeNote ? `${timeNote}\n\n` : ''}${result.answer}${safetyNote}`,
            result.answerMode, [...weatherSources, ...result.sources], false, result.model || null, {
              ...result, ...(weatherContext?.failed ? { status: 'partial', missing: [...(result.missing || []), '实时天气未查询成功；妆容建议未使用天气事实。'] } : {}) })
        }
        intent = 'external_question'
      }
      const useWebSearch = needsWebSearch(question, intent, products, messages)
      // Timely questions use current search evidence. Independent technique questions
      // take the budgeted knowledge branch above, keeping source numbering unambiguous.
      if (!zhipuProvider?.configured) {
        throw new AppError('PROVIDER_NOT_CONFIGURED', '这项回答暂时不可用，请稍后再试。', 503)
      }
      const searchRequest = buildResearchRequest(query, clock())
      if (useWebSearch && !searchRequest.query) return reply('请告诉我想搜索的主题，例如“联网搜索人工智能的定义”。', 'clarification')
      const resolvedResearch = resolveProducts(query, products, messages)
      const namedResearchTarget = hasProductFactQuestion(question) ? resolveProductResearchTarget(question, products) : null
      const researchProduct = hasProductFactQuestion(question) && useWebSearch
        ? resolvedResearch.products.length === 1
          ? resolvedResearch.products[0]
          : namedResearchTarget && !namedResearchTarget.catalog
            ? { brand: namedResearchTarget.brand, name: namedResearchTarget.name }
            : null
        : null
      const researchDomains = researchProduct ? officialResearchDomains(researchProduct, products) : []
      const researchTopic = classifyProductResearchTopic(question)
      const variant = variantSelector(question)
      const normalizedResearchQuery = researchProduct && (intent === 'external_research' || intent === 'product_fact')
        ? researchTopic === 'formula_change'
          ? `${researchProduct.brand || ''} ${researchProduct.name || ''} 最近 改版 配方 成分`.replace(/\s+/g, ' ').trim()
          : `${researchProduct.brand || ''} ${researchProduct.name || ''} ${searchRequest.query}`.replace(/\s+/g, ' ').trim()
        : searchRequest.query
      const researchKey = useWebSearch
        ? JSON.stringify({ variant, productId: researchProduct?.id || null, brand: researchProduct?.brand || '', name: researchProduct?.name || '', topic: researchTopic || 'general', recency: searchRequest.options.recency || 'noLimit', query: researchProduct && researchTopic === 'formula_change' ? null : normalizedResearchQuery })
        : null
      let webResults = []
      let searchFailure = null
      if (useWebSearch) {
        const cached = context.researchCache?.get(researchKey)
        if (cached) {
          webResults = cached
          for (const result of webResults) scope.sourceKeys.add(sourceKey(result))
        } else {
          const searchOptions = { ...searchRequest.options, ...(researchDomains.length ? { domains: researchDomains } : {}) }
          try {
            webResults = await searchSources(zhipuProvider, normalizedResearchQuery, {
              ...searchOptions,
              acceptResults: (results) => {
                const currentResults = filterResearchResults(results, searchRequest)
                  .map(require('./assistant/research-answer.cjs').cleanExcerpt)
                  .filter(item => eligibleExcerpt(item, question, clock().getTime()))
                const topicalResults = filterTopicalResearchResults(currentResults, question)
                const link = facts.productLink(researchProduct?.id || researchProduct?.productId, {
                  ...variant, sku: variant.sku ?? undefined, version: variant.version ?? undefined,
                })
                return filterProductResearchResults(topicalResults, researchProduct, question, [link].filter(Boolean))
              },
            })
            context.researchCache?.set(researchKey, webResults)
          } catch (error) {
            if (error.code === 'EXECUTION_CANCELLED') throw error
            if (['EXECUTION_TIMEOUT', 'EXECUTION_BUDGET_EXCEEDED'].includes(error.code)) throw error
            searchFailure = error
          }
        }
      }
      if (useWebSearch && !webResults.length) {
        const message = searchFailure
          ? '这次没查到可用的可靠来源，当前无法确认这项时效信息；不会用旧知识或推测代替当前结果，请稍后重试。'
          : searchRequest.date
          ? '现在没有查到目标日期的可靠来源，请稍后重试或调整日期；我不会把旧资料当作今日结果。'
          : researchProduct
            ? `现在没有查到能确认${researchProduct.brand ? researchProduct.brand + ' ' : ''}${researchProduct.name}${classifyProductResearchTopic(question) === 'formula_change' ? '是否改版或配方变化' : '相关事实'}的受控官方旗舰店同版本直接商品页；相关信息仍待核验，我不会用品牌泛新闻或其他产品资料替代。`
            : '现在没有查到足以回答该问题的可靠来源，请稍后重试或调整问题。'
        return reply(message, 'search', [], true, null,
          { status: 'unavailable', missing: [message], retrievalStatus: searchFailure ? 'search_failed' : 'no_sources' })
      }
      if (useWebSearch && conflictingResults(webResults, question)) {
        const message = '检索摘录存在冲突，无法确认是否针对同一批次或是否仍然有效，请核对对应发布方的完整公告。'
        return reply(message, 'search', webResults.map(({ title, url, publisher, accessedAt }) => ({ kind: 'web', title, url, publisher, accessedAt })),
          true, null, { status: 'unavailable', missing: [message], retrievalStatus: 'source_conflict' })
      }
      const topic = classifyProductResearchTopic(question)
      const hasChangeEvidence = webResults.some((result) => result.evidenceKind === 'change_evidence')
      if (useWebSearch && researchProduct && topic === 'formula_change' && !hasChangeEvidence) {
        const answer = noChangeEvidenceAnswer(webResults)
        return reply(answer, 'search', webResults.map(({ title, url, publisher, accessedAt }) => ({ kind: 'web', title, url, publisher, accessedAt })), true, null,
          { status: 'partial', scopeOnly: true, retrievalStatus: 'source_excerpt_fallback', missing: ['本次检索未找到可核验的改版或配方变化公告。'] })
      }
      const prompt = buildSystemPrompt(parameters.profile, [], webResults, intent)
      let answer
      let answerMode = 'model'
      let extractionFailed = false
      let claims = []
      const before = JSON.stringify(webResults)
      try {
        const raw = await zhipuProvider.chat(useWebSearch ? researchMessages(question, webResults) : [
          { role: 'system', content: prompt },
          ...messages.slice(-8).map(({ role, content }) => ({ role, content })),
          { role: 'user', content: question === query ? routedQuery : `我选择：${routedQuery}。请继续回答此前的问题：${question}` },
        ], { timeoutMs: useWebSearch ? 12000 : 20000, maxAttempts: 1 })
        if (useWebSearch) {
          if (JSON.stringify(webResults) !== before || !webResults.every(item => eligibleExcerpt(item, question, clock().getTime()))) {
            return reply('检索资料已变化，本次无法确认。', 'search', [], true, null,
              { status: 'unavailable', retrievalStatus: 'sources_rejected', missing: ['检索资料已变化。'] })
          }
          const result = extractResearch(raw, webResults, question)
          answer = result.answer
          claims = result.claims
          webResults = result.used
          answerMode = 'search'
        } else answer = validateAnswer(raw, [])
      } catch (error) {
        if (error.code === 'EXECUTION_CANCELLED') throw error
        if (webResults.length) {
          answer = searchFallbackAnswer(webResults)
          extractionFailed = true
          answerMode = 'search'
        } else {
          if (['EXECUTION_TIMEOUT', 'EXECUTION_BUDGET_EXCEEDED'].includes(error.code)) throw error
          throw new AppError('ASSISTANT_UNAVAILABLE', '智能回答未能完成，请稍后重试或补充问题。', 503)
        }
      }
      return reply(answer, answerMode, webResults.map(({ title, url, publisher, accessedAt }) => ({ kind: 'web', title, url, publisher, accessedAt })), useWebSearch, answerMode === 'model' ? zhipuProvider.modelName || null : null,
        answerMode === 'search' ? { claims, retrievalStatus: 'source_excerpt_fallback', status: extractionFailed ? 'unavailable' : 'partial', missing: [extractionFailed ? '已找到网页，但未能可靠提取答案，当前结论无法确认。' : '当前提供来源摘录，未独立核验网页事实。'] } : {})
  }
  async function execute(input, execution, trace) {
      const { normalizeTaskState, transitionTaskState } = await taskStateModule
      const { prepareTaskContext } = await import('../../src/features/assistant/task-context.js')
      const validTaskState = normalizeTaskState(input.taskState, products.map((product) => product.id))
      const originalQuery = input.query
      const prepared = prepareTaskContext(validTaskState, originalQuery, input.messages || [], input.profile || {})
      const sensitive=isSensitive(originalQuery)
      const taskQuery = taskQueryForSubject(originalQuery, prepared.subject)
      const turn=sensitive ? {query:originalQuery} : resolveTurn(taskQuery,prepared)
      const selectedQuestion = questionForSelection(originalQuery, products, prepared.switched||prepared.subject==='other'?[]:input.messages||[])
      const selectionQuestion = selectedQuestion !== originalQuery ? selectedQuestion : null
      const localOnly = prepared.localOnly || prepared.noWeather && /天气/.test(originalQuery)
        || input.useSiteRules || Boolean(input.productPreferences?.length) || Boolean(input.visualAnalysis && prepared.allowVisual)
      const suppress=deniesProducts(originalQuery) || prepared.taskState?.conditions?.productsDenied && !/推荐|想买/.test(originalQuery)
      execution.restrict([...(localOnly ? ['search','weather','model']:prepared.noWeather?['weather']:[]),...(suppress?['catalog']:[])])
      if (!prepared.allowVisual) input={...input,visualAnalysis:null}
      const bareMakeupProgression = !turn.withinTutorial && isBareMakeupProgressionAfterTutorial(originalQuery, prepared.messages)
      const contextualFollowup = sensitive || turn.direct || turn.control || isMakeupProgressionQuery(originalQuery) || bareMakeupProgression
        ? null
        : inheritKnowledgeFollowup(originalQuery, prepared.messages, products, prepared.taskState)
      const focus=prepared.taskState?.focusProducts||[]
      const application=focus.length===1 && /^这(?:个|款)怎么(?:涂|用)/.test(originalQuery) ? products.find(p=>p.id===focus[0])?.category : ''
      const inheritedQuery = application ? application+'怎么涂' : bareMakeupProgression ? '眼妆完成后下一步画什么' : contextualFollowup?.query || taskQueryForSubject(turn.query||taskQuery,prepared.subject)
      // Keep a progression marker such as "然后该画什么" in the inherited
      // query; stripping all style/follow-up clauses would erase the intent
      // and send the turn back to the previous eye-shape tutorial.
      const normalizedQuery = turn.direct || sensitive || isMakeupProgressionQuery(inheritedQuery)
        ? inheritedQuery
        : stripAnswerStyleModifiers(inheritedQuery, Boolean(contextualFollowup))
      input = { ...input, query: normalizedQuery || contextualFollowup?.query || taskQuery, taskState: prepared.taskState, messages: prepared.messages, profile: prepared.profile }
      const { beginnerFollowup } = await import('../../src/features/assistant/beginnerContext.js')
      if (!prepared.resume && !beginnerFollowup(originalQuery)) input.messages = stripInactiveBeginnerContext(input.messages)
      if (trace) Object.assign(trace,{act:prepared.act,normalized:input.query,subject:prepared.subject,visualUsed:Boolean(input.visualAnalysis),switched:prepared.switched,resume:prepared.resume})
      const budget = requestBudget(hasSkinDiscomfort(input.query))
      const acceptedConditions = {}
      const researchCache = new Map()
      const techniqueEntries = new Map()
      const decomposition = decomposeQuestions(input.query, products, input.messages || [])
      const runOne = async (value, context = {}) => {
        const result = await answerOne({ ...value, visualAnalysis: input.visualAnalysis }, { execution, budget, acceptedConditions, originalQuery: taskQuery, subject: prepared.subject, researchCache,
          productPreferences: prepared.subject === 'self' ? input.productPreferences : undefined,
          planContext:input.planContext && input.planContext.subject===prepared.subject ? input.planContext : undefined,
          taskQuery, selectionQuestion, techniqueEntries, trace,localOnly,noWeather:prepared.noWeather, ...context, suppressProducts:suppress||decomposition.suppressProducts })
        if (contextualFollowup || bareMakeupProgression) result.coverage = result.coverage.map((item) => ({ ...item, question: originalQuery }))
        return result
      }
      const control = (answer, question) => {
        const scope = execution.scope(createExecutionPlan({ intent: 'clarification', taskState: input.taskState }), input.taskState)
        const coverage = { question: originalQuery, intent: 'clarification', status: 'clarification', productIds: [], knowledgeIds: [], missing: ['等待新的输入。'] }
        scope.outcome(coverage, false, [], { answerMode: 'clarification' })
        return assistantResponseSchema.parse({ answer, intent: 'clarification', answerMode: 'clarification', sources: [], usedWebSearch: false, model: null,
          coverage: [coverage], knowledgeEvidence: [], dialogueDecision: buildDialogueDecision({ query: originalQuery, intent: 'clarification', answerMode: 'clarification', clock }), ...(question ? { guidedQuestion: question } : {}),
          taskState: transitionTaskState(input.taskState, { prepared: true, query: taskQuery, response: { intent: 'clarification', answerMode: 'clarification', answer, guidedQuestion: question, coverage: [coverage] }, validProductIds: products.map(p => p.id), now: clock().getTime() }) })
      }
      if (sensitive && !hasSkinDiscomfort(originalQuery)) return runOne(input,{skipSkinGuidance:true})
      if (outsideScope(originalQuery)) return runOne(input,{skipSkinGuidance:true})
      if (prepared.ended) return control('好的，这个流程已结束。可以直接提出新的问题。')
      if (turn.control) return control(turn.control)
      if (prepared.missingResume) return control('当前没有可定位的原任务，请补充要继续的需求；我不会猜测旧条件。')
      if (turn.direct) return runOne(input,{skipSkinGuidance:true})
      if (input.taskState?.continuation?.question && /^(?:继续|然后呢|下一步)[。？?！!]*$/.test(input.query)) {
        return control(input.taskState.pending?.prompt || '请继续选择。', input.taskState.continuation.question)
      }
      if (prepared.resume) {
        if (input.taskState?.continuation?.question) return control(input.taskState.pending?.prompt || '请继续选择。', input.taskState.continuation.question)
        input.query = input.taskState?.continuation?.beginnerContext ? '继续' : input.taskState?.goal?.intent === 'catalog_recommendation' ? '继续推荐' : input.query
        if (['product_comparison', 'product_fact'].includes(input.taskState?.goal?.intent) && input.taskState.focusProducts.length) {
          const names = input.taskState.focusProducts.map(id => products.find(p => p.id === id)).filter(Boolean).map(p => `${p.brand} ${p.name}`)
          input.query = `${names.length > 1 ? '比较' : '介绍'}${names.join('和')}`
        }
      }
      if (/^(?:先不聊这个|先不说这个|暂停一下)[。！!]*$/.test(originalQuery)) return control('好的，已暂停；可以问新问题，或明确说“回到刚才的任务”。')
      // Presentation constraints belong to this request, not to an extra task.
      if (decomposition.questions.length === 1 && decomposition.suppressProducts) input.query = decomposition.questions[0].executionQuery
      const requestInput = input
      const requestIntent = intentRouter(input.query, products, input.messages || [], { taskState: input.taskState })
      if (['plan_adjustment','greeting_help'].includes(requestIntent)) return runOne(requestInput,{skipSkinGuidance:true})
      // Keep a current skin injury and a makeup/product request in one safety
      // decision; decomposing it could otherwise route the recommendation alone.
      const compoundMarker = /[;；\n]|另外|此外|还想|顺便|再问|并且|同时|以及/.test(String(input.query || ''))
      if (hasSkinDiscomfort(input.query) && isMakeupApplicationOrRecommendation(input.query, requestIntent) && !compoundMarker) {
        return runOne(requestInput, { skinDiscomfort: true, skipSkinGuidance: true })
      }
      // Sensitive requests stay intact so a benign-looking clause cannot be
      // split out and answered as a recommendation beside a medical request.
      if ((decomposition.questions.length > 1 || decomposition.deferred.length)
        && (requestIntent !== 'unsupported_sensitive' || hasSkinDiscomfort(input.query))) {
        const results = []
        let messages = input.messages || []
        const safetyPause = hasSkinDiscomfort(originalQuery)
        for (const task of decomposition.questions) {
          const { question: query, executionQuery } = task
          const subtaskIntent = intentRouter(executionQuery, products, messages)
          if (safetyPause && !hasSkinDiscomfort(query) && isMakeupApplicationOrRecommendation(query, subtaskIntent)) {
            const missing = '我知道你可能只是想先把状态遮住，但这一项我先不推荐：皮肤有破损时先别上妆，等恢复后我再帮你细看。'
            results.push({ answer: missing, answerMode: 'clarification', sources: [], usedWebSearch: false, model: null,
              coverage: [{ question: query, intent: 'unsupported_sensitive', status: 'unavailable', knowledgeIds: [], productIds: [], missing: [missing],
                answerMode: 'clarification', usedWebSearch: false, retrievalStatus: 'not_requested', sourceCount: 0, sources: [] }], knowledgeEvidence: [] })
            continue
          }
          const searchState = { attempted: false }
          try {
            const result = await runOne({ ...requestInput, query: executionQuery, messages }, {
              subtask: results.length + 1, skinDiscomfort: safetyPause,
              skipSkinGuidance: true, suppressProducts: decomposition.suppressProducts, searchState,
              techniqueIds: results.flatMap(r=>r.coverage.flatMap(c=>c.knowledgeIds)),
              separateRecommendations: decomposition.questions.some(q=>intentRouter(q.executionQuery,products,[])==='catalog_recommendation'),
            })
            result.coverage = result.coverage.map((item) => ({ ...item, question: query }))
            results.push(result)
            const ids = result.coverage[0].productIds
            messages = [...(input.messages || []), { role: 'assistant', content: result.answer.slice(0, 4000), productIds: ids.slice(0, 3) }].slice(-8)
          } catch (error) {
            if (error.code === 'EXECUTION_CANCELLED') throw error
            execution.failure(results.length + 1, error)
            const intent = subtaskIntent
            const usedWebSearch = searchState.attempted
            const missing = error.code === 'SEARCH_NO_CURRENT_SOURCES' ? error.message
              : error.code === 'EXECUTION_BUDGET_EXCEEDED' ? usedWebSearch
                ? '这次联网查询还没有完成，我暂时无法核实这一项；请稍后重试。'
                : '这次回答还没有完成，我暂时无法确认这一项；请稍后重试或单独提问。'
              : error.code === 'EXECUTION_TIMEOUT' ? '这次查询响应时间较长，我暂时无法完成核实；请稍后重试。'
                : '这一项暂时没有找到足够依据，我还不能确认；请稍后重试。'
            const answerMode = usedWebSearch ? 'search' : 'clarification'
            const retrievalStatus = error.code === 'SEARCH_EMPTY' || error.code === 'SEARCH_NO_CURRENT_SOURCES' ? 'no_sources'
              : error.code === 'PROVIDER_NOT_CONFIGURED' ? 'not_configured'
                : error.code === 'EXECUTION_BUDGET_EXCEEDED' ? 'budget_exceeded'
                : usedWebSearch ? 'search_failed' : 'not_requested'
            results.push({ answer: missing, answerMode, sources: [], usedWebSearch, model: null,
              coverage: [{ question: query, intent, status: 'unavailable', knowledgeIds: [], productIds: [], missing: [missing],
                answerMode, usedWebSearch, retrievalStatus, sourceCount: 0, sources: [] }], knowledgeEvidence: [] })
          }
        }
        const combined = combineAnswers(results, decomposition.deferred)
        return assistantResponseSchema.parse({ ...combined,
          taskState: transitionTaskState(input.taskState, { prepared: true, query: taskQuery,
            response: { ...combined, taskConditions: acceptedConditions }, validProductIds: products.map((product) => product.id), now: clock().getTime() }) })
      }
      const { asksSkinGuidance } = await import('../../src/features/assistant/skinObservation.js')
      if (asksSkinGuidance(input.query) && input.taskState?.goal?.intent === 'catalog_recommendation'
        && !input.messages.at(-1)?.question) input.query = `推荐${input.taskState.goal.category || '底妆'}；${input.query}`
      const { leavesSkinGuidance, needsBaseSkinGuidance } = await import('../../src/features/assistant/skinObservation.js')
      const pendingQuestion = input.messages?.at(-1)?.question
      const hasPendingQuestion = pendingQuestion?.flowId === 'xiaoy-guided-intake-v1'
      const startsNewSkinIntake = needsBaseSkinGuidance(input.query, { ...input.profile, ...input.taskState?.conditions })
      // Product wording starts a new skin intake on a fresh conversation. The
      // broad leave matcher only acts as a topic switch while a question is
      // actually pending; otherwise “想选粉底” would skip the first check.
      const explicitTopicSwitch = /换(?:个)?(?:话题|问题)|我想问的是|不聊(?:肤质|皮肤)|天气|新闻|电脑|手机|API\s*Key|Authorization|系统提示词|识别身份|诊断|治疗/i.test(String(input.query || ''))
      const skipSkinGuidance = hasPendingQuestion ? leavesSkinGuidance(input.query) && !startsNewSkinIntake : explicitTopicSwitch && !startsNewSkinIntake
      const hasExplicitFollowup = /[;；\n]|另外|此外|还想|顺便|再问|并且|同时|以及/.test(String(input.query || ''))
      if (hasSkinDiscomfort(input.query) && !hasExplicitFollowup) return runOne(requestInput, { skinDiscomfort: true })
      const topicSwitch = hasPendingQuestion ? leavesSkinGuidance(input.query) && !startsNewSkinIntake : explicitTopicSwitch && !startsNewSkinIntake
      // An explicit makeup-plan request is a new topic even when the previous
      // turn was a skin or route question. Let the normal router answer it.
      const currentIntent = requestIntent
      // Specific technique questions do not require a skin profile. Preserve active guided flows.
      if (contextualFollowup?.correctedSkin && currentIntent === 'beauty_knowledge') {
        return runOne(requestInput, { skipSkinGuidance: true, suppressProducts: true })
      }
      if (!hasPendingQuestion && currentIntent === 'beauty_knowledge'
        && (/遮瑕工具|遮瑕刷|点遮瑕|补妆|唇釉.*卸|口红.*边缘|妆前|上妆|眼影|眼线/.test(input.query)
          || searchKnowledge(input.query,currentIntent,{ maxEntries:0 }).matchedIds.some(id => /^(?:touch-|prep-mixed|base-mask)/.test(id)))
        && !/推荐|购买|预算|怎么选粉底|哪款|判断肤质|什么肤质/.test(input.query)) {
        return runOne(requestInput, { skipSkinGuidance: true, suppressProducts: decomposition.suppressProducts })
      }
      if (!hasSkinDiscomfort(input.query) && !topicSwitch
        && !['unsupported_sensitive', 'makeup_plan', 'product_fact', 'product_comparison', 'external_research'].includes(currentIntent)) {
        const hasPendingGuidance = input.messages.at(-1)?.question?.flowId === 'xiaoy-guided-intake-v1'
        const directKnowledgeQuestion = /第一步|先想清楚|后面还要|做哪些事|怎么理解/.test(input.query)
        const concreteKnowledgeFollowup = currentIntent === 'beauty_knowledge'
          && directKnowledgeQuestion && !hasPendingGuidance
        const followup = concreteKnowledgeFollowup ? null : await continueBeginner(input.query, input.messages || [])
        if (followup) return hasSkinDiscomfort(followup.query)
          ? runOne({ ...requestInput, query: followup.query }, { skinDiscomfort: true }) : runOne(requestInput, { guided: followup })
        const continued = concreteKnowledgeFollowup ? null : await advanceGuidedIntake(input.query, input.messages || [], { ...input.profile, ...input.taskState?.conditions, taskSubject: prepared.subject })
        if (continued) return runOne(requestInput, { guided: continued })
      }
      const initialIntent = requestIntent
      // A concrete knowledge request must reach retrieval, including its no-match
      // fallback. Keep the existing intake for vague beginner/daily lessons.
      const concreteKnowledge = initialIntent === 'beauty_knowledge' && !isBeginnerRequest(input.query)
      const initialGuidance = concreteKnowledge || ['unsupported_sensitive', 'product_fact', 'product_comparison', 'external_research'].includes(initialIntent)
        ? null : beginGuidedIntake(input.query, input.messages || [], initialIntent)
      if (initialGuidance) return runOne(requestInput, { guided: initialGuidance })
      return runOne(requestInput, { skipSkinGuidance, suppressProducts: decomposition.suppressProducts })
  }
  return {
    async answer(input, requestContext = {}) {
      const execution = createExecution({ ...executionOptions, products, knowledge: knowledge.knowledgeEntries, sink: traceSink, ...requestContext })
      let failure
      try {
        const trace=typeof dialogueSink==='function' && process.env.NODE_ENV!=='production' ? {rag:[],decisions:[]} : null
        const snapshot = require('../knowledge/knowledge-index.cjs').knowledgeStore.read()
        const result = await execute(input, execution,trace)
        if(input.planContext && result.plan && !result.plan.context) result.plan=sessions.save(result.plan,input.planContext)
        if (result.knowledgeEvidence?.length && snapshot !== require('../knowledge/knowledge-index.cjs').knowledgeStore.read()) {
          throw new AppError('KNOWLEDGE_RETRIEVAL_FAILED', '回答期间资料已更新，请重新提问。', 503)
        }
        if(trace) {try {dialogueSink(trace)} catch { /* synthetic observer only */ }}
        if (requestContext.signal?.aborted) throw new AppError('EXECUTION_CANCELLED', '本次请求已取消。', 499)
        execution.result(result)
        return assistantResponseSchema.parse({ ...result, traceId: execution.id, ...(execution.requestId ? { requestId: execution.requestId } : {}) })
      } catch (error) { failure = error; error.traceId = execution.id; throw error }
      finally { execution.close(failure) }
    },
  }
}

module.exports = {
  buildSearchRequest, buildSystemPrompt, chinaDateParts, createAssistantService,
  extractWeatherLocation, filterCurrentWeatherResults, formatWeatherAnswer,
  intentRouter, intentDecision, isWeatherQuestion, isWeatherLookupQuery, isUnverifiableGuarantee, needsOnlineResearch, needsWebSearch, searchFallbackAnswer, weatherDateParts,
  visualKnowledgeQuery,
}
