const { vocabulary } = require('../../knowledge/entries/index.cjs')
const { z } = require('zod')
const { searchKnowledge, knowledgeSources, knowledgeEvidence, localKnowledgeAnswer, formatKnowledgeContext, entryContext, isCurrentEntry } = require('../../knowledge/beauty-knowledge.cjs')
const { guidedBeautyPrompt, humanVoicePrompt } = require('./guided-beauty-prompt.cjs')

const organizationSchema = z.object({ sections: z.array(z.object({
  id: z.string(), techniques: z.array(z.string()).min(1).max(8),
}).strict()).min(1).max(8) }).strict()

const faceFeatureEntries = new Set([
  'face-eye-shape-makeup', 'face-eye-spacing-makeup', 'face-brow-shape-makeup',
  'face-nose-width-makeup', 'face-lip-shape-makeup', 'face-shape-makeup-layout',
])

function focusFaceTechniques(query, entry) {
  const terms = {
    'face-eye-shape-makeup': [/杏仁眼/, /偏圆眼型|圆眼/, /细长上扬眼型|上扬眼型/, /细长眼型/],
    'face-eye-spacing-makeup': [/偏窄眼距|窄眼距/, /偏宽眼距|宽眼距/],
    'face-brow-shape-makeup': [/平直眉|平眉/, /弯眉/, /上扬眉|挑眉/],
    'face-nose-width-makeup': [/鼻翼偏窄|偏窄鼻翼/, /鼻翼偏宽|偏宽鼻翼/],
    'face-lip-shape-makeup': [/上唇相对饱满|上唇厚/, /上下唇比例接近|唇形均衡/, /下唇相对饱满|下唇厚/],
    'face-shape-makeup-layout': [/圆脸/, /方脸/, /椭圆脸/, /偏长脸|长脸/],
  }[entry.id]
  if (!terms) return entry
  const selected = terms.flatMap((pattern) => pattern.test(query)
    ? [entry.techniques.find((technique) => pattern.test(technique))].filter(Boolean) : [])
  if (!selected.length) return entry
  const techniques = [...selected]
  if (/(?:详细|步骤|教程|再展开|继续)/u.test(query)) {
    const selectedFeatures = Object.entries({
      'face-eye-shape-makeup': ['偏圆眼型', '杏仁眼', '细长上扬眼型', '细长眼型'],
      'face-eye-spacing-makeup': ['偏窄眼距', '偏宽眼距'],
      'face-brow-shape-makeup': ['平直眉', '弯眉', '上扬眉'],
      'face-nose-width-makeup': ['鼻翼偏窄', '鼻翼偏宽'],
      'face-lip-shape-makeup': ['上唇相对饱满', '上下唇比例接近', '下唇相对饱满'],
      'face-shape-makeup-layout': ['圆脸', '方脸', '椭圆脸', '偏长脸'],
    })
    const features = selectedFeatures.find(([id]) => id === entry.id)?.[1] || []
    techniques.push(...entry.techniques.filter((technique) => features.some((feature) => query.includes(feature)
      && technique.startsWith(`${feature}分步练习：`))))
  }
  if (/(?:日常|风格|两种|不同|更有存在感|更鲜明)/u.test(query)) {
    techniques.push(...entry.techniques.filter((technique) => /^(?:弯眉日常|弯眉更有风格|柔和日常|更有存在感)/u.test(technique)))
  }
  if (/(?:详细|步骤|教程|怎么画|怎么化)/u.test(query)) {
    techniques.push(...entry.techniques.filter((technique) => /(?:镜前检查|画完用眉刷)/u.test(technique)))
  }
  return { ...entry, opening: '', conditions: [], techniques: [...new Set(techniques)], limitations: [], safetyBoundaries: [] }
}

async function answerKnowledge({ query, presentationQuery = query, intent, provider, budget, products = [], taskState, retrieval }) {
  const result = retrieval || searchKnowledge(query, intent, { maxChars: Math.min(3200, budget?.knowledgeChars ?? 3200), maxEntries: budget?.knowledgeEntries ?? 6, taskState })
  const entries = result.entries
  const stale = () => ({ answer: '资料状态已更新，请重新提问。', answerMode: 'clarification', sources: [],
    knowledgeEvidence: [], knowledgeIds: [], status: 'unavailable', missing: ['资料状态已更新。'], retrievalStatus: 'failed' })
  if (!entries.every(isCurrentEntry)) return stale()
  if (budget) {
    budget.knowledgeChars -= entries.reduce((sum, entry) => sum + entryContext(entry).length + 2, 0)
    budget.knowledgeEntries -= entries.length
  }
  const unavailable = result.status === 'budget_exceeded'
    ? '找到了相关内容，但这次问题范围太大，没法完整整理；可以缩小问题范围再问。'
    : result.status === 'failed' ? '这次没能把相关内容整理出来，稍后再试一次吧。'
      : '现有信息里没有足够内容，我暂时没法可靠回答。'
  if (!entries.length) return { answer: unavailable, answerMode: 'clarification', sources: [], knowledgeEvidence: [], knowledgeIds: [],
    status: 'unavailable', missing: [unavailable], retrievalStatus: result.status }
  const uncovered = result.coverage.filter((item) => item.status !== 'covered')
  const missing = uncovered.slice(0, 23).map((item) =>
    `“${item.question.slice(0, 220)}”：${item.status === 'budget_exceeded' ? '有相关内容，但这次没法完整整理。' : '现有信息里没有足够内容。'}`)
  const answerEntries = entries.map((entry) => focusFaceTechniques(presentationQuery, entry))
  const focusedFaceAnswer = answerEntries.some((entry, index) => entry !== entries[index])
  let ordered = answerEntries
  let answerMode = 'knowledge'
  if (provider?.configured && !focusedFaceAnswer) {
    try {
      // Extractive organization: the model may reorder supported methods, never author facts.
      const raw = await provider.chat([
        { role: 'system', content: `${humanVoicePrompt}\n按问题组织受控手法。只返回JSON {"sections":[{"id":"知识ID","techniques":["资料中完整的一般手法原句"]}]}。必须覆盖全部提供的知识ID和手法原句，每条一次；可调整顺序，不得增删、改写或创造商品与事实。适用条件、限制和安全边界由服务端完整附回。${guidedBeautyPrompt}${formatKnowledgeContext(entries)}` },
        { role: 'user', content: query },
      ], { timeoutMs: 8000, maxAttempts: 1 })
      const parsed = organizationSchema.parse(JSON.parse(String(raw).replace(/^```(?:json)?\s*|\s*```$/g, '')))
      if (parsed.sections.length !== entries.length || new Set(parsed.sections.map((s) => s.id)).size !== entries.length) throw new Error('Missing knowledge section')
      ordered = parsed.sections.map((section) => {
        const entry = entries.find((item) => item.id === section.id)
        if (!entry || section.techniques.length !== entry.techniques.length
          || new Set(section.techniques).size !== entry.techniques.length
          || section.techniques.some((text) => !entry.techniques.includes(text))) throw new Error('Unsupported method')
        // Keep the reviewed order for sequential instructions, even if the model swaps steps.
        if (vocabulary.has(entry.id) &&
          section.techniques.some((text, i) => text !== entry.techniques[i])) throw new Error('Changed step order')
        return { ...entry, techniques: section.techniques }
      })
      answerMode = 'model'
    } catch { ordered = answerEntries }
  }
  if (!entries.every(isCurrentEntry)) return stale()
  const relatedProducts = [...new Set(entries.flatMap((entry) => entry.suggestedProductIds || []))]
    .map((id) => products.find((product) => product.id === id))
    .filter(Boolean)
  const productNote = relatedProducts.length
    ? `\n\n可以顺手看看这些局部遮瑕（具体信息可打开详情；彩妆只能修饰，不治疗痘痘）：\n${relatedProducts.map((product) => `${product.brand} ${product.name} [[PRODUCT:${product.id}]]`).join('\n')}`
    : ''
  return {
    answer: `${localKnowledgeAnswer(ordered, entries.every((entry) => faceFeatureEntries.has(entry.id)) ? '\n\n' : '')}${productNote}${missing.length ? `\n\n还有一部分信息我没法确认：${missing.join('；')}` : ''}${answerMode === 'knowledge' && !entries.every((entry) => faceFeatureEntries.has(entry.id)) ? '\n\n本次回答不构成医疗诊断。' : ''}`,
    answerMode, model: answerMode === 'model' ? provider.modelName || null : null,
    sources: knowledgeSources(entries), knowledgeEvidence: knowledgeEvidence(entries), knowledgeIds: entries.map((entry) => entry.id), status: missing.length ? 'partial' : 'answered', missing, retrievalStatus: result.status,
  }
}

module.exports = { answerKnowledge }
