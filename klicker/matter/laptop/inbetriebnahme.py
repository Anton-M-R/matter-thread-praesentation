# /// script
# dependencies = ["pyserial", "websockets"]
# ///
"""Nimmt die Fernbedienung in Betrieb. Border Router und Matter-Controller müssen laufen (start.command).

1. Holt die Thread-Zugangsdaten vom Border Router.
2. Schreibt sie über USB in die Fernbedienung. Sie tritt damit dem Thread-Netz bei.
3. Lässt den Matter-Controller die Fernbedienung über das Netz in Betrieb nehmen.

Aufruf: uv run inbetriebnahme.py /dev/cu.usbmodemXXXX
"""
import asyncio
import json
import subprocess
import sys
import time
from pathlib import Path

import serial
import websockets

# Test-Zugangscode aus der esp-matter-Firmware (Passcode 20202021, Discriminator 3840)
SETUP_CODE = "34970112332"
HIER = Path(__file__).parent

# Felder aus "ot-ctl dataset active" und der passende OT-CLI-Befehl. Den Rest holt sich der Schalter vom Leader.
OT_FELDER = {
    "Active Timestamp": "activetimestamp",
    "Channel": "channel",
    "Ext PAN ID": "extpanid",
    "Mesh Local Prefix": "meshlocalprefix",
    "Network Key": "networkkey",
    "Network Name": "networkname",
    "PAN ID": "panid",
}


def ot_ctl(*args):
    cmd = ["docker", "compose", "exec", "-T", "otbr", "ot-ctl", *args]
    out = subprocess.run(cmd, cwd=HIER, check=True, capture_output=True, text=True).stdout
    return [line.strip() for line in out.splitlines() if line.strip() and line.strip() != "Done"]


def lies_bis(ser, *marken, frist=10.0):
    text = ""
    ende = time.time() + frist
    while time.time() < ende and not any(m in text for m in marken):
        text += ser.read(256).decode(errors="replace")
    return text


def konsole(ser, befehl):
    ser.reset_input_buffer()
    # Der USB-Eingang des C6 puffert nur 64 Byte. Bei schnellem Tippen gehen Zeichen verloren.
    for i in range(0, len(befehl), 16):
        ser.write(befehl[i:i + 16].encode())
        time.sleep(0.02)
    ser.write(b"\n")
    return lies_bis(ser, "Done", "Error")


def thread_beitreten(port, felder):
    ser = serial.Serial(port, timeout=0.2)  # Das Öffnen startet den C6 neu.
    lies_bis(ser, "Returned from app_main")
    befehle = ["thread stop", "ifconfig down", "dataset clear"]
    befehle += ["dataset %s %s" % (OT_FELDER[name], wert.split("/")[0])  # Präfix ohne "/64"
                for name, wert in felder.items() if name in OT_FELDER]
    befehle += ["dataset commit active", "ifconfig up", "thread start"]
    for befehl in befehle:
        antwort = konsole(ser, "matter esp ot_cli " + befehl)
        if "Done" not in antwort:
            sys.exit("Fehler bei '%s': %s" % (befehl, antwort))
    for _ in range(30):
        time.sleep(1)
        zeilen = konsole(ser, "matter esp ot_cli state").split()
        rolle = next((z for z in zeilen if z in ("child", "router", "leader")), None)
        if rolle:
            print("Fernbedienung im Thread-Netz als", rolle)
            return ser
    sys.exit("Die Fernbedienung ist dem Thread-Netz nicht beigetreten.")


async def in_betrieb_nehmen():
    async with websockets.connect("ws://127.0.0.1:5580/ws", max_size=None) as ws:
        await ws.recv()  # Server-Info
        await ws.send(json.dumps({
            "message_id": "1",
            "command": "commission_with_code",
            "args": {"code": SETUP_CODE, "network_only": True},
        }))
        while True:
            antwort = json.loads(await ws.recv())
            if antwort.get("message_id") == "1":
                break
    if "error_code" in antwort:
        sys.exit("Inbetriebnahme fehlgeschlagen: %s" % antwort)
    print("In Betrieb genommen, Node-ID", antwort["result"]["node_id"])


def main():
    felder = dict(zeile.split(": ", 1) for zeile in ot_ctl("dataset", "active"))
    ser = thread_beitreten(sys.argv[1], felder)
    asyncio.run(in_betrieb_nehmen())
    ser.close()  # erst jetzt: Das Schließen kann den C6 neu starten


if __name__ == "__main__":
    main()
