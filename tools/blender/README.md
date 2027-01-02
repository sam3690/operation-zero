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
