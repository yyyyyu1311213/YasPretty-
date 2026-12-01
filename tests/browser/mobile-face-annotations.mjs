import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'

const { chromium } = await import(process.env.YAS_QA_PLAYWRIGHT_MODULE || '../../.qa/playwright/node_modules/playwright/index.mjs')
const baseURL = process.env.YAS_QA_BASE_URL || 'http://127.0.0.1:5174'
const output = path.resolve('.qa/mobile-face-annotations')
await fs.mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true,
  ...(process.env.YAS_QA_BROWSER_EXECUTABLE ? { executablePath: process.env.YAS_QA_BROWSER_EXECUTABLE } : process.platform === 'win32' ? { executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' } : {}),
})

try {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(`${baseURL}/face-study`)
  await page.getByRole('heading', { name: '看见自己的面部轮廓' }).waitFor()
  await page.getByLabel('我同意在当前浏览器本地进行本次面部分析').check()
  await page.getByLabel('选择人脸照片').setInputFiles('public/assets/skin-guide/oily-skin.jpg')
  await page.getByText('面部重建完成', { exact: true }).waitFor({ timeout: 60000 })

  const stage = await page.locator('.face-stage').boundingBox()
  const labels = page.locator('.face-label--mobile')
  assert.equal(await labels.count(), 4)
  const texts = (await labels.allInnerTexts()).map((text) => text.trim())
  assert.deepEqual(texts.map((text) => text.split(' · ')[0]), ['眉形', '眼睛', '鼻翼', '唇形'])
  assert(texts.every((text) => text.length <= 14), 'mobile labels use concise values')
  for (const label of await labels.all()) {
    const box = await label.boundingBox()
    assert(box.x >= stage.x && box.x + box.width <= stage.x + stage.width, 'mobile labels stay inside the model canvas')
    assert(box.y >= stage.y && box.y + box.height <= stage.y + stage.height, 'mobile labels stay inside the model canvas')
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true)
  assert.deepEqual(errors, [])
  await page.locator('.face-stage').screenshot({ path: path.join(output, '360-result.png') })
  console.log('Mobile face annotations are concise, visible and contained in the model canvas.')
  await context.close()
} finally {
  await browser.close()
}
