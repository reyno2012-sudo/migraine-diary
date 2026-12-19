# Anatomical Data Attribution & License

The 3D human head and brain anatomical geometry bundled in `public/models/head-anatomy.*` is adapted from open-licensed anatomical datasets under the **Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)** license:
https://creativecommons.org/licenses/by-sa/4.0/

## Upstream Sources

- **Z-Anatomy — the libre 3D atlas of anatomy**: Gauthier Kervyn, Marcin Zielinski, Lluis Vinent (CC BY-SA 4.0) — https://github.com/LluisV/Z-Anatomy
- **BodyParts3D — Database Center for Life Science (DBCLS)**: Kousaku Okubo (CC BY-SA 2.1 Japan)
- **Head & Brain Selection Adaptation**: Adapted from the CC BY-SA 4.0 head/brain dataset selection published at https://github.com/bubblik525/head (`data/atlas.json`), with attribution to upstream sources Brainder / White matter (University of Washington) and Cranial Nerves and Foramina (University of Dundee, CAHID, CC BY 4.0).

## Modifications Made for Migraine Atlas

- Grouped and packed the 708 anatomical structures into normalized, binary-quantized system layers (`muscles`, `skull`, `eyes`, `vessels`, `nerves`, `membranes`, `brain`) for fast mobile web rendering in Three.js / React Three Fiber.
- Normalized coordinate scale and center for 3D migraine pain-point mapping, layer peeling, exploded anatomy view, clipping-plane inspection, and cumulative headache heatmaps.
- Original application UI, clinical engines, and 3D pain-mapping code are authored independently for Migraine Atlas.
