"""Schneidet die Bilder des Handouts aus Aufnahmen der Folien.

Aufruf: uv run --with pillow handout/bilder.py <ordner mit aufnahmen>
Die Aufnahmen (1920 x 1080) heißen <folien-id>-<klick>-<sekunden>s.jpg.
"""
import sys
from pathlib import Path

from PIL import Image

quelle = Path(sys.argv[1])
ziel = Path(__file__).parent / "bilder"
ziel.mkdir(exist_ok=True)

# Name im Handout: (Aufnahme, Ausschnitt links, oben, rechts, unten)
AUSSCHNITTE = {
    "reise": ("reise-3-4s", 250, 290, 1670, 760),
    "mesh": ("thread-mesh-2-9s", 330, 95, 1540, 855),
    "datenmodell": ("datenmodell-4-9s", 125, 270, 1795, 985),
    "fenster": ("thread-batterie-1-4s", 240, 290, 1580, 770),
    "grenze": ("thread-border-router-2-5.5s", 420, 165, 930, 855),
    "einrichtung-1": ("einrichtung-1-4s", 560, 30, 1900, 760),
    "einrichtung-2": ("einrichtung-2-4s", 330, 160, 1900, 985),
    "einrichtung-4": ("einrichtung-4-9s", 420, 190, 1900, 985),
    "einrichtung-7": ("einrichtung-7-4s", 420, 150, 1900, 950),
    "wg": ("multi-admin-4-9s", 30, 170, 1890, 1000),
    "finden": ("finden-3-9s", 30, 60, 1900, 895),
    "bruecke": ("bridges-1-5.5s", 480, 290, 1890, 920),
}

for name, (aufnahme, *kasten) in AUSSCHNITTE.items():
    bild = Image.open(quelle / f"{aufnahme}.jpg").crop(kasten)
    bild.thumbnail((1500, 1500))
    bild.save(ziel / f"{name}.jpg", quality=88)
    print(name, bild.size)
