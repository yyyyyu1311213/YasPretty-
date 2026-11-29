// Phase 5: real production page/HTTP, real catalog, synthetic providers only.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { createRequire } from 'node:module'
import { products } from '../../src/data/products.js'
const require = createRequire(import.meta.url)
require('dotenv').config = () => ({ parsed: {} })
const { buildApp } = require('../../server/app.cjs')
const { loadConfig } = require('../../server/config.cjs')
const { chromium } = await import(process.env.YAS_QA_PLAYWRIGHT_MODULE || 'playwright')
const output = path.resolve(process.env.YAS_QA_OUTPUT_DIR || '.qa/xiaoy-final-phase-5/browser-integrated')
await fs.mkdir(output, { recursive: true })
let mode = 'success', release, started
const events = [], calls = [], results = []
const provider = { configured: true, modelName: 'synthetic-integrated', async chat(messages) {
  calls.push({ kind: 'model' })
  if (mode === 'hold') { started?.(); return new Promise(resolve => { release = resolve }) }
  if (mode === 'failure') throw new Error('SYNTHETIC_PRIVATE_FAILURE')
  if (/只返回|按问题组织受控手法/.test(messages[0].content)) return '{}'
  return '这是合成回复，仅验证交互与状态。'
}, async search() { calls.push({ kind: 'search' }); throw new Error('SYNTHETIC_PRIVATE_SEARCH') } }
const app = await buildApp({ config: loadConfig({ NODE_ENV: 'production', ZHIPU_API_KEY: '', API_RATE_LIMIT_MAX: 10000, AI_RATE_LIMIT_MAX: 1000, AI_DAILY_LIMIT: 100000 }),
  logger: false, traceSink: event => events.push(event), providers: { zhipu: provider, weather: { configured: false } } })
const base = await app.listen({ host: '127.0.0.1', port: 0 })
let browser
try {
  browser = await chromium.launch({ headless: true, ...(process.env.YAS_QA_BROWSER_EXECUTABLE ? { executablePath: process.env.YAS_QA_BROWSER_EXECUTABLE } : {}) })
  for (const width of [1440, 360]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
    await context.route(/^https:\/\//, route => route.fulfill({ status: 200, contentType: 'text/css', body: '' }))
    const page = await context.newPage(), pageErrors = [], consoleErrors = []
    page.on('pageerror', e => pageErrors.push(e.message))
    page.on('console', e => { if (e.type() === 'error') consoleErrors.push(e.text()) })
    const input = page.getByLabel('向小Y描述你的需求')
    const last = () => page.locator('.xiaoy-message.assistant').last()
    async function open() {
      await page.goto(base, { waitUntil: 'domcontentloaded' })
      await page.locator('.brand-opening').waitFor({ state: 'hidden', timeout: 15000 })
      if (!await input.isVisible()) {
        const menu = page.getByRole('button', { name: '打开导航', exact: true })
        if (await menu.isVisible()) await menu.click()
        await page.getByRole('button', { name: '小Y智能选妆', exact: true }).filter({ visible: true }).click()
      }
    }
    const fresh = () => page.getByRole('button', { name: '重新开始', exact: true }).click()
    const stored = key => page.evaluate(key => JSON.parse(localStorage.getItem(`yaspretty-xiaoy-${key}-v1`))?.value, key)
    async function turn(query, { click, status = 200 } = {}) {
      const response = page.waitForResponse(r => new URL(r.url()).pathname === '/api/assistant')
      if (click) await last().getByRole('button', { name: query, exact: true }).click()
      else { await input.fill(query); await input.press('Enter') }
      const reply = await response, body = await reply.json()
      assert.equal(reply.status(), status, `${query}: ${JSON.stringify(body)}`)
      await input.waitFor({ state: 'visible' })
      await page.waitForFunction(() => !document.querySelector('[aria-label="向小Y描述你的需求"]').disabled)
      assert.match(body.traceId || body.error?.traceId, /^trace-/)
      assert.equal(await last().locator('.xiaoy-trace code').textContent(), body.traceId || body.error.traceId)
      return body
    }
    async function record(name, detail = {}) {
      const geometry = await page.evaluate(() => {
        const chat = document.querySelector('.xiaoy-messages'), input = document.querySelector('[aria-label="向小Y描述你的需求"]').getBoundingClientRect(), send = document.querySelector('[aria-label="发送"]').getBoundingClientRect()
        return { pageWidth: document.documentElement.scrollWidth, chatWidth: chat.clientWidth, chatScroll: chat.scrollWidth, separated: input.right <= send.left + 1 || input.bottom <= send.top + 1 }
      })
      assert(geometry.pageWidth <= width + 1 && geometry.chatScroll <= geometry.chatWidth + 1 && geometry.separated, JSON.stringify(geometry))
      assert.deepEqual(pageErrors, [])
      results.push({ width, name, geometry, ...detail, passed: true })
      await last().scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(output, `${width}-${name}.png`) })
    }
    await open(); mode = 'success'
    await turn('我是干皮，推荐粉底液，预算1000元，不要NARS')
    await turn('预算改为600元'); await turn('妆效改为哑光')
    let result = await turn('场景改为面试')
    assert.equal(result.intent, 'catalog_recommendation')
    assert.equal(result.taskState.conditions.budget, 600)
    assert.equal(result.taskState.conditions.finish, '哑光')
    assert.equal(result.taskState.conditions.scene, '面试')
    assert(result.taskState.conditions.excludedBrands.includes('NARS'))
    assert(!result.coverage.flatMap(c => c.productIds).some(id => products.find(p => p.id === id)?.brand === 'NARS'))
    await record('conditions', { conditions: result.taskState.conditions })
    await fresh()
    result = await turn('比较NARS超方瓶粉底液和雅诗兰黛持妆粉底液')
    const ordered = result.coverage.flatMap(c => c.productIds)
    assert.equal(ordered.length, 2)
    await turn('什么是哑光妆效'); await open()
    result = await turn('第二个')
    assert.deepEqual(result.coverage.flatMap(c => c.productIds), [ordered[1]])
    await last().locator('.xiaoy-product').first().click()
    await page.getByRole('button', { name: /关闭/ }).filter({ visible: true }).first().click()
    await record('reference-after-reload', { ordered })
    await fresh()
    await turn('我想化妆'); await turn('自然修饰', { click: true }); await turn('底妆怎么上', { click: true })
    await turn('粉底和气垫有什么区别'); await open()
    assert.equal((await turn('继续')).beginnerContext.lastStep, 'brow')
    await turn('换个话题，帮我写一句话')
    assert.equal((await turn('回到刚才的教程，继续')).beginnerContext.lastStep, 'color')
    await turn('结束这个流程')
    assert.equal((await turn('继续')).beginnerContext, undefined)
    assert.match((await turn('回到刚才的任务')).answer, /没有可定位/)
    await record('tutorial-switch-end')
    await fresh()
    await turn('我是油皮，预算1000元')
    const own = await stored('profile')
    assert((await turn('帮朋友选粉底液')).guidedQuestion)
    result = await turn('她是干皮')
    assert(result.coverage.some(c => c.productIds?.length), 'friend skin answer must continue product selection')
    assert.deepEqual(await stored('profile'), own)
    result = await turn('给我干皮的朋友推荐粉底液，预算600元')
    assert.equal(result.taskState.subject, 'other')
    assert.equal(result.taskState.conditions.skin, '干皮')
    assert.deepEqual(await stored('profile'), own)
    await context.setOffline(true)
    await input.fill('预算改为200元'); await input.press('Enter')
    await page.waitForFunction(() => !document.querySelector('[aria-label="向小Y描述你的需求"]').disabled)
    assert.match(await last().innerText(), /本地基础建议/)
    assert.deepEqual(await stored('profile'), own)
    assert.equal((await stored('task-state')).conditions.budget, 200)
    await context.setOffline(false)
    await record('friend-offline', { ownProfileUnchanged: true })
    await fresh()
    result = await turn('粉底怎么涂；今天有哪些彩妆新品')
    assert.deepEqual(result.coverage.map(c => c.status), ['answered', 'unavailable'])
    assert(await last().locator('.xiaoy-sources a').count() > 0)
    assert(!/^#|\*\*/m.test(await last().innerText()))
    await record('partial-with-sources')
    await fresh(); mode = 'failure'
    await turn('聊聊读书', { status: 503 })
    await record('failure-retry')
    mode = 'success'
    await turn('重试这次追问', { click: true })
    assert.match(await last().innerText(), /合成回复/)
    await record('retry-success')
    await fresh(); mode = 'hold'
    const ready = new Promise(resolve => { started = resolve })
    const oldResponse = page.waitForResponse(r => new URL(r.url()).pathname === '/api/assistant')
    await input.fill('旧请求合成哨兵'); await input.press('Enter'); await ready
    assert.equal(await input.isDisabled(), true)
    assert.equal(await page.getByRole('button', { name: '发送', exact: true }).isDisabled(), true)
    assert.equal(await page.getByRole('button', { name: '重新开始', exact: true }).isEnabled(), true)
    await record('loading')
    await fresh(); mode = 'success'
    await turn('新的合成请求')
    release('旧回复不得恢复'); await oldResponse
    await page.waitForFunction(() => !document.querySelector('[aria-label="向小Y描述你的需求"]').disabled)
    assert(!(await stored('messages')).some(m => /旧回复|旧请求/.test(m.content)))
    await fresh()
    assert.equal(await stored('task-state'), undefined)
    assert.deepEqual(await stored('profile'), {})
    assert.deepEqual((await stored('messages')).map(m => m.id), ['welcome'])
    await record('clear-and-late-response')
    assert(consoleErrors.every(e => /503/.test(e)), JSON.stringify(consoleErrors))
    results.push({ width, pageErrors, expected503ConsoleErrors: consoleErrors })
    await context.close()
  }
  assert(!JSON.stringify(events).includes('SYNTHETIC_PRIVATE'))
  console.log(JSON.stringify({ passed: results.filter(r => r.passed).length, output }))
} catch (error) { results.push({ failure: error.message }); throw error }
finally {
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(results, null, 2))
  await fs.writeFile(path.join(output, 'traces.json'), JSON.stringify(events, null, 2))
  await browser?.close(); await app.close()
}
