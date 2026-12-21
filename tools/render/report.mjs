// Run after the render checks and both WebGPU captures. The generated page
// needs only the artifacts folder, with no server or network dependencies.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'

const local = path => new URL('../../artifacts/' + path, import.meta.url)
const json = path => JSON.parse(readFileSync(local(path), 'utf8'))
const size = path => statSync(local(path)).size
const seconds = ms => (ms / 1000).toFixed(2) + ' s'
const review = json('review/performance.json')
const timing = json('timing/timing.json')
const configs = new Set(review.captures.map(c => JSON.stringify(c.state)))
const modes = Object.values(timing.modes)
const renderer = modes[0].display.renderer
const chip = renderer.match(/Metal Renderer: ([^,]+)/)?.[1] ?? renderer
const issues = [...review.failures, ...review.warnings, ...timing.errors]
const png = (path, alt) => {
  size(path)
  return `<a class="zoom" href="${path}" target="_blank" rel="noopener" title="Open full resolution"><img src="${path}" alt="${alt}"></a>`
}
const model = (trim, variant, name) => {
  const path = `models/panigale-${trim}-2027-${variant}.glb`
  return `<a class="download" download href="${path}"><b>${name}</b><span>GLB · ${(size(path) / 1048576).toFixed(1)} MiB ↓</span></a>`
}
const shots = readdirSync(local('tracing/')).filter(f => f.endsWith('.json')).map(file => ({
  ...json('tracing/' + file), path: 'tracing/' + file.replace(/\.json$/, '.png'),
})).sort((a, b) => b.width - a.width || b.spp - a.spp)
function pair(stock) {
  const name = stock ? 'Factory' : 'Carbon + titanium'
  const shot = shots.find(s => stock ? s.view === 'hero' && !s.carbon && !s.race && s.plate !== false && s.stance === 'free'
    : s.view === 'rear' && s.carbon && s.race && s.stance === 'rear')
  if (!shot) throw Error('Missing ' + name + ' still. Run both presets in tools/tracing.')
  const caption = stock ? 'Forged aluminum wheels · Low stock exhaust · Freestanding'
    : 'Carbon fiber wheels · Akrapovič undertail · Paddock stand'
  return [name, `<figure>
    <div class="traced">${png(shot.path, caption)}</div>
    <div class="live">${png('inspect/' + (stock ? 'hero' : 'leftRear-rear-CT') + '.png', caption)}</div>
    <figcaption><b>${caption}</b><span class="traced">${shot.width} × ${shot.height} · ${shot.spp} samples per pixel · ${seconds(shot.timeMs)}</span>
    <span class="live">Three.js · WebGL</span></figcaption></figure>`]
}

// Both tab groups use native keyboard-accessible radio buttons.
function tabs(id, label, items) {
  return `<div class="switches" role="radiogroup" aria-label="${label}">` + items.map(([name], i) =>
    `<label><input type="radio" name="${id}" value="${i}" ${i === 0 ? 'checked' : ''}><span>${name}</span></label>`
  ).join('') + '</div>'
}
const panels = (id, items) => items.map(([, html], i) =>
  `<div data-set="${id}" ${i ? 'hidden' : ''}>${html}</div>`).join('')
const bikes = [pair(true), pair(false)]
const overlays = [['S right', 'right'], ['S left', 'left'], ['S front', 'front'], ['V4 right', 'v4-right']].map(([name, file]) => {
  const prefix = 'overlays/' + file
  size(prefix + '-comparison.png')
  return [name, `<figure>${png(prefix + '-overlay.png', name + ' reference with the model silhouette overlaid')}
    <figcaption><span>Cyan shows the model outline. Amber marks alignment guides.</span>
    <a href="${prefix}-comparison.png" target="_blank" rel="noopener">View side by side ↗</a></figcaption></figure>`]
})
const details = [['nose', 'Nose and winglets'], ['cockpit', 'Cockpit'], ['rim-free-C', 'Carbon rear wheel'], ['exhaust-free-T', 'Titanium outlets']]
const timingRows = modes.map(({ display, orbit, swap }) =>
  `<tr><th>${display.fullscreen ? 'Full screen' : 'Windowed'}<small>${display.buffer.join(' × ')} px</small></th>
  <td>${orbit.medianMs.toFixed(1)} ms</td><td>${seconds(orbit.afterRelease.gpuCompleteMs)}</td><td>${seconds(swap.gpuCompleteMs)}</td></tr>`).join('')

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>2027 Ducati Panigale V4 and V4 S · Garage review</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0e1013;color:#f8f9fa;font:15px/1.55 system-ui,sans-serif;color-scheme:dark}
main{width:min(93%,1320px);margin:auto;padding:36px 0 64px}
h1,h2,figure,p{margin:0}h1,h2{letter-spacing:-.04em;line-height:1.1;text-wrap:balance}
h1{font:italic 800 clamp(32px,4vw,60px)/1 "Arial Narrow",system-ui,sans-serif;letter-spacing:-.055em;text-transform:uppercase}
em{color:#fa3036}h2{font-size:clamp(24px,2.2vw,34px);font-weight:640}b{font-weight:600}
section{margin-top:clamp(36px,5vw,66px);padding-top:28px;border-top:1px solid #303338}
p{max-width:74ch;color:#bfc3ca;margin-top:14px}
header,.row,figcaption,.download,footer{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px}
header{margin-bottom:28px}.row{margin-bottom:18px}
.eyebrow{display:block;letter-spacing:.15em;font-weight:650;text-transform:uppercase;font-size:11px;margin-bottom:9px;color:#c0c3ca}
.eyebrow:before{content:'';display:inline-block;transform:skew(-18deg);width:24px;height:9px;background:#ff252d;margin-right:10px}
a{color:inherit;text-decoration:none}a:not(.zoom):hover{text-decoration:underline}a:focus-visible,label:focus-within{outline:2px solid white;outline-offset:3px}
.launch{padding:12px 20px;border-radius:999px;background:#dc141c;color:white;font-size:14px;font-weight:650}
.switches{display:inline-flex;padding:3px;gap:2px;background:#080a0d;border:1px solid #32353b;border-radius:12px;font-size:13px;font-weight:570}
label{position:relative;cursor:pointer;border-radius:8px}label span{display:block;padding:7px 14px;border-radius:8px;color:#bbc0c9}
input{position:absolute;width:1px;height:1px;opacity:0}input:checked+span{color:white;background:#353940}label:hover span{color:white}
body:not(.viewer) .live,.viewer .traced{display:none}
.zoom{display:block;cursor:zoom-in}img{display:block;width:100%;border-radius:10px;background:#191c20}
.stage img{object-fit:contain;max-height:72vh;background:#090b0e}
.finishes{overflow:auto;border-radius:10px}
.finishes img{min-width:1120px}
figcaption{margin-top:12px;font-size:13px;gap:5px 15px}figcaption span,small,.download span{color:#aeb4bd}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:18px;margin-top:24px}
.split{display:grid;grid-template-columns:1fr 1fr;gap:5%}
.download{border:1px solid #393d44;padding:15px 18px;border-radius:10px;margin-top:12px;background:#171a1f;font-size:14px}
.download:hover{border-color:#747982}
table{margin-top:20px;width:100%;border-collapse:collapse;text-align:right;font-size:14px;font-variant-numeric:tabular-nums}
th,td{border-bottom:1px solid #303338;padding:10px 0;font-weight:500}th:first-child{text-align:left}small{display:block}
thead th,footer{font-size:12px;color:#aeb4bd}footer{margin-top:28px}footer a{padding:6px 0}
@media(max-width:900px){.grid{grid-template-columns:1fr 1fr;gap:18px 12px}.split{display:block}.split>div+div{margin-top:36px}}
@media(max-width:630px){body{font-size:14px}main{padding:24px 0 32px;width:91%}header{margin-bottom:18px;gap:19px}
.launch{font-size:13px;padding:9px 15px}.row{gap:10px}label span{padding:6px 11px}.switches{font-size:12px}
.stage img{max-height:none}figcaption{font-size:12px}table{font-size:12px}.download{padding:12px}thead th{font-size:11px}}
</style></head>
<body id="top"><main>
<header><div><span class="eyebrow">2027 Ducati · Portimão garage</span><h1>Panigale V4 &amp; V4 <em>S</em></h1></div>
<a class="launch" href="http://127.0.0.1:5173/">Open live garage ↗</a></header>
<div class="row">${tabs('bike', 'Motorcycle', bikes)}${tabs('mode', 'Render method', [['Path traced'], ['Viewer capture']])}</div>
<div class="stage">${panels('bike', bikes)}</div>
<p>Both renders use the same Three.js model. The WebGPU stills use separate lighting, glass and depth of field. Select any image to inspect it at full resolution.</p>
<section><div class="row"><h2>Factory finishes</h2><a href="review/finishes.png" target="_blank" rel="noopener">Open all 14 builds at full size ↗</a></div>
<p>Choose the bike’s name at the upper left to change the model or finish. The V4 comes in Ducati Red. The V4 S adds ten more colors and two liveries. Colors and decal placement are visual estimates based on Ducati’s configurator.</p>
<p>Each bike has its standard wheels and exhaust. The mirrors and plate holder are off, as they are when the garage opens.</p>
<div class="row"><a href="ui/desktop-finishes.png" target="_blank" rel="noopener">Desktop menu ↗</a><a href="ui/mobile-finishes.png" target="_blank" rel="noopener">Mobile menu ↗</a></div>
<div class="finishes">${png('review/finishes.png', 'V4 in red and V4 S in 11 colors and two liveries, with right, left, nose and tail views')}</div></section>
<section><div class="row"><h2>Details</h2><a href="inspect/ui.png" target="_blank" rel="noopener">View garage controls ↗</a></div>
<div class="grid">${details.map(([file, title]) => `<figure>${png('inspect/' + file + '.png', title)}<figcaption>${title}</figcaption></figure>`).join('')}</div></section>
<section><div class="row"><h2>Equipment and stance</h2><a href="review/performance.json">${configs.size} configurations · Test log ↗</a></div>
${png('review/contact-sheet.png', 'Wheel and exhaust options across freestanding, kickstand and paddock stand positions')}
<p><a href="review/orbit.png" target="_blank" rel="noopener">Inspect the full orbit ↗</a></p>
<p>The stock exhaust allows the mirrors and plate holder to be fitted or removed together. The Akrapovič system hides both until the stock exhaust returns. Both wheel sets keep the road tires and standard brakes.</p></section>
<section><div class="row"><h2>Reference overlays</h2>${tabs('angle', 'Reference angle', overlays)}</div>
<div class="stage">${panels('angle', overlays)}</div>
<p>The side views align at the axles. The front view uses the estimated tire width. Perspective and suspension loading affect the match. Hidden pipe runs, brackets, underbody shapes and kickstand angle are estimates. Ducati Red is a visual match to the photos.</p></section>
<section class="split"><div><h2>Viewer performance</h2>
<p>${chip} · Headless Chrome ${timing.chrome.split('.')[0]} · Simulated Retina display</p>
<table><thead><tr><th>Buffer</th><th>Median frame</th><th>After orbit</th><th>After swap</th></tr></thead><tbody>${timingRows}</tbody></table>
<p>After release or a warm equipment swap, timing runs until the GPU finishes ${timing.samples} samples. Orbit timing includes camera glide.</p>
<footer><a href="timing/timing.json">Timing data ↗</a>${issues.length ? '<b>Check the logs for test issues.</b>' : ''}</footer></div>
<div><h2>Motorcycle models</h2><p>Each download contains the freestanding bike with its materials and textures. The garage stays in the viewer.</p>
${model('v4', 'stock', 'V4 · Factory')}${model('v4s', 'stock', 'V4 S · Factory')}${model('v4s', 'carbon-titanium', 'V4 S · Carbon + titanium')}
<footer><a href="#top">Back to top ↑</a></footer></div></section></main>
<script>
for (const set of document.querySelectorAll('.switches')) {
  const update = () => {
    const {name, value} = set.querySelector(':checked')
    if (name === 'mode') document.body.classList.toggle('viewer', value === '1')
    else document.querySelectorAll('[data-set="' + name + '"]').forEach((panel, i) => panel.hidden = i !== Number(value))
  }
  set.addEventListener('change', update)
  update()
}
</script></body></html>`
size('review/orbit.png')
size('inspect/ui.png')
size('ui/desktop-finishes.png')
size('ui/mobile-finishes.png')
writeFileSync(local('index.html'), html)
console.log('Garage review saved to artifacts/index.html')
