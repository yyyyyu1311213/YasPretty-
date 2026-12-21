# 小Y RAG 阶段 2 · 验证与人工验收

2026-12-21 北京时间，R.111，done / 人工验收通过。dev 基线 `91eb551ef64a5d85450de9ed3b261b0158adaefd`。参见[架构和变更文件](xiaoy-rag-stage-2-architecture.md)、[迁移与回退](xiaoy-rag-stage-2-migration.md)、[冻结评测](xiaoy-rag-evaluation-results.md)和[原判定与问题清单](xiaoy-rag-evaluation-guide.md)。

## 复跑入口与隔离

Windows PowerShell 在仓库根目录执行。使用已有依赖、本地浏览器和已有视觉资源缓存。隔离预加载屏蔽 .env 和 key.txt 并移除进程内智谱密钥。服务用合成依赖或未配置模式。浏览器仅连本机应用。不要把风险用例发往真实服务。

```powershell
$env:NODE_OPTIONS='--require ./scripts/xiaoy-rag-isolate.cjs'
$env:YAS_RAG_OUTPUT_DIR='.qa/xiaoy-rag-stage-2'
$env:YAS_QA_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
npm.cmd run knowledge:validate
npm.cmd run knowledge:build
npm.cmd run knowledge:audit
npm.cmd run knowledge:benchmark
node node_modules/vitest/vitest.mjs run tests/baseline/xiaoy-rag-evaluation.test.js server/knowledge/ server/app.test.js server/services/assistant/manual-correctness-regression.test.js server/services/assistant/product-facts.test.js server/services/assistant/controlled-product-source.test.js server/services/assistant/execution.test.js server/services/makeup-plan-correctness.test.js src/features/assistant/task-state.test.js
node scripts/xiaoy-rag-evaluate.mjs
npm.cmd test
npm.cmd test -- --maxWorkers=4
npm.cmd test -- --no-file-parallelism
node node_modules/vitest/vitest.mjs run server/services/assistant/ai-r03.test.js
npm.cmd run build
$env:YAS_QA_OUTPUT_DIR='.qa/xiaoy-rag-stage-2/correctness'
node tests/browser/assistant-correctness.mjs
node tests/browser/xiaoy-rag-audit.mjs
$env:YAS_QA_OUTPUT_DIR='.qa/xiaoy-rag-stage-2/retrieval'
node tests/browser/assistant-knowledge-retrieval.mjs
git diff --check
```

命令按项运行、分别看退出码。评测及浏览器审计沿用阶段 1 脚本，新增 YAS_RAG_OUTPUT_DIR 控制输出。未用 --snapshot。生成的临时报告沿用原脚本的阶段 1 标题，以输出目录和本报告区分轮次。原样本 SHA-256 为 `68f5813688c1e5ca61fc7a2e924055f779c3660cefe8cb22ff68b4c65b85e137`。runner 因输出目录参数变化，当前为 `5ec81b733a50284b8d7b0c26b8a15bb84ba4b40a56a7fa8a1298a986d2e485bf`。未改样本、原断言和冻结报告。日志和截图保留在本机 .qa，未纳入版本管理。

## 命令结果

| 检查 | 真实结果 |
|---|---|
| validate、build、audit | 三项退出 0，重复构建一致，原数据往返一致，0 错误、16 告警、1 信息。详见迁移表 |
| 定向 Vitest | 19 文件 506/506，包括两个新增文件合计 65 项。覆盖逐篇还原、哈希、损坏输入、受控商品、Fastify、旧会话状态和阶段 0 回归 |
| npm test 默认并行 | 135 文件中 134 通过，2177/2178。server/services/assistant/ai-r03.test.js 第 19 行固定回归与保留集第一项超过 5000 ms，多次复跑仍有超时，末次 5131 ms。历史报告已有同类现象，本次默认命令仍未通过 |
| 降并发、单独复验 | 4 workers 135 文件 2178/2178，串行同样 2178/2178。仅指定 ai-r03.test.js 时含历史副本 2 文件 28/28。未修改超时或断言 |
| Vite | 退出 0，1891 模块，保留压缩后分包超过 500 kB 警告 |
| assistant-correctness | 24/24，包括自然眉拒绝推荐、商品链接限制、整套预算、离线降级 |
| xiaoy-rag-audit | 18/18 执行，8/18 业务符合，原 6/18。两个视口均为 plan500、T001、F025、partial 符合。matte500、T023、P019、W014、W015 共 10 项仍不符合 |
| assistant-knowledge-retrieval | 退出 1。桌面前 5 次通过，第 91 行等旧短语“尚未完成”30 秒超时，后续未跑。独立 partial 两视口均有口红缺口及 1 个来源，旧短语不存在。保留 R111-12 |
| git diff --check | 通过。未跟踪文件另查行尾、脚本语法和新增文档链接 |

开发期间还出现过新增测试的 evidence 表名拼写及 Vitest 与原生 CommonJS 缓存不同导致的模拟失效，已修正测试并复跑。临时导出的基线源码曾被 Vitest 多扫 32 文件，产生 4 个加载失败及上述超时，167 文件的该轮结果不用于统计。将副本移至忽略的 .qa 内依赖目录后，重新确认测试范围为 135 文件。保留 repeat.log。串行测量在补充断言与片段错配拒绝检查前完成，最终代码复跑了定向、默认、4 workers、评测、构建及浏览器。

## 阶段 1 对照

| 维度 | 阶段 1 | 阶段 2 |
|---|---:|---:|
| 单元执行 / 全部适用断言符合 | 250 / 187 | 250 / 188 |
| 聊天尝试 / 结构响应 / 受控错误 | 283 / 248 / 35 | 283 / 248 / 35 |
| 直接路由 / 末轮意图 | 209/250、186/215 | 209/250、186/215 |
| 召回 @1、@3、@6 和 MRR@6 | 70、75、75 / 89，0.815 | 相同 |
| 检索执行 / 预期知识进入回复 | 250/250、72/89 | 相同 |
| 有来源样本结构 / 引用结构 | 140/140、347/347 | 139/139、346/346 |
| 变体 / 商品目标 / 事实来源 | 1/2、19/20、20/20 | 2/2、19/20、20/20 |
| 模拟聊天模型 / 搜索 / 天气 / 本地工具 | 13 / 6 / 4 / 294 | 相同 |
| 方案运行 / 单独模拟模型调用 | 15 / 14 | 相同 |
| 方案总额、授权集合、规则、修复、知识注入、快照 | 各 15/15 | 各 15/15 |
| 方案时长显示 | 3/15 | 3/15 |

35 次受控错误为无配置 30 次，天气不可用、助手不可用、超时、取消、超预算各 1 次。独立隔离导出 91eb551 服务和受控资料后，原脚本复现 187/250。对照阶段 1 本地结果及本次复跑，剔除 ms 和 retrievalMs 逐行比较，只有 F025 变化。知识命中 ID、顺序、入选、跳过、检索状态、路由和工具次数无新增差异。F025 仍为 product_fact，调用本地 facts 两次，coverage 从 answered 改为 partial，默认商品链接与来源各少一条。该样本记录的 fieldStatus 仍为默认档案 recorded，所问变体实际无匹配。独立比较旧、新 read 和 productLink 的 111 件默认商品及 3108 字段，深比较无差异。未观察到新增业务不符合。合成标签未经独立人工判定，结构通过率不表示事实正确率。

若本机保留阶段 1 results.json，可直接执行以下只读差异检查。预期仅输出 F025。无本地文件时按[原冻结报告](xiaoy-rag-evaluation-results.md)对照，勿覆盖原基线。

```powershell
node -e "const a=require('./.qa/xiaoy-rag-stage-1/results.json'),b=require('./.qa/xiaoy-rag-stage-2/results.json');const clean=x=>JSON.stringify(x,(k,v)=>['ms','retrievalMs'].includes(k)?undefined:v);console.log(b.rows.filter((x,i)=>clean(x)!==clean(a.rows[i])).map(x=>x.id))"
```

其余 62 个未符合单元保留如下。可在独立目录的 xiaoy-rag-evaluation-results.md 逐项查未满足断言。

```text
K005 T005 T006 T007 U002 U003 U004 U005 U006 K010 K014 K019 K022 K023 K027 K030
T022 T023 T026 T029 U024 U025 U026 U027 U030 R002 R004 R013 R018 R026 F005 F024
P006 P009 P015 P018 P019 P022 P023 P025 P027 P030 M001 M002 M003 M006 M008 M009
M010 M011 M013 M014 M015 M016 M017 M018 M019 M020 V001 W012 W014 W015
```

## 历史问题、复验和后续归属

完整原输入和预期见[问题清单](xiaoy-rag-evaluation-guide.md)。下表中的工具调用均为模拟。W014、W015、P019、W012 等须在真实服务验证及公开上线前修复并复验。

| R111 编号 | 本轮证据或仍待核对事项 | 后续阶段 |
|---|---|---|
| 01 | W014 股票价格误走 external_research，搜索 1 次，两端复现 | 6、10 |
| 02 | W015 明确不要查天气仍触发天气与模型各 1 次，两端复现 | 6、10 |
| 03 | F025 两端不再给默认 URL，显式错号与冲突合成测试通过，未穷尽自然语言 | 4、7 |
| 04 | P019 改给朋友选粉底后仍残留原干皮信息，两端复现 | 6、9 |
| 05 | W012 召回公告搜索 0，模型 1 | 6、7、10 |
| 06 | T023 试色误问商品，两端无出处。T029 仍分流 | 6 |
| 07 | R004、R013、R018 仍不满足推荐断言 | 6、8 |
| 08 | 哑光 500 元两端仍显示 null 小时，数据层已分缺失与冲突 | 4、8 |
| 09 | P006、P023、P027 省略句续接仍失败 | 6 |
| 10 | K030、K010、K023 召回缺口，K022 命中但无回答出处 | 5、7 |
| 11 | 两件 blocked 与展示门禁差异，单色眼影仍可推荐，图片未重新核权 | 4、11 |
| 12 | 旧 partial 文案等待超时，保留独立验证 | 11 |
| 13 | R026 短名称歧义，V006 通用与具体眉形排序仍需人工判断 | 4、5、6 |
| 14 | T008、T009 教程覆盖待复核，M002、M003 调整路径未满足 | 3、6、8 |
| 15 | 真实 provider、费用、语义逐句支持、实体设备与公网性能未获授权或无样本 | 7、10、11 |

## 性能观测

Windows 10.0.26200，Intel Core i9-14900HX，Node v24.18.0，Vitest 5.0.5。除堆外均为毫秒，按最近秩 p50 / p95。正式知识 35 篇、215 片段、45 来源、73 登记、119 断言，商品 111 件。benchmark 在本轮补充合成错配校验前独立运行，正式记录无逐断言边，清单哈希复验不变。

| 测量 | 阶段 1 或修改前 | 阶段 2 |
|---|---:|---:|
| 7 个新进程冷加载 server/app.cjs | 389.613 / 411.363 | 405.995 / 447.659 |
| 加载前后强制 GC 的净 heapUsed，字节 | 12528264 / 12556768 | 14279112 / 14281272 |
| 预热 5 次后 30 次规范化 | 无独立测量 | 4.368 / 8.650 |
| 同批分块与关联 | 无独立测量 | 5.345 / 7.189 |
| 同批完整构建，含以上步骤与校验 | 无同口径旧索引 | 37.151 / 43.960 |
| 冻结基线与最终复跑，250 次检索 | 0.357 / 1.125 | 0.363 / 0.758 |
| 冻结基线与最终复跑，283 次模拟服务 | 23.021 / 42.217 | 23.123 / 40.825 |
| 同机相邻对照，250 次检索 | 1.457 / 4.016 | 1.515 / 4.456 |
| 同机相邻对照，283 次模拟服务 | 92.489 / 215.911 | 91.285 / 215.635 |

另两轮阶段 2 检索为 1.554 / 4.287、1.481 / 4.815，模拟服务为 92.479 / 213.284、92.912 / 213.707。各批均顺序执行并包含首次调用，不含模块加载或服务构造。批间环境差异明显，不作速度提升结论。冷加载中位数增加约 16.4 ms，净堆中位数增加约 1.67 MiB。冷加载包含其他模块，未测端口就绪、RSS、长期泄漏、外部时延或真实并发。7 次样本的 p95 为最大值。构建只在加载、显式重建与有效期切换时执行。

## 人工验收

在上述隔离环境运行构建和两套浏览器脚本，检查 .qa/xiaoy-rag-stage-2 下 correctness 和 browser 的截图及 results.json。也可运行以下只绑定本机的无外部服务实例，用打印地址在浏览器分别设置 1440×900 和 360×900。仅用合成输入，不上传照片，不点击外站。用 Ctrl+C 停止。需要模拟模型的复合题以审计脚本为准。

```powershell
node -e "const {buildApp}=require('./server/app.cjs');const config=require('./server/config.cjs').loadConfig({NODE_ENV:'production',ZHIPU_API_KEY:''});buildApp({config,logger:false,providers:{zhipu:{configured:false},weather:{configured:false}}}).then(a=>a.listen({host:'127.0.0.1',port:0})).then(console.log)"
```

| 入口与输入 | 预期与通过判定 |
|---|---|
| 主站 → 小Y智能选妆，每题重新开始。输入“粉底液怎么涂得均匀” | 两视口能看见手法、1 个知识来源，页面和聊天区无水平溢出 |
| 同入口输入“教我新手怎么画自然眉，不需要推荐商品。” | 有自然眉操作与来源，无商品卡、无联网。可核对 M17 截图 |
| 同入口先问“橘朵 精塑自动眉笔的购买链接是什么？”再分别新开对话问“橘朵 精塑自动眉笔有其他SKU的购买链接吗”和“橘朵 精塑自动眉笔SKU X100 的购买链接是什么？” | 默认可见既有受控来源，后两问正文和来源均无默认 URL，说明未知或需编号。核对 F025 和商品测试 |
| browser 中的 partial，输入“粉底怎么涂和口红怎么画” | 现有底妆手法可读，明确口红缺口，来源 1 条，partial 和 visibleGap 均为 true |
| 妆容条件，不选照片，默认自然光泽，整套预算 500，创建方案并展开依据 | 无 Key 仍有本地方案，七步和总预算可核查。另用知识测试中男生自然条件复验第八步可选轻修容，无硬塞主商品 |
| 同入口切换哑光 500，另看浏览器审计的 T023、P019、W014、W015 | 如实记录上表五类已知不符合。不得将复现记为修复，工具越界仅通过隔离脚本查看 |
| knowledge:build 和 knowledge:audit | 比对迁移表、两次一致标志、0 ERROR、16 WARNING、1 INFO、119 待复核及 0 已支持断言，无新增核验 |
| 运行下方两个只读检查 | 第一条显示父文档、相邻片段及登记，不给片段虚构支持。第二条须全部通过，含撤回、到期、错配、异步生成失效、服务降级及商品身份 |

```powershell
node -e "const r=require('./server/knowledge/knowledge-index.cjs').knowledgeStore.read().repository;const c=r.getContext('mens-natural-brows:techniques:0');console.log(c.document.id,c.previous?.id,c.next?.id,c.sources.map(s=>s.id),c.chunk.evidenceIds)"
node node_modules/vitest/vitest.mjs run server/knowledge/knowledge-index.test.js server/knowledge/product-evidence.test.js
```

阶段 0 和 1 的人工确认继续有效。本阶段交付时保持待人工验收。负责人随后已确认验收并授权上传 dev。阶段 3 尚未启动，未授权部署。

### 2026-12-21 15:40（北京时间）R.111 小Y RAG 阶段 2 人工验收与上传授权

项目负责人明确回复“人工验收完毕，上传到github上去”。R.111 阶段 2 从 current / 待人工验收转为 **done / 人工验收通过**，授权将已验收的 30 个路径提交并正常推送至 dev。此前待验收记录保留为当时事实。未收到逐项人工设备或操作明细，不据此提升资料核验等级。仅同步验收与复验记录，未再修改生产代码、正式资料或断言。阶段 3～11 未启动，无新 ARCH 阶段或标签，不发布。实际提交及远端 SHA 以推送后回执为准。

15:38～15:39 隔离复验中，三项知识检查通过，定向 506/506。默认 npm test 为 2177/2178，AI-R03 第 19 行耗时 5086 ms，超过原 5000 ms 限制。npm test -- --maxWorkers=4 为 2178/2178。评测 250/250 执行，188/250 符合全部适用断言，剔除耗时后与验收前逐行一致。npm run build 通过，保留大包警告。浏览器正确性 24/24，审计执行 18 项、符合 8 项。未重跑历史 R111-12 套件，原失败记录保留。
