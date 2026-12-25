# R.111 阶段 11 · 验证记录

2026-12-25 北京时间。阶段十一 done / 人工验收通过。以下为 12 月 24 日的交付记录，归档复验附后。见[结论](xiaoy-rag-stage-11-acceptance.md)、[各项断言和版本](xiaoy-rag-stage-11-results.json)。代码基线 75fc93e，运行结果来自本轮工作树。原始合成 QA 留在忽略目录 .qa/r111-11，before、regression、recheck、trial、release、ui-final、ui-check3、pair-old、seal、verify 分开保留。新环境可按下列步骤生成新证据，勿向 Git 提交 QA、档案包、日志、浏览器资料、凭据或模型。

## 复跑

仓库根目录，PowerShell，新进程，无私人配置。单元和 CLI 使用锁文件安装。浏览器另需 QA 环境原有 Playwright 1.65.1 和对应内核，可用 YAS_QA_PLAYWRIGHT_MODULE 指向已安装的 ESM 入口，YAS_QA_BROWSER_EXECUTABLE 指向本机 Chrome。Firefox、WebKit 使用匹配的 PLAYWRIGHT_BROWSERS_PATH，运行前移除 Chrome 专用路径变量。本轮未修改应用依赖。如需重跑，始终更换输出目录。

```powershell
$env:NODE_OPTIONS='--require ./scripts/xiaoy-rag-isolate.cjs'
$env:YAS_RAG_OUTPUT_DIR=".qa/r111-retest-$(Get-Date -Format yyyyMMddHHmmss)"
New-Item -ItemType Directory $env:YAS_RAG_OUTPUT_DIR
$env:YAS_QA_OUTPUT_DIR="$env:YAS_RAG_OUTPUT_DIR/correctness"
$env:YAS_AI_R03_EVAL_OUTPUT="$env:YAS_RAG_OUTPUT_DIR/r03.json"
npm run knowledge:validate
npm run knowledge:build
npm run knowledge:audit
npm run knowledge:benchmark
npm run products:validate
npm run products:audit
npm run products:evaluate
node scripts/xiaoy-rag-evaluate.mjs
node scripts/xiaoy-rag-stage3.mjs
node --expose-gc scripts/xiaoy-rag-stage5.mjs
foreach ($n in 6..10) { node "scripts/xiaoy-rag-stage$n.mjs" }
npm test
$env:YAS_AI_R03_EVAL_OUTPUT="$env:YAS_RAG_OUTPUT_DIR/r03-four.json"
npm test -- --maxWorkers=4
$env:YAS_BUILD_LOCAL_VISION='0'
npm run build
$env:YAS_BROWSER='chromium'
node scripts/xiaoy-rag-stage11.mjs all
node tests/browser/xiaoy-rag-stage11.mjs --measure
node tests/browser/assistant-correctness.mjs
node tests/browser/xiaoy-rag-audit.mjs
foreach ($n in 3,4,5,6,7,8,10) { node "tests/browser/xiaoy-rag-stage$n.mjs" }
Remove-Item Env:YAS_QA_BROWSER_EXECUTABLE -ErrorAction SilentlyContinue
foreach ($e in 'webkit','firefox') {
  $env:YAS_BROWSER=$e
  node tests/browser/xiaoy-rag-stage11.mjs
}
git diff --check
```

仅在本机已有获准资源时，在单独构建窗口用 `$env:YAS_BUILD_LOCAL_VISION='1'`、`npm run build`、`node tests/browser/xiaoy-rag-stage9.mjs` 顺序验证；随后恢复 0 再构建。本次最终回归先做此步，再默认构建、计时、all、其余浏览器、两轮全测和最终默认构建。两轮先前 release 输出各自独立，其中 verify 的 R03 副报告共用同一路径，两份 Vitest 总日志独立。隔离变量不用于生产。

`node scripts/xiaoy-rag-stage11.mjs` 默认 local，另支持 performance、browser、all。all 覆盖本阶段本地、静态、性能和选定浏览器，历史套件单独跑。各进程检查退出状态以及报告的失败列表。首轮 local 112/113，R20 错误原文未收进表。修正记录并补 R21～23 后 local 115/116，all 116/117，均因 R20 返回非零。all 后续性能 completed=true，浏览器结果仍写出。同一目录不可覆盖已有报告。回退脚本和条件见[操作手册](xiaoy-rag-stage-11-deployment-runbook.md)。

## 分层结果

|层次|证据和结论|
|---|---|
|1 本机与模拟|知识四项、商品三项、冻结和阶段 3、5～10 共 15 个 CLI 退出 0，业务差异见[逐题报告](xiaoy-rag-stage-11-evaluation.md)。定向 10/10。verify 的 npm test 90 文件 1598/1598，14.46 秒，显式四 worker 90 文件 1598/1598，14.65 秒。默认配置也限制 4 worker。git diff --check 通过|
|2 生产构建同源|默认构建 1900 模块、verify 1.08 秒，保留大包告警。合成浏览器调用真实回环 Fastify。隔离构建 232/232 文件一致，恢复演练 4/4 进程成功。7 步、500 → 400 元、锁底妆改唇色、1 元冲突不覆盖，模型关闭可见，3D 进出可操作|
|3 真实上游|只读官方契约及代表性网页。没有付费或真实天气调用。未授权 live 守卫测试非零，未读取密钥。真实 GLM、Pro、Std、额度、账单与原页逐条支持待验|
|4 浏览器和设备|Playwright 桌面引擎 1440×900、360×900，减少动效。Chrome 159.0.8154.108 27/27、Firefox 159.0 25/25、WebKit 27.2 25/25。每引擎两视口共六个上下文，无捕获的未处理页面错误。额外 3D 成功和卸载只计 Chrome 桌面，360px 模拟无 WebGL。未测真实手机、物理相机、完整键盘路径、弱网及全动效|
|5 公网|未部署。域名、TLS、真实反代、跨实例、长期流量和运营删除处理均未验|

Chrome 两视口历史脚本本轮正确性 24/24，旧审计 16/18，阶段三至十依次 **32/32、104/104、24/24、30/30、22/22、76/76、48/48、36/36**。第九使用单独本机视觉构建与合成空图。其余默认关闭模型。旧非 RAG 美妆店开场脚本预期自动 iframe，本轮未执行该旧专项，按需进入由新脚本覆盖。归档测试集数量不能与本轮相加。

## 初次失败和修正

|证据或问题|首次观察|修正与剩余边界|
|---|---|---|
|S11-10 regression 前的阶段十|Windows 临时占用导致指针 rename EPERM|仅维护 CLI 对 EPERM/EBUSY 最多三次等待 20/40/60 ms 重试，不删除 active，异常继续显式失败。阶段十 160/160，生命周期再跑 37/37|
|S11-11 trial、静态|首次单元 1590/1591，小Y异步后组件层级断言不符。静态头回调曾导致 500|测试按真实异步边界核对，Fastify 使用 reply.header，最终两轮通过，回环首页 200|
|S11-09 regression|正确性和阶段九在移动面板超时|入口等输入框就绪后再判断面板，未放松业务断言，复验 24/24、48/48|
|S11-12 release、ui-final|Chrome 的 3D iframe 尚未进入视口。WebKit 360px 改唇色后再次核算未出现 POST，12 秒超时|检查真实视口、按钮可操作性及每次版本渲染。新建定位尊重减少动效，局部调整保留当前位置。3D 返回键预留高度。两轮三引擎重跑通过，不能推断真实手机行为|
|S11-08 计时|第 241 个请求触发新全局限流，故障 stub 抛错后未计时，旧目录实验室入口相对路径错误|仅隔离测量实例用 1000，计时放入 finally，旧版复用绝对路径。双版 completed=true，生产门槛未放宽|
|S11-13 资源缺失|候选目录强开模型失败|保持拒绝，默认构建通过，WASM 和拓扑首次失败可手动重试，解码撤回关闭位图|
|S11-06 独立审核|R20 无 Key 503，R22 仅澄清|保留失败及原回答，另列语义待审。未通过项不因脚本完成而消失|

## 单独授权后才可执行的真实冒烟

`node scripts/xiaoy-rag-stage11.mjs live` 不读取 dotenv，需在独立受控服务端进程注入凭据并确认单价。合成公开查询“国家药监局 化妆品 召回公告”，仅 search_std 一次、count=1、截止 8000 ms，无重试，按已核单价预期上限 0.01 元。要求 YAS_LIVE_APPROVAL=R111-ONE-SEARCH、YAS_MAX_CALLS=1、YAS_CONFIRMED_UNIT_CNY=0.01、YAS_MAX_CNY=0.01、YAS_DEADLINE_MS=8000。未授权、缺凭据或价格变化不得运行。仅保存状态、耗时、次数、来源与带日期数量，实际费用另对账。取消可能已计费，服务端无法强制供应商按文档结算。此入口不能证明模型与高阶搜索可用。

## 交付前复核

2026-12-24 21:54～21:55 北京时间，修正累计文档末尾 CRLF 导致的空白检查失败，统一新脚本与测试末行换行。重封本地输入包，原始快照留在忽略目录。closing 下再跑 server/stage11.test.js、src/features/visual-analysis/resourceRecovery.test.js、src/lib/storage/rollback-compatibility.test.js 共 10/10，重新独立构建并演练，rollback.json 与 verify 逐字节相等。local 仍为 115/116，唯一失败 R20。npm test 和显式四 worker 各 90 文件 1598/1598，13.97 秒及 14.29 秒，两轮 R03 分开输出。默认构建 1.02 秒，入口散列不变，git diff --check 复验通过。阶段十一文档及新增关联路径共检查 58 个本地链接。未跟踪文件另查换行与尾随空格。

本次临时人工入口为 http://127.0.0.1:8811/ ，只在本机验收进程存续时可用。自动审批拒绝了隐藏后台启动，改用前台终端会话运行隔离脚本。它使用独立 candidate 生产构建和 Fastify，禁读私有配置，关闭智谱和 PRNet，天气适配器明确返回不可用，不做真实联测。首页和健康均 200，500 元预算实测 7 步、合计 476.60 元历史参考价。进程结束后可从本机仓库根目录用 `node --require ./scripts/xiaoy-rag-isolate.cjs .qa/r111-11/accept-local.cjs` 复开；该临时入口不随代码归档。其他环境按运行手册从构建启动。

## 2026-12-25 北京时间 · R.111 阶段 11 · S11-01～15 · done / 人工验收通过

负责人确认“人工验收完毕，上传到github”，授权将本阶段代码与文档归档至 dev。08:36:48 核对 HEAD 与远端 dev 均为 `75fc93e25e4c815c9c8f6104384f09ed230faa25`，08:38:11 提交前复核一致。实现提交 `b8f359d7996f59dd7ff3c263045aa2b10e513051`。R.111 专项无新的 current 阶段，不新增阶段十二，不创建 ARCH 或专项标签。最终归档提交及远端核对以推送回执为准。

归档复验使用独立目录 .qa/r111-11/archive-1225。587 项构建输入与验收清单一致。npm test 和 npm test -- --maxWorkers=4 各 1598/1598，npm run build 通过并保留大包提示。node scripts/xiaoy-rag-stage11.mjs 本地 115/116，R20 仍为 PROVIDER_NOT_CONFIGURED，退出 1。隔离回退再次通过，rollback.json 与原验收记录逐字节一致。保留原 all 116/117、冻结 246/250 和三引擎 77/77 的原始范围。本次未重跑全部浏览器或扩大外部验证。
