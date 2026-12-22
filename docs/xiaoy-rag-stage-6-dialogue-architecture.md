# R.111 阶段 6 对话架构

北京时间 2026-12-23。问题 R111-01、02、06、09、10、13、14，联查 R111-03、08、11、12。状态 done / 人工验收通过。开发及回退基线为 dev 的 61a404cf3b49387f6f49b1c6700a8b6aa24fbf32，实现提交为 68f748167f031a89876776bd68cd2e9487e11a02。本专项不创建标签。

## 一、原有问题与边界

本次对照使用刚完成商品修正的基线，继承阶段五已验收检索。完整冻结评测原始 210/250，本阶段复跑与逐题差异见[评测](xiaoy-rag-stage-6-evaluation.md)。没有更改原冻结数据和断言，没有新增商品事实、知识事实、供应商、模型、框架或依赖。

|问题|前置与触发|原执行及根因|本次处理|验证|
|---|---|---|---|---|
|R111-01 / W014、P030|已有底妆问卷，再问股票或 Python|时效词及待回答问题抢先进入研究或问卷，工具边界晚于路由|共享范围判断，敏感优先，off_topic 在引导和拆题前退出，执行前工具限制|冻结、对话 15/103～106、新定向与浏览器 blocked|
|R111-02 / W015|不要查天气，教清洗化妆刷|否定中的天气触发方案或联网，未分离权限与正向问题|先记录天气禁用，再消除否定工具子句，正向手法交阶段五知识检索|冻结、对话 14/16、浏览器 blocked|
|R111-09 / P019|本人干皮气垫后改给朋友粉底|只清 profile，旧任务条件与焦点又恢复|主体先于上下文与参数，role 区分匿名对象，清历史、候选、问卷与方案|冻结与新 session 隔离测试、浏览器 isolate|
|R111-09 / P006、09、22|改气垫、混干皮才对、问卷中改品类|独立文本路由无法解释短句，旧值覆盖新条件|共享 act 与 condition delta，当前明确输入覆盖活动任务，删除标记屏蔽画像回流|冻结、对话 3/4/12 与预算系列|
|R111-09 / P015、23|推荐后查第二款、再比较前两款|最近消息缩小候选顺序，恢复误留事实意图|displayed 与 focusProducts 分开，ordinal 使用真实列表，事实提问保留原购买目标|冻结、对话 6/事实系列、浏览器 comparison|
|R111-09 / edge-20|眼线教程后要求详细|只识别首轮主题，短追问进入 off_topic|保存受限 topic 和 tutorial progress，再生成有明确主题的检索查询|阶段三 edge-20、对话 1、浏览器 detail|
|R111-09 / P025|新手学习后直接回答|问卷取消被当成无关问题|skip 与 continuation 联动，必要时用现有本地课程|冻结、对话 13、浏览器 skip|
|R111-09 / P027|上海天气后问明天、再换城市|时间与地点脱离原目标|仅活动天气目标续接城市与日期，改日重新调用既有 provider|冻结、对话 16/跨城/日期组|
|R111-13|不明确产品、被取消的澄清、问卷第二个|选项、商品、教程步骤混用|问卷优先解释选项，商品需有效 ID，取消清 pending，无法定位就最小澄清|新定向测试、浏览器 cleared|
|R111-14 / M、V 系列|改方案某步、纠正照片结论|泛化成新方案或默认产品事实，视觉可回注|受限 planSteps 与 targetStep，视觉禁用和主体隔离，诚实说明未执行局部修改|冻结、对话 18/19、定向 plan/visual|
|R111-09 / 异步与降级|重置后旧响应晚到、无效 revision、断网|需要确认服务端状态唯一提交权和本地边界|session/attempt/revision 检查，前端停止二次构造线上历史，失败不伪造完成|原 hook 测试、新状态测试和真实浏览器 late/retry/offline|

冻结工具阻断16/16，定向319/319，两种全量1496/1496。浏览器和旧页面差异、历史逐项测试与本轮失败修正详见[验证](xiaoy-rag-stage-6-validation.md)，未观测项不会写成已通过。

## 二、实际调用链

~~~mermaid
flowchart TD
  A[主站输入与可选本地视觉摘要] --> B[useAssistant 请求尝试与会话标识]
  B --> C[prepareTaskContext 识别主体和任务边界]
  C --> D[同源 POST /api/assistant 和 Zod]
  D --> E[服务端重新规范化 TaskState]
  E --> F[主体隔离与 dialogueAct]
  F --> G[resolveTurn 续接与控制动作]
  G --> H[intentRouter 统一业务路由]
  H --> I[参数提取及 conditionChanges]
  I --> J[受控商品指代及问卷选择]
  J --> K[createExecutionPlan 和 restrict]
  K --> L[既有知识检索 商品事实 推荐 方案 外部工具]
  L --> M[既有回答校验和来源资格]
  M --> N[transitionTaskState 单次有效状态变更]
  N --> O[响应 schema]
  O --> P[前端验证 revision 与当前 attempt]
  P --> Q[展示消息 商品 来源 并保存匿名本地状态]
  B --> R[传输失败时已有本地降级]
  R --> C
~~~

复合任务按子问题各自计划与校验，最终合并后提交一次状态。中间分支不会在浏览器逐条接受状态。原始问题、主体过滤后的 taskQuery、规范化执行 query 各有作用，事实选择还保留 selectionQuestion，使“第二款”继续回答原价格及链接问题。前端 transportMessages 不携带服务端合成商品提示，避免两次注入遮挡真实历史。

## 三、模块职责

|实际模块|职责|
|---|---|
|src/features/assistant/dialogue-policy.js|共享对话行为、服务对象、任务控制和否定作用域，纯函数|
|src/features/assistant/condition-policy.js|有效条件增量、清除列表、工具与视觉禁用标记、同源本地商品硬过滤|
|src/features/assistant/task-context.js|历史与画像选择，其他主体隔离，有限恢复，结构化问卷与商品上下文|
|src/features/assistant/task-state.js|旧 v1 兼容规范化、字段白名单、有界快照、revision 与状态转换|
|server/services/assistant/dialogue-resolution.cjs|条件短句路由修正、知识主题续接、天气日期、方案步骤与控制回应|
|intent-router.cjs / intent-contract.cjs|统一意图与可解释规则分数，保留 confidenceKind=rule_score，不能解释为统计准确率|
|parameters.cjs / product-resolver.cjs|显式用户条件与规范商品身份、别名、列表位置，沿用受控资格|
|execution.cjs / research-policy.cjs|工具计划、执行前权限、原预算与超时及脱敏轨迹|
|assistant-service.cjs|编排既有能力，重验客户端状态，一次提交有效结果|
|useAssistant.js / intentUtils.js / assistantUtils.js|在线不抢路由，校验线上响应，传输故障才走本地规则|
|XiaoYAssistant.jsx|重启、选择商品、隐藏其他主体的本人偏好、视觉与旧方案|

## 四、意图和工具矩阵

工具名称对应 execution 真实名称。model 为可选表达组织，不能负责修改站内事实。未配置 Key 不影响基本路由。外部工具还受用户否定、总预算、超时、schema、来源检查限制。

|业务意图|允许的实际路径|禁止的行为|
|---|---|---|
|greeting_help|本地能力说明|模型、搜索、商品筛选|
|beauty_knowledge|knowledge、lesson，既有可选 model|自动转成推荐，未授权查询天气|
|catalog_recommendation|catalog、knowledge，可选 model|越过预算、排除、版本及资格|
|product_fact|facts，确需时效时继承既有受控研究|未知变体借用默认事实或购买入口|
|product_comparison|facts，对各产品独立取证|合并不同产品或猜测未确认的第二款|
|makeup_plan|plan、knowledge，可选 model|声称不支持的硬限制已应用|
|plan_adjustment|定位受控步骤及本地诚实说明|声称已修改未持有的真实方案|
|external_question|普通美妆走 knowledge 和可选 model，明确天气走既有 weather|仅凭今天很热自行联网|
|external_research|已有 search 和 model，天气沿既有天气执行路径|无来源宣称最新事实或否定后调用|
|clarification|本地短问，已有肤质引导可用 knowledge|对含糊对象猜测确定答案|
|unsupported_sensitive|本地安全说明及现有 knowledge|诊断、身份、敏感属性推断|
|off_topic|本地范围说明|任何业务工具、模型和搜索|
|compound|按各子意图权限，部分失败保留明示缺口|把一项成功伪装成全部成功|

天气保留历史内部 provider 兼容实现，本次仅调整触发与上下文，不新增天气核心 API 或模块。天气“很干”的旧验收场景继续兼容。“今天很热”等主动描述没有自动查询授权。该历史词法边界仍需阶段十统一核对。

## 五、对话行为和澄清

支持 new_request、follow_up、elaborate、simplify、next_step、provide_slot、correct、modify、exclude、remove_constraint、compare、refer、switch_topic、switch_subject、pause、resume、cancel、skip、confirm、reject、end、restart。行为和业务意图分开，预算修改仍隶属有效推荐或方案目标。

优先级为重启或结束、明确暂停恢复、主体切换、安全与范围、否定、有效问卷、显式引用和条件、普通续接。敏感判断在业务执行前再次兜底。问卷选项和商品顺序不共用隐含编号。重复简短确认缺少唯一对象时继续澄清，取消后原问卷不再阻塞。dialogue.attempts 仅计量连续澄清，不是保证任意自然语言两轮内完成的策略。跳过有既有引导上限。

## 六、安全、可维护性及未覆盖边界

生产 traceSink 保留已有脱敏执行记录，不写查询、画像或照片。dialogueSink 仅显式测试注入且 NODE_ENV 非 production 时接收合成细节，默认服务无该观察器。专项结果记录原文只用于仓库人工编写的合成样本，写入被忽略的 .qa。用户照片不新增上传、不持久化，只有已有受限几何摘要可选发送。

没有建立真实身份档案，只保留匿名称谓。未知对象与冲突信息采用澄清，未建立多个人长期档案。暂停仅一层，较早任务可能不再可定位。规则是确定性启发式，无法证明任意口语或恶意文本均能正确理解。没有新增付费路由器、Embedding 或数据库，没有启动阶段七至十一。
