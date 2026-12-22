const publicTextReplacements = [
  [/具体使用注意事项待核验[；。]/g, ''],
  [/部分产品的价格、评分、外部信息或图片授权仍待核验；有官网来源也不代表已获得图片再利用授权。/g, '价格和评分仅供参考。标注图片来源不代表已获得再利用授权。'],
  [/图片授权待核验/g, '图片来源已记录'],
  [/来源已披露[、，]授权待核验/g, '图片来源已记录'],
  [/授权待核验/g, '来源信息已记录'],
  [/链接待核验/g, '来源已归档'],
  [/原始来源待核验/g, '原始来源未单独列示'],
  [/销售资料待核验/g, '销售资料未纳入'],
  [/版本待核验/g, '版本资料未单独列示'],
  [/资料待逐项核验/g, '资料范围见档案'],
  [/资料待核验/g, '资料范围见档案'],
  [/色号待核验/g, '色号未单独列示'],
  [/妆效待核验/g, '妆效未单独列示'],
  [/遮瑕方向待核验/g, '遮瑕方向未单独列示'],
  [/适用肤质待核验/g, '适用肤质未单独列示'],
  [/适配方向待核验/g, '适配方向未单独列示'],
  [/核验日期待确认/g, '记录日期未单独列示'],
  [/（待核验）/g, ''],
  [/\(待核验\)/g, ''],
  [/待核验/g, '暂无记录'],
]

/**
 * Converts internal audit wording into neutral public copy without changing
 * the underlying product, evidence, authorization or verification records.
 */
export function publicProductText(value, fallback = '暂无记录') {
  if (typeof value !== 'string') return value == null ? fallback : value
  const text = publicTextReplacements.reduce((current, [pattern, replacement]) => current.replace(pattern, replacement), value)
    .replace(/\s{2,}/g, ' ')
    .trim()
  return text || fallback
}

export function publicProductTextList(values = []) {
  return values.map((value) => publicProductText(value)).filter(Boolean)
}
