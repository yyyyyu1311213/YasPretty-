const fs = require('node:fs')
const path = require('node:path')
const { digest } = require('./normalize.cjs')
const { publicUrl } = require('../providers/external-policy.cjs')
const root = path.resolve(__dirname, '../../.runtime/knowledge')
const empty = () => ({ active:null, releases:[], blocked:[], history:[] })
const pointer = dir => path.join(dir, 'active.json')
function readState(dir = root) {
  const file = pointer(dir)
  if (!fs.existsSync(file)) return empty()
  if (fs.statSync(file).size>8*1024*1024) throw Error('INVALID_RELEASE')
  const state = JSON.parse(fs.readFileSync(file,'utf8'))
  const { z } = require('zod')
  const stamp=z.iso.datetime()
  const address=z.string().refine(v=>publicUrl(v)===v)
  const audit=z.object({action:z.string().min(1).max(40),at:stamp,reason:z.string().min(1).max(400)}).passthrough()
  z.strictObject({active:z.string().nullable(),releases:z.array(z.strictObject({id:z.string(),items:z.array(z.record(z.string(),z.unknown()))})),
    blocked:z.array(audit.extend({action:z.enum(['withdrawn','expired']),url:address})),history:z.array(audit)}).parse(state)
  const {candidate,materialize,reviewer}=require('./updates.cjs')
  const base=require('./catalog.cjs')
  for (const release of state.releases) {
    const documents=new Set(), sources=new Set()
    for (const item of release.items) {
      const input=candidate.parse(item.reviewInput), approval=item.approval
      if (digest(input)!==item.reviewHash || !approval || approval.action!=='approved' || approval.human!==true ||
        approval.hash!==item.reviewHash || approval.binding!==digest([item.reviewHash,item.reviewDiff]) ||
        !stamp.safeParse(approval.at).success || !reviewer.safeParse(approval.reviewer).success ||
        input.source.identity!=='verified' || input.source.reuse!=='permitted' || input.source.lifecycle!=='available' || input.risks.length ||
        !input.excerpt.split(/(?<=[。！？])/).some(s=>s.trim()===input.statement) ||
        base.documents.some(d=>d.id===input.documentId) || base.sites.some(s=>s.id===input.source.id) ||
        documents.has(input.documentId) || sources.has(input.source.id) ||
        digest(materialize({input,hash:item.reviewHash,diff:item.reviewDiff,approval}))!==digest(item)) throw Error('INVALID_RELEASE')
      documents.add(input.documentId); sources.add(input.source.id)
    }
  }
  if (state.active !== null && !state.releases.some(r => r.id === state.active)
    || state.releases.some(r => digest(r.items) !== r.id)) throw Error('INVALID_RELEASE')
  return state
}
function liveView(state, now = Date.now()) {
  const items = state.releases.find(r => r.id === state.active)?.items || []
  const blocked = new Set(state.blocked.map(b => b.url))
  let next = Infinity
  for (const item of items) {
    const until = Date.parse(item.validUntil)
    if (!(until > now)) blocked.add(item.site.url)
    else next = Math.min(next, until)
  }
  const allowed = url => !blocked.has(publicUrl(url))
  return { items, blocked, allowed, next, revision:digest([state.active, [...blocked],state.history.length]) }
}
function catalogFor(view) {
  const { reviewedEntries, sites } = require('./catalog.cjs')
  const entries = new Map(reviewedEntries.map(e=>[e.id,e]))
  const sources = new Map(sites.map(s=>[s.id,s]))
  for (const { entry, site } of view.items) {
    entries.set(entry.id,entry)
    sources.set(site.id,site)
  }
  return { entries:[...entries.values()], sites:[...sources.values()].map(s => view.allowed(s.url) ? s : {...s,lifecycleStatus:'withdrawn'}) }
}
function watch(dir = root, clock = Date.now) {
  let current, stamp
  return () => {
    const stat = fs.statSync(pointer(dir), {throwIfNoEntry:false})
    const token = stat && [stat.ino,stat.mtimeMs,stat.size].join('/')
    if (!current || token !== stamp || clock() >= current.next) {
      if (!token && stamp) throw Error('MISSING_RELEASE')
      current = liveView(readState(dir), clock())
      stamp = token
    }
    return current
  }
}
const live = watch()
module.exports = { root, pointer, readState, liveView, catalogFor, watch, live }
