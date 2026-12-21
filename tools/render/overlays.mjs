// With the garage running: node tools/render/overlays.mjs [URL]
// Diagnostic images stay local. Gallery images never enter the app or its assets.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const url = new URL(process.argv[2] ?? 'http://127.0.0.1:5173/?review');
if (!url.searchParams.has('review')) url.searchParams.append('review', '');
const output = new URL('../../artifacts/overlays/', import.meta.url);
const viewport = { width: 1600, height: 1000 };
const camera = { heightMM: 1570, centerY: 595 };
const wheelbase = 1477;

// Each pair maps two original image pixels to two projected rig points in mm,
// relative to the camera's horizontal center and the ground. Match the visible
// axle caps, rear first. A single similarity transform preserves the photo's
// proportions, leaving perspective, tire load and camera pitch visible.
const rear = [-wheelbase / 2, 336], front = [wheelbase / 2, 300];
const views = [
  {
    name: 'right', credit: 'V4S-003   /   Ducati USA', file: 'ducati/v4-s-ducati-red.png',
    photo: [[661, 814], [1858, 842]], target: [rear, front],
  },
  {
    name: 'right', model: 'v4', credit: 'V4S-152   /   Ducati USA', file: 'ducati/base-v4-comparison.png',
    photo: [[661, 814], [1858, 842]], target: [rear, front],
  },
  {
    name: 'left', credit: 'V4S-001   /   Ducati via 1000PS', file: 'studio/left.jpg',
    photo: [[1564, 1001], [478, 1021]], target: [rear, front].map(([x, y]) => [-x, y]),
  },
  {
    name: 'front', credit: 'V4S-002   /   Ducati via 1000PS', file: 'studio/front.jpg',
    // The visible tire spans about 106 px at mid-height. Project its nominal
    // 120 mm section width onto the floor at the estimated contact patch.
    photo: [[971, 1220], [1077, 1220]], target: [[-60, 0], [60, 0]],
  },
];

async function compare({ view, photo, render, silhouette, viewport, camera }) {
  const { width: w, height: h } = viewport;
  const px = h / camera.heightMM, floorY = h / 2 + camera.centerY * px;
  const points = view.target.map(([x, y]) => [w / 2 + x * px, floorY - y * px]);
  const [[u, v], [u2, v2]] = view.photo;
  const [[x, y], [x2, y2]] = points;
  const scale = Math.hypot(x2 - x, y2 - y) / Math.hypot(u2 - u, v2 - v);
  const roll = Math.atan2(y2 - y, x2 - x) - Math.atan2(v2 - v, u2 - u);

  function surface(width = w) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = h;
    return c.getContext('2d', { willReadFrequently: true });
  }
  async function decode(src) {
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
  }
  const [reference, model] = await Promise.all([decode(photo), decode(render)]);
  if (model.width !== w || model.height !== h) throw Error('Calibration requires a full 1600 × 1000 canvas');

  const ghost = surface();
  ghost.drawImage(model, 0, 0);
  const frame = ghost.getImageData(0, 0, w, h);
  const rgba = frame.data;
  const background = rgba.slice(0, 3);
  const overlay = surface();
  overlay.fillStyle = view.file.endsWith('.png') ? 'rgb(' + background.join(',') + ')' : '#101012';
  overlay.fillRect(0, 0, w, h);
  overlay.save();
  overlay.translate(x, y);
  overlay.rotate(roll);
  overlay.scale(scale, scale);
  overlay.imageSmoothingQuality = 'high';
  overlay.drawImage(reference, -u, -v);
  overlay.restore();

  const comparison = surface(w * 2);
  comparison.drawImage(overlay.canvas, 0, 0);
  comparison.drawImage(model, w, 0);

  // A second render isolates the geometry, so dark parts of the clay
  // model do not disappear into the neutral background.
  const coverage = surface();
  coverage.drawImage(await decode(silhouette), 0, 0);
  const pixels = coverage.getImageData(0, 0, w, h).data;
  const mask = new Uint8Array(w * h);
  let area = 0;
  for (let i = 0; i < mask.length; i++) {
    mask[i] = Number(pixels[i * 4] > 128);
    area += mask[i];
  }
  if (area < w * h * 0.01 || area > w * h * 0.8) throw Error('Expected a bike against flat gray');
  for (let i = 0; i < mask.length; i++) {
    const edge = mask[i] !== mask[i - 1] || mask[i] !== mask[i + 1]
      || mask[i] !== mask[i - w] || mask[i] !== mask[i + w];
    if (edge && i >= w && i < w * (h - 1)) rgba.set([0, 216, 251, 255], i * 4);
    else rgba[i * 4 + 3] = mask[i] ? 112 : 0;
  }
  ghost.putImageData(frame, 0, 0);
  overlay.drawImage(ghost.canvas, 0, 0);
  overlay.strokeStyle = '#ffac35';
  overlay.lineWidth = 2;
  overlay.setLineDash([8, 8]);
  overlay.beginPath();
  overlay.moveTo(0, floorY);
  overlay.lineTo(w, floorY);
  overlay.stroke();
  overlay.setLineDash([]);
  for (const [a, b] of points) {
    overlay.beginPath();
    overlay.moveTo(a - 13, b);
    overlay.lineTo(a + 13, b);
    overlay.moveTo(a, b - 13);
    overlay.lineTo(a, b + 13);
    overlay.stroke();
  }

  function label(ctx, x, y, title, detail) {
    ctx.fillStyle = '#141719';
    ctx.fillRect(x, y, w, 62);
    ctx.fillStyle = '#fafafa';
    ctx.font = 'bold 23px sans-serif';
    ctx.fillText(title, x + 26, y + 39);
    ctx.fillStyle = '#bfc9d2';
    ctx.font = '21px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(detail, x + w - 26, y + 38);
    ctx.textAlign = 'left';
  }
  const title = (view.model === 'v4' ? 'PANIGALE V4' : 'PANIGALE V4 S') + '    /    ' + view.name.toUpperCase();
  const method = view.name === 'front' ? '106 px ≈ 120 mm nominal tire width    /    Estimated ground' : 'Axle centers aligned to a 1,477 mm wheelbase';
  label(comparison, 0, 0, title, view.credit);
  label(comparison, w, 0, 'THREE.JS    /    ORTHOGRAPHIC', method);
  label(overlay, 0, 0, title + '    /    OVERLAY', view.credit);
  label(overlay, 0, h - 62, 'Cyan model edges    /    Amber alignment guides', method);
  return [comparison, overlay].map(ctx => ctx.canvas.toDataURL('image/png').split(',')[1]);
}

await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  // Decode the local references on a separate blank page, even for a remote URL.
  const work = await browser.newPage();
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  page.on('pageerror', error => console.error(error));
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.garage?.ready, undefined, { timeout: 120000 });
  const canvas = page.locator('canvas:visible').first();
  for (const view of views) {
    const prefix = view.model === 'v4' ? 'v4-right' : view.name;
    await page.evaluate(({ name, model = 'v4s' }) => {
      // Match the road photos rather than the track setup shown on first load.
      window.garage.set({ model, finish: 'red', stance: 'free', carbon: false, race: false, plate: true });
      window.garage.view(name);
      window.garage.scene.overrideMaterial.emissive.setHex(0);
      window.garage.scene.background.setHex(0x353c44);
      return new Promise(resolve => requestAnimationFrame(() => resolve()));
    }, view);
    await page.waitForFunction(() => window.garage.stats().samples >= 4, undefined, { timeout: 30000 });
    const save = (suffix, data) => writeFile(new URL(prefix + '-' + suffix + '.png', output), data);
    const shot = await canvas.screenshot({ type: 'png', scale: 'css' });
    await save('render', shot);
    await page.evaluate(name => {
      window.garage.view(name);
      window.garage.scene.overrideMaterial.emissive.setHex(0xffffff);
      window.garage.scene.background.setHex(0);
    }, view.name);
    await page.waitForFunction(() => window.garage.stats().samples >= 8);
    const silhouette = await canvas.screenshot({type:'png',scale:'css'});
    const src = new URL('../../references/photography/' + view.file, import.meta.url);
    const mime = view.file.endsWith('.png') ? 'image/png' : 'image/jpeg';
    const [comparison, overlay] = await work.evaluate(compare, {
      view, viewport, camera,
      photo: 'data:' + mime + ';base64,' + await readFile(src, 'base64'),
      render: 'data:image/png;base64,' + shot.toString('base64'),
      silhouette: 'data:image/png;base64,' + silhouette.toString('base64'),
    });
    await save('comparison', Buffer.from(comparison, 'base64'));
    await save('overlay', Buffer.from(overlay, 'base64'));
    console.log(prefix + '    render, comparison and overlay saved to artifacts/overlays/');
  }
} finally {
  await browser.close();
}
