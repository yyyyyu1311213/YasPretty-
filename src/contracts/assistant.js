/**
 * 小Y契约依据 server/schemas.cjs、server/app.cjs、XiaoYAssistant.jsx。
 * JSDoc 的 [field] 表示可缺省（field?）；显式空值另用 | null 表示。
 */

/**
 * 小Y当前对话画像，可为 {}；与标准 UserProfile 独立，不合并或改名。
 * features/assistant/hooks/useAssistant.js 通过 lib/storage/ 保存此画像；此处不定义读写或迁移。
 * @typedef {object} AssistantProfile
 * @property {string} [skin]
 * @property {string} [finish]
 * @property {string} [scene]
 * @property {number} [budget] 有限数字，0–100000，不是表单字符串。
 * @property {string} [category]
 * @property {string} [coverage]
 * @property {string} [tone]
 * @property {string} [city]
 */

/**
 * API 历史消息发送角色、正文、近期商品 ID 及有界的引导/入门进度。
 * @typedef {object} ConversationMessage
 * @property {'user' | 'assistant'} role
 * @property {string} content 去除首尾空白后 1–4000 字符。
 * @property {string[]} [productIds] 最多 3 个既有商品 ID，按回答顺序；仅助手消息参与指代定位。
 * @property {GuidedQuestion} [question]
 * @property {BeginnerContext} [beginnerContext] 仅助手消息携带，不是长期画像。
 * @property {string[]} [focusProducts] 已由服务端验证的当前商品顺序。
 */

/**
 * @typedef {object} AssistantRequest
 * @property {true} [useSiteRules] 不转发至第三方服务。
 * @property {string} query 去除首尾空白后 1–2000 字符。
 * @property {ConversationMessage[]} [messages] 省略时服务端使用 []，最多 12 条。
 * @property {AssistantProfile} [profile] 省略时服务端使用 {}。
 * @property {Array<{productId:string,preference:'prefer'|'less'}>} [productPreferences] 当前本人请求的同分排序偏好，最多20项。
 * @property {TaskState} [taskState] 匿名会话的有界任务快照。
 * @property {import('./visualAnalysis.js').VisualAnalysisContext} [visualAnalysis] 当前页面会话内的可选视觉摘要；仅含白名单特征，不含照片、关键点或网格。
 */

/**
 * 小Y响应的引用；与 ProductSource 的字段及日期精度不同。
 * @typedef {object} AssistantSource
 * @property {'web' | 'knowledge' | 'weather' | 'product'} kind 服务端解析后总是存在。
 * @property {string} title
 * @property {string | null} url product 内部归档可以为空，不将内部证据路径当作 URL。
 * @property {string} publisher 未提供发布方时服务端补 ''。
 * @property {string | null} accessedAt 外部来源为 ISO 日期时间；product 继承原核验日期，缺失为 null。
 * @property {string} [id] product 来源标识。
 * @property {string} [productId] product 的稳定 ID。
 * @property {string} [version] 来源适用的产品版本。
 * @property {string | null} [sku] 未明确记录时为 null。
 * @property {'recorded' | 'pending' | 'unknown' | 'conflict'} [status] 证据状态，不升级原数据核验结论。
 * @property {string} [evidenceLabel] 对用户可读的归档说明，不包含内部文件路径。
 * @property {string[]} [supports] 支持本次回答的字段。
 * @property {string[]} [limitations] 来源和核验范围限制。
 */

/**
 * POST /api/assistant 的实际成功响应，含 app.cjs 添加的 ok。
 * @typedef {object} AssistantResponse
 * @property {string} [traceId] 本次运行的服务端排查编号，与开发问题 issueId 无关。
 * @property {string} [requestId] 网关请求编号。
 * @property {true} ok
 * @property {string} answer API 原文，可能含 [[PRODUCT:id]] 标记；不是 UI 的 text。
 * @property {AssistantSource[]} sources 无来源时为 []。
 * @property {boolean} usedWebSearch 是否使用智谱联网检索；weather 回答可为 false。
 * @property {'model' | 'knowledge' | 'search' | 'weather' | 'clarification' | 'local'} answerMode
 * @property {string} [intent] 服务端判定的本次意图，不写入本地存储。
 * @property {string | null} model 非模型回答或无模型名时为 null，不是 UI 处理后的 ''。
 * @property {Array<{question: string, intent: string, status: 'answered'|'partial'|'unavailable'|'clarification', knowledgeIds: string[], productIds: string[], missing: string[], answerMode?: 'model'|'knowledge'|'search'|'weather'|'clarification'|'local', usedWebSearch?: boolean, retrievalStatus?: 'not_requested'|'not_configured'|'searched'|'source_verified'|'source_excerpt_fallback'|'no_sources'|'sources_rejected'|'search_failed'|'source_conflict'|'budget_exceeded', attribution?: Array<{kind: string, status: string, label: string, sourceNumbers: number[]}>, sourceCount?: number, sources?: AssistantSource[]}>} [coverage] 当前响应的逐项覆盖、检索状态和来源，不发送到历史请求。
 * @property {import('./makeupPlan.js').KnowledgeEvidence[]} [knowledgeEvidence] 通用知识的版本、复核日期、适用条件与来源，不证明具体产品事实。
 * @property {GuidedQuestion} [guidedQuestion] 有界的聊天点选问题；肤质观察含路线最多五轮，网络失败时复用同一纯规则。
 * @property {BeginnerContext} [beginnerContext] 用于建议后的下一步追问，切换话题不沿用。
 * @property {DialogueDecision} dialogueDecision 先回答、按需追问的服务端决策，不写入长期画像。
 * @property {TaskState} [taskState] 服务端接受本轮后的下一状态。
 */

/**
 * @typedef {object} TaskState
 * @property {1} schemaVersion
 * @property {string} taskId
 * @property {number} revision
 * @property {'active'|'awaiting_input'|'paused'|'completed'} status
 * @property {'self'|'other'|'unknown'} subject
 * @property {{intent: string, category: string}} goal
 * @property {Object<string, string|number|boolean|string[]>} conditions
 * @property {Object<string, {source: 'explicit'|'profile'|'inferred', scope: 'task'|'profile', modifiedRevision: number}>} conditionMeta
 * @property {string[]} focusProducts
 * @property {{kind: string, prompt: string, awaiting: boolean}|null} pending
 * @property {{flow: string, step: number, completed: string[]}} progress
 * @property {{question?: GuidedQuestion, beginnerContext?: BeginnerContext}|null} [continuation] 有界续接上下文，插问后使用，结束时删除。
 * @property {{role:string, topic:string, displayed:string[], city:string, day:string, planSteps:string[], aside:boolean, attempts:number}} [dialogue] 旧版可缺省，按受控 ID 顺序解析。
 * @property {TaskState|null} suspended 非递归的可恢复快照。
 */

/**
 * @typedef {object} DialogueDecision
 * @property {'xiaoy-dialogue-v2'} schemaVersion
 * @property {'YAS-2026-0065'} issueId
 * @property {'answer-first-v1'} flowVersion
 * @property {'answer'|'answer_with_assumption'|'ask_one'|'followup_offer'|'safety'|'clarification'} decisionMode
 * @property {string} intent
 * @property {number} confidence
 * @property {string[]} missingFields
 * @property {string[]} assumptions
 * @property {'natural_refinement'|'daily_makeup'|'neutral_makeup'|'unspecified'} routePreference
 * @property {boolean} interruptedFlow
 * @property {string} reason
 * @property {object[]} sources
 * @property {string} createdAt ISO 时间，服务端同时提供 timezone
 * @property {'Asia/Shanghai'} timezone
 * @property {string} [followupOffer]
 */

/** @typedef {{flowId: string, step: number, route: 'men'|'women'|'general'|'skin'|'plan'|null, selections: string[], initialQuery?: string, updates?: string[], options: Array<{label: string, value: string}>}} GuidedQuestion */

/** @typedef {{version: 1, initialQuery: string, route: 'men'|'women'|'general'|'skin'|'plan', goal: 'goal-base'|'goal-brow'|'goal-eye-lip'|'goal-daily', time: 'time-five'|'time-ten'|'time-learn'|null, updates: string[], conditions?: Omit<AssistantProfile, 'city'> & {excludedBrands?: string[]}, lastStep: 'base'|'brow'|'eye-lip'|'daily'|'color'|'finish'|'done'}} BeginnerContext */

/**
 * 小Y界面和当前本地消息值；不包含 localStorage 的版本包装。
 * @typedef {object} AssistantMessage
 * @property {string} [traceId] 随原版本化消息保存，旧消息可缺省，不发送给模型。
 * @property {string} [requestId]
 * @property {string} id
 * @property {'user' | 'assistant'} role
 * @property {string} content
 * @property {string[]} productIds 无关联产品时为 []。
 * @property {AssistantSource[]} [sources] 欢迎消息省略；createMessage 无来源时写入 []。
 * @property {GuidedQuestion} [question] assistant 消息可附服务端点选问题；user 消息不带选项元数据。
 * @property {BeginnerContext} [beginnerContext] 随原版本化消息保存，重置时一起清除；不写入画像。
 * @property {boolean} [skinGuidance] 从既有知识证据派生的展示标记；折叠观察依据与局限，不保存肤质推断到画像。
 * @property {{text: string, selectedValue: string, questionId: string, kind?: 'followup'}} [retry] 失败选择/追问的本地重试信息；不发往 API，不表示本轮已完成。
 */

/**
 * /api/assistant 和 /api/makeup-plans 的公开错误响应（errors.cjs）。
 * @typedef {object} ApiErrorResponse
 * @property {false} ok
 * @property {object} error
 * @property {string} error.code
 * @property {string} error.message
 * @property {string} error.requestId
 * @property {string} [error.traceId]
 * @property {Array<{path: string, message: string}>} [error.details] schema 输入失败时返回的字段问题。
 */

export {}
