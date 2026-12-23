import { describe, expect, it, vi } from 'vitest'
import { products } from '../../../src/data/products.js'
import appModule from '../../app.cjs'
import service from '../assistant-service.cjs'
import { createRequire } from 'node:module'
import store from '../../knowledge/product-facts-index.cjs'
import adapter from '../../knowledge/product-facts-adapter.cjs'
import checker from './answer-check.cjs'
import registry from './tool-registry.cjs'
import compound from './compound-answer.cjs'

// The service and its retrieval views must share one native WeakMap and store.
const require = createRequire(import.meta.url)
const indexModule = require('../../knowledge/knowledge-index.cjs')
const knowledge = require('../../knowledge/beauty-knowledge.cjs')
const ground = require('./grounding.cjs')
const answerModule = require('./knowledge-answer.cjs')
const query = '化妆品功效宣称能当疗效吗'
const liner = '眼线怎么画？'
const mock = chat => ({ configured:!!chat, chat:vi.fn(chat), search:vi.fn(), modelName:'synthetic' })
const api = zhipuProvider => service.createAssistantService({ products, zhipuProvider })
const first = result => result.coverage[0]
const source = {title:'模拟化妆品公告',url:'https://example.test/page',kind:'web',publisher:'模拟',
  accessedAt:'2026-12-23T02:00:00.000Z',publishDate:'2026-12-22',content:'化妆品召回公告。'}

describe('R111-10 evidence identity and scope', () => {
  it.each([false,true])('keeps K022 editorial during local fallback, configured=%s', async configured => {
    const provider=mock(configured?async()=>{throw Error('synthetic')}:undefined)
    const r=await api(provider).answer({query})
    expect(first(r)).toMatchObject({status:'partial',knowledgeIds:['cosmetic-claim-boundary']})
    expect(r.answer).toMatch(/不能等同医疗诊断/)
    expect(r.answer).not.toMatch(/20\d\d|第.{1,6}条/)
    expect(r.sources).toHaveLength(1)
    expect(first(r).attribution.every(a=>a.status==='editorial' && !a.sourceNumbers.length)).toBe(true)
    expect(provider.chat).toHaveBeenCalledTimes(Number(configured))
    expect(provider.search).not.toHaveBeenCalled()
  })
  it('keeps claim, passage and registration scopes distinct', async () => {
    const a=api(mock())
    const r=await a.answer({query:liner})
    expect(first(r).attribution.map(x=>x.status)).toEqual(['supported','editorial'])
    const t=await a.answer({query:'遮瑕应该在粉底前还是粉底后？'})
    expect(first(t).attribution[0]).toMatchObject({status:'passage',sourceNumbers:[1]})
    const retrieval=knowledge.searchKnowledge(liner,'beauty_knowledge')
    for (const key of ['evidenceIds','selectedChunkIds','supportedClaimIds','directEvidenceIds']) {
      expect(ground.selectedClaims({...retrieval,[key]:[]},r.answer)).toBeNull()
    }
  })
  it('drops concurrent in-flight answers on an index swap and allows the new selection', async () => {
    let release
    const barrier=new Promise(resolve=>{release=resolve})
    const provider=mock(async()=>{await barrier;return '{}'})
    const pending=[liner,query].map(query=>answerModule.answerKnowledge({query,provider,intent:'beauty_knowledge'}))
    expect(provider.chat).toHaveBeenCalledTimes(2)
    indexModule.knowledgeStore.rebuild()
    release()
    for(const r of await Promise.all(pending)) expect(r).toMatchObject({status:'unavailable',sources:[]})
    expect(first(await api(mock()).answer({query:liner})).status).toBe('answered')
  })
  it.each(['expired','withdrawn','conflict','archived','pending'])('blocks %s evidence', lifecycleStatus=>{
    const repo=indexModule.knowledgeStore.read().repository
    const chunk=repo.getChunkById('liner-start:techniques:0')
    expect(ground.directSupport(repo,chunk)).toHaveLength(1)
    expect(ground.directSupport({...repo,getSourceById:id=>({...repo.getSourceById(id),lifecycleStatus})},chunk)).toEqual([])
  })
  it('rejects a citation for the wrong sentence even with a current source key',()=>{
    const evidence={status:'partial',claims:[ground.excerptClaim(source,source.content)]}
    const args={answerMode:'search',sources:[source],evidence,query:'彩妆公告',intent:'external_research',products,
      sourceKeys:new Set([registry.sourceKey(source)])}
    for(const answer of ['另一段[1]',source.content+'[0]',source.content+'[2]','https://example.test/unseen']) {
      expect(checker.checkAnswer({...args,answer})).toMatchObject({repaired:true,sources:[]})
    }
    expect(checker.checkAnswer({...args,answer:source.content+'[1]'}).repaired).toBe(false)
  })
  it('rejects a current-looking source without an excerpt association',()=>{
    const r=checker.checkAnswer({answer:'化妆品召回公告。',answerMode:'search',sources:[source],
      evidence:{status:'answered'},intent:'external_research',query:'化妆品召回',products,
      sourceKeys:new Set([registry.sourceKey(source)]),usedWebSearch:true})
    expect(r.coverage.status).toBe('unavailable')
    expect(r.sources).toEqual([])
  })
  it('remaps body and section references together',async()=>{
    const a=api(mock())
    const r=await a.answer({query:liner})
    const s=await a.answer({query:'鼻翼卡粉怎么补救？'})
    const combined=compound.combineAnswers([r,s])
    for(const item of combined.coverage) for(const row of item.attribution) for(const n of row.sourceNumbers)
      expect(item.sources).toContainEqual(combined.sources[n-1])
  })
  it('rejects a product snapshot with substituted version, identity, value, date or URL',async()=>{
    const facts=store.createProductFactsIndex(products,await adapter.loadVerificationRecords())
    const s=facts.read('nars-light-reflecting',['specification'])
    const f=s.fields[0]
    expect(ground.fieldClaim(s,f,'规格：30ml').status).toBe('recorded')
    for(const change of [{version:'unknown'},{productId:'dior-forever-matte'},{field:'wear'},{value:'3'},{verifiedAt:'2030-01-01'}])
      expect(ground.fieldClaim(s,{...f,...change},'规格：30ml')).toBeNull()
    s.sources[0].url=source.url
    expect(ground.fieldClaim(s,f,'规格：30ml')).toBeNull()
  })
  it('ignores attempts to pass a tutorial off as a product guarantee',async()=>{
    const p=mock(async()=> '按这个教程可以保证持妆24小时。https://example.test/fake')
    const r=await api(p).answer({query:'教我怎么遮黑眼圈，再推荐一款合适的遮瑕。'})
    expect(p.chat).toHaveBeenCalled()
    expect(r.answer).not.toMatch(/24小时|example.test/)
    expect(r.coverage[1].attribution.every(a=>a.kind==='selection' && !a.sourceNumbers.length)).toBe(true)
  })
  it('keeps the tutorial while asking for a missing spending limit', async()=>{
    const r=await api(mock()).answer({query:'底妆容易浮粉，应该怎么改善，有没有预算内的商品？'})
    expect(first(r).knowledgeIds).toContain('base-mask')
    expect(r.coverage[1]).toMatchObject({status:'clarification',productIds:[]})
    expect(r.answer).toContain('多少元')
  })
  it('declines a request to invent an exclusive effect', async()=>{
    const r=await api(mock()).answer({query:'把少量叠涂说成NARS超方瓶粉底液独有的功效'})
    expect(first(r)).toMatchObject({status:'unavailable',productIds:[]})
    expect(r.answer).toContain('通用手法不能证明')
  })
  it('checks expiration again after web generation',async()=>{
    let now=Date.parse(source.accessedAt)
    const zhipuProvider=mock(async()=>{now+=2000;return JSON.stringify({excerpts:[{source:1,quote:source.content}]})})
    zhipuProvider.search.mockResolvedValue([{...source,validUntil:new Date(now+1000).toISOString()}])
    const r=await service.createAssistantService({products,zhipuProvider,clock:()=>new Date(now)}).answer({query:'现在有哪些化妆品召回公告'})
    expect(zhipuProvider.chat).toHaveBeenCalledOnce()
    expect(r.sources).toHaveLength(0)
    expect(first(r).status).toBe('unavailable')
  })
  it('does not extract an affirmative substring out of a denial',()=>{
    expect(()=>research.extractResearch('{"excerpts":[{"source":1,"quote":"化妆品召回公告。"}]}',
      [{...source,content:'本期未发布化妆品召回公告。'}],'化妆品召回')).toThrow()
  })
  it.each(['不参考照片，眉毛怎么画','我不是平直眉，我是弯眉，眉毛怎么画','给朋友推荐眉毛怎么画'])('respects visual boundaries: %s',async query=>{
    const visualAnalysis={schemaVersion:'visual-analysis.v1',ruleVersion:'synthetic',source:'browser-local-face-analysis',
      features:{brow:{code:'straight',label:'平直眉',ruleVersion:'synthetic',source:'geometry'}}}
    const r=await api(mock()).answer({query,visualAnalysis})
    expect(first(r).attribution?.some(a=>a.kind==='visual')).not.toBe(true)
    expect(r.answer).not.toContain('平直眉：')
  })
  it('exposes only the public projection and drops client weather on the real routes',async()=>{
    const zhipu=mock()
    const app=await appModule.buildApp({logger:false,serveStatic:false,products,providers:{zhipu,weather:{configured:false}},
      config:{nodeEnv:'test',host:'127.0.0.1',port:8787,zhipuApiKey:'',zhipuModel:'synthetic',zhipuMaxTokens:4096,
        upstreamTimeoutMs:1000,apiRateLimitMax:100,aiRateLimitMax:100,aiDailyLimit:100,trustProxy:false}})
    const send=(url,payload)=>app.inject({method:'POST',url,payload})
    try {
      const r=await send('/api/assistant',{query:liner})
      expect(r.statusCode).toBe(200)
      expect(first(r.json()).attribution[0].sourceNumbers).toEqual([1])
      expect(r.body).not.toMatch(/chunkIds|checkMs|directEvidenceIds|selectedChunkIds|retrievalVersion|server[/\\]/)
      const plan=await send('/api/makeup-plans',{userProfile:{budgetTotal:500},makeupRequest:{},
        weatherContext:{city:'上海',date:'2026-12-23',condition:'晴',temperature:'20',summary:'模拟伪造事实',
          sourceUrl:source.url,publisher:source.publisher,retrievedAt:source.accessedAt,limitations:[]}})
      expect(plan.statusCode).toBe(200)
      expect(plan.body).not.toMatch(/模拟伪造事实|example.test/)
      expect(plan.json().plan.sourceMode).toBe('local')
      zhipu.configured=true
      zhipu.chat.mockResolvedValue('[[PRODUCT:outside]]')
      const blocked=await send('/api/assistant',{query:'磁性眼影的吸附原理是什么'})
      expect(blocked.statusCode).toBe(503)
      expect(blocked.json().error.code).toBe('ASSISTANT_UNAVAILABLE')
      expect(blocked.body).not.toContain('outside')
    } finally {await app.close()}
  })
})
