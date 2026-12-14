# Method guide: CBR600RR (PC40) 1:1 CAD teardown viewer

## 1. Workflow used
1. **Specs first.** Model-level figures (bore/stroke, wheelbase, rake/trail, tyre sizes, disc sizes, gear ratios) come from the Honda US press sheet and the PC40 owner's manual. They are stored in `src/data/cbr600rr/specs.ts`.
2. **Coordinate frame.** `src/cad/layout.ts` derives every hard point from those specs: axle heights from the tyre sizes, fork offset solved from rake + trail + tyre radius (≈ 30 mm), sprocket pitch radii from the 16T/41T counts, and gear radii from the verified ratios. Anything that isn't sourced (crank position, cylinder tilt, bore pitch, swingarm pivot) is tagged `[EST]`.
3. **Procedural CAD.** One builder per part in `src/cad/*.ts`. Builders use Lathe, Extrude, TubeGeometry/sweeps along CatmullRom curves, superellipse lofts, and InstancedMesh for bolts, chain links, valve springs, rotor bobbins, radiator fins, clutch plates and stator windings.
4. **Parts and teardown data.** `src/data/cbr600rr/parts.ts` has 86 parts. Each one carries its fiche group, OEM number plus `verified` flag plus `sourceId`, quantity, material, torque specs, prerequisites (the teardown graph) and an explode vector and distance.
5. **Viewer.** Zustand store, R3F scene, and HUD (tree, inspector, toolbar, parts tray, import modal).
6. **Verification.** `npm run validate` (data graph and integrity), `npx tsc --noEmit`, `npm run build`, then a headless Chrome render with console capture (§5).

## 2. Data retrieved and where it lives
| What | Where | Status |
|---|---|---|
| Engine, chassis, suspension, brake and tyre specs | `src/data/cbr600rr/specs.ts` | sourced, shown with **SRC** badges in the spec sheet |
| 60 fiche group names (E and F) | `src/data/cbr600rr/fiche-groups.ts` | names sourced. Codes confirmed: E-15, E-18, F-10, F-15, F-16, F-21, F-23, F-28, F-30, F-31, F-33, F-35-1. E-14 is from the 2011 page only |
| 38 verified 2012 CBR600RR OEM numbers (throttle body, radiator, fan, hoses, reserve tank, side stand, rear shock, Pro-Link plate, middle/under cowl R, seat cowl, rear fender B, hugger, ECU, harness, horn, front axle and tyre, fork legs, front calipers, head cover, clutch outer, main/countershaft, drive sprocket 16T, upper cowl, windscreen, muffler, ex-pipe, muffler protector, meter, rear wheel, rear axle, rear disc, 41T sprocket, rear tyre) | `parts.ts` → `partNumber`, `verified: true` | each has a `sourceId` |
| 8 sibling-model numbers (pistons, conrods, crank from the 2011 page; frame, seat rail, hanger bolt, swingarm, chain from the 2012 C-ABS pages) | `parts.ts` | `verified: false` with a note |
| Torque from the owner's manual (oil drain 30, filter 26, front axle 59, front caliper 45, pinch 22, rear axle 113 N·m) | `parts.ts` → `torque[]` | **OEM** badge |
| Every other torque | Honda standard-by-thread-size values | **std** badge, `verified: false` |
| Full source log | `src/data/cbr600rr/sources.ts`, `reference/data-sources.md` (run `npm run sources` to regenerate) | — |

## 3. What could not be fetched, and how to import it
**Missing:** about 40 OEM numbers (fork internals for the tree, discs by description, rear caliper, cylinder head, cams, valves, crankcase, generator, starter, cowls L, tail cowl, tank, seat, headlight, taillight, battery PN), most E/F group codes and callout refs, and the PC40 **service manual** torque table.
Why: parts-site tables are rendered with JavaScript or truncated, and direct downloads from dealer sites are blocked in my build environment.

**Import a dealer fiche:**
1. On a parts site (Partzilla, CMSNL, bike-parts-honda, MotorcycleSpareParts.eu), open each 2012 CBR600RR group page. Copy the table into a sheet with the columns `part_number, description, fiche_group, fiche_code, ref, qty, source_url`, and add `verified=true` for rows you copied from that page.
2. Optional: add `id` (the viewer part id, as shown in the tree search or in `parts.ts`) to bind a row exactly. Otherwise rows match by part number, then by fiche group + description (at least 2 shared words).
3. In the app, go to **Import… → Fiche CSV / JSON**, load the file, press **Analyse**, review the matched and unmatched rows, then press **Apply**. Use **Download template** for the exact header.
4. To make it permanent, paste the confirmed numbers into `parts.ts`, add the page to `sources.ts`, then run `npm run validate && npm run sources`.

**Import service-manual torque:** add rows with `id, torque_item, torque_nm, verified=true, source_url` (for example a page reference to the PC40 service manual). Each row adds or replaces one fastener on that part.

## 4. Testing disassembly
- **Global explode:** use the toolbar slider. Per-subsystem explode is the ⇱ button on each tree heading.
- **Remove a part:** select it (click in 3D or in the tree), then press **Remove** (or Del). It moves to the **Parts tray**. Click a chip in the tray to reinstall it, or press **Reassemble all**.
- **Prerequisite check** (on by default): try removing the *Crankshaft* first. A red banner lists the blockers (lower crankcase, conrods, generator, clutch) and highlights them red. **Auto-teardown to this part** in the inspector removes the full chain in order. Toggle **Free inspect** to override.
- **Inspection:** X-ray (X key) ghosts everything. Per-part ghost is ◌ in the tree. **Section** with X/Y/Z and the offset slider sets a clipping plane in mm. **Wireframe** shows the CAD edge overlay. **Isolate** (◎) shows one part or subsystem only. Double-click or press F to focus; the camera fits to the bounding box (M6 bolts included, near plane 5 mm).
- **Scripted check:** `window.__cbr.getState().disassemble("crankshaft")` returns `{ok:false, blockers:[…]}`.

## 5. Refining a subsystem in a follow-up prompt
Ask for one subsystem at a time and name the file. For example: *"Refine `src/cad/engine.ts` buildCylinderHead: add intake/exhaust port runners and combustion chambers; keep layout.ts hard points."* Or: *"Replace the [EST] crank position in layout.ts with measured value X."* Then the session should run:
```bash
npm run validate && npx tsc --noEmit && npm run build
npx next start -p 3100   # then open http://localhost:3100 (or run the headless check below)
```
Headless check: in Chrome DevTools (or Puppeteer with `--use-angle=swiftshader`), the console must show no errors, and `document.querySelector('canvas')` must render.

## 6. Dropping in a high-poly .glb
1. Export from Blender or CAD as glTF binary (`.glb`). Any unit works: metre and centimetre exports are auto-scaled to mm (a bike is about 2 m long). Orient it nose to +X, up +Y, ground at y = 0, and centre the wheelbase at x = 0 (or fix it in Blender).
2. Name the objects after viewer part ids (`valve_cover`, `front_caliper_r` …), **or** set a Blender custom property `partId`, **or** keep your own names and supply a map JSON: `{"Cover_Head.001": "valve_cover"}`. Blender's `.001`, spaces and colons are normalised the same way three.js does.
3. Put the file in `public/models/` (for example `public/models/cbr600rr.glb`). Optionally put the map in `public/models/cbr600rr.mapping.json`.
4. In the app, go to **Import… → .glb / .gltf**, then **Load URL** (`/models/cbr600rr.glb`) or pick a local file. Leave "Hide procedural geometry for parts the model covers" ticked. Mapped meshes then inherit selection, explode, isolate, hide and the teardown tray. Unmatched mesh names are listed so you can extend the map.

## 7. Known limits
- Positions tagged `[EST]` are engineering estimates. Silhouette and hard points match the published dimensions, but the internal layout is not measured.
- Lofted bodywork is a stylised approximation of the PC40 panels, not a scan.
- GLB parts are not yet affected by the X-ray/ghost material swap or the section plane.
