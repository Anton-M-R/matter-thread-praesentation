# Szenen im Zimmer

Das Zimmer aus Szene 1 kommt im Vortrag fünfmal wieder. Jeder Besuch gehört zu einer Folie und heißt im Code „Akt“.

## Ablauf eines Besuchs

- Die Folie zeigt ein Foto des Zimmers im Office-Rahmen.
- Klick 1: Das Foto wächst auf die ganze Fläche und läuft los.
- Nach dem letzten Klick friert das Bild ein und wandert zurück in den Rahmen. Daneben erscheint das Fazit als Office-Form.
- Die Zahl der Klicks ist dieselbe wie vor dem Umbau.
- Unten rechts steht auch während der Szene die Foliennummer.

## Nachrichten als Papier

| Papier | Bedeutung | Farbe |
|---|---|---|
| Zettel | Matter-Befehl | blau |
| Umschlag | IPv6-Paket mit Adresse | grau |
| gefaltetes Blatt (Flieger) | Funkrahmen | WLAN gelb, Thread grün, Zigbee orange |

## Akte

| Folie | Akt | Was passiert |
|---|---|---|
| Wie reist eine Nachricht? | `reise` | Derselbe Zettel im selben Umschlag fliegt zur Steckdose, erst im gelben, dann im grünen Flieger. Klick 3 legt beide Hüllen nebeneinander. |
| Vom WLAN ins Thread-Netz | `grenze` | Der gelbe Flieger landet am Router im Regal. Der Umschlag bleibt zu und bekommt ein grünes Blatt. Alis Karte steht über der Szene. |
| Wie kommt ein Gerät ins Netz? | `tuer` | Flur vor der Wohnungstür. Die Tür steht für das Heimnetz, die neue Steckdose steht auf ihrem Paket davor. Alles läuft zwischen Steckdose und Handy, siehe unten. |
| Ein Gerät, mehrere Systeme | `wg` | Zwei Handys. Jedes stellt der Steckdose einen Hausausweis aus. Nach dem Ausfall des Internets schaltet das zweite Handy weiter. |
| Und die alten Geräte? | `bruecke` | Die Hue Bridge öffnet den Umschlag, dreht den Zettel um und schickt ihn in Zigbee zur Stehlampe. |

## Die sieben Schritte an der Tür

| Klick | Was man sieht |
|---|---|
| 1 QR-Code | Nahaufnahme der Steckdose. Derselbe QR-Code steht im Sucher des Handys, ein Strich fährt darüber. Ein Zettel mit Produkt und Code wandert vom Aufkleber zum Handy. |
| 2 Bluetooth | Blaue Ringe um die Steckdose. Ein blauer Flieger bringt „Ich bin neu“ zum Handy. |
| 3 Geheimcode | Handy und Steckdose zeigen denselben Code. Zwischen ihnen wächst ein Schlauch aus Licht, ein Schloss schnappt zu. |
| 4 Ausweis | Das Geräte-Zertifikat reist durch den Schlauch zum Handy und bekommt zwei Stempel: ACME, CSA. |
| 5 Hausausweis | Der Hausausweis kommt aus dem Handy, reist zur Steckdose und bleibt an ihr hängen. |
| 6 Schlüssel | Der Schlüssel mit dem Anhänger „Thread“ reist zur Steckdose. |
| 7 Fertig | Der Schlüssel schließt die Tür „Mein Zuhause“ auf. Der Ring wird grün, die Steckdose fliegt an ihren Platz in der Wand. |

## Stimmung

- Sie wird nie angesprochen.
- Am Ende von Szene 1 regnet es. Von Besuch zu Besuch lässt der Regen nach, und der Himmel reißt auf: Regen bei `reise`, Wolken ab `tuer`, Sonne bei `bruecke`.

## Code

- `js/szene1/ablauf.js`: Kamera, Handy, Sendungen und Gerätezustand je Akt und Klick. Hier ändert man Zeiten und Posen.
- `js/szene1/sendungen.js`: die Teile einer Sendung (Zettel, Umschlag, Falten, Flug, Auspacken).
- `js/szene1/papier.js`: Zettel, Umschlag und faltbares Blatt mit ihren Texten.
- `js/szene1/flur.js`: Flur, Tür, Paket, Schlauch, Schloss, Karten und Schlüssel.
- `blender/szene1_build.py`: das Zimmer selbst mit Geräten, Kabeln und Kleinkram. Nach einer Änderung neu bauen und mit `szene1_export.py` backen.
- `js/szene1/apps.js`: die Apps auf dem Handy und die Karte über der Szene.
- Eine Folie gehört über `data-akt="name"` zu ihrem Akt. Das Foto landet im `<img class="bild">` mit der ID aus `ACTS`.
