// Run from the repository root. Render the actual motorcycle meshes and
// typeface in an isolated Chrome session, without relying on a running app.
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false, cacheDir: 'node_modules/.vite-share',
  server: { host: '127.0.0.1', port: 5244, hmr: false, watch: null },
  optimizeDeps: { include: [
    'three', 'three/addons/utils/BufferGeometryUtils.js', 'three/addons/geometries/RoundedBoxGeometry.js',
    'three/addons/postprocessing/Pass.js', 'three/addons/lights/RectAreaLightUniformsLib.js',
  ] },
})
let browser
try {
  await server.listen()
  const origin = server.resolvedUrls.local[0]
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu'] })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  await page.route(origin + 'card.html', route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><link rel="icon" href="data:,">',
  }))
  await page.goto(origin + 'card.html')
  const data = await page.evaluate(async () => {
    const { renderCard } = await import('/tools/render/share-scene.js')
    return renderCard()
  })
  if (errors.length) throw new Error(errors.join('\n'))
  const file = 'public/panigale-v4-2027-v1-3.jpg'
  await writeFile(file, Buffer.from(data, 'base64'))
  console.log('Rendered ' + file)
} finally {
  await browser?.close()
  await server.close()
}
