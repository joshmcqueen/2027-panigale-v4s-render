import * as THREE from 'three'

// GLTFExporter draws normal maps into a canvas to correct their tangent-space
// convention. A DataTexture's raw pixel buffer isn't a CanvasImageSource.
function exportMaterial(material: THREE.Material): THREE.Material {
  if (!(material instanceof THREE.MeshStandardMaterial)) return material
  const normal = material.normalMap
  if (!(normal instanceof THREE.DataTexture)) return material

  const { width, height, data } = normal.image
  if (!data || normal.format !== THREE.RGBAFormat || normal.type !== THREE.UnsignedByteType) {
    throw new Error(`Expected RGBA8 normal map for ${material.name}`)
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(width, height)
  pixels.data.set(data)
  ctx.putImageData(pixels, 0, 0)
  const copy = material.clone()
  copy.normalMap = new THREE.Texture().copy(normal)
  copy.normalMap.source = new THREE.TextureSource(canvas)
  return copy
}

export async function exportBike(root: THREE.Group): Promise<Blob> {
  // Snapshot pose and selection before yielding. Reuse the geometry buffers
  // and shared textures so the full editable hierarchy stays affordable.
  const bike = root.clone()
  const materials = new Map<THREE.Material, THREE.Material>()
  function prepare(material: THREE.Material) {
    if (!materials.has(material)) materials.set(material, exportMaterial(material))
    return materials.get(material)!
  }
  bike.traverseVisible(node => {
    if (node instanceof THREE.Mesh) {
      node.material = Array.isArray(node.material) ? node.material.map(prepare) : prepare(node.material)
    }
  })

  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js')
  const exporter = new GLTFExporter()
  // Give the browser chances to paint and finish encoding embedded textures.
  let lastYield = performance.now()
  exporter.register(() => ({
    async writeMaterialAsync() {
      if (performance.now() - lastYield < 20) return
      await new Promise<void>(resolve => setTimeout(resolve, 0))
      lastYield = performance.now()
    },
  }))
  const glb = await exporter.parseAsync(bike, { binary: true, onlyVisible: true })
  if (!(glb instanceof ArrayBuffer)) throw new Error('Expected a binary glTF export')
  return new Blob([glb], { type: 'model/gltf-binary' })
}
