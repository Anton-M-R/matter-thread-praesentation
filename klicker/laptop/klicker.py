# /// script
# dependencies = ["pyserial", "websockets"]
# ///
"""Leitet die Tastendrücke der Fernbedienung an das Deck weiter.

Das Funkmodul schreibt bei jedem Tastendruck die Zeile KLICK auf USB. Das Skript schickt dann
"weiter" an jedes Deck, das mit ws://127.0.0.1:5580 verbunden ist (js/klicker.js).
Es liest jeden ESP am Mac, auch nach einem Wechsel der USB-Buchse. Nur das Funkmodul schreibt KLICK.

Aufruf: uv run klicker.py (start.command im Hauptordner macht das mit)
"""
import asyncio
import glob
import threading
import time

import serial
from websockets.asyncio.server import broadcast, serve

decks = set()
offene_ports = set()


def port_lesen(port, loop):
    try:
        with serial.Serial(port) as esp:
            print("ESP gefunden:", port, flush=True)
            for zeile in esp:
                text = zeile.decode(errors="replace").rstrip()
                print(text, flush=True)
                if text == "KLICK":
                    loop.call_soon_threadsafe(broadcast, decks, "weiter")
    except serial.SerialException:
        print("ESP getrennt:", port, flush=True)
    finally:
        offene_ports.discard(port)


def ports_suchen(loop):
    while True:
        for port in set(glob.glob("/dev/cu.usbmodem*")) - offene_ports:
            offene_ports.add(port)
            threading.Thread(target=port_lesen, args=(port, loop), daemon=True).start()
        time.sleep(1)


async def deck(verbindung):
    decks.add(verbindung)
    print("Deck verbunden", flush=True)
    try:
        await verbindung.wait_closed()
    finally:
        decks.discard(verbindung)


async def main():
    threading.Thread(target=ports_suchen, args=(asyncio.get_running_loop(),), daemon=True).start()
    async with serve(deck, "127.0.0.1", 5580) as server:
        await server.serve_forever()


asyncio.run(main())
