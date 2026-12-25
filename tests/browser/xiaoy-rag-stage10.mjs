import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
const require = createRequire(import.meta.url)
require('dotenv').config = () => ({ parsed: {} })
const { buildApp } = require('../../server/app.cjs')
const { loadConfig } = require('../../server/config.cjs')
const { chromium } = await import(process.env.YAS_QA_PLAYWRIGHT_MODULE || 'playwright')
const output = (process.env.YAS_RAG_OUTPUT_DIR || '.qa/xiaoy-rag-stage-10-1798113730707') + '/stage10-browser'
await mkdir(output, { recursive: true })
const calls = []
let revision=0
const blocked=new Set()
const fail = name => async () => { calls.push(name); throw Error('synthetic failure') }
const zhipu = { configured: false, modelName: 'synthetic', chat: fail('model'), search: fail('search') }
const config = loadConfig({ NODE_ENV: 'production', ZHIPU_API_KEY: '', AI_RATE_LIMIT_MAX: 1000, AI_DAILY_LIMIT: 10000 })
const app = await buildApp({ config, logger: false, researchLive:()=>({revision,allowed:url=>!blocked.has(url)}), providers: { zhipu, weather: { configured: true, forecast: async request=>{
      calls.push('weather')
      const date=new Date(Date.now()+(8+24*request.dayOffset)*3600000).toISOString().slice(0,10)
      return {city:request.city,date,timezone:'Asia/Shanghai',condition:'晴',temperature:{min:3,max:11},
        wind:{direction:'北风',speed:4},source:{publisher:'合成天气',url:'https://example.test/weather',retrievedAt:new Date().toISOString()},limitations:[]}
    } } } })
const results = []
let browser
try {
  const base = await app.listen({ host: '127.0.0.1', port: 0 })
  browser = await chromium.launch({ headless: true, executablePath: process.env.YAS_QA_BROWSER_EXECUTABLE || 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
  for (const width of [1440, 360]) {
    calls.length = 0
    zhipu.configured = false
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
    await ctx.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.fulfill({ body: '' }))
    const page = await ctx.newPage()
    const errors = []
    const geometry = async () => page.evaluate(() => {
      const chat = document.querySelector('.xiaoy-messages')
      return document.documentElement.scrollWidth <= innerWidth + 1 && (!chat || chat.scrollWidth <= chat.clientWidth + 1)
    })
    page.on('pageerror', e => errors.push(e.name))
    page.setDefaultTimeout(10000)
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.locator('.brand-opening').waitFor({ state: 'hidden' })
    const button = name => page.getByRole('button', { name, exact: true }).filter({ visible: true }).first()
    if (await button('打开导航').isVisible()) await button('打开导航').click()
    await button('小Y智能选妆').click()
    await page.getByLabel('向小Y描述你的需求').waitFor()
    if (await page.locator('.makeup-panel-toggle').isVisible()) await page.locator('.makeup-panel-toggle').click()
    const input = page.getByLabel('向小Y描述你的需求')
    const answer = page.locator('.xiaoy-message.assistant:not(.loading)').last()
    const reset = () => button('重新开始').click()
    const submit = async q => { await input.fill(q); await input.press('Enter') }
    const check = async (id, pass, data={}) => {
      await answer.scrollIntoViewIfNeeded()
      const visible = await answer.isVisible() && await geometry()
      results.push({width,id,pass:Boolean(pass && visible),visible,...data})
      if (!visible || !pass || ['comparison','retry'].includes(id)) await page.screenshot({path:output+'/'+width+'-'+id+'.png'})
    }
    async function ask(q) {
      const pending = page.waitForResponse(r => r.url()===base+'/api/assistant')
      if (q) await submit(q)
      else await button('重试这次追问').click()
      const response = await pending
      assert.equal(response.status(),200,q || 'retry')
      const r = await response.json()
      await page.waitForFunction(() => !document.querySelector('.xiaoy-message.loading') && !document.querySelector('[aria-label="向小Y描述你的需求"]')?.disabled)
      await answer.waitFor()
      const ids = [...new Set(Array.from(r.answer.matchAll(/\[\[PRODUCT:([^\]]+)\]\]/g), m=>m[1]))].slice(0,3)
      assert.equal(await answer.locator('.xiaoy-product').count(),ids.length,q)
      assert(await geometry(),q)
      return {...r,ids,body:response.request().postDataJSON(),content:await answer.innerText()}
    }
    const planResponse = page.waitForResponse(r => r.url() === base + '/api/makeup-plans')
    await page.getByLabel('整套总预算（元）').fill('500')
    await button('创建我的妆容方案').click()
    const { plan } = await (await planResponse).json()
    const step = page.locator('.plan-step-sources').nth(1)
    await step.locator('summary').click()
    const methods = plan.knowledgeEvidence.filter(item => item.stepIds.includes(plan.steps[1].id))
    const stepText = await step.innerText()
    const urls = await step.locator('a').evaluateAll(nodes => nodes.map(n => n.getAttribute('href')))
    results.push({ width, id: 'plan', pass: plan.sourceMode === 'local' && methods.length > 0 && urls.length > 0
      && methods.every(m => stepText.includes(m.title) && m.sources.every(s => urls.includes(s.url))) && await geometry() })
    await step.locator('summary').click()
    await reset()
    const recall='现在有哪些化妆品召回公告？'
    const at=new Date().toISOString()
    const notice={title:'模拟召回公告',url:'https://example.test/notice',publisher:'模拟机构',
      accessedAt:at,publishDate:at.slice(0,10),content:'化妆品召回公告，产品：模拟粉底，批次 XA，停止销售。'}
    let data=[notice]
    const sent=[]
    zhipu.search=async q=>{calls.push('search');sent.push(q);if (!data)throw Error('simulation');return data}
    zhipu.chat=async m=>{calls.push('model');sent.push(JSON.stringify(m))
      return JSON.stringify({excerpts:[{source:1,quote:notice.content}]})}
    const next=async q=>{await reset();calls.length=0;sent.length=0;return ask(q)}
    const pending=page.waitForResponse(r=>r.url()===base+'/api/assistant')
    await submit(recall)
    const failure=await pending
    await button('重试这次追问').waitFor()
    await check('unconfigured',failure.status()===503 && /实时信息|未配置/.test(await answer.innerText()) && !calls.length)
    zhipu.configured=true
    const info=await next(recall)
    const toggle=answer.locator('div.xiaoy-sources details summary').first()
    await toggle.click()
    const panel=await answer.locator('div.xiaoy-sources').innerText()
    await check('W012',info.content.includes('检索范围') && info.content.includes('未独立核验') && info.content.includes(notice.content)
      && info.coverage[0].status==='partial' && calls.join()==='search,model')
    await check('details',panel.includes(at) && panel.includes(notice.publishDate) && panel.includes('发布方身份未核验') && panel.includes('仅搜索摘要'))
    await page.screenshot({path:output+'/'+width+'-sources.png'})
    await toggle.click()
    await check('close',!(await answer.locator('div.xiaoy-sources blockquote').isVisible()))
    data=[]
    const empty=await next(recall)
    await check('zero',calls.join()==='search' && empty.content.includes('不能据此判断没有召回') && !empty.sources.length)
    data=[notice,{...notice,content:'化妆品召回公告，产品：模拟粉底，批次 XA，无需召回。',url:'https://example.test/opposite'}]
    const conflict=await next(recall)
    await check('conflict',conflict.content.includes('冲突') && conflict.content.includes('无需召回') && conflict.content.includes('停止销售')
      && conflict.sources.length===2 && calls.join()==='search' && conflict.coverage[0].retrievalStatus==='source_conflict')
    data=null
    const failed=await next(recall)
    await check('upstream',failed.content.includes('无法确认') && failed.coverage[0].status==='unavailable' && calls.join()==='search')
    const price=await next('NARS超方瓶粉底液最新价格')
    await check('history',/历史参考价/.test(price.content) && /实时|最新信息/.test(price.content) && !price.usedWebSearch)
    const stock=await next('请联网查今天的股票价格')
    await check('W014',stock.intent==='off_topic' && !calls.length)
    const brush=await next('不要查天气，教我化妆刷怎么洗')
    await check('W015',brush.intent==='beauty_knowledge' && /清洗|清洁/.test(brush.content) && !calls.length)
    const today=await next('上海今天天气怎么样')
    const tomorrow=await ask('明天呢？')
    await check('weather',today.answerMode==='weather' && tomorrow.answerMode==='weather' && tomorrow.content.includes('上海') &&
      today.answer.split('\n')[0]!==tomorrow.answer.split('\n')[0] && calls.join()==='weather,weather')
    await reset()
    const memory=page.locator('.xiaoy-memory')
    await memory.locator('summary').click()
    await memory.getByLabel('记忆项目').selectOption('skin')
    await memory.getByLabel('本人确认的内容').selectOption('油皮')
    await memory.getByRole('button',{name:'确认保存此项30天'}).click()
    const selected=await next('推荐一款粉底液')
    await check('local-memory',selected.ids.length && selected.body.useSiteRules && !calls.length)
    await answer.locator('.xiaoy-product').first().click()
    const dialog=page.getByRole('dialog').last()
    await dialog.waitFor()
    results.push({width,id:'browse',pass:await dialog.isVisible()})
    await page.keyboard.press('Escape')
    data=[notice]
    const external=await next(recall)
    await check('minimal',!external.body.profile.skin && !external.body.visualAnalysis && !external.body.productPreferences &&
      calls.join()==='search,model' && !/油皮|profile|visualAnalysis|反馈|sessionId/.test(sent.join()))
    const agency={...notice,url:'https://www.nmpa.gov.cn/synthetic-'+width,publisher:'国家药品监督管理局'}
    data=[agency]
    const original=await next(recall)
    const cached=await next(recall)
    await check('cache',original.sources.length===1 && cached.sources[0]?.detail.cached &&
      cached.sources[0].accessedAt===agency.accessedAt && calls.join()==='model' && cached.content.includes('原获取时间'),{calls:[...calls],original:original.sources,cached:cached.sources,answer:cached.content})
    blocked.add(agency.url);revision++
    const withdrawn=await next(recall)
    await check('withdraw',!withdrawn.sources.length && calls.join()==='search' && withdrawn.coverage[0].status==='unavailable',{calls:[...calls],sources:withdrawn.sources,answer:withdrawn.content})
    blocked.clear();revision++;data=[notice]
    await reset()
    let release,arrived,done
    const held=new Promise(resolve=>{arrived=resolve})
    const gate=new Promise(resolve=>{release=resolve})
    const settled=new Promise(resolve=>{done=resolve})
    await page.route('**/api/assistant',async route=>{
      const response=await route.fetch()
      arrived()
      await gate
      await route.fulfill({response}).catch(()=>{})
      done()
    },{times:1})
    await submit(recall)
    await held
    await reset()
    await ask('请联网查今天的股票价格')
    release()
    await settled
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    await check('late',!(await page.locator('.xiaoy-messages').innerText()).includes('批次 XA') && !errors.length)
    await ctx.close()
  }
} finally {
  await browser?.close()
  await app.close()
  await writeFile(output+'/results.json',JSON.stringify(results,null,2),{flag:'wx'})
}
const failed=results.filter(r=>!r.pass)
console.log({executed:results.length,passed:results.length-failed.length,failed})
assert(results.length===36 && !failed.length)
