# 2027 Ducati Panigale V4 S

The first garage viewer is implemented in native Three.js. See [the launch instructions](README.md) and [the modeling guide](BUILD_CONTRACT.md). The reference handoff records the original evidence and predates the implementation. Keep the motorcycle, garage and inspection tools separate from the gallery. The full circuit, rider, replay and alternate finishes are deferred until the user reviews the garage.

1. Read [the handoff](RENDER_HANDOFF.md) for decisions, examples and open questions. [The rendering brief](render-brief.json) holds the same configuration in machine-readable form.
2. Inspect the actual full-size images for [the US right profile](references/photography/ducati/v4-s-ducati-red.png), [left side](references/photography/studio/left.jpg) and [front](references/photography/studio/front.jpg). Search [the catalog](references/catalog.csv) by ID for detail shots. Resolve its paths from `references/`.
3. Start from the **factory 2027 Panigale V4 S in Ducati Red**. The user explicitly identified the **carbon fiber wheels as optional launch equipment**. Model the five-spoke forged aluminum wheels and treaded road tires. Keep them in both exhaust configurations.
4. The requested option switches the low stock exhaust to the full titanium undertail system. Keep unrelated features independent. The catalog's `exhaust` field describes only the exhaust. Many photos with the stock silencer show slicks, missing mirrors or other test equipment.
5. Treat this as pre-release evidence. Check each part against the correct year, trim and market. Flag uncertain geometry. Use catalog roles and notes before borrowing from a test bike, other model, supplier or dealer illustration.

Preserve the source media, paths, IDs and credits. Keep future scene assets and code separate from the reference gallery. The gallery opens from `references/index.html` without a server. If editing the catalog, keep its rows in sync with `references/_gallery/library.js`. Run `python3 tools/verify_references.py` from the repository root to check the handoff.
