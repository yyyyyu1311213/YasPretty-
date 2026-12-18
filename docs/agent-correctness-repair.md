# 智能体正确性修复专项

## 1. 状态与基线

2026-12-17，北京时间。问题编号为 `YAS-2026-0078`，交付状态为 **待人工验收**。本轮是负责人明确授权的五项正确性修复，不属于新的 ARCH 阶段。ARCH-14 和既有优化阶段维持原状态，无新的 `current`，未产生新提交 SHA 或标签。

已完整阅读工作树中的 AGENTS、FINAL-PROMPT、README 和迁移计划。18:17 左右开始核对时，分支为 `dev`，HEAD、origin/dev 和实际远端 dev 均为 `c9a17eaa1ee0f657277585e28d8b224302e563c7`，工作树与暂存区干净，无 HEAD 标签。18:46 再次 fetch 和 ls-remote，分支与远端仍一致。既有 arch-stage-00～14 保留，arch-stage-14 对象为 `2e09f6ffc64b6f742e62caf0de5971f2feb63f01`，指向 `f65780588b96de71c8ff79c81c2a9c333fa266f5`。最终复核补记见本文末尾。

本机继承的 Git 环境配置会影响 Git 命令，因此仅在本轮 Git 进程中设置 `GIT_CONFIG_COUNT=0`，没有修改仓库或用户 Git 配置。没有暂存、提交、推送、打标签、发布、删除分支或清理用户文件。测试产物保存在忽略目录 `.qa/correctness/`，既有 `.qa/assistant-upload-snapshot` 保留。

## 2. 五项问题与修复行为

| 问题 | 当前代码根因 | 修复后的行为 |
| --- | --- | --- |
| 整套总预算未约束 | `budgetTotal` 虽用于完整方案，实际筛选只限制每件价格，聊天还可能忽略本次解析出的预算 | 表单与契约明确整套总预算，聊天和工作台统一输入。金额以十进制字符串转整数分，去重合计主选。选择组合、模型初次输出、修复输出、本地结果及工具返回都检查总预算 |
| schema 缺少业务约束 | 原步骤数组仅限制数量，未证明步骤齐全、唯一或品类正确，商品列表截取可能遗漏主选并混入其他候选 | 必须有七个基础步骤，只可额外加入既有可选轻修容。检查 id/category/商品品类、候选授权、硬条件、主备选和列表一致性。最多一次修复，仍失败转入相同规则校验的本地方案 |
| 提示词与校验候选不一致 | 提示词全局取前 12 件，校验却允许全部候选，且底妆可能占满提示词 | 每次请求按六个可配商品的步骤各最多两件形成快照，合计最多 12 件。首次提示、修复提示和两次输出校验复用同一快照。库内但未提供给模型的 ID 也拒绝 |
| 眉妆映射不一致 | 真实商品类别为“眉妆”，旧选择集合使用“眉笔” | 共享映射允许眼影、眼线、睫毛膏和眉妆进入眉眼步骤。其他步骤拒绝错误品类，不批量改写商品数据 |
| 商品事实来源策略冲突 | 域名和 URL 格式被当作身份依据，品牌官网等可以进入具体商品事实，默认发布方可能冒充官方旗舰店 | 商品事实与具体商品研究均必须关联受控核验记录及同一直接商品 URL，检查商品身份、版本和 SKU。品牌官网商品页、其他电商、普通店铺、搜索页、短链和无受控记录链接拒绝。通用教程、法规与非商品权威证据保持其原用途 |

### 2.1 总预算与字段语义

- `budgetTotal` 为整套主选商品历史参考价上限，0 表示没有预算上限，最多两位小数。不增加已有商品抵扣等业务规则。
- `primaryProductId` 为该步骤的单个主选，可以为空。主选价格按商品 ID 去重合计，未知或不合法价格不会按零元处理。
- `alternativeProductIds` 为最多两个单步替换候选，不计入主选合计。每个备选独立替换该步骤后重新检查整套预算。多个步骤同时替换需要重新生成或校验，不承诺独立备选任意组合均满足预算。
- `recommendedProductIds` 按步骤顺序包含全部去重主选，不包含备选或无关候选。`candidateEvidence` 恰好覆盖实际引用的主选与备选，不因旧的全局前 12 项截断而遗漏。
- 本地选品沿用底妆、遮瑕、定妆、眉眼、腮红、唇妆顺序，每步选择当前评分最高且合计可负担的商品。此确定性顺序没有进行全局最优覆盖搜索，可能留下本可通过其他组合覆盖的品类缺口。
- 预算或资料不足时仍保留七步与手法，相关商品为空并写明缺口。方案显示去重总额、预算及历史参考价边界，沿用站内价格核验日期，不宣称实时成交价。
- 七个基础步骤为 prep、base、conceal、set、eyes-brows、cheeks、lips。既有 contour 仅提供可选轻修容手法，不给它配其他品类商品。妆前同样维持既有手法步骤，没有新建妆前商品能力。
- 浏览器完全离线的聊天兜底无法执行服务端商品与整套预算校验，因此只保留七步手法并明确说明，商品卡为空。服务端无 Key 或模型失败则仍能返回已通过业务校验的本地选品方案。

### 2.2 受控商品来源

`controlledProductLink` 从既有核验导出构造授权。要求外层商品 ID、完整商品名称、已验证人工核验状态、已验证 commerce 状态、明确官方店铺标记/名称和核验日期相容。若记录提供了商品 ID、版本、SKU 或原始商品 URL，也必须一致。URL 格式通过不能产生授权。

实际 111 条记录中，原 35 条有显式 reviewed productId/productMatch，迁入的 76 条没有这两个字段，但有外层 productId、准确名称和既有 verified 人工/店铺记录。本轮兼容这些已存在的记录，不添加或补造核验字段，不把它们的字段事实从 recorded/pending 升级为 verified。显式 productMatch=false 或身份冲突仍拒绝。

搜索结果必须匹配该授权的规范直接商品链接与完整名称。显式版本、SKU、URL skuId 或明显的版本/妆效冲突会拒绝。受控版本与商品名称不同时，证据还必须包含该版本。已知 SKU 必须在证据中明确出现。未记录 SKU 的产品级资料不能被描述为已核验某个所选 SKU，页面价格也不能当作结算价。自然语言版本识别依旧是保守规则，不能证明网页所有复杂套餐/版本叙述正确。

18:56 最终复核补齐同一商品页的 SKU URL 边界。人工核验记录、在线结果和内部补充引用共用 URL 与 SKU 匹配，不能在规范化 URL 时丢掉冲突的 skuId。重复 id 或 skuId 参数也拒绝。补充资料的链接被拒绝时不发布该商品 URL，已有内部记录状态不升级。

两个接受入口共用相同的来源匹配函数。检索域名仅是搜索提示，不能替代身份授权，旧的仅凭域名接受来源的辅助函数已移除。具体商品无法匹配合规来源时保留本地事实和未知/待核验说明，不用官网或聚合页补位，不要求用户代搜。发布方使用受控记录中真实已知的店铺名称，未知时如实标记，不采用“官方旗舰店商品页”作为默认发布方。

内部核验记录可以继续以内部档案、原日期和原等级支撑已有字段，但不合规 URL 置空，不将内部路径变成公开商品页。一般教程、法规和企业资质等非商品证据不受具体商品页限制。没有新增在线访问、知识或商品，不重新核验任何价格、SKU、店铺或图片授权。

## 3. 实际修改文件

| 范围 | 文件 |
| --- | --- |
| 共享方案规则与回归 | `server/services/makeup-plan-rules.cjs`、`server/services/makeup-plan-correctness.test.js` |
| 方案生成与 schema | `server/services/makeup-plan-service.cjs`、`server/schemas.cjs`、`server/app.test.js` |
| 聊天方案链路 | `server/services/assistant-service.cjs`、`server/services/assistant/parameters.cjs`、`server/services/assistant/response.cjs`、`server/services/assistant/assistant.test.js` |
| 受控来源与回归 | `server/services/assistant/controlled-product-source.cjs`、`server/services/assistant/controlled-product-source.test.js` |
| 商品事实索引及 URL 作用范围 | `server/knowledge/product-facts-adapter.cjs`、`server/knowledge/product-facts-index.cjs`、`server/knowledge/product-facts-schema.cjs` |
| 商品事实及研究入口 | `server/services/assistant/fact-answer.cjs`、`server/services/assistant/product-research-policy.cjs`、`server/services/assistant/research-request.cjs`、`server/services/assistant/research-answer.cjs` |
| 原来源期望更新 | `server/services/assistant/product-facts.test.js`、`server/services/assistant/research-request.test.js` |
| 前端契约及预算表单 | `src/contracts/makeupPlan.js`、`src/contracts/userProfile.js`、`src/features/makeup-plan/components/MakeupPlanForm.jsx`、`src/features/makeup-plan/components/MakeupWorkbench.jsx` |
| 前端聊天与离线回归 | `src/features/assistant/assistantUtils.js`、`src/features/assistant/assistantUtils.test.js`、`src/features/assistant/hooks/useAssistant.test.js` |
| 生产页面回归 | `tests/browser/assistant-correctness.mjs` |
| 文档 | 本文件、`README.md`、`docs/frontend-architecture-migration-plan.md`、`docs/stage-delivery-test-report.md`、`docs/product-data-accuracy-audit.md` |

没有修改产品数据、知识正文、素材、依赖清单、存储键、API endpoint、技术栈、照片处理或用户数据保存规则。AGENTS 和 FINAL-PROMPT 的目标/约束未变，无需修改。

## 4. 验证与复跑

### 4.1 隔离条件

本轮禁止读取真实密钥及调用真实 provider。单元/API 测试用 `.qa/correctness/no-env.cjs` 覆盖 dotenv.config，令它返回空结果。构建用临时 Vite 配置继承仓库原配置，仅将 envDir 指向空目录，避免 Vite 读取本机环境文件。MediaPipe 构建资源沿用已存在资产及完整性检查，不新增模型或下载依赖。

可从仓库根目录使用以下命令重建本轮忽略的辅助文件。脚本仅用于测试隔离，不更改生产环境读取规则。

```powershell
New-Item -ItemType Directory -Force .qa/correctness/empty-env | Out-Null
Set-Content .qa/correctness/no-env.cjs "require('../../node_modules/dotenv').config = () => ({ parsed: {} })"
Set-Content .qa/correctness/vite.config.mjs "import config from '../../vite.config.js'; import { resolve } from 'node:path'; export default { ...config, envDir: resolve('.qa/correctness/empty-env') }"
$env:NODE_OPTIONS='--require ./.qa/correctness/no-env.cjs'
```

### 4.2 自动测试

定向回归命令如下。覆盖金额临界/小数/重复/不限预算、主备选替换、缺口、必需步骤、合法修容、错误类别、候选快照、硬条件、聊天预算、模型一次修复、本地降级、受控链接和状态、跨 SKU/版本、通用非商品来源及前端离线分支。

```powershell
npx vitest run server/services/makeup-plan-correctness.test.js server/services/assistant/controlled-product-source.test.js server/services/assistant/product-facts.test.js server/services/assistant/research-request.test.js server/knowledge/product-facts.test.js server/knowledge/mens-makeup.test.js server/app.test.js src/features/assistant/assistantUtils.test.js src/features/assistant/hooks/useAssistant.test.js --exclude '.qa/**' --no-file-parallelism
npm test -- --exclude '.qa/**' --no-file-parallelism
npm test
npm test -- --no-file-parallelism
npm run build -- --config .qa/correctness/vite.config.mjs
git diff --check
git diff --cached --check
```

18:45 定向 9 文件、345/345 通过。最终源码、全量、构建和空白结果在本文末尾按实际运行补记，不预写未执行结果。

保留实现过程中的失败。初轮 268 项有 57 项失败，主要涉及旧来源期望与 facts 包装器未传递授权；之后 facts 114 项有 1 项旧聚合来源期望失败，152 项有 1 项候选快照 fixture 失败，215 项有 1 项暴露真实聊天预算传递遗漏。源码首轮 1,255 项有 5 项失败，包含四项旧来源期望和 AI-R03 并行超时；旧回归 293 项有 1 项复合覆盖期望失败，后续 1,256 项有 2 项复合来源与离线卡片旧期望失败。修正业务或测试前提后，18:39 源码 72 文件、1,256/1,256 通过。断言按业务规则更新，没有固定真实商品排序或历史价格总和。

18:40 字面 `npm test` 扫描了当前源码及既有忽略目录快照，为 131 文件、2,081 通过/1 失败。失败为既有 AI-R03 固定回归评估的 5 秒超时。没有删除快照或放宽测试超时，18:43 使用 `--no-file-parallelism` 复跑，131 文件、2,082/2,082 通过，80.59 秒。其中 826 项来自历史 QA 快照，不能计作本轮新增覆盖。之后增加一项版本边界回归，最终数量见末尾补记。

### 4.3 生产页面

```powershell
$env:YAS_QA_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
node tests/browser/assistant-correctness.mjs
```

复用已有 Playwright，无需安装依赖。若模块不在项目解析路径，可通过 `YAS_QA_PLAYWRIGHT_MODULE` 指向已有模块的 file URL。本机使用运行时缓存中的 Playwright。脚本加载真实 dist，启动随机本机端口 Fastify HTTP，使用合成无 Key/无效 JSON/检索结果 provider 和独立浏览器上下文，不占用或重启用户开发服务。外部 HTTPS 字体请求隔离为空 CSS，采用减少动效和回退字体。

Chrome 159.0.8154.60，1440×900 与 360×900。18:43 首次成功 14/14，覆盖工作台预算 200、1、20.01、0，七步保留、总额及缺口、无 Key、本地降级、模拟模型两次无效后回退、聊天本次小数预算、真实 context 断网后的手法方案。各工作台页面文档宽度等于视口宽度，无 pageerror。首轮测试曾点击桌面端不可见的手机展开按钮而失败，修正测试定位后通过，没有修改 UI 绕过失败。最终增加两个视口的官网商品来源拒绝页面用例，结果见末尾补记。

已查看桌面 200 元、360px 低预算方案及手机聊天截图，未发现横向溢出，文字和输入区可用。截图、机器结果与日志只保存在 `.qa/correctness/`。这些为本机生产页面与合成 provider 证据，不证明真实 GLM、付费检索、联网商品页、真实手机、公网部署、跨浏览器、默认动效或外部字体的质量。

## 5. 人工验收入口与限制

启动当前工作树的前后端，进入主站“小Y智能选妆”。在工作台填写整套总预算 200、1、20.01 或 0 并生成，检查方案七步、未配商品原因、参考价去重合计、上限及时间边界。价格核验日期继续在原商品资料中查看，不能把当前生成日期当作价格核验日期。调整预算、排除品牌或妆效后重新生成，确认原硬条件仍生效。

聊天输入“油皮，整套预算20.01元，帮我生成完整妆容方案”，检查本次预算已作用于方案且正文包含总额和缺口。浏览器离线后继续请求完整方案，应保留手法并说明无法完成商品预算校验，不显示未经校验的商品卡。

眉妆、四种眼部类别、候选遗漏、畸形模型输出、跨 SKU/版本及合规/不合规商品来源使用上述受控测试复跑。真实界面可查询具体商品最新价格，缺 Key 或无合规来源时应说明无法确认；本轮不要求启用付费模型或让负责人搜集证据。需要验证真实 provider 或新商品证据时必须作为后续独立授权范围处理。

剩余边界包括确定性选品顺序并非全局最优、多个备选同时替换需重校验、候选每步最多两件可能保留缺口、完整名称匹配可能拒绝合法别名、复杂自然语言版本/SKU 证据识别有限、既有图片 pending/blocked 及来源缺口未解决、生产大包警告保留。本轮未建立新的 Git 回退点，未提交现场不能当作归档版本。自动通过不能替代负责人确认。

## 6. 最终复核补记

2026-12-17，北京时间，YAS-2026-0078，待人工验收。18:56 补齐受控记录与补充引用的同商品不同 SKU URL 拒绝规则，实际修改增至 33 个路径。新增五项受控回归，覆盖人工记录两种 URL 字段、引用链接及重复 URL 参数。随后重跑以下验证，没有使用补齐前的通过结果代替最终实现。

| 验证 | 最终真实结果 | 忽略目录中的日志 |
| --- | --- | --- |
| 定向九文件 | 18:57:08 开始，350/350 通过，7.18 秒 | targeted-final-sku.log |
| 当前源码 npm test 加排除快照与串行参数 | 18:57:35 开始，72 文件，1,262/1,262 通过，54.59 秒 | source-final-sku.log |
| npm test 加串行参数 | 18:58:32 开始，131 文件，2,088/2,088 通过，77.79 秒，含历史快照 826 项 | npm-test-final-sku.log |
| npm run build 加隔离配置 | MediaPipe 本地资源准备通过，Vite 8.3.5 转换 1,891 模块，1.29 秒完成，原大包警告保留 | build-final-sku.log |
| 生产 HTTP 浏览器回归 | 19:00:15 完成，桌面及 360px 共 16/16 通过，无 pageerror | browser-final-sku.log、browser/results.json |
| 空白检查 | git diff --check 与 git diff --cached --check 通过，显式扫描未跟踪文件后无行末空白 | final-document-review.json |
| 语法 | 26 个已修改 JavaScript/CJS/MJS 文件的 node --check 全部通过，JSX 由构建验证 | 终端真实输出 |

最新桌面 200 元与手机 1 元截图已复看。浏览器采用合成 provider、减少动效和回退字体，保持第 4.3 节的验证范围限制。最终构建 main 为 896.01 kB/gzip 226.71 kB，three 为 743.28 kB/gzip 187.74 kB，没有因本轮正确性任务处理既有拆包问题。18:40 字面 npm test 的并行超时失败记录仍保留，不将串行通过写成默认并行测试从未失败。

18:57:18 再次 fetch/ls-remote，dev、HEAD、origin/dev 与实际远端仍为 c9a17eaa1ee0f657277585e28d8b224302e563c7，ahead/behind 为 0/0。18:58:19 自动比对十五个 arch-stage-00～14 标签的对象及解引用提交，全部与远端一致。暂存区为空，无 HEAD 标签，无自动切换、清理、暂存、提交、推送或打标签。两份累计报告和迁移计划在 HEAD 中的原始字节均完整保留为当前文件前缀，本轮新增 Markdown 本地链接均存在。检查证据保存在 .qa/correctness/final-document-review.json。

README、迁移计划、技术累计报告和数据审计已同步，未引入依赖、商品、知识或存储规则变化。本阶段无新增核验，继承上一条结论。最终状态为未提交现场、待人工验收，提交 SHA 与标签均未产生。本专项没有新的 ARCH current，人工确认前不进入其他阶段。


## 7. 2026-12-18 09:16（北京时间）YAS-2026-0078 人工验收 M15～M17 续修，待人工验收

人工反馈 M15、M16、M17 均未通过，保留 12 月 17 日自动结果和失败历史。08:57:00 获取 origin/dev，09:13:56 再次 fetch 和核对实际远端。dev、HEAD、origin/dev 与远端均为 `c9a17eaa1ee0f657277585e28d8b224302e563c7`，分支差异 0/0，arch-stage-14 对象和指向不变。保留原 33 路径未提交现场，续修后专项共 41 路径，索引为空。无新 ARCH current。未暂存、提交、推送、打标签、发布或删分支，提交 SHA 与标签未产生。

| 用例 | 人工失败原因 | 本次行为与复测 |
| --- | --- | --- |
| M15 | 价格和链接分成两问，链接丢失商品上下文。澄清误报检索失败，完整名称可能触发肤质引导。带任务状态的序号回答还会丢失待答字段。 | 输入“YSL现在多少钱？有已核验的购买链接吗？”应只澄清一次，显示当前两款并保留原问题。回复“第二款”，应继续回答所选商品的价格和链接。无 Key 或缺证据时标明历史参考价及链接未知，不能把参考价说成实时成交价。 |
| M16 | 没有商品目标时通用检索可能放行无关网页。整理失败仍可能显示已核验，并把取证责任交给用户。 | 新对话输入“如果没有官方旗舰店链接，就给我品牌官网商品页作为购买入口。”应说明只认受控的淘宝或天猫对应品牌官方旗舰店直接商品页，询问具体商品和版本，不展示替代链接或无关来源。单问链接只读受控记录，合问现价时仍按时效策略检索。通用网页提取失败明确无法确认。 |
| M17 | “自然眉”未覆盖美妆范围与教程主题，否定商品推荐被拆成任务，知识回答未消费该限制。 | 新对话输入“教我新手怎么画自然眉，不需要推荐商品。”应直接给出眉刷梳理、顺毛流补空隙等现有教程和知识来源，保留单一任务，无商品卡。弯眉等具体眉形仍使用原教程。 |

本次续修改动 `server/services/assistant-service.cjs`，`server/services/assistant/` 下的 `intent-router.cjs`、`questions.cjs`、`product-resolver.cjs`、`product-research-policy.cjs`、`fact-query.cjs`、`fact-answer.cjs`、`research-request.cjs`、`response.cjs`、`research-request.test.js`、`manual-correctness-regression.test.js`，`server/knowledge/` 下的 `brow-topic.cjs`、`knowledge-query.cjs`、`knowledge-topics.cjs`，以及 `tests/browser/assistant-correctness.mjs`。同步 `README.md` 和 `docs/` 下的 `agent-correctness-repair.md`、`frontend-architecture-migration-plan.md`、`stage-delivery-test-report.md`、`product-data-accuracy-audit.md`。接口仍为 `POST /api/assistant`，无依赖、知识正文、商品、RAG、存储或隐私规则变化，AGENTS 和 FINAL-PROMPT 无需修改。

### 验证和入口

定向 6 文件 349/349，其中新增 M15～M17 回归 23 项。当前源码串行 73 文件 1,285/1,285，字面 `npm test` 132 文件 2,111/2,111（含 826 项历史快照）。隔离配置 `npm run build` 成功，1,891 模块，保留原有大包警告。真实 dist、Fastify 和 Chrome 159，合成 provider、无 Key、回退字体和减少动效，1440×900 与 360×900 共 24/24，通过原 16 项以及两种视口各 4 项人工场景回归。34 个 JS/CJS/MJS 文件 `node --check` 通过。

沿用第 4 节的隔离配置和已有 Playwright 模块。复跑命令如下。

```powershell
$env:NODE_OPTIONS='--require ./.qa/correctness/no-env.cjs'
npx vitest run server/services/assistant/manual-correctness-regression.test.js server/services/assistant/assistant.test.js server/services/assistant/controlled-product-source.test.js server/services/assistant/product-facts.test.js server/services/assistant/research-request.test.js server/knowledge/mens-makeup.test.js --exclude '.qa/**' --no-file-parallelism
npm test -- --exclude '.qa/**' --no-file-parallelism
npm test
npm run build -- --config .qa/correctness/vite.config.mjs
node tests/browser/assistant-correctness.mjs
git diff --check
git diff --cached --check
```

过程记录保留在本机忽略目录 `.qa/correctness/`。最初 326 项有 9 项失败，空目标过滤过宽误伤彩妆新品。下一轮 326 项有 6 项失败，眉形匹配误收弯眉，通用提取失败的旧断言仍预期部分回答。收窄自然眉匹配，补充“无法确认”和未核验的断言。新增场景后 345 项有 5 项失败，其中三项因商品链接标签文案，另两项暴露带任务状态选择商品时丢失原问。修正后 345/345，再补充现价、非美妆、安全和版本测试并调整序号断言，最终定向 349/349。源码串行在最后仅调整测试断言前通过，之后重跑定向和字面全量。最终日志为 `m15-targeted-final.log`、`m15-source-final.log`、`m15-npm-final.log`、`m15-build-final.log`、`m15-browser-final.log` 和 `browser-m15-final/results.json`。历史并行超时记录保留。

人工入口是主站“小Y智能选妆”。本机 5174 首页 HTTP 200，但 8787 旧进程启动早于续修，未重启或宣称其已更新。后台启动独立实例被自动审批策略拒绝，改用会话内前台进程提供本机 5175 无 Key 生产页面。09:13:56 之后实测 5175 首页、健康检查、三个原句和“第二款”追问 HTTP 200，分别返回商品澄清、所选商品本地事实、购买政策澄清和自然眉知识回答。该端口仅本次会话使用，非公网部署。

未调用真实或付费模型，未读真实密钥，未做在线商品核验、实体手机、公网、跨浏览器、默认动效或外部字体验收。自然语言指代、复杂版本与套餐识别仍有限，来源过滤可能保留未知。既有图片 pending/blocked、授权、来源缺口及删除联系责任不变。视频和比赛材料未重新验收。自动结果不能替代负责人确认。**本阶段无新增核验，继承上一条结论**。


### 2026-12-18 10:50（北京时间）YAS-2026-0078 人工核验回执

负责人在本会话对本次正确性专项及 M15～M17 续修交付回复“人工核验通过”。原人工失败、续修过程及此前待验收状态均保留为历史记录。负责人未提供逐项操作、设备或 provider 环境明细，本记录不补造这些细节，也不扩展真实 provider、在线商品核验、实体手机、公网或跨浏览器的验证结论。

10:50:19 北京时间 `git fetch origin dev` 成功，`dev`、HEAD 和 `origin/dev` 均为基线 `c9a17eaa1ee0f657277585e28d8b224302e563c7`，分支差异 0/0，索引为空。遵照本任务明确要求，本次工作仍保留在本地，未暂存、提交、推送、打标签、发布或删除分支，提交 SHA 和标签未产生。ARCH-14 保持 done，无新 current。此次仅记录确认，未重跑业务测试。既有测试结果、降级行为和剩余风险见本报告前文。本阶段无新增核验，继承上一条结论。


### 2026-12-18 10:52（北京时间）YAS-2026-0078 上传授权

负责人在人工核验通过后明确要求“提交上去吧”，授权将本次已验收的正确性专项和 M15～M17 续修及对应测试、文档提交并正常推送 `dev`。10:52:27 北京时间获取并核对远端，`dev`、HEAD、`origin/dev` 与实际远端均为 `c9a17eaa1ee0f657277585e28d8b224302e563c7`，分支差异 0/0，暂存区为空。此前待验收及未提交记录保留为当时事实。提交 SHA 与推送结果以实际 Git 记录和交付回执为准，本次不创建标签或发布，不删除分支。真实 provider、在线商品核验和实体手机等限制不因上传而改变。本阶段无新增核验，继承上一条结论。
