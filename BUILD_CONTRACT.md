# Native Three.js garage

The source model lives in [src/bike](src/bike). TypeScript functions build the actual meshes, textures and materials at load time. No CAD application, Blender project or purchased vehicle model is required. The browser and the optional [WebGPU still renderer](tools/tracing/README.md) share this source.

## Coordinates and assembly

The garage is in metres, with Y up. The bike uses millimetres internally, with X forward and Z to the rider’s right. Its root applies the 0.001 scale and places the midpoint between the axles at X = 0. A single Y = 0 plane represents the floor. The light comes through the pit opening at positive X.

| Datum | Local position or size in mm |
|---|---|
| Rear axle | (0, 336, 0) |
| Front axle | (1477, 300, 0) |
| Rim bead diameter | 431.8 on both wheel sets |
| Brake rotor diameter | 330 front, 245 rear |
| Seat reference | (471, 850, 0) |
| Swingarm pivot estimate | (595, 420, 0) |

[model.ts](src/bike/model.ts) assembles named groups. [anchors.ts](src/bike/anchors.ts) places transforms at axle centers, the steering axis, suspension pivot, exhaust mounts, spool pickups and stand contacts. The static viewer batches compatible surfaces inside each replaceable assembly. Pass `false` to the Bike constructor to retain individual meshes for GLB export and future animation work. The current rig has no running suspension or rider simulation.

The upright stock bike has forged wheels, treaded tires, a solo seat, low silencer and plate carrier. Carbon changes just the wheels. Titanium replaces the exhaust and matching belly panels and removes the plate carrier. The plate switch stores your preference for the stock exhaust independently. The solo seat is compatible with both. Wheel and exhaust selection stay independent of the garage pose. No stand is visible by default. The paddock pose pitches around the front contact point and lifts the back tire by about 37 mm. The kickstand pose leans left by about 12 degrees with a small pitch correction for tire curvature.

## Rendering

- [Lighting](src/render/lighting.ts) builds a filtered HDR environment, ceiling strips, area lights and a shadowed daylight key. A second orthographic camera looks up at the assembled bike. Its height map generates three contact shadow widths. [The floor](src/render/reflection.ts) reflects the current build with a mip-filtered view from below.
- [Film](src/render/film.ts) accumulates 32 views with subpixel offsets into a half-float target, with depth-aware background blur, local occlusion, highlight bloom and a display transform. It stops drawing once the frame settles. Any camera, equipment or size change discards the prior accumulation. The viewport uses the device pixel ratio up to 5.5 million pixels.
- [Camera presets](src/views.ts) interpolate in spherical coordinates. A clipping plane cuts away walls and props behind the lens during a tight orbit. The floor and bike always remain intact.
- The separate still renderer runs a five-bounce path tracer with denoising. Its area lights and thin-sheet glass differ from the interactive renderer. The GLBs contain the selected motorcycle, without the studio lighting, floor shaders or post-processing.

## Model limits

This is a photographic reconstruction of a pre-release US bike. The paint is a visual match. The exact top and underside contours, mirror widths, control locations, internal ducting, hidden brackets, headers and sensors, stand deployment and suspension sag are estimates. Tire profiles, tread spacing, markings and fine hardware are hand-built interpretations. The garage, telemetry display and pit-lane scenery are illustrative. No circuit survey or full lap is included.

The reference overlays align each side at the axle caps and the front at the tire contact patch. They compare an orthographic clay render to perspective photographs, some with a stand or different trim. They are useful for silhouette review and cannot establish a manufacturing tolerance.
