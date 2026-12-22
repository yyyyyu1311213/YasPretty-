const { permitsEntry } = require('../knowledge-query.cjs')
const { matchingAliases } = require('../knowledge-aliases.cjs')
const { topicsForIntent, matchesQuestion, normalizeKnowledgeText } = require('../knowledge-topics.cjs')
const { vocabulary } = require('../entries/index.cjs')

const features = /细长上扬眼型|偏圆眼型|杏仁眼|细长眼型|偏宽眼距|偏窄眼距|平直眉|弯眉|上扬眉|鼻翼偏宽|鼻翼偏窄|上唇相对饱满|下唇相对饱满|上下唇比例接近|椭圆脸|圆脸|方脸|偏长脸/g
function featureLabels(text) {
  return [...new Set(text.replace(/平眉/g,'平直眉').replace(/挑眉/g,'上扬眉').replace(/(?<!偏)圆眼(?!型)/g,'偏圆眼型')
    .replace(/(?<!细长)上扬眼型/g,'细长上扬眼型').replace(/(?<!偏)长脸/g,'偏长脸')
    .replace(/(?<!偏)(宽|窄)眼距/g,'偏$1眼距').replace(/([上下])唇厚/g,'$1唇相对饱满').match(features) || [])]
}
const saturate = (value, scale) => value / (value + scale)
const sort = (a,b) => b.score-a.score || b.entry.priority-a.entry.priority || a.entry.id.localeCompare(b.entry.id,'en')
function rankQuestion(index, analysis, question, { mode = 'F', trace } = {}) {
  if (question.blocked || !question.matchText.trim()) {
    trace?.filtered.push({ question: question.id, reason: 'blocked' })
    return []
  }
  const hits = index.lookup(question)
  const { matchText: text, direct } = question
  const labels = featureLabels(text)
  const normalized = normalizeKnowledgeText(text)
  const research = /研究|证据|实验|科学|原理|改变.*(?:骨骼|真实|轮廓)|都一样|都相同/.test(text)
  const how = /怎么|如何|教程|步骤|整理|入门|怎样|教我|想学|怎么办|修复|补救|画法|晕染|上妆|怎么做/.test(text)
  const results = []
  const useChunks = mode !== 'C', rerank = !['C','D'].includes(mode)
  const topics = topicsForIntent(analysis.intent)
  for (const doc of index.documents) {
    const { entry, methods, title, keywords } = doc
    const id = entry.id, meta = hits.get(id)
    const unit = vocabulary.get(id)
    const alias = matchingAliases(id,text)
    const grouped = matchesQuestion(id,direct)
    const expanded = question.expansions.length > 0 && matchesQuestion(id,text)
    const exactTitle = text.includes(title)
    const exact = keywords.filter(k => k.length >= 4 && (text.includes(k) || !unit && normalized.includes(normalizeKnowledgeText(k))))
    const bodies = methods.map(chunk => ({ chunk, hit: useChunks && hits.get(chunk.id) }))
    const body = Math.max(0,...bodies.map(c => c.hit?.value || 0))
    if (!meta && !body && !grouped && !expanded && !alias.length && !exact.length && !exactTitle) continue
    if (trace) trace.raw.push({ question: question.id, documentId: id, grouped, expanded, exact, exactTitle,
      aliases: alias.map(r=>r.id), metadata: meta?.value || 0, fields: [...(meta?.fields || [])],
      body: bodies.filter(c=>c.hit).map(c=>({ id:c.chunk.id, score:c.hit.value })) })
    const reject = reason => { if (trace) trace.filtered.push({ question: question.id, documentId: id, reason,
      fields: [...(meta?.fields || [])], body, bm25: meta?.value || 0 }) }
    if (!permitsEntry(entry,question,analysis) || question.unsafe && !entry.topics.includes('skin_safety')
      || analysis.excludedConditions.some(s => title.includes(s) && !direct.includes(s))
      || !methods.length) { reject('scope'); continue }
    const parents = meta?.value || 0
    const methodMatch = bodies.some(({hit}) => hit && [...hit.terms].some(t => t.length >= 3 || meta?.terms.has(t)))
    const strong = grouped || expanded || alias.length || exactTitle || exact.length && !unit
    // Independent path: require corroboration across fields or a distinctive body phrase.
    const phrase = bodies.some(({hit}) => hit && hit.terms.size >= 3 && [...hit.terms].some(t=>t.length >= 3))
    const genericCategory = /^(?:粉底液?|底液|底妆|遮瑕|气垫|眼影|口红|眉毛|眼线|睫毛膏)$/
    const subject = unit?.subjects.some(t => question.subjects.includes(t))
    const eligible = how && !research && !/(?:如何|怎么样|好不好)$/.test(text) && !/怎么选|如何选/.test(text) && (subject || !unit && question.subjects.length)
    const lexical = eligible && (useChunks ? (parents >= index.config.threshold && body >= index.config.bodyFloor && methodMatch && meta.terms.size >= 2
        || phrase && body >= index.config.threshold && parents > 0)
      && bodies.some(({hit})=>hit && [...hit.terms].some(t=>!genericCategory.test(t)))
      : parents >= index.config.threshold && meta.fields.has('title') && meta.fields.has('terms') && meta.terms.size >= 2)
    if (!strong && !lexical) { reject('weak'); continue }
    const targeted = entry.id.startsWith('face-') && methods.some(c=>labels.some(label=>c.content.startsWith(label)))
    const scoped = id === 'makeup-hygiene' && /刷|清洗|工具/.test(direct) && !/痘|标签/.test(direct)
      ? bodies.filter(({chunk})=>/刷|工具/.test(chunk.content)) : bodies
    const allowed = scoped.filter(({chunk}) => !targeted || labels.some(label=>chunk.content.startsWith(label))
      && (!/分步练习/.test(chunk.content) || analysis.detailed || /详细|步骤|教程|展开|继续/.test(text))
      && (!/^弯眉(?:日常|更有风格)/.test(chunk.content) || /日常|风格|两种|不同|鲜明/.test(text)))
    if (!allowed.length) { reject('incompatible_feature'); continue }
    const reasons = [], channels = parents || body ? ['bm25'] : []
    if (grouped) channels.push('terminology')
    if (alias.length) channels.push('alias')
    if (expanded && !grouped) channels.push('expansion')
    if (exact.length || exactTitle) channels.push('exact')
    if (meta?.terms.size) channels.push('ngram')
    function bonus(reason, value) { if (value) reasons.push({ reason, value }); return value }
    const parentScore = bonus('metadata',Math.round(index.config.parentGain*saturate(parents,index.config.parentScale)))
      + bonus('exact',exactTitle ? 35 : Math.min(12,exact.length*6))
      + bonus('alias',alias.length ? 22 : 0)
      + bonus('intent',entry.topics.some(t => topics.includes(t)) ? 2 : 0)
      + bonus('terms',grouped ? 30 : expanded ? 23 : 0)
    const role = entry.retrievalRole === 'research' || entry.version === 'knowledge.research.v1'
    const adjustment = !rerank ? 0 : bonus('audience',/男生/.test(normalized) && keywords.some(k=>k.includes('男生')) ? 16 : 0)
      + bonus('hygiene',/多久|频率/.test(text) && /卫生/.test(entry.title) ? 12 : 0)
      + bonus('troubleshooting',methods.some(c=>c.chunkType === 'troubleshooting') && /卡粉|起皮|皮屑/.test(text) ? 16 : 0)
      + bonus('feature',targeted ? 52 : 0)
      + bonus('purpose',role && research ? 32 : role && how ? -18 : how && entry.retrievalRole === 'tutorial' ? 8 : 0)
      + bonus('tool',/点遮|工具|刷具/.test(text) && /刷的选择/.test(title) ? 20 : 0)
      + bonus('specific',unit && (grouped || expanded) ? 8 : 0)
      + bonus('repair',entry.topics.includes('带妆调整') && /补救|修复|掉妆|补妆|脱妆|积粉|卡粉|斑驳|出油/.test(text) ? 14 : 0)
      + bonus('scope', /眼影/.test(text) && !/腮红|唇/.test(text) && /眼影/.test(entry.title) ? 6 : 0)
      + bonus('material',/粉饼|粉状底妆/.test(text) && /粉状底妆/.test(entry.title) ? 10 : 0)
      + bonus('routine',/上妆|全妆|化妆/.test(text) && !/妆前|防晒|保湿/.test(text) && /完整上妆/.test(entry.title) ? 18 : 0)
      + bonus('sequence',/顺序|先后|先.*后/.test(text) && /顺序|先后/.test(title) ? 12 : 0)
      + bonus('research_scope',research && !role ? -8 : 0)
    const scored = allowed.map(({chunk,hit}) => {
      const overlap = hit?.value || 0
      const feature = targeted && labels.some(l => chunk.content.startsWith(l))
      const gain = Math.round(index.config.bodyGain*saturate(overlap,index.config.bodyScale))
      return { chunk, hit, feature, overlap, score: parentScore + adjustment + gain }
    }).sort((a,b)=>b.score-a.score || a.chunk.sequence-b.chunk.sequence)
    // A grouped action can point to an editorial procedure even when it uses
    // different words. Never count every sibling as a direct hit on that basis.
    const directHits = scored.filter(s => s.feature || s.overlap >= index.config.bodyFloor)
    const procedure = mode === 'C' || ((grouped || expanded || alias.length || exact.length && methods.length === 1) && !exactTitle)
    if (!directHits.length && procedure) {
      // A controlled term group addresses the opening action of the procedure.
      directHits.push(scored[0])
      channels.push('procedure')
    }
    if (!directHits.length) { reject('no_method'); continue }
    const score = directHits[0].score
    const row = { ...doc, score, strong, targeted, metadata: parents, terms: [...(meta?.terms || []), ...exact, ...alias.map(a=>a.id)], fields: [...(meta?.fields || [])], directHits, question, channels, reasons, parentScore }
    results.push(row)
  }
  results.sort(sort)
  if (!results.length) return []
  const best = results[0]
  const kept = results.filter((r,i) => {
    const keep = !i || i <= index.config.maxSupplement && r.strong && !best.targeted
      && (r.score >= best.score*index.config.supplementRatio || !vocabulary.has(r.entry.id) && r.score >= 25)
    if (!keep && trace) trace.filtered.push({ question: question.id, documentId: r.entry.id, reason:'redundant', score:r.score })
    return keep
  })
  if (trace) trace.orders.push({ question: question.id,
    before: [...results].sort((a,b)=>b.parentScore-a.parentScore).map(r=>r.entry.id), after: kept.map(r=>r.entry.id) })
  return kept
}
module.exports = { rankQuestion, featureLabels, sort }
