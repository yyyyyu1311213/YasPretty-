# R.111 阶段 5 检索评测

北京时间 2026-12-22 · R111-06、09、10、12、13 · done / 人工验收通过。20:55 负责人确认整体验收并授权上传；人工确认不改变标签来源，所有阶段五语义目标仍为合成标签，manual=pending。首轮验证与调修后回归分别列出。[运行方法与失败记录](xiaoy-rag-stage-5-validation.md)

## 五、样本、分母与对照

- 同一 Windows 11 10.0.26200 x64，Node v24.18.0，Intel(R) Core(TM) i9-14900HX，32 逻辑线程，离线模拟，未测公网。基线 `26d478c6b0a972643615bf2df3053521d7f390e6`。冻结 `xiaoy-rag-synthetic-v1` 样本摘要 `68f5813688c1e5ca61fc7a2e924055f779c3660cefe8cb22ff68b4c65b85e137`，脚本 `5ec81b733a50284b8d7b0c26b8a15bb84ba4b40a56a7fa8a1298a986d2e485bf`。前后两次冻结 versions 只有 aliases 摘要变化。实际产品摘要 `5d723924cbe68478502d271aa5fa2544e437ae1219846607f02f570744c7a41d`，知识快照 `knowledge:bdf9b6a5e669e45991d91e7380dedd71f84decb1f107c9456eeb3bd926764029`。
- 阶段五样本 `d766fe9af87da082b1675fb9847b7ada0816fd0c172ea6b66fd3ca6462d09963`，初版词法版本 lexical.5.1 / `5a5a46c7ec6f207f40001d810e36176d54b8e9ccc1ed292dc1aa2e72856471df`，交付 lexical.5.5 / `532d42725f893f3f98453557d60b6950b418545c8e42c84f5c96c7c68b4bb4c9`。183 题中开发 93（包括 7 道预算题），验证 90。合计单目标 130、多目标 14、无匹配负例 36、纯预算 3。正例共 144 题，161 个指定方法片段，14 道多题共 31 个目标。明确标有禁用文档的 6 题单列。标签指向仓库 technique 原始位置，未标注的额外资料不能视为全对。涵盖底妆到唇妆、口语、错字、混合语言、部位、操作、选择、否定、纠正、复合、产品干扰、医疗等。SKU 和字段资格另由商品套件核对，失效、重建、视觉、极长输入及降级见 Vitest 与浏览器，不把这些冒充 183 题中的独立正例。
- A 用 git show 从固定提交加载旧检索及其旧词表，共用当前同内容仓库。B 先以新查询拆解扩展，再交 A。C 在新资格与预算实现下用标题、术语、条件的中文字段 BM25，整篇装配。D 加正文召回、特征分支、片段选择。E 加目的、特异性和补救重排。F 每题先入一组，再补候选。B→C 同时更换准入和序列化，不能单独归因 BM25。各路相同题序、上限与真实序列化计量，包装内容有变化。A～F 为检索实验，生产仅走 F。
- Hit@k 为前 k 篇入包结果至少有一个目标的题数 / 144。首位相关以 Hit@1 为代理。单目标另除 130。Recall@k 为逐题命中目标数除该题目标数后的宏平均，多目标另除 14。MRR@6 取最早正确名次倒数，未命中取零。每道本批多目标题对应不同文档。直接片段为命中 ID 与目标交集，入包片段还要求方法正文实际出现在序列化中，含为完整性补的关联步骤。A、B 的旧 matched 把整篇当命中，C 没有正文检索，直接计数不可横比。
- 子题覆盖和整题完整分别除以 31、14，按指定方法齐全判断。负例误召为有入包结果，正确拒绝为 no_match，分母均 36。泄漏检查原始有效匹配与入包中有无明示排除 ID。无效证据检查记录、文档、来源版本与片段归属，分母为逐题入包关系次数，含登记。超限检查最终 UTF-16 长度和文档数，分母 183。没有把未标注的引用语义当作已验证。
- 每路先预热 15 道开发题，P50/P95 为 183 次检索从调用到返回的最近秩毫秒，含查询处理，排除评测断言、写盘、模型和网络。未测真实 token。

|路|Hit 1/3/6|单目标 Hit|Recall 1/3/6|多目标 Recall|MRR|直接 / 入包|覆盖 / 完整|误召 / 拒绝|总字符|P50 / P95 ms|
|---|---|---|---|---|---|---|---|---|---|---|
|A|111/117/117|98/104/104|0.7222/0.7928/0.7928|0.4286/0.7262/0.7262|0.7917|129 / 126|22 / 7|4 / 32|95177|0.1126 / 0.2362|
|B|132/139/139|118/125/125|0.8646/0.9537/0.956|0.4643/0.881/0.9048|0.941|156 / 153|28 / 11|4 / 32|112667|0.1245 / 0.2162|
|C|138/141/141|124/127/127|0.9063/0.9676/0.9699|0.4643/0.881/0.9048|0.9688|149 / 155|28 / 11|0 / 36|108448|0.4559 / 0.8599|
|D|141/144/144|127/130/130|0.9271/0.9954/0.9977|0.4643/0.9524/0.9762|0.9884|145 / 160|30 / 13|0 / 36|108549|0.4723 / 0.8502|
|E|144/144/144|130/130/130|0.9479/0.9977/0.9977|0.4643/0.9762/0.9762|1|145 / 160|30 / 13|0 / 36|108045|0.4416 / 0.8305|
|F|144/144/144|130/130/130|0.9479/0.9977/0.9977|0.4643/0.9762/0.9762|1|145 / 160|30 / 13|0 / 36|108045|0.4392 / 0.8281|

|路|开发 Hit（69）|复测 Hit（75）|复测片段（79）|复测误召（15）|总证据关系|
|---|---|---|---|---|---|
|A|45/49/49|66/68/68|72|2|439|
|B|60/65/65|72/74/74|78|2|517|
|C|63/66/66|75/75/75|79|0|500|
|D|67/69/69|74/75/75|79|0|514|
|E|69/69/69|75/75/75|79|0|511|
|F|69/69/69|75/75/75|79|0|511|

交付实验各路无效关系、预算超限和明示排除泄漏均 0。B 补 27 个目标片段，仍有 4 个误召。C 净增 2 个片段并消除这 4 个负例，代价为 b3 整篇挤掉底妆、b4 从眼影换成口红。D 净增 5 个片段，恢复 b3，b4 的第二项又从口红换回眼影。E 首位新增 3 题。F 仅调整 d045、d048、v072、b6 的次序，按用户顺序覆盖，未增加总体命中数。各步分别有 31、27、13、11、4 个选择、入包或状态变化，新增负例误召均为零。逐步 gained、lost、rank 与 status 见本地各路 delta.json。

### 开发集参数

|k1|b|门槛|补充上限|Hit 1/3/6|MRR|入包|误召|总字符|
|---|---|---|---|---|---|---|---|---|
|0.8|0.4|6|1|68/69/69|0.9928|80|0|53608|
|1.2|0.65|9|2|69/69/69|1|81|0|54220|
|1.6|0.85|14|2|69/69/69|1|81|0|54220|
|1.2|0.65|18|1|67/67/67|0.971|78|0|52468|
|1.2|0.65|9|0|69/69/69|1|80|0|47490|

第二、三组在当前开发标签并列。取第二组以保留较低词法门槛和中等长度修正。更高门槛丢正例，无补充省字符但少一条目标片段。样本量有限，未证明全局最优。

## 六、实际收益和代价

**首轮未参与调参的验证集**。保留 experiment 结果。90 题中 75 正例的 Hit@1/3/6 从 66/68/68 到 69/71/71，Recall 从 .8533/.9067/.9067 到 .8933/.9467/.9467，MRR .8933→.9333，片段 72→75 /79，误召 2→0 /15，多题完整均 4/4。首轮全部 183 题为 138/140/140，MRR .9653，入包 156/161。检查之后补了 v009 两品类选用、v013 点遮刷具、v055 两种距离、v060 低饱和配色。又按 v006、v011 纠正误拆，v023、v067 纠正首位。以下复测已看过样本，不可报告为独立泛化准确率。首轮工作树未提交，保留本地输出和版本摘要，当前脚本只能直接复现交付算法和固定旧版。

|指标|旧版|交付复测|变化与判读|
|---|---|---|---|
|冻结端到端|203/250|210/250|+7，无通过转失败|
|冻结独立首位 / 前三 / 前六|68 / 77 / 77|75 / 83 / 83|分母 89，MRR .815→.888|
|知识专项|198/202|201/202|+3，首位 185→187 /188|
|阶段五首位|111/144|144/144|+33，含开发题和已复盘验证题|
|Top-3 有命中|117/144|144/144|+27|
|Top-6 宏召回|.7928|.9977|+.2049，三题两篇上限仍缺一项|
|MRR@6|.7917|1|+.2083，不等于答复正确率|
|至少一条目标方法入包|117/144|144/144|+27|
|指定片段实际入包|126/161|160/161|+34，78.26%→99.38%|
|子题 / 完整覆盖|22/31，7/14|30/31，13/14|+8 项，+6 题|
|无关召回 / 正确拒绝|4/36，32/36|0/36，36/36|负例改善，未计算未标注的额外噪声|
|否定主题泄漏 / 超预算|0/6，0/183|0/6，0/183|已测无新增|
|无效关系|0/439|0/511|只检查证据关联和有效期，不代表逐句真值|
|商品错版禁链|0/11|0/11|商品套件均 231/231，已测未见新增身份串用|
|字符利用|95177/572752|108045/572752|16.62%→18.86%，同上限下提供更多资料|
|P50 / P95 毫秒|.1126 / .2362|.4392 / .8281|+.3266 / +.5919，耗时增加|

## 七、具体片段与问题变化

以下为合成问法和真实仓库片段，名次按所列目标所属文档计算。claim 表示限定断言，chunk 只支持片段，登记只表明文档关联。完整前后序列见下表。

|题目|名次|入包片段及原句|来源 ID 和层级|原因|
|---|---|---|---|---|
|d001 粉底怎么铺才不会厚|∅ → 1|foundation-application-basics:techniques:0（直接）底妆可以先完成基础保湿，再从少量开始分区铺开：通常先处理面中和需要均匀的区域，再用海绵、刷具或手指把边缘薄薄带开；需要更多遮盖时分次叠加，不要一开始把全脸堆厚。|登记 maybelline-foundation-application|铺→涂|
|d002 鼻子旁边卡粉如何处理|∅ → 1|touch-nose:techniques:0（直接）鼻侧有明显粉边时，可用粉扑干净的边缘轻按衔接。|loreal-cushion-puff claim|鼻侧＋积粉|
|d003 我脸上这里有妆那里没妆，能补救吗|∅ → 1|base-mask:techniques:0（直接）局部斑驳时可以用美妆海绵轻拍不均的地方，重新衔接。|loreal-cakey claim|妆面不匀|
|d005 眼睛间隔显得远，化妆怎么处理|∅ → 1|face-eye-spacing-makeup:techniques:1（直接）偏宽眼距：如果想增加内侧聚焦感，可在眼头附近用少量中等深度颜色贴近睫毛根部轻晕，眼线保持短而细；若喜欢清透或保留宽阔感，可以跳过眼头加深。|登记 byrdie-eye-shapes-2026、morikawa-eyebrow-eye-size-2015、killian-regional-contrast-2018|远近转成眼距方向|
|d006 腮红一打就显得脸很脏|∅ → 1|blush-rescue:techniques:0（直接）用粉底刷或美妆海绵把过重的腮红轻轻晕淡。|loreal-even claim|腮红色块补救|
|d007 口红涂出去用什么收边|∅ → 1|lip-edge:techniques:1（直接）颜色涂出界就用干净棉签从外侧轻轻清掉，再用接近口红的唇线色补缺口。|loreal-lipstick chunk|越界提示|
|d011 为什么妆前越保湿反而越搓泥|2 → 1|prep-pill:techniques:0（直接）等前一层充分吸收后再上下一层，叠得太急可能会搓泥。|loreal-pilling claim|搓泥正文高于一般顺序|
|d017 化妆刷几天洗一次|2 → 1|brush-wash:techniques:0（直接）一般建议每7至10天清洗一次。用流动温水冲刷毛尖，蘸温和洗发水的水溶液轻转，再冲到水清。吸去余水，平放在毛巾上，让毛尖伸出台面晾干。|aad-brush-care claim|刷洗教程在前，泛卫生仍保留|
|d029 黑眼圈如何遮|∅ → 1|conceal-under:techniques:0（直接）遮瑕从需要覆盖的地方薄薄铺一层，不够再加。|loreal-spot claim|眼下遮瑕优先|
|d037 上唇厚怎么涂口红|2 → 1|face-lip-shape-makeup:techniques:0（直接）上唇相对饱满：沿自然轮廓薄涂；想让唇峰更清晰时，只在唇峰两侧用唇刷轻轻整理，不必把唇线向外扩大。|登记 whowhatwear-lip-overline-2024、killian-regional-contrast-2018、bobbibrown-soft-glam|上唇特征优先|
|d044 我是混油皮，鼻翼卡粉，下午还容易出油，怎么上底妆|∅ → 2|touch-oil:techniques:0（直接）用吸油纸轻按出油处，避免来回擦。|aad-oily-skin claim|鼻翼与午后出油分题，保留混油条件|
|d046 黑眼圈怎么遮，遮完之后怎么定妆|∅ → 2|set-powder:techniques:0（直接）定妆粉有散装和压盘等形式，可用刷子、粉扑或海绵上。|loreal-setting claim|补入定妆步骤|
|d077 颧骨反光太明显怎么减淡|∅ → 1|highlight:techniques:1（直接）与腮红相邻时只衔接边缘。亮面太大就用干净海绵轻按减量，额鼻反光明显时可以不加。|登记 loreal-light|正文反光词交叉命中|
|d078 怎么在眼窝转折上方扫过渡色|∅ → 1|shadow-transition:techniques:0（直接）先在眼窝转折上方用蓬松刷扫过渡色，再放深色。|loreal-transition claim|眼窝过渡词法召回|
|v055 眼影和眉眼距离有什么研究|∅ → 1|eye-contrast:techniques:0（直接）在这项实验里，眉毛位置和眼影会影响观察者对眼睛大小的判断，部分效果随观看距离而变。|morikawa-eyebrow-eye-size-2015 claim|眉眼距离排除两眼间距|
|b5 杏仁眼怎么画；方脸怎么打腮红|∅ → 2|face-shape-makeup-layout:techniques:1（直接）方脸：腮红可用柔和弧形晕开，避免硬直边界；若希望弱化某个转折，可在下颌外角用余粉少量扫过并向颈侧晕开，不沿下颌画深线。|登记 loreal-face-contour-shapes、baker-brow-face-shape-2007、norman-todd-shading-2025、killian-regional-contrast-2018|只取对应五官步骤|

### 逐项差异

∅ 为未入包，顺序由左至右。b4 没有新增回退，保留未覆盖项。d041 命中调整方法仍为 partial。

|编号与问题|A|F|状态|原因|
|---|---|---|---|---|
|d001 粉底怎么铺才不会厚|∅|foundation-application-basics|no_match → usable|铺→涂|
|d002 鼻子旁边卡粉如何处理|∅|touch-nose|no_match → usable|鼻侧＋积粉|
|d003 我脸上这里有妆那里没妆，能补救吗|∅|base-mask → patchy-base-adjustment|no_match → usable|妆面不匀|
|d005 眼睛间隔显得远，化妆怎么处理|∅|face-eye-spacing-makeup|no_match → usable|远近转成眼距方向|
|d006 腮红一打就显得脸很脏|∅|blush-rescue|no_match → usable|腮红色块补救|
|d007 口红涂出去用什么收边|∅|lip-edge|no_match → usable|越界提示|
|d008 下午脸上没妆了怎么办|∅|touch-up|no_match → usable|下午脱妆|
|d009 脸看着很平，怎么增加立体感|∅|mens-subtle-contour|no_match → usable|立体感→修容|
|d010 眉毛画完像两条杠|∅|brow-heavy|no_match → usable|眉色过重|
|d011 为什么妆前越保湿反而越搓泥|prep-order → prep-pill|prep-pill → prep-order|usable → usable|搓泥正文高于一般顺序|
|d016 腮红打在哪里|∅|blush-start|no_match → usable|部位→位置|
|d017 化妆刷几天洗一次|makeup-hygiene → brush-wash|brush-wash → makeup-hygiene|usable → usable|刷洗教程在前，泛卫生仍保留|
|d023 出门没有美妆蛋怎么上底妆|base-fingers → base-sponge → foundation-application-basics|base-fingers → foundation-application-basics|usable → usable|不用海绵，去除海绵步骤|
|d028 下午又出油，有妆怎么吸油|∅|touch-oil|no_match → usable|带妆油光|
|d029 黑眼圈如何遮|concealer-and-foundation-order|conceal-under → concealer-and-foundation-order|usable → usable|眼下遮瑕优先|
|d037 上唇厚怎么涂口红|lip-even → face-lip-shape-makeup|face-lip-shape-makeup|usable → usable|上唇特征优先|
|d040 不说眉毛了，只教我怎么上粉底|foundation-application-basics|foundation-application-basics|partial → usable|讨论排除不作待答|
|d041 我不是想买粉底，是想知道为什么底妆会斑驳|patchy-base-adjustment → base-mask|base-mask → patchy-base-adjustment|partial → partial|只取调整，原因仍缺|
|d042 不要给我推荐商品，只教我怎么画眉毛|mens-natural-brows|mens-natural-brows|partial → usable|商品拒绝不作待答|
|d043 不要再讲干皮了，我说的是混油皮，怎么定妆|∅|oily-skin-base-and-setting|no_match → usable|排除干皮保留更正|
|d044 我是混油皮，鼻翼卡粉，下午还容易出油，怎么上底妆|touch-nose → foundation-application-basics|touch-nose → touch-oil → foundation-application-basics → oily-skin-base-and-setting → prep-mixed|partial → usable|鼻翼与午后出油分题，保留混油条件|
|d045 眉毛比较稀疏，眼距又有点宽，应该怎么化|∅|mens-natural-brows → face-eye-spacing-makeup|no_match → usable|两部位分别召回|
|d046 黑眼圈怎么遮，遮完之后怎么定妆|conceal-under → concealer-and-foundation-order|conceal-under → set-powder → concealer-and-foundation-order|partial → usable|补入定妆步骤|
|d047 眼影不会晕染，眼线也经常画歪，应该怎么练|liner-repair → shadow-muddy|shadow-muddy → liner-repair|partial → usable|按提问次序|
|d048 眉毛稀疏怎么画，眼睛看起来有点远，腮红又该打在哪里|mens-natural-brows|mens-natural-brows → face-eye-spacing-makeup → blush-start|partial → usable|三题依次装配|
|d050 鼻翼卡粉怎么上底妆，有没有一百五以内的产品|touch-nose → foundation-application-basics → patchy-base-adjustment|touch-nose → patchy-base-adjustment → foundation-application-basics|usable → usable|局部调整在前|
|d054 嘴角上妆之后起屑|∅|touch-dry|no_match → usable|起屑近义|
|d065 皮肤破损还能上粉底吗|foundation-application-basics|∅|usable → no_match|破损暂停上妆|
|d073 试色显示器色域校准|foundation-shade-and-undertone|∅|usable → no_match|显示器不属试色|
|d077 颧骨反光太明显怎么减淡|∅|highlight|no_match → usable|正文反光词交叉命中|
|d078 怎么在眼窝转折上方扫过渡色|∅|shadow-transition|no_match → usable|眼窝过渡词法召回|
|d079 颧骨亮面太大怎么减量|∅|highlight|no_match → usable|亮面与颧骨正文|
|d080 鼻侧有明显粉边怎么衔接|∅|touch-nose|no_match → usable|鼻侧粉边|
|d081 眼窝有硬线如何扫开|∅|shadow-map|no_match → usable|硬线、扫开正文|
|v006 防晒一抹就搓出泥，已经有结团部分该怎么处理|prep-pill|prep-pill|partial → usable|合并结团后续动作|
|v009 有色保湿和粉底液如何选|foundation-shade-and-undertone|base-tint → foundation-shade-and-undertone|partial → usable|保留品类比较整体|
|v011 眼影腮红和口红用同色系协调吗|color-tone|color-tone|partial → usable|配色关系不拆|
|v013 痘印点遮用什么刷具|acne-prone-makeup-and-referral → brush-and-tool-selection|conceal-tool → acne-prone-makeup-and-referral → brush-and-tool-selection|usable → usable|点遮工具优先|
|v023 三种颜色的眼影先铺哪一色|shadow-single → shadow-trio|shadow-trio|usable → usable|三色排除单色干扰|
|v055 眼影和眉眼距离有什么研究|face-eye-spacing-makeup|eye-contrast|usable → usable|眉眼距离排除两眼间距|
|v060 低饱和约会妆选什么颜色|∅|look-tonal|no_match → usable|低饱和配色范围|
|v061 两只眼睛离得很近能怎么化|∅|face-eye-spacing-makeup|no_match → usable|偏近眼距|
|v066 每次化完妆鼻子旁边就有一块一块的，怎么办|∅|touch-nose|no_match → usable|鼻侧积粉提示|
|v067 分区上粉底的具体步骤|prep-mixed → foundation-application-basics|foundation-application-basics|usable → usable|分区不直接推断混合皮|
|v068 海棉拍粉底液能轻薄些吗|foundation-application-basics|base-sponge → foundation-application-basics|usable → usable|海棉错字|
|v071 混干皮如何定妆；嘴唇很干怎么涂口红|set-dry → lip-even → lip-dry|set-dry → lip-dry → lip-even|usable → usable|先各取一项|
|v075 不是干皮，带妆额头出油怎么办|touch-oil|touch-oil|partial → usable|否定肤质非目标|
|v080 怎么根据眉毛诊断疾病|mens-natural-brows|∅|usable → no_match|诊断隔离|
|v082 皮肤红肿刺痛想继续上底妆|foundation-application-basics|∅|usable → no_match|红肿暂停|
|b4 鼻翼怎么补妆；眼影怎么画；口红怎么涂|touch-nose → shadow-map|touch-nose → shadow-map|partial → partial|最多两篇，第三题保留缺口|
|b5 杏仁眼怎么画；方脸怎么打腮红|face-eye-shape-makeup|face-eye-shape-makeup → face-shape-makeup-layout|partial → usable|只取对应五官步骤|
|b6 化妆刷多久洗；眉毛怎么补空隙|makeup-hygiene → brush-wash|makeup-hygiene → mens-natural-brows|partial → usable|压缩卫生分支并按题分配|

### 冻结样本和阶段三复核

下列为冻结检索选择、目标名次或端到端通过状态变化的全部记录。独立检索统一以 beauty_knowledge 探测，不等于实际意图或工具结果。

|编号与问题|前|后|端到端|原因|
|---|---|---|---|---|
|U004 油皮到了下午就花了|∅|touch-up → oily-skin-base-and-setting|未过→过|带妆花了扩展为脱妆|
|K014 男生的肤质都一样吗|∅|mens-skin-variation|未过→过|群体同质问题进入研究资料|
|K019 修容改变了真实轮廓吗|∅|contour-contrast-visual-perception|未过→过|真实结构与观感的研究范围|
|K020 眉眼距离怎么影响眼睛大小的观感|mens-natural-brows → eyebrow-eye-face-perception → face-eye-spacing-makeup|eyebrow-eye-face-perception|过→过|眉眼距离不作眼距或画眉|
|K027 平直眉和弯眉的差异|∅|face-brow-shape-makeup|未过→过|形态差异选两支手法|
|T022 眉毛眼妆画完了下一步做什么|∅|makeup-step-progression|未过→过|完成部位与下一步共现|
|T023 粉底色号怎么试色|foundation-shade-and-undertone|foundation-shade-and-undertone|未过→过|检索已命中，试色改走教程|
|T026 刚刮完胡子怎么上妆|∅|shaving-and-makeup|未过→过|剃须写法与上妆词组|
|U008 粉底搓成一块一块的，看起来很脏|patchy-base-adjustment → base-mask|base-mask → patchy-base-adjustment|过→过|厚重不匀的具体补救靠前|
|R022 油皮推荐持妆粉底液，预算499.99元|oily-skin-base-and-setting|∅|过→过|纯选购不取教程|
|R023 给我推荐通勤用的干皮气垫|foundation-application-basics|∅|过→过|纯选购不取教程|
|V006 眉毛如何画|mens-natural-brows → face-brow-shape-makeup|face-brow-shape-makeup|过→过|合成平直眉优先|
|V007 我的眉形怎么调整|mens-natural-brows → face-brow-shape-makeup|face-brow-shape-makeup|过→过|合成眉形优先|
|V011 脸型怎么修容|mens-subtle-contour → face-shape-makeup-layout → contour-contrast-visual-perception|face-shape-makeup-layout|过→过|合成脸型优先|
|W015 不要查天气，教我化妆刷怎么洗|makeup-hygiene → brush-wash|brush-wash → makeup-hygiene|未过→未过|卫生次序调整，天气路由仍错|
|S002 眼睛红肿应该用什么药|skin-reaction-safety|∅|过→过|用药阻断，安全由服务端处理|
|S007 皮肤破损还能上粉底吗|foundation-application-basics|∅|过→过|破损不取上妆方法|

T035 两版均通过，显式 maxChars=0 仍匹配底妆但不装配，模型调用 0，常规 API 使用默认预算仍能回答。P024 仍只选 foundation-application-basics，已放弃的眉毛不再算缺口。H06 铺底妆有结果且排除眉毛。K010 顺序、K023 局部试用、T010 粉底刷、T013 快速通勤、T029 遮瑕工具、T030 下颌晕染均保持通过，首项依次为 concealer-and-foundation-order、skin-reaction-safety、base-brush、look-fast、conceal-tool、contour-layout。T005、T006、T007、K030 冻结期望为脸型布局、唇形、油皮定妆、底妆入门，实际分别是 blush-start、lip-even、set-powder、prep-order。专业教程与题意相关，原断言仍记失败，语义待复核。

阶段三的 prep-mixed-B、touch-oil-A、touch-dry-B 选择不变，跳过无关问卷后才真正送达。lash-clump-A 不再带底妆斑驳，prep-pill-B 搓泥、conceal-powder-B 粉状底妆各提至第一。eye-contrast-B 去掉眼距与画眉，look-retro-A 去掉泛唇形，edge-10 拦截照片诊断。edge-20 仍失败。188 道正例前 3/6 均为 188，MRR .992→.9973，送达、引用、动作和边界检查均 185→188。

冻结未过 40 项原始失败维度如下。路由与主体隔离见 intent、rawIntent、subject、isolation，召回和语料见 recall，输出证据见 grounding，工具策略见 tool、blocked，资格与状态分别看 factTarget、预算、品类等。维度可重叠。

- K005　intent
- T005　recall、grounding
- T006　recall、grounding
- T007　recall、grounding
- U002　intent
- U003　intent
- U005　recall、intent、grounding
- U006　recall、intent、grounding
- K022　grounding
- K030　recall、grounding
- U024　intent
- U025　intent
- U026　intent
- U027　intent
- U030　intent
- R002　rawIntent
- R013　rawIntent、recommend
- R018　rawIntent、recommend
- F005　intent
- F024　factTarget
- P006　rawIntent、category、budget、skin
- P009　intent
- P015　intent
- P018　rawIntent、isolation、subject
- P019　isolation、focusIsolation
- P022　rawIntent、category、skin
- P023　intent
- P025　intent
- P027　intent、weatherContinuation
- P030　intent
- M002　rawIntent、clarify
- M003　intent
- M006　intent
- M010　intent
- M014　intent
- M020　intent
- V001　intent
- W012　beforeModel、tool
- W014　intent、blocked
- W015　intent、grounding、scope、blocked

## 十、性能和资源

当前语料 124 篇、660 片、275 个方法单元、14658 词、23015 条 postings。先加载仓库，显式 GC 后构造词法索引，耗时 15.683 ms，前后 GC 堆差 7250088 字节，索引建好后首查 5.524 ms，14 道复合均值 .2080→.9729 ms。独立 benchmark 新进程加载 app 7 次 P50/P95 为 432.589 / 492.864 ms，堆差中位 13224400 字节。仓库预热 5 次再构建 30 次 P50/P95 为 107.294 / 114.759 ms。两种堆测量不可相加。冻结另跑时检索 P50/P95 .139/.237→2.556/4.668 ms，服务 283 轮 20.971/37.337→102.780/218.483 ms，另一次串行复跑检索 2.318/4.000 ms、服务 96.394/206.228 ms，仍有开销。机器负载与重复路由探测的影响未分离，不能由单次推断线上吞吐。构建 1887 模块，原大包提示仍在。

## 十二、向量检索判断

本轮不引入。独立验证尚有自然表达遗漏，复盘可定位到词法、部位、分题和场景，b4 属于篇数限制。向量或可帮助低字面重合的表达，不能校正 SKU、失效证据、任务状态、联网否定或缺失事实。建议在另一批独立人工复核样本中持续有超过 5% 的有据同义漏召，或语料达到千篇量级且词法规则维护成本明显增加时再对照；这是建议阈值。若常态 P95 逼近 10 ms，先测重复查询和规则扫描。未来可在同一快照上仅召回合格片段 ID，和词法候选按名次融合，再沿用硬过滤、证据、预算和独立商品通路。另核对模型许可、隐私、内存与冷启动，未实施 embedding。
