const { z } = require('zod')
const { searchKnowledge, knowledgeSources, knowledgeEvidence, localKnowledgeAnswer, formatKnowledgeContext, isCurrentEntry } = require('../../knowledge/beauty-knowledge.cjs')
const { chunksFor } = require('../../knowledge/retrieval/context.cjs')
const { selectedClaims } = require('./grounding.cjs')
const { guidedBeautyPrompt, humanVoicePrompt } = require('./guided-beauty-prompt.cjs')

const organizationSchema = z.object({ sections: z.array(z.object({
  id: z.string(), techniques: z.array(z.string()).min(1).max(8),
}).strict()).min(1).max(8) }).strict()

const faceFeatureEntries = new Set([
  'face-eye-shape-makeup', 'face-eye-spacing-makeup', 'face-brow-shape-makeup',
  'face-nose-width-makeup', 'face-lip-shape-makeup', 'face-shape-makeup-layout',
])

async function answerKnowledge({ query, presentationQuery = query, intent, provider, budget, products = [], taskState, retrieval }) {
  const result = retrieval || searchKnowledge(query, intent, { maxChars: Math.min(3200, budget?.knowledgeChars ?? 3200), maxEntries: budget?.knowledgeEntries ?? 6, taskState })
  const entries = result.entries
  const stale = () => ({ answer: '资料状态已更新，请重新提问。', answerMode: 'clarification', sources: [],
    knowledgeEvidence: [], knowledgeIds: [], status: 'unavailable', missing: ['资料状态已更新。'], retrievalStatus: 'failed' })
  if (!entries.every(isCurrentEntry)) return stale()
  if (budget) {
    budget.knowledgeChars -= formatKnowledgeContext(entries).length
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
  const answerEntries = entries
  const focusedFaceAnswer = entries.some(entry => faceFeatureEntries.has(entry.id))
  let ordered = answerEntries
  let answerMode = 'knowledge'
  if (provider?.configured && !focusedFaceAnswer) {
    try {
      // Extractive organization: the model may reorder supported methods, never author facts.
      if (result.trace) result.trace.received.push({ consumer: 'model_input', chunkIds: result.selectedChunkIds })
      const raw = await provider.chat([
        { role: 'system', content: `${humanVoicePrompt}\n按问题组织受控手法。只返回JSON {"sections":[{"id":"知识ID","techniques":["资料中完整的一般手法原句"]}]}。必须覆盖全部提供的知识ID和手法原句，每条一次；只可调整章节顺序，保持章节内原顺序，不得增删、改写或创造商品与事实。适用条件、限制和安全边界由服务端完整附回。${guidedBeautyPrompt}${formatKnowledgeContext(entries)}` },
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
        if (section.techniques.some((text, i) => text !== entry.techniques[i])) throw new Error('Changed step order')
        return entry
      })
      answerMode = 'model'
    } catch {
      if (result.trace) result.trace.fallback = 'model_unavailable_or_invalid'
      ordered = answerEntries
    }
  }
  if (!entries.every(isCurrentEntry)) return stale()
  let rendered = localKnowledgeAnswer(ordered, entries.every(entry => faceFeatureEntries.has(entry.id)) ? '\n\n' : '')
  if (!focusedFaceAnswer && ordered.length===1 && /简单一点|说人话|总结一下|详细一点|分步骤/.test(presentationQuery)) {
    const [entry]=ordered
    const simple=/简单一点|说人话|总结一下/.test(presentationQuery)
    const instructions=(simple ? entry.techniques.slice(0,1):entry.techniques).map((line,i)=>simple?line:(i+1)+'. '+line)
    rendered=[...entry.conditions,...instructions,...entry.limitations,...(entry.safetyBoundaries||[])].join('\n')
  }
  const claims = selectedClaims(result, rendered)
  if (!claims) return stale()
  if (entries.some(e => e.id === 'cosmetic-claim-boundary') && /疗效|医疗|治疗/.test(query)) {
    const boundary = entries.find(e => e.id === 'cosmetic-claim-boundary').limitations[0]
    rendered = boundary + '\n' + rendered.replace(boundary, '')
    missing.push('现有资料只提供标签阅读参考，未逐句复核，不能据此判定具体产品的疗效、现行法规条款或执法结果。')
  }
  if (result.trace) {
    const visible = ordered.flatMap(chunksFor).filter(c => rendered.includes(c.content))
    result.trace.received.push({ consumer: 'local_render', chunkIds: visible.map(c=>c.id) })
    result.trace.citations = knowledgeSources(entries).map(s=>s.url)
  }
  const productNote = require('./knowledge-products.cjs').matchTechnique(entries,presentationQuery,products).note
  return {
    answer: `${rendered}${productNote}${missing.length ? `\n\n还有一部分信息我没法确认：${missing.join('；')}` : ''}${answerMode === 'knowledge' && !entries.every((entry) => faceFeatureEntries.has(entry.id)) ? '\n\n本次回答不构成医疗诊断。' : ''}`,
    claims, answerMode, model: answerMode === 'model' ? provider.modelName || null : null,
    sources: knowledgeSources(entries), knowledgeEvidence: knowledgeEvidence(entries), knowledgeIds: entries.map((entry) => entry.id), status: missing.length ? 'partial' : 'answered', missing, retrievalStatus: result.status,
  }
}

module.exports = { answerKnowledge }
