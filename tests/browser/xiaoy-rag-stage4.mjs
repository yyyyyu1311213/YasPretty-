import assert from 'node:assert/strict'
import offers from '../../src/data/manual-offers.json' with {type:'json'}
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
const require = createRequire(import.meta.url)
require('dotenv').config = () => ({ parsed: {} })
const { buildApp } = require('../../server/app.cjs')
const { loadConfig } = require('../../server/config.cjs')
const { chromium } = await import(process.env.YAS_QA_PLAYWRIGHT_MODULE || 'playwright')
const output = (process.env.YAS_RAG_OUTPUT_DIR || '.qa/xiaoy-rag-stage-4') + '/stage4-browser'
await mkdir(output, { recursive: true })
const calls = []
const fail = name => async () => { calls.push(name); throw Error('synthetic failure') }
const zhipu = { configured: false, modelName: 'synthetic', chat: fail('model'), search: fail('search') }
const config = loadConfig({ NODE_ENV: 'production', ZHIPU_API_KEY: '', AI_RATE_LIMIT_MAX: 1000, AI_DAILY_LIMIT: 10000 })
const app = await buildApp({ config, logger: false, providers: { zhipu, weather: { configured: true, forecast: fail('weather') } } })
// Render real React components with synthetic history and geometry, never user photos.
const { build }=await import('vite')
const fixture=await build({logLevel:'error',build:{write:false,rollupOptions:{input:'qa-entry'}},plugins:[{
  name:'isolated-stage4-components',
  resolveId(id){ if(id==='qa-entry') return process.cwd().replaceAll('\\','/')+'/qa-entry.jsx' },
  load(id){ if(id.endsWith('/qa-entry.jsx')) return `
    import { createRoot } from 'react-dom/client'
    import { FaceProductMatches } from './src/features/visual-analysis/FaceProductMatches'
    import PlanResult from './src/features/makeup-plan/components/PlanResult'
    import { recommendProducts } from './src/features/assistant/assistantUtils'
    const id='retired-product'
    const plan={title:'历史方案',confidence:0,inputsSnapshot:{makeupRequest:{scene:'测试',wearHours:4}},
      steps:[{id:'base',primaryProductId:id,alternativeProductIds:[],reasons:[],cautions:[]}],limitations:[],candidateEvidence:[]}
    createRoot(document.getElementById('root')).render(<>
      <FaceProductMatches step={{id:'eyes'}} entry={{source:'geometry',code:'round'}} />
      <PlanResult plan={plan} />
      <output>{recommendProducts({budget:100},'100元以内推荐眉笔').map(p=>p.name).join('、')}</output>
    </>)
  ` },
}]})
const js=fixture.output.find(f=>f.isEntry).code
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

    const verify=async(id,ok)=>{
      const pass=!!ok && await geometry() && !errors.length
      results.push({id,width,pass})
      assert(pass,id+' / '+errors.join(','))
    }
    const nav=async name=>{
      if(await button('打开导航').isVisible()) await button('打开导航').click()
      if(name==='我的收藏') await page.getByRole('button',{name:/我的收藏/}).filter({visible:true}).first().click()
      else await button(name).click()
    }
    await nav('产品库')
    const cards=page.locator('.product-card')
    await cards.first().waitFor()
    await verify('目录',await cards.count()===111 && await page.locator('[data-product-id="fenty-pro-filtr"]').count()===1)
    const search=page.getByPlaceholder('搜索品牌、产品名、色号')
    await search.fill('薇诺娜水光裸肌素颜霜')
    await verify('素颜霜原图',await cards.count()===1 && await cards.locator('img').count()===1 && !(await cards.innerText()).includes('防晒乳'))
    await search.fill('盈亮元气霜')
    await verify('第四代展示资料图',await cards.count()===1 && await cards.locator('img').count()===1 && !(await cards.innerText()).includes('待核验'))
    await search.fill('3CE')
    for (const id of ['catalog-080','catalog-081']) await verify('独立卡片'+id,await page.locator('[data-product-id="'+id+'"] img').count()===1)
    await search.fill('精塑自动眉笔')
    if(width===360) await button('筛选条件').click()
    await page.locator('.filter-panel').getByRole('button',{name:'眉妆',exact:true}).click()
    if(await button('关闭筛选').isVisible()) await button('关闭筛选').click()
    await verify('搜索筛选',await cards.count()===1 && await cards.first().getAttribute('data-product-id')==='catalog-049')
    await cards.locator('.favorite-button').click()
    await cards.locator('.product-name').click()
    const dialog=page.getByRole('dialog')
    await dialog.getByText('备案与资料范围',{exact:true}).click()
    await verify('抽屉', (await dialog.innerText()).includes('2025014785'))
    await button('关闭详情').click()
    await dialog.waitFor({state:'hidden'})
    await nav('我的收藏')
    await page.locator('.favorite-name').waitFor()
    await verify('收藏',(await page.locator('.favorite-name').innerText()).includes('精塑自动眉笔'))
    for (const slug of ['catalog-049','nars-light-reflecting','catalog-072','laura-mercier-translucent','catalog-040','catalog-042','catalog-043','catalog-059','catalog-093','catalog-110']) {
      await page.goto(base+'/products/'+slug)
      await page.locator('.product-profile-page').waitFor()
      const links=page.locator('.official-product-link')
      const panelText=await page.locator('.product-profile-page').innerText()
      await verify(slug,await links.getAttribute('href')===offers[slug].url && panelText.includes(offers[slug].specification) && !/待核验|图片不可用|仅限身体/.test(panelText))
    }
    for(const [n,item,expected,excluded] of [
      [37,'1042651484723',/30g[\s\S]*89 元[\s\S]*云G妆网备字2017000880/,/防晒乳|SPF/],
      [72,'653519512729',/3g[\s\S]*49\.8 元/,/已恢复备案/],
      [41,'566663437612',/209 元[\s\S]*沪G妆网备字2026007150[\s\S]*3年/,/2021504316|柠檬籽/],
      [80,'584816954855',/单色腮红[\s\S]*5\.5g[\s\S]*粉状/,/好脸色多用膏/],
      [81,'628339199806',/好脸色多用膏[\s\S]*泥状/,/单色腮红|2024002101/],
    ]){
      await page.goto(base+'/products/catalog-0'+n)
      const panel=page.locator('.product-profile-page')
      await panel.getByText('备案与资料范围',{exact:true}).click()
      const link=panel.locator('.official-product-link')
      const text=await panel.innerText()
      await verify('版本和入口'+n,expected.test(text) && !excluded.test(text) && (item ? new URL(await link.getAttribute('href')).searchParams.get('id')===item : !await link.count()))
    }
    await verify('第四代图片可用',(await ctx.request.get(base+'/products/catalog-041/cover.webp')).status()===200)
    for(const id of ['fenty-pro-filtr','loreal-paris-single-eyeshadow']){
      await page.goto(base+'/products/'+id)
      await page.locator('.brand-opening').waitFor({state:'hidden'})
      await verify('商品页与图片可用'+id,await page.locator('.official-product-link').getAttribute('href')===offers[id].url && (await ctx.request.get(base+'/products/'+id+'/cover.webp')).status()===200)
    }
    await page.evaluate(()=>{
      localStorage.setItem('yaspretty-xiaoy-messages-v1',JSON.stringify({version:1,value:[
        {id:'synthetic',role:'assistant',content:'Fenty 旧链接 https://e.tb.cn/h.test',productIds:['fenty-pro-filtr'],sources:[{kind:'web',title:'旧入口',url:'https://e.tb.cn/h.test'}]},
        {id:'synthetic-41',role:'assistant',content:'丝芙兰柠檬籽元气霜',productIds:['catalog-041']},
        {id:'synthetic-37',role:'assistant',content:'薇诺娜焕亮修颜防晒乳 SPF50 89 元',productIds:['catalog-037']},
      ]}))
      localStorage.setItem('base-archive-collection',JSON.stringify({'fenty-pro-filtr':'想买','retired-product':'想买'}))
    })
    await page.reload()
    await page.locator('.brand-opening').waitFor({state:'hidden'})
    await nav('我的收藏')
    await verify('历史收藏',(await page.locator('.favorites-page').innerText()).includes('原记录已保留'))
    await nav('小Y智能选妆')
    await page.getByLabel('向小Y描述你的需求').waitFor()
    if(await page.locator('.makeup-panel-toggle').isVisible()) await page.locator('.makeup-panel-toggle').click()
    const chat=page.locator('.xiaoy-messages')
    await verify('旧对话',!(await chat.innerText()).includes('Fenty') && !await chat.locator('a,.xiaoy-product').count())
    await verify('旧版问答不套用新卡',(await chat.innerText()).split('旧版商品资料').length===4 && !/柠檬籽|89 元/.test(await chat.innerText()))
    await page.getByLabel('整套总预算（元）').fill('59')
    await page.locator('.condition-card').filter({hasText:'妆效'}).locator('select').selectOption({label:'哑光'})
    await button('创建我的妆容方案').click()
    await page.locator('.makeup-plan-evidence summary').click()
    const planText=await page.locator('.makeup-plan-result').innerText()
    await verify('无照片本地方案',await page.locator('.makeup-plan-step').count()===7 && !/null\s*小时|NaN|undefined|待核验/.test(planText))
    await verify('面部底妆43号', (await page.locator('.makeup-plan-step').nth(1).innerText()).includes('宝玑米素颜霜'))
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

    for(const [q,pattern,num] of [
      ['橘朵精塑自动眉笔备案信息是什么',/2025014783/,1],
      ['橘朵精塑自动眉笔02号备案编号',/2025014784/,0],
      ['橘朵精塑自动眉笔有其他SKU的购买链接吗',/补充具体/,0],
      ['橘朵精塑自动眉笔的购买链接',/淘宝购买链接/,1],
      ['罗拉玛希散粉购买链接',/淘宝购买链接/,1],
      ['宝玑米素颜霜购买链接',/淘宝购买链接/,1],
      ['油皮，推荐面部素颜霜，预算59元',/宝玑米/,1],
      ['超方瓶粉底液和持妆粉底液比较一下肤质',/混干皮/,2],
      ['3CE好脸色多用膏和单色腮红有什么区别',/泥状[\s\S]*粉状/,2],
      ['丝芙兰盈亮元气霜的历史参考价',/209元[\s\S]*淘宝参数截图[\s\S]*169 元/,1],
      ['丝芙兰柠檬籽元气霜购买链接',/补充具体/,0],
      ['薇诺娜水光裸肌素颜霜的备案编号',/云G妆网备字2017000880/,1],
      ['薇诺娜水光裸肌素颜霜历史参考价和规格',/30g[\s\S]*89元/,1],
      ['油皮，89元以内推荐薇诺娜素颜霜',/薇诺娜水光裸肌素颜霜/,1],
      ['推荐50元以内的橘朵睫毛膏',/钢管睫毛膏/,1],
      ['眉毛怎么画，顺便推荐眉笔',/配合上面的眉妆手法/,3],
      ['推荐不含酒精的眉笔',/完整成分表/,0],
      ['推荐100元以内的眉笔，不要橘朵',/双头六角眉笔/,1],
    ]){
      await button('重新开始').click()
      const r=await ask(q)
      const links=await answer.locator('a').evaluateAll(as=>as.map(a=>a.href))
      const body=await answer.innerText()
      await verify(q,pattern.test(body) && await answer.locator('.xiaoy-product').count()===num && !r.usedWebSearch &&
        (!q.includes('购买链接') || (num ? links.includes(offers[r.coverage[0].productIds[0]]?.url) : !links.length)))
    }
    await page.route(base+'/component-test',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset=utf-8><div id=root></div>'}))
    await page.goto(base+'/component-test')
    await page.addScriptTag({type:'module',content:js})
    await page.locator('output').waitFor()
    await verify('合成视觉资格',await page.locator('.face-product').count()===3 && !(await page.locator('body').innerText()).includes('钢管睫毛膏'))
    await verify('历史方案组件',!await page.locator('.makeup-plan-product').count() && (await page.locator('body').innerText()).includes('已暂停推荐'))
    await verify('本地推荐组件',(await page.locator('output').innerText()).includes('眉笔'))
    assert.deepEqual(calls,[])
    await ctx.close()
  }
} finally {
  await writeFile(output+'/results.json',JSON.stringify({browser:browser?.version(),results},null,2))
  await browser?.close()
  await app.close()
}
console.log({executed:results.length,businessPassed:results.filter(r=>r.pass).length})
