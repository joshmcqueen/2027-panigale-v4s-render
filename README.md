# 2027 Ducati Panigale V4 S

This repository holds the references for a future photorealistic Three.js render. **Start the next thread with [AGENTS.md](AGENTS.md) and [the rendering handoff](RENDER_HANDOFF.md).** The [machine-readable brief](render-brief.json) records the model configuration, reference IDs, open questions and evidence limits. The renderer has yet to be built.

After cloning or extracting the repository, open [the reference gallery](references/index.html) in a browser. It works offline from disk. The source links and YouTube playback need an internet connection. Keep the entire `references` folder together.

## Start with the factory bike

Use the [US factory profile](references/photography/ducati/v4-s-ducati-red.png) for the Ducati Red V4 S, then compare the [left profile](references/photography/studio/left.jpg) and [front view](references/photography/studio/front.jpg). The [US dimensions](references/technical/dimensions.csv) include a 1,477 mm wheelbase for scaling. The studio cameras have perspective, and the paddock stand lifts the rear in several views.

The library documents the bike before retail release. Ducati's launch photography can include preproduction details. Check the [US specification](https://www.ducati.com/us/en/bikes/panigale/panigale-v4-2027) for the intended road equipment. The base V4 appears separately for comparison. Its Showa fork and wheels differ from the S.

## Find a reference

Use search and the component, angle, exhaust and media filters together. Open a thumbnail to see the credit, source link and full image. Use the left and right arrow keys to step through the selection and Escape to close it. The **Stock exhaust** badge describes the exhaust only. A circuit bike can carry the low silencer, slicks and no mirrors.

**Stock wheels are five-spoke forged aluminum.** The carbon fiber wheels were optional launch equipment. Keep the forged wheels when selecting the titanium exhaust. Search the gallery for `factory forged aluminum` or `optional carbon fiber` to compare them.

| File | What it covers |
| --- | --- |
| [Catalog](references/catalog.csv) | 153 distinct local references with file paths, tags, credits, original URLs, dimensions where applicable and SHA-256 hashes. The `also` column retains alternate source links. |
| [Shot index](references/video-stills/timestamps.csv) | 61 moments from four videos. Each saved still has a timestamp link to the same second. The other links use five-second seek previews and may require a small adjustment. |
| [Video records](references/video-stills/sources.json) | Titles, creators, shot notes, verification method and playback time for each saved frame. |
| [Technical material](references/technical/) | Diagrams, scale data and a separate folder for illustrative parts. PDF page numbers identify useful views in the original instructions. |
| [Materials](references/materials/) | Samples for relative gloss, weave, castings and graphics. Look under the Materials tag for additional shots. |

Paths in the catalog and shot index start at `references/`. Each original appears once even if it covers several parts. The gallery uses the local thumbnails and catalog data in `references/_gallery/`. The library contains no full videos.

The catalog's `render_role` explains how each source can guide the model. The `wheel_reference` field marks selected wheel references. An `unassigned` value leaves wheel material unresolved for that shot. See [the brief](render-brief.json) for the role definitions. Run `python3 tools/verify_references.py` to check the files, hashes and cross-references using only the Python standard library.

## Exhaust comparison

**Compare exhausts** in the gallery pairs the stock and titanium bikes in four views. The future Three.js control should default to stock. This collection contains the visual references only.

| Configuration | Key details |
| --- | --- |
| [Low stock silencer](references/exhaust/stock/) | Outlet shape, belly pan seam and footrest clearance. Compare [MCN at 2:05](https://www.youtube.com/watch?v=j8L9WDPxlb4&t=125s) with the studio shot. |
| [Titanium undertail](references/exhaust/titanium/) | Look at the [collector by the shock](https://www.youtube.com/watch?v=bxsQQMtEEn4&t=235s), [twin outlets](https://www.youtube.com/watch?v=p2LgfU_2TAE&t=300s) and [Ducati's system illustration](https://www.youtube.com/watch?v=d_RX_2ZsP-c&t=760s). Check the lower panel, heat shields, brackets and plate carrier as part of the swap. |

Ducati lists [PRO kit 96482681AA](https://www.ducati.com/us/en/accessories/ACC013186) with alternative lower panels and no plate carrier. Keep track wheels, tires, brakes, windscreen and other modifications separate from the exhaust option. The exact kit revision and panel on individual press bikes remain uncertain.

## Evidence limits

- **Parts context** includes shared components, earlier kit instructions, and dealer images, including illustrations from the V4 R. They cannot establish final 2027 US fitment, production geometry or availability. Use the actual V4 S shots first. The Pirelli rear display tire reads 200/55 while the US V4 S specification calls for 200/60 ZR17.
- **Market differences** matter for the headers. Ducati lists four oxygen sensors in the [US](https://www.ducati.com/us/en/bikes/panigale/panigale-v4-2027) and six for [Euro 5+](https://www.ducati.com/gb/en/bikes/panigale/panigale-v4-2027). A press bike in Portugal does not settle US sensor placement.
- **Coverage gaps** include a complete overhead view, a full underside, a straight rear view with US road hardware, hidden exhaust routing and final production parts diagrams. No calibrated paint sample is available.
- **Sources** retain their credits. The collection is a local modeling reference. Check rights separately before redistributing the source media.
