# R.111 阶段 8 匿名方案和调整契约

2026-12-23 北京时间，S8-03～05，current / 待人工验收。基线 `73b873e`。

## 使用入口

进入主站「小Y智能选妆」，在「妆容条件」填写整套预算、单品上限、底妆限价、时间和偏好，点击「创建我的妆容方案」。查看主选、备选、历史参考价与手法参考。可锁定步骤、切换备选、选择更便宜的商品、跳过和恢复步骤、改变唇色、调整时间或重新核算预算。多项切换在「同时切换多个备选」中选择后统一核算。聊天可输入“把这套妆的眼影去掉”。没有当前有效方案时先澄清。失败保留旧方案和错误信息，可重试。

## 请求和返回

`POST /api/makeup-plans` 仍接收 userProfile、makeupRequest。原 v1 输入兼容，新增可选 context，包含 sessionId、subject、taskId。工作台在内存中创建随机会话标识，刷新或重启后不自动恢复。`POST /api/assistant` 可携带 planContext、currentPlan 和 lockedPlanSteps。currentPlan 只含同一上下文、id 和 version，不传回客户端价格、正文、URL 或审核状态。

`POST /api/makeup-plans/:id/adjust` 采用同源、已有请求体上限、限流及 Zod 严格解析。以下示例中的标识须取自真实创建结果。

```json
{
  "reference": {"id":"plan-example","version":1,"sessionId":"session-example","subject":"self","taskId":"workbench"},
  "type":"color","targetStep":"lips","value":"低饱和日常豆沙方向，先少量试色","lockedSteps":["base","eyes-brows"]
}
```

|动作|目标和约束|
|---|---|
|replace、cheaper|targetStep 和可选 productId。多项替换由 replacements 提交步骤到商品 ID 映射。仅同组当前合格商品，便宜替换必须降价|
|color、finish|受控颜色方向或底妆目标值，不修改商品事实|
|skip、restore|跳过或恢复指定步骤，重新检查商品、步骤和预算|
|actions|在 eyes-brows 内增加拒绝操作，不删除整个复合步骤|
|budget、time|value 分别为整套元金额或分钟数。保留锁定内容，不能满足时返回冲突|

成功返回 `status=adjusted`、新 plan、changes、preservedSteps 和 unmet。新 ID 通过 parentPlanId 关联旧 ID，version 增一。budgetSummary 写入分币合计、上限、缺口和历史日期。候选依据、知识来源、主备选和金额在服务端重建。`unchanged` 和 `conflict` 返回原方案及未满足原因。重复使用旧版本得到 HTTP 409 `PLAN_VERSION_CONFLICT`，无可用会话得到 HTTP 409 `PLAN_UNAVAILABLE`，非法结构得到 HTTP 400。前端成功后才替换当前方案。

## 失效和回退

Fastify 实例使用单进程 Map，最多 128 个条目，含旧版本失效标记，30 分钟有效，后续写入清理过期记录并按插入顺序淘汰。重启、换进程、过期、标签页关闭或刷新后可能需要重新生成。只在当前会话传递方案条件和摘要，不保存原始照片，不引入账号、跨设备同步和永久档案。停止显示不等于立即清除服务端缓存，过期条目在下一次写入时清理。取消后若服务器已完成更新，旧引用可能发生版本冲突，须重新生成。客户端发送的随机标识属于匿名会话引用，不能代替正式账号鉴权。

本地调整不调用模型。若原引用的商品价格或价格日期已变，返回冲突。新手法调用阶段七 planClaims 和 checkAnswer 检查文本、拒绝操作与来源映射，校验要求修复时不写入缓存。跳过的步骤不保留原操作、商品、提醒或步骤引用。仍须通过商品资格、知识有效性、引用、步骤和整套预算校验。schema、商品候选或预算失败不得提交半成品。界面用请求序号和 AbortController 拦截过期创建或调整，聊天保留阶段六的会话、尝试和 revision 检查，并在发送时记录工作台请求序号。较新的工作台请求、锁定操作、重启或主体切换会使旧聊天方案失效。自然语言仅覆盖有限动作表达，复杂组合优先用明确控件。现有数据不支持库存、实际优惠或实时结算。
