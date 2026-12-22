import { createHash } from 'node:crypto'
export const hash = bytes => createHash('sha256').update(bytes).digest('hex')
export function clean(raw) {
  return String(raw ?? '').normalize('NFKC').replace(/[\u200B-\u200F\uFEFF]/g, '')
    .replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ').trim()
}
export function fieldState(x) {
  if (x === undefined || x === null || /^(?:|null|undefined|-+|\/)$/i.test(clean(x))) return 'missing'
  if (/不适用/.test(x)) return 'not_applicable'
  if (/待核|待审|以(?:实物|包装)为准/.test(x)) return 'pending'
  if (/冲突|不一致/.test(x)) return 'conflict'
  if (/解析失败|不可用/.test(x)) return 'unavailable'
  if (/^(未知|暂无|未提供|未披露|未找到|无法确认|无相关资料|unknown|\?+)$/.test(clean(x))) return 'unknown'
  return 'present'
}
export function name(raw) {
  return clean(raw).replace(/【(?:热卖色?|暖皮用|店长主推)】|「暖皮用」|店长主推|热卖|爆款|限时优惠|买一送一|直播间专属|新客专享|推荐款?|近期热销|\d+万?\+加购|\d+%人选择|\bHOT\b|适合自然肤色|自然偏暖调|主档代表色号/gi, '')
    .replace(/,+(?=\))|\(\s*,?\s*\)/g, '').replace(/\(\s*\)/g,'').trim()
}
export const key = x => clean(x).toLowerCase().replace(/[\s·.'’]/gu,'')
export function day(value) {
  const m = clean(value).match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})(?:[ T]|$)/)
  if (!m) return null
  const date = [m[1],m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('-')
  return Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date) ? date : null
}
export function specification(raw) {
  const text = clean(raw).replace(/毫升/g,'mL').replace(/克/g,'g').replace(/ml/gi,'mL').replace(/(\d)\s*[x*×]\s*(?=\d)/gi,'$1 × ')
    .replace(/(mg|kg|g|mL|L)\s*[x*×]\s*/g,'$1 × ').replace(/(\d)\s*(mg|kg|g|mL|L|支|件|片|套)/g,'$1 $2').replace(/\s*\+\s*/g,' + ')
  const parts = text.split(' + ')
  const m = text.match(/^(?:(\d+) × )?(\d+(?:\.\d+)?) (g|kg|mg|mL|L|支|件|片|套)(?: × (\d+))?$/)
  const quantity = m ? Number(m[1] || m[4] || 1) : null
  const combination = parts.length > 1 || quantity > 1 || /套装|组合/.test(text)
  const unit = m?.[3] || null
  const net = m && !/[支件片套]/.test(unit) ? m[2]+' '+unit : null
  return { raw, text: m || parts.length > 1 && parts.every(p => specification(p).net) ? text : null,
    net, unit, quantity, combination, parts, refill: /替换芯|替换装/.test(text) ? true : null }
}
export function uniqueIndex(rows, field, expected = 111) {
  const result = new Map()
  for (const row of rows) {
    const n = row[field]
    if (!Number.isInteger(n) || n < 1 || n > expected || result.has(n)) throw Error('重复或非法编号 '+field+' '+n)
    result.set(n,row)
  }
  if (result.size !== expected) throw Error('缺少编号 '+field)
  return result
}
export function classify(r) {
  const type = r.evidence_type || ''
  if (r.archive_status === 'not_applicable') return '不适用'
  if (r.source_level === 'not_found' || !type) return '类型未知'
  if (/豁免|物理作用/.test(type)) return '豁免或物理作用说明'
  if (/原料/.test(r.claim_name) || /supplier|ingredient/.test(r.source_level)) return '原料资料'
  if (/人体.*消费者|人体.*文献/.test(type)) return '混合摘要'
  if (/人体功效/.test(type)) return '人体功效评价'
  if (/消费者/.test(type)) return '消费者使用测试'
  if (/研究数据|实验室/.test(type)) return '研究数据'
  if (/文献|感官直接识别|功效宣称评价/.test(type)) return type.replace(/简述.*/,'')
  return '类型未知'
}
// Group report references separately from independent conditions and claim topics.
export function evidence(p) {
  const groups = new Map()
  for (const r of p.evidence_records) {
    const type = classify(r)
    const source = r.source_url && r.source_url === p.filing.source_url && r.source_url.includes(p.filing.mid)
    const raw = [r.sample_name,r.method_name,r.test_period_original,r.participant_count,r.conclusion]
    const reference = r.report_number || (p.candidate_number === 61 && /文献/.test(r.evidence_type) ? 'shared-literature-61'
      : r.conclusion ? hash(JSON.stringify([r.source_url,r.evidence_type,...raw])) : r.evidence_id)
    const group = groups.get(reference) || { reference, types: [], members: [], topics: [] }
    const scopeConflict = [29,37,41,72,83,91,95,110].includes(p.candidate_number)
    const grade = !source || !p.filing.filing_number || scopeConflict || !r.conclusion || type === '类型未知' || type === '不适用'
      ? 'D' : /宣称评价|原料|豁免|感官/.test(type) ? 'C' : 'B'
    group.types.push(type)
    group.members.push({ id:r.evidence_id, type, grade, source: Boolean(source), method: r.method_name,
      sample:r.sample_name, participants:r.participant_count ?? null, period:r.test_period_original, archive:r.archive_status,
      conditions:r.detection_item, role:r.institution_role, level:r.source_level, institution:r.institution, independence:'unknown',
      claim:r.claim_name, collectedAt:r.collected_at, screenshots:r.evaluation_images?.length || 0 })
    if (r.claim_name && grade !== 'D') group.topics.push(clean(r.claim_name))
    groups.set(reference,group)
  }
  return [...groups.values()]
}
