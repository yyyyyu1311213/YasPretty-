# R.111 阶段 3 · 证据复核台账

2026-12-21 北京时间，dev 基线 a126719，当前工作树待人工验收。核对者为本轮执行智能体。未虚构独立审阅者。逐项复查时用[来源登记](xiaoy-rag-stage-3-sources.md)的 URL 找到下表定位，比较原页操作、条件和限制。无权限或存在分歧时暂停相应支持。商业教程只支持其教法，研究结果不推断个人效果。安全规则仍可收紧操作。

## 如何判断支持

- document 221 条，沿用 73，新增 148。ref 只表示整篇关联，不为其中的主张背书。chunk 16 条中 14 条属于旧文，其余是眼周条件和唇线修补的有限范围。claim 91 条均为一条支持对应一条断言。计 328 条 Evidence，直接支持涉及 107 条关系，不能把它们算作 107 条完整断言。商品 field 本索引新增 0。无证据的断言按 pending 保存，不另造 unconfirmed 关系。正式 conflict 和已撤回均 0。
- 例如 liner-start 的第一步可回查 loreal-liner 第 2 节点连眼线。支肘和检查线条是编辑建议。AAO 提供眼部安全背景，未将其登记为点画手法依据。strip-off 只核普通条状假睫毛已松动后的外端取下，不能用于嫁接或不明胶。eye-contrast 仅限原实验。brush-wash 是普通刷具，不能套给粉扑或随意外推到患病者。
- [原始绑定](../server/knowledge/references/support.json)冻结文档哈希、关联前片段哈希、来源版本、ID、定位和范围。[supportReview](../server/knowledge/references/support.cjs) 只读取这些值。claim 由片段正文确定，声明必须与所指片段完全相等。挂接后的片段哈希还包括证据 ID，不能直接拿它冒充复核时的哈希。每次修订要保留原版，重新查看变动处，记录新旧摘要与理由，再单独更新对应记录。禁止整批自动刷新。阶段 2 没有旧直接支持，首次绑定的基线见原 dev 提交。复访前的来源记录仍在 reference-sites.cjs 和其引入的历史模块。
- [构建器](../server/knowledge/knowledge-index.cjs)和[校验](../server/knowledge/integrity.cjs)拦截错位。旧绑定遇文档或片段变更时报错。来源版本、冲突、撤回、过期或授权拒绝使相关支持无法进入有效视图，依赖其支持的文档隔离。检查原始 data 可能看到旧记录，判断可用性必须查询 repository。复核前应撤下失效绑定，让重建的断言保持 pending。网页远端变更不会被离线索引自动发现。哈希只检查已登记内容是否改变，无法判断错引、原文语义或授权。
- 1,307 条可用记录覆盖各类实体，295 条不可用均为待复核断言。待核断言不能通过 getSupportedClaim 读成已核。旧兼容回答仍可以展示整篇的编辑建议、安全规则和文档来源，尚不具备逐句标识或自动审查每一句的能力。

## 分母与状态

| 断言 | 合计 | 已核 | 待核 |
| --- | --- | --- | --- |
| 旧编辑 | 88 | 2 | 86 |
| 旧安全 | 22 | 0 | 22 |
| 旧观察 | 9 | 0 | 9 |
| 新编辑 | 177 | 88 | 89 |
| 新安全 | 89 | 0 | 89 |
| 新观察 | 1 | 1 | 0 |
| 全部 | 386 | 91 | 295 |

新增 267 条中，89 篇各一条直接支持，第二条操作和安全边界各 89 条待复核。按已核 91 条的来源分，商业 79、机构 9、编辑或技术手册 2、学术 1。独立专业人工审核全部待办，不能把本轮对应原文核对称为人工批准。

历史 119 条按主因互斥归类。直接支持 2、部分支持 13、仅文档登记 12、编辑建议 60、研究观察 6、安全边界 20、访问失败 6。两处剃须定位对应同一片段。部分支持、访问失败先于内容类型归类，故主因与上表类型分母不同。没有确认不再适用或存在直接冲突的条目，各 0。除直接支持外 117 条需进一步判断。不能将访问失败直接改为已撤回。未核风险包括旧商业教程时效、海外资料外推、实验摘要条件和第二步的补救方向。

## 旧断言逐项盘点

| 断言ID | 原知识中的中文陈述 | 类型 | 主因 | 状态 | 处理依据 |
| --- | --- | --- | --- | --- | --- |
| claim:mens-natural-routine:techniques:0 | 先明确想修饰的位置：肤色不匀、局部暗沉、眉毛空隙或轮廓；皮肤原有纹理无需全部遮掉。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:mens-natural-routine:techniques:1 | 先少量底妆并局部遮瑕，检查鼻翼、胡须和下颌边缘的积粉；再梳眉，只补稀疏处。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:mens-natural-routine:techniques:2 | 想增加立体感时再少量晕染阴影，容易泛油的位置按需薄定妆；最后在自然光下查看边界，决定是否需要继续叠加。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:mens-natural-routine:safetyBoundaries:0 | 如有红肿、刺痛、破损或明显不适，先停止使用并咨询合格专业人员，暂不继续上妆。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据 |
| claim:mens-natural-base:techniques:0 | 先比较接近面部肤色的颜色，少量从面中向外铺开；不需要覆盖的区域可以少涂或跳过。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:mens-natural-base:techniques:1 | 局部暗沉或眼下只点少量遮瑕，轻拍并晕开边缘，避免为遮一处而把全脸加厚。 | editorial | 部分支持 | pending | 定位只覆盖部分操作，整条待核 |
| claim:mens-natural-base:techniques:2 | 检查眉毛、胡须和胡茬中是否残留粉底，轻轻清理积粉，并把下颌边缘晕开；出油处按需少量定妆。 | editorial | 部分支持 | pending | 定位只覆盖部分操作，整条待核 |
| claim:mens-natural-base:safetyBoundaries:0 | 如有红肿、刺痛、破损或明显不适，先停止使用并咨询合格专业人员，暂不继续上妆。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据 |
| claim:mens-natural-brows:techniques:0 | 用眉刷梳开眉毛，先看原有走向和真正稀疏的位置，不急着重画整条眉。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:mens-natural-brows:techniques:1 | 按毛发生长方向，用短而轻的笔触少量补空隙，再梳散边缘；眉毛本来浓密时可以只梳理。 | editorial | 部分支持 | pending | 定位只覆盖部分操作，整条待核 |
| claim:mens-natural-brows:techniques:2 | 需要固定毛流时可少量使用眉部定型产品；退远看左右眉的整体平衡，不必追求完全对称。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:mens-natural-brows:safetyBoundaries:0 | 保持眉部工具清洁，不共用；眼周或眉部出现红肿、刺痛或破损时停止使用并咨询合格专业人员。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据 |
| claim:mens-subtle-contour:techniques:0 | 先在稳定光线下看自己原有阴影，再选择想强调的位置；颧骨下方、太阳穴、下颌或鼻侧都只是可选区域，无需全部画满。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:mens-subtle-contour:techniques:1 | 先取少量修容，轻轻晕开边界，观察正面与侧面；边界明显时先晕淡，再决定是否加深。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:mens-subtle-contour:techniques:2 | 鼻侧不必从眉头连画两条深线，也不必固定加高光；先少量试画并比较整体效果，觉得自然即可停下。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:mens-subtle-contour:safetyBoundaries:0 | 如有红肿、刺痛、破损或明显不适，先停止使用并咨询合格专业人员，暂不继续上妆。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据 |
| claim:mens-skin-variation:techniques:0 | 按自己日常的出油、紧绷、起皮和不适感选择护理，男生也可能偏干、偏油或分区不同；敏感与出油多少应分别观察。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 rahrovan-skin-2018 |
| claim:mens-skin-variation:techniques:1 | 使用温和洁面和温水，按需保湿，并做好防晒；剃须刺激也应作为单独的使用条件。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 rahrovan-skin-2018 |
| claim:mens-skin-variation:techniques:2 | 一篇纳入57项研究的综述讨论了皮脂、厚度等群体差异；结果还受年龄、部位、环境和测量方法影响，不能据此判定某个人的肤质。 | research_observation | 研究观察 | pending | 样本、操作或外推限制需要逐项核对。未取得 rahrovan-skin-2018 |
| claim:mens-skin-variation:safetyBoundaries:0 | 如有红肿、刺痛、破损或明显不适，先停止使用并咨询合格专业人员，暂不继续上妆。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据。未取得 rahrovan-skin-2018 |
| claim:shaving-and-makeup:techniques:0 | 剃须前先润湿、软化胡须，顺着毛发生长方向轻轻剃，不拉紧皮肤，也不在同一处反复追求贴根。 | editorial | 部分支持 | pending | 定位只覆盖部分操作，整条待核 |
| claim:shaving-and-makeup:techniques:1 | 保持剃须工具清洁并及时更换变钝的刀片；整理后先观察是否有刺激或破损。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:shaving-and-makeup:techniques:2 | 如果皮肤完整且没有不适，可按平时耐受情况少量上妆；不要用厚遮瑕掩盖剃须后的不适。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:shaving-and-makeup:safetyBoundaries:0 | 如有红肿、刺痛、破损或明显不适，先停止使用并咨询合格专业人员，暂不继续上妆。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据 |
| claim:makeup-hygiene:techniques:0 | 易长痘时可把不易致痘（non-comedogenic）、不含油（oil-free）标签作为选择线索，并观察自己的使用反应。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:makeup-hygiene:techniques:1 | 轻柔上妆，睡前卸除彩妆；化妆刷按AAD建议每周清洁，不与他人共用彩妆或工具。 | editorial | 直接支持 | reviewed | 见下表定位，仅此条 |
| claim:makeup-hygiene:safetyBoundaries:0 | 如有红肿、刺痛、破损或明显不适，先停止使用并咨询合格专业人员，暂不继续上妆。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据 |
| claim:mens-makeup-evidence:techniques:0 | 一项研究让专业化妆师为20张男性面孔做淡妆，目标包括均匀肤色、降低面部对比度和强调骨骼轮廓；200名美国评价者对照片评分。七分量表的平均吸引力评分由3.76到3.91，效果较小，20张面孔中有4张评分下降；这不是对个人化妆效果的保证。 | research_observation | 研究观察 | pending | 样本、操作或外推限制需要逐项核对。未取得 batres-men-makeup-2022 |
| claim:mens-makeup-evidence:techniques:2 | 面部对比度研究考察特定图像中眼、唇与周围皮肤的明暗关系，不等同于把眉毛、鼻影或整张脸全部加深或减淡。 | research_observation | 研究观察 | pending | 样本、操作或外推限制需要逐项核对。未取得 batres-men-makeup-2022 |
| claim:mens-makeup-evidence:safetyBoundaries:0 | 不据此给用户颜值打分，或从照片推断性别、身份、年龄、种族。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据。未取得 batres-men-makeup-2022 |
| claim:face-proportions-boundary:techniques:0 | 关于黄金比例的学术评论指出，没有令人信服的证据把它当作普遍适用的面部美学理想。 | research_observation | 访问失败 | pending | 关联页未取得有效正文，不转述为已核。未取得 naini-golden-ratio-2024 |
| claim:face-proportions-boundary:techniques:1 | 妆容设计可以记录眉眼间距、轮廓和用户偏好，再做可撤回的小幅试画；不把黄金比例、三庭五眼或左右对称程度转成颜值分或缺陷标签。 | editorial | 访问失败 | pending | 关联页未取得有效正文，不转述为已核。未取得 naini-golden-ratio-2024 |
| claim:face-proportions-boundary:safetyBoundaries:0 | 不使用单一比例要求用户改变外貌，不从五官推断人格或敏感属性。 | safety | 访问失败 | pending | 关联页未取得有效正文，不转述为已核。未取得 naini-golden-ratio-2024 |
| claim:selfie-perspective-boundary:techniques:0 | 一项短距离摄影的数学模型研究表明，拍摄距离会改变鼻部相对面部宽度的呈现；一张近距离自拍不等于真实五官比例。 | research_observation | 访问失败 | pending | 关联页未取得有效正文，不转述为已核。未取得 ward-selfie-2018 |
| claim:selfie-perspective-boundary:techniques:1 | 比较妆前妆后时，可把相机放远一些，尽量保持相近光线和角度、关闭美颜；这是减少观察干扰的编辑建议，不是专业测量流程。 | editorial | 访问失败 | pending | 关联页未取得有效正文，不转述为已核。未取得 ward-selfie-2018 |
| claim:selfie-perspective-boundary:safetyBoundaries:0 | 不凭单张照片诊断肤质、给外貌打分或判断身份；是否提供照片完全自愿。 | safety | 访问失败 | pending | 关联页未取得有效正文，不转述为已核。未取得 ward-selfie-2018 |
| claim:makeup-step-progression:techniques:0 | 眉毛和眼妆完成后，不必按固定顺序把全脸步骤都加满；想增加一点颜色时，可以从腮红或唇色中选一处作为重点，时间或偏好不允许时也可以停在这里。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:makeup-step-progression:techniques:1 | 继续前先检查底妆与眉眼边缘是否自然；若需要定妆，只在容易出油或需要固定的位置少量处理。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:face-eye-shape-makeup:techniques:0 | 偏圆眼型：想保留圆润感时，可将浅色薄铺在眼皮，把稍深颜色放在外眼角并短距离晕开；想增加横向延伸感时，再将眼尾颜色向外带一点，不必沿整个眼眶加深。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 byrdie-eye-shapes-2026 |
| claim:face-eye-shape-makeup:techniques:1 | 偏圆眼型分步练习：先用浅色薄铺眼皮；想保留圆润感，就在外眼角短距离叠加稍深颜色；想增加横向延伸感，再把颜色轻轻向外带，不沿整个眼眶加深；每次少量叠色并睁眼平视检查，两侧分别调整。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 byrdie-eye-shapes-2026 |
| claim:face-eye-shape-makeup:techniques:2 | 杏仁眼：先用浅棕或低饱和颜色薄铺眼皮，再把深一度的颜色从外眼角向内晕入外侧约三分之一；眼线贴近睫毛根部，从瞳孔上方附近开始逐渐加深，沿自然眼尾收尖。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 byrdie-eye-shapes-2026 |
| claim:face-eye-shape-makeup:techniques:3 | 杏仁眼分步练习：先用浅色薄铺并检查睁眼时是否均匀；再从外眼角少量叠加深一度颜色，只向内晕到外侧约三分之一；用细笔贴近睫毛根部，从瞳孔上方开始加深，眼尾顺自然方向收尖；最后睁眼平视，若线条被眼皮遮住就缩短或减淡。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 byrdie-eye-shapes-2026 |
| claim:face-eye-shape-makeup:techniques:4 | 细长眼型：可把颜色集中在睫毛根部，中央留出较轻的明度；刷睫毛时检查中央是否清晰。若眼线遮住睁眼后可见的眼皮，可缩短线条或减淡上缘。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 byrdie-eye-shapes-2026 |
| claim:face-eye-shape-makeup:techniques:5 | 细长上扬眼型：沿自然眼尾方向描细线，外眼角少量叠色；想要柔和风格时缩短眼尾并晕淡折角，想要鲜明猫眼效果时再逐次延长。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 byrdie-eye-shapes-2026 |
| claim:face-eye-shape-makeup:techniques:6 | 柔和日常可选低饱和棕色和短细眼线；更有存在感的晚妆可在外眼角加深一层。颜色深浅和线条长度由用户选择，不由眼型名称决定。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 byrdie-eye-shapes-2026 |
| claim:face-eye-shape-makeup:techniques:7 | 镜前检查：放松表情、睁眼平视，先看正面再看侧面；两眼分次少量叠加，确认最深色没有形成突兀色块。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 byrdie-eye-shapes-2026 |
| claim:face-eye-shape-makeup:safetyBoundaries:0 | 眼周有刺痛、红肿或明显不适时停止使用相关产品；教程不构成医疗建议。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据。未取得 byrdie-eye-shapes-2026 |
| claim:face-eye-spacing-makeup:techniques:0 | 偏窄眼距：内眼角保持浅、薄和干净；较深颜色优先放在外眼角并向外短距离晕开。眼线可从瞳孔附近逐渐加深到眼尾，避免把深色集中在眼头。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 byrdie-eye-shapes-2026 |
| claim:face-eye-spacing-makeup:techniques:1 | 偏宽眼距：如果想增加内侧聚焦感，可在眼头附近用少量中等深度颜色贴近睫毛根部轻晕，眼线保持短而细；若喜欢清透或保留宽阔感，可以跳过眼头加深。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 byrdie-eye-shapes-2026 |
| claim:face-eye-spacing-makeup:techniques:2 | 先做单侧、少量试画：正面平视检查眼头颜色是否显脏、眼尾是否被拉得过长，再决定另一侧是否照做。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 byrdie-eye-shapes-2026 |
| claim:face-eye-spacing-makeup:techniques:3 | 可通过眼影位置、眼线长度和睫毛重点改变妆面重心；无需追求固定比例。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 byrdie-eye-shapes-2026 |
| claim:face-eye-spacing-makeup:safetyBoundaries:0 | 眼周出现红肿、刺痛或明显不适时停止使用；不把教程作为医疗建议。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据。未取得 byrdie-eye-shapes-2026 |
| claim:face-brow-shape-makeup:techniques:0 | 平直眉：先梳顺眉毛，沿眉头到眉尾方向用短笔触补空隙；眉头轻、眉中均匀、眉尾逐渐收细。想增加弧度时，只在眉峰外侧少量调整。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 knoll-eyebrow-expression-2008,baker-brow-face-shape-2007 |
| claim:face-brow-shape-makeup:techniques:1 | 弯眉：先确认想保留的弧线，眉峰附近用轻笔触补色，再把眉头和眉尾边缘晕柔；避免反复叠深造成孤立尖峰。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 knoll-eyebrow-expression-2008,baker-brow-face-shape-2007 |
| claim:face-brow-shape-makeup:techniques:2 | 弯眉日常：保留原有弧线，眉峰和眉尾只用短笔触补齐，眉头轻、边缘晕开；先从低饱和、浅一度的颜色开始，确认自然后再加深。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 knoll-eyebrow-expression-2008,baker-brow-face-shape-2007 |
| claim:face-brow-shape-makeup:techniques:3 | 弯眉更有风格：保留清晰眉峰，用稍深颜色强调眉峰外侧并把眉尾略微延长；想柔和时晕开边缘，想利落时保留收尖，先少量试画再决定。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 knoll-eyebrow-expression-2008,baker-brow-face-shape-2007 |
| claim:face-brow-shape-makeup:techniques:4 | 上扬眉：顺眉尾原有方向轻补，眉头保持淡；想要柔和感时降低眉尾边缘锐度，想要利落感时再略微延长眉尾。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 knoll-eyebrow-expression-2008,baker-brow-face-shape-2007 |
| claim:face-brow-shape-makeup:techniques:5 | 画完用眉刷梳开边缘，放松表情正视镜子，检查眉头是否过重、眉尾是否自然；不以完全对称为目标。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 knoll-eyebrow-expression-2008,baker-brow-face-shape-2007 |
| claim:face-brow-shape-makeup:safetyBoundaries:0 | 不得从眉形推断真实性格、可信度或身份；眉形建议只服务于用户选择的妆容表达。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据。未取得 knoll-eyebrow-expression-2008,baker-brow-face-shape-2007 |
| claim:face-nose-width-makeup:techniques:0 | 鼻翼偏窄：通常可以不画收窄阴影；喜欢立体感时，只在想强调的位置少量点涂高光并晕开。 | editorial | 文档登记 | pending | 无已核定位，保留原文档关联。未取得 byrdie-nose-contour-2024 |
| claim:face-nose-width-makeup:techniques:1 | 鼻翼偏宽：若想让边缘明暗更明显，可用小刷蘸少量阴影色，点在鼻翼外缘或鼻翼沟附近，再朝面颊方向轻晕；不要一开始画成贯通鼻梁的深线。 | editorial | 文档登记 | pending | 无已核定位，保留原文档关联。未取得 byrdie-nose-contour-2024 |
| claim:face-nose-width-makeup:techniques:2 | 鼻头高光先用余粉点涂小范围；在正面自然光下检查是否出现突兀亮斑，必要时用干净海绵轻按淡化。 | editorial | 文档登记 | pending | 无已核定位，保留原文档关联。未取得 byrdie-nose-contour-2024 |
| claim:face-nose-width-makeup:techniques:3 | 先完成一侧并回到正面观察，再决定是否补另一侧；不同光线下效果会变化，按喜好增减。 | editorial | 文档登记 | pending | 无已核定位，保留原文档关联。未取得 byrdie-nose-contour-2024 |
| claim:face-nose-width-makeup:safetyBoundaries:0 | 出现明显刺激不适时停止使用相关彩妆；本条不是医疗建议。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据。未取得 byrdie-nose-contour-2024 |
| claim:face-lip-shape-makeup:techniques:0 | 上唇相对饱满：沿自然轮廓薄涂；想让唇峰更清晰时，只在唇峰两侧用唇刷轻轻整理，不必把唇线向外扩大。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 whowhatwear-lip-overline-2024 |
| claim:face-lip-shape-makeup:techniques:1 | 上下唇比例接近：先均匀薄涂全唇，再按喜好叠加唇中央或调整边缘；不必刻意改变比例。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 whowhatwear-lip-overline-2024 |
| claim:face-lip-shape-makeup:techniques:2 | 下唇相对饱满：先薄涂全唇；若想让上唇更醒目，可在上唇中央少量叠色或点一点提亮，避免沿下唇外缘加深。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 whowhatwear-lip-overline-2024 |
| claim:face-lip-shape-makeup:techniques:3 | 柔和妆效可用手指或唇刷把颜色从唇内侧向外轻拍；轮廓清晰时再用唇刷沿自然唇线分段描画。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 whowhatwear-lip-overline-2024 |
| claim:face-lip-shape-makeup:techniques:4 | 检查边缘和积线；不喜欢时用棉签或纸巾轻按淡化，不需要把唇线画出原有边界。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 whowhatwear-lip-overline-2024 |
| claim:face-lip-shape-makeup:safetyBoundaries:0 | 唇部出现刺痛、肿胀或明显不适时停止使用；不提供过敏诊断或治疗建议。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据。未取得 whowhatwear-lip-overline-2024 |
| claim:face-shape-makeup-layout:techniques:0 | 圆脸：想要横向柔和感时，可在面颊外侧少量点腮红并向外上方晕开；若喜欢圆润感，也可在面颊中央保留轻微颜色。修容可以跳过，想加层次时只在脸侧少量试用。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 baker-brow-face-shape-2007 |
| claim:face-shape-makeup-layout:techniques:1 | 方脸：腮红可用柔和弧形晕开，避免硬直边界；若希望弱化某个转折，可在下颌外角用余粉少量扫过并向颈侧晕开，不沿下颌画深线。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 baker-brow-face-shape-2007 |
| claim:face-shape-makeup-layout:techniques:2 | 椭圆脸：可顺面颊自然轮廓向外晕开；修容并非必需，只有想强调层次时才在局部少量叠加。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 baker-brow-face-shape-2007 |
| claim:face-shape-makeup-layout:techniques:3 | 偏长脸：想增加横向视觉重心时，可把腮红控制在面颊中部并轻轻横向晕染，避免一路拉向太阳穴；脸侧修容从少量开始。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 baker-brow-face-shape-2007 |
| claim:face-shape-makeup-layout:techniques:4 | 放松表情，在正面自然光检查颜色边界，再从侧面确认没有明显色带；清洁刷具余粉后再决定是否加深。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 baker-brow-face-shape-2007 |
| claim:face-shape-makeup-layout:safetyBoundaries:0 | 不评价或贬低自然脸型；只描述可选择的视觉效果，不承诺显瘦、改脸或固定改变比例。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据。未取得 baker-brow-face-shape-2007 |
| claim:self-reported-skin-type:techniques:0 | 先做一次基础观察：用温和洁面洗脸，轻轻按干后不涂任何产品，等约30分钟，再在自然光下看全脸的感觉。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:self-reported-skin-type:techniques:1 | 如果全脸紧绷、粗糙或起皮，更接近干皮；如果全脸较快出油、发亮，更接近油皮。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:self-reported-skin-type:techniques:2 | 如果只有额头、鼻子和下巴（T区）出油、两颊偏干，更接近混合皮：T区出油明显可先记为混油皮，两颊更干可先记为混干皮。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:self-reported-skin-type:techniques:3 | 如果全脸既不紧绷也不明显出油，可以暂记为偏中性；如果换新产品经常刺痛、发红，可以再叠加记录敏感倾向。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:self-reported-skin-type:techniques:4 | 你可以直接回复其中一种：全脸起皮、全脸出油、只有T区出油两颊干、全脸都还好；也可以直接说“我是干皮”或“我是油皮”。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:self-reported-skin-type:techniques:5 | 肤质会随年龄、季节、激素和环境变化，建议换季或状态明显变化时重新观察。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:self-reported-skin-type:safetyBoundaries:0 | 如果长期泛红、刺痛、脱屑或反复长痘，建议咨询皮肤科医生。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据 |
| claim:acne-prone-makeup-and-referral:techniques:0 | 底妆尽量薄：先做基础保湿，选择标注不易致痘（non-comedogenic）的护肤和彩妆，少量分区铺开，不要为了遮盖反复堆厚。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:acne-prone-makeup-and-referral:techniques:1 | 局部痘印可以用遮瑕少量点涂在最明显的痘印上，再把边缘轻轻晕开；需要更高遮盖力时，等第一层稍干后再少量叠加。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:acne-prone-makeup-and-referral:techniques:2 | 定妆只按压在容易出油和需要固定的位置，避免全脸厚粉；晚上要完整卸妆。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:acne-prone-makeup-and-referral:techniques:3 | 不要用手挤压或反复摩擦痘痘，挤压会增加留疤风险。 | editorial | 部分支持 | pending | 定位只覆盖部分操作，整条待核 |
| claim:acne-prone-makeup-and-referral:safetyBoundaries:0 | 如果痘痘数量多、又大又痛、出现脓包或结节囊肿、留下凹陷或明显色沉，或者伴随发热、红肿热痛，建议尽快看皮肤科医生。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据 |
| claim:acne-prone-makeup-and-referral:safetyBoundaries:1 | 如果使用产品后出现刺痛、瘙痒、明显红肿或脱皮，应停用并咨询合格专业人员。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据 |
| claim:skin-reaction-safety:techniques:0 | 新接触的护肤或彩妆产品，可以先在较小区域试用并观察。 | editorial | 直接支持 | reviewed | 见下表定位，仅此条 |
| claim:skin-reaction-safety:safetyBoundaries:0 | 如果出现刺痛、红肿、瘙痒、破损或明显不适，应停止使用并咨询合格专业人员。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据 |
| claim:cosmetic-claim-boundary:techniques:0 | 阅读成分和功效资料时，区分产品宣称、公开证据与用户个体体验。 | editorial | 文档登记 | pending | 无已核定位，保留原文档关联 |
| claim:foundation-application-basics:techniques:0 | 底妆可以先完成基础保湿，再从少量开始分区铺开：通常先处理面中和需要均匀的区域，再用海绵、刷具或手指把边缘薄薄带开；需要更多遮盖时分次叠加，不要一开始把全脸堆厚。 | editorial | 文档登记 | pending | 无已核定位，保留原文档关联 |
| claim:foundation-shade-and-undertone:techniques:0 | 色号初筛可以拆成明度和冷暖倾向两个维度，再在自然光下比较接近下颌和颈部的效果。 | editorial | 部分支持 | pending | 定位只覆盖部分操作，整条待核 |
| claim:makeup-basics-framework:techniques:0 | 想看懂一套妆容，可以先看 6 件事：肤质、想要的妆效、产品质地、遮盖力、使用场景和带妆时间。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:makeup-basics-framework:techniques:1 | 简单说，肤质看日常表现，妆效看最后想呈现的感觉；质地和遮盖力会影响上妆手感和用量。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:makeup-basics-framework:techniques:2 | 不要只凭一个标签下结论，少量试用、观察后再调整。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:concealer-and-foundation-order:techniques:0 | 需要大面积均匀时，可以先用薄底妆，再把遮瑕集中在仍需修正的区域；局部色差或希望轻薄时，也可以先处理局部再薄铺底妆。 | editorial | 部分支持 | pending | 定位只覆盖部分操作，整条待核 |
| claim:concealer-and-foundation-order:techniques:1 | 少量分区叠加，观察边缘，避免反复堆厚。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:brush-and-tool-selection:techniques:0 | 刷具和海绵的选择可以围绕区域、产品质地和想要的覆盖感来决定：大面积底妆关注铺开是否均匀，局部遮瑕关注边缘是否容易控制，腮红和眼影则要留意晕染范围。 | editorial | 部分支持 | pending | 定位只覆盖部分操作，整条待核 |
| claim:oily-skin-base-and-setting:techniques:0 | 偏油或混油时，可以把控油和定妆集中在容易出油的区域，而不是全脸一次性使用大量粉体；底妆从薄层开始，先观察鼻翼、额头和面中，再按需要局部补强。 | editorial | 部分支持 | pending | 定位只覆盖部分操作，整条待核 |
| claim:quick-everyday-makeup:techniques:0 | 时间有限时，可以先确定最影响整体状态的区域，例如肤色均匀度、眉眼轮廓或唇色，再用少量产品完成重点，而不是每个步骤都追求完整叠加。 | editorial | 部分支持 | pending | 定位只覆盖部分操作，整条待核 |
| claim:quick-everyday-makeup:techniques:1 | 通勤和日常妆可以保留底妆、眉眼、腮红或唇色中的必要部分，具体取舍按个人习惯、场景和带妆时长调整。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:soft-glam-style-language:techniques:0 | 眼部保留清晰但边缘柔和的重点，面部用自然红润或轻微光泽，保持唇颊与眼妆的浓淡平衡。 | editorial | 部分支持 | pending | 定位只覆盖部分操作，整条待核 |
| claim:glowy-makeup-style-language:techniques:0 | 以薄底妆、局部提亮、少量腮红和柔和唇色表达光泽；偏油时把光泽集中在高点，容易出油处轻薄或局部定妆。 | editorial | 部分支持 | pending | 定位只覆盖部分操作，整条待核 |
| claim:patchy-base-adjustment:techniques:0 | 先减少底妆用量，从少量开始分区铺开，边缘用海绵或刷具轻轻带开；需要遮盖时再局部叠加。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议 |
| claim:patchy-base-adjustment:safetyBoundaries:0 | 如果伴随刺痛、红肿、破损或明显不适，应停止使用并咨询合格专业人员。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据 |
| claim:foundation-and-cushion:techniques:0 | 气垫也是一种底妆呈现形式，常将底妆与粉扑组合在便携盒内；粉底液则可用手指、刷具或海绵铺开。差别首先在包装、取用和补妆方式。 | editorial | 文档登记 | pending | 无已核定位，保留原文档关联 |
| claim:foundation-and-cushion:techniques:1 | 气垫先少量取粉，以轻拍方式铺成薄层，再在需要覆盖的位置局部叠加。 | editorial | 文档登记 | pending | 无已核定位，保留原文档关联 |
| claim:contour-contrast-visual-perception:techniques:0 | 阴影、亮度渐变和高光可能改变观察者对三维形状与立体感的观感，但不会改变真实骨骼、软组织或面部比例。 | research_observation | 研究观察 | pending | 样本、操作或外推限制需要逐项核对 |
| claim:contour-contrast-visual-perception:techniques:1 | 可以少量、分区地调整视觉重点，并在自然光下从正面和侧面观察；不同面部区域的对比效果可能不同。 | editorial | 文档登记 | pending | 无已核定位，保留原文档关联 |
| claim:contour-contrast-visual-perception:techniques:2 | 圆脸、长脸或方脸可以作为尝试方向，但目前资料不支持对所有人都有效的固定修容公式或可保证的脸宽、脸长改变量。 | editorial | 文档登记 | pending | 无已核定位，保留原文档关联 |
| claim:eyebrow-eye-face-perception:techniques:0 | 眉毛位置、倾斜和轮廓可能改变眼睛大小、倾斜方向或表情的即时观感；这些是视觉呈现，不是对真实情绪或人格的判断。 | research_observation | 部分支持 | pending | 定位只覆盖部分操作，整条待核。未取得 knoll-eyebrow-expression-2008,baker-brow-face-shape-2007 |
| claim:eyebrow-eye-face-perception:techniques:1 | 可先观察原始眉眼间距和用户希望呈现的感觉，再小幅调整眉头、眉尾或整体线条；没有适用于所有脸型的标准眉形。 | editorial | 编辑建议 | pending | 复访未覆盖整句条件、取舍或组合建议。未取得 knoll-eyebrow-expression-2008,baker-brow-face-shape-2007 |
| claim:eyebrow-eye-face-perception:techniques:2 | 关于长脸、方脸的眉形偏好仅有小样本研究支持，适合作为可试错方向，不应说成“长脸必须平眉”或“方脸必须挑眉”。 | research_observation | 研究观察 | pending | 样本、操作或外推限制需要逐项核对。未取得 knoll-eyebrow-expression-2008,baker-brow-face-shape-2007 |
| claim:eyebrow-social-impression-boundary:techniques:0 | 部分实验发现低垂、内聚或V形眉毛更容易被观察者评价为严肃、生气或有支配感；这是特定图像和评价任务中的即时印象，不代表被评价者的真实性格。 | research_observation | 研究观察 | pending | 样本、操作或外推限制需要逐项核对 |
| claim:eyebrow-social-impression-boundary:techniques:1 | 若希望减弱严肃感，可以观察眉头是否过低或过近，以及整体线条是否形成明显V形，再按个人偏好小幅调整；结果会受原始眉眼结构、头部角度和观察者影响。 | editorial | 文档登记 | pending | 无已核定位，保留原文档关联 |
| claim:eyebrow-social-impression-boundary:techniques:2 | 眉形偏好会随观察者和文化背景变化，不存在唯一完美眉形；不要用眉毛推断用户或他人的人格、能力、可信度或品德。 | editorial | 文档登记 | pending | 无已核定位，保留原文档关联 |
| claim:eyebrow-social-impression-boundary:safetyBoundaries:0 | 不得根据用户照片或眉形推断真实情绪、人格、身份、年龄、种族或其他敏感属性。 | safety | 安全边界 | pending | 项目保护规则，未逐句核实机构依据 |

## 具体支持与片段范围

每行定位对应一条静态绑定，核对日均为 2026-12-21。claim 行只核表列中文陈述，末列是上下文范围。chunk 行只核末列指明的部分，表内原片段用于辨认位置。未列的条件、局限和编辑补救没有因此获得逐句支持。来源、片段及断言完整版本可按[只读检查](xiaoy-rag-stage-3-validation.md)查验。

| 级别 | 断言或片段ID | 来源ID | 页内定位 | 中文陈述或片段 | 限定范围 |
| --- | --- | --- | --- | --- | --- |
| chunk | mens-natural-base:techniques:1 | eldridge-men-makeup | Concealer | 局部暗沉或眼下只点少量遮瑕，轻拍并晕开边缘，避免为遮一处而把全脸加厚。 | 只支持少量局部遮瑕和刷开，不外推全部手法 |
| chunk | mens-natural-base:techniques:2 | eldridge-men-makeup | Tinted Moisturiser | 检查眉毛、胡须和胡茬中是否残留粉底，轻轻清理积粉，并把下颌边缘晕开；出油处按需少量定妆。 | 仅下颌边缘及眉毛、胡须处的处理，不含定妆 |
| chunk | mens-natural-brows:techniques:1 | ct-men-brows | Step 1 · Fill With Pencil | 按毛发生长方向，用短而轻的笔触少量补空隙，再梳散边缘；眉毛本来浓密时可以只梳理。 | 只补稀疏位置，不强制额外步骤 |
| chunk | shaving-and-makeup:techniques:0 | aad-men-skin | Watch your shaving technique | 剃须前先润湿、软化胡须，顺着毛发生长方向轻轻剃，不拉紧皮肤，也不在同一处反复追求贴根。 | 仅润湿、顺毛及不拉紧，重复次数另见 DermNet |
| chunk | shaving-and-makeup:techniques:0 | dermnet-shaving | General measures · follicle direction / short strokes | 剃须前先润湿、软化胡须，顺着毛发生长方向轻轻剃，不拉紧皮肤，也不在同一处反复追求贴根。 | 仅顺毛和避免重复刮同一区域 |
| claim | claim:makeup-hygiene:techniques:1 | aad-makeup-acne | Remove your makeup / Apply makeup gently / Clean your makeup brushes every week | 轻柔上妆，睡前卸除彩妆；化妆刷按AAD建议每周清洁，不与他人共用彩妆或工具。 | 皮肤科协会公众指南：彩妆标签、卸妆、每周清洁化妆刷、不共用工具；不采纳药物治疗建议。 |
| chunk | acne-prone-makeup-and-referral:techniques:3 | nhs-acne | Acne · do not pick or squeeze spots | 不要用手挤压或反复摩擦痘痘，挤压会增加留疤风险。 | 只支持避免挤压及留疤风险，不延伸到治疗 |
| claim | claim:skin-reaction-safety:techniques:0 | aad-skin-care-testing | How to test a skin care product at home · test spot | 新接触的护肤或彩妆产品，可以先在较小区域试用并观察。 | 局部试用、出现反应时停止使用的基础安全提示 |
| chunk | foundation-shade-and-undertone:techniques:0 | maybelline-foundation-shade | Foundation shade · jawline / natural light | 色号初筛可以拆成明度和冷暖倾向两个维度，再在自然光下比较接近下颌和颈部的效果。 | 下颌试色、自然光及冷暖初筛，不含颈部对比 |
| chunk | concealer-and-foundation-order:techniques:0 | loreal-concealer-foundation-order | When Concealer Should Go On First | 需要大面积均匀时，可以先用薄底妆，再把遮瑕集中在仍需修正的区域；局部色差或希望轻薄时，也可以先处理局部再薄铺底妆。 | 先粉底后局部遮瑕，先校色只限特定色差 |
| chunk | brush-and-tool-selection:techniques:0 | bobbibrown-brush-essentials | Cheek brushes / Eye shadow | 刷具和海绵的选择可以围绕区域、产品质地和想要的覆盖感来决定：大面积底妆关注铺开是否均匀，局部遮瑕关注边缘是否容易控制，腮红和眼影则要留意晕染范围。 | 仅腮红和眼影刷铺色、晕染用途 |
| chunk | oily-skin-base-and-setting:techniques:0 | bobbibrown-foundation-oily-skin | shine-prone areas | 偏油或混油时，可以把控油和定妆集中在容易出油的区域，而不是全脸一次性使用大量粉体；底妆从薄层开始，先观察鼻翼、额头和面中，再按需要局部补强。 | 只支持易出油处分区处理 |
| chunk | quick-everyday-makeup:techniques:0 | loreal-quick-makeup-looks | Why 3-Product Makeup Routines Work | 时间有限时，可以先确定最影响整体状态的区域，例如肤色均匀度、眉眼轮廓或唇色，再用少量产品完成重点，而不是每个步骤都追求完整叠加。 | 有限品类的快速妆，不保证完成时间 |
| chunk | soft-glam-style-language:techniques:0 | bobbibrown-soft-glam | Bold eye / natural flush | 眼部保留清晰但边缘柔和的重点，面部用自然红润或轻微光泽，保持唇颊与眼妆的浓淡平衡。 | 仅突出眼妆与自然唇颊的搭配 |
| chunk | glowy-makeup-style-language:techniques:0 | bobbibrown-glowy-makeup-oily-skin | Pro Tip · cheek high points | 以薄底妆、局部提亮、少量腮红和柔和唇色表达光泽；偏油时把光泽集中在高点，容易出油处轻薄或局部定妆。 | 只支持高点提亮和避开面中 |
| chunk | eyebrow-eye-face-perception:techniques:0 | morikawa-eyebrow-eye-size-2015 | Experiment 1 | 眉毛位置、倾斜和轮廓可能改变眼睛大小、倾斜方向或表情的即时观感；这些是视觉呈现，不是对真实情绪或人格的判断。 | 仅实验中的眉毛高度与眼睛大小感知，不支持情绪判断 |
| claim | claim:routine-order:techniques:0 | loreal-full-routine | How To Apply Makeup steps 1–8 | 妆前准备后铺底、局部遮瑕，接着做明暗和腮红，再画眼妆、整理眉毛、涂唇色，最后按需定妆。 | 商业教程 · 日间妆前与完整彩妆顺序示例 |
| claim | claim:routine-min:techniques:0 | loreal-bare | 轻透底色与颊色步骤 | 裸妆可以用轻透底色，颧骨附近薄扫一点腮红。 | 商业教程 · 裸妆轻透底色 |
| claim | claim:prep-order:techniques:0 | loreal-full-routine | Cleanse → Hydrate and moisturize → Apply sunscreen | 清洁后按需保湿，再按说明使用防晒，之后再上彩妆。 | 商业教程 · 日间妆前与完整彩妆顺序示例 |
| claim | claim:prep-primer:techniques:0 | loreal-primer | What Does Makeup Primer Do、Do You Need Primer | 面部妆前乳能用于上妆前打底，不同配方的侧重点不同。 | 商业教程 · 妆前用途、顺序和取舍 |
| claim | claim:prep-dry:techniques:0 | aad-face-wash | Apply moisturizer if your skin is dry | 温水洗净后用软毛巾轻按干，干燥处可用保湿产品。 | 美国机构公众指南 · 温和洁面、按干及干燥时保湿 |
| claim | claim:prep-oily:techniques:0 | aad-oily-skin | DO apply moisturizer after cleansing | 油性皮肤清洁后也可以用保湿产品。 | 油脂表现的日常观察和温和护理边界 |
| claim | claim:prep-mixed:techniques:0 | loreal-fast | 分区使用 primer 段 | 可在容易出油的T区用哑光妆前，其他区域保留光泽。 | 商业教程 · 快速妆海绵和分区准备 |
| claim | claim:prep-pill:techniques:0 | loreal-pilling | Give Time for Your Makeup to Absorb | 等前一层充分吸收后再上下一层，叠得太急可能会搓泥。 | 商业教程 · 妆前层间吸收和搓泥 |
| claim | claim:base-brush:techniques:0 | loreal-liquid-base | How To Apply Foundation with a Brush | 从面中向外用短而均匀的笔触铺开，需要时再取粉底液。 | 商业教程 · 粉底液刷具、海绵与指腹 |
| claim | claim:base-fingers:techniques:0 | loreal-liquid-base | How To Apply Foundation with Your Fingers | 洗净双手，用指腹把粉底液点在脸上。 | 商业教程 · 粉底液刷具、海绵与指腹 |
| claim | claim:base-sponge:techniques:0 | loreal-liquid-base | How To Apply Foundation with a Sponge | 用美妆海绵上粉底液时，可分次增加遮盖。 | 商业教程 · 粉底液刷具、海绵与指腹 |
| claim | claim:base-cushion:techniques:0 | loreal-cushion-puff | Step-by-Step 1–3 | 轻按一下取少量，从鼻周和面颊开始拍，余量向外带，不来回拖。 | 商业教程 · 气垫粉扑取量与边缘 |
| claim | claim:base-edge:techniques:0 | loreal-cushion-puff | 5. Seamlessly blend the edges | 检查发际线、鼻侧和下颌线，用粉扑干净的边缘按匀明显界线。 | 商业教程 · 气垫粉扑取量与边缘 |
| claim | claim:base-tint:techniques:0 | loreal-tint | skin tints · sheer coverage | 轻透润色底妆往往遮盖较弱，可以保留自然肤色起伏。 | 商业教程 · 轻透底妆覆盖取舍 |
| claim | claim:color-axes:techniques:0 | gimp-hsv | HSV · Brief description of the HSV components | 在HSV模型里，色相区分红、蓝等颜色方向，饱和度降到零就落在灰阶上。 | 技术手册 · HSV颜色术语 |
| claim | claim:color-tone:techniques:0 | loreal-tonal | tonal look 段 | 眼影、腮红和唇色可以选同一色系里不同深浅的颜色。 | 商业教程 · 同色系眼颊唇 |
| claim | claim:shade-gap:techniques:0 | maybelline-foundation-shade | Swatch test · jawline、natural light | 沿下颌并排试几个相近的颜色，到窗边或户外自然光下比较衔接。 | 粉底明度、冷暖倾向和试色初筛提示 |
| claim | claim:conceal-tool:techniques:0 | loreal-precision | small precision concealer brush | 可以用干净的小号精细遮瑕刷，把遮瑕点在需要修饰的位置。 | 商业教程 · 小遮瑕刷点涂 |
| claim | claim:conceal-under:techniques:0 | loreal-spot | 薄层与 creased texture 段 | 遮瑕从需要覆盖的地方薄薄铺一层，不够再加。 | 商业教程 · 局部薄遮与工具 |
| claim | claim:conceal-correct:techniques:0 | loreal-wheel | face makeup · red、blue | 想弱化红色可以试绿色，偏蓝的暗色可以试桃色或橙色。 | 商业教程 · 互补色及眼下桃色修饰 |
| claim | claim:conceal-powder:techniques:0 | loreal-concealer-foundation-order | Powder foundation routines | 液体遮瑕可以先上，等它稳定后再扫粉状底妆。 | 遮瑕与底妆先后顺序、局部叠加和妆面取舍 |
| claim | claim:set-powder:techniques:0 | loreal-setting | loose or pressed form | 定妆粉有散装和压盘等形式，可用刷子、粉扑或海绵上。 | 商业教程 · 粉类剂型、工具与分区定妆 |
| claim | claim:set-dry:techniques:0 | loreal-setting | Desired finish、T-zone | 定妆粉可只用于额头、鼻子和下巴等容易反光的地方。 | 商业教程 · 粉类剂型、工具与分区定妆 |
| claim | claim:set-mist:techniques:0 | loreal-mist | powder first、air dry 段 | 可以先局部用粉减弱反光，再轻喷定妆喷雾，让雾滴自然干。 | 商业教程 · 定妆喷雾与粉类叠加 |
| claim | claim:liner-start:techniques:0 | loreal-liner | 2. Carefully Line Your Upper Lash Line | 沿上睫毛外侧的皮肤点几下，再用短笔把小点连起来。 | 商业教程 · 液体眼线点连与边界清理 |
| claim | claim:liner-types:techniques:0 | loreal-liner-types | gel eyeliner 与 liquid eyeliner 段 | 液体笔适合勾清晰线条，罐装眼线胶可以用斜角刷取用。 | 商业教程 · 笔、液、胶与眼尾线条 |
| claim | claim:liner-wing:techniques:0 | loreal-liner-types | outer third 与 wing 段 | 眼尾可以顺着外眼角的走向延伸，也可以轻轻向外上方带出短线。 | 商业教程 · 笔、液、胶与眼尾线条 |
| claim | claim:liner-repair:techniques:0 | loreal-liner | 3. Clean Up With a Cotton Swab | 用棉签蘸适用的卸妆液，轻轻清掉多画的部分。 | 商业教程 · 液体眼线点连与边界清理 |
| claim | claim:shadow-map:techniques:0 | loreal-blend | outer corner → crease | 用刷子取少量眼影放在外眼角，再向眼窝的转折处轻轻晕开。 | 商业教程 · 眼尾深浅与过渡 |
| claim | claim:shadow-single:techniques:0 | loreal-wash | lash line to the crease | 选一种柔和的眼影，从上睫毛外侧的眼皮扫到眼窝转折，边缘稍微晕开。 | 商业教程 · 日常单色与眼皮中央提亮 |
| claim | claim:shadow-duo:techniques:0 | loreal-blend | outer V | 把稍深的颜色少量放在外眼角，沿外侧的小V形区域晕开。 | 商业教程 · 眼尾深浅与过渡 |
| claim | claim:shadow-trio:techniques:0 | loreal-trio | How to Blend 3 Eyeshadows · lightest / medium / darkest | 浅色扫开作底，中间色铺在活动眼皮，深色沿眼窝转折少量加深。 | 商业教程 · 三色眼影层次与可省眼线 |
| claim | claim:shadow-transition:techniques:0 | loreal-transition | transition shade before darker shades | 先在眼窝转折上方用蓬松刷扫过渡色，再放深色。 | 商业教程 · 过渡色位置和顺序 |
| claim | claim:shadow-muddy:techniques:0 | loreal-blend | brush back and forth 段 | 用晕染刷在颜色交界处轻轻来回扫，直到硬线变柔和。 | 商业教程 · 眼尾深浅与过渡 |
| claim | claim:shadow-fall:techniques:0 | loreal-fallout | Hack #2、#3 | 刷子取色后抖掉浮粉，也可先画眼影，清理落粉后再上底妆。 | 商业教程 · 落粉预防及眼妆先行 |
| claim | claim:shadow-brown:techniques:0 | loreal-brown | Matte brown eye、Shimmery brown cut crease | 棕色眼影既可以选哑光，也可以用带细微光泽的浅色做亮点。 | 商业教程 · 棕色眼影质感与唇色 |
| claim | claim:shadow-pair:techniques:0 | loreal-pairing | Try different shades、Pair cool tones | 选同一颜色的深浅两格，或让冷调配冷调、暖调配暖调。 | 商业教程 · 眼影冷暖、邻近深浅搭配 |
| claim | claim:shadow-brush:techniques:0 | loreal-shadow-tool | Flat Eyeshadow Brush | 扁平眼影刷可以蘸色后轻按在眼皮上。 | 商业教程 · 铺色刷与晕染工具 |
| claim | claim:lash-curl:techniques:0 | loreal-curler | Curl before mascara、Clamp but don’t pull | 在涂睫毛膏前夹，避开眼皮，夹住睫毛后先完全松开再移动。 | 商业教程 · 机械夹使用顺序与松夹 |
| claim | claim:lash-coat:techniques:0 | loreal-curler | 刷膏步骤 wiggle the wand | 把刷头靠近睫毛基部，轻轻左右摆动着刷向毛尖。 | 商业教程 · 机械夹使用顺序与松夹 |
| claim | claim:lash-clump:techniques:0 | loreal-clumps | How To Fix Clumpy Mascara 第1项 | 少量粘连时可用干净的螺旋睫毛刷轻轻梳开。 | 商业教程 · 结块、余膏与异常性状 |
| claim | claim:lash-mark:techniques:0 | loreal-transfer | Let it dry、Carefully remove | 先等沾到皮肤上的膏体干下来，再用干净棉签蘸适用的卸妆液，轻点污迹。 | 商业教程 · 眼皮沾膏局部清理 |
| claim | claim:strip-off:techniques:0 | strip-lash-removal | STEP ONE | 用指腹捏住外端的假睫毛梗，顺着已经松开的部分轻轻取下。 | 商业教程 · 普通条状假睫毛外端卸除 |
| claim | claim:lash-bond:techniques:0 | aao-extensions | Rubbing, tugging or pulling 段 | 揉搓或用力拉扯可能损伤自己的睫毛。 | 美国机构公众指南 · 嫁接胶黏剂与牵拉风险 |
| claim | claim:eye-safe:techniques:0 | aao-eye-safety | Eye Makeup Safety Tips | 只用适合眼周的产品，涂在睫毛线外侧，眼妆用品不要与人共用。 | 美国机构公众指南 · 眼妆外侧、清洁、卸除与不适边界 |
| chunk | eye-safe:conditions:0 | aao-eye-safety | Eye Makeup Safety Tips · 用途及清洁眼睑 | 眼周上妆前先检查用途和卫生。 | 美国机构公众指南 · 眼妆外侧、清洁、卸除与不适边界 |
| claim | claim:eye-remove:techniques:0 | loreal-waterproof | How To Take Off Waterproof Mascara · Eye makeup remover | 用干净化妆棉沾取合适的眼部卸妆液，闭眼轻覆，让彩妆松动后再轻轻带走。 | 商业教程 · 防水眼妆卸除 |
| claim | claim:brow-map:techniques:0 | vogue-eyebrow-shapes-2026 | What is brow mapping | 可以用三个点来标记眉形的位置。 | 2026-03-23眉形编辑指南，采访专业眉艺师/彩妆师；讨论自然毛流、眉骨、稀疏处、用户目标和眉形风格。脸型搭配是专业人士的编辑建议，需个体化，不作为科学普遍定律。 |
| claim | claim:brow-tools:techniques:0 | loreal-brow | Eyebrow pencil vs. eyebrow powder | 眉笔适合补细线，眉粉适合给稀疏的小片区域铺一层柔和的底色。 | 商业教程 · 眉部工具、轻笔与梳理 |
| claim | claim:brow-flow:techniques:0 | loreal-brow | Eyebrow gel | 眉胶可以顺着眉毛向上轻梳，整理毛流。 | 商业教程 · 眉部工具、轻笔与梳理 |
| claim | claim:brow-heavy:techniques:0 | loreal-brow | 轻笔填色、spoolie 段 | 用螺旋眉刷梳开已填的颜色，下次从眉中向外用轻笔触补。 | 商业教程 · 眉部工具、轻笔与梳理 |
| claim | claim:brow-balance:techniques:0 | loreal-brow | center of your brows 段 | 补眉可以从眉中往外，用轻短的笔触填色。 | 商业教程 · 眉部工具、轻笔与梳理 |
| claim | claim:blush-start:techniques:0 | loreal-flush | apples of your cheeks、upward and outward | 从面颊饱满处开始，把颜色轻轻向外上方晕开。 | 商业教程 · 面颊位置与向外晕染 |
| claim | claim:blush-powder:techniques:0 | loreal-dose | Powder Blush | 用腮红刷轻扫粉面，敲掉多余粉末再往脸上扫。 | 商业教程 · 粉、液、膏腮红取量 |
| claim | claim:blush-liquid:techniques:0 | loreal-liquid-cheek | Your fingertips、bouncing patting motion | 洗净指腹或用干净海绵，把液体腮红轻拍开。 | 商业教程 · 液体腮红指腹或海绵拍开 |
| claim | claim:blush-cream:techniques:0 | loreal-dose | 液体或膏体后加定妆粉段 | 用膏状或液体腮红时，可以在它之后再薄上定妆粉。 | 商业教程 · 粉、液、膏腮红取量 |
| claim | claim:blush-rescue:techniques:0 | loreal-even | too much blush 段 | 用粉底刷或美妆海绵把过重的腮红轻轻晕淡。 | 商业教程 · 两侧腮红定位与减淡 |
| claim | claim:blush-balance:techniques:0 | loreal-even | How to Apply Blush Symmetrically · placement | 可以从两侧面颊饱满处起笔，以小圈扫开。 | 商业教程 · 两侧腮红定位与减淡 |
| claim | claim:contour-layout:techniques:0 | loreal-face-contour-shapes | forehead、temples、below cheekbones、jawline 段 | 可尝试在额头两侧、颧骨下方或下颌边缘少量加阴影。 | 脸型修容编辑教程，按不同脸部外观展示阴影/高光布局方向；仅作为可尝试的化妆风格参考，不证明脸型标签对应唯一最佳位置或改变实际结构。 |
| claim | claim:contour-mud:techniques:0 | loreal-sculpt | angled brush、damp sponge 段 | 斜角刷适合控制边线，微湿海绵可用来柔化膏体边界。 | 商业教程 · 修容质地与边界 |
| claim | claim:highlight:techniques:0 | loreal-light | The Cheeks、Lighting | 颧骨上方可以轻扫高光，记得在实际活动的光线下再检查。 | 商业教程 · 颧骨上方提亮与光线 |
| claim | claim:lip-even:techniques:0 | loreal-lipstick | 从唇中央向外上色段 | 从唇部中央开始，分别向两侧嘴角带开颜色。 | 商业教程 · 唇峰、轮廓与中心向外上色 |
| claim | claim:lip-edge:techniques:0 | loreal-lipstick | 唇峰短线、natural border 段 | 从上唇两侧唇峰分别向中央画短线，下唇顺自然轮廓描。 | 商业教程 · 唇峰、轮廓与中心向外上色 |
| chunk | lip-edge:techniques:1 | loreal-lipstick | cotton swab 与 lip liner | 颜色涂出界就用干净棉签从外侧轻轻清掉，再用接近口红的唇线色补缺口。 | 仅限棉签清理与相近唇线色，未核实修补方向 |
| claim | claim:lip-soft:techniques:0 | loreal-blurred | center、clean lip brush 段 | 把颜色点在唇中央，用干净唇刷轻轻晕开边界。 | 商业教程 · 唇刷柔化唇缘 |
| claim | claim:lip-dry:techniques:0 | loreal-liquid-lip | Mistakes #2、#3 | 涂液体唇彩前可以先润唇，连续叠太多层反而容易显厚。 | 商业教程 · 液体唇彩叠层过厚 |
| claim | claim:lip-finish:techniques:0 | loreal-lip-types | Lip stains 与 gloss 段 | 染唇产品上面可以再叠润唇膏或唇蜜来增加光泽。 | 商业教程 · 唇彩质地及光泽 |
| claim | claim:lip-remove:techniques:0 | loreal-lip-remove | 卸唇色的 cotton pad 段 | 用化妆棉沾取适用的卸妆品，轻轻带走唇部颜色。 | 商业教程 · 唇色卸除和分区上色 |
| claim | claim:touch-up:techniques:0 | loreal-refresh | The Golden Rules、步骤1–2 | 出油先用吸油纸或柔软纸巾轻按，再在缺妆处用气垫轻拍，不要拖擦。 | 商业教程 · 午间吸油及轻拍补底 |
| claim | claim:touch-oil:techniques:0 | aad-oily-skin | DO use blotting papers | 用吸油纸轻按出油处，避免来回擦。 | 油脂表现的日常观察和温和护理边界 |
| claim | claim:touch-dry:techniques:0 | loreal-cakey | Dry skin、Applying too much product | 干燥的表面可能让底妆显得不均，继续堆粉还可能加重纹理感。 | 商业教程 · 厚粉、斑驳与轻拍调整 |
| claim | claim:touch-nose:techniques:0 | loreal-cushion-puff | Seamlessly blend the edges | 鼻侧有明显粉边时，可用粉扑干净的边缘轻按衔接。 | 商业教程 · 气垫粉扑取量与边缘 |
| claim | claim:touch-kit:techniques:0 | loreal-refresh | Blot before building | 用柔软纸巾轻按额头、鼻子或下巴的余油。 | 商业教程 · 午间吸油及轻拍补底 |
| claim | claim:touch-spot:techniques:0 | loreal-spot | Expert Tip · clean concealer brush | 用干净的遮瑕刷在想修饰的位置局部上色。 | 商业教程 · 局部薄遮与工具 |
| claim | claim:touch-lip:techniques:0 | loreal-lip-remove | standard lipstick application 段 | 从唇中央向外分段上色，逐区铺匀。 | 商业教程 · 唇色卸除和分区上色 |
| claim | claim:touch-glasses:techniques:0 | loreal-glasses | bridge of your nose、blot films 段 | 出油时可先用吸油纸按走油光，鼻梁接触点可少量用粉。 | 商业教程 · 鼻托接触处定妆与吸油 |
| claim | claim:base-mask:techniques:0 | loreal-cakey | Blend out patchy areas | 局部斑驳时可以用美妆海绵轻拍不均的地方，重新衔接。 | 商业教程 · 厚粉、斑驳与轻拍调整 |
| claim | claim:powder-heavy:techniques:0 | loreal-setting | too much powder 段 | 定妆粉用得太多可能让底妆显得平、厚或结块。 | 商业教程 · 粉类剂型、工具与分区定妆 |
| claim | claim:brush-wash:techniques:0 | aad-brush-care | How to clean your makeup brushes 清洗与干燥步骤 | 一般建议每7至10天清洗一次。用流动温水冲刷毛尖，蘸温和洗发水的水溶液轻转，再冲到水清。吸去余水，平放在毛巾上，让毛尖伸出台面晾干。 | 美国机构公众指南 · 刷毛清洗频率、漂净与平放 |
| claim | claim:sponge-wash:techniques:0 | loreal-sponge-care | How To Clean Makeup Sponges 步骤1–3 | 可水洗的海绵用温水浸湿，配合适用清洁剂轻捏，反复冲洗挤水直到水清，再晾干。 | 商业教程 · 海绵清洗和干燥 |
| claim | claim:mascara-check:techniques:0 | loreal-clumps | 异常气味、颜色和黏度段 | 睫毛膏气味异常、颜色改变或变得异常黏稠时，应停止使用。 | 商业教程 · 结块、余膏与异常性状 |
| claim | claim:remove-base:techniques:0 | aad-makeup-acne | Remove your makeup before going to bed | 卸除彩妆后可用温和洁面产品清洗，避免用力揉搓。 | 皮肤科协会公众指南：彩妆标签、卸妆、每周清洁化妆刷、不共用工具；不采纳药物治疗建议。 |
| claim | claim:eye-contrast:techniques:0 | morikawa-eyebrow-eye-size-2015 | Experiment 1 · Results | 在这项实验里，眉毛位置和眼影会影响观察者对眼睛大小的判断，部分效果随观看距离而变。 | 眉眼距离与眼睛大小观感；不推出普遍适用的眉峰位置 |
| claim | claim:look-fast:techniques:0 | loreal-fast | Step #2 | 赶时间时可以用化妆海绵铺液体或膏体底妆。 | 商业教程 · 快速妆海绵和分区准备 |
| claim | claim:look-school:techniques:0 | loreal-class | neutral color palette、sheer color 段 | 眼部可用中性色，嘴唇用轻透的颜色。 | 商业教程 · 课堂中性色与薄唇色 |
| claim | claim:look-interview:techniques:0 | loreal-interview | Step #5 Define your crease | 想让眼部有一点层次，可用蓬松刷在眼窝轻扫哑光中棕色。 | 商业教程 · 视频面试哑光与眼窝色 |
| claim | claim:look-camera:techniques:0 | loreal-camera | 唇色与哑光选择段 | 拍照时可以用哑光唇色代替高光泽的唇蜜。 | 商业教程 · 拍照妆反光和唇色 |
| claim | claim:look-bare:techniques:0 | loreal-bare | 轻透底妆步骤 | 可以先用轻透的底色，减少厚重遮盖。 | 商业教程 · 裸妆轻透底色 |
| claim | claim:look-matte:techniques:0 | loreal-matte | What is matte makeup | 哑光强调减少光泽和闪亮感，底妆用量仍可从少量开始。 | 商业教程 · 哑光特征与用量 |
| claim | claim:look-retro:techniques:0 | loreal-retro | modern take · sheer red lip | 复古红唇也可以用轻透带光泽的红色，面颊用淡腮红替代强修容。 | 商业教程 · 复古红唇的轻透变化 |
| claim | claim:look-tonal:techniques:0 | loreal-pairing | Pair cool tones、neutral 段 | 眼影可在冷色或暖色里配一对深浅色，也能用中性色衔接。 | 商业教程 · 眼影冷暖、邻近深浅搭配 |
