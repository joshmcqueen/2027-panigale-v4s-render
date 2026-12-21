# Native Three.js garage

The source model lives in [src/bike](src/bike). TypeScript functions build the actual meshes, textures and materials at load time. No CAD application, Blender project or purchased vehicle model is required. The browser and the optional [WebGPU still renderer](tools/tracing/README.md) share this source.

## Coordinates and assembly

The garage is in metres, with Y up. The bike uses millimetres internally, with X forward and Z to the rider’s right. Its root applies the 0.001 scale and places the midpoint between the axles at X = 0. A single Y = 0 plane represents the floor. The light comes through the pit opening at positive X.

| Datum | Local position or size in mm |
|---|---|
| Rear axle | (0, 336, 0) |
| Front axle | (1477, 300, 0) |
| Rim bead diameter | 431.8 on all three wheel sets |
| Brake rotor diameter | 330 front, 245 rear |
| Seat reference | (471, 850, 0) |
| Swingarm pivot estimate | (595, 420, 0) |

[model.ts](src/bike/model.ts) assembles named groups. [anchors.ts](src/bike/anchors.ts) places transforms at axle centers, the steering axis, suspension pivot, exhaust mounts, spool pickups and stand contacts. The static viewer batches compatible surfaces inside each replaceable assembly. Pass `false` to the Bike constructor to retain individual meshes for GLB export and future animation work. The current rig has no running suspension or rider simulation.

## Models, finishes and equipment

The garage starts on the Ducati Red V4 S with forged wheels, Öhlins suspension, treaded tires, a solo seat and the low silencer. Selecting the V4 changes the fairing and screen markings, lower panel color, wheels and suspension. The base bike has cast Y-spoke wheels, a Showa fork and a Sachs rear shock. It always uses Ducati Red. Returning to the S restores the previous S finish.

[The finish list](src/bike/finishes.ts) follows the [worldwide configurator](references/finishes/configurator/README.md). Each bike has its own [paint materials and canvas textures](src/bike/paint.ts). Switching paint updates the existing materials on the nose, wings, sides, tank and tail. [Fairing graphics](src/bike/graphics.ts) use shared bike coordinates to continue artwork across panel seams. The [marketing guide](references/finishes/marketing/README.md) records sources for the visible trim differences. The source photos stay out of the viewer.

The `plate` setting controls the mirrors, plate holder and rear indicators together. It starts off. Titanium replaces the exhaust and matching belly panels and hides both road assemblies while preserving the stock exhaust preference. The factory photo overlays and stock GLB captures explicitly enable road equipment. Carbon changes only the wheels.

No stand is visible by default. The paddock pose pitches around the front contact point and lifts the back tire by about 37 mm. The kickstand pose leans left by about 12 degrees with a small pitch correction for tire curvature. Stance, camera, exhaust and carbon selections survive model and finish changes.

## Rendering

- [Lighting](src/render/lighting.ts) builds a filtered HDR environment, ceiling strips, area lights and a shadowed daylight key. A second orthographic camera looks up at the assembled bike. Its height map generates three contact shadow widths. [The floor](src/render/reflection.ts) reflects the current build with a mip-filtered view from below.
- [Film](src/render/film.ts) accumulates 32 views with subpixel offsets into a half-float target, with depth-aware background blur, local occlusion, highlight bloom and a display transform. It stops drawing once the frame settles. Any camera, equipment or size change discards the prior accumulation. The viewport uses the device pixel ratio up to 5.5 million pixels.
- [Camera presets](src/views.ts) interpolate in spherical coordinates. A clipping plane cuts away walls and props behind the lens during a tight orbit. The floor and bike always remain intact.
- The separate still renderer runs a five-bounce path tracer with denoising. Its area lights and thin-sheet glass differ from the interactive renderer. The GLBs contain the selected motorcycle, without the studio lighting, floor shaders or post-processing.

## Model limits

This is a photographic reconstruction using pre-release US specifications and worldwide finish references. Paint tones, surface gloss, decal placement, cast spoke thickness and fork cap details are visual estimates. The exact top and underside contours, mirror widths, control locations, internal ducting, hidden brackets, headers and sensors, stand deployment and suspension sag are estimates. Tire profiles, tread spacing, markings and fine hardware are hand-built interpretations. The garage, telemetry display and pit-lane scenery are illustrative. No circuit survey or full lap is included.

The reference overlays align each side at the axle caps and the front at the tire contact patch. They compare an orthographic clay render to perspective photographs, some with a stand or different trim. They are useful for silhouette review and cannot establish a manufacturing tolerance.
