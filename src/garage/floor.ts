import * as THREE from 'three'

// A tile covers 3 m. Both noise and the wear strokes wrap in texture space so
// there are no cuts in the normals when a strip light reflects across a join.
const N = 1024
const mask = N - 1
const index = (u: number, v: number) => (v & mask) * N + (u & mask)
const smooth = (t: number) => t * t * (3 - 2 * t)
const byte = (x: number) => Math.max(0, Math.min(255, Math.round(x)))

function coating() {
  let seed = 0x46375634
  function rand() {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 4294967296
  }

  function noise(w: number, h = w) {
    const lattice = Float32Array.from({ length: w * h }, () => rand() * 2 - 1)
    return (x: number, y: number) => {
      const u = x * w / N, v = y * h / N
      const i = u | 0, j = v | 0
      const k = (i + 1) % w, row = j * w, next = ((j + 1) % h) * w
      const a = smooth(u - i), b = smooth(v - j)
      return (1 - b) * (lattice[row + i] * (1 - a) + lattice[row + k] * a)
        + b * (lattice[next + i] * (1 - a) + lattice[next + k] * a)
    }
  }

  const wear = new Float32Array(N * N)
  // Faint rubber transfer in broken, slightly curved ribbons. The grooves
  // along a single ribbon share their steering direction and fade at the ends.
  for (let pass = 0; pass < 12; pass++) {
    const start = Math.floor(rand() * N), center = rand() * N
    const slope = (rand() - .5) * .45, bend = (rand() - .5) * 65
    const span = 100 + Math.floor(rand() * 660)
    const halfWidth = 9 + Math.floor(rand() * 14)
    const ribs = Float32Array.from({ length: halfWidth * 2 + 1 }, () => .2 + rand() * .8)
    for (let x = 0; x < span; x++) {
      const t = x / span
      const curve = center + x * slope + t * t * bend
      const fade = 4 * t * (1 - t)
      for (let y = -halfWidth; y <= halfWidth; y++) {
        const k = Math.floor(curve) + y
        const a = curve - Math.floor(curve)
        const v = fade * (1 - (y / halfWidth) ** 2) * ribs[y + halfWidth]
        wear[index(start + x, k)] += v * (1 - a)
        wear[index(start + x, k + 1)] += v * a
      }
    }
  }

  // Shallow, irregular hairline scratches from equipment being moved around.
  const scratches = new Float32Array(N * N)
  for (let s = 0; s < 360; s++) {
    const x = rand() * N, y = rand() * N
    const angle = (rand() - .5) * (rand() < .45 ? .5 : Math.PI)
    const dx = Math.cos(angle), dy = Math.sin(angle)
    const length = Math.floor(8 + 134 * rand() ** 3)
    const strength = .15 + rand() * .65
    for (let i = 0; i < length; i++) {
      const v = y + i * dy, row = Math.floor(v), col = Math.floor(x + i * dx)
      const depth = strength * Math.sin(Math.PI * i / length) * (.45 + .55 * rand())
      scratches[index(col, row)] += depth * (1 - (v - row))
      scratches[index(col, row + 1)] += depth * (v - row)
    }
  }

  const cloud = noise(5), haze = noise(17), flake = noise(54), grit = noise(214)
  const roller = noise(25, 350)
  const albedo = new Uint8Array(N * N * 4)
  const surface = new Uint8Array(N * N * 4)
  const normals = new Uint8Array(N * N * 4)
  const relief = new Float32Array(N * N)
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x, k = i * 4
      const base = cloud(x, y) + .68 * haze(x, y) + .45 * flake(x, y)
      const spec = grit(x, y) + .7 * roller(x, y)
      const dust = (rand() + rand() - 1) + (rand() < .011 ? (rand() - .4) * 4 : 0)
      const rubber = wear[i] * (.75 + .25 * rand()), cut = scratches[i]
      const c = byte(190 + base * 10 + spec * 6 + dust * 14 - rubber * 20 + cut * 36)
      albedo[k] = albedo[k + 1] = albedo[k + 2] = c
      albedo[k + 3] = 255
      // glTF-compatible packed occlusion, roughness and metalness.
      surface[k] = surface[k + 3] = 255
      surface[k + 1] = byte(177 + base * 14 + spec * 13 + dust * 24 + cut * 61 + rubber * 42)
      relief[i] = .02 * base + .016 * spec + .012 * dust - .046 * cut
    }
  }
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 4
      const u = relief[index(x - 1, y)] - relief[index(x + 1, y)]
      const v = relief[index(x, y - 1)] - relief[index(x, y + 1)]
      const nz = 127.5 / Math.sqrt(1 + u * u + v * v)
      normals[k] = byte(127.5 + u * nz)
      normals[k + 1] = byte(127.5 + v * nz)
      normals[k + 2] = byte(127.5 + nz)
      normals[k + 3] = 255
    }
  }

  function tile(name: string, data: Uint8Array, colorSpace: THREE.ColorSpace = THREE.NoColorSpace) {
    const texture = new THREE.DataTexture(data, N, N)
    texture.name = name
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(11.5 / 3, 2)
    texture.generateMipmaps = true
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.anisotropy = 8
    texture.colorSpace = colorSpace
    texture.needsUpdate = true
    return texture
  }
  const orm = tile('Epoxy wear', surface)
  return new THREE.MeshStandardMaterial({
    name: 'Workshop • graphite epoxy',
    color: 0x696c70, map: tile('Epoxy grain', albedo, THREE.SRGBColorSpace),
    metalness: 0, metalnessMap: orm, roughness: .55, roughnessMap: orm,
    normalMap: tile('Epoxy relief', normals),
  })
}

export function floor(): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 6), coating())
  mesh.name = 'Pit box floor'
  mesh.rotation.x = -Math.PI / 2
  mesh.position.x = -2.25
  mesh.receiveShadow = true
  return mesh
}
