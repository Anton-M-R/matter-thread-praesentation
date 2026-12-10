"""Baut die Wohnung um das Zimmer aus Szene 1 und speichert sie als wohnung.blend.

Aufruf: Blender -b -P blender/wohnung_build.py [-- --preview bild.png [--blick "x,y,z;x,y,z"]]

Die Wohnung ist für die Draufsicht gebaut: keine Decke, die Wände zur Kamera hin sind auf 1 m geschnitten.
Das Zimmer selbst kommt aus szene1_build.py und fehlt hier. An seiner Stelle steht beim Backen ein dunkler Block.

Alle Maße unten stehen in den Koordinaten von three.js: x nach rechts, t nach vorn (zur Kamera), h nach oben.
Das Zimmer liegt bei x = -2,9 bis 2,9 und t = 0 bis 5,2. Davor liegt der Flur, rechts das Wohnzimmer, vorn rechts die Küche.
"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from bau import *  # noqa: E402,F403

CUT = 1.0                       # Höhe der geschnittenen Wände
X0, X1 = -W / 2, W / 2          # Zimmer
XW = 3.1                        # Wohnzimmer beginnt
XE = 8.5                        # Innenseite der Ostwand
TA0, TA1 = D, D + 0.3           # Wand A zwischen Zimmer oder Wohnzimmer und Flur oder Küche
TS = 8.0                        # Innenseite der Südwand
XK0, XK1 = 4.6, 4.75            # Wand zwischen Flur und Küche
T = 0.3                         # Außenwand
EPS = 0.005                     # Abstand zu den Wandflächen des Zimmers: sonst liegen zwei Flächen deckungsgleich
DOORS_A = ((-0.25, 0.65), (3.6, 4.5), (6.4, 7.5))  # Zimmer, Wohnzimmer, Durchgang Küche
DOOR_S = (-1.6, -0.7)           # Wohnungstür in der Südwand
DOOR_K = (6.3, 7.2)             # Tür zwischen Flur und Küche
NWIN = (4.4, 6.4, 0.95, 2.25)   # Fenster Wohnzimmer: x0, x1, h0, h1
EWIN = (6.1, 7.1, 1.15, 2.15)   # Fenster Küche: t0, t1, h0, h1

M.update(
    cut=material("Schnitt", (0.05, 0.052, 0.058), 0.9),
    parquet=material("Parkett", tex="herringbone_parquet", uv=1.6),
    tiles=material("Fliesen", tex="floor_tiles_06", uv=1.2),
    pavers=material("Aussen_Pflaster", tex="concrete_pavers", uv=1.5),
    lawn=material("Aussen_Rasen", tex="leafy_grass", uv=3.5),
    facade=material("Aussen_Putz", (0.80, 0.78, 0.73), 0.95, tex="painted_plaster_wall", diff=False, normal=0.8, uv=1.6),
    front=material("Kueche_Front", (0.83, 0.85, 0.84), 0.35),
    worktop=material("Arbeitsplatte", tex="oak_veneer_01", uv=1.2),
    hob=material("Kochfeld", (0.012, 0.012, 0.014), 0.08),
    runner=material("Laeufer", (0.36, 0.42, 0.46), 1.0, tex="wool_boucle", diff=False, normal=1.5, uv=0.5),
    rug2=material("Teppich_Wohn", (0.62, 0.50, 0.38), 1.0, tex="wool_boucle", diff=False, normal=1.5, uv=0.5),
    mat=material("Fussmatte", (0.30, 0.22, 0.14), 1.0, tex="wool_boucle", diff=False, normal=2.0, uv=0.25),
    led_thread=material("LED_Thread", (0, 0, 0), 0.3, emission=(0.25, 1.0, 0.3), strength=6.0),
    lamp=material("Wohn_Birne", (1, 1, 1), 0.4, emission=(1.0, 0.85, 0.65), strength=0.0),
    laptop=material("Laptop_Bild", (0.02, 0.02, 0.02), 0.2, emission=(0.55, 0.7, 1.0), strength=1.2),
)

BLOCK = bpy.data.collections.new("Blocker")  # nur zum Backen: Decke, die Wände über dem Schnitt, das Zimmer
col.children.link(BLOCK)
SKY = bpy.data.collections.new("Aussen")     # liegt unter freiem Himmel: ohne Lightmap
col.children.link(SKY)


def move(ob, collection):
    for c in ob.users_collection:
        c.objects.unlink(ob)
    collection.objects.link(ob)
    return ob


def bx(name, x0, x1, t0, t1, h0, h1, mat, bevel=0.0):
    """Quader in den Koordinaten von three.js."""
    return box(name, (x0, -t1, h0), (x1, -t0, h1), mat, bevel)


def P(x, t, h=0.0):
    return (x, -t, h)


def blocker(x0, x1, t0, t1, h0, h1):
    return move(bx("Blocker", x0, x1, t0, t1, h0, h1, M["ceiling"]), BLOCK)


def loose(ob):
    ob["nolm"] = 1
    return ob


def cap(x0, x1, t0, t1, h):
    """Schnittfläche auf einer Wand: dunkel, wie in einem Architekturmodell."""
    return loose(bx("Schnitt", x0, x1, t0, t1, h, h + 0.004, M["cut"]))


def segments(lo, hi, holes):
    """Teilt die Strecke lo..hi an den Lücken."""
    out, a = [], lo
    for h0, h1 in sorted(holes):
        if h0 > a:
            out.append((a, h0))
        a = h1
    if a < hi:
        out.append((a, hi))
    return out


# ---------------------------------------------------------------------- Rohbau

def shell():
    walls = []

    def wall(x0, x1, t0, t1, h0=0.0, h1=H):
        walls.append(bx("w", x0, x1, t0, t1, h0, h1, M["wall"]))

    # Nordwand des Wohnzimmers mit Fenster
    x0, x1, h0, h1 = NWIN
    wall(XW, x0, -T, 0)
    wall(x1, XE + T, -T, 0)
    wall(x0, x1, -T, 0, 0, h0)
    wall(x0, x1, -T, 0, h1, H)
    # Ostwand mit dem Küchenfenster
    t0, t1, h0, h1 = EWIN
    wall(XE, XE + T, 0, t0)
    wall(XE, XE + T, t1, TS + T)
    wall(XE, XE + T, t0, t1, 0, h0)
    wall(XE, XE + T, t0, t1, h1, H)
    # Wand zwischen Zimmer und Wohnzimmer, Westwand des Flurs
    wall(X1 + EPS, XW, 0, TA1)
    wall(X0 - T, X0, TA0, TS + T)
    # Wand zwischen Flur und Küche mit Türöffnung
    for t0, t1 in segments(TA1, TS, [DOOR_K]):
        wall(XK0, XK1, t0, t1)
    wall(XK0, XK1, *DOOR_K, 2.05, H)
    # Geschnittene Wände: Wand A und die Südwand
    for x0, x1 in segments(X0, XE, DOORS_A + ((X1 + EPS, XW),)):
        wall(x0, x1, TA0 + EPS, TA1, 0, CUT)
        cap(x0, x1, TA0 + EPS, TA1, CUT)
        blocker(x0, x1, TA0 + EPS, TA1, CUT + 0.01, H)
    for x0, x1 in segments(X0, XE, [DOOR_S]):
        wall(x0, x1, TS, TS + T, 0, CUT)
        cap(x0, x1, TS, TS + T, CUT)
    blocker(X0, XE, TS, TS + T, CUT + 0.01, H)
    for x0, x1 in DOORS_A:
        blocker(x0, x1, TA0, TA1, 2.05, H)
    waende = join(walls, "Wohnung_Waende")
    # Außenflächen und Unterseiten fallen weg: Sie lägen beim Backen unter freiem Himmel und wären viel heller als alles innen
    bm = bmesh.new()
    bm.from_mesh(waende.data)
    outside = [f for f in bm.faces if abs(f.calc_center_median().x - (X0 - T)) < 1e-4 or abs(f.calc_center_median().x - (XE + T)) < 1e-4
               or abs(f.calc_center_median().y - T) < 1e-4 or abs(f.calc_center_median().y + TS + T) < 1e-4
               or (abs(f.calc_center_median().z) < 1e-4 and f.normal.z < -0.5)]
    bmesh.ops.delete(bm, geom=outside, context="FACES")
    bm.to_mesh(waende.data)
    bm.free()

    # Schnittflächen der hohen Wände, auch rund um das Zimmer
    for c in ((X0 - T, XE + T, -T, 0), (X0 - T, X0, 0, TA0), (X0 - T, X0, TA0, TS + T), (X1, XW, 0, TA0 + EPS),
              (XE, XE + T, 0, TS + T), (XK0, XK1, TA1, TS)):
        cap(*c, H)

    # Böden. Sie reichen unter die Wände, in den Türen sieht man sie.
    join([bx("b", X0, XW - 0.1, TA0, TS, -0.05, 0, M["floor"]), bx("b", XW - 0.1, XK0 + 0.07, TA0 + 0.15, TS, -0.05, 0, M["floor"])], "Flur_Boden")
    bx("Wohn_Boden", XW - 0.1, XE, 0, TA0 + 0.15, -0.05, 0, M["parquet"])
    bx("Kueche_Boden", XK0 + 0.07, XE, TA0 + 0.15, TS, -0.05, 0, M["tiles"])
    for x0, x1 in DOORS_A[:2]:  # Schwellen
        bx("Schwelle", x0, x1, TA0 + 0.1, TA0 + 0.2, 0, 0.006, M["alu"], 0.002)
    bx("Schwelle", XK0, XK1, *DOOR_K, 0, 0.006, M["alu"], 0.002)

    # Sockelleisten an den hohen Wänden
    t, hgt = 0.014, 0.07
    boards = [
        bx("s", XW, NWIN[0], 0, t, 0, hgt, M["paint"]), bx("s", NWIN[1], XE, 0, t, 0, hgt, M["paint"]), bx("s", NWIN[0], NWIN[1], 0, t, 0, hgt, M["paint"]),
        bx("s", XW, XW + t, 0, TA0, 0, hgt, M["paint"]), bx("s", XE - t, XE, 0, TA0, 0, hgt, M["paint"]),
        bx("s", X0, X0 + t, TA1, TS, 0, hgt, M["paint"]),
        bx("s", XK0 - t, XK0, TA1, DOOR_K[0], 0, hgt, M["paint"]), bx("s", XK0 - t, XK0, DOOR_K[1], TS, 0, hgt, M["paint"]),
        bx("s", XK1, XK1 + t, TA1, DOOR_K[0], 0, hgt, M["paint"]), bx("s", XK1, XK1 + t, DOOR_K[1], TS, 0, hgt, M["paint"]),
    ]
    join(boards, "Wohnung_Sockelleisten")

    # Zum Backen: Decke über allem und ein dunkler Block an der Stelle des Zimmers
    blocker(X0 - T - 0.3, XE + T + 0.3, -T - 0.3, TS + T + 0.3, H + 0.002, H + 0.3)
    blocker(X0, X1, 0, TA0, 0, H)
    blocker(X0 - T, X0, -T, TA0, -0.4, H)
    blocker(X0, XW, -T, 0, -0.4, H)
    blocker(X0 - T, XE + T, -T, TS + T, -0.4, -0.051)


def doors():
    """Zargen in den Türöffnungen und die Türblätter. In den geschnittenen Wänden sind auch sie geschnitten."""
    frames = []
    for x0, x1 in DOORS_A[:2]:
        for x in (x0, x1 - 0.035):
            frames.append(bx("z", x, x + 0.035, TA0 - 0.015, TA1 + 0.015, 0, CUT + 0.004, M["paint"], 0.003))
    # Die Zarge der Wohnungstür steht halb im Freien: ohne Lightmap, sonst wäre sie viel heller als alles innen
    loose(join([bx("z", x, x + 0.04, TS - 0.015, TS + T + 0.015, 0, CUT + 0.004, M["paint"], 0.003) for x in (DOOR_S[0], DOOR_S[1] - 0.04)], "Wohnungstuer_Zarge"))
    for t in (DOOR_K[0], DOOR_K[1] - 0.035):
        frames.append(bx("z", XK0 - 0.015, XK1 + 0.015, t, t + 0.035, 0, 2.05, M["paint"], 0.003))
    frames.append(bx("z", XK0 - 0.015, XK1 + 0.015, DOOR_K[0], DOOR_K[1], 2.015, 2.05, M["paint"], 0.003))
    join(frames, "Wohnung_Zargen")

    def leaf(name, hinge, width, angle, mat):
        """Türblatt, geschnitten wie die Wand. hinge: Punkt am Band, angle: Öffnung in Grad."""
        ob = loose(box(name, (0, -0.02, 0.012), (width, 0.02, CUT), mat, 0.003))
        ob.matrix_world = Matrix.Translation(P(*hinge)) @ Matrix.Rotation(math.radians(angle), 4, "Z")
        return ob

    leaf("Tuer_Zimmer", (-0.21, TA0 - 0.02), 0.82, 78, M["oak"])   # steht offen, ins Zimmer hinein
    leaf("Tuer_Wohnzimmer", (3.64, TA0 - 0.02), 0.82, 62, M["paint"])
    leaf("Wohnungstuer", (DOOR_S[0] + 0.04, TS + 0.06), 0.82, 0, M["oak"])
    loose(bx("Wohnungstuer_Griff", DOOR_S[1] - 0.2, DOOR_S[1] - 0.08, TS + 0.0, TS + 0.035, 0.955, 0.975, M["chrome"], 0.004))


# -------------------------------------------------------------------- Geräte

def socket(name, at, rot, plugged=True):
    """Wandsteckdose mit Zwischenstecker. at: Punkt auf der Wand (three.js), rot: Drehung in Grad, 0 = Wand im Norden."""
    parts = [box("s", (-0.04, -0.011, -0.04), (0.04, 0, 0.04), M["white"], 0.004),
             cyl("s", (0, -0.011, 0), (0, -0.0125, 0), 0.021, M["socket"], segs=32)]
    world = Matrix.Translation(P(*at)) @ Matrix.Rotation(math.radians(rot), 4, "Z")
    join(parts, name + "_Dose").matrix_world = world
    if plugged:
        box(name, (-0.026, -0.058, -0.03), (0.026, -0.011, 0.03), M["white"], 0.009).matrix_world = world
        led = loose(box(name + "_LED", (-0.004, -0.0588, 0.015), (0.004, -0.0578, 0.02), M["led_thread"]))
        led.matrix_world = world
    a = anchor("A_" + name, (0, -0.05, 0))
    a.matrix_world = world @ Matrix.Translation((0, -0.05, 0))


def sensor(name, at, rot, size=(0.024, 0.07)):
    """Kleiner Sensor mit Batterie an der Wand."""
    world = Matrix.Translation(P(*at)) @ Matrix.Rotation(math.radians(rot), 4, "Z")
    loose(box(name, (-size[0] / 2, -0.018, -size[1] / 2), (size[0] / 2, 0, size[1] / 2), M["white"], 0.005)).matrix_world = world
    anchor("A_" + name, (0, 0, 0)).matrix_world = world @ Matrix.Translation((0, -0.02, 0))


# ----------------------------------------------------------------------- Räume

def ph(name, x, t, h=0.0, rot=0.0, scale=1.0, lightmap=True, only=None):
    return polyhaven(name, P(x, t, h), math.radians(rot), scale, lightmap, only)


def pr(name, x, t, h, rot, size, only=None, tilt=None):
    return prop(name, P(x, t, h), math.radians(rot), size, tilt, only)


def flur():
    bx("Flur_Laeufer", -1.9, 3.3, 6.35, 7.25, 0, 0.012, M["runner"], 0.004)
    loose(bx("Fussmatte", DOOR_S[0] + 0.05, DOOR_S[1] - 0.05, 7.4, 7.9, 0, 0.014, M["mat"], 0.004))
    ph("ClassicConsole_01", 2.0, TA1 + 0.3, 0, 0)
    top = 0.95
    # Tischlampe auf der Konsole: Sie hängt an der Steckdose daneben
    lx, lt = 1.5, TA1 + 0.28
    join([lathe("l", [(0, 0), (0.07, 0), (0.075, 0.01), (0.05, 0.03), (0.035, 0.12), (0.045, 0.2), (0.012, 0.25), (0.012, 0.3), (0, 0.3)],
                M["ceramic"], P(lx, lt, top))], "Flur_Lampe")
    loose(lathe("Flur_Schirm", [(0.14, 0.27), (0.1, 0.46), (0.097, 0.46), (0.137, 0.27), (0.14, 0.27)], M["shade"], P(lx, lt, top), segs=48))
    anchor("A_Flurlampe", P(lx, lt, top + 0.36))
    loose(cable("Flur_Lampe_Kabel", [P(lx - 0.05, lt - 0.05, top + 0.01), P(lx - 0.2, lt - 0.2, top + 0.005), P(1.2, TA1 + 0.05, top - 0.1), P(1.05, TA1 + 0.04, 0.45), P(1.0, TA1 + 0.04, 0.33)], 0.0025, M["white"]))
    socket("Flur_Stecker", (1.0, TA1, 0.3), 0)
    # Drucker auf der Konsole
    dx, dt = 2.42, TA1 + 0.3
    join([
        bx("d", dx - 0.2, dx + 0.2, dt - 0.16, dt + 0.16, top, top + 0.15, M["white"], 0.012),
        bx("d", dx - 0.17, dx + 0.17, dt - 0.13, dt - 0.02, top + 0.15, top + 0.156, M["dark"], 0.002),
        bx("d", dx - 0.15, dx + 0.15, dt + 0.1, dt + 0.165, top + 0.03, top + 0.07, M["dark"], 0.002),
    ], "Drucker")
    loose(bx("Drucker_Papier", dx - 0.105, dx + 0.105, dt + 0.12, dt + 0.3, top + 0.045, top + 0.047, M["paint"]))
    anchor("A_Drucker", P(dx, dt, top + 0.16))
    pr("ceramic_vase_03", 2.05, TA1 + 0.22, top, 0, 0.3)
    # Zentrale für den Stern auf der Folie "Stern und Mesh im Vergleich"
    loose(lathe("Zentrale", [(0, 0), (0.06, 0), (0.065, 0.008), (0.065, 0.026), (0.058, 0.034), (0, 0.036)], M["white"], P(1.82, TA1 + 0.4, top), segs=48))
    anchor("A_Zentrale", P(1.82, TA1 + 0.4, top + 0.04))
    ph("drawer_cabinet", -1.9, TA1 + 0.27, 0, 0, 1.0)
    pr("rubber_boots", -2.45, 7.55, 0, 70, 0.34, only=0)
    ph("potted_plant_02", 4.15, 7.55, 0, 40, 1.0, lightmap=False)
    # Funkschalter an der Westwand und Türkontakt an der Wohnungstür
    sensor("Schalter", (X0, 6.5, 1.05), 90, (0.08, 0.08))
    sensor("Tuerkontakt", (DOOR_S[1] + 0.06, TS, 0.88), 180)


def kueche():
    cx0, ct1 = 7.9, 7.36  # Zeile an der Ostwand, dahinter der Kühlschrank
    parts = [bx("k", cx0 + 0.05, XE, TA1, ct1, 0, 0.1, M["dark"]), bx("k", cx0, XE, TA1, ct1, 0.1, 0.86, M["front"], 0.003)]
    n = 3
    for i in range(1, n):  # Fugen zwischen den Türen
        t = TA1 + (ct1 - TA1) * i / n
        parts.append(bx("k", cx0 - 0.001, cx0 + 0.004, t - 0.002, t + 0.002, 0.1, 0.86, M["dark"]))
    for i in range(n):  # Griffe
        t = TA1 + (ct1 - TA1) * (i + 0.5) / n
        parts.append(bx("k", cx0 - 0.03, cx0 - 0.018, t - 0.09, t + 0.09, 0.78, 0.792, M["alu"], 0.004))
    join(parts, "Kueche_Schraenke")
    top = 0.9
    bx("Kueche_Platte", cx0 - 0.02, XE, TA1, ct1, 0.86, top, M["worktop"], 0.004)
    # Spüle mit Hahn
    st = 6.05
    join([
        bx("sp", cx0 + 0.07, XE - 0.1, st - 0.24, st + 0.24, top, top + 0.004, M["chrome"], 0.002),
        bx("sp", cx0 + 0.1, XE - 0.13, st - 0.21, st + 0.21, top + 0.004, top + 0.005, M["steel"]),
        cyl("sp", P(XE - 0.07, st, top), P(XE - 0.07, st, top + 0.22), 0.012, M["chrome"], segs=16),
        cyl("sp", P(XE - 0.07, st, top + 0.21), P(XE - 0.24, st, top + 0.19), 0.01, M["chrome"], segs=16),
    ], "Spuele")
    # Kochfeld
    kt = 6.95
    rings = [bx("kf", cx0 + 0.04, XE - 0.06, kt - 0.28, kt + 0.28, top, top + 0.006, M["hob"], 0.002)]
    for dx in (0.17, 0.4):
        for dt in (-0.14, 0.14):
            rings.append(lathe("kf", [(0.07, 0.0065), (0.085, 0.0065)], M["dark"], P(cx0 + dx, kt + dt, top), segs=40))
    join(rings, "Kochfeld")
    pr("pot_enamel_01", cx0 + 0.4, kt - 0.14, top + 0.006, 30, 0.24)
    pr("vintage_electric_kettle", cx0 + 0.36, 5.68, top, -60, 0.26)
    pr("wooden_cutting_board", cx0 + 0.27, 6.5, top, 80, 0.4)
    pr("croissant", cx0 + 0.25, 6.46, top + 0.035, 20, 0.16)
    pr("lemon", cx0 + 0.32, 6.6, top + 0.035, 0, 0.07)
    socket("Kueche_Stecker", (XE, 5.72, 1.12), -90)
    loose(cable("Kocher_Kabel", [P(cx0 + 0.42, 5.7, top + 0.02), P(XE - 0.1, 5.76, top + 0.005), P(XE - 0.04, 5.73, top + 0.1), P(XE - 0.03, 5.72, 1.09)], 0.003, M["black"]))
    # Kühlschrank
    join([
        bx("ks", cx0 - 0.02, XE - 0.01, ct1 + 0.02, TS - 0.02, 0.02, 1.86, M["white"], 0.012),
        bx("ks", cx0 - 0.024, cx0 - 0.018, ct1 + 0.02, TS - 0.02, 1.2, 1.206, M["dark"]),
        bx("ks", cx0 - 0.05, cx0 - 0.035, ct1 + 0.07, ct1 + 0.09, 0.75, 1.15, M["alu"], 0.005),
        bx("ks", cx0 - 0.05, cx0 - 0.035, ct1 + 0.07, ct1 + 0.09, 1.27, 1.6, M["alu"], 0.005),
    ], "Kuehlschrank")
    window("Fenster_Kueche", EWIN[1] - EWIN[0], EWIN[3] - EWIN[2],
           Matrix.Translation(P(XE, EWIN[0], EWIN[2])) @ Matrix.Rotation(-math.pi / 2, 4, "Z"))
    sensor("Kuechenkontakt", (XE + 0.08, EWIN[0] + 0.03, EWIN[2] + 0.8), -90)
    # Esstisch mit zwei Stühlen, darauf Laptop und Tee
    tx, tt, s = 5.95, 6.8, 0.75
    ph("round_wooden_table_01", tx, tt, 0, 15, s)
    th = 1.0 * s
    ph("dining_chair_02", tx - 0.72, tt + 0.1, 0, -95, 1.0)
    ph("dining_chair_02", tx + 0.35, tt + 0.7, 0, 160, 1.0)
    pr("tea_set_01", tx + 0.18, tt - 0.2, th, 25, 0.42)
    pr("wooden_bowl_01", tx + 0.22, tt + 0.22, th, 0, 0.24)
    for dx, dt in ((0.2, 0.2), (0.25, 0.24), (0.2, 0.27)):
        pr("lemon", tx + dx, tt + dt, th + 0.05, dx * 400, 0.065)
    # Laptop: der Controller auf der Folie "Wie finden sich Geräte?"
    lap = [box("l", (-0.16, -0.11, 0), (0.16, 0.11, 0.014), M["alu"], 0.004), box("l", (-0.13, -0.07, 0.014), (0.13, 0.08, 0.0155), M["dark"])]
    lid = box("l", (-0.16, 0.105, 0.0), (0.16, 0.115, 0.215), M["alu"], 0.004)
    lid.data.transform(Matrix.Translation((0, 0.11, 0)) @ Matrix.Rotation(math.radians(-18), 4, "X") @ Matrix.Translation((0, -0.11, 0)))
    laptop = join(lap + [lid], "Laptop")
    world = Matrix.Translation(P(tx - 0.2, tt + 0.02, th)) @ Matrix.Rotation(math.radians(-100), 4, "Z")
    laptop.matrix_world = world
    screen = loose(box("Laptop_Bild", (-0.148, 0.103, 0.012), (0.148, 0.1045, 0.2), M["laptop"]))
    screen.data.transform(Matrix.Translation((0, 0.11, 0)) @ Matrix.Rotation(math.radians(-18), 4, "X") @ Matrix.Translation((0, -0.11, 0)))
    screen.matrix_world = world
    anchor("A_Laptop", P(tx - 0.2, tt + 0.02, th + 0.12))
    ph("potted_plant_04", 4.95, 5.72, 0, 0, 1.6, lightmap=False)


def wohnzimmer():
    window("Fenster_Wohnzimmer", NWIN[1] - NWIN[0], NWIN[3] - NWIN[2], Matrix.Translation(P(NWIN[0], 0, NWIN[2])))
    # Heizkörper unter dem Fenster
    x0, x1 = NWIN[0] + 0.2, NWIN[1] - 0.2
    parts = [bx("r", x0, x1, 0.04, 0.105, 0.16, 0.74, M["paint"], 0.006)]
    n = int((x1 - x0) / 0.036)
    for i in range(n):
        x = x0 + 0.012 + i * (x1 - x0 - 0.024) / n
        parts.append(bx("r", x, x + 0.02, 0.103, 0.112, 0.18, 0.72, M["paint"], 0.003))
    join(parts, "Wohn_Heizkoerper")
    # Fernseher auf einem Lowboard rechts vom Fenster
    bx("Lowboard", 6.85, 8.3, 0.04, 0.46, 0.08, 0.46, M["oak"], 0.004)
    bx("Lowboard_Fuss", 6.95, 8.2, 0.1, 0.4, 0, 0.08, M["steel"], 0.0)
    join([
        bx("tv", 7.0, 8.15, 0.2, 0.235, 0.52, 1.19, M["black"], 0.004),
        bx("tv", 7.45, 7.7, 0.14, 0.32, 0.46, 0.475, M["black"], 0.004),
        bx("tv", 7.55, 7.6, 0.2, 0.25, 0.47, 0.56, M["black"], 0.0),
    ], "Fernseher")
    loose(bx("Fernseher_Bild", 7.012, 8.138, 0.2352, 0.2356, 0.532, 1.178, M["display"]))
    anchor("A_TV", P(7.575, 0.26, 0.9))
    pr("Ukulele_01", 6.78, 0.1, 0, 0, 0.56, tilt=Matrix.Rotation(math.radians(-12), 4, "X"))
    # Stehlampe in der Ecke neben dem Fernseher, an der Steckdose in der Ostwand
    lx, lt = 8.22, 0.78
    join([
        lathe("l", [(0, 0), (0.15, 0), (0.15, 0.012), (0.14, 0.02), (0.02, 0.026), (0.012, 0.035), (0.012, 1.44), (0, 1.44)], M["steel"], P(lx, lt)),
        lathe("l", [(0.014, 1.40), (0.02, 1.41), (0.02, 1.45), (0.014, 1.455)], M["white"], P(lx, lt), segs=24),
    ], "Wohn_Lampe")
    loose(lathe("Wohn_Schirm", [(0.215, 1.32), (0.175, 1.62), (0.172, 1.62), (0.212, 1.32), (0.215, 1.32)], M["shade"], P(lx, lt), segs=64))
    loose(sphere("Wohn_Birne", P(lx, lt, 1.49), 0.034, M["lamp"]))
    anchor("A_Wohnlampe", P(lx, lt, 1.49))
    socket("Wohn_Stecker", (XE, 1.25, 0.3), -90)
    loose(cable("Wohn_Lampe_Kabel", [P(lx + 0.1, lt + 0.05, 0.02), P(lx + 0.18, lt + 0.3, 0.01), P(XE - 0.05, 1.2, 0.1), P(XE - 0.04, 1.25, 0.27)], 0.003, M["black"]))
    # Sofa mit Blick zum Fernseher, Teppich, Couchtisch, Sessel
    bx("Wohn_Teppich", 5.3, 8.2, 1.2, 3.3, 0, 0.012, M["rug2"], 0.004)
    ph("sofa_03", 6.95, 3.2, 0, 180)
    pr("throw_pillows_01", 6.2, 3.15, 0.45, 170, 0.5)
    ph("modern_coffee_table_01", 6.95, 1.95, 0, 90)
    pr("wooden_bowl_01", 6.95, 2.2, 0.39, 0, 0.22)
    ph("modern_arm_chair_01", 5.15, 2.2, 0, -115)
    ph("Ottoman_01", 5.3, 3.4, 0, 20, 0.8)
    ph("wooden_display_shelves_01", XW + 0.21, 1.7, 0, 0)
    ph("wooden_display_shelves_01", XW + 0.21, 2.85, 0, 0)
    ph("potted_plant_01", 3.6, 0.5, 0, 200, 1.0, lightmap=False)
    ph("book_encyclopedia_set_01", XW + 0.2, 1.75, 0.82, 90, 0.8)
    pr("standing_picture_frame_01", XW + 0.2, 2.85, 0.82, 80, 0.2)
    pr("concrete_cat_statue", XW + 0.2, 2.6, 0.43, 110, 0.18)
    sensor("Thermometer", (XW, 3.75, 1.4), 90, (0.07, 0.07))


def garten():
    """Was man von oben um das Haus sieht: Rasen und ein gepflasterter Weg zur Wohnungstür."""
    for ob in (
        bx("Aussen_Rasen", -40, 46, -34, 40, -0.45, -0.4, M["lawn"]),
        bx("Aussen_Weg", X0 - T, XE + T, TS + T, TS + T + 1.5, -0.4, -0.02, M["pavers"], 0.01),
        bx("Aussen_Weg2", DOOR_S[0] - 0.3, DOOR_S[1] + 0.3, TS + T + 1.5, 16, -0.4, -0.36, M["pavers"], 0.01),
        bx("Aussen_Wand_Sued", X0, XE, TS + T, TS + T + 0.004, -0.02, CUT, M["facade"]),
        bx("Aussen_Ecke_West", X0 - T, X0, TS + T, TS + T + 0.004, -0.02, H, M["facade"]),
        bx("Aussen_Ecke_Ost", XE, XE + T, TS + T, TS + T + 0.004, -0.02, H, M["facade"]),
        bx("Aussen_Wand_Ost", XE + T, XE + T + 0.004, -T, TS + T, -0.4, H, M["facade"]),
        bx("Aussen_Wand_West", X0 - T - 0.004, X0 - T, -T, TS + T, -0.4, H, M["facade"]),
        bx("Aussen_Matte", DOOR_S[0] + 0.02, DOOR_S[1] - 0.02, TS + T + 0.06, TS + T + 0.52, -0.02, -0.005, M["mat"], 0.004),
    ):
        loose(ob)
        move(ob, SKY)


# ------------------------------------------------------------------- Aufbau

shell()
doors()
flur()
kueche()
wohnzimmer()
garten()

for name, density in {"Wohnung_Waende": 0.6, "Flur_Boden": 0.7, "Wohn_Boden": 0.7, "Kueche_Boden": 0.8}.items():
    bpy.data.objects[name]["lmscale"] = density
uv0()

# ---------------------------------------------------------- Licht und Kamera

world = bpy.data.worlds.new("Himmel")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.8, 0.85, 0.9, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.5
scene.world = world

# Lampen: Decke im Flur, über dem Esstisch, im Wohnzimmer, dazu die Tischlampe auf der Konsole. Die Decke fehlt in three.js.
for name, x, t, h, energy in (("Flur_1", 0.3, 6.75, 2.45, 60), ("Flur_2", 3.2, 6.75, 2.45, 60), ("Kueche", 6.0, 6.8, 2.2, 90),
                              ("Wohnzimmer", 5.9, 2.7, 2.45, 70), ("Tischlampe", 1.5, TA1 + 0.28, 0.95 + 0.38, 12)):
    data = bpy.data.lights.new("Lampe_" + name, "POINT")
    data.energy = energy
    data.shadow_soft_size = 0.08
    data.color = (1.0, 0.82, 0.6)
    lamp = bpy.data.objects.new("Lampe_" + name, data)
    col.objects.link(lamp)
    lamp.location = P(x, t, h)

cam = camera("Oben", P(2.8, 10.8, 14.5), P(2.8, 3.9, 0))

bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "wohnung.blend"))

if "--preview" in sys.argv:
    for o in BLOCK.objects:  # die Vorschau zeigt die Wohnung wie three.js: ohne Decke
        o.hide_render = True
    for o in scene.objects:
        if o.name.endswith("_Glas"):
            o.hide_render = True
    preview(cam, 0.0)
