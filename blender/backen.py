"""Gemeinsames Werkzeug zum Backen von Lightmaps: Atlas "LM" anlegen, backen, säubern, als JPG speichern."""
import math
import subprocess

import bpy
import numpy as np


def setup_cycles(scene):
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = "GPU"
    scene.cycles.use_denoising = True


def select(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def unwrap(targets, res):
    """Ein gemeinsamer UV-Atlas "LM" für alle Ziele."""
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
    bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=4 / res, shape_method="AABB")
    bpy.ops.object.mode_set(mode="OBJECT")


def box3(a):
    """Summe über 3 x 3 Texel."""
    p = np.pad(a, ((1, 1), (0, 0), (0, 0)))
    a = p[:-2] + p[1:-1] + p[2:]
    p = np.pad(a, ((0, 0), (1, 1), (0, 0)))
    return p[:, :-2] + p[:, 1:-1] + p[:, 2:]


def clean(rgb, mask, smooth, res):
    """Cycles entrauscht beim Backen nicht. Deshalb hier: weichzeichnen, aber nur innerhalb einer UV-Insel,
    und danach die Ränder der Inseln nach außen ziehen, damit an den Nähten nichts Schwarzes durchscheint."""
    m = mask[..., None].astype(np.float32)
    # Randtexel liegen halb neben der Fläche und sind unzuverlässig: verwerfen, außer bei sehr schmalen Inseln
    inner = (box3(m) > 8.5).astype(np.float32)
    m = np.maximum(inner, m * (box3(inner) < 0.5))
    for _ in range(smooth * res // 2048):
        rgb = np.where(m > 0, box3(rgb * m) / np.maximum(box3(m), 1e-6), rgb)
    for _ in range(6):
        near = box3(m)
        rgb = np.where((m == 0) & (near > 0), box3(rgb * m) / np.maximum(near, 1e-6), rgb)
        m = np.minimum(m + near, 1)
    return rgb


def bake_setup(scene, targets, res):
    """Bild und Backobjekt. Alle Ziele werden zu einem Objekt verbunden: sonst baut Cycles die Szene für jedes Objekt neu auf."""
    img = bpy.data.images.new("LM", res, res, float_buffer=True, alpha=True)
    nodes = []
    for m in {m for o in targets for m in o.data.materials if m}:
        n = m.node_tree.nodes.new("ShaderNodeTexImage")
        n.image = img
        m.node_tree.nodes.active = n
        nodes.append((m, n))
    select(targets)
    bpy.ops.object.duplicate()
    bpy.ops.object.join()
    baker = bpy.context.active_object
    for o in targets:
        o.hide_render = True
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.sample_clamp_indirect = 8.0
    scene.render.bake.margin = 0

    def done():
        bpy.data.objects.remove(baker)
        for o in targets:
            o.hide_render = False
        for m, n in nodes:
            m.node_tree.nodes.remove(n)

    return img, baker, done


def portal(scene, glass, inward):
    """Portal vor einer Scheibe: lenkt das Himmelslicht durch das Fenster. Das Bild rauscht dann viel weniger."""
    from mathutils import Vector
    mw = glass.matrix_world
    corners = [mw @ Vector(c) for c in glass.bound_box]
    lo = Vector(map(min, *corners))
    hi = Vector(map(max, *corners))
    data = bpy.data.lights.new("Portal", "AREA")
    data.shape = "RECTANGLE"
    data.size = max(hi.x - lo.x, hi.y - lo.y) + 0.06
    data.size_y = hi.z - lo.z + 0.06
    data.cycles.is_portal = True
    ob = bpy.data.objects.new("Portal", data)
    scene.collection.objects.link(ob)
    ob.location = (lo + hi) / 2
    ob.rotation_euler = inward.to_track_quat("-Z", "Y").to_euler()
    return ob


def bake_channel(scene, img, baker, name, passes, samples, smooth, res, gen, out, prefix="lm_"):
    """Backt einen Lichtkanal und speichert ihn als JPG. 8 Bit, Gamma 2.2: three.js rechnet mit scale zurück."""
    scene.cycles.samples = samples
    select([baker])
    bpy.ops.object.bake(type="DIFFUSE", pass_filter=passes, uv_layer="LM", use_clear=True)
    px = np.empty(res * res * 4, np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(res, res, 4)
    rgb = clean(px[:, :, :3], px[:, :, 3] > 0.5, smooth, res)
    scale = float(np.percentile(rgb, 99.95)) * 1.1
    enc = np.clip(rgb / scale, 0, 1) ** (1 / 2.2)
    result = bpy.data.images.new("LM_" + name, res, res, alpha=False)
    result.colorspace_settings.name = "Non-Color"
    result.pixels.foreach_set(np.dstack([enc, np.ones((res, res, 1), np.float32)]).astype(np.float32).ravel())
    png = gen / f"{prefix}{name}.png"
    result.filepath_raw = str(png)
    result.file_format = "PNG"
    result.save()
    subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "93", str(png), "--out", str(out / f"{prefix}{name}.jpg")],
                   check=True, capture_output=True)
    print("LIGHTMAP", prefix + name, "scale", scale, "mean", float(rgb.mean()))
    return dict(file=f"{prefix}{name}.jpg", scale=round(scale, 5))
