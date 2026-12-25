import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import '../../scripts/xiaoy-rag-isolate.cjs'
const require = createRequire(resolve('package.json'))
const { buildApp } = require('./server/app.cjs')
const { loadConfig } = require('./server/config.cjs')
const engines = await import(process.env.YAS_QA_PLAYWRIGHT_MODULE || 'playwright')
const engine = process.env.YAS_BROWSER || 'chromium'
const config = loadConfig({NODE_ENV:'production',ZHIPU_API_KEY:''})
const app = await buildApp({config,logger:false,providers:{weather:{configured:false},zhipu:{configured:false}}})
const report = []
const measure = process.argv.includes('--measure')
let browser
try {
  const base = await app.listen({host:'127.0.0.1',port:0})
  browser = await engines[engine].launch({headless:true, executablePath:process.env.YAS_QA_BROWSER_EXECUTABLE ||
    (engine==='chromium'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined)})
  for(const width of measure?[1440,1440,1440]:[1440,360]) {
    const ctx = await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'})
    const row = {width,engine,version:browser.version(),requests:[],errors:[],checks:[]}
    report.push(row)
    await ctx.route('**/*', r=>r.request().url().startsWith(base+'/')?r.continue():r.fulfill({body:''}))
    const page=await ctx.newPage()
    page.on('console',m=>{ if(m.type()==='error') row.errors.push('console-error') })
    page.setDefaultTimeout(12000)
    page.on('pageerror',e=>row.errors.push(e.name))
    page.on('request',r=>row.requests.push([r.method(),new URL(r.url()).pathname.replace(/plan-[\da-f-]+/,'plan')]))
    await page.addInitScript(noGl=>{
      if(noGl)Object.defineProperty(window,'WebGLRenderingContext',{value:undefined})
      window.lab={cls:0,long:[],lcp:null}
      for(const type of ['layout-shift','longtask','largest-contentful-paint']){
        if(PerformanceObserver.supportedEntryTypes.includes(type))new PerformanceObserver(list=>{
          for(const e of list.getEntries()){
            if(type==='layout-shift'&&!e.hadRecentInput)window.lab.cls+=e.value
            if(type==='longtask')window.lab.long.push(e.duration)
            if(type==='largest-contentful-paint')window.lab.lcp=e.startTime
          }
        }).observe({type,buffered:true})
      }
    },!measure && width===360)
    const check=(id,value)=>{row.checks.push({id,pass:!!value});assert(value,id)}
    const button=name=>page.getByRole('button',{name,exact:true}).filter({visible:true}).first()
    const stamp=()=>page.evaluate(()=>performance.now())
    assert.equal((await page.goto(base,{waitUntil:'domcontentloaded'})).status(),200)
    if(!measure){
      const disclosure=page.getByText('隐私、删除与第三方服务',{exact:true})
      await disclosure.focus()
      await page.keyboard.press('Enter')
      check('privacy',await page.locator('.footer-information details[open]').count()===1)
      await page.keyboard.press('Enter')
      check('closed',!await page.locator('.footer-information details[open]').count())
      check('defer-3d',!row.requests.some(([,url])=>/three\.module|beauty-shop-3d/.test(url)))
    }
    if(!measure && width===360){
      await button('进入 3D 美妆店').click()
      await page.getByText(/3D 暂不可用/).waitFor()
      check('fallback',await page.locator('.makeup-table-category').count()===8)
    }
    await page.locator('.brand-opening').waitFor({state:'hidden'})
    await button('开始面部分析').waitFor()
    row.home=await stamp()
    if(await button('打开导航').isVisible()) await button('打开导航').click()
    const start=await stamp()
    await button('小Y智能选妆').click()
    await page.getByLabel('向小Y描述你的需求').waitFor()
    row.assistant=(await stamp())-start
    const work=await stamp()
    if(await page.locator('.makeup-panel-toggle').isVisible())await page.locator('.makeup-panel-toggle').click()
    const total=page.getByLabel('整套总预算（元）')
    await total.waitFor()
    row.workbench=(await stamp())-work
    if(!measure){
      await page.locator('.condition-card').filter({hasText:'肤质'}).locator('select').selectOption('油皮')
      await total.fill('500')
      const post=async(name,suffix)=>{
        await button(name).click({trial:true})
        const [res]=await Promise.all([
          page.waitForResponse(r=>r.url().startsWith(base+'/api/')&&r.url().endsWith(suffix)),
          button(name).click(),
        ])
        assert.equal(res.status(),200)
        assert(!/visualAnalysis|productPreferences":\[\{|data:image/.test(res.request().postData()))
        const data=await res.json()
        if(data.status==='conflict')await page.locator('.plan-overview [role=alert]').waitFor()
        else await page.locator('.plan-overview strong').filter({hasText:'第 '+data.plan.version+' 版'}).waitFor()
        return data
      }
      const {plan}=await post('创建我的妆容方案','/makeup-plans')
      const view=page.getByTestId('makeup-plan-result')
      await view.waitFor()
      check('local',plan.sourceMode==='local'&&plan.steps.length===7&&plan.budgetSummary.totalCents<=50000&&plan.candidateEvidence.length)
      await page.locator('.makeup-plan-product').first().click()
      await button('关闭详情').waitFor()
      check('rights',await page.locator('a.source-contact-link:visible').count()>=1)
      await button('关闭详情').click()
      await page.getByLabel('新整套预算').fill('400')
      const second=await post('重新核算预算','/adjust')
      check('budget',second.plan.version===plan.version+1&&second.plan.budgetSummary.totalCents<=40000)
      await button('锁定底妆').click()
      const edit=await post('改为日常唇色','/adjust')
      check('atomic',edit.plan.version===second.plan.version+1&&edit.preservedSteps.length===6&&edit.changes[0].stepId==='lips')
      await page.getByLabel('新整套预算').fill('1')
      const conflict=await post('重新核算预算','/adjust')
      check('conflict',conflict.status==='conflict'&&conflict.plan.id===edit.plan.id&&(await view.innerText()).includes('第 '+edit.plan.version+' 版'))
      check('geometry',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
      row.storage=await page.evaluate(async()=>({local:Object.keys(localStorage),session:Object.keys(sessionStorage),
        idb:(await indexedDB.databases?.())?.length,cache:(await caches.keys()).length}))
      check('no-photo',!row.requests.some(([,url])=>/mediapipe|\.wasm|\/models\/|face-reconstruction/i.test(url)))
    }
    await button('回到首页').click()
    await button('开始面部分析').waitFor()
    const face=await stamp()
    await button('开始面部分析').click()
    await page.getByRole('checkbox',{name:/当前浏览器本地/}).waitFor()
    row.face=(await stamp())-face
    if(!measure){
      await page.getByText(/本次部署未启用/).first().waitFor()
      check('disabled',await page.getByLabel('选择人脸照片').isDisabled())
      check('clean',!row.errors.length)
    }
    if(!measure && engine==='chromium' && width===1440){
      await button('返回首页').click()
      await button('进入 3D 美妆店').click()
      await page.locator('.beauty-shop-frame').scrollIntoViewIfNeeded()
      await page.locator('.beauty-shop-stage[data-stage=shop]').waitFor()
      check('opt-in',row.requests.some(([,url])=>url.includes('three.module')))
      await button('返回二维化妆桌').click()
      await button('进入 3D 美妆店').waitFor()
      check('release',!await page.locator('.beauty-shop-frame').count()&&!row.errors.length)
    }
    Object.assign(row,await page.evaluate(()=>({...window.lab,waterfall:performance.getEntriesByType('resource').map(e=>[new URL(e.name).pathname,e.startTime,e.duration,e.encodedBodySize])})))
    await ctx.close()
  }
} finally {
  await browser?.close()
  await app.close()
  await writeFile(resolve(process.env.YAS_RAG_OUTPUT_DIR,engine+(measure?'-lab':'-browser')+'.json'),JSON.stringify(report,null,2),{flag:'wx'})
  console.log(report.map(({requests,waterfall,...r})=>r))
}
