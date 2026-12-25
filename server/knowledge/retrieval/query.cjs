const { analyzeKnowledgeQuery, subjectsIn } = require('../knowledge-query.cjs')
const { extractSpendingLimit } = require('../../../src/features/assistant/profileUtils.js')

// Editorial vocabulary derived from the catalog's conditions and method text.
// Each rule reads only the original clause. A symptom is a search hint, never a diagnosis.
const rules = [
  [/新手|初学|零基础/, /哪一步|从哪开始|怎么入门/, '化妆基础', 'near'],
  [/鼻子|鼻部/, /修饰|画鼻影/, '鼻翼修容教程', 'related'],
  [/点遮|点涂遮盖/, /刷|工具|痘印/, '遮瑕刷', 'near'],
  [/眉眼距离|眉眼间距|眼影/, /研究|实验|错觉/, '视觉研究', 'related'],
  [/约会妆|暖调妆|冷调妆|低饱和妆/, /配色|颜色|搭配|画法/, '妆容', 'near'],
  [/干皮|混干/, /(?:化|画|上)底妆|底妆怎么(?:化|画|上)/, '妆前 上妆', 'related'],
  [/粉底|底妆/, /化底妆|底妆怎么化|铺|抹|拍上|上脸|咋上|怎样上/, '怎么涂', 'variant'],
  [/鼻子旁|鼻子两侧|鼻沟|鼻侧|鼻翼/, /卡粉|积粉|一块一块|一块块|粉边|粉堆|粉线|白线|斑驳|起块|掉妆/, '鼻翼 积粉', 'manifestation'],
  [/脸|底妆|妆面/, /这里有妆|那里没妆|东一块|一片有一片|有的地方没|斑斑驳驳/, '底妆 斑驳', 'manifestation'],
  [/脸颊|两颊|嘴角/, /浮皮|起屑|起小皮/, '起皮', 'near'],
  [/眼距|眼睛|两眼|双眼/, /隔.{0,6}远|离.{0,5}远|距.{0,5}宽|看起来.{0,4}远|分得开/, '偏宽眼距 眼妆', 'near'],
  [/眼距|眼睛|两眼|双眼/, /隔.{0,6}近|离.{0,5}近|距.{0,5}窄/, '偏窄眼距 眼妆', 'near'],
  [/眉毛|眉中|眉尾|眉头/, /断了|缺一|少一|有一块.{0,4}没|没长毛|稀疏/, '补空隙', 'near'],
  [/眉毛|眉头|眉妆/, /两条杠|两条线|方块|蜡笔|太浓|一条杠/, '黑线 太重', 'manifestation'],
  [/腮红/, /脏|猴屁股|太艳|两团|一大块/, '过重 色块', 'manifestation'],
  [/口红|唇釉|唇线/, /涂出|画出|越界|跑出|涂歪|不整齐/, '口红 溢色 出界', 'near'],
  [/下午|中午|傍晚|带妆/, /没妆|妆没|妆花|就花了|掉光|妆掉|掉了一半/, '脱妆 补妆', 'near'],
  [/下午|中午|傍晚/, /出油|油光|冒油/, '带妆 出油', 'related'],
  [/脸|妆容|五官/, /很平|太平|扁平|立体感/, '五官立体 修容 怎么画', 'related'],
  [/眼影/, /晕开|晕染|边缘有线|交界|晕不开/, '晕染 边界', 'near'],
  [/黑眼圈/, /遮|盖|淡化/, '眼下遮瑕', 'near'],
  [/定妆/, /怎么|如何|步骤|手法|教程|想学/, '散粉', 'related'],
  [/腮红/, /在哪|哪里|哪儿|打在/, '位置', 'variant'],
  [/妆前|粉底|防晒|保湿/, /起泥|卷成条|搓出屑|搓起泥/, '搓泥', 'near'],
  [/底妆|粉底/, /海棉/, '海绵', 'variant'],
  [/混油|混干/, /上妆|底妆|分开|分别/, '分区', 'related'],
  [/嘴唇|唇妆/, /太干|起屑/, '口红 干燥', 'near'],
]
const weights = { variant: .9, near: .75, manifestation: .6, related: .4 }
const dictionary = rules.map(([a,b,terms,type]) => [a.source,b.source,terms,type,weights[type]])
function normalize(text) {
  return String(text ?? '').normalize('NFKC').toLowerCase().replace(/[ \t]+/g,' ').trim()
    .replace(/([,;!?。])\1+/g,'$1').replace(/(?:呀|啊|啦|嘛|呐)+(?=[,;!?。]|$)/g,'')
}
function expand(text) {
  return rules.filter(([area, cue, terms]) => area.test(text) && cue.test(text)
    && !(terms === '怎么涂' && /一片一片|不匀|积粉|斑驳|卡粉/.test(text))
    && !(terms === '散粉' && /油皮|干皮|混油|混干|喷雾|粉饼/.test(text)))
    .map(([, , terms, type]) => ({ terms, type, weight: weights[type], source: 'catalog-v2' })).slice(0,4)
}

const skin = /混油皮?|混干皮?|油皮|干皮|混合皮/
const conditionOnly = /^(?:我|本人)?(?:是|属于|说的是)?(?:混油皮?|混干皮?|油皮|干皮|混合皮)$/
const negativePurchase = /(?:不(?:是想|要|想|用|需要)?|别)(?:再)?(?:给我)?(?:推荐|买|选购|购买)/
const productRequest = /(?:推荐|有没有|想买|选购|搭配).{0,18}(?:商品|产品|单品|遮瑕|粉底|眼影|口红|眉笔|气垫|散粉|腮红|眼线|睫毛膏)/
const notKnowledge = /喷漆|手术|整形|显示器|色域|股票|量子|物流|防伪码|库存|油画|火车票|施工|灌装|粒子共振|磁性眼影|生发|治疗脱发|诊断|用什么药|医疗|什么病|纹眉|植眉/
function planQuery(query, intent, { taskState, maxChars = 3200, maxEntries = 6, detailed = false, entities = {} } = {}) {
  const original = String(query ?? '')
  if (original.length > 16384 || ![maxChars,maxEntries].every(Number.isFinite)) throw new RangeError('query limits')
  const normalized = normalize(original)
  const parts = normalized.split(/[,;。!?\n]/).map(x => x.trim()).filter(Boolean)
  if (parts.length > 96) throw new RangeError('too many clauses')
  const excludedConditions = [], clauses = [], productTasks = []
  let common = ''
  for (const part of parts) {
    if (/不是|并非|别讲|不要再讲|不说/.test(part) && skin.test(part) && !/还是/.test(part)) {
      excludedConditions.push(part.match(skin)[0])
      if (!/怎么|如何/.test(part)) continue
    }
    if (/空气.{0,4}(?:干|潮)|天气|气温|湿度/.test(part) && !subjectsIn(part).length && parts.length > 1) continue
    if (conditionOnly.test(part)) { common = part.match(skin)[0]; continue }
    if (negativePurchase.test(part) && !/怎么|如何|为什么|教程/.test(part)) continue
    if (productRequest.test(part) && !negativePurchase.test(part)) {
      productTasks.push(part)
      if (!/怎么|如何|教程|教我|手法/.test(part)) continue
    }
    if (clauses.length && /搓泥|搓出泥|起泥/.test(clauses.at(-1)) && /结团|卷屑/.test(part) && !subjectsIn(part).length) {
      clauses[clauses.length-1] += part
      continue
    }
    if (/^(?:化妆|有妆)?(?:要|该|应该)?(?:怎么|如何)(?:处理|办|改善|补救|化|练|填|调整|增加|吸油)/.test(part) && clauses.length && !subjectsIn(part).length) {
      clauses[clauses.length-1] += part
    } else clauses.push(part)
  }
  const text = clauses.join('，').replace(/(?:我)?不是想买[^，；]*[，；]/g,'')
  const analysis = analyzeKnowledgeQuery(text, { taskState })
  if (analysis.questions.length > 24) throw new RangeError('too many goals')
  const questions = analysis.questions.map((q, i) => {
    const raw = q.matchText
    const inherited = common && /底妆|上妆|定妆|妆前|保湿/.test(raw) && !skin.test(raw) ? common : ''
    const direct = inherited + raw
    const expansions = expand(direct)
    const matchText = [direct,...expansions.map(x => x.terms)].join(' ')
    const unsafe = /破损|红肿|疼痛|刺痛|过敏/.test(raw.replace(/(?:没有|没|无)(?:红肿|破损|疼痛|刺痛|过敏)/g,''))
    const blocked = notKnowledge.test(raw) || ['product_fact','product_comparison','off_topic'].includes(intent)
      || /(?:口碑|促销|现价|净含量|多少毫升|多少克|活动价|售价|含酒精|持妆十二小时|现在有活动)/.test(raw)
    return { ...q, id: 'q'+i, direct, inherited, expansions, matchText, blocked, unsafe,
      subjects: [...new Set([...q.subjects,...subjectsIn(matchText)])] }
  })
  return { ...analysis, original, normalized, detailed, intent, questions, common, excludedConditions,
    constraints: { budget: extractSpendingLimit(normalized), excludeProducts: negativePurchase.test(normalized),
      excludedBrands: entities.excludedBrands ?? (taskState?.status === 'active' ? taskState.conditions?.excludedBrands || [] : []) },
    productIds: entities.productIds || [], category: entities.category || '',
    productTasks, mode: productTasks.length ? 'joint' : 'knowledge',
    maxChars: Math.min(7200,Math.max(0,Math.floor(maxChars))), maxEntries: Math.min(8,Math.max(0,Math.floor(maxEntries))) }
}
module.exports = { planQuery, expand, normalize, dictionary }
