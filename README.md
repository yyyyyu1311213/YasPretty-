# YasPretty 小Y

## R.111 阶段 11 · 全链路评测、性能优化与上线验收

2026-12-25 北京时间，负责人确认阶段十一 **done / 人工验收通过**，授权归档至 GitHub 的 `dev`。实现提交 `b8f359d`，回退基线 `75fc93e`。R.111 专项无新的 `current` 阶段。公网结论 **NO-GO**，未发布。下方各阶段说明为各自时点的历史记录。

- 首页进入「小Y智能选妆」，不上传照片、不启用逐项记忆、不配置智谱也可创建七步本地方案，查商品依据、锁定步骤、改预算和唇色。无法确认的问题可能澄清、部分回答或明确不可用。天气为可选外部查询，无 Key 不表示彻底离线。
- 默认先显示二维化妆桌，主动进入 3D。小Y按需加载。默认生产构建不下载或分发视觉权重和 WASM，PRNet 保持关闭。隐私、删除及第三方服务说明在页脚。可选资源、许可、人工表和授权缺口见[第三方核查](docs/xiaoy-rag-stage-11-security-privacy.md)。
- 同一 Fastify 服务提供 API 和构建产物。Node 24.18.0 本机两轮 1598/1598，三种桌面内核双视口核心流程通过。冻结 246/250，最终专项 116/117，R20 无 Key 失败。四个旧知识标签、b4、19 轮差异及旧页面 16/18 保留。尚未联测真实供应商、手机或公网。图片权利、来源与费用控制未满足公开要求。
- [验收结论](docs/xiaoy-rag-stage-11-acceptance.md) · [22 项人工清单](docs/xiaoy-rag-stage-11-acceptance-matrix.md) · [安装与回退](docs/xiaoy-rag-stage-11-deployment-runbook.md) · [验证命令](docs/xiaoy-rag-stage-11-validation.md) · [性能](docs/xiaoy-rag-stage-11-performance.md) · [逐题结果](docs/xiaoy-rag-stage-11-evaluation.md)

## 历史记录 · R.111 阶段 10 联网检索与知识更新机制

2026-12-24 北京时间，负责人确认 R.111 阶段 10（S10-01～18）**done / 人工验收通过**，并授权将验收范围上传 GitHub。实现提交 `8c3505942ffbffb14970b59e35c6871ba74f11c7`，回退基线 `f06e4b729fa7539e5c980ba29f3ede68e23bac7f`。阶段 11 为唯一专项 `current / 待开发授权`，尚未实施。本次不创建 ARCH 阶段或标签，不发布真实知识。

主站「小Y智能选妆」可询问“现在有哪些化妆品召回公告？”，展开来源查看发布方身份、发布时间、原获取时间、摘要和检索范围。无 Key、失败、空结果和冲突均保留未知，不把历史商品参考价写成现价。天气与搜索经统一 externalProvider 执行。临时网页回答不带入后续模型历史，独立外部问题不附记忆、反馈或视觉。本人站内规则请求和逐项 30 天记忆边界保持。

维护入口为本地 `node scripts/knowledge-update.mjs`。候选、准确版本审核、完整构建、原子发布、复查、永久撤回与回退使用独立目录，默认 dry-run。本次只在隔离夹具演练，没有扩商品或正式知识，没有新增依赖。未经审核候选不参与运行索引。

全量测试两轮及四 worker 各 1591/1591，专项 160/160，构建通过并保留大包警告。完整浏览器结果、历史失败、调用与资源统计见下列报告。模拟测试不代表真实供应商、真实来源语义、公网、真机或跨浏览器通过。目标 web-search-pro 的真实参数契约仍待阶段十一确认，当前默认 search_std 保留。

[实际链路与问题追踪](docs/xiaoy-rag-stage-10-external-research.md) · [来源与隐私策略](docs/xiaoy-rag-stage-10-source-policy.md) · [知识更新 CLI](docs/xiaoy-rag-stage-10-knowledge-update.md) · [评测](docs/xiaoy-rag-stage-10-evaluation.md) · [验证、文件与回退](docs/xiaoy-rag-stage-10-validation.md) · [人工验收](docs/xiaoy-rag-stage-10-acceptance.md)

### 阶段九归档记录——视觉结果、用户反馈与个性化记忆（保留历史）

2026-12-24 北京时间，负责人确认 R.111 阶段 9（S9-01～07）人工验收通过并授权上传 GitHub。阶段九为 **done / 人工验收通过**，实现提交 `8d3811d594e3d39095802530d30823f307a1c983`，回退基线 `42f7751b0deab709eb167ae6ddd1d6b4b5ab673d`。阶段 10 是唯一专项 `current / 待开发授权`，尚未实施。 见[阶段九验证报告](docs/xiaoy-rag-stage-9-validation.md)。

主站「小Y智能选妆」可无照片创建方案。打开「本机记忆与反馈」，逐项确认偏好，随时查看、替换、删除或撤回。商品卡与方案支持明确反馈，合计最多 20 条。记忆逐项 30 天到期，浏览器关闭期间下次打开小Y再清理。商品反馈仅供合格同分候选排序，方案反馈仅作本机记录。

本人选妆用到的偏好会发送到本站规则服务，匿名方案快照沿用每版本 30 分钟有效期。撤回无法追回已发送请求。普通对话与自述画像沿用原本机存储，使用记忆或视觉摘要的问答和相关任务进度仅留当前会话。共享设备请先撤回记忆，再点「重新开始」清除对话。照片、关键点和视觉摘要不进入记忆。

[隐私与数据流](docs/xiaoy-rag-stage-9-privacy.md) · [问题、文件、验证与回退](docs/xiaoy-rag-stage-9-validation.md) · [人工验收清单](docs/xiaoy-rag-stage-9-acceptance.md)

### 阶段八归档时记录（保留历史）

2026-12-23 17:54（北京时间），项目负责人确认 R.111 阶段 8 人工核验完毕并授权上传 GitHub。阶段 8 现为 **done / 人工验收通过**；阶段 9“视觉结果、用户反馈与个性化记忆”仅登记为下一唯一 **current / 待开发授权**，本次不实施。已验收范围的实现提交为 `1cc40548b9fbcc49fb3c5a762b61430ef89ca912`，将在 `dev` 正常推送；不创建专项标签、不发布、不删除分支、不强推。归档提交与实际远端 SHA 以推送后的回执为准；回退基线仍为 `73b873e53ffff75d25753420ab2cf4e95bdbcaad`。

### 阶段八验收前记录（保留历史）

2026-12-23 北京时间，R.111 阶段 8 个性化推荐与妆容规划升级，**current / 待人工验收**。R111-08、09、10、13、14，S8-01～07。负责人已确认阶段 0～7 人工验收通过。阶段七实现和本轮回退基线 `73b873e53ffff75d25753420ab2cf4e95bdbcaad`。15:54、16:24:30、16:43:37、17:33:28 核对 dev、HEAD 和 origin/dev 一致。阶段八仅本地未暂存工作树，未提交、推送、打标签、发布或删除分支，没有本阶段 SHA。本专项不创建 ARCH 阶段，未启动阶段九。

主站「小Y智能选妆」的手动肤质、妆效、场景和预算与当前聊天任务同步。排除品牌后创建方案也会沿用排除项。表单默认值不会自动记作个人偏好。可按数量选品、设置底妆、单品与整套上限、无照片创建方案、切换备选、锁定步骤和调整唇色。工作台与聊天共享匿名当前版本。调整接口 `POST /api/makeup-plans/:id/adjust` 使用 30 分钟限时进程缓存，刷新或服务重启后可能需要重新创建。

阶段八合成专项 146/146，画像联动定向 280/280，桌面和 360px 新浏览器 76/76。商品 457/457，阶段七 156/156，冻结 244/250，阶段三 202/202，阶段五多目标 13/14，阶段六原始 441/460 轮、104/122 组。默认和四 workers 全量各 1536/1539，三条旧数量断言与本次一款要求直接冲突，未修改旧断言。构建通过，有大包提示。旧页面审计 16/18。无真实模型、外部业务、用户照片、付费调用或新增数据核验。

[推荐与预算](docs/xiaoy-rag-stage-8-recommendation-architecture.md) · [调整与会话](docs/xiaoy-rag-stage-8-plan-adjustment.md) · [评测及对照](docs/xiaoy-rag-stage-8-evaluation.md) · [验证与回退](docs/xiaoy-rag-stage-8-validation.md) · [20 项人工验收](docs/xiaoy-rag-stage-8-acceptance.md)

### 阶段七验收前记录（保留历史）

**2026-12-23 北京时间，R.111 阶段 7 基于证据的回答生成与校验，current / 待人工验收。** 当前 dev 工作树基于阶段六归档 `3239309`，尚未提交或推送。进入「小Y智能选妆」，问“化妆品功效宣称能当疗效吗”或“眼线怎么画”，展开「查看回答依据和限制」。可区分原句、片段、编辑建议、商品历史记录与未确认项。创建无照片方案后可逐步查看手法参考，候选依据单列。保留人工表原链接特例，短链不证明实时商品事实。未新增数据核验，未修改推荐评分。

隔离模拟验证。阶段七 156/156（关系 91、具名场景 65），新增 Vitest 22/22，npm test 与 npm test -- --maxWorkers=4 各 1518/1518，npm run build 通过并保留大包提示。冻结 243→244/250，知识 202/202，商品 457/457，阶段五 b4 仍缺一目标，阶段六原始 441/460 轮、104/122 组，兼容 460/460 轮。浏览器双视口正确性 24/24、旧审计 16/18、阶段三至七依次 32/32、104/104、24/24、30/30、22/22。旧审计仍要求口红缺口，现有知识已覆盖。冻结六题和原多轮差异保留，独立人工语义审查、真实供应商、真机及公网未验证。

[回答链路](docs/xiaoy-rag-stage-7-grounded-answer-architecture.md) · [25项指标与十题对照](docs/xiaoy-rag-stage-7-evaluation.md) · [文件、命令、失败与回退](docs/xiaoy-rag-stage-7-validation.md) · [40项人工验收](docs/xiaoy-rag-stage-7-acceptance.md)

## 历史阶段记录

以下按记录当时的状态保留。

**2026-12-23 北京时间，R.111 阶段 6 意图识别与多轮上下文优化，done / 人工验收通过。** 项目负责人已确认“人工验收完毕，上传到github上去”，实现提交为 `68f748167f031a89876776bd68cd2e9487e11a02`。阶段 6 以 `61a404cf3b49387f6f49b1c6700a8b6aa24fbf32` 为回退基线归档到 `dev`，不创建专项标签。进入「小Y智能选妆」，可以问“眼线怎么画”再问“再讲详细一点”，或在推荐后问“第二款的规格是什么”“对比前两款”。可暂停恢复、切换朋友任务、纠正条件和拒绝联网。聊天尚不能直接完成方案局部修改。阶段 7 仅登记为下一唯一 `current / 待开发授权`，尚未实施。

冻结 210→243/250，无新增回退，知识 201→202/202，商品 457/457，阶段五正例144/144、负例36/36、纯预算3/3，多目标仍13/14。新增122组合成460轮，原断言441/460、完整104/122组，19轮标签差异保留，未经独立人工复核。定向319/319，默认及4 workers全量均1496/1496，构建成功并保留大包警告。桌面与360px正确性24/24、旧审计16/18、阶段三32/32、四104/104、五24/24、六30/30。U005/U006及冻结其他5题、旧partial和b4仍留档。

[架构与问题追踪](docs/xiaoy-rag-stage-6-dialogue-architecture.md) · [TaskState](docs/xiaoy-rag-stage-6-task-state.md) · [35项指标和逐题差异](docs/xiaoy-rag-stage-6-evaluation.md) · [文件、命令、首次失败与回退](docs/xiaoy-rag-stage-6-validation.md) · [21组人工验收](docs/xiaoy-rag-stage-6-acceptance.md)。下列较早日期条目保留当时事实，阶段六当前进度以上述记录为准。

**2026-12-22 · YAS-2026-0082 商品资料与推荐修正，已通过人工验收。**  111 款商品均可浏览、比较和参与推荐及妆容方案，全部配有封面、人工表规格和购买入口。37 号薇诺娜水光裸肌素颜霜为 30g，参考价 89 元。72 号橘朵钢管睫毛膏为 3g，参考价 49.8 元，保留历史备案提示。43 号宝玑米素颜霜可用于面部轻妆。可问小Y“油皮，89元以内推荐薇诺娜素颜霜”或“推荐50元以内的橘朵睫毛膏”。完整档案中的“购买渠道”可打开对应地址。

购买入口仅采用项目负责人确认的本批人工表地址，含 35 条淘宝分享地址，保留商品页所选规格并去除无关追踪参数。10 号采用表内点击目标。请按实际页面核对在售版本和价格。图片保留来源、版权及删除说明，29、35 号缺原始网页，图片再利用授权仍未取得。实施提交 `0101fb6`，回退基线 `712bed3`。以下旧记录保留当时统计。[复跑与验收](docs/xiaoy-rag-stage-4-validation.md#accepted-0082) · [逐商品审计](docs/xiaoy-rag-stage-4-product-audit.md)

**2026-12-22 小Y RAG 专项阶段 5（R.111）done / 人工验收通过。** 项目负责人明确回复“人工验收通过，上传到github上去”，实现提交为 `f6d8f03`；阶段 4 回退基线为 `26d478c`。本阶段新增 `server/knowledge/retrieval/`，在同一受控资料上按中文词项和具体手法检索，按子问题分配原有预算。进入「小Y智能选妆」问“鼻子旁边卡粉怎么办”或“黑眼圈怎么遮，遮完之后怎么定妆”，也可在工作台修改肤质再创建方案。教程可离线使用，资料不全会提示缺口。无可靠匹配且无模型时可能暂不可用。未改商品事实、来源和推荐评分。阶段 6 是下一唯一 `current / 待开发授权`，本次未实施。

在有完整基线历史的开发仓库运行 `node --expose-gc scripts/xiaoy-rag-stage5.mjs`，按[隔离复跑说明](docs/xiaoy-rag-stage-5-validation.md)指定新输出目录。[架构与问题表](docs/xiaoy-rag-stage-5-retrieval-architecture.md)、[指标及逐题差异](docs/xiaoy-rag-stage-5-evaluation.md)、[文件、命令、首轮失败及回退](docs/xiaoy-rag-stage-5-validation.md)、[人工验收](docs/xiaoy-rag-stage-5-acceptance.md)。专项为合成评测，旧多轮与联网路由仍存在失败。以下历史条目按记录当时状态保留。

**2026-12-22 小Y RAG 专项阶段 4（R.111）已人工验收通过。** 本轮以 `3394a80` 为开发回退基线，并在归档前整合远端视觉妆容提交 `c65dd3c`。111 款已清洗，109 款可展示，103 款可推荐，67 个默认购买入口。主站在产品详情展开“备案与资料范围”，或问小Y“橘朵精塑自动眉笔02号备案编号”。归档摘要只对应所列样本。未新核实在售版本、成交价或图片明确再利用授权。应用无需原始采集文件。可运行 `npm run products:validate`、`npm run products:audit` 和 `npm run products:evaluate`。详见[架构](docs/xiaoy-rag-stage-4-product-architecture.md)、[清洗](docs/xiaoy-rag-stage-4-data-cleaning.md)、[逐件台账](docs/xiaoy-rag-stage-4-product-audit.md)、[接入示例](docs/xiaoy-rag-stage-4-integration.md)、[验证与回退](docs/xiaoy-rag-stage-4-validation.md)。以下日期条目按当时状态留档。

**2026-12-21 小Y RAG 专项阶段 3（R.111）已人工验收并归档至 `dev` 的 `72372ee`。** 项目负责人明确授权将本阶段上传到 GitHub，推送后已核对本地与 `origin/dev` 一致。主站进入“小Y智能选妆”可试“眼线怎么画”“补妆怎么做”“假睫毛怎么卸”。无 Key 时可读本地教程。工作台干皮定妆可读分区建议。现有 124 篇知识、660 个片段、104 个来源。386 条断言中 91 条完成限定范围的原文对照，295 条待核。商业教学占比较高，页面显示来源不能证明每句话。未改商品事实、图片、推荐权重或隐私流程。阶段 4～11 未实施。

新增正文在 `server/knowledge/entries/`，来源及审核绑定在 `server/knowledge/references/`，由 `catalog.cjs` 并入同一索引。详见[目录](docs/xiaoy-rag-stage-3-knowledge.md)、[来源](docs/xiaoy-rag-stage-3-sources.md)、[证据](docs/xiaoy-rag-stage-3-evidence.md)和[测试与页面验收](docs/xiaoy-rag-stage-3-validation.md)。部分问题会先询问肤质，主体切换及天气否定仍有已知风险。

**阶段 2 的历史验收记录。** 2026-12-21 以 dev 上的 `91eb551` 为基线，已通过人工验收并归档至 `a126719`。小Y问答和妆容工作台从同一只读内存索引取知识与有效来源，商品事实按版本和 SKU 关联证据。当时 35 篇知识拆出 215 个片段，73 条文档来源登记均未提升为逐句支持。对“其他 SKU”未给编号的已测问法不再返回默认链接。商品公开状态、空持妆时长展示、误用工具和主体隔离仍需处理。

在仓库根目录用 `npm run knowledge:validate` 查完整性，`npm run knowledge:build` 双构建比对，`npm run knowledge:audit` 查逐篇映射，`npm run knowledge:benchmark` 测本机开销。都不写回资料。改受控文件后须重启各服务进程。详见[专项进度](docs/xiaoy-rag-implementation-plan.md)、[架构](docs/xiaoy-rag-stage-2-architecture.md)、[迁移与回退](docs/xiaoy-rag-stage-2-migration.md)、[隔离复跑与人工验收](docs/xiaoy-rag-stage-2-validation.md)。

**阶段 1 验收时的历史基线如下。**

**2026-12-21 小Y RAG 专项阶段 1（R.111），done / 人工验收通过。** 项目负责人已明确完成人工验收并授权归档到 `dev`；当时尚未启动阶段 2。已验收的 YAS-2026-0078 对应阶段 0 基线 5fd8854。本次只做审计与合成评测，未改生产。250 个单元含 30 组多轮，共 283 次聊天尝试，187 个单元符合全部适用断言。合成标签仍未经过独立人工标注，负责人验收不改写其来源属性。当前存在无关问题误触发工具、主体切换条件残留、未指明其他 SKU 时显示默认链接、试色误分流和候选依据显示空时长等问题。聊天调整会引导去工作台修改条件后重新生成，未提供独立局部修改接口。详见[专项计划](docs/xiaoy-rag-implementation-plan.md)、[调用链](docs/xiaoy-rag-stage-1-audit.md)和[复跑与问题清单](docs/xiaoy-rag-evaluation-guide.md)。

YasPretty 是一个面向普通消费者的个性化美妆决策项目，当前处于正式上线与学习迭代模式。项目目标是形成多源信息驱动、结构化约束、可解释和可纠正的美妆决策流程。

> 当前开发分支为 `dev`。2026-11-20 产品迁入以 `5a4bf472257de759edb6f5ec33c8f16563e7bb11` 为基底，新增资料取自 `95b5f0e4ce68a0a24ba146ef943dd655271d7b32`：产品库共 111 款、14 类，妆台与首页精选维持 dev 的 8 类布局。负责人已完成人工验收并明确授权提交、正常推送 dev；提交与远端核对结果见本次交付回执，不新建阶段标签。原 master 提交及历史阶段标签保留。照片分析、产品体验评价的独立实测和图片明确授权尚未完成。

## 当前真实能力

**2026-12-18 上传授权（YAS-2026-0078）。** 负责人在人工核验通过后明确要求提交上传。本次按已验收范围提交并正常推送 `dev`，提交 SHA 和远端核对结果以实际 Git 记录及交付回执为准，不创建标签。以下人工核验回执与待验收描述保留为当时状态。

**2026-12-18 人工核验回执（YAS-2026-0078）。** 负责人在本会话回复“人工核验通过”，本次正确性专项及 M15～M17 续修的交付记录已同步。以下相应日期条目的待验收描述保留为当时的历史状态。本次修改仍在本地，未暂存、提交、推送或打标签。未提供逐项测试和设备细节，真实 provider、在线商品核验及实体手机等限制保持不变。详见[专项报告](docs/agent-correctness-repair.md)。

- **2026-12-18 YAS-2026-0078 续修，待人工验收。** 小Y合并同一商品的价格和购买链接问题，品牌有多款时先澄清，按序号选择后继续原问。只问购买入口时读取已有受控记录，缺少合规链接保持待核验，不用官网商品页替代。自然眉教程识别“不需要推荐商品”，保留知识来源并省略商品卡。人工 M15～M17 原失败记录、复测步骤及限制见[正确性专项报告](docs/agent-correctness-repair.md)。未提交或推送。
- **2026-12-17 智能体正确性修复专项，当前工作树待人工验收，未提交或推送。** 整套预算按主选商品去重后的历史参考价合计约束，聊天和工作台共用校验，预算或资料不足保留七步并说明缺口。共享规则检查步骤唯一性、品类、主备选、候选授权和总预算，保留既有可选轻修容，眉眼映射支持真实“眉妆”类别。模型按步骤分配最多 12 件候选，首次输出和一次修复使用同一快照，失败返回同等校验的本地方案。具体商品事实与研究来源需匹配受控淘宝/天猫官方旗舰店记录，品牌官网商品页等不能替代，通用教程和非商品权威资料仍可使用。源码 1,262 项、串行全量 2,088 项（含旧快照 826 项）、构建及桌面/360px 16 项合成 provider 页面通过。真实模型、真实商品在线核验、真机和公网未执行，图片授权与既有来源风险不变。详见[专项报告与人工入口](docs/agent-correctness-repair.md)。无新 ARCH current 或标签，不扩建 RAG，不新增商品或知识。
- **2026-11-29 小Y优化第五阶段：自动整体验证及统一人工验收通过（done），已在 dev 归档并核对实际远端。** 第五阶段修改前 `dev/HEAD/origin/dev` 为 `7a2a6690c2d2e5fa1c2f9ecfc0e273e252e7b4b4`，已包含第四阶段验收归档。连续修改条件、商品插问指代、教程续接/结束、明确切换恢复、帮助他人在线/离线主体隔离已补齐实际链路。缺肤质选品按负责人确认先问一项、最多5轮，跳过立即继续。原执行计划、预算、结果检查和Trace保留；加载期间可重新开始，旧请求不能恢复被清除的内容。当前源码986项、字面npm test 1812项（含旧快照826）、构建及桌面/360px共178项模拟provider页面通过。真实GLM/联网质量、实体手机仍未新增验证，不称总体准确率或生产就绪。见[第五阶段交付](docs/xiaoy-agent-final-phase-5.md)、[40组前后对照](docs/xiaoy-agent-final-comparison.md)、[14项人工清单](docs/xiaoy-agent-final-acceptance.md)。ARCH-14仍done，无新ARCH current或标签。
- 第四阶段计划在工具调用前约束实际步骤，共享截止和物理调用预算；保留知识无匹配/预算不足/失败区别。成功、澄清、部分与错误回复可展开“排查编号”并复制，刷新随原匿名消息保存；完整Trace仅在现有服务端脱敏日志。规则无法证明全部自由文本事实正确；[当前执行架构及历史报告](docs/xiaoy-agent-execution-phase-4.md)。

2026-11-29 11:10（北京时间）负责人确认第四阶段人工验收通过并授权在 `dev` 提交、推送 GitHub；第五阶段开始实查该归档为上述7a2a6690完整SHA。该确认不升级真实模型、联网/天气、公网、真机、跨浏览器或自由文本事实质量验证。第五阶段负责人已明确确认“人工验收完毕，提交到github上去”，本轮按已验收范围执行提交和正常推送，实现提交77cc281e07707f3215a10ad4bd4efb4f07e7f664已推送；2026-11-29 12:38:02（北京时间）重新fetch/ls-remote核对一致，见[第六工作段归档与回退记录](docs/xiaoy-agent-archive-phase-6.md)；无新的优化 current，不开启后续阶段。以下带日期条目保留历史快照，当前小Y优化状态以上述交付为准。
- React + Vite 单页主站。
- 首页使用项目原创本地 Hero、字标与一次性品牌开幕。`dev` 待核验版本在原妆台位置提供 3D 美妆店：点击店内妆台进入八品类近景，返回可复原店铺；WebGL 不可用或店铺初始化失败时回退到 2D 品类桌。手机端在店景内支持单指竖向滑动推进页面过渡，横向拖动和双指缩放继续用于场景操作。品牌开幕期间预加载场景，已移除雨、积水反射和 Bloom 后处理；静止场景降低绘制频率，离开视口暂停绘制。品牌开幕支持跳过和减少动效偏好，实际设备流畅度仍待负责人核验。
- 111 条彩妆资料：原 35 款加 `catalog-036`～`catalog-111` 的 76 款；产品库支持 14 类筛选，新增素颜霜、隔离、有色面霜、眉妆、眼线和修容。
- 111 张按稳定产品 ID 留存的 WebP 封面均允许前端展示，保留图片来源、内部授权状态、统一版权说明和联系删除入口；展示确认不等于取得明确再利用授权。
- 109 个可深链接访问的产品档案。29 已更正为 FANBEAUTY，与 35 继续因商品公开资格限制不进入目录，但其封面文件可展示。37 保留素颜霜原图，停用错版销售资料。41 采用第四代 50g 单瓶参数并显示资料图，图片与版本差异在内部审计留痕。80 单色腮红、81 好脸色多用膏分开收录。原始网页及人工核验档案继续保留，内部路径不作为公开链接。
- 搜索、肤质/妆效/遮瑕力/价格等筛选、排序和产品详情。
- 浏览器本地收藏及“想买 / 正在用 / 会回购”状态。
- 集成在主站中的小Y页面。
- 小Y先识别用户的实际目标：只说性别等身份信息时会询问具体需求，不据此推断或推荐商品。粉底、底妆和气垫按肤质筛选；素颜霜仍可采集肤质，但采集结果用于个性化使用提示，不作为排除条件，商品按预算等条件筛选。明确跳过时按已知条件有限推荐并说明限制。联网搜索、知识库、模型和本地结果统一以普通文本显示，并保留可见来源及产品卡片；格式符号不会直接出现在回复中。模糊入门需求才按需选择“自然修饰 / 日常彩妆 / 按需求搭配、不区分性别”，一次补问一个重点；普通引导最多三轮，肤质观察最多五轮，支持多种自然表达、跳过、直接回答和话题切换，不询问或保存性别。[可复用提示词](docs/prompts/xiaoy-guided-intake.md)。以下带日期条目保留各次交付的历史事实，旧版固定路线流程不代表当前行为。
- 2026-11-26 路线续接修复（YAS-2026-0064）已通过自动验证及负责人本轮人工验收，提交与远端核对见末尾收尾记录：三种路线承接原问题，模糊入门需求继续选择目标及每日用时，最多三轮后给出受控知识支持的实质建议；已知粉底、眉毛或面试目标不重问目标/场景。还没想好默认简单日常，直接回答退出引导，条件修正保留其余条件。失败保留原选择并可重试，提交中和旧按钮禁用；五轮肤质观察及男妆知识保留。此入门建议不依赖模型 Key；完整眼线、眼影分区和唇形描画教程仍有资料缺口，页面明确说明。
- 同日建议后续修：底妆建议后的“然后呢/接下来/继续”按当前进度继续眉毛、可选唇颊或眼部重点及收尾，已讲完不循环；保留原用时和条件修正。刷新、失败重试及紧邻旧版失败回复可承接，切换话题不回捞旧教程。进度沿用匿名本地消息保存，重置时清除，不写入长期画像。路线续修当时760/760测试、114/114页面场景及构建通过；连同天气/联网续修最终791/791，负责人本轮已确认人工审核完毕。
- 底妆用户不懂肤质术语时，可用“不知道自己啥肤质”“没注意过”等短句接续原需求。本次续修先问日常出油位置，必要时再问两颊干燥；不清楚时改用油亮、触感和多数日子的感受帮助回想，必要时确认整体规律，含已有路线最多五轮。信息足够就给出暂时倾向；“不知道”不再自动等同跳过，主动跳过/直接推荐仍立即继续原任务。完整描述不复问，偏油/混合/偏干倾向仅映射现有标签用于本次候选筛选；较平衡、矛盾、偶发起皮或跳过不套用保存的干油条件，敏感倾向单独处理。保留品类、预算、妆效、排除品牌和场景；纯知识观察不自动推荐商品，明显不适时暂停上妆和选品。本次观察不改长期画像，依据与局限可展开查看。2026-11-26 此前肤质续修关联 YAS-2026-0064，已包含在 dev/origin/dev 的 6ccbe31，人工体验验收仍待确认；此前 ARCH-14 的验收和归档保留，不代表本次续修已验收。
- ARCH-14 已归档眉毛与修容研究知识。2026-11-26 扩展新增 10 条男生自然妆、底妆、眉毛、轻修容、肤质差异、剃须、卫生及五官研究知识，教程与研究分别标明来源和边界；明确的男生自然方案可增加第 8 步可选轻修容。商品事实仍读取站内产品库，此前扩展已包含在 dev/origin/dev 的 6ccbe31，人工体验验收仍待确认；[资料来源与运行入口](docs/mens-makeup-knowledge.md)。
- 小Y聊天在线统一请求 `/api/assistant`，由服务端 `intentRouter` 区分推荐、比较、产品事实、教程/知识、完整方案、天气、美妆相关外部问题、敏感内容和无关问题。与美妆无关的问题进入 `off_topic`，不联网、不调用模型；肤质判断、护肤成分区别和天气等相关问题继续按原意图处理。天气可以作为完整妆容或底妆推荐的场景上下文，天气查询失败时明确说明并按已知肤质与场景继续给建议，不编造气象数据。普通美妆知识无相关条目时进入 `external_question`，由模型结合当前问题和最近八条对话自然回应；缺少必要信息时针对性追问，模型不可用时明确报错。商品定位独立于推荐筛选，近期指代有歧义时要求补充名称/版本；只有明确自述才更新画像。聊天中的完整方案复用既有服务，显式妆容工作台仍调用 `/api/makeup-plans`。天气通过统一 externalProvider 使用既有 Open-Meteo，weather-provider.cjs 仅兼容导出，不新增天气入口或改写其数字。AI-R01 已人工验收并归档到 dev；AI-R02 的本地产品事实读取、字段来源和缺口展示已人工验收并归档；AI-R03 的知识/复合回答仍保持其独立历史记录中的待人工验收状态。本地未提交的本次小Y回答体验与意图边界优化仍待负责人统一人工验收，不代表已经推送或归档。
- Fastify API 网关：服务端密钥、Zod schema、64 KiB 请求限制、超时、有限重试、每 IP 限流、单进程每日额度、安全头和脱敏日志。
- `dev` 待核验版本将页面嵌入限制收敛为仅允许同源 iframe，以加载本地构建的美妆店场景；外站仍不能嵌入。
- AI-R02 已归档到 dev。AI-R03 的回答呈现与知识/复合处理提交 `a45fbaa290b9c15419acaa7a11823c6250d2a52a` 已包含在当前 `origin/dev` 历史中；独立人工验收仍以该轮的明确记录为准。“我用粉底总起皮，怎么办？”相关拆分问题及后续修正记录保留。自动验证使用合成provider和隔离存储，不代表真实GLM、实时搜索质量或实体手机已验收。
- 小Y产品回答直接说明所问事实和缺失信息；商品卡可查看产品资料，产品依据按需展开，正文不展示内部归档行号或逐条“已有核验记录”。负责人于2026-11-21确认产品库收录的都是正装规格；该规则不证明具体店铺套装是否附替换芯或赠品，也不改变商品核验、价格或授权状态。
- Windows 启动脚本和可通过的 Vite 生产构建。
- 面部分析入口现由 MediaPipe Face Landmarker + Face Geometry（浏览器本地）与 PRNet（YasPretty 服务端）直接承接，旧 3DDFA_V2 / DECA 不再作为可选引擎或服务端 fallback。照片同意、取消/删除、限流、不落日志及不持久保存边界继续有效；现有 3D 展示、68 点妆容规则和用户纠正交互保留。MediaPipe 不提供旧模型的三庭估算；MediaPipe 关键点按 dlib-68 语义映射供既有规则使用。手法按眉形、眼型、眼距、鼻翼宽度、唇形比例和可选脸型分别提供三种可切换做法，眼型与眼距组合时同步调整眼尾和颜色重心。报告优先展示整体方案，含用户可选的清透日常、柔和氛围、唇色重点三种色彩方向、部位搭配、九步顺序和镜前检查；选择或修正手法会同步更新总方案。脸部比例来自本地规则和照片几何估算，建议未经专业实妆验证，配色不推断肤色或冷暖。PRNet 运行资产在 Git 忽略的本机 `.runtime/prnet`；Python 3.7.9 / TensorFlow 1.15 / dlib HOG 环境已实测。此前使用 PRNet 官方 dlib CNN 检测器导致单图约 98 秒；现改用轻量 HOG 检测，示意图 warm inference 约 0.85 秒，冷启动和其他设备仍需实测。阶段十一改为离线校验既有 task 和拓扑资源，只有显式启用本机视觉构建时才包含它们及 SIMD、兼容版 WASM 与 JS。PRNet 官方代码为 MIT，但权重/训练数据仅有研究用途说明，当前仅供签约机构内部研究；公开提供、再分发或改变用途前仍需核对许可。Netlify Function 不能承载 PRNet 常驻 worker。

以下能力尚未实现，不能在参赛材料或演示中描述为已完成：

- 全部产品图片的明确再利用授权仍待核验；商品资料已人工核验不代表已有独立实测、评分或肤色适配结论。
- 完整的 React Testing Library 与 Playwright CI 体系；当前 dev 工作树已有就近组件边界测试和独立 Playwright 回归脚本，覆盖范围见下文。
- 当前仓库已提供 Netlify Functions 同源 API 部署配置；公网站点需要重新部署并配置服务端环境变量后，才能使用在线智谱对话。账号体系或跨设备数据仍未实现。

## 数据与素材状态

本地 111 条封面位于 `public/products/<产品 ID>/cover.webp`，授权均保持 `pending`。FENTY BEAUTY 红毯气垫和 L’Oréal Paris 纷泽口袋眼影缺原始网页 URL，保留 `blocked_missing_original_image_source` 状态。来源备注与联系删除机制不等于取得授权。构建和同源服务按当前资格过滤，不能将原始 public 目录直接公开托管。

新增 76 款的源提交 `95b5f0e` 留有历史核验和推荐标记。公开、推荐、图片、色号和购买入口还要通过当前商品策略。参数色名不证明个人适配，评分仍为 null。扩展图片原清单见 `YasPretty产品图片/扩展产品来源清单-20261120.csv` 第 36–111 行。

产品核验档案将 `产品核验信息/` 中的商品详情、参数和店铺截图同步到 `public/verification/<产品 ID>/`，生成文件清单、原始相对路径、大小和 SHA-256。阶段十一默认生产构建不复制 verification 原件。原 35 款批次中 35/35 条产品具有详情证据、参数证据组和店铺截图，35/35 企业资质文件保持内部索引。`YasPretty-35款产品淘宝人工核验表.xlsx` 的 `淘宝人工核验!A6:S40` 已记录并完成复核：35/35 产品名称、官方或海外旗舰店身份、公司、商品匹配、规格、原价、淘宝商品链接、核验日期和完成状态已导入；工作簿没有店铺首页 URL，代码没有猜测或补造该字段。

页面中的 `rating` 是编辑示例维度，没有真实用户样本或统计来源，不得表述为用户评分、口碑统计或平台大数据。原 35 款批次中 35/35 条人工核验记录已提供商品原价与规格，34/35 条参数截图可确认产地；SUQQU 参数截图未列产地，因此该字段继续明确显示为未核验。肤质、妆效、遮瑕、持妆、氧化和推荐评价仍是 YasPretty 编辑判断或待独立实测，不得冒充品牌结论或人体测试结果。首页 Hero、字标和手绘装饰来自 `public/assets/` 的项目原创素材集，创建方式与状态记录在 `asset-manifest.json`。

详见 [阶段交付与测试报告](docs/stage-delivery-test-report.md)、[阶段 0 基线](docs/phase-0-baseline.md) 和 [产品图片采集规则](docs/product-image-collection.md)。

## 本地运行

项目技术目标 Node.js 20+。本轮仅验证 Node.js 24.18.0 和 npm 11.16，请优先使用该组合。

```bash
npm ci
npm run dev
```

打开 <http://127.0.0.1:5174/>。前端开发服务器会把 `/api` 请求代理到 `http://127.0.0.1:8787`。

Windows 也可以双击 `启动YasPretty.bat`。`启动小鱼.bat` 同样启动当前 React + Vite 开发环境，文件名属于历史遗留。

只启动某一部分：

```bash
npm run dev:web
npm run dev:ai
```

核验目录内容发生变化后，重新生成网页证据副本和哈希清单：

```bash
npm run sync:verification
```

同源生产构建（PowerShell，在无私有配置的新环境中）

```powershell
$env:YAS_BUILD_LOCAL_VISION='0'
npm run build
$env:NODE_ENV='production'
$env:FACE_RECONSTRUCTION_ENABLED='false'
npm start
```

生产构建由同一个 Fastify 服务在 <http://127.0.0.1:8787/> 提供页面与 API。`npm run preview` 是 `npm start` 的别名，不会重新构建。

小Y第五阶段复跑（已有依赖；浏览器脚本自建随机本机端口/隔离上下文，只用合成provider）：

```powershell
npm test -- --exclude '.qa/**'
npm test
npm run build
$env:YAS_QA_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
node tests/browser/assistant-integrated.mjs
```

完整六套页面与同环境基线对比命令见[最终报告](docs/xiaoy-agent-final-phase-5.md#5-最终实际验证与复跑)。当时默认 `npm test` 还发现既有 `.qa/assistant-upload-snapshot` 的826项旧测试，不能计作本轮新增覆盖；不要为测试清理已有快照。浏览器脚本仅关闭自己的进程，不占用或重启原开发服务。

### Netlify 部署（历史配置）

阶段十一验证的是单实例 Node 同源部署。以下配置未验证当前的跨请求方案、限流和运行知识状态，不作为本阶段上线方案。

正式上线前的可用范围、已验证入口和缺陷边界见[正式上线体验边界](docs/production-readiness-boundary.md)。当前仓库有部署配置，但没有已核验的公网 URL；本机 `5174/8787` 可用不等于公网已上线。

仓库根目录的 `netlify.toml` 会使用 `npm run build` 构建前端，并将 `/api/*` 同源转发到 `netlify/functions/api.js`。该函数复用现有 Fastify 网关，不会把智谱请求或密钥暴露给浏览器。

在 Netlify 的站点设置中添加服务端环境变量 `ZHIPU_API_KEY`（以及需要调整的 `ZHIPU_MODEL`、`ZHIPU_SEARCH_ENGINE`、限流和超时变量），然后重新部署。不要把 Key 写入 `VITE_*` 变量、前端代码、Git 或提交日志。部署后先访问 `/api/health`：返回 `services.assistant: true` 才表示小Y在线 AI 已配置；未配置时产品库和本地规则推荐仍可用。

当前仓库只准备了可复现的部署配置，未从编码环境直接发布或修改 Netlify 站点设置。公网部署完成后应再次验证小Y对话、联网失败降级和限流响应。

## 配置与密钥

`.env.example` 只提供无密钥模板。需要启用智谱能力时，在本机创建被 Git 忽略的 `.env`，由维护者配置 `ZHIPU_API_KEY`；普通用户界面不会显示或接收第三方 Key。历史参赛联调曾使用智谱 Model Code `glm-5.3-flash`；当前模型以运行进程的 `ZHIPU_MODEL` 为准（代码默认 `glm-4-flash`），通过服务端原始 HTTP `POST /api/paas/v4/chat/completions`、Bearer 鉴权和 JSON 请求体调用；`ZHIPU_MAX_TOKENS` 控制受控输出预算。联网检索使用独立 HTTP `POST /api/paas/v4/web_search`，默认 `search_std`。官方文档将智谱高阶版列作 `search_pro`。项目目标名称 `web-search-pro` 不能直接作为参数，实际账户权限与费用未联测。模型、超时、每分钟限制和每日额度均由服务端环境变量控制。

`server/key.txt` 和浏览器 Authorization 兼容路径已经退出主流程。小Y首次加载时会删除两个旧版本的浏览器 AI 配置键，避免遗留 Key 继续保存在 `localStorage`。没有服务端 Key 时，健康检查会将 AI 标为未配置，产品浏览和本地规则推荐仍可使用；产品库之外的通用问题和联网检索返回明确降级错误。

小Y当前本地受控知识库有 35 条、45 个来源记录，其中 44 个由条目直接引用。[知识矩阵](docs/xiaoy-rag-knowledge-coverage.md)说明可回答范围与缺口。历史 28 条、40 个来源的统计中，既有18条涵盖肤质、安全、底妆/色号/遮瑕/刷具/定妆、风格、眉眼和明暗研究；2026-11-26增加10条男生自然妆及五官知识。每条包含适用条件、手法、限制、安全边界、来源、版本和复核日期；内容整理日期与实际来源访问日期分开。路由和回答共用相关性判断：完整关键词/标题、分组规则与独立版本化口语别名通过主题、用途和排除检查后，才进行轻量词片排序；正文不作全文召回。当前明确问题优先，仅对省略表达补入校验后的 active 任务品类，不从整段聊天拼关键词；单知识任务最多3200字符/6条，复合请求总预算7200字符/8条，不截断安全句。模型只可组织手法原句，缺失或无效时返回完整受控条目；不能创造商品事实、时效结论或医疗判断。新增来源包括AAD、DermNet、Charlotte Tilbury、Lisa Eldridge及论文；商业教程、学术评论、实验、全文与摘要核验深度分开记录，见[男生妆容来源台账](docs/mens-makeup-knowledge.md)，不把继承来源说成本轮全部重新核验。

2026-11-29 小Y智能体优化第三阶段（YAS-2026-0069-D06/D07）：本地检索区分可用、部分覆盖、无匹配、有资料但预算不足及处理失败；按子问题优先装入完整条目，保留来源、条件和限制。真正无匹配继续原自然回答/澄清路径，预算不足不绕过预算。没有新增知识、产品事实、依赖或模型查询改写。当前源码926项测试与桌面/360px检索页面24项通过；旧扩展浏览器套件仍有基线同样失败的肤质任务切换场景，真实模型未验证。第三阶段于2026-11-29 09:31获负责人明确人工验收及正常提交、推送dev授权；已归档到ea35636078624d056a45598b8e4262169e32d104；第四阶段已在7a2a6690归档，第五阶段已统一人工验收并归档，详见本文最新条目。第三阶段详见[第三阶段报告](docs/xiaoy-agent-retrieval-phase-3.md)与[41条同组对照](docs/xiaoy-agent-retrieval-samples.md)。

复合问题先拆成最多6项，分别取得商品事实、通用知识或联网证据，再按原问题合并并逐项列出缺口；超出数量、上下文或调用预算的内容明确未完成。第四阶段引入的执行机制将所有助手请求统一为45秒截止、最多4次模型/3次检索/6次天气物理调用、外部总数最多10次，provider内部重试也扣同一预算；本地包装调用最多64次。包装器不增加重试层，天气保留原更短超时和一次共享重试。妆容方案复用同一知识模块的相关手法和独立knowledgeEvidence，原商品硬筛选、schema、一次结构修复和本地降级保持；工作台UI不变，独立工作台API不套用聊天执行器。知识新内容由已暴露缺口驱动且需人工整理来源与支持范围，不自动抓取入库。

[111 款商品字段审计](docs/xiaoy-rag-product-field-coverage.md)记录阶段 1 默认版本直链 72 条，阶段 4 本地复核后保留 65 条，成分字段没有可用值。下述时效策略在个别问法仍会误判，详见 R111-01、02、05。助手 API 区分 model、knowledge、weather、search、clarification 和 local。稳定商品事实从既有产品及核验记录读取；没有 Key 也可返回这些本地资料。价格、成分、促销、上市和口碑先检索；商品检索材料仅在当前请求中使用，字段、产品 ID、数值和引用未通过检查时保留本地事实与明确缺口，不回退为无关推荐。商品来源可以是带原核验日期的内部记录（无公开链接），或已有身份依据的淘宝/天猫官方旗舰店直接商品页；短链接和内部文件路径不作为公开商品链接。库外问题原有搜索摘要降级、受控知识及天气行为保持。

以下两段保留 AI-R01 之前的规格追问修复与归档历史；其中“规格先检索”的行为已由本轮 AI-R02 本地事实读取替代，当前状态见上文及文末 AI-R02 记录。

产品规格、正装/替换芯、使用时长和补妆便携性等追问进入产品查询流程，由服务端检索后回答；检索失败会明确提示。预算只从明确的预算或金额范围表达提取，`15g`、`30ml`、色号、年份和带妆小时数不会自动变成预算。已有记录若曾误存预算，可重新说明预算或点击“重新开始”；本次修复不会推断并删除历史偏好。2026-11-21 本地修复已通过 383 项测试、构建及桌面/360px 的 8 项页面场景，真实智谱在线回答尚未新增验证，待人工验收。

2026-11-21 10:29（北京时间）收尾：负责人明确确认“先正常推送到dev，人工核验已通过”，上述规格追问修复已人工验收，授权仅将现有 15 个路径提交并正常推送 dev，不新增标签。代码和测试保持验收版本；沿用上述真实测试结果，不将本次文档收尾描述为重跑。提交前 HEAD/实际远端均为 `144e942f75ffa0213987b75a07adb0cf75c62455`；新提交与推送后的实际 SHA 由归档回执提供。AI-R01 尚未实施，须完成本次归档后从干净基线开始。

仓库曾发现一枚写在旧版 HTML 中的凭据，现已从文件移除。项目负责人仍须在智谱控制台吊销并轮换它，因为从工作区删除不能证明该凭据从未被复制或使用。

## 数据与隐私边界

阶段十的外部查询最小字段、缓存及来源撤回边界见[来源与隐私策略](docs/xiaoy-rag-stage-10-source-policy.md)。搜索与天气供应商范围不增加，没有任意网页代理、云端长期记忆或自动发布知识。

- 收藏、小Y画像和最近对话目前保存在浏览器 `localStorage`；小Y画像和对话已使用版本化存储封装。
- 小Y任务快照沿用阶段二独立版本键；聊天仍保留末20条，非服务端永久记忆。加载期间“重新开始”清除小Y聊天/画像/任务并拒绝迟到响应，不删除收藏或其他业务数据。未来未知存储版本保留原字节，当前会话暂不覆盖它；有效v1聊天/画像经实际第一阶段读取器验证可读，详见最终报告兼容边界。
- 新网关不再提供 `/memory`，也不会读取旧 `server/memory/` 文件；旧数据原样保留在本机并继续被 Git 忽略。
- 阶段九已提供可选浏览器本地视觉辅助，照片不上传、不持久化。视觉摘要仅在明确同意后参与本站规则请求，阶段十独立外部问题不携带该摘要。
- 不要把真实用户照片、对话、画像、本地记忆或 API Key 加入代码、截图、比赛材料或 Git。
- API 不返回无条件跨域头；开发环境通过 Vite 同源代理，生产构建由 Fastify 同源提供。
- 当前限额是单进程内存实现，服务重启会重置，也不能跨多个实例共享；正式多实例部署前需要外部额度存储。

## 项目架构

前端架构迁移的当前阶段、允许修改范围、阶段门禁和真实执行记录见 [前端架构迁移计划](docs/frontend-architecture-migration-plan.md)。开始任何前端目录、模块、组件或依赖调整前，必须先阅读该计划并只执行唯一标记为 `current` 的阶段。

后续所有代码、测试、公共规范、README、迁移计划和累计报告统一在 `dev` 开发与验证。本次仅按 dev 结构迁入新增产品及必要兼容处理，不合并 master 的分叉历史。原分支、提交、标签、人工确认和执行证据保留。

开始任务及提交、推送前，先 `git fetch origin dev`，核对 dev 的 HEAD、工作树、暂存区、实际远端和相关标签；正常推送必须为 fast-forward。远端在开发期间前进时，保全本次未发布改动并基于最新顶端重新应用和验证，不创建合并提交或强推。需取舍的冲突先确认，详见 `AGENTS.md` 13.3。

### 前端架构优化版本说明（ARCH-12）

- **版本定位**：本次仅做前端架构、样式归属、可测试性和追溯性的整理，不新增产品功能或改变服务端能力。
- **主要变化**：明确 `features`、`lib`、`contracts`、`data` 与 `app-shell` 的职责边界；统一 API、存储和领域模块入口；迁移小Y、品牌开幕和共享视觉组件；按首页、小Y、工作台、品牌开幕和全局范围拆分 CSS 并删除已完成迁移的 `src/xiaoy.css`；同步静态/动态引用、测试 mock、披露路径和所有权审计。
- **用户影响**：现有功能、UI 视觉效果、业务行为、API、产品数据、依赖和本地存储 Key 保持兼容；本阶段没有已知例外。
- **性能说明**：本阶段未开展迁移前后专项性能或内存基准测量，不作性能或内存提升的量化承诺；目录与样式归属调整仅为减少重复资源加载、无效渲染和不必要内存占用提供结构基础。
- **验证状态**：本次文档收尾实际运行 `npm test`、`npm run build` 和 `git diff --check`；ARCH-12 既有证据为相关测试 143/143、全量测试 336/336、构建 2905 模块、桌面 1440×900 与手机 360×800 迁移前后各 116/116、样式/几何对照 20/20 且差异为 0。页面回归沿用 ARCH-12 已记录的验收证据，本次文档收尾未新增浏览器性能测试。
- **详细证据**：见[迁移计划](docs/frontend-architecture-migration-plan.md#arch-12展示层所有权收敛)、[阶段交付与测试报告](docs/stage-delivery-test-report.md)和[产品数据审计](docs/product-data-accuracy-audit.md)，CSS 逐项映射见 [ARCH-12 CSS 所有权表](docs/arch-12-css-ownership.md)。
- **当前限制**：真实 provider/联网、弱网、真机与其他浏览器覆盖仍有限；产品来源、图片授权和既有数据风险继续保留；ARCH-12 已完成人工验收，归档提交与 `arch-stage-12` 的实际对象由本次收尾回执核验，当前无新的 `current`。

### 当前实际结构

下方主树描述当前 dev 工作树，包含既有首页美妆店与本次产品增量。店内妆台点击后同场景散开街景并推近，八件品类模型与近景按钮接入产品库；从产品库返回保留场景。旧 3D 妆台源码暂留仓库但首页不再加载，2D 桌仍作为 WebGL/初始化失败回退。本次新增产品迁入已于 2026-11-20 完成人工验收；后续详情精修已撤回，不包含在此次验收与提交范围内。

历史架构基线（2026-11-17，北京时间）：ARCH-00～12 已归档，当前无新的 ARCH `current`。ARCH-12 启动前基线为 `57b0a877a9a6bbd769fdb079c2c4ef71629e28e9`，当时 master 与远端一致；ARCH-11 带注释标签对象 `89aa7c31466b3d270bab4820d0b34c6c38730c4e` 指向该提交。ARCH-12 是展示层归属整改，不否定 ARCH-11 的测试或验收结论。历史失败、风险及当时状态均保留，详见 [ARCH-12](docs/frontend-architecture-migration-plan.md#arch-12展示层所有权收敛)。当前 dev 基底和本次本地验证见本文开头及两份累计报告。

ARCH-00 已通过人工验收并归档：S03 为 `f16542c6a84ed9141ab955661008fcb1bbc06b6f`，S04 为 `8c95966cf61367396fd6783da1f86c8569546668`；带注释的 `arch-stage-00` 对象 `cb811573c820bc01bd5ee5628f24c5e30fc6600e` 指向 S04。ARCH-01-S01 已将旧 `src/lib/xiaoy-storage.js` 拆入下列四个 storage 模块并更新小Y直接调用，未保留转发入口；相关 40/40、全量 113/113、构建及桌面/360px 的 14 项 Playwright 页面复测通过。负责人于 2026-11-17 明确确认人工验收通过，实际提交为 `5e58236f6897147b354153ea9b02d080641a3cea`；远端 `arch-stage-01` 对象 `ba59303891315291dcdab02b6906971b1799d339` 指向该提交，启动预检已核对。两阶段保持 `done`，历史基线与映射分别见 [ARCH-00 迁移清单](docs/frontend-architecture-migration-inventory.md)和[迁移计划 ARCH-01](docs/frontend-architecture-migration-plan.md#arch-01libstorage)。

ARCH-02 已通过整阶段人工验收并归档，状态为 `done`。S01 纯转换提交为 `aa564870`；S02 将方案 API、工作台状态/流程及表单/结果/产品展示迁入 `features/makeup-plan/`，原组件路径删除，小Y同步引用并共享唯一方案请求。2026-11-17 启动复核确认 S02 收尾提交与实际远端均为 `f0d02eb64ced01c0fd1fa5fc210eb687050620e5`；带注释的 `arch-stage-02` 远端对象 `47a9d3a27bf11a305c2ecb94eacea0e99195b2af` 指向该提交。S02 的相关 76/76、全量 138/138、构建及最终桌面/360px 14/14 证据保留；严格像素几何差异及真实设备/provider 等限制见迁移计划，不因归档升级验证结论。

ARCH-03、ARCH-04 均为 `done`；原归档时无 current 的快照保留于执行记录，当时按负责人确认将 ARCH-05 登记为唯一 current；ARCH-05归档时已实施并人工验收通过，ARCH-06当时只登记为下一阶段；当前ARCH-06状态见本节最新说明。S01 前端意图工具、S02 业务纯函数、S03 API 已分别人工验收并推送 `a7222feca91c90160a69114e702a851802342e0f`、`42585e110e0d19a611b6565a9c79d0cb24a143c5`、`e119a44843d2604e85e467df9de5b7c80b2ee1c3`。S04 状态/存储/发送与降级 Hook 已按负责人最新授权提交并推送 `7ce13eded4261d0e2afa43df4cf2fa2ba702793f`。S05 将消息、画像、产品和来源展示迁入四个实际组件，XiaoYAssistant 留作组合入口；原业务/存储断言保留，全部测试就近。负责人原话“剩下的不用人工核验，全部尽快完成”，据此免除 ARCH-03 的 S04/S05 人工核验等待，不记为已经执行人工测试。本次回填已核对的收尾提交 `bf7e2254001fe3cc1fa7619c925fb3a8a00d456c`；唯一带注释 `arch-stage-03` 的远端对象为 `b8bacb242f91983b471ccd097470aca6287d5152`，指向该提交。ARCH-03 的豁免不扩张到 ARCH-04。

```text
yaspretty/
├── beauty-shop-3d.html  首页美妆店 Three.js 场景，由 Vite 作为独立 HTML 入口本地构建
├── src/
│   ├── components/
│   │   └── visual/  共享视觉组件，自行导入同名 CSS
│   │       ├── FlexCarousel.css
│   │       ├── FlexCarousel.jsx  首页产品增强轮播
│   │       ├── ScrollFloat.css
│   │       ├── ScrollFloat.jsx  首页滚动文字动效
│   │       ├── StrokeText.css
│   │       └── StrokeText.jsx  笔画文字动效
│   ├── contracts/  六个 JSDoc 契约文件，无运行时校验
│   │   ├── assistant.js
│   │   ├── index.js
│   │   ├── makeupPlan.js
│   │   ├── makeupRequest.js
│   │   ├── product.js
│   │   └── userProfile.js
│   ├── data/
│   │   ├── home-featured.test.js
│   │   ├── product-image-sources.js  产品封面来源、权利人和授权状态
│   │   ├── product-shade-verification.js  色号核验资料
│   │   ├── product-verification.generated.js  证据路径、大小与 SHA-256 清单
│   │   ├── product-verification.js  核验状态、链接门禁和参数解读边界
│   │   ├── product-archive.json  按稳定 ID 关联的受控摘要
│   │   ├── product-policy.js  属性适用性、资格和历史价格
│   │   ├── public-catalog.js  公开目录
│   │   ├── product-expansion.js  36–111 号商品与核验记录适配
│   │   ├── product-shades.js  新增商品参数截图色号转录
│   │   ├── product-editorial-samples.js  三款商品的既有展示文案
│   │   ├── product-online-verification.js  历史在线访问记录，独立于人工核验
│   │   ├── product-verification.reviewed.js  人工核验事实与单元格追溯
│   │   ├── product-verification.test.js
│   │   └── products.js  当前 111 条受控彩妆资料与来源状态
│   ├── features/
│   │   ├── app-shell/
│   │   │   ├── components/
│   │   │   │   ├── AppShell.jsx  原 opening/header/main/footer/overlay 组合
│   │   │   │   ├── appShell.test.jsx
│   │   │   │   ├── BrandOpening.css  开幕与减少动效专属规则
│   │   │   │   ├── BrandOpening.jsx  一次性开幕与跳过
│   │   │   │   ├── BrandOpening.test.js
│   │   │   │   ├── MobileNavigation.jsx  原手机顶部下拉菜单
│   │   │   │   └── TopHeader.jsx  原顶部导航/计数/激活项
│   │   │   ├── hooks/
│   │   │   │   ├── useAppNavigation.js  原详情/菜单/History/滚动与四个 Effect
│   │   │   │   └── useAppNavigation.test.js
│   │   │   └── App.test.jsx  页面条件与唯一共享状态/操作连接
│   │   ├── assistant/
│   │   │   ├── assistant.css  小Y页面、消息、画像及来源
│   │   │   ├── components/
│   │   │   │   ├── AssistantMessages.jsx  消息、加载与真实产品 ID 展示
│   │   │   │   ├── AssistantMessages.test.jsx
│   │   │   │   ├── AssistantProduct.jsx  推荐产品与详情入口
│   │   │   │   ├── AssistantProduct.test.jsx
│   │   │   │   ├── ProfileSummary.jsx  当前画像摘要
│   │   │   │   ├── ProfileSummary.test.jsx
│   │   │   │   ├── SourceList.jsx  来源顺序、链接与展示
│   │   │   │   ├── SourceList.test.jsx
│   │   │   │   └── XiaoYAssistant.jsx  小Y组合入口、输入及工作台连接
│   │   │   ├── hooks/
│   │   │   │   ├── useAssistant.js  消息、画像、存储、发送与降级
│   │   │   │   ├── useAssistant.storage.test.js
│   │   │   │   └── useAssistant.test.js
│   │   │   ├── assistantApi.js  小Y请求、响应适配与方案 API 复用
│   │   │   ├── assistantApi.test.js
│   │   │   ├── beginnerContext.js  入门追问进度读取、旧回答兼容与有限续接识别
│   │   │   ├── task-context.js  路由前主体/切换/恢复及有界续接上下文
│   │   │   ├── task-state.js  任务归一化、已检查结果接受与单层暂停快照
│   │   │   ├── task-state.test.js
│   │   │   ├── skinObservation.js  共享五轮肤质观察、跳过及自述倾向
│   │   │   ├── profileUtils.js  自述画像与仅本次请求条件提取
│   │   │   ├── workbenchConditions.js  工作台与当前任务的条件映射、清除和方案限制
│   │   │   ├── assistantUtils.js  画像、推荐、本地回复与方案消息适配
│   │   │   ├── assistantUtils.test.js
│   │   │   ├── intentUtils.js  前端流程判断与共用产品提及匹配
│   │   │   └── intentUtils.test.js
│   │   ├── catalog/
│   │   │   ├── components/
│   │   │   │   ├── catalogComponents.test.jsx
│   │   │   │   ├── FilterPanel.jsx  原筛选组与移动遮罩
│   │   │   │   ├── LibraryView.jsx  搜索、结果、排序和空态
│   │   │   │   ├── ProductCard.jsx  产品卡与图片失败状态
│   │   │   │   ├── ProductDetailDrawer.jsx  色号、详情与相似产品
│   │   │   │   └── ProductProfile.jsx  产品资料、购买门禁与来源
│   │   │   ├── hooks/
│   │   │   │   ├── useCatalog.js  筛选、排序、面板状态与结果
│   │   │   │   └── useCatalog.test.js
│   │   │   ├── catalogService.js  受控产品数组读取与稳定 ID 查询
│   │   │   ├── catalogService.test.js
│   │   │   ├── catalogUtils.js  文本匹配、硬条件筛选与原排序
│   │   │   └── catalogUtils.test.js
│   │   ├── collection/
│   │   │   ├── components/
│   │   │   │   ├── collectionComponents.test.jsx
│   │   │   │   ├── CollectionStatusControl.jsx
│   │   │   │   └── CollectionView.jsx
│   │   │   ├── hooks/
│   │   │   │   ├── useCollection.js  App 唯一共享实例、原读写 effect
│   │   │   │   └── useCollection.test.js
│   │   │   ├── collectionStorage.js  既有 Key/原始 JSON；不新增旧 Key 迁移
│   │   │   ├── collectionStorage.test.js
│   │   │   ├── collectionUtils.js  状态变更、移除、计数与有序产品筛选
│   │   │   └── collectionUtils.test.js
│   │   ├── guide-culture/
│   │   │   └── components/
│   │   │       ├── CultureView.jsx  原品牌文化与产品库入口
│   │   │       ├── guideCulture.test.jsx  页面内容、原素材与回调边界
│   │   │       └── GuideView.jsx  原肤质指南与三项筛选入口
│   │   ├── home/
│   │   │   └── components/
│   │   │       ├── HomeView.css  首页、CTA、精选与占位
│   │   │       ├── HomeView.jsx  首页组合、搜索草稿、精选和既有视觉连接
│   │   │       └── HomeView.test.jsx
│   │   ├── makeup-plan/
│   │   │   ├── components/
│   │   │   │   ├── MakeupPlanForm.jsx  需求表单与选项
│   │   │   │   ├── MakeupWorkbench.css  工作台表单、状态和结果
│   │   │   │   ├── MakeupWorkbench.jsx  工作台标题、状态、表单和结果组合
│   │   │   │   ├── PlanProduct.jsx  真实产品 ID 查询与详情回调
│   │   │   │   ├── PlanProduct.test.jsx
│   │   │   │   └── PlanResult.jsx  方案步骤、候选依据与限制
│   │   │   ├── hooks/
│   │   │   │   ├── useMakeupPlan.js  表单、画像同步与生成流程
│   │   │   │   └── useMakeupPlan.test.js
│   │   │   ├── makeupPlanApi.js  工作台/小Y共用的方案 HTTP 请求
│   │   │   ├── makeupPlanApi.test.js
│   │   │   ├── makeupPlanUtils.js  已验收默认表单及纯转换
│   │   │   └── makeupPlanUtils.test.js
│   │   └── makeup-table/
│   │       ├── components/
│   │       │   ├── MakeupTable.css
│   │       │   ├── MakeupTable.jsx  原 2D 品类/产品桌
│   │       │   ├── MakeupTable.test.js
│   │       │   ├── MakeupTable3D.css
│   │       │   ├── MakeupTable3D.jsx  旧 3D 妆台源码，当前首页不加载
│   │       │   ├── MakeupTable3D.test.js
│   │       │   ├── MakeupTableExperience.css  店铺外层、返回和品类轨道
│   │       │   └── MakeupTableExperience.jsx  店铺嵌入、品类导航与 2D 回退
│   │       └── makeup-table-3d/
│   │           ├── CosmeticItem.jsx
│   │           ├── cosmetics.js
│   │           ├── DressingTable.jsx
│   │           ├── GhostCursor.css
│   │           ├── GhostCursor.jsx
│   │           ├── ParticleBurst.jsx
│   │           ├── performance-profile.js
│   │           └── Scene.jsx  R3F Canvas、相机和场景装配
│   ├── lib/
│   │   ├── api/
│   │   │   ├── client.js  共用 POST、JSON 读取与 HTTP 检查
│   │   │   ├── client.test.js
│   │   │   ├── endpoints.js  现有两枚 YasPretty API 路径
│   │   │   ├── errors.js  原 Error/code 边界，无网络错误包装
│   │   │   └── errors.test.js
│   │   ├── storage/
│   │   │   ├── clearUserData.js  旧配置清理；显式重置小Y聊天/画像/任务（非全站清除）
│   │   │   ├── rollback-compatibility.test.js  实际第一阶段读取器与未来版本保护验证
│   │   │   ├── clearUserData.test.js
│   │   │   ├── migrations.js  当前值读取与旧画像/消息迁移
│   │   │   ├── migrations.test.js
│   │   │   ├── storageClient.js  原始 JSON/版本包装；各调用方保留原异常语义
│   │   │   ├── storageClient.test.js
│   │   │   └── storageKeys.js  当前/旧 Key 与版本 1
│   │   ├── navigation-history.js  导航与浏览器历史工具
│   │   └── navigation-history.test.js
│   ├── App.jsx  页面/跨领域连接，唯一 catalog/collection Hook 装配
│   ├── main.jsx  React 挂载与全局样式入口
│   └── styles.css  全局基础/共享展示、原其他页面样式及共享加载动画
│
├── public/
│   ├── products/                       按稳定产品 ID 存放的 WebP 产品封面
│   ├── assets/                         原创字标、Hero、手绘素材及来源清单
│   └── verification/                   按稳定产品 ID 存放的网页证据副本
│
├── server/
│   ├── fishtalk-server.cjs             Fastify 网关启动入口
│   ├── app.cjs                         API、安全控制、限流与同源静态服务
│   ├── providers/                      智谱、天气和外部检索适配器
│   ├── knowledge/                      受控知识、产品事实 schema、读取适配器与索引
│   │   ├── beauty-entries.cjs          独立知识条目、条件/限制/来源/复核
│   │   ├── knowledge-topics.cjs        意图主题映射与分组匹配门槛
│   │   ├── knowledge-aliases.cjs       独立版本化别名、规范化、排除与样本引用
│   │   ├── knowledge-query.cjs         当前子问题、主题/操作排除与有限任务省略补全
│   │   ├── beauty-knowledge.cjs        统一相关性、完整条目预算、覆盖状态与证据生成
│   │   ├── reference-sites.cjs         来源支持范围与实际访问日期
│   │   └── plan-knowledge.cjs          方案手法选择及可信依据注入
│   └── services/                       服务端智能体编排
│       ├── assistant-service.cjs       统一助手与复合任务入口
│       ├── makeup-plan-service.cjs     确定性组合、请求候选快照、结构化方案与降级
│       ├── makeup-plan-rules.cjs       共享步骤/品类、整数分金额和方案业务校验
│       └── assistant/
│           ├── controlled-product-source.cjs 具体商品研究与事实共用受控来源匹配
│           ├── execution.cjs           原路由编译计划、步骤依赖、共享预算/取消及白名单Trace
│           ├── tool-registry.cjs       现有能力输入输出schema、provider包装和本轮来源身份
│           ├── answer-check.cjs        候选/引用/覆盖检查与确定性重建，非模型自检
│           ├── guided-intake.cjs       既有路线与五轮肤质观察的承接
│           ├── beginner-guidance.cjs   入门目标、用时、受控建议及后续步骤推进
│           ├── questions.cjs           子问题拆解与条件归属
│           ├── knowledge-answer.cjs    受控知识组织与降级
│           ├── compound-answer.cjs     预算、引用合并与逐项缺口
│           └── evaluation-ai-r03.cjs   固定合成题集、回归/保留分组
│
├── scripts/
│   ├── product-import/  只读来源适配、规范化、构建过滤和测试
│   ├── products-import.mjs  交叉核验和显式导入
│   ├── products-audit.mjs  字段与逐件审计
│   ├── xiaoy-rag-stage4.mjs  商品专项评测
│   └── sync-product-verification.mjs   从原始核验目录重复生成网页证据
├── tests/baseline/                    原40组样本、41条检索评测及compare-xiaoy-phases.mjs对照工具
├── tests/fixtures/xiaoy-phase1-storage/ 归档读取器与SHA256来源，仅供回退兼容测试
├── tests/browser/
│   ├── assistant-correctness.mjs       总预算、模型降级、商品来源拒绝和离线页面回归
│   ├── assistant-integrated.mjs        第五阶段条件/指代/教程/朋友/离线/清除竞争整合回归
│   ├── assistant-execution.mjs         第四阶段编号/复制/恢复/部分失败及商品卡生产页面回归
│   ├── arch01-storage.mjs              独立浏览器存储回归，使用已有 Playwright
│   ├── arch02-makeup-plan.mjs          方案页面回归；临时上下文与现有服务端规则
│   ├── arch03-assistant.mjs            小Y流程、来源、失败与方案回归；合成响应
│   ├── arch05-makeup-table.mjs         真实 WebGL 与独立故障/生命周期回归
│   ├── arch06-catalog.mjs              搜索/筛选/排序/详情/深链接/收藏回归
│   ├── arch07-collection.mjs           收藏共享、刷新、原始值与既有存储故障回归
│   ├── arch08-home.mjs                 首页 CTA/小Y、筛选、轮播、共享收藏及降级对照
│   ├── arch09-guide-culture.mjs        指南/文化、History/Hash/刷新与跨页状态对照
│   ├── arch10-app-shell.mjs            导航/开幕/History/加载/重挂载/方案失败对照
│   ├── arch11-final-regression.mjs     九套开发回归与构建/真实无 Key/离线组合验证
│   ├── arch12-style-ownership.mjs      前后计算样式/相对几何与截图对照
│   ├── assistant-ai-r02.mjs           产品事实、来源、版本/SKU及检索失败回归
│   ├── assistant-ai-r03.mjs           知识/复合/方案的实际入口与调用计时回归
│   ├── assistant-route-continuation.mjs 路线/目标/用时、失败重试与旧按钮回归
│   ├── assistant-guided-intake.mjs     五轮肤质观察的生产页面回归
│   ├── mens-makeup-knowledge.mjs       男妆知识与方案的生产页面回归
│   └── beauty-shop-experience.mjs      店铺/妆台转场、返回和品类真实点击回归
├── tests/architecture/
│   ├── arch11-imports.mjs              AST 导入/大小写/循环/资源及残余审计，无新依赖
│   ├── arch11-production-routes.mjs    构建后73项产品HTML正文/封面实际HTTP检查
│   └── arch12-ownership.mjs            展示迁移/声明守恒/历史和唯一 current 核对
├── netlify/
│   └── functions/api.js                复用 Fastify 网关的 Functions 适配器
├── docs/
│   ├── xiaoy-agent-final-phase-5.md     第五阶段最终证据、问题修复与回退边界
│   ├── xiaoy-agent-final-comparison.md  同环境40组原始样本前后对照
│   ├── xiaoy-agent-final-acceptance.md  14项已交付的人工验收/复测清单
│   ├── frontend-architecture-migration-plan.md 当前架构迁移阶段、约束与执行记录
│   ├── frontend-architecture-migration-inventory.md ARCH-00 源码引用、目标映射与测试缺口
│   ├── arch-12-css-ownership.md        ARCH-12 全量 CSS 选择器/媒体条件/归属映射
│   ├── phase-0-baseline.md             安全扫描、功能与构建基线
│   ├── phase-1-ai-gateway.md           阶段 1 架构、测试与风险记录
│   ├── stage-delivery-test-report.md   各阶段作用、测试证据与剩余风险
│   ├── product-image-collection.md     图片采集与授权要求
│   └── product-data-accuracy-audit.md   产品事实/来源/授权累计审计
├── netlify.toml                        Netlify 构建与同源 API 重写配置
└── beauty-assistant.html               旧独立页备份，不继续扩展
```

化妆台 CSS 仍位于 `src/features/makeup-table/components/`，`GhostCursor.css` 位于 `src/features/makeup-table/makeup-table-3d/`。三个共享视觉组件及同名 CSS 已迁入 `src/components/visual/`；BrandOpening、小Y入口及首页/工作台样式按上树归属。`src/xiaoy.css` 已完全迁移并移除；全量规则映射见 [CSS 所有权表](docs/arch-12-css-ownership.md)。3D 内部实际文件保持 `Scene.jsx`、`CosmeticItem.jsx`、`DressingTable.jsx`、`ParticleBurst.jsx`、`GhostCursor.jsx`、`cosmetics.js` 和 `performance-profile.js`。

历史ARCH-10归档时的 42 个 Vitest 文件分布在 `src/features/app-shell/`（4）、`src/features/makeup-table/`（2）、`src/features/catalog/`（4）、`src/features/collection/`（4）、`src/features/home/`（1）、`src/features/guide-culture/`（1）、`src/features/assistant/`（9）、`src/features/makeup-plan/`（4）、`src/data/`（2）、`src/lib/`（6，含 storage/api）、`server/`（4）和 `tests/`（1）。ARCH-06 的原 259 项及全部有效断言保留；ARCH-07 新增 collection 35 项和公共原始 JSON 存储 2 项，全量 296/296、构建（2895 模块）通过。ARCH-08 保留全部 296 项有效断言，新增首页 7 项，相关 81/81、全量 303/303、构建 2896 模块通过；ARCH-09保留原303项，新增指南/文化6项，相关86/86、全量309/309、构建2898模块通过；ARCH-10保留原309项，新增app-shell 27项，相关17文件148/148、全量42文件336/336、构建2902模块通过；原 ARCH-03/04/06 归档测试证据保留。Hook 隔离测试、静态 markup 和事件回调断言验证各自边界，真实页面行为另由浏览器脚本覆盖。历史失败和构建提示保留在迁移计划，不因本次迁移删除。

另有 `tests/browser/arch01-storage.mjs` 独立脚本，不计入 Vitest 数量；从主站真实导航、发送、刷新和重置入口，使用临时浏览器上下文和合成数据验证存储。2026-11-17 在 Chrome 157.0.8103.52、1440×900 和 360×800、减少动效下复测 14/14 通过，并检查截图与横向溢出/重叠；未覆盖真实手机、默认动画或禁用存储权限时的页面表现。首次定位器超时与资源错误、复跑命令和结果路径均保留在阶段报告；负责人后续已确认本步人工验收，不据此扩充自动测试覆盖范围。

`tests/browser/arch02-makeup-plan.mjs` 同样独立运行，不增加依赖；在 5175 测试服务上以临时上下文覆盖生成、修改条件、当前/旧画像、加载与禁用提交、空响应/错误/重试、详情按钮与 Escape、小Y方案和既有文本降级。正常响应调用现有服务端无模型规则生成，错误响应由测试拦截模拟；迁移前后各 10/10，比较确认请求/表单值、控件尺寸和相对位置一致，已查看桌面/手机表单、结果和错误截图。首轮标签定位超时与后续复跑证据见迁移计划。没有验证真实 provider、真实 HTTP 失败/断网/超时、默认动效或真实手机；负责人已确认 S01 人工验收，不据此扩充上述自动覆盖范围。

S02 使用已有 `http://127.0.0.1:5175/` 服务及临时 Chrome 上下文；正常方案通过现有服务端无模型规则生成，HTTP 503/504 和网络超时由测试路由模拟，未测试实际网关或真实 provider。迁移前 10/10，最终扩充为 14/14；正常场景无控制台/失败资源错误，两个显式网络失败场景的预期错误精确记录。新增优先项上限、无效 ID/候选依据过滤、依据与详情滚动、失败恢复检查。已看六张桌面/手机截图，几何断言无溢出/重叠；严格前后比较仍记录标签/产品按钮高度及纵向位置差异，未确认字体时序原因，不声称像素一致。真实手机、默认动画、真实网关/provider 和字体加载后的排版待人工验证。

ARCH-03-S01 在同一 5175 服务、临时 Chrome 157.0.8103.52 上检查 1440×900 和 360×800。新 assistant 脚本基线首轮 4/8，修正测试品牌名和合成来源页编码后 8/8；迁移后及最终取景复跑均 8/8。另复跑原 storage、makeup-plan 脚本各 14/14，本步迁移后共 36 场景通过；请求/回复/产品 ID 与迁移前逐项一致，迁出的三项函数及组件其余实现与基线相同。模拟 HTTP 503/504、网络 timedout 的预期资源错误精确记录，无 pageerror；正常场景无新增 console.error。已查看桌面/手机截图，几何断言未发现横向溢出或控件重叠；不声称像素一致。结构化采集、纯本地推荐/比较、通用/产品事实流程、来源打开关闭及消息滚动、刷新/旧值/20 条裁剪、画像修改衔接方案和失败降级均覆盖。无 Key/联网/上游/超时以合成响应模拟，不代表真实 provider 已验证，也未新增前端超时定时器；默认动效、真实手机和字体加载后的排版仍待人工复验，详见迁移计划。

ARCH-03-S02 复跑上述三个浏览器脚本，assistant 8/8、storage 14/14、makeup-plan 14/14，共 36/36；Chrome 157.0.8103.52、1440×900/360×800、临时上下文和减少动效。小Y请求/回复/产品 ID/失败提示与 S01 逐项相同，10 个迁移函数及组件其余代码与基线相同。已看桌面/手机来源、比较、方案和超时共 5 张截图，几何断言无新增溢出/重叠，无 pageerror；显式失败场景的预期资源错误精确检查。真实 provider、真实手机、默认动效和字体加载后的排版仍待人工复验，不声称像素一致；历史严格几何差异保留。证据、命令及未完成项见迁移计划。

ARCH-03-S03 再次运行三份浏览器脚本，assistant 8/8、storage 14/14、makeup-plan 14/14，共 36/36；沿用相同 Chrome、桌面/360px、合成数据与临时上下文环境。除几何外的小Y全部记录与 S02 相同，两个迁移函数及组件其余代码原文相同；已查看桌面/手机来源、手机方案和桌面超时共 4 张截图，几何断言无新增溢出/重叠，无 pageerror，显式失败场景只出现精确预期资源错误。未验证真实 provider、真实手机、默认动效、弱网及字体加载后的排版，不声称像素一致；既有严格几何差异和构建提示保留。API/响应/错误和降级语义不变，未新增超时/重试、Client 或运行时校验；详见迁移计划。

ARCH-03-S04 复跑三个既有浏览器脚本，assistant 8/8、storage 14/14、makeup-plan 14/14，共 36/36；相同 Chrome 157.0.8103.52、1440×900/360×800、临时上下文和减少动效，未改浏览器脚本。小Y除几何外全部记录与 S03 相同；Hook 的状态/effect/发送/重置及欢迎/消息构造原文一致，原 3 项存储断言完整保留，组件仅替换 Hook 调用，其余展示原文相同。已查看桌面比较/超时、手机来源/方案/文本降级共 5 张截图，几何断言无新增横向溢出/重叠，无 pageerror，显式失败场景仅出现预期资源错误。真实 provider、真实手机、默认动效、弱网和字体加载后的排版仍待人工验证，不声称像素一致，保留既有严格几何差异与构建提示。

ARCH-03-S05 最终复跑三份原浏览器脚本，assistant 8/8、storage 14/14、makeup-plan 14/14，共 36/36。Chrome 157.0.8103.52、1440×900 和 360×800、临时上下文、减少动效；小Y除几何外全部记录与 S04 相同，三个展示函数和完整消息 JSX 原文等价，其余组合仅替换引用。已查看桌面比较/超时与手机来源/方案/文本降级 5 张截图，几何断言无新增横向溢出/重叠，全部场景无 pageerror。正常场景无 console.error；显式失败场景出现脚本预期的资源错误（assistant 12 条/2 个失败请求、方案 6 条/2 个失败请求），恢复通过。API 成功/无 Key/失败/超时均为隔离合成响应或现有无模型方案规则；未使用真实 Key，未验证实际 provider、真实手机、默认动画、弱网及字体加载后严格排版，不声称像素一致。S04/S05 的人工等待由负责人豁免，未执行部分仍为待人工验证项，不阻塞本次授权归档。

ARCH-04-S01 将两个业务 API 的共同 POST/JSON 读取和 HTTP 检查迁入 `src/lib/api/client.js`，端点仍为 `/api/assistant` 与 `/api/makeup-plans`。公共错误模块保留原 Error/code 边界，业务消息、来源处理、产品标记和方案转换仍在 features；不新增定时超时、取消、重试、缓存或鉴权。公共/API 测试 51/51、相关测试 163/163、全量 225/225 和构建通过。两个既有页面脚本迁移前 8/8+14/14、迁移后修正拦截范围后 8/8+14/14；原 `**/api/**` 曾误拦截 `/src/lib/api/client.js`，现仅拦截根路径 `/api/`，业务断言未放宽。桌面/360px 的请求/回复/ID/来源/错误/表单等全部非几何记录一致，已查看 6 张截图，几何断言无新增溢出/重叠；正常场景无控制台错误，故意 HTTP/网络失败的预期资源错误保留。真实本地无 Key 网关及 Vite 代理冒烟确认普通问答返回 503/PROVIDER_NOT_CONFIGURED，方案返回本地 7 步；付费 provider、真实手机、默认动画和字体加载后严格排版仍待人工验证，不声称像素一致。负责人于 2026-11-17 对完整 15 文件确认“人工核验完毕”，ARCH-04 更新为 done；确认后只同步四份文档，11 个代码/测试文件保持已验收内容。本次切换预检已核对原开发分支收尾提交 `4062153c512107534b88f3bc6011ffa869334c8a`，唯一带注释 `arch-stage-04` 对象 `21597c84fa0d0c44a1ef3d4dd24ef0a8c36af78d` 的本地/实际远端均指向该提交；历史阶段未实施 ARCH-05。人工确认不扩充真实 provider、设备或严格像素验证结论。完整命令、失败记录和证据见迁移计划与两份累计报告。

本次 master 切换的实际复验：`npm test` 29 文件225/225、`npm run build` 2881模块、Git 工作树/暂存/完整差异空白检查通过，三份既有桌面/360px浏览器脚本36/36；659个受跟踪文件与原开发分支清单一致，除五份规则/报告文档外内容相同。五标签原对象/提交指向、本地文档链接/锚点、当前结构和第三方披露路径已核对；构建文本产物常见密钥特征扫描0命中。真实无Key构建同源HTTP冒烟通过；真实provider/联网、真机、默认动效、弱网和严格字体排版等未覆盖项保留在累计报告。负责人于2026-11-17明确确认本次整体“人工验证通过”；确认不扩充未执行检查的覆盖结论，Git收尾结果见迁移计划5.2。

ARCH-05（2026-11-17，北京时间，YAS-2026-0055）已由项目负责人明确回复“人工验证通过”、状态done；以下保留本次实现和自动验证事实：原 14 个化妆台文件迁至 feature，新增有实际装配职责的 Experience，内部八文件与三份 CSS 字节不变；App 只改 lazy 引用与组件名，原两份测试的断言不变。相关 11/11、全量 225/225、构建 2882 模块通过；主 JS 744.42 kB，Three.js 仍在 1293.47 kB 异步 Experience 块，原大包/弃用提示保留。新独立浏览器脚本在 Chrome 157.0.8103.52、1440×900 / 360×800 验证：迁移前真实工作树 14/14、迁移后 14/14；补在途清理与计时检查后，原源码快照参考服务和迁移后各 16/16。真实场景使用 Intel UHD Graphics / D3D11，覆盖开幕、跳过、展开/收拢、旋转拖动、品类导航与重新进入；WebGL 禁用的 2D、模拟场景运行失败/6 秒未就绪、计时器/监听/Observer/RAF/光标资源清理另行验证。lazy 下载拒绝单独复现基线根视图卸载缺口，保持未修复。正常本地资源无失败、无 pageerror；外部 Google Fonts 请求被环境拒绝，模拟运行错误和下载失败的预期日志保留。没有验证真实手机/触摸、穷尽 GPU/驱动、实际断网下载恢复或严格像素一致；不把 mock 或通过测试等同于全面 3D 验收。详细命令、首轮测试错误及修正、截图/比较证据见迁移计划和累计报告。ARCH-05已人工通过并归档，最终提交 bf988460ae8c9611eaae21adb02a34c3bfc53fa1、arch-stage-05 对象 11b0d3e419b1fe642e3ed650fb07b9fc4ab9ceba 与实际远端一致；本条回填真实结果，原验收前快照和失败保留于累计报告。当前 ARCH-06 实施和人工验收状态见下段，不扩大 ARCH-05 的验证结论。

最终等待原动画结束取景的前后两组仍各 16/16，操作/状态/回调/清理和记录的控件布局相同；严格初次 canvas 缓冲高度比较有 1px 差异，结果保留为未通过。补充8次只读测量中，同一迁移后版本桌面缓冲高度可为717或718，客户端高度均718，原版本亦出现717；进入动画中可读到717.9999389648438，和既有测量/Three.js向下取整路径相符，未见目录迁移引起的新CSS布局差异，不宣称像素相同。详情和本地证据定位见两份累计报告。

ARCH-06（2026-11-17，北京时间，YAS-2026-0055）已由项目负责人明确回复“人工验收通过 继续”，状态 done。该阶段历史范围：App 的匹配/筛选/排序进入 catalogUtils，产品数组读取/按 ID 查询进入 catalogService，filters/sort/面板与结果进入 useCatalog；五个展示组件迁入 catalog/components。当时 StatusControl、收藏 Key/对象格式/持久化、共享状态及导航仍在 App，详情用 statusControl 插槽渲染原控件，无反向导入 App、无 collection 提前实施。全部原 225 项断言保留，新增 34 项；相关 46/46、全量 259/259、build 2890 模块、7 个新 JS/MJS 语法检查和 Git 空白检查通过。Chrome 157.0.8103.52、1440×900 / 360×800、减少动效、独立临时上下文，迁移前后同一脚本各 14/14；35 个单项筛选、组合/切页恢复、四排序、搜索/空态、详情/色号/相似商品/内部滚动/关闭、首页和指南入口、深链接/刷新/返回、收藏状态/刷新/移除、模拟图片失败/空目录均覆盖。记录的 ID、文字、URL、历史、焦点、滚动、收藏和控件几何逐项相同，不声称严格像素一致。已查看桌面/手机关键截图；pageerror 为 0，正常本地资源无失败，外部 Google Fonts 被环境拒绝与故意图片失败的预期控制台记录保留。真实手机/触摸、其他浏览器、默认动效、字体成功加载后排版和真实断网/外部服务未验证。完整命令、证据、首轮 12/14 的定位修正及风险见[迁移计划 ARCH-06](docs/frontend-architecture-migration-plan.md#arch-06catalog)和两份累计报告。本次启动已核对其实际归档提交 e78c87f6768444138b88adca33b1221aa6c03d89、arch-stage-06 对象 dc38c7ac170701918cae4e08bf20e2ccee2ffd50 及指向，本地和实际远端相同；原验收前快照、失败和未覆盖范围保留。当前收藏实现见下一段。

ARCH-07（2026-11-17，北京时间，YAS-2026-0055）已由项目负责人明确回复“人工验收通过”，状态 done：App 只创建一次 useCollection，共享状态和操作传给首页、产品库、两种详情和收藏页；纯函数、原始 JSON 存储、Hook、页面与状态控件各有实际职责。唯一收藏 Key、三状态、原始对象/键序、目录展示顺序及异常语义保持，无另一个收藏旧 Key、版本包装或跨标签监听。相关 112/112、全量 296/296、构建 2895 模块通过；现有 Playwright/Chrome、1440×900 和 360×800 下，收藏脚本迁移前后各 16/16，原 catalog 脚本各 14/14，已记录的状态/存储字节/ID/URL/刷新及控件几何相同。已查看关键截图，无新增横向溢出/所检控件重叠；故意写失败和 null 保留前后各 6 条预期 pageerror/根卸载，外部字体拒绝与显式图片失败日志保留，不声称所有错误为零或严格像素一致。真实手机、默认动效、其他浏览器、实际存储配额/权限故障、弱网和生产 HTTP/provider 未新增验证。详细映射、复跑命令、两轮测试定位失败、截图及限制见[迁移计划 ARCH-07](docs/frontend-architecture-migration-plan.md#arch-07collection)、[累计交付报告](docs/stage-delivery-test-report.md)和[产品审计](docs/product-data-accuracy-audit.md)。本次确认只收尾四份文档，13个已验收代码/测试文件哈希不变，沿用上述实跑结果；实际最终提交为 7f71699ddea914c36a1ad3b0c877ad0d6eb31755，唯一带注释 arch-stage-07 对象 c7765c37a83ce0dc4806d2db50ae84ebfbd9c4a9 指向该提交，本次 15:52 核对实际远端一致。ARCH-08/09 人工确认与收尾状态见下段；原09仅登记current的快照保留于历史记录；原待验收快照和失败/风险保留，人工通过不扩大未执行检查的结论。

ARCH-08（2026-11-17，北京时间，YAS-2026-0055）已由项目负责人对完整9路径回复“人工核验完毕”，状态 done、已归档：App 原 HomeView 主体原样迁入 `src/features/home/components/HomeView.jsx`，只移动首页专用引用并注入 App 现有 EnhancementBoundary；不提前收敛 app。实际基线没有 QuickQuestionSheet、TemplatePreview、TechniquePreview 或新手流程，CTA 只有 assistant 目标、小Y四问题直接发送；桌面及手机均为完整可见 hero，本次保持此事实，不补造任务中描述的功能或修改 CSS。首页本地草稿、六筛选、rating 降序前12项及原 ProductCard/详情/收藏共享保持。相关81/81、全量303/303、build2896通过；Chrome157、1440×900/360×800，新首页脚本前后各12/12，原 catalog/collection 在归档源码参考服务与迁移后分别14/14、16/16，非几何记录一致；化妆台原脚本必要入口发现已适配，归档参考/当前各16/16，操作/清理与记录几何相同。首页默认动效轮播的瞬时几何比较有约2–3px差异，保留严格比较未通过结论；所检控件无重叠/文档横向溢出，不声称像素一致。已看前后hero、网格、轮播和抽屉截图；首页/catalog pageerror为0，收藏定向故障各6条预期pageerror/根卸载保持，字体拒绝和封面故障日志保留。真实手机/触摸、其他浏览器、字体成功加载后的排版、弱网/生产HTTP/provider、其他GPU/驱动、全部默认动效和穷尽资源泄漏未完整验收。首轮轮播测试配置错误和补充共享基线跨过源码迁移的过程保留，完整命令/证据/风险见[迁移计划 ARCH-08](docs/frontend-architecture-migration-plan.md#arch-08home)与两份累计报告。本次确认后仅同步四文档；五个已验收代码/测试文件保持原内容，沿用上述实跑结果。ARCH-08实际提交为aee4175bd09be01b065d5875c0f1305e55410cd9，arch-stage-08对象be773944bdae29408bc3eecdfc6789dc831ab0d1指向该提交，本次16:51实际远端一致。原验收前快照保留于累计记录。ARCH-09已整阶段人工验收并归档；ARCH-10已人工验收归档；ARCH-11已整阶段人工验收、done，无新的current；人工确认不扩大设备/provider等未执行检查，不推定分支删除授权。

ARCH-09（2026-11-17，北京时间，YAS-2026-0055）：按负责人确认只迁移两个实际页面。相关86/86、全量39文件309/309、构建2898模块通过；原303项断言保留。新增独立 `tests/browser/arch09-guide-culture.mjs`，Chrome157.0.8103.52、1440×900/360×800、减少动效，迁移前后同脚本各10/10，全部记录的文案、入口、URL/Hash/标题、History长度/状态、焦点/滚动、筛选排序和收藏/小Y状态及控件几何差异0；已查看关键截图，所检控件无重叠/文档横向溢出。无pageerror、非预期console.error、本地失败资源或API调用；前后各22次Google Fonts请求被环境拒绝并完整记录，不能称所有资源错误为零。首轮Hash预期错误和减少动效开幕跳过按钮自动卸载竞态只修测试，失败记录保留。不存在的文化弹层/MainBrowser/useOverlay明确不适用；原产品详情Escape/内部滚动/焦点行为保留，未增加焦点陷阱。真实手机/其他浏览器、默认动效、字体成功后的排版、弱网/生产HTTP/provider未新增验证，不声称严格像素一致。完整映射、命令、证据和回退见[迁移计划 ARCH-09](docs/frontend-architecture-migration-plan.md#arch-09guide-与-culture)及两份累计报告。项目负责人已对完整阶段明确回复“人工核验通过”，ARCH-09为done且已归档，最终提交为 `8cbac32e0e1cc480f6b573688f05c3caa93c27a3`；`arch-stage-09` 对象 `72428c4ce8b4dc2a81213fc78a3bda0e489907bc` 指向该提交，17:26本地/实际远端一致。验收后只同步四文档，原五个代码/测试文件保持已验收内容；ARCH-10已人工验收归档；ARCH-11已整阶段人工验收、done，无新的current。原待验收快照、失败和风险保留于累计记录；本阶段无新增核验，继承上一条结论。

ARCH-10（2026-11-17，北京时间，YAS-2026-0055）只收敛应用结构：App 保留 initialEntry/openingActive/view、唯一 useCatalog/useCollection、搜索/筛选跨域回调、七类页面条件与详情/收藏连接；useAppNavigation 持有原 selectedProduct/profileProduct/mobileMenuOpen/ref/callback、四个原 Effect 和 History 操作，展开后 Hook 顺序与依赖保持。AppShell 组合原 opening/header/main/footer/overlay，TopHeader/MobileNavigation 保持现有桌面导航和手机顶部下拉菜单；无新增 DOM 层、Context、侧栏、底部导航或 MainBrowser。App 328→142 行，未把小Y/工作台状态提升为新的全局仓库。消息/画像按原存储恢复；草稿、工作台结果及手填条件仍随页面重挂载重置。

相关148/148、全量336/336、build2902通过；Chrome157.0.8103.52、1440×900/360×800，同脚本迁移前后分别 app-shell12/12、catalog14/14、guide-culture10/10，共各36/36；记录的导航、URL/Hash/History、ID/收藏、请求、焦点/滚动及控件布局 evidence 差异0，不声称像素一致。生产构建预览另跑app-shell12/12，实际无Key同源HTTP首页/JS/深链接200、问答503/PROVIDER_NOT_CONFIGURED、方案200/local/7步。浏览器API失败/挂起为合成响应或现有无模型规则，与真实HTTP冒烟分开记录；无真实provider调用。已查看前后桌面/手机关键截图，无所检控件重叠或横向溢出；pageerror0、无非预期console.error/本地失败，字体环境拒绝及故意图片/超时错误保留，未称资源错误全零。原无请求序号/主动取消/过期屏障、抽屉无焦点陷阱/主动背景锁滚动、Escape不关手机菜单等边界保留，真机/其他浏览器/字体成功排版/全部动效/真实弱网及完整无障碍未覆盖。详细13路径、迁移映射、可复跑命令、失败记录及回退见[迁移计划 ARCH-10](docs/frontend-architecture-migration-plan.md#arch-10收敛-app)和两份累计报告。项目负责人于2026-11-17对上述完整13路径回复原话“人工审核完毕”，本次按整阶段人工验收通过收尾，ARCH-10为done；当时ARCH-11仅登记为唯一current、未实施，现已整阶段人工验收done，无新的current。确认后只更新四文档，九个代码/测试/脚本文件以SHA-256核对保持已验收内容，沿用148/148、336/336、build2902、前后各36/36与生产12/12及真实无KeyHTTP证据；不把文档收尾称为重跑业务测试，不扩充未执行检查。2026-11-17 18:06:54（北京时间）本条写入时尚未提交、推送或创建arch-stage-10；实际最终SHA、标签对象/^{}与远端核验由回执提供、下次同步回填。原待验收快照/失败和风险保留于计划及累计报告；本阶段无新增核验，继承上一条结论。



ARCH-10 归档回填（ARCH-11 启动实查）：最终提交 `f8fcbfa2673af1b9f9f470796f6a206aedeffcc9` 已在 master 与实际远端一致，带注释 `arch-stage-10` 对象 `d51f5ee44f5140be1c38a2e4b6be133f2ca144c6` 的本地/远端 `^{}` 均指向该提交。上文18:06收尾时尚未产生结果的描述保留为历史快照。



ARCH-11（2026-11-17，北京时间，YAS-2026-0055）最终清理与验证：无整文件删除；两项无消费者的导出收回为内部实现，一条旧存储路径注释更新。AST 检查117个src文件、122解析模块、214相对运行/测试引用与39类型引用，未发现缺失/大小写/循环/转发/未用导入导出/空目录。六个类型契约、共享视觉、真实2D降级与历史备份保留。

真实生产回归发现产品ID与图片目录重名导致不带末尾斜杠的深链接返回200空正文；负责人另行明确“授权这项最小服务端修复”，仅在server/app.cjs静态服务分支增加GET /products/:id返回index.html，封面和API保持。新专项在修复前37/73、修复后73/73；原失败保留。最终相关9文件71/71、全量42文件336/336、build2902通过，主JS747.03kB/gzip227.76、3D块1293.47kB/gzip356.09；270个构建文件与清理前SHA-256相同，并逐个实际HTTP/字节检查通过。开发九套基线/最终各116/116，原构建静态预览36/36，最终真实无Key生产桌面/360px共38/38；包含reduced-motion、真实503/离线与本地7步。已有故障注入/合成响应与真实HTTP分开，未调用真实智谱/联网。项目未配置lint脚本。六文件语法和最终空白/历史/文档核对详见迁移计划。

已查看关键桌面、手机、详情、工作台和真实失败/恢复截图；正常页面无新增所检横向溢出/遮挡或非预期未处理错误。故意存储/lazy卸载、图片/超时、字体拒绝和真实离线日志保留，不能称错误全零。未实现照片分析、模板/技法预览、MainBrowser/文化弹层、侧栏/底部导航、独立单步骤调整；原请求取消/过期控制、焦点陷阱/背景锁滚动和存储/lazy风险未修复。真机/其他浏览器、字体成功排版、真实provider/弱网、完整无障碍与像素一致未覆盖。完整证据、失败修正、11个实际路径和回退范围见[ARCH-11记录](docs/frontend-architecture-migration-plan.md#arch-11整体清理与最终回归)及两累计报告。上述为18:55待验收交付快照；负责人随后回复“人工核验完成”，ARCH-11现为done、无新的current，Git收尾及剩余外部连接限制见下方最新记录。



**2026-11-17 19:08:13（北京时间）ARCH-11 人工验收入口更正，YAS-2026-0055**：负责人截图显示“智能服务暂未配置”。此前提供的5212是专为真实无Key/降级回归启动的隔离服务，刻意禁读.env且使用空Key；将其作为一般人工验收入口不妥，原降级结果和截图继续保留。只读状态核对确认现有服务端配置已存在，模型为glm-5.3-flash，未读取/展示密钥内容、未改配置或代码。另用现有启动入口（FISHTALK_PORT=5214、NODE_ENV=production）启动正常配置服务；实际GET /api/health为200、ok=true、services.assistant=true，产品深链接200且完整HTML为966字节。**正常人工验收入口更正为 http://127.0.0.1:5214/；5212仅用于无Key降级对照。** 本次只执行健康/静态HTTP检查，没有实际模型、天气或联网调用，不把配置启用当真实provider成功验证；不同端口为不同浏览器存储来源，5212对话不会自动迁移到5214。没有新增源代码变更，不重跑或升级此前71/336/build2902、开发116/生产38/路由73的自动覆盖结论。ARCH-11仍唯一current、待人工验收、未提交、未推送、未创建arch-stage-11；不记人工验收通过。**本阶段无新增核验，继承上一条结论。**



**2026-11-17 19:13（北京时间）ARCH-11 人工验收外部连接故障定位，YAS-2026-0055**：负责人在正常配置5214页面再次反馈天气“连接失败”和趋势问答“智能服务连接失败”；这不是人工验收通过。服务器日志分别为WEATHER_PROVIDER_UNAVAILABLE/503与PROVIDER_UNAVAILABLE/502，健康检查assistant=true只代表配置存在，不能证明供应商可用。无密钥探测在沙箱进程内对智谱与Open-Meteo均立即失败，底层EACCES；权限对照下智谱站点200、聊天/检索API无鉴权HEAD均401且约240ms，证明原验收服务受到沙箱出站网络限制。已停止本次自行启动的5214沙箱实例，并以普通本机进程在同一端口使用原代码/配置重启；不修改系统代理、TLS校验、密钥或任何源码，保持浏览器存储来源。现有系统/环境没有已配置代理。

天气另有独立外部可用性失败：普通进程两次访问api.open-meteo.com仍为超时，进一步记录UND_ERR_CONNECT_TIMEOUT，尚未解决；不绕过校验、不换供应商或扩大server/provider修改范围。无Key探测的401是预期的未鉴权响应，只证明网络可达，不证明真实Key、额度、模型或联网回答成功；本次没有主动付费模型调用。底层原始证据在.qa/arch-11-checks/network-probe-sandbox.json、network-probe-normal.json和normal-upstream-connectivity.json，不含Key/Authorization。

正常验收地址仍为http://127.0.0.1:5214/；已加载的旧失败消息不会因服务重启自动改写。真实智谱/检索端到端与天气可用性不得标成已验收，天气外部超时作为本次剩余问题保留。此前无Key/合成浏览器116/38与单元336/构建/路由73的证据保持原边界，不升级真实provider覆盖。本次仅重启自己的服务和追加四文档，未新增源码改动，文档/历史/范围/空白核对另跑；ARCH-11仍唯一current、待人工验收，未提交、未推送、未创建arch-stage-11。**本阶段无新增核验，继承上一条结论。** 该句指产品事实审计，不代表没有进行上述网络诊断。

**2026-11-17 19:21（北京时间）ARCH-11 整阶段验收收尾，YAS-2026-0055**：负责人原话“人工核验完成”，ARCH-00～11均done，**无新的current**。19:17及19:20重新fetch并实际查询远端，master仍为ARCH-10归档点f8fcbfa2673af1b9f9f470796f6a206aedeffcc9，10标签对象/指向一致、11未创建。仅更新四文档，七个已验收代码/测试文件以SHA-256保持原内容；沿用上述真实自动验证，不声称重跑业务测试。只按已验收11路径提交、正常推送并建立唯一带注释arch-stage-11；本条写入时Git操作尚未完成，实际SHA/标签和远端核对由收尾回执提供、后续文档回填，不amend或移动标签，不删除分支。

人工接受不等于真实智谱/检索端到端验证；天气外部连接超时仍未解决，照片/其他未实现能力、请求/存储/焦点缺口、图片授权和来源风险全部保留。本阶段无新增核验，继承上一条结论。正常本机入口为http://127.0.0.1:5214/。本轮架构阶段收尾不等于生产就绪；完整验收证据、限制和按依赖获授权revert的安排见迁移计划及两累计报告。

### ARCH-12 交付与归档

展示层所有权迁移已落地，**ARCH-12 已完成人工验收并归档收尾，当前无新的 current**。相关18文件143/143、全量42文件336/336、生产构建2905模块及导入/所有权检查通过；1440×900与360×800迁移前后各116/116，20状态计算样式/相对几何差异0，隔离无Key生产38/38、HTTP深链接/封面73/73。截图已复核；不是全站像素、真机或真实provider成功证明。首轮采样时序/端口差异、临时基线重复测试发现及修正保留；原Three.js、大包、天气/连接、存储异常、素材授权pending等风险不升级。

完整文件映射、CSS映射、复跑命令、失败和限制见[ARCH-12交付记录](docs/frontend-architecture-migration-plan.md#arch-12-实施结果与完整文件css-映射)、[CSS所有权表](docs/arch-12-css-ownership.md)及两份累计报告。人工页面入口 [http://127.0.0.1:5222/](http://127.0.0.1:5222/) 曾作为本阶段隔离无 Key 服务用于验收；“智能服务暂未配置”是该入口预期，不能判断真实配置/供应商故障。ARCH-12 已获人工验收和 Git 收尾授权，提交、推送、标签及远端对象事实以本次归档回执为准；本阶段无新增产品数据核验，继承上一条结论。

### 本轮最终职责映射

| 职责 | 实际位置与依赖 |
| --- | --- |
| 应用装配/导航 | App.jsx 连接唯一 catalog/collection 实例与原页面；features/app-shell 承担 Shell、顶部/手机下拉导航和 History Hook |
| 首页/视觉 | features/home/components/HomeView.jsx 组合原 Hero、精选与化妆台；三个共享视觉组件及 CSS 位于 components/visual，不复制实现 |
| 小Y/方案 | features/assistant/components/XiaoYAssistant.jsx 保留标题、快捷问题、输入与工作台组合职责；features/assistant → features/makeup-plan，API/Hook/展示就近 |
| 化妆台 | features/makeup-table/components 的 Experience 及 2D/3D；makeup-table-3d 是异步场景内部实现，2D 是有效降级 |
| 产品库/收藏 | features/catalog 提供产品读取、筛选、详情；features/collection 提供共享收藏，App 用 statusControl 插槽连接两者 |
| 指南/文化 | features/guide-culture/components 的两个实际页面；不访问存储/网络/History |
| 公共基础/类型 | lib/api、lib/storage、lib/navigation-history；contracts 六文件仅 JSDoc，含真实类型引用，保留 export {} 模块标记 |
| 数据/资源 | data 仍为唯一产品事实源，public 原路径与来源/授权状态保持 |

历史计划中的额外首页拆分、homeContent、独立 guide/culture 与 src/app 目录等目标，已被各阶段负责人确认的具体范围覆盖；开幕/共享视觉/小Y入口的后续迁移由 ARCH-12 新增授权实施；未创建的目标不描述成已落地。完整原始映射与失败/豁免保留于 ARCH-00 清单和迁移计划。当前没有模板/技法预览、MainBrowser、文化弹层、侧栏或移动底部导航；局部方案调整仍是修改原条件后重新生成，没有独立步骤调整或工作台清空按钮。

### 当前依赖边界与保留限制

小Y第五阶段当前补充：`useAssistant → task-context / task-state / assistantApi / lib/storage`，服务端编排在路由前共享任务准备逻辑，按计划执行后接受已检查结果。同步发送锁和attempt门禁拦重复/迟到成功、失败与finally；“重新开始”在加载中可用，会清空小Y消息/画像/task并使旧请求失效，未发送草稿保持原行为。任务状态和有界continuation、编号/coverage/knowledgeEvidence分别随原任务键及消息保存，未来版本不覆盖。接口及数据兼容、降级与限制见[当前架构](docs/xiaoy-agent-execution-phase-4.md#11-第五阶段整合后的当前架构2026-11-29)。

以下详细依赖描述保留ARCH-00～12归档时的结构快照，其中旧小Y“只由busy防重、重置不取消结果”等描述已由上述优化取代；首页店铺实际加载关系以本文当前实际结构及最新店景记录为准，不把旧快照当当前验收结果。

当前真实入口为 `main.jsx → App.jsx → AppShell → TopHeader / MobileNavigation`；App 通过 children/opening/overlay 插槽连接原页面、开幕与抽屉，Shell 不负责领域状态、请求或持久化。App 组合 features/home 的 HomeView、features/guide-culture 的 GuideView/CultureView、features/assistant 中的小Y和 features/app-shell 中的品牌开幕，小Y再组合工作台；HomeView 直接组合既有视觉组件。产品库/详情展示与筛选状态已迁入 catalog；App 调用唯一 `useCollection()`，向首页、产品库、详情和收藏页传递同一份状态/操作。两个业务 API 的 fetch 共用 `lib/api/client.js`，参数、响应和具体错误映射仍在 features。小Y的 useAssistant 组合 `lib/storage/` 的版本读取/迁移、写入、Key 和旧凭据清理，消息保存仍在原 effect 中使用 `slice(-20)`。`migrations` 依赖 `storageClient` 和 `storageKeys`，`storageClient` 与 `clearUserData` 仅依赖 `storageKeys`；没有反向依赖 UI 或桶式转发。小Y原存储异常继续抛出；收藏读取异常仍回退、写入异常仍抛出，详细边界见下文。contracts 只有 JSDoc，没有运行时校验。下面的图表示本轮实际依赖方向；contracts 是 JSDoc 类型引用，不增加运行时校验。

当前指南/文化依赖为 `App → GuideView / CultureView → Lucide ChevronRight`。GuideView保留内嵌三项指南及onApplyFilter，App连接原useCatalog筛选与导航；CultureView通过onNavigate进入产品库。页面不访问History、存储或网络，也不反向导入App。实际没有BeautyView、CultureSheet、MainBrowser或文化弹层；不创建useOverlay。App保留条件渲染及跨领域连接，导航/History/原详情和菜单状态与四Effect进入useAppNavigation。桌面“肤质指南/品牌文化”直接可见，手机沿用现有折叠菜单，按本次负责人确认保留实际基线。

当前 catalog 依赖为 App → useCatalog / LibraryView / ProductProfile / ProductDetailDrawer，HomeView → ProductCard / catalogService；useCatalog → catalogUtils / catalogService，catalogService → data/products。LibraryView 内保留 SortSelect/EmptyResults，FilterPanel 内保留 FilterGroup，ProductProfile 内保留 ParameterRow，ProductDetailDrawer 内保留 Metric。App 通过 catalogService 读取原产品数组，并传给 CollectionView；首页静态回退复用 ProductCard。App 调用 useAppNavigation 取得原导航/历史、selectedProduct/profileProduct 与 Escape 关闭操作，以 statusControl React 节点向两种详情传入 CollectionStatusControl；catalog 无须导入 collection，collection 也不导入 catalog/App。小Y、方案、化妆台自己的产品数据消费保持各自已验收边界。

当前 collection 依赖为 `App → useCollection / CollectionView / CollectionStatusControl`；`useCollection → collectionUtils / collectionStorage → lib/storage/storageClient`；`CollectionView → collectionUtils / CollectionStatusControl`。状态控件和页面不执行持久化，公共 storage 不依赖 features。唯一收藏 Key 仍为 `base-archive-collection`，兼容历史原始对象，没有另一个已实现的旧 Key，也不新增版本包、Key 迁移或 storage 监听。状态仍为“想买 / 正在用 / 会回购”，卡片默认“想买”、已收藏时再次点击移除；收藏列表按原产品库次序，导航按对象键计数。损坏 JSON/读取拒绝回退 `{}`，原 effect 写入；写入拒绝/序列化失败继续抛出，合法 JSON `null` 不静默修复，既有根视图卸载问题保留。仅同一 App 实例内共享，无跨标签实时同步、账号或服务端收藏。

当前化妆台依赖为 `App → features/home/HomeView → lazy MakeupTableExperience → MakeupTable3D / MakeupTable`；Experience 保留原 WebGL 检测、运行错误边界、6 秒未就绪回退、开幕连接、620ms 聚焦与 1180ms 自动展开和性能/减少动效监听。3D 展示单向依赖内部 Scene、GhostCursor 和 cosmetics；Scene 再组合 DressingTable、CosmeticItem、ParticleBurst。全部 Three.js 重依赖仍位于异步 Experience 块，原 Suspense 占位随 HomeView 迁移并保持；没有在 App/HomeView 直接引用场景内部。原 lazy 下载失败没有专门捕获，本次保持并单独记录，不把运行时回退当作下载失败保护。

当前小Y依赖为 `XiaoYAssistant → useAssistant / AssistantMessages / ProfileSummary / MakeupWorkbench`。`useAssistant → assistantApi / assistantUtils / intentUtils / lib/storage`；`AssistantMessages → AssistantProduct / SourceList / data/products`；`AssistantProduct → assistantUtils`。入口保留标题/快捷问题/输入/隐私与工作台连接；展示组件不负责请求或持久化，真实产品仍传递给 App 的现有详情回调。`assistantApi → lib/api / assistantUtils / makeupPlanApi`，`makeupPlanApi → lib/api`；`assistantUtils → intentUtils / makeupPlanUtils / data/products`；`MakeupWorkbench → useMakeupPlan → makeupPlanApi / makeupPlanUtils`，makeup-plan 无 assistant 反向依赖。公共 API 模块不依赖 features、components、contracts、data、React 或存储；业务回调决定具体 HTTP 错误，Client 只检查 HTTP，不接管 answer/plan/来源/ID 校验或降级。小Y保留 code/default REQUEST_FAILED，方案错误仍无 code；fetch 网络/超时/取消拒绝保留原对象，JSON 读取拒绝仍转 null。基线没有前端定时超时或主动取消，本步不新增。Hook 不直接操作 localStorage 或 fetch，画面消息不截断，只持久化末 20 条；重复发送仍由当前渲染的 busy 判断，重新开始仍不清空草稿或取消进行中的响应。S05 当时保留入口路径；ARCH-12 只迁移其展示层归属，继续保留 DOM/样式类/键盘/详情/来源行为。

```text
main.jsx → App → AppShell（结构）
              ├→ useAppNavigation → lib/navigation-history、catalogService
              └→ 领域 features → lib/api、lib/storage
                    │
                    ├──→ contracts
                    └──→ data

home       → makeup-table、catalog
assistant  → makeup-plan
collection → lib/storage
catalog    → data
```

`lib` 不依赖 `features`，`contracts` 不保存业务数据，`makeup-plan` 不反向依赖 `assistant`。组件负责展示，Hooks 负责状态和流程，业务 API 负责请求适配，Utils 保持为可独立测试的纯函数。

实际引用还要求在相应阶段复核：BrandOpening 也使用 StrokeText；首页精选由 App 通过组件属性注入其现有 EnhancementBoundary，HomeView 不反向导入 App；产品详情现由 App 注入收藏控件。迁移不得产生 app/home 或 catalog/collection 循环依赖，也不得复制共享实现。main 先导入 `styles.css` 全局基础/共享展示及原其他页面样式；HomeView、XiaoYAssistant、MakeupWorkbench、BrandOpening 自行导入所属 CSS。原 xiaoy.css 的首页 CTA 归 HomeView，980px 导航覆盖和两域共用的 xiaoy-spin 归全局，旧文件移除。三个 visual 组件仍自行导入同名 CSS，FlexCarousel 维持懒加载；原字体和文化品牌 SVG 路径保持。完整选择器、媒体条件及实际使用方见 CSS 所有权表。ARCH-12 已完成人工验收并归档收尾，当前无新的 current；ARCH-00～11 done 与归档历史保留。

App-shell 无反向导入 App，没有 appContext、Redux 或路由依赖。App 保留 initialEntry/openingActive/view 与唯一 catalog/collection 实例；导航 Hook 只持有原导航 UI/产品状态并使用传入的 setter，沿用 lib/navigation-history 与 catalogService。四个原 Effect 的顺序、依赖、监听清理、History 写入及 RAF/2600ms 滚动时机保持；小Y/方案的 busy、消息、草稿、请求和来源弹层继续由既有领域模块持有，不复制或增加持久化。第三方披露的三个共享视觉源码路径已同步到 components/visual，化妆台路径和 Lucide 图标依赖保持；未新增包/素材。ARCH-11 已执行最终导入/残余审计：无整文件删除；两项未被导入的导出收回为内部实现，一条存储旧路径注释更新。运行模块均从入口可达，六个类型契约保留；ARCH-11已归档，ARCH-12为后续新增 current，完整命令、证据和剩余限制见迁移计划。

### 架构文档同步规则

任何新增、删除、移动目录或模块，以及职责、依赖、数据流或阶段状态变化，都必须在 dev 同一范围变更中同步本节“当前实际结构”和迁移计划的真实执行记录；目标未落地时只能写入目标结构。更新时核对正文、文档链接和第三方披露路径，保留历史记录。

### 提交、人工验收与回退

当前规则以 `AGENTS.md` 13.2–13.3 的 dev 流程为准。本次迁入自动验证后交人工验收；确认后仅提交已验收范围，提交格式为 `【问题】… 【修改】…`，父提交必须衔接重新核对的最新 dev，不创建 merge commit，不推送 master。以下带 ARCH 阶段的 master 收尾描述仅为历史，不授权本次提交或打标签。

ARCH-12 已获得人工验收和 Git 收尾授权：本次执行改为 `done`、写明无新的 `current`、创建规定格式的最终确认提交、正常推送 master、创建并推送唯一带注释 `arch-stage-12`，并核对远端 master/标签对象/`arch-stage-12^{}`。不得复用、移动或删除 `arch-stage-11`，不 amend、rebase、reset、强推或删除旧证据。以下 ARCH-00～11 通用/历史流程不自动扩张这项授权。

ARCH-05～ARCH-11 按完整阶段连续实施，只处理唯一 current，不再逐 `ARCH-XX-SNN` 小步等待人工确认。整阶段实现、相关自动验证、`npm test`、`npm run build`、`git diff --check` 和文档同步后，一次性交项目负责人人工验收；此时阶段保持 current，交付标“待人工验收”。未经负责人明确确认，不得提交、推送、打标签或删除分支。完整阶段人工通过后立即改为 done、下一阶段为唯一 current，并追加真实执行记录；最后阶段通过时明确无新的 current。确认授权已验收范围在 master 按清晰范围提交、正常推送和阶段标签归档，分支删除须另有针对该分支的明确授权。提交继续使用 `【问题】[ARCH-XX] …【修改】…`，旧小步及 YAS 编号保留，不虚构新编号。

完整阶段的最终状态和验收记录纳入收尾提交后，在该提交上创建带注释的唯一 `arch-stage-XX` 标签并推送。迁移计划和累计交付记录关联修改前后 SHA、测试、人工确认与标签；推送后核对远端分支 SHA 和标签指向，未成功时明确标记待推送或待标签。详细门禁见 `AGENTS.md` 13.2 和迁移计划 5.1。

公共历史回退优先使用 `git revert <sha>`，按后续依赖从新到旧撤销必要提交，保留故障现象、原提交、反向提交和复验记录；不强推、不移动阶段标签。每个已验收提交都是可定位的代码恢复点，但回退仍须处理可能的依赖与冲突并重新验证。未提交修改、未跟踪文件和临时 stash 尚未形成版本回退点；Git 不负责恢复浏览器数据、环境变量或外部服务状态。

## 第三方能力披露

- React、React DOM、Vite、Lucide React 和 concurrently。
- 交互式化妆桌使用 Three.js、React Three Fiber、Drei、GSAP 与 Framer Motion；Three.js/R3F/Drei/Framer Motion 为 MIT，GSAP 使用 Standard "no charge" license。3D 场景按需加载，全部妆具由基础几何体生成，不包含 GLB、远程贴图或第三方产品模型。
- Fastify、Zod、`@fastify/helmet`、`@fastify/rate-limit`、`@fastify/static`、dotenv 和 Vitest；除 dotenv 为 BSD-2-Clause 外，其余这些新增依赖为 MIT 许可证。
- 智谱 GLM 与 Web Search API：可选的语言模型和联网检索，只通过服务端 provider 调用；搜索引擎由 `ZHIPU_SEARCH_ENGINE` 控制，默认使用成本更低的 `search_std`。
- Open-Meteo 天气 API：通过服务端 provider 查询城市坐标和天气预报，不需要用户提供 API Key；页面显示 Open-Meteo 来源、获取时间和预报会更新的限制说明，具体授权和归属以其官方条款为准。
- 外部检索：通过智谱 `POST /api/paas/v4/web_search` 按意图路由按需调用并披露来源；检索结果仍视为不可信资料，来源冲突时不会伪装成确定事实。
- 笔画文字动效：参考 React Bits `StrokeText` 的 SVG 分层结构（[源码](https://github.com/DavidHDev/react-bits/tree/main/src/content/TextAnimations/StrokeText)，[许可证](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md)，MIT + Commons Clause，检索于 2026-11-04）；`src/components/visual/StrokeText.jsx` 为不依赖 GSAP 的本地 CSS/IntersectionObserver 适配，未引入 React Bits 的运行时依赖。
- 首页滚动标题：参考 React Bits `ScrollFloat` 的字符拆分和 GSAP/ScrollTrigger 生命周期（[源码说明](https://reactbits.dev/components/scroll-float)，[上游仓库](https://github.com/DavidHDev/react-bits)，MIT + Commons Clause，检索于 2026-11-05）；`src/components/visual/ScrollFloat.jsx` 仅保留 transform/opacity 滚动进入、语义标签、中文字符拆分和 reduced-motion 处理。
- 首页产品增强轮播：参考 React Bits `FlexCarousel` 的受控产品项、拖动/键盘/滚轮交互和 OGL 资源清理（[源码说明](https://reactbits.dev/components/flex-carousel)，[上游仓库](https://github.com/DavidHDev/react-bits)，MIT + Commons Clause，检索于 2026-11-05）；`src/components/visual/FlexCarousel.jsx` 使用 YasPretty 本地产品图片，不使用示例远程图片，`ogl@1.0.11` 为 Unlicense，懒加载并在 WebGL/增强层不可用时回退现有 `ProductCard` 网格。
- 化妆桌幽灵光标：使用 React Bits `GhostCursor` 的 WebGL 烟雾实现（[组件说明与源码](https://reactbits.dev/components/ghost-cursor)，[上游仓库](https://github.com/DavidHDev/react-bits)，[许可证](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md)，MIT + Commons Clause，代码接入于 2026-11-04）；本地仅调整颜色、粒子预算、移动端性能参数和化妆桌显示生命周期，源码位于 `src/features/makeup-table/makeup-table-3d/GhostCursor.jsx`。
- 字体：阶段十一移除 Google Fonts 请求，不分发字体文件，按本机可用字体回退。完整第三方资源/许可证清单的既有公开门禁仍保留。
- YasPretty 原创品牌素材：首页 Hero、字标和手绘元素由项目视觉规范衍生并以代码绘制，来源与创建方式见 `public/assets/asset-manifest.json`。
- 3D 化妆桌视觉参考：项目负责人于 2026-11-04 提供两张粉色手绘妆台/妆具参考图，仅用于构图、品类与色彩方向；原图不进入生产包，不作为产品图片，也不宣称由项目创作或已获再利用授权。
- 产品封面：23 张来自品牌官网页面、11 张来自零售商页面、1 张来自媒体页面；逐张链接见产品详情，授权状态均为待核验。
- MediaPipe task 与拓扑资源已存在且通过完整性检查时由构建脚本本地复用，WASM 从已安装的官方 npm 包复制；缺少或损坏时才从 Google Storage/GitHub 获取，干净构建环境仍需允许相应网络访问。

依赖许可证以各项目自身许可证为准。仓库自己的 LICENSE 和完整第三方资源清单尚未补齐，因此当前仓库不可视为已具备公开发布条件。

## 验证状态

2026-12-18 续修定向 349/349，当前源码 1,285/1,285，`npm test` 2,111/2,111（含旧快照 826），构建与双视口页面 24/24 通过。仅验证无 Key 和合成 provider，仍待人工验收。

2026-12-17 正确性修复专项历史记录如下。定向 9 文件 350/350，当前源码 72 文件 1,262/1,262，串行全量 131 文件 2,088/2,088（含既有快照 826），构建与桌面/360px 16 项模拟 provider 页面通过。字面 `npm test` 首轮有一项既有 AI-R03 并行超时，串行复跑通过，未隐藏失败或删除快照。测试及构建隔离本机环境文件，无真实 Key 或付费模型调用，构建保留既有大包警告。复跑命令、失败记录与人工入口见[专项报告](docs/agent-correctness-repair.md)。2026-11-29 第五阶段数据及下面带日期条目保留为历史，不替代本轮检查。

2026-11-20 本次产品迁入：基线 337/337，迁入后 346/346（42 文件），生产构建通过；`node tests/browser/product-dev-migration.mjs` 验证 Edge 桌面 1440×900 与移动视口 360×800 的产品流程及保留场景返回，`node tests/architecture/arch11-production-routes.mjs` 的 225 项路由/封面检查通过。浏览器产物保存在忽略目录 `.qa/dev-product-migration/`。本次未验证真实手机和第三方在线模型，不将既有历史测试当作本次结果。

最新ARCH-11结果见上方架构执行记录及[完整迁移计划](docs/frontend-architecture-migration-plan.md#arch-11整体清理与最终回归)。可复跑：`node tests/architecture/arch11-imports.mjs`；构建并启动隔离生产服务后运行 `node tests/architecture/arch11-production-routes.mjs`；浏览器组合脚本 `node tests/browser/arch11-final-regression.mjs` 支持开发九套、`--static-preview` 纯构建预览和 `--production` 真实无Key服务三种模式。外部Playwright模块、Chrome路径、端口及证据环境变量详见计划；以下旧日期数字是历史快照。

首页全组件入场与轮播节奏复核（2026-11-05，北京时间，`YAS-2026-0032`）：Hero 的眉标、说明、两行 slogan、描述、方案入口、搜索框、快捷筛选和背景素材均加入分层入场；产品轮播自动切换间隔调整为 3.2 秒，卡片过渡改为更平滑的缓动，拖动时暂时关闭过渡并提前加载当前/下一张图片，以减少停顿感。`npm test -- --run` 通过，9 个测试文件、49/49 项；`npm run build` 通过，Vite 转换 2859 个模块；`git diff --check` 通过。真实触摸和 GPU 透镜效果仍需现场复验。
Hero 图片与整区动效复核（2026-11-05，北京时间，`YAS-2026-0034`）：Hero 背景图片增加慢速进入、轻微漂移和柔和扫光层，Hero 外壳、内容列、角标、按钮、搜索框和快捷筛选保持分层入场；桌面端描述文案保持单行，680px 以下移动端恢复自然换行。动效仅使用 opacity、transform 和背景叠层，不改变搜索、方案入口或产品数据。`npm test -- --run` 通过，9 个测试文件、49/49 项；`npm run build` 通过；`git diff --check` 通过。真实 GPU 像素效果仍需现场复验。
编辑精选与 Hero 排版节奏复核（2026-11-05，北京时间，`YAS-2026-0035`）：编辑精选自动切换调整为约 3.1 秒，轨道位移改为 680ms 平滑缓动，活动卡片抬升增加独立过渡；Hero 内容列扩大并增加标题、描述、按钮、搜索框与快捷筛选之间的留白，移动端继续自动换行。`npm test -- --run` 通过，9 个测试文件、49/49 项；`npm run build` 通过；`git diff --check` 通过。

阶段 3 图片接入补充复验（2026-10-29，北京时间）：`npm test` 为 3 个测试文件、27/27 通过；`npm run build` 通过，Vite 转换 1789 个模块。35/35 个产品 ID 均能映射到本地 WebP 封面和来源记录，公开状态统一为“来源已披露、授权待核验”。本阶段没有使用真实 Key 发起付费智谱调用。

产品核验档案补充复验（2026-11-01，北京时间，`YAS-2026-0012`）：`npm test` 为 4 个测试文件、31/31 通过；`npm run build` 通过，Vite 转换 1791 个模块。桌面 1440px 和手机 390px 已检查产品深链接、参数表、编辑解读和证据列表。淘宝/天猫商品链接仍为 0/35 已核验，产品事实与图片授权状态没有因本次接入而升级。

人工核验表导入复验（2026-11-01，北京时间，`YAS-2026-0013`）：`npm run check` 通过，包含 4 个测试文件、32/32 项和 Vite 生产构建，构建转换 1792 个模块；`git diff --check` 通过。35/35 条核验表记录已导入名称、店铺身份、公司、商品匹配、规格、价格、商品链接、日期和状态，34/35 条产地由参数截图确认。Chrome 桌面 1440 × 3000、手机 390 × 3000 和产品深链接 HTTP 200 已复验。SUQQU 产地、FENTY 封面来源匹配及全部产品图片授权仍保留为可见风险。

GitHub 同步前复验（2026-11-04，北京时间，`YAS-2026-0024`）：`npm run check` 通过，包含 8 个测试文件、47/47 项和 Vite 生产构建，构建转换 2789 个模块；`git diff --check` 通过。构建仍提示 3D 异步块约 1.21 MB，`npm audit` 仍报告 `@fastify/static -> glob/minimatch` 依赖链中的 3 个中等级漏洞；两项均已记录为后续风险，不表述为已解决。

首页滚动动效完整提示词复核（2026-11-05，北京时间，`YAS-2026-0030`）：`npm test -- --run` 通过，9 个测试文件、49/49 项；`npm run build` 通过，Vite 转换 2859 个模块；`git diff --check` 通过。新增的首页 12 项精选轮播、动效生命周期回退和图片/设备失败路径均不改变产品事实或授权状态。真实移动设备触摸、GPU 开启环境的 OGL 透镜像素效果和 3D 实际交互仍需现场复验；构建仍提示 3D 异步块超过 500 KB。

首页轮播交互复核（2026-11-05，北京时间，`YAS-2026-0031`）：`FlexCarousel` 已按 4.5 秒间隔自动切换；点击、拖动、键盘、焦点和滚轮操作会短暂停止自动播放，离开轮播或交互结束后恢复。轮播根节点使用非 passive 原生 `wheel` 监听并调用 `preventDefault()`/`stopPropagation()`，同时对惯性滚轮做 420ms 节流，避免页面跟随滚轮移动或一次跳过多张。`ScrollFloat` 增加 GSAP 初始状态设置，并将三个首页标题的触发点提前到进入视口约 88% 处，使字符浮入在快速滚动时仍可见。验证仍以 `npm test -- --run`、`npm run build` 和 `git diff --check` 为准；真实触摸设备、GPU 开启环境的透镜像素效果仍需现场复验。

旧 `server/test-memory.cjs` 已归档，它会清空本地记忆且依赖已退出主流程的 `/memory`，不属于当前测试套件。

后续实施顺序与验收边界见 [AGENTS.md](AGENTS.md) 和 [FINAL-PROMPT.md](FINAL-PROMPT.md)。未经项目负责人确认，只推进当前明确授权的阶段。

### 2026-11-21 AI-R01 本地交付：待人工验收

上一轮规格追问修复已由负责人明确人工验收并正常推送，归档提交为 `ad9ffe60b4c54dff00689f977a4ebe74e1d79895`；2026-11-21 10:31:48（北京时间）实际远端已核对。本轮在 10:33:57 再次 fetch，确认 dev/HEAD/origin/dev 相同且工作树、索引、未跟踪列表为空后启动；10:50:47 复核远端未前进。以上为上一轮归档事实，不代表 AI-R01 已验收。

本轮问题编号为 `YAS-2026-0058`（聊天分流）、`0059`（商品定位/指代）、`0060`（画像误更新）。入口是主站“小Y智能选妆”聊天框。可依次发送“粉底怎么涂”“底妆出油怎么办”、兰芝15g原问题，以及“两款产品比较→后一款”，观察回答和偏好区；明确输入“我是干皮”才更新肤质，询问“这款适合干皮吗”不更新。无 Key 时推荐、知识和完整方案有受控降级；需联网的产品细节不能确认时明确说明。浏览器完全离线时仅保证基础推荐/基础方案，教程与事实不会被替换成推荐。

本轮限定 26 个文件，未修改工作台页面、方案生成算法、CSS、产品事实或依赖。新模块按分类、参数、商品定位、工具、回答划分；无存储副作用的 `profileUtils.js` 由前后端共用。已有最近 8 条消息中的商品 ID 随请求传递用于指代，不新增本地存储键、服务端记忆或数据保存范围。

验证：`npm test`（隔离配置）44 文件420/420；`npm run build`（隔离配置）1,873 模块通过，原大包提示保留；`git diff --check` 通过。`tests/browser/assistant-ai-r01.mjs` 和 `tests/browser/assistant-product-question.mjs` 使用真实本地 HTTP、生产页面、全新浏览器上下文和合成 provider。可复跑命令、失败记录、逐文件清单、人工验收步骤及未覆盖范围见[阶段交付记录](docs/stage-delivery-test-report.md#ai-r01-2026-11-21-待人工验收)。真实 GLM、真实检索、真实手机与公网部署未在本轮验证；有限规则和派生简称不能覆盖全部自然语言/版本，歧义会追问。

**当前工作树仅含本轮变更，待验收；没有暂存、提交、推送或新标签。** AI-R02/AI-R03 待实施，须在本轮人工验收和归档后另行授权。产品审计：本阶段无新增核验，继承上一条结论。

2026-11-21 11:20（北京时间）人工验收反馈追加，YAS-2026-0058：负责人发现“粉底和气垫有什么区别”在无Key环境转成推荐并追问肤质。服务端分类正确，但无对应知识条目时返回503；前端失败兜底又凭品类词误触发推荐。已限制本地推荐必须具有明确选购请求，并保留知识回答不可用时的服务端意图；有对应受控知识时仍可降级回答，没有对应资料且模型不可用时明确说明，不能承诺无Key回答所有知识问题。新增截图原问题的完整页面链路；全量432/432、构建1873模块、页面60/60和既有8/8通过。先前420/420、54/54为修正前快照，不代表覆盖此次失败。当前预览仍为无Key模式，刷新页面后重试；本轮保持待人工验收，未提交或归档。

2026-11-21 11:48（北京时间）第二次验收反馈追加，YAS-2026-0059/0058：“ysl粉底液怎么样”误列出气垫，追问“都可以”又丢失候选。已按品牌加明确品类定位；最近一条助手回复的候选可用“都可以”“粉底液那款”“第二款”继续，2–3款可一起比较，候选更多或选择不明确时仍澄清。商品概览展示现有品类、妆效、肤质记录及注意事项，不再对“怎么样”附加无关替换芯说明。没有新增画像/消息存储字段或产品资料。修正前7项回归失败且页面原样复现；修正后全量447/447、构建1873模块、页面64/64与既有8/8通过。11:47:24复核dev/HEAD/origin/dev仍为上述基线，11:48:38本地预览实际HTTP验证通过；刷新页面后重新发送原句，旧回答不会改写。当前仍为无Key预览，未验证真实GLM质量；仅含本轮变更，待人工验收、未提交或归档。本阶段无新增核验，继承上一条结论。

2026-11-21 12:46（北京时间）AI-R01继续排查，沿用YAS-2026-0058/0059/0060：修正教程/库外选购被商品词抢占、“多少钱/有几个色号/持妆多久”省略对象的追问、澄清选款后丢失原问题、临时肤质/预算/品牌条件未执行、第三人称与商品报价误写画像。临时条件与用户自述分别解析，在线与断网基础推荐按本次条件筛选；画像只保存明确自述和纠正。规则负责明确分类，已配置模型时恢复基于筛选结果/受控事实组织回答；无Key、模型超时或无效输出时明确降级，不再无条件将有Key的普通商品回答截断为模板。模型仅获得本次候选和已有最近8条消息；保存范围未增加。

本次先保留30项失败与页面“概览→多少钱”失败，后补充模型截断及边界失败记录；最终44文件492/492、构建1873模块、页面82/82、既有8/8与diff/范围核对通过。12:44:45重新fetch，dev/HEAD/origin/dev仍为 `ad9ffe60b4c54dff00689f977a4ebe74e1d79895`；12:46:03重启后的本地预览HTTP复验通过。当前预览仍为无Key测试模式，可用于验收定位、条件和降级，不能作为真实GLM语言质量验收；缺少对应知识时会明确无法回答。原447/64等结果保留为历史，问题与命令详见交付报告的新追加记录。四份文档已同步；仅含本轮变更，待人工验收，未暂存/提交/推送/打标签，未实施AI-R02。本阶段无新增核验，继承上一条结论。

### 2026-11-21 13:08 AI-R01 人工验收收尾（北京时间）

负责人在本次会话明确回复“人工验收完成”，确认现有 AI-R01、YAS-2026-0058/0059/0060 的 26 文件交付范围。按 `AGENTS.md` 13.2 的验收归档规则，在 dev 提交并正常推送本轮；不新增 ARCH 阶段或标签，不启动 AI-R02/AI-R03。历史失败及待验收记录保留。此条写入时状态为“已验收待归档”；新提交 SHA、实际远端 SHA 与完成时间由归档回执提供，后续文档同步可回填。

13:04:55 再次 fetch 和查询实际远端，dev/HEAD/origin/dev 均为 `ad9ffe60b4c54dff00689f977a4ebe74e1d79895`，ahead/behind 0/0、索引为空；归档前仅含本轮 18 个已跟踪修改与 8 个新增文件。验收后只更新四份允许文档，22 个代码/测试文件保持验收内容。重新运行相关测试 240/240、全量 44 文件 492/492、生产构建 1873 模块、1440×900 与 360×900 页面 82/82、既有规格追问 8/8，均通过；日志及合成截图位于忽略目录 `.qa/ai-r01/archive-20261121/`。入口与复现步骤仍见前述交付记录；没有以自动测试替代本次人工确认。

真实 GLM/搜索质量、实体手机与公网部署仍未验证；大包提示、无 Key 且知识缺失、未缓存离线封面及既有公开风险保留。本阶段无新增核验，继承上一条结论。

### 2026-11-21 AI-R02：产品事实与证据缺口（待人工验收）

AI-R01 实际归档回填：提交 `c4dbbb763c266dca009eabed8b4a9cd1ec125717`，2026-11-21 13:12:20（北京时间）核对远端 dev 一致、工作树干净，未新增标签。本轮 13:18:52 fetch 后从该干净基线开始；13:42 再次 fetch，远端未前进。沿用既有 ARCH 状态，AI-R03 未启动。

AI-R02 对应 `YAS-2026-0061/0062/0063`。新增 `server/knowledge/product-facts-schema.cjs`、`product-facts-adapter.cjs`、`product-facts-index.cjs`，在启动时从原产品与核验模块派生按产品 ID、版本/SKU、字段定位的事实及来源映射，不维护手工复制的第二套商品库。`server/services/assistant/fact-query.cjs` 独立选择字段和联网需求，`fact-answer.cjs` 区分资料事实、通用建议和无法确认的信息。规格、包装、正装、替换芯、组合套装和可用天数分别处理；15g 本身不证明其他包装内容。来源展示保留原日期、版本、SKU 缺失和记录限制，不把内部档案路径伪装成网址。

查询仅使用目标商品和所问字段；比较仅使用所选商品；推荐保留先筛选至最多三款再交给模型的边界。商品检索来源必须对应已有官方身份依据的直接链接及匹配版本；空结果、无 Key、超时、来源不合格、冲突或模型字段/数字/引用无效时，说明失败并保留有出处的本地记录。历史价明确不是实时价；本次搜索不写回正式产品数据。程序检查不能证明全部自然语言结论，也不能替代人工商品核验。

人工入口：[AI-R02 无 Key 本地预览](http://127.0.0.1:8788/) → “小Y智能选妆”。依次尝试“NEO 小方块气垫（哑光）的净含量是多少”“15g 是正装还是带替换芯，一个能用多久”“小金盒高光修容盘规格是多少”“小金盒高光修容盘最新价格是多少”；核对回答下的来源、原日期和限制。具体步骤、28 文件白名单、真实失败与验证命令见[AI-R02 交付报告](docs/stage-delivery-test-report.md#ai-r02-2026-11-21-产品事实与证据缺口待人工验收)。无 Key 预览不能验证真实模型或联网质量。

**当前仅含本轮变更，待验收；未暂存、提交、推送或打标签，无本轮提交 SHA/tag。** 本阶段无新增核验，继承上一条结论；新增的是对既有字段的读取与来源映射，没有新增转录或升级原产品结论。真实第三方服务、实体手机、公网部署及既有素材授权风险仍未覆盖。

### 2026-11-21 15:02 AI-R02 人工验收与归档收尾（北京时间）

负责人明确确认“是，验收当前 AI-R02 并归档”，对应当前28文件、YAS-2026-0061/0062/0063；状态为已验收待归档，授权在dev提交并正常推送。不将本次确认误套到已归档AI-R01，不开始AI-R03、不新建ARCH阶段或标签。历史待验收与失败记录保留；实际新SHA和远端核验结果由归档回执先行提供，后续同步回填。

15:00:34重新fetch：dev/HEAD/origin/dev/实际远端均为 `c4dbbb763c266dca009eabed8b4a9cd1ec125717`，ahead/behind 0/0、索引为空，20个已跟踪修改+8新增与白名单一致。收尾仅编辑四份文档，24个代码/契约/测试文件以SHA256快照核对保持验收内容。重新运行全量46文件552/552、构建1873模块、桌面1440×900和360×900的AI-R02页面42/42、AI-R01回归82/82、原规格追问8/8，全部通过；证据位于忽略目录 `.qa/ai-r02/archive-20261121/`。仍用合成provider和隔离数据，未读取真实Key或用户数据，未验证真实GLM/检索、实体手机与公网部署。原大包、离线未缓存图片及公开风险保留。本阶段无新增核验，继承上一条结论。


面部分析：从首页末尾进入 `/face-study`，或直接访问 `/face-study`。仅在已启用资源的环境可使用 MediaPipe 在浏览器本机生成关键点和面部表面；选择 PRNet 前需单独同意将本次照片交由 YasPretty 服务临时处理。两种引擎共用原有 3D 展示、68 点妆容规则、用户纠正交互和站内产品入口；点击「继续问小Y」后，相关提问可向本站发送有限的结构化特征摘要，不发送照片、原始关键点或网格。可手动纠正、清除摘要或离开小Y结束本次使用。默认显示资源未启用。仅在已有许可并通过离线校验时设置构建进程变量 `YAS_BUILD_LOCAL_VISION=1`。PRNet 需 Python 3.7、旧版 TensorFlow 和独立可运行 worker；本机环境使用 `.runtime/prnet/venv`，不随 Git 部署。Netlify Function 不能执行其 Python worker。旧实验说明保留为历史记录，不代表当前可在 Netlify 上运行。


### 2026-11-21 AI-R03：知识召回与复合问题（待人工验收）

AI-R02已验收并实际归档为`a45fbaa290b9c15419acaa7a11823c6250d2a52a`；AI-R03于15:24–15:25（北京时间）完成fetch与干净工作树核对后从该dev基线开始，16:11:49重新fetch未前进。原“已验收待归档”及旧阶段状态保留为历史快照。

本地AI-R03通过共用主题映射、同义问法和轻量词片检索选择完整知识，可明确无命中；复合问题逐项取商品事实、一般手法或联网证据，并列出未完成项。原方案复用相关知识，仍由原硬条件筛选商品，保留schema、最多一次结构修复及本地方案降级。仅助手响应适配和必要契约变化，工作台UI、首页、产品库/详情与CSS未改。

实际验证为47文件570/570、生产构建1873模块、桌面1440×900及360×900的AI-R03页面28/28、AI-R01回归82/82、AI-R02回归42/42、旧规格追问8/8。固定合成集首次16条保留样本有4条失败，已转回归并保留原结果；另外12条未用于逐条调规则。各维度分母、不可评分项、延迟和调用次数均单列，不能宣传为真实模型准确率。真实GLM/检索provider未获本轮调用授权、未运行，其质量与性能继续待验收。

人工入口：[AI-R03隔离无Key预览](http://127.0.0.1:61455/) → “小Y智能选妆”。可依次问“底妆浮粉怎么办”“先遮瑕还是先粉底？色号怎么选？化妆刷怎么选？”及“NEO 小方块气垫（哑光）净含量是多少；粉底怎么涂；小金盒高光修容盘最新价格是多少”。无Key最新价应明确无法确认；“脸上有破损怎么办；遮瑕怎么用”应保留停止使用和专业咨询，并暂缓继续上妆。工作台仍使用原入口生成/调整条件。该预览不能验证真实模型/搜索质量。

逐文件清单、完整复跑命令、失败与测量见[AI-R03交付报告](docs/stage-delivery-test-report.md#ai-r03-2026-11-21通用知识复合问题与方案知识复用待人工验收)，来源支持范围见[产品与知识审计](docs/product-data-accuracy-audit.md)。**当前仅含AI-R03未提交修改，待人工验收；未暂存、提交、推送或打标签，没有本轮SHA/tag。** 不改变ARCH状态，不宣称智能体生产就绪。本阶段无新增产品核验，继承上一条结论；通用知识页面的人工复核单独记录，图片授权和既有公开风险不升级。


### 2026-11-26 GitHub 同步授权与验证（YAS-2026-0064）

负责人明确要求“帮我把东西传到github上去”，本轮归档现有肤质观察（最多五轮）、男生妆容知识及配套测试和文档，共39个路径。此授权用于在现有dev提交和正常推送，不补记未发生的人工测试，不新建ARCH阶段、标签或Release。原阶段与失败证据保留。

19:35–19:37（北京时间）重新运行55文件704/704测试、1886模块生产构建、桌面1440×900与手机360×900肤质36/36及男妆30/30页面回归；构建仍有大于500 kB的分包提示。测试使用隔离环境和合成provider，没有调用真实GLM或联网搜索；真实服务质量、实体手机和公网部署不属于本轮验证。详情及基线见两份累计报告。本条写入时待提交/推送，实际提交与远端SHA以本次交付回执为准，历史待验收记录不代表本轮上传状态。

### 2026-11-26 路线选择续接修复（YAS-2026-0064，待人工验收）

本次基线为 `dev` / `origin/dev` 的 `6ccbe31fccb4b4d3b89546659888fa7b3c4ca256`，19:45:31 与 20:11:46（北京时间）fetch、实际远端核对一致。此前肤质五轮和男妆知识上传结果据此回填；不把上传授权等同人工体验验收。ARCH-14 保持 done，无新 current；本次无新增提交 SHA/tag，按本次要求保留未提交现场。

根因是路线原问题已在 question.initialQuery 中保留，但女生/通用路线缺少入门目标续接分支，原文重新分类后进入“我还不确定你的意思”的兜底。修复复用既有 guided-intake 和统一 API，新增小型 beginner-guidance 模块；目标及用时选择影响实际建议，直接回答退出，已知目标不重问。失败可重试原选择，提交中、过期及完成按钮不能重复发送；自由修改只影响本次条件，不把临时路线或观察写入画像。

验证：`npm test` 56文件744/744；`npm run build -- --config .qa/route-continuation-20261126/vite.config.mjs` 1886模块成功（隔离环境，原分包警告保留）；桌面1440×900与360×900真实生产页面/本机HTTP路线36/36、肤质36/36、男妆30/30。用法：小Y智能选妆 → “我想化妆” → “我是女生，按日常彩妆建议” → “简单日常入门” → “5分钟以内”。男生/通用、跳过、直接回答、自由输入和失败重试亦已回归。

详细文件清单、复跑命令、保留的失败、隐私及未覆盖范围见[交付报告](docs/stage-delivery-test-report.md#2026-11-26-路线选择续接修复yas-2026-0064待人工验收)。本阶段无新增核验，继承上一条结论；受控知识仍为28条/40来源。未新增商品资料、外部来源或依赖；真实GLM/搜索质量、实体手机、公网部署未新增验证，完整眼/唇教程仍缺资料。未修改比赛视频，不把本地自动通过描述为已上线或人工通过。

2026-11-26 21:00默认开发入口补记：已恢复5174开发服务并重启8787网关加载本次修复；[5174体验入口](http://localhost:5174/)真实点击“我想化妆→女生路线→简单日常入门→5分钟以内”已返回实质建议，127.0.0.1:5174的同源代理也已验证。修改服务端CJS后需重启npm run dev:ai，前端热更新不会自动重载后端。此为本地运行验证，不代表人工验收或公网部署；当前修改继续未提交。

### 2026-11-26 21:48 建议后“然后呢”续修（YAS-2026-0064，待人工验收）

沿用上述未提交现场；21:29开始及21:48复核fetch，dev/HEAD/origin/dev和实际远端仍为 `6ccbe31fccb4b4d3b89546659888fa7b3c4ca256`，arch-stage-14未变化。原最终建议没有携带进度，省略主语的追问重新进入通用分类；现由 `server/services/assistant/beginner-guidance.cjs` 接续，新增共享 `src/features/assistant/beginnerContext.js` 负责有限追问识别及紧邻旧回答兼容。`beginnerContext`经schema、API适配及Hook沿既有消息传递，原路线/目标/用时/条件和最近步骤保留；四段补充之外的条件修正仍由有界快照保留。没有新增依赖、存储键或长期画像。

最终`npm test`为56文件760/760，隔离envDir的`npm run build`为1887模块通过，原大包提示保留；真实生产HTTP页面路线48/48、肤质36/36、男妆30/30，覆盖1440×900及360×900。刷新、追问失败重试、条件修正、旧版失败恢复、完成收束和话题切换已验证；后端已重启，21:47默认5174同源HTTP全链路返回底妆→眉毛→可选重点→定妆→结束。两份累计报告保存失败及复跑证据，AGENTS无须更改。

体验：[5174](http://127.0.0.1:5174/) → 小Y智能选妆 → 我想化妆 → 任一路线 → 底妆怎么上 → 然后呢。紧邻旧版入门回答/一次旧失败可以直接追问；若后来已切换到别的话题，请明确重新说要学的内容，系统不会跨话题恢复旧进度。完整眼线、眼影分区、腮红定位和唇形教程仍缺资料；真实GLM/检索质量、实体手机和公网部署未新增验证。现场旧斑点回答可见缺少来源支持的护理推断，已记录为独立回答路径风险，未改写用户历史消息。本阶段无新增核验，继承上一条结论。未暂存、提交、推送或打标签。


### 2026-11-26 22:14 天气与联网续修（YAS-2026-0064，待人工验收）

已核对默认5174代理正常。石家庄天气原失败为Open-Meteo请求超过8秒；现只对连接/读取超时、429和5xx最多重试一次，地名解析和预报共用重试预算，总时限默认约16.25秒。数据异常或持续失败仍明确不可用，不填造实时数值；沿用原有天气provider，不新增核心天气API。

库外联网请求从自然语言中移除检索指令/来源格式要求，把“今天/今日”转为北京时间日期并限制当日检索；今日结果没有可核验日期时不交给模型冒充今日事实。显式“联网搜索”可直接进入搜索流程。真实联调发现模型即使有来源仍会声称不能联网、编造新闻标题/链接，因此库外检索回答改为经schema及原文连续片段校验的来源摘录；标题、链接和编号由实际搜索结果生成。无效模型输出或超时回退搜索摘要，coverage标为partial；来源质量、相关性和事实仍需独立核验。商品事实继续走原受控证据流程。

22:13最终全量57文件791/791，生产构建1887模块通过（原大包警告保留）。真实5174天气及联网HTTP、1440×900/360×900页面输入和来源展示通过；“人工智能的定义”返回校验后的原文摘录，“今日科技新闻”取得来源但模型摘录未通过，按真实摘要降级。详细失败、文件、复跑命令与覆盖边界见两份累计报告。用户原5174会话保持，UI检查使用独立5184测试来源。

体验：[5174小Y](http://127.0.0.1:5174/) → 重新发送“今天石家庄天气怎么样”或“帮我联网搜索人工智能的定义，并给出来源”。旧失败消息不会自动改写。基线/远端仍6ccbe31，ARCH-14 done、无新current；改动未提交、未推送，无新增SHA/tag。AGENTS/FINAL-PROMPT目标无须因本次修复改写。


### 2026-11-26 22:23 人工验收及GitHub归档（YAS-2026-0064）

负责人明确回复“人工审核完毕，上传到github上”，确认本轮路线选择、建议后追问、天气和联网修复，授权当前34路径在dev提交并正常推送。原待验收记录为历史现场，保留失败与限制；不将本次确认扩展至其他任务的独立验收。

22:21:24北京时间fetch及实际远端核对仍为6ccbe31fccb4b4d3b89546659888fa7b3c4ca256，arch-stage-14对象与指向一致且未变化。沿用刚完成的最终57文件791/791、1887模块构建及桌面/360px真实天气与来源摘录验证；本轮仅补验收和版本记录，无新增功能修改。原大包、第三方波动、来源质量及产品/素材风险保留。ARCH-14 done、无新current；本次不是新架构阶段，不创建标签或Release、不删除分支。

本条写入时待提交/推送，实际提交SHA及远端匹配结果由本轮交付回执给出，后续同步可回填；仅正常推进dev，不改写历史。QA截图/日志、私有配置和用户数据不纳入提交。

### 2026-11-27 18:53:50 小Y先回答优化提交（YAS-2026-0065，北京时间）

负责人已明确授权“先把现在所有的优化提交到github上去”。本次归档先回答与按需追问、无性别路线、上下文条件修正、话题切换、卡粉知识匹配和结构化DialogueDecision；同时同步运行提示词与当前说明，原历史记录保留。ARCH-14保持done，无新的current或阶段标签。基线及开始核验的远端均为3fdf17ecb816fad0ed888a7d468fa92fde4cfdcd；写入时待提交/推送，实际SHA及远端匹配以本轮交付回执为准。

最终npm test为57文件769/769，npm run build为1887模块通过，git diff --check通过；既有大包提示保留。本轮没有重新运行浏览器脚本、实体手机、真实GLM/搜索或公网部署验证，不把上传授权等同人工体验验收。“智能服务当前不可用”的反馈仍待定位，提交代码不等于已修复线上或本地运行环境。本阶段无新增核验，继承上一条结论；产品和素材风险不升级，详见两份累计报告。

### 2026-11-27 小Y商品对比降级续修（YAS-2026-0065，待人工验收）

本地问题已定位：此前服务未启动是连接失败的一层原因；恢复服务后，“兰蔻持妆粉底液和迪奥锁妆柔雾哑光粉底液有什么区别”仍被8秒商品回答时限截断，且中文品牌/双语简称匹配错把兰蔻定位到雅诗兰黛。此次在dev基线e3985bf9aaddb88cef31e9b53b8648e9729b2af2上修正品牌范围、双语名称和对比顺序；商品名称中的“持妆”不再被误当作单独持妆时长提问。商品回答采用更短的专用提示，单次20秒有界超时；概览对比由GLM选择比较维度，schema校验后用原站内值生成共同点/差异/注意事项，不让自由文本虚构效果差异。无配置、上游失败、超时或无效输出仍明确降级。

最终npm test为58文件794/794，npm run build成功（1887模块，既有大包警告）。重启后通过5174代理的真实GLM原句请求200/model，单次1733ms；生产页面1440×900与360×900原句/倒序比较和兰蔻详情打开已验证，控制台未见error。单次时延不代表性能基准，实体手机/公网未验证。

体验：刷新 http://127.0.0.1:5174/ → 小Y → 重新发送截图中的问题。历史回答保持原样。当前本地待人工验收，未暂存、提交、推送或打标签；不新建ARCH阶段。产品数据无新增核验，原pending/blocked及素材授权风险继承。详见两份累计报告。

### 2026-11-27 19:48 人工验收与dev归档授权（YAS-2026-0065）

负责人在本次会话明确回复“人工核验完毕，上传到github上”，确认本轮商品对比降级、品牌/双语名称识别与受控比较输出修复通过人工验收，并授权这9个路径在dev提交、正常推送。当前状态为已人工验收、执行归档；上文待验收与失败记录保留为历史现场。ARCH-14保持done，无新的current，本次不新建或移动阶段标签、不创建Release、不删除分支。

19:48:32北京时间重新fetch核对：dev/HEAD/origin/dev及实际远端均为e3985bf9aaddb88cef31e9b53b8648e9729b2af2；暂存区为空，9个路径全部属于本轮已确认范围。arch-stage-14对象2e09f6ffc64b6f742e62caf0de5971f2feb63f01→f65780588b96de71c8ff79c81c2a9c333fa266f5与远端一致。归档包含server/services/assistant/{product-resolver.cjs,fact-query.cjs,response.cjs,comparison-answer.cjs,product-comparison.test.js}及README、本计划、阶段报告、产品审计共4份文档；没有其他工作区内容。

运行代码保持19:44最终验收版本，本轮仅追加人工确认与归档记录；沿用58文件794/794、1887模块构建、diff空白检查、桌面1440×900/手机360×900页面及最终真实5174原句1638ms的证据，不声称重新测试。既有构建大包提示、第三方波动、真机/公网和其他品牌别名覆盖限制保留。本阶段无新增核验，继承上一条结论；人工验收不升级产品事实、图片授权或独立实测状态。

本条写入时待执行提交/推送，实际提交SHA和远端核对由本次交付回执提供，后续文档可回填；不为回填改写历史。提交及推送前再次fetch，正常推进dev；后续按实际提交与依赖使用revert保留追溯。


### 2026-11-28 小Y通用兜底调整（YAS-2026-0065，待人工验收）

未命中现有业务规则的请求直接进入 external_question，复用现有模型调用，结合当前问题和最近八条对话自然回答；不再调用不确定意图的二次分类，也不返回固定功能菜单。通用回答不注入美妆路线问卷，只有确实缺少必要信息时才针对性追问。产品指代、比较对象、城市等业务澄清和既有安全、知识、推荐、方案、联网流程保留。模型未配置、超时或失败明确提示不可用，不伪装为成功。

本次在 dev 基线 b9edf94bb7859a1787982a198bd04088b0dfbe1c 上实施，已获方案修改确认，尚未人工验收、提交或推送；ARCH-14 保持 done，无新的 current/tag。实际仅修改三处服务端运行文件及对应测试/文档，无新 API、依赖、存储或 RAG 重构。全量59文件801/801通过，构建1887模块成功（原大包警告保留），1440×900与360×900生产页面/HTTP共14项通过。使用合成provider，不代表真实GLM措辞质量、实时搜索、真机或公网验收。完整命令、失败记录和限制见[累计交付报告](docs/stage-delivery-test-report.md)。


2026-11-28 00:35截图反馈补记：默认本地8787曾未重启、继续加载旧兜底；现已重启并通过5174真实GLM抽样确认通用回答入口生效。但知识无匹配仍直接返回资料不足，真实通用回复存在过长及违背“不画眼线”限制的问题，当前人工验收未通过，不能将此前合成测试当作回复质量验收。后续规则/提示词修改待负责人确认，详见累计交付报告同时间记录。


### 2026-11-28 美妆知识无匹配与排除项续修（YAS-2026-0065，待人工验收）

普通美妆问题命中知识意图但没有相关条目时，转入既有external_question，使用当前问题与最近八条对话生成回复；有相关知识但本轮预算不足时继续标记unavailable，不借兜底绕过预算。已有引导与安全分支、商品事实、比较、推荐、完整方案和联网流程保留。通用回复使用独立短提示，保留产品事实、来源、隐私与安全边界；默认一个简短中文段落、最多两个相关建议，尊重“不想/不要/不接受”的当前限制，不用内眼线等变体绕过，不主动展开全妆或购物清单，不补造功效或声称修改/保存工作台方案。

本轮获负责人确认后完成续修，前述00:35问题记录保留为历史。默认5174和8787已加载新版本；全量59文件807/807，构建1887模块成功（既有大包警告），生产页面桌面/360px合成provider24/24通过。通过5174真实GLM抽样六句均external_question/model，先前资料不足、固定菜单及内眼线问题在本次样本未复现；这不保证所有模型输出质量，仍需人工验收。无新依赖/API/存储/RAG重构，未提交或推送，完整证据及中间失败见累计报告。


### 2026-11-28 01:00 本次兜底修复上传授权与收尾（YAS-2026-0065）

负责人明确要求“把本次修改上传到github上去”，授权本次兜底修复、知识无匹配续接、排除项提示及对应测试/文档在dev提交并正常推送。该上传授权不补记未发生的逐项人工测试；前述失败、待人工验收与真实模型限制保留为当时记录。ARCH-14保持done，无新的current，不新建/移动标签或Release，不删除分支。

00:59:32北京时间fetch核对，dev/HEAD/origin/dev/实际远端均b9edf94bb7859a1787982a198bd04088b0dfbe1c，索引为空；arch-stage-14对象2e09f6ffc64b6f742e62caf0de5971f2feb63f01→f65780588b96de71c8ff79c81c2a9c333fa266f5与远端一致。仅提交本次14个路径；knowledge-answer.cjs既存末尾换行删除继续保留在本地，不纳入提交。临时QA、截图、运行日志、构建产物和私有配置不提交。

运行代码及测试保持00:48最终验证版本，本轮仅补上传授权和当前版本说明；沿用59文件807/807、1887模块构建、合成provider页面24/24、真实GLM六句HTTP及桌面/360px四句页面抽样证据，不声称重新测试。提交前复核白名单、差异空白、文档链接与暂存内容；原大包警告和模型随机性、实体手机/公网及完整方案质量限制保持。

本阶段无新增核验，继承上一条结论。商品、价格、图片、评分、来源和授权未变，上传不升级产品事实或素材许可。新增通用回复仍不能替代受控知识、商品核验或实时来源。

本条写入时提交/推送尚未执行，实际SHA及远端匹配结果由本次交付回执提供，后续文档可回填，不为回填改写历史。提交与推送前再次fetch，正常推进dev；后续回退依实际提交及依赖使用revert，不修改旧tag或历史，不恢复浏览器数据、环境变量及外部服务状态。


### 2026-11-28 小Y普通文本回复显示（YAS-2026-0066，待人工验收）

小Y所有来源的回复及旧助手消息统一显示为普通文本，覆盖模型、联网搜索、知识库和本地结果；常见格式标记会清理，来源编号/可读链接、独立来源列表和真实产品卡保留。用户原话和本地历史记录不被改写或清除。全量测试59文件812/812、生产构建1887模块、桌面1440px/手机360px合成 provider 页面26/26通过。真实 GLM 与联网来源未在本轮验证；当前本地未提交、待人工验收，无新 SHA/tag。


### 2026-11-28 小Y修复提交授权（YAS-2026-0066/0067）

本会话的小Y普通文本显示、肤质识别及选品承接、提问措辞修复已获明确提交和推送授权；历史验证与局限见累计交付报告。此归档不包含另一任务的移动店景改动，不新增阶段标签。实际提交和远端SHA由交付回执核对。
### 2026-11-29 小Y智能体优化第二阶段（YAS-2026-0070）

本阶段核心自动测试和构建通过，但浏览器回归未通过，待人工验收。小Y通过独立版本化匿名 `TaskState` 承接当前任务：保存任务标识与修订号、进行中/等待补充/暂停/结束状态、服务对象、目标、条件及其来源/作用域/修改轮次、经服务端复核的当前商品顺序、待追问、引导进度和最多一个可恢复快照。连续修改预算、妆效、场景、肤质或排除品牌时只更新明确变化；术语插问和当前商品指代保留任务；暂停、恢复、朋友场景、撤销排除项和失败重试均经过统一状态转换。前端通过版本化任务存储保存匿名快照，旧消息与画像格式保持兼容，损坏或未知版本只恢复可验证信息，不清空聊天；服务端只校验本轮快照，不写共享用户记忆。请求响应带会话、尝试和状态修订保护，过期成功、失败或 finally 不得覆盖新任务，清除数据会使在途响应失效。

本阶段使用合成 provider 和受控产品数据验证，不代表真实模型、实体手机或公网部署质量。完整浏览器回归脚本在当前环境等待 `/api/assistant` 超时；手动生产页导航和“我想化妆”单次请求取得 HTTP 200 并显示引导，不能替代整套浏览器回归。详细边界见[第二阶段累计报告](docs/stage-delivery-test-report.md)。

2026-11-29 08:46（北京时间）负责人已完成第二阶段人工审核并授权上传到 GitHub。阶段二按当前工作区验收结果归档：自动测试与构建通过，浏览器整套回归超时这一限制保留，不表述为浏览器全量通过；实现提交 `cf5a7c6ffe47f3ec4f5b65acefe89a40c9e24b55` 已推送至 `origin/dev`，远端核对一致。当前不启动第三阶段。
