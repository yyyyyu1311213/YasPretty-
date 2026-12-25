import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
const require = createRequire(import.meta.url)
require('dotenv').config = () => ({ parsed: {} })
const { buildApp } = require('../../server/app.cjs')
const { loadConfig } = require('../../server/config.cjs')
const { chromium } = await import(process.env.YAS_QA_PLAYWRIGHT_MODULE || 'playwright')
const output = (process.env.YAS_RAG_OUTPUT_DIR || '.qa/xiaoy-rag-stage-3') + '/stage3-browser'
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
    await button('创建我的妆容方案').click()
    await page.locator('.makeup-plan-evidence summary').click()
    const evidence = page.locator('.makeup-plan-evidence')
    assert(await evidence.isVisible())
    await evidence.locator('summary').click()
    await page.locator('.makeup-plan-product').first().click()
    await page.getByRole('dialog').waitFor()
    await button('关闭详情').click()
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
    results.push({ width, id: 'workbench', pass: await geometry() })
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
    for (const [id, query, target, text] of [
      ['prep','妆前需要保湿吗','prep-order','防晒'],
      ['liner','眼线怎么画','liner-start','短笔'],
      ['shadow','眼影怎么画','shadow-map','眼窝'],
      ['blush','腮红怎么画更自然','blush-start','外上方'],
      ['lip','口红怎么涂得均匀','lip-even','中央'],
      ['touch','补妆怎么做','touch-up','轻按'],
      ['strip','假睫毛怎么卸','strip-off','阻力'],
      ['safe','眼睛受到刺激还能画眼线吗',null,'停止'],
      ['decline','不要推荐产品，腮红怎么画','blush-start','面颊'],
      ['compound','眼线怎么画；口红怎么涂','lip-even','中央'],
      ['brush','化妆刷多久洗一次','brush-wash','7至10天'],
      ['alternative','不画眼线，眼妆怎么化','shadow-single','眼皮'],
      ['scene','视频面试妆步骤','look-interview','哑光'],
      ['rescue','腮红下手太重怎么办','blush-rescue','晕淡'],
      ['gap','粉底怎么涂；磁性眼影原理是什么','foundation-application-basics','确认'],
    ]) {
      await button('重新开始').click()
      const r = await ask(query)
      const content = await answer.innerText()
      const links = answer.locator('.xiaoy-sources a')
      const actual = await links.evaluateAll(nodes => nodes.map(a => [a.href, a.innerText]))
      const sourceOK = actual.length === r.sources.length && actual.every(([url, title], i) =>
        url === new URL(r.sources[i].url).href && url.startsWith('https://') && title.includes('[' + (i+1) + ']'))
      const used = r.knowledgeEvidence?.map(e => e.id) || []
      const ordered = id !== 'compound' || (content.includes('短笔') && content.indexOf('短笔') < content.indexOf('中央'))
      const pass = ordered && content.includes(text) && !r.usedWebSearch && r.answerMode === 'knowledge'
        && (target ? used.includes(target) && actual.length > 0 : r.intent === 'unsupported_sensitive' && !content.includes('短笔'))
        && sourceOK && !await answer.locator('.xiaoy-product').count()
      if (actual.length) {
        await links.first().scrollIntoViewIfNeeded()
        assert(await links.first().isVisible())
      }
      await inspect(id, answer, pass, { used, sourceOK, links: actual.length, ordered, mode: r.answerMode })
    }
    assert.deepEqual(calls, [])
    assert.deepEqual(errors, [])
    await ctx.close()
  }
} finally {
  await writeFile(output + '/results.json', JSON.stringify({ browser: browser?.version(), results }, null, 2))
  await browser?.close()
  await app.close()
}
console.log({ executed: results.length, businessPassed: results.filter(x => x.pass).length, output })
assert(results.length === 32 && results.every(r => r.pass))
