// One vocabulary for route intent -> knowledge topics. Topic affinity never creates a hit.
const { vocabulary } = require('./entries/index.cjs')
const { BROW_TOPIC } = require('./brow-topic.cjs')
const intentTopics = Object.freeze({
  beauty_knowledge: ['makeup_tutorial', 'makeup_technique', 'makeup_knowledge', 'makeup_tip', 'makeup_style', 'skin_profile_guidance', 'skin_safety', 'claims'],
  makeup_plan: ['makeup_tutorial', 'makeup_technique', 'makeup_tip', 'makeup_style'],
  plan_adjustment: ['makeup_tutorial', 'makeup_technique', 'makeup_tip', 'makeup_style'],
  unsupported_sensitive: ['skin_safety', 'claims'],
  external_question: ['skin_profile_guidance'],
})

const { normalizations: aliases } = require('./knowledge-aliases.cjs')

const questionTerms = Object.freeze({
  'mens-natural-routine': [['男生'], ['化妆', '淡妆', '自然妆', '整体妆容'], ['入门', '第一步', '步骤', '教程', '流程', '怎么', '如何', '整体', '干净', '有型', '立体']],
  'makeup-step-progression': [['眉毛','眉眼','眼妆'], ['画完','完成'], ['下一步','接下来','还可以画','然后呢']],
  'mens-natural-base': [['男生', '胡须', '胡茬'], ['底妆', '遮瑕', '粉底', '积粉', '卡粉'], ['怎么', '如何', '教程', '步骤', '自然', '积粉', '卡粉']],
  'mens-natural-brows': [['眉毛', '眉形', '眉妆', '画眉'], ['怎么', '如何', '教程', '步骤', '整理', '补', '有型']],
  'mens-subtle-contour': [['修容', '鼻影', '五官立体'], ['怎么', '如何', '教程', '步骤', '晕染']],
  'mens-skin-variation': [['男生'], ['肤质', '皮肤', '油皮'], ['研究', '资料', '差异', '都是', '都一样', '都相同', '护理', '厚', '区别']],
  'shaving-and-makeup': [['剃须', '胡须倒长'], ['上妆', '化妆', '底妆', '护理', '怎么', '如何']],
  'makeup-hygiene': [['彩妆', '化妆', '刷具', '化妆刷', '卸妆'], ['卫生', '清洁', '共用', '洗', '致痘', '注意']],
  'mens-makeup-evidence': [['男生'], ['化妆', '妆容', '淡妆', '对比度'], ['研究', '证据', '实验', '科学', '对比度']],
  'face-proportions-boundary': [['黄金比例', '三庭五眼', '五官比例', '完美脸型', '人脸比例', '五官'], ['研究', '资料', '标准', '必须', '美', '科学', '可靠', '是什么']],
  'selfie-perspective-boundary': [['自拍', '镜头', '人脸照片'], ['鼻子', '畸变', '比例', '距离', '五官', '失真']],
  'self-reported-skin-type': [['肤质', '油皮还是干皮', '全脸起皮', '全脸出油', '两颊干'], ['判断', '分辨', '测试', '观察', '知道', '怎么']],
  'acne-prone-makeup-and-referral': [['痘', '痘印'], ['怎么办', '怎么遮', '遮', '化妆', '上妆', '遮瑕', '修饰', '处理', '遮住', '能好吗']],
  'skin-reaction-safety': [['新产品', '新化妆品', '局部试用', '敏感', '刺痛', '红肿', '不适', '过敏'], ['试', '用', '处理', '怎么办', '不适']],
  'cosmetic-claim-boundary': [['功效', '宣称', '治疗', '治愈', '疗效'], ['边界', '保证', '能', '是', '区别']],
  'foundation-application-basics': [['粉底', '底妆', '气垫'], ['涂', '上妆', '上脸', '上底妆', '上粉底', '用', '画', '步骤', '教程', '轻薄', '太厚', '面具']],
  'foundation-shade-and-undertone': [['色号', '试色', '冷暖', '明度', '粉底'], ['选', '试', '冷暖', '灯光', '自然光', '颜色', '匹配']],
  'makeup-basics-framework': [['美妆', '化妆', '底妆'], ['知识', '基础', '原理', '是什么']],
  'concealer-and-foundation-order': [['遮瑕'], ['顺序', '先', '后', '眼下', '叠', '用', '局部']],
  'brush-and-tool-selection': [['刷具', '化妆刷', '海绵', '粉底刷', '工具'], ['选', '用', '比较', '还是', '区别']],
  'oily-skin-base-and-setting': [['油皮', '混油', '出油'], ['定妆', '持妆', '脱妆', '鼻', '底妆']],
  'quick-everyday-makeup': [['通勤', '日常妆', '化妆', '妆'], ['快速', '时间少', '简化', '省', '分钟']],
  'soft-glam-style-language': [['softglam', '柔和浓妆', '柔雾妆', '美妆风格', '妆容风格']],
  'glowy-makeup-style-language': [['水光', '清透', '光泽', '韩女妆', '美妆风格', '妆容风格']],
  'patchy-base-adjustment': [['粉底', '底妆', '气垫'], ['卡粉', '起皮', '斑驳', '浮粉']],
  'foundation-and-cushion': [['粉底'], ['气垫'], ['区别', '不同', '是什么']],
  'contour-contrast-visual-perception': [['修容', '高光', '阴影', '轮廓', '面部明暗'], ['怎么', '如何', '脸型', '观感', '立体', '影响', '改变', '真实']],
  'eyebrow-eye-face-perception': [['眉毛', '眉形', '眉型', '眉眼', '眉峰'], ['怎么', '如何', '影响', '建议', '男生', '脸型', '眼睛', '观感']],
  'eyebrow-social-impression-boundary': [['眉毛', '眉形', '挑眉', '眉压眼'], ['显凶', '严肃', '气质', '人格', '表情', '温柔']],
  'face-eye-shape-makeup': [['眼型', '杏仁眼', '偏圆眼型', '细长眼型', '上扬眼型'], ['怎么', '如何', '教程', '步骤', '风格', '眼妆', '化妆']],
  'face-eye-spacing-makeup': [['眼距', '偏窄眼距', '偏宽眼距'], ['怎么', '如何', '教程', '步骤', '眼妆', '化妆', '眼影']],
  'face-brow-shape-makeup': [['眉形', '平直眉', '平眉', '弯眉', '上扬眉', '挑眉'], ['区别', '不同', '怎么', '如何', '教程', '步骤', '风格', '画', '化妆']],
  'face-nose-width-makeup': [['鼻翼', '鼻翼宽度', '鼻翼偏宽', '鼻翼偏窄'], ['怎么', '如何', '教程', '步骤', '修容', '鼻影', '化妆']],
  'face-lip-shape-makeup': [['唇形', '上唇相对饱满', '上下唇比例', '下唇相对饱满', '厚唇', '薄唇'], ['怎么', '如何', '教程', '步骤', '口红', '唇妆', '化妆']],
  'face-shape-makeup-layout': [['脸型', '圆脸', '方脸', '椭圆脸', '长脸', '偏长脸'], ['怎么', '如何', '教程', '步骤', '妆容', '腮红', '修容', '化妆']],
})

function normalizeKnowledgeText(value) {
  return aliases.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement),
    String(value || '').normalize('NFKC').toLowerCase().replace(/\s+/g, ''))
}
// Normalize only the controlled vocabulary ahead of time. Never cache user input.
const normalizedTerms = Object.fromEntries(Object.entries(questionTerms).map(([id, groups]) =>
  [id, groups.map(group => group.map(normalizeKnowledgeText))]))

function topicsForIntent(intent) {
  return intentTopics[intent] || (Object.values(intentTopics).some((topics) => topics.includes(intent)) ? [intent] : [])
}
// Do not let a generic tutorial displace a specific correction, feature or tool question.
const excludedContexts = {
  'strip-off': /嫁接|不明|不知道.*胶|粘牢|粘住|卸不掉|撕不下|磁吸|磁性/,
  'liner-start': /不会画眼线.*眼妆|无眼线|内眼线|黏膜|粘膜|画歪|太粗|不对称/,
  'touch-up': /工具|只有|睫毛|眼线|眼影|口红|唇妆|唇色|鼻托|眼镜|鼻翼|鼻头|遮瑕|没带|没有气垫|没有散粉/,
  'blush-start': /脸型|圆脸|长脸|方脸|椭圆脸|太重|过重|下手|不对称/,
  'shadow-map': /眼型|杏仁眼|圆眼|细长眼|眼距|单色|双色|三色|显脏|晕染不|飞粉|落粉/,
  'base-brush': /清洁|洗|消毒/,
  'set-powder': /清洁|洗|消毒|补妆|没带|没有|定妆喷雾/,
  'base-cushion': /补妆|粉扑.*洗/,
  'prep-oily': /不是油皮|并非油皮/,
  'eye-remove': /假睫毛|嫁接|去掉.*步骤/,
  'lash-coat': /卸|结块|一坨|粘|蹭|沾|异味|干了/,
  'conceal-under': /痘印|局部点遮/,
  'lip-edge': /唇形|厚唇|薄唇/,
  'set-dry': /油皮|混油/,
  'lash-mark': /入眼|进眼/,
  'touch-dry': /妆前/,
  'blush-liquid': /哪款|品牌|注意事项/,
  'base-mask': /面具舞会|面具制作|万圣节|道具/,
  'touch-oil': /妆前|洗脸|洁面/,
  'lip-even': /唇形|厚唇|薄唇|饱满|吃饭|餐后|补色|掉色|起屑|起皮|溢色|擦掉|擦干净/,
  'liner-types': /内眼线|黏膜|粘膜/,
  'shadow-single': /不想画眼影|不画眼影|[两二三四五2-5](?:种|个)?颜?色|双色/,
  'remove-base': /眼妆|唇妆|睫毛|口红/,
  'routine-order': /不想|太多|压力|焦虑|嫌烦/,
  'prep-mixed': /定妆/,
  'color-tone': /眼影.*搭配(?!.*腮红|.*唇)/,
}
function matchesQuestion(entryId, query) {
  // Keep the original words here. Global normalization folds e.g. 散粉 into 定妆.
  const rule = vocabulary.get(entryId)
  if (rule) {
    const raw = String(query).normalize('NFKC').toLowerCase().replace(/\s+/g, '')
    if (/生发|植眉|纹眉/.test(raw)) return false
    if (excludedContexts[entryId]?.test(raw)) return false
    return raw.includes(rule.title) || rule.groups.every(group => group.some(term => raw.includes(term)))
  }
  const text = normalizeKnowledgeText(query)
  if (entryId === 'mens-natural-brows' && BROW_TOPIC.test(text) && !/眉眼距离|眉眼间距/.test(text) && !/平直眉|平眉|弯眉|上扬眉|挑眉/.test(text) && /怎么|如何|怎样|教程|步骤|整理|补/.test(text)) return true
  return Boolean(normalizedTerms[entryId]?.every(group => group.some(term => text.includes(term))))
}
module.exports = { excludedContexts, intentTopics, topicsForIntent, normalizeKnowledgeText, matchesQuestion }
