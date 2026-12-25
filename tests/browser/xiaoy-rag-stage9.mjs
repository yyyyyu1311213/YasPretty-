import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
const require = createRequire(import.meta.url)
require('dotenv').config = () => ({ parsed: {} })
const { buildApp } = require('../../server/app.cjs')
const { loadConfig } = require('../../server/config.cjs')
const { chromium } = await import(process.env.YAS_QA_PLAYWRIGHT_MODULE || 'playwright')
const output = (process.env.YAS_RAG_OUTPUT_DIR || '.qa/xiaoy-rag-stage-9') + '/stage9-browser'
await mkdir(output, { recursive: true })
const calls = []
const fail = name => async () => { calls.push(name); throw Error('synthetic failure') }
const zhipu = { configured: false, modelName: 'synthetic', chat: fail('model'), search: fail('search') }
const config = loadConfig({ NODE_ENV: 'production', ZHIPU_API_KEY: '', AI_RATE_LIMIT_MAX: 1000, AI_DAILY_LIMIT: 10000 })
const app = await buildApp({ config, logger: false, providers: { zhipu, weather: { configured: true, forecast: fail('weather') } } })
// Standalone component test: synthetic categories, no photo or geometry.
const { build } = await import('vite')
const fixture = await build({ logLevel:'error', build:{write:false,rollupOptions:{input:'qa-entry'}},plugins:[{
  name:'stage9-visual-fixture',
  resolveId(id){ if(id==='qa-entry') return process.cwd().replaceAll('\\','/')+'/qa-entry.jsx' },
  load(id){ if(id.endsWith('/qa-entry.jsx')) return `
    import { createRoot } from 'react-dom/client'
    import { useState } from 'react'
    import { VisualAnalysisContext } from './src/features/assistant/components/XiaoYAssistant'
    import { buildVisualAnalysisContext, correctVisualFeature } from './src/contracts/visualAnalysis'
    function Preview() {
      const [value,setValue]=useState(()=>buildVisualAnalysisContext([
        {id:'eyes',code:'round',source:'geometry'}
      ],{},{issues:['照片可能模糊']}))
      return <VisualAnalysisContext visualAnalysis={value}
        onCorrect={(id,code)=>setValue(correctVisualFeature(value,id,code))}
        onClear={()=>setValue(null)} />
    }
    createRoot(document.getElementById('root')).render(<Preview/>)
  ` }
}]})
const js=fixture.output.find(f=>f.isEntry).code
const css=fixture.output.filter(f=>f.fileName.endsWith('.css')).map(f=>f.source).join('\n')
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
    page.on('console',m=>{ if (m.type()==='error' && !m.text().includes('INFO: Created TensorFlow Lite')) errors.push('console-error') })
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
    async function ask(q) {
      const pending = page.waitForResponse(r => r.url()===base+'/api/assistant')
      await submit(q)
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
    const planView=page.getByTestId('makeup-plan-result')
    const overview=page.locator('.plan-overview')
    const record=async(id,pass)=>{results.push({width,id,pass:Boolean(pass && await geometry())})}
    const create=async budget=>{
      await page.getByLabel('整套总预算（元）').fill(String(budget))
      const pending=page.waitForResponse(r=>r.url()===base+'/api/makeup-plans')
      await button('创建我的妆容方案').click()
      const response=await pending
      assert.equal(response.status(),200)
      const {plan}=await response.json()
      await planView.waitFor()
      await overview.getByText(/当前方案/).waitFor()
      return plan
    }
    zhipu.configured=true
    const key='yaspretty-xiaoy-memory-v1'
    const saved=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key))?.value,key)
    const memory=page.locator('.xiaoy-memory')
    await memory.locator('summary').click()
    await record('memory-empty-by-default',await page.evaluate(()=>localStorage.getItem('yaspretty-xiaoy-memory-v1')===null))
    const memorySelect=memory.getByLabel('记忆项目')
    const valueSelect=memory.getByLabel('本人确认的内容')
    await memorySelect.selectOption('skin')
    await valueSelect.selectOption('油皮')
    await memory.getByRole('button',{name:'确认保存此项30天'}).click()
    await record('memory-explicit-save',await memory.innerText().then(t=>t.includes('自述肤质 · 油皮')&&t.includes('30天后过期')))
    await valueSelect.selectOption('干皮')
    await memory.getByRole('button',{name:'确认保存此项30天'}).click()
    await record('memory-edit-in-place',await memory.locator('li').filter({hasText:'自述肤质'}).count()===1&&await memory.innerText().then(t=>t.includes('自述肤质 · 干皮')))
    await memory.getByRole('button',{name:'删除记忆干皮'}).click()
    await record('memory-remove-entry',await memory.locator('li').count()===0)
    await valueSelect.selectOption('油皮')
    await memory.getByRole('button',{name:'确认保存此项30天'}).click()
    await reset()
    const friendMemory=await ask('帮朋友推荐粉底液')
    await record('other-person-memory-isolated',friendMemory.body.profile.skin===undefined&&friendMemory.body.productPreferences===undefined&&friendMemory.taskState.subject==='other')
    await record('other-person-management-hidden',!await memory.locator('li,button,summary').count())
    await reset()
    await memory.locator('summary').click()
    const ownMemory=await ask('推荐一款粉底液')
    await record('self-memory-applied',ownMemory.body.profile.skin==='油皮')
    await record('no-legacy-profile-copy',await page.evaluate(()=>!JSON.parse(localStorage.getItem('yaspretty-xiaoy-profile-v1')).value.skin))
    const feedback=page.locator('.xiaoy-feedback').first()
    if(await feedback.count()){
      await feedback.locator('summary').click()
      await feedback.getByRole('button',{name:/确认保存“更偏好”/}).click()
    }
    await record('product-feedback-saved',await page.evaluate(()=>JSON.parse(localStorage.getItem('yaspretty-xiaoy-memory-v1')||'{}').value?.feedback?.some(x=>x.type==='product'&&x.value==='prefer')))
    const selected=await ask('推荐一款粉底液')
    await record('only-product-feedback-sent',selected.body.useSiteRules && selected.body.productPreferences?.length===1 && !JSON.stringify(selected.body).includes('expiresAt'))
    const plan=await create(1000)
    await record('station-rules',plan.sourceMode==='local' && plan.inputsSnapshot.userProfile.productPreferences?.length===1 && calls.length===0)
    const planFeedback=planView.locator('.xiaoy-feedback')
    await planFeedback.locator('summary').click()
    await planFeedback.getByRole('button',{name:'确认保存“有帮助”'}).click()
    await record('plan-feedback-local',(await saved()).feedback.some(entry=>entry.type==='plan' && entry.targetId===plan.id))
    const again=await ask('推荐一款粉底液')
    await record('no-plan-feedback-transmission',again.body.productPreferences?.length===1 && !JSON.stringify(again.body).includes('helpful'))
    const another=await ctx.newPage()
    await another.goto(page.url())
    await another.locator('.brand-opening').waitFor({state:'hidden'})
    if (await another.getByRole('button',{name:'打开导航'}).isVisible()) await another.getByRole('button',{name:'打开导航'}).click()
    await another.getByRole('button',{name:'小Y智能选妆',exact:true}).filter({visible:true}).first().click()
    await another.locator('.xiaoy-memory summary').filter({hasText:'（3）'}).waitFor()
    await memory.getByRole('button',{name:'撤回并清除全部记忆'}).click()
    await another.locator('.xiaoy-memory summary').filter({hasText:'（0）'}).waitFor()
    await planView.waitFor({state:'detached'})
    await record('withdraw-other-tab',!(await saved()) && !(await planView.count()))
    await another.close()
    const after=await ask('推荐粉底液')
    await record('no-reuse',!after.body.productPreferences && !after.body.profile.skin && !after.body.useSiteRules)
    await reset()
    await memory.getByRole('button',{name:'确认保存此项30天'}).click()
    await page.reload()
    await memory.locator('summary').filter({hasText:'（1）'}).waitFor()
    await record('reload',await page.locator('.xiaoy-profile').innerText().then(t=>t.includes('油皮')))
    await memory.locator('summary').click()
    await memory.getByRole('button',{name:'撤回并清除全部记忆'}).click()
    await record('memory-withdrawal',!(await saved()))
    await button('回到首页').click()
    await button('开始面部分析').click()
    const consent=page.getByRole('checkbox',{name:/当前浏览器本地/})
    const file=page.getByLabel('选择人脸照片')
    await consent.waitFor()
    await record('consent-required',await file.isDisabled())
    await consent.check()
    const beforeUpload=[]
    page.on('request',r=>{if(r.method()==='POST')beforeUpload.push(r.url())})
    const bytes=await page.evaluate(()=>{
      const c=document.createElement('canvas')
      c.width=c.height=360
      return c.toDataURL().split(',')[1]
    })
    await file.setInputFiles({name:'blank.png',mimeType:'image/png',buffer:Buffer.from(bytes,'base64')})
    await page.locator('.face-error[role=alert]').waitFor({timeout:30000})
    await record('local-no-face',(await page.locator('.face-error[role=alert]').innerText()).includes('没有检测到人脸')&&!beforeUpload.length)
    await consent.uncheck()
    await record('consent-withdrawal',await file.isDisabled()&&!await page.locator('.face-stage').count())
    await page.route(base+'/visual-test',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset=utf-8><div id=root></div>'}))
    await page.goto(base+'/visual-test')
    await page.addStyleTag({content:css})
    await page.addScriptTag({type:'module',content:js})
    const visual=page.locator('.xiaoy-visual-context')
    await visual.waitFor()
    await record('quality-block',!(await visual.locator('.xiaoy-visual-context__prompts').count()))
    await page.getByLabel('纠正偏圆眼型').selectOption('almond')
    await record('correct', (await visual.innerText()).includes('杏仁眼 · 本人修正') && (await visual.innerText()).includes('杏仁眼怎么画'))
    await button('清除视觉分析上下文').click()
    await record('clear-visual',!await visual.count() && !await saved())
    await record('runtime',errors.length===0)
    await ctx.close()
  }
} finally {
  await browser?.close(); await app.close()
  await writeFile(output+'/results.json',JSON.stringify(results,null,2))
}
const failed=results.filter(x=>!x.pass)
console.log({executed:results.length,passed:results.length-failed.length,failed})
if(failed.length || results.length!==48)process.exitCode=1
