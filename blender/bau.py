"""Gemeinsames Werkzeug für die Blender-Szenen: Materialien, Geometrie, Poly Haven, UVs und Vorschau.

Aufruf in einem Bauskript: sys.path.insert(0, Ordner dieses Skripts), dann "from bau import *".
Der Import leert die Szene.
"""
import math
import pathlib
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = pathlib.Path(__file__).parent
PH = HERE / "polyhaven"
GEN = HERE / "gen"
GEN.mkdir(exist_ok=True)

W, D, H = 5.8, 5.2, 2.6          # Zimmer: Breite, Tiefe, Höhe
WALL = 0.30                       # Tiefe der Fensterlaibung
BWIN = (-2.0, -0.65, 0.95, 2.25)  # Fenster Rückwand: x0, x1, z0, z1
LWIN = (1.9, 3.3, 0.95, 2.25)     # Fenster linke Wand: f0, f1, z0, z1
SUN_DIR = Vector((0.55, -0.60, -0.58)).normalized()  # Richtung der Sonnenstrahlen

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = scene.collection
rnd = random.Random(7)



# ---------------------------------------------------------------- Materialien

def image(path, non_color=False):
    img = bpy.data.images.load(str(path), check_existing=True)
    if non_color:
        img.colorspace_settings.name = "Non-Color"
    return img


def material(name, color=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, tex=None, diff=True,
             normal=1.0, emission=None, strength=1.0, uv=1.0):
    """Principled-Material. tex: Ordner in polyhaven/ mit diff.jpg, nor.jpg, arm.jpg. uv: Kachelgröße in m."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m["uv"] = uv
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emission:
        b.inputs["Emission Color"].default_value = (*emission, 1)
        b.inputs["Emission Strength"].default_value = strength
    if tex:
        d = PH / tex if isinstance(tex, str) else tex
        if diff:
            t = nt.nodes.new("ShaderNodeTexImage")
            t.image = image(d / "diff.jpg") if (d / "diff.jpg").exists() else image(d)
            nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
        if (d / "arm.jpg").exists():
            arm = nt.nodes.new("ShaderNodeTexImage")
            arm.image = image(d / "arm.jpg", True)
            sep = nt.nodes.new("ShaderNodeSeparateColor")
            nt.links.new(arm.outputs["Color"], sep.inputs["Color"])
            nt.links.new(sep.outputs["Green"], b.inputs["Roughness"])
            nt.links.new(sep.outputs["Blue"], b.inputs["Metallic"])
            n = nt.nodes.new("ShaderNodeTexImage")
            n.image = image(d / "nor.jpg", True)
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nm.inputs["Strength"].default_value = normal
            nt.links.new(n.outputs["Color"], nm.inputs["Color"])
            nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    return m


M = dict(
    wall=material("Wand", (0.86, 0.84, 0.80), 0.9, tex="painted_plaster_wall", diff=False, normal=0.6, uv=1.6),
    ceiling=material("Decke", (0.88, 0.88, 0.87), 0.95),
    floor=material("Boden", tex="laminate_floor_02", uv=2.6),
    rug=material("Teppich", (0.78, 0.72, 0.62), 1.0, tex="wool_boucle", diff=False, normal=1.5, uv=0.5),
    paint=material("Lack_Weiss", (0.88, 0.88, 0.86), 0.35),
    oak=material("Eiche", tex="oak_veneer_01", uv=1.5),
    steel=material("Stahl_Schwarz", (0.03, 0.03, 0.035), 0.45, 1.0),
    chrome=material("Chrom", (0.75, 0.75, 0.76), 0.25, 1.0),
    alu=material("Alu", (0.78, 0.79, 0.80), 0.4, 1.0),
    black=material("Kunststoff_Schwarz", (0.025, 0.025, 0.028), 0.42),
    dark=material("Kunststoff_Grau", (0.10, 0.10, 0.11), 0.5),
    white=material("Kunststoff_Weiss", (0.88, 0.88, 0.87), 0.38),
    red=material("Kunststoff_Rot", (0.55, 0.04, 0.07), 0.4),
    screen=material("Bildschirm", (0.0, 0.0, 0.0), 0.15, emission=(1, 1, 1), strength=1.0),
    glass=material("Glas", (0.9, 0.95, 0.95), 0.02),
    shade=material("Lampenschirm", (0.90, 0.84, 0.72), 0.9, tex="rough_linen", diff=False, normal=1.0, uv=0.4),
    bulb=material("Hue_Birne", (1, 1, 1), 0.4, emission=(1.0, 0.85, 0.65), strength=20.0),
    echo=material("Echo_Stoff", (0.20, 0.21, 0.23), 0.95, tex="cotton_jersey", diff=False, normal=2.0, uv=0.08),
    ring=material("Echo_Ring", (0.02, 0.02, 0.02), 0.3),
    ceramic=material("Keramik", (0.12, 0.25, 0.34), 0.18),
    plate=material("Keramik_Hell", (0.82, 0.80, 0.75), 0.25),
    tea=material("Tee", (0.30, 0.10, 0.02), 0.03),
    wax=material("Wachs", (0.90, 0.86, 0.76), 0.55),
    wick=material("Docht", (0.02, 0.02, 0.02), 0.9),
    canvas=material("Zelt_Stoff", (0.025, 0.025, 0.028), 0.85, tex="rough_linen", diff=False, normal=1.2, uv=0.25),
    mylar=material("Zelt_Folie", (0.80, 0.80, 0.80), 0.32, 1.0),
    cap=material("Pilz_Hut", (0.62, 0.42, 0.26), 0.5),
    stem=material("Pilz_Stiel", (0.93, 0.9, 0.83), 0.75),
    pcb=material("Platine", (0.02, 0.10, 0.05), 0.5),
    blade=material("Ventilator_Fluegel", (0.55, 0.60, 0.65), 0.3),
    led_green=material("LED_Gruen", (0, 0, 0), 0.3, emission=(0.1, 1.0, 0.2), strength=6.0),
    led_blue=material("LED_Blau", (0, 0, 0), 0.3, emission=(0.2, 0.5, 1.0), strength=6.0),
    led_red=material("LED_Rot", (0, 0, 0), 0.3, emission=(1.0, 0.1, 0.05), strength=6.0),
    display=material("Display", (0.01, 0.01, 0.012), 0.1),
    led_strip=material("LED_Leiste", (0, 0, 0), 0.3, emission=(1.0, 0.85, 0.95), strength=8.0),
    grass=material("Gras", tex="leafy_grass", uv=2.0),
    cable_yellow=material("Kabel_Gelb", (0.80, 0.55, 0.03), 0.5),
    cable_grey=material("Kabel_Grau", (0.42, 0.43, 0.45), 0.5),
    socket=material("Steckdose_Innen", (0.70, 0.70, 0.68), 0.45),
)


# ------------------------------------------------------------------ Geometrie

def finish(bm, name, mat, angle=35.0):
    limit = math.radians(angle)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle() > limit:
            e.smooth = False
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    me.materials.append(mat)
    return ob


def box(name, lo, hi, mat, bevel=0.002):
    lo, hi = Vector(lo), Vector(hi)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=hi - lo, verts=bm.verts)
    bmesh.ops.translate(bm, vec=(lo + hi) / 2, verts=bm.verts)
    if bevel:
        bevel = min(bevel, min(hi - lo) * 0.45)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, profile=0.5, affect="EDGES")
    return finish(bm, name, mat)


def lathe(name, profile, mat, loc=(0, 0, 0), segs=48, angle=35.0):
    """Rotationskörper um die Z-Achse. profile: Liste aus (Radius, Höhe)."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / segs), r * math.sin(2 * math.pi * i / segs), z))
                          for i in range(segs)])
    for a, b in zip(rings, rings[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        for i in range(segs):
            j = (i + 1) % segs
            if len(a) == 1:
                bm.faces.new((a[0], b[i], b[j]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    return finish(bm, name, mat, angle)


def cyl(name, a, b, r, mat, segs=24, r2=None):
    """Zylinder von Punkt a nach Punkt b."""
    a, b = Vector(a), Vector(b)
    h = (b - a).length
    ob = lathe(name, [(0, 0), (r, 0), (r if r2 is None else r2, h), (0, h)], mat, segs=segs)
    rot = Vector((0, 0, 1)).rotation_difference(b - a).to_matrix().to_4x4()
    ob.data.transform(Matrix.Translation(a) @ rot)
    return ob


def sphere(name, c, radius, mat, scale=(1, 1, 1), segs=24):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=segs // 2, radius=radius)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(c), verts=bm.verts)
    return finish(bm, name, mat, 80)


def cable(name, points, r, mat):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 2
    sp = cu.splines.new("NURBS")
    sp.points.add(len(points) - 1)
    for p, co in zip(sp.points, points):
        p.co = (*co, 1)
    sp.use_endpoint_u = True
    sp.order_u = 3
    tmp = bpy.data.objects.new(name, cu)
    col.objects.link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    me.materials.append(mat)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    return ob


def join(parts, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    parts[0].name = name
    parts[0].data.name = name
    return parts[0]


def place(ob, loc, rot_z=0.0, scale=1.0):
    ob.matrix_world = Matrix.Translation(loc) @ Matrix.Rotation(rot_z, 4, "Z") @ Matrix.Scale(scale, 4)
    return ob


def anchor(name, loc, parent=None):
    """Leerer Punkt, an dem three.js später einen Effekt aufhängt."""
    e = bpy.data.objects.new(name, None)
    col.objects.link(e)
    e.location = loc
    e.parent = parent
    return e



# ---------------------------------------------------------------- Poly Haven

def polyhaven(name, loc, rot_z=0.0, scale=1.0, lightmap=True, only=None):
    """only: Nummer des Objekts, wenn das Modell ein Satz aus mehreren Stücken ist. Die anderen fallen weg."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(PH / name / f"{name}.gltf"))
    new = [o for o in bpy.data.objects if o not in before]
    if only is not None:
        keep = sorted((o for o in new if o.type == "MESH"), key=lambda o: o.name)[only]
        for o in new:
            if o is not keep:
                bpy.data.objects.remove(o)
        keep.parent = None
        new = [keep]
    root = bpy.data.objects.new("PH_" + name, None)
    col.objects.link(root)
    for o in new:
        if o.parent is None:
            o.parent = root
        if not lightmap and o.type == "MESH":
            o["nolm"] = 1
    place(root, loc, rot_z, scale)
    return root


def prop(name, loc, rot_z=0.0, size=0.2, tilt=None, only=None):
    """Kleinteil von Poly Haven ohne Lightmap. size: größte Ausdehnung in m. loc: Mitte der Standfläche.
    tilt: Matrix, die das Modell vorher dreht, zum Beispiel ein liegendes Blatt an die Wand stellt."""
    root = polyhaven(name, (0, 0, 0), 0, 1.0, lightmap=False, only=only)
    # Lampen und Leuchtringe der Requisiten bleiben aus: Ihr Licht stünde sonst in jeder Lightmap
    for o in root.children_recursive:
        for m in (o.data.materials if o.type == "MESH" else ()):
            for n in m.node_tree.nodes:
                if n.type == "BSDF_PRINCIPLED":
                    for link in list(n.inputs["Emission Strength"].links):
                        m.node_tree.links.remove(link)
                    n.inputs["Emission Strength"].default_value = 0.0
    if tilt:
        root.matrix_world = tilt
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in root.children_recursive if o.type == "MESH" for c in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    k = size / max(hi - lo)
    foot = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    root.matrix_world = (Matrix.Translation(loc) @ Matrix.Rotation(rot_z, 4, "Z") @ Matrix.Scale(k, 4)
                         @ Matrix.Translation(-foot) @ (tilt or Matrix.Identity(4)))
    return root



def window(name, width, height, to_world):
    """Fenster in lokalen Koordinaten: x entlang der Breite, y nach außen, z ab Brüstung."""
    w, h = width, height
    fr, dp0, dp1 = 0.06, 0.08, 0.15
    parts = [
        box("f", (0, dp0, 0), (fr, dp1, h), M["paint"], 0.004),
        box("f", (w - fr, dp0, 0), (w, dp1, h), M["paint"], 0.004),
        box("f", (fr, dp0, 0), (w - fr, dp1, fr), M["paint"], 0.004),  # Riegel zwischen den Pfosten: keine deckungsgleichen Flächen
        box("f", (fr, dp0, h - fr), (w - fr, dp1, h), M["paint"], 0.004),
        box("f", (w / 2 - 0.055, dp0 - 0.012, fr), (w / 2 + 0.055, dp1, h - fr), M["paint"], 0.004),
        box("f", (-0.04, -0.04, -0.028), (w + 0.04, dp0 + 0.02, 0.0), M["paint"], 0.006),  # Fensterbank
        cyl("f", (w / 2 + 0.02, dp0 - 0.012, h * 0.45), (w / 2 + 0.02, dp0 - 0.05, h * 0.45), 0.012, M["alu"]),
        box("f", (w / 2 + 0.008, dp0 - 0.062, h * 0.45 - 0.11), (w / 2 + 0.032, dp0 - 0.046, h * 0.45 + 0.012), M["alu"], 0.005),
    ]
    frame = join(parts, name)
    frame.matrix_world = to_world
    glass = box(name + "_Glas", (fr * 0.5, 0.11, fr * 0.5), (w - fr * 0.5, 0.114, h - fr * 0.5), M["glass"], 0)
    glass.matrix_world = to_world
    glass["nolm"] = 1
    glass.hide_render = True  # Glas kommt erst in three.js dazu, in Cycles würde es das Licht schlucken


# ------------------------------------------------------------------ UV und Vorschau

def uv0():
    """UV0 für alle eigenen Objekte: Würfelprojektion in Weltkoordinaten, Kachelgröße aus dem Material."""
    bpy.context.view_layer.update()
    for ob in list(scene.objects):
        if ob.type != "MESH" or ob.data.uv_layers:
            continue
        me = ob.data
        uv = me.uv_layers.new(name="UVMap")
        mw = ob.matrix_world
        rot = mw.to_3x3()
        for poly in me.polygons:
            n = rot @ poly.normal
            ax = max(range(3), key=lambda i: abs(n[i]))
            s = me.materials[poly.material_index].get("uv", 1.0)
            for li in poly.loop_indices:
                p = mw @ me.vertices[me.loops[li].vertex_index].co
                uv.data[li].uv = ((p.y, p.z) if ax == 0 else (p.x, p.z) if ax == 1 else (p.x, p.y))
                uv.data[li].uv /= s


def camera(name, von, nach, fov=50.0):
    """Kamera mit senkrechtem Bildwinkel fov. von und nach in Blender-Koordinaten."""
    data = bpy.data.cameras.new(name)
    data.sensor_fit = "VERTICAL"
    data.angle_y = math.radians(fov)
    cam = bpy.data.objects.new(name, data)
    col.objects.link(cam)
    look(cam, von, nach)
    scene.camera = cam
    return cam


def look(cam, von, nach):
    cam.location = von
    cam.rotation_euler = (Vector(nach) - Vector(von)).to_track_quat("-Z", "Y").to_euler()


def preview(cam, exposure=0.0):
    """Rendert ein Vorschaubild, wenn das Skript mit --preview bild.png läuft.
    --blick "x,y,z;x,y,z": Kamera und Ziel in den Koordinaten von three.js (Y oben)."""
    if "--preview" not in sys.argv:
        return
    if "--blick" in sys.argv:
        von, nach = ([float(x) for x in p.split(",")] for p in sys.argv[sys.argv.index("--blick") + 1].split(";"))
        look(cam, (von[0], -von[2], von[1]), (nach[0], -nach[2], nach[1]))
        exposure = float(sys.argv[sys.argv.index("--belichtung") + 1]) if "--belichtung" in sys.argv else 2.2
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = "GPU"
    scene.cycles.samples = 96
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1280, 720
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = exposure
    scene.render.filepath = sys.argv[sys.argv.index("--preview") + 1]
    bpy.ops.render.render(write_still=True)
