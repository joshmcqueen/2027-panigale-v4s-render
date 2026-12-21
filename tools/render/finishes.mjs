// Standalone or via review.mjs: node tools/render/finishes.mjs [URL]
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { expectedParts, finishes } from './factory.mjs';

const output = new URL('../../artifacts/review/', import.meta.url);
const views = { profile: 'Right', leftSide: 'Left', nose: 'Nose', exhaust: 'Tail' };
const options = [
  { model: 'v4', finish: 'red' },
  ...Object.keys(finishes).map(finish => ({ model: 'v4s', finish })),
];
const initial = { model: 'v4s', finish: 'red', stance: 'free', carbon: false, race: false, plate: false };

function checkBuild(stats, expected, camera) {
  const id = expected.model + ' / ' + expected.finish;
  for (const [key, value] of Object.entries(expected)) assert.equal(stats[key], value, id + ' ' + key);
  for (const [part, visible] of Object.entries(expectedParts(expected))) {
    assert.equal(stats.meshGroups.includes(part), visible, id + ' ' + part);
  }
  assert.ok(stats.position.every((x, i) => Math.abs(x - camera[i]) < 1e-4), id + ' moved the camera');
}

export async function checkFinishes(page, baseURL) {
  await mkdir(output, { recursive: true });
  await page.setViewportSize({ width: 960, height: 540 });
  await page.goto(new URL('/?review', baseURL).href);
  await page.waitForFunction(() => window.garage?.ready);
  const read = () => page.evaluate(() => window.garage.stats());
  const start = await read();
  checkBuild(start, initial, start.position);

  // Assemble the sheet directly from the eight-sample WebGL canvas. Avoid PNG
  // encoding and decoding for every tile. Keep a tiny profile sample per build
  // to catch a selection that changes the UI but leaves the same mesh on screen.
  const sheet = await page.evaluateHandle(({ views, labels }) => {
    const width = 512, height = 288, left = 212, top = 76, gap = 8;
    const canvas = document.createElement('canvas');
    canvas.width = left + views.length * (width + gap);
    canvas.height = top + labels.length * (height + gap);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#101216';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fafafa';
    ctx.font = 'bold 18px system-ui';
    ctx.fillText('PANIGALE 2027', 18, top - 20);
    views.forEach((view, i) => ctx.fillText(view.toUpperCase(), left + i * (width + gap), top - 20));
    labels.forEach(({ model, name }, row) => {
      const y = top + row * (height + gap) + height / 2;
      ctx.font = 'bold 15px system-ui';
      ctx.fillStyle = '#ffa1a1';
      ctx.fillText(model, 18, y - 12);
      ctx.font = 'bold 19px system-ui';
      ctx.fillStyle = '#fafafa';
      ctx.fillText(name, 18, y + 16, left - 28);
    });
    ctx.imageSmoothingQuality = 'high';
    const sample = new OffscreenCanvas(128, 72).getContext('2d', { willReadFrequently: true });
    const profiles = [];
    return {
      canvas,
      capture(row, col) {
        const source = document.querySelector('#app canvas');
        ctx.drawImage(source, left + col * (width + gap), top + row * (height + gap), width, height);
        if (col !== 0) return;
        sample.drawImage(source, 0, 0, 128, 72);
        const pixels = sample.getImageData(0, 0, 128, 72).data;
        for (const [i, prev] of profiles.entries()) {
          let changed = 0;
          for (let k = 0; k < pixels.length; k += 4) {
            const delta = Math.abs(pixels[k] - prev[k]) + Math.abs(pixels[k + 1] - prev[k + 1])
              + Math.abs(pixels[k + 2] - prev[k + 2]);
            if (delta > 6) changed++;
          }
          if (changed < 50) throw Error(labels[i].name + ' and ' + labels[row].name + ' have identical profiles');
        }
        profiles.push(pixels);
      },
    };
  }, {
    views: Object.values(views),
    labels: options.map(({ model, finish }) => ({ model: model === 'v4' ? 'V4' : 'V4 S', name: finishes[finish] })),
  });

  for (const [col, view] of Object.keys(views).entries()) {
    await page.evaluate(view => window.garage.view(view), view);
    const camera = (await read()).position;
    for (const [row, option] of options.entries()) {
      await page.evaluate(option => window.garage.set(option), option);
      await page.waitForFunction(() => window.garage.stats().samples >= 8);
      checkBuild(await read(), { ...initial, ...option }, camera);
      await sheet.evaluate((sheet, [row, col]) => sheet.capture(row, col), [row, col]);
    }
  }
  const png = await sheet.evaluate(sheet => sheet.canvas.toDataURL('image/png').split(',')[1]);
  await sheet.dispose();
  await writeFile(new URL('finishes.png', output), Buffer.from(png, 'base64'));

  // Exercise both models under load without a full cross product of captures.
  // Hold the stock preference on while the titanium exhaust hides both road parts.
  const camera = (await read()).position;
  const expected = { ...initial, finish: 'corse', stance: 'side', plate: true };
  async function swap(change, finish = expected.finish) {
    const stats = await page.evaluate(change => {
      window.garage.set(change);
      return window.garage.stats();
    }, change);
    Object.assign(expected, change, { finish });
    checkBuild(stats, expected, camera);
  }
  await swap({ stance: 'side', plate: true });
  for (const carbon of [false, true]) {
    await swap({ carbon, race: true });
    await swap({ model: 'v4' }, 'red');
    await swap({ race: false });
    await swap({ model: 'v4s' }, 'corse');
  }
  console.log(options.length + ' factory configurations verified in four views. Saved artifacts/review/finishes.png');
}

if (import.meta.main) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await checkFinishes(page, process.argv[2] ?? 'http://127.0.0.1:5173');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
