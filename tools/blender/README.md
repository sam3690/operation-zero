# BLACKSITE Blender asset prototype

This is the first visual-quality gate for the BLACKSITE environment. It generates
four original hard-surface assets in Blender and exports them together as a GLB:

- Reinforced security door
- Industrial electrical cabinet
- Modular reinforced concrete wall section
- Industrial ceiling luminaire

The assets are separate named objects grouped under semantic root empties. Materials
use packed procedural colour textures so the GLB is self-contained and does not rely
on external texture paths.

## Requirements

- Blender 4.2 or newer with the bundled glTF 2.0 exporter enabled
- No third-party Blender add-ons or external model downloads

## Generate

Run from the repository root:

```bash
blender --background --python tools/blender/blacksite_asset_prototype.py
```

The script writes:

- `tools/blender/output/blacksite_asset_prototype.blend`
- `public/assets/environment/blacksite_asset_prototype.glb`

Open the .blend file in Blender to inspect the individual parts and materials. The
GLB is intended for a subsequent PlayCanvas integration step; it is not loaded by
the game yet.

## Quality gate

This is a first authored hard-surface blockout with bevelled geometry, real
component separation, and material variation. It is not claimed to be photogrammetry
or Megascans-equivalent. Inspect silhouette, proportions, shading, texture scale,
and close-up detail in Blender and in the browser before approving it for the map.

Do not replace the current BLACKSITE environment with this prototype until the
assets have been visually reviewed and collision / scale have been checked.


## Automated visual QA

After generating the prototype, render it locally without opening Blender's UI:

```bash
blender --background tools/blender/output/blacksite_asset_prototype.blend --python tools/blender/blacksite_asset_visual_qa.py
```

The QA script writes to `tools/blender/output/visual_qa/`:

- `index.html`: local contact sheet of all renders
- `00_asset_lineup.png`: all four assets at their relative scale
- One independent studio render per asset
- `asset_report.json`: mesh counts, approximate dimensions, material names, and packed-image status

Open the contact sheet with:

```bash
xdg-open tools/blender/output/visual_qa/index.html
```

The script adds temporary studio lighting, a floor, and cameras in memory only. It does not save changes to the source .blend file. The renders are for visual review; they do not prove that the GLB looks identical in PlayCanvas. Perform a separate in-engine check before approving assets for map integration.
