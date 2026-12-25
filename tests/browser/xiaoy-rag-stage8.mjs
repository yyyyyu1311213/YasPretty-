import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
const require = createRequire(import.meta.url)
require('dotenv').config = () => ({ parsed: {} })
const { buildApp } = require('../../server/app.cjs')
const { loadConfig } = require('../../server/config.cjs')
const { chromium } = await import(process.env.YAS_QA_PLAYWRIGHT_MODULE || 'playwright')
const output = (process.env.YAS_RAG_OUTPUT_DIR || '.qa/xiaoy-rag-stage-8') + '/stage8-browser'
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
    const planView=page.getByTestId('makeup-plan-result')
    const overview=page.locator('.plan-overview')
    const record=async(id,pass)=>{results.push({width,id,pass:Boolean(pass && await geometry())})}
    const skin=page.locator('.condition-card').filter({hasText:'肤质'}).locator('select')
    const total=page.getByLabel('整套总预算（元）')
    const prefs=page.locator('.xiaoy-profile')
    await skin.selectOption('油皮')
    await total.fill('1000')
    const before=await prefs.innerText()
    const screenshotQuery='排除雅诗兰黛和Dior的产品 给我推荐粉底液'
    const fromForm=await ask(screenshotQuery)
    await check('form-to-chat',before.includes('油皮')&&before.includes('1000')&&!fromForm.guidedQuestion&&
      fromForm.ids.length>0&&fromForm.ids.every(id=>!['estee-lauder-double-wear','dior-forever-matte'].includes(id))&&
      fromForm.taskState.conditions.excludedBrands.length===2&&fromForm.taskState.conditions.skin==='油皮'&&
      fromForm.taskState.conditions.budget===1000,{skin:fromForm.body.profile.skin,budget:fromForm.body.profile.budget,asked:!!fromForm.guidedQuestion,ids:fromForm.ids})
    const formSelect=label=>page.locator('.condition-card').filter({hasText:label}).locator('select')
    await formSelect('风格').selectOption('精致')
    await formSelect('场景').selectOption('通勤')
    await page.getByLabel('单品上限（元）').fill('200')
    const limited=await ask('继续推荐粉底液')
    await record('item-cap',!limited.ids.length&&!limited.guidedQuestion&&limited.taskState.conditions.itemBudget===200&&limited.taskState.conditions.totalBudget===1000)
    await page.getByLabel('单品上限（元）').fill('')
    const corrected=await ask('我是干皮，预算改为800，想要奶油肌，推荐一款粉底液')
    await record('chat-correction',await skin.inputValue()==='干皮'&&await total.inputValue()==='800'&&
      await formSelect('妆效').inputValue()==='奶油肌'&&await formSelect('风格').inputValue()==='精致'&&
      await formSelect('场景').inputValue()==='通勤'&&corrected.taskState.conditions.excludedBrands.length===2)
    await skin.selectOption('油皮')
    await total.fill('1000')
    const correctedAgain=await ask('继续推荐粉底液')
    await record('form-correction',correctedAgain.body.profile.skin==='油皮'&&correctedAgain.taskState.conditions.skin==='油皮'&&
      correctedAgain.taskState.conditions.budget===1000&&correctedAgain.ids.length>0&&!correctedAgain.guidedQuestion)
    const generatedRequest=page.waitForResponse(r=>r.url()===base+'/api/makeup-plans')
    await button('创建我的妆容方案').click()
    const planResponse=await generatedRequest
    const controlledPlan=(await planResponse.json()).plan
    await planView.waitFor()
    await record('chat-to-plan',controlledPlan.inputsSnapshot.userProfile.excludedBrands.length===2&&
      controlledPlan.inputsSnapshot.userProfile.skinType==='油皮'&&controlledPlan.inputsSnapshot.userProfile.budgetTotal===1000&&
      !controlledPlan.candidateEvidence.some(e=>['estee-lauder-double-wear','dior-forever-matte'].includes(e.productId)))
    const friendRequest=await ask('给朋友推荐粉底液')
    await record('no-personal-form-on-friend',!friendRequest.body.profile.skin&&!friendRequest.body.profile.budget&&
      !friendRequest.body.taskState?.conditions?.skin&&!!friendRequest.guidedQuestion&&await skin.inputValue()==='unknown'&&await total.inputValue()==='')
    await reset()
    await skin.selectOption('油皮')
    await total.fill('1000')
    await ctx.setOffline(true)
    await submit(screenshotQuery)
    await answer.getByText(/网络不可用/).first().waitFor()
    await record('form-offline',await answer.locator('.xiaoy-product').count()>0&&!/容易出油|雅诗兰黛|Dior|Estée Lauder/.test(await answer.innerText()))
    await ctx.setOffline(false)
    await reset()
    const missingSkin=await ask(screenshotQuery)
    await skin.selectOption('油皮')
    await total.fill('1000')
    const supplied=await ask('继续推荐粉底液')
    await record('supply-after-question',!!missingSkin.guidedQuestion&&!supplied.guidedQuestion&&supplied.ids.length>0&&supplied.taskState.conditions.excludedBrands.length===2)
    await reset()
    await ask('我是干皮，预算500，推荐粉底液')
    await skin.selectOption('unknown')
    await total.fill('')
    const cleared=await ask('给我推荐粉底液')
    await record('form-clear',!cleared.body.profile.skin&&!cleared.body.profile.budget&&!!cleared.guidedQuestion)
    await reset()
    const single=await ask('我是油皮，预算1000元，只推荐一款粉底液')
    await record('one',single.ids.length===1&&single.taskState.focusProducts.length===1)
    const swapped=await ask('换一款')
    await record('swap',swapped.ids.length===1&&swapped.ids[0]!==single.ids[0])
    const two=await ask('给我两款比较')
    await record('two',two.ids.length===2)
    const none=await ask('预算200元，只推荐一款粉底液')
    await record('empty',!none.ids.length&&none.content.includes('没有找到'))
    const short=await ask('预算200元，给我两款粉底液比较')
    await record('shortfall',short.ids.length===0&&/没有找到|没有符合|不足/.test(short.content))
    await reset()
    const strict=await ask('我是油皮，预算200，只推荐一款粉底液')
    const cushion=await ask('同条件换成气垫')
    await record('category-correction',!strict.ids.length&&cushion.ids.length===1&&cushion.taskState.conditions.skin==='油皮'&&cushion.taskState.conditions.budget===200&&cushion.taskState.conditions.category==='气垫')
    await reset()
    const pair=await ask('油皮，预算1000推荐一款粉底液，再给一个备选')
    await record('main-backup',pair.ids.length===2&&pair.content.includes('主选')&&pair.content.includes('备选'))
    const excluded=await ask('排除雅诗兰黛和Dior')
    const released=await ask('取消排除雅诗兰黛')
    await record('release-one',excluded.taskState.conditions.excludedBrands.length===2&&released.taskState.conditions.excludedBrands.join('')==='Dior'&&!excluded.ids.some(id=>pair.ids.includes(id))&&released.ids[0]===pair.ids[0])
    const friend=await ask('给朋友设计一套干皮通勤妆容方案')
    await record('other-subject',friend.plan?.inputsSnapshot.userProfile.skinType==='干皮'&&friend.plan.inputsSnapshot.userProfile.budgetTotal===0&&!friend.body.currentPlan&&!friend.body.visualAnalysis&&friend.plan.context.subject==='other'&&await planView.isVisible())
    await reset()
    const lesson=await ask('眼影怎么画，只要教程，不要推荐商品')
    await record('tutorial',!lesson.ids.length)
    await reset()
    const absent=await ask('修改第二步')
    await record('clarify',!absent.plan&&absent.answerMode==='clarification')
    await reset()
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
    const edit=async name=>{
      const pending=page.waitForResponse(r=>r.url().endsWith('/adjust'))
      await button(name).click()
      const response=await pending, body=await response.json()
      assert.equal(response.status(),200,JSON.stringify(body.error))
      await page.waitForFunction(()=>!document.querySelector('.makeup-plan-submit')?.disabled)
      return body
    }
    await page.getByLabel('底妆限价（元）').fill('150')
    await page.getByLabel('可用时间（分钟）').fill('10')
    const low=await create(300)
    await record('total-and-gap',low.budgetSummary.totalCents<=30000&&low.budgetSummary.gapSteps.length>0&&low.inputsSnapshot.makeupRequest.photoEnabled===false)
    const baseStep=low.steps.find(s=>s.id==='base')
    const basePrices=[baseStep.primaryProductId,...baseStep.alternativeProductIds].map(id=>low.candidateEvidence.find(e=>e.productId===id)?.priceRecord?.amount)
    await record('base-only-cap',low.inputsSnapshot.userProfile.baseBudget===150&&low.inputsSnapshot.userProfile.itemBudget===undefined&&basePrices.every(v=>v>0&&v<=150))
    const card=page.locator('.makeup-plan-product').first()
    const hasPrice=(await card.innerText()).includes('参考价')
    await card.click()
    await button('关闭详情').waitFor()
    await record('detail',hasPrice&&await button('关闭详情').isVisible())
    await button('关闭详情').click()
    await page.getByLabel('底妆限价（元）').fill('')
    const generated=await create(500)
    await record('primary-alternative',(await planView.innerText()).includes('主选')&&await planView.locator('.plan-switch').count()>0)
    const actual=generated.steps.find(s=>s.alternativeProductIds.length)
    const replaced=await edit('切换为'+actual.category+'备选 1')
    await record('select-alternative',replaced.status==='adjusted'&&replaced.plan.steps.find(s=>s.id===actual.id).primaryProductId===actual.alternativeProductIds[0]&&replaced.plan.budgetSummary.totalCents<=50000)
    const lip=await edit('改为日常唇色')
    await record('only-lips',lip.status==='adjusted'&&lip.changes.length===1&&lip.changes[0].stepId==='lips'&&lip.preservedSteps.length===6)
    await button('锁定底妆').click()
    await page.getByLabel('新整套预算').fill('1')
    const conflict=await edit('重新核算预算')
    await record('conflict',conflict.status==='conflict'&&conflict.plan.id===lip.plan.id)
    await button('解除锁定底妆').click()
    const chatEdit=await ask('把这套妆的眼影去掉')
    await record('chat-sync',chatEdit.plan?.version===lip.plan.version+1&&chatEdit.plan.steps.find(s=>s.id==='eyes-brows').omittedActions.includes('眼影')&&(await overview.innerText()).includes('第 '+chatEdit.plan.version+' 版'))
    await planView.locator('.plan-step-sources summary').nth(1).click()
    await record('source',await planView.locator('.plan-step-sources').nth(1).locator('a').count()>0)
    await page.screenshot({path:output+'/'+width+'-plan.png'})
    const joint=chatEdit.plan.steps.filter(s=>s.alternativeProductIds.length).slice(0,2)
    if(joint.length===2){
      await overview.locator('details summary').click()
      for(const item of joint)await page.getByLabel('组合替换'+item.category).selectOption({index:1})
      const applied=await edit('核算并应用组合替换')
      await record('joint',applied.status==='conflict'?applied.plan.id===chatEdit.plan.id:applied.plan.budgetSummary.totalCents<=50000&&joint.every(item=>applied.plan.steps.find(s=>s.id===item.id).primaryProductId===item.alternativeProductIds[0]))
    }else await record('joint',false)
    await page.route('**/api/makeup-plans/*/adjust',route=>route.fulfill({status:503,json:{error:{message:'模拟调整失败'}}}),{times:1})
    await button('底妆改柔雾').click()
    await button('重试本次调整').waitFor()
    await record('failure-keeps-plan',await planView.isVisible() && (await overview.innerText()).includes('模拟调整失败'))
    const retry=await edit('重试本次调整')
    await record('retry',retry.status==='adjusted')
    await page.route('**/api/makeup-plans',async route=>{await new Promise(r=>setTimeout(r,600));await route.fulfill({status:503,json:{error:{message:'过期结果'}}}).catch(()=>{})},{times:1})
    await button('创建我的妆容方案').click()
    await button('取消请求').click()
    await page.waitForTimeout(720)
    await record('cancel',await planView.isVisible() && !(await page.locator('.xiaoy-page').innerText()).includes('过期结果'))
    await reset()
    await record('restart',!await planView.count())
    const old=await create(500)
    const next=await edit('改为日常唇色')
    const stale=await ctx.request.post(base+'/api/makeup-plans/'+old.id+'/adjust',{data:{
      reference:{...old.context,id:old.id,version:old.version},type:'budget',value:0
    }})
    await record('stale-version',stale.status()===409&&next.status==='adjusted'&&(await overview.innerText()).includes('第 2 版'))
    const held=Promise.withResolvers(),release=Promise.withResolvers()
    await page.route('**/api/assistant',async route=>{
      const response=await route.fetch()
      held.resolve(await response.json())
      await release.promise
      await route.fulfill({response})
    },{times:1})
    await submit('把这套妆的眼影去掉')
    const delayed=await held.promise
    const newer=await create(300)
    release.resolve()
    await page.waitForFunction(()=>!document.querySelector('[aria-label="向小Y描述你的需求"]')?.disabled)
    await record('out-of-order',delayed.plan?.version===3&&newer.version===1&&(await overview.innerText()).includes('第 1 版')&&(await overview.innerText()).includes('300.00')&&(await answer.innerText()).includes('版本已变化'))
    await reset()
    zhipu.configured=true
    const fallback=await create(500)
    await record('provider-fallback',fallback.sourceMode==='local'&&calls.includes('model'))
    await record('runtime',errors.length===0)
    await ctx.close()
  }
} finally {
  await browser?.close(); await app.close()
  await writeFile(output+'/results.json',JSON.stringify(results,null,2))
}
const failed=results.filter(x=>!x.pass)
console.log({executed:results.length,passed:results.length-failed.length,failed})
if(failed.length || results.length!==76)process.exitCode=1
