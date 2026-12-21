import { cpSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [{
    name: 'reference-gallery',
    apply: 'build',
    writeBundle({dir}) {
      // Ship the standalone viewer and its previews, leaving the source archive out.
      const thumbs = readdirSync('references/_gallery/thumb').filter(name => name.endsWith('.webp'))
      const files = [
        'index.html', 'catalog.csv', 'technical/dimensions.csv', 'video-stills/timestamps.csv',
        '_gallery/design.css', '_gallery/library.js', '_gallery/viewer.js',
        ...thumbs.map(name => '_gallery/thumb/' + name),
      ]
      for (const file of files) cpSync(join('references', file), join(dir!, 'references', file))
    },
  }],
  optimizeDeps: { include: ['three/addons/exporters/GLTFExporter.js'] },
  server: { watch: { ignored: ['**/artifacts/**', '**/.local/**'] } },
  build: {
    // Cache the renderer separately from editable motorcycle geometry.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name:'three-core',test:/three\.core\.js/ },
            { name:'three-webgl',test:/three\.module\.js/ },
            { name:'three-controls',test:/OrbitControls\.js/ },
          ],
        },
      },
    },
  },
})
