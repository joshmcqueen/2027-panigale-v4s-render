# Portimão still capture

This optional command renders one 16:10 PNG from the current Three.js motorcycle and garage source. It uses its own dependency lockfile and a temporary headless Google Chrome profile. Changes to the bike or pit geometry appear on the next capture. The interactive viewer can stay closed.

## One-time setup

Use a recent Node.js release supported by Vite 8 and a local installation of Google Chrome with native hardware WebGPU. In the repository root, run the following commands.

```sh
cd tools/tracing
npm ci --ignore-scripts
npm run weights
```

The weights command retrieves one 1.84 MB guided HDR model and verifies its SHA-256 digest before writing it beside the scripts. The file is ignored by Git. The command rechecks an existing file without contacting the network. The capture command reads the local model and cannot silently download a replacement.

## Capture

Run these commands from `tools/tracing/`. Each exits after saving a PNG and a JSON record into `artifacts/tracing/` in the project root. Repeating the same command replaces that configuration’s previous files.

```sh
npm run hero
npm run rear
```

The hero preset shows the upright Ducati Red V4 S with mirrors and plate holder from the front right. The rear preset looks from the back left at the carbon wheels, titanium undertail exhaust and rear paddock stand with both road fittings removed. Both use 1920 × 1200 and 64 samples per pixel by default.

Mix any camera, pose and equipment with the capture command. For example, these commands render a side-stand preview with carbon wheels and a larger rear view with the race exhaust and factory wheels.

```sh
npm run capture -- hero --stance side --carbon --width 960 --samples 12
npm run capture -- rear --stance rear --race --width 2304 --samples 80
```

| Input | Choices | Default for capture |
| --- | --- | --- |
| Camera | `hero` or `rear` | `hero` |
| `--stance` | `free`, `rear` or `side` | `free` |
| `--carbon` | Select the carbon rims | Forged aluminum |
| `--race` | Select the titanium system | Stock exhaust |
| `--no-plate` | Remove both mirrors and the plate holder with the stock exhaust | Fitted with stock, removed with titanium |
| `--width` | 400 to 4096 pixels, divisible by 8 | 1920 |
| `--samples` | 1 to 4096 per pixel | 64 |
| `--timeout` | Maximum seconds waiting for a completed frame | 120 |

The script opens a private Vite server on loopback, starting at port 5392, and closes it with the browser when done. During capture, the browser page may only fetch from that local server. The JSON records the selected parts, camera, WebGPU adapter, Chrome version, triangle count, timings and completed sample totals. The recorded wall time starts inside the loaded page and ends when the final frame has been presented. Chrome startup and file encoding are outside that interval.

## Image choices

Both cameras use a 35° vertical field of view. The front-right view places the lens at `[1.62, 1.02, 2.33]` metres looking toward `[0.09, 0.515, 0]`. The still uses five light bounces, physical depth of field, cool outdoor skylight, adjustable rectangular lights and guided Open Image Denoise. The windscreen and smoked covers use thin-sheet transmission in this render. Ceiling fixtures have brighter emitters. The interactive viewer uses a separate lighting and shading setup, so exposure, shadows, reflections and transparent edges can differ.

Inspect the lettering, carbon texture and glass edges at full size. Denoising can soften fine detail, especially with very low sample counts. Increase samples to reduce this effect. Large captures also take more memory and time. If Chrome loses the GPU device, try a smaller width. The tool requires a non-fallback WebGPU adapter.

## Sources

The renderer uses [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) and [oidn-webgpu](https://github.com/pissang/oidn-webgpu). The [Open Image Denoise model](https://github.com/RenderKit/oidn-weights) is distributed under the [Apache License 2.0](LICENSE-oidn-weights.txt). The loader pins the [versioned upstream copy](https://github.com/gkjohnson/three-gpu-pathtracer/blob/v0.0.25/example/src/denoise/rt_hdr_alb_nrm.tza) and its digest in `weights.mjs`.
