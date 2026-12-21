// Run against a running garage, e.g. node tools/render/review.mjs http://127.0.0.1:5173
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { expectedParts } from './factory.mjs';
import { checkFinishes } from './finishes.mjs';

const url = new URL('/?review&quality=full', process.argv[2] ?? 'http://127.0.0.1:5173').href;
const output = new URL('../../artifacts/review/', import.meta.url);
const viewport = { width: 1920, height: 1080 };
const rows = ['free', 'side', 'rear'];
// Traverse adjacent combinations, so one control changes at a time.
const columns = [
  { carbon: false, race: false, plate: true }, { carbon: true, race: false, plate: true },
  { carbon: true, race: false, plate: false }, { carbon: false, race: false, plate: false },
  { carbon: false, race: true, plate: false }, { carbon: true, race: true, plate: false },
];
const targetSamples = 32;
const timeoutMs = 6000;
const report = { url, viewport, targetSamples, timeoutMs, captures: [], failures: [], warnings: [] };
const save = (name, data) => writeFile(new URL(name, output), data);

function validate(id, expected, stats, camera) {
  const check = (ok, message) => { if (!ok) report.failures.push(`${id}: ${message}`); };
  const { stance } = expected;
  for (const key of Object.keys(expected)) {
    check(stats[key] === expected[key], `expected ${key}=${expected[key]}, got ${stats[key]}`);
  }
  const groups = new Set(stats.meshGroups);
  for (const [name, visible] of Object.entries(expectedParts(expected))) {
    check(groups.has(name) === visible, `${name} should be ${visible ? 'present' : 'absent'}`);
  }
  const { front, rear, foot } = stats.contacts;
  const grounded = mm => Number.isFinite(mm) && Math.abs(mm) <= 2;
  check(grounded(front), `front tire at ${front} mm`);
  check(stance === 'rear' ? Number.isFinite(rear) && rear > 2 : grounded(rear), `rear tire at ${rear} mm`);
  check(stance === 'side' ? grounded(foot) : foot === null, `kickstand foot at ${foot} mm`);
  check(stats.position.length === 3 && stats.position.every((v, i) =>
    Number.isFinite(v) && Math.abs(v - camera[i]) < 1e-4), 'camera moved during swap');
  check(stats.triangles > 0 && stats.calls > 0, 'empty draw statistics');
}

async function capture(page, canvas, state, id, rapid = []) {
  // Measure inside Chrome. Encoding the PNG and transferring it to Node are excluded.
  const result = await page.evaluate(async ({ state, rapid, targetSamples, timeoutMs }) => {
    const garage = window.garage;
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    for (const change of rapid) {
      garage.set(change);
      await frame();
    }
    const start = performance.now();
    garage.set(state);
    await frame();
    const firstFrameMs = performance.now() - start;
    let stats = garage.stats();
    while (stats.samples < targetSamples && performance.now() - start < timeoutMs) {
      await frame();
      stats = garage.stats();
    }
    return { firstFrameMs, elapsedMs: performance.now() - start, stats };
  }, { state, rapid, targetSamples, timeoutMs });
  const { stats, elapsedMs } = result;
  const reachedTarget = stats.samples >= targetSamples;
  if (!reachedTarget) report.warnings.push(`${id}: captured at ${stats.samples} samples after timeout`);
  validate(id, state, stats, report.captures[0]?.stats.position ?? stats.position);
  report.captures.push({ id, state, reachedTarget, ...result });
  console.log(`${id}  ${stats.samples} samples in ${Math.round(elapsedMs)} ms  ${stats.triangles} triangles`);
  const png = await canvas.screenshot({ type: 'png', scale: 'device' });
  await save(id + '.png', png);
  return png.toString('base64');
}

async function measureOrbit(page, canvas) {
  const box = await canvas.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  const monitor = await page.evaluateHandle(() => {
    const before = window.garage.stats().position.slice();
    const intervals = [];
    let previous, handle;
    function frame(now) {
      if (previous !== undefined) intervals.push(now - previous);
      previous = now;
      handle = requestAnimationFrame(frame);
    }
    handle = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(handle);
      return { intervals, before, after: window.garage.stats().position };
    };
  });
  await page.mouse.down();
  await page.mouse.move(x + box.width * 0.18, y - box.height * 0.05, { steps: 30 });
  await page.mouse.up();
  const { intervals, before, after } = await monitor.evaluate(stop => stop());
  await monitor.dispose();
  const sorted = intervals.slice().sort((a, b) => a - b);
  return {
    cameraMoved: before.some((v, i) => Math.abs(v - after[i]) > 1e-4),
    medianMs: sorted[Math.floor(sorted.length / 2)] ?? null,
    p95Ms: sorted[Math.floor(sorted.length * 0.95)] ?? null,
    animationFrameIntervalsMs: intervals,
  };
}

async function makeSheet(page, images) {
  const png = await page.evaluate(async ({ images, columns }) => {
    const w = 640, h = 360, gutter = 10, left = 175, top = 88;
    const sheet = document.createElement('canvas');
    sheet.width = left + columns.length * (w + gutter);
    sheet.height = top + 3 * (h + gutter);
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#121416';
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#f4f4f4';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('2027 PANIGALE V4 S    /    PORTIMÃO GARAGE', 18, 32);
    ctx.font = 'bold 16px sans-serif';
    for (const [col, option] of columns.entries()) {
      ctx.fillText((option.carbon ? 'Carbon fiber' : 'Forged aluminum') +
        '    /    ' + (option.race ? 'Akrapovič titanium' : 'Stock exhaust') +
        '    /    ' + (option.plate ? 'Mirrors and plate' : 'No mirrors or plate'), left + col * (w + gutter), top - 14);
    }
    for (const [row, label] of ['Freestanding', 'Kickstand', 'Paddock stand'].entries()) {
      const y = top + row * (h + gutter);
      ctx.fillText(label, 18, y + h / 2);
      for (let col = 0; col < columns.length; col++) {
        const image = new Image();
        image.src = 'data:image/png;base64,' + images[row * columns.length + col];
        await image.decode();
        ctx.drawImage(image, left + col * (w + gutter), y, w, h);
      }
    }
    return sheet.toDataURL('image/png').split(',')[1];
  }, { images, columns });
  await save('contact-sheet.png', Buffer.from(png, 'base64'));
}

await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  report.chrome = browser.version();
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  page.on('pageerror', error => report.failures.push(error.message));
  page.on('console', msg => {
    if (msg.type() === 'error') report.warnings.push(msg.text());
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(async () => {
    if (!window.garage?.ready) return false;
    await window.garage.ready;
    return true;
  }, undefined, { timeout: 120000 });
  const canvas = page.locator('#app canvas').first();
  await canvas.waitFor({ state: 'visible' });
  await page.evaluate(() => window.garage.view('leftRear'));
  report.display = await canvas.evaluate(c => ({
    drawingBuffer: [c.width, c.height], css: [c.clientWidth, c.clientHeight],
    pixelRatio: devicePixelRatio, renderer: window.garage.stats().renderer,
  }));
  // Record the browser backend too. GPU launch flags alone cannot rule out software rendering.
  const session = await browser.newBrowserCDPSession();
  const { gpu } = await session.send('SystemInfo.getInfo');
  report.display.chromeRenderer = gpu.auxAttributes?.glRenderer;
  report.display.webgl2 = gpu.featureStatus?.webgl2;
  report.display.webgpu = gpu.featureStatus?.webgpu;
  await session.detach();
  console.log('Headless Chrome', report.chrome, report.display);

  const images = [];
  const sequence = [];
  for (const [row, stance] of rows.entries()) {
    const order = [...columns.keys()];
    if (row % 2) order.reverse();
    for (const col of order) {
      const state = { model: 'v4s', finish: 'red', stance, ...columns[col] };
      sequence.push(state);
      const id = [stance, state.carbon ? 'carbon' : 'forged', state.race ? 'titanium' : state.plate ? 'stock' : 'stock-no-plate'].join('-');
      images[row * columns.length + col] = await capture(page, canvas, state, id);
    }
  }
  await capture(page, canvas, sequence[0], 'stock-restored', sequence.slice(1));
  for (const key of ['textures', 'geometries']) {
    const peak = Math.max(...report.captures.slice(0, -1).map(c => c.stats[key]));
    const restored = report.captures.at(-1).stats[key];
    if (restored > peak) report.warnings.push(`${key} rose from a peak of ${peak} to ${restored} after rapid swaps`);
  }
  report.orbit = await measureOrbit(page, canvas);
  if (!report.orbit.cameraMoved) report.warnings.push('Camera position did not change during the pointer drag');
  await makeSheet(page, images);
  await checkFinishes(page, url);
} catch (error) {
  report.failures.push(error.stack ?? String(error));
} finally {
  await browser.close();
  await save('performance.json', JSON.stringify(report, null, 2) + '\n');
}
for (const warning of report.warnings) console.warn(warning);
for (const failure of report.failures) console.error(failure);
if (report.failures.length) process.exitCode = 1;
