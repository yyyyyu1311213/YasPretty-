// Compare saved observations without changing samples or scoring mock prose as accuracy.
// node tests/baseline/compare-xiaoy-phases.mjs before.json after.json output.md
import fs from 'node:fs'
import path from 'node:path'
const [beforePath, afterPath, outputPath] = process.argv.slice(2)
if (!beforePath || !afterPath || !outputPath) throw new Error('Pass before.json after.json output.md')
const before = JSON.parse(fs.readFileSync(beforePath, 'utf8'))
const after = JSON.parse(fs.readFileSync(afterPath, 'utf8'))
const rows = before.records.filter(r => /^B\d\d$/.test(r.id)).sort((a,b) => a.id.localeCompare(b.id))
const notes = {
  B01: '连续妆效、场景、排除品牌保持推荐路由，条件进入工具；无候选明确未完成。',
  B02: '预算不足不造商品，coverage 从 answered 改为 unavailable；不是体验退化。',
  B03: '二次排除真正生效，继续改预算不找回两个已排除品牌。',
  B04: '直接第二款保持定位 b；合成比较结构无效仍诚实部分降级。',
  B05: '插问概念后第二个定位 b；概念不变成偏好。',
  B06: '插问后第二款也定位 b，不再无谓澄清；未知对象仍须澄清。',
  B07: '直接教程续接保持 base → brow。',
  B08: '概念插问后继续恢复 brow，不重启教程。',
  B09: '明确切换隔离旧任务；明确回到原任务恢复 brow。',
  B10: '朋友干皮用于选品，自己的油皮/500画像保持。',
  B11: '跨轮朋友预算/妆效用于当前任务，自己的画像保持；首次缺肤质先问一项。',
  B12: '用户确认恢复最多五轮；仍未知后跳过，安全问题优先。',
  B13: '明确跳过立即继续，不套用历史肤质。',
  B14: '观察后明确纠正干皮，预算500保持；无候选不标成功。',
  B15: '方向、目标、用时和 daily 进度保持。',
  B16: '肤质自述后仍正确推荐；首句通用模拟文本的伪引用被拦截。',
  B17: '标准卡粉资料保持。', B18: '首次及问候后均命中已有卡粉资料，不先弹路线问卷。',
  B19: '描述式底妆结块命中已有资料；不据此诊断成因。', B20: '近义表达直接命中卡粉资料。',
  B21: '排除眉毛后只用粉底资料，不把讨论排除写成品牌。',
  B22: '原模拟文本含未取得的[1]，现在拒绝；真实模型遵守能力未测。合规省略/违规变体另有定向测试。',
  B23: '三子问题均有受控资料，三次组织调用保持。',
  B24: '同组六项从2项回答改善为4项回答，其余明确预算不足；单轮最多4次模型。',
  B25: '首次不再被问卷截获；每轮最多4次模型。原模拟文本伪引用被拒绝，不算真实质量退化。',
  B26: '保持一次通用调用；原模拟文本伪引用被拒绝。合规自然回答由普通页面40项另验。',
  B27: '无匹配入口一致，无伪造知识来源；原模拟文本伪引用被拒绝。',
  B28: '无配置明确503，零模型调用。', B29: '模拟超时明确失败，不把注入耗时当真实网络。',
  B30: '模拟搜索失败不编造实时信息；普通Error测试仍返回安全错误。', B31: '组织失败保留本轮实际取得的合成来源摘录，partial保持。',
  B32: '离线基础推荐保留，无HTTP；新增F组另验朋友主体与条件续接。',
  B33: '引导失败、刷新、重试继续同一步；原请求不越步。',
  B34: '重复发送/旧按钮保护保持；忙时允许重置，旧成功/失败/finally屏障由新增Hook及浏览器验证。',
  B35: '刷新续接保持；仍只保存末20条聊天，不是永久无限历史。',
  B36: '有效旧键迁移和坏JSON回退保持。', B37: '原丢失的coverage、knowledgeEvidence、dialogueDecision、intent/answerMode随消息保存。',
  B38: '中文长历史在客户端字节预算内裁剪，保留网关64KiB限制；不再413。',
  B39: '未来版本原字节不被挂载写回覆盖；旧读取器兼容另有真实归档夹具测试。',
  B40: '六子问题上限与deferred保持；原伪引用拒绝，不能将非空文本标全成功。',
}
const cell = value => String(value ?? '—').replaceAll('|','\\|').replace(/\r?\n/g,'<br>')
const json = value => '`' + cell(JSON.stringify(value ?? null)) + '`'
const summary = t => {
  const r = t.requests.at(-1), b = r?.body || {}, m = t.savedMessage
  return { http:r?.status ?? 'offline', intent:b.intent, coverage:b.coverage?.map(c => c.status), products:m.productIds,
    knowledge:b.knowledgeEvidence?.map(e => e.id), step:m.beginnerContext?.lastStep ?? m.question?.step,
    conditions:b.taskState?.conditions, profile:t.profileAfter }
}
const totals = records => records.reduce((a,r) => ({ samples:a.samples+1, turns:a.turns+r.turns.length,
  http:a.http+r.totals.requests, chat:a.chat+r.totals.chat, search:a.search+r.totals.search,
  providerMs:a.providerMs+r.totals.providerElapsedMs, recordedTurnMs:a.recordedTurnMs+r.turns.reduce((n,t)=>n+t.elapsedMs,0) }),
  {samples:0,turns:0,http:0,chat:0,search:0,providerMs:0,recordedTurnMs:0})
let md = '# 小Y第五阶段：同环境40组原始样本对照\n\n'
md += '北京时间2026-11-29，YAS-2026-0073。第一阶段源码/测试提交 `248b525aabdee558445ad59a2073c84d5ff498b0`（业务基线 `cdb8ace1bf0b98079cf254531ab620966244ef2f`）；第五阶段修改前基线 `7a2a6690c2d2e5fa1c2f9ecfc0e273e252e7b4b4`，本次结果来自未提交工作区。\n\n'
md += `输入证据：\`${beforePath}\`（${before.recordedAt}）与 \`${afterPath}\`（${after.recordedAt}）。两者都在同一Windows、Node24.18.0/npm11.16.0/Vitest5.0.5、现有依赖下运行，旧代码由git archive提取至隔离临时目录，未切换工作区。\n\n`
md += 'Hook生命周期容器 → 实际适配器 → Fastify inject → 实际路由/工具/检查 → 消息与隔离存储 → 下一轮。provider与a/b/c商品为明确测试夹具：a合成甲星光气垫，b合成乙月光粉底液，c合成甲晨光粉底液，不是站内商品。浏览器真实111款目录验证另见最终报告。原输入不变，B33–39是生命周期探针。以下每一行是观测，不是40/40智能准确率。\n\n'
md += '原普通mock文本刻意包含未取得来源的[1]；第四阶段之后会拒绝它，相关unavailable不得隐藏，也不得解释为真实模型质量下降。合规自然回答由独立集成/浏览器验证。\n\n'
md += `总量（前→后）：${json(totals(rows))} → ${json(totals(after.records.filter(r => /^B\d\d$/.test(r.id))))}。providerMs只计模拟方法（含人为hold）；recordedTurnMs是已记录Hook/inject轮次之和，不包含probes额外生命周期操作，不是网络延迟或完整UI时延。\n\n`
for (const old of rows) {
  const current = after.records.find(r => r.id === old.id)
  if (!current) throw new Error(`Missing ${old.id}`)
  if (JSON.stringify(old.turns.map(t=>[t.input,t.selectedValue])) !== JSON.stringify(current.turns.map(t=>[t.input,t.selectedValue]))) throw new Error(`Changed inputs ${old.id}`)
  md += `## ${old.id} ${old.title}\n\n${notes[old.id]}\n\n初始合成条件：${json(old.initialContext)}。\n\n`
  md += `调用（HTTP/chat/search）与模拟provider毫秒：${json(old.totals)} → ${json(current.totals)}。\n\n`
  if(old.turns.length) {
    md += '| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |\n|---|---|---|---|\n'
    old.turns.forEach((t,i)=>{const n=current.turns[i];md+=`| ${i+1}. ${cell(t.input)} | ${json(summary(t))} | ${json(summary(n))} | ${t.elapsedMs} → ${n.elapsedMs} |\n`})
  }
  if (Object.keys(old.probes).length) {
    const select = (r) => {
      const p=r.probes
      if(r.id==='B33')return {afterRetry:p.afterRetry.at(-1)?.question,retryQuery:p.retryRequests[0]?.payload.query}
      if(r.id==='B35')return {inMemoryCount:p.inMemoryCount,savedCount:p.savedCount,reloadedCount:p.reloadedCount}
      if(r.id==='B38')return {payloadBytes:p.payloadBytes,sentCount:p.sentCount,status:p.requests[0]?.status}
      return p
    }
    md += `\n探针前：${json(select(old))}\n\n探针后：${json(select(current))}\n`
  }
  md+='\n'
}
md+='判断标准、问题分类、自动结果、外部验证限制及人工清单见 [最终交付报告](xiaoy-agent-final-phase-5.md)。原第一阶段报告/失败、第三阶段H06、第四阶段限制均保留；本表追加当前事实。\n'
fs.mkdirSync(path.dirname(outputPath),{recursive:true});fs.writeFileSync(outputPath,md)
console.log(JSON.stringify({samples:rows.length,before:totals(rows),after:totals(after.records.filter(r=>/^B\d\d$/.test(r.id))),outputPath}))
