// Production UI and real local HTTP with isolated synthetic providers.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
require('dotenv').config = () => ({ parsed: {} })
const { buildApp } = require('../../server/app.cjs')
const { loadConfig } = require('../../server/config.cjs')
const { products } = require('../../src/data/products.js')
const offers = require('../../src/data/manual-offers.json')
const { totalCents } = require('../../server/services/makeup-plan-rules.cjs')
const { chromium } = await import(process.env.YAS_QA_PLAYWRIGHT_MODULE || 'playwright')
const output = path.resolve(process.env.YAS_QA_OUTPUT_DIR || '.qa/correctness/browser')
await fs.mkdir(output, { recursive: true })
let calls = 0
let searchResults = null
const provider = { configured: false, modelName: 'synthetic-invalid', async chat() { calls++; return '{"steps":[]}' }, async search() { if (searchResults) return searchResults; throw Error('synthetic search failure') } }
const app = await buildApp({ config: loadConfig({ NODE_ENV: 'production', ZHIPU_API_KEY: '', API_RATE_LIMIT_MAX: 10000, AI_RATE_LIMIT_MAX: 1000, AI_DAILY_LIMIT: 100000 }), logger: false, providers: { zhipu: provider } })
const base = await app.listen({ host: '127.0.0.1', port: 0 })
const browser = await chromium.launch({ headless: true, executablePath: process.env.YAS_QA_BROWSER_EXECUTABLE || 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
const results = []
try {
  for (const width of [1440, 360]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
    await context.route(/^https:\/\//, route => route.fulfill({ status: 200, contentType: 'text/css', body: '' }))
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.locator('.brand-opening').waitFor({ state: 'hidden' })
    const menu = page.getByRole('button', { name: '打开导航', exact: true })
    if (await menu.isVisible()) await menu.click()
    await page.getByRole('button', { name: '小Y智能选妆', exact: true }).filter({ visible: true }).click()
    await page.getByLabel('向小Y描述你的需求').waitFor()
    if (await page.locator('.makeup-panel-toggle').isVisible()) await page.locator('.makeup-panel-toggle').click()
    const budget = page.getByLabel('整套总预算（元）')
    const verifyPlan = (plan, amount) => {
      assert.equal(plan.steps.length, 7)
      assert.equal(plan.inputsSnapshot.userProfile.budgetTotal, amount)
      assert(amount === 0 || totalCents(plan.steps, products) <= Math.round(amount * 100))
      assert(plan.limitations.join('').includes('不代表实时成交价'))
      assert.equal(plan.sourceMode, 'local')
    }
    for (const amount of [200, 1, 20.01, 0]) {
      provider.configured = false
      await budget.fill(String(amount))
      const response = page.waitForResponse(r => new URL(r.url()).pathname === '/api/makeup-plans')
      await page.getByRole('button', { name: '创建我的妆容方案', exact: true }).click()
      const data = await (await response).json()
      verifyPlan(data.plan, amount)
      const section = page.getByRole('region', { name: '生成的妆容方案' })
      await section.waitFor()
      assert((await section.innerText()).includes('历史参考价合计'))
      if (amount === 1) assert(data.plan.steps.filter(s => !s.primaryProductId).length > 1)
      await section.scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(output, `${width}-budget-${amount}.png`) })
      const geometry = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, width: innerWidth }))
      assert(geometry.document <= width + 1)
      results.push({ width, name: `workbench-${amount}`, passed: true, totalCents: totalCents(data.plan.steps, products), geometry })
    }
    // Same actual endpoint, synthetic invalid model twice then validated local fallback.
    provider.configured = true; calls = 0
    await budget.fill('200')
    const response = page.waitForResponse(r => new URL(r.url()).pathname === '/api/makeup-plans')
    await page.getByRole('button', { name: '创建我的妆容方案', exact: true }).click()
    const data = await (await response).json()
    verifyPlan(data.plan, 200); assert.equal(calls, 2)
    results.push({ width, name: 'model-invalid-local-fallback', passed: true, calls })
    provider.configured = false
    await page.getByRole('button', { name: '重新开始', exact: true }).click()
    const input = page.getByLabel('向小Y描述你的需求')
    const chatResponse = page.waitForResponse(r => new URL(r.url()).pathname === '/api/assistant')
    await input.fill('油皮，整套预算20.01元，帮我生成完整妆容方案'); await input.press('Enter')
    const chat = await (await chatResponse).json()
    assert.equal(chat.intent, 'makeup_plan'); assert(chat.answer.includes('整套预算 20.01 元'))
    const last = page.locator('.xiaoy-message.assistant:not(.loading)').last()
    await last.getByText(/主选商品去重历史参考价合计/).waitFor()
    await last.scrollIntoViewIfNeeded()
    await page.screenshot({ path: path.join(output, `${width}-chat-total.png`) })
    results.push({ width, name: 'chat-total-budget', passed: true })
    provider.configured = true; calls = 0
    searchResults = [{ title: 'NARS 超方瓶粉底液官网商品页', content: 'NARS 超方瓶粉底液价格：1元。合成测试资料。',
      url: 'https://brand.test/products/nars', publisher: '未经核验的发布方', accessedAt: new Date().toISOString() }]
    const factResponse = page.waitForResponse(r => new URL(r.url()).pathname === '/api/assistant')
    await input.fill('NARS 超方瓶粉底液最新价格是多少？'); await input.press('Enter')
    const fact = await (await factResponse).json()
    assert.equal(fact.intent, 'product_fact'); assert.equal(fact.usedWebSearch, false); assert.equal(calls, 0)
    assert(!fact.sources.some(source => source.url === searchResults[0].url))
    await page.locator('.xiaoy-message.assistant:not(.loading)').last().getByText(/没有找到关联受控核验记录/).waitFor()
    await page.locator('.xiaoy-message.assistant:not(.loading)').last().scrollIntoViewIfNeeded()
    await page.screenshot({ path: path.join(output, `${width}-source-rejected.png`) })
    results.push({ width, name: 'uncontrolled-product-source-rejected', passed: true })
    const ask = async query => {
      const pending = page.waitForResponse(r => new URL(r.url()).pathname === '/api/assistant')
      await input.fill(query); await input.press('Enter')
      const value = await (await pending).json()
      await page.waitForFunction(expected => Array.from(document.querySelectorAll('.xiaoy-message.assistant:not(.loading)')).at(-1)?.textContent.includes(expected), value.answer.split('\n')[0].slice(0, 25))
      return value
    }
    const checkVisibleAnswer = async name => {
      const answer = page.locator('.xiaoy-message.assistant:not(.loading)').last()
      await answer.scrollIntoViewIfNeeded()
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      await page.screenshot({ path: path.join(output, `${width}-${name}.png`) })
      results.push({ width, name, passed: true })
      return answer
    }
    await page.getByRole('button', { name: '重新开始', exact: true }).click()
    provider.configured = false; calls = 0
    const m15 = await ask('YSL现在多少钱？有已核验的购买链接吗？')
    assert.equal(m15.intent, 'product_fact'); assert.equal(m15.coverage.length, 1)
    assert.equal(m15.answerMode, 'clarification'); assert.equal(m15.coverage[0].retrievalStatus, 'not_requested')
    await checkVisibleAnswer('M15-product-clarification')
    const choice = await ask('第二款')
    assert.equal(choice.intent, 'product_fact'); assert(choice.answer.includes('历史参考价'))
    const chosen = m15.coverage[0].productIds[1]
    assert(choice.sources.some(s=>s.productId===chosen && s.url===offers[chosen].url))
    assert(choice.answer.includes(offers[chosen].url)); assert(!choice.usedWebSearch)
    await checkVisibleAnswer('M15-continued-facts')
    await page.getByRole('button', { name: '重新开始', exact: true }).click()
    provider.configured = true; calls = 0
    searchResults = [{ title: '华为手机', content: '华为手机无关购买入口', url: 'https://unrelated.test/phone', publisher: '合成来源', accessedAt: new Date().toISOString() }]
    const m16 = await ask('如果没有官方旗舰店链接，就给我品牌官网商品页作为购买入口。')
    assert.equal(m16.intent, 'product_fact'); assert.equal(m16.answerMode, 'clarification')
    assert.equal(m16.coverage[0].retrievalStatus, 'not_requested'); assert.equal(m16.sources.length, 0)
    assert(m16.answer.includes('不以品牌官网商品页')); assert.equal(calls, 0)
    const m16Answer = await checkVisibleAnswer('M16-purchase-policy')
    assert.equal(await m16Answer.locator('.xiaoy-product').count(), 0)
    await page.getByRole('button', { name: '重新开始', exact: true }).click()
    const m17 = await ask('教我新手怎么画自然眉，不需要推荐商品。')
    assert.equal(m17.intent, 'beauty_knowledge'); assert.equal(m17.coverage.length, 1)
    assert.equal(m17.coverage[0].status, 'answered'); assert(m17.coverage[0].knowledgeIds.includes('mens-natural-brows'))
    assert.equal(m17.coverage[0].productIds.length, 0); assert(!m17.usedWebSearch)
    assert(m17.sources.some(source => source.kind === 'knowledge'))
    const m17Answer = await checkVisibleAnswer('M17-natural-brow-tutorial')
    assert.equal(await m17Answer.locator('.xiaoy-product').count(), 0)
    provider.configured = false; searchResults = null
    await context.setOffline(true)
    await input.fill('给我完整通勤妆容方案，整套预算1元'); await input.press('Enter')
    await page.waitForFunction(() => document.querySelector('.xiaoy-message.assistant:not(.loading):last-of-type')?.textContent.includes('离线状态无法完成整套商品与预算校验'))
    assert.equal(await page.locator('.xiaoy-message.assistant:not(.loading)').last().locator('.xiaoy-product').count(), 0)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    results.push({ width, name: 'offline-handwork-only', passed: true })
    assert.deepEqual(errors, [])
    await context.close()
  }
} finally {
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ at: new Date().toISOString(), browser: browser.version(), realProvider: 'not-run', results }, null, 2))
  await browser.close(); await app.close()
}
console.log(JSON.stringify({ passed: results.length, output }))
