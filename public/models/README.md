# External bike models

The viewer can show a real 3D model of the bike in place of the CAD exterior.
The engine internals stay as CAD parts, so the teardown keeps working.

## Get a model from Sketchfab (run on your own machine)

    # token from $SKETCHFAB_API_TOKEN, or the macOS Keychain item "sketchfab-api-key"
    npm run sketchfab -- search "honda cbr600rr"
    npm run sketchfab -- download <uid>

`download` saves `cbr600rr.glb` here, points `models.json` at it, and records the
author and licence in `SOURCE.md`. Most Sketchfab licences require that credit.
Downloaded models are git-ignored (size and licence), so each machine fetches its own copy.

## What happens at start-up

`models.json` names the model to load (`"default": null` = CAD only). The loader
(`src/lib/model-prep.ts`):

1. Turns the model so its front faces +X (auto-detected from the highest point,
   which is the screen/mirrors on a PC40) and scales it to the 2,010 mm SPEC length,
   with the tyres on the ground.
2. Binds meshes to parts from `cbr600rr.mapping.json` (`{"NodeName": "part_id"}`),
   Blender custom property `partId`, or the node name.
3. Cuts any remaining one-piece mesh (scans) per part: each triangle goes to the
   CAD part with the nearest surface. Cut edges are jagged up close.
4. Hides the CAD parts the model covers. Everything stays clickable, shows its
   Honda info, and explodes.

`cbr600rr.fit.json` can override the fit: `{"forward": "+x"|"-x"|"+z"|"-z", "lengthMm": 2010, "offset": [x, y, z]}`.
