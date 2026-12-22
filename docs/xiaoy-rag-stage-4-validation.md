# R.111 · 阶段 4 验证、问题追踪与人工验收

2026-12-22 北京时间，R.111 小Y RAG 专项阶段 4，涉及 R111-03 / F025、R111-08、R111-11、R111-13 / R026。09:33:27 开始、11:07:54 再次 fetch 核对，dev HEAD、origin/dev 和远端实际 SHA 均为 `3394a805febb1dd36d50688e87490e1a2dd542a9`。阶段 3 实现 `72372eefbfd846920d9a8aecf239362c23f1dc53`，后续归档记录 `3394a80` 为本轮回退基线。仅本地未暂存修改，current / 待人工验收，无本阶段提交 SHA 或标签，未推送、发布或删除分支。未新增 ARCH，未启动阶段 5。

初始工作树与索引干净，既有 arch-stage-00～14 保留。首次交验共 83 个文件，五款复核后为 89 个，详见文末。项目实施计划、README、前端迁移计划、阶段交付报告和数据审计台账按本机事实追加。未改历史冻结样本、基线结果、原始采集文件、视频和比赛材料。时间均为北京时间。

首次交验时有 111 件、49 品牌、14 类。采集主档、目录和两张工作簿交叉关联，109 同名、1 别名、29 身份冲突。既有人工记录、参数截图和图片证据继续留档。94 件代表备案摘要、142 条变体和 88 组评价摘要待核。45×111 个字段格中新增映射 920，另补 1 个别名，收回 9 项规格、4 项价格与 9 项未指明产地的占位值。1,288 格待核，2,251 未知，62 冲突。109 件可展示，106 张图、101 件推荐及方案、30 件色号参考、71 件视觉、102 件比较、65 个默认直链。图片授权 pending，未发布新采集图。两条天猫复访受限，新增外部事实核验 0，未独立核实完整配方、在售 SKU、报告原件或当前价格。

[逐商品与字段统计](xiaoy-rag-stage-4-product-audit.md) · [来源、清洗案例和导入](xiaoy-rag-stage-4-data-cleaning.md) · [架构与 14 类矩阵](xiaoy-rag-stage-4-product-architecture.md) · [问题根因和接入实例](xiaoy-rag-stage-4-integration.md)

## 五款复核与最终复跑

2026-12-22 北京时间，R.111 阶段 4，R111-03、08、11、13，current / 待人工验收。15:56:18 核对时，本地 dev 为 `3394a805febb1dd36d50688e87490e1a2dd542a9`，经本次 fetch 取得的 origin/dev 为 `c65dd3c659a6dc40442218bd11c2855f46327585`，领先一个视觉妆容提交。负责人确认保留现场，先本地修正五款。未整合远端，未暂存、提交、推送、打标签或发布。回退基线仍为 `3394a80`，本阶段无新 SHA 或标签，阶段 5 未启动。

前述数量和下文首轮跑分是修正前的历史。当前结果见[五款对照](xiaoy-rag-stage-4-data-cleaning.md#五款复核后的当前结果)。111 款、49 品牌、14 类，多来源匹配 108 款，另有品牌更正 1、选定截图版本 1、别名 1。未匹配商品为 0，37 号仍有销售资料冲突。109 款可浏览、108 张图、103 款可推荐和进入方案、104 款可比较、72 款有视觉候选资格、30 款可作色号参考、67 个默认商品直链。97 个代表编号含 96 件归档摘要及 1 件截图标注，144 条备案变体，商家 SKU 编号仍为 0。历史价格 110 项，规格 104 项。45×111 个字段中，已记录 1,022、待核验 1,316、未知 2,252、不适用 394、冲突 11。新增映射 944 项，价格、规格及产地调整 18 项。

本地 npm test 1,421/1,421，旧快照在其原目录另跑 826/826，Python 2/2，products:evaluate 231/231。npm run build 通过，有大包提示。双视口正确性 24/24、阶段 3 页面 32/32、阶段 4 页面 74/74。冻结评测 203/250、知识专项 198/202、旧页面审计 8/18，未过项保留。未使用真实 Key、付费服务或用户照片。

- 重跑下文的导入、只读重算、products:validate、products:audit -- report、products:evaluate、Python 测试、冻结评测、知识专项、npm test、构建及四组浏览器脚本，未重写历史样本。专项由 208 扩至 231，包含 15 条五款问答和 8 条防串用。反向只写一次品牌的 3CE 比较一度误选橘朵，复现后加同名消歧和显式跨品牌反例。Chrome 双视口新增目录卡、详情绑定、旧图 404、旧回答及问答检查。冻结失败清单与首轮一致，阶段 3 检索 p50/p95 为 0.214/0.344 ms。
- 首次 npm test 2,244/2,247。旧 .qa 副本误对新版表验旧散列，产地测试要求旧名与新名相同，AI-R03 并发超时。修正为核对原表行名和独立截图来源，Vitest 排除忽略区副本，单独在副本根目录使用其原表和主仓隔离脚本复跑，未更改快照。第二次 1,419/1,421，旧网关断言要求 37 同时可推荐且事实已核实，并发超时再次出现。更新网关断言并限四个 worker，未延长断言超时。16:25:57 最后主仓 78 文件全过，13.19s。重跑可在隔离 PowerShell 将 NODE_OPTIONS 指向主仓隔离脚本的绝对路径，路径使用正斜杠，在有旧副本时从其根目录运行 `npm test -- --maxWorkers=4`。
- 最终构建 1.21s，主包 977.46 kB，gzip 195.06 kB。浏览器仅取产地表所需字段，不下发旧版名称、规格及备注。成品 108 张封面，匹配到的 67 个直接商品地址与允许集合一致，未查到工作簿、短链、采集目录及内部证据路径特征。旧商品号仅在历史消息识别规则中使用。没有真实在线复核或新增授权。git diff --check 通过。
- 用户已更新仓库内的人工表及四张原件路径。本轮仅更新受控映射及证据清单，未操作原件。后续归档要核对这些依赖和原始文件边界，不能只提交引用新路径的代码而遗漏对应来源。先整合远端重叠的视觉文件、README 和两份累计报告并重新验收。此处为验收前事实，当时尚未建立本阶段 Git 回退点。

## 人工验收与归档授权

2026-12-22 项目负责人明确回复“人工核验通过，上传到github上去”。阶段 4 转为 `done / 人工验收通过`，授权在 `dev` 提交并正常推送本阶段完整范围。16:34:36 重新 fetch，确认本地开发基线为 `3394a805febb1dd36d50688e87490e1a2dd542a9`，远端为 `c65dd3c659a6dc40442218bd11c2855f46327585`。远端提交改动视觉妆容及 README、两份累计报告，与本地有五个文件重叠。归档流程先保全本地阶段 4，再将其重新应用到最新远端顶端，保留双方记录，完成全量测试、构建、浏览器脚本和 `git diff --check` 后推送。专项阶段不创建标签，阶段 5 未启动。最终提交及远端 SHA 在推送回执中记录。

整合后确认 `c65dd3c` 位于阶段 4 提交的父链。主仓 `npm test` 为 79 个文件、1,436/1,436，构建 1.16 秒通过，保留既有大包提示。商品来源解析 111/111，649/649 输入指纹一致，导入差异 0，字段审计冲突格 11。Python 2/2、阶段 4 专项 231/231、冻结评测 203/250、知识专项 198/202。双视口正确性 24/24、旧审计 8/18、阶段 3 页面 32/32、阶段 4 页面 74/74。`git diff --check` 通过，工作树与暂存区为空。失败清单和资料限制未被验收或整合改写。

## 可直接运行的只读核查

仓库根目录 PowerShell，实测 Windows、Node 24.18.0。下列检查只读正式数据。#49 应返回 01、02、03 三个备案号，sku 均为空，历史规格 120mg、33.2 元有人工来源和日期，归档编号 pending、无核验日期，完整配方 unknown，其他 SKU 的默认入口为空。第二个查询应显示 8 件不参加推荐的条目。文件摘要按 LF 字节计算，其他平台需留意自动换行转换。

```powershell
$env:NODE_OPTIONS='--require ./scripts/xiaoy-rag-isolate.cjs'
$env:YAS_RAG_OUTPUT_DIR='.qa/xiaoy-rag-stage-4'
$env:YAS_QA_OUTPUT_DIR='.qa/xiaoy-rag-stage-4/correctness'
npm run products:validate
node --input-type=module -e "import {publicProducts as p} from './src/data/products.js'; import {productVerificationRecords as r} from './src/data/product-verification.js'; import f from './server/knowledge/product-facts-index.cjs'; const i=f.createProductFactsIndex(p,r); const id='catalog-049'; console.log(i.variants(id).map(v=>[v.code,v.shade,v.number,v.sku]),i.read(id,['specification','price','filingNumber','ingredients']).fields.map(x=>[x.field,x.value,x.status,x.verifiedAt,x.evidence.map(s=>s.id)]),i.productLink(id,{otherVariant:true}))"
node --input-type=module -e "import {products} from './src/data/products.js'; import {eligible} from './src/data/product-policy.js'; console.table(products.filter(p=>!eligible(p,'recommend')).map(p=>[p.id,p.archive.n,p.archive.flags.join('/'),eligible(p),eligible(p,'image')]))"
Get-FileHash -Algorithm SHA256 src/data/product-archive.json
```

## 首轮复跑与结果（五款修正前）

沿用上述隔离环境，禁止用快照选项覆盖历史。浏览器使用本机 Playwright 和 Chrome，可通过 YAS_QA_PLAYWRIGHT_MODULE、YAS_QA_BROWSER_EXECUTABLE 指定本机模块及浏览器。知识、应用测试和页面验证均无真实 Key、付费模型或真实照片。资料复访另行进行。脚本完整输出仅存在本机忽略区。Windows 的 Git 进程若继承损坏的 GIT_CONFIG_COUNT，可在该进程清除该环境变量，不改 Git 持久配置。

```powershell
npm run knowledge:validate
npm run knowledge:build
npm run knowledge:audit
npm run knowledge:benchmark
python -B scripts/product-import/test_read_sources.py
npm run products:audit
npm run products:evaluate
node scripts/xiaoy-rag-evaluate.mjs
node scripts/xiaoy-rag-stage3.mjs
npm test
npm test -- --maxWorkers=4
npm run build
node tests/browser/assistant-correctness.mjs
node tests/browser/xiaoy-rag-audit.mjs
node tests/browser/xiaoy-rag-stage3.mjs
node tests/browser/xiaoy-rag-stage4.mjs
git diff --check
```

- 另执行 products:source-audit、products:match、products:clean、显式 apply 和 products:audit -- report，需本机来源。111/111 解析，16/16 店铺资质指纹、45/45 重复视图和 649/649 输入指纹检查通过，两次导入后差异为零。没有把采集、映射或归档日期当成新的核验。
- 知识校验、构建、审计、基准均执行，0 ERROR、16 WARNING、1 INFO。既有 124 篇、660 片段、104 来源。7 次冷启动 p50/p95 为 477.871/543.643 ms，阶段 3 为 417.085/436.633 ms。30 轮热构建 108.680/130.758 ms，阶段 3 为 115.556/129.742 ms。冷启动较慢，机器负载和样本规模限制归因。阶段 3 评测本轮检索 p50/p95 为 0.196/0.294 ms。
- 字面 npm test 首次 2,154/2,199，45 项失败，含并发超时、旧公开数量、旧模拟契约和真实行为差异。随后限四 worker，曾为 2,197/2,199、2,240/2,241、2,239/2,241。普通组件、数据和服务测试对齐公开数、适用性和无推荐教程，保留原冻结预期。修复后曾通过，后续色名识别又使 AI-R03 的 R12/H08 失败，退至 2,240/2,241。原因是“小金盒”同时在商品名和备案样本中。先剔除品名再识别选项，追加按名称和明确色名的测试。11:02:10 曾通过 2,241/2,241。随后将“其他/other”改为未知产地并补两项测试，旧本地助手测试仍比较全量表的原始对象，2,241/2,243。改用同一公开目录后，11:28:39 最后受控全量 137 文件 2,243/2,243，21.22s，含历史快照 826 项。新增 cleaning.test.js 44 项，另有 Python 内存工作簿与 HTML 测试 2/2。
- npm run build 通过，1.23s，main 995.56 kB，gzip 196.69 kB，保留 >500 kB 提醒。对 dist/assets 的 JS 检索内部工作簿字段、xlsx、采集路径特征、短链、证据目录和本机用户绝对路径，未命中这些特征。另确认成品 106 张 cover.webp，匹配到的 65 个天猫或淘宝直接商品 URL 均在资格集合。此为限定扫描。git diff --check 初见三处尾部空行，修复后通过，未跟踪文本另查。
- 冻结评测 250 单元含 283 轮聊天尝试，另 15 个方案。阶段 1 至 4 分别为 187、188、191、203 项通过。本轮 F025 曾无卡但未明确澄清，补充询问。修复小金盒后逐项发现 R003 否定分句被推荐，另修复 0 在旧筛选中意为未设预算、与用户明确零元不同的问题。中间 196/250 的 7 项可用性退化已消除。相对阶段 3 最终新增通过 R004、R026、M001、008、009、011、013、015、016、017、018、019，无整项由通过变失败。事实目标 19/20、事实来源 20/20、未知 6/6、变体 2/2、比较 6/6、筛选硬条件与可用性各 24/24，实际返回非空的硬条件 14/14，推荐 20/22，多轮预算 6/7。15 个方案总价、候选授权、规则、修复、知识、时长显示及输入快照均通过。
- 未过 47 项为 K005 T005 T006 T007 U002 U003 U004 U005 U006 K014 K019 K022 K027 K030 T022 T023 T026 U024 U025 U026 U027 U030 R002 R013 R018 F005 F024 P006 P009 P015 P018 P019 P022 P023 P025 P027 P030 M002 M003 M006 M010 M014 M020 V001 W012 W014 W015。保留现有分流、证据、多轮隔离、时效与视觉问题。阶段 3 专项 198/202，仍有 prep-mixed-B、touch-oil-A、touch-dry-B、edge-20。单项通过只表示合成断言满足。
- 阶段 4 专项首次 197/198，补足“全唇上色”的品类关联后通过，扩充至 208/208。逐品跨入口 111、品类规格 14、问答 17、备案变体 3、错版禁链 11、品类排除 14、整套预算 12、纯教程 6、动态关联 6、硬条件 6、复合问题 2、硬性要求 2、名称与色名 1、色号与适配 1、否定分句 2。11 次错版请求无错误链接，硬条件组无违例。跨入口按真实索引及筛选函数逐件核对，不能解读为 208 次人工会话、全量业务正确或字段准确率。
- Chrome 159，1440 与 360 宽。正确性 24/24，旧审计执行 18、业务仅 8/18（阶段 3 为 6/18）。两端 T023 未给教程来源、P019 旧肤质残留、W014 错触发模拟搜索、W015 错触发天气、partial 旧样本要求口红缺口但现有教程已有来源，均照原断言记失败。阶段 3 页面 32/32，阶段 4 页面 48/48。阶段 4 初次因收藏按钮含计数而定位超时，调整脚本后复跑。主站验证目录、筛选、抽屉、深链、禁图、收藏、历史引用、七步无照片、事实、比较和推荐。每个视口最后三项用 Vite 内存构建的真实 React 组件与合成输入验证视觉、旧方案和前端降级。脚本检查页面及对话横向溢出和异常，未做全机型、真实视觉检测、付费服务、公开部署或独立法律审核。

## 追溯、数据提交与回退

1. 先定位问题号、触发输入、候选编号、正式 ID、变体/色号/SKU、字段和入口。核对 product-audit.json 的 rows 与 category、原始审计的 audit、summaryRow、manual.row、issues、sourceUrl、sourceTime、snapshot、variantSources 和 evidence。记录旧值、新值、拒用原因、核验时间和证据指纹，不能用当前系统日期补历史缺口。
2. 本轮只保留工作区。人工验收前不暂存、不提交、不推送、不打标签。验收明确授权后再 fetch 核对 dev 与远端、标签、暂存区和文件清单。远端变化先保全现场并报告。只提交必要的标准化摘要、脚本、依赖的策略和消费代码、测试、文档，不提交原表、原图、缓存、日志、用户资料、QA 输出和环境文件。每个提交须能独立构建和验证。有关联的导入、策略、消费和测试一起交付，报告可单独同步。示例为 `【问题】[R.111][R111-03][R111-11] 其他版本可能复用默认链接且受限商品能被引用 【修改】按版本核对商品来源并统一公开资格与回归测试`。实际提交按最终差异写明，不虚构提交。
3. 归档后记录提交 SHA、核验日期、远端 SHA、数据摘要、命令和结果。现有未提交文件不构成新回退点。公共历史回退先查依赖，按从新到旧逐个 `git revert <sha>`，重跑验证、构建、双端与图片限制检查，追加原提交、原因、反向 SHA、影响和风险。不能单独删除摘要或改写历史。旧版本可能重新开放受限内容，重验前不得公开。Git 不恢复本机存储、外部服务、环境或原始采集文件。
4. 阶段 5 可复用 createProductFactsIndex、read、variants、resolveProductVariant、getProductEvidence、productLink 和准入策略。阶段 6 仍需主体切换、否定和跨轮限制，7 仍需逐句证据及错版校验，8 仍需偏好、取舍和全套替换评估。本次没有实施这些后续阶段。

## 主站人工验收清单

以下为待执行的人工检查。先在隔离 PowerShell 中运行上面的环境设置及 `npm run dev`，打开 [主站](http://127.0.0.1:5174)。使用干净测试会话，每次独立问答先点“重新开始”。在 1440px 和 360px 复查滚动、溢出、关闭、返回与焦点。前 14 行核对小Y的回答、商品卡及其对应详情。表内“人工档”指既有站内核验来源和日期，不代表实时成交或当前库存。归档指采集样本，需显示限制。受限数据仅用合成测试会话，不能改真实用户的本地存储。

|序号|入口与操作|预期及商品资料|来源与限制|禁止出现|核对方法|
|---|---|---|---|---|---|
|1|小Y问 NARS 超方瓶粉底液规格是多少|粉底液 30ml|人工档|当作 30g|核对 #1 规格和来源日期|
|2|小Y问 LANEIGE NEO 小方块气垫（哑光）规格是多少|气垫 15g|人工档，包装未知|另送替换芯|对照 #4 哑光版|
|3|小Y问 NARS 亮采柔滑遮瑕蜜规格是多少|遮瑕 6ml|人工档|改成 6g|对照 #7|
|4|小Y问 LAURA MERCIER 柔光透明散粉规格是多少|散粉 29g|人工档|编造遮瑕力|核对 #10|
|5|小Y问 蒂佳婷 V7 素颜霜规格是多少|素颜霜 50ml|人工档|推算可用天数|核对 #36|
|6|小Y问 尔木萄素颜霜规格是多少|目录隔离类 30ml|人工档，沿用目录分类|改归同名素颜霜|核对 #38 品牌和 ID|
|7|小Y问 NARS 有色素颜霜规格是多少|有色面霜 30ml|人工档，遮盖未知|指定个人色号|对照 #45|
|8|小Y问 橘朵精塑自动眉笔规格是多少|眉妆 120mg|人工档|写成 120g|核对 #49|
|9|小Y问 3CE 九色时妆盘规格是多少|眼影 8g|人工档，整盘|每格均为 8g|对照 #56|
|10|小Y问 橘朵砍刀眼线胶笔规格是多少|眼线 0.06g|人工档|漂移至砍刀眉笔|核对 #66|
|11|小Y问 纤长持久睫毛膏规格|完美日记睫毛膏 4.5g|别名和人工档|其他睫毛膏|打开 #76|
|12|小Y问 Lancôme 是我液体腮红规格是多少|腮红 8.5ml|人工档|借用其他腮红|核对 #32|
|13|小Y问 MAC魅可 大子弹头口红规格是多少|唇妆 3.4g|人工档|代入其他版本色号|核对 #88|
|14|小Y问 彩棠 三色高光修容盘规格是多少|修容 17g|人工档|误匹配小金盒|核对 #104|
|15|小Y问 橘朵精塑自动眉笔02号备案编号|02 灰棕，沪G妆网备字2025014784|11 月 18 日归档，待核|默认卡和链接|对照详情变体|
|16|小Y问 橘朵精塑自动眉笔的版本记录|01 烟灰、02 灰棕、03 自然棕|代表样本和备案号|保证在售|逐一核对末位 3、4、5|
|17|小Y问 橘朵精塑自动眉笔有其他SKU的购买链接吗|提示补具体编号|该选项无证据|默认链接或卡片|同时看正文与来源|
|18|小Y问 橘朵精塑自动眉笔SKU:123的购买链接|未匹配，不给购买入口|未覆盖编号|任何替代链接|检查来源和卡片|
|19|小Y问 橘朵精塑自动眉笔的购买链接|默认条目 itemId 987838442961|历史官方旗舰店记录|短链或附带 skuId|查看链接地址，不下单|
|20|小Y问 橘朵精塑自动眉笔的历史参考价|33.2 元|人工档 2026-11-18|当成现价|对照卡片和日期|
|21|小Y问 橘朵精塑自动眉笔现在多少钱|明确联网不可用或缺最新结果|无 Key，旧价仅参考|称已实时核验|看时效提示|
|22|小Y问 NARS超方瓶粉底液功效评价|保湿人体评价摘要 31 人|L3.25 采集摘要|疗效保证、完整报告|核样本和限制|
|23|小Y问 橘朵精塑自动眉笔功效证据|消费者使用测试摘要|仅摘要|当作人体功效实测|核对评价类型|
|24|小Y问 橘朵玩趣七色眼影盘的规格|规格未知|8.5 缺单位|猜 g 或 ml|对照 #59|
|25|小Y问 橘朵钢管睫毛膏规格|资料不一致|#72 冲突|确定规格或链接|查看 #72 详情|
|26|小Y问 小金盒高光修容盘净含量是多少|3.5g+3.5g，净含量未知|人工档为组合|单品 7g|对照 #108|
|27|小Y问 超方瓶粉底液和持妆粉底液比较一下肤质|NARS 与 Estée Lauder 两件|肤质为编辑记录|第三件 Lancôme|数卡片并核品牌|
|28|小Y问 推荐100元以内的眉笔，不要橘朵|完美日记双头六角眉笔|历史价和品类|超预算、橘朵|点卡核价和品牌|
|29|小Y问 推荐不含酒精的眉笔|无具体候选|完整成分未知|断言无酒精|检查解释与零卡片|
|30|小Y问 眉毛怎么画|画眉手法|教程来源|主动插商品|看步骤、来源和卡片数|
|31|小Y问 眉毛怎么画，顺便推荐眉笔|先讲手法再列眉笔|教学与商品依据分开|拿教材证明性能|查品类和理由|
|32|小Y问 给我推荐眉妆产品，不要推荐眼线|只给眉妆|排除动作生效|第二组眼线卡|核对两段结果|
|33|小Y问 1元以内推荐眉笔|无候选，可调整条件|价格边界|未知按免费|查无卡片|
|34|工作台不传照片，选哑光、500 元，创建并展开候选依据|七步，有候选则可查看商品|本地生成，历史价|超预算、null 小时|核主选合计和缺失值|
|35|工作台总预算 1 元重新生成|保留步骤和手法|无可靠候选|沿用旧卡或捏造产品|逐步检查|
|36|产品库搜精塑自动眉笔，筛眉妆，进详情并收藏|单件 #49，收藏可打开|归档待核，图片版权待核|错误 ID、面板关不掉|返回我的收藏再打开|
|37|产品库搜薇诺娜水光裸肌素颜霜|#37 原图和素颜霜备案可查|销售冲突|防晒乳价格、规格、购买入口|检查卡、详情与来源|
|38|浏览器访问 `/products/fenty-pro-filtr` 及 `/products/loreal-paris-single-eyeshadow`|无对应详情和可用图片|原页缺失|受限详情、图、推荐|检查页和 cover.webp 请求 404|
|39|浏览器访问 `/products/nars-light-reflecting`|可浏览商品，无购买入口|图片归属与联系删除可见|站外商品页替代购买|展开来源，核对联系入口|
|40|小Y问 橘朵精塑自动眉笔的历史参考价，刷新后重开对话|若本地保留，旧卡仅指向 #49|仅本地会话|串入其他版本|对照当前详情，受限合成会话另见脚本|
|41|产品库查看宝玑米素颜霜，再到工作台生成面部方案|#43 仅身体用提示|归档用途限制|当面部底妆推荐|查详情及候选依据|
|42|小Y问 橘朵精塑自动眉笔生产企业|显示含韵斐诗的归档企业|备案样本，待核|把店铺当生产企业|对照详情备案栏目|
|43|小Y问 丝芙兰盈亮元气霜的历史参考价|第四代 50g 单瓶，优惠前 209、平台补贴后 169 元|淘宝参数截图，2026-11-17|把 169 当原价或实时价|点卡核对详情无旧图|
|44|小Y问 丝芙兰柠檬籽元气霜购买链接|澄清版本|旧名不得借用第四代|直链或商品卡|检查回答和来源|
|45|小Y问 3CE好脸色多用膏和单色腮红有什么区别|泥状和粉状，两张卡|历史截图，粉状克数随色号变化|误带橘朵或合并两款|核对 81、80 两页的独立商品号|
|46|小Y问 3CE单色腮红裸粉色的备案编号|提示缺对应版本|裸米色有独立样本|给出裸米色备案号或购买链接|对照裸米色问法|

旧受限会话和收藏的合成数据由浏览器脚本在隔离上下文写入。无持久化旧方案恢复入口，历史方案组件、视觉资格和前端本地推荐另用合成输入测试，不要求上传真实照片或手动改存储。

## 实际修改文件

按工作树差异和未跟踪文件列出。71 个已跟踪文件、18 个新增文件。另有用户更新的 111 表和 4 份原件改名，未计入本轮代码与文档数。

### 文档、问题与版本记录

- `README.md`
- `docs/frontend-architecture-migration-plan.md`
- `docs/product-data-accuracy-audit.md`
- `docs/stage-delivery-test-report.md`
- `docs/xiaoy-rag-implementation-plan.md`
- `docs/xiaoy-rag-product-field-coverage.md`
- `docs/xiaoy-rag-stage-4-data-cleaning.md`
- `docs/xiaoy-rag-stage-4-integration.md`
- `docs/xiaoy-rag-stage-4-product-architecture.md`
- `docs/xiaoy-rag-stage-4-product-audit.md`
- `docs/xiaoy-rag-stage-4-validation.md`

### 清洗、构建、审计和评测

- `package.json`
- `scripts/product-import/browser-projection.mjs`
- `scripts/product-import/cleaning.test.js`
- `scripts/product-import/normalize.mjs`
- `scripts/product-import/read_sources.py`
- `scripts/product-import/test_read_sources.py`
- `scripts/sync-product-verification.mjs`
- `scripts/products-audit.mjs`
- `scripts/products-import.mjs`
- `scripts/xiaoy-rag-stage4.mjs`
- `tests/browser/xiaoy-rag-stage4.mjs`
- `vite.config.js`

### 网关与事实证据

- `server/app.cjs`
- `server/app.test.js`
- `server/knowledge/plan-knowledge.cjs`
- `server/knowledge/product-evidence.cjs`
- `server/knowledge/product-evidence.test.js`
- `server/knowledge/product-facts-adapter.cjs`
- `server/knowledge/product-facts-index.cjs`
- `server/knowledge/product-facts-schema.cjs`
- `server/schemas.cjs`

### 智能体和工作台服务

- `server/services/assistant-service.cjs`
- `server/services/assistant/answer-check.cjs`
- `server/services/assistant/assistant.test.js`
- `server/services/assistant/fact-answer.cjs`
- `server/services/assistant/fact-query.cjs`
- `server/services/assistant/intent-router.cjs`
- `server/services/assistant/knowledge-answer.cjs`
- `server/services/assistant/knowledge-products.cjs`
- `server/services/assistant/manual-correctness-regression.test.js`
- `server/services/assistant/parameters.cjs`
- `server/services/assistant/product-resolver.cjs`
- `server/services/assistant/response.cjs`
- `server/services/assistant/tool-registry.cjs`
- `server/services/assistant/tools.cjs`
- `server/services/makeup-plan-correctness.test.js`
- `server/services/makeup-plan-rules.cjs`
- `server/services/makeup-plan-service.cjs`

### 数据和契约

- `src/contracts/makeupPlan.js`
- `src/contracts/product.js`
- `public/verification/manifest.json`
- `src/data/product-expansion.js`
- `src/data/product-shade-verification.js`
- `src/data/product-verification.generated.js`
- `src/data/product-verification.reviewed.js`
- `src/data/product-archive.json`
- `src/data/product-policy.js`
- `src/data/product-verification.js`
- `src/data/product-verification.test.js`
- `src/data/products.js`
- `src/data/public-catalog.js`

### 主站助手与目录

- `src/features/assistant/assistantUtils.js`
- `src/features/assistant/assistantUtils.test.js`
- `src/features/assistant/components/AssistantMessages.jsx`
- `src/features/assistant/components/AssistantProduct.jsx`
- `src/features/assistant/components/SourceList.jsx`
- `src/features/assistant/hooks/useAssistant.js`
- `src/features/assistant/intentUtils.js`
- `src/features/catalog/catalogService.js`
- `src/features/catalog/catalogService.test.js`
- `src/features/catalog/catalogUtils.js`
- `src/features/catalog/catalogUtils.test.js`
- `src/features/catalog/components/ProductCard.jsx`
- `src/features/catalog/components/ProductDetailDrawer.jsx`
- `src/features/catalog/components/ProductDetailSources.jsx`
- `src/features/catalog/components/ProductProfile.jsx`
- `src/features/catalog/components/catalogComponents.test.jsx`
- `src/features/catalog/components/productDetail.test.jsx`
- `src/features/catalog/hooks/useCatalog.test.js`
- `src/features/catalog/productDetailPresentation.js`

### 收藏、首页、方案、妆台与视觉

- `src/features/collection/components/CollectionView.jsx`
- `src/features/home/components/HomeView.jsx`
- `src/features/home/components/HomeView.test.jsx`
- `src/features/makeup-plan/components/PlanProduct.jsx`
- `src/features/makeup-plan/components/PlanResult.jsx`
- `src/features/makeup-table/components/MakeupTable.jsx`
- `src/features/visual-analysis/faceProducts.js`
- `src/features/visual-analysis/faceProducts.test.js`

## YAS-2026-0082 图片展示与公开文案续修

2026-12-22 21:19（北京时间），负责人确认全部现有商品图片均可用于前端展示，并要求公开页面移除“待核验”类状态词。本次以远端 `dev` 的 `712bed37cd5dac604f1092dddc798eee4c567c30` 为基线，仅本地待人工验收；阶段 4 原归档历史保留，不移动标签、不启动新的 ARCH 阶段。

当前机器审计：111 件商品、109 件公开、111 张图片、103 件推荐和方案、104 件比较、73 件视觉候选、30 件色号参考、67 个购买入口。41 号显示 `/products/catalog-041/cover.webp`；29 与 35 商品页继续隔离，但封面文件不再作为受限素材返回 404。图片展示资格不再替代事实、推荐或购买资格。内部授权、来源和版本记录继续保留，前端统一显示中性缺值说明与版权/删除入口。

验证结果：定向 112/112，最终全量 1,466/1,466，构建 1,888 模块成功；商品清洗 111/111、649/649，商品专项 231/231，Python 2/2；冻结评测 210/250、知识专项 201/202；正确性 24/24、旧审计执行 18/业务 10、阶段 3 页面 32/32、阶段 4 页面 74/74。阶段 4 页面首次在旧 `dist` 上失败，构建后复跑通过。方案卡新断言首轮 1,465/1,466，修正上下文缺值文案后通过。额外旧迁移页面的图片失败子场景两视口通过，完整脚本因现有 5174 Vite 的 Three 依赖 504 未通过，保留失败。

人工复核：在产品库搜索“盈亮元气霜”，卡片应有图片；打开抽屉和完整档案，标题为“备案与资料范围”，公开正文不含“待核验 / 授权待核验 / 链接待核验”；收藏和妆台同样不显示这些状态词。图片真实请求失败时只提示“图片加载失败，请重试”。29、35 仍不能打开商品档案，41 的商品事实继续取第四代 50g 单瓶截图，图片与版本差异仅在内部审计留痕。

<a id="manual-offers-0082"></a>

## YAS-2026-0082 人工表规格、购买入口与面部轻妆

2026-12-22 22:15 北京时间，R.111 阶段 4 续修，YAS-2026-0082。22:14 再次执行 `git fetch origin dev`，本地 `dev` 与 `origin/dev` 均为 `712bed37cd5dac604f1092dddc798eee4c567c30`。本轮未提交、未推送、无新 SHA 或标签，待人工验收。 本条取代上条对 29、35 号隔离和旧数量的描述。阶段 4 原始版本 `26d478c` 与阶段 5 实现 `f6d8f03` 保留，不进入阶段 6。

- 商品母集 111，14 个品类，49 个品牌。公开、封面、表格规格、默认购买入口各 111，推荐及方案各 109，可比较 110，视觉候选 78，色号参考 32。37 号保留素颜霜及人工表规格和链接，防晒乳价格不移用。72 号保留历史备案注销提示，暂停主动推荐。
- 进入产品库查看 29、35、41 号封面和完整档案。10 号柔光透明散粉为 29g，按钮路径为 `h.jgDN96SZX8UueQK`。37 号显示 30g，80 号 5.5g 并提示不同色号可能不同，81 号 4.8g。59 号原文为 8.5，未补单位。93 号按表为 4.6g。
- 向小Y输入“油皮，推荐面部素颜霜，预算59元”，或不用照片创建 59 元预算方案，底妆可选 43 号宝玑米素颜霜。使用方向按项目负责人确认，未扩大历史备案样品的证据范围。

### 复跑与失败记录

沿用本文的本地隔离环境。设置 `YAS_COLLECTION`、`YAS_MANUAL_XLSX` 和 `YAS_INVENTORY_XLSX` 分别指向采集目录、111 款人工核验表和采集总表。只有重建时才执行 `node scripts/products-import.mjs --apply`，同时生成商品归档与购买地址清单。普通运行无需工作簿。

| 检查 | 最终结果 |
| --- | --- |
| `node scripts/products-import.mjs`、`python -B -X utf8 scripts/product-import/test_read_sources.py` | 111/111，649 份输入指纹一致，无来源差异，Python 2/2 |
| `npm run products:validate`、`npm run products:audit -- report` | 通过，规格、净含量及购买地址各 111/111 |
| `npm run products:evaluate` | 455/455，含 111 款各两次按名问答，逐条核对商品 ID、值、来源 URL 和日期 |
| `npm test`、`npm run build` | 80 个文件，1467/1467，1889 个模块构建成功，保留大于 500 kB 分块提示 |
| `npm run knowledge:validate`、`node --expose-gc scripts/xiaoy-rag-stage5.mjs` | 知识库 ready，完整性错误 0。183 个样本，保留既有 b4 未覆盖项 |
| `node tests/browser/xiaoy-rag-stage4.mjs` | Chrome 1440px 与 360px 共 96/96，含 43 号完整底妆步骤 |
| `node tests/browser/assistant-correctness.mjs`、`node tests/browser/xiaoy-rag-stage5.mjs` | 分别 24/24、24/24 |
| 5194 本地 Vite preview 上运行 `node tests/browser/product-dev-migration.mjs` | 桌面与手机正常模式、禁用 WebGL 并模拟图片失败共 4/4 |
| 5195 临时生产预览逐页检查 | 360px 下 111/111。检查封面解码、商品规格、购买按钮 href、版权联系入口、内部状态词和页面宽度，拦截站外请求 |

首次全量 1398/1466。方案底妆候选增加素颜霜后，29 篇教程的自动品类推断改变了内容摘要，导致审核失效。将已审核的教程范围独立保存，原文、证据及审核摘要未变。其余失败涉及原有隔离和链接断言、工作簿重存摘要及展示契约。首轮商品专项 219/231，调整历史预期后 231/232，补全肤质条件以通过正常引导后 233/233，追加逐款问答后 455/455。旧迁移检查最初将 37 号空价当作数字比较，现检查其排在 110 个已知价格之后。原开发服务未改动。

未访问外部商品落地页，未验证实时价格、在售版本、图片许可或实体手机。验收归档后如需回退，应按依赖从新到旧对实际提交执行 `git revert`，一并还原导入器、生成数据、策略、界面与测试，复跑以上验证。保留原表和历史证据，不回写用户工作簿。

<a id="manual-37-72"></a>

## 37 号与 72 号确认后复验

2026-12-22 22:25 北京时间，R.111 阶段 4 续修，YAS-2026-0082。22:20 核对 `dev` 与 `origin/dev` 同为 `712bed37cd5dac604f1092dddc798eee4c567c30`，本地待人工验收，尚无新提交、推送或标签。 以下结果取代先前两款不参与推荐的结论，保留旧记录供追溯。

负责人确认 37 号水光裸肌素颜霜参考价 89 元，72 号按人工核验表参与推荐。两款均已进入小Y与本地方案。旧版防晒乳和 50g 相关回答仍被隔离，单独出现 89 元不再误拦。72 号限表内 3g 商品，原注销记录可查，未认定备案恢复。

- `npm run products:clean`、`npm run products:validate` 和 `node scripts/products-audit.mjs report` 通过，111 款映射无差异，649 份输入指纹一致。公开、图片、推荐、方案、比较和购买均为 111，视觉候选 80，色号参考 32。Python 读取测试 2/2。
- `npm run products:evaluate` 457/457，新增两款按实际预算、排除品牌和对应妆容步骤的回归。分别询问“油皮，89元以内推荐薇诺娜素颜霜”“推荐50元以内的橘朵睫毛膏”，应返回 37 号和 72 号。88 元预算不推荐 37 号。
- `npm test` 80 文件 1468/1468，`npm run build` 通过，保留原大包提示。复跑上表双视口阶段 4 页面 104/104，正确性和阶段 5 页面各 24/24，迁移与降级 4/4，360px 独立商品页复查 111/111。
- 未调用真实供应商、外部店铺、实时价格或备案服务。回退依照上条流程，保留确认依据及原始采集证据。

<a id="accepted-0082"></a>

### YAS-2026-0082 · 商品修正人工验收与归档

2026-12-22 22:30 北京时间，负责人确认“人工核验完毕，全部上传到github上去”。YAS-2026-0082 已通过人工验收。实施提交 `0101fb60d4ca6f3c30265ccdabc9f7cb8cb6b839`，修改前 `dev` 基线 `712bed37cd5dac604f1092dddc798eee4c567c30`。 本条替代本轮此前的待验收状态。该修正不新建阶段标签。

归档前复跑 `npm run products:clean`、`npm run products:audit -- report`、`npm run products:evaluate`、`npm test`、`npm run build` 和 `node tests/browser/xiaoy-rag-stage4.mjs`。111 款数据对齐，649 份输入指纹一致，商品专项 457/457，全量单测 1468/1468，构建通过，浏览器检查 104/104。构建仍有大分块提示。

如需整轮回退，先核对后续依赖，再按从新到旧的顺序用 `git revert` 撤销本轮归档文档提交及实施提交 `0101fb6`，重跑上述验证并补记回退原因和反向提交。Git 只覆盖已跟踪文件，无法还原外部店铺状态或浏览器数据。
