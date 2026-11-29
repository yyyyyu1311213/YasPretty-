// Phase 4: production UI -> real Fastify, synthetic providers, isolated storage.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
require('dotenv').config = () => ({ parsed: {} })
const { buildApp } = require('../../server/app.cjs')
const { loadConfig } = require('../../server/config.cjs')
const { chromium } = await import(process.env.YAS_QA_PLAYWRIGHT_MODULE || 'playwright')
const output = path.resolve(process.env.YAS_QA_OUTPUT_DIR || '.qa/xiaoy-execution-phase-4/browser')
await fs.mkdir(output, { recursive: true })
let mode = 'success'
const events = [], calls = []
const provider = {
  configured: true, modelName: 'synthetic-execution',
  async chat(messages) {
    calls.push('model')
    if (mode === 'failure') throw new Error('PRIVATE_UPSTREAM_SENTINEL')
    if (messages[0].content.startsWith('按问题组织受控手法')) return '{}'
    if (mode === 'invalid-product') return '伪造推荐 [[PRODUCT:unknown]]'
    return { text: '这是合成自然回复，用于验证执行和排查编号', finishReason: 'stop' }
  },
  async search() { calls.push('search'); throw new Error('PRIVATE_SEARCH_SENTINEL') },
}
const app = await buildApp({ config: loadConfig({ NODE_ENV: 'production', ZHIPU_API_KEY: '', API_RATE_LIMIT_MAX: 10000, AI_RATE_LIMIT_MAX: 1000, AI_DAILY_LIMIT: 100000 }),
  logger: false, traceSink: (event) => events.push(event), providers: { zhipu: provider, weather: { configured: false } } })
const base = await app.listen({ host: '127.0.0.1', port: 0 })
let browser
const results = []
try {
  browser = await chromium.launch({ headless: true, ...(process.env.YAS_QA_BROWSER_EXECUTABLE ? { executablePath: process.env.YAS_QA_BROWSER_EXECUTABLE } : {}) })
  for (const width of [1440, 360]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base })
    await context.route(/^https:\/\//, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }))
    const page = await context.newPage(), errors = [], consoleErrors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (event) => { if (event.type() === 'error') consoleErrors.push(event.text()) })
    async function open() {
      await page.goto(base, { waitUntil: 'domcontentloaded' })
      await page.locator('.brand-opening').waitFor({ state: 'hidden', timeout: 15000 })
      if (!await page.getByLabel('向小Y描述你的需求').isVisible()) {
        const menu = page.getByRole('button', { name: '打开导航', exact: true })
        if (await menu.isVisible()) await menu.click()
        await page.getByRole('button', { name: '小Y智能选妆', exact: true }).filter({ visible: true }).click()
      }
    }
    await open()
    const fresh = () => page.getByRole('button', { name: '重新开始', exact: true }).click()
    async function turn(query, { status = 200, coverage, modelCalls, products = false } = {}) {
      const start = calls.length
      const response = page.waitForResponse((reply) => new URL(reply.url()).pathname === '/api/assistant')
      await page.getByLabel('向小Y描述你的需求').fill(query)
      await page.getByLabel('向小Y描述你的需求').press('Enter')
      const reply = await response, body = await reply.json()
      assert.equal(reply.status(), status, JSON.stringify(body))
      const traceId = body.traceId || body.error?.traceId
      assert.match(traceId, /^trace-[a-f0-9-]{36}$/)
      const last = page.locator('.xiaoy-message.assistant').last()
      await last.locator('.xiaoy-trace summary').waitFor()
      await last.locator('.xiaoy-trace summary').click()
      assert.equal(await last.locator('.xiaoy-trace code').innerText(), traceId)
      await last.getByRole('button', { name: '复制排查编号', exact: true }).click()
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), traceId)
      assert.equal(await last.locator('[role="status"]').innerText(), '已复制')
      assert(!/PRIVATE_|伪造推荐|\[\[PRODUCT/.test(await last.innerText()))
      if (coverage) assert.deepEqual(body.coverage.map((item) => item.status), coverage)
      if (modelCalls !== undefined) assert.equal(calls.slice(start).filter((name) => name === 'model').length, modelCalls)
      if (products) assert(await last.locator('.xiaoy-product').count() > 0)
      const matching = events.filter((event) => event.traceId === traceId)
      assert(matching.some((event) => event.operation === 'plan'))
      assert(matching.some((event) => event.operation === 'complete'))
      assert(matching.every((event) => event.requestId === (body.requestId || body.error.requestId)))
      const geometry = await page.evaluate(() => {
        const chat = document.querySelector('.xiaoy-messages')
        const input = document.querySelector('[aria-label="向小Y描述你的需求"]').getBoundingClientRect()
        const send = document.querySelector('button[aria-label="发送"]').getBoundingClientRect()
        return { pageWidth: document.documentElement.scrollWidth, chatWidth: chat.clientWidth, chatScroll: chat.scrollWidth,
          separate: input.right <= send.left + 1 || input.bottom <= send.top + 1 }
      })
      assert(geometry.pageWidth <= width + 1 && geometry.chatScroll <= geometry.chatWidth + 1 && geometry.separate, JSON.stringify(geometry))
      results.push({ width, query, status, coverage: body.coverage, traceId, geometry, passed: true })
      await page.screenshot({ path: path.join(output, `${width}-${results.length}.png`) })
      return body
    }
    mode = 'success'
    const ordinary = await turn('我今天想聊聊天', { coverage: ['answered'], modelCalls: 1 })
    await open()
    assert.equal(await page.locator('.xiaoy-message.assistant').last().locator('.xiaoy-trace code').textContent(), ordinary.traceId)
    await fresh()
    await turn('男生', { coverage: ['clarification'], modelCalls: 0 })
    await fresh()
    await turn('粉底怎么涂；今天有哪些彩妆新品', { coverage: ['answered', 'unavailable'], modelCalls: 1 })
    assert(await page.locator('.xiaoy-message.assistant').last().locator('.xiaoy-sources a').count() > 0)
    await fresh()
    mode = 'invalid-product'
    await turn('我是干皮，推荐预算200元的粉底液', { coverage: ['unavailable'], modelCalls: 0 })
    await fresh()
    await turn('我是干皮，推荐预算1000元的粉底液', { coverage: ['answered'], modelCalls: 1, products: true })
    const firstProduct = page.locator('.xiaoy-message.assistant').last().locator('.xiaoy-product').first()
    await firstProduct.click()
    // Existing product detail must remain usable; return through its own close action.
    const close = page.getByRole('button', { name: /关闭/ }).filter({ visible: true }).first()
    await close.waitFor(); await close.click()
    await fresh()
    mode = 'failure'
    const failed = await turn('聊聊读书', { status: 503, modelCalls: 1 })
    await open()
    assert.equal(await page.locator('.xiaoy-message.assistant').last().locator('.xiaoy-trace code').textContent(), failed.error.traceId)
    assert.deepEqual(errors, [])
    assert(consoleErrors.every((text) => /503/.test(text)), JSON.stringify(consoleErrors))
    results.push({ width, pageErrors: errors, expected503ConsoleErrors: consoleErrors, reloadsPassed: true })
    await context.close()
  }
  assert(!JSON.stringify(events).includes('PRIVATE_'))
  console.log(JSON.stringify({ passed: results.filter((item) => item.passed).length, output }))
} catch (error) { results.push({ failure: error.message }); throw error }
finally {
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(results, null, 2))
  await fs.writeFile(path.join(output, 'synthetic-traces.json'), JSON.stringify(events, null, 2))
  await browser?.close(); await app.close()
}
