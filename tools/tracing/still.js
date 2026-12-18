import * as T from 'three/webgpu'
import { PhysicalCamera } from 'three-gpu-pathtracer'
import { WebGPUPathTracer, OIDNDenoiser } from 'three-gpu-pathtracer/webgpu'
import { initUNetFromURL } from 'oidn-webgpu'
import { Bike, parts } from '../../src/bike/model.ts'
import { floor } from '../../src/garage/floor.ts'
import { architecture } from '../../src/garage/architecture.ts'
import { tools } from '../../src/garage/tools.ts'
import { exterior } from '../../src/garage/exterior.ts'

const now = () => performance.now()
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve))

// Cool skylight over the open pit lane. The garage itself still occludes it.
function skyTexture() {
  const sky = new Uint16Array(256 * 128 * 4)
  for (let y = 0; y < 128; y++) {
    const elevation = Math.sin((y / 127 - .5) * Math.PI)
    const intensity = elevation < 0 ? .13 : 2.4 + 1.5 * (1 - elevation)
    const tint = elevation < 0 ? [1, .93, .89] : [.78, .88, 1]
    const rgba = [...tint.map(c => c * intensity), 1].map(T.DataUtils.toHalfFloat)
    for (let x = 0; x < 256; x++) sky.set(rgba, 4 * (y * 256 + x))
  }
  const environment = new T.DataTexture(sky, 256, 128, T.RGBAFormat, T.HalfFloatType)
  environment.mapping = T.EquirectangularReflectionMapping
  environment.minFilter = environment.magFilter = T.LinearFilter
  environment.needsUpdate = true
  return environment
}

function lightStage(scene) {
  scene.background = scene.environment = skyTexture()
  function strip(color, power, w, h, position, target = [0, .56, 0]) {
    const light = new T.RectAreaLight(color, power, w, h)
    light.position.set(...position)
    light.lookAt(...target)
    light.visibleToCameraRays = false
    scene.add(light)
  }

  // Pit opening, overhead key, cool rim and a vertical reflection in the paint.
  strip(0xfff4e6, 3.1, 4.85, 2.65, [3.38, 1.66, 0])
  strip(0xfffaf2, 13.4, 3.6, .31, [.36, 2.52, 1.74])
  strip(0xddeaff, 15.4, 3.1, .25, [-.65, 2, -1.7])
  strip(0xfff8f3, 4.3, .95, 1.95, [-1.78, 1.38, 1.57])
  // Grazing light on the wheel faces and brake hardware.
  strip(0xe4efff, 2.6, 2.3, .48, [.22, .71, 2.66], [0, .32, 0])
  strip(0xfff6eb, 4.4, 2.2, .46, [-1.21, .61, -1.78], [0, .32, 0])
}

function prepareSurfaces(scene) {
  const materials = new Set()
  let triangles = 0, meshes = 0
  scene.traverseVisible(obj => {
    if (!obj.isMesh) return
    meshes++
    triangles += (obj.geometry.index?.count ?? obj.geometry.attributes.position.count) / 3
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(mat)
  })
  for (const mat of materials) {
    if (mat.name === 'Opal diffuser') mat.emissiveIntensity = 6
    // The live renderer uses alpha-blended covers. The optical skins are open
    // surfaces, so the physical tracer can use its thin-sheet transmission.
    if (['Clear windscreen', 'Smoked polycarbonate', 'Polished windscreen edge'].includes(mat.name)) {
      mat.color.setHex(mat.name === 'Smoked polycarbonate' ? 0xc7d4de : 0xe3f0f6)
      Object.assign(mat, {
        transparent: false, opacity: 1, metalness: 0, roughness: .035, transmission: 1,
        ior: 1.49, clearcoat: 0, thickness: 0, attenuationDistance: Infinity
      })
    }
  }
  return { triangles, meshes, materials: materials.size }
}

function makeCamera(rear) {
  const camera = new PhysicalCamera(35, 1.6, .025, 200)
  const eye = rear ? [-1.96, .99, -2.20] : [1.62, 1.02, 2.33]
  const target = rear ? [-.14, .478, 0] : [.09, .515, 0]
  camera.position.set(...eye)
  camera.lookAt(...target)
  camera.focusDistance = rear ? 2.51 : 2.66
  camera.fStop = 1.88
  camera.apertureBlades = 9
  camera.updateMatrixWorld()
  return { camera, target }
}

const options = new URLSearchParams(location.search)
const width = Number(options.get('width')), height = width * 5 / 8
const spp = Number(options.get('spp'))
const stance = options.get('stance'), view = options.get('view')
const carbon = options.get('carbon') === '1', race = options.get('race') === '1'
const plate = options.get('plate') !== '0' && !race
const report = { width, height, spp, stance, carbon, race, plate, view, three: T.REVISION }
const start = now()
const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' })
if (!adapter || adapter.info.isFallbackAdapter) throw Error('A hardware WebGPU adapter is required')
report.gpu = [adapter.info.vendor, adapter.info.architecture, adapter.info.description, adapter.info.isFallbackAdapter]
const renderer = new T.WebGPURenderer({
  powerPreference: 'high-performance', antialias: false,
  requiredLimits: {
    maxBufferSize: Math.min(adapter.limits.maxBufferSize, 512 * 1024 * 1024),
    maxStorageBufferBindingSize: Math.min(adapter.limits.maxStorageBufferBindingSize, 512 * 1024 * 1024)
  }
})
renderer.toneMapping = T.NeutralToneMapping
renderer.toneMappingExposure = .92
renderer.setPixelRatio(1)
renderer.setSize(width, height)
document.body.appendChild(renderer.domElement)
await renderer.init()
if (!renderer.backend.isWebGPUBackend) throw Error('No native WebGPU backend')
const gpu = renderer.backend.device
gpu.addEventListener('uncapturederror', e => console.error(e.error.message))
const done = () => gpu.queue.onSubmittedWorkDone()

const { camera, target } = makeCamera(view === 'rear')
report.camera = {
  position: camera.position.toArray(), target, fov: camera.fov,
  fStop: camera.fStop, focusDistance: camera.focusDistance
}
const bike = new Bike()
const missing = parts.filter(k => !bike.groups[k])
if (missing.length) throw Error('Incomplete bike with missing groups ' + missing.join(', '))
bike.configure({ stance, carbon, race, plate })
const scene = new T.Scene()
scene.add(bike.root, floor(), architecture(), tools(), exterior())
lightStage(scene)
scene.updateMatrixWorld()
report.groups = bike.names()
report.contacts = bike.contacts
report.geometry = prepareSurfaces(scene)
report.prepareMs = now() - start
console.log('Scene', JSON.stringify(report.geometry))

const tracer = new WebGPUPathTracer(renderer)
Object.assign(tracer, {
  renderDelay: 0, minSamples: 1, fadeDuration: 1, dynamicLowRes: false, maxBounces: 5,
  adaptiveFrameBudget: false, frameBudget: 650000, maxSamples: spp
})
const denoiser = new OIDNDenoiser({ initUNetFromURL, auxWeightsUrl: './rt_hdr_alb_nrm.tza' })
denoiser.addEventListener('error', e => console.error(e.error.message))
tracer.setDenoiser(denoiser)
const buildStart = now()
await tracer.setScene(scene, camera)
await done()
report.buildMs = now() - buildStart
console.log('Acceleration structures built in', report.buildMs.toFixed(0), 'ms')

// A dispatch covers a variable number of paths. Use measured per-pixel totals
// and wait for the denoiser's last tile before capturing the display.
let calls = 0, last = now()
const samplesStart = now()
while (!tracer.complete) {
  await nextFrame()
  tracer.renderSample()
  await done()
  calls++
  if (now() - last > 3000) {
    const counts = await tracer.getSampleCountsAsync()
    console.log(counts.avg.toFixed(1), 'spp', Math.round(now() - samplesStart), 'ms')
    last = now()
  }
  if (denoiser.running) report.preFilterMs ??= now() - samplesStart
}
tracer.renderSample()
await done()
await nextFrame()
report.sampleMs = now() - samplesStart
report.timeMs = now() - start
report.calls = calls
report.counts = await tracer.getSampleCountsAsync()
report.denoised = denoiser.complete
window.rendered = report
