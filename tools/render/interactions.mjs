// Run against the ordinary viewer, without the review API or a preserved WebGL buffer.
// node tools/render/interactions.mjs [http://127.0.0.1:5173]
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import pkg from '../../package.json' with { type: 'json' };
import { finishes } from './factory.mjs';

const url = new URL('/', process.argv[2] ?? 'http://127.0.0.1:5173').href;
const output = new URL('../../artifacts/ui/', import.meta.url);
const stances = ['free', 'side', 'rear'];
const devices = [
  { name: 'desktop', viewport: { width: 1440, height: 900 } },
  { name: 'mobile', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
];

async function checkConfig(page, { stance, carbon, race, plate }) {
  for (const key of stances) {
    const control = page.locator(`[data-stance="${key}"]`);
    assert.equal(await control.getAttribute('aria-pressed'), String(key === stance), key);
  }
  for (const [key, on] of Object.entries({ carbon, race, plate: plate && !race })) {
    const control = page.locator(`[data-toggle="${key}"]`);
    assert.equal(await control.getAttribute('aria-checked'), String(on), key);
    assert.equal(await control.isDisabled(), key === 'plate' && race, key);
  }
}

async function checkLayout(page, menu = '') {
  const issues = await page.evaluate(menu => {
    const problems = [];
    const html = document.documentElement;
    if (html.scrollWidth > innerWidth || html.scrollHeight > innerHeight) problems.push('Page overflow');
    const controls = menu || '#configure, #dock, #dock-toggle, #dock [data-model], #hide, #about, #cameras, #reset, [data-toggle], [data-stance]';
    for (const item of document.querySelectorAll(controls)) {
      const { x, y, right, bottom, width, height } = item.getBoundingClientRect();
      if (x < -1 || y < -1 || right > innerWidth + 1 || bottom > innerHeight + 1 || !width || !height) {
        problems.push(`Clipped or missing control ${item.id || item.textContent.trim()}`);
      }
    }
    const canvas = document.querySelector('#app canvas').getBoundingClientRect();
    if (canvas.width !== innerWidth || canvas.height !== innerHeight) problems.push('Canvas does not fill viewport');
    return problems;
  }, menu);
  assert.deepEqual(issues, []);
}

async function checkSelection(page, model, finish) {
  for (const root of ['#dock', '#configuration']) {
    assert.equal(await page.locator(`${root} [data-model][aria-pressed="true"]`).getAttribute('data-model'), model);
    assert.equal(await page.locator(`${root} [data-finish][aria-pressed="true"]`).getAttribute('data-finish'), finish);
  }
  assert.equal(await page.locator('#model-name').textContent(), model === 'v4' ? 'Panigale V4' : 'Panigale V4 S');
  assert.equal(await page.locator('#finish-name').textContent(), finishes[finish]);
  assert.equal(await page.locator('#dock-finish-name').textContent(), finishes[finish]);
  const index = String(Object.keys(finishes).indexOf(finish) + 1).padStart(2, '0');
  assert.equal(await page.locator('#finish-count').textContent(), `${index} / ${model === 'v4' ? '01' : '13'}`);
}

// The dock can be removed, faded out, or translated off screen.
async function dockVisible(page, expected) {
  await page.waitForFunction(visible => {
    const dock = document.querySelector('#dock');
    if (!dock) return !visible;
    const { x, y, width, height } = dock.getBoundingClientRect();
    const painted = dock.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const center = document.elementFromPoint(x + width / 2, y + height / 2);
    return (painted && dock.contains(center)) === visible;
  }, expected);
}

const difference = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;

// Compare actual composited pixels, allowing for progressive antialiasing.
// Keep the header, dock, and button hover effects outside the sampled region.
async function cameraSample(page, tail = false) {
  const { width, height } = page.viewportSize();
  // The expanded dock lifts the rear three-quarter view on desktop.
  const clip = tail
    ? { x: width * .64, y: height * (width > height ? .18 : .41), width: width * .14, height: width * .12 }
    : { x: width * .15, y: height * .225, width: width * .7, height: height * .4 };
  let previous;
  const start = Date.now();
  while (Date.now() - start < 15000) {
    const shot = await page.screenshot({ type: 'jpeg', clip, quality: 90, scale: 'css' });
    const pixels = await page.evaluate(async data => {
      const image = new Image();
      image.src = 'data:image/jpeg;base64,' + data;
      await image.decode();
      const ctx = new OffscreenCanvas(96, 64).getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, 96, 64);
      return Array.from(ctx.getImageData(0, 0, 96, 64).data);
    }, shot.toString('base64'));
    if (previous && Date.now() - start > 450 && difference(previous, pixels) < .25) return pixels;
    previous = pixels;
  }
  assert.fail('Camera did not settle');
}

async function exercise(page, name, touch) {
  const press = selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
  const capture = async file => writeFile(new URL(file, output), await page.screenshot());
  async function checkDock(expanded) {
    await page.locator('footer').evaluate(async footer => {
      await Promise.all(footer.getAnimations().map(animation => animation.finished));
    });
    await dockVisible(page, expanded);
    const button = page.locator('#dock-toggle');
    assert.equal(await button.getAttribute('aria-controls'), 'dock');
    assert.equal(await button.getAttribute('aria-expanded'), String(expanded));
    assert.match(await button.innerText(), expanded ? /Collapse/i : /Customize/i);
    await checkLayout(page, expanded ? '' : '#configure, #cameras, #hide, #dock-toggle');
    if (!expanded) return;
    // Check actual hit targets before a click or tap can auto-scroll them into view.
    const selector = touch ? '#dock [data-finish][aria-pressed="true"]' : '#dock [data-finish]:not([hidden])';
    await page.waitForFunction(selector => {
      const chips = [...document.querySelectorAll(selector)];
      return chips.length && chips.every(chip => {
        const { x, y, width, height } = chip.getBoundingClientRect();
        return chip.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      });
    }, selector, { timeout: 3000 });
  }
  const expected = { stance: 'free', carbon: false, race: false, plate: false };
  await page.goto(url);
  await page.locator('#dock').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await checkDock(true);
  await checkConfig(page, expected);
  await checkSelection(page, 'v4s', 'red');
  if (!touch) assert.match(await page.locator('#location').innerText(), /PADDOCK 2027$/);
  await cameraSample(page);
  await capture(`${name}-stock.png`);

  // Walk all six visible equipment combinations in each stance.
  async function toggle(key) {
    await press(`[data-toggle="${key}"]`);
    expected[key] = !expected[key];
    await checkConfig(page, expected);
  }
  for (const stance of stances) {
    if (stance !== expected.stance) {
      await press(`[data-stance="${stance}"]`);
      expected.stance = stance;
      await checkConfig(page, expected);
    }
    for (const key of ['carbon', 'plate', 'carbon', 'race', 'carbon', 'race', 'plate']) await toggle(key);
  }
  await toggle('race');
  await checkLayout(page);
  const hero = await cameraSample(page);
  await press('#cameras');
  await page.locator('[data-view="leftRear"]').waitFor();
  await checkLayout(page, '[data-view]');
  await press('[data-view="leftRear"]');
  const rear = await cameraSample(page);
  await checkConfig(page, expected);
  if (touch) await capture('mobile-carbon-titanium.png');

  // About should dismiss the camera menu and keep garage shortcuts inactive.
  await press('#cameras');
  await press('#about');
  const about = page.getByRole('dialog', { name: 'Building the Panigale' });
  await about.waitFor();
  const version = about.locator('.version');
  assert.ok(await version.isVisible());
  assert.equal(await version.innerText(), 'v' + pkg.version.replace(/\.0$/, ''));
  assert.equal(await page.locator('#views').isVisible(), false);
  const copy = (await about.innerText()).replace(/\s+/g, ' ');
  assert.match(copy, /V4 comes in Ducati Red/);
  assert.match(copy, /V4 S.*11 factory colors.*five from Lamborghini/);
  assert.match(copy, /Performance and Ducati Corse liveries/);
  const github = about.getByRole('link', { name: /GitHub/ });
  assert.equal(await github.getAttribute('href'), 'https://github.com/joshmcqueen/2027-panigale-v4s-render');
  assert.equal(await github.getAttribute('target'), '_blank');
  await about.locator('img').evaluate(image => image.decode());
  await capture(`${name}-about.png`);
  const [gallery] = await Promise.all([
    page.waitForEvent('popup'),
    press('#about-dialog .gallery-link'),
  ]);
  try {
    await gallery.locator('#grid .card').first().waitFor();
    assert.equal(await gallery.locator('#grid .card').count(), 153);
    assert.equal(await gallery.locator('#garage').evaluate(a => a.href), url);
    assert.ok(await gallery.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await gallery.locator('nav a[href="#film"]').click();
    assert.equal(await gallery.locator('.movie').count(), 4);
    assert.equal(await gallery.locator('.shot .time').count(), 61);
    const shot = gallery.locator('.shot:has(button)').first();
    await shot.locator('button').click();
    await gallery.locator('.stage img').evaluate(image => image.decode());
    assert.equal(await gallery.getByRole('link', { name: /Play at/ }).getAttribute('href'),
      await shot.locator('.time').getAttribute('href'));
  } finally {
    await gallery.close();
  }
  assert.ok(await about.isVisible());
  await press('#about-dialog summary');
  assert.deepEqual(await about.locator('li').allTextContents(), Object.values(finishes));
  assert.ok(await about.evaluate(el => el.scrollWidth <= el.clientWidth), 'About overflowed horizontally');
  await press('#about-dialog summary');
  await page.keyboard.press('h');
  await page.keyboard.press('r');
  if (touch) await press('#close-about');
  else await page.keyboard.press('Escape');
  await about.waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.activeElement.id), 'about');
  await dockVisible(page, true);
  await checkConfig(page, expected);
  assert.ok(difference(rear, await cameraSample(page)) < 1.5, 'About changed the camera');

  // Compare finishes directly in the dock without opening the title menu.
  const swatches = page.locator('#dock [data-finish]:visible');
  assert.equal(await swatches.count(), Object.keys(finishes).length);
  if (touch) {
    await press('#later');
    await page.locator('#later:disabled').waitFor();
    await press('#earlier');
    await page.locator('#earlier:disabled').waitFor();
    await checkSelection(page, 'v4s', 'red');
  }
  for (const finish of Object.keys(finishes)) {
    await press(`#dock [data-finish="${finish}"]`);
    await checkSelection(page, 'v4s', finish);
  }
  await press('#dock [data-model="v4"]');
  await checkSelection(page, 'v4', 'red');
  assert.equal(await swatches.count(), 1);
  await press(touch ? '#explore-s' : '#dock [data-model="v4s"]');
  await checkSelection(page, 'v4s', 'corse');
  await checkDock(true);
  const painted = await cameraSample(page);
  assert.ok(difference(rear, painted) > .5, 'Dock did not change paint');
  await capture(`${name}-dock.png`);

  // Collapsing just the dock survives hiding and restoring the entire UI.
  await press('#dock-toggle');
  await checkDock(false);
  await cameraSample(page);
  await capture(`${name}-collapsed.png`);
  await press('#hide');
  await page.locator('#restore').waitFor();
  await page.keyboard.press('Escape');
  await checkDock(false);
  await press('#dock-toggle');
  await checkDock(true);
  await checkConfig(page, expected);
  await checkSelection(page, 'v4s', 'corse');
  assert.ok(difference(painted, await cameraSample(page)) < 1.5, 'Restoring the dock changed the bike or camera');

  // The original header menu remains available while the dock is collapsed.
  await press('#dock [data-finish="red"]');
  await press('#dock-toggle');
  const choices = page.locator('#configuration [data-finish]:visible');
  await press('#configure');
  await checkLayout(page, '#configuration, #close-configuration, #configuration [data-model]');
  assert.equal(await choices.count(), Object.keys(finishes).length);
  for (const finish of Object.keys(finishes)) {
    await press(`#configuration [data-finish="${finish}"]`);
    await checkSelection(page, 'v4s', finish);
  }
  await press('#configuration [data-finish="scandal"]');
  await capture(`${name}-finishes.png`);
  await press('#configuration [data-model="v4"]');
  await checkSelection(page, 'v4', 'red');
  assert.equal(await choices.count(), 1);
  assert.equal(await choices.getAttribute('data-finish'), 'red');
  await press('#configuration [data-model="v4s"]');
  await checkSelection(page, 'v4s', 'scandal');
  if (touch) await press('#close-configuration');
  else await page.keyboard.press('Escape');
  assert.equal(await page.locator('#configure').getAttribute('aria-expanded'), 'false');
  await checkDock(false);
  await press('#dock-toggle');
  await checkDock(true);
  await checkConfig(page, expected);
  assert.ok(difference(rear, await cameraSample(page)) > .5, 'Paint did not visibly change');
  await press('#configure');
  await press('#configuration [data-finish="red"]');
  await press('#configure');
  await checkDock(true);
  await checkSelection(page, 'v4s', 'red');
  assert.ok(difference(rear, await cameraSample(page)) < 1.5, 'Selection changed the camera or left stale paint');

  // Changing exhausts must preserve both road preferences on the stock bike.
  await toggle('race');
  const withoutPlate = await cameraSample(page, true);
  await toggle('plate');
  const withPlate = await cameraSample(page, true);
  const plateDelta = difference(withPlate, withoutPlate);
  assert.ok(plateDelta > .5, `Plate holder did not visibly change the tail (${plateDelta})`);
  await toggle('race');
  await toggle('race');
  assert.ok(difference(withPlate, await cameraSample(page, true)) < .3, 'Plate holder did not return');
  await toggle('race');
  await press('#reset');
  const restored = await cameraSample(page);
  await checkConfig(page, expected);
  const moved = difference(hero, rear), reset = difference(hero, restored);
  assert.ok(moved > 8, `Preset did not visibly change the scene (${moved})`);
  assert.ok(reset < 1.5, `Reset did not return to the configured hero view (${reset})`);
  await press('#hide');
  await dockVisible(page, false);
  await page.keyboard.press('Escape');
  await dockVisible(page, true);
  for (const visible of [false, true]) {
    await page.keyboard.press('h');
    await dockVisible(page, visible);
  }
  await checkConfig(page, expected);
  await checkLayout(page);
  console.log(`${name} passed, 18 equipment configurations and 14 factory finishes, plate delta ${plateDelta.toFixed(2)}, preset delta ${moved.toFixed(2)}, reset delta ${reset.toFixed(2)}`);
}

await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  for (const { name, ...options } of devices) {
    const page = await browser.newPage(options);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    try {
      await exercise(page, name, options.hasTouch);
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
