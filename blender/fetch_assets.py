"""Lädt die CC0-Assets von Poly Haven nach blender/polyhaven/. Aufruf: python3 blender/fetch_assets.py"""
import json
import pathlib
import subprocess

ROOT = pathlib.Path(__file__).parent / "polyhaven"
API = "https://api.polyhaven.com/files/"

MODELS = {  # Name: Texturauflösung
    "steel_frame_shelves_03": "1k",
    "side_table_01": "1k",
    "mid_century_lounge_chair": "1k",
    "potted_plant_01": "1k",
    "potted_plant_02": "1k",
    "potted_plant_04": "1k",
    "jacaranda_tree": "1k",
    "book_encyclopedia_set_01": "1k",
    "hanging_picture_frame_02": "1k",
    "wall_clock": "1k",
    # Kleinkram für Regal, Schreibtisch und Wand: gibt den Nahaufnahmen Detail
    "Camera_01": "1k",
    "gaming_console": "1k",
    "gamepad": "1k",
    "wicker_basket_02": "1k",
    "standing_picture_frame_01": "1k",
    "rubber_duck_toy": "1k",
    "desk_lamp_arm_01": "1k",
    "binder_notebook": "1k",
    "postcard_set_01": "1k",
    "throw_pillows_01": "1k",
    "concrete_cat_statue": "1k",
    "hanging_picture_frame_03": "1k",
    # Wohnung um das Zimmer (wohnung_build.py): Wohnzimmer, Küche, Flur und Garten
    "sofa_03": "1k",
    "modern_coffee_table_01": "1k",
    "modern_arm_chair_01": "1k",
    "wooden_display_shelves_01": "1k",
    "ClassicConsole_01": "1k",
    "ceramic_vase_03": "1k",
    "calathea_orbifolia_01": "1k",
    "pachira_aquatica_01": "1k",
    "Ukulele_01": "1k",
    "Ottoman_01": "1k",
    "round_wooden_table_01": "1k",
    "dining_chair_02": "1k",
    "vintage_electric_kettle": "1k",
    "wooden_cutting_board": "1k",
    "lemon": "1k",
    "croissant": "1k",
    "tea_set_01": "1k",
    "wooden_bowl_01": "1k",
    "pot_enamel_01": "1k",
    "drawer_cabinet": "1k",
    "rubber_boots": "1k",
    "fern_02": "1k",
    "shrub_02": "1k",
    "shrub_04": "1k",
}
TEXTURES = {
    "laminate_floor_02": "2k",
    "painted_plaster_wall": "1k",
    "oak_veneer_01": "1k",
    "rough_linen": "1k",
    "cotton_jersey": "1k",
    "wool_boucle": "1k",
    "leafy_grass": "1k",
    "herringbone_parquet": "1k",
    "floor_tiles_06": "1k",
    "concrete_pavers": "1k",
}
SKIES = ["kloofendal_48d_partly_cloudy_puresky", "kloofendal_overcast_puresky"]


def get(url, dest):
    if dest.exists():
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["curl", "-sfL", url, "-o", str(dest)], check=True)
    print(dest.relative_to(ROOT))


def files(name):
    return json.loads(subprocess.run(["curl", "-sfL", API + name], check=True, capture_output=True).stdout)


for name, res in MODELS.items():
    g = files(name)["gltf"][res]["gltf"]
    get(g["url"], ROOT / name / f"{name}.gltf")
    for rel, inc in g["include"].items():
        get(inc["url"], ROOT / name / rel)

for name, res in TEXTURES.items():
    f = files(name)
    for key, out in (("Diffuse", "diff"), ("nor_gl", "nor"), ("arm", "arm")):
        get(f[key][res]["jpg"]["url"], ROOT / name / f"{out}.jpg")

for name in SKIES:
    get(files(name)["tonemapped"]["url"], ROOT / "sky" / f"{name}.jpg")
