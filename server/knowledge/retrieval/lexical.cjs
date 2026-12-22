const { digest, freeze } = require('../normalize.cjs')
const { vocabulary } = require('../entries/index.cjs')
const { dictionary, normalize } = require('./query.cjs')
const { knowledgeAliases, normalizations } = require('../knowledge-aliases.cjs')

const defaults = freeze({ version: 'lexical.5.5', tokenizer: 'han2-3.latin.v1', k1: 1.2, b: .65,
  fields: { title: 2, terms: 1.5, conditions: .65, body: 1 }, threshold: 9, maxSupplement: 2,
  parentGain: 30, parentScale: 16, bodyGain: 18, bodyScale: 6, bodyFloor: 3, supplementRatio: .57 })
function tokens(value) {
  const result = []
  for (const word of normalize(value).match(/[\p{Script=Han}]+|[a-z0-9]+(?:[-.][a-z0-9]+)*/gu) || []) {
    if (/^[a-z0-9]/.test(word)) { result.push(word); continue }
    for (const size of [2,3]) for (let i = 0; i <= word.length - size; i++) {
      const token = word.slice(i,i+size)
      if (!/怎么|如何|什么|应该|可以|一下|才能|还是|我的|不能|这个|需要|一个|地方|时候|容易|的话|不要|为什么|起来|怎么办/.test(token)) result.push(token)
    }
  }
  return result
}

function bm25(tf, df, count, length, average, { k1, b } = defaults) {
  const idf = Math.log1p((count - df + .5) / (df + .5))
  return idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * length / (average || 1)))
}

// Posting lists and maps never escape the closure. A query touches only its own postings.
function buildLexical(snapshot, config = defaults) {
  const start = performance.now()
  const { repository } = snapshot
  const postings = new Map(), stats = {}, entries = repository.knowledgeEntries
  function add(field, id, value) {
    const terms = tokens(value)
    const freq = new Map()
    for (const t of terms) freq.set(t,(freq.get(t) || 0)+1)
    const group = stats[field] ??= { count: 0, length: 0 }
    group.count++
    group.length += terms.length
    for (const [term,tf] of freq) {
      if (!postings.has(term)) postings.set(term,{})
      const list = postings.get(term)[field] ??= []
      list.push({ id, tf, length: terms.length })
    }
  }
  const documents = entries.map(entry => {
    const { id } = entry
    const chunks = repository.getChunksByDocumentId(id)
    const methods = chunks.filter(c => c.sourceLocator.field === 'techniques')
    const keywords = entry.keywords.map(normalize)
    const terms = [...new Set([...keywords,...(vocabulary.get(id)?.groups.flat() || [])])]
    add('title',id,entry.title)
    add('terms',id,terms.join(' '))
    add('conditions',id,entry.conditions.join(' '))
    for (const c of methods) add('body',c.id,c.content)
    return { entry, chunks, methods, keywords, title: normalize(entry.title) }
  })
  for (const [term,fields] of postings) for (const [field,list] of Object.entries(fields)) {
    const { count,length } = stats[field]
    for (const row of list) row.score = bm25(row.tf,list.length,count,row.length,length/count,config)
      * config.fields[field] * (term.length === 3 ? .65 : 1)
  }
  function lookup(q) {
    const weights = new Map()
    for (const { terms,weight } of q.expansions) for (const t of tokens(terms)) weights.set(t,Math.max(weight,weights.get(t)||0))
    for (const t of tokens(q.direct)) weights.set(t,1)
    const hits = new Map()
    for (const [term,weight] of weights) {
      for (const [field,list] of Object.entries(postings.get(term) || {})) for (const {id,score} of list) {
        let hit = hits.get(id)
        if (!hit) hits.set(id,hit = { value: 0, terms: new Set(), fields: new Set() })
        hit.value += weight * score
        hit.terms.add(term)
        hit.fields.add(field)
      }
    }
    return hits
  }
  const version = digest([snapshot.manifest.indexVersion,config,dictionary,normalizations.map(([p,v])=>[String(p),v]),[...vocabulary],
    knowledgeAliases.map(a => [a.id,a.patterns.map(String),String(a.exclude)])])
  return freeze({ belongsTo: current => current === snapshot, lookup, documents, config, version, metrics: { documents: entries.length, terms: postings.size,
    chunks: documents.reduce((n,d)=>n+d.chunks.length,0), bodies: stats.body?.count ?? 0,
    postings: [...postings.values()].reduce((n,v)=>n+Object.values(v).reduce((m,a)=>m+a.length,0),0),
    buildMs: performance.now()-start } })
}
const cache = new WeakMap()
function getLexical(snapshot) {
  if (!cache.has(snapshot)) cache.set(snapshot,buildLexical(snapshot))
  return cache.get(snapshot)
}
module.exports = { tokens, bm25, defaults, buildLexical, getLexical }
