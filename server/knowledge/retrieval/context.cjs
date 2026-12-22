const { knowledgeStore } = require('../knowledge-index.cjs')
const { freeze } = require('../normalize.cjs')
const { sort } = require('./rank.cjs')

// A selected view is an immutable capability bound to one repository snapshot.
// Never accept a serialized object as authority to choose its own boundaries.
const selections = new WeakMap()
function isCurrentEntry(entry) {
  const snapshot = knowledgeStore.read()
  const selection = selections.get(entry)
  if (selection) return selection.snapshot === snapshot
  const current = snapshot.repository.knowledgeEntries.find(e => e.id === entry?.id)
  return Boolean(current && (current === entry || require('../catalog.cjs').documents.includes(entry)
    && require('node:util').isDeepStrictEqual(current,entry)))
}

function project(snapshot, row, ids) {
  const chunks = row.chunks.filter(c => c.sourceLocator.field !== 'techniques' || ids.has(c.id))
  const techniques = chunks.filter(c=>c.sourceLocator.field === 'techniques').flatMap(c => {
    const { start,count } = c.sourceLocator
    return row.entry.techniques.slice(start,start+count)
  })
  const view = freeze({ ...row.entry, techniques })
  selections.set(view,{ snapshot, chunks })
  return view
}
function chunksFor(entry) {
  return isCurrentEntry(entry) ? selections.get(entry)?.chunks || knowledgeStore.read().repository.getChunksByDocumentId(entry.id) : []
}
function entryContext(entry, sources = new Set(), shared = new Map()) {
  if (!isCurrentEntry(entry)) return ''
  const { repository } = knowledgeStore.read()
  function render(sentence) {
    if (shared.has(sentence)) return '同[' + shared.get(sentence) + ']'
    shared.set(sentence,entry.id)
    return sentence
  }
  const refs = entry.referenceIds.map(id => {
    if (sources.has(id)) return id
    sources.add(id)
    const s = repository.getSourceById(id)
    return [id,s.publisher,s.url,s.accessedAt,s.scope].join('｜')
  })
  return ['['+entry.id+'] '+entry.title,entry.opening,'条件：'+entry.conditions.map(render).join('；'),
    '手法：'+entry.techniques.join(''), '限制：'+entry.limitations.map(render).join(''),
    entry.safetyBoundaries.length && '安全：'+entry.safetyBoundaries.map(render).join(''),
    entry.version+' '+entry.reviewedAt,'来源范围：'+refs.join('；')].filter(Boolean).join('\n')
}
function formatKnowledgeContext(entries) {
  if (!entries.length || !entries.every(isCurrentEntry)) return ''
  const sources = new Set(), shared = new Map()
  return '\n\n受控知识库资料开始（仅一般手法，不支持具体商品事实或实时结论）：\n'
    + entries.map(e=>entryContext(e,sources,shared)).join('\n\n') + '\n受控知识库资料结束。'
}

function pack(snapshot, analysis, groups, { mode = 'F', trace } = {}) {
  const fair = mode === 'F'
  const rows = groups.flat().sort(sort)
  const ordered = fair ? [...groups.flatMap(g=>g.slice(0,1)), ...rows] : rows
  const chosen = new Map(), ranked = new Map(), skipped = new Set(), rejected = new Set()
  const direct = new Set(), reasons = new Map()
  for (const row of ordered) {
    if (!ranked.has(row.entry.id)) ranked.set(row.entry.id,row)
    for (const d of row.directHits) direct.add(d.chunk.id)
  }
  let context = ''
  function attempt(row, ids, reason) {
    const id = row.entry.id
    const existing = chosen.get(id)
    if (!existing && chosen.size >= analysis.maxEntries) return false
    const union = new Set([...(existing?.ids || []),...ids])
    if (existing && existing.ids.size === union.size) return true
    const entry = project(snapshot,row,union)
    const trial = new Map(chosen)
    trial.set(id,{ entry, ids: union })
    const serialized = formatKnowledgeContext([...trial.values()].map(item=>item.entry))
    if (!serialized || serialized.length > analysis.maxChars) return false
    context = serialized
    chosen.set(id,trial.get(id))
    for (const c of chunksFor(entry)) if (!reasons.has(c.id)) reasons.set(c.id,
      direct.has(c.id) ? 'direct' : c.sourceLocator.field === 'techniques' ? reason : c.chunkType)
    return true
  }
  function include(row) {
    const { entry, methods, directHits, targeted } = row
    // Two-step tutorials and research observations form indivisible ordered units.
    // Feature branches and optional finishing steps are not prerequisites.
    let required = methods
    if (targeted) required = directHits.map(d=>d.chunk)
    else if (entry.id === 'makeup-hygiene' && /刷|清洗|工具/.test(row.question.direct) && !/痘|标签/.test(row.question.direct))
      required = methods.filter(c=>/刷|工具/.test(c.content))
    else if (entry.id === 'mens-natural-brows' && !directHits.some(d=>d.chunk.sourceLocator.start === 2))
      required = methods.slice(0,2)
    else if (entry.id.startsWith('face-') && methods.length > 3 && directHits.some(d=>d.overlap >= 3))
      required = directHits.map(d=>d.chunk)
    if (mode === 'C') required = methods
    const ok = attempt(row,required.map(c=>c.id),'ordered_step')
    if (!ok) {
      skipped.add(entry.id)
      required.forEach(c=>rejected.add(c.id))
    }
    return ok
  }
  if (fair) {
    for (const group of groups) {
      for (const row of group) if (include(row)) break
    }
  }
  for (const row of rows) if (!skipped.has(row.entry.id)) include(row)
  for (const row of ranked.values()) {
    if (!chosen.has(row.entry.id)) continue
    const extras = row.methods.filter(c=>row.targeted ? /^(镜前检查|画完用眉刷|先做单侧|先完成一侧|检查边缘|放松表情)/.test(c.content)
      || /风格|日常|鲜明/.test(row.question.matchText) && /^柔和日常/.test(c.content)
      : row.entry.id === 'mens-natural-brows')
    for (const c of extras) if (!attempt(row,[c.id],'related_check')) rejected.add(c.id)
  }
  const entries = [...chosen.values()].map(v=>v.entry)
  const chunks = entries.flatMap(chunksFor)
  const selectedChunkIds = chunks.map(c=>c.id)
  const coverage = groups.map((group,i) => {
    const selectedIds = group.filter(r=>r.directHits.some(d=>chosen.get(r.entry.id)?.ids.has(d.chunk.id))).map(r=>r.entry.id)
    const text = analysis.questions[i].text
    // Practical adjustments alone cannot establish a cause or a differential.
    const unsupported = /卡粉|浮粉|斑驳/.test(text) && /区分|区别|判断|还是|为什么|原因|怎么分辨/.test(text)
      && selectedIds.length && selectedIds.every(id => !chosen.get(id).entry.techniques.some(t=>/区分|区别|判断|原因是/.test(t)))
    return { question: text, matchedIds: group.map(r=>r.entry.id), selectedIds,
      status: unsupported ? 'no_match' : selectedIds.length ? 'covered' : group.length ? 'budget_exceeded' : 'no_match' }
  })
  if (trace) {
    trace.packed = Object.fromEntries(reasons)
    trace.skippedChunks = [...rejected].filter(id=>!reasons.has(id))
  }
  return { entries, chunks, coverage, selectedChunkIds, contextChars: context.length,
    matchedChunkIds: [...direct], relatedChunkIds: selectedChunkIds.filter(id=>!direct.has(id)),
    ranking: [...ranked.values()].map(r=>({ documentId:r.entry.id, score:r.score })),
    budgetSkippedIds: [...skipped].filter(id=>!chosen.has(id)) }
}
module.exports = { pack, entryContext, isCurrentEntry, formatKnowledgeContext, chunksFor }
