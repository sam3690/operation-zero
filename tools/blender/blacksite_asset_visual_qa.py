"""
BLACKSITE automated visual QA renderer.
Blender 4.2+; run after generating the asset prototype:

  blender --background tools/blender/output/blacksite_asset_prototype.blend --python tools/blender/blacksite_asset_visual_qa.py

Writes individual three-quarter renders, a lineup render, a JSON geometry/material
report, and an HTML contact sheet under tools/blender/output/visual_qa/.
This script does not modify or save the source .blend file.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "tools" / "blender" / "output" / "visual_qa"
OUT.mkdir(parents=True, exist_ok=True)

ASSET_PREFIX = "ASSET | "
RESOLUTION = (1200, 900)
RENDER_SCALE = 100


def root_for(obj):
    current = obj
    while current and current.parent:
        current = current.parent
    return current if current and current.type == "EMPTY" and current.name.startswith(ASSET_PREFIX) else None


def mesh_objects_for(root):
    return [
        obj for obj in bpy.context.scene.objects
        if obj.type == "MESH" and root_for(obj) == root
    ]


def bounds_for(objects):
    points = []
    for obj in objects:
        for corner in obj.bound_box:
            points.append(obj.matrix_world @ Vector(corner))
    if not points:
        return Vector((0, 0, 0)), Vector((0, 0, 0))
    mins = Vector(tuple(min(p[i] for p in points) for i in range(3)))
    maxs = Vector(tuple(max(p[i] for p in points) for i in range(3)))
    return mins, maxs


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def add_area(name, location, energy, size, target):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.shape = "DISK"
    data.size = size
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    aim(obj, target)
    return obj


def make_studio(center, floor_z, span):
    scene = bpy.context.scene
    floor_mat = bpy.data.materials.new("QA | matte charcoal studio floor")
    floor_mat.diffuse_color = (0.075, 0.085, 0.095, 1)
    floor_mat.use_nodes = True
    bsdf = floor_mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.075, 0.085, 0.095, 1)
    bsdf.inputs["Roughness"].default_value = 0.82

    bpy.ops.mesh.primitive_plane_add(size=span * 4, location=(center.x, center.y, floor_z - 0.025))
    floor = bpy.context.object
    floor.name = "QA | temporary studio floor"
    floor.data.materials.append(floor_mat)

    add_area("QA | key softbox", center + Vector((span * -0.8, -span * 1.4, span * 1.5)), 1800, span * 0.9, center)
    add_area("QA | fill softbox", center + Vector((span * 1.2, -span * 0.6, span * 0.8)), 1100, span * 0.8, center)
    add_area("QA | rim softbox", center + Vector((span * 0.2, span * 1.0, span * 1.4)), 2200, span * 0.7, center)
    return floor


def configure_render():
    scene = bpy.context.scene

    # Blender 4.x and 5.x expose different Eevee identifiers. Resolve the
    # installed engine from Blender's RNA enum instead of hard-coding one.
    engine_items = scene.render.bl_rna.properties["engine"].enum_items
    available_engines = {item.identifier for item in engine_items}
    preferred_engines = ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "CYCLES")
    selected_engine = next((engine for engine in preferred_engines if engine in available_engines), None)
    if selected_engine is None:
        raise RuntimeError(
            "No supported render engine found. Available engines: "
            + ", ".join(sorted(available_engines))
        )
    scene.render.engine = selected_engine
    print("QA_RENDER_ENGINE:", selected_engine)

    # Eevee's sample property name can vary across Blender releases.
    eevee_settings = getattr(scene, "eevee", None)
    if eevee_settings is not None:
        for sample_property in ("taa_render_samples", "taa_samples"):
            if hasattr(eevee_settings, sample_property):
                setattr(eevee_settings, sample_property, 64)
                break
    scene.render.resolution_x, scene.render.resolution_y = RESOLUTION
    scene.render.resolution_percentage = RENDER_SCALE
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.film_transparent = False
    scene.render.filepath = str(OUT / "render.png")
    scene.render.image_settings.color_depth = "8"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    if scene.world is None:
        scene.world = bpy.data.worlds.new("QA | studio world")
    scene.world.use_nodes = True
    background = scene.world.node_tree.nodes.get("Background")
    background.inputs[0].default_value = (0.12, 0.14, 0.17, 1)
    background.inputs[1].default_value = 0.35


def set_visibility(roots, active_root=None):
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH":
            continue
        owner = root_for(obj)
        if owner is not None:
            obj.hide_render = active_root is not None and owner != active_root


def camera_for(center, distance, ortho_scale, name):
    data = bpy.data.cameras.new(name)
    data.type = "ORTHO"
    data.ortho_scale = ortho_scale
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = center + Vector((distance * 0.72, -distance, distance * 0.48))
    aim(obj, center)
    bpy.context.scene.camera = obj
    return obj


def clean_temporary():
    for obj in list(bpy.context.scene.objects):
        if obj.name.startswith("QA |"):
            bpy.data.objects.remove(obj, do_unlink=True)
    for camera in list(bpy.data.cameras):
        if camera.name.startswith("QA |") and camera.users == 0:
            bpy.data.cameras.remove(camera)
    for light in list(bpy.data.lights):
        if light.name.startswith("QA |") and light.users == 0:
            bpy.data.lights.remove(light)


def collect_report(roots):
    report = {"blender_version": bpy.app.version_string, "assets": []}
    for root in roots:
        meshes = mesh_objects_for(root)
        mins, maxs = bounds_for(meshes)
        materials = {}
        polygons = 0
        vertices = 0
        for obj in meshes:
            polygons += len(obj.data.polygons)
            vertices += len(obj.data.vertices)
            for slot in obj.material_slots:
                if slot.material:
                    materials[slot.material.name] = True
        report["assets"].append({
            "name": root.name,
            "mesh_objects": len(meshes),
            "vertices": vertices,
            "polygons": polygons,
            "dimensions_m": [round(maxs[i] - mins[i], 3) for i in range(3)],
            "materials": sorted(materials.keys()),
        })
    report["packed_images"] = [
        {"name": image.name, "size": list(image.size), "packed": bool(image.packed_file)}
        for image in bpy.data.images
    ]
    return report


def main():
    roots = sorted(
        [obj for obj in bpy.context.scene.objects if obj.type == "EMPTY" and obj.name.startswith(ASSET_PREFIX)],
        key=lambda obj: obj.name
    )
    if not roots:
        raise RuntimeError("No BLACKSITE asset roots found. Open the generated prototype .blend first.")

    configure_render()
    scene = bpy.context.scene
    original_camera = scene.camera
    report = collect_report(roots)

    # Render each asset independently with identical studio lighting and framing logic.
    for index, root in enumerate(roots, 1):
        meshes = mesh_objects_for(root)
        if not meshes:
            print("QA WARNING: no mesh parts under", root.name)
            continue
        mins, maxs = bounds_for(meshes)
        center = (mins + maxs) * 0.5
        dimensions = maxs - mins
        span = max(dimensions.x, dimensions.y, dimensions.z, 1.0)
        set_visibility(roots, root)
        floor = make_studio(center, mins.z, span)
        camera = camera_for(center, span * 2.6, span * 1.65, "QA | camera | " + str(index))
        scene.render.filepath = str(OUT / f"{index:02d}_{root.name.lower().replace('asset | ', '').replace(' ', '_').replace('|', '').strip('_')}.png")
        bpy.ops.render.render(write_still=True)
        clean_temporary()
        print("QA_RENDER:", scene.render.filepath)

    # One lineup render preserves the original relative scale and spacing.
    for obj in scene.objects:
        if obj.type == "MESH":
            obj.hide_render = False
    all_meshes = [obj for root in roots for obj in mesh_objects_for(root)]
    mins, maxs = bounds_for(all_meshes)
    center = (mins + maxs) * 0.5
    span = max(maxs.x - mins.x, maxs.z - mins.z, 8.0)
    floor = make_studio(center, mins.z, span)
    camera_data = bpy.data.cameras.new("QA | camera | lineup")
    camera_data.type = "ORTHO"
    camera_data.ortho_scale = span * 1.45
    camera = bpy.data.objects.new("QA | camera | lineup", camera_data)
    scene.collection.objects.link(camera)
    camera.location = center + Vector((0, -span * 2.5, span * 0.55))
    aim(camera, center)
    scene.camera = camera
    scene.render.filepath = str(OUT / "00_asset_lineup.png")
    bpy.ops.render.render(write_still=True)
    print("QA_RENDER:", scene.render.filepath)

    report_path = OUT / "asset_report.json"
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    images = sorted(OUT.glob("*.png"))
    cards = []
    for image_path in images:
        if image_path.name == "00_asset_lineup.png":
            title = "Full asset lineup"
        else:
            title = image_path.stem.replace("_", " ").title()
        cards.append(f'<figure><img src="{image_path.name}" alt="{title}"><figcaption>{title}</figcaption></figure>')
    html = """<!doctype html><html><head><meta charset="utf-8"><title>BLACKSITE visual QA</title>
<style>body{font:16px system-ui;background:#171a1d;color:#e8edf0;margin:2rem}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(360px,1fr));gap:1.2rem}
figure{margin:0;background:#252a2f;padding:12px;border:1px solid #414950;border-radius:8px}
img{display:block;width:100%;height:auto;background:#343a40}figcaption{padding:10px 2px 2px;font-weight:600}
p{color:#aeb8c0}</style></head><body><h1>BLACKSITE asset visual QA</h1>
<p>Automated Blender renders. Review silhouettes, proportions, bevels, material response and detail density.</p><main>""" + "".join(cards) + "</main></body></html>"
    (OUT / "index.html").write_text(html, encoding="utf-8")
    scene.camera = original_camera
    print("QA_REPORT:", report_path)
    print("QA_CONTACT_SHEET:", OUT / "index.html")
    print("QA_COMPLETE: renders and report generated; source .blend was not saved or modified.")


if __name__ == "__main__":
    main()
