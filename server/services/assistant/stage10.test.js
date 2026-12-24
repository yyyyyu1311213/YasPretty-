import { describe, it, expect, vi } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { createAssistantService, extractWeatherLocation } from '../assistant-service.cjs'
import { planResearch } from './research-plan.cjs'
import { readJsonLimited } from '../../providers/external-policy.cjs'
import { createZhipuProvider } from '../../providers/zhipu-provider.cjs'
import { createUpdates } from '../../knowledge/updates.cjs'
import { watch, readState } from '../../knowledge/release-state.cjs'
import { createPublishedStore } from '../../knowledge/knowledge-index.cjs'
import { digest } from '../../knowledge/normalize.cjs'
import { exerciseUpdates, fixture } from '../../../scripts/xiaoy-rag-update-fixture.mjs'

const root=resolve('.qa/stage10-unit')
mkdirSync(root,{recursive:true})
const now=new Date('2026-12-24T03:00:00Z')
const recall='现在有哪些化妆品召回公告？'
const harness=()=> {
  const provider={configured:true,search:vi.fn(async()=>[]),chat:vi.fn(async()=>'{"excerpts":[]}')}
  const weather={forecast:vi.fn(async()=>{throw Error('synthetic')})}
  const api=createAssistantService({products:[],zhipuProvider:provider,weatherProvider:weather,clock:()=>now})
  return {provider,weather,api}
}
describe('R.111 stage 10 privacy and external lifecycle',()=>{
  it.each([
    ['我叫王小明，北京今天天气','北京'],
    ['我在上海黄浦区南京路今天的天气',''],
    ['上海明早会不会闷？按查到的天气安排底妆','上海'],
    ['北京今晚降不降温？如果明天早起通勤，十分钟底妆怎么做？','北京'],
    ['巴黎, 法国今天天气','巴黎, 法国'],
  ])('extracts only a city in %s',(q,city)=>expect(extractWeatherLocation(q)).toBe(city))
  it.each(['不要检索，化妆品召回公告','别搜了，化妆品召回公告','不要联网，'+recall,
    '请联网查今天的股票价格','不要查天气，教我化妆刷怎么洗','联网搜索粉底原理'])('blocks forbidden external tools in %s',async query=>{
      const {api,provider,weather}=harness()
      await api.answer({query})
      expect(provider.search).not.toHaveBeenCalled()
      expect(weather.forecast).not.toHaveBeenCalled()
      if (/股票|不要|别搜/.test(query)) expect(provider.chat).not.toHaveBeenCalled()
    })
  it.each(['化妆品抽检不合格通报','现行的化妆品监管法规',recall])('keeps current-fact research in %s',async query=>{
    const {api,provider}=harness()
    await api.answer({query})
    expect(provider.search).toHaveBeenCalledOnce()
    expect(provider.chat).not.toHaveBeenCalled()
  })
  it('never sends private prefixes or arbitrary identifiers to a search planner',()=>{
    const plan=planResearch('我叫王小明，电话13800000000，'+recall,now)
    expect(plan.query).not.toMatch(/王小明|13800000000|我叫/)
    expect(plan.pageRead).toBe(false)
    expect(plan.query.length).toBeLessThanOrEqual(70)
  })
  it.each(['迪奥化妆品召回公告','王小明粉底召回公告'])('clarifies an unmatched specific recall entity in %s',query=>{
    expect(planResearch(query,now).clarification.length).toBeGreaterThan(0)
  })
  it('limits decompressed streaming JSON bytes and cancels oversized streams',async()=>{
    const cancel=vi.fn()
    const stream=new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('x'.repeat(400)))},cancel})
    await expect(readJsonLimited(new Response(stream),100)).rejects.toThrow('RESPONSE_LIMIT')
    expect(cancel).toHaveBeenCalledOnce()
    await expect(readJsonLimited(Response.json({ok:true}))).resolves.toEqual({ok:true})
  })
  it('maps an oversized provider response to a stable error',async()=>{
    const p=createZhipuProvider({apiKey:'synthetic',timeoutMs:100,fetchImpl:async()=>Response.json({search_result:[],padding:'x'.repeat(524289)})})
    await expect(p.search('化妆品召回')).rejects.toMatchObject({code:'PROVIDER_INVALID_RESPONSE'})
  })
  it('covers the isolated candidate lifecycle and preserves every result',async()=>{
    const output=mkdtempSync(join(root,'lifecycle-')), results=[]
    await exerciseUpdates(output,(group,id,pass)=>results.push({group,id,pass:Boolean(pass)}))
    expect(results).toHaveLength(37)
    expect(results.filter(r=>!r.pass)).toEqual([])
  })
  it('rejects a recomputed release hash when the approved content was changed',()=>{
    const dir=mkdtempSync(join(root,'integrity-'))
    const update=createUpdates({dir,clock:()=>+now})
    const hash=update('import',{input:fixture},true).hash
    const args={id:fixture.candidateId,hash,human:true,reviewer:'合成审核夹具',reason:'隔离测试'}
    update('in_review',args,true);update('approved',args,true);update('publish',args,true)
    const state=readState(dir), release=state.releases[0]
    release.items[0].entry.techniques=['未经审核的替换内容。']
    release.id=digest(release.items);state.active=release.id
    writeFileSync(join(dir,'active.json'),JSON.stringify(state))
    expect(()=>readState(dir)).toThrow('INVALID_RELEASE')
    const index=createPublishedStore(watch(dir,()=>+now),()=>+now).read()
    expect(index.manifest.result).toBe('failed')
    expect(index.repository.getDocumentById(fixture.documentId)).toBeUndefined()
  })
  it('runs the actual CLI with dry-run, approval, sandbox publication and withdrawal',()=>{
    const name='cli-unit-'+Date.now()+'-'+Math.random().toString(16).slice(2)
    const input=structuredClone(fixture)
    input.source.retrievedAt=new Date(Date.now()-1000).toISOString()
    input.source.validUntil=new Date(Date.now()+86400000).toISOString()
    const file=join(mkdtempSync(join(root,'input-')),'input.json')
    writeFileSync(file,JSON.stringify(input))
    const cli=(command,...args)=>{
      const r=spawnSync(process.execPath,['scripts/knowledge-update.mjs',command,'--sandbox',name,...args],{encoding:'utf8',windowsHide:true})
      expect(r.status,r.stderr).toBe(0)
      return JSON.parse(r.stdout)
    }
    const imported=cli('import','--input',file)
    expect(imported.dryRun).toBe(true)
    expect(cli('status').result.releases).toEqual([])
    const hash=cli('import','--input',file,'--execute').result.hash
    expect(cli('diff','--id',input.candidateId).result.hash).toBe(hash)
    const args=['--id',input.candidateId,'--hash',hash,'--reason','隔离测试','--reviewer','合成审核夹具']
    cli('in_review',...args,'--execute')
    cli('approved',...args,'--human','--execute')
    cli('publish',...args)
    expect(cli('status').result.active).toBe(null)
    const published=cli('publish',...args,'--execute').result.active
    expect(cli('status').result.active).toBe(published)
    cli('withdrawn','--url',input.source.url,'--reason','隔离撤回','--execute')
    cli('rollback','--release',published,'--reason','隔离回退','--execute')
    const state=readState(resolve('.qa','knowledge-'+name))
    expect(state.blocked[0].url).toBe(input.source.url)
    const current=watch(resolve('.qa','knowledge-'+name))()
    expect(current.allowed(input.source.url+'#different-section')).toBe(false)
  })
})
