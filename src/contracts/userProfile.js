/**
 * 标准画像：对应 server/schemas.cjs 的 userProfileSchema 解析结果。
 * 所有默认字段在解析后均存在；请求中省略字段的语义见 MakeupPlanRequest。
 * 与小Y的 AssistantProfile 独立，不接受表单预算字符串。
 *
 * @typedef {object} UserProfile
 * @property {'油皮' | '混油皮' | '干皮' | '混干皮' | '敏感肌' | 'unknown'} skinType
 * @property {string[]} [skinPreferences] 当前任务日常观察支持的肤质范围，不等于明确自述。
 * @property {boolean} [sensitive] 当前任务明确的敏感限制。
 * @property {'self_reported' | 'unknown'} skinTypeSource
 * @property {'冷调' | '中性调' | '暖调' | 'unknown'} undertone
 * @property {string[]} finishPreferences 无偏好时为 []，最多 4 项。
 * @property {string[]} concerns 无关注项时为 []，最多 6 项。
 * @property {number} budgetTotal 整套总预算，有限数字 0–100000，最多两位小数，旧版未区分模式时 0 表示未填写。
 * @property {'limited'|'legacy'|'unlimited'} [budgetMode] limited 时 0 表示显式零元。
 * @property {number} [itemBudget] 所有商品的单品上限。
 * @property {number} [baseBudget] 仅限制底妆步骤，与单品上限同时生效。
 * @property {'legacy'|'preference'} [finishMode] 妆效偏好是否按软条件处理。
 * @property {string[]} [requiredFinishes] 明确要求的妆效。
 * @property {Array<{productId:string,preference:'prefer'|'less'}>} [productPreferences] 本人确认的当前反馈，最多20项，仅作同分排序。
 * @property {'新手' | '熟练' | '进阶' | 'unknown'} skillLevel
 * @property {string[]} excludedBrands 无排除项时为 []，最多 12 项。
 * @property {string[]} sensitivities 无自述敏感项时为 []，最多 8 项。
 * @property {string} city 未提供时为 ''。
 */

export {}
