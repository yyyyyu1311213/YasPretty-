import { describe, it, expect, vi } from 'vitest'
import { buildApp } from './app.cjs'
import { loadConfig } from './config.cjs'
import { createZhipuProvider } from './providers/zhipu-provider.cjs'
import { createMakeupPlanService } from './services/makeup-plan-service.cjs'
import { publicProducts as products } from '../src/data/products.js'

describe('R.111 stage 11 production boundaries',()=>{
  it('cancels a plan on actual HTTP disconnect, without repair or quota refund',async()=>{
    let started,stopped
    const opening=new Promise(resolve=>{started=resolve})
    const aborted=new Promise(resolve=>{stopped=resolve})
    const chat=vi.fn(async(_,{signal})=>new Promise((_,reject)=>{
      signal.addEventListener('abort',()=>{stopped();reject(new Error('cancelled'))},{once:true})
      started()
    }))
    const config=loadConfig({NODE_ENV:'production',AI_DAILY_LIMIT:1,ZHIPU_API_KEY:'',TRUST_PROXY:false})
    const app=await buildApp({config,logger:false,providers:{zhipu:{configured:true,chat},weather:{configured:false}}})
    const controller=new AbortController()
    try {
      const base=await app.listen({host:'127.0.0.1',port:0})
      const opts={method:'POST',headers:{'content-type':'application/json',connection:'close'},body:'{}'}
      const pending=fetch(base+'/api/makeup-plans',{...opts,signal:controller.signal}).catch(e=>e.name)
      await opening
      controller.abort()
      expect(await pending).toBe('AbortError')
      await aborted
      expect((await fetch(base+'/api/makeup-plans',opts)).status).toBe(429)
      expect(chat).toHaveBeenCalledOnce()
    }finally{controller.abort();app.server.closeAllConnections();await app.close()}
  })
  it('does not start a model attempt after the total deadline',async()=>{
    const chat=vi.fn()
    const svc=createMakeupPlanService({products,zhipuProvider:{configured:true,chat}})
    expect((await svc.create({},{deadline:Date.now()-1})).sourceMode).toBe('local')
    expect(chat).not.toHaveBeenCalled()
  })
  it('applies official engine parameter constraints without broadening a domain filter',async()=>{
    const bodies=[]
    const provider=createZhipuProvider({apiKey:'synthetic',timeoutMs:500,fetchImpl:async(url,opts)=>{
      bodies.push(JSON.parse(opts.body))
      return new Response('{"search_result":[]}')
    }})
    for(const searchEngine of ['search_pro_sogou','search_pro','search_pro_quark']){
      await expect(provider.search('化妆品公告',{searchEngine,count:3})).rejects.toMatchObject({code:'SEARCH_EMPTY'})
    }
    expect(bodies.map(b=>b.count)).toEqual([10,3,undefined])
    await expect(provider.search('化妆品公告',{searchEngine:'search_pro_quark',domains:['example.test']})).rejects.toMatchObject({code:'TOOL_INPUT_INVALID'})
    expect(bodies).toHaveLength(3)
  })
  it('does not log raw requests or return upstream errors',async()=>{
    const logs=[]
    const logger={level:'info',stream:{write:line=>logs.push(line)}}
    const config=loadConfig({NODE_ENV:'production',ZHIPU_API_KEY:'',TRUST_PROXY:false})
    const app=await buildApp({config,logger,providers:{zhipu:{configured:true,chat:async()=>{throw Error('SYNTHETIC_UPSTREAM')}},weather:{configured:false}}})
    try{
      const response=await app.inject({method:'POST',url:'/api/makeup-plans',headers:{authorization:'SYNTHETIC_AUTH'},
        payload:{userProfile:{city:'SYNTHETIC_CITY'}}})
      expect(response.json().plan.sourceMode).toBe('local')
      expect(response.payload).not.toContain('SYNTHETIC_UPSTREAM')
      expect(logs.join('')).not.toMatch(/SYNTHETIC_/)
      expect(logs.length).toBeGreaterThan(0)
    }finally{await app.close()}
  })
})
