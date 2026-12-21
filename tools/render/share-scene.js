// Dedicated studio shot for the share card. The live garage never loads
// the extra motorcycles or this lighting setup.
import * as THREE from 'three'
import { Bike } from '../../src/bike/model'
import { contactShadow, setupRoom } from '../../src/render/lighting'
import { floorReflection } from '../../src/render/reflection'
import { Film } from '../../src/render/film'
import titleFont from '@fontsource/barlow-condensed/files/barlow-condensed-latin-700-italic.woff2?url'

function backdrop() {
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 p;
      void main(){
        p = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      varying vec3 p;
      void main(){
        float x = abs(p.z);
        float bar = p.y - .24 - .36 * x;
        vec3 red = vec3(1., .0075, .002);
        float radius = pow(max(0., 1. - x * .21), 1.25);
        vec3 color = vec3(.005,.007,.012) + vec3(.07,.09,.13) * exp(-3.*abs(p.y-1.05)) * radius;
        color += red * .47 * exp(-5. * abs(bar));
        color += mix(red, vec3(1.), .19) * 3. * exp(-52. * abs(bar));
        color += red * .8 * exp(-70. * abs(bar - .085));
        gl_FragColor = vec4(color, 1.);
      }`,
  }))
  wall.position.set(-2.15, 2.495, 0)
  wall.rotation.y = Math.PI / 2
  return wall
}

export async function renderCard() {
  const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new THREE.Scene()
  const { garage, ground } = setupRoom(renderer, scene)
  garage.clear().add(ground, backdrop())
  ground.material.color.setHex(0x45474a)
  ground.material.roughness = .38
  const reflect = floorReflection(renderer, scene, garage, ground)
  const rim = new THREE.RectAreaLight(0xff2006, 13, 4, .16)
  rim.position.set(-1.85, 1.3, 0)
  rim.lookAt(0, .5, 0)
  scene.add(rim)

  // Render each contact shadow at the origin before positioning the bike.
  // The floor reflection excludes the shadow planes but includes all bikes.
  function place(model, finish, x, z, yaw) {
    const bike = new Bike()
    bike.configure({ model, finish })
    const mount = new THREE.Group()
    mount.add(bike.root)
    const shadow = contactShadow(renderer, bike.root)
    shadow.render()
    const base = new THREE.Group()
    base.add(shadow.plane)
    for (const group of [mount, base]) {
      group.position.set(x, 0, z)
      group.rotation.y = yaw
    }
    scene.add(mount)
    garage.add(base)
  }
  place('v4', 'red', 0, 0, 0)
  place('v4s', 'performance', -.64, .97, -.71)
  place('v4s', 'corse', -.64, -.97, .71)

  const width = 1200, height = 630
  const film = new Film(renderer)
  film.resize(width * 2, height * 2)
  const camera = new THREE.PerspectiveCamera(25.5, width / height, .025, 200)
  camera.position.set(4.2, .83, 0)
  camera.lookAt(0, .655, 0)
  renderer.shadowMap.needsUpdate = true
  reflect(camera)
  while (film.samples < 32) {
    film.draw(scene, camera, 4)
    if (film.samples % 4 === 0) await new Promise(requestAnimationFrame)
  }

  const font = new FontFace('Barlow', 'url(' + titleFont + ')', { weight: '700', style: 'italic' })
  document.fonts.add(await font.load())
  const card = document.createElement('canvas')
  card.width = width
  card.height = height
  const ctx = card.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(renderer.domElement, 0, 0, width, height)
  // Keep the wordmark inside the center square for compact link previews.
  ctx.font = 'italic 700 98px Barlow'
  ctx.letterSpacing = '1.5px'
  const left = (width - ctx.measureText('PANIGALE V4').width) / 2
  ctx.fillStyle = '#fff'
  ctx.fillText('PANIGALE ', left, 103)
  ctx.fillStyle = '#ff2335'
  ctx.fillText('V4', left + ctx.measureText('PANIGALE ').width, 103)
  return card.toDataURL('image/jpeg', .95).split(',')[1]
}
