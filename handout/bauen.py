"""Baut handout.pdf aus handout.html. Aufruf: uv run --with playwright handout/bauen.py"""
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ordner = Path(__file__).parent

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    seite = browser.new_page()
    seite.goto((ordner / "handout.html").as_uri())
    seite.evaluate("document.fonts.ready")
    # Jede A4-Seite schneidet Überlauf ab. Deshalb hier prüfen, ob alles passt.
    zu_lang = seite.evaluate(
        "[...document.querySelectorAll('.seite')].map(s => s.scrollHeight - s.clientHeight)"
    )
    seite.pdf(path=str(ordner / "handout.pdf"), format="A4", print_background=True)
    browser.close()

print("Überlauf je Seite in px:", zu_lang)
sys.exit(1 if any(z > 0 for z in zu_lang) else 0)
