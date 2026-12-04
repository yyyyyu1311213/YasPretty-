// Retrieval vocabulary, not user memory or newly verified knowledge content.
const aliasVersion = 'knowledge-aliases.v1'
const normalizations = Object.freeze([
  [/男士|男性/g, '男生'], [/眉型/g, '眉形'], [/刮胡子|刮胡须/g, '剃须'],
  [/美妆蛋|粉扑|海棉/g, '海绵'], [/刷子/g, '刷具'], [/打底|铺底妆?/g, '上底妆'],
  [/妆面很脏|底妆很脏|妆很脏/g, '底妆斑驳'],
  [/黑眼圈/g, '眼下遮瑕'], [/浮粉|斑驳|结块/g, '卡粉'], [/掉皮|脱屑/g, '起皮'],
  [/泛油光|油光|冒油|油得快/g, '出油'], [/压粉|扑粉|蜜粉|散粉/g, '定妆'],
  [/冷暖肤色|冷暖色调/g, '冷暖'], [/赶时间|赶车|来不及/g, '时间少'],
  [/玻璃肌|发亮|透亮/g, '光泽'], [/差异|差别|有何不同/g, '区别'],
  [/杏仁眼型/g, '杏仁眼'], [/宽眼距/g, '偏宽眼距'], [/窄眼距/g, '偏窄眼距'],
  [/圆眼/g, '偏圆眼型'], [/长脸/g, '偏长脸'],
])
const medicalExclusions = /治疗|疾病|什么病|得病|脱发|生发|长出来|长回来|药物|用药|什么药|米诺地尔|植眉|纹眉/
const knowledgeAliases = Object.freeze([
  {
    id: 'brow-gaps', knowledgeId: 'mens-natural-brows', version: aliasVersion, topic: 'brows',
    patterns: [/眉毛|眉尾|眉头|眉中/, /空隙|缺(?:了|一|块|口)|空(?:了|一|块)|断(?:开|续|断)|少(?:了|一)/],
    exclude: medicalExclusions,
    conditions: '讨论眉毛局部空隙的彩妆修饰；仅说稀疏不默认要求教程，不回答生发或病因。',
    sampleIds: ['A01', 'A02', 'A11'],
  },
  {
    id: 'beard-residue', knowledgeId: 'mens-natural-base', version: aliasVersion, topic: 'base',
    patterns: [/胡(?:子|须|茬)/, /粉底|底妆|积粉|卡粉|粘.{0,6}粉|沾.{0,6}粉|挂.{0,6}粉|都是粉/],
    exclude: medicalExclusions,
    conditions: '胡须区域的彩妆残留；没有底妆或粉体线索的皮屑不推断为积粉。',
    sampleIds: ['A03', 'A04', 'A12'],
  },
  {
    id: 'uneven-base', knowledgeId: 'patchy-base-adjustment', version: aliasVersion, topic: 'base',
    patterns: [/粉底|底妆|气垫/, /皮屑|一块一块|一片一片|斑斑驳驳|不匀|堆(?:在|成)|搓(?:成|出)/],
    exclude: medicalExclusions,
    conditions: '已明确上底妆后的不均匀或堆积，只提供既有用量调整，不据描述诊断成因。',
    sampleIds: ['B18', 'B19', 'B20'],
  },
])

function matchingAliases(entryId, text) {
  return knowledgeAliases.filter((rule) => rule.knowledgeId === entryId
    && rule.patterns.every((pattern) => pattern.test(text)) && !rule.exclude.test(text))
}
module.exports = { aliasVersion, normalizations, knowledgeAliases, matchingAliases, medicalExclusions }
