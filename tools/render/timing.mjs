// Start the garage, then run node tools/render/timing.mjs [http://127.0.0.1:5173].
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const url = new URL('/?review&quality=full', process.argv[2] ?? 'http://127.0.0.1:5173').href
const output = new URL('../../artifacts/timing/', import.meta.url)
const screen = { width: 1728, height: 1117 }
const modes = { windowed: { width: 1280, height: 800 }, fullscreen: screen }
const samples = 32
const report = {
  url, samples, headless: true, screen, deviceScaleFactor: 2,
  note: 'Simulated Retina screen. Times include GPU completion via WebGL fences. Screenshot pass is separate.',
  modes: {}, errors: [],
}

function frameStats(intervals) {
  const sorted = intervals.slice().sort((a, b) => a - b)
  if (sorted.length < 15) throw Error('Insufficient motion samples')
  const percentile = p => sorted[Math.ceil(sorted.length * p) - 1]
  return { medianMs: percentile(.5), p95Ms: percentile(.95), intervals }
}

async function benchmark(page, mode) {
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.garage?.ready)
  const canvas = page.locator('#app canvas').first()
  if (mode === 'fullscreen') {
    // Use a real activation in the headless window, without taking over the desktop.
    await page.evaluate(() => document.addEventListener('click', () => {
      window.fullscreenRequest = document.documentElement.requestFullscreen()
    }, { once: true }))
    await canvas.click()
    await page.evaluate(() => window.fullscreenRequest)
  }

  // Install shared helpers inside this isolated browser context. RequestAnimationFrame
  // fires after the garage has submitted its own work. Wait on a fence for the final
  // frame only, so the measurement doesn't serialize every GPU command.
  const display = await canvas.evaluate((c, samples) => {
    const gl = c.getContext('webgl2')
    const raf = () => new Promise(resolve => requestAnimationFrame(resolve))
    const stats = window.garage.stats
    async function complete(start = performance.now()) {
      let firstFrameMs
      while (stats().samples < samples) {
        await raf()
        const elapsed = performance.now() - start
        if (firstFrameMs === undefined && stats().samples) firstFrameMs = elapsed
        if (elapsed > 15_000) throw Error('Only reached ' + stats().samples + ' of ' + samples + ' samples')
      }
      const submittedMs = performance.now() - start
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      gl.flush()
      let status
      do {
        await new Promise(resolve => setTimeout(resolve, 1))
        status = gl.clientWaitSync(fence, 0, 0)
        if (status === gl.WAIT_FAILED || performance.now() - start > 20_000) throw Error('GPU fence failed')
      } while (status === gl.TIMEOUT_EXPIRED)
      gl.deleteSync(fence)
      return { firstFrameMs, submittedMs, gpuCompleteMs: performance.now() - start }
    }
    window.timing = { raf, complete, stats }
    return {
      fullscreen: !!document.fullscreenElement,
      css: [c.clientWidth, c.clientHeight], pixelRatio: devicePixelRatio,
      buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight], renderer: stats().renderer,
    }
  }, samples)
  if (display.fullscreen !== (mode === 'fullscreen')) throw Error('Unexpected fullscreen state')
  if (/swiftshader|llvmpipe/i.test(display.renderer)) throw Error('Software renderer detected')
  console.log(mode, display)

  // Warm both sets of materials before measuring a subsequent selection.
  await page.evaluate(async () => {
    const { complete } = window.timing
    await complete()
    for (const upgraded of [true, false]) {
      window.garage.set({ carbon: upgraded, race: upgraded })
      await complete()
    }
  })
  const { width, height } = await canvas.boundingBox()
  await page.mouse.move(width * .4, height * .5)
  await page.mouse.down()
  await page.evaluate(() => {
    const { stats } = window.timing
    const positions = []
    let handle
    function track(timestamp) {
      const { position, frames } = stats()
      if (positions.at(-1)?.frames !== frames) positions.push({ timestamp, position, frames })
      handle = requestAnimationFrame(track)
    }
    handle = requestAnimationFrame(track)
    document.addEventListener('pointerup', () => {
      cancelAnimationFrame(handle)
      window.timing.orbit = { positions, released: performance.now() }
    }, { once: true })
  })
  await page.mouse.move(width * .58, height * .56, { steps: 70 })
  await page.mouse.up()
  const motion = await page.evaluate(async () => {
    const { orbit: { released, positions }, complete, stats } = window.timing
    const afterRelease = await complete(released)
    const intervals = positions.slice(1).map((p, i) => p.timestamp - positions[i].timestamp)
    const moved = positions[0].position.some((x, i) => Math.abs(x - stats().position[i]) > .01)
    return { intervals, moved, afterRelease }
  })
  if (!motion.moved) throw Error('Pointer drag did not move the camera')
  const orbit = { ...frameStats(motion.intervals), afterRelease: motion.afterRelease }
  const swap = await page.evaluate(async () => {
    const { complete, stats } = window.timing
    const garage = window.garage
    garage.view('hero')
    await complete()
    const start = performance.now()
    garage.set({ carbon: true, race: true })
    const times = await complete(start)
    const { triangles, calls } = stats()
    return { ...times, triangles, calls }
  })
  console.log(mode, { medianMs: orbit.medianMs, p95Ms: orbit.p95Ms, afterRelease: orbit.afterRelease, swap })

  // Compare the exact same camera at timed intervals, preserving the old
  // configuration to check for remnants. Encode files after all snapshots.
  const comparison = await canvas.evaluate(async c => {
    const { raf, complete, stats } = window.timing
    const { set } = window.garage
    set({ carbon: false, race: false })
    await complete()
    const frames = []
    const startPose = stats().position
    function snapshot(id, elapsedMs) {
      const { samples, position } = stats()
      if (startPose.some((v, i) => Math.abs(v - position[i]) > 1e-6)) throw Error('Camera drift')
      const copy = document.createElement('canvas')
      copy.width = c.width
      copy.height = c.height
      copy.getContext('2d').drawImage(c, 0, 0)
      frames.push({ id, elapsedMs, samples, copy })
    }
    snapshot('before', null)
    const start = performance.now()
    set({ carbon: true, race: true })
    for (const ms of [0, 1000, 3000, 5000]) {
      do { await raf() } while (performance.now() - start < ms)
      snapshot(ms ? ms / 1000 + 's' : 'first', performance.now() - start)
    }
    window.timing.frames = frames
    // Average small neighborhoods to reduce sensitivity to subpixel differences.
    const w = Math.round(c.width / 4), h = Math.round(c.height / 4)
    const ctx = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })
    ctx.imageSmoothingQuality = 'high'
    const pixels = frames.map(({ copy }) => {
      ctx.drawImage(copy, 0, 0, w, h)
      return ctx.getImageData(0, 0, w, h).data
    })
    const before = pixels[0], final = pixels.at(-1)
    return frames.map(({ id, elapsedMs, samples }, index) => {
      const current = pixels[index]
      let redCount = 0, changed = 0, closerToOld = 0, total = 0
      const paint = [0, 0, 0]
      for (let i = 0; i < final.length; i += 4) {
        const red = final[i] > 130 && final[i] > 2 * Math.max(final[i + 1], final[i + 2])
        if (red) redCount++
        let diff = 0, oldDiff = 0, swapDiff = 0
        for (let j = 0; j < 3; j++) {
          if (red) paint[j] += current[i + j]
          diff += Math.abs(current[i + j] - final[i + j])
          oldDiff += Math.abs(current[i + j] - before[i + j])
          swapDiff += Math.abs(before[i + j] - final[i + j])
        }
        total += diff
        if (swapDiff > 120) {
          changed++
          if (oldDiff < diff) closerToOld++
        }
      }
      if (!changed || !redCount) throw Error('Missing changed parts or red paint')
      return {
        id, elapsedMs, samples, paintRGB: paint.map(value => value / redCount),
        meanAbsoluteDeltaVs5s: total / (3 * w * h), changed, closerToOld,
      }
    })
  })
  console.table(comparison)
  for (const { id } of comparison) {
    const data = await page.evaluate(id => window.timing.frames.find(f => f.id === id).copy.toDataURL().split(',')[1], id)
    await writeFile(new URL(mode + '-' + id + '.png', output), Buffer.from(data, 'base64'))
  }
  return { display, orbit, swap, comparison }
}

await mkdir(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
try {
  report.chrome = browser.version()
  for (const [mode, viewport] of Object.entries(modes)) {
    const page = await browser.newPage({ viewport, screen, deviceScaleFactor: report.deviceScaleFactor })
    page.on('pageerror', error => report.errors.push(error.message))
    report.modes[mode] = await benchmark(page, mode)
    await page.close()
  }
} catch (error) {
  report.errors.push(error.stack ?? String(error))
} finally {
  await browser.close()
  await writeFile(new URL('timing.json', output), JSON.stringify(report, null, 2) + '\n')
}
for (const error of report.errors) console.error(error)
if (report.errors.length) process.exitCode = 1
