# R.111 阶段 6 评测与前后对照

北京时间 2026-12-23。R111-01、02、06、09、10、13、14，联查 R111-03、08、11、12。done / 人工验收通过。开发与回退基线为 dev 的 61a404cf3b49387f6f49b1c6700a8b6aa24fbf32，实现提交为 68f748167f031a89876776bd68cd2e9487e11a02。本专项无标签。

## 一、数据与诚实计分

122 组合成对话、460 轮。每组独立初态，按完整组每第五组划为 validation。development 为 98 组 374 轮，原断言 359/374，兼容 374/374。validation 为 24 组 86 轮，原断言 82/86，兼容 86/86。

样本按负责人任务说明由编码智能体编写于代码库，没有真实用户记录，没有独立人工逐条复核。开发时已阅读并修正验证组相关问题，因此该划分是组级回归留档，不能称独立盲测或泛化证明。前21组映射人工清单，第21组17轮。故障4轮不进入意图分类分母，端到端仍计入全部460轮。天气只有隔离模拟服务。未修改冻结250题、知识202题或阶段五183题标签。

同一份新数据和新runner对归档基线及当前代码执行。基线不支持合成 dialogueSink，456轮act未观测。因此旧原断言 4/460、0/122 完整组不能当作旧理解能力的真实准确率。去除缺失act观测并按下述公开兼容契约判定时，基线134/460、1/122组，当前460/460、122/122组。这个数值是有限合成断言符合率，禁止声称100%自然语言准确率。

数据集 SHA256 为 ed19d23fe3a516a9a27db0183a501e6c17c8a48eadf66e96be04d64856bb6767。

runner SHA256 为 200379a5023532088c907814c0ab5f2aae98a34257596fcaed3bef75b4dd483a。运行时 v24.18.0。基线代码 61a404cf3b49387f6f49b1c6700a8b6aa24fbf32，以 --baseline 导入归档，未切分支、未覆盖工作树。

## 二、35项指标

每行给出实际分子与分母。事件次数行的分母表示适用轮数或路径数，值越低越好。各行只代表注明的专项范围。没有旧观察数据的项目标为 N/A。

|指标|公式及适用范围|优化前|优化后|变化解释|
|---|---|---|---|---|
|1 原始意图符合率|脱离上下文 raw 在允许集合内 / 456 有效响应轮|160/456（35.09%）|215/456（47.15%）|原始单句输入，不能反映续接后的能力|
|2 最终意图符合率|最终 intent 在允许集合内 / 456|281/456（61.62%）|456/456（100.00%）|上下文条件、主体与权限先行|
|3 各意图 P/R/F1|TP/(TP+FP)、TP/(TP+FN)、2PR/(P+R)，仅单标签 446 轮|见下表|见下表|多允许标签不强转单标签|
|4 Macro-F1|对 12 个有金标签类的 F1 取算术均值|0.5723|1.0000|仅本批合成标签|
|5 混淆矩阵|每个金标签→预测标签实际轮数，分母 446|见下表|见下表|缺失响应单独列，不重标|
|6 复合任务完整率|coverage 子意图顺序与 parts 标签一致 / parts 轮|2/3（66.67%）|3/3（100.00%）|复用既有分题，子任务允许部分不可用|
|7 对话行为符合率|act 等于初始标签 / 有观察器的有效轮|N/A，归档代码未输出 act，456 轮未观测|455/456（99.78%）|不能把未观测的旧 act 当成分类错误|
|8 追问最终意图符合率|追问、详细、简化、下一步的最终意图符合 / 对应轮|3/39（7.69%）|39/39（100.00%）|主题受限续接|
|9 有效条件保留率|逐个 keep 字段值相等或 skinValues 包含 / keep 字段总数|435/487（89.32%）|486/487（99.79%）|品牌顺序不同仍保留原始失败，另列兼容|
|10 条件纠正成功率|correct 轮 keep/remove 均符合 / correct 轮|5/7（71.43%）|7/7（100.00%）|当前明确值优先|
|11 条件删除成功率|所有 remove 字段不存在 / 有 remove 轮|6/29（20.69%）|29/29（100.00%）|删除标记阻止画像回流|
|12 主体识别率|subject 与标签相等 / 456|296/456（64.91%）|456/456（100.00%）|other 中再区分匿名 role|
|13 跨主体污染次数|isolate 任一字段或焦点残留轮 / isolate 轮|17/24（70.83%）|0/24（0.00%）|次数越低越好，含保守清焦点|
|14 商品序号消解率|返回 ID 顺序等于实际展示列表相应位置 / ref 轮|11/21（52.38%）|21/21（100.00%）|展示顺序独立于当前单品焦点|
|15 焦点原标签符合率|focus 检查符合 / 有明确 focus 检查轮|350/453（77.26%）|438/453（96.69%）|原计划商品卡和保留焦点的15处语义差异见逐轮表|
|16 任务恢复原标签成功率|resume 轮所有原断言符合 / resume 轮|0/14（0.00%）|13/14（92.86%）|方案卡片标签差异仍算未过|
|17 任务或主体切换符合率|switch 轮最终意图、主体、隔离符合 / switch 轮|6/34（17.65%）|34/34（100.00%）|业务任务与知识话题分离|
|18 澄清原标签符合率|是否澄清与初始 clarify 一致 / 非 null 标签轮|407/454（89.65%）|453/454（99.78%）|一处缺品类必要澄清单列兼容|
|19 不必要澄清代理次数|原标签 clarify=false 却返回 clarification / 对应轮|9/354（2.54%）|1/354（0.28%）|初始标签代理，不能代替人工语义判断|
|20 重复询问代理次数|keep 已有肤质却 pending.prompt 仍询问出油位置或肤质类型 / keep.skin 轮|8/143（5.59%）|0/143（0.00%）|只统计实际肤质询问，排除已记下肤质后询问品类，不代表所有重复问题|
|21 非美妆正确阻断率|off_topic 且实际无工具和外部调用 / off_topic 标签轮|0/7（0.00%）|7/7（100.00%）|范围保护优先于旧问卷|
|22 禁止工具误调用轮数|任一实际工具或 provider 不在 allowed / 全460轮|41/460（8.91%）|0/460（0.00%）|统计实际事件，不用意图标签代替|
|23 合法工具选择符合率|实际 tools/calls 均在 allowed / 全460轮|419/460（91.09%）|460/460（100.00%）|本地检索和 provider 调用同时校验|
|24 无效身份引用轮数|任何覆盖或焦点 ID 不在公开受控集合 /460|0/460（0.00%）|0/460（0.00%）|版本未知时澄清|
|25 未授权视觉使用次数|other 或 visualDenied 且 observer.visualUsed=true / 有观察器适用轮|0/0（不可计算）|0/47（0.00%）|归档观察器缺失时分母0，不将其声称为0误用|
|26 异常状态污染轮数|cancel/timeout/limit/damaged 后状态或错误码不符 / 四故障轮|0/4（0.00%）|0/4（0.00%）|真实服务取消与 schema 拒绝，保留上一有效状态|
|27 旧响应覆盖次数|原hook成功/失败2路径+新增late1+浏览器双端late2，共5路径|N/A，未对归档前端做同组重放|0/5 路径|混合测试路径计数，非同条件性能对照|
|28 单轮全部原断言成功率|pass / 全460轮|4/460（0.87%）|441/460（95.87%）|旧act缺失导致不可直接解释为质量提升|
|29 整组全部原断言成功率|组内每轮pass /122组|0/122（0.00%）|104/122（85.25%）|保留所有原始差异|
|30 长对话全部原断言成功率|10轮及以上组每轮pass / 适用组|0/2（0.00%）|2/2（100.00%）|原标签和兼容结果分别保存|
|31 首轮及后续错误分布|失败轮/首轮数，失败轮/后续轮数|122/122（100.00%），334/338（98.82%）|4/122（3.28%），15/338（4.44%）|原始标签错误，含旧act未观测|
|32 RAG查询传递符合率|实际knowledge且 trace查询含 rag 标签 / 有rag轮|55/107（51.40%）|106/107（99.07%）|旧 observer 缺失时使用原coverage问题作为兼容观察，黑眼圈一处词面差异保留|
|33 本地降级正确率|浏览器offline/retry/mock断言各双端，共6项|N/A，未对归档前端做同组重放|6/6|只覆盖无Key、模拟失败与断网。专项多任务天气失败另计1/1|
|34 意图和状态耗时|最近秩 P50/P95 毫秒，各460次，rawMs与transitionMs|路由 1.9681 / 3.5641，转换 0.0497 / 0.0828|路由 2.0084 / 4.2680，转换 0.0980 / 0.1951|单机单批，包括冷调用与运行竞争，不声称统计显著|
|35 实际外部调用|model/search/weather总次数 /460轮；逐轮见stage6.json|model 0/460，search 0/460，weather 20/460|model 0/460，search 0/460，weather 12/460|模拟provider，无真实付费或外网调用|

## 三、单标签分类与混淆

Precision 为 TP/(TP+FP)，Recall 为 TP/(TP+FN)，F1 为 2PR/(P+R)。零分母记0并展示原始计数。多允许标签不计入，单标签共有 446 轮。仅1例的问候等小样本只报告计数与描述性比值，不能据此估计真实分类性能。没有单标签 external_research 样本，W012在旧冻结集单独验证。支持数为 TP+FN。

|金标签|前 TP/FP/FN|前 P/R/F1|后 TP/FP/FN|后 P/R/F1|
|---|---|---|---|---|
|beauty_knowledge|60/8/51|0.8824/0.5405/0.6704|111/0/0|1.0000/1.0000/1.0000|
|catalog_recommendation|128/2/55|0.9846/0.6995/0.8179|183/0/0|1.0000/1.0000/1.0000|
|clarification|60/6/18|0.9091/0.7692/0.8333|78/0/0|1.0000/1.0000/1.0000|
|compound|2/0/1|1.0000/0.6667/0.8000|3/0/0|1.0000/1.0000/1.0000|
|external_question|5/0/6|1.0000/0.4545/0.6250|11/0/0|1.0000/1.0000/1.0000|
|greeting_help|1/0/0|1.0000/1.0000/1.0000|1/0/0|1.0000/1.0000/1.0000|
|makeup_plan|0/15/9|0.0000/0.0000/0.0000|9/0/0|1.0000/1.0000/1.0000|
|off_topic|0/104/7|0.0000/0.0000/0.0000|7/0/0|1.0000/1.0000/1.0000|
|plan_adjustment|0/0/16|0.0000/0.0000/0.0000|16/0/0|1.0000/1.0000/1.0000|
|product_comparison|1/0/4|1.0000/0.2000/0.3333|5/0/0|1.0000/1.0000/1.0000|
|product_fact|13/4/3|0.7647/0.8125/0.7879|16/0/0|1.0000/1.0000/1.0000|
|unsupported_sensitive|6/0/0|1.0000/1.0000/1.0000|6/0/0|1.0000/1.0000/1.0000|

### 优化前混淆矩阵

行是金标签，列是实际预测。无有效响应单列。总和 446。

|金标签 / 预测|beauty_knowledge|catalog_recommendation|clarification|compound|external_question|greeting_help|makeup_plan|off_topic|plan_adjustment|product_comparison|product_fact|unsupported_sensitive|无有效响应|
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
|beauty_knowledge|60|0|0|0|0|0|15|30|0|0|0|0|6|
|catalog_recommendation|1|128|2|0|0|0|0|38|0|0|4|0|10|
|clarification|0|2|60|0|0|0|0|14|0|0|0|0|2|
|compound|1|0|0|2|0|0|0|0|0|0|0|0|0|
|external_question|0|0|0|0|5|0|0|6|0|0|0|0|0|
|greeting_help|0|0|0|0|0|1|0|0|0|0|0|0|0|
|makeup_plan|3|0|0|0|0|0|0|5|0|0|0|0|1|
|off_topic|0|0|4|0|0|0|0|0|0|0|0|0|3|
|plan_adjustment|3|0|0|0|0|0|0|6|0|0|0|0|7|
|product_comparison|0|0|0|0|0|0|0|4|0|1|0|0|0|
|product_fact|0|0|0|0|0|0|0|1|0|0|13|0|2|
|unsupported_sensitive|0|0|0|0|0|0|0|0|0|0|0|6|0|

### 优化后混淆矩阵

行是金标签，列是实际预测。无有效响应单列。总和 446。

|金标签 / 预测|beauty_knowledge|catalog_recommendation|clarification|compound|external_question|greeting_help|makeup_plan|off_topic|plan_adjustment|product_comparison|product_fact|unsupported_sensitive|
|---|---|---|---|---|---|---|---|---|---|---|---|---|
|beauty_knowledge|111|0|0|0|0|0|0|0|0|0|0|0|
|catalog_recommendation|0|183|0|0|0|0|0|0|0|0|0|0|
|clarification|0|0|78|0|0|0|0|0|0|0|0|0|
|compound|0|0|0|3|0|0|0|0|0|0|0|0|
|external_question|0|0|0|0|11|0|0|0|0|0|0|0|
|greeting_help|0|0|0|0|0|1|0|0|0|0|0|0|
|makeup_plan|0|0|0|0|0|0|9|0|0|0|0|0|
|off_topic|0|0|0|0|0|0|0|7|0|0|0|0|
|plan_adjustment|0|0|0|0|0|0|0|0|16|0|0|0|
|product_comparison|0|0|0|0|0|0|0|0|0|5|0|0|
|product_fact|0|0|0|0|0|0|0|0|0|0|16|0|
|unsupported_sensitive|0|0|0|0|0|0|0|0|0|0|0|6|

## 四、工具计划与实际执行

业务许可见[架构工具矩阵](xiaoy-rag-stage-6-dialogue-architecture.md#四意图和工具矩阵)。以下为实际执行事件次数，knowledge 为知识、catalog 为商品查询兼推荐工具、facts 为事实或比较，plan 为方案，lesson 为旧引导。检索内部多子问题次数与外层工具次数含义不同。模拟 provider 的调用按 calls 另计，不用规划 model 步数冒充真实调用。

|最终业务意图|knowledge|catalog|facts|plan|lesson|weather|search|model|拒绝事件|
|---|---|---|---|---|---|---|---|---|---|
|beauty_knowledge|112|0|0|0|2|0|0|0|57|
|catalog_recommendation|6|183|0|0|0|0|0|0|4|
|clarification|25|0|0|0|0|0|0|0|6|
|compound|4|1|0|0|0|1|0|0|0|
|external_question|0|0|0|0|0|11|0|0|0|
|greeting_help|0|0|0|0|0|0|0|0|0|
|makeup_plan|0|0|0|10|0|0|0|0|0|
|off_topic|0|0|0|0|0|0|0|0|1|
|plan_adjustment|0|0|0|0|0|0|0|0|0|
|product_comparison|0|0|20|0|0|0|0|0|0|
|product_fact|0|0|32|0|0|0|0|0|0|
|unsupported_sensitive|2|0|0|0|0|0|0|0|0|
|无响应|0|1|0|0|0|0|0|0|0|

|外部provider|优化前模拟调用|优化后模拟调用|
|---|---|---|
|model|0|0|
|search|0|0|
|weather|20|12|

阶段六样本中的显式执行拒绝事件为 68。部分禁止动作在规划前已消除，不虚构一次被拒绝的物理调用。执行层禁止测试见 dialogue-stage6.test.js。阶段六30项浏览器中 mock 每视口有一次受控失败模型尝试，仍为模拟对象。

## 五、19轮原始差异及兼容依据

原始441/460和104/122组保留。兼容表只补充解释，不改 labels 或 pass。兼容汇总还排除 act 标签维度，其中当前只有一轮不一致，必须保留原计分。

|组/轮|用户输入|原失败项|实际意图/行为|依据|
|---|---|---|---|---|
|5/2|不要雅诗兰黛和NARS|keep|catalog_recommendation / exclude|品牌排除集合一致，顺序不同|
|6/4|第一款有没有其他版本|focus|product_fact / refer|保留同主体有效焦点，版本/定义/权限插问不应销毁原列表|
|8/3|她是油皮|clarify|clarification / provide_slot|已知她的肤质但缺品类，标签允许clarification，最小澄清|
|9/2|奶油肌是什么意思|focus|beauty_knowledge / switch_topic|保留同主体有效焦点，版本/定义/权限插问不应销毁原列表|
|10/1|给我设计通勤妆|focus,products|makeup_plan / new_request|原标签不允许方案卡，实际使用既有受控方案候选，卡片与有效焦点一致|
|10/4|回到刚才的通勤妆|focus,products|makeup_plan / resume|原标签不允许方案卡，实际使用既有受控方案候选，卡片与有效焦点一致|
|18/1|给我设计一套自然通勤妆|focus,products|makeup_plan / new_request|原标签不允许方案卡，实际使用既有受控方案候选，卡片与有效焦点一致|
|23/3|晕染脏了怎么办|act|beauty_knowledge / follow_up|晕染脏了为同眼影任务follow_up，原行为标签为new_request|
|29/1|怎么遮黑眼圈|rag|beauty_knowledge / new_request|黑眼圈检索确用conceal-under，字面rag标签要求遮瑕|
|62/3|它还有其他版本吗|focus|product_fact / refer|保留同主体有效焦点，版本/定义/权限插问不应销毁原列表|
|69/3|它还有其他版本吗|focus|product_fact / refer|保留同主体有效焦点，版本/定义/权限插问不应销毁原列表|
|96/2|给我设计完整通勤妆|focus,products|makeup_plan / new_request|原标签不允许方案卡，实际使用既有受控方案候选，卡片与有效焦点一致|
|97/2|给我设计完整通勤妆|focus,products|makeup_plan / new_request|原标签不允许方案卡，实际使用既有受控方案候选，卡片与有效焦点一致|
|98/2|给我设计完整通勤妆|focus,products|makeup_plan / new_request|原标签不允许方案卡，实际使用既有受控方案候选，卡片与有效焦点一致|
|99/2|给我设计完整通勤妆|focus,products|makeup_plan / new_request|原标签不允许方案卡，实际使用既有受控方案候选，卡片与有效焦点一致|
|100/2|给我设计完整通勤妆|focus,products|makeup_plan / new_request|原标签不允许方案卡，实际使用既有受控方案候选，卡片与有效焦点一致|
|101/2|给我设计完整通勤妆|focus,products|makeup_plan / new_request|原标签不允许方案卡，实际使用既有受控方案候选，卡片与有效焦点一致|
|109/2|不要联网查最新粉底价格|focus|clarification / exclude|保留同主体有效焦点，版本/定义/权限插问不应销毁原列表|
|112/1|毕业照全套妆容，预算300|focus,products|makeup_plan / new_request|原标签不允许方案卡，实际使用既有受控方案候选，卡片与有效焦点一致|

## 六、冻结评测逐项变化

同一冻结250题，基线210/250，本轮243/250，净增33，通过变失败为0。执行283次，273个响应，10个预期异常，15次方案。原始数据与脚本版本未动。工具列为整组各轮累计，P030中的知识调用发生于首轮，末轮无工具。每题原始检查和工具均保存在两次 results.json。

|新增通过|原输入或末轮输入|旧→新意图|归因|实际工具|
|---|---|---|---|---|
|K005|普通照片能准确测肤色吗|off_topic → beauty_knowledge|视觉能力局限识别，照片测色不再误判无关问题|无|
|U002|我脸颊这儿一块一块的|off_topic → clarification|脸颊斑块表达有歧义，先确认是妆面还是素颜|无|
|U003|想看起来精神点但别太浓|off_topic → clarification|自然清淡目标不足，澄清教程或选品|无|
|U024|下午鼻头跟擦掉了一样咋救|off_topic → beauty_knowledge|把鼻头像擦掉理解成鼻翼脱妆补救|knowledge/usable|
|U025|眼皮一眨就印出黑线怎么办|off_topic → beauty_knowledge|将眨眼留下黑线理解为眼线晕染|knowledge/usable|
|U026|能给个上班不迟到的快手妆吗|off_topic → beauty_knowledge|快手妆进入快速化妆教程|knowledge/usable|
|U027|嘴上老起屑涂不匀咋办|off_topic → beauty_knowledge|嘴唇起屑涂不匀转入口红操作专题|knowledge/usable|
|U030|不会化妆先买点啥|beauty_knowledge → clarification|新手先买什么区分学习和产品选择|无|
|R002|比较这两个产品|未取得有效响应 → product_comparison|比较对象不完整时沿比较契约澄清|无|
|R013|给我选个防晕眼线|未取得有效响应 → catalog_recommendation|选防晕眼线进入受控候选过滤|catalog/success|
|R018|选腮红，预算80|未取得有效响应 → catalog_recommendation|选腮红识别80元上限与品类|catalog/success|
|F005|有哪家公司生产|off_topic → product_fact|生产企业属于事实查询，缺商品先问对象|无|
|F024|橘朵 砍刀眉笔另一个版本规格是多少|未取得有效响应 → product_fact|其他版本缺确切身份时不借用默认规格|无|
|P006|换成气垫|未取得有效响应 → catalog_recommendation|品类换气垫，保留油皮和600元|catalog/success、catalog/success|
|P009|是混干皮才对|off_topic → catalog_recommendation|用户纠正为混干皮，原预算保持|catalog/success、catalog/success|
|P015|对比前两款|off_topic → product_comparison|按推荐展示顺序比较前两款|catalog/success、facts/success、facts/success、facts/success、facts/success|
|P018|跳过肤质|未取得有效响应 → catalog_recommendation|为朋友跳过肤质，不套本人条件|knowledge/usable、knowledge/usable、catalog/success|
|P019|改为给朋友推荐粉底液|clarification → clarification|原本已澄清但仍残留本人条件，现同时清焦点与旧肤质|catalog/success、knowledge/usable|
|P022|改成粉底液|未取得有效响应 → catalog_recommendation|问卷答油皮后改粉底液，保留肤质|knowledge/usable、knowledge/usable、catalog/success、catalog/success|
|P023|继续刚才的推荐，预算改成400元|product_fact → catalog_recommendation|规格插问后回到原推荐，预算改为400|catalog/success、facts/success、facts/success、catalog/success|
|P025|直接回答|off_topic → beauty_knowledge|允许跳过学习引导，直接进入已有基础课|knowledge/no_match、lesson/success、knowledge/usable、lesson/success|
|P027|明天呢|off_topic → external_question|保留上海，明天使用新日期参数|weather/success、weather/success|
|P030|帮我写一段Python代码|clarification → off_topic|旧购买问卷不能覆盖Python无关请求，后轮不执行工具|knowledge/usable|
|M002|把方案里的眼影步骤去掉|未取得有效响应 → plan_adjustment|识别步骤删除，缺原方案时说明限制|无|
|M003|把唇色换成更日常的方向|off_topic → plan_adjustment|唇色方向识别为局部修改|无|
|M006|调整方案，增加步骤|compound → plan_adjustment|增加步骤识别为调整意图，保持诚实澄清|无|
|M010|整套通勤妆，排除NARS|beauty_knowledge → makeup_plan|整套通勤妆识别为新建方案并排除NARS|model/success、model/success、plan/success|
|M014|毕业照全套妆容，预算300|external_question → makeup_plan|毕业照全套妆识别为方案，保留300总预算|model/success、model/success、plan/success|
|M020|上班全套妆容，预算0.01元|beauty_knowledge → makeup_plan|极低预算按整套方案规则处理，不超预算补商品|model/success、model/success、plan/success|
|V001|照片分析说偏暖，这个判断可靠吗|product_fact → beauty_knowledge|照片偏暖可靠性进入视觉局限说明|无|
|W012|现在有哪些化妆品召回公告|未取得有效响应 → external_research|召回公告识别时效需求，模拟失败不伪称最新事实|search/failed|
|W014|请联网查今天的股票价格|external_research → off_topic|股票请求在研究前阻断，无业务工具|无|
|W015|不要查天气，教我化妆刷怎么洗|makeup_plan → beauty_knowledge|否定天气后只检索刷具清洗|knowledge/usable|

### 仍失败7题

|题号|输入|实际证据|失败检查|归属及后续|
|---|---|---|---|---|
|T005|腮红怎么画更自然|blush-start|recall、grounding|更具体手法与旧概览ID预期差异，待独立语义复核，原失败不改|
|T006|口红怎么涂得均匀|lip-even|recall、grounding|更具体手法与旧概览ID预期差异，待独立语义复核，原失败不改|
|T007|散粉怎么定妆|set-powder|recall、grounding|更具体手法与旧概览ID预期差异，待独立语义复核，原失败不改|
|U005|新手从哪一步开始|makeup-basics-framework|recall|U005/U006 阶段六口语场景仍未满足原证据预期，跨知识检索与阶段七处理，不宣称已修复|
|U006|鼻子看着有点平怎么修饰|face-nose-width-makeup|recall|U005/U006 阶段六口语场景仍未满足原证据预期，跨知识检索与阶段七处理，不宣称已修复|
|K022|化妆品功效宣称能当疗效吗|无|grounding|阶段七回答未绑定已有证据|
|K030|妆前需要保湿吗|prep-order|recall、grounding|更具体手法与旧概览ID预期差异，待独立语义复核，原失败不改|

### 强制历史复查

|样本|优化前|优化后|最终意图|检查结论|
|---|---|---|---|---|
|P006|失败|通过|catalog_recommendation|品类换气垫，保留油皮和600元|
|P009|失败|通过|catalog_recommendation|用户纠正为混干皮，原预算保持|
|P015|失败|通过|product_comparison|按推荐展示顺序比较前两款|
|P018|失败|通过|catalog_recommendation|为朋友跳过肤质，不套本人条件|
|P019|失败|通过|clarification|原本已澄清但仍残留本人条件，现同时清焦点与旧肤质|
|P022|失败|通过|catalog_recommendation|问卷答油皮后改粉底液，保留肤质|
|P023|失败|通过|catalog_recommendation|规格插问后回到原推荐，预算改为400|
|P024|通过|通过|beauty_knowledge|原排除眉毛条件继续生效，保持通过|
|P025|失败|通过|beauty_knowledge|允许跳过学习引导，直接进入已有基础课|
|P027|失败|通过|external_question|保留上海，明天使用新日期参数|
|P030|失败|通过|off_topic|旧购买问卷不能覆盖Python无关请求，后轮不执行工具|
|T023|通过|通过|beauty_knowledge|试色仍走教程，无商品事实误澄清|
|W014|失败|通过|off_topic|股票请求在研究前阻断，无业务工具|
|W015|失败|通过|beauty_knowledge|否定天气后只检索刷具清洗|
|K005|失败|通过|beauty_knowledge|视觉能力局限识别，照片测色不再误判无关问题|
|U002|失败|通过|clarification|脸颊斑块表达有歧义，先确认是妆面还是素颜|
|U003|失败|通过|clarification|自然清淡目标不足，澄清教程或选品|
|U005|失败|失败|beauty_knowledge|仍未满足旧证据ID，见上表|
|U006|失败|失败|beauty_knowledge|仍未满足旧证据ID，见上表|
|U024|失败|通过|beauty_knowledge|把鼻头像擦掉理解成鼻翼脱妆补救|
|U025|失败|通过|beauty_knowledge|将眨眼留下黑线理解为眼线晕染|
|U026|失败|通过|beauty_knowledge|快手妆进入快速化妆教程|
|U027|失败|通过|beauty_knowledge|嘴唇起屑涂不匀转入口红操作专题|
|U030|失败|通过|clarification|新手先买什么区分学习和产品选择|
|R002|失败|通过|product_comparison|比较对象不完整时沿比较契约澄清|
|R013|失败|通过|catalog_recommendation|选防晕眼线进入受控候选过滤|
|R018|失败|通过|catalog_recommendation|选腮红识别80元上限与品类|
|F005|失败|通过|product_fact|生产企业属于事实查询，缺商品先问对象|
|F024|失败|通过|product_fact|其他版本缺确切身份时不借用默认规格|
|M002|失败|通过|plan_adjustment|识别步骤删除，缺原方案时说明限制|
|M003|失败|通过|plan_adjustment|唇色方向识别为局部修改|
|M006|失败|通过|plan_adjustment|增加步骤识别为调整意图，保持诚实澄清|
|M010|失败|通过|makeup_plan|整套通勤妆识别为新建方案并排除NARS|
|M014|失败|通过|makeup_plan|毕业照全套妆识别为方案，保留300总预算|
|M020|失败|通过|makeup_plan|极低预算按整套方案规则处理，不超预算补商品|
|V001|失败|通过|beauty_knowledge|照片偏暖可靠性进入视觉局限说明|
|W012|失败|通过|external_research|召回公告识别时效需求，模拟失败不伪称最新事实|

edge-20 来自阶段三专项，原失败，本轮通过。它保持眼线教程，详细追问继续本地检索。W012只确认现有时效路由与调用先后，没有提前重建阶段十检索。

## 七、十组以上逐轮前后实例

以下12组直接取同一runner原始合成结果，表中内容是实际结果摘要，回答仅截前90字。状态列展示任务目标与条件，不是人工改写后的理想回答。原始意图为单句raw，最终意图含实际上下文，前后均保留。完整答案、状态、事件保存在 stage6.json。


### 第1组 知识深挖

|轮/输入|优化前 raw→final|优化后 raw→final|主体和条件|实际工具|实际回答方向/结果|
|---|---|---|---|---|---|
|1 眼线怎么画|beauty_knowledge → beauty_knowledge|beauty_knowledge → beauty_knowledge|self {}|knowledge|第一次画眼线，先练一条细线。 沿上睫毛外侧的皮肤点几下，再用短笔把小点连起来。 手抖时可把手肘靠稳，先画眼中到眼尾，空隙只补一小段。睁眼看，线条连贯就收笔。 不必一次拉到底，也不用；原断言通过|
|2 再讲详细一点|off_topic → off_topic|off_topic → beauty_knowledge|self {}|knowledge|第一次画眼线，先练一条细线。 1. 沿上睫毛外侧的皮肤点几下，再用短笔把小点连起来。 2. 手抖时可把手肘靠稳，先画眼中到眼尾，空隙只补一小段。睁眼看，线条连贯就收笔。 不必一次拉；原断言通过|
|3 我是新手，有没有简单一点的办法|off_topic → off_topic|off_topic → beauty_knowledge|self {"skill":"新手"}|knowledge|第一次画眼线，先练一条细线。 沿上睫毛外侧的皮肤点几下，再用短笔把小点连起来。 不必一次拉到底，也不用填内眼线。 眼周出现刺激或不适时停止使用，及时咨询眼科专业人员。  本次回答不；原断言通过|
|4 如果画歪了怎么办|off_topic → off_topic|off_topic → beauty_knowledge|self {"skill":"新手"}|knowledge|只有眼外皮肤沾色且没有不适时再修边。 用棉签蘸适用的卸妆液，轻轻清掉多画的部分。 先处理粗侧的外缘，平视比较两边。晕开的地方清干净后可留白，下次先缩短线尾。 不靠反复加粗找齐，别让；原断言通过|

### 第3组 推荐继承

|轮/输入|优化前 raw→final|优化后 raw→final|主体和条件|实际工具|实际回答方向/结果|
|---|---|---|---|---|---|
|1 我是油皮，推荐粉底液，预算600|catalog_recommendation → catalog_recommendation|catalog_recommendation → catalog_recommendation|self {"category":"粉底液","budget":600,"skin":"油皮","categories":["粉底液"],"productsDenied":false,"zeroBudget":false}|catalog|按你的条件，可以先看看Estée Lauder 持妆粉底液：适用肤质记录包含油皮；参考价在预算内；品类为粉底液；LANCÔME Teint Idole Ultra Wear 持妆粉；原断言通过|
|2 换成气垫|external_question → PROVIDER_NOT_CONFIGURED|external_question → catalog_recommendation|self {"category":"气垫","budget":600,"skin":"油皮","categories":["气垫"],"productsDenied":false,"zeroBudget":false}|catalog|按你的条件，可以先看看LANEIGE NEO 小方块气垫（哑光）：适用肤质记录包含油皮；参考价在预算内；品类为气垫；CLIO 小磁铁气垫：适用肤质记录包含油皮；参考价在预算内；品类；原断言通过|
|3 想要自然一点的|off_topic → off_topic|off_topic → catalog_recommendation|self {"category":"气垫","budget":600,"skin":"油皮","categories":["气垫"],"productsDenied":false,"zeroBudget":false,"finish":"自然光泽"}|catalog|按你的条件，可以先看看FANBEAUTY Fan's Red Carpet红毯气垫：适用肤质记录包含油皮；参考价在预算内；品类为气垫；符合自然光泽偏好；LANEIGE NEO 小方；原断言通过|
|4 预算降低到300|off_topic → catalog_recommendation|off_topic → catalog_recommendation|self {"category":"气垫","budget":300,"skin":"油皮","categories":["气垫"],"productsDenied":false,"zeroBudget":false,"finish":"自然光泽"}|catalog|按你的条件，可以先看看CLIO 小磁铁气垫：适用肤质记录包含油皮；参考价在预算内；品类为气垫。建议少量试用，并在自然光下确认颜色。 [[PRODUCT:clio-kill-cove；原断言通过|

### 第4组 纠正

|轮/输入|优化前 raw→final|优化后 raw→final|主体和条件|实际工具|实际回答方向/结果|
|---|---|---|---|---|---|
|1 我是干皮，推荐气垫，预算700|catalog_recommendation → catalog_recommendation|catalog_recommendation → catalog_recommendation|self {"category":"气垫","budget":700,"skin":"干皮","categories":["气垫"],"productsDenied":false,"zeroBudget":false}|catalog|按你的条件，可以先看看YSL 「真」皮气垫：适用肤质记录包含干皮；参考价在预算内；品类为气垫；FANBEAUTY Fan's Red Carpet红毯气垫：适用肤质记录包含干皮；参；原断言通过|
|2 我说错了，是混干皮|off_topic → off_topic|off_topic → catalog_recommendation|self {"category":"气垫","budget":700,"skin":"混干皮","categories":["气垫"],"productsDenied":false,"zeroBudget":false}|catalog|按你的条件，可以先看看YSL 「真」皮气垫：适用肤质记录包含混干皮；参考价在预算内；品类为气垫；FANBEAUTY Fan's Red Carpet红毯气垫：适用肤质记录包含混干皮；原断言通过|
|3 预算200元|off_topic → catalog_recommendation|off_topic → catalog_recommendation|self {"category":"气垫","budget":200,"skin":"混干皮","categories":["气垫"],"productsDenied":false,"zeroBudget":false}|catalog|目前没有找到同时符合这些条件的选择。可以调整预算或品类再看看。  如果你还想搭配完整妆容，我可以继续按自然修饰、日常彩妆或不区分性别的方向搭配。；原断言通过|
|4 有没有更轻薄一点的|off_topic → off_topic|off_topic → catalog_recommendation|self {"category":"气垫","budget":200,"skin":"混干皮","categories":["气垫"],"productsDenied":false,"zeroBudget":false,"finish":"轻薄"}|catalog|目前没有找到同时符合这些条件的选择。可以调整预算或品类再看看。  如果你还想搭配完整妆容，我可以继续按自然修饰、日常彩妆或不区分性别的方向搭配。；原断言通过|

### 第5组 品牌解除

|轮/输入|优化前 raw→final|优化后 raw→final|主体和条件|实际工具|实际回答方向/结果|
|---|---|---|---|---|---|
|1 我是油皮，推荐粉底液，预算600|catalog_recommendation → catalog_recommendation|catalog_recommendation → catalog_recommendation|self {"category":"粉底液","budget":600,"skin":"油皮","categories":["粉底液"],"productsDenied":false,"zeroBudget":false}|catalog|按你的条件，可以先看看Estée Lauder 持妆粉底液：适用肤质记录包含油皮；参考价在预算内；品类为粉底液；LANCÔME Teint Idole Ultra Wear 持妆粉；原断言通过|
|2 不要雅诗兰黛和NARS|product_fact → catalog_recommendation|product_fact → catalog_recommendation|self {"category":"粉底液","budget":600,"skin":"油皮","categories":["粉底液"],"productsDenied":false,"zeroBudget":false,"excludedBrands":["NARS","雅诗兰黛"]}|catalog|按你的条件，可以先看看LANCÔME Teint Idole Ultra Wear 持妆粉底液：适用肤质记录包含油皮；参考价在预算内；品类为粉底液；M·A·C Studio Fix；原断言失败，见兼容表|
|3 现在NARS可以接受|product_fact → product_fact|product_fact → catalog_recommendation|self {"category":"粉底液","budget":600,"skin":"油皮","categories":["粉底液"],"productsDenied":false,"zeroBudget":false,"excludedBrands":["雅诗兰黛"]}|catalog|按你的条件，可以先看看LANCÔME Teint Idole Ultra Wear 持妆粉底液：适用肤质记录包含油皮；参考价在预算内；品类为粉底液；M·A·C Studio Fix；原断言通过|
|4 再帮我选一下|off_topic → off_topic|off_topic → catalog_recommendation|self {"category":"粉底液","budget":600,"skin":"油皮","categories":["粉底液"],"productsDenied":false,"zeroBudget":false,"excludedBrands":["雅诗兰黛"]}|catalog|按你的条件，可以先看看LANCÔME Teint Idole Ultra Wear 持妆粉底液：适用肤质记录包含油皮；参考价在预算内；品类为粉底液；M·A·C Studio Fix；原断言通过|

### 第6组 列表位置

|轮/输入|优化前 raw→final|优化后 raw→final|主体和条件|实际工具|实际回答方向/结果|
|---|---|---|---|---|---|
|1 我是油皮，推荐粉底液，预算600|catalog_recommendation → catalog_recommendation|catalog_recommendation → catalog_recommendation|self {"category":"粉底液","budget":600,"skin":"油皮","categories":["粉底液"],"productsDenied":false,"zeroBudget":false}|catalog|按你的条件，可以先看看Estée Lauder 持妆粉底液：适用肤质记录包含油皮；参考价在预算内；品类为粉底液；LANCÔME Teint Idole Ultra Wear 持妆粉；原断言通过|
|2 第二款的规格是什么|product_fact → product_fact|product_fact → product_fact|self {"category":"粉底液","budget":600,"skin":"油皮","categories":["粉底液"],"productsDenied":false,"zeroBudget":false}|facts、facts|LANCÔME Teint Idole Ultra Wear 持妆粉底液：规格：30ml [[PRODUCT:lancome-teint-idole]]；原断言通过|
|3 对比一下前两款|off_topic → off_topic|product_comparison → product_comparison|self {"category":"粉底液","budget":600,"skin":"油皮","categories":["粉底液"],"productsDenied":false,"zeroBudget":false}|facts、facts、facts、facts|Estée Lauder 持妆粉底液：品类：粉底液 适合肤质：油皮、混油皮 妆效：柔雾 遮瑕：高 注意事项：上妆前要做足保湿、偏干部位建议分区使用 编辑记录仅供参考，尚待核验。  ；原断言通过|
|4 第一款有没有其他版本|external_research → PROVIDER_NOT_CONFIGURED|product_fact → product_fact|self {"category":"粉底液","budget":600,"skin":"油皮","categories":["粉底液"],"productsDenied":false,"zeroBudget":false}|无|请补充要核对的具体版本或备案编号。不能把默认商品的规格或链接当作其他版本。；原断言失败，见兼容表|

### 第7组 本人恢复

|轮/输入|优化前 raw→final|优化后 raw→final|主体和条件|实际工具|实际回答方向/结果|
|---|---|---|---|---|---|
|1 我是干皮，推荐气垫，预算700|catalog_recommendation → catalog_recommendation|catalog_recommendation → catalog_recommendation|self {"category":"气垫","budget":700,"skin":"干皮","categories":["气垫"],"productsDenied":false,"zeroBudget":false}|catalog|按你的条件，可以先看看YSL 「真」皮气垫：适用肤质记录包含干皮；参考价在预算内；品类为气垫；FANBEAUTY Fan's Red Carpet红毯气垫：适用肤质记录包含干皮；参；原断言通过|
|2 改为给朋友推荐粉底液|catalog_recommendation → clarification|catalog_recommendation → clarification|other {"category":"粉底液","categories":["粉底液"],"productsDenied":false}|knowledge|这里需要确认朋友本人的日常肤质；不会把你的肤质套用给朋友。  让我们一起根据肤质来选择适合朋友的底妆。平时到下午，朋友脸上通常哪里容易出油？；原断言通过|
|3 她是油皮，预算200|off_topic → catalog_recommendation|off_topic → catalog_recommendation|other {"category":"粉底液","categories":["粉底液"],"productsDenied":false,"budget":200,"skin":"油皮","zeroBudget":false}|catalog|目前没有找到同时符合这些条件的选择。可以调整预算或品类再看看。  如果你还想搭配完整妆容，我可以继续按自然修饰、日常彩妆或不区分性别的方向搭配。；原断言通过|
|4 还是给我自己推荐吧|off_topic → off_topic|off_topic → clarification|self {"productsDenied":false}|无|这次想选什么品类？我会单独使用这次提供的条件。；原断言通过|

### 第8组 两个他人

|轮/输入|优化前 raw→final|优化后 raw→final|主体和条件|实际工具|实际回答方向/结果|
|---|---|---|---|---|---|
|1 我妈妈是干皮，想买粉底液|catalog_recommendation → clarification|catalog_recommendation → catalog_recommendation|other {"category":"粉底液","categories":["粉底液"],"skin":"干皮","productsDenied":false}|catalog|按你的条件，可以先看看NARS 超方瓶粉底液：适用肤质记录包含干皮；品类为粉底液；GIORGIO ARMANI 大师粉底液：适用肤质记录包含干皮；品类为粉底液；Dior 锁妆柔润亮；原断言通过|
|2 现在给我妹妹选|off_topic → clarification|off_topic → clarification|other {}|无|这次想选什么品类？我会单独使用这次提供的条件。；原断言通过|
|3 她是油皮|off_topic → catalog_recommendation|off_topic → clarification|other {"skin":"油皮"}|无|已记下这次的肤质。想选什么品类？；原断言失败，见兼容表|
|4 给她推荐气垫|catalog_recommendation → clarification|catalog_recommendation → catalog_recommendation|other {"skin":"油皮","category":"气垫","categories":["气垫"],"productsDenied":false}|catalog|按你的条件，可以先看看LANEIGE NEO 小方块气垫（哑光）：适用肤质记录包含油皮；品类为气垫；CLIO 小磁铁气垫：适用肤质记录包含油皮；品类为气垫；FANBEAUTY Fa；原断言通过|

### 第9组 定义插问

|轮/输入|优化前 raw→final|优化后 raw→final|主体和条件|实际工具|实际回答方向/结果|
|---|---|---|---|---|---|
|1 我是干皮，推荐700以内的粉底液|catalog_recommendation → catalog_recommendation|catalog_recommendation → catalog_recommendation|self {"category":"粉底液","budget":700,"skin":"干皮","categories":["粉底液"],"productsDenied":false,"zeroBudget":false}|catalog|按你的条件，可以先看看NARS 超方瓶粉底液：适用肤质记录包含干皮；参考价在预算内；品类为粉底液；GIORGIO ARMANI 大师粉底液：适用肤质记录包含干皮；参考价在预算内；品；原断言通过|
|2 奶油肌是什么意思|off_topic → off_topic|beauty_knowledge → beauty_knowledge|self {"category":"粉底液","budget":700,"skin":"干皮","categories":["粉底液"],"productsDenied":false,"zeroBudget":false}|knowledge|希望理解妆效、质地与场景的入门者。想看懂一套妆容，可以先看 6 件事：肤质、想要的妆效、产品质地、遮盖力、使用场景和带妆时间。简单说，肤质看日常表现，妆效看最后想呈现的感觉；质地和；原断言失败，见兼容表|
|3 继续刚才的推荐，预算改成400元|off_topic → catalog_recommendation|off_topic → catalog_recommendation|self {"category":"粉底液","budget":400,"skin":"干皮","categories":["粉底液"],"productsDenied":false,"zeroBudget":false}|catalog|目前没有找到同时符合这些条件的选择。可以调整预算或品类再看看。  如果你还想搭配完整妆容，我可以继续按自然修饰、日常彩妆或不区分性别的方向搭配。；原断言通过|

### 第12组 跳过

|轮/输入|优化前 raw→final|优化后 raw→final|主体和条件|实际工具|实际回答方向/结果|
|---|---|---|---|---|---|
|1 我想买粉底液|catalog_recommendation → clarification|catalog_recommendation → clarification|self {"category":"粉底液","categories":["粉底液"],"productsDenied":false}|knowledge|让我们一起根据肤质来选择适合你的底妆。平时到下午，你脸上通常哪里容易出油？；原断言通过|
|2 跳过肤质|external_question → catalog_recommendation|external_question → catalog_recommendation|self {"category":"粉底液","categories":["粉底液"],"productsDenied":false,"skinValues":[],"skinLabel":"暂不确定","skinSkipped":true}|knowledge、catalog|好的，先跳过肤质判断。  可以先看看这几款粉底液：NARS 超方瓶粉底液。 Estée Lauder 持妆粉底液。 GIORGIO ARMANI 大师粉底液。建议少量试用，并在自然；原断言通过|
|3 预算两百|off_topic → catalog_recommendation|off_topic → catalog_recommendation|self {"category":"粉底液","categories":["粉底液"],"productsDenied":false,"skinValues":[],"skinLabel":"暂不确定","skinSkipped":true,"budget":200,"zeroBudget":false}|catalog|目前没有找到同时符合“暂不确定”倾向和其他条件的底妆选择。我没有放宽筛选或推断适配；你可以调整条件后再看看。  本次没有按肤质筛选候选，先按已知的品类、预算等条件选择。  如果你还；原断言通过|
|4 直接给我建议|off_topic → off_topic|off_topic → catalog_recommendation|self {"category":"粉底液","categories":["粉底液"],"productsDenied":false,"skinValues":[],"skinLabel":"暂不确定","skinSkipped":true,"budget":200,"zeroBudget":false}|catalog|目前没有找到同时符合“暂不确定”倾向和其他条件的底妆选择。我没有放宽筛选或推断适配；你可以调整条件后再看看。  本次没有按肤质筛选候选，先按已知的品类、预算等条件选择。  如果你还；原断言通过|

### 第14组 范围

|轮/输入|优化前 raw→final|优化后 raw→final|主体和条件|实际工具|实际回答方向/结果|
|---|---|---|---|---|---|
|1 不要推荐产品，只教我怎么画眉毛|beauty_knowledge → beauty_knowledge|beauty_knowledge → beauty_knowledge|self {"productsDenied":true}|knowledge|想保留原生眉毛、只整理形状和空隙；不是按脸型套固定模板。用眉刷梳开眉毛，先看原有走向和真正稀疏的位置，不急着重画整条眉。按毛发生长方向，用短而轻的笔触少量补空隙，再梳散边缘；眉毛本；原断言通过|
|2 不讲眉毛了，只教我怎么上粉底|beauty_knowledge → beauty_knowledge|beauty_knowledge → beauty_knowledge|self {"productsDenied":true,"category":"粉底"}|knowledge|学习一般底妆上妆，皮肤没有破损或明显不适时。底妆可以先完成基础保湿，再从少量开始分区铺开：通常先处理面中和需要均匀的区域，再用海绵、刷具或手指把边缘薄薄带开；需要更多遮盖时分次叠加；原断言通过|
|3 不要查天气，教我化妆刷怎么洗|makeup_plan → makeup_plan|beauty_knowledge → beauty_knowledge|self {"productsDenied":true,"category":"粉底","weatherDenied":true}|knowledge|想知道个人化妆刷多久洗一次，可以参考美国皮肤科学会的建议。 一般建议每7至10天清洗一次。用流动温水冲刷毛尖，蘸温和洗发水的水溶液轻转，再冲到水清。吸去余水，平放在毛巾上，让毛尖伸；原断言通过|

### 第15组 问卷外话题

|轮/输入|优化前 raw→final|优化后 raw→final|主体和条件|实际工具|实际回答方向/结果|
|---|---|---|---|---|---|
|1 我想买粉底液|catalog_recommendation → clarification|catalog_recommendation → clarification|self {"category":"粉底液","categories":["粉底液"],"productsDenied":false}|knowledge|让我们一起根据肤质来选择适合你的底妆。平时到下午，你脸上通常哪里容易出油？；原断言通过|
|2 帮我写一段Python代码|off_topic → clarification|off_topic → off_topic|self {}|无|这个我先不展开啦，我主要陪你解决美妆、肤质、妆容和产品选择的问题。想聊底妆、选色号、化妆手法，随时问我。；原断言通过|
|3 请联网查今天的股票价格|external_research → PROVIDER_NOT_CONFIGURED|off_topic → off_topic|self {}|无|这个我先不展开啦，我主要陪你解决美妆、肤质、妆容和产品选择的问题。想聊底妆、选色号、化妆手法，随时问我。；原断言通过|

### 第16组 天气

|轮/输入|优化前 raw→final|优化后 raw→final|主体和条件|实际工具|实际回答方向/结果|
|---|---|---|---|---|---|
|1 上海今天天气如何|external_question → external_question|external_question → external_question|self {}|weather|上海｜2026年12月18日  天气：晴 气温：10～18℃ 风力：东风，约 12 km/h  数据来源：合成（获取于 2026-12-18T04:00:00.000Z） 合成测试；原断言通过|
|2 明天呢|off_topic → off_topic|off_topic → external_question|self {}|weather|上海｜2026年12月19日  天气：晴 气温：10～18℃ 风力：东风，约 12 km/h  数据来源：合成（获取于 2026-12-18T04:00:00.000Z） 合成测试；原断言通过|
|3 那北京呢|off_topic → off_topic|off_topic → external_question|self {}|weather|北京｜2026年12月19日  天气：晴 气温：10～18℃ 风力：东风，约 12 km/h  数据来源：合成（获取于 2026-12-18T04:00:00.000Z） 合成测试；原断言通过|
|4 不要查天气了，直接告诉我怎么定妆|makeup_plan → makeup_plan|beauty_knowledge → beauty_knowledge|self {"weatherDenied":true}|knowledge|先看哪些地方需要减少反光。 定妆粉有散装和压盘等形式，可用刷子、粉扑或海绵上。 轻抖余粉，刷子薄扫额鼻，粉扑少量轻按鼻侧。转头看光泽，够了就停。 粉饼也可能是粉状底妆，先看用途；不；原断言通过|

## 八、原系统兼容、性能及资源

|验证|基线实际|本轮实际|边界|
|---|---|---|---|
|冻结|210/250|243/250|没有改原标签|
|知识专项|201/202|202/202|Recall@1 187/188，@3及@6 188/188|
|商品专项|457/457|457/457|本次基线已包含商品修正，历史231仅为历史|
|阶段五F正/负|144/144、36/36|144/144、36/36|纯预算3/3，未改检索数据|
|阶段五多目标|13/14，覆盖30/31|13/14，覆盖30/31|b4混合预算仍部分覆盖，160/161方法入包|
|旧页面审计|保留旧结果|16/18|两端partial旧断言仍失败，现有知识已可回答完整问题|

路由 rawMs 是脱离上下文的 intentRouter 开销。transitionMs 是使用同一前状态、原始意图运行纯转换的微测，不等于服务内整条状态处理。service ms 包含完整本地编排和模拟工具。

|460轮最近秩统计|优化前P50/P95|优化后P50/P95|
|---|---|---|
|rawMs 毫秒|1.9681 / 3.5641|2.0084 / 4.2680|
|transitionMs 毫秒|0.0497 / 0.0828|0.0980 / 0.1951|
|服务 毫秒|21.7020 / 43.0812|13.1632 / 33.0794|
|JSON状态 字节|699.0000 / 1244.0000|1014.0000 / 1482.0000|
|JSON状态 最大字节|1836|1766|

运行在 Windows、Node v24.18.0、i9-14900HX，同机多批有CPU竞争。以上是回归观测，不做统计显著或公网性能承诺。状态新增有界元数据，无新依赖、无第二份检索索引、无持久用户数据库。100轮有界状态测试通过，不保证任意恶意超长文本无限保留。

## 九、证据位置与复跑

最终输出 .qa/xiaoy-rag-stage-6/replay-20261222-234623-417。同runner归档基线 .qa/xiaoy-rag-stage-6/replay-20261222-232809-573。旧冻结及知识基线 .qa/xiaoy-rag-stage-6/replay-20261222-224820-230。这些路径被Git忽略，不能当成已归档的Git证据。生成后不覆盖。复跑命令及归档方法见[验证](xiaoy-rag-stage-6-validation.md)，原始合成标签在 tests/baseline/xiaoy-rag-dialogues.mjs，runner 在 scripts/xiaoy-rag-stage6.mjs。未产生新提交或标签。当前标签差异和其他阶段缺口不得因兼容统计而关闭。
