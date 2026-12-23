# R.111 阶段 7 · 实施、验证与回退

北京时间 2026-12-23，dev 工作树 **current / 待人工验收**。R111-10 / K022，联查 R111-03、08、09、11、12、13。主站「小Y智能选妆」与无照片工作台使用实际同源服务。[架构与范围](xiaoy-rag-stage-7-grounded-answer-architecture.md) · [25项指标和十题对照](xiaoy-rag-stage-7-evaluation.md) · [40项验收](xiaoy-rag-stage-7-acceptance.md)

## 修改范围与问题定位

|文件，相同目录以花括号列举|职责和复现|
|---|---|
|server/app.cjs、server/schemas.cjs|POST /api/assistant 可选逐题 attribution，POST /api/makeup-plans 忽略没有工具依据的客户端天气。Fastify inject 检查公开边界|
|server/services/assistant-service.cjs|有效主体和限制、当轮工具、商品字段与方案证据、快照终检。K022 原模板绕过可用知识，现经受控回答器。第18、19、35项分别补预算、独有功效和拒绝步骤处理|
|server/services/assistant/{grounding,answer-check,execution,dialogue-decision}.cjs|新增 grounding，复用原 mapAnswer。拦截来源存在但未绑定摘录、错句引用、越界数字和商品。公开措辞与脱敏问题码分开|
|server/services/assistant/{knowledge-answer,compound-answer}.cjs|片段与原句资格区分、限制保留、子题引用重新编号。过长子题撤下旧编号|
|server/services/assistant/{fact-answer,comparison-answer,response}.cjs|30ml、500元、成分未知和12小时案例。字段投影、历史日期、时长缺口、比较维度与生成开场白约束，避免同值错配|
|server/services/assistant/{research-answer,research-request}.cjs|W012 正文、日期、注入、正反冲突、摘录位置和来源。改版不能只凭页面标题|
|server/services/makeup-plan-service.cjs|严格校验步骤选择、候选、主备选预算和知识时效。非法结构最多修复一次，本地方案仍通过 schema 和业务校验|
|src/contracts/assistant.js、src/features/assistant/{dialogue-policy.js,assistantUtils.js,assistant.css}|公开契约、拒绝照片、离线历史记录用语与移动端换行。原“不参考照片”仍带入平直眉，现撤下视觉摘要|
|src/features/assistant/components/{AssistantMessages,SourceList}.jsx、src/features/makeup-plan/components/PlanResult.jsx|依据、日期、缺口、逐步参考、规则筛选与商品详情。隐藏内部评分和方案百分比，不吞未确认提示|
|server/services/assistant/grounding-stage7.test.js|新增 22 项单元及集成测试，含并发、来源失效、拒绝、受控异常和 Fastify|
|tests/baseline/xiaoy-rag-stage7.mjs、tests/baseline/xiaoy-rag-stage7-claims.json、scripts/xiaoy-rag-stage7.mjs、tests/browser/xiaoy-rag-stage7.mjs|新增关系快照、场景、逐项评测、页面与真实接口对照|
|docs/xiaoy-rag-stage-7-{grounded-answer-architecture,evaluation,validation,acceptance}.md|新增四份专项材料|
|README.md、docs/{xiaoy-rag-implementation-plan,frontend-architecture-migration-plan,stage-delivery-test-report,product-data-accuracy-audit}.md|入口、专项阶段状态、前端执行记录与两份累计台账|

总计 36 个路径。未改 AGENTS.md、FINAL-PROMPT.md、商品数据、知识正文、审核状态、历史题集或依赖。项目目标和技术栈未改变。负责人要求保留人工表原链接和旧断言，包含 35 条 e.tb.cn。该例外只保留既有受控导航用途。短链最终落点、实时售价、备案、图片权利和公众访问仍有待核风险。锁文件和表格不纳入修改、交付快照或后续提交。

## 复跑与实测

Windows PowerShell、Node v24.18.0、Vitest 5.0.5、Chrome 159.0.8154.108。以下在仓库根目录执行。隔离预加载屏蔽本地密钥文件和环境中的模型密钥。每项输出使用独立目录。首次记录位于本机忽略目录 .qa/r111-7-1223，脚本只使用模拟工具与合成输入，浏览器拦截外部业务访问。GIT_CONFIG_COUNT 只用于解决此会话缺 GIT_CONFIG_KEY_0 的进程环境错误，未修改全局配置。

```powershell
$env:GIT_CONFIG_COUNT = '0'
$env:NODE_OPTIONS = '--require ./scripts/xiaoy-rag-isolate.cjs'
$root = '.qa/recheck-r111-7-' + (Get-Date -Format 'yyyyMMdd-HHmmssfff')
function Set-StageSevenOutput([string]$Name) {
  $env:YAS_RAG_OUTPUT_DIR = "$root/$Name"
  $env:YAS_QA_OUTPUT_DIR = "$root/$Name/correctness"
  $env:YAS_AI_R03_EVAL_OUTPUT = "$root/$Name/r03.json"
}
Set-StageSevenOutput 'knowledge'
npm run knowledge:validate
npm run knowledge:build
npm run knowledge:audit
npm run knowledge:benchmark
Set-StageSevenOutput 'catalog'
npm run products:validate
npm run products:audit
Set-StageSevenOutput 'items'
npm run products:evaluate
Set-StageSevenOutput 'frozen'
node scripts/xiaoy-rag-evaluate.mjs
Set-StageSevenOutput 'stage3'
node scripts/xiaoy-rag-stage3.mjs
Set-StageSevenOutput 'stage5'
node --expose-gc scripts/xiaoy-rag-stage5.mjs
Set-StageSevenOutput 'stage6'
node scripts/xiaoy-rag-stage6.mjs
Set-StageSevenOutput 'stage7'
node scripts/xiaoy-rag-stage7.mjs
Set-StageSevenOutput 'target'
npm test -- --maxWorkers=4 server/services/assistant/grounding-stage7.test.js
Set-StageSevenOutput 'default'
npm test
Set-StageSevenOutput 'limited'
npm test -- --maxWorkers=4
npm run build
git diff --check
foreach ($case in 'assistant-correctness','xiaoy-rag-audit','xiaoy-rag-stage3','xiaoy-rag-stage4','xiaoy-rag-stage5','xiaoy-rag-stage6','xiaoy-rag-stage7') {
  Set-StageSevenOutput $case
  node "tests/browser/$case.mjs"
}
```

|命令组和本机记录|实测结果|
|---|---|
|知识 validate、build、audit、benchmark，finalQA0–3|均退出 0，124 文档、660 片、104 来源、386 断言，0 错误、16 警告、1 信息。索引 bdf9b6a5e669e45991d91e7380dedd71f84decb1f107c9456eeb3bd926764029。待核断言及未引用来源仍保留|
|商品 validate、audit、evaluate，finalQA4–6|111 款、49 品牌、14 品类、144 变体，独立 SKU 0。457/457。档案摘要和状态见累计审计|
|阶段一、三，finalQA7–8|联合 244/250，6 项不符。知识 202/202|
|阶段五、六，finalQA9–10|F 正例 144/144，负例 36/36，纯预算 3/3，b4 未全覆盖。原始 441/460 轮、104/122 组，兼容 460/460、122/122|
|阶段七，finalQA11/stage7.json|156/156，91 个关系和 65 个场景。失败负例、来源对象、模型收到和页面采用按不同分母核对|
|定向、默认、4 workers、构建，finalT0–3|22/22。两轮各 82 文件 1518/1518，耗时 22.24 和 20.26 秒。Vite 1891 模块，1.29 秒，保留大包提示。git diff --check 通过|
|浏览器，finalUI0–6、soloUI0|正确性 24/24，旧审计 16/18，三 32/32，四 104/104，五 24/24，六 30/30，七 22/22。每个视口模拟 search、model、search，工作台和未配置场景无需付费调用|

阶段七页面在 1440×900 和 360×900 各检查 11 项，包含工作台关联标题与 href、K022 缺口、原句及追问、切题到商品、历史价、成分未知、复合部分回答、模拟成功和失败、页面错误与宽度。检查展开、滚动、关闭及实际 API 编号、来源数量和标题。商品原链接由阶段四专项复核，外部落地页未访问。脚本退出码不能代替业务明细。

## 首次失败和修正历史

1. 初始五文件定向 328/331。网页引用节点缺失、来源 key 带入内部标识、功效说明错误进入未计划工具路径。修正来源投影和知识工具计划后，扩大到 assistant 目录和 knowledge-retrieval 仍有 601/603，超长输出和外部失败状态需分开处理。
2. 首次四并发 1493/1496。安全摘录和指令混在不同句时整页被丢弃，超长子题没有保留缺口，无商品合法旧方案一次修复后仍被拒。只保留独立安全原句，补超长状态和无商品模板兼容后 1496/1496。
3. 专项 eval7A0 为 155/156。伪造商品标记已被服务作为 ASSISTANT_UNAVAILABLE 503 拒绝，初写的脚本误要求普通 unavailable 响应。按原 general-fallback 契约改为精确断言错误码、状态和调用次数，另用 inject 验证不泄露标记。保留原标识及首轮报告。evalB0 和 finalQA11 均 156/156。
4. 新浏览器 devui1 首次在 K022 同时选中排查编号和来源容器，改为定位 div.xiaoy-sources 后 devuiB0 通过 22 项。旧审计有一轮 finalUI1 在移动端“打开导航”点击 10 秒超时，单跑 soloUI0 完整执行。1440 与 360 的 partial 旧断言仍失败，要求“粉底怎么涂和口红怎么画”缺口红。当前已命中 foundation-application-basics 与 lip-even，显示三条来源，未伪造缺口。
5. 收紧直接证据检查时一度把片段级支持当作失效，手动复现 K010、T023 后补独立 passage 状态，保留原审级。新 Vitest 首轮 18/19，并发测试的 ESM 与服务原生 CommonJS 各有一个索引，原生同实例复现已拦截。另有推荐提示裁剪误删已继承的预算和肤质，两种全量均 1513/1515。改为同一 CommonJS 缓存和最小有效条件后两组 67/67，两种全量均 1515/1515。再加预算、独有功效及空摘录三项，最终均 1518/1518。

## 回退、隐私与后续门禁

- 2026-12-23 北京时间 12:55:59、13:32:15、13:40:42 执行 git fetch origin dev。最后核验 dev、HEAD、origin/dev、FETCH_HEAD 及 ls-remote 均为阶段六归档 **32393092b559be0eb9c94a9691b3f87dba795d60**，差异 0/0。阶段六实现 68f748167f031a89876776bd68cd2e9487e11a02。arch-stage-00 至 14 保留，14 本地及远端剥离指向 f65780588b96de71c8ff79c81c2a9c333fa266f5。
- 未暂存、未提交、未推送、无新 SHA 或标签，未发布或删分支。起始干净，后出现负责人确认忽略的 Excel 锁文件。未提交修改不构成 Git 版本。忽略目录下 base.tar 为归档提交的 server、src、package.json 对照副本。handoff 只存本轮 36 个文件和校验清单，未包含用户表格、数据目录、日志和凭据。需要恢复时先在空目录导出上述归档提交，校验清单后仅在该副本叠加本轮文件，复跑本页命令。保留当前工作树，不执行覆盖、重置、清理或 stash。
- 待整体验收明确通过后再 fetch，遇远端变化保全工作并复核。只按白名单分批形成可构建提交，格式为“【问题】[R.111][阶段7]具体问题 【修改】实际改动”。公共回退先查依赖，逆序对真实提交执行 git revert，保留原始失败、反向提交、影响和复验记录。Git 不恢复浏览器数据、未跟踪文件、外部服务或环境变量。
- 尚待人工逐条审查和主站验收。阶段八再讨论单项调整与候选数量，九处理视觉反馈，十核对真实来源时效和冲突，十一处理真实供应商、公网、真机、跨浏览器和性能。未启动这些阶段。未改视频或赛事材料，历史演示不能作为本轮证明。
