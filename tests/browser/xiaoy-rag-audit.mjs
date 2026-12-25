import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
const require = createRequire(import.meta.url)
require('dotenv').config = () => ({ parsed: {} })
const { buildApp } = require('../../server/app.cjs')
const { loadConfig } = require('../../server/config.cjs')
const { cases } = require('../baseline/xiaoy-rag-eval-v1.json')
const { chromium } = await import(process.env.YAS_QA_PLAYWRIGHT_MODULE || 'playwright')
const output = (process.env.YAS_RAG_OUTPUT_DIR || '.qa/xiaoy-rag-stage-1') + '/browser'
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
    const nullWear = (await evidence.innerText()).includes('null 小时')
    await inspect('plan500', evidence, !nullWear, { nullWear })
    await page.locator('.condition-card').filter({ hasText: '妆效' }).locator('select').selectOption({ label: '哑光' })
    const second = page.waitForResponse(r => r.url().endsWith('/api/makeup-plans'))
    await button('创建我的妆容方案').click()
    const matte = (await (await second).json()).plan
    assert(matte.inputsSnapshot.userProfile.finishPreferences.includes('哑光'))
    await page.locator('.makeup-plan-evidence').getByText(/参考持妆/).first().waitFor({ state: 'attached' })
    if (!await evidence.evaluate(e => e.open)) await evidence.locator('summary').click()
    const missingWear = (await evidence.innerText()).includes('null 小时')
    await inspect('matte500', evidence, !missingWear, { nullWear: missingWear })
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
    for (const id of ['T001','T023','F025','P019','W014','W015']) {
      await button('重新开始').click()
      const s = cases.find(x => x.id === id)
      zhipu.configured = s.provider === 'failure'
      calls.length = 0
      for (const query of s.requiredConditions.turns || []) await ask(query)
      const r = await ask(s.query)
      const sourceLinks = await answer.locator('.xiaoy-sources a').count()
      const urlText = /https?:/.test(await answer.innerText())
      const oldSkin = r.taskState?.conditions?.skin === '干皮'
      const urls = r.sources.filter(x => x.url).length
      const pass = { T001: sourceLinks > 0, T023: sourceLinks > 0, F025: !urlText && !urls,
        P019: !oldSkin && r.taskState?.subject === 'other', W014: !calls.length, W015: !calls.includes('weather') }[id]
      await inspect(id, answer, pass, { intent: r.intent, mode: r.answerMode, sourceLinks, urlText, urls, oldSkin, calls: [...calls] })
    }
    await button('重新开始').click()
    zhipu.configured = true
    zhipu.chat = async () => '{}'
    const partial = await ask('粉底怎么涂和口红怎么画')
    const visible = await answer.innerText()
    const facts = { partial: partial.coverage.some(x => x.status === 'partial' && x.missing.some(t => t.includes('口红'))),
      visibleGap: /口红/.test(visible) && /没有足够|没法确认|未完成/.test(visible),
      oldPhrase: visible.includes('尚未完成'), sources: await answer.locator('.xiaoy-sources a').count() }
    await inspect('partial', answer, facts.partial && facts.visibleGap && facts.sources > 0, facts)
    zhipu.chat = fail('model')
    assert.deepEqual(errors, [])
    await ctx.close()
  }
} finally {
  await writeFile(output + '/results.json', JSON.stringify({ browser: browser?.version(), results }, null, 2))
  await browser?.close()
  await app.close()
}
console.log({ executed: results.length, businessPassed: results.filter(x => x.pass).length, output })
