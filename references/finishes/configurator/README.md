# 2027 Panigale V4 S configurator references

Ducati Motor Holding S.p.A. supplied the 78 original JPEGs in this directory through its [worldwide configurator](https://configurator.ducati.com/bikes/ww/en/superbike/panv4s7g). Each row links to the six views of a single finish at 2800 × 1080 pixels. The [source manifest](sources.json) records the capture date in UTC, color codes, swatches, original image URLs and SHA-256 hashes.

Only the fairing color and camera changed. These renders show road equipment, a side stand, the low exhaust and the original wheels. Use them for paint, panel boundaries and decals. Render lighting affects the apparent paint color and gloss. Individual markets may offer different equipment.

| Finish | Group | Right | Left | Front ¾ | Rear ¾ | Nose | Tank |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Ducati Red | Icone · glossy | [Right](ducati-red-0.jpg) | [Left](ducati-red-1.jpg) | [Front ¾](ducati-red-2.jpg) | [Rear ¾](ducati-red-3.jpg) | [Nose](ducati-red-4.jpg) | [Tank](ducati-red-5.jpg) |
| Ducati Yellow | Icone · glossy | [Right](ducati-yellow-0.jpg) | [Left](ducati-yellow-1.jpg) | [Front ¾](ducati-yellow-2.jpg) | [Rear ¾](ducati-yellow-3.jpg) | [Nose](ducati-yellow-4.jpg) | [Tank](ducati-yellow-5.jpg) |
| Thrilling Black | Style · glossy | [Right](thrilling-black-0.jpg) | [Left](thrilling-black-1.jpg) | [Front ¾](thrilling-black-2.jpg) | [Rear ¾](thrilling-black-3.jpg) | [Nose](thrilling-black-4.jpg) | [Tank](thrilling-black-5.jpg) |
| Racing Red GP19 | Style · glossy | [Right](racing-red-gp19-0.jpg) | [Left](racing-red-gp19-1.jpg) | [Front ¾](racing-red-gp19-2.jpg) | [Rear ¾](racing-red-gp19-3.jpg) | [Nose](racing-red-gp19-4.jpg) | [Tank](racing-red-gp19-5.jpg) |
| Arctic White Silk | Sophistication · matte | [Right](arctic-white-silk-0.jpg) | [Left](arctic-white-silk-1.jpg) | [Front ¾](arctic-white-silk-2.jpg) | [Rear ¾](arctic-white-silk-3.jpg) | [Nose](arctic-white-silk-4.jpg) | [Tank](arctic-white-silk-5.jpg) |
| Aviator Grey | Sophistication · matte | [Right](aviator-grey-0.jpg) | [Left](aviator-grey-1.jpg) | [Front ¾](aviator-grey-2.jpg) | [Rear ¾](aviator-grey-3.jpg) | [Nose](aviator-grey-4.jpg) | [Tank](aviator-grey-5.jpg) |
| Performance Livery | Performance · liveries | [Right](performance-livery-0.jpg) | [Left](performance-livery-1.jpg) | [Front ¾](performance-livery-2.jpg) | [Rear ¾](performance-livery-3.jpg) | [Nose](performance-livery-4.jpg) | [Tank](performance-livery-5.jpg) |
| Ducati Corse Livery | Ducati Corse · liveries | [Right](ducati-corse-livery-0.jpg) | [Left](ducati-corse-livery-1.jpg) | [Front ¾](ducati-corse-livery-2.jpg) | [Rear ¾](ducati-corse-livery-3.jpg) | [Nose](ducati-corse-livery-4.jpg) | [Tank](ducati-corse-livery-5.jpg) |
| Viola Pasifae | Lamborghini · Ad Personam | [Right](viola-pasifae-0.jpg) | [Left](viola-pasifae-1.jpg) | [Front ¾](viola-pasifae-2.jpg) | [Rear ¾](viola-pasifae-3.jpg) | [Nose](viola-pasifae-4.jpg) | [Tank](viola-pasifae-5.jpg) |
| Arancio Xanto | Lamborghini · Ad Personam | [Right](arancio-xanto-0.jpg) | [Left](arancio-xanto-1.jpg) | [Front ¾](arancio-xanto-2.jpg) | [Rear ¾](arancio-xanto-3.jpg) | [Nose](arancio-xanto-4.jpg) | [Tank](arancio-xanto-5.jpg) |
| Giallo Belenus | Lamborghini · Ad Personam | [Right](giallo-belenus-0.jpg) | [Left](giallo-belenus-1.jpg) | [Front ¾](giallo-belenus-2.jpg) | [Rear ¾](giallo-belenus-3.jpg) | [Nose](giallo-belenus-4.jpg) | [Tank](giallo-belenus-5.jpg) |
| Blu Uranus | Lamborghini · Ad Personam | [Right](blu-uranus-0.jpg) | [Left](blu-uranus-1.jpg) | [Front ¾](blu-uranus-2.jpg) | [Rear ¾](blu-uranus-3.jpg) | [Nose](blu-uranus-4.jpg) | [Tank](blu-uranus-5.jpg) |
| Verde Scandal | Lamborghini · Ad Personam | [Right](verde-scandal-0.jpg) | [Left](verde-scandal-1.jpg) | [Front ¾](verde-scandal-2.jpg) | [Rear ¾](verde-scandal-3.jpg) | [Nose](verde-scandal-4.jpg) | [Tank](verde-scandal-5.jpg) |

The configurator calls the glossy GP19 paint **Racing Red GP19**. Ducati’s [2027 launch release](https://mediahouse.ducati.com/panigale-v4-2027-the-class-benchmark-evolves-512647/?country=uk&lang=eng) calls it **GP19 Red**. Both refer to the same finish.

## Repeat the capture

From the repository root, run `node tools/finishes/capture.mjs` with the project dependencies and Chrome installed. The [capture script](../../../tools/finishes/capture.mjs) follows **Configure now** on Ducati’s [2027 model page](https://www.ducati.com/ww/en/bikes/panigale/panigale-v4-2027) in a fresh Chrome session. It writes a separate copy to a new directory under `artifacts/`. Review any changes to the published range and camera order before comparing sets.

These files are separate from the offline gallery and the garage build.
