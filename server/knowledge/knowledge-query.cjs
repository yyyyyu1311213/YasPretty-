const { normalizeKnowledgeText, excludedContexts } = require('./knowledge-topics.cjs')
const { vocabulary } = require('./entries/index.cjs')
const { BROW_TOPIC } = require('./brow-topic.cjs')

// These are retrieval subjects, deliberately separate from intent and product filters.
const subjects = Object.freeze({
  brows: BROW_TOPIC,
  base: /粉底|底妆|气垫|卡粉|斑驳|浮粉|搓泥|起皮|皮屑|胡子|胡须|胡茬/,
  shade: /色号|试色|冷暖|明度|肤色匹配/,
  concealer: /遮瑕|痘印/,
  contour: /修容|鼻影|高光|颧骨|阴影|轮廓|五官立体|面部明暗/,
  eyes: /眼线|眼影|睫毛/,
  liner: /眼线|眼尾/,
  shadow: /眼影|眼妆|眼窝|过渡色/,
  lashes: /睫毛/,
  touch: /补妆|补色|鼻侧|粉边/,
  prep: /妆前|保湿|防晒/,
  setting: /定妆|粉饼/,
  removal: /卸妆|卸掉/,
  eyeShape: /眼型|杏仁眼|偏圆眼型|细长眼型|上扬眼型/,
  eyeSpacing: /(?:眼睛|双眼|两眼).{0,8}(?:远|近)|眼距|内眼角间距|偏窄眼距|偏宽眼距/,
  noseWidth: /鼻翼|鼻翼宽度|鼻翼宽窄/,
  lips: /唇|口红/,
  cheeks: /腮红/,
  faceShape: /脸型|圆脸|方脸|椭圆脸|长脸|偏长脸/,
  tools: /刷具|化妆刷|海绵|粉底刷|工具/,
  skin: /肤质|油皮|干皮|两颊|皮肤|混油|混干|出油|全脸.*起皮/,
})
const entrySubjects = Object.freeze({
  'mens-natural-routine': ['base', 'brows', 'contour'], 'mens-natural-base': ['base'],
  'mens-natural-brows': ['brows'], 'mens-subtle-contour': ['contour'],
  'makeup-step-progression': ['brows', 'eyes', 'eyeShape'],
  'mens-skin-variation': ['skin'], 'shaving-and-makeup': ['base'], 'makeup-hygiene': ['tools'],
  'foundation-application-basics': ['base'], 'foundation-shade-and-undertone': ['base', 'shade'],
  'concealer-and-foundation-order': ['concealer'], 'brush-and-tool-selection': ['tools'],
  'oily-skin-base-and-setting': ['base', 'skin'], 'patchy-base-adjustment': ['base'],
  'foundation-and-cushion': ['base'], 'eyebrow-eye-face-perception': ['brows'],
  'eyebrow-social-impression-boundary': ['brows'], 'contour-contrast-visual-perception': ['contour'],
  'self-reported-skin-type': ['skin'], 'acne-prone-makeup-and-referral': ['concealer', 'skin'],
  'face-eye-shape-makeup': ['eyeShape'], 'face-eye-spacing-makeup': ['eyeSpacing'],
  'face-brow-shape-makeup': ['brows'], 'face-nose-width-makeup': ['noseWidth', 'contour'],
  'face-lip-shape-makeup': ['lips'], 'face-shape-makeup-layout': ['faceShape', 'contour', 'cheeks'],
})
function subjectsIn(text) {
  const normalized = normalizeKnowledgeText(text)
  return Object.entries(subjects).filter(([, pattern]) => pattern.test(normalized)).map(([id]) => id)
}
function isDiscussionExclusion(text) {
  return /(?:不要|别|不想|不用|不必|不需要|先不)(?:再)?(?:讲|说|聊|介绍|讨论|解释)|(?:先)?别说了|不讨论|不说|不讲/.test(text)
}
function isOperationExclusion(text) {
  return /(?:不想|不要|不愿|不接受|不需要|不)(?:再)?(?:画|涂|用|化|买)|跳过|省略/.test(text)
}
function purposeOf(text) {
  if (/研究|证据|实验|科学|原理|为什么|原因|影响|都一样|都相同|改变.*(?:骨骼|真实|轮廓)|观感|显凶|气质|人格|比例|可靠吗/.test(text)) return 'explanation'
  if (isOperationExclusion(text)) return 'omission'
  return 'technique'
}

function analyzeKnowledgeQuery(query, { taskState } = {}) {
  const original = String(query || '').trim()
  // Split only within this bounded request. Never turn the chat transcript into keywords.
  const clauses = original.replace(/(?:但是|但|不过)(?=我|想|只|还是|为什么|怎么)/g, '，')
    .replace(/(?=只问|只想(?:问|知道|学)|我只想)/g, '，')
    .split(/[，,；;。！？!?\n]+/).flatMap((clause) => isDiscussionExclusion(clause) || isOperationExclusion(clause)
      || /(?:眼影|腮红|唇色|口红).*(?:眼影|腮红|唇色|口红).*(?:同色系|搭配|配色|协调)/.test(clause)
      || /(?:有色保湿|有色面霜|润色面霜|气垫).{0,4}粉底|粉底液?.{0,4}(?:气垫|有色面霜|有色保湿)/.test(clause)
      || /遮瑕.{0,6}(?:底妆|粉底).{0,6}(?:顺序|先后)|(?:底妆|粉底).{0,6}遮瑕.{0,6}(?:顺序|先后)/.test(clause)
      ? [clause] // Keep the scope of “不要讲眉毛和修容” intact.
      : clause.replace(/(?:以及|还有|另外|同时|并且|和)(?=(?:怎么|如何|为什么|眉毛|修容|色号|粉底|底妆|眼线|眼影|化妆刷|口红|唇妆|腮红))/g, '；').split('；'))
    .map((text) => text.trim()).filter(Boolean)
  const excludedSubjects = new Set(), rejectedOperations = new Set(), questions = []
  let recentSubjectText = ''
  for (const text of clauses) {
    const topics = subjectsIn(text)
    if (topics.length) recentSubjectText = text
    if (/(?:步骤|方案).*(?:去掉|删掉|取消)|(?:去掉|删掉|取消).*(?:步骤|眼影|眼线)/.test(text)) {
      topics.forEach(id => rejectedOperations.add(id))
      continue
    }
    if (isDiscussionExclusion(text)) { topics.forEach((id) => excludedSubjects.add(id)); continue }
    if (rejectedOperations.has('liner') && /眼妆|替代/.test(text) && !isOperationExclusion(text)) {
      questions.push({ text, matchText: '无眼线眼妆 ' + text, subjects: ['shadow'], purpose: 'technique' })
      continue
    }
    if (/不(?:想|愿|需要)?画眼线/.test(text) && /怎么画眼影|只画眼影|替代|还能画什么|(?:还能|怎么|如何|想化|想画).*眼妆/.test(text)) {
      rejectedOperations.add('liner')
      questions.push({ text, matchText: '无眼线眼妆 ' + text, subjects: ['shadow'], purpose: 'technique' })
      continue
    }
    if (isOperationExclusion(text)) {
      topics.filter(id => id !== 'eyes').forEach((id) => rejectedOperations.add(id))
      if (!/吗|呢|是否|能否|可不可以|能不能|为什么|原因/.test(text)) continue
    }
    // A later explicit WHY may discuss an operation the user does not want to perform.
    const inherited = !topics.length && /为什么|原因|怎么会/.test(text) && recentSubjectText
      ? subjectsIn(recentSubjectText) : []
    const unknownBond = /嫁接|粘牢|粘住|卸不掉|撕不下|(?:不清|不知|未知|不明).*胶|胶.*(?:不清|不知|未知|不明|什么)/.test(original)
    const contextText = unknownBond && /假睫毛|睫毛胶/.test(text) ? '不明胶 ' + text : inherited.length ? `${recentSubjectText}；${text}` : text
    questions.push({ text, matchText: /不会画眼线.*眼妆/.test(text) ? '无眼线眼妆 ' + text : contextText, subjects: topics.length ? topics : inherited, purpose: purposeOf(text) })
  }
  // Descriptive continuation of the same question stays one retrieval unit.
  const merged = []
  for (const question of questions) {
    const previous = merged.at(-1)
    const descriptive = !/怎么|如何|为什么|什么|是否|能否|吗|呢|只问|想知道|教程|步骤/.test(question.text)
    const elliptical = !question.subjects.length
      && /^(?:那|这样|这种情况|化妆时)?(?:怎么|如何|能不能|能|可以|可不可以)(?:处理|弄|办|调整|补齐|修饰|补救|改善|解决)(?:好|一下|自然|吗|呢)?$/.test(question.text)
    if (previous && (elliptical || /^(?:能|该|应该|要|可以)?(?:怎么|如何)(?:处理|改善|补救|修饰|练|化妆|化|画|填|修复|收边|解决)/.test(question.text) && !question.subjects.length || descriptive && (!question.subjects.length || !previous.subjects.length
      || question.subjects.some((topic) => previous.subjects.includes(topic))))) {
      merged.at(-1).text += `，${question.text}`
      merged.at(-1).matchText += `，${question.matchText}`
      merged.at(-1).subjects = [...new Set([...previous.subjects, ...question.subjects])]
    } else merged.push(question)
  }
  let contextUsed = false
  const state = taskState
  const canUseContext = state?.schemaVersion === 1 && state.status === 'active'
    && ['beauty_knowledge', 'catalog_recommendation', 'product_fact'].includes(state.goal?.intent)
    && !/换(?:个)?(?:任务|话题|问题)|现在问|先不聊|不聊这个/.test(original)
    && !subjectsIn(original).length
    && /^(?:那|这个|它|这种|刚才那个)?(?:应该)?(?:怎么|如何)(?:涂|上|用|画)|^(?:那|这个|它|这种).*(?:怎么|如何)/.test(original)
  const category = state?.conditions?.category || state?.goal?.category
  if (canUseContext && typeof category === 'string' && subjectsIn(category).length) {
    for (const question of merged) {
      question.matchText = `${category}：${question.matchText}`
      question.subjects = subjectsIn(category)
    }
    contextUsed = true
  }
  return { original, questions: merged, excludedSubjects: [...excludedSubjects], rejectedOperations: [...rejectedOperations], contextUsed }
}

function permitsEntry(entry, question, analysis) {
  if (/油画|墙面|装修|蛋糕/.test(question.matchText)) return false
  const unit = vocabulary.get(entry.id)
  if (entry.id === 'prep-mixed' && !/混油|混干|混合|额头|两颊|鼻子|t区|妆前|出油/.test(question.matchText)) return false
  if (entry.id === 'base-sponge' && /没有美妆蛋|没有海绵|不用海绵|不用美妆蛋/.test(question.matchText)) return false
  if (unit && (excludedContexts[entry.id]?.test(question.matchText) || /生发|植眉|纹眉/.test(question.matchText))) return false
  if (analysis.rejectedOperations.includes('liner') && entry.techniques.some(s => /眼线/.test(s))
    && entry.id !== 'shadow-single' && entry.retrievalRole !== 'research') return false
  const topics = unit?.subjects ?? entrySubjects[entry.id] ?? []
  if (topics.some((topic) => analysis.excludedSubjects.includes(topic))) return false
  const research = entry.retrievalRole === 'research' || entry.version === 'knowledge.research.v1'
  if (topics.some((topic) => analysis.rejectedOperations.includes(topic)) && !research) return false
  if (question.purpose === 'omission') return false
  if (research && question.purpose !== 'explanation'
    && !/研究|资料|区别|都是|护理|厚|自拍|镜头|黄金比例|三庭五眼|脸型|眉眼/.test(question.matchText)) return false
  if (entry.id === 'oily-skin-base-and-setting' && /(?:不是|并非|不属于)油皮|我是干皮/.test(question.matchText)) return false
  if (entry.id === 'mens-natural-brows' && /生发|脱发|治疗|什么病|药|长出来|长回来|植眉|纹眉/.test(analysis.original)) return false
  if (entry.id === 'face-eye-spacing-makeup' && /眉眼距离|眉眼间距/.test(question.direct)) return false
  if (entry.id === 'face-nose-width-makeup' && /积粉|卡粉|粉边|粉线|补妆|脱妆|掉妆/.test(question.matchText)) return false
  if (entry.id === 'mens-subtle-contour' && question.subjects.includes('noseWidth')) return false
  // An explicit different subject cannot be supplied by coincidental short-character overlap.
  if (!unit && topics.length && question.subjects.length && !topics.some((topic) => question.subjects.includes(topic))) return false
  return true
}
module.exports = { analyzeKnowledgeQuery, permitsEntry, subjectsIn, isDiscussionExclusion }
