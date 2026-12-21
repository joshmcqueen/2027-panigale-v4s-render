// Run against the garage, e.g. node tools/render/export.mjs http://127.0.0.1:5173
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { expectedParts } from './factory.mjs'

const url = new URL('/?review', process.argv[2] ?? 'http://127.0.0.1:5173')
const output = new URL('../../artifacts/models/', import.meta.url)
// Factory files intentionally show the road fittings, even though the garage opens without them.
const variants = [
  { model: 'v4s', upgraded: false },
  { model: 'v4s', upgraded: true },
  { model: 'v4', upgraded: false },
].map(({ model, upgraded }) => ({
  file: fileURLToPath(new URL(`panigale-${model}-2027-${upgraded ? 'carbon-titanium' : 'stock'}.glb`, output)),
  state: { model, finish: 'red', stance: 'free', carbon: upgraded, race: upgraded, plate: !upgraded },
}))

// Verify the saved files in a clean page with the locally installed Three.js.
// Passing a file input avoids serializing the large binaries over Playwright.
async function verify(page, { file, state }) {
  await page.setInputFiles('input', file)
  const result = await page.locator('input').evaluate(async (input, parts) => {
    const { GLTFLoader } = await import('/examples/jsm/loaders/GLTFLoader.js')
    const { Box3, Vector3 } = await import('three')
    const blob = input.files[0]
    const { scene, parser } = await new GLTFLoader().parseAsync(await blob.arrayBuffer(), '')
    const chassis = scene.getObjectByName('Chassis')
    if (!chassis) throw new Error('Missing named chassis')
    const groups = new Set(chassis.children.map(child => child.name))
    for (const [part, expected] of Object.entries(parts)) {
      if (groups.has(part) !== expected) throw new Error(`Unexpected visibility of ${part}`)
    }
    if (scene.getObjectByName('paddock')) throw new Error('Paddock stand in freestanding export')
    let meshes = 0, triangles = 0, wheelMaps = false
    scene.traverse(node => {
      if (!node.isMesh) return
      meshes++
      const geo = node.geometry
      triangles += (geo.index ?? geo.attributes.position).count / 3
      if (node.material.map && node.material.normalMap && /carbon/i.test(node.material.name)) wheelMaps = true
    })
    const size = new Box3().setFromObject(scene, true).getSize(new Vector3())
    if (!size.toArray().every(Number.isFinite) || size.x < 1.8 || size.x > 2.5) {
      throw new Error(`Unexpected bounds in meters: ${size.toArray()}`)
    }
    const images = parser.json.images?.length ?? 0
    if (!triangles || !images || (parts.carbon && !wheelMaps)) throw new Error('Missing geometry or material maps')
    return `${meshes} meshes, ${triangles} triangles, ${images} textures, ${(blob.size / 1048576).toFixed(1)} MiB`
  }, expectedParts(state))
  console.log(`${file} verified: ${result}`)
}

await mkdir(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu'] })
try {
  const page = await browser.newPage({ acceptDownloads: true, viewport: { width: 800, height: 600 } })
  page.on('pageerror', err => console.error(err.message))
  page.setDefaultTimeout(180_000)
  await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(async () => {
    if (!window.garage?.ready) return false
    await window.garage.ready
    return true
  })
  for (const { file, state } of variants) {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.evaluate(async config => {
        window.garage.set(config)
        const saving = window.garage.save()
        // Changing the active bike during export must leave the file intact.
        window.garage.set({ model: 'v4s', finish: 'corse' })
        await saving
      }, state),
    ])
    if (download.suggestedFilename() !== `Panigale-${state.model.toUpperCase()}-${state.finish}.glb`) {
      throw new Error('Incorrect model or finish in export filename')
    }
    await download.saveAs(file)
  }

  // Intercept only this isolated verification origin. Works with both Vite dev
  // and production preview, which doesn't expose node_modules over HTTP.
  const three = new URL('../', import.meta.resolve('three'))
  await page.route('https://verify.invalid/**', route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/') return route.fulfill({
      contentType: 'text/html',
      body: '<script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script><input type="file">',
    })
    if (!path.endsWith('.js')) return route.abort()
    return route.fulfill({ path: fileURLToPath(new URL('.' + path, three)), contentType: 'text/javascript' })
  })
  for (const variant of variants) {
    await page.goto('https://verify.invalid/')
    await verify(page, variant)
  }
} finally {
  await browser.close()
}
