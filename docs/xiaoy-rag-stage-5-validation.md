# R.111 阶段 5 交付、复跑与回退

2026-12-22 北京时间，R.111 阶段 5，R111-06、09、10、12、13，联查 R111-03、08、11。19:50:59 和 20:38:24 fetch 核对 dev HEAD、origin/dev、FETCH_HEAD 均为阶段 4 归档 `26d478c6b0a972643615bf2df3053521d7f390e6`，该提交是已确认的回退点。20:55 项目负责人明确回复“人工验收通过，上传到github上去”，阶段转为 `done / 人工验收通过`。实现提交为 `f6d8f03`，未新建 ARCH 或专项标签；阶段 6 仅列为下一 `current / 待开发授权`，本次未实施。

## 一、实施总结

主站进入「小Y智能选妆」，可无照片、无 Key 问自然语言教程，核对资料来源，或修改妆容条件重新创建方案。问答、同轮商品协同和方案消费接入本地快照。仅在本地用真实 Fastify 与构建页面验证，未部署。冻结 203→210/250，知识 198→201/202，商品 231/231，阶段五 183 题回归入包 160/161 个目标方法，负例误召 0/36，排除泄漏 0/6，超限 0/183。默认及 4 workers 均 1465/1465，构建成功，有大包提示。双端正确性 24/24、旧审计 10/18、阶段三 32/32、四 74/74、五 24/24。

[二、原问题与修复及三、检索架构图](xiaoy-rag-stage-5-retrieval-architecture.md) · [五、对照实验，六、指标，七、16 个片段案例及逐题变化，十、性能，十二、向量判断](xiaoy-rag-stage-5-evaluation.md) · [十三、人工清单](xiaoy-rag-stage-5-acceptance.md)

## 四、文件清单及影响

下列 33 个文件构成本次待审范围。目录下只包括列名文件。未新增依赖、改冻结标签、原始商品、语料、审核绑定、UI 布局或推荐权重。

|路径|文件|作用和影响|
|---|---|---|
|server/knowledge/retrieval/|新增 query.cjs|规范化、受控扩展、分题、限制|
|同上|新增 lexical.cjs|只读倒排、字段 BM25、版本及指标|
|同上|新增 rank.cjs|召回资格、手法定位、融合和重排|
|同上|新增 context.cjs|快照选择、文档去重、逐题分配、序列化|
|同上|新增 service.cjs|统一检索结果、证据映射、追踪和失败|
|同上|新增 stage5.test.js|索引、快照切换、模型、Fastify 和商品回归|
|server/knowledge/|beauty-knowledge.cjs|兼容旧导出，移除旧生产排序，渲染所选手法|
|同上|contracts.cjs|查询、候选、trace 和检索结果 Zod 契约|
|同上|knowledge-aliases.cjs|更新词表版本，取消浮粉等无条件折叠|
|同上|knowledge-query.cjs|按意图和主题拆分与排除，保留比较关系|
|同上|knowledge-topics.cjs|补动作词组和相似教程排除规则|
|同上|plan-knowledge.cjs|按真实上下文扣费，不回读不合格内容|
|server/services/|assistant-service.cjs|传递请求内选择和明确条件，处理歧义和具体教程|
|server/services/assistant/|intent-router.cjs|试色、定妆、鼻翼具体手法识别|
|同上|knowledge-answer.cjs|实际所选原句、限制、步骤顺序、调用后复核及降级|
|同上|knowledge-products.cjs|使用统一预算解析并与合格候选求交|
|同上|parameters.cjs|识别“不要推荐”后指定的品牌|
|同上|questions.cjs|泛商品品类和同一活动底妆教程中的显式更正|
|同上|tool-registry.cjs|当前选择、装配长度与实际片段清单检查|
|src/features/assistant/|profileUtils.js|共用中文金额上限解析，保留数字规格边界|
|scripts/|新增 xiaoy-rag-stage5-baseline.mjs|固定 Git 对照代码，运行时不加载|
|同上|新增 xiaoy-rag-stage5.mjs|开发网格、A～F、逐路结果与差异|
|tests/baseline/|新增 xiaoy-rag-stage5.mjs|183 道合成题和手法位置，未人工确认|
|tests/browser/|新增 xiaoy-rag-stage5.mjs|双视口主站、来源、纠正、商品和降级|
|根目录|README.md|补阶段进度、入口和复跑链接|
|docs/|xiaoy-rag-implementation-plan.md|更新阶段 5 行并追加执行情况|
|同上|frontend-architecture-migration-plan.md|注明关联结构及 ARCH 边界|
|同上|stage-delivery-test-report.md|累计交付和失败证据索引|
|同上|product-data-accuracy-audit.md|无新增核验，商品兼容性审计|
|同上|新增 xiaoy-rag-stage-5-retrieval-architecture.md|问题表、链路与版本|
|同上|新增 xiaoy-rag-stage-5-evaluation.md|对照、分母、逐项差异、性能|
|同上|新增 xiaoy-rag-stage-5-validation.md|本报告、复跑与回退|
|同上|新增 xiaoy-rag-stage-5-acceptance.md|38 项主站验收|

## 八、阶段四商品兼容

111 款、144 变体。109 可展示，108 可展示图片，103 可推荐及入方案，104 可比较，72 可用于视觉，30 可用于色号，67 有默认购买入口。固定摘要与阶段四一致。商品资格以产品审计脚本为准，冻结评测中的旧字段计数不作为资格。来源限定归档用途，图片授权仍为 pending。

前后商品专项各 231/231，分组为跨入口 111、五款复核 15、防串用 8、品类事实 14、问答 17、备案变体 3、错版禁链 11、品类与排除 14、整套预算 12、教程免推荐 6、知识关联 6、硬条件 6、复合问题 2、硬性要求 2、名称与色名 1、色号与适配 1、否定分句 2。防串用和错版禁链组观察到 0 次越界。未因此认定所有未测问法正确。冻结 F024“橘朵砍刀眉笔另一个版本规格是多少”仍未通过目标判断。

实际 API 使用站内 verificationRecords。无该映射的裸服务探针会把兰芝哑光气垫规格答成未知。重新用 Fastify 核对为 15g，完美日记睫毛膏 4.5g，橘朵精塑自动眉笔 02 灰棕只对应归档编号 2025014784，丝芙兰第四代成分和当前活动未知，历史截图为 209/169 元。教程与商品分别提供依据，得鲜遮瑕仅是预算内候选，不能从手法推断商品实际效果。

## 九、验证与复跑

在仓库根目录、已装依赖及本机 Chrome 的独立 PowerShell 会话中运行。保留完整 Git 基线对象。只在当前子进程设置环境。本机 Git 注入配置计数缺少 KEY_0，复核时临时将 GIT_CONFIG_COUNT 置 0，不修改持久 Git 配置。

```powershell
$env:GIT_CONFIG_COUNT='0'
$env:NODE_OPTIONS='--require ./scripts/xiaoy-rag-isolate.cjs'
$env:YAS_RAG_OUTPUT_DIR='.qa/xiaoy-rag-stage-5/replay-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff')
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
node --expose-gc scripts/xiaoy-rag-stage5.mjs --tune
node --expose-gc scripts/xiaoy-rag-stage5.mjs
npm test -- server/knowledge/retrieval/stage5.test.js
npm test
npm test -- --maxWorkers=4
npm run build
node tests/browser/assistant-correctness.mjs
node tests/browser/xiaoy-rag-audit.mjs
node tests/browser/xiaoy-rag-stage3.mjs
node tests/browser/xiaoy-rag-stage4.mjs
node tests/browser/xiaoy-rag-stage5.mjs
git diff --check
```

不要带冻结快照写入或商品报告生成选项。结果分目录保留。旧审计和知识专项脚本可在业务断言未全过时返回退出码 0，必须检查 JSON。浏览器 Chrome 159.0.8154.108，1440×900 与 360×900。只使用同源本机应用、合成对话与模拟 provider，不上传照片，不使用真实付费模型或外部检索。

|实际执行|最终结果|边界|
|---|---|---|
|knowledge:validate、build、audit|均退出 0，双构建一致，124 篇、660 片、104 来源，0 错、16 警告、1 信息|旧空安全字段、HTTP 来源、295 个 pending 断言、1 个未关联来源。386 断言中 91 个有限支持。商品 3108 字段、1572 证据关联，0 图校验错误|
|knowledge:benchmark|退出 0，7 次冷加载、30 次预热后构建|见性能表，非公网|
|products:validate、audit、evaluate|均退出 0，231 过、0 未过|资格与来源见上|
|xiaoy-rag-evaluate|执行 250 题、283 轮、264 个响应、19 个错误结果、15 个方案，210 过、40 未过|错误结果含预期降级。引用检查 373/373，仍有缺引用题。安全路由 11/11，硬条件 24/24，工具阻断仅 14/16|
|xiaoy-rag-stage3|201 过、1 未过|edge-20 后续问句跑偏|
|xiaoy-rag-stage5 含开发网格|183 题 × 6 路，交付 144/144 正例至少一篇、36/36 负例拒绝、3/3 纯预算无装配|b4 仅两题，d041 只有方法缺原因。不是 183 个完整回答|
|Vitest 定向、默认、4 workers|29/29，80 文件 1465/1465，80 文件 1465/1465|含证据过期、复制、异步撤回、合成摘要和工作台再生成|
|build、git diff --check|构建通过，1887 模块，差异检查通过|main 977.62 kB、three 743.28 kB 有大包提示。未发现前端构建 JS 含词法版本、sourceLocator、supportReview 等内部标记|
|正确性、旧审计、阶段三、阶段四、阶段五页面|24/24、10/18、32/32、74/74、24/24|新页面每端 12 项，包含两次改肤质生成、10 组聊天，主站 API、来源、商品、无结果、换题、更正、模拟故障。无页面脚本异常与所测横向溢出|

### 首次失败和处理历史

结果根为 `.qa/xiaoy-rag-stage-5/`，仅本地留存，脚本产生的结果文件按轮次隔离。测试终端输出摘录在此，不把 QA 文件作为版本回退点。

1. before 修改前实跑冻结 203/250、知识 198/202 和商品 231/231。first 定向 `npm test -- --maxWorkers=4 server/knowledge server/services/assistant/ai-r03.test.js` 首次 6 失败，男士眉形与卫生排序、散粉扩展挤掉油皮。限制扩展及重排，冻结 204/250，知识仍 198/202。
2. second 全量 1431/1436，研究材料不足、天气误拆、详细步骤误删，复跑仍 5 项。修正补充阈值、天气条件和 detailed 传递。third 1436/1436、知识 201/202。experiment 独立结果和首次错误单列于评测报告。
3. sweep 收紧选择对象后 1435/1436，旧跨模块男生教程读不到来源。对完全一致的整篇只允许重新解析到当前仓库，未授权副本仍不能当工具或模型选择。定向 `npm test -- server/knowledge/mens-makeup.test.js` 21/21。品牌排除拆句丢失曾出橘朵，现选 catalog-052。裸服务缺映射的偏差见上。
4. preview 新页面 20/22，双端切换实际均为正确底妆步骤，截图正文写“底妆”而新断言要求“粉底”。改查原句的保湿与分区步骤并继续检查无眉主题、无眉来源。final 22/22。旧审计 sweep 8/18，修复试色分流后 10/18。
5. final 收紧标题准入后全量 1458/1465，薄涂、卡粉、天气续接和入门第一步丢方法。恢复单方法受控长词映射，`npm test -- --maxWorkers=4 server/knowledge server/services/assistant/assistant.test.js server/services/assistant/skin-guidance.test.js server/services/assistant/ai-r03.test.js` 451/452。补整体入门步骤词组，verified 两次全量均 1465/1465。
6. 附件人工 25 探针第一轮无 Key 不可用，补干皮上妆后第二轮却触发推荐。限定同一活动底妆教程的明确自述纠正，重新检索并拒绝购物。补两端和 API 验证，连同三色、配色、分区复核一起在 delivery 全量重跑，结果见表。serial 串行复跑冻结 210/250、知识 201/202。原始失败均保留。

## 十一、剩余问题和阶段边界

- 阶段 5 仍有预算不足、规则定位流程首步带来的粗粒度、未标注的补充片段噪声、重复查询开销和合成标签待审。多题按顺序尝试不保证最优组合。卡粉与浮粉判别、斑驳成因缺直接依据，需要后续补有来源的内容。短句、跨领域双关及长尾错别字没有全面覆盖。
- 阶段 6 仍有 edge-20「眼线怎么画 → 再讲详细一点」进入 off_topic，P019 换朋友后保留干皮，W014 股票触发模拟搜索，W015 明确拒绝天气仍触发模拟天气和模型。阶段 10 还需处理 W012 召回公告未先检索。未发生真实外部业务调用，这些旧路由风险仍阻碍公开开放。
- 旧页面每端 P019、W014、W015 和 partial 各一项未过，共 8 项。partial 期待口红缺失，实际已覆盖两题及三个来源。历史用例未改。阶段 7 仍需处理 K022 缺出处、逐句证据支持和回答范围。阶段 8 需复核推荐一款却列多款、局部调整和个性化。没有新增记忆、视觉模型、语料、商品数据、真实供应商联测或向量服务。
- README、专项计划、关联迁移记录及两份累计报告已同步。未改变产品目标、项目门禁和架构路线，无须修改 AGENTS.md 或 FINAL-PROMPT.md。未更新演示视频和赛事对外材料。负责人已确认阶段 5 整体验收；未提供逐项设备、真实 provider 或独立语义复审明细，相关限制保持。

## 十四、Git 与数据提交规范

归档前基线为阶段 4 提交 `26d478c6b0a972643615bf2df3053521d7f390e6`；19:50:59、20:38:24 及 20:52:09 的 fetch 核对均确认当时 dev HEAD、origin/dev、FETCH_HEAD 和实际远端一致。20:55 人工验收及上传授权后，24 个实现与测试文件形成提交 `f6d8f03`，九份文档单独归档，形成两笔可独立审查和反向提交的边界。本专项不创建标签，阶段 6 未实施。

- 初始工作树干净，交付为 19 个已跟踪修改、14 个新增文件。核对既有 arch-stage-14 本地与远端解引用均为 `f65780588b96de71c8ff79c81c2a9c333fa266f5`，与本专项无归档关系。只读检查使用 git fetch origin dev、git status、git diff、git rev-parse、git ls-remote。未切换分支或用 stash 暂存备份。
- 人工验收前保留现场。需对照旧版时从干净副本读取上述已归档提交，或使用脚本 A。未提交现场没有独立 SHA，不运行清理命令。人工确认并授权归档后先重新 fetch，核对远端、暂存区与白名单，远端有变化先报告并保全。建议先同一可构建提交放入检索、消费者和配套测试，再单独归档文档。提交格式示例 `【问题】[R.111][R111-10][R111-13] 口语查询漏召且五官手法混入无关片段 【修改】接入分题词法检索、受控片段装配和消费回归`。实际回执补 SHA 和远端核对结果，不伪造标签。
- 按上表逐路径审核，不提交 .qa、dist、日志、快照输出、缓存、截图、原表原图、密钥、真实用户数据或内部采集文件。测试数据必须合成，保留 manual=pending、问题号、目标定位、版本和首次失败。商品核验与检索成绩分离。
- 已归档后如需回退，先确认依赖，从新到旧对必要实现提交执行 `git revert --no-commit <实际SHA>`，审查后用规定的中文格式记录反向提交，保留并追加两份台账。记录原因、原与反向 SHA、影响面，再跑同一组命令并复核远端。不强推、不移动标签、不覆盖本地用户资料。Git 无法还原浏览器数据、环境或第三方状态。

## 十五、人工验收归档

负责人原话为“人工验收通过，上传到github上去”。该确认授权 `dev` 的正常提交和推送，不授权阶段 6 开发、发布、标签或分支删除。实现提交 `f6d8f03` 包含 24 个实现与测试文件；文档归档提交及推送后的远端 SHA 由最终回执记录。回退时优先对文档提交和实现提交按依赖从新到旧执行 `git revert`，不得使用 reset、强推或移动既有标签。
