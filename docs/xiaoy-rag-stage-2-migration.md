# 小Y RAG 阶段 2 · 迁移、审计和回退

2026-12-21 北京时间，R.111，done / 人工验收通过。依据 [架构与文件表](xiaoy-rag-stage-2-architecture.md)、[阶段 1 知识矩阵](xiaoy-rag-knowledge-coverage.md)和[商品覆盖](xiaoy-rag-product-field-coverage.md)。未改受控原文、商品与核验表，不需导入数据库。命令和失败证据见[验证报告](xiaoy-rag-stage-2-validation.md)。

## 本地审计结果

| 对象 | 原始 | 映射后 | 统计方法 |
|---|---:|---:|---|
| 文档 | 35 | 35 | beauty-entries 合并后的正式 ID，全部可读 |
| 片段 | 未单列 | 215 | 文档内按字段和原下标建立，孤立 0 |
| 知识来源 | 45 | 45 | 45 个 URL，44 个 ID 被引用，1 个保留未关联 |
| 文档与来源关系 | 73 | 73 | 按每篇 referenceIds 累加 |
| 文档登记证据 | 未单列 | 73 | 全部 pending，保留 scope |
| 直接片段支持 | 未单列 | 0 | supportLevel 为 chunk |
| 有已核证据的断言 | 未单列 | 0 | getSupportedClaim 可返回的记录 |
| 待复核断言 | 未单列 | 119 | 编辑整理 88、研究观察 9、安全边界 22 |
| 商品及字段 | 111 × 28 | 3108 | 默认版本，每件每字段一次 |
| 商品档案来源 | 分散记录 | 440 | 既有记录 ID 去重，含内部资料，另于知识来源统计 |
| 商品证据关联 | 分散记录 | 1832 | 1417 条字段级、399 条未确认、16 条冲突 |
| 无效记录、孤立片段 | 未单列 | 0、0 | 结构及关系校验，不评价原文真实程度 |
| 新增外部事实、商品、图片或授权核验 | — | 0 | 未访问原站点 |

知识清单 ready，35 + 215 + 45 + 73 = 368 条允许读取的文档、片段、来源及登记。119 条待复核断言不可作已核结论。商品图单列。0 ERROR、16 WARNING、1 INFO，商品校验 errors 为空。两次内存构建的数据及去掉 builtAt 的清单深比较相等，exactEntryRoundTrip 和 exactSourceRoundTrip 均为 true。

- 知识索引 SHA-256 为 `e65c28383233bb80f13bc30b6189dd7343454b107ebac9c6927461bf124f919a`，版本前缀 knowledge，构建器 knowledge-builder.v1，契约 knowledge-schema.v1。
- 默认商品字段图 SHA-256 为 `e8ea4477e54ffeb5e434fb49e7860f0d004db3aefbd4ba5ffa0d800e0abe0d16`。哈希只标识局部输入及派生结果，不能代替 Git 版本或外部核验。

## 往返规则

1. 导入原 beauty-entries 和 reference-sites，保留男生、五官、研究、步骤进阶等条目的旧 ID、知识版本、标题、关键词、原数组及显示顺序。conditions 映射 applicableConditions，原有排除条件原样继承，未结构化的否定句仍在原文内。缺少结构化排除项用空数组，不推定没有禁忌。未知创建、更新和发表日期保持 null。
2. 知识 reviewedAt 仍为内容复核日期。站点旧 reviewedAt 沿用原响应的 accessedAt 含义，未再次访问。独立来源复核需 sourceReviewedAt。旧站点版本由标题、URL、发布方、访问日期和范围生成。全部知识来源核验和再利用授权保持 pending，商业资料按商业来源登记。
3. 按 opening、conditions、techniques、limitations、safetyBoundaries 顺序映射。分别为引言 8、条件 35、操作与说明 97、局限 53、安全 22。97 个单元含连续步骤 56、手法 16、解释 15、研究观察 9、补救 1。保留完整原数组项，男生研究 mens-makeup-evidence 的前两项合并，以免设计与统计结果脱离。五官按原类型与操作组拆分，保留角度、光线和偏好限制，无固定字符截断。
4. 片段 ID 由文档 ID、字段、起始下标组成，sourceLocator 保存字段、起点和跨度，sequence 表达顺序。插入或重排可能移动同篇下标，须更新版本并复核 supportReview。文档哈希不符拒用旧复核，不影响无关篇目。不附会页码、摘录或逐句出处。每个操作组及安全单元建立一个待复核候选，条件和局限随片段取得。
5. 旧来源只生成 ref 登记，不向子片段复制证据 ID。按 getRelatedSources 判断当前可用登记。逐篇测试核对原文、条件、排除、声明、版本、日期、顺序、相邻片段、安全数组共享及来源。被撤回条目的审计数据仍保留，生产读视图不返回。当前正式资料没有隔离项。
6. 历史空安全数组共 14 篇，完整 ID 见审计输出 legacy_empty_safety 和 integrity.cjs 的 historicalEmpty。逐条保留告警，不补写。其余两项告警是 zhu-eyebrow-control-perception-2019 的 HTTP 地址及 pending_claims 汇总。未引用的 zeng-brow-preference-2024 记 INFO，不删除或任意挂接。阶段 3 先查证来源、原文与适用范围，阶段 7 再逐句核对回答。

## 商品与证据边界

- R111-03。resolveProductVariant 区分默认、显式 SKU/版本、未指明的其他版本、未找到和身份冲突。无匹配不得借用默认记录，身份冲突不能发链接。当前显式默认 SKU 0 件，72 件具备原受控直链资格，不承诺在售。受控链接继续校验淘宝或天猫官方旗舰店、商品身份、日期和具体 URL。无匹配时字段未知且无购买来源，默认价格仍为历史参考价。
- R111-08。沿用 recorded 1025、pending 392、unknown 1663、conflict 28。unknown 中缺失 1424，按品类不适用 239，沿用原覆盖规则且只细分空值。持妆 80 缺失、30 待核、1 冲突，没有已确认时长。没有从空值推断 0 或低于目标。原评分及页面仍可能显示 null 小时。
- 1832 条关联中，字段级 1417 = 1025 既有记录 + 392 待核。另有 399 个未知字段和 16 个冲突字段可追溯档案，其余 1264 个未知和 12 个冲突字段没有来源边。关联数不等于已核事实数。旧 verifiedAt 可能仅指档案日期，须同时看 status。
- R111-10。文档登记、入选上下文、断言支持和最终引用分开。K022 已命中但没有回答出处，保留旧失败。
- R111-11。111 件商品图片授权 pending。fenty-pro-filtr 和 loreal-paris-single-eyeshadow 保留 blocked_missing_original_image_source，后者仍能进入无条件推荐。保留原推荐、色号、购买与展示状态差异，不提升公开资格。来源披露和删除联系责任继续适用。

## 维护和回退

在仓库根目录执行以下只读检查。逐篇审计包含原始与当前来源 ID、版本、片段数和内容哈希。

```powershell
$env:NODE_OPTIONS='--require ./scripts/xiaoy-rag-isolate.cjs'
npm.cmd run knowledge:validate
npm.cmd run knowledge:build
npm.cmd run knowledge:audit
node -e "const r=require('./server/knowledge/knowledge-index.cjs').knowledgeStore.read().repository; console.dir(r.getContext('mens-natural-brows:techniques:0'),{depth:3})"
git show --no-patch --oneline 91eb551
git diff --name-status 91eb551
git ls-files --others --exclude-standard
```

- 已验收回退点为 dev 的 `91eb551ef64a5d85450de9ed3b261b0158adaefd`，阶段 0 为 `5fd8854`。交付待验收时未提交、打标签、暂存或 stash。变更文件见架构表，未跟踪文件须单独核对。工作树本身不提供本阶段的可恢复版本。
- 如需撤销未提交现场，先确认归属、保全后续用户修改并取得具体授权。只恢复本次已跟踪差异，单独处理本轮新增文件，保留累计证据及原始资料。可从已验收提交隔离导出服务代码复跑合成评测，本轮已这样核对 187/250，未切换或回写 dev。
- 将来归档后需记录实际提交、检查后续依赖，从新到旧用 git revert 创建可审计反向提交。回退前先核对后续撤回、失效及安全限制，不能让旧版本恢复已撤销的资料或默认 SKU 错链。若不能保留限制，先停用相应能力。重启全部进程，重跑目标版本适用的知识、商品、API、浏览器与构建检查，记录前后 SHA 和失败。无数据库或客户端迁移需要逆转。Git 不恢复本地会话、环境变量或第三方状态。
- 本阶段归档提交信息为 `【问题】R.111 小Y知识来源与商品字段缺少统一证据契约 【修改】接入只读知识索引和商品证据映射，补充生命周期与回归验证`。2026-12-21 负责人已确认验收并授权正常推送 dev，实际 SHA 以推送回执为准。
