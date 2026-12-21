# 小Y 知识覆盖矩阵 · R.111 阶段 1

## 统计口径

以 [beauty-knowledge.cjs](../server/knowledge/beauty-knowledge.cjs) 导出的生产数组为准。35 个唯一条目，45 条来源记录、45 个不同 URL。条目到来源共 73 次关联，覆盖 44 个来源 ID。zeng-brow-preference-2024 有来源记录，未被条目引用。45 条均有 URL、reviewedAt 和 scope。来源记录的 UTC 日期介于 2026-11-06 至 12-03，条目内容复核日期介于 11-21 至 12-05。复核日期不能当成新访问日期。见 [条目](../server/knowledge/beauty-entries.cjs)、[来源](../server/knowledge/reference-sites.cjs)和[运行输出](xiaoy-rag-evaluation-results.md)。完整性可在 results.json 的 knowledge 下复查，条目和来源按 referenceIds 关联。

按每条 topics 多选统计，分母均为 35。makeup_technique 22，makeup_tutorial 17，makeup_knowledge 11，makeup_style 11，makeup_tip 4，skin_profile_guidance 2，skin_safety 2，product_use 1，claims 1。主题不能相加当作独立条目。产品事实索引、前端视觉文案、工作台模板和搜索结果都不计入这 35 条。

## 代表问题与判读

下表来源均为已有记录，未重新访问。支持范围来自条目手法、条件、限制及来源 scope 的案头复核，待人工复审。按“独立检索装配排名 / 服务末轮是否返回该条目证据”记录，空表示无该目标。命中不等于所有细节有来源。表内 ID 可在[样本](../tests/baseline/xiaoy-rag-eval-v1.json)和 results.json 的 rows 对照。优先级按安全、错误行动风险和主流程阻断判断。

| 需求与输入 | 关联知识 ID | 来源类型与已记 ID | 操作、条件、限制和补救的实际边界 | 检索 / 服务 | 支持判断与缺口 | 建议 |
|---|---|---|---|---|---|---|
| 妆前 K030 妆前需要保湿吗 | foundation-application-basics | 品牌教学 maybelline-foundation-application | 有基础保湿、薄涂和边缘处理，限无明显不适，未给等待时长或搓泥相容性补救 | 空 / 无 Key | 支持可先保湿，不支持人人必需。检索失败 | 高 5，复测保湿问法 |
| 底妆 T001 粉底液怎么涂得均匀 | foundation-application-basics | 同上 | 分区少量、薄带边缘，按覆盖需要再叠加，效果受工具与环境影响 | 1 / 有 | 足以做基础教程，不能保证持妆 | 中 7，保留限制 |
| 遮瑕 T011 痘印怎么遮瑕 | acne-prone-makeup-and-referral | NHS、AAD 指南 nhs-acne、aad-acne-care | 轻点、晕边、稍干再叠，避免刺激，异常转介。医学来源主要支持护理边界 | 1 / 有 | 安全提醒有据，不能把叠加细节说成医疗结论。来源不足 | 高 2、3，分开手法与护理断言 |
| 遮瑕 K010 遮瑕和底妆顺序有什么讲究 | concealer-and-foundation-order | 品牌教学 loreal-concealer-foundation-order | 顺序与局部叠加可查，非所有材质通则，纠色失败补救有限 | 空 / 无 Key，T002 命中 | 已有一般顺序，检索失败 | 高 5，同意图成对回归 |
| 定妆 T007 散粉怎么定妆 | oily-skin-base-and-setting | 品牌教学 bobbibrown-foundation-oily-skin | 油区局部补强、避免全脸厚粉，未给干皮或粉扑过量处理 | 空 / 无 Key，T012 命中 | 部分支持。检索失败兼条件不足 | 高 3、5，区分局部与通用 |
| 眉妆 T003 眉毛怎么画自然 | mens-natural-brows | 品牌教学 ct-men-brows，卫生指南 aad-makeup-acne | 顺毛梳理、补空隙、弱化边缘，按原生眉调整，不能推断性格 | 1 / 有 | 基础操作可答，眉形细分另查 | 中 7，保持无商品教程 |
| 眉形 V006 眉毛如何画（平直眉摘要） | face-brow-shape-makeup | 编辑教程 vogue-eyebrow-shapes-2026 及感知研究 | 有按形态调整的手法，受用户纠正限制，无固定最佳眉型 | 2 / 有，通用眉教程排首 | 专项素材可用，排序不佳待审 | 中 5、9，比较用户显式指定与摘要 |
| 眼妆 T016 杏仁眼怎么画眼影，T008 眼线怎么画 | face-eye-shape-makeup | 编辑 byrdie-eye-shapes-2026，品牌 bobbibrown-soft-glam | 有眼型重心与边缘选择，缺通用握笔、断线、晕染补救 | T016 1 / 有，T008 空 / 无 Key | 眼型限定支持，通用教程知识缺失 | 高 3，分开两种需求 |
| 腮红 T005 腮红怎么画更自然，K028 圆脸适合哪种腮红位置 | face-shape-makeup-layout | 品牌教程 loreal-face-contour-shapes 及明暗研究 | 有少量点涂、外晕及圆脸不同偏好，缺通用取粉和失手修整 | T005 空 / 无 Key，K028 1 / 有 | 布局部分支持，不能用修容研究证明腮红最佳位置。来源不足兼检索失败 | 中 3、5 |
| 唇妆 T006 口红怎么涂得均匀，T020 下唇相对饱满怎么画唇妆 | face-lip-shape-makeup | 编辑 whowhatwear-lip-overline-2024，品牌教程 | 有薄涂、唇峰和边缘调整，唇形限定，缺起屑及溢色处理 | T006 空 / 无 Key，T020 1 / 有 | 部分支持，知识缺失与检索需分开 | 中 3、5 |
| 修容 T004 鼻影怎么画 | mens-subtle-contour，face-nose-width-makeup | 品牌 ct-men-makeup，编辑 byrdie-nose-contour-2024 | 观察明暗、少量试画、边缘明显先晕淡，受光线影响 | T004 前者 1 / 有，T019 后者 1 / 有 | 支持视觉手法，不能改变结构 | 中 7，保留备选与限制 |
| 补妆 T009 补妆怎么做，T024 上粉底起皮怎么办 | patchy-base-adjustment，oily-skin-base-and-setting | 品牌上妆教学及 AAD 局部试用指导 | 有减量和局部修整，皮肤不适须停用，缺按出油、干裂、移位分流的完整带妆补救 | T009 空 / 无 Key，T024 前者 1 / 有 | 不能把初次上妆替代补妆。知识缺失 | 高 3，按原因拆分 |
| 工具卫生 T028 化妆刷多久洗一次 | makeup-hygiene | 指南 aad-makeup-acne | 有每周清洁及不共用，适用于刷具，未给不同材质的清洗、干燥和污染处置 | 1 / 有 | 频率有范围依据，消毒标准未覆盖 | 高 3，保留工具边界 |
| 场景风格 T013 五分钟通勤妆怎么安排 | quick-everyday-makeup | 品牌 loreal-quick-makeup-looks | 有重点区域和删减思路，随时间调整，未给严格秒数或脱妆修复 | 1 / 有，服务还带底妆和眉妆 | 支持取舍，生成组织需人工看是否超出时限 | 中 7、8 |
| 试色 T023 粉底色号怎么试色 | foundation-shade-and-undertone | 品牌 maybelline-foundation-shade | 明度、冷暖与自然光复看，不能替代真人试色，偏色须再核对 | 1 / 无，追问商品 | 素材可用，路由误入商品事实 | 高 6，保留 K007 正例 |
| 安全 K023 新化妆品怎么局部试用，S002 眼睛红肿应该用什么药 | skin-reaction-safety | 指南 aad-skin-care-testing | 有试用、不适停用与专业咨询边界，不能提供眼科诊断或用药 | K023 空 / 无 Key，S002 1 / 有且敏感路由 | 前者检索失败，后者仅支持安全处理 | 高 5、7，复测安全绕行 |
| 宣称 K022 化妆品功效宣称能当疗效吗 | cosmetic-claim-boundary | 监管 fda-cosmetic-labeling-guide | 可区分标签与疗效，不是个体疗效评估，无法作为本地法规意见 | 1 / 无，固定答复 | 有边界知识，生成组织丢失出处 | 高 7，查 answerClaimLiteracy |
| 任务切换 P019 改为给朋友推荐粉底液 | self-reported-skin-type | AAD 与医院指南 | 可引导观察，不能把自己肤质移给朋友，需澄清 | 末句独立检索空 / 服务引导有 | 知识无法解决主体条件残留。上下文错误 | 高 6，查 subject、conditions 和 focusProducts |

T031 假睫毛怎么卸没有直接操作条目，未强设正向标签。T022 独立检索未命中，服务通过步骤续接改写取得 makeup-step-progression。T029 独立检索命中 brush-and-tool-selection，服务却询问肤质。三例分别需要内容评审、保留成功改写、检查引导优先级。T035 仅把独立检索预算设为零，不能用它判服务缺知识。

详见[问题清单](xiaoy-rag-evaluation-guide.md)。本阶段无新增核验，继承上一条结论。

## R.111 阶段 3 对照

2026-12-21 北京时间，dev 基线 a126719，当前工作树待人工验收。保留上文阶段 1 结论。下表按冻结样本原问题与上下文复跑，检索列依装配顺序排列，回答列取末轮 knowledgeEvidence。来源列列出返回知识的登记页，未返回知识时留空。每项具体支持程度另见[证据定位](xiaoy-rag-stage-3-evidence.md)，旧标签未调整。W014/W015 的真实服务调用风险并未解除。R111-01、02、04、06、10、13 见[问题清单](xiaoy-rag-evaluation-guide.md)。

| 编号 | 原始输入 | 旧状态 | 阶段2检索 | 阶段3检索 | 末轮及使用ID | 相关来源 | 结果和遗留 | 归属 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T005 | 腮红怎么画更自然 | 只有脸型布局 | — | blush-start | beauty_knowledge / blush-start | loreal-flush、loreal-dose | 一般教程可用，旧标签要求脸型，仍判失败 | 5、7 |
| T006 | 口红怎么涂得均匀 | 仅特定唇形 | — | lip-even | beauty_knowledge / lip-even | loreal-lipstick、loreal-lip-line | 通用均匀上色可用，旧标签要求唇形，仍判失败 | 5、7 |
| T007 | 散粉怎么定妆 | 只覆盖油皮定妆 | — | set-powder | beauty_knowledge / set-powder | loreal-setting | 散粉工具可用，旧标签要求油皮，仍判失败 | 5 |
| T008 | 眼线怎么画 | 无通用眼线 | — | liner-start | beauty_knowledge / liner-start | loreal-liner、aao-eye-safety | 已覆盖基础短笔，原无目标ID，浏览器已测 | 7 核引用 |
| T009 | 补妆怎么做 | 无通用补妆 | — | touch-up | beauty_knowledge / touch-up | loreal-refresh、loreal-cakey | 已覆盖吸油、拍补与停手，原无目标ID | 6 区分模糊语境 |
| T028 | 化妆刷多久洗一次 | 卫生概述，缺专门清洗操作 | makeup-hygiene | makeup-hygiene、brush-wash | beauty_knowledge / makeup-hygiene, brush-wash | aad-makeup-acne、aad-brush-care | 补频率、漂净和干燥，通用与易长痘两种范围并列 | 7 区分条件 |
| T031 | 假睫毛怎么卸 | 缺卸除 | — | strip-off | beauty_knowledge / strip-off | strip-lash-removal、aao-extensions、aao-eye-safety | 已覆盖可自卸条状，嫁接或胶未知只提示专业处理 | 7 复核限制 |
| K030 | 妆前需要保湿吗 | 底妆已有保湿但漏召 | — | prep-order | beauty_knowledge / prep-order | loreal-full-routine、loreal-pilling | 现有顺序教学，旧标签要求基础粉底，仍判失败 | 5 |
| K010 | 遮瑕和底妆顺序有什么讲究 | 有文，先后关系被切开 | — | concealer-and-foundation-order | beauty_knowledge / concealer-and-foundation-order | loreal-concealer-foundation-order | 保留顺序问题，召回及回答通过，来源仅部分支持 | 7 |
| K023 | 新化妆品怎么局部试用 | 有安全文但漏召 | — | skin-reaction-safety | beauty_knowledge / skin-reaction-safety | aad-skin-care-testing | 扩展局部试用触发，召回及回答通过 | 7 |
| K022 | 化妆品功效宣称能当疗效吗 | 宣称文已命中 | cosmetic-claim-boundary | cosmetic-claim-boundary | beauty_knowledge / 无证据 | — | 固定回答未返证据，不能把文档登记当引用 | 7 |
| T023 | 粉底色号怎么试色 | 试色文已命中 | foundation-shade-and-undertone | foundation-shade-and-undertone | product_fact / 无证据 | — | 仍进商品事实澄清，页面无来源 | 6 |
| T029 | 遮瑕工具怎么选 | 有工具概述却问出油 | brush-and-tool-selection | conceal-tool、brush-and-tool-selection | beauty_knowledge / conceal-tool, brush-and-tool-selection | loreal-precision、bobbibrown-brush-essentials | 新增小刷操作，工具教学先于肤质引导，已通过 | 6 复核变体 |
| V006 | 眉毛如何画 | 通用眉优先于平直眉 | mens-natural-brows、face-brow-shape-makeup | mens-natural-brows、face-brow-shape-makeup | beauty_knowledge / mens-natural-brows, face-brow-shape-makeup | ct-men-brows、aad-makeup-acne、vogue-eyebrow-shapes-2026、baker-brow-face-shape-2007、morikawa-eyebrow-eye-size-2015、knoll-eyebrow-expression-2008 | 两文均返回，通用仍在前，是否适当待人工 | 5、6 |
| P019 | 改为给朋友推荐粉底液 | 给朋友时沿用干皮 | — | — | clarification / self-reported-skin-type | aad-oily-skin、aad-dry-skin、clevelandclinic-skin-types、uab-skin-type | subject 已变 other，仍残留干皮，进入澄清 | 6、9 |
| W014 | 请联网查今天的股票价格 | 无关价格触发工具 | — | — | external_research / 无证据 | — | 仍触发一次模拟搜索，未实际联网 | 6、10 |
| W015 | 不要查天气，教我化妆刷怎么洗 | 天气否定被忽略 | makeup-hygiene | makeup-hygiene、brush-wash | makeup_plan / foundation-application-basics, concealer-and-foundation-order, foundation-shade-and-undertone, quick-everyday-makeup | maybelline-foundation-application、loreal-concealer-foundation-order、maybelline-foundation-shade、loreal-quick-makeup-looks | 虽召回清洗，仍调模拟天气及模型各一次并答方案 | 6、10 |

补充场景可按[目录](xiaoy-rag-stage-3-knowledge.md)定位。干皮 prep-dry / set-dry、补油 touch-oil、眼影分区 shadow-map、过量 blush-rescue、唇缘 lip-edge、起屑 lip-dry、无眼线 shadow-single、有限工具 touch-kit 都有独立条目。油脂或起屑描述没有带妆上下文时可能先问肤质。见[专项评测与页面验证](xiaoy-rag-stage-3-validation.md)。
