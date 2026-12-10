# Matter & Thread: Kommt jetzt Ordnung ins Smart Home?

Präsentation im Fach Vernetzte Systeme von Anton Metzner und Ali Abbas Erkol.

Der Vortrag erklärt, warum heutige Smart-Home-Geräte schlecht zusammenarbeiten. Er zeigt dann, was das Funknetz Thread und die Anwendungssprache Matter daran ändern. Die Fernbedienung des Vortrags ist selbst ein Matter-Gerät in einem Thread-Netz. Ihr Code liegt in diesem Paket.

Die Präsentation ist eine Webseite und keine PowerPoint-Datei. Sie läuft im Browser und braucht kein Internet.

## Was ist wo?

| Teil | Ort | Inhalt |
|---|---|---|
| Handout | `handout/handout.pdf` | Zwei A4-Seiten mit allen Kernaussagen und Fachbegriffen. |
| Präsentation | `index.html`, gestartet mit `start.command` | 24 Folien mit Animationen, 3D-Szenen und Sprechernotizen. |
| Fernbedienung | `klicker/` | Firmware für zwei ESP32-C6 und das Skript für den Laptop. |
| Drehbuch der 3D-Szenen | `szene-1-smart-home.md`, `szenen-im-zimmer.md` | Was bei welchem Klick in den Szenen passiert. |
| KI-Einsatz | `prompts.txt` | Alle Prompts an die KI-Agenten, mit Modell, Dauer und Kosten. |
| Quellen | Letzte Folie und Fuß des Handouts | Jede Folie nennt unten ihre Quellen als Nummern. |

Der schnellste Einstieg ist das Handout. Danach zeigt die Präsentation dieselben Punkte als Bild und Bewegung.

## Präsentation starten

Die 3D-Szenen brauchen einen lokalen Webserver. Ein Doppelklick auf `index.html` reicht darum nicht.

Auf dem Mac: `start.command` doppelklicken. Der Browser öffnet die Präsentation. Wenn macOS die Datei blockiert, hilft der Weg über das Terminal.

Auf jedem System mit Python 3, im Terminal in diesem Ordner:

```sh
python3 -m http.server 8137
```

Danach im Browser `http://localhost:8137/` öffnen. Unter Windows heißt der Befehl meist `python` statt `python3`.

Der Browser braucht WebGL. Getestet ist das Deck mit Chrome und Safari auf dem Mac. Das erste Laden dauert einige Sekunden, weil das 3D-Zimmer rund 70 MB groß ist.

## Bedienung

| Taste | Wirkung |
|---|---|
| Pfeil rechts oder Leertaste | Nächster Klick. |
| Pfeil links | Ein Klick zurück. |
| `S` | Referentenansicht mit den Sprechernotizen in einem zweiten Fenster. |
| `F` | Vollbild. |
| `Esc` | Übersicht aller Folien. |

Die Sprechernotizen enthalten den gesprochenen Text zu jedem Klick. Wer den Vortrag nicht gehört hat, sollte sie mitlesen.

Eine Folie hat meist mehrere Klicks. Bei Folien mit einem Foto des Zimmers startet der erste Klick die 3D-Szene. Der letzte Klick führt zurück auf die Folie.

## Aufbau des Vortrags

| Folien | Thema |
|---|---|
| 1 bis 3 | Titel und Einstieg: ein Zimmer mit Hue, Levoit, Tapo, MQTT und Alexa. Viele Apps, viele Clouds, und dann fällt das Internet aus. |
| 4 bis 7 | Überblick: Warum Matter? Warum Thread? Wo sitzen beide im Schichtenmodell? Wie reist eine Nachricht? |
| 8 bis 13 | Thread: Funknetz, Geräte mit Batterie, Mesh, Stern gegen Mesh, Border Router, OpenThread. |
| 14 bis 21 | Matter: Datenmodell, Einrichtung, mehrere Systeme, Interaktion, Geräte finden, Bridges. |
| 22 | Die Fernbedienung des Vortrags: ein Matter-Gerät über Thread. |
| 23 und 24 | Antwort auf die Titelfrage, Fragen und Quellen. |

## Fernbedienung

Ein Tastendruck blättert eine Folie weiter. Der Weg des Tastendrucks:

```
Taster -> ESP32-C6 (Fernbedienung) ~~Matter über Thread~~ ESP32-C6 (Funkmodul) -> USB -> Laptop -> Präsentation
```

Die Fernbedienung ist für Matter ein Lichtschalter. Sie schickt den Befehl `Toggle` an eine Gruppe. Das Funkmodul ist Mitglied der Gruppe und meldet jeden Befehl an den Laptop. Folie 22 zeigt das im Vortrag.

Die Präsentation läuft auch ohne die Hardware. Dann blättert die Tastatur.

- `klicker/README.md` beschreibt den Aufbau und die ältere Version, die nur Thread nutzt.
- `klicker/matter/README.md` beschreibt die Matter-Version und wie man sie baut.

## Ordner

| Ordner | Inhalt |
|---|---|
| `index.html`, `css/`, `js/` | Die Folien und ihr Code. `js/szene1/` enthält die 3D-Szenen, `js/modelle/` die 3D-Modelle auf den Folien. |
| `assets/` | Das 3D-Zimmer und die Wohnung als fertige Dateien. |
| `vendor/` | Fremde Bibliotheken: reveal.js (Folien), three.js (3D), Schrift Carlito. |
| `blender/` | Skripte, die Zimmer und Wohnung in Blender bauen. Nur nötig, um die Szenen zu ändern. |
| `handout/` | Das Handout als PDF, mit Quelltext und Bildern. |
| `klicker/` | Die Fernbedienung. |

Der Verlauf aller Änderungen steht im Repository: https://github.com/Anton-M-R/matter-thread-praesentation
