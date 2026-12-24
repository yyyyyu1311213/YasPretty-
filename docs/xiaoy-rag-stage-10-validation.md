# R.111 阶段 10 验证、问题记录与回退

2026-12-24 北京时间，负责人确认 R.111 阶段 10（S10-01～18）**done / 人工验收通过**，并授权将验收范围上传 GitHub。实现提交 `8c3505942ffbffb14970b59e35c6871ba74f11c7`，回退基线 `f06e4b729fa7539e5c980ba29f3ede68e23bac7f`。阶段 11 为唯一专项 `current / 待开发授权`，尚未实施。本次不创建 ARCH 阶段或标签，不发布真实知识。

### 验收前交付记录（按当时状态保留）

2026-12-24 北京时间，**current / 待人工验收**。S10-01～18，关联 R111-01、02、03、04、09、10、11、12、13、14。阶段 0～9 的已验收范围保留，本次不重新组织历史人工验收，不创建 ARCH 阶段或标签，不进入阶段十一。

[十八项盘点与实际链路](xiaoy-rag-stage-10-external-research.md) · [来源政策](xiaoy-rag-stage-10-source-policy.md) · [CLI](xiaoy-rag-stage-10-knowledge-update.md) · [指标](xiaoy-rag-stage-10-evaluation.md) · [人工验收清单](xiaoy-rag-stage-10-acceptance.md)

## 基线、回退和版本操作

开发基线 dev / HEAD / 已核验 origin/dev 均为 `f06e4b729fa7539e5c980ba29f3ede68e23bac7f`。阶段九实现为 `8d3811d594e3d39095802530d30823f307a1c983`。起始工作树与暂存区干净，所有本次修改仍未暂存。2026-12-24 20:42:41 再次 fetch 及 ls-remote，dev、HEAD、origin/dev 与实际远端一致，tag 对象与指向均未变化。不存在本阶段提交 SHA、tag 或远端归档。

保留已有 arch-stage-14 对象 `2e09f6ffc64b6f742e62caf0de5971f2feb63f01`，指向 `f65780588b96de71c8ff79c81c2a9c333fa266f5`。本专项不复用或移动该标签。

额外导出基线 .qa/r111-10/stage9-f06e4b7.zip，239,499,697 字节、1971 条目。ZIP 注释为完整基线 SHA，SHA256 为 `F88EF400AF88DB84CCD22AA91C036E5F9E466734DBCF0B9D4DE28C38ABDAD1D6`。已检查启动代码与主站文件条目。该 ZIP 只有已归档源码，不含本轮未提交修改。没有执行覆盖恢复或运行时回滚演练。

人工验收前保留现场，不执行 reset、restore 覆盖、stash、提交、推送、打标签、发布或分支删除。后续授权归档时只暂存下表范围，提交信息使用 `【问题】R.111/S10 … 【修改】…` 并与实际范围对应。先重新 fetch 检查 dev 顶端和差异，有冲突按仓库规则处理。实际生成 SHA 后再记录，不虚构回退点。公共历史回退优先创建 git revert 反向提交，先核对依赖并重跑验证，不强推。Git 及源码 ZIP 均不能恢复浏览器数据、环境变量、外部页面或 .runtime 状态。

知识版本回退另走 CLI，永久撤回清单在旧 release 上继续生效。真实运行目录本次没有创建或发布，全部发布演练只使用 .qa 合成数据。拥有文件系统写权限的维护者可改写文件，--human 与 hash 只表示声明和一致性，未实现管理员身份认证或不可伪造审计。

## 实际修改文件

| 范围 | 文件与职责 |
| --- | --- |
| 配置与主文档 | .env.example、README.md、docs/frontend-architecture-migration-plan.md、docs/xiaoy-rag-implementation-plan.md、docs/xiaoy-rag-stage-9-privacy.md、两份累计报告 |
| 阶段文档 | docs/xiaoy-rag-stage-10-{external-research,source-policy,knowledge-update,evaluation,validation,acceptance}.md |
| Provider | server/providers/external-policy.cjs、external-provider.cjs、weather-provider.cjs、zhipu-provider.cjs |
| 网关与数据边界 | server/app.cjs、server/schemas.cjs |
| 助手编排 | server/services/assistant-service.cjs |
| 请求与来源 | server/services/assistant/research-plan.cjs、external-source.cjs、research-run.cjs |
| 原有回答与工具 | server/services/assistant/answer-check.cjs、dialogue-resolution.cjs、execution.cjs、fact-answer.cjs、intent-router.cjs、research-answer.cjs、research-policy.cjs、research-request.cjs、tool-registry.cjs |
| 知识与方案 | server/knowledge/knowledge-index.cjs、release-state.cjs、updates.cjs、server/services/plan-session.cjs |
| 前端 | src/features/assistant/assistant.css、components/SourceList.jsx、dialogue-policy.js、hooks/useAssistant.js、hooks/useAssistant.test.js、intentUtils.js，src/features/makeup-plan/components/PlanResult.jsx |
| 自动化 | scripts/knowledge-update.mjs、xiaoy-rag-stage9.mjs、xiaoy-rag-stage10.mjs、xiaoy-rag-update-fixture.mjs，server/services/assistant/stage10.test.js、tests/browser/xiaoy-rag-stage10.mjs |

没有新增依赖或修改 package/lock，没有更换供应商，没有扩商品、改人工表、添加正式知识或改图片与授权。stage9 脚本补齐任务书命令入口，运行已有阶段九 Vitest，新增 Hook 回归后为 328 项，没有改旧断言。

## 隔离复跑命令

Windows PowerShell、Node 24.18.0、npm.cmd 11.16.0，真实 Chrome 可用。所有命令使用预加载隔离脚本，屏蔽 .env/key.txt 与真实密钥，输出目录每次独立。不要直接启动会读取本机配置的默认服务来代替以下测试。

```powershell
$env:GIT_CONFIG_COUNT='0'
$env:NODE_OPTIONS='--require ./scripts/xiaoy-rag-isolate.cjs'
$env:YAS_RAG_OUTPUT_DIR='.qa/r111-10/replay-'+(Get-Date -Format 'yyyyMMdd-HHmmssfff')
$env:YAS_QA_OUTPUT_DIR=$env:YAS_RAG_OUTPUT_DIR+'/correctness'
$env:YAS_AI_R03_EVAL_OUTPUT=$env:YAS_RAG_OUTPUT_DIR+'/r03.json'
New-Item -ItemType Directory -Force $env:YAS_RAG_OUTPUT_DIR | Out-Null
npm.cmd run knowledge:validate
npm.cmd run knowledge:build
npm.cmd run knowledge:audit
npm.cmd run knowledge:benchmark
npm.cmd run products:validate
npm.cmd run products:audit
npm.cmd run products:evaluate
node scripts/xiaoy-rag-evaluate.mjs
node scripts/xiaoy-rag-stage3.mjs
node --expose-gc scripts/xiaoy-rag-stage5.mjs
node scripts/xiaoy-rag-stage6.mjs
node scripts/xiaoy-rag-stage7.mjs
node scripts/xiaoy-rag-stage8.mjs
node scripts/xiaoy-rag-stage9.mjs
node scripts/xiaoy-rag-stage10.mjs
npm.cmd test
npm.cmd test -- --maxWorkers=4
npm.cmd run build
git diff --check
```

使用新目录重跑同一专项，避免 wx 保护覆盖先前证据。CLI 的 dry-run、隔离导入、审核、发布、撤回及回退实操见[完整命令](xiaoy-rag-stage-10-knowledge-update.md)。stage10 Vitest 通过真实子进程执行 CLI，另有 37 项生命周期夹具，未把模拟审核写成人工回执。

## 业务结果

下表分别核对结果 JSON 与业务断言，exit 0 不代表所有冻结预期满足。最终代码增加锚点规范化，相关测试将不同 fragment 归为同一页面，撤回不能借锚点变体恢复，商品 ID、SKU、版本、签名查询参数保留。

| 命令 | 真实结果与限制 |
| --- | --- |
| knowledge:validate / build / audit | 通过。124 文档、660 片段、104 来源，295 条待核断言与未引用来源提示保留，未扩库 |
| knowledge:benchmark | 完成 30 次暖构建，具体分位数见评测，不能当单请求耗时 |
| products:validate / audit | 通过，111 商品、49 品牌、14 品类、144 变体，原 pending/unknown 不变 |
| products:evaluate | 457/457 |
| xiaoy-rag-evaluate | 直接 243/250，联合 244/250，6 个历史差异保留 |
| stage3 | 202/202 |
| stage5 | 正例 144/144，负例 36/36，纯预算 3/3，装配目标 160/161，多目标完整 13/14，b4 缺口保留 |
| stage6 | 原始 441/460 轮、104/122 完整组，19 轮历史标签差异保留 |
| stage7 | 156/156 |
| stage8 | 146/146 |
| stage9 | 7 文件 328/328 |
| stage10 | 160/160，11 组，禁止调用/私人外发/超预算探针各 0 |
| npm test | 两轮 88 文件，各 1591/1591 |
| npm test -- --maxWorkers=4 | 88 文件 1591/1591 |
| npm run build | 通过，主包 1073.33 kB、Three.js 743.28 kB，原大包警告保留 |
| git diff --check | 通过，交付前再核对 |

结果与日志位于被忽略的 .qa/r111-10，final-* 为第一次完整最终复测，seal-* 为锚点补强后的复测。seal 中默认及四 worker 各 1591/1591、构建成功。seal-browser-* 使用最后构建再次逐项运行浏览器。receipt-* 在生命周期场景标识去重后重跑专项、默认和四 worker，断言与生产代码未变化。首次失败输出保留，没有删失败后只展示成功。脚本标签、样本、逐项结果和调用口径见[评测文档](xiaoy-rag-stage-10-evaluation.md)。

## 浏览器

构建后顺序执行以下入口。每个入口使用独立输出目录，真实主站与本机 Fastify 同源 HTTP、注入模拟供应商，未读取真实 Key。

```powershell
node tests/browser/assistant-correctness.mjs
node tests/browser/xiaoy-rag-audit.mjs
node tests/browser/xiaoy-rag-stage3.mjs
node tests/browser/xiaoy-rag-stage4.mjs
node tests/browser/xiaoy-rag-stage5.mjs
node tests/browser/xiaoy-rag-stage6.mjs
node tests/browser/xiaoy-rag-stage7.mjs
node tests/browser/xiaoy-rag-stage8.mjs
node tests/browser/xiaoy-rag-stage9.mjs
node tests/browser/xiaoy-rag-stage10.mjs
```

桌面 1440px 与 360px。正确性 24/24，旧审计 16/18，阶段三至九依次 32/32、104/104、24/24、30/30、22/22、76/76、48/48，阶段十 36/36。旧审计两项要求口红知识缺口，现有知识已覆盖，保留原断言与实际差异。阶段十每端 18 项，覆盖 W012 正常/空源/冲突、W014/W015、来源展开、历史价格、无 Key/失败、日期地点续接、隐私、缓存时间、撤回及迟到响应，检查布局溢出与未处理页面错误。没有实体手机、真实供应商或跨浏览器验证。

## 首次失败、根因及复跑

| 记录 | 实际失败与处理 | 后续证据 |
| --- | --- | --- |
| target1 | 604/607，AI-R03 超时，年度摘要被 TTL 拒绝，空源错误码与旧契约不一致 | 明确历史年度边界及错误码，target2 84/84 |
| c-default / c-limited | 各 1566/1568，年度口红摘要与天气缓存额外字段不符合 strict ExternalContext | 不把缓存内部字段传入公开结果，app2 93/93 |
| policy3 / policy4 | 849/856、853/856，澄清规则过宽，城市子句及国家限定解析错误 | 收窄澄清与城市解析，policy5 406/406 |
| unit10a | 19/20，巴黎法国今天被贪婪解析 | 修国家限定，unit10b 通过，最终全量包含新回归 |
| ten3 | 157/158，抽检请求错误接受召回主题摘要 | 新 inspection 主题，ten4 158/158，预算扩展后 ten6 160/160 |
| browser10a | 来源选择器匹配多个节点 | 限定来源容器，browser10b 32/32 |
| hook10 | 81/82，无来源但 answerMode=search 回答仍进入后续模型历史 | 同时按回答模式过滤，hook10b 82/82 |
| browser10c / d | 32/36、34/36，缓存命中未登记 search 依赖，模型被 UNPLANNED_TOOL 阻止，撤回断言文案过窄 | 缓存读取经执行器本地校验，断言检查来源与状态，browser10e 36/36 |
| 最终审阅 | 发现同页不同锚点的撤回别名风险，补 publicUrl 去 fragment | 保留查询参数，实际 CLI 撤回及专项规范化断言进入 seal 复跑 |

阶段五 b4、阶段六 19 轮差异、冻结 6 题和旧页面 2 项继续存在，不将历史失败标成修复。完整原始文件只在本机忽略目录，公开文档保留可复跑命令和必要摘要。

## 数据提交规范及未验证项

**本阶段无新增核验，继承上一条结论。** 商品档案 SHA256 仍为 `4fd4b520be2ee587fe8828b76b9b753835586238846f200f3a9cc93455bd4d92`。111 款、人工表导航例外、35 条分享地址、29/35 号图片来源缺口与授权风险不变。未将搜索摘要、编辑评分或合成审核提升为事实验证。

仅计划纳入本轮源码、合成测试及文档。不得纳入 .qa、源码 ZIP、截图、日志、.runtime、构建产物、真实候选、用户照片/对话/画像/记忆、私有配置或密钥。正式商品文件与知识 entries/references/catalog 本轮没有内容修改。交付前核对 Git 清单、暂存区为空与受控数据摘要，没有自动暂存。

未验证真实搜索和天气供应商、web-search-pro 参数映射、页面身份与完整语义、全网召回覆盖、真实公网配额、弱网、跨进程/多机知识切换、断电恢复、实体手机和跨浏览器。没有新增通用网页读取，URL 检查不等同通用 SSRF 抓取防御。手动来源观察不能自动判断页面含义，--human 不提供身份认证。阶段十一应在另获授权后覆盖这些项目，本次不提前实施或声称上线。

README、计划、两份累计报告与代码按本轮范围同步。AGENTS 与 FINAL-PROMPT 目标无须改动，没有制作或修改视频、赛事材料，不将本地模拟结果表述为实际上线或人工通过。


### 2026-12-24 20:49:25 北京时间 · R.111 阶段 10 交付复核

S10-01～18，**current / 待人工验收**。20:42:41、20:49:25 重新 fetch，并核对 ls-remote，dev、HEAD、origin/dev 与远端均指向 `f06e4b729fa7539e5c980ba29f3ede68e23bac7f`，ahead/behind 0/0，arch-stage-14 对象和指向未变。30 个已跟踪修改、19 个未跟踪新增，共 49 个路径，暂存区为空。暂无阶段十提交 SHA/tag，无推送、发布或下一阶段实施。

seal 复测默认与四 worker 各 1591/1591，构建成功。seal-browser 的最终双端专项 36/36，旧审计 16/18，其他相关浏览器结果与前轮一致。receipt 仅区分过期候选和复查过期的场景标识，160 个 group/id 唯一，专项 160/160，默认与四 worker 各 1591/1591。未改变生产代码或原断言。Git 差异空白检查通过，关联 Markdown 本地路径有效。合成数据、ZIP、运行状态、测试输出与用户资料不纳入提交。

本阶段无新增核验，继承上一条结论。正式商品和知识文件无内容变化。源码备份 SHA256 复核一致，运行时知识目录未创建。真实供应商、页面语义、实体手机、跨浏览器及公网仍未验证。


## 2026-12-24 · R.111 阶段 10 人工验收与归档授权

2026-12-24 北京时间，负责人确认 R.111 阶段 10（S10-01～18）**done / 人工验收通过**，并授权将验收范围上传 GitHub。实现提交 `8c3505942ffbffb14970b59e35c6871ba74f11c7`，回退基线 `f06e4b729fa7539e5c980ba29f3ede68e23bac7f`。阶段 11 为唯一专项 `current / 待开发授权`，尚未实施。本次不创建 ARCH 阶段或标签，不发布真实知识。

20:54:28、20:56:44 北京时间重新 fetch，核对 dev 与 origin/dev 同指上述回退基线。暂存检查发现两个新增脚本末行混用换行符，已统一为 LF 并通过语法及差异检查。实现提交包含 37 个路径，另以 12 份文档记录验收。此前待验收状态及首次失败保留为历史。实际归档提交和远端 SHA 以推送后核验回执为准。

本阶段无新增核验，继承上一条结论。沿用验收前专项 160/160、全量和四 worker 各 1591/1591、双端 36/36、构建通过的记录。冻结 244/250、阶段五 b4、阶段六 19 轮及旧页面 16/18 差异继续保留。人工验收不构成真实供应商、页面语义、真机、公网或商品资料及图片许可的独立核验。
