"""Backt die Lightmaps der Wohnung und exportiert sie nach assets/szene1/wohnung.glb.

Aufruf: Blender -b -P blender/wohnung_export.py -- [--res 2048] [--spp 256] [--nur glb]

Lightmaps (ein UV-Atlas "LM", three.js mischt die Kanäle):
  himmel: Himmelslicht durch die Fenster von Wohnzimmer und Küche
  lampen: alle Lampen der Wohnung zusammen
Beim Backen liegt eine Decke auf der Wohnung, und die geschnittenen Wände sind bis oben geschlossen (Sammlung "Blocker").
"""
import json
import pathlib
import sys

import bpy
from mathutils import Vector

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))
from backen import bake_channel, bake_setup, portal, select, setup_cycles, unwrap  # noqa: E402

GEN = HERE / "gen"
OUT = HERE.parent / "assets" / "szene1"
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


RES, SPP, ONLY = int(opt("--res", 2048)), int(opt("--spp", 256)), opt("--nur", "")

bpy.ops.wm.open_mainfile(filepath=str(HERE / "wohnung.blend"))
scene = bpy.context.scene
setup_cycles(scene)

inside = list(scene.collection.objects)
outside = list(bpy.data.collections["Aussen"].objects)
targets = [o for o in inside if o.type == "MESH" and not o.get("nolm")]
lamps = [o for o in inside if o.type == "LIGHT"]
energy = {o.name: o.data.energy for o in lamps}
world = scene.world.node_tree.nodes["Background"]
info_path = OUT / "szene.json"
info = json.loads(info_path.read_text())


def lights(sky, lamp):
    world.inputs["Color"].default_value = (1, 1, 1, 1)
    world.inputs["Strength"].default_value = sky
    for o in lamps:
        o.hide_render = lamp == 0
        o.data.color = (1, 1, 1)
        o.data.energy = energy[o.name] * lamp


def bake_lightmaps():
    # Was selbst leuchtet und die Lampenschirme bleiben beim Backen aus
    hidden = [o for o in inside if o.type == "MESH" and (o.name.endswith("_Schirm") or any(m.name.startswith(("LED_", "Wohn_Birne", "Laptop_Bild")) for m in o.data.materials))]
    for o in hidden:
        o.hide_render = True
    img, baker, done = bake_setup(scene, targets, RES)
    portals = []
    for name in ("Fenster_Wohnzimmer_Glas", "Fenster_Kueche_Glas"):
        glass = bpy.data.objects[name]
        portals.append(portal(scene, glass, (glass.matrix_world.to_3x3() @ Vector((0, -1, 0))).normalized()))
    result = {}
    for name, setup, samples, smooth in (("himmel", dict(sky=1.0, lamp=0), 2, 16), ("lampen", dict(sky=0.0, lamp=1), 1, 12)):
        lights(**setup)
        result[name] = bake_channel(scene, img, baker, name, {"DIRECT", "INDIRECT"}, int(SPP * samples), smooth, RES, GEN, OUT, prefix="lm_wohnung_")
    done()
    for p in portals:
        bpy.data.objects.remove(p)
    for o in hidden:
        o.hide_render = False
    info["wohnung"] = dict(lightmaps=result)


def export_glb():
    for o in targets:
        o["lm"] = 1
    # Die Wohnung sieht man nur von oben: Für Möbel und Kleinkram reichen kleine Texturen. Böden und Wände bleiben scharf.
    keep = ("laminate_floor_02", "herringbone_parquet", "floor_tiles_06", "leafy_grass", "concrete_pavers", "painted_plaster_wall", "oak_veneer_01")
    for img in bpy.data.images:
        if max(img.size) > 512 and not any(k in img.filepath for k in keep):
            img.scale(512 * img.size[0] // max(img.size), 512 * img.size[1] // max(img.size))
    select([o for o in inside + outside if o.type in {"MESH", "EMPTY"}])
    bpy.ops.export_scene.gltf(filepath=str(OUT / "wohnung.glb"), export_format="GLB", use_selection=True, export_apply=True,
                              export_extras=True, export_cameras=False, export_lights=False, export_yup=True)


unwrap(targets, RES)
if ONLY == "":
    bake_lightmaps()
export_glb()
info_path.write_text(json.dumps(info, indent=1))
