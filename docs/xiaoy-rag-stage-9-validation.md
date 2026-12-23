# R.111 阶段 9 验证、问题追溯与回退

2026-12-24 北京时间，负责人确认 R.111 阶段 9（S9-01～07）人工验收通过并授权上传 GitHub。阶段九为 **done / 人工验收通过**，实现提交 `8d3811d594e3d39095802530d30823f307a1c983`，回退基线 `42f7751b0deab709eb167ae6ddd1d6b4b5ab673d`。阶段 10 是唯一专项 `current / 待开发授权`，尚未实施。 ARCH-14 保持 done，未新建 ARCH 阶段或专项标签。

2026-12-24 北京时间，00:08～00:16 多次访问 GitHub 遇到 HTTPS 重置或超时。00:18 直接查询、00:21:12 浅层 fetch 和 00:24:27 常规 fetch 均核对远端 dev 位于 `42f7751`。00:25:17 确认已恢复完整提交历史，阶段九实现直接接在阶段八归档提交之后。

默认与 4 workers 两轮 Vitest 各 87 文件、1568/1568。定向 327/327。生产构建成功，保留超过 500 kB 的分块提示。Chrome 桌面与 360px 阶段九 48/48、阶段八 76/76。商品 457/457，阶段三 202/202，七 156/156，八 146/146。冻结评测 244/250、阶段五多目标 13/14、阶段六原始 441/460 轮和 104/122 组、旧页面审计 16/18 仍有差异。

## 问题定位

| 编号与关联 | 复现或风险 | 修改及验证位置 |
| --- | --- | --- |
| S9-01 · R111-04、09 | 保存偏好后为朋友选妆，或撤回时旧请求尚未结束 | memoryStore、useAssistant、useMakeupPlan 按主体和当前请求隔离。跨标签撤回、离线与迟到响应检查见 hook 和浏览器 |
| S9-02 · R111-04 | 普通画像没有逐条确认和 30 天期限 | 版本化 memory 模块限制字段、来源、期限和数量。测试过期边界、独立到期、未知版本、写失败及撤回 |
| S9-03 · R111-01、02 | 私有追问可能随历史、任务或工具外发 | assistantApi、服务编排、Fastify 和 schema 限制工具。私有消息不写入对话历史，相关任务只在页面内续接。天气负例和模拟 provider 检查 |
| S9-04 · R111-13 | 模糊照片或被遮挡的部位可能被当作确定依据 | captureQuality、visualAnalysis 和 visualKnowledgeQuery 限定估算、用户修正、未知与质量提示。无人脸和多人分支检查 |
| S9-05 · R111-08、14 | 商品反馈可能绕过预算或改变事实 | recommendation.v9.1 保留评分权重和硬筛，规则同分后比较个人偏好。整套先比较覆盖、步骤优先级和分数。方案反馈仅存本机 |
| S9-06 · R111-15 | 生产页面加载兼容 WASM 时得到 HTML，编译受 CSP 限制 | setup-face-engines 复制同一依赖的 SIMD 与兼容 JS/WASM，合计约 19.3 MB。Fastify 允许 wasm-unsafe-eval，未放开 JS eval。两个视口空白图复测 |
| S9-07 · R111-09 | 一款旧断言冲突，多款油皮请求又被追问肤质 | 保留一款输入，按已验收数量只断言一件。旧两款和三款 ID 顺序移到明确多款对照。skinObservation 补齐一至三款的肤质条件识别。冻结题集未改 |

## 验证与首败

使用 Node 24.18.0、Vitest 5.0.5 和 Chrome 159.0.8154.108，浏览器宽 1440 与 360。脚本使用隔离环境、模拟 provider 或合成输入。原始结果位于本机忽略目录 `.qa/r111-9-regression` 和 `.qa/stage9-*.log`。下列记录基于实际输出及业务断言。

- 初次全量 1531/1544。三条阶段八数量预期、九条 App effect 模拟、一条虚拟时间问题。定向 267/270 时误改多款断言，恢复后另有 AbortSignal 参数匹配问题 148/150。修正后中间全量依次 1553/1553、1554/1554、1561/1561，新增合成测试后最终两轮各 1568/1568。
- 新增三款对照首轮定向 326/327。“预算1000帮我推荐三款油皮可用的粉底液”触发重复问卷，补齐数量表达后原句复测 327/327，返回 estee-lauder-double-wear、dior-forever-matte、ysl-all-hours。旧测试原文与失败记录可在阶段八基线和[阶段八验证](xiaoy-rag-stage-8-validation.md)复查。
- 独立浏览器初版首页路径及跨标签渲染等待超时。修正后两次 44/46，两个视口的本地视觉加载失败，见 browser-c、d。S9-06 修复后 browser-e 为 46/46。增加他人管理面板隐藏检查后 48/48。真实 MediaPipe 仅测本机空白合成 PNG，无脸且分析期 POST 0。多人用模拟返回，修正界面用独立挂载的真实 React 控件和合成枚举。
- 旧阶段六等待被重置中止的请求返回，首轮桌面最后一项超时。改为等待 Playwright 拦截处理结束，保留迟到结果不得覆盖新任务的业务断言。复跑及最终构建后均 30/30。
- 浏览器正确性 24/24，旧审计 16/18（两个视口 partial 仍期待口红知识缺口），阶段三至九依次 32/32、104/104、24/24、30/30、22/22、76/76、48/48。最终构建前后重复检查阶段六、八和九。
- 冻结原始 243/250，按原检查口径 244/250，差异 T005、T006、T007、U005、U006、K030。阶段五 b4 仍少一项目标。阶段六原标签差异 19 轮。均未借退出码标为全过。
- 商品与知识验证、构建、审计、基准执行成功。知识仍有未引用来源和待审主张。知识构建 30 次暖运行中位 20.308 ms、P95 22.270 ms。阶段八模拟 chat 1 次、外部调用 0。本阶段未调用真实外部业务或付费服务。构建 main 约 1072 kB、three 约 743 kB，保留大包警告。
- 没有真实用户照片、PRNet 真图验证、独立语义盲审、实体手机、跨浏览器、公网或真实模型质量结论。无自动反馈学习、服务端账户或跨设备同步。视觉阈值、共享设备、匿名快照和授权风险见[隐私边界](xiaoy-rag-stage-9-privacy.md)。

## 复跑

每次用新目录，核对日志与 results.json。浏览器需本机 Chrome 和 Playwright。使用现有构建依赖，未增加库。全量、构建及历史评测可以分别运行。

```powershell
$env:GIT_CONFIG_COUNT='0'
$env:NODE_OPTIONS='--require ./scripts/xiaoy-rag-isolate.cjs'
$root='.qa/r111-9-'+(Get-Date -Format 'yyyyMMdd-HHmmssfff')
function Set-StageNineOutput([string]$Name) {
  $env:YAS_RAG_OUTPUT_DIR="$root/$Name"
  $env:YAS_QA_OUTPUT_DIR="$root/$Name/correctness"
  $env:YAS_AI_R03_EVAL_OUTPUT="$root/$Name/r03.json"
  New-Item -ItemType Directory -Force $env:YAS_RAG_OUTPUT_DIR | Out-Null
}

foreach ($item in 'knowledge:validate','knowledge:build','knowledge:audit','knowledge:benchmark','products:validate','products:audit','products:evaluate') {
  Set-StageNineOutput ($item.Replace(':','-'))
  npm run $item
}
foreach ($item in 'evaluate','stage3','stage5','stage6','stage7','stage8') {
  Set-StageNineOutput $item
  if ($item -eq 'stage5') { node --expose-gc scripts/xiaoy-rag-stage5.mjs }
  else { node "scripts/xiaoy-rag-$item.mjs" }
}
Set-StageNineOutput 'target'
npm test -- --maxWorkers=4 src/features/memory src/features/visual-analysis/captureQuality.test.js src/features/visual-analysis/mediaPipeReconstruction.test.js src/features/assistant/hooks/useAssistant.test.js server/services/assistant/assistant.test.js server/services/assistant/skin-guidance.test.js server/services/assistant/visual-analysis-context.test.js
Set-StageNineOutput 'default'
npm test
Set-StageNineOutput 'limited'
npm test -- --maxWorkers=4
npm run build
git diff --check
foreach ($case in 'assistant-correctness','xiaoy-rag-audit','xiaoy-rag-stage3','xiaoy-rag-stage4','xiaoy-rag-stage5','xiaoy-rag-stage6','xiaoy-rag-stage7','xiaoy-rag-stage8','xiaoy-rag-stage9') {
  Set-StageNineOutput $case
  node "tests/browser/$case.mjs"
}
```

## 变更清单与提交约束

### 负责人验收与上传记录

负责人明确回复“人工验收完毕 上传到GitHub去”。验收涵盖阶段九源码、测试、阶段记录和累计台账。实现与文档分开提交，归档 SHA 和远端分支指向以推送后回执为准。

本轮 45 个实现、构建和测试路径如下。另同步 README、专项计划、前端迁移计划、累计交付报告、数据审计及本阶段隐私、验证、验收三份文档。

```text
scripts/setup-face-engines.mjs
server/app.cjs
server/schemas.cjs
server/services/assistant-service.cjs
server/services/assistant/assistant.test.js
server/services/assistant/parameters.cjs
server/services/assistant/skin-guidance.test.js
server/services/assistant/visual-analysis-context.test.js
server/services/makeup-plan-rules.cjs
server/services/makeup-plan-service.cjs
server/services/plan-combination.cjs
server/services/plan-stage8.test.js
src/App.jsx
src/contracts/assistant.js
src/contracts/makeupPlan.js
src/contracts/userProfile.js
src/contracts/visualAnalysis.js
src/contracts/visualAnalysis.test.js
src/features/app-shell/App.test.jsx
src/features/assistant/assistantApi.js
src/features/assistant/assistantUtils.js
src/features/assistant/components/AssistantMessages.jsx
src/features/assistant/components/VisualAnalysisContext.test.jsx
src/features/assistant/components/XiaoYAssistant.jsx
src/features/assistant/hooks/useAssistant.js
src/features/assistant/hooks/useAssistant.test.js
src/features/assistant/skinObservation.js
src/features/makeup-plan/components/PlanResult.jsx
src/features/makeup-plan/hooks/useMakeupPlan.js
src/features/makeup-plan/hooks/useMakeupPlan.test.js
src/features/recommendation/engine.js
src/features/visual-analysis/FaceStudy.jsx
src/features/visual-analysis/mediaPipeReconstruction.js
src/lib/storage/storageClient.js
src/lib/storage/storageKeys.js
tests/browser/xiaoy-rag-stage6.mjs
src/features/memory/MemoryControls.jsx
src/features/memory/memory.css
src/features/memory/memoryStore.js
src/features/memory/memoryStore.test.js
src/features/memory/useLocalMemory.js
src/features/visual-analysis/captureQuality.js
src/features/visual-analysis/captureQuality.test.js
src/features/visual-analysis/mediaPipeReconstruction.test.js
tests/browser/xiaoy-rag-stage9.mjs
```

验收前保留工作树，不能将其视作版本回退点。回查阶段八可在单独目录解包 `git archive --format=zip --output=.qa/stage8-42f7751.zip 42f7751` 生成的源码，不覆盖当前目录。重新构建所需环境和模型资产不在 Git 中。

2026-12-23 23:59:24 北京时间再次核对远端 dev 和本地 HEAD 仍为 `42f7751`，arch-stage-14 在本地与远端均指向 `f65780588b96de71c8ff79c81c2a9c333fa266f5`。已检查 45 个代码及测试路径、8 份文档和 26 个阶段九链接，暂存区为空。2026-12-24 00:00:05 北京时间从该已归档提交导出本机 `.qa/stage8-42f7751.zip`，239463021 字节、1958 个归档条目，核对 ZIP 注释 SHA 和前后端入口，SHA256 为 `9881C100720F9B130BD32BF5842A1151BD62F4B5BA7605E6681FB51FDD93FABE`。未演练覆盖工作树或线上回滚。压缩包受 Git 忽略，不包含阶段九未提交改动。

人工确认后才重新 fetch、核对基线和范围，按独立可构建范围提交，格式为 `【问题】[R.111][阶段9][S9-编号]具体问题 【修改】对应实际改动`。仅逐路径纳入确认过的源码、测试和文档。排除真实个人数据、密钥、记忆键内容、日志、截图、模型运行文件、构建产物、表格及锁文件。保留原资料与待核状态，归档时回填实际提交和远端核验结果。

已提交版本需回退时先核对后续依赖，按新到旧使用 `git revert <sha>` 并复测、记录原因、原 SHA、反向 SHA 与影响。无需移动标签、强推或重写历史。降版前如需清理测试记忆，先在当前版本撤回。旧版不读取新键，Git 不会清除浏览器、服务缓存、私有文件或环境变量。

[隐私与数据流](xiaoy-rag-stage-9-privacy.md) · [问题、文件、验证与回退](xiaoy-rag-stage-9-validation.md) · [人工验收清单](xiaoy-rag-stage-9-acceptance.md)
