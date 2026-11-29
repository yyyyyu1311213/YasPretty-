// Production UI -> real local HTTP/Fastify; synthetic providers and fresh browser storage.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
require('dotenv').config = () => ({ parsed: {} })
const { buildApp } = require('../../server/app.cjs')
const { loadConfig } = require('../../server/config.cjs')
const { chromium } = await import(process.env.YAS_QA_PLAYWRIGHT_MODULE || 'playwright')
const output = path.resolve(process.env.YAS_QA_OUTPUT_DIR || '.qa/xiaoy-retrieval-phase-3/browser')
await fs.mkdir(output, { recursive: true })
let mode = 'success'
const calls = []
const provider = {
  get configured() { return mode !== 'unconfigured' }, modelName: 'synthetic-retrieval',
  async chat(messages) {
    calls.push(messages)
    if (mode === 'failure') throw new Error('synthetic failure')
    if (messages[0].content.startsWith('按问题组织受控手法')) return '{}' // Verify complete local fallback.
    if (/不画眼线|不想画眼线/.test(messages.at(-1).content)) return '可以跳过眼线。这里仅为模拟回复，未验证真实模型措辞。'
    return '这是一条模拟自然回复，验证现有兜底流程。'
  },
  async search() { throw new Error('Unexpected external search') },
}
const app = await buildApp({ config: loadConfig({ NODE_ENV: 'production', ZHIPU_API_KEY: '', API_RATE_LIMIT_MAX: 10000, AI_RATE_LIMIT_MAX: 1000, AI_DAILY_LIMIT: 100000 }),
  logger: false, providers: { zhipu: provider, weather: { configured: false } } })
const base = await app.listen({ host: '127.0.0.1', port: 0 })
let browser
const results = []
try {
  browser = await chromium.launch({ headless: true, ...(process.env.YAS_QA_BROWSER_EXECUTABLE ? { executablePath: process.env.YAS_QA_BROWSER_EXECUTABLE } : {}) })
  for (const width of [1440, 360]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
    await context.route(/^https:\/\//, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }))
    const page = await context.newPage()
    const errors = [], consoleErrors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (event) => { if (event.type() === 'error') consoleErrors.push(event.text()) })
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.locator('.brand-opening').waitFor({ state: 'hidden', timeout: 15000 })
    const input = page.getByLabel('向小Y描述你的需求')
    if (!await input.isVisible()) {
      const menu = page.getByRole('button', { name: '打开导航', exact: true })
      if (await menu.isVisible()) await menu.click()
      await page.getByRole('button', { name: '小Y智能选妆', exact: true }).filter({ visible: true }).click()
    }
    async function turn(query, { ids = [], forbidden = [], phrase, status = 200, modelCalls = 1, partial = false } = {}) {
      const before = calls.length
      const responsePromise = page.waitForResponse((reply) => new URL(reply.url()).pathname === '/api/assistant', { timeout: 15000 })
      await input.fill(query)
      await input.press('Enter')
      const reply = await responsePromise
      const body = await reply.json()
      assert.equal(reply.status(), status, JSON.stringify(body))
      await page.waitForFunction((text) => [...document.querySelectorAll('.xiaoy-message.assistant')].at(-1)?.textContent.includes(text), phrase)
      assert.equal(calls.length - before, modelCalls)
      const used = body.knowledgeEvidence?.map((e) => e.id) || []
      assert(ids.every((id) => used.includes(id)), JSON.stringify(body))
      assert(forbidden.every((id) => !used.includes(id)), JSON.stringify(body))
      if (!ids.length && status === 200) { assert.deepEqual(body.sources, []); assert.deepEqual(used, []) }
      if (partial) assert(body.coverage.some((item) => item.status === 'partial'), JSON.stringify(body))
      else if (ids.length) assert(body.coverage.every((item) => item.status === 'answered'), JSON.stringify(body))
      const last = await page.locator('.xiaoy-message.assistant').last().innerText()
      assert(!/查询某款产品、比较产品|synthetic failure|先选一种希望的建议路线/.test(last), last)
      const geometry = await page.evaluate(() => {
        const chat = document.querySelector('.xiaoy-messages')
        const input = document.querySelector('[aria-label="向小Y描述你的需求"]')?.getBoundingClientRect()
        const send = document.querySelector('.xiaoy-input-row button')?.getBoundingClientRect()
        return { width: document.documentElement.scrollWidth, chat: chat.clientWidth, scroll: chat.scrollWidth,
          input: input && { left: input.left, right: input.right, bottom: input.bottom },
          send: send && { left: send.left, right: send.right, top: send.top } }
      })
      assert(geometry.width <= width + 1 && geometry.scroll <= geometry.chat + 1, JSON.stringify(geometry))
      if (geometry.input && geometry.send) assert(geometry.input.right <= geometry.send.left + 1 || geometry.input.bottom <= geometry.send.top + 1)
      results.push({ width, query, status, ids: used, coverage: body.coverage, modelCalls: calls.length - before, passed: true, geometry })
      return body
    }
    async function fresh() { await page.getByRole('button', { name: '重新开始', exact: true }).click() }
    mode = 'success'
    await turn('眉毛中间有空隙', { ids: ['mens-natural-brows'], phrase: '短而轻的笔触' })
    await page.screenshot({ path: path.join(output, `${width}-brow.png`) })
    await fresh()
    await turn('不要讲眉毛怎么画，只问粉底怎么涂', { ids: ['foundation-application-basics'], forbidden: ['mens-natural-brows'], phrase: '少量开始分区铺开' })
    await turn('我不懂眉毛怎么画', { ids: ['mens-natural-brows'], phrase: '短而轻的笔触' })
    await fresh()
    await turn('胡子上粘着粉底，怎么弄', { ids: ['mens-natural-base'], phrase: '轻轻清理积粉' })
    await fresh()
    await turn('一上底妆就起小皮屑怎么办', { ids: ['patchy-base-adjustment'], phrase: '停止使用' })
    await fresh()
    await turn('粉底怎么涂和口红怎么画', { ids: ['foundation-application-basics'], phrase: '尚未完成', partial: true })
    await page.screenshot({ path: path.join(output, `${width}-partial.png`) })
    for (const query of ['不画眼线也可以吗', '我不想画眼线，但想知道为什么容易晕']) {
      await fresh(); await turn(query, { phrase: '可以跳过眼线' })
    }
    await fresh()
    await turn('磁性眼影的吸附原理是什么', { phrase: '模拟自然回复' })
    await page.screenshot({ path: path.join(output, `${width}-fallback.png`) })
    await fresh()
    mode = 'unconfigured'
    await turn('眉毛中间有空隙', { ids: ['mens-natural-brows'], phrase: '短而轻的笔触', modelCalls: 0 })
    await fresh()
    await turn('磁性眼影的吸附原理是什么', { phrase: '智能服务当前不可用', status: 503, modelCalls: 0 })
    await fresh()
    mode = 'failure'
    await turn('有点烦，陪我聊聊', { phrase: '智能服务当前不可用', status: 503 })
    assert.deepEqual(errors, [])
    assert(consoleErrors.every((text) => /503/.test(text)), JSON.stringify(consoleErrors))
    results.push({ width, pageErrors: errors, expected503ConsoleErrors: consoleErrors })
    await context.close()
  }
  console.log(JSON.stringify({ passed: results.filter((item) => item.passed).length, output }))
} catch (error) {
  results.push({ failure: error.message })
  throw error
} finally {
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(results, null, 2))
  await browser?.close()
  await app.close()
}
