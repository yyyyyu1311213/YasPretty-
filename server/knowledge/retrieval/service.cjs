const { schemaVersion } = require('../contracts.cjs')
const { aliasVersion } = require('../knowledge-aliases.cjs')
const { knowledgeStore } = require('../knowledge-index.cjs')
const { planQuery } = require('./query.cjs')
const { getLexical } = require('./lexical.cjs')
const { rankQuestion } = require('./rank.cjs')
const { pack } = require('./context.cjs')

const unique = values => [...new Set(values)]
function support(repo, chunks) {
  const supportedClaimIds = unique(chunks.flatMap(c=>c.claimIds.filter(repo.getSupportedClaim)))
  const evidence = unique([...chunks.flatMap(c=>repo.getEvidenceByChunk(c.id)),
    ...supportedClaimIds.flatMap(repo.getEvidenceByClaim)].filter(e=>e.verificationStatus === 'verified'
      && e.sourceVersion === repo.getSourceById(e.sourceId)?.version))
  return { supportedClaimIds, directEvidenceIds: evidence.map(e=>e.id), sourceIds: unique(evidence.map(e=>e.sourceId)) }
}

function candidates(index, repo, groups) {
  const byId = new Map()
  for (const row of groups.flat()) for (const { chunk,hit,score,overlap } of row.directHits) {
    const prev = byId.get(chunk.id)
    const { directEvidenceIds } = support(repo,[chunk])
    const item = prev || { candidateId:chunk.id, documentId:row.entry.id, chunkId:chunk.id, contentType:chunk.chunkType,
      evidenceIds:directEvidenceIds, sourceIds:row.entry.referenceIds, eligibility:true, exclusionReasons:[],
      matchedSubqueries:[], retrievalChannels:[], matchedTerms:[], matchedFields:[], originalScores:{},
      rankingReasons:[], relevanceScore:0, indexVersion:index.version }
    const qid = row.question.id
    item.matchedSubqueries.push(qid)
    item.retrievalChannels = unique([...item.retrievalChannels,...row.channels,...(hit ? ['body'] : [])])
    item.matchedTerms = unique([...item.matchedTerms,...(hit?.terms || []),...row.terms])
    item.matchedFields = unique([...item.matchedFields,...row.fields,...(hit?.fields || [])])
    item.originalScores[qid] = { body:overlap, metadata:row.metadata, fused:score }
    item.rankingReasons.push({ qid, reasons:row.reasons })
    item.relevanceScore = Math.max(score,item.relevanceScore)
    byId.set(chunk.id,item)
  }
  return [...byId.values()]
}

function retrieve(query,intent = '',options = {}, experiment = {}) {
  const started = performance.now()
  const snapshot = knowledgeStore.read()
  const { repository,manifest } = snapshot
  const base = { schemaVersion, aliasVersion, indexVersion:manifest.indexVersion }
  const failure = reason => ({ ...base, status:'failed', reason, entries:[], ranking:[], coverage:[], missing:[],
    matchedIds:[], matchedDocumentIds:[], matchedChunkIds:[], selectedDocumentIds:[], selectedChunkIds:[],
    relatedChunkIds:[], supportedClaimIds:[], evidenceIds:[], directEvidenceIds:[], budgetSkippedIds:[],
    contextChars:0, elapsedMs:performance.now()-started })
  try {
    if (manifest.result === 'failed') return failure(snapshot.issues.some(i=>i.code==='build_failed') ? 'build_failed' : 'index_unavailable')
    const index = experiment.index || getLexical(snapshot)
    if (!index.belongsTo(snapshot)) return failure('stale_index')
    const analysis = planQuery(query,intent,options)
    const trace = options.trace === true && process.env.NODE_ENV !== 'production'
      ? { analysis, raw:[], filtered:[], orders:[], received:[], citations:[], timings:{} } : undefined
    const config = { mode:experiment.mode, trace }
    const analyzed = performance.now()
    const groups = analysis.questions.map(q=>rankQuestion(index,analysis,q,config))
    const ambiguous = groups.length === 1 && groups[0].length > 1
      && /或(?:者)?/.test(analysis.questions[0].direct) && !/分别|都|比较|区别|选择|怎么选/.test(analysis.questions[0].direct)
      && analysis.questions[0].subjects.length > 1
    const ranked = performance.now()
    const { chunks,...packed } = pack(snapshot,ambiguous ? { ...analysis, maxEntries:0 } : analysis,groups,config)
    if (ambiguous) {
      packed.budgetSkippedIds = []
      packed.coverage[0].status = 'no_match'
      if (trace) trace.skippedChunks = []
    }
    const matchedIds = packed.ranking.map(r=>r.documentId)
    const selectedDocumentIds = packed.entries.map(e=>e.id)
    const links = support(repository,chunks)
    const registrations = packed.entries.flatMap(e=>e.referenceIds.map(s=>'ref:'+e.id+':'+s))
    const missing = packed.coverage.filter(c=>c.status !== 'covered').map(c=>c.question)
    const status = ambiguous || !matchedIds.length ? 'no_match' : !selectedDocumentIds.length ? 'budget_exceeded' : missing.length ? 'partial' : 'usable'
    const reason = ambiguous ? 'ambiguous' : status === 'no_match' && manifest.result === 'degraded' ? 'incomplete_index'
      : status === 'no_match' && analysis.normalized.length <= 2 ? 'clarify'
        : status === 'usable' ? null : status
    if (trace) {
      trace.candidates = candidates(index,repository,groups)
      trace.timings = { analysis:analyzed-started, retrieval:ranked-analyzed, packing:performance.now()-ranked }
      trace.coverage = packed.coverage
      trace.contextChars = packed.contextChars
      trace.selectedDocumentIds = selectedDocumentIds
      trace.selectedChunkIds = packed.selectedChunkIds
      trace.retrievalVersion = index.version
      trace.evidence = links
      trace.reason = reason
    }
    if (snapshot !== knowledgeStore.read()) return failure('snapshot_changed')
    return { ...base,...packed,...links, status, reason, missing, analysis, matchedIds, matchedDocumentIds:matchedIds,
      selectedDocumentIds, evidenceIds:unique([...registrations,...links.directEvidenceIds]), retrievalVersion:index.version,
      ...(trace ? { trace } : {}), elapsedMs:performance.now()-started }
  } catch { return failure('retrieval_error') }
}
module.exports = { retrieve }
