// Isolated local still capture. No project dev server or app build is required.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { weights } from './weights.mjs'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    width: { type: 'string', default: '1920' },
    samples: { type: 'string', default: '64' },
    stance: { type: 'string', default: 'free' },
    carbon: { type: 'boolean', default: false },
    race: { type: 'boolean', default: false },
    'no-plate': { type: 'boolean', default: false },
    timeout: { type: 'string', default: '120' },
    help: { type: 'boolean', default: false }
  }
})
if (values.help) {
  console.log('npm run capture -- [hero|rear] [--width 1920] [--samples 64] [--stance free|rear|side] [--carbon] [--race] [--no-plate] [--timeout 120]')
  process.exit(0)
}
const width = Number(values.width)
const height = width * 5 / 8
const spp = Number(values.samples)
const timeout = Number(values.timeout) * 1000
const view = positionals[0] ?? 'hero'
const { stance, carbon, race } = values
const plate = !race && !values['no-plate']
if (positionals.length > 1 || !['hero', 'rear'].includes(view)) throw Error('Select hero or rear.')
if (!['free', 'side', 'rear'].includes(stance)) throw Error('Select free, rear or side stance.')
if (width % 8 !== 0 || width < 400 || width > 4096) throw Error('Use a width divisible by 8 between 400 and 4096.')
if (!Number.isInteger(spp) || spp < 1 || spp > 4096) throw Error('Use 1 to 4096 samples per pixel.')
if (!Number.isFinite(timeout) || timeout <= 0) throw Error('Timeout must be a positive duration in seconds.')
await weights()

const local = path => fileURLToPath(new URL(path, import.meta.url))
const root = local('.')
const destination = local('../../artifacts/tracing/')
const pose = { free: 'upright', rear: 'paddock', side: 'sidestand' }[stance]
const name = [view, pose, carbon ? 'carbon' : 'forged', race ? 'titanium' : plate ? 'stock' : 'stock-no-plate', width + 'x' + height, spp + 'spp'].join('-')
const options = new URLSearchParams({ width, spp, stance, view, carbon: Number(carbon), race: Number(race), plate: Number(plate) })
await mkdir(destination, { recursive: true })
const server = await createServer({
  root, configFile: false, publicDir: false,
  resolve: { dedupe: ['three'] },
  server: {
    host: '127.0.0.1', port: 5392, hmr: false, watch: null,
    fs: { allow: [root, local('../../src')] }
  },
  optimizeDeps: {
    include: [
      'three', 'three/webgpu', 'three-gpu-pathtracer', 'three-gpu-pathtracer/webgpu',
      'oidn-webgpu', 'three/addons/geometries/RoundedBoxGeometry.js',
      'three/addons/utils/BufferGeometryUtils.js'
    ]
  }
})
let browser
try {
  await server.listen()
  const origin = server.resolvedUrls.local[0]
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu'] })
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  await page.route('**/*', route => route.request().url().startsWith(origin) ? route.continue() : route.abort())
  const failed = new Promise((_, reject) => {
    page.on('pageerror', reject)
    page.on('crash', () => reject(Error('Chrome stopped while rendering. Try a smaller width.')))
    page.on('console', msg => {
      if (msg.type() === 'error') reject(Error(msg.text().slice(0, 1000)))
      else if (msg.type() !== 'debug') console.log(msg.text().slice(0, 720))
    })
    page.on('response', response => {
      if (response.status() >= 400) reject(Error('HTTP ' + response.status() + ' ' + response.url()))
    })
  })
  const capture = async () => {
    await page.goto(origin + 'still.html?' + options)
    await page.waitForFunction(() => window.rendered, undefined, { timeout })
    const result = await page.evaluate(() => window.rendered)
    if (result.counts.min < spp || !result.denoised) throw Error('Incomplete still.')
    result.chrome = browser.version()
    await page.screenshot({ path: destination + name + '.png' })
    await writeFile(destination + name + '.json', JSON.stringify(result, null, 2) + '\n')
    console.log(destination + name + '.png', Math.round(result.timeMs) + ' ms')
  }
  await Promise.race([capture(), failed])
} finally {
  await browser?.close()
  await server.close()
}
