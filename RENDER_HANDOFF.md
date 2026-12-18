# Rendering handoff

The next discussion is about building a photorealistic Three.js model of the **2027 Ducati Panigale V4 S in Ducati Red**. The reference phase is complete. No renderer, geometry, material maps or modeling pipeline has been created. The [offline gallery](references/index.html) is a research tool.

## What the user chose

- The primary subject is the factory road bike. Use the supplied [Ducati US model page](https://www.ducati.com/us/en/bikes/panigale/panigale-v4-2027) as the market reference. The user described the bike as pre-release, so record any production details that still need confirmation.
- Start with **five-spoke forged aluminum wheels**. The carbon fiber wheels were optional equipment used during the launch test. Keep the stock wheels even when the titanium exhaust is selected. No wheel switch was requested.
- Provide an exhaust checkbox or equivalent configuration parameter in the future renderer. The default is the low stock silencer by the belly pan. The alternate is the full titanium system that rises to twin silencers under the tail.
- Use selected high-resolution stills with timestamp links. Four distinct videos were supplied, with one repeated URL. Broader research was approved to fill gaps. The library contains 112 photos, 33 full HD stills and 8 technical references.

## What to look at first

IDs below match [catalog.csv](references/catalog.csv). Search for a full ID in the gallery to open the image. Always use the full file for small details. The thumbnails are for browsing.

| Question | First references | How to interpret them |
| --- | --- | --- |
| What sets the silhouette? | [V4S-003 right](references/photography/ducati/v4-s-ducati-red.png), [001 left](references/photography/studio/left.jpg), [002 front](references/photography/studio/front.jpg) | Use the right profile for US road fittings. Check the plate bracket against it. Studio views 004 and 005 show a stand and omit road equipment. |
| What do the stock wheels look like? | [012 swingarm](references/photography/studio/swingarm-left.jpg), [018 rear rim](references/photography/studio/rear-left.jpg), 001 and 003 | Trace the spokes, rim, hub and tire shoulder. The carbon weave in [072](references/materials/carbon-wheel-weave.jpg) belongs to the optional launch wheels. |
| How do the panels catch the light? | 011, 013, 015, 017, 049, 050, 054, 055, 119 | Compare nose seams, wing roots, decal spacing, gloss, metals and castings. Camera exposure is not a calibrated paint measurement. |
| What is visible in the cockpit? | 014, 016, 074–077, 080 | Check the levers, fluid reservoirs, fork caps and road display. Race screens and data loggers vary across the videos. |
| Where do the mechanical parts sit? | 012, 018, 061–065, 067–069, 127–128 | Locate the chain, shock, rear brake, calipers and engine case. Match the specific part before reusing details from the circuit. |
| Where does the exhaust change? | [008 paired bikes](references/photography/press/two-launch-configurations-together.jpg), 009, 032, 036–043, 099, 112, 117–118, 124 | Compare the collector, mounting points, shields, outlet orientation and the space beneath the engine. Both bikes in 008 are set up for the circuit. |

## Configuration boundaries

| Part | Factory target | Launch details to isolate |
| --- | --- | --- |
| Wheels and tires | Forged aluminum, 17-inch rims, treaded Diablo Supercorsa SP V4 in 120/70 front and 200/60 rear | Carbon rims in 033 and 070–072. Slicks with the low exhaust in 027 and 060. The generic supplier rear tire in 137–138 shows 200/55. |
| Suspension and brakes | Öhlins electronic suspension, Brembo Hypure, dual 330 mm front rotors and 245 mm rear | T-Drive rotor in 070. Base V4 Showa fork in 153. |
| Body and controls | Road mirrors, plate carrier, fork reflectors, standard screen and rearsets | Performance screen in 046, racing rearsets in 066 and 098, optional logger in 078. Never model a paddock stand or tire warmers as part of the bike. |
| Instruments | Use road display references for the default bike | Separate the race menus and Slick displays in 081–084, 102 and 113. |

**Treat the exhaust as one independent choice.** The proposed names in [render-brief.json](render-brief.json) are `stock_low` and `titanium_undertail`. Changing that value should leave the wheels, tires, screen, brake hardware, unrelated controls and paint unchanged. Switching back should restore all stock panels and fittings without duplicate pipes.

Ducati's [Complete PRO listing](https://www.ducati.com/us/en/accessories/ACC013186) identifies 96482681AA with separate lower panels and no plate carrier. Check [the factory graphic at 12:40](https://www.youtube.com/watch?v=d_RX_2ZsP-c&t=760s) against the [collector at 3:55](https://www.youtube.com/watch?v=bxsQQMtEEn4&t=235s), [rear outlets at 5:00](https://www.youtube.com/watch?v=p2LgfU_2TAE&t=300s) and [stock outlet at 2:05](https://www.youtube.com/watch?v=j8L9WDPxlb4&t=125s). Confirm which lower panel and mounting hardware the pictured bike uses. Its exact kit revision remains open.

## Evidence limits

Use [Ducati's published US dimensions](references/technical/dimensions.csv) for scale. Wheelbase is 1,477 mm and seat height is 850 mm. Use both axle centers as a first check. Perspective, steering angle, tire loading and rear stands can skew photo measurements.

US and Euro 5+ exhaust specifications differ. Keep the four US oxygen sensors distinct from the six listed for [Euro 5+](https://www.ducati.com/gb/en/bikes/panigale/panigale-v4-2027). The dealer's V4 R photos in 144–147 and earlier kit instructions in 130–132 can help interpret a matching part. They cannot confirm final US routing or availability.

Missing evidence includes an unobstructed straight overhead view, full underside, square rear view with US hardware, hidden exhaust runs, final parts diagrams and measured paint color. Mark estimates for these areas so they can be replaced later.

## Next discussion

Geometry sourcing, modeling tools, lighting, environment, camera interaction, delivery platform and performance targets have not been chosen. There is no commitment to procedural geometry, a particular asset format or a specific presentation.

A useful first review would compare a simple, dimensioned shape against the three anchor views before spending time on small parts. Check wheel centers, steering angle, ground clearance, silhouette, tank and tail height, gaps around the engine, and wing profile. This is a suggested milestone for discussion.
