"""Baut das Zimmer für Szene 1 und speichert es als szene1.blend.

Aufruf: Blender -b -P blender/szene1_build.py [-- --preview bild.png [--blick "x,y,z;x,y,z"]]
--blick: Kamera und Ziel in den Koordinaten von three.js (Y oben), ohne Angabe die Totale.

Koordinaten (Blender, Z oben): Rückwand bei y = 0, das Zimmer liegt bei y < 0.
"f" in den Kommentaren ist der Abstand vor der Rückwand (y = -f).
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


def perforation_texture():
    """Lochblech-Muster für den Luftreiniger."""
    n = 64
    y, x = np.mgrid[0:n, 0:n] / n
    d = np.minimum(np.hypot(x - 0.25, y - 0.25), np.hypot(x - 0.75, y - 0.75))
    hole = np.clip((0.17 - d) / 0.03, 0, 1)
    rgb = 0.86 - 0.80 * hole
    px = np.dstack([rgb, rgb, rgb, np.ones_like(rgb)]).astype(np.float32)
    img = bpy.data.images.new("levoit_perf", n, n)
    img.pixels.foreach_set(px.ravel())
    img.filepath_raw = str(GEN / "levoit_perf.png")
    img.file_format = "PNG"
    img.save()
    return GEN / "levoit_perf.png"


def substrate_texture():
    """Durchwachsenes Substrat: weißes Myzel mit braunen Flecken."""
    n = 256
    rng = np.random.default_rng(3)

    def noise(cells):
        grid = rng.random((cells + 1, cells + 1))
        x = np.linspace(0, cells, n, endpoint=False)
        i = x.astype(int)
        f = x - i
        f = f * f * (3 - 2 * f)
        top = grid[i][:, i] * (1 - f[None, :]) + grid[i][:, i + 1] * f[None, :]
        bottom = grid[i + 1][:, i] * (1 - f[None, :]) + grid[i + 1][:, i + 1] * f[None, :]
        return top * (1 - f[:, None]) + bottom * f[:, None]

    brown = np.clip((0.5 * noise(9) + 0.3 * noise(23) + 0.2 * noise(60) - 0.56) / 0.2, 0, 1)[..., None]
    rgb = (1 - brown) * np.array([0.9, 0.88, 0.82]) + brown * np.array([0.62, 0.5, 0.36])
    img = bpy.data.images.new("substrat", n, n)
    img.pixels.foreach_set(np.dstack([rgb, np.ones((n, n, 1))]).astype(np.float32).ravel())
    img.filepath_raw = str(GEN / "substrat.png")
    img.file_format = "PNG"
    img.save()
    return GEN / "substrat.png"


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
    substrate=material("Substrat", rough=0.95, tex=substrate_texture(), uv=0.3),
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
M["perf"] = material("Levoit_Lochblech", rough=0.4, tex=perforation_texture(), uv=1.0)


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


# ---------------------------------------------------------------------- Raum

OUTSIDE = bpy.data.collections.new("Aussen")  # nur für Blender: Backen und Hintergrundbild
col.children.link(OUTSIDE)


def outside(ob):
    for c in ob.users_collection:
        c.objects.unlink(ob)
    OUTSIDE.objects.link(ob)
    return ob


def blockers():
    """Massive Wände um das Zimmer. Sie halten beim Backen das Außenlicht von den Rändern der Wandflächen fern."""
    blocker = bpy.data.collections.new("Blocker")
    col.children.link(blocker)
    t, g = WALL, 0.003
    x0, x1, z0, z1 = BWIN
    f0, f1, lz0, lz1 = LWIN
    slabs = [
        ((-W / 2 - t, -D - t, -t), (W / 2 + t, t, -g)), ((-W / 2 - t, -D - t, H + g), (W / 2 + t, t, H + t)),  # Boden, Decke
        ((W / 2 + g, -D - t, -t), (W / 2 + t, t, H + t)), ((-W / 2 - t, -D - t, -t), (W / 2 + t, -D - g, H + t)),  # rechts, vorn
        # Rückwand um das Fenster herum
        ((-W / 2 - t, g, -t), (x0 - g, t, H + t)), ((x1 + g, g, -t), (W / 2 + t, t, H + t)),
        ((x0 - g, g, -t), (x1 + g, t, z0 - g)), ((x0 - g, g, z1 + g), (x1 + g, t, H + t)),
        # linke Wand um das Fenster herum
        ((-W / 2 - t, -f0 + g, -t), (-W / 2 - g, t, H + t)), ((-W / 2 - t, -D - t, -t), (-W / 2 - g, -f1 - g, H + t)),
        ((-W / 2 - t, -f1 - g, -t), (-W / 2 - g, -f0 + g, lz0 - g)), ((-W / 2 - t, -f1 - g, lz1 + g), (-W / 2 - g, -f0 + g, H + t)),
    ]
    for lo, hi in slabs:
        ob = box("Blocker", lo, hi, M["ceiling"], bevel=0)
        col.objects.unlink(ob)
        blocker.objects.link(ob)


def garden():
    """Baum vor dem Fenster und ein Dickicht dahinter, das den Horizont verdeckt."""
    bpy.ops.import_scene.gltf(filepath=str(PH / "jacaranda_tree" / "jacaranda_tree.gltf"))
    tree = bpy.context.selected_objects[0]
    tree.name = "Baum"
    outside(tree)
    place(tree, (-4.7, 3.3, -0.4), 0.6, 0.27)  # lässt einen Teil der Sonne durch das Fenster
    for i in range(9):
        bush = tree.copy()  # teilt sich das Mesh mit dem Baum
        OUTSIDE.objects.link(bush)
        place(bush, (-11 + i * 2.6 + rnd.uniform(-0.6, 0.6), rnd.uniform(8.5, 11), -0.4), rnd.uniform(0, 6), rnd.uniform(0.13, 0.2))

def wall(bm, o, u, v, n, us, vs, hole=None):
    """Wandfläche als Raster. hole: Rasterzelle für das Fenster, mit Laibung nach außen."""
    o, u, v, n = Vector(o), Vector(u), Vector(v), Vector(n)
    grid = [[bm.verts.new(o + u * a + v * b) for b in vs] for a in us]

    def quad(vs4, normal):
        f = bm.faces.new(vs4)
        f.normal_update()
        if f.normal.dot(normal) < 0:
            f.normal_flip()

    for i in range(len(us) - 1):
        for j in range(len(vs) - 1):
            front = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]]
            if hole != (i, j):
                quad(front, n)
                continue
            back = [bm.verts.new(p.co - n * WALL) for p in front]
            c = sum((p.co for p in front), Vector()) / 4
            for k in range(4):
                a, b = front[k], front[(k + 1) % 4]
                quad((a, b, back[(k + 1) % 4], back[k]), c - (a.co + b.co) / 2)


def room():
    bm = bmesh.new()
    x0, x1, z0, z1 = BWIN
    wall(bm, (-W / 2, 0, 0), (1, 0, 0), (0, 0, 1), (0, -1, 0), [0, x0 + W / 2, x1 + W / 2, W], [0, z0, z1, H], (1, 1))
    f0, f1, z0, z1 = LWIN
    wall(bm, (-W / 2, 0, 0), (0, -1, 0), (0, 0, 1), (1, 0, 0), [0, f0, f1, D], [0, z0, z1, H], (1, 1))
    wall(bm, (W / 2, 0, 0), (0, -1, 0), (0, 0, 1), (-1, 0, 0), [0, D], [0, H])
    wall(bm, (-W / 2, -D, 0), (1, 0, 0), (0, 0, 1), (0, 1, 0), [0, W], [0, H])
    finish(bm, "Raum_Waende", M["wall"])
    for name, z, n, mat in (("Raum_Boden", 0, (0, 0, 1), M["floor"]), ("Raum_Decke", H, (0, 0, -1), M["ceiling"])):
        bm = bmesh.new()
        wall(bm, (-W / 2, 0, z), (1, 0, 0), (0, -1, 0), n, [0, W], [0, D])
        finish(bm, name, mat)

    t, hgt = 0.014, 0.07  # Sockelleisten
    join([
        box("s", (-W / 2, -t, 0), (W / 2, 0, hgt), M["paint"]),
        box("s", (-W / 2, -D, 0), (-W / 2 + t, 0, hgt), M["paint"]),
        box("s", (W / 2 - t, -D, 0), (W / 2, 0, hgt), M["paint"]),
        box("s", (-W / 2, -D, 0), (W / 2, -D + t, hgt), M["paint"]),
    ], "Sockelleisten")

    outside(box("Aussen_Boden", (-60, -60, -0.45), (60, 60, -0.4), M["grass"], bevel=0))


def window(name, width, height, to_world):
    """Fenster in lokalen Koordinaten: x entlang der Breite, y nach außen, z ab Brüstung."""
    w, h = width, height
    fr, dp0, dp1 = 0.06, 0.08, 0.15
    parts = [
        box("f", (0, dp0, 0), (fr, dp1, h), M["paint"], 0.004),
        box("f", (w - fr, dp0, 0), (w, dp1, h), M["paint"], 0.004),
        box("f", (0, dp0, 0), (w, dp1, fr), M["paint"], 0.004),
        box("f", (0, dp0, h - fr), (w, dp1, h), M["paint"], 0.004),
        box("f", (w / 2 - 0.055, dp0 - 0.012, fr * 0.5), (w / 2 + 0.055, dp1, h - fr * 0.5), M["paint"], 0.004),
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


def radiator():
    x0, x1 = BWIN[0] + 0.1, BWIN[1] - 0.15
    parts = [box("r", (x0, -0.105, 0.16), (x1, -0.04, 0.74), M["paint"], 0.006)]
    n = int((x1 - x0) / 0.036)
    for i in range(n):
        x = x0 + 0.012 + i * (x1 - x0 - 0.024) / n
        parts.append(box("r", (x, -0.112, 0.18), (x + 0.02, -0.103, 0.72), M["paint"], 0.003))
    parts.append(cyl("r", (x1, -0.07, 0.68), (x1 + 0.09, -0.07, 0.68), 0.022, M["paint"]))
    parts.append(cyl("r", (x1 + 0.03, -0.07, 0.2), (x1 + 0.03, -0.07, 0.0), 0.008, M["paint"]))
    join(parts, "Heizkoerper")


# --------------------------------------------------------------------- Möbel

DESK = (-0.85, 0.60, 0.08, 0.80, 0.74)  # x0, x1, f0, f1, Höhe


def desk():
    x0, x1, f0, f1, h = DESK
    top = box("Schreibtisch_Platte", (x0, -f1, h - 0.03), (x1, -f0, h), M["oak"], 0.003)
    legs = []
    for x in (x0 + 0.06, x1 - 0.10):
        legs += [
            box("b", (x, -f1 + 0.05, 0), (x + 0.04, -f1 + 0.09, h - 0.03), M["steel"]),
            box("b", (x, -f0 - 0.09, 0), (x + 0.04, -f0 - 0.05, h - 0.03), M["steel"]),
            box("b", (x, -f1 + 0.05, h - 0.07), (x + 0.04, -f0 - 0.05, h - 0.03), M["steel"]),
            box("b", (x, -f1 + 0.05, 0), (x + 0.04, -f0 - 0.05, 0.04), M["steel"]),
        ]
    join(legs, "Schreibtisch_Gestell")
    return top


def monitor(x, f):
    h = DESK[4]
    sw, sh = 0.598, 0.336          # sichtbare Bildfläche, 16:9
    cz = h + 0.13 + sh / 2
    parts = [
        box("m", (x - sw / 2 - 0.008, -f, cz - sh / 2 - 0.016), (x + sw / 2 + 0.008, -f + 0.016, cz + sh / 2 + 0.008), M["black"], 0.003),
        box("m", (x - 0.16, -f + 0.014, cz - 0.10), (x + 0.16, -f + 0.042, cz + 0.10), M["black"], 0.012),
        box("m", (x - 0.03, -f + 0.04, h + 0.01), (x + 0.03, -f + 0.065, cz + 0.02), M["alu"], 0.006),
        box("m", (x - 0.12, -f - 0.05, h), (x + 0.12, -f + 0.13, h + 0.012), M["alu"], 0.005),
    ]
    join(parts, "Monitor")
    # Bildfläche: ein Rechteck mit UV 0..1, u nach rechts, v nach oben (vom Betrachter aus)
    me = bpy.data.meshes.new("Monitor_Bild")
    y = -f - 0.0006
    me.from_pydata([(x - sw / 2, y, cz - sh / 2), (x + sw / 2, y, cz - sh / 2), (x + sw / 2, y, cz + sh / 2), (x - sw / 2, y, cz + sh / 2)],
                   [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    for i, co in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = co
    ob = bpy.data.objects.new("Monitor_Bild", me)
    col.objects.link(ob)
    me.materials.append(M["screen"])
    ob["nolm"] = 1

    # Tastatur und Maus
    kx, kf = x - 0.03, f + 0.26
    box("Tastatur", (kx - 0.17, -kf - 0.06, h), (kx + 0.17, -kf + 0.06, h + 0.007), M["alu"], 0.003)
    keys = []
    for r in range(5):
        for c in range(14):
            cx = kx - 0.158 + c * 0.0243
            cy = -kf + 0.047 - r * 0.0235
            keys.append(box("k", (cx - 0.0105, cy - 0.0105, h + 0.007), (cx + 0.0105, cy + 0.0105, h + 0.0105), M["white"], 0.001))
    join(keys, "Tastatur_Tasten")["nolm"] = 1  # zu viele winzige Flächen für die Lightmap
    sphere("Maus", (kx + 0.27, -kf, h + 0.008), 1.0, M["white"], (0.03, 0.052, 0.018))


def mug(x, f):
    h = DESK[4]
    parts = [lathe("t", [(0, 0), (0.036, 0), (0.041, 0.004), (0.043, 0.03), (0.043, 0.093), (0.0415, 0.096), (0.0395, 0.093),
                         (0.0395, 0.008), (0, 0.008)], M["ceramic"], (x, -f, h))]
    bpy.ops.mesh.primitive_torus_add(major_radius=0.027, minor_radius=0.0058, major_segments=32, minor_segments=10,
                                     location=(x + 0.05, -f, h + 0.05), rotation=(math.pi / 2, 0, 0))
    handle = bpy.context.active_object
    handle.data.materials.append(M["ceramic"])
    handle.data.polygons.foreach_set("use_smooth", [True] * len(handle.data.polygons))
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    parts.append(handle)
    cup = join(parts, "Tasse")
    cup.matrix_world = Matrix.Translation((x, -f, 0)) @ Matrix.Rotation(math.radians(-35), 4, "Z") @ Matrix.Translation((-x, f, 0))
    lathe("Tee", [(0, 0.08), (0.0396, 0.08)], M["tea"], (x, -f, h))
    anchor("A_Dampf", (x, -f, h + 0.085))


def candle(x, f):
    h = DESK[4]
    lathe("Kerze_Teller", [(0, 0), (0.05, 0), (0.063, 0.006), (0.066, 0.012), (0.064, 0.013), (0.05, 0.006), (0, 0.006)],
          M["plate"], (x, -f, h))
    lathe("Kerze", [(0, 0.006), (0.034, 0.006), (0.035, 0.009), (0.035, 0.092), (0.033, 0.097), (0.029, 0.095), (0.014, 0.088),
                    (0, 0.087)], M["wax"], (x, -f, h))
    cyl("Kerze_Docht", (x, -f, h + 0.087), (x + 0.001, -f, h + 0.099), 0.0011, M["wick"], segs=8)
    anchor("A_Flamme", (x + 0.001, -f, h + 0.099))


def echo(x, f):
    h = DESK[4]
    lathe("Echo", [(0, 0), (0.046, 0), (0.0495, 0.004), (0.0495, 0.14)], M["echo"], (x, -f, h))
    lathe("Echo_Deckel", [(0.0495, 0.14), (0.0495, 0.1425), (0.0485, 0.1455), (0.0445, 0.1475), (0, 0.148)], M["dark"], (x, -f, h))
    ring = lathe("Echo_Ring", [(0.0440, 0.1482), (0.0482, 0.1462), (0.0490, 0.1440)], M["ring"], (x, -f, h))
    ring["nolm"] = 1


def hue_lamp(x, f):
    parts = [
        lathe("l", [(0, 0), (0.15, 0), (0.15, 0.012), (0.14, 0.02), (0.02, 0.026), (0.012, 0.035), (0.012, 1.44), (0, 1.44)],
              M["steel"], (x, -f, 0)),
        lathe("l", [(0.014, 1.40), (0.02, 1.41), (0.02, 1.45), (0.014, 1.455)], M["white"], (x, -f, 0), segs=24),
    ]
    join(parts, "Hue_Lampe")
    shade = lathe("Hue_Schirm", [(0.215, 1.32), (0.175, 1.62), (0.172, 1.62), (0.212, 1.32), (0.215, 1.32)], M["shade"], (x, -f, 0), segs=64)
    shade["nolm"] = 1
    bulb = sphere("Hue_Birne", (x, -f, 1.49), 0.034, M["bulb"])
    bulb["nolm"] = 1
    anchor("A_Hue", (x, -f, 1.49))


def levoit(x, f):
    lathe("Levoit", [(0, 0.004), (0.1, 0.004), (0.108, 0.01), (0.11, 0.02), (0.11, 0.24)], M["perf"], (x, -f, 0), segs=64)
    lathe("Levoit_Oben", [(0.11, 0.24), (0.11, 0.345), (0.106, 0.357), (0.098, 0.36), (0, 0.36)], M["white"], (x, -f, 0), segs=64)
    lathe("Levoit_Gitter", [(0.062, 0.3608), (0.096, 0.3608)], M["dark"], (x, -f, 0), segs=64)
    d = lathe("Levoit_Display", [(0, 0.3612), (0.058, 0.3612)], M["display"], (x, -f, 0), segs=48)
    d["nolm"] = 1


def cylinder_uv(ob, around, per_m):
    """UV für das Lochblech: u um den Umfang, v entlang der Höhe."""
    me = ob.data
    uv = me.uv_layers.new(name="UVMap")
    c = sum((v.co for v in me.vertices), Vector()) / len(me.vertices)
    for poly in me.polygons:
        us = []
        for li in poly.loop_indices:
            p = me.vertices[me.loops[li].vertex_index].co
            us.append(math.atan2(p.y - c.y, p.x - c.x) / (2 * math.pi))
        if max(us) - min(us) > 0.5:
            us = [u + 1 if u < 0 else u for u in us]
        for li, u in zip(poly.loop_indices, us):
            p = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (u * around, p.z * per_m)


def router(x, f, z):
    parts = [box("r", (x - 0.11, -f - 0.075, z + 0.004), (x + 0.11, -f + 0.075, z + 0.034), M["white"], 0.007)]
    for dx in (-0.09, 0.09):  # Füße
        for dy in (-0.055, 0.055):
            parts.append(cyl("r", (x + dx, -f + dy, z), (x + dx, -f + dy, z + 0.006), 0.008, M["dark"], segs=12))
    for i in range(7):  # Lüftungsschlitze im Deckel
        y = -f - 0.032 + i * 0.011
        parts.append(box("r", (x - 0.07, y, z + 0.0336), (x + 0.07, y + 0.0035, z + 0.0345), M["dark"], 0))
    # dunkles Band an der Front, in dem die LEDs sitzen
    parts.append(box("r", (x - 0.092, -f - 0.0755, z + 0.0105), (x + 0.036, -f - 0.074, z + 0.0225), M["black"], 0))
    for dx in (-0.085, 0.085):  # Antennen mit Gelenk
        parts.append(cyl("r", (x + dx - 0.011, -f + 0.078, z + 0.022), (x + dx + 0.011, -f + 0.078, z + 0.022), 0.0085, M["white"], segs=16))
        parts.append(cyl("r", (x + dx, -f + 0.078, z + 0.022), (x + dx * 1.15, -f + 0.092, z + 0.19), 0.0065, M["white"], segs=12, r2=0.0045))
    for dx in (-0.03, 0.0, 0.03, 0.06):  # Buchsen an der Rückseite
        parts.append(box("r", (x + dx - 0.008, -f + 0.0745, z + 0.01), (x + dx + 0.008, -f + 0.0755, z + 0.024), M["cable_yellow"] if dx < 0.05 else M["black"], 0))
    join(parts, "Router")
    for i, key in enumerate(("Power", "Internet", "WLAN", "LAN", "Info")):
        cx = x - 0.07 + i * 0.022
        led = box("Router_LED_" + key, (cx - 0.004, -f - 0.0765, z + 0.014), (cx + 0.004, -f - 0.0745, z + 0.019), M["led_green"], 0)
        led["nolm"] = 1


def hue_bridge(x, f, z):
    box("Hue_Bridge", (x - 0.045, -f - 0.045, z), (x + 0.045, -f + 0.045, z + 0.026), M["white"], 0.011)
    ring = lathe("Hue_Bridge_Ring", [(0.015, 0.0263), (0.019, 0.0263)], M["led_blue"], (x, -f, z), segs=32)
    ring["nolm"] = 1
    for i in range(3):
        led = lathe(f"Hue_Bridge_LED_{i}", [(0, 0.0263), (0.0022, 0.0263)], M["led_blue"], (x - 0.016 + i * 0.016, -f - 0.03, z), segs=12)
        led["nolm"] = 1


def raspberry(x, f, z):
    parts = [
        box("p", (x - 0.048, -f - 0.033, z), (x + 0.048, -f + 0.033, z + 0.012), M["red"], 0.004),
        box("p", (x - 0.048, -f - 0.033, z + 0.012), (x + 0.048, -f + 0.033, z + 0.03), M["white"], 0.004),
        # Netzwerkbuchse und zwei USB-Blöcke an der rechten Schmalseite
        box("p", (x + 0.04, -f - 0.027, z + 0.006), (x + 0.0495, -f - 0.011, z + 0.02), M["chrome"], 0.0006),
        box("p", (x + 0.04, -f - 0.006, z + 0.006), (x + 0.0495, -f + 0.008, z + 0.022), M["chrome"], 0.0006),
        box("p", (x + 0.04, -f + 0.012, z + 0.006), (x + 0.0495, -f + 0.026, z + 0.022), M["chrome"], 0.0006),
    ]
    for i in range(5):  # Lüftungsschlitze im Deckel
        parts.append(box("p", (x - 0.03 + i * 0.009, -f - 0.012, z + 0.0296), (x - 0.026 + i * 0.009, -f + 0.016, z + 0.0304), M["dark"], 0))
    join(parts, "Raspberry_Pi")
    for i, (key, mat) in enumerate((("Gruen", M["led_green"]), ("Rot", M["led_red"]))):
        led = box("Pi_LED_" + key, (x - 0.036 + i * 0.008, -f - 0.0338, z + 0.006), (x - 0.032 + i * 0.008, -f - 0.0325, z + 0.009), mat, 0)
        led["nolm"] = 1


def loose(ob):
    """Kleinteile ohne Lightmap. Sie werfen beim Backen trotzdem Schatten auf ihre Umgebung."""
    ob["nolm"] = 1
    return ob


def shelf_cables(z):
    """Kabel hinter den Geräten im Regal: Strom, Netzwerk, dazu die Steckdosenleiste am Boden."""
    back = -0.045  # hinter der Regalkante geht es nach unten
    # Router: Strom, gelbes Netzwerkkabel zur Bridge, graues zum Raspberry Pi, graues zur Telefondose
    loose(cable("Kabel_Router_Strom", [(1.21, -0.125, z + 0.018), (1.215, -0.07, z + 0.008), (1.22, back, z - 0.04), (1.24, back, 0.7), (1.4, -0.07, 0.12), (1.5, -0.075, 0.06)], 0.0026, M["black"]))
    loose(cable("Kabel_Router_Bridge", [(1.12, -0.125, z + 0.018), (1.125, -0.08, z + 0.004), (1.25, -0.05, z + 0.0035), (1.42, -0.06, z + 0.0035), (1.5, -0.1, z + 0.004), (1.51, -0.155, z + 0.012)], 0.0028, M["cable_yellow"]))
    loose(cable("Kabel_Router_Pi", [(1.15, -0.125, z + 0.018), (1.16, -0.085, z + 0.004), (1.3, -0.035, z + 0.0035), (1.7, -0.03, z + 0.0035), (1.9, -0.06, z + 0.004), (1.92, -0.17, z + 0.006), (1.85, -0.19, z + 0.013)], 0.0026, M["cable_grey"]))
    loose(cable("Kabel_Router_Wand", [(1.09, -0.125, z + 0.018), (1.085, -0.07, z + 0.008), (1.08, back, z - 0.05), (1.06, -0.03, 0.75), (1.03, -0.02, 0.42), (1.0, -0.014, 0.32)], 0.0024, M["cable_grey"]))
    loose(box("Telefondose", (0.965, -0.012, 0.265), (1.035, 0, 0.335), M["white"], 0.004))
    # Bridge und Raspberry Pi: je ein dünnes weißes Netzteilkabel
    loose(cable("Kabel_Bridge_Strom", [(1.54, -0.155, z + 0.012), (1.55, -0.09, z + 0.004), (1.56, back, z - 0.03), (1.57, back, 0.6), (1.6, -0.07, 0.12), (1.62, -0.075, 0.06)], 0.002, M["white"]))
    loose(cable("Kabel_Pi_Strom", [(1.8, -0.167, z + 0.012), (1.8, -0.1, z + 0.004), (1.79, back, z - 0.03), (1.78, back, 0.6), (1.75, -0.07, 0.12), (1.74, -0.075, 0.06)], 0.002, M["white"]))
    # Steckdosenleiste am Boden hinter dem Regal, mit Schalter und drei Netzteilen
    parts = [box("l", (1.42, -0.105, 0), (1.86, -0.048, 0.04), M["white"], 0.006)]
    for cx, mat in ((1.5, M["black"]), (1.62, M["white"]), (1.74, M["white"])):
        parts.append(box("l", (cx - 0.02, -0.097, 0.04), (cx + 0.02, -0.056, 0.085), mat, 0.005))
    join(parts, "Steckdosenleiste")
    switch = box("Leiste_Schalter", (1.435, -0.09, 0.04), (1.462, -0.063, 0.046), M["led_red"], 0.002)
    switch["nolm"] = 1
    loose(cable("Kabel_Leiste", [(1.86, -0.076, 0.02), (1.95, -0.08, 0.012), (2.08, -0.06, 0.012), (2.14, -0.03, 0.1), (2.14, -0.02, 0.26), (2.14, -0.012, 0.3)], 0.0035, M["white"]))
    join([box("s", (2.1, -0.011, 0.26), (2.18, 0, 0.34), M["white"], 0.004), box("s", (2.118, -0.05, 0.278), (2.162, -0.011, 0.322), M["white"], 0.008)], "Steckdose_Unten")


def wall_plate(x, z, kind):
    """Einsatz in einem Schalterrahmen: 'dose' ist eine freie Schuko-Dose, 'schalter' eine Wippe."""
    if kind == "schalter":
        return [box("s", (x - 0.027, -0.0165, z - 0.027), (x + 0.027, -0.011, z + 0.027), M["white"], 0.002)]
    parts = [cyl("s", (x, -0.011, z), (x, -0.0125, z), 0.021, M["socket"], segs=32)]
    for dx in (-0.0095, 0.0095):
        parts.append(cyl("s", (x + dx, -0.0125, z), (x + dx, -0.013, z), 0.0026, M["black"], segs=10))
    for dz in (-0.019, 0.019):  # Schutzkontakte
        parts.append(box("s", (x - 0.004, -0.014, z + dz - 0.0015), (x + 0.004, -0.0125, z + dz + 0.0015), M["chrome"], 0))
    return parts


def socket_and_fan(x, table_top, f):
    sz = 1.05  # Steckdose über dem Beistelltisch
    # Dreierrahmen: links der Lichtschalter, in der Mitte die Dose mit dem Zwischenstecker, rechts eine freie Dose
    join([
        box("s", (x - 0.111, -0.011, sz - 0.04), (x + 0.111, 0, sz + 0.04), M["white"], 0.004),
        *wall_plate(x - 0.071, sz, "schalter"), *wall_plate(x + 0.071, sz, "dose"),
    ], "Steckdose")
    box("Tapo", (x - 0.026, -0.058, sz - 0.03), (x + 0.026, -0.011, sz + 0.03), M["white"], 0.009)
    led = box("Tapo_LED", (x - 0.003, -0.0588, sz + 0.016), (x + 0.003, -0.0578, sz + 0.019), M["led_green"], 0)
    led["nolm"] = 1

    # Ventilator in lokalen Koordinaten, Blick nach -y
    z = 0.27
    parts = [
        lathe("v", [(0, 0), (0.1, 0), (0.1, 0.01), (0.09, 0.018), (0.02, 0.026), (0.013, 0.04), (0.013, z - 0.03), (0, z - 0.03)], M["white"]),
        cyl("v", (0, 0.10, z), (0, -0.005, z), 0.048, M["white"], segs=32),
    ]
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=44, v_segments=12, radius=1.0)
    bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "X"), verts=bm.verts)
    bmesh.ops.scale(bm, vec=(0.155, 0.05, 0.155), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, -0.045, z), verts=bm.verts)
    cage = finish(bm, "v", M["chrome"])
    mod = cage.modifiers.new("w", "WIREFRAME")
    mod.thickness = 0.0022
    bpy.context.view_layer.objects.active = cage
    bpy.ops.object.modifier_apply(modifier="w")
    cage.name = "Ventilator_Gitter"
    cage["nolm"] = 1  # zu viele winzige Flächen für die Lightmap
    fan = join(parts, "Ventilator")
    cage.parent = fan

    bm = bmesh.new()
    n_r, n_c = 7, 4
    for k in range(4):
        rot = Matrix.Rotation(k * math.pi / 2, 3, "Y")
        rows = []
        for i in range(n_r):
            r = 0.028 + 0.105 * i / (n_r - 1)
            width = 0.05 + 0.05 * math.sin(math.pi * i / (n_r - 1) * 0.85)
            pitch = math.radians(32 - 16 * i / (n_r - 1))
            rows.append([bm.verts.new(rot @ Vector(((j / (n_c - 1) - 0.5) * width * math.cos(pitch),
                                                    (j / (n_c - 1) - 0.5) * width * math.sin(pitch), r))) for j in range(n_c)])
        for a, b in zip(rows, rows[1:]):
            for j in range(n_c - 1):
                bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    blades = finish(bm, "Ventilator_Fluegel", M["blade"], 60)
    mod = blades.modifiers.new("s", "SOLIDIFY")
    mod.thickness = 0.0016
    bpy.context.view_layer.objects.active = blades
    bpy.ops.object.modifier_apply(modifier="s")
    hub = cyl("h", (0, -0.03, 0), (0, 0.0, 0), 0.03, M["white"], segs=24)
    blades = join([blades, hub], "Ventilator_Fluegel")
    blades["nolm"] = 1
    blades.parent = fan
    blades.location = (0, -0.045, z)
    place(fan, (x, -f, table_top), math.radians(-28))
    cable("Ventilator_Kabel", [(x + 0.03, -f + 0.1, table_top + 0.005), (x + 0.1, -0.12, table_top + 0.005), (x + 0.12, -0.05, table_top + 0.15),
                               (x + 0.02, -0.07, sz - 0.15), (x, -0.04, sz - 0.03)], 0.003, M["white"])


def mushroom(parts, base, direction, r):
    """Ein Pilz: heller Stiel, darüber ein gewölbter brauner Hut."""
    length = r * rnd.uniform(1.2, 2.6)
    ob = lathe("p", [(0, 0), (r * 0.26, 0), (r * 0.2, length * 0.5), (r * 0.22, length), (r * 0.92, length + r * 0.04),
                     (r, length + r * 0.16), (r * 0.94, length + r * 0.36), (r * 0.74, length + r * 0.6), (r * 0.42, length + r * 0.77),
                     (0, length + r * 0.84)], M["stem"], segs=18, angle=80)
    ob.data.materials.append(M["cap"])
    for poly in ob.data.polygons:  # die Oberseite des Huts ist braun, Stiel und Unterseite bleiben hell
        if poly.center.z > length + r * 0.1:
            poly.material_index = 1
    ob.data.transform(Matrix.Translation(base) @ Vector((0, 0, 1)).rotation_difference(direction).to_matrix().to_4x4())
    parts.append(ob)


def mushrooms(parts, origin, direction, count, size):
    """Ein Büschel Pilze, das aus einem Substratblock wächst."""
    direction = Vector(direction).normalized()
    side = direction.orthogonal().normalized()
    up = direction.cross(side)
    for _ in range(count):
        base = Vector(origin) + (side * rnd.uniform(-1, 1) + up * rnd.uniform(-1, 1)) * size * 1.3
        lean = (direction + side * rnd.uniform(-0.45, 0.45) + up * rnd.uniform(-0.45, 0.45)).normalized()
        mushroom(parts, base, lean, size * rnd.uniform(0.5, 1.25))


def tent(x, f, rot):
    """Pilz-Zelt, lokal: Grundfläche 0,6 x 0,6 m, Öffnung bei -y."""
    s, h, t = 0.3, 1.4, 0.006
    c, my = M["canvas"], M["mylar"]
    shell = [
        box("z", (-s, s - t, 0), (s, s, h), c), box("z", (-s, -s, 0), (-s + t, s, h), c), box("z", (s - t, -s, 0), (s, s, h), c),
        box("z", (-s, -s, h - t), (s, s, h), c), box("z", (-s, -s, 0), (s, s, t), c),
        box("z", (-s, -s, 0), (-s + 0.05, -s + t, h), c), box("z", (s - 0.05, -s, 0), (s, -s + t, h), c),
        box("z", (-s, -s, h - 0.14), (s, -s + t, h), c), box("z", (-s, -s, 0), (s, -s + t, 0.09), c),
        cyl("z", (-0.24, -s - 0.03, h - 0.15), (0.24, -s - 0.03, h - 0.15), 0.035, c),
        box("z", (-0.15, -s - 0.068, h - 0.19), (-0.12, -s, h - 0.11), c), box("z", (0.12, -s - 0.068, h - 0.19), (0.15, -s, h - 0.11), c),
        # Reißverschluss um die Öffnung
        box("z", (-s + 0.05, -s - 0.002, 0.09), (-s + 0.058, -s + t, h - 0.14), M["dark"], 0.001),
        box("z", (s - 0.058, -s - 0.002, 0.09), (s - 0.05, -s + t, h - 0.14), M["dark"], 0.001),
        box("z", (-s + 0.05, -s - 0.002, 0.09), (s - 0.05, -s + t, 0.098), M["dark"], 0.001),
    ]
    i = t + 0.001
    lining = [
        box("z", (-s + i, s - i - 0.002, i), (s - i, s - i, h - i), my, 0), box("z", (-s + i, -s + i, i), (-s + i + 0.002, s - i, h - i), my, 0),
        box("z", (s - i - 0.002, -s + i, i), (s - i, s - i, h - i), my, 0), box("z", (-s + i, -s + i, h - i - 0.002), (s - i, s - i, h - i), my, 0),
    ]
    inside = [box("z", (-s + 0.02, -s + 0.03, 0.012), (s - 0.02, s - 0.02, 0.04), M["black"], 0.008)]
    shrooms = []
    for z in (0.45, 0.9):
        inside.append(box("z", (-s + 0.02, -s + 0.04, z), (s - 0.02, s - 0.02, z + 0.012), M["chrome"], 0.003))
    for bx, by, bz, n in ((-0.12, 0.02, 0.04, 9), (0.14, 0.06, 0.04, 6), (-0.13, 0.05, 0.462, 8), (0.12, 0.0, 0.462, 10), (0.0, 0.04, 0.912, 9)):
        inside.append(box("z", (bx - 0.1, by - 0.07, bz), (bx + 0.1, by + 0.07, bz + 0.19), M["substrate"], 0.03))
        mushrooms(shrooms, (bx + rnd.uniform(-0.04, 0.04), by - 0.07, bz + 0.11), (0, -1, 0.9), n, 0.024)
        mushrooms(shrooms, (bx + rnd.uniform(-0.05, 0.05), by - 0.02, bz + 0.185), (0, -0.3, 1), n, 0.022)
    ob = join(shell + lining + inside, "Pilz_Zelt")
    join(shrooms, "Pilze").parent = ob
    # Sensor links an der Wand mit Lüftungsschlitzen, ESP-Platine rechts, dazwischen das Kabel
    sensor = join([box("Zelt_Sensor", (-s + 0.012, -0.12, 1.05), (-s + 0.034, -0.065, 1.13), M["white"], 0.004)]
                  + [box("z", (-s + 0.0335, -0.11, 1.065 + k * 0.014), (-s + 0.035, -0.075, 1.071 + k * 0.014), M["dark"], 0) for k in range(4)],
                  "Zelt_Sensor")
    esp = join([
        box("Zelt_ESP", (s - 0.016, -0.11, 1.02), (s - 0.0125, -0.055, 1.1), M["pcb"], 0.001),
        box("z", (s - 0.0205, -0.1, 1.062), (s - 0.016, -0.066, 1.095), M["chrome"], 0.001),
        box("z", (s - 0.0195, -0.094, 1.022), (s - 0.016, -0.072, 1.034), M["chrome"], 0.001),
        cable("z", [(-s + 0.03, -0.09, 1.13), (-s + 0.03, -0.05, 1.3), (-s + 0.04, 0.24, 1.34), (s - 0.04, 0.24, 1.34), (s - 0.03, -0.05, 1.3),
                    (s - 0.018, -0.08, 1.1)], 0.0022, M["black"]),
        cable("z", [(s - 0.018, -0.083, 1.022), (s - 0.03, -0.09, 0.9), (s - 0.02, -0.2, 0.5), (s - 0.03, -0.22, 0.06)], 0.003, M["white"]),
    ], "Zelt_ESP")
    # Nebler vorn auf dem Boden: daraus steigt der Nebel
    fogger = join([
        lathe("z", [(0, 0.04), (0.045, 0.04), (0.05, 0.05), (0.05, 0.12), (0.04, 0.135), (0, 0.135)], M["white"], (0.0, -0.2, 0)),
        lathe("z", [(0, 0.1355), (0.016, 0.1355), (0.012, 0.15), (0, 0.15)], M["dark"], (0.0, -0.2, 0), segs=20),
    ], "Zelt_Nebler")
    led = box("Zelt_ESP_LED", (s - 0.0182, -0.106, 1.04), (s - 0.016, -0.1, 1.046), M["led_blue"], 0)
    led["nolm"] = 1
    for o in (sensor, esp, led, fogger):
        o.parent = ob
    strip = box("Zelt_LED", (-0.2, -0.02, h - 0.03), (0.2, 0.02, h - 0.02), M["led_strip"], 0.002)
    strip["nolm"] = 1
    strip.parent = ob
    light = bpy.data.lights.new("Zelt_Licht", "AREA")
    light.shape = "RECTANGLE"
    light.size, light.size_y = 0.4, 0.04
    light.energy = 2.0
    light.color = (1.0, 0.85, 0.95)
    lamp = bpy.data.objects.new("Zelt_Licht", light)
    col.objects.link(lamp)
    lamp.parent = ob
    lamp.location = (0, 0, h - 0.035)
    anchor("A_Nebel", (0, -0.2, 0.15), ob)
    place(ob, (x, -f, 0), rot)


# ---------------------------------------------------------------- Poly Haven

def polyhaven(name, loc, rot_z=0.0, scale=1.0, lightmap=True):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(PH / name / f"{name}.gltf"))
    new = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new("PH_" + name, None)
    col.objects.link(root)
    for o in new:
        if o.parent is None:
            o.parent = root
        if not lightmap and o.type == "MESH":
            o["nolm"] = 1
    place(root, loc, rot_z, scale)
    return root


def prop(name, loc, rot_z=0.0, size=0.2, tilt=None):
    """Kleinteil von Poly Haven ohne Lightmap. size: größte Ausdehnung in m. loc: Mitte der Standfläche.
    tilt: Matrix, die das Modell vorher dreht, zum Beispiel ein liegendes Blatt an die Wand stellt."""
    root = polyhaven(name, (0, 0, 0), 0, 1.0, lightmap=False)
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


# ------------------------------------------------------------------- Aufbau

room()
blockers()
garden()
window("Fenster_Hinten", BWIN[1] - BWIN[0], BWIN[3] - BWIN[2], Matrix.Translation((BWIN[0], 0, BWIN[2])))
window("Fenster_Links", LWIN[1] - LWIN[0], LWIN[3] - LWIN[2],
       Matrix.Translation((-W / 2, -LWIN[0], LWIN[2])) @ Matrix.Rotation(-math.pi / 2, 4, "Z") @ Matrix.Scale(-1, 4, (0, 1, 0)))
radiator()
box("Teppich", (-1.35, -3.2, 0), (1.25, -1.25, 0.012), M["rug"], 0.004)

desk()
monitor(-0.10, 0.36)
mug(-0.62, 0.52)
candle(0.34, 0.50)
echo(0.40, 0.24)
hue_lamp(-2.5, 0.55)
levoit(-1.45, 0.80)

SHELF_S = 0.5
polyhaven("steel_frame_shelves_03", (1.38, -0.19, 0), 0, SHELF_S)
SHELF_TOP = 2.312 * SHELF_S
BOARD, BOARD_MID, BOARD_LOW = 0.885, 0.545, 0.335  # die Böden rechts unter der obersten Platte
router(1.15, 0.2, SHELF_TOP)
hue_bridge(1.52, 0.2, SHELF_TOP)
raspberry(1.80, 0.2, SHELF_TOP)
shelf_cables(SHELF_TOP)
polyhaven("potted_plant_04", (0.98, -0.2, SHELF_TOP), 0.4, 1.0, lightmap=False)
polyhaven("book_encyclopedia_set_01", (0.91, -0.2, 0.665), 0, 0.8)

polyhaven("side_table_01", (2.5, -0.3, 0), 0, 1.0)
socket_and_fan(2.5, 0.548, 0.3)
tent(2.48, 1.5, math.radians(-32))

polyhaven("mid_century_lounge_chair", (-1.95, -3.35, 0), math.radians(215), 1.0)
polyhaven("potted_plant_01", (-2.45, -1.35, 0), 1.0, 1.0, lightmap=False)
polyhaven("potted_plant_02", (2.35, -2.55, 0), 2.2, 1.0, lightmap=False)
polyhaven("hanging_picture_frame_02", (-0.1, -0.002, 1.78), 0, 1.0)

# Kleinkram: Er gibt den Nahaufnahmen am Regal, am Schreibtisch und an der Steckdose etwas zu sehen
prop("standing_picture_frame_01", (1.945, -0.12, SHELF_TOP), math.radians(72), 0.17)
prop("concrete_cat_statue", (1.655, -0.09, SHELF_TOP), math.radians(20), 0.15)
prop("gaming_console", (1.6, -0.2, BOARD), math.radians(4), 0.3)
prop("gamepad", (1.87, -0.22, BOARD), math.radians(-25), 0.15)
prop("Camera_01", (1.56, -0.2, BOARD_LOW), math.radians(15), 0.14)
prop("wicker_basket_02", (1.7, -0.19, BOARD_MID), math.radians(8), 0.36)
prop("rubber_duck_toy", (-0.56, -0.2, DESK[4]), math.radians(-30), 0.065)
prop("desk_lamp_arm_01", (-0.72, -0.24, DESK[4]), math.radians(-35), 0.62)
prop("binder_notebook", (0.34, -0.66, DESK[4]), math.radians(12), 0.3)
prop("throw_pillows_01", (-1.95, -3.3, 0.42), math.radians(215), 0.55)
prop("postcard_set_01", (2.17, -0.004, 1.5), 0, 0.42)
prop("hanging_picture_frame_03", (W / 2 - 0.004, -0.82, 1.22), math.radians(-90), 0.5)
polyhaven("wall_clock", (1.4, 0.0, 1.95), 0, 1.0)

# Texeldichte der Lightmap: der Schreibtisch ist am Anfang ganz nah, die Decke braucht wenig
for name, density in {"Raum_Decke": 0.5, "Schreibtisch_Platte": 2.0, "Monitor": 2.0, "Tastatur": 2.0, "Maus": 2.5, "Tasse": 2.5,
                      "Kerze": 2.5, "Kerze_Teller": 2.5, "Echo": 2.5, "Echo_Deckel": 2.5}.items():
    bpy.data.objects[name]["lmscale"] = density

# UV0 für alle eigenen Objekte: Würfelprojektion in Weltkoordinaten, Kachelgröße aus dem Material
bpy.context.view_layer.update()
for ob in list(scene.objects):
    if ob.type != "MESH" or ob.data.uv_layers:
        continue
    me = ob.data
    if ob.name == "Levoit":
        cylinder_uv(ob, 150, 220)
        continue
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

# ---------------------------------------------------------- Licht und Kamera

sun_data = bpy.data.lights.new("Sonne", "SUN")
sun_data.energy = 6.0
sun_data.angle = math.radians(1.0)
sun_data.color = (1.0, 0.93, 0.82)
sun = bpy.data.objects.new("Sonne", sun_data)
col.objects.link(sun)
sun.rotation_euler = (-SUN_DIR).to_track_quat("Z", "Y").to_euler()

world = bpy.data.worlds.new("Himmel")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.55, 0.70, 1.0, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.5
scene.world = world

hue_light = bpy.data.lights.new("Hue_Licht", "POINT")
hue_light.energy = 12.0
hue_light.shadow_soft_size = 0.04
hue_light.color = (1.0, 0.82, 0.6)
hue = bpy.data.objects.new("Hue_Licht", hue_light)
col.objects.link(hue)
hue.location = (-2.5, -0.55, 1.49)

cam_data = bpy.data.cameras.new("Totale")
cam_data.sensor_fit = "VERTICAL"
cam_data.angle_y = math.radians(50)
cam = bpy.data.objects.new("Totale", cam_data)
col.objects.link(cam)
cam.location = (0.2, -4.95, 1.42)
cam.rotation_euler = (Vector((0.2, 0, 1.12)) - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam

bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "szene1.blend"))

if "--preview" in sys.argv:
    out = sys.argv[sys.argv.index("--preview") + 1]
    if "--blick" in sys.argv:
        von, nach = ([float(x) for x in p.split(",")] for p in sys.argv[sys.argv.index("--blick") + 1].split(";"))
        cam.location = (von[0], -von[2], von[1])
        cam.rotation_euler = (Vector((nach[0], -nach[2], nach[1])) - cam.location).to_track_quat("-Z", "Y").to_euler()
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
    scene.view_settings.exposure = 2.2 if "--blick" in sys.argv else 0.0
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
