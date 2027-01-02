"""
BLACKSITE asset-quality prototype
Blender 4.2+ | exports a single GLB containing four original hard-surface assets.

Run from the repository root:
  blender --background --python tools/blender/blacksite_asset_prototype.py

Outputs:
  tools/blender/output/blacksite_asset_prototype.blend
  public/assets/environment/blacksite_asset_prototype.glb

The script intentionally keeps assets as separate named parts under four root
empties. This is a modelling prototype, not final map integration.
"""
from __future__ import annotations

import math
import os
import random
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
BLEND_OUT = ROOT / "tools" / "blender" / "output" / "blacksite_asset_prototype.blend"
GLB_OUT = ROOT / "public" / "assets" / "environment" / "blacksite_asset_prototype.glb"
TEX_SIZE = 512


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for datablocks in (bpy.data.materials, bpy.data.images, bpy.data.collections):
        for datablock in list(datablocks):
            if datablock.users == 0:
                datablocks.remove(datablock)


def make_noise_image(name, base, variation, seed):
    """Create a subtle tileable-looking colour texture without external assets."""
    rng = random.Random(seed)
    image = bpy.data.images.new(name, width=TEX_SIZE, height=TEX_SIZE, alpha=True)
    pixels = []
    for y in range(TEX_SIZE):
        for x in range(TEX_SIZE):
            broad = (
                math.sin(x * 0.031 + seed) * 0.28
                + math.sin(y * 0.047 + seed * 0.7) * 0.22
                + math.sin((x + y) * 0.013) * 0.18
            )
            grain = rng.uniform(-0.32, 0.32)
            factor = max(-1.0, min(1.0, broad + grain))
            pixels.extend((
                max(0.0, min(1.0, base[0] + variation[0] * factor)),
                max(0.0, min(1.0, base[1] + variation[1] * factor)),
                max(0.0, min(1.0, base[2] + variation[2] * factor)),
                1.0,
            ))
    image.pixels.foreach_set(pixels)
    image.pack()
    return image


def make_material(name, base, variation, roughness, metallic, seed):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*base, 1.0)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    tex = nodes.new("ShaderNodeTexImage")
    tex.name = name + " | authored micro-variation"
    tex.image = make_noise_image(name + " | colour texture", base, variation, seed)
    tex.interpolation = "Linear"
    links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def create_materials():
    return {
        "concrete": make_material(
            "BS | cast concrete", (0.30, 0.32, 0.33), (0.055, 0.058, 0.060), 0.88, 0.0, 11
        ),
        "paint": make_material(
            "BS | graphite protective paint", (0.105, 0.135, 0.155), (0.025, 0.032, 0.035), 0.72, 0.18, 23
        ),
        "steel": make_material(
            "BS | brushed industrial steel", (0.30, 0.35, 0.38), (0.045, 0.050, 0.055), 0.34, 0.78, 37
        ),
        "rubber": make_material(
            "BS | black elastomer", (0.035, 0.042, 0.045), (0.009, 0.010, 0.011), 0.92, 0.0, 41
        ),
        "safety": make_material(
            "BS | safety ochre", (0.72, 0.36, 0.075), (0.08, 0.045, 0.012), 0.58, 0.12, 53
        ),
        "glass": make_material(
            "BS | smoked reinforced glass", (0.045, 0.13, 0.16), (0.012, 0.025, 0.028), 0.20, 0.32, 67
        ),
        "light": make_material(
            "BS | opal light diffuser", (0.78, 0.82, 0.79), (0.025, 0.025, 0.025), 0.28, 0.0, 71
        ),
    }


def root_empty(name, collection):
    obj = bpy.data.objects.new(name, None)
    collection.objects.link(obj)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = 0.25
    return obj


def link_part(obj, root, collection, material):
    for coll in list(obj.users_collection):
        coll.objects.unlink(obj)
    collection.objects.link(obj)
    obj.parent = root
    if material:
        obj.data.materials.clear()
        obj.data.materials.append(material)
    return obj


def bevel(obj, width=0.025, segments=3):
    mod = obj.modifiers.new("Machined edge radii", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.affect = "EDGES"
    obj.modifiers.new("Weighted corner normals", "WEIGHTED_NORMAL")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    for modifier in list(obj.modifiers):
        if modifier.type == "WEIGHTED_NORMAL":
            bpy.ops.object.modifier_apply(modifier=modifier.name)
    obj.select_set(False)


def cube(name, location, dimensions, material, root, collection, radius=0.02):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    link_part(obj, root, collection, material)
    if radius > 0:
        bevel(obj, min(radius, min(dimensions) * 0.22), 3)
    return obj


def cylinder(name, location, radius, depth, material, root, collection, rotation=None, vertices=32):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=vertices, radius=radius, depth=depth, location=location,
        rotation=rotation or (0, 0, 0)
    )
    obj = bpy.context.object
    obj.name = name
    link_part(obj, root, collection, material)
    bevel(obj, min(0.008, radius * 0.12), 2)
    return obj


def create_security_door(collection, mats):
    root = root_empty("ASSET | reinforced security door | 2.4m", collection)
    # Architectural frame and deep reveal.
    cube("Door | left concrete reveal", (-1.18, 0, 1.48), (0.24, 0.52, 3.02), mats["concrete"], root, collection, 0.035)
    cube("Door | right concrete reveal", (1.18, 0, 1.48), (0.24, 0.52, 3.02), mats["concrete"], root, collection, 0.035)
    cube("Door | concrete lintel", (0, 0, 2.96), (2.60, 0.52, 0.24), mats["concrete"], root, collection, 0.035)
    cube("Door | steel outer frame", (0, -0.30, 1.48), (2.18, 0.18, 2.94), mats["steel"], root, collection, 0.035)
    cube("Door | leaf", (0, -0.405, 1.47), (1.98, 0.12, 2.72), mats["paint"], root, collection, 0.025)
    # Recessed armour panels, perimeter seals and stiffening ribs.
    for x in (-0.72, 0.72):
        cube("Door | recessed armour panel", (x, -0.476, 1.50), (0.38, 0.025, 2.30), mats["paint"], root, collection, 0.012)
    for z in (0.24, 2.68):
        cube("Door | horizontal reinforcement", (0, -0.49, z), (1.88, 0.055, 0.075), mats["steel"], root, collection, 0.012)
    for z in (0.48, 1.48, 2.48):
        cube("Door | hinge plate", (-1.00, -0.52, z), (0.12, 0.10, 0.30), mats["steel"], root, collection, 0.012)
        cylinder("Door | hinge pin", (-1.00, -0.59, z), 0.035, 0.24, mats["steel"], root, collection, (math.pi / 2, 0, 0))
    # Lock housing and access reader.
    cube("Door | lock housing", (0.68, -0.53, 1.25), (0.22, 0.12, 0.48), mats["steel"], root, collection, 0.025)
    cube("Door | access reader", (1.04, -0.43, 1.28), (0.12, 0.10, 0.34), mats["paint"], root, collection, 0.018)
    cube("Door | reader indicator", (1.04, -0.49, 1.37), (0.055, 0.012, 0.035), mats["safety"], root, collection, 0.004)
    cube("Door | kick plate", (0, -0.49, 0.20), (1.78, 0.035, 0.20), mats["steel"], root, collection, 0.012)
    # Bolts are actual geometry, not painted dots.
    for x in (-0.88, 0.88):
        for z in (0.38, 0.82, 2.10, 2.54):
            cylinder("Door | frame fixing", (x, -0.54, z), 0.022, 0.018, mats["steel"], root, collection, (math.pi / 2, 0, 0), 12)
    root.location = (-4.2, 0, 0)
    return root


def create_electrical_cabinet(collection, mats):
    root = root_empty("ASSET | industrial electrical cabinet | 1.8m", collection)
    cube("Cabinet | plinth", (0, 0, 0.10), (1.32, 0.82, 0.20), mats["steel"], root, collection, 0.035)
    cube("Cabinet | main enclosure", (0, 0, 1.04), (1.26, 0.76, 1.78), mats["paint"], root, collection, 0.045)
    cube("Cabinet | front inset", (0, -0.395, 1.06), (1.08, 0.035, 1.55), mats["steel"], root, collection, 0.025)
    cube("Cabinet | door face", (0, -0.421, 1.06), (1.00, 0.035, 1.47), mats["paint"], root, collection, 0.018)
    # Ventilation bank with individual slats.
    for i in range(9):
        z = 0.48 + i * 0.065
        cube("Cabinet | lower vent louvre", (-0.25, -0.45, z), (0.42, 0.025, 0.018), mats["steel"], root, collection, 0.006)
    for i in range(5):
        z = 1.78 + i * 0.055
        cube("Cabinet | upper vent louvre", (-0.25, -0.45, z), (0.42, 0.025, 0.016), mats["steel"], root, collection, 0.005)
    # Display, selector, lock and warning plaque.
    cube("Cabinet | display bezel", (0.27, -0.455, 1.62), (0.42, 0.055, 0.30), mats["rubber"], root, collection, 0.018)
    cube("Cabinet | dark display glass", (0.27, -0.488, 1.62), (0.35, 0.012, 0.23), mats["glass"], root, collection, 0.008)
    for x in (0.12, 0.27, 0.42):
        cylinder("Cabinet | control button", (x, -0.49, 1.23), 0.035, 0.025, mats["safety"], root, collection, (math.pi / 2, 0, 0), 20)
    cylinder("Cabinet | selector switch", (0.28, -0.49, 0.94), 0.055, 0.035, mats["steel"], root, collection, (math.pi / 2, 0, 0))
    cube("Cabinet | warning label", (0.30, -0.45, 0.55), (0.40, 0.018, 0.12), mats["safety"], root, collection, 0.008)
    for x in (-0.48, 0.48):
        for z in (0.34, 1.78):
            cylinder("Cabinet | door screw", (x, -0.48, z), 0.018, 0.016, mats["steel"], root, collection, (math.pi / 2, 0, 0), 12)
    # Side cable glands and top cable entry.
    for z in (0.62, 0.92, 1.22):
        cylinder("Cabinet | side cable gland", (0.66, 0.12, z), 0.055, 0.08, mats["steel"], root, collection, (0, math.pi / 2, 0))
    root.location = (0, 0, 0)
    return root


def create_wall_module(collection, mats):
    root = root_empty("ASSET | modular reinforced concrete wall | 6m", collection)
    cube("Wall | structural concrete body", (0, 0, 1.60), (6.0, 0.48, 3.20), mats["concrete"], root, collection, 0.045)
    # Cast-in vertical pilasters and cap beam.
    for x in (-2.82, 2.82):
        cube("Wall | reinforced pilaster", (x, -0.27, 1.60), (0.30, 0.12, 3.24), mats["steel"], root, collection, 0.025)
        for z in (0.28, 0.72, 2.48, 2.92):
            cylinder("Wall | anchor bolt", (x, -0.345, z), 0.035, 0.025, mats["steel"], root, collection, (math.pi / 2, 0, 0), 12)
    cube("Wall | top coping", (0, -0.02, 3.23), (6.08, 0.60, 0.12), mats["steel"], root, collection, 0.025)
    # Service panel, conduit and cable tray.
    cube("Wall | service hatch frame", (1.70, -0.285, 1.48), (0.82, 0.10, 1.20), mats["steel"], root, collection, 0.025)
    cube("Wall | service hatch", (1.70, -0.35, 1.48), (0.70, 0.045, 1.08), mats["paint"], root, collection, 0.018)
    for z in (1.12, 1.48, 1.84):
        cube("Wall | hatch stiffener", (1.70, -0.385, z), (0.58, 0.025, 0.035), mats["steel"], root, collection, 0.006)
    cube("Wall | cable tray", (-1.15, -0.38, 2.72), (2.40, 0.14, 0.16), mats["steel"], root, collection, 0.018)
    for x in (-2.20, -1.75, -1.30, -0.85, -0.40):
        cylinder("Wall | conduit drop", (x, -0.36, 1.48), 0.035, 2.30, mats["steel"], root, collection)
    # Ochre safety stripe and low bumper.
    cube("Wall | safety stripe", (-0.65, -0.255, 0.42), (3.70, 0.025, 0.12), mats["safety"], root, collection, 0.006)
    cube("Wall | base bumper", (0, -0.285, 0.14), (5.72, 0.12, 0.18), mats["rubber"], root, collection, 0.015)
    root.location = (4.5, 0, 0)
    return root


def create_ceiling_light(collection, mats):
    root = root_empty("ASSET | industrial ceiling luminaire | 1.6m", collection)
    cube("Light | ceiling mounting plate", (0, 0, 0.12), (1.72, 0.72, 0.16), mats["steel"], root, collection, 0.045)
    cube("Light | deep housing", (0, 0, -0.02), (1.58, 0.60, 0.22), mats["paint"], root, collection, 0.035)
    cube("Light | diffuser frame", (0, -0.01, -0.145), (1.40, 0.46, 0.055), mats["steel"], root, collection, 0.025)
    cube("Light | opal diffuser", (0, -0.01, -0.18), (1.30, 0.37, 0.035), mats["light"], root, collection, 0.018)
    # Protective wire cage, represented by slim steel rails.
    for x in (-0.69, 0.69):
        cube("Light | cage long rail", (x, -0.01, -0.225), (0.035, 0.50, 0.035), mats["steel"], root, collection, 0.012)
    for y in (-0.22, 0.20):
        cube("Light | cage cross rail", (0, y, -0.225), (1.42, 0.035, 0.035), mats["steel"], root, collection, 0.012)
    for x in (-0.62, 0.62):
        for y in (-0.25, 0.25):
            cylinder("Light | mounting fastener", (x, y, 0.215), 0.025, 0.025, mats["steel"], root, collection)
    root.location = (0, 0, 0)
    return root


def prepare_uvs_and_normals(collection):
    for obj in collection.objects:
        if obj.type != "MESH":
            continue
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        if not obj.data.uv_layers:
            bpy.ops.object.mode_set(mode="EDIT")
            bpy.ops.mesh.select_all(action="SELECT")
            bpy.ops.uv.smart_project(island_margin=0.018)
            bpy.ops.object.mode_set(mode="OBJECT")
        for polygon in obj.data.polygons:
            polygon.use_smooth = False
        obj.select_set(False)


def main():
    clear_scene()
    collection = bpy.data.collections.new("BLACKSITE | asset quality prototype")
    bpy.context.scene.collection.children.link(collection)
    mats = create_materials()

    create_security_door(collection, mats)
    create_electrical_cabinet(collection, mats)
    create_wall_module(collection, mats)
    create_ceiling_light(collection, mats)
    prepare_uvs_and_normals(collection)

    # Neutral studio setup for the saved Blender inspection scene.
    world = bpy.data.worlds.new("BLACKSITE | neutral studio world")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.16, 0.19, 0.22, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.45

    bpy.ops.object.select_all(action="DESELECT")
    for obj in collection.objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = next(
        obj for obj in collection.objects if obj.type == "EMPTY"
    )

    BLEND_OUT.parent.mkdir(parents=True, exist_ok=True)
    GLB_OUT.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))
    bpy.ops.export_scene.gltf(
        filepath=str(GLB_OUT),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
    )
    print(f"BLACKSITE prototype saved: {BLEND_OUT}")
    print(f"BLACKSITE GLB exported: {GLB_OUT}")


if __name__ == "__main__":
    main()
