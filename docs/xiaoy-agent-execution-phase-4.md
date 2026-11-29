# 小Y智能体优化第四阶段：统一执行、结果检查与问题溯源

问题沿用 **YAS-2026-0069-D08**，包含 D01–D03、D06/D07 的必要执行衔接，依赖阶段二 **YAS-2026-0070**。这是独立优化的第四阶段，不是产品视觉阶段4或新的ARCH阶段。第四阶段已于11:10人工验收、归档至 **7a2a6690c2d2e5fa1c2f9ecfc0e273e252e7b4b4**；第五阶段整合已获负责人统一人工验收通过，当前架构补充见第11节，归档状态见第五阶段报告第10节。第1～10节保留当时的基线、未提交快照、失败和验收记录，不能用历史状态代替当前状态。时间均为北京时间。

## 1. 基线和前置事实

2026-11-29约09:33开始；09:34:50成功执行 `git fetch origin dev` 和实际远端查询。分支 `dev`，HEAD、origin/dev、实际远端均为 **ea35636078624d056a45598b8e4262169e32d104**，起始工作树和索引干净，前序实现已在该提交中。10:02:54再次fetch/ls-remote确认相同SHA，索引仍为空。

`arch-stage-14` 本地/远端对象 **2e09f6ffc64b6f742e62caf0de5971f2feb63f01** → **f65780588b96de71c8ff79c81c2a9c333fa266f5**，保持不变。ARCH-14仍done，无新的ARCH current。没有本轮提交SHA/tag；未执行暂存、提交、推送、stash、切换、清理或删除分支。Git命令仅在命令进程设置 `GIT_CONFIG_COUNT=0`，绕开宿主注入但缺少KEY的配置；没有修改Git配置或凭据。

检查依据为AGENTS、FINAL-PROMPT、README、迁移计划、[第一阶段报告](xiaoy-agent-baseline-phase-1.md)、[第三阶段报告](xiaoy-agent-retrieval-phase-3.md)、阶段二累计记录、对应实现及测试，不以阶段提示词证明落地。

| 前置能力 | 实际事实与本轮使用边界 |
| --- | --- |
| 第二阶段TaskState | schemaVersion=1；taskId/revision/status/subject/goal/conditions/conditionMeta/focusProducts/pending/progress/suspended。有active、awaiting_input、paused、completed及明确暂停/结束/恢复；通过唯一 `transitionTaskState` 转换。它不是任意自然语言任务的完整状态机。 |
| 响应接收 | Hook的同步锁和唯一attemptId阻止重复提交、旧成功/失败/finally写入；重置清空当前请求引用。现有requestContext保存session/revision，但实际接收门禁以当前attemptId为主，不是服务端持久化CAS或跨设备锁。 |
| 条件与焦点 | 服务端重新校验客户端快照，当前明确条件覆盖旧条件；朋友请求不读本人画像，排除项继续合并/撤销。插问通常保留商品焦点；已有引导恢复缺陷不因此全部解决。 |
| 第三阶段检索 | `usable`完整覆盖、`partial`部分覆盖、`no_match`真正无匹配、`budget_exceeded`有资料但装不下、`failed`处理失败。本轮工具输出保留全部五态。 |
| 知识预算 | 单任务3200字符/6条；复合总7200/8，安全组合6200/7，整条目装入。无匹配可走原自然回复；预算不足和失败不借自由生成绕过。 |
| 原上游限制 | `boundedProvider`原来只对复合请求统计方法调用，未计provider内部重试；没有统一整轮截止。智谱原本有限重试，天气共用一次重试；chat原本丢失finish_reason。 |
| 尚存缺口 | H06口语漏召回；D11重新观察未接回选品；旧通用浏览器第8轮任务切换/旧预期失败；没有跨轮知识操作排除专门字段。不能在本轮冒称全部修完。 |

第二阶段原浏览器超时、第三阶段已复现的旧套件失败、原资料和授权风险都保留。本轮不补做整个前序阶段，不改意图算法、检索别名、商品事实或推荐评分。

## 2. 执行架构：计划在调用之前生效

```mermaid
flowchart TD
  A[Fastify请求校验与服务端编号] --> B[原引导 意图路由 参数与TaskState]
  B --> C[createExecutionPlan 选定路径和步骤依赖]
  C --> D[scope.sync或run 校验步骤 输入 预算 截止]
  D --> E[原知识 推荐 事实 搜索 天气 方案函数]
  E --> F[工具输出schema与受控版本检查]
  F --> G[原回答校验 加确定性结果检查]
  G --> H[唯一transitionTaskState与复合结果合并]
  H --> I[API适配 createMessage 版本化消息存储 页面编号]
  D -. 白名单日志 .-> T[现有Fastify日志]
  G -. 白名单日志 .-> T
```

`assistant-service.cjs`仍是唯一编排入口：先完成原路由、引导和当前条件解析，再编译plan，随后按 `plan.path`执行原分支。计划含子问题序号、意图、任务版本/修订、步骤名称、依赖、预期结果类型、可选步骤和允许的降级说明；预算与截止由同一执行上下文持有。计划不保存原文、完整聊天或画像值，不接受客户端/模型/网页提供的工具名。

工具必须在计划允许范围，且依赖已完成；方案是复合能力，其内部模型调用允许依赖正在执行的plan，并继承父调用取消信号。未计划调用被拦截，输入不合schema不调用业务函数。不会运行完旧分支再补一个计划；没有第二套意图分类，也没有复制业务执行实现。原 `boundedProvider`已移除，唯一计数器在execution中。

典型路径：

- 普通问候直接原本地回答，无工具或模型；普通库外问题复用既有本地知识相关性探测，再直接一次自然回答，无新增分类、自检或联网调用。
- 比较：原解析器确认对象/必要澄清 → facts → 原比较组织；时效字段才使用既有搜索，不给普通比较强加搜索。
- 知识：knowledge → 原coverage判断 → 受控回答/组织；无匹配进入原自然兜底，预算不足与失败保持区别。
- 改条件：复用阶段二当前有效条件 → catalog硬筛选/评分 → 原解释和模板。
- 复合：原拆分最多6项，每项独立scope但共享预算/截止；合并有效部分、来源编号和未完成项。超出数量或正文预算的项保持unavailable并清除该项卡片/证据，不丢弃其他成功项。

## 3. 工具契约、预算、重试与降级

`tool-registry.cjs`只包装现有能力，schema使用已有Zod，无新增依赖或外部服务。输入错误为 `TOOL_INPUT_INVALID`，输出形状、受控版本或方案候选错误为 `TOOL_OUTPUT_INVALID`；未计划调用为 `UNPLANNED_TOOL`。只返回稳定安全错误，不返回参数或原异常对象。

| 工具 | 输入 → 输出验证 | 上限/成本、失败路径 |
| --- | --- | --- |
| knowledge | query/intent/字符与条数预算 → 五态、entries、逐项coverage；条目须与当前受控版本及内容一致 | 本地1次，无重试/网络；保持无匹配、部分、预算不足、失败的原语义 |
| catalog | 当前conditions/query → product/evidence/score | 本地1次，无重试；调用原selectRecommendations，不改硬筛选或评分 |
| facts | productId/fields/version或sku → 原事实record和来源schema | 每次本地读取1次，无重试；未知字段/版本继续原缺口处理 |
| search | 有界业务查询 → 来源列表、正文摘录、合法URL及获取时间 | 步骤最多12秒；每次实际HTTP含重试扣search与total；空结果交原SEARCH_EMPTY，不因空/坏结果重试 |
| weather | 原城市/日期 → 日期、温度、风、来源、限制等规范化结果 | 步骤最多17秒；原provider更短边界继续有效，地理编码/预报/一次共享重试均计weather与total；失败不生成天气常识冒充预报 |
| plan | 原MakeupPlanRequest → 原MakeupPlan schema；校验输入快照、推荐/备选/evidence商品ID均在当前硬条件候选中 | 本地编排1次，最多44秒；内部模型另计，原一次结构修复和本地降级不增层；父超时取消嵌套模型 |
| model | messages角色/非空文本 → 有界非空文本，检查可用finishReason | 默认步骤20秒，知识8秒/研究12秒等原更短调用保持；只生成原回答/结构，不承担独立分类或自检 |
| lesson | 原内部受控引导 → 非空回答、来源及受控knowledgeEvidence | 本地1次；复用beginnerAnswer/Followup，无额外模型 |

**每个助手请求共享45秒截止、model≤4、search≤3、weather≤6、外部HTTP总数≤10、本地包装调用≤64。** 子问题不重置预算，原知识字符/条数预算另行共享。生产智谱/天气provider标记executionControls，并在每个实际HTTP前调用beforeAttempt；旧mock/兼容provider按一次方法调用计数，其不可见内部重试无法由包装器计量，正式内置provider不存在此盲区。

包装器本身不重试。智谱维持原临时连接/超时、5xx及可重试429的有限尝试，明确认证、参数、schema和无结果不重试；额度耗尽保持原冷却。普通/知识/比较已有maxAttempts=1继续保留。方案结构修复仍最多一次，不额外增加修复循环；修复及其物理尝试同样消耗本轮预算。天气只保留原地理编码+预报共享的一次重试，不叠加新层。

调用前检查预算和截止，传递AbortSignal；包装器用定时取消与Promise.race拒绝迟到结果，回复被接受前再查截止。嵌套plan模型继承父信号。不能取消的旧provider即使迟到，也不再被accept或转换任务状态。本地同步函数不能被JavaScript定时器中途抢占，但返回后仍做截止检查。

预算不足不转成no_match；检索failed使用不同的错误码。站内推荐/事实/方案可按现有受控数据降级；知识须已取得资料，实时搜索只能展示本轮取得的摘录且保留partial与未独立核验说明。联网未取得资料则明确unavailable，不使用旧知识冒充最新事实。

## 4. 结果检查与任务一致性

`answer-check.cjs`扩展现有coverage、schema、validateAnswer及抽取式知识/比较/研究校验，不增加模型调用。

- 每个实际子问题有answered/partial/unavailable/clarification；已有missing不能因为正文非空而转answered。无候选推荐为unavailable；复合异常逐项记录，搜索失败与预算/超时有不同缺口说明。
- 产品标记必须存在且属于本轮允许候选；推荐继续以当前预算、排除品牌、肤质、品类、已有妆效硬条件筛选。指定商品事实查询不因预算排除事实对象。有限检测正文中的其他完整品牌+商品名，无法穷尽别名/隐喻。
- 来源必须能对应本scope实际取得的工具资料，编号必须存在，不能生成未取得的内联URL。知识与方案证据须对应当前受控条目/版本；商品/研究仍复用原字段、数值与抽取式来源支持检查。URL存在或匹配只证明取得过该来源，不证明所有自由文本结论。
- 空输出、解析失败和上游明确的length/content_filter等非stop结束均不作为完整成功。智谱chat默认继续返回字符串；包装器以includeMetadata取得有限text/finishReason，无原始上游响应。缺少finish_reason的旧provider保持兼容，不能据此保证完整性。不根据末尾标点判断截断。
- 违规推荐可用原筛选和模板整体重建，正文、排序、卡片与coverage同步；其他无法安全重建的错误明确未完成，移除对应错误商品与证据。拒绝眼线的有限变体检查只保留该拒绝，不将其他被撤回内容算作完整回答。
- 普通知识无匹配仍可无引用自然回答；无引用本身不判违法。上述规则不是事实真伪证明器，真实语义质量、复杂否定/跨轮拒绝仍需真实模型样本评测。

工具只返回结果，不调用状态转换。reply先完成检查，再用原 `transitionTaskState`；复合结果最终统一转换一次对外状态。focusProducts只接收非unavailable项的已校验ID，保持顺序；无新有效ID的概念插问或失败保留原焦点。全unavailable只保存明确条件/本次修订，不推进pending/progress/status；部分成功保留合法结果。修复只接受一次最终结果，provider重试不会每次推进revision。既有客户端attempt门禁拒绝旧请求覆盖新会话。

beginner的进度代表已返回的入门建议单元，不是证明用户实际完成上妆，partial教程仍明确资料缺口。没有新增聊天修改工作台方案、跨设备状态或通用知识排除持久字段；没有借本轮改写前序引导恢复逻辑。

## 5. Trace与页面完整链路

Fastify onRequest生成服务端 `trace-UUID`，关联现有requestId；客户端传入同名请求头不能覆盖。成功、澄清、partial、local降级均在响应顶层带编号；错误在error中带编号，包含请求校验/额度等执行前错误。新增助手错误schema；内部response允许可选编号以兼容现有纯函数，公开助手入口总是附带编号。

链路为：服务端schema/错误 → assistantApi/createApiError → Hook createMessage及失败消息 → 原版本化消息存储 → AssistantMessages“排查编号”展开区。复制按钮使用Lucide Copy；剪贴板不可用时提示手动选中。刷新保留末20条中的编号，重置清除；旧消息无编号仍可读。history请求不回传traceId/requestId，无新存储Key。纯浏览器离线未到达服务端的请求没有伪造的服务端编号。

日志仍为**现有Fastify/Pino标准输出**，默认info，部署方可通过原进程日志按traceId检索；没有新文件日志数据库、外部平台或公开调试API。测试的合成日志仅写入忽略的 `.qa/xiaoy-execution-phase-4/`。request完成/失败日志也关联编号。Trace故障（同步抛错、异步拒绝、摘要构造异常）不影响回答。

白名单：event、traceId、requestId、operation（plan/tool/check/subtask/result/complete）、子问题序号、内部意图/path/步骤名、任务schema版本/revision、taskRef（taskId的短SHA256摘要）、预算上限/计数/剩余毫秒、耗时/实际尝试数、结果状态、固定错误/检查码、固定缺项类别与数量、降级类别、受控知识ID/version及公开商品ID。不序列化整个plan、任务、工具参数、错误或provider结果。

不记录用户原文、聊天、画像值、照片、URL、Authorization、密钥、内部推理或上游原始响应。taskId来自客户端时不原样记入日志；requestId由Fastify生成。`issueId`仍是开发问题编号，本轮没有修改其既有校验，也不与traceId混用。字段数量受既有子问题、条目、产品和步骤上限约束。

## 6. 实际修改文件

- 执行/检查新增：`server/services/assistant/{execution,tool-registry,answer-check}.cjs`、`execution.test.js`。
- 编排/现有测试：`server/services/assistant-service.cjs`、`assistant/compound-answer.cjs`、`assistant/{assistant,general-fallback,research-request}.test.js`。
- Provider/API：`server/providers/{zhipu-provider,weather-provider}.cjs`、`weather-provider.test.js`；`server/{app,errors,schemas}.cjs`、`app.test.js`。
- 前端：`src/features/assistant/{assistantApi.js,assistantApi.test.js,task-state.js,assistant.css}`、`hooks/{useAssistant.js,useAssistant.test.js}`、`components/{AssistantMessages.jsx,AssistantMessages.test.jsx}`、`src/lib/api/errors.js`、`src/contracts/assistant.js`。
- 浏览器：`tests/browser/assistant-execution.mjs`。
- 文档：本文、README、迁移计划、两份累计报告。没有产品/知识正文、依赖、锁文件、公共素材和现有用户数据变更。

## 7. 自动验证与已知失败

使用已安装Node/npm、Vitest、Playwright及Chrome，全部provider模拟，浏览器使用随机本机端口/新上下文，阻断外部资源请求；未读取密钥、照片或私人聊天，不重启用户原有开发服务。测试与页面截图不是新产品事实或真实GLM质量证据。

最终命令、精确结果和收尾时间在下一节记录。新增执行测试覆盖步骤先于工具、未计划/非法输入输出、实际重试计数、整轮耗尽、超时/取消/嵌套取消、迟到丢弃、五态分离、复合部分成功、未知ID/候选/输入快照、空/截断、伪引用、状态失败保持、敏感哨兵与日志故障。原40组基线、推荐/事实/比较、引导/重试、API与存储测试复用。

新生产页面脚本每视口6项：普通自然回答、必要澄清、知识成功+联网失败、真实无候选、非法模型推荐的本地重建、普通模型失败；1440×900及360×900共12项，另外检查真实复制、成功/错误刷新恢复、来源、商品详情打开/关闭、消息与页面横向溢出/输入重叠。前序知识脚本24项复跑。已查看桌面商品/编号、360px部分来源及错误编号截图；长内容保留原消息区滚动，未声称真机或全无障碍人工验收。

中途问题如实保留：

- 最初Trace摘要误把数组的entries方法当知识数组，已改为Array.isArray；原测试定位并修复。
- 旧mock的精确provider参数预期增加取消/元信息控制；不完整的方案mock换为真实本地方案fixture。商品名检查首版过宽造成旧用例回退，改为有限完整品牌+名称判断，不放松候选硬条件。
- fake timer首版在模块加载前推进时钟，导致provider未开始；改为等待模拟调用进入再推进。复合测试首句需遵守原拆分语义，使用原已支持的知识+新品问题。
- 浏览器首轮选择器引用不存在的旧input-row类，改为页面现有“发送”按钮；第二轮假设干皮200元有候选，实查真实库无候选，保留此unavailable断言，另用1000元验证卡片，不改价格/筛选。
- 初次全量与两个Chrome脚本并行时出现6项5秒超时（当前及旧快照的重渲染/评测）；未改超时或断言，停止并行后字面npm test通过。日志 `phase4-full-tests.log` 与后续独立重跑均保留。
- 一次缺口文案精简使旧“尚未取得可用证据”断言失败，恢复诚实缺口表达后通过。

**继承但不在本轮声称修复：** 旧通用浏览器第8轮及D11失败、H06漏召回、未实现的完整眼唇受控教程。旧通用/肤质整套本轮没有重新宣称通过；前序失败证据仍在原报告。真实GLM、真实搜索/天气、公网、实际成本/延迟、实体手机、跨浏览器与默认动画/外部字体未验证。

## 8. 复跑、人工验收与回退

```powershell
npm test -- server/services/assistant server/knowledge server/providers server/app.test.js src/features/assistant tests/baseline/xiaoy-capabilities.test.js --exclude '.qa/**'
npm test -- --exclude '.qa/**'
npm test
npm run build
$env:YAS_QA_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
node tests/browser/assistant-execution.mjs
$env:YAS_QA_OUTPUT_DIR='.qa/xiaoy-execution-phase-4/retrieval-browser'
node tests/browser/assistant-knowledge-retrieval.mjs
$env:GIT_CONFIG_COUNT='0'
git diff --check
```

不要把全量Vitest和浏览器压力测试同时运行。字面npm test会发现既有 `.qa/assistant-upload-snapshot` 的826项旧测试；它们保留，不计作新增当前覆盖。浏览器YAS_QA_OUTPUT_DIR可另设输出目录，避免覆盖上次临时结果。

人工验收在重启加载本轮代码的原主站小Y入口进行，重点确认自然交流、条件修正/插问、失败提示和编号复制。尚未收到本轮人工确认，禁止将其标done或自动开始第五阶段。没有修改/重新验收视频、比赛材料或部署，材料不得表述为“全部事实已自检正确”或“全部任务能自主执行”。

回退应整体检查本节列出的执行/registry/checker、编排、provider控制、API字段和前端传递，不能只删除新模块。基线ea356360可定位前序能力；本地未提交文件不是新的Git回退点。未来若提交后需公共回退，按实际依赖revert，不改旧历史/tag。本轮没有执行回退；Git不能恢复浏览器数据、环境变量或外部状态。

**本阶段无新增核验，继承上一条结论。** 产品、价格、图片、评分、知识来源和授权状态不变；pending/blocked及网络图片授权待核验风险继续保留。

## 9. 最终自动结果与交付收尾

2026-11-29 10:11（北京时间）整理收尾，约09:33开始，实际经过约38分钟；没有按目标2小时虚构工时。最后业务修改为父子调用取消信号衔接，随后全部重跑；之后只同步文档。当前32个未提交路径（26修改、6新增），索引为空，无本轮SHA/tag。

| 命令/检查 | 最终真实结果与证据 |
| --- | --- |
| 本文第8节定向命令 | 10:04:36，29文件 **698/698**；`.qa/phase4-targeted-final.log` |
| `npm test -- --exclude '.qa/**'` | 10:04:39，当前源码63文件 **961/961**；`.qa/phase4-source-final.log` |
| `npm test` | 10:04:44，122文件 **1787/1787**，4.35秒；含旧快照826项；`.qa/phase4-full-final.log` |
| 新执行专项 | 28/28，涵盖嵌套取消；`.qa/phase4-execution-final.log`。原40组基线采集器也在定向/全量内复跑，不把采集成功当40项语义全对 |
| `npm run build` | **1888模块成功**，979ms；main 1109.63kB/gzip279.71，three743.28kB/gzip187.74；原大包提示保留；`.qa/phase4-build-final.log` |
| `node tests/browser/assistant-execution.mjs` | 最终生产构建后 **12/12**，1440×900/360×900；复制/刷新/卡片/来源/几何、0 pageerror及预期503；`.qa/xiaoy-execution-phase-4/final-browser/results.json` |
| `node tests/browser/assistant-knowledge-retrieval.mjs` | 最终 **24/24**，两视口知识/无匹配/部分覆盖/失败回归；`.qa/xiaoy-execution-phase-4/final-retrieval-browser/results.json` |
| `git diff --check` | 通过；首次文档追加末尾CRLF被检查报出后仅归一为LF，历史正文保留，未改配置或跳过检查 |

文档/新增文件语法/路径/链接、两累计报告历史前缀、无产品或依赖变化及暂存区检查结果保存在 `.qa/xiaoy-execution-phase-4/final-review.json`。QA日志/截图/构建产物保持忽略，不作为本次交付文件。最终状态为**第四阶段自动验证通过、待人工验收；前序已知缺口仍保留**，不将整体优化标完成，不自动进入第五阶段。

## 10. 人工验收与上传授权

2026-11-29 11:10（北京时间），项目负责人明确确认“人工验收通过”，并授权本阶段在 `dev` 创建规定格式提交、正常推送到 GitHub。该确认针对本阶段实现、自动验证、页面回归、执行记录和文档范围；不把真实 GLM、真实联网/天气、公网、实体手机、跨浏览器、成本/延迟或全部自由文本事实质量改写为已验证。前序已知缺口、产品数据与图片授权风险继续保留。ARCH-14保持既有状态，不创建新 ARCH 编号或阶段标签，不启动第五阶段。

本条写入时尚未提交或推送；实际提交 SHA、远端 `origin/dev` SHA 和核验时间由交付回执补记，不为回填改写历史。后续公共回退按实际提交及依赖使用 `git revert`。

## 11. 第五阶段整合后的当前架构（2026-11-29）

YAS-2026-0073。第五阶段开始及12:09:12 fetch/ls-remote实查，第四阶段归档为 `7a2a6690c2d2e5fa1c2f9ecfc0e273e252e7b4b4`，dev/HEAD/origin/dev一致；下面是该基线之上的第五阶段整合，现已统一人工验收并归档至77cc281e07707f3215a10ad4bd4efb4f07e7f664；第六工作段未改架构或运行代码。历史第7/9节的旧D11、H06和扩展页面失败保留；本次已修复复验，详见[最终报告](xiaoy-agent-final-phase-5.md)及[同环境对照](xiaoy-agent-final-comparison.md)。没有新增架构目标或ARCH阶段。

| 层 | 当前职责与实际边界 |
|---|---|
| 理解 / 状态 | `task-context.js`在路由前按明确主体/切换/返回/结束准备有效状态、隔离本人画像，恢复最多一个暂停快照；已验证focus ID按顺序用于指代。`task-state.js`只接受已检查结果，显式条件优先，撤销不回灌；概念插问不改偏好。可选continuation保存有界question或beginnerContext，使pending/progress真正参与下一轮，不从任意历史猜测。结束清除续接/快照。 |
| 资料 / 检索 | 保留原schema产品、硬筛选和评分；知识query/topics/aliases与searchKnowledge在入口/回答共用。H06“铺底妆”保留动作；讨论排除不是品牌，拒绝眼线不是删除关键词。完整资料优先覆盖子问题，五态与预算不合并，不新增知识/来源或向量。 |
| 执行 / 结果 | intent与当前条件确定后compile plan，scope在工具前校验依赖/预算/schema，仍只有一套原业务执行。checker检查候选ID/名称、取得的来源/引用、覆盖与明确拒绝；发现裸商品名违规整体重建推荐，不仅删除卡片；合规“不画眼线”不再被误拦。截断/超时/失败与部分结果保持原限制，不增加模型自检。 |
| 交付 / 续接 | API/Hook保存coverage、knowledgeEvidence、decision与编号，页面普通文本/卡/来源/Trace一致；加载期间可重置，attempt门禁拦旧success/error/finally。离线保留明确本地降级与任务条件，朋友任务不写自己的画像。通用失败可重试；本地未到服务端不伪造Trace。 |

用户确认恢复缺肤质选品先问一项、观察最多五轮，普通入门仍三轮，跳过立即继续。重新观察和“帮朋友选”补肤质后接回选品；不把普通知识问题都导入问卷。状态归属与online/offline共享纯函数，前端仍只在失败时决定本地降级，在线路由由服务端处理。

`POST /api/assistant`及原存储键保持，v1 active/suspended新增可选continuation，字段有界校验；未引入账号/数据库/新外部服务。旧消息/画像原v1 envelope未改，未知未来版本保留原字节，损坏task不清空聊天；显式重置清除小Y当前/旧聊天画像及task，不是全站清除。已用248b提交的逐字节归档读取器实际读取新数据且不清空；细节及SHA256见最终报告。

新增结束/暂停/无法恢复等控制回复使用本地clarification计划、outcome及complete，产生相同可复制编号。日志仍第5节白名单，不记录continuation/任务/工具参数/错误对象原文，不存用户内容或模型推理。测试敏感哨兵、真实页面编号关联与剪贴板通过。

当前源码986/986、字面npm test1812/1812（含旧826）、构建及六套178项桌面/360px页面通过；只证明合成provider/受控本地环境，不升级真实模型、联网、真机、来源事实或授权。完整眼唇教程、任意多任务历史恢复、全语义事实自检仍未实现。第五阶段已统一人工验收、提交并正常推送，实际远端已核对；没有新阶段标签。本轮收尾，无新的实施阶段。归档、限制及回退依赖见[第六工作段记录](xiaoy-agent-archive-phase-6.md)。
