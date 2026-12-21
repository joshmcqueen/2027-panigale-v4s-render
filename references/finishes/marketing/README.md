# 2027 Panigale factory finishes

The [Ducati launch release](https://mediahouse.ducati.com/panigale-v4-2027-the-class-benchmark-evolves-512647/?country=uk&lang=eng) lists Ducati Red for the V4. The V4 S adds ten colors and two liveries. The [worldwide configurator](https://configurator.ducati.com/bikes/ww/en/superbike/panv4s7g/PANV4S7G) supplies the menu names, including **Racing Red GP19** for the color called GP19 Red in the release. Local availability may vary.

The [source index](sources.json) credits Ducati Motor Holding S.p.A. and records each original image, page, market, trim, dimensions and SHA-256 digest. It also lists the URLs for both 20-frame Ducati Red rotations on the [US model page](https://www.ducati.com/us/en/bikes/panigale/panigale-v4-2027). Only selected views are stored locally. Keep these references separate from the app's assets and the original gallery.

## What changes

- **Base V4.** Compare the [left side](base-v4-left.png) with [V4S-152 on the right](../../photography/ducati/base-v4-comparison.png). The red lower panels wrap around the engine covers. Black V4 lettering appears there and [beside the screen](base-v4-screen.jpg). The front fork is dark with silver tubes. The cast wheels have five Y-shaped spokes.
- **V4 S colors.** Compare the [red profile](../../photography/ducati/v4-s-ducati-red.png) with [Fearless attitude](fearless-attitude.png), [Carbon Black](carbon-black.png) and [the gray and yellow bikes](grey-and-yellow.jpg). The body color follows the tank, nose, flanks, side panels below the seat, tail and painted wing surfaces. The lower panel carries a red V4 and a contrasting S. Thrilling Black uses [subtle dark lettering](black-detail.jpg).
- **Performance.** The [Factory Made front view](dfm-livery.jpg) shows the red center of the nose, pale wings, black outlined V4 across the upper flank and bold black Ducati lettering lower down. Check the [side profile](../configurator/performance-livery-0.jpg) for the black tank top, white inset and red accents at the seat and tail.
- **Ducati Corse.** The [Racing Signature example](racing-signature-corse.png) shows a red upper fairing, white band and fine stripes. A white V4 crosses the red lower patch above the black panel with white Ducati Corse lettering. White graphics continue onto the rear of the tank and the tail.

The [Ducati Factory Made gallery](https://www.ducati.com/ww/en/bikes/ducati-factory-made) shows several configurations. The [purple and blue examples](dfm-colors.jpg), [lime green bike](dfm-hero.jpg), [seat detail](tail-detail.jpg) and [red bike with accessories](red-accessories.jpg) help locate panel seams and compare highlights. Wheels, brakes, carbon parts, exhausts and seats vary independently. Use the [2027 trim comparison](https://www.ducati.com/se/sv/bikes/panigale/panigale-v4-2027/insights?tab=Tech+Specs) to identify standard hardware.

## Comparing the colors

These are rendered pixel samples from the [configurator images](../configurator/sources.json), useful for judging relative hue and contrast. They include the lighting and reflections in Ducati's scene. The actual paint formulas and the best material settings for the garage remain estimates.

| Finish | Tank | Side in shadow |
| --- | --- | --- |
| [Ducati Red](../configurator/ducati-red-0.jpg) | `#d4060a` | `#ae050a` |
| [Ducati Yellow](../configurator/ducati-yellow-0.jpg) | `#eec50b` | `#daa30b` |
| [Thrilling Black](../configurator/thrilling-black-0.jpg) | `#0e1317` | `#0b0e13` |
| [Racing Red GP19](../configurator/racing-red-gp19-0.jpg) | `#e50609` | `#c20509` |
| [Arctic White Silk](../configurator/arctic-white-silk-0.jpg) | `#cccad5` | `#abaab8` |
| [Aviator Grey](../configurator/aviator-grey-0.jpg) | `#5d616a` | `#222629` |
| [Viola Pasifae](../configurator/viola-pasifae-0.jpg) | `#c44de7` | `#6407ae` |
| [Arancio Xanto](../configurator/arancio-xanto-0.jpg) | `#fa330a` | `#ad090a` |
| [Giallo Belenus](../configurator/giallo-belenus-0.jpg) | `#e8d30a` | `#be970b` |
| [Blu Uranus](../configurator/blu-uranus-0.jpg) | `#02a1c1` | `#025776` |
| [Verde Scandal](../configurator/verde-scandal-0.jpg) | `#bdd20b` | `#9db40c` |

To reproduce the comparison, decode each 2800 × 1080 right profile to RGB24 with FFmpeg. Starting at the upper left, sample every second pixel on both axes in the tank patch `[1342, 1416) × [384, 419)` and flank patch `[1598, 1628) × [600, 645)`. Sort each patch by the sum of the three channels and record the middle pixel, taking the lower of two middle positions. The two multicolor liveries need a visual comparison across panels.
