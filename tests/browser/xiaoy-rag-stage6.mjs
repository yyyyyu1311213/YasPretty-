import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
const require = createRequire(import.meta.url)
require('dotenv').config = () => ({ parsed: {} })
const { buildApp } = require('../../server/app.cjs')
const { loadConfig } = require('../../server/config.cjs')
const { chromium } = await import(process.env.YAS_QA_PLAYWRIGHT_MODULE || 'playwright')
const output = (process.env.YAS_RAG_OUTPUT_DIR || '.qa/xiaoy-rag-stage-6') + '/stage6-browser'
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
    await reset()
    await ask('眼线怎么画？')
    const detail=await ask('再讲详细一点。')
    await check('detail',detail.intent==='beauty_knowledge' && /眼线/.test(detail.content)
      && await answer.locator('.xiaoy-sources a').first().isVisible() && !detail.ids.length)
    await reset()
    const list=await ask('我是油皮，推荐粉底液，预算600。')
    await check('catalog',list.ids.length>=2 && list.ids.join()===list.taskState.dialogue.displayed.join(),{ids:list.ids})
    const fact=await ask('第二款规格是什么？')
    await check('second',fact.intent==='product_fact' && fact.taskState.focusProducts.join()===list.ids[1] && /规格|容量|净含量|毫升|ml/i.test(fact.content))
    const comparison=await ask('对比前两款。')
    await check('comparison',comparison.intent==='product_comparison' && comparison.taskState.focusProducts.join()===list.ids.slice(0,2).join(),{ids:comparison.taskState.focusProducts})
    await ask('换成气垫。')
    const changed=await ask('预算降低到300。')
    const c=changed.taskState.conditions
    await check('budget',c.budget===300 && c.skin==='油皮' && c.category==='气垫')
    const pause=await ask('先不聊这个。')
    await ask('眼线怎么画？')
    const resume=await ask('继续刚才的推荐，预算改成400。')
    await check('resume',pause.taskState.status==='paused' && resume.taskState.taskId===changed.taskState.taskId
      && resume.taskState.conditions.budget===400 && resume.taskState.conditions.category==='气垫')
    const other=await ask('改为给朋友推荐粉底液。')
    await check('isolate',other.taskState.subject==='other' && !other.taskState.conditions.skin && !other.taskState.conditions.budget
      && !other.body.messages.length && !other.body.visualAnalysis && !Object.keys(other.body.profile).length
      && !other.body.taskState.focusProducts.length && !other.body.taskState.suspended && !other.body.taskState.conditions.skin)
    const friend=await ask('她是油皮，预算200。')
    await check('friend',friend.taskState.conditions.budget===200 && friend.taskState.subject==='other' && !Object.keys(friend.body.profile).length)
    await reset()
    const absent=await ask('第二款怎么样？')
    await check('cleared',absent.answerMode==='clarification' && !absent.ids.length && !absent.taskState.focusProducts.length)
    await reset()
    const question=await ask('我想买粉底液。')
    const skip=await ask('跳过肤质。')
    await check('skip',question.guidedQuestion && skip.taskState.conditions.skinSkipped && !skip.guidedQuestion)
    assert.deepEqual(calls,[])
    zhipu.configured=true
    const blocked=await ask('请联网查今天的股票价格。')
    const local=await ask('不要查天气，教我化妆刷怎么洗。')
    const veto=await ask('不要联网查最新粉底价格。')
    await check('blocked',blocked.intent==='off_topic' && local.intent==='beauty_knowledge' && /刷/.test(local.content)
      && veto.taskState.conditions.networkDenied && !calls.length,{calls:[...calls]})
    await reset()
    const fallback=await ask('眼线怎么画？')
    await check('mock',calls.includes('model') && fallback.answerMode==='knowledge' && /眼线/.test(fallback.content),{calls:[...calls]})
    zhipu.configured=false
    await reset()
    await ctx.setOffline(true)
    await submit('我是油皮，推荐粉底液，预算600。')
    await answer.filter({hasText:'网络不可用'}).waitFor()
    await check('offline',await answer.locator('.xiaoy-product').count()>0)
    await ctx.setOffline(false)
    await reset()
    await page.route('**/api/assistant',route=>route.abort(),{times:1})
    await submit('眼线怎么画？')
    await button('重试这次追问').waitFor()
    const retry=await ask()
    await check('retry',retry.taskState.revision===1 && /眼线/.test(retry.content) && await page.locator('.xiaoy-message.user').count()===1)
    await reset()
    let release, arrived, delivered
    const settled=new Promise(resolve=>{delivered=resolve})
    const gate=new Promise(resolve=>{release=resolve})
    const held=new Promise(resolve=>{arrived=resolve})
    await page.route('**/api/assistant',async route=>{
      const response=await route.fetch()
      arrived()
      await gate
      await route.fulfill({response})
      delivered()
    },{times:1})
    await submit('我是油皮，推荐粉底液，预算600。')
    await held
    await reset()
    await ask('眉毛怎么画？')
    // A reset aborts the old fetch. Chrome may never emit a response for it.
    release()
    await settled
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
    const follow=await ask('再详细一点。')
    await check('late',follow.body.taskState.dialogue.topic==='眉毛' && !follow.body.taskState.conditions.skin
      && !follow.body.taskState.focusProducts.length && /眉/.test(follow.content) && !/粉底液/.test(await page.locator('.xiaoy-messages').innerText()))
    assert.deepEqual(errors,[])
    assert(calls.every(name=>name==='model'))
    await ctx.close()
  }
} finally {
  await writeFile(output+'/results.json',JSON.stringify({browser:browser?.version(),results},null,2))
  await browser?.close()
  await app.close()
}
console.log({executed:results.length,passed:results.filter(r=>r.pass).length,failed:results.filter(r=>!r.pass)})
assert(results.length===30 && results.every(r=>r.pass))
