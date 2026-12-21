# 小Y RAG 阶段 2 · 统一知识与证据架构

2026-12-21，北京时间。R.111，done / 人工验收通过。基线为 dev 的 `91eb551`。[迁移与回退](xiaoy-rag-stage-2-migration.md) · [验证与验收](xiaoy-rag-stage-2-validation.md) · [专项计划](xiaoy-rag-implementation-plan.md)

## 目标和运行路径

旧实现用知识条目的 referenceIds 查站点，按整篇计算词法分数和字符预算，另行在商品索引拼字段来源。它能回答“这篇资料登记过哪些来源”，缺少片段位置、断言复核、可用状态和商品字段的共同表达。本轮将这些关系放在服务端，沿用受控文件、原始措辞和消费者的响应结构。

```mermaid
flowchart LR
  S[SourceCitation 来源及版本] --> E[Evidence 支持范围与状态]
  E -->|历史登记| D[KnowledgeDocument 文档]
  E -.逐条复核.-> C[Claim 断言]
  E -.片段复核.-> K[KnowledgeChunk 片段]
  C -->|chunkIds| K
  K -->|documentId 和版本| D
  K --> A[步骤、品类、条件与限制]
  P[受控商品] --> V[版本与可空 SKU]
  V --> F[ProductFact 字段]
  F -->|evidenceIds| E
  D --> R[RetrievalResult]
  K --> R
  R --> U[聊天、课程与工作台适配]
  R -.阶段 7 契约.-> G[GroundedAnswer]
```

虚线为当前无正式记录或尚未接入的能力。一个来源可以登记到多篇文档。一条知识证据限同一父文档和来源版本，可连多个片段和断言。一个断言可以有多个来源的独立证据。商品关联按商品、版本、SKU、字段及来源组成唯一键。既有联网结果仍为当轮临时数据，不写入正式索引。

## 实际代码与数据流

以下路径相对仓库根目录，列出本轮完整改动范围。原始知识、引用站点、商品、核验文件及前端源码未改。

| 文件 | 职责与修改理由 |
|---|---|
| 新增 server/knowledge/contracts.cjs | 用现有 Zod 和 JSDoc 定义九种结构、枚举、日期、URL 与跨字段约束。mapAnswer 按段去重汇总显式 ID |
| 新增 server/knowledge/normalize.cjs | 从 beauty-entries、reference-sites 和原别名、方案规则映射文档、来源、步骤和类型，按原数组分块并生成待复核断言和登记 |
| 新增 server/knowledge/integrity.cjs | 检查重复、悬空引用、顺序与还原、父子循环、上下文、哈希、版本、商品 ID 与不当提升 |
| 新增 server/knowledge/knowledge-index.cjs | 构建清单、隔离坏记录、冻结快照、筛选有效关系并按期限重建 |
| 修改 server/knowledge/beauty-knowledge.cjs、plan-knowledge.cjs | 从可用视图建立旧词法索引，将命中与入选条目映射为片段，给方案附回当前有效依据 |
| 新增 server/knowledge/product-evidence.cjs | 解析版本选择、判定字段状态、生成只读字段图并检查来源及身份绑定 |
| 修改 server/knowledge/product-facts-adapter.cjs、product-facts-index.cjs | 校验商品与商业记录版本，按请求投影字段证据，复用既有受控链接判定 |
| 修改 server/services/assistant-service.cjs、makeup-plan-service.cjs | 每次执行读取当前知识，区分商品变体的研究缓存与链接，方案生成和修复前后检查资料 |
| 修改 server/services/assistant/ 下的 knowledge-answer.cjs、beginner-guidance.cjs、tool-registry.cjs | 知识生成前后检查、动态课程读取与缺失降级、工具契约和证据校验 |
| 修改同目录 fact-query.cjs、fact-answer.cjs | 显式编号与“其他 SKU”分开，缺号不借默认链接。改版仍触发时效判断，不作商品字段读取 |
| 新增 server/knowledge/knowledge-index.test.js、product-evidence.test.js | 全量往返、破坏性合成输入、生命周期、服务与 Fastify 消费链路 |
| 新增 scripts/knowledge-index.mjs，修改 package.json | 提供校验、构建、审计、性能命令，复用已有依赖 |
| 修改 scripts/xiaoy-rag-evaluate.mjs、tests/browser/xiaoy-rag-audit.mjs | 仅允许指定独立输出根目录。样本、判定和冻结结果保留 |
| README.md、docs/ 下的 frontend-architecture-migration-plan.md、xiaoy-rag-implementation-plan.md、stage-delivery-test-report.md、product-data-accuracy-audit.md | 更新入口、状态与累计证据 |
| 新增 docs/xiaoy-rag-stage-2-architecture.md、xiaoy-rag-stage-2-migration.md、xiaoy-rag-stage-2-validation.md | 设计、迁移、验证和回退操作 |

## 九种契约的解释

1. KnowledgeDocument 保存旧 ID、版本、标题、正文、条件、限制、复核、来源及文档哈希。schemaVersion 控制形状，内容变化需复核并更新内容版本。别名 ID、步骤与商品类别仅用于导航。
2. KnowledgeChunk 通过 documentId、documentVersion、sequence 和 sourceLocator 回到原数组。getContext 同时返回父文档、前后片段及有效来源。共享数组均冻结。原文档保留历史 referenceIds，展示必须调用 getRelatedSources。
3. SourceCitation 独立保存访问、复核、发表、使用范围、核验和授权。机构、研究、监管、商业、化妆师与编辑按已有来源标识分类，后续新增来源须核实类型。商品档案可以没有公开 URL。旗舰店及临时 web 类型保留契约，临时页面不得直接入正式知识。
4. Claim 保留原句或完整操作组、条件、局限和版本。研究观察、编辑整理、安全边界分别登记。类型标注没有提升核验等级。商品事实用专门的 ProductFact 承载，避免重复维护。
5. Evidence 的 supportLevel 分 document、chunk、claim、field、unconfirmed、conflict。普通 ref 登记只能是 pending，不能指定断言。逐项复核使用 supportReview，须记录 documentHash、来源版本、片段、断言、定位或摘录、核验日期。已核断言的关联片段必须与证据所列片段一致。商业教程不能充当研究观察证据。当前只用合成资料测试显式支持。
6. ProductFact 继承既有字段值、状态、日期和限制，新增 fieldState 及独立的公开、图片、事实、推荐、色号和购买开关。read 生成非枚举 productEvidence，getProductEvidence 可显式读取。返回前端的来源仅取受控图允许的 URL，保留原来源 schema，内部归档路径不作模型或前端来源。
7. RetrievalResult 保留 usable、partial、no_match、budget_exceeded、failed。matched 为旧排序命中文档及其片段投影，selected 为预算内文档及可进知识上下文的片段，排除未进入提示的 opening。coverage 按子题记录缺口、跳过与选中。ranking 仍是文档分数。evidenceIds 可含登记，supportedClaimIds 只取可用的已复核断言。最终引用须另查回复中的 sources 与 knowledgeEvidence。命中、实际发送模型、页面引用和逐句成立分别判定。
8. GroundedAnswer 和 mapAnswer 仅供阶段 7 使用。段落可带文档、片段、断言、证据、商品、来源 ID，附回答状态和缺口。当前生产响应未改为该结构，映射不会自动推断语义支持。
9. IndexManifest 保留 schema、构建器、来源版本、数量、可用性、结果、问题级别、时间和内容哈希。索引标识覆盖规范数据、有效证据集合和审计结果。构建时间与耗时排除在哈希之外，商品图另算哈希。

## 读取、失效和降级

- Fastify 加载 beauty-knowledge 时初始化进程内快照。knowledgeStore.read() 复用冻结对象，Map 留在闭包内。getDocumentById、getChunkById、getChunksByDocumentId 读取可用视图。getEvidenceById、getEvidenceByChunk 查询关系时仍需查看粒度与核验状态，getSupportedClaim 和 getEvidenceByClaim 只返回有效支持。data 用于离线审计。
- 条目和来源可标记 draft、pending、available、expired、withdrawn、archived、conflict。拒绝授权、复核冲突、非可用状态会被过滤。referenceRestrictions 按来源 ID 限制登记，有效时间为起点含、终点不含。未知期限留空。跨到生效或到期时间，下一次读取重建，词法缓存随快照切换。
- 撤回单个来源后保留其历史关系及其他合格来源。无有效登记或已复核断言失去全部支持时，整篇停止进入回答。生成期间失效的知识答复被舍弃，方案不再用旧材料修复，回到本地规则并过滤失效条目。无 Key 或结构失败继续走原有本地降级。
- ERROR 会使校验命令失败，能定位的坏记录隔离，剩余可用文档继续服务。全部失效或构建抛错转 failed，检索按执行失败处理，不回用旧快照。商品浏览和本地推荐不以知识构建成功为前提。WARNING 和 INFO 保留待审事项，不提高等级。
- 源文件经 CommonJS 缓存。修改、撤回或更换代码后须先校验，再替换并重启所有服务进程，旧进程退出后才算生效。无磁盘热更新、跨进程广播或持久版本库。同进程比较上次无错误快照，独立构建跨版本比较须传 previous 并核对 Git 差异。历史会话未改写。

保留 POST /api/assistant 和 POST /api/makeup-plans、原字符预算、候选和总价校验。无新增路由、后台、数据库及依赖。阶段 3 逐项复核资料，阶段 4 完善商品证据，阶段 5 再评估独立片段检索。照片、画像、会话、记忆与模型生成内容均不作为公共知识输入。
