# 小Y RAG 专项阶段 1 · 能力审计与评测基线

**R.111 · done / 人工验收通过**。项目负责人于 2026-12-21 明确确认整体验收并授权归档到 `dev`。阶段 2 未实施、未获授权，没有新的专项 `current`。参见[专项总计划](xiaoy-rag-implementation-plan.md)、[运行结果](xiaoy-rag-evaluation-results.md)、[复跑与问题清单](xiaoy-rag-evaluation-guide.md)、[知识矩阵](xiaoy-rag-knowledge-coverage.md)、[商品报告](xiaoy-rag-product-field-coverage.md)。

2026-12-18 21:59 北京时间首次核对，22:26:37 中断续作再次 git fetch origin dev。dev、HEAD、origin/dev 与远端均为 5fd88542c7f1b3a4272914769d6055884dcc9603，差异 0/0，初始工作树与索引干净，续作仅有本轮变更。15 个 arch-stage-00～14 本地与远端对象及解引用一致，包括历史产品标签 13。Git 命令仅进程级设 GIT_CONFIG_COUNT=0 绕过本机注入配置错误，未更改仓库配置。

[正确性修复专项](agent-correctness-repair.md)于北京时间 10:50 人工核验通过，原报告 c9a17eaa 是实施前基线。5fd8854 的提交记录对应 YAS-2026-0078。原失败与修复史、既有测试均保留。此次不重复请求验收，不据新表达缺陷推断旧用例回归。

## 对普通用户意味着什么

小Y可以按预算等条件筛选站内商品、对比、追问规格与出处、解释部分美妆手法、基于自述生成整套方案，并在信息不足时澄清或降级。可携带合成视觉摘要追问，未验证识别质量。无 Key 可读本地知识和事实、生成规则方案，真正无匹配的部分问题会返回受控错误。页面断网还会失去服务端整套校验。工作台可改条件重新生成，聊天没有可靠的原方案局部编辑能力。

最应先核查的是 W014、W015 的工具边界，W012 的时效证据，P019 的主体残留，以及 F025 的默认 SKU 链接。T023 表明知识已召回仍可能交给错误流程。T008 和 T009 需要先审内容。按“空召回数”直接扩库会混淆这些原因。

## 从入口到结果

以下为源码审查。前端路径相对 src/features/，网关为 server/app.cjs，服务路径相对 server/services/，知识模块相对 server/knowledge/。既有测试名在对应模块目录，后缀 .test.js 或 .test.jsx。末列才是本轮观测，自动执行记录见运行指南。

| 用户任务与入口 | 实际路径及限制 | 既有回归 | 本轮新增证据 |
|---|---|---|---|
| 主站小Y聊天 | src/App.jsx → assistant/components/XiaoYAssistant.jsx → hooks/useAssistant.sendMessage → assistantApi.requestAssistant → POST /api/assistant。发送最近八条有界消息、画像、任务和可选视觉摘要。网关校验、限流、日额度、断连 signal | useAssistant、assistantApi、server/app | 两视口真实 HTTP，T001 与 T023 走不同分支。离线由既有页面套件验证 |
| 工作台创建与调整 | makeup-plan/hooks/useMakeupPlan.createPlan → makeupPlanUtils.toPlanPayload → makeupPlanApi → POST /api/makeup-plans → makeup-plan-service.create。表单修改重新生成。网关没有独立 adjust 路由。聊天 plan_adjustment 提示去工作台，不应宣称局部保存成功 | useMakeupPlan、makeupPlanApi、makeup-plan-correctness | M001、M007～020 的结构输入各跑一次服务，另测 5 条调整表达。M002 无 Key 时未到引导 |
| 分题、意图、参数 | assistant-service.execute/answerOne → assistant/questions、intent-router.intentRouter、parameters.extractParameters/extractGuidedParameters，调用前端 profileUtils 自述规则。intent-contract 与 research-policy 决定联网，不能用最终 intent 倒推唯一初始路由 | assistant/assistant、research-policy、manual-correctness-regression | R004 有候选但转 external_question。W014 越界调用合成搜索，W012 没走搜索 |
| 任务、主体与指代 | assistant/task-context.js 与 task-state.js（前端）准备、暂停、恢复、更新 revision。服务端也导入这些模块，并用 assistant/product-resolver.cjs 结合消息和 focusProducts。前端成功后接收状态，失败保留可重试快照 | task-state、useAssistant、manual-correctness-regression | P001 等 5 个带目标的指代断言符合。P019 触发澄清但保留原肤质与焦点，P023 改预算后仍回答商品 |
| 商品资料与来源 | src/data/products.js + product-verification.js → product-facts-adapter → product-facts-index.read/productLink → assistant/fact-query、fact-answer、controlled-product-source、product-research-policy。价格为历史记录，显式选择器不匹配不借值。自然语言能否提取选择器另测 | 两处 product-facts、manual-correctness-regression | F009 等 6 个 unknown 项返回非完整状态，F025 无明确编号仍返回默认链接 |
| 推荐与评分 | assistant/tools.selectRecommendations 先过滤可推荐、品类、品牌、预算、肤质及特定否定，素颜霜跳过肤质硬筛。按 evidence 数排序，持妆问题再按 wear 排，取前三。工作台 makeup-plan-rules.matchesHardConditions 另查肤质、妆效和排除品牌。scoreCandidate 从 44 起，肤质、妆效、场景、时长、预算余量、代表色分别最多加 20、16、10、7、5、5 | tools、makeup-plan-correctness、assistantUtils | 24 组结构过滤，实际有返回商品的 13 组均未越过指定条件。R026 的第三个比较对象需另判。不能据此声称全局最优 |
| 总预算与候选 | makeup-plan-service.selectCandidates、buildSteps 与 makeup-plan-rules.validatePlanBusiness。按步骤选择，主选 ID 去重以分合计，0 为不限，每个备选单独替换复算。可选轻修容不配商品 | makeup-plan-correctness | 15 套均未违反预算、合法候选或步骤，12 套候选取舍出现空时长，另见浏览器 matte500 |
| 知识召回与方案知识 | knowledge-query 分题和排除，knowledge-topics/knowledge-aliases 门控，beauty-knowledge.searchKnowledge 按关键词、标题、别名、双字片、用途排序，先取各题第一项。单题 3200 字符/6 条，compound-answer 共享 7200/8，有安全预留时 6200/7。plan-knowledge 另按场景和肤质取最多 4 条、4200 字符，映射到步骤 | knowledge-retrieval、beauty-knowledge、mens-makeup | T034 三目标，T035 零预算，U009 排除。T022 服务改写后成功。所有 15 套附有可解析的知识 ID |
| 工具、超时与取消 | assistant/execution.createExecutionPlan、scope.run/sync、tool-registry.bindProvider 约束依赖、输入输出、来源与尝试次数。聊天默认 45 秒，模型 4、搜索 3、天气 6、外部合计 10、本地 64。当前仍有 providers/weather-provider.cjs 独立实现，与长期统一目标存在差异。工作台独立 POST 未走同一聊天执行器 | execution、tools、server/app | S016～018 使用零截止、预取消、本地额度为零，三种错误码均符合。未以此证明真实上游中途取消 |
| 模型、修复与校验 | assistant/response 构造资料，knowledge-answer 只接受完整原句的 sections，否则回本地。方案 buildPlanPrompt 提供最多 12 个候选，校验 schema 和 validateModelDraft，最多修复一次。fact-answer.validateClaims 检查引用归属与摘录。answer-check 检查授权商品、编号、URL、来源键和部分禁项，最后 assistantResponseSchema | answer-check、execution、makeup-plan-correctness | 7 组无效结构请求两次携带同一候选 ID 序列，降级为本地。S019 模型失败保留手法。K022 固定答复未携带已命中出处 |
| 降级及呈现 | useAssistant 区分错误、重试和离线。AssistantMessages、AssistantProduct、SourceList 呈现正文、商品卡和非商品引用。商品来源不在通用来源列表。makeup-plan/components/PlanResult 展开候选依据，直出 tradeoffs | AssistantMessages、SourceList、AssistantProduct、tests/browser/assistant-correctness.mjs | F025 正文可见 URL，来源列表无该商品链接。哑光 500 元可见 null 小时。复合题显示口红部分资料不足 |

## 证据等级与现场

历史人工确认仅覆盖阶段 0。当前 Vitest 全量包含历史快照，不能当成当前线上问题准确率。新增服务样本走真实服务函数及 schema，模拟 provider，页面脚本另走真实本地 HTTP。网络检索成功质量、模型生成事实、独立语义判定、真实相机和线上负载本轮未测。无视频和比赛材料变更，旧描述未重新验收。

本次新增 docs 目录中以 xiaoy-rag- 开头的六份 Markdown（implementation-plan、stage-1-audit、knowledge-coverage、product-field-coverage、evaluation-guide、evaluation-results），scripts/xiaoy-rag-evaluate.mjs、scripts/xiaoy-rag-inventory.mjs、scripts/xiaoy-rag-isolate.cjs、tests/baseline/xiaoy-rag-eval-v1.json、tests/baseline/xiaoy-rag-evaluation.test.js 和 tests/browser/xiaoy-rag-audit.mjs。修改 README、前端迁移计划、阶段累计报告和数据审计。生产、依赖、外部接口、正式商品与知识、存储、AGENTS.md 和 FINAL-PROMPT.md 均未改。

基线是目前可定位的回退点。负责人已完成人工验收并授权上传；提交前仍须复核远端和白名单，再按“【问题】R.111 小Y缺少分层评测基线与能力审计 【修改】增加合成评测工具、覆盖报告、专项计划并归档人工验收”格式归档。提交和实际远端 SHA 以推送回执为准。后续公共回退需核对依赖后使用 git revert 并复跑验证。不创建或移动标签，不用清理工作树代替回退，不启动阶段 2。
