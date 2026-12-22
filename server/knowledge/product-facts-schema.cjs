const { z } = require('zod')

const fieldLabels = {
  specification: '规格记录', netContent: '净含量', packagingContents: '包装内容', saleUnit: '正装/销售单元',
  fullSize: '收录规格', refill: '替换芯', setContents: '组合套装', usageDuration: '可用天数', price: '历史参考价',
  ingredients: '成分', promotion: '促销', launch: '上市信息', reviews: '口碑', purchaseLink: '淘宝购买链接', shelfLife: '保质期', efficacy: '功效证据',
  category: '品类', skins: '适用肤质记录', finish: '妆效记录', coverage: '遮瑕记录',
  wear: '参考持妆记录', shades: '色号记录', origin: '产地记录', businessEntity: '经营主体', officialStoreName: '官方店铺名称', officialStoreFlag: '官方店铺标记', verificationDate: '核验日期', cautions: '注意事项',
}
const archiveLabels = { filingName:'备案摘要名称', filingNumber:'备案或注册编号', filingDate:'备案日期', manufacturer:'生产企业',
  registrant:'备案人', responsible_entity:'境内责任人', dosage_form:'备案剂型', application_site:'使用部位',
  usage_method:'使用方式', versions:'备案变体', ingredientScope:'成分资料范围', texture:'质地记录', form:'商品形式', palette:'颜色数', tip:'笔头或线条', waterproof:'页面防水标注', scenes:'场景参考' }
const factFieldSchema = z.enum([...Object.keys(fieldLabels), ...Object.keys(archiveLabels)])
const statusSchema = z.enum(['recorded', 'pending', 'unknown', 'conflict'])
const dateSchema = z.union([z.string().date(), z.string().datetime()]).nullable()
const evidenceSchema = z.object({
  id: z.string().min(1), title: z.string().min(1).max(300), publisher: z.string().max(200),
  accessedAt: dateSchema, status: statusSchema, url: z.string().url().nullable(),
  location: z.string().max(2000), label: z.string().max(300), limitations: z.array(z.string().max(500)).max(8),
}).strict()
const factRecordSchema = z.object({
  productId: z.string().min(1).max(120), version: z.string().min(1).max(400), sku: z.string().max(120).nullable(),
  field: factFieldSchema, value: z.string().max(2000).nullable(), status: statusSchema,
  verifiedAt: dateSchema, evidence: z.array(evidenceSchema).max(4), limitations: z.array(z.string().max(500)).max(8),
}).strict().superRefine((record, context) => {
  if (record.status === 'recorded' && record.value !== null && (!record.verifiedAt || !record.evidence.length || record.evidence.some((evidence) => evidence.status !== 'recorded'))) {
    context.addIssue({ code: 'custom', message: 'Recorded facts require dated supporting evidence' })
  }
})
// This is an assistant-only citation. Internal archive locations never become URLs.
const assistantProductSourceSchema = z.object({
  kind: z.literal('product'), id: z.string().min(1).max(240), productId: z.string().min(1).max(120),
  version: z.string().min(1).max(400), sku: z.string().max(120).nullable(),
  title: z.string().min(1).max(300), publisher: z.string().max(200), url: z.string().url().nullable(),
  accessedAt: dateSchema, status: statusSchema, evidenceLabel: z.string().max(300),
  supports: z.array(z.string().max(60)).max(24), limitations: z.array(z.string().max(500)).max(8),
}).strict().refine(s=>!s.url || !!officialItemUrl(s.url) || (!s.sku && matchesManualUrl(s.productId,s.version,s.url)))

const { directItem:officialItemUrl, matchesManualUrl } = require('../../src/data/product-policy.js')

function matchesProductItemUrl(value, authorization) {
  if (authorization && !authorization.sku && value===authorization.url
    && matchesManualUrl(authorization.productId,authorization.version,value)) return true
  const canonical = officialItemUrl(value)
  if (!canonical || !authorization || canonical !== authorization.url) return false
  const url = new URL(value)
  const skuIds = url.searchParams.getAll('skuId')
  return url.searchParams.getAll('id').length === 1 && skuIds.length <= 1
    && (!skuIds.length || skuIds[0] === authorization.sku)
}

module.exports = { fieldLabels, archiveLabels, factFieldSchema, factRecordSchema, assistantProductSourceSchema, officialItemUrl, matchesProductItemUrl }
