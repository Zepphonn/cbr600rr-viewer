# CBR600RR (PC40) 1:1 CAD viewer: rules for future sessions

@AGENTS.md

## World
- **1 unit = 1 mm.** +X forward, +Y up, +Z rider's right. Tyre contact patches sit at y = 0, and x = 0 is the wheelbase midpoint.
- Camera: fov 40, near 5, far 50 000, default position [1800, 1100, 2200], drei `CameraControls`. The logarithmic depth buffer is on. Don't raise `near`, or close-ups of M6 bolts will clip.

## Architecture (keep these separated)
| Folder | Owns | Must not |
|---|---|---|
| `src/cad/` | Pure three.js builders. `layout.ts` is the master coordinate frame, `materials.ts` the shared PBR cache, `registry.ts` maps builder key to function. | import React or the store |
| `src/data/cbr600rr/` | Specs, sources, fiche groups, `parts.ts` (catalogue, prerequisites, explode vectors), `teardown.ts` (graph helpers) | import three.js |
| `src/lib/` | `fiche-importer.ts` (CSV/JSON to Partial<PartDef>), `glb-mapper.ts` (glTF node to part id) | touch React state |
| `src/store/` | Zustand `viewer-store.ts`, plain serialisable data only | hold Object3D |
| `src/components/` | R3F scene and HUD (tree, inspector, toolbar, tray, import modal) | build geometry inline |

## Geometry rules
- No placeholder primitives (raw Box/Sphere) as parts. Use Lathe, Extrude, Tube/sweep along CatmullRom, superellipse lofts (`shapes.ts`), and InstancedMesh for repeated hardware (bolts, chain links, valve springs, bobbins, fins).
- Builders return a new Object3D in bike space. Callers dispose geometry with `util.disposeObject`. Materials are shared, so never dispose them per part.
- Every placement value in `layout.ts` is tagged `[SPEC]` (derived from a sourced figure) or `[EST]` (estimate). When you get a measured value, replace the `[EST]` value and change the tag.
- Add a part in three steps: a builder in `src/cad/*`, a key in `registry.ts`, and an entry in `parts.ts` (builder key = id).

## Data integrity
- `verified: true` only for a part number or torque read on a retrieved page for the **2012 CBR600RR**. Log every source in `src/data/cbr600rr/sources.ts` **and** `reference/data-sources.md`.
- Numbers seen only for a sibling (2011, 2013, CBR600RA/C-ABS) keep `verified: false`, with a note naming the source.
- Never invent Honda part numbers or fiche codes. Unknown means `null`.
- Non-OEM torque values use the Honda standard-by-thread-size table and stay `verified: false`.
- Run `npm run validate` after editing data. It checks for cycles, unknown prerequisites, and verified values without a source.

## Done means
`npx tsc --noEmit && npm run build` pass, **and** the page renders in a browser with no WebGL or console errors. See docs/METHOD.md §5 for the headless check.
