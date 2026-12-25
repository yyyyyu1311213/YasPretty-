import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
const require = createRequire(import.meta.url)
require('dotenv').config = () => ({ parsed: {} })
const { buildApp } = require('../../server/app.cjs')
const { loadConfig } = require('../../server/config.cjs')
const { chromium } = await import(process.env.YAS_QA_PLAYWRIGHT_MODULE || 'playwright')
const output = (process.env.YAS_RAG_OUTPUT_DIR || '.qa/xiaoy-rag-stage-5') + '/stage5-browser'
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
    const inspect = async (id, locator, pass, facts) => {
      await locator.scrollIntoViewIfNeeded()
      assert(await locator.isVisible())
      assert(await geometry())
      results.push({ width, id, pass, ...facts })
      await page.screenshot({ path: output + '/' + width + '-' + id + '.png' })
    }
    await page.getByLabel('整套总预算（元）').fill('500')
    for (const [skin, target] of [['干皮','set-dry'],['油皮','oily-skin-base-and-setting']]) {
      await page.locator('.condition-card').filter({ hasText:'肤质' }).locator('select').selectOption({ label:skin })
      const pending = page.waitForResponse(r=>r.url().endsWith('/api/makeup-plans'))
      await button('创建我的妆容方案').click()
      const { plan } = await (await pending).json()
      const evidence = page.locator('.makeup-plan-evidence').last()
      await evidence.waitFor()
      if (!await evidence.evaluate(e=>e.open)) await evidence.locator('summary').click()
      const used = plan.knowledgeEvidence.map(e=>e.id)
      await inspect(target,evidence,used.includes(target) && plan.sourceMode==='local'
        && plan.inputsSnapshot.userProfile.skinType===skin && plan.steps.length===7,{used})
    }
    const input = page.getByLabel('向小Y描述你的需求')
    const answer = page.locator('.xiaoy-message.assistant:not(.loading)').last()
    async function ask(query) {
      const pending = page.waitForResponse(r => new URL(r.url()).pathname === '/api/assistant')
      await input.fill(query)
      await input.press('Enter')
      const response = await pending
      assert.equal(response.status(), 200)
      const value = await response.json()
      await page.waitForFunction(expected => Array.from(document.querySelectorAll('.xiaoy-message.assistant:not(.loading)')).at(-1)?.textContent.includes(expected), value.answer.split('\n')[0].slice(0, 15))
      return value
    }
    for (const [id,query,targets,pattern,expectedProducts] of [
      ['nose','每次化完妆鼻子旁边就有一块一块的，怎么办？',['touch-nose'],/粉边/],
      ['two','眼影不会晕染，眼线也经常画歪，应该怎么练？',['shadow-muddy','liner-repair'],/粗侧/],
      ['decline','不要给我推荐商品，只教我怎么画眉毛。',['mens-natural-brows'],/眉/],
      ['joint','教我怎么遮黑眼圈，再推荐一百元以内的遮瑕',['conceal-under'],/得鲜/,['the-saem-tip-concealer']],
      ['exclude','不要推荐橘朵，给我推荐预算200元以内的眉笔',[],/双头六角眉笔/,['catalog-052']],
      ['empty','我是油皮，想学怎么定妆，再推荐一款一百元以内的产品。',['oily-skin-base-and-setting'],/没有找到|没有同时|暂无/],
      ['gap','粉底怎么涂；磁性眼影原理是什么',['foundation-application-basics'],/确认|没有足够/],
      ['switch','不说眉毛了，只教我怎么上粉底',['foundation-application-basics'],/底妆可以先完成基础保湿.*分区铺开/],
      ['correct','我刚刚说错了，我是混油皮。',['prep-mixed'],/分区/],
      ['failure','眼线怎么画',['liner-start'],/短笔/],
    ]) {
      await button('重新开始').click()
      if (id==='switch') await ask('我的眉毛中间有空隙')
      if (id==='correct') await ask('干皮怎么化底妆？')
      if (id==='failure') {
        assert.deepEqual(calls,[])
        zhipu.configured = true
      }
      const r = await ask(query)
      const content = await answer.innerText()
      const links = answer.locator('.xiaoy-sources a')
      const urls = await links.evaluateAll(nodes=>nodes.map(a=>a.href))
      const used = r.knowledgeEvidence?.map(e=>e.id) || []
      const products = r.coverage.flatMap(c=>c.productIds)
      const sourceOK = !targets.length || urls.length > 0 && await links.first().isVisible()
        && r.sources.filter(s=>s.kind==='knowledge').every(s=>urls.includes(new URL(s.url).href))
      const cards = await answer.locator('.xiaoy-product').count()
      const pass = pattern.test(content) && targets.every(t=>used.includes(t)) && !r.usedWebSearch
        && sourceOK && products.join()===(expectedProducts || []).join() && cards===products.length
        && (id!=='switch' || !used.some(s=>s.includes('brow')) && !content.includes('眉毛'))
        && (id!=='correct' || !used.includes('prep-dry') && r.taskState.conditions.skin==='混油皮')
        && (id!=='failure' || calls.includes('model') && r.answerMode==='knowledge')
      await inspect(id,answer,pass,{used,products,cards,sourceOK,mode:r.answerMode,calls:[...calls]})
    }
    assert(calls.every(name=>name==='model'))
    assert.deepEqual(errors,[])
    await ctx.close()
  }
} finally {
  await writeFile(output+'/results.json',JSON.stringify({browser:browser?.version(),results},null,2))
  await browser?.close()
  await app.close()
}
console.log({executed:results.length,passed:results.filter(r=>r.pass).length,failed:results.filter(r=>!r.pass)})
assert(results.length===24 && results.every(r=>r.pass))
