import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'

const { chromium } = await import(process.env.YAS_QA_PLAYWRIGHT_MODULE || '../../.qa/playwright/node_modules/playwright/index.mjs')
const baseURL = process.env.YAS_QA_BASE_URL || 'http://127.0.0.1:5174'
const output = path.resolve('.qa/mobile-skin-guide')
await fs.mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true,
  ...(process.env.YAS_QA_BROWSER_EXECUTABLE ? { executablePath: process.env.YAS_QA_BROWSER_EXECUTABLE } : process.platform === 'win32' ? { executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' } : {}),
})

try {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(baseURL)
  await page.locator('.home-motion-stage.is-ready').waitFor()
  await page.locator('.skin-guide__card').first().scrollIntoViewIfNeeded()

  const cards = page.locator('.skin-guide__card')
  assert.equal(await cards.count(), 3)
  for (const card of await cards.all()) {
    const image = card.locator('.skin-guide__image')
    await image.evaluate((element) => element.decode())
    const cardBox = await card.boundingBox()
    const imageBox = await image.boundingBox()
    const style = await image.evaluate((element) => ({ opacity: getComputedStyle(element).opacity, mask: getComputedStyle(element).maskImage }))
    assert(Number(imageBox.height / cardBox.height) > 0.4, 'portrait occupies the card bottom')
    assert(Math.abs(imageBox.y + imageBox.height - cardBox.y - cardBox.height) <= 1, 'portrait is anchored to the card bottom')
    const contentBox = await card.locator('.skin-guide__content').boundingBox()
    assert(contentBox.y + contentBox.height <= imageBox.y + 1, `card copy stays above the portrait: ${JSON.stringify({ cardBox, imageBox, contentBox })}`)
    assert(Number(style.opacity) > 0.9, 'portrait is visible without hover')
    assert.equal(style.mask, 'none', 'mobile portrait does not depend on pointer reveal mask')
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true)
  assert.deepEqual(errors, [])
  await page.screenshot({ path: path.join(output, '360-skin-guide.png'), fullPage: true })
  console.log('Mobile skin guide shows all three portraits without hover.')
  await context.close()
} finally {
  await browser.close()
}
