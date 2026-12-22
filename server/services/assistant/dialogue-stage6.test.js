import { describe, it, expect, vi } from 'vitest'
import { products } from '../../../src/data/products.js'
import { eligible } from '../../../src/data/product-policy.js'
import { prepareTaskContext } from '../../../src/features/assistant/task-context.js'
import { dialogueAct, resolveSubject, taskQueryForSubject } from '../../../src/features/assistant/dialogue-policy.js'
import { conditionChanges, applyChanges } from '../../../src/features/assistant/condition-policy.js'
import { normalizeTaskState, transitionTaskState } from '../../../src/features/assistant/task-state.js'
import { extractProfile } from '../../../src/features/assistant/profileUtils.js'
import schemas from '../../schemas.cjs'
import service from '../assistant-service.cjs'

const ids = products.filter(p=>eligible(p)).map(p=>p.id)
const visualAnalysis = {schemaVersion:'visual-analysis.v1',ruleVersion:'synthetic',source:'browser-local-face-analysis',
  features:{brow:{code:'straight',label:'平直眉',ruleVersion:'synthetic',source:'geometry'}}}
function session(configured=false) {
  const calls = vi.fn(async()=>{throw Error('synthetic')})
  const events = [], traces = []
  const api = service.createAssistantService({ products, zhipuProvider:{configured,chat:calls,search:calls},
    weatherProvider:{configured:true,forecast:calls},traceSink:e=>events.push(e),dialogueSink:e=>traces.push(e) })
  let taskState
  const ask = async (query, extra={}, options={}) => {
    const response = await api.answer(schemas.assistantRequestSchema.parse({query,taskState,...extra}),options)
    expect(response.taskState.revision).toBe((taskState?.revision || 0)+1)
    taskState=response.taskState
    return response
  }
  return {ask,calls,events,traces}
}

describe('R.111-6 受控对话',()=>{
  it.each(['帮我查一下股票和基金净值','请联网查今天的股票价格','请写 Python 脚本','查本周足球比分','帮我分析房价'])('pending does not override %s',async text=>{
    const {ask,calls,events}=session(true)
    await ask('我想买粉底液')
    events.length=0
    expect((await ask(text)).intent).toBe('off_topic')
    expect(events.filter(e=>e.operation==='tool')).toHaveLength(0)
    expect(calls).not.toHaveBeenCalled()
  })
  it.each([false,true])('vetoes external calls and traces only synthetic queries configured=%s',async configured=>{
    const {ask,calls,events,traces}=session(configured)
    const r=await ask('不要查天气，教我化妆刷怎么洗')
    expect(r.intent).toBe('beauty_knowledge')
    expect(traces[0].rag.join()).toContain('化妆刷')
    expect(r.answer).toMatch(/刷/)
    await ask('不要联网，教我画眉毛')
    await ask('再详细一点')
    await ask('上海明天天气如何')
    await ask('给我妹妹推荐气垫')
    await ask('她是油皮，预算300')
    expect(calls).not.toHaveBeenCalled()
    expect(JSON.stringify(events)).not.toMatch(/化妆刷|妹妹|油皮|300元|Authorization/)
    expect(events.some(e=>e.operation==='denied' && e.tool==='weather')).toBe(true)
  })
  it('does not treat a description of heat as a lookup',async()=>{
    const {ask,calls}=session()
    await ask('上海今天很热，怎么定妆')
    expect(calls).not.toHaveBeenCalled()
  })
  it('keeps explicitly shared money and isolates consecutive personal clauses',async()=>{
    const {ask,traces}=session()
    const personal='我是干皮，预算700，我朋友是油皮，推荐粉底液'
    expect(taskQueryForSubject(personal,'other')).not.toMatch(/干皮|700/)
    const result=await ask(personal,{profile:{budget:700,skin:'干皮'},visualAnalysis})
    expect(result.taskState.conditions.skin).toBe('油皮')
    expect(result.taskState.conditions.budget).toBeUndefined()
    expect(traces[0].visualUsed).toBe(false)
    expect(traces[0].normalized).not.toMatch(/干皮|700/)
    expect(conditionChanges('我和朋友都是油皮，预算都是200').changes).toMatchObject({skin:'油皮',budget:200})
    expect(conditionChanges('给朋友推荐，但是预算还是刚刚的300元').changes.budget).toBe(300)
    expect(resolveSubject('刚才给我妈妈选的，现在给我妹妹选',result.taskState)).toMatchObject({changed:true,role:'妹妹'})
  })
  it('rejects cross-role snapshots and profile metadata',async()=>{
    const {ask}=session()
    const {taskState}=await ask('给妈妈推荐气垫')
    const forged={...taskState,conditions:{skin:'油皮'},conditionMeta:{skin:{source:'profile'}},
      suspended:{...taskState,dialogue:{...taskState.dialogue,role:'妹妹'}}}
    expect(normalizeTaskState(forged,ids)).toMatchObject({conditions:{},suspended:null})
    expect(normalizeTaskState(forged,ids).conditions.skin).toBeUndefined()
    expect(prepareTaskContext(forged,'回到刚才的推荐').taskState.taskId).toBe(taskState.taskId)
    expect((await ask('还没决定给谁')).taskState.subject).toBe('unknown')
  })
  it('enforces visual corrections through follow-ups and boundaries',async()=>{
    const {ask,traces}=session()
    for(const q of ['眉毛怎么画','其实我更想要自然眉','再详细一点','不要参考照片了','现在给朋友讲一下怎么画眉毛','还是给我自己推荐吧']) await ask(q,{visualAnalysis})
    expect(traces.map(t=>t.visualUsed)).toEqual([true,false,false,false,false,false])
    expect(traces.slice(1).flatMap(t=>t.rag).join()).not.toContain('参考眉形')
  })
  it('uses the presented order after narrowing the focus, never old cards after completion',async()=>{
    const {ask}=session()
    const first=await ask('我是油皮，推荐粉底液，预算600')
    const order=first.taskState.dialogue.displayed
    expect(order.length).toBeGreaterThanOrEqual(2)
    expect((await ask('第二款规格是什么')).taskState.focusProducts).toEqual([order[1]])
    expect((await ask('对比前两款')).taskState.focusProducts).toEqual(order.slice(0,2))
    await ask('结束任务')
    const missing=await ask('第二款怎么样',{messages:[{role:'assistant',content:'旧商品',productIds:order}]})
    expect(missing.taskState.focusProducts).toEqual([])
    expect(missing.answerMode).toBe('clarification')
  })
  it('distinguishes declined finishes, item caps, zero and removed caps',async()=>{
    const c={}
    const change=t=>applyChanges(c,conditionChanges(t,c))
    expect(change('整套预算500，粉底不要超过200')).toMatchObject({totalBudget:500,itemBudget:200})
    expect(change('预算0元以内')).toMatchObject({budget:0,zeroBudget:true})
    change('预算不限了')
    for(const key of ['budget','itemBudget','totalBudget','zeroBudget']) expect(c[key]).toBeUndefined()
    change('我不想要哑光')
    expect(change('现在可以接受半哑光').excludedFinishes).toEqual(['哑光'])
    expect(change('我是混油皮，脸颊偏干，T区容易出油')).toMatchObject({skin:'混油皮',cheek:'偏干',tZone:'出油'})
    expect(extractProfile('假设我是干皮，预算100')).toEqual({})
    const {ask}=session()
    await ask('我是油皮，推荐粉底液，预算600')
    const zero=await ask('预算0元以内')
    expect(zero.taskState.focusProducts).toEqual([])
    expect(zero.answer).not.toMatch(/\[\[PRODUCT:/)
  })
  it('does not revive deleted money from suspended task, profile or assistant text',async()=>{
    const {ask}=session()
    await ask('我是油皮，推荐粉底液，预算600')
    await ask('先不聊这个')
    await ask('预算不限了')
    const result=await ask('继续刚才的推荐',{profile:{budget:600},messages:[{role:'assistant',content:'假设预算500元，干皮。'}]})
    expect(result.taskState.conditions.budget).toBeUndefined()
    expect(result.taskState.conditions.skin).toBe('油皮')
  })
  it('rejects stale or invalid product ids and does not guess from assistant prose',async()=>{
    const {ask}=session()
    const state=(await ask('眉毛怎么画')).taskState
    const legacy={...state,focusProducts:['invalid'],dialogue:undefined,continuation:undefined}
    expect(normalizeTaskState(legacy,ids).focusProducts).toEqual([])
    expect(normalizeTaskState({...legacy,schemaVersion:17},ids)).toBeNull()
    expect(schemas.assistantRequestSchema.safeParse({query:'你好',taskState:{...legacy,status:'not_valid'}}).success).toBe(false)
    const r=await ask('第二款的规格是什么',{taskState:legacy,messages:[{role:'assistant',content:'假设你是干皮，预算700',productIds:ids.slice(0,3)}]})
    expect(r.taskState.focusProducts).toEqual([])
    expect(r.taskState.conditions.skin).toBeUndefined()
    expect(r.taskState.conditions.budget).toBeUndefined()
  })
  it('preserves only one snapshot over repeated pauses',()=>{
    let task
    for(let n=1;n<=100;n++){
      task=transitionTaskState(task,{query:n%2?'眼线怎么画':'先不聊这个',response:{intent:n%2?'beauty_knowledge':'clarification'},validProductIds:ids})
      expect(task.revision).toBe(n)
      expect(task.suspended?.suspended).toBeUndefined()
      expect(JSON.stringify(task).length).toBeLessThan(3000)
    }
  })
  it('clears cancelled pending questions and distinguishes an option from a product',async()=>{
    const {ask}=session()
    const pending=await ask('我想买气垫')
    expect(dialogueAct('第二个',pending.taskState)).toBe('provide_slot')
    const stopped=await ask('取消')
    expect(stopped.taskState.pending).toBeNull()
    expect(stopped.taskState.continuation).toBeNull()
    expect((await ask('眼线怎么画')).intent).toBe('beauty_knowledge')
  })
  it('keeps plan targeting truthful and commits a compound turn once',async()=>{
    const {ask}=session()
    const mixed=await ask('教我怎么遮黑眼圈，再推荐一款100以内的遮瑕')
    expect(mixed.coverage.map(c=>c.intent)).toEqual(['beauty_knowledge','catalog_recommendation'])
    const plan=await ask('给我设计通勤妆')
    expect(plan.taskState.dialogue.planSteps.length).toBeGreaterThan(1)
    const edit=await ask('第二个步骤不想用了')
    expect(edit.intent).toBe('plan_adjustment')
    expect(edit.answer).toContain(plan.taskState.dialogue.planSteps[1])
    expect(edit.answer).toContain('未更改')
  })
  it('keeps a shade adjustment local to the selected step', async () => {
    const {ask}=session()
    await ask('给我设计自然通勤妆')
    await ask('把眼影步骤去掉')
    const lip=await ask('唇色换成更日常一点')
    expect(lip.taskState.conditions).toMatchObject({scene:'通勤',targetStep:'唇色'})
    expect(lip.taskState.conditions.category).not.toBe('眼影')
    expect((await ask('其他地方保持不变')).taskState.conditions.scene).toBe('通勤')
  })
  it('continues eye shadow after color selection before moving to the full look',async()=>{
    const {ask,traces}=session()
    await ask('眼影怎么晕染？')
    await ask('应该先用什么颜色？')
    const next=await ask('然后呢？')
    expect(next.intent).toBe('beauty_knowledge')
    expect(traces.at(-1).rag.join()).toContain('眼影')
    expect(next.coverage[0].knowledgeIds).not.toContain('makeup-step-progression')
    expect((await ask('眼妆完成后下一步是什么？')).coverage[0].knowledgeIds).toContain('makeup-step-progression')
  })
  it('closes answered skin intake even when the catalog has no eligible item',async()=>{
    const {ask}=session()
    await ask('给朋友推荐粉底液')
    const empty=await ask('她是油皮，预算200')
    expect(empty.taskState).toMatchObject({status:'active',pending:null,continuation:null,conditions:{skin:'油皮',budget:200}})
    expect(empty.taskState.progress.flow).not.toBe('guided-intake')
    const retry=await ask('预算改成600')
    expect(retry.taskState.conditions.skin).toBe('油皮')
    expect(retry.taskState.pending).toBeNull()
  })
  it('never consumes a revision on timeouts and cancellation',async()=>{
    const {ask}=session()
    await ask('眼线怎么画')
    await expect(ask('再详细一点',{}, {signal:AbortSignal.abort()})).rejects.toMatchObject({code:'EXECUTION_CANCELLED'})
    await expect(ask('再详细一点',{}, {timeoutMs:0})).rejects.toMatchObject({code:'EXECUTION_TIMEOUT'})
    expect((await ask('再详细一点')).taskState.revision).toBe(2)
  })
})
