const { z } = require('zod')
const { isIP } = require('node:net')

// Display and identity only. Never resolve or fetch result links.
function publicUrl(raw) {
  try {
    if (typeof raw !== 'string' || raw.length > 2000 || /[\s\\\x00-\x1f]/.test(raw)) return null
    const url = new URL(raw)
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port ||
        !z.regexes.domain.test(url.hostname) || isIP(url.hostname) ||
        /(?:^|\.)(?:localhost|internal|local|lan|home|arpa|onion)$/i.test(url.hostname)) return null
    url.hash = ''
    return url.href
  } catch { return null }
}

const day = 86400000
const ttl = Object.freeze({ weather: 600000, current_price: 300000, promotion: 300000, recall: 3600000, inspection:3600000,
  regulation: day, general: 1800000, geocode: day })
const policyVersion = 'external.10.1'
function boundedMap(limit) {
  const entries = new Map()
  return {
    set(key, row) {
      entries.delete(key)
      while (entries.size >= limit) entries.delete(entries.keys().next().value)
      entries.set(key, row)
    },
    get(key, now = Date.now()) {
      const row = entries.get(key)
      if (!row || row.expiresAt <= now) { entries.delete(key); return }
      return row
    },
    clear: () => entries.clear(),
    get size() { return entries.size },
  }
}
function shanghaiDate(time) {
  return new Date(+time + 8 * 3600000).toISOString().slice(0, 10)
}
function dateValue(raw) {
  if (z.iso.date().safeParse(raw).success) return Date.parse(raw + 'T00:00:00+08:00')
  return z.iso.datetime({ offset: true }).safeParse(raw).success ? Date.parse(raw) : NaN
}
async function readJsonLimited(response, limit = 524288) {
  const declared=Number(response.headers?.get?.('content-length'))
  if (declared>limit) throw Error('RESPONSE_LIMIT')
  if (!response.body?.getReader) {
    const value=await response.json()
    if (Buffer.byteLength(JSON.stringify(value))>limit) throw Error('RESPONSE_LIMIT')
    return value
  }
  const reader=response.body.getReader(), chunks=[]
  let bytes=0
  try {
    while (true) {
      const {done,value}=await reader.read()
      if (done) break
      bytes+=value.byteLength
      if (bytes>limit) throw Error('RESPONSE_LIMIT')
      chunks.push(Buffer.from(value))
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch(error) { await reader.cancel().catch(()=>{}); throw error }
  finally { reader.releaseLock() }
}
module.exports = { publicUrl, boundedMap, day, ttl, policyVersion, shanghaiDate, dateValue, readJsonLimited }
