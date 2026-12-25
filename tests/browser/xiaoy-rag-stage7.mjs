import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
const require = createRequire(import.meta.url)
require('dotenv').config = () => ({ parsed: {} })
const { buildApp } = require('../../server/app.cjs')
const { loadConfig } = require('../../server/config.cjs')
const { chromium } = await import(process.env.YAS_QA_PLAYWRIGHT_MODULE || 'playwright')
const output = (process.env.YAS_RAG_OUTPUT_DIR || '.qa/xiaoy-rag-stage-7') + '/stage7-browser'
await mkdir(output, { recursive: true })
const calls = []
const fail = name => async () => { calls.push(name); throw Error('synthetic failure') }
const zhipu = { configured: false, modelName: 'synthetic', chat: fail('model'), search: fail('search') }
const config = loadConfig({ NODE_ENV: 'production', ZHIPU_API_KEY: '', AI_RATE_LIMIT_MAX: 1000, AI_DAILY_LIMIT: 10000 })
const app = await buildApp({ config, logger: false, providers: { zhipu, weather: { configured: true, forecast: fail('weather') } } })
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
    async function inspect(id, r, ok) {
      const view = answer.locator('.xiaoy-attribution')
      const toggle = view.locator('summary')
      let aligned = true
      if (r.coverage.some(c => c.attribution?.length)) {
        await toggle.click()
        await view.locator('details p').last().scrollIntoViewIfNeeded()
        const text = await view.innerText()
        aligned = await geometry() && r.coverage.every(c => (c.attribution || []).every(a =>
          a.sourceNumbers.every(n => r.sources[n - 1] && text.includes('[' + n + ']'))))
        await toggle.click()
        aligned &&= !(await view.locator('details p').first().isVisible())
      }
      const list = answer.locator('div.xiaoy-sources')
      const titles = await list.count() ? await list.innerText() : ''
      const hrefs = await list.locator('a').evaluateAll(nodes => nodes.map(n => n.getAttribute('href')))
      aligned &&= await list.locator('b').count() === r.sources.length && r.sources.every((s, i) =>
        titles.includes('[' + (i + 1) + ']') && titles.includes(s.title) && (!s.url || s.kind === 'product' || hrefs.includes(s.url)))
      await check(id, ok && aligned, {aligned, count:r.sources.length, status:r.coverage[0].status})
    }
    const k = await ask('化妆品功效宣称能当疗效吗')
    await inspect('boundary', k, k.coverage[0].status === 'partial' && /尚不能确认/.test(k.content) && /不能等同/.test(k.content))
    await reset()
    const liner = await ask('眼线怎么画？')
    await inspect('liner', liner, liner.coverage[0].attribution?.some(a => a.status === 'supported'))
    const detail = await ask('再讲详细一点。')
    await inspect('detail', detail, /眼线/.test(detail.content))
    const item = await ask('NARS超方瓶粉底液规格')
    await inspect('switch', item, /30ml/i.test(item.content) && item.sources.length && item.sources.every(s => s.kind === 'product'))
    await reset()
    const price = await ask('NARS超方瓶粉底液价格')
    await inspect('price', price, /2026-10-29/.test(price.content) && /历史/.test(price.content) && /500元/.test(price.content))
    await reset()
    const missing = await ask('NARS超方瓶粉底液成分')
    await inspect('missing', missing, /未知/.test(missing.content) && /尚不能确认/.test(missing.content))
    await reset()
    const part = await ask('粉底怎么涂；现在有哪些化妆品召回公告')
    await inspect('partial', part, part.coverage.map(c=>c.status).join() === 'answered,unavailable' && /尚不能确认/.test(part.content))
    await reset()
    const recall = '现在有哪些化妆品召回公告'
    const content = '合成化妆品召回公告，仅为模拟。'
    zhipu.configured = true
    zhipu.search = async () => {
      calls.push('search')
      const accessedAt = new Date().toISOString()
      return [{title:'化妆品召回公告',publisher:'模拟',url:'https://example.test/recall',content,accessedAt,publishDate:accessedAt.slice(0,10)}]
    }
    zhipu.chat = async () => { calls.push('model'); return JSON.stringify({excerpts:[{source:1,quote:content}]}) }
    const web = await ask(recall)
    await inspect('web', web, web.content.includes(content) && /未独立核验/.test(web.content)
      && calls.join() === 'search,model' && web.sources[0]?.url === 'https://example.test/recall')
    await reset()
    zhipu.search = fail('search')
    const failResult = await ask(recall)
    await inspect('failed', failResult, failResult.coverage[0].status === 'unavailable' && !failResult.sources.length
      && !failResult.content.includes(content) && calls.at(-1) === 'search')
    results.push({width,id:'runtime',pass:!errors.length && await geometry(), errors, calls:[...calls]})
    await ctx.close()
  }
} finally {
  await browser?.close()
  await app.close()
  await writeFile(output + '/results.json', JSON.stringify(results,null,2), { flag:'wx' })
}
const failed = results.filter(r=>!r.pass)
console.log({executed:results.length,passed:results.length-failed.length,failed})
if (failed.length || results.length !== 22) process.exitCode = 1
