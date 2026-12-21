import schema from '../server/knowledge/product-facts-schema.cjs'
import tools from '../server/services/assistant/tools.cjs'
const fields = Object.keys(schema.fieldLabels)
const base = ['粉底液', '气垫', '遮瑕', '有色面霜', '素颜霜', '隔离', '散粉']
function applicable(category, key) {
  if (key === 'skins') return base.includes(category)
  if (key === 'coverage') return base.includes(category) && category !== '散粉'
  if (key === 'refill') return category === '气垫'
  return true
}
const count = (items, test) => items.filter(test).length
const statuses = ['recorded', 'pending', 'unknown', 'conflict']
function tally(rows) {
  return { n: rows.length, ...Object.fromEntries(statuses.map(s => [s, count(rows, r => r.status === s)])),
    empty: count(rows, r => r.value === null || r.value === ''),
    evidence: count(rows, r => r.evidence.length), dated: count(rows, r => r.verifiedAt),
    url: count(rows, r => r.evidence.some(e => e.url)) }
}
export function auditCatalog(products, verification, index) {
  const data = products.map(p => {
    const selected = index.read(p.id, fields)
    const archive = verification[p.id]
    const field = key => selected.fields.find(f => f.field === key)
    const skin = p.skins?.find(s => !/未知|待核验/.test(s))
    const eligible = conditions => tools.selectRecommendations([p], conditions).length > 0
    const matched = Boolean(skin && p.category !== '素颜霜' && eligible({ skin }))
    return { id: p.id, category: p.category, archive: Boolean(archive), verifiedAt: archive?.reviewedFacts?.verifiedAt || null,
      version: Boolean(selected.version), explicit: Boolean(archive?.reviewedFacts?.version),
      sku: Boolean(selected.sku), link: Boolean(index.productLink(p.id)), ready: eligible({}), matched,
      image: p.imageAuthorizationStatus, imageSource: Boolean(p.imageSource?.sourcePageUrl && p.imageSource?.url),
      publicStatus: p.publicStatus, shadeReady: p.shadeRecommendationReady === true,
      shadeValue: Boolean(field('shades').value), colorDisplay: Boolean(p.shades?.length),
      hasPrice: Number.isFinite(p.price), priceMismatch: field('price').value !== p.price + '元',
      fields: selected.fields }
  })
  const all = data.flatMap(p => p.fields)
  const split = (list, key) => Object.fromEntries(Object.entries(Object.groupBy(list, x => x[key])).map(([k,g]) => [k,g.length]))
  const categories = Object.entries(Object.groupBy(data, x => x.category)).map(([category, group]) => ({
    category, n: group.length, public: count(group, p => p.publicStatus.startsWith('public_')),
    ready: count(group, p => p.ready), skinMatch: count(group, p => p.matched),
    colors: count(group, p => p.colorDisplay), shadeReady: count(group, p => p.shadeReady),
    shadeValue: count(group, p => p.shadeValue), link: count(group, p => p.link),
    fields: Object.fromEntries(fields.map(key => [key, applicable(category, key)
      ? tally(group.flatMap(x => x.fields.filter(r => r.field === key))) : null])),
  }))
  const totals = Object.fromEntries(fields.map(key => {
    const rows = all.filter(r => r.field === key)
    const scoped = data.filter(p => applicable(p.category, key)).flatMap(p => p.fields.filter(r => r.field === key))
    return [key, { raw: tally(rows), applicable: tally(scoped), na: rows.length - scoped.length }]
  }))
  return { n: data.length, fields: totals, raw: tally(all), categories,
    counts: Object.fromEntries(['archive','version','explicit','sku','verifiedAt','ready','matched','link','imageSource','shadeReady','shadeValue','colorDisplay','hasPrice'].map(k => [k, count(data, p => p[k])])),
    publicStatus: split(data, 'publicStatus'), authorization: split(data, 'image'),
    blocked: data.filter(p => !p.publicStatus.startsWith('public_')).map(p => p.id),
    conflicts: data.filter(p => p.fields.some(r => r.status === 'conflict')).map(p => p.id),
    priceDifferences: data.filter(p => p.priceMismatch).map(p => p.id),
    dates: [...new Set(data.map(p => p.verifiedAt).filter(Boolean))].sort() }
}
const cells = t => Object.values(t).join(' | ')
export function catalogReport(a) {
  const n = a.counts
  return [
    '# 小Y 商品字段覆盖 · R.111 阶段 1',
    '基线与各输入的 SHA-256 见[本次运行](xiaoy-rag-evaluation-results.md)。本阶段无新增核验，继承上一条结论。',
    '## 默认版本与来源',
    'src/data/products.js 的 ' + a.n + ' 个 ID 对应 ' + n.archive + ' 份 product-verification 档案。product-facts-adapter.cjs 从 reviewedFacts、commerce 与产品主表派生记录。product-facts-index.cjs 的 read 每件每字段只返回一条，已合并同版本同 SKU 的来源。' +
    n.version + ' 个默认版本由 officialProductName 或 name 得出，reviewedFacts.version 单列 ' + n.explicit + ' 个，非空 SKU ' + n.sku + ' 个。无 SKU 不能外推其他包装。' +
    n.verifiedAt + ' 份档案含 reviewedFacts.verifiedAt，日期集合为 ' + a.dates.join('、') + '。受控直链授权 productLink 有 ' + n.link + ' 件。',
    '## 全量字段及适用范围',
    '每行 N 为默认产品数。录为 recorded（曾记录或收录政策），待为 pending（如编辑属性），未知为 unknown（包括占位值），冲突为 conflict（身份、价格、规格等冲突）。四项互斥。空指读取后 null 或空串。证、日、链分别按字段含 evidence、verifiedAt、任一 evidence.url 计数，可与空值重叠，档案位置不导出。链列不授予购买资格。fullSize 是收录规则。netContent 只解析单个数量，ingredients 等空字段由适配器显式置为未知。',
    '| 字段 | N | 录 | 待 | 未知 | 冲突 | 空 | 证 | 日 | 链 | 范围外 | 范围内 N / 录 / 待 / 未知 / 冲突 / 空 |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|\n' +
    [...Object.entries(a.fields).map(([key,v]) => '| ' + key + ' ' + schema.fieldLabels[key] + ' | ' + cells(v.raw) + ' | ' + v.na + ' | ' + Object.values(v.applicable).slice(0,6).join(' / ') + ' |'),
      '| 合计 | ' + cells(a.raw) + ' | — | — |'].join('\n'),
    '品类适用性是本轮统计口径。肤质方向按' + base.join('、') + '审阅，遮盖力排除散粉，替换芯仅对气垫提问。范围外标作不适用，不计缺失，不推断其他产品不存在替芯。素颜霜的肤质仅作提示。其余按所有品类可问处理，套餐、包装、促销等条件性问题只统计能否回答，不推断每件都应具备该属性。JSON products.categories[].fields 保存逐品类逐字段的同口径计数，null 为范围外。',
    '## 展示与实际消费',
    '| 品类 | N | 公开标记 | 推荐 | 肤质实配 | 有色项 | 色号开关 | 索引有值 | 直链 |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|\n' +
    a.categories.map(({fields, ...v}) => '| ' + cells(v) + ' |').join('\n'),
    '各项分母均为本行 N。公开标记指 publicStatus 以 public_ 开头，分布 ' + JSON.stringify(a.publicStatus) + '。图片授权按产品 imageAuthorizationStatus 统计 ' + JSON.stringify(a.authorization) + '，其中有图片 URL 和来源页两项的产品 ' + n.imageSource + '。非逐张授权核验。受阻 ID 为 ' + a.blocked.join('、') + '。既有来源、授权、下架联系责任保留。',
    '推荐为单件传给 assistant/tools.cjs 的 selectRecommendations 空条件后仍可选，共 ' + n.ready + '。肤质实配以每件首个有效 skins 值重放同一函数，排除不按肤质过滤的素颜霜，共 ' + n.matched + '。妆效和持妆参与偏好排序，见上表 finish 和 wear，不推定为独立实测或全品类可筛。有色项是主表 shades 非空 ' + n.colorDisplay + ' 件，色号开关为 shadeRecommendationReady=true ' + n.shadeReady + ' 件，索引 shades 有值 ' + n.shadeValue + ' 件。',
    'ProductCard.jsx 读取主表类别、图和标签，未在卡内检查公开标记。AssistantProduct.jsx 在非 factOnly 时读取 formatAssistantProductMeta 的价格标签、妆效、色号。事实回答经 facts.read 合并冲突，方案和推荐读取主表 price。主表有数值价格 ' + n.hasPrice + ' 件，与索引价格文本（含置空）不一致的 ID 为 ' + (a.priceDifferences.join('、') || '无') + '。冲突集中在 ' + a.conflicts.join('、') + '，来自既有品牌与店铺拼写差异，推荐关闭。视觉 faceProducts.js 另检查公开标记、来源与事实等级。详见[差异与复验](xiaoy-rag-evaluation-guide.md)。',
  ].join('\n\n') + '\n'
}
