# Klicker als Matter-Gerät (alt)

Die erste Version des Klickers, ersetzt durch die einfache Thread-Version in `../`. Sie läuft nicht mehr mit dem Deck:
`js/klicker.js` reagierte damals auf das Event `InitialPress` (Cluster 59, Event 1) von `python-matter-server`.
`xiao_antenne/` liegt jetzt in `../xiao_antenne/`, das Deck in `../../`.

```
Taster an D1 -> schalter (C6) ~~Thread~~ funkmodul (C6, USB) -> socat -> Docker: otbr + matter -> WebSocket -> js/klicker.js
```

- `schalter/`: Matter Generic Switch über Thread. Schickt `InitialPress` und `ShortRelease` (Switch-Cluster 59).
- `funkmodul/`: OpenThread-RCP aus ESP-IDF, spricht über den USB-Anschluss. Der Laptop führt den Thread-Stack aus.
- `xiao_antenne/`: schaltet beim XIAO ESP32-C6 den Antennenschalter ein (GPIO3 und GPIO14 low).
- `laptop/`: Border Router (`openthread/otbr`) und Matter-Controller (`python-matter-server`) in Docker.

## Vortrag

1. Colima starten, Funkmodul anschließen.
2. `laptop/start.command` doppelklicken. Strg+C beendet alles.
3. Deck mit `../start.command` öffnen. Das Deck verbindet sich selbst mit `ws://127.0.0.1:5580/ws`.

Netz und Inbetriebnahme liegen in den Docker-Volumes `klicker_otbr-daten` und `klicker_matter-daten` und überstehen Neustarts.

## Firmware bauen und flashen

```sh
. ~/esp/env.sh   # ESP-IDF v6.0.2
cd funkmodul && idf.py -p /dev/cu.usbmodemXXXX flash
cd schalter && idf.py -p /dev/cu.usbmodemXXXX erase-flash flash
```

## Inbetriebnahme

Nur nötig nach `erase-flash` oder wenn ein Docker-Volume gelöscht wurde. `start.command` muss laufen, der Schalter hängt per USB am Laptop.

```sh
cd laptop && uv run inbetriebnahme.py /dev/cu.usbmodemXXXX
```

Das Skript überträgt die Thread-Zugangsdaten über die USB-Konsole, weil der Controller in Docker kein Bluetooth hat.
