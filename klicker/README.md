# Klicker

Fernbedienung für das Deck. Ein Tastendruck blättert eine Folie weiter.

Es gibt zwei Firmwares. Beide schreiben `KLICK` auf USB, darum ist der Laptop-Teil derselbe.

- `matter/`: Matter über Thread. Diese Version ist auf den Boards (Stand 09.12.2026), siehe `matter/README.md`.
- `schalter/` und `funkmodul/` in diesem Ordner: nur Thread, ohne Matter. Sie ist der Rückfall und unten beschrieben.

## Thread-Version

```
Taster an D1 -> schalter (C6) ~~Thread~~ funkmodul (C6, USB) -> laptop/klicker.py -> WebSocket -> js/klicker.js
```

- `funkmodul/`: baut beim Einschalten das Thread-Netz auf und ist sein Leader. Schreibt bei jedem Tastendruck `KLICK` auf USB.
- `schalter/`: sucht beim Einschalten das Netz und tritt als Kind des Funkmoduls bei. Wird nie Router. Schickt bei jedem Tastendruck ein UDP-Paket an `ff03::1`, Port 4711.
- `thread_netz/`: Thread-Start für beide Firmwares. Die festen Netzdaten stehen in `sdkconfig.defaults`, darum gibt es keine Inbetriebnahme.
- `xiao_antenne/`: schaltet beim XIAO ESP32-C6 den Antennenschalter ein.
- `laptop/klicker.py`: liest jeden ESP am Mac und schickt bei `KLICK` die Nachricht `weiter` an `ws://127.0.0.1:5580`.

## Vortrag

Der Ablauf gilt für beide Firmwares.

1. Funkmodul an den Mac stecken. Jede USB-Buchse geht.
2. `../start.command` doppelklicken. Es startet das Deck und `klicker.py`.
3. Fernbedienung einschalten. Sie findet das Netz nach wenigen Sekunden, auch wenn sie vor dem Funkmodul an war.

Das Terminal-Fenster zeigt bei jedem Tastendruck `KLICK`.

## Firmware bauen und flashen

```sh
. ~/esp/env.sh   # ESP-IDF v6.0.2
cd funkmodul && idf.py -p /dev/cu.usbmodemXXXX erase-flash flash
cd schalter && idf.py -p /dev/cu.usbmodemXXXX erase-flash flash
```

`erase-flash` ist nur beim Wechsel von der Matter-Version nötig.

macOS benennt den Port nach der USB-Buchse. Welcher Port zu welchem Board gehört, zeigt
`ioreg -r -c IOUSBHostDevice -l -w0 | grep -E 'Serial Number|IOCalloutDevice'`.

Nach einer Änderung an `sdkconfig.defaults`: in beiden Projekten `sdkconfig` löschen und beide neu flashen.
