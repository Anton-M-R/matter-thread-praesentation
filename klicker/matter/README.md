# Klicker über Matter

Die Fernbedienung als Matter-Gerät über Thread. Diese Version ist auf den Boards (Stand 09.12.2026).

```
Taster an D1 -> schalter (C6) ~~Matter über Thread~~ funkmodul (C6, USB) -> ../laptop/klicker.py -> WebSocket -> js/klicker.js
```

- `schalter/`: Matter On/Off Light Switch. Schickt bei jedem Tastendruck den Befehl `Toggle` (On/Off-Cluster) als Gruppennachricht an Gruppe 1. Wird nie Router.
- `funkmodul/`: Matter On/Off Plug-in Unit, Mitglied von Gruppe 1. Baut das Thread-Netz auf und schreibt bei jedem `Toggle` die Zeile `KLICK` auf USB.
- `matter_gruppe.cpp`: Start für beide Firmwares. Legt beim ersten Start Thread-Netz, Fabric, Gruppenschlüssel und Zugriffsregel an.
- `zertifikate.h`: Testzertifikate aus dem Matter-SDK für beide Geräte.

## Keine Inbetriebnahme

Es gibt keinen Border Router, keinen Controller und kein Docker. Ein Controller legt sonst bei der Inbetriebnahme Fabric, Gruppe und Zugriffsregel an. Hier macht das die Firmware selbst, mit Funktionen des Matter-SDK (`AddNewFabricForTest`, `GroupDataProvider`, `AccessControl`). Flashen genügt.

Der Preis: Zertifikate und Schlüssel stehen im Code und sind öffentlich. Wer sie kennt und in Funkreichweite ist, kann weiterblättern. Für ein gekauftes Gerät wäre das falsch.

Gruppennachrichten werden in Matter nicht beantwortet. Der Schalter ist aber Kind des Funkmoduls, darum bestätigt das Funkmodul jedes Funkpaket auf der Thread-Ebene.

## Firmware bauen und flashen

```sh
. ~/esp/env.sh   # ESP-IDF v6.0.2
cd funkmodul && idf.py -p /dev/cu.usbmodemXXXX erase-flash flash
cd schalter && idf.py -p /dev/cu.usbmodemXXXX erase-flash flash
```

Der erste Build lädt esp-matter und dauert rund 10 Minuten. `erase-flash` ist nur beim Wechsel von der Thread-Version oder nach einer Änderung an Netz, Zertifikaten oder Gruppe nötig. Die Thread-Netzdaten stehen in `../sdkconfig.defaults`.

## Verhalten

- Das Funkmodul braucht nach dem Einstecken rund 15 Sekunden, bis es das Netz aufgebaut hat.
- Die Fernbedienung ist rund 2 Sekunden nach dem Einschalten im Netz, wenn das Funkmodul schon läuft.
- Ein Neustart des Funkmoduls löst kein `KLICK` aus.
