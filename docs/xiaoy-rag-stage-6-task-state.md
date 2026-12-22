# R.111 阶段 6 TaskState

北京时间 2026-12-22。R111-09、13、14，联查 R111-01、02、03。current / 待人工验收。基线 61a404cf3b49387f6f49b1c6700a8b6aa24fbf32，无本阶段提交或标签。

## 一、唯一状态和兼容

继续 TASK_STATE_VERSION=1，在原状态增加可选 dialogue。API 的旧状态可缺 dialogue 和 continuation，由 normalizeTaskState 安全补齐。新结构没有第二套状态系统或新存储键。非法 schemaVersion、安全整数 revision、status、subject 和商品 ID 在边界被拒绝或安全丢弃。错误本地任务失效不会删除其他收藏和用户数据。HTTP 请求的破损结构由现有 Zod 返回稳定错误。

|字段|含义与实际上限|
|---|---|
|schemaVersion / taskId / revision|v1，80 字符任务 ID，安全非负整数版本，每次接受结果增长一次|
|status|active、awaiting_input、paused、completed|
|subject|self、other、unknown|
|goal|intent 与 category，保留推荐目标以支持事实插问后恢复|
|conditions|白名单值，字符串、数值、布尔或最多 12 项列表|
|conditionMeta|explicit/profile/inferred，task/profile，modifiedRevision|
|focusProducts|最多 3 个有效受控商品 ID，当前具体讨论对象|
|pending|最多 200 字符短问，kind 与 awaiting|
|progress|已有引导或 tutorial，step 0～12，最多 8 个完成标记|
|continuation|已有引导问卷或 beginnerContext，保存经过校验的恢复数据|
|suspended|仅一层同主体快照，不允许递归保存历史|
|dialogue.role|最多 10 字匿名称谓，区分朋友、妈妈、妹妹等，无身份识别|
|dialogue.topic|最多 24 字，经现有美妆主题词约束|
|dialogue.displayed|最近有效推荐的展示顺序，最多 3 个有效 ID|
|dialogue.city / day|天气有效城市与今天/明天/后天，只用于活动天气目标|
|dialogue.planSteps|最多 12 个原方案步骤品类，不是完整可编辑方案|
|dialogue.aside / attempts|知识插问标记与 0～2 连续澄清计数|

conditions 覆盖原肤质、组合肤质、敏感、预算、品类、妆效、场景、色调、遮盖、排除品牌，并增加单件与整套预算、零预算、预算清除、肤质跳过、品牌偏好、形式、颜色、局部肤质、自述带妆时长、可用分钟、新手、持妆、时间段、排除手法/妆效/成分、目标/保留步骤、工具及视觉禁用。部分条件仅用于理解和解释，当前不具备可靠事实的硬限制会保守返回无匹配或澄清，不宣称完成了未知成分验证。

## 二、状态转换

~~~mermaid
stateDiagram-v2
  [*] --> active
  active --> awaiting_input
  awaiting_input --> active
  active --> paused
  awaiting_input --> paused
  paused --> active
  active --> completed
  awaiting_input --> completed
  paused --> completed
  completed --> active: 新任务且生成新 taskId
~~~

- 新任务与主体切换建立新 taskId，并承接会话 revision，隔离主体相关条件。
- 问卷或必要澄清进入 awaiting_input。明确跳过按现有本地引导处理。肤质已答且商品为空时结束旧问卷，仍可继续调预算。
- pause 保存一层快照。新问题替代临时任务，明确 resume 才恢复匹配目标。
- 事实查询可缩小 focusProducts，同时保留原 displayed 和购买目标。
- 眼影选色后的“然后呢”留在当前手法，明确眼妆完成后再推进。唇色局部修改不重写通勤场景。
- 知识定义插问保留推荐条件，不将术语自动写成用户偏好。
- end 清焦点、pending、continuation 和可恢复任务。普通追问不会复活原 taskId。
- restart 清匿名对话、画像、任务及已有视觉回调，并变更 sessionId。
- 服务端失败、超时、取消不产生成功提交。部分成功只接受各分支实际完成结果。
- 本地可完成的降级会作为本地回答提交状态。仅重试提示保留上一有效 revision，显式权限禁用仍会安全保留。

## 三、条件优先级和继承

安全与事实资格始终优先。业务条件按当前明确增删改、同主体有效任务、可用本人画像、其他允许上下文的顺序处理。没有从助手回答提取肤质、预算或偏好。taskConditions 是显式解析或已有问卷的受控结果，不是任意模型字段。

|条件|同主体修改|知识定义插入|事实/比较插入|另一个主体|暂停恢复|重启|
|---|---|---|---|---|---|---|
|肤质、预算、偏好、排除|只变明确字段|保留，不采纳术语|保留，不从产品名称取值|清除|恢复匹配快照及后续取消标记|清除|
|品类/形式/颜色|新类别覆盖，改品类清不适用形式颜色|保留购买目标|不以商品类别覆盖目标|清除|恢复|清除|
|displayed|新推荐替换|允许当前定义插问保留|保留原列表|清除|恢复有效列表|清除|
|focusProducts|按实际本轮产品更新|插问保留|按实际选中对象更新|清除|校验后恢复|清除|
|pending/continuation|有效回答继续，取消清除|去除不相关问卷提示|不将选项解释为商品|清除|只恢复同主体有效问卷|清除|
|network/weather/visualDenied|只在明确允许或重启时解除适用禁用|保留|保留|保守保留禁止权限|禁止权限覆盖快照|清除|
|本人视觉摘要|仅 self 且允许|按主题有限注入|不用于产品事实|不发送、不显示|仍受禁用标记控制|调用既有删除回调|
|预算清除/肤质跳过|屏蔽画像回流|保留|保留|不转移个人条件|覆盖旧快照对应字段|清除|

budgetCleared 与 skinSkipped 是明确取消的标记。零元使用 budget=0 和 zeroBudget=true，与不限不同。totalBudget 和 itemBudget 单独保存。没有完整配方证据的成分排除会阻断商品推荐，当前不放宽条件。品牌解除仅移除指定规范品牌，其余仍保留。半哑光允许不会解除对哑光的排除。

多人同句按显式主体分句筛选，个人分句后的预算随该主体，直到明确另一个人。共同明确条件如“预算都是200”可应用当轮，返回本人缺少可靠活动任务时重新澄清。没有多主体长期记忆。匿名 role 相同但实际上是不同朋友时，需要“另一个朋友”等明确切换信息。

## 四、指代及不变量

商品候选由既有资格策略过滤，模型自由名称不能建立焦点。第二款取 displayed，不随第一次单品事实查询而缩小原列表。当前只有一款、列表已清空、版本不确定或超出实际顺序时澄清，不能借历史商品猜测。问卷仍活动时“第二个”先取当前问卷选项。步骤只对当前 planSteps 定位，聊天不执行局部修改。

新定向测试和专项逐轮验证的主要不变量为 revision 单调、同主体快照、递归深度不增长、条件清除不回流、未知 ID 不进入有效焦点、主体条件不串用、非 self 不使用本人视觉、取消问卷不阻塞、异步旧响应不覆盖新任务。100 次状态转换检查体积有界，样本内主体污染0/24、视觉越权0/47，完整样本实际体积见[评测](xiaoy-rag-stage-6-evaluation.md)。

## 五、前后端与异步

前端只做交互准备和降级，服务端重新验证并负责最终路由。线上直接接受服务端验证后的 TaskState，不能再用前端重新推断覆盖。响应 revision 必须等于发送时的 revision+1，subject 必须符合本次准备结果。每次发送都有 attemptId 和 sessionId，重置后旧结果、旧错误及 finally 均失效。

发送期间沿用输入禁用与同步发送锁。想放弃旧请求可重新开始，再发新请求。没有新增允许任意并发请求的界面。重试复用原用户消息和接受前状态，避免复制消息。点击当前有效商品可更新本地焦点及 revision，忙碌时禁止改变焦点。断网只用受控本地推荐，并继承同一主体和硬条件。没有本地知识回答能力时保留重试入口，不以其他产品填充。

## 六、隐私和回退

仍通过版本化存储访问原有匿名消息、画像和任务键。消息持久化最后 20 条，API 历史最多 8 条。任务快照有界，不新增用户数据库，不永久上传照片。本机记录不等于服务端永久保存。

本阶段没有修改存储版本。回到基线代码时旧 normalizeTaskState 会忽略未知可选 dialogue，不能指望旧版具有新的删除标记和主体安全能力。回退前应按[验证说明](xiaoy-rag-stage-6-validation.md)保存授权范围，匿名浏览器记录不由 Git 恢复。
