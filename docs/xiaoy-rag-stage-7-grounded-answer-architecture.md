# R.111 阶段 7 · 回答如何使用证据

北京时间 2026-12-23 · current / 待人工验收 · dev 基线 3239309。主要问题 R111-10 / K022，联查 R111-03、08、09、11、12、13。见[评测和前后对照](xiaoy-rag-stage-7-evaluation.md)、[执行与回退](xiaoy-rag-stage-7-validation.md)、[主站验收](xiaoy-rag-stage-7-acceptance.md)。

## 从输入到展示

```mermaid
flowchart TD
  A[主站小Y] --> B[POST /api/assistant]
  B --> C[校验输入和主体 · TaskState · 用户限制 · 拆分子题]
  C --> D[intentRouter 与 execution 子任务工具许可]
  D --> E[阶段五选片 · 版本 · 适用条件和限制]
  D --> F[阶段四商品快照 · 候选 · 版本和字段]
  D --> G[当轮检索摘录或天气 · 时间和出处]
  D --> H[本地安全答复或低风险对话]
  D --> P[七步方案服务]
  W[工作台 POST /api/makeup-plans] --> P
  P --> V[校验选择 · schema · 预算及主备选 · 逐步装配]
  V --> R[PlanResult 步骤与候选分开查阅]
  V --> I
  E --> I[受限生成或本地渲染 · 记录实际主张]
  F --> I
  G --> I
  H --> I
  I --> J[checkAnswer 与 mapAnswer · 核对或降级]
  J --> K[逐题 coverage · 复合编号重排 · 快照复检]
  K --> L[响应 schema · AssistantMessages 和 SourceList]
```

工作台直接返回方案响应，不经过聊天文字检查。聊天中的方案经过同一方案服务，再检查聊天正文。阶段六的本地控制指令、执行器超时和提前拒绝有独立的固定响应及 schema。它们不会被统计为已经运行 checkAnswer。传输失败时浏览器沿用有限本地目录逻辑，不提供实时结果。

## 路径盘点与约束

|意图或入口|可信输入和允许生成内容|检查、可见依据和失败处理|
|---|---|---|
|beauty_knowledge|按实际查询、主体和字数取阶段五视图。模型可对全部章节排序，章内手法必须完整同序。特征教程可直接本地渲染|组织 JSON 和原文逐项比对，服务端补条件、安全、限制。无 Key 或组织失败用知识原句，缺题列出 missing，快照失效撤下依据|
|external_question|普通对话至多八条有效历史的角色与正文。无候选、不带网页，提示限制为一般性取舍和澄清|合法短对话可返回。数字、链接、商品标记、部分专业、疗效和冒认自述表述被拦截。无匹配且缺 Key 或调用失败时返回受控 503。语义边界待审|
|product_fact|解析名称、品牌、版本、色号、SKU、规格。只按快照渲染值。概览模型仅选开场语，历史兼容标题转换为受控文案|同一商品版本、字段、状态、来源和核验时间对应。混淆时要求澄清。静态价格写历史日期，实时问题另查，未取到时保留历史和缺口|
|product_comparison|比较资格沿用目录。模型仅输出可比较字段序列。共同点与逐商品差异在服务端按值生成|渲染回调同步记录字段和商品，避免按相同数值反向猜字段。保留注意事项，不据标签评优。失败退到分商品原记录|
|catalog_recommendation、教程组合|硬条件筛选后传有效品类、肤质、预算和候选身份。模型仅可选开场语。规则和服务端生成理由|候选、卡片与实际筛选条件对应，缺预算先询问。教程只说明通用操作。要求把手法认定为独有功效时拒绝。无合规候选不放宽硬条件|
|external_research|按既有搜寻许可获取候选，筛除不适用和不可信资料。模型只接收问题和编号、标题、日期、摘录，返回编号与连续原句|校验编号、原句、主题、有效期、冲突后压缩编号。只给摘录标 partial。整理失败为 unavailable，保留的候选仅供查阅。无 Key 单问返回 503，复合题保留能答部分|
|实时商品字段|受控同版官方商品页，模型限字段值和来源 ID|核对商品 ID、字段标签、原文、价格歧义与有效期。只称网页摘录。未通过时回到本地历史资料，不采纳搜索值|
|天气|经许可的天气工具及同日缓存，绑定地点、日期和返回时间|预报行只标天气场景。没有用预报推导单品持妆。城市歧义需澄清，失败时单独报错或保留无天气建议|
|makeup_plan|固定输入、候选快照、知识、服务器取得的可选天气。模型只选各步主备选 ID|choices 严格结构，顺序、必需步骤、品类、候选、主备选替换及分币预算复验。服务端重建文案和总价。无效最多再修复一次，失败回本地。无商品保留手法与颜色方向|
|unsupported_sensitive、off_topic、问候和控制|本地政策和必要安全资料。当前不适优先，其他主体隔离本人条件。不要求照片|不诊断、不推断身份。题外不调用模型和检索，禁用外部工具时不补查。课程及固定提示没有逐句来源时只作说明|

## Evidence Context 与 Claim

复用现有契约，由以下对象在请求内关联。内部 section 的稳定位置是子题序号和 section 序号，知识原子另有 claimId。只有生成结果中保留的文本才进入投影。

|对象|身份及可用范围|
|---|---|
|TaskState、参数和视觉摘要|主体、活跃条件、拒绝项、上下文和当前用户纠正决定可用范围。self_reported 表示自述，context 用于辅助。照片拒绝、朋友主体不再补照片特征。视觉不提供诊断证据|
|RetrievalResult、Document、Chunk|indexVersion、retrievalVersion、selectedChunkIds、supportedClaimIds、directEvidenceIds、evidenceIds。选片对象绑定当前索引，保留条件、排除项、安全和局限。文档标题不能代替正文|
|Claim、Evidence、Source|同文档同版本、原句、双向 ID、sourceVersion、registration、reviewStatus、verificationStatus、lifecycleStatus、validFrom 和 validUntil 一起决定用途。来源对象提供标题、出版者、URL、发布日期、访问日期、定位与支持范围。登记不授予直接支持|
|商品 snapshot.productEvidence|非枚举图保留 productId、品牌、名称、version、sku、field、value、verifiedAt、status、支持字段和来源版本。缺值和冲突不输出为事实。pending 保留未确认，recorded 是站内记录，historical 是历史参考。标签不证明适配或疗效|
|网页与天气|sourceKey 按规范化 URL、取得时刻及可用商品和来源 ID 生成。各子题使用自己的许可集合。web、weather 还要核对来源种类。候选来源、传给模型、实际摘录、公开展示是不同事件|
|内部 groundedAnswer|sections 保存 text、documentIds、chunkIds、productIds、claimIds、sourceIds、evidenceIds，另有 sourceMode、answerStatus、missingInformation、limitations。内部行包含 kind、status、条件和局限。只在非生产、显式注入的合成观察器采样|
|公开 coverage|保留原 status、missing 和 sources。可选 attribution 仅有 kind、status、label、sourceNumbers。编号从 1 开始，对应顶层 sources。复合题按来源全对象去重、统一重排，过长子题整体撤下。无逐条关系的候选、编辑建议和条件不得冒充直接支持|

supported 限本地审过的原句关系，passage 限已定位片段，editorial 为编辑或模板，rule 为筛选条件，excerpt 只表明本次取得的内容。未支持、冲突、过期通过 missing、retrievalStatus、partial、unavailable 或受控错误表达。连接语、政策拒答与没有逐字匹配的模板不能由来源列表自动升级。公开标签最长 240 字，正文保留详细限制。产品购买链接仅用受控表原值，负责人明确保留表内短链特例，其他地址不得补造。该特例不授予实时事实资格。

## 时效、降级与未解决边界

- W012 采用本轮保守筛选，正文须同时出现化妆品主题和召回，公告发布日期距查询不超过 30 日，获取时间在过去 24 小时内。仅返回匹配的完整摘录，显示获取时间和覆盖限制。该窗口是工程取舍，无行业时效含义。明显正反冲突停止下结论。没有全网完整性、跨批次消歧或自动撤回订阅。
- 生成后重读知识快照。网页复检有效期和检索内容，商品图与当前读到的字段逐一核对。方案对候选快照和知识可用性复检，旧 draft 仅在兼容模板约束下抽取选择。工作台不信任浏览器提交的天气摘要。聊天无法可靠跳过指定步骤时不创建冲突方案。
- 非法 URL、错位引用、当前事实没有对应网页摘录、候选越界和明确拒绝冲突均可导致删除、受控重算或失败。来源页只有摘要时无法独立核验。规则无法全面验证否定、因果、医疗暗示、所有数字语义或任意自然语言中的同名商品。真实来源内容、复杂语义与不同肤质适用性须独立审核。
- 生产执行事件仅使用受限代码、受控 ID、次数和耗时。排查编号供关联问题，不向用户发送私有主张图、服务器路径、原始上游响应或日志。无新依赖、数据库、检索排序、用户记忆、付费验证或评分升级。
