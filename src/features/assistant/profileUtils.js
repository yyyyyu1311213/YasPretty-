// Pure text parsing shared with the server. Self reports and request conditions stay separate.
import { assessSkin, readSkinObservation, observationFromChoice, skinConditions } from './skinObservation.js'
const SKIN = /混油皮|混干皮|敏感肌|大油皮|大干皮|油皮|干皮/
const FINISH = /自然光泽|奶油肌|柔雾|哑光|雾面|水光|亮泽/
const CATEGORY = /粉底液|粉底|气垫|遮瑕|散粉|素颜霜|隔离|有色面霜|眉妆|眉笔|眉粉|眉胶|眼影|眼线|睫毛膏|腮红|唇妆|修容粉|修容膏|修容/
const CATEGORY_TOKEN = /底妆|粉底液|粉底|气垫|遮瑕|散粉|素颜霜|隔离|有色面霜|眉妆|眉笔|眉粉|眉胶|眼影|眼线|睫毛膏|腮红|唇妆|口红|唇膏|唇釉|修容粉|修容膏|修容/g
const BASE_CATEGORIES = ['粉底液', '气垫', '遮瑕', '散粉', '素颜霜', '隔离', '有色面霜']
const SCENE = /长时间带妆|面试|通勤|约会|拍照|夏季|秋冬|答辩/
const desire = /^(?:我)?(?:想要|想找|喜欢|偏好|需要|想买|要买|要用|希望|用于)/
const otherSubject = /朋友|妈妈|姐姐|妹妹|同事|别人|她|他|这款|这瓶|这个|该款|产品|商品/

// A monetary ceiling is not a specification, a quoted selling price or a lower bound.
export function extractSpendingLimit(text) {
  // Normalize spoken amounts only next to an explicit money/budget boundary.
  text = String(text).replace(/([一二两三四五六七八九])百(?:零([一二三四五六七八九])|([一二三四五六七八九])(?:十([一二三四五六七八九])?)?)?(?=(?:元|块钱|块)?(?:以内|以下|内|左右|上下))/g,
    (_, digit, units, tens, ones) => {
      const value = n => '零一二三四五六七八九'.indexOf(n || '零')
      return String(value(digit === '两' ? '二' : digit) * 100 + value(tens) * 10 + value(units || ones))
    })
  text = text.replace(/预算(?:都是|还是刚刚的|还是刚才的|仍是)/g,'预算').replace(/([一二两三四五六七八九])百(?=元|块|$|[，。])/g, (_,n) => String(('零一二三四五六七八九'.indexOf(n==='两'?'二':n))*100))
    .replace(/不要超过/g,'不超过').replace(/(?:预算)?(?:降低到|降到|压到|减到|换成(?=\d+元))/g,'预算')
  if (/售价|价格|定价|标价|原价|参考价/.test(text)) return undefined
  const amount = '(\\d{1,5}(?:\\.\\d{1,2})?)'
  const range = `(?:\\s*(?:-|到|至|~|～)\\s*[¥￥]?\\s*${amount})?`
  const units = '(?![\\d.]|\\s*(?:-|到|至|~|～|g|ml|h|克|毫升|小时|天|年|号|岁|分钟))'
  const explicit = new RegExp(`(?:预算\\s*(?:是|为|在|约|大约|大概|不超过|最多|控制在|改为|改成|调整为|换成|给到|提高到|提到|上调到|调到|升到)?|不超过|最多|上限|控制在)\\s*[¥￥]?\\s*${amount}${range}${units}`, 'i')
  const bounded = new RegExp(`(?<![\\da-z.])${amount}\\s*(?:元|块钱|块)?\\s*(?:以内|以下|内|左右|上下)`, 'i')
  const match = text.match(explicit) || text.match(bounded)
  return match ? Number(match[2] || match[1]) : undefined
}

function dailySkinCondition(text) {
  const observation = readSkinObservation(text)
  if (observation.explicit) return null // Explicit self-reports use the profile label; daily observations stay request-only.
  const assessment = assessSkin(observation)
  return assessment.values.length ? assessment : null
}

export function skinRequestFromChoice(value) {
  return /^(skin-|cheek-)/.test(value) ? skinConditions(assessSkin(observationFromChoice(value), /unknown/.test(value))) : null
}

function canonicalCategory(value) {
  if (value === '底妆' || value === '粉底') return '粉底液'
  if (['眉笔', '眉粉', '眉胶'].includes(value)) return '眉妆'
  if (['口红', '唇膏', '唇釉'].includes(value)) return '唇妆'
  if (['修容粉', '修容膏'].includes(value)) return '修容'
  return value
}

function extractCategoryOptions(text) {
  const values = [...String(text || '').matchAll(CATEGORY_TOKEN)].map(([value]) => value)
  const expanded = values.flatMap((value) => value === '底妆' ? BASE_CATEGORIES : [canonicalCategory(value)])
  return [...new Set(expanded)]
}

// Ephemeral request conditions may describe someone else. Never persist this result as a profile.
export function extractRequestConditions(text, current = {}) {
  const conditions = { ...current }
  text = text.replace(/(?:不是|不要|排除)(?:粉底液?|气垫|散粉|遮瑕|混干皮|混油皮|油皮|干皮)(?=[，,。]|$)/g,'')
  const categories = extractCategoryOptions(text)
  if (categories.length) {
    conditions.categories = categories
    // Keep the legacy singular field for task labels and older consumers.
    conditions.category = categories[0]
  }
  const skin = text.match(/(?:适合|给(?:我)?|为|推荐(?:一款|一个)?|(?:朋友|她|他)(?:是|的肤质是))\s*(混油皮|混干皮|敏感肌|油皮|干皮)/)?.[1]
  if (skin) conditions.skin = skin
  const dailySkin = dailySkinCondition(text)
  const explicitSkin = readSkinObservation(text).explicit
  if (explicitSkin) {
    conditions.skin = explicitSkin
    delete conditions.skinValues
    delete conditions.skinLabel
    delete conditions.skinSkipped
  } else if (dailySkin) {
    delete conditions.skin
    conditions.skinValues = dailySkin.values
    conditions.skinLabel = dailySkin.label
    delete conditions.skinSkipped
  } else if (/肤质|皮肤类型/.test(text) && /不清楚|不知道|不确定|说不清/.test(text)) {
    delete conditions.skin
    if (!current.skinValues?.length) {
      delete conditions.skinValues
      delete conditions.skinLabel
    }
  }
  const budget = extractSpendingLimit(text)
  if (budget !== undefined) conditions.budget = budget
  const finish = text.match(FINISH)?.[0]
  if (finish && !/不(?:要|喜欢|想要)?(?:哑光|柔雾|雾面|水光|亮泽)/.test(text)) conditions.finish = ({ 雾面: '柔雾', 水光: '自然光泽', 亮泽: '自然光泽' })[finish] || finish
  const scene = text.match(SCENE)?.[0]
  if (scene) conditions.scene = scene
  return conditions
}


export function extractProfile(text, current = {}) {
  const next = { ...current }
  // Quoted statements and questions do not constitute a self-report.
  const unquoted = String(text).replace(/[“「『"].*?[”」』"]/g, '')
  let otherContext = false
  let uncertainContext = false
  let correction = false
  const requestOnly = /^(?:请|帮我|给我)?推荐/.test(unquoted.trim())
  for (const part of unquoted.match(/[^，,。；;！!？?]+[？?]?/g) || []) {
    const clause = part.trim()
    const explicitSelf = /^(?:而|但是|但)?我(?!朋友|妈妈|姐姐|妹妹|同事)/.test(clause)
    if (explicitSelf) otherContext = false
    if (/^(?:而|但是|但)?我(?:是|的|肤质|属于|偏)/.test(clause)) uncertainContext = false
    if (otherSubject.test(clause)) otherContext = true
    if (/假如|如果|假设/.test(clause)) uncertainContext = true
    if (otherContext || uncertainContext) continue
    if (/我说错|说错了/.test(clause)) { correction = true; continue }
    if (/^我不是.*(?:皮|肌)/.test(clause)) { correction = true; continue }
    if (!clause || /[？?]|吗|是否|是不是|还是|可能|好像|大概是|也许|不确定|应该是|假如|如果|假设/.test(clause)) continue
    const skin = readSkinObservation(clause).explicit || clause.match(SKIN)?.[0]
    if (skin && (/^(?:而|但是|但)?我(?:是|属于|偏|肤质|的肤质|皮肤|的皮肤|肌肤|的肌肤)/.test(clause)
      || /^(?:肤质|皮肤|肌肤)(?:是|为|改为|偏)/.test(clause)
      || /^(?:改为|更正为)/.test(clause)
      || clause === skin || correction && /^是/.test(clause))
      && !/不是|不属于|不确定/.test(clause)) next.skin = skin.replace(/^大/, '')
    correction = false
    const personal = desire.test(clause) && !/不|排除|避免/.test(clause)
    if (personal) {
      const finish = clause.match(FINISH)?.[0]
      if (finish) next.finish = ({ 雾面: '柔雾', 水光: '自然光泽', 亮泽: '自然光泽' })[finish] || finish
      const category = clause.match(CATEGORY)?.[0]
      if (category) next.category = category === '粉底' ? '粉底液'
        : ['眉笔', '眉粉', '眉胶'].includes(category) ? '眉妆'
          : ['修容粉', '修容膏'].includes(category) ? '修容' : category
      const scene = clause.match(SCENE)?.[0]
      if (scene) next.scene = scene
      if (/高遮瑕|遮瑕强/.test(clause)) next.coverage = '高'
      if (/轻薄|低遮瑕/.test(clause)) next.coverage = '低'
    }
    if (/^(?:我是|我的肤色(?:是|为)|我的色调(?:是|为)|色调改为)/.test(clause)) {
      if (/冷白|冷调/.test(clause)) next.tone = '冷调'
      if (/黄皮|暖调/.test(clause)) next.tone = '暖调'
      if (/中性调/.test(clause)) next.tone = '中性调'
    }
    const budgetStatement = /^(?:(?:我(?:的)?)?预算|不超过|最多|上限|[¥￥]?\s*\d|(?:我)?(?:想要|想找|想买|要买))/.test(clause)
    const budget = budgetStatement && (!requestOnly || /^(?:我的|我)预算/.test(clause)) ? extractSpendingLimit(clause) : undefined
    if (budget !== undefined) next.budget = budget
  }
  return next
}
