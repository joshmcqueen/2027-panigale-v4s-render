// Run with node tools/finishes/capture.mjs. This opens an isolated Chrome
// session and saves a new review set under ignored artifacts, preserving
// the checked-in sources. No optional equipment or account is needed.
import { chromium } from 'playwright'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const product = 'https://www.ducati.com/ww/en/bikes/panigale/panigale-v4-2027'
const manifest = {
  credit: 'Ducati Motor Holding S.p.A.',
  model: '2027 Panigale V4 S', market: 'WW', language: 'en',
  product, configurator: null, captured: new Date().toISOString().slice(0, 10),
  finishes: [], images: [],
}
const views = ['Right profile', 'Left profile', 'Front three-quarter', 'Rear three-quarter', 'Front detail', 'Tank detail']
const output = fileURLToPath(new URL('../../artifacts/', import.meta.url))
await mkdir(output, {recursive: true})
const dir = await mkdtemp(join(output, 'finishes-'))
console.log(dir)

const browser = await chromium.launch({ channel: 'chrome', headless: false })
try {
  const context = await browser.newContext({viewport: {width: 1580, height: 1040}})
  const landing = await context.newPage()
  // Keep the original JPEG bytes. Reading the browser response avoids
  // resizing, cropping or obscuring the fairings with menu overlays.
  const renders = new Map()
  context.on('response', response => {
    const url = response.url()
    if (url.includes('/iod/WW/PANV4S7G/') && response.ok()) renders.set(url, response)
  })

  await landing.goto(product, {waitUntil: 'domcontentloaded'})
  const configure = landing.locator('a[href*=panv4s7g]:visible').first()
  await configure.waitFor()
  const reject = landing.getByRole('button', {name: /^reject all$/i}).first()
  await landing.addLocatorHandler(reject, () => reject.click())
  manifest.configurator = await configure.getAttribute('href')
  const [page] = await Promise.all([landing.waitForEvent('popup'), configure.click()])
  const image = page.locator('[data-component="image-suspance-mto"] img')
  await image.waitFor()
  const closeBanner = page.locator('#onetrust-close-btn-container button')
  const closeDialog = page.locator('#approvalmodal:visible button[aria-label="Close"]').first()
  await page.addLocatorHandler(closeBanner, () => closeBanner.click())
  await page.addLocatorHandler(closeDialog, () => closeDialog.click())

  const chips = page.locator('#page_item2 img[src*="media.ducati.com"]')
  await chips.first().waitFor()
  manifest.finishes = await chips.evaluateAll(arr => arr.map(el => ({
    id: el.alt, name: el.nextElementSibling.textContent.trim(),
    category: el.closest('.accordion-item').querySelector('.accordion-header').innerText.trim().replace(/^\|/, 'Lamborghini |'),
    swatch: el.src,
  })))
  const count = await page.locator('#selector-list img').count()
  const next = page.locator('#selctor-arrow-next-btn')
  const finishes = manifest.finishes
  if (finishes.length !== 13 || finishes[0].id !== 'R' || count !== views.length) {
    throw Error('The available colors or views have changed. Check the configurator before updating the archive.')
  }
  const saved = new Set()
  let prior = ''
  for (const finish of finishes) {
    const chip = chips.and(page.locator('img[alt="' + finish.id + '"]'))
    if (finish.id !== 'R') await chip.click()
    for (const [view, angle] of views.entries()) {
      if (view) await next.click()
      // The carousel updates its indicator before the new image finishes.
      await page.waitForFunction(({prior, view}) => {
        const pic = document.querySelector('[data-component="image-suspance-mto"] img')
        const dot = document.querySelectorAll('#selector-list img')[view]
        return pic && dot?.alt === 'CarouselItemSelected' && pic.src !== prior && pic.complete && pic.naturalWidth > 500
      }, {view, prior})
      const info = await image.evaluate(pic => ({url: pic.src, width: pic.naturalWidth, height: pic.naturalHeight}))
      const response = renders.get(info.url)
      if (!response?.headers()['content-type'].startsWith('image/jpeg')) throw Error('Missing JPEG for ' + info.url)
      const file = finish.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + view + '.jpg'
      const buffer = await response.body()
      const sha256 = createHash('sha256').update(buffer).digest('hex')
      if (saved.has(sha256)) throw Error('Duplicate image at ' + file)
      saved.add(sha256)
      await writeFile(join(dir, file), buffer, {flag: 'wx'})
      manifest.images.push({finish: finish.id, view, angle, file, ...info, sha256})
      await writeFile(join(dir, 'sources.json'), JSON.stringify(manifest, null, 2) + '\n')
      console.log(file, info.width, info.height)
      prior = info.url
    }
    if (finish === finishes.at(-1)) break
    await next.click()
    prior = manifest.images.at(-count).url
    await page.waitForFunction(url => {
      const pic = document.querySelector('[data-component="image-suspance-mto"] img')
      return pic?.naturalWidth > 500 && pic.src === url
    }, prior)
  }
} finally {
  await browser.close()
}
