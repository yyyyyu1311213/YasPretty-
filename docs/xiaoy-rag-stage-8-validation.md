# R.111 阶段 8 验证、风险和回退

2026-12-23 北京时间，R.111 阶段 8 个性化推荐与妆容规划升级，**current / 待人工验收**。R111-08、09、10、13、14，S8-01～07。负责人已确认阶段 0～7 人工验收通过。阶段七实现和本轮回退基线 `73b873e53ffff75d25753420ab2cf4e95bdbcaad`。15:54、16:24:30、16:43:37、17:33:28 核对 dev、HEAD 和 origin/dev 一致。阶段八仅本地未暂存工作树，未提交、推送、打标签、发布或删除分支，没有本阶段 SHA。本专项不创建 ARCH 阶段，未启动阶段九。

阶段八合成专项 146/146，画像联动定向 280/280，桌面和 360px 新浏览器 76/76。商品 457/457，阶段七 156/156，冻结 244/250，阶段三 202/202，阶段五多目标 13/14，阶段六原始 441/460 轮、104/122 组。默认和四 workers 全量各 1536/1539，三条旧数量断言与本次一款要求直接冲突，未修改旧断言。构建通过，有大包提示。旧页面审计 16/18。无真实模型、外部业务、用户照片、付费调用或新增数据核验。

## 真实基线及首次失败

当前任务开始时 Git 进程缺 GIT_CONFIG_KEY_0，仅本进程设置 GIT_CONFIG_COUNT=0 后 fetch 成功，没有改动全局 Git 配置。暂存区空，初始仅有用户 Excel 锁文件，保留原状。阶段七旧文档写待验收，本次以负责人明确确认及远端实际提交为准，保留当时记录。旧版本可从 73b873e 用 git archive 在独立目录复查，未更改历史。以下本机目录均为忽略的 QA 输出，不计入版本回退点。

|证据|首次结果、处置与复跑|
|---|---|
|`.qa/r111-stage8-baseline`|修改前阶段七 156/156，冻结结果保留在 results.json。原筛选和组合的同目录对照另见评测报告|
|`.qa/r111-8-first`、`second`|第一次全量 1507/1518，模型快照过宽、同分顺序、旧妆效兼容、离线规则与数量冲突。改用搜索后限定模型快照、稳定目录顺序和旧契约兼容，第二次 1514/1518。修正离线当前条件优先后为 1515/1518|
|`.qa/r111-8-full1`|商品 456/457，阶段七 155/156。59 元候选被低价遮瑕挤掉，无有效工作台上下文的拒绝操作未澄清。修复后 `.qa/r111-8-recheck` 分别 457/457、156/156|
|`.qa/r111-8-browser1`、`recheck`|旧审计因参考持妆标签缺失而等待超时，阶段四失败于面部底妆 43。补回有依据的持妆说明及默认底妆优先级，复测 16/18、104/104。旧审计两项 partial 仍要求口红知识缺口，原断言保留|
|`.qa/r111-8-browser-new1`、`new2`、`new3`|新脚本误等空预算按钮启用，首轮完成桌面 8 项后超时。改等提交状态，32/32。加入多选、故障重试、取消后为 40/40。两个视口均 20 项，无页面未处理异常|
|`.qa/r111-8-finalA`、`finalB`|新增模型最低覆盖判断使阶段七 valid 空选品样本失败。保留合法空选择，明确仅有手法的缺口，恢复 156/156。该轮全量 1522/1525，三个原断言保留。未因新排序放宽冻结测试|
| `.qa/r111-8-revision` |复核后补齐底妆独立限价、小数零元、价格变更冲突、跳过步骤清理、阶段七手法来源检查、任务切换和跨入口乱序保护。t1 60/60，t2 70/70，含新增 3 条后端、3 条 hook 和 4 条组件及表单断言。suite 默认与四 workers 各 1532/1535，仅三条原数量断言未过。build 通过。weights2 专项 146/146，另记 384 组排序对照。browser1 50/50，browser2 58/58，每个视口 29 项，补测商品详情、延迟聊天、旧版本、品类纠正、排除解除、朋友方案与独立限价。old-browser 重跑正确性、旧审计与阶段三至七，结果同下。|

### S8-07 工作台与画像联动

2026-12-23 北京时间 17:33:28，重新 fetch 后本地和远端 dev 均为 `73b873e`。沿用本阶段未提交现场，未建立新回退点。阶段八首版 70/70 定向、58/58 浏览器与 1532/1535 全量是本次纠正之前的结果。当时浏览器覆盖了聊天先提供肤质，缺少手动设定后再询问的真实路径。

- 本机忽略目录 `.qa/r111-8-revision/` 内，sync-probe 复现无条件会触发问卷，加上油皮和 1000 元后可正常选品。sync-before 首轮脚本标签精确匹配超时，改为按条件卡定位。sync-before2 桌面和手机各复现一次，58/60，实际请求未带肤质和预算。
- sync-a 60/60。sync-unit 274/276，连续纠正时旧柔雾偏好覆盖奶油肌，修正当前自述优先级与任务提取后 sync-unit2 276/276。sync-b 72/72，sync-c 76/76。新增单品与整套上限共存、观察范围、迟到响应和本机任务恢复断言后，sync-unit3 280/280，sync-d 76/76，每视口 38 项。原句两端均发送油皮和 1000 元，未返回问卷，获得 ysl-all-hours、lancome-teint-idole、mac-studio-fix。换成朋友、清空旧肤质、先问后补、断网、本轮聊天改值和工作台继承排除项均已检查。
- sync-suite 复跑商品、冻结、三及五至八、两套全量和构建。全量均为 1536/1539，与首版相同的三条历史数量冲突保留。sync-regression 另存正确性与旧浏览器。未改变旧断言、商品和知识数据。当前使用版本化任务存储，未新增个人档案字段或存储键。清空单项只移除本次条件，清除本机记录使用“重新开始”。

## 命令与结果

在项目根目录使用 PowerShell。每轮换新目录，Node 24.18.0、Vitest 5.0.5、Chrome 159.0.8154.108。仅本地模拟 Provider 和合成问题。脚本隔离密钥，浏览器拦截第三方业务请求。

```powershell
$env:GIT_CONFIG_COUNT='0'
$env:NODE_OPTIONS='--require ./scripts/xiaoy-rag-isolate.cjs'
$root='.qa/recheck-r111-8-'+(Get-Date -Format 'yyyyMMdd-HHmmssfff')
function Set-StageEightOutput([string]$Name) {
  $env:YAS_RAG_OUTPUT_DIR="$root/$Name"
  $env:YAS_QA_OUTPUT_DIR="$root/$Name/correctness"
  $env:YAS_AI_R03_EVAL_OUTPUT="$root/$Name/r03.json"
  New-Item -ItemType Directory -Force $env:YAS_RAG_OUTPUT_DIR | Out-Null
}
foreach($item in 'knowledge:validate','knowledge:build','knowledge:audit','knowledge:benchmark','products:validate','products:audit','products:evaluate') {
  Set-StageEightOutput $item.Replace(':','-')
  npm run $item
}
foreach($item in 'evaluate','stage3','stage5','stage6','stage7','stage8') {
  Set-StageEightOutput $item
  if ($item -eq 'stage5') { node --expose-gc scripts/xiaoy-rag-stage5.mjs }
  else { node "scripts/xiaoy-rag-$item.mjs" }
}
Set-StageEightOutput 'target'
npm test -- --maxWorkers=4 server/services/plan-stage8.test.js src/features/makeup-plan server/services/assistant/grounding-stage7.test.js
Set-StageEightOutput 'profile-sync'
npm test -- --maxWorkers=4 src/features/assistant src/features/makeup-plan server/services/plan-stage8.test.js
Set-StageEightOutput 'default'
npm test
Set-StageEightOutput 'limited'
npm test -- --maxWorkers=4
npm run build
git diff --check
foreach($case in 'assistant-correctness','xiaoy-rag-audit','xiaoy-rag-stage3','xiaoy-rag-stage4','xiaoy-rag-stage5','xiaoy-rag-stage6','xiaoy-rag-stage7','xiaoy-rag-stage8') {
  Set-StageEightOutput $case
  node "tests/browser/$case.mjs"
}
```

知识 validate、build、audit、benchmark 均退出 0，124 篇、660 片、104 来源、386 断言，0 错误、16 警告，295 条待核断言保留。商品 validate、audit 均退出 0，111 件、49 品牌、14 品类，独立 SKU 0。阶段五 183 题，正例 144/144、负例 36/36，目标入包 160/161，b4 缺口保留。冻结差异 T005、T006、T007、U005、U006、K030 与阶段七基线相同。阶段六兼容口径 460/460，原始断言差异保留。阶段七含 91 个关系与 65 个场景。浏览器正确性 24/24，阶段三至八分别 32/32、104/104、24/24、30/30、22/22、76/76。旧审计 16/18。构建通过，大于 500 kB 的包提示保留。`git diff --check` 已修正首轮行尾问题后通过。

全量未通过项位于 `server/services/assistant/assistant.test.js` 的 generic foundation 和 `skin-guidance.test.js` 的跳过肤质、无模型配置两项。旧预期分别要求三个、两个、两个商品，原提问均为一款。本阶段各返回一款。保留现有测试文件和首次失败，不宣称全量通过。请人工验收此行为，提交前需单独确定历史断言迁移方式。

## 实际修改路径

共 53 个路径，均未暂存。

- `README.md`
- `docs/frontend-architecture-migration-plan.md`
- `docs/product-data-accuracy-audit.md`
- `docs/stage-delivery-test-report.md`
- `docs/xiaoy-rag-implementation-plan.md`
- `docs/xiaoy-rag-stage-8-acceptance.md`
- `docs/xiaoy-rag-stage-8-evaluation.md`
- `docs/xiaoy-rag-stage-8-plan-adjustment.md`
- `docs/xiaoy-rag-stage-8-recommendation-architecture.md`
- `docs/xiaoy-rag-stage-8-validation.md`
- `scripts/xiaoy-rag-stage8.mjs`
- `server/app.cjs`
- `server/schemas.cjs`
- `server/services/assistant-service.cjs`
- `server/services/assistant/dialogue-resolution.cjs`
- `server/services/assistant/knowledge-products.cjs`
- `server/services/assistant/parameters.cjs`
- `server/services/assistant/response.cjs`
- `server/services/assistant/tools.cjs`
- `server/services/makeup-plan-rules.cjs`
- `server/services/makeup-plan-service.cjs`
- `server/services/plan-combination.cjs`
- `server/services/plan-session.cjs`
- `server/services/plan-stage8.test.js`
- `src/contracts/makeupPlan.js`
- `src/contracts/makeupRequest.js`
- `src/contracts/userProfile.js`
- `src/features/assistant/assistant.css`
- `src/features/assistant/assistantApi.js`
- `src/features/assistant/assistantUtils.js`
- `src/features/assistant/components/ProfileSummary.jsx`
- `src/features/assistant/components/XiaoYAssistant.jsx`
- `src/features/assistant/condition-policy.js`
- `src/features/assistant/dialogue-policy.js`
- `src/features/assistant/hooks/useAssistant.js`
- `src/features/assistant/hooks/useAssistant.test.js`
- `src/features/assistant/task-context.js`
- `src/features/assistant/task-state.js`
- `src/features/assistant/workbenchConditions.js`
- `src/features/makeup-plan/adjustmentApi.js`
- `src/features/makeup-plan/components/MakeupPlanForm.jsx`
- `src/features/makeup-plan/components/MakeupWorkbench.css`
- `src/features/makeup-plan/components/MakeupWorkbench.jsx`
- `src/features/makeup-plan/components/PlanControls.jsx`
- `src/features/makeup-plan/components/PlanControls.test.jsx`
- `src/features/makeup-plan/components/PlanResult.jsx`
- `src/features/makeup-plan/hooks/useMakeupPlan.js`
- `src/features/makeup-plan/hooks/useMakeupPlan.test.js`
- `src/features/makeup-plan/makeupPlanApi.js`
- `src/features/makeup-plan/makeupPlanUtils.js`
- `src/features/recommendation/engine.js`
- `src/lib/api/client.js`
- `tests/browser/xiaoy-rag-stage8.mjs`

## 交付限制与回退

当前交付只在 dev 工作树，未暂存文件和 `.qa` 记录均不构成新 Git 回退点。明确验收并授权后，按可独立验证的范围使用 `【问题】[R.111][阶段8][S8-…]… 【修改】…` 提交，提交前再 fetch 核对远端，不能混入 Excel 锁文件、私有照片、环境变量、QA 或构建产物。未授权发布或标签。若后续已提交且需回退，先核对依赖和具体 SHA，再按从新到旧的依赖顺序 `git revert <sha>`，复跑以上验证并追加原因和回执。Git 不恢复已失效会话、浏览器数据及外部状态。禁止强推和改写已归档历史。

人工复核仍需覆盖完整 20 项，尤其是三条历史数量预期、局部复杂表达、同一主体的任务切换、取消恰逢服务端写入及低预算取舍。合成标签尚未独立审核，有界搜索不承诺全局最优。工作台支持整套、通用单品和底妆限价，未提供每一品类的独立限价。无真实模型、真实手机、外部业务或公网验证。长期记忆、视觉扩展、联网更新和上线验收仍属后续阶段。商品和知识未重新核验。AGENTS.md 和 FINAL-PROMPT.md 目标未改变，本次同步 README 和专项、架构、交付与审计记录。

## 2026-12-23 人工验收与 GitHub 上传授权

17:54（北京时间），项目负责人确认“人工核验完毕，上传到 GitHub 上去”。阶段 8 从 `current / 待人工验收` 转为 **done / 人工验收通过**。本次授权范围为上列 53 个受控路径；Excel 锁文件、`.qa`、环境变量、密钥、真实用户数据和构建产物不纳入提交。

验收不改写自动验证事实：阶段八专项 146/146、画像联动 280/280、双视口 76/76、构建和 `git diff --check` 通过；两种全量仍为 1536/1539，三条旧数量断言保留。实现提交为 `1cc40548b9fbcc49fb3c5a762b61430ef89ca912`，实际远端 SHA 以推送回执为准，回退基线为 `73b873e53ffff75d25753420ab2cf4e95bdbcaad`。阶段 9 只登记为下一唯一 `current / 待开发授权`，未实施；不创建标签、不发布、不删除分支、不强推。
