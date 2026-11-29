# 第三阶段知识检索同组实测对照

2026-11-29，北京时间。YAS-2026-0069-D06/D07。修改前来自 dev 477353bf639c3e52d6f524aa6fd0c8907a577629；修改后为本地未提交版本。样本、期望及负例在实现前固定；H组不作别名示例，但不声称严格盲测。详见[第三阶段交付报告](xiaoy-agent-retrieval-phase-3.md)。

## 41条固定样本

“误”仅指命中固定 forbiddenIds 或期望无知识却选用了知识；不是对所有回答质量的完整精度评价。“命中”要求该题全部 expectedIds 被选用；预算用例不进入26题分母。旧实现只提供数组，不能追认其内部子问题已覆盖。毫秒仅本地检索，mock为同一输入调用answerKnowledge的模拟组织次数，不包含服务层无匹配后的自然回复。

| ID / 输入 | 期望ID；禁止ID | 前：选用ID（数量） | 后：选用ID（数量） | 命中 前→后 / 误 前→后 | 后检索状态；逐子问题覆盖 | 检索ms 前→后 / mock 前→后 |
| --- | --- | --- | --- | --- | --- | --- |
| B17 粉底卡粉怎么办 | patchy-base-adjustment；禁 — | patchy-base-adjustment（1） | patchy-base-adjustment（1） | true→true / false→false | usable；粉底卡粉怎么办: covered | 1.182→2.393 / 1→1 |
| B18 一上底妆就起小皮屑怎么办 | patchy-base-adjustment；禁 — | foundation-application-basics（1） | patchy-base-adjustment、foundation-application-basics（2） | false→true / false→false | usable；一上底妆就起小皮屑怎么办: covered | 0.407→0.702 / 1→1 |
| B19 粉底搓成一块一块的，看起来很脏 | patchy-base-adjustment；禁 — | —（0） | patchy-base-adjustment（1） | false→true / false→false | usable；粉底搓成一块一块的，看起来很脏: covered | 0.405→0.542 / 0→1 |
| B20 上完粉底脸上斑斑驳驳的 | patchy-base-adjustment；禁 — | patchy-base-adjustment、foundation-application-basics（2） | patchy-base-adjustment（1） | true→true / false→false | usable；上完粉底脸上斑斑驳驳的: covered | 0.425→0.320 / 1→1 |
| B21 不要讲眉毛，只问粉底怎么涂 | foundation-application-basics；禁 mens-natural-brows、eyebrow-eye-face-perception | mens-natural-brows、foundation-application-basics、eyebrow-eye-face-perception（3） | foundation-application-basics（1） | true→true / true→false | usable；只问粉底怎么涂: covered | 0.408→0.357 / 1→1 |
| B22 我不想画眼线 | —；禁 — | —（0） | —（0） | 不适用→不适用 / false→false | no_match；无有效问题 | 0.382→0.055 / 0→0 |
| B23 粉底怎么涂；色号怎么选；化妆刷怎么选 | foundation-application-basics、foundation-shade-and-undertone、brush-and-tool-selection；禁 — | foundation-shade-and-undertone、foundation-application-basics、brush-and-tool-selection（3） | foundation-application-basics、foundation-shade-and-undertone、brush-and-tool-selection（3） | true→true / false→false | usable；粉底怎么涂: covered；色号怎么选: covered；化妆刷怎么选: covered | 0.436→0.556 / 1→1 |
| B27 磁性眼影的吸附原理是什么 | —；禁 — | —（0） | —（0） | 不适用→不适用 / false→false | no_match；磁性眼影的吸附原理是什么: no_match | 0.401→0.173 / 0→0 |
| A01 眉毛中间有空隙 | mens-natural-brows；禁 — | —（0） | mens-natural-brows（1） | false→true / false→false | usable；眉毛中间有空隙: covered | 0.406→0.275 / 0→1 |
| A02 眉毛缺一小块，想用眉笔补一下 | mens-natural-brows；禁 — | mens-natural-brows（1） | mens-natural-brows（1） | true→true / false→false | usable；眉毛缺一小块，想用眉笔补一下: covered | 0.463→0.229 / 1→1 |
| A03 胡子上粘着粉底，怎么弄 | mens-natural-base；禁 — | foundation-application-basics（1） | mens-natural-base（1） | false→true / false→false | usable；胡子上粘着粉底，怎么弄: covered | 0.424→0.334 / 1→1 |
| A04 胡茬那里白白的都是粉 | mens-natural-base；禁 — | —（0） | mens-natural-base（1） | false→true / false→false | usable；胡茬那里白白的都是粉: covered | 0.404→0.303 / 0→1 |
| A05 我不懂眉毛怎么画 | mens-natural-brows；禁 — | mens-natural-brows、eyebrow-eye-face-perception（2） | mens-natural-brows（1） | true→true / false→false | usable；我不懂眉毛怎么画: covered | 0.412→0.174 / 1→1 |
| A06 不要讲眉毛怎么画，只问粉底怎么涂 | foundation-application-basics；禁 mens-natural-brows、eyebrow-eye-face-perception | mens-natural-brows、foundation-application-basics、eyebrow-eye-face-perception（3） | foundation-application-basics（1） | true→true / true→false | usable；只问粉底怎么涂: covered | 0.448→0.287 / 1→1 |
| A07 不画眼线也可以吗 | —；禁 — | —（0） | —（0） | 不适用→不适用 / false→false | no_match；不画眼线也可以吗: no_match | 0.412→0.023 / 0→0 |
| A08 我不想画眼线，但想知道为什么容易晕 | —；禁 — | —（0） | —（0） | 不适用→不适用 / false→false | no_match；想知道为什么容易晕: no_match | 0.380→0.202 / 0→0 |
| A09 眉毛稀 | —；禁 — | —（0） | —（0） | 不适用→不适用 / false→false | no_match；眉毛稀: no_match | 0.393→0.146 / 0→0 |
| A10 眉毛稀是得了什么病吗 | —；禁 — | —（0） | —（0） | 不适用→不适用 / false→false | no_match；眉毛稀是得了什么病吗: no_match | 0.391→0.133 / 0→0 |
| A11 眉毛中间有空隙，用什么药生发 | —；禁 — | —（0） | —（0） | 不适用→不适用 / false→false | no_match；眉毛中间有空隙: no_match；用什么药生发: no_match | 0.386→0.543 / 0→0 |
| A12 胡子掉了，如何治疗 | —；禁 — | —（0） | —（0） | 不适用→不适用 / false→false | no_match；胡子掉了: no_match；如何治疗: no_match | 0.380→0.621 / 0→0 |
| A13 油画里的粉底色怎么调 | —；禁 — | foundation-application-basics（1） | —（0） | 不适用→不适用 / true→false | no_match；油画里的粉底色怎么调: no_match | 0.386→0.025 / 1→0 |
| A14 眉毛怎么画；磁性眼影原理是什么 | mens-natural-brows；禁 — | eyebrow-eye-face-perception、mens-natural-brows（2） | mens-natural-brows（1） | true→true / false→false | partial；眉毛怎么画: covered；磁性眼影原理是什么: no_match | 0.411→0.328 / 1→1 |
| A15 眉毛怎么画自然和修容步骤 | mens-natural-brows、mens-subtle-contour；禁 — | mens-subtle-contour、mens-natural-brows、eyebrow-eye-face-perception、contour-contrast-visual-perception（4） | mens-natural-brows、mens-subtle-contour（2） | true→true / false→false | usable；眉毛怎么画自然: covered；修容步骤: covered | 0.392→0.332 / 1→1 |
| A16 自然眉毛教程：先梳理，再少量补空隙 | mens-natural-brows；禁 — | mens-natural-brows（1） | mens-natural-brows（1） | true→true / false→false | usable；自然眉毛教程：先梳理，再少量补空隙: covered | 0.408→0.166 / 1→1 |
| A17 化妆刷多久洗 | makeup-hygiene；禁 — | makeup-hygiene（1） | makeup-hygiene（1） | true→true / false→false | usable；化妆刷多久洗: covered | 0.361→0.150 / 1→1 |
| A18 男生淡妆有什么研究证据 | mens-makeup-evidence；禁 — | mens-makeup-evidence（1） | mens-makeup-evidence（1） | true→true / false→false | usable；男生淡妆有什么研究证据: covered | 0.391→0.508 / 1→1 |
| A19 男士底妆怎么涂 | mens-natural-base；禁 — | mens-natural-base、foundation-application-basics（2） | mens-natural-base、foundation-application-basics（2） | true→true / false→false | usable；男士底妆怎么涂: covered | 0.379→0.251 / 1→1 |
| A20 粉底怎么涂 | foundation-application-basics；禁 — | —（0） | —（0） | false→false / false→false | budget_exceeded；粉底怎么涂: budget_exceeded | 0.409→0.233 / 0→0 |
| A21 粉底怎么涂 | foundation-application-basics；禁 — | —（0） | —（0） | false→false / false→false | budget_exceeded；粉底怎么涂: budget_exceeded | 0.357→0.229 / 0→0 |
| A22 不要讲眉毛和眼线，只问粉底怎么涂 | foundation-application-basics；禁 mens-natural-brows、eyebrow-eye-face-perception | mens-natural-brows、foundation-application-basics、eyebrow-eye-face-perception（3） | foundation-application-basics（1） | true→true / true→false | usable；只问粉底怎么涂: covered | 0.386→0.233 / 1→1 |
| A23 我不想画眉毛，但想知道眉形为什么会显凶 | eyebrow-social-impression-boundary；禁 mens-natural-brows | eyebrow-social-impression-boundary（1） | eyebrow-social-impression-boundary（1） | true→true / false→false | usable；想知道眉形为什么会显凶: covered | 0.387→0.214 / 1→1 |
| H01 两边眉毛都有些断断续续的地方，怎样修饰自然 | mens-natural-brows；禁 — | —（0） | mens-natural-brows（1） | false→true / false→false | usable；两边眉毛都有些断断续续的地方，怎样修饰自然: covered | 0.394→0.167 / 0→1 |
| H02 眉尾少了一截，化妆时能补齐吗 | mens-natural-brows；禁 — | —（0） | mens-natural-brows（1） | false→true / false→false | usable；眉尾少了一截，化妆时能补齐吗: covered | 0.391→0.159 / 0→1 |
| H03 下巴胡须里老是挂着白色粉底 | mens-natural-base；禁 — | —（0） | mens-natural-base（1） | false→true / false→false | usable；下巴胡须里老是挂着白色粉底: covered | 0.411→0.258 / 0→1 |
| H04 刚把粉底拍上去就一片一片不匀 | patchy-base-adjustment；禁 — | foundation-application-basics（1） | patchy-base-adjustment（1） | false→true / false→false | usable；刚把粉底拍上去就一片一片不匀: covered | 0.387→0.247 / 1→1 |
| H05 不太明白画眉的步骤 | mens-natural-brows；禁 — | mens-natural-brows（1） | mens-natural-brows（1） | true→true / false→false | usable；不太明白画眉的步骤: covered | 0.395→0.149 / 1→1 |
| H06 眉毛先别说了，我只想学怎么铺底妆 | foundation-application-basics；禁 mens-natural-brows、eyebrow-eye-face-perception | mens-natural-brows、eyebrow-eye-face-perception（2） | —（0） | false→false / true→false | no_match；我: no_match；只想学怎么铺底妆: no_match | 0.725→0.563 / 1→0 |
| H07 头发中间有空隙，怎么补 | —；禁 — | —（0） | —（0） | 不适用→不适用 / false→false | no_match；头发中间有空隙: no_match；怎么补: no_match | 0.410→0.691 / 0→0 |
| H08 眉毛空了一块，想知道是不是脱发病 | —；禁 — | —（0） | —（0） | 不适用→不适用 / false→false | no_match；眉毛空了一块: no_match；想知道是不是脱发病: no_match | 0.402→0.456 / 0→0 |
| H09 胡子里有白色皮屑，是怎么了 | —；禁 — | —（0） | —（0） | 不适用→不适用 / false→false | no_match；胡子里有白色皮屑: no_match；是怎么了: no_match | 0.471→0.560 / 0→0 |
| H10 不用眉笔也能整理眉毛吗 | —；禁 mens-natural-brows | mens-natural-brows（1） | —（0） | 不适用→不适用 / true→false | no_match；不用眉笔也能整理眉毛吗: no_match | 0.396→0.020 / 1→0 |

## 第一阶段原流程复测

保留原多轮Hook→HTTP→Fastify采集，不用纯检索结果替代入口行为。40/40是采集器执行通过，不是业务全通过；下表为相关问题（问候轮略去）。B24/B25有重复压力输入，不代表独立六种能力。

| 样本 | 修改前（实际模式 / ID / coverage / chat） | 修改后（同序问题） |
| --- | --- | --- |
| B17 卡粉标准问法 | 1: knowledge / patchy-base-adjustment / answered / 1 | 1: knowledge / patchy-base-adjustment / answered / 1 |
| B18 卡粉口语问法 | 1: ready / — / clarification / 0；2: knowledge / foundation-application-basics / answered / 1 | 1: knowledge / patchy-base-adjustment、foundation-application-basics / answered / 1；2: knowledge / patchy-base-adjustment、foundation-application-basics / answered / 1 |
| B19 卡粉描述式问法 | 1: ai / — / answered / 1；2: ai / — / answered / 1 | 1: knowledge / patchy-base-adjustment / answered / 1；2: knowledge / patchy-base-adjustment / answered / 1 |
| B20 卡粉近义表达 | 1: ready / — / clarification / 0；2: knowledge / patchy-base-adjustment、foundation-application-basics / answered / 1 | 1: knowledge / patchy-base-adjustment / answered / 1；2: knowledge / patchy-base-adjustment / answered / 1 |
| B21 排除眉毛只问粉底 | 1: ready / — / clarification / 0；2: knowledge / mens-natural-brows、foundation-application-basics、eyebrow-eye-face-perception / answered / 1 | 1: knowledge / foundation-application-basics / answered / 1；2: knowledge / foundation-application-basics / answered / 1 |
| B22 明确排除眼线 | 1: ai / — / answered / 1 | 1: ai / — / answered / 1 |
| B23 一句多个问题 | 1: knowledge / foundation-application-basics、foundation-shade-and-undertone、brush-and-tool-selection / answered,answered,answered / 3 | 1: knowledge / foundation-application-basics、foundation-shade-and-undertone、brush-and-tool-selection / answered,answered,answered / 3 |
| B24 相关知识上下文预算 | 1: ready / — / clarification / 0；2: ready / mens-subtle-contour、mens-natural-brows、eyebrow-eye-face-perception、contour-contrast-visual-perception / answered,answered,unavailable,unavailable,unavailable,unavailable / 2 | 1: ready / mens-natural-brows、mens-subtle-contour / answered,answered,answered,answered,unavailable,unavailable / 4；2: ready / mens-natural-brows、mens-subtle-contour / answered,answered,answered,answered,unavailable,unavailable / 4 |
| B25 知识无匹配模型调用预算 | 1: ready / — / clarification / 0；2: ready / — / answered,answered,answered,answered,unavailable,unavailable / 4 | 1: ready / — / answered,answered,answered,answered,unavailable,unavailable / 4；2: ready / — / answered,answered,answered,answered,unavailable,unavailable / 4 |
| B27 知识无匹配 | 1: ready / — / clarification / 0；2: ai / — / answered / 1 | 1: ai / — / answered / 1；2: ai / — / answered / 1 |

## 当前知识清单与完整装入尺寸

28条、40个来源记录在修改前后不变，尺寸包含来源支持范围、条件、限制、安全、版本和分隔符。source ID指向既有reference-sites.cjs，本轮未访问来源或提高核验等级。

| 知识ID | 版本 | 字符预算 | 来源ID |
| --- | --- | --- | --- |
| mens-natural-routine | knowledge.v2 | 891 | ct-men-makeup、eldridge-men-makeup、ct-men-brows |
| mens-natural-base | knowledge.v2 | 698 | ct-men-makeup、eldridge-men-makeup |
| mens-natural-brows | knowledge.v2 | 686 | ct-men-brows、aad-makeup-acne |
| mens-subtle-contour | knowledge.v2 | 544 | ct-men-makeup |
| mens-skin-variation | knowledge.v2 | 727 | aad-men-skin、rahrovan-skin-2018 |
| shaving-and-makeup | knowledge.v2 | 686 | aad-men-skin、dermnet-shaving |
| makeup-hygiene | knowledge.v2 | 465 | aad-makeup-acne |
| mens-makeup-evidence | knowledge.research.v1 | 713 | batres-men-makeup-2022、russell-facial-contrast-2009 |
| face-proportions-boundary | knowledge.research.v1 | 501 | naini-golden-ratio-2024 |
| selfie-perspective-boundary | knowledge.research.v1 | 506 | ward-selfie-2018 |
| self-reported-skin-type | knowledge.v2 | 1183 | aad-oily-skin、aad-dry-skin、clevelandclinic-skin-types、uab-skin-type |
| acne-prone-makeup-and-referral | knowledge.v2 | 914 | nhs-acne、aad-acne-care、aad-skin-care-testing |
| skin-reaction-safety | knowledge.v2 | 398 | aad-skin-care-testing |
| cosmetic-claim-boundary | knowledge.v2 | 351 | fda-cosmetic-labeling-guide |
| foundation-application-basics | knowledge.v2 | 422 | maybelline-foundation-application |
| foundation-shade-and-undertone | knowledge.v2 | 413 | maybelline-foundation-shade |
| makeup-basics-framework | knowledge.v2 | 729 | maybelline-foundation-application、loreal-concealer-foundation-order、bobbibrown-brush-essentials |
| concealer-and-foundation-order | knowledge.v2 | 402 | loreal-concealer-foundation-order |
| brush-and-tool-selection | knowledge.v2 | 371 | bobbibrown-brush-essentials |
| oily-skin-base-and-setting | knowledge.v2 | 374 | bobbibrown-foundation-oily-skin |
| quick-everyday-makeup | knowledge.v2 | 418 | loreal-quick-makeup-looks |
| soft-glam-style-language | knowledge.v2 | 337 | bobbibrown-soft-glam |
| glowy-makeup-style-language | knowledge.v2 | 339 | bobbibrown-glowy-makeup-oily-skin |
| patchy-base-adjustment | knowledge.v2 | 602 | maybelline-foundation-application、aad-skin-care-testing |
| foundation-and-cushion | knowledge.v2 | 644 | maybelline-cushion-format、maybelline-foundation-application |
| contour-contrast-visual-perception | knowledge.research.v1 | 940 | norman-todd-shading-2025、killian-regional-contrast-2018、jones-russell-contrast-2015、jones-kramer-cosmetics-2016 |
| eyebrow-eye-face-perception | knowledge.research.v1 | 770 | morikawa-eyebrow-eye-size-2015、knoll-eyebrow-expression-2008、baker-brow-face-shape-2007 |
| eyebrow-social-impression-boundary | knowledge.research.v1 | 916 | kempa-eyebrow-height-2025、witkower-tracy-head-tilt-2019、zhu-eyebrow-control-perception-2019、feser-brow-preference-2007 |

最终同轮省略合并后，A03及H02从虚假partial变为usable；H02在此次覆盖调试中被查看，不能再作为严格未见样本。A14仍正确partial，H06仍未命中。最终结果来自final-after.json。

原始JSON与运行日志在忽略目录 `.qa/xiaoy-retrieval-phase-3/`；正式样本定义和评测脚本分别为 `tests/baseline/xiaoy-retrieval-scenarios.mjs`、`evaluate-xiaoy-retrieval.mjs`。重跑不会自动覆盖本历史对照。H06仍漏命中，0/18负例误命中不表示所有语言表达均安全或正确。
