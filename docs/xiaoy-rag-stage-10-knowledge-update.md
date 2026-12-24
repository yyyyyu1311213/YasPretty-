# R.111 阶段 10 受控知识更新 CLI

2026-12-24 北京时间，负责人确认 R.111 阶段 10（S10-01～18）**done / 人工验收通过**，并授权将验收范围上传 GitHub。实现提交 `8c3505942ffbffb14970b59e35c6871ba74f11c7`，回退基线 `f06e4b729fa7539e5c980ba29f3ede68e23bac7f`。阶段 11 为唯一专项 `current / 待开发授权`，尚未实施。本次不创建 ARCH 阶段或标签，不发布真实知识。

### 验收前交付记录（按当时状态保留）

2026-12-24 北京时间，current / 待人工验收，S10-16、17。基线 f06e4b7。[链路](xiaoy-rag-stage-10-external-research.md) · [验证及回退](xiaoy-rag-stage-10-validation.md)

## 存储和责任

默认维护目录为被 Git 忽略的 .runtime/knowledge。候选文件 candidate-ID.json 与运行指针 active.json 分开。只运行搜索或 status 不创建发布目录。本轮实际演练仅在 .qa/knowledge-* 和 .qa/r111-10 下进行，默认生产目录没有创建。

候选是 strict schema，包含 candidateId、documentId、标题、关键词、条件、安全与限制、statement、excerpt、locator、source、risks。来源保留精确 URL、身份状态、发布方、获取方式与时间、发布日期、版本、有效期和许可。只接受最小必要摘录，字段最多 400 字，输入 JSON 最大 16 KiB。没有用户问题、照片、画像、记忆或反馈字段。有限敏感词检查只能作为辅助，维护者必须确保材料不含私人信息或无权复制的全文。

该工具当前支持新增经审核教程及其后续版本。基础 catalog 的文档和来源受保护，不能经候选覆盖。商品页与商品事实拒绝进入本流程，仍须走商品独立审核。没有定时任务、自动导入搜索答案、公开写 API 或后台。

## 状态和准确版本

pending → in_review → approved / rejected。发布后按 release 记录 published、superseded、expired 或 withdrawn。候选原文件保留审核轨迹，status 由命令与版本历史组合显示。rejected 的原因保留，重新 import 生成新的待审版本及历史输入。

- validate 检查形状并计算准确 hash 和 diff。diff 关联 documentId、chunkId、claimId、sourceVersion、旧文档/来源与基底摘要。
- in_review 记录审核人及理由。approved 还要求 --human，审核人不能用 model、bot、GLM、GPT 等模型标识。
- 批准绑定候选内容 hash 与完整 diff。内容、来源版本、支持关系或基底变化必须重审。
- 完整一句 statement 必须被 excerpt 逐句精确支持。许可与身份须由人工确认，未解决风险不能批准。
- publish 重新校验候选、批准绑定、来源有效期、保护范围和现有知识的完整构建。复用原 normalize、split、integrity 和 lexical，成功后才切换指针。
- 发布物包含审核输入、hash、diff 和批准记录。读取时检查形状、内容哈希、批准绑定及重建结果，防止误编辑或仅重算 release ID 就绕过审核。
- --human 是维护者的明确声明，文件 hash 负责内容一致性。这里没有账号鉴权或防管理员伪造的签名审计。拥有文件系统写权限的维护者仍承担真实审核与许可责任。

写操作默认 dry-run。--execute 才落盘。单进程/同目录 writer.lock 排斥并发写者。通过同目录临时文件、fsync 和 rename 切换 active.json，写失败保留旧指针。状态文件最大 8 MiB，达到上限停止写入并保留原版，需要维护者另行规划归档。没有跨机器事务或经过断电认证的数据库保证。异常退出可能留下锁或临时文件，须先确认无写进程，保留证据后人工处理。

## 可重复的隔离 CLI 演练

下例只创建合成资料。任何真实来源批准、发布、撤回或回退都需要对应授权。本次人工验收前不执行真实知识发布。

```powershell
$env:NODE_OPTIONS='--require ./scripts/xiaoy-rag-isolate.cjs'
$sandbox='stage10-'+(Get-Date -Format 'yyyyMMdd-HHmmssfff')
$inputPath='.qa/stage10-candidate-'+$sandbox+'.json'
New-Item -ItemType Directory -Force .qa | Out-Null
node --input-type=module -e "import {fixture} from './scripts/xiaoy-rag-update-fixture.mjs';import fs from 'node:fs';const c=structuredClone(fixture);c.source.retrievedAt=new Date(Date.now()-1000).toISOString();c.source.validUntil=new Date(Date.now()+86400000).toISOString();fs.writeFileSync(process.argv[1],JSON.stringify(c));" $inputPath
node scripts/knowledge-update.mjs validate --sandbox $sandbox --input $inputPath
node scripts/knowledge-update.mjs import --sandbox $sandbox --input $inputPath
node scripts/knowledge-update.mjs status --sandbox $sandbox
$result=node scripts/knowledge-update.mjs import --sandbox $sandbox --input $inputPath --execute | ConvertFrom-Json
$hash=$result.result.hash
node scripts/knowledge-update.mjs diff --sandbox $sandbox --id synthetic-pad
node scripts/knowledge-update.mjs in_review --sandbox $sandbox --id synthetic-pad --hash $hash --reviewer 合成审核夹具 --reason 隔离演练 --execute
node scripts/knowledge-update.mjs approved --sandbox $sandbox --id synthetic-pad --hash $hash --reviewer 合成审核夹具 --reason 隔离演练 --human --execute
node scripts/knowledge-update.mjs publish --sandbox $sandbox --id synthetic-pad --hash $hash --reason 隔离演练
$release=node scripts/knowledge-update.mjs publish --sandbox $sandbox --id synthetic-pad --hash $hash --reason 隔离演练 --execute | ConvertFrom-Json
node scripts/knowledge-update.mjs withdrawn --sandbox $sandbox --url https://example.test/clean --reason 隔离撤回 --execute
node scripts/knowledge-update.mjs rollback --sandbox $sandbox --release $release.result.active --reason 隔离回退 --execute
node scripts/knowledge-update.mjs status --sandbox $sandbox
```

首个 dry-run import 后 status 应无 release。批准前 publish 必须失败。dry-run publish 后 active 不变。隔离发布后才能检索到合成文档。撤回后回退同一 release，永久 block 仍保留。Vitest 的真实 CLI 用例实际执行以上入口，并检查返回值和文件。

## 复查、失效与回退

recheck 接收 --observation 指定的人工复查 JSON。本阶段采用手动取得和导入观察结果，工具本身不抓取 URL，也不自动联网检查。

| outcome | 输出与处理 |
| --- | --- |
| reachable | 仅记录地址可访问，不推断支持关系 |
| unchanged | 必须提供与当前摘录完全相同的 excerpt，否则报告 changed |
| changed | 保存 before、当前摘录、旧版本与 needsReview，等待重新审核 |
| moved | 需要 destination，保留迁移差异，不自动改地址 |
| restricted | 记录访问受限及 needsReview，不绕过登录或限制 |
| network_failure | 必须有未来 retryAt，保留暂时失败，不当作撤回 |
| expired / withdrawn | 明确观察结果及原因，执行时加入永久 block 并重建 |

changed、moved、restricted、network_failure 的 restrictCurrent 字段是复核提示，不会自动改变原知识正文或审核状态。原证据在有效期内仍可能可用。维护者确认不再适用时须明确执行 expired/withdrawn。本轮没有实现自动页面语义核查，这一限制必须在上线评审中保留。

withdrawn/expired 和 rollback 需 reason。撤回清单与 release 分开保留，回退旧版本也会应用该清单。到期在下一次知识读取时使来源和支持关系失效。取消、写失败或完整性失败不发布半成品。已有回答或浏览器显示不会被远程物理删除，后续请求和方案调整会重验。

完整生命周期夹具在 scripts/xiaoy-rag-update-fixture.mjs，包含拒绝、失效批准、来源版本、写失败、热更新、复查、过期、撤回及回退不复活。生产文件损坏测试验证知识索引失败降级。没有发布真实候选，也没有将合成“人工审核人”写成真实审核回执。
