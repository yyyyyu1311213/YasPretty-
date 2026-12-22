# R.111 阶段 6 验证与回退

北京时间 2026-12-23。R111-01、02、06、09、10、13、14，联查 R111-03、08、11、12。**done / 人工验收通过**。负责人已授权将阶段 6 归档到 `dev`。实现提交为 `68f748167f031a89876776bd68cd2e9487e11a02`，回退基线为 `61a404cf3b49387f6f49b1c6700a8b6aa24fbf32`。本专项不创建标签，阶段七仅登记为待开发授权。

## 一、基线与可追溯性

22:47:47 和 23:37:48 北京时间执行 git fetch origin dev。当前分支 dev，HEAD 与 origin/dev 均为 **61a404cf3b49387f6f49b1c6700a8b6aa24fbf32**，ahead/behind 为 0/0，暂存区为空。修改前工作树干净。该 SHA 包含阶段五实现 f6d8f03、归档 712bed3、商品修正 0101fb6 与归档 61a404c，保留既有标签。远端核验只对应注明时间，不宣称未来远端不会变化。

本阶段没有新提交 SHA 或标签。当前未提交现场与 .qa 输出均不是 Git 版本回退点。可复核的旧版为上述完整 SHA。没有使用 stash、切换分支、清理、重写历史或覆盖用户数据。

## 二、实际交付

主站「小Y智能选妆」的知识追问、教程推进、条件纠正、预算删除、品牌解除、本人及多个其他对象切换、商品列表指代、事实插问、问卷跳过、暂停恢复和工具否定均接入实际服务。保留受控商品、阶段五检索与工作台。

聊天局部方案修改只定位目标并解释能力缺口，未修改实际方案。需要回工作台修改条件重新生成。恢复方案可能重新生成，不保证复现原方案。只有一层任务快照，没有多用户长期档案。视觉纠正后保守停止后续视觉注入，用户明确重新允许才解除。

[架构与问题修复表](xiaoy-rag-stage-6-dialogue-architecture.md) · [状态字段与继承](xiaoy-rag-stage-6-task-state.md) · [完整评测](xiaoy-rag-stage-6-evaluation.md) · [21组人工验收](xiaoy-rag-stage-6-acceptance.md)

## 三、实际文件及影响范围

以下为本次白名单。新增的三个生产模块与三个测试评测入口均在原职责下，没有增加依赖、独立页面或数据库。未列出的数据和历史断言不在本次修改范围。

|性质|文件|职责与影响|
|---|---|---|
|新增生产|src/features/assistant/dialogue-policy.js|行为、主体和控制词共享纯函数|
|新增生产|src/features/assistant/condition-policy.js|条件增删、权限禁止、离线同一硬过滤|
|新增生产|server/services/assistant/dialogue-resolution.cjs|上下文意图、知识和天气续接、方案目标|
|修改契约|server/schemas.cjs、src/contracts/assistant.js|兼容可选dialogue与受控字段，API路径不变|
|修改共享|src/features/assistant/task-state.js、task-context.js|有界状态、继承、同主体恢复、真实历史传输|
|修改共享|src/features/assistant/profileUtils.js、intentUtils.js、assistantUtils.js|画像纠正与其他主体隔离、本地降级条件|
|修改服务|server/services/assistant-service.cjs|重验请求、编排、受限合成观察器、单次状态提交|
|修改服务|server/services/assistant/intent-router.cjs、intent-contract.cjs|统一路由、规则分数标记、范围优先|
|修改服务|server/services/assistant/parameters.cjs、product-resolver.cjs|有效条件、指代和版本，原问题续接|
|修改服务|server/services/assistant/questions.cjs、knowledge-answer.cjs|问卷控制、教程进度与受限语境|
|修改服务|server/services/assistant/execution.cjs、research-policy.cjs、tools.cjs|工具执行前权限和时效决策|
|修改前端|src/features/assistant/hooks/useAssistant.js|防重复提交、重试、session/attempt/revision与主体检查|
|修改前端|src/features/assistant/components/XiaoYAssistant.jsx|其他主体隐藏本人上下文，重启调用已有视觉删除|
|新增测试|server/services/assistant/dialogue-stage6.test.js|22项主体、隐私、状态、取消与100轮不变量|
|追加测试|src/features/assistant/hooks/useAssistant.test.js|8项有效响应、异步与离线/画像回归，原测试保留|
|新增样本|tests/baseline/xiaoy-rag-dialogues.mjs|122组460轮合成待人工复核标签|
|新增评测|scripts/xiaoy-rag-stage6.mjs|同数据基线和当前逐轮轨迹、原始及兼容统计|
|新增页面测试|tests/browser/xiaoy-rag-stage6.mjs|真实主站双视口30项|
|新增文档|docs/xiaoy-rag-stage-6-dialogue-architecture.md、xiaoy-rag-stage-6-task-state.md|架构、状态和边界|
|新增文档|docs/xiaoy-rag-stage-6-evaluation.md、xiaoy-rag-stage-6-validation.md、xiaoy-rag-stage-6-acceptance.md|35指标、逐题差异、验证及人工清单|
|同步文档|README.md、docs/xiaoy-rag-implementation-plan.md、docs/frontend-architecture-migration-plan.md|当前真实结构、唯一专项current与历史区别|
|追加台账|docs/stage-delivery-test-report.md、docs/product-data-accuracy-audit.md|问题、证据、无新增核验、剩余风险|

表内未重复父目录的同组短文件名均位于该组第一个文件相同目录。新增生产模块合计3个。

## 四、隔离环境和完整命令

全部为本机合成输入、现有真实受控数据、模拟 provider、无 Key。NODE_OPTIONS 只对测试子进程生效，隔离读取本机环境文件。不要将该预加载器用于生产。若终端被注入无效 GIT_CONFIG_COUNT，可仅在本次命令环境移除该变量，不改全局配置。

~~~powershell
$env:NODE_OPTIONS='--require ./scripts/xiaoy-rag-isolate.cjs'
$env:YAS_RAG_OUTPUT_DIR='.qa/xiaoy-rag-stage-6/replay-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff')
$env:YAS_QA_OUTPUT_DIR=$env:YAS_RAG_OUTPUT_DIR + '/correctness'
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
node scripts/xiaoy-rag-stage6.mjs
npm test -- server/services/assistant/dialogue-stage6.test.js src/features/assistant/hooks/useAssistant.test.js src/features/assistant/task-state.test.js server/services/assistant/assistant.test.js server/services/assistant/skin-guidance.test.js
npm test
npm test -- --maxWorkers=4
npm run build
git diff --check
node tests/browser/assistant-correctness.mjs
node tests/browser/xiaoy-rag-audit.mjs
node tests/browser/xiaoy-rag-stage3.mjs
node tests/browser/xiaoy-rag-stage4.mjs
node tests/browser/xiaoy-rag-stage5.mjs
node tests/browser/xiaoy-rag-stage6.mjs
~~~

最终完整轮次为 .qa/xiaoy-rag-stage-6/replay-20261222-234623-417。0.log 为定向，1～15.log 为前15条基础验证，16～21.log 为六组页面。tasks.log 保留每个真实退出码。脚本退出0不能说明所有业务断言通过，下表来自 JSON。所有输出按新目录保留，未覆盖冻结快照。

同runner的旧代码对照来自 .qa/xiaoy-rag-stage-6/replay-20261222-232809-573/stage6.json。只将基线的 server、src、package.json 导出到被忽略目录，没有覆盖当前文件。

~~~powershell
New-Item -ItemType Directory -Force .qa/xiaoy-rag-stage-6/base-61a404c | Out-Null
git archive --format=tar -o .qa/xiaoy-rag-stage-6/base-61a404c/base.tar 61a404cf3b49387f6f49b1c6700a8b6aa24fbf32 -- server src package.json
tar -xf .qa/xiaoy-rag-stage-6/base-61a404c/base.tar -C .qa/xiaoy-rag-stage-6/base-61a404c
$env:YAS_RAG_OUTPUT_DIR='.qa/xiaoy-rag-stage-6/before-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff')
node scripts/xiaoy-rag-stage6.mjs --baseline
~~~

只在新目录复跑。生成评测文件采用 wx，已存在时会拒绝覆盖。旧冻结与知识基线保存在 replay-20261222-224820-230。所有 .qa 为本机证据，未纳入Git。

## 五、最终真实结果

|实际命令|本轮结果|失败及限制|
|---|---|---|
|knowledge:validate / build / audit|均退出0，124篇、660片、104来源，0错误、16警告、1信息，构建一致|已有pending断言和来源缺口未清除，非逐句专业核验|
|knowledge:benchmark|退出0，含30次本机采样|不外推公网或真机|
|products:validate / audit|111商品，字段审计退出0，档案SHA256不变|pending1316、unknown2196等既有状态保留|
|products:evaluate|457/457|与本次同商品基线一致，历史231不是本轮分母|
|xiaoy-rag-evaluate|243/250，基线210/250，净增33，无回退|7题仍失败，逐项见评测|
|xiaoy-rag-stage3|202/202，基线201/202|edge-20修复，正例188，@1命中187|
|xiaoy-rag-stage5|F正例144/144、负例36/36、纯预算3/3|多目标13/14，30/31目标，b4仍部分覆盖，160/161方法入包|
|xiaoy-rag-stage6|原断言441/460，完整104/122组|19轮原标签差异未覆盖或改写，兼容460/460不代表泛化准确率|
|定向Vitest|5文件319/319|新增30项合计，原测试保留|
|npm test|81文件1496/1496|当前配置的测试范围，不包含旧忽略快照的826项|
|npm test -- --maxWorkers=4|81文件1496/1496|通过|
|npm run build|成功|现有>500kB大包提示保留，main约1037.00kB，gzip213.86kB|
|git diff --check|代码最终轮通过，文档后再次核对|不代替人工验收|
|assistant-correctness浏览器|24/24|含M15～M17与离线|
|xiaoy-rag-audit浏览器|16/18|两视口partial旧断言均失败，当前问题已有知识完整回答，不破坏覆盖迎合旧标签|
|stage3浏览器|32/32|教程、来源、复合和工作台|
|stage4浏览器|104/104|较历史74增加先前商品修正的回归，本阶段未改标签|
|stage5浏览器|24/24|保留检索、商品联动与条件|
|stage6浏览器|30/30|教程、推荐、序号、比较、预算、恢复、他人、清空、跳过、工具阻断、模拟失败、断网、重试与晚到响应|

浏览器为 Chrome 159.0.8154.108，1440×900与360×900，真实 dist / Fastify HTTP，外部请求在浏览器路由拦截，仅同源本机。使用回退字体与减少动效。未验证公网、真机、跨浏览器、默认动效、外部字体、真实GLM或真实天气。截图只含合成对话且留在 .qa。没有新增依赖或原始照片发送。

## 六、首次失败与修复记录

1. 首轮实现冻结240/250，P005和U026回退，并有6项原单测失败。修复有效条件、意图优先级和旧引导兼容后，最终243/250且无新增回退。保留首轮日志。
2. 阶段三最初200/202，edge-20及liner-types-B未通过。补充知识追问主题和显式眼线类型优先后202/202。
3. 首轮浏览器M15参考价格续问失败。前后端重复注入合成商品提示使真正原问题被截断。新增transportMessages只传真实历史，修复后原24项全过。
4. 扩大天气阻断曾使3项已有干燥天气用例失败。收窄为热天气主动描述，保留旧干燥天气契约并记录阶段十边界。
5. 条件删除曾破坏2项肤质引导。保留guidedSkin合法问卷字段，明确删除标记仍优先。
6. 首次新增定向3项失败，包括工具否定未用有效正向query，以及“今天”触发无必要研究。执行改用有效文本，research-policy识别稳定日常语境后通过。
7. 曾尝试丢弃无continuation的返回问卷，导致3项旧hook模拟响应失败。撤掉过宽剥离，兼容response.question与guidedQuestion，仍校验任务和版本。
8. 随后加入视觉纠正的持续停用和响应revision必须恰好+1保护，再完整执行全部命令及六组浏览器通过。当时全量1493/1493，后续继续补验。
9. 人工清单逐轮HTTP回放发现眼影选色后过早进入全脸，以及“唇色更日常”覆盖整个通勤场景。增加教程内部进度标记和局部步骤限定，新增两项回归，复跑1495/1495。
10. 复查pending.prompt发现已知朋友肤质但无匹配商品时上轮问卷残留。明确答完引导后空候选仍结束问卷，新增空候选后提高预算继续推荐测试。最终定向319/319，两种全量1496/1496，构建通过。已有肤质却残留出油位置或肤质问卷的代理计数由8/143降到0/143。
11. 本机验收预览第一版模拟天气错误优先使用传入的基准日期，已按现有provider的dayOffset优先规则修正，仅调整本地忽略目录预览工具。上海今天、上海明天、北京明天按真实HTTP调用复查日期和城市。

首次与后续记录在 .qa/xiaoy-rag-stage-6 下分别保留，没有删除失败、改写旧测试或挑选单次成功掩盖失败。本地报告生成期间的语法错误发生在被忽略的本地文档生成脚本，修复后生成文档，不影响生产源码和评测数据。

## 七、性能与资源

[评测第八节](xiaoy-rag-stage-6-evaluation.md#八原系统兼容性能及资源)给出同机460轮最近秩P50/P95、完整服务耗时及状态字节。路由P50/P95为1.9681/3.5641→2.0084/4.2680ms，纯状态转换0.0497/0.0828→0.0980/0.1951ms。状态增加有界dialogue与一层快照，100轮不变量测试通过。不同批运行竞争CPU，不得据此声明显著提速。

实际模拟天气调用由20降到12，模型和搜索均0。浏览器模拟失败模型另计双端各1次。没有用真实付费服务验证阻断，没有新增索引、向量库、模型或依赖。

## 八、降级与未解决内容

- 无Key普通知识优先本地检索。无可靠知识不伪造来源。
- 断网仅保留既有受控本地推荐，继承同一主体和硬条件。无法本地完成时显示重试，不把错误当成功。
- 天气失败明确不可用。复合任务保留已回答的知识子任务，不伪造天气。
- 本阶段仍有U005/U006原证据预期未满足，属于口语场景与检索/生成交界，保持未关闭。19轮新标签差异待人工复核，不能以兼容分数替代验收。
- 阶段七处理K022证据未绑定、逐句支持与回答校验。T005/T006/T007/K030旧概览标签与具体手法差异需独立语义复核，保留原失败。
- 阶段八负责真实局部方案调整、多目标覆盖和个性化质量。本次不假装完成局部修改，b4混合预算检索缺口未修。
- 阶段九的视觉、反馈和长期记忆不启动，本次仅隔离已有受限视觉摘要。
- 阶段十负责外部检索质量与时效完整性，旧干燥天气词法触发兼容仍需统一审核。W012仅验证既有路由。
- 阶段十一负责独立盲测、真机、公网、性能及真实provider上线验收。本次没有生产部署。

## 九、隐私与数据提交规范

本阶段无新增核验，继承上一条结论。111款商品资料与既有资格不变，商品、价格、规格、图片、评分、购买入口及授权状态未编辑。图片pending/blocked、原始网页缺失、分享链接和人工表证据的既有风险继续保留，不将自动测试等同在线核验。

人工清单的21组场景另以本机HTTP顺序回放90条输入，90/90返回200，89/90与对应组原意图标签相同。第11组的清单首句只问推荐气垫，专项原样本带干皮和预算，因此清单会先询问肤质。保留这一输入差异，不能把HTTP成功等同人工通过。

生产默认不启用dialogueSink。只有显式合成测试注入且非production才接收完整轨迹，真实请求不保存原文、原始图片、完整画像或Key。现有脱敏trace只保留必要执行元数据。匿名本地记录仍为现有版本化键，重启可清会话，Git不能恢复用户本地数据。

人工验收前不暂存，不提交，不推送，不打标签。获得本次完整范围明确确认后，先fetch并核对dev、远端、索引、精确白名单和相关标签，再按可独立构建范围提交。提交信息必须为“【问题】[R.111][阶段6][问题号]客观缺陷 【修改】实际已验收改动”。不把未完成能力写入提交说明。本专项不自动新建ARCH或阶段标签。

样本只保留合成内容及待人工复核身份。数据字段、来源、授权和价格核验不因模型文本或分数而升级。禁止把.qa、dist、缓存、截图、原始照片、真实用户记录、环境文件、密钥、内部采集物加入提交。

## 十、回退方法与验证

当前可定位回退点为61a404cf3b49387f6f49b1c6700a8b6aa24fbf32。为比较旧实现使用上述git archive隔离副本，禁止直接恢复覆盖当前待验收文件。本地交付材料另存于被忽略的handoff目录，其文件清单、SHA256及恢复边界见其中manifest和README。它是文件快照，未构成Git归档。

若本阶段未通过人工验收，保留现场与失败证据，只修复当前阶段，不开始下一阶段。需要回到旧行为时先确认范围，并在独立目录运行已归档代码，避免丢失未提交修改。

未来实际归档后如需公共回退，先确定后续依赖，按从新到旧对必要实际SHA执行git revert，使用规定中文提交格式记录原提交、反向提交、原因与影响，再重跑本报告同组测试、构建与浏览器并同步两份累计台账。不得reset --hard、强推、移动标签或清除失败证据。Git回退不会恢复浏览器本地记录、环境变量、外部服务或本阶段未提交文件。

## 十一、人工验收与归档

2026-12-23 00:04（北京时间），项目负责人明确回复“人工验收完毕，上传到github上去”。阶段 6 转为 **done / 人工验收通过**。实现提交 `68f748167f031a89876776bd68cd2e9487e11a02` 包含32个实现、测试和专项说明路径。此前待验收状态、自动化局限和失败记录继续保留。本轮不创建或移动标签，不发布，不删除分支，不启动阶段七开发。

最终推送后应重新获取 `origin/dev` 并核对本地、远端和实际 GitHub 分支 SHA。验收归档提交自身 SHA 由推送回执记录，并在后续文档同步中回填，不改写已产生的实现历史。
