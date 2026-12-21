import { defineConfig } from 'vite'

export default defineConfig({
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
