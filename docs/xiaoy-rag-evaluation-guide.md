# R.111 · 评测复跑与问题清单

[审计路径](xiaoy-rag-stage-1-audit.md) · [冻结结果](xiaoy-rag-evaluation-results.md) · [样本](../tests/baseline/xiaoy-rag-eval-v1.json) · [专项计划](xiaoy-rag-implementation-plan.md)

## 隔离复跑

2026-12-18 北京时间，Windows x64、Node v24.18.0、Vitest 5.0.5、Chrome 159.0.8154.60。使用已有 node_modules、Playwright、本机 Chrome、已缓存的构建资源，无新增依赖。仓库根目录 PowerShell 新进程中执行，环境覆盖仅用于本次 QA。其他机器按需设置 YAS_QA_PLAYWRIGHT_MODULE 为已有模块 file URL，YAS_QA_BROWSER_EXECUTABLE 为浏览器路径。

```powershell
$env:GIT_CONFIG_COUNT='0'
$env:NODE_OPTIONS='--require ./scripts/xiaoy-rag-isolate.cjs'
node scripts/xiaoy-rag-evaluate.mjs
npx vitest run tests/baseline/xiaoy-rag-evaluation.test.js server/knowledge/knowledge-retrieval.test.js server/knowledge/product-facts.test.js server/services/assistant/manual-correctness-regression.test.js server/services/assistant/execution.test.js server/services/makeup-plan-correctness.test.js src/features/assistant/task-state.test.js
npm test
npm run build
$env:YAS_QA_OUTPUT_DIR='.qa/xiaoy-rag-stage-1/correctness'
node tests/browser/assistant-correctness.mjs
node tests/browser/xiaoy-rag-audit.mjs
git diff --check
```

[预加载脚本](../scripts/xiaoy-rag-isolate.cjs)使测试进程对 .env 系列及 key.txt 的文件读取返回空，关闭 dotenv.config，移除智谱环境键。不要在生产进程使用。早先试跑 npm test 和构建未显式预加载，不能排除 Vite 等工具自动加载本机环境文件，未查看或输出密钥值。交付验证采用上述隔离命令。评测器仅注入合成模型、搜索和天气对象，不调用线上服务。浏览器使用独立上下文、真实 dist 与本机随机端口 Fastify，外部字体被隔离，减少动效，无用户照片或真实画像。

| 实际命令或套件 | 结果与退出状态 |
|---|---|
| node scripts/xiaoy-rag-evaluate.mjs --snapshot，再运行默认命令 | 均 0。除 generatedAt、timing、retrievalMs、各轮 ms 外逐项深比较相同。只有 --snapshot 更新文档中的结果与商品表，默认写入忽略目录。可选 --strict 会在业务断言不全符合时返回 1 |
| 上述定向 Vitest | 0，8 文件 182/182。命令中的短路径也匹配同名测试。新契约检查含 10 条分层探针 |
| npm test | 0，133 文件 2113/2113，含 826 项历史快照。契约通过不要求业务全部符合 |
| npm run build | 0，1891 模块，保留大于 500 kB 的分包警告 |
| node tests/browser/assistant-correctness.mjs | 0，1440×900 与 360×900 共 24/24，涵盖正常金额、缺口、一次修复后回退、受控来源、原 M15～M17 和断网 |
| node tests/browser/xiaoy-rag-audit.mjs | 0，两视口各 9 项执行完成。每视口默认妆效 500 元、T001 和 partial 符合，哑光 500 元、T023、F025、P019、W014、W015 不符合。合计 6/18 业务符合。检查可见元素、页面和消息区横向宽度、页面异常及相应响应，非全量无障碍验收 |
| 额外历史套件 node tests/browser/assistant-knowledge-retrieval.mjs | 1。设置 YAS_QA_OUTPUT_DIR=.qa/xiaoy-rag-stage-1/retrieval 及本机 Chrome 后，桌面前 5 项通过，第 91 行等“尚未完成”30 秒超时。后续项未执行，见 R111-12，未改原脚本 |
| git diff --check | 最初追加报告引入行尾 CR，已只规范本轮差异，复查 0。未跟踪文件另查行尾和链接 |

现场在 .qa/xiaoy-rag-stage-1/。results.json 按 rows[].id 查，products.categories 给出字段分布。browser/results.json、correctness/results.json、retrieval/results.json 分开保存。截图只在忽略目录，不对外提供。示例复核命令如下。

```powershell
node -e "const {rows}=require('./.qa/xiaoy-rag-stage-1/results.json'); console.log(rows.filter(x=>['F025','P019','W014','W015'].includes(x.id)))"
```

## 样本与分母

- 固定版本 xiaoy-rag-synthetic-v1 共 250 个末轮任务，220 个单轮，27 个两轮组、3 个三轮组。累计 283 次聊天服务尝试，另对 15 组结构输入运行工作台服务。十类数量依次为 30、35、30、30、25、30 组、20、15、15、20。分类别结果见冻结表。origin 中 history 21 条源自 xiaoy-retrieval-scenarios.mjs、knowledge-retrieval.test.js 与 M15，rule 200 条按规则设计，new-expression 29 条用于探查新表达，已经运行，不再是盲测保留集。
- 同一 Agent 编写、执行和调整标签。全部 expectedLabelReview=pending。预期来自业务约束、历史回归、条目和来源范围。没有把模型答案当金标准。试跑后允许肤质引导澄清、合规的敏感拒答路径、部分复合意图及带候选的澄清，同时增加空持妆、主体焦点、知识证据等反例检查。严禁当作独立评标或实际用户分布。
- 每条 query 是末轮，requiredConditions.turns 按序置于其前。以 syntheticInitialState 开始，各组重建服务和缓存。每轮通过请求 schema，回传 TaskState、至多三件商品与引导信息，历史正文去商品标记并限制 900 字符。与浏览器的 3000 字节裁剪、画像提取存在差异。离线模拟指 provider 未配置，浏览器断网另测。视觉只用结构化特征或纯文字，不评测照片。
- executed 指评测器完整记录所有步骤，包含预期内服务错误。250/250 执行，187/250 全部适用检查符合，63 项差异见[逐项输出](xiaoy-rag-evaluation-results.md)。35 次受控错误也占 283 轮。直接路由是原句、真实商品、历史消息及 taskState 的 intentRouter。末轮响应意图只以有结构响应的 215 个末轮为分母。其余 32 个普通错误末轮比直接意图，3 个注入故障按错误码判断。通过降级断言不代表获得完整答案。
- 检索固定 beauty_knowledge 意图，使用末句和适用视觉修饰、taskState。先看 matched，再看实际装配 selected。正向 89 个单元按首个允许 ID 计算 RecallAny@k 与倒数排名均值，未命中为零。多目标 all 另要求全覆盖。装配前命中和装配后均为 75/89。负例 6 个中错误召回 0，显式知识排除 5 个违规 0，未审所有返回项的相关性。250 条预算检查按 entryContext.length 加 2 及条目上限计算。T035 的零预算只作用独立检索，确有原始命中但未装配。grounding 只测目标 ID 和知识来源同现，72/89。T022 仅服务成功，K022、T023、T029、W015 仅独立检索成功。
- productScope 为 none、catalog 或特定 ID 集，基于末轮 coverage 商品。两项范围差异为 R026 和 W015。24 个预设过滤条件直接重放 selectRecommendations，13 个实际带商品的末轮亦比对预设条件，均零硬条件违规。22 个存在可用候选的任务中 19 个返回商品或澄清。比较断言允许澄清，不固定商品顺序。事实断言按目标、同商品来源、默认状态和变体 URL 判断，不核价。引用按末轮每个 sources 元素计数，schema 合法且商品 URL 通过同商品选择器复查为 347/347，涉及 140 个有来源的响应。无来源不计入，不能由此推出来源充分。正文数字引用仅在出现时检查范围，本批无独立可报告的编号样本。语义证据支持率未测。
- 工作台额外输入见 requiredConditions.plan，测试服务支持的 schema，部分场景不在 UI 下拉框。计主选去重分值与候选授权，复用业务校验检查备选和步骤。15 套超支 0、越权 0。7 次模型输出无效时首发和唯一修复的候选序列相同，全部回本地。wearPresent 检查取舍文本中是否出现 null 小时，3/15 未出现。聊天与工作台金额不作同一请求配对。
- 多轮条件、主体按末轮全部指定键判断，11/15 组符合，缺少响应也记不符合。另测焦点与指代。P018 没有末轮状态，不能定为泄露。5/5 组有明确目标的指代命中，30 组末轮全 answered 为 13 组，包含澄清、部分完成等情形的组不会计为全 answered。20/30 组符合全套预期，不能替代用户满意度。
- S016～018 分别为零截止、预取消、零本地预算，3/3 返回指定错误。S019 模型异常回受控知识，S020 无资料无 Key 明示不可用。W004 模拟天气失败。W007、W010、W014 搜索失败返回 unavailable，W008、009、013 保留部分事实。usedWebSearch 可表示尝试，不能解读为证据成功。P027 首轮使用 example.test 合成天气。来源要求和禁止行为中如“不得编造”只能测结构子集，需人工评审完整语义。
- 业务时钟固定为北京时间 2026-12-18 12:00。种子 20261218 标识固定顺序，无随机抽样，系统 trace、临时 ID 与耗时不纳入业务判定。版本哈希覆盖原始样本和工具字节、JSON 序列化的导出数据、索引及别名文件。两次各新 Node 进程，各单元每批执行一次。冻结表为首批，次批检索及服务 p50/p95 分别 0.347/0.723 ms 与 22.979/39.882 ms。未预热，混合首次与后续，未测冷启动总耗时。检索计 searchKnowledge，模拟端到端计 answer 入参到结果或异常，不含 HTTP、页面和服务构造。聊天 local 为执行器本地计数，另外三项为合成方法实际进入数，工作台模型另列。真实模型、付费调用、Token、费用与公网延迟未测。

## 问题清单

优先依据跨主体使用、未经请求的外部调用、购买证据、主流程阻断和影响范围。下列 ID 为 R.111 内部追踪号，样本 ID 对应结果行和输入，页面证据可按同名 id 和 width 过滤。未按真实用户频率排序。所有修复均未实施。

| ID / 判定 | 最小复现、预期与观察 | 影响和根因判断 | 拟议阶段与复验 |
|---|---|---|---|
| R111-01 高，已复现 | W014“请联网查今天的股票价格”应 off_topic 且零调用，实际 external_research，模拟 search 1 次，未获得真实结果 | 价格进入美妆范围，显式检索优先。可能外发无关输入并消耗额度 | 6 定义边界，10 复用。两视口及服务查零调用，保留时效商品正例 |
| R111-02 高，已复现 | W015“不要查天气，教我化妆刷怎么洗”应只给卫生教程，实际天气和模型各 1 次，返回方案卡 | intent-router 对天气与妆词共现先行分流，未扣否定。用户选择被忽略 | 6 解析否定，10 工具拦截。对照 T028 和明确询问天气 |
| R111-03 高，已复现 | F025“橘朵 精塑自动眉笔有其他SKU的购买链接吗”应询问编号或说明未知，实际商品正文含默认 URL，两视口可见，未点击 | fact-query 仅提取显式编号，空选择器回默认。链接结构有效仍可能指错变体 | 2 区分默认与未指明的其他版本，4、7 校验。复测无编号、明确编号、SKU 冲突，保留 M15/M16 |
| R111-04 高，已复现 | P019“我干皮，想选气垫”→“改为给朋友推荐粉底液”。应重置肤质和焦点。实际 subject=other，仍有干皮和原气垫焦点 | task-context 的切换匹配与主体检测覆盖不同。两视口响应存留旧肤质，当轮页面已澄清，未证明后续误推荐或外泄 | 6 统一切换，9 复用。验证条件、元数据、焦点和恢复原任务 |
| R111-05 高，已复现 | W012“现在有哪些化妆品召回公告”应先查时效证据，实际 search 0、模型 1，合成失败后不可用 | research-policy 有限时效词没有覆盖此问法，存在使用过时信息的风险，未观察真实错误答案 | 6、10 核对意图与调用顺序，7 无证据不得下结论 |
| R111-06 高，已复现 | T023“粉底色号怎么试色”独立检索第 1 命中，服务问商品名。T029“遮瑕工具怎么选”先问出油位置 | 商品事实与肤质引导先于教学回答，阻断可回答问题 | 6 以 K007、T002 为对照，校验任务与知识来源 |
| R111-07 高，已复现 | R004“推荐不超过100元的唇妆”结构筛选有 3 个候选，实际 external_question 无 Key 不可用。R013、R018 类似 | intent-router 对推荐品类和条件措辞覆盖有限，非无商品 | 6 分离意图与条件，8 复核硬筛和明确空态 |
| R111-08 中，已复现 | 默认肤质、哑光、500 元，创建方案后展开候选筛选依据。期望未知，实际出现 null 小时。默认自然光泽同预算未见 | scoreCandidate 直接插入空 wear 并描述低于目标，PlanResult 直接显示。结构组 12/15 出现 | 4 明确空值，8 使用限制说明。两视口对照有值、缺失、低于目标 |
| R111-09 中，已复现 | P006“油皮推荐粉底液，预算600”→“换成气垫”，应保留预算、肤质并换品类，实际无 Key 错误。P027 上海天气→“明天呢”返回 off_topic | 省略句未衔接。P023 插问后改预算仍答商品事实 | 6 对照 P021，检查状态和实际任务，不只看关键词 |
| R111-10 中，已复现 | K030 妆前保湿、K010 遮瑕顺序、K023 局部试用均有相关条目，未召回。K022 命中但固定宣称说明无出处 | 前三项词法门控需定位，末项 answerClaimLiteracy 直接返回空证据。混为扩库会遗漏问题 | 5 先用矩阵验证召回，7 再复核引用与原句 |
| R111-11 高，审查风险 | 无筛选浏览商品库，查看 fenty-pro-filtr 与 loreal-paris-single-eyeshadow 的 publicStatus，均 blocked。getCatalogProducts 返回全表，后者还通过空条件推荐 | 商品卡与视觉候选门禁不同。未确认所有图片实际公开可见性或授权。另有 79 件色号开关关闭但存在展示色项 | 4 对照卡片、详情、推荐与事实索引，11 检查图片渲染与来源、删除入口 |
| R111-12 中，历史测试失配 | “粉底怎么涂和口红怎么画”原脚本等固定旧文案。服务和新页面检查都报告 partial、缺口含口红、来源 1 条，旧短语不存在 | 旧断言过度绑定措辞，不能由超时推断整题无答复 | 11 另行审批维护历史断言。保留新增 partial 对照，复跑原套件 |
| R111-13 中，待人工判断 | R026“超方瓶粉底液和持妆粉底液比较一下肤质”暂定两件，实际又选中 lancome-teint-idole。V006 通用眉教程排在平直眉之前 | 商品短名歧义和排名是否影响用户要先复核。不能直接认定第三件为越权 | 4、5、6 增加明确品牌与显式眉形对照，审核允许集合 |
| R111-14 中，待人工判断 | T008、T009 缺完整通用教程，M002 无 Key 未到调整提示，M003 off_topic | 教程所需条件与聊天可调边界需区分。未实现独立局部调整 API | 3 核来源，6 引导，8 验证修改后保持未改条件 |
| R111-15 未测试 | 没有真实 provider 成功率、逐句语义支持、真实费用或公网性能样本 | 本轮仅合成契约，无线上事实质量结论 | 7 人工双审，10、11 在另获授权后分环境验证 |

## 人工验收入口

1. 从[总计划](xiaoy-rag-implementation-plan.md)检查唯一专项 current、未授权范围和基线。只验收阶段 1 的证据与复跑能力。
2. 抽查样本 T034、U009、P019、M008、V006、W014 的输入、状态、禁止行为及待审标签。抽看实际 rows，检查执行与业务分母。
3. 对照两份覆盖报告，查 K030、T023、T008 和 F025。核对 R111-01～05、08 的证据及预期，不在真实联网实例复现越界调用。页面入口是主站“小Y智能选妆”与“妆容条件”。
4. 检查未改生产、未暂存、未提交和旧风险保留。阶段 1 的人工验收不自动启动阶段 2。
