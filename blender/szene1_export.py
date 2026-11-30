"""Backt die Lightmaps, rendert den Garten und exportiert alles nach assets/szene1/.

Aufruf: Blender -b -P blender/szene1_export.py -- [--res 2048] [--spp 256] [--nur glb|garten|licht]

Lightmaps (ein gemeinsamer UV-Atlas "LM", je Lichtquelle ein Bild, three.js mischt sie):
  himmel: Himmelslicht durch die Fenster, direkt und indirekt
  sonne:  nur das indirekte Sonnenlicht. Das direkte rechnet three.js selbst, mit Schatten.
  hue:    Licht der Stehlampe
  zelt:   LED-Leiste im Pilz-Zelt
"""
import json
import math
import pathlib
import subprocess
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = pathlib.Path(__file__).parent
GEN = HERE / "gen"
OUT = HERE.parent / "assets" / "szene1"
OUT.mkdir(parents=True, exist_ok=True)
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


RES, SPP, ONLY = int(opt("--res", 2048)), int(opt("--spp", 256)), opt("--nur", "")

bpy.ops.wm.open_mainfile(filepath=str(HERE / "szene1.blend"))
scene = bpy.context.scene
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for d in prefs.devices:
    d.use = True
scene.cycles.device = "GPU"
scene.cycles.use_denoising = True

room = list(scene.collection.objects)
garden = list(bpy.data.collections["Aussen"].objects)
blockers = list(bpy.data.collections["Blocker"].objects)
targets = [o for o in room if o.type == "MESH" and not o.get("nolm")]
sun = bpy.data.objects["Sonne"]
hue = bpy.data.objects["Hue_Licht"]
tent = bpy.data.objects["Zelt_Licht"]
world = scene.world.node_tree.nodes["Background"]
SUN_DIR = (sun.matrix_world.to_3x3() @ Vector((0, 0, -1))).normalized()
info_path = OUT / "szene.json"
info = json.loads(info_path.read_text()) if info_path.exists() else {}


def three(v):
    """Blender (Z oben) nach three.js (Y oben)."""
    return [round(v.x, 5), round(v.z, 5), round(-v.y, 5)]


def lights(sky=(0, 0, 0), sky_strength=0.0, sun_energy=0.0, hue_energy=0.0, tent_energy=0.0):
    tent.hide_render = tent_energy == 0
    tent.data.energy = tent_energy
    world.inputs["Color"].default_value = (*sky, 1)
    world.inputs["Strength"].default_value = sky_strength
    sun.hide_render = sun_energy == 0
    sun.data.energy = sun_energy
    hue.hide_render = hue_energy == 0
    hue.data.energy = hue_energy


def select(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


# ------------------------------------------------------------- Lightmap-UVs

def unwrap():
    for o in targets:
        o.data.uv_layers.active = o.data.uv_layers.new(name="LM")
    select(targets)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0, scale_to_bounds=False)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode="OBJECT")
    for o in targets:  # Texeldichte: Objektgröße ausgleichen, kleine Dinge im Blickpunkt feiner auflösen
        s = o.matrix_world.to_scale().x * o.get("lmscale", 1.0)
        if abs(s - 1) > 1e-3:
            uv = np.empty(len(o.data.loops) * 2, np.float32)
            o.data.uv_layers["LM"].data.foreach_get("uv", uv)
            o.data.uv_layers["LM"].data.foreach_set("uv", uv * s)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=4 / RES, shape_method="AABB")
    bpy.ops.object.mode_set(mode="OBJECT")


# ------------------------------------------------------------------ Backen

def box3(a):
    """Summe über 3 x 3 Texel."""
    p = np.pad(a, ((1, 1), (0, 0), (0, 0)))
    a = p[:-2] + p[1:-1] + p[2:]
    p = np.pad(a, ((0, 0), (1, 1), (0, 0)))
    return p[:, :-2] + p[:, 1:-1] + p[:, 2:]


def clean(rgb, mask, smooth):
    """Cycles entrauscht beim Backen nicht. Deshalb hier: weichzeichnen, aber nur innerhalb einer UV-Insel,
    und danach die Ränder der Inseln nach außen ziehen, damit an den Nähten nichts Schwarzes durchscheint."""
    m = mask[..., None].astype(np.float32)
    # Randtexel liegen halb neben der Fläche und sind unzuverlässig: verwerfen, außer bei sehr schmalen Inseln
    inner = (box3(m) > 8.5).astype(np.float32)
    m = np.maximum(inner, m * (box3(inner) < 0.5))
    for _ in range(smooth * RES // 2048):
        rgb = np.where(m > 0, box3(rgb * m) / np.maximum(box3(m), 1e-6), rgb)
    for _ in range(6):
        near = box3(m)
        rgb = np.where((m == 0) & (near > 0), box3(rgb * m) / np.maximum(near, 1e-6), rgb)
        m = np.minimum(m + near, 1)
    return rgb


def bake_lightmaps():
    img = bpy.data.images.new("LM", RES, RES, float_buffer=True, alpha=True)
    nodes = []
    for m in {m for o in targets for m in o.data.materials if m}:
        n = m.node_tree.nodes.new("ShaderNodeTexImage")
        n.image = img
        m.node_tree.nodes.active = n
        nodes.append((m, n))

    # Der Lampenschirm lässt beim Backen Licht durch
    shade = bpy.data.objects["Hue_Schirm"]
    shade_mat = shade.data.materials[0]
    through = bpy.data.materials.new("Schirm_Backen")
    through.use_nodes = True
    nt = through.node_tree
    tr = nt.nodes.new("ShaderNodeBsdfTranslucent")
    tr.inputs["Color"].default_value = (0.9, 0.85, 0.75, 1)
    nt.links.new(tr.outputs["BSDF"], nt.nodes["Material Output"].inputs["Surface"])
    shade.data.materials[0] = through
    # Alles, was selbst leuchtet, bleibt beim Backen aus: sonst steckt sein Schein in jedem Lichtkanal
    glowing = [o for o in room if o.type == "MESH" and any(m.name.startswith(("LED_", "Hue_Birne", "Bildschirm")) for m in o.data.materials)]
    for o in glowing:
        o.hide_render = True
    # Glasscheiben vor Bild und Uhr würden das Licht schlucken
    panes = []
    for m in bpy.data.materials:
        if m.name.endswith("_glass"):
            out = m.node_tree.nodes["Material Output"].inputs["Surface"]
            panes.append((m, out.links[0].from_socket))
            clear = m.node_tree.nodes.new("ShaderNodeBsdfTransparent")
            m.node_tree.links.new(clear.outputs["BSDF"], out)

    # Alle Ziele zu einem Objekt verbinden: sonst baut Cycles die Szene für jedes Objekt neu auf
    select(targets)
    bpy.ops.object.duplicate()
    bpy.ops.object.join()
    baker = bpy.context.active_object
    for o in targets:
        o.hide_render = True

    # Portale lenken das Himmelslicht durch die Fenster. Das Bild rauscht dann viel weniger.
    portals = []
    for name in ("Fenster_Hinten_Glas", "Fenster_Links_Glas"):
        glass = bpy.data.objects[name]
        mw = glass.matrix_world
        corners = [mw @ Vector(c) for c in glass.bound_box]
        lo = Vector(map(min, *corners))
        hi = Vector(map(max, *corners))
        inward = (mw.to_3x3() @ Vector((0, -1, 0))).normalized()
        data = bpy.data.lights.new("Portal", "AREA")
        data.shape = "RECTANGLE"
        data.size = max(hi.x - lo.x, hi.y - lo.y) + 0.06
        data.size_y = hi.z - lo.z + 0.06
        data.cycles.is_portal = True
        portal = bpy.data.objects.new("Portal", data)
        scene.collection.objects.link(portal)
        portal.location = (lo + hi) / 2
        portal.rotation_euler = inward.to_track_quat("-Z", "Y").to_euler()
        portals.append(portal)

    scene.cycles.use_adaptive_sampling = False
    scene.cycles.sample_clamp_indirect = 8.0
    scene.render.bake.margin = 0
    result = {}
    # je Kanal: Lichter, Pässe, Vielfaches der Samples, Durchgänge des Weichzeichners.
    # Das indirekte Sonnenlicht rauscht am stärksten und hat keine harten Kanten: viele Samples, stark glätten.
    for name, setup, passes, samples, smooth in (
        ("himmel", dict(sky=(1, 1, 1), sky_strength=1.0), {"DIRECT", "INDIRECT"}, 2, 16),
        ("sonne", dict(sun_energy=1.0), {"INDIRECT"}, 4, 70),
        ("hue", dict(hue_energy=100.0), {"DIRECT", "INDIRECT"}, 1, 16),
        ("zelt", dict(tent_energy=10.0), {"DIRECT", "INDIRECT"}, 0.5, 10),
    ):
        lights(**setup)
        scene.cycles.samples = int(SPP * samples)
        sun.data.color = hue.data.color = tent.data.color = (1, 1, 1)
        select([baker])
        bpy.ops.object.bake(type="DIFFUSE", pass_filter=passes, uv_layer="LM", use_clear=True)
        px = np.empty(RES * RES * 4, np.float32)
        img.pixels.foreach_get(px)
        px = px.reshape(RES, RES, 4)
        rgb = clean(px[:, :, :3], px[:, :, 3] > 0.5, smooth)
        scale = float(np.percentile(rgb, 99.95)) * 1.1
        enc = np.clip(rgb / scale, 0, 1) ** (1 / 2.2)  # 8 Bit, Gamma 2.2: three.js rechnet mit scale zurück
        out = bpy.data.images.new("LM_" + name, RES, RES, alpha=False)
        out.colorspace_settings.name = "Non-Color"
        out.pixels.foreach_set(np.dstack([enc, np.ones((RES, RES, 1), np.float32)]).astype(np.float32).ravel())
        png = GEN / f"lm_{name}.png"
        out.filepath_raw = str(png)
        out.file_format = "PNG"
        out.save()
        subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "93", str(png), "--out", str(OUT / f"lm_{name}.jpg")],
                       check=True, capture_output=True)
        result[name] = dict(file=f"lm_{name}.jpg", scale=round(scale, 5))
        print("LIGHTMAP", name, "scale", scale, "mean", float(rgb.mean()))

    bpy.data.objects.remove(baker)
    for portal in portals:
        bpy.data.objects.remove(portal)
    for o in targets:
        o.hide_render = False
    for m, n in nodes:
        m.node_tree.nodes.remove(n)
    shade.data.materials[0] = shade_mat
    for m, socket in panes:
        m.node_tree.links.new(socket, m.node_tree.nodes["Material Output"].inputs["Surface"])
    for o in glowing:
        o.hide_render = False
    info["lightmaps"] = result


# -------------------------------------------------------------------- Garten

def render_garden():
    """Der Garten als Bild auf einer Fläche hinter dem Fenster, und sein Schatten aus Sicht der Sonne."""
    for o in room + blockers:
        o.hide_render = True
    bpy.data.objects["Aussen_Boden"].hide_render = True
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    cam = bpy.data.objects.new("Ortho", bpy.data.cameras.new("Ortho"))
    scene.collection.objects.link(cam)
    cam.data.type = "ORTHO"
    cam.data.clip_end = 200
    scene.camera = cam

    # Ansicht vom Zimmer aus: Blick entlang +y
    width, height, center = 18.0, 9.0, Vector((-2.0, 4.5, 4.1))
    cam.data.ortho_scale = width
    cam.location = (center.x, -1.0, center.z)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    scene.render.resolution_x, scene.render.resolution_y = 3072, 1536
    scene.cycles.samples = 64
    for name, setup in (("sonnig", dict(sky=(0.55, 0.70, 1.0), sky_strength=0.5, sun_energy=2.2)),
                        ("bedeckt", dict(sky=(0.8, 0.85, 0.9), sky_strength=0.9))):
        lights(**setup)
        sun.data.color = (1.0, 0.93, 0.82)
        scene.render.filepath = str(OUT / f"garten_{name}.png")
        bpy.ops.render.render(write_still=True)
    info["garten"] = dict(center=three(center), width=width, height=height, files=["garten_sonnig.png", "garten_bedeckt.png"])

    # Schattenmaske: Blick entlang der Sonnenstrahlen. three.js hängt sie als Schattenwerfer vor die Fenster.
    size = 11.0
    center = Vector((-2.1, -1.3, 1.6)) - SUN_DIR * 4.0
    cam.data.ortho_scale = size
    cam.location = center - SUN_DIR * 40
    cam.rotation_euler = SUN_DIR.to_track_quat("-Z", "Y").to_euler()
    bpy.context.view_layer.update()
    rot = cam.matrix_world.to_3x3()
    scene.render.resolution_x = scene.render.resolution_y = 2048
    scene.cycles.samples = 16
    lights(sky=(1, 1, 1), sky_strength=1.0)
    scene.render.filepath = str(OUT / "baum_schatten.png")
    bpy.ops.render.render(write_still=True)
    info["schatten"] = dict(center=three(center), right=three(rot @ Vector((1, 0, 0))), up=three(rot @ Vector((0, 1, 0))),
                            size=size, file="baum_schatten.png")

    for o in blockers:
        o.hide_render = False
    for o in room:
        o.hide_render = bool(o.get("nolm")) and o.name.endswith("_Glas")
    scene.collection.objects.unlink(cam)


# -------------------------------------------------------------------- Export

def export_glb():
    for o in targets:
        o["lm"] = 1
    # Die Blocker kommen mit: in three.js werfen sie den Schatten der Wände, bleiben aber unsichtbar
    select([o for o in room if o.type in {"MESH", "EMPTY"}] + blockers)
    bpy.ops.export_scene.gltf(filepath=str(OUT / "zimmer.glb"), export_format="GLB", use_selection=True, export_apply=True,
                              export_extras=True, export_cameras=False, export_lights=False, export_yup=True)


if ONLY in ("", "garten"):
    render_garden()
if ONLY in ("", "licht", "glb"):
    unwrap()
if ONLY in ("", "licht"):
    bake_lightmaps()
if ONLY in ("", "licht", "glb"):
    export_glb()
info["sonne"] = three(SUN_DIR)
info_path.write_text(json.dumps(info, indent=1))
