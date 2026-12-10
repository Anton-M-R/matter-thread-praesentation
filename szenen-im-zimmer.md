# Szenen im Zimmer

Das Zimmer aus Szene 1 kommt im Vortrag neunmal wieder. Jeder Besuch gehört zu einer Folie und heißt im Code „Akt“.
Fünf Besuche spielen im Zimmer, vier zeigen die Wohnung um das Zimmer von oben.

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

## Die Wohnung von oben

Das Zimmer ist ein Raum einer Wohnung: davor der Flur, rechts das Wohnzimmer, vorn rechts die Küche. Die Decke fehlt, die Wände zur Kamera hin sind auf 1 m geschnitten.

| Folie | Akt | Was passiert |
|---|---|---|
| Der Fensterkontakt funkt nur kurz | `fenster` | Nahaufnahme am Fenster. Es geht auf, der Kontakt packt „Fenster offen“ in einen grünen Flieger. Die Kamera steigt durch die Decke und folgt ihm zur Steckdose im Flur. Die Bestätigung wartet dort, bis der Kontakt nachfragt. Die Spur „Funk an, Funk aus“ steht als Karte im Bild. |
| Ein zweiter Funkweg durch die Küche | `mesh` | Ganze Wohnung. Die Meldung fliegt Fenster, Flur, Wohnzimmer. Bei Klick 2 ist die direkte Strecke rot, die Meldung nimmt den Weg über die Küche. |
| Stern und Mesh im Vergleich | `stern` | Geteiltes Bild: links die Wohnung als Stern um eine Zentrale, rechts als Thread-Mesh. Links fällt der Flieger an der Lücke herunter, rechts geht die Stehlampe im Wohnzimmer an. |
| Wie finden sich Geräte? | `finden` | Gelbe Wellen vom Laptop durch die Wohnung, nur die Lampe antwortet. Orange Wellen im Thread-Netz wecken die Sensoren. Dann meldet sich jeder Sensor beim Border Router im Regal an, das Telefonbuch füllt sich. |

Zeichen in der Draufsicht:

- Grüner Schein am Boden: Das Gerät hört immer zu (Thread-Router).
- Ring am Boden: Ein Gerät funkt. Grün ist Thread, gelb WLAN, orange der Ruf an alle im Thread-Netz.
- Linie: Funkstrecke. Gestrichelt grau ist möglich, grün ist der Weg der Nachricht, rot mit Kreuz ist ausgefallen.
- „zZ“ und Batterie: schlafendes Endgerät.
- Das Papier wächst mit dem Abstand zur Kamera, damit es von oben lesbar bleibt.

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
- In der Draufsicht bleibt die Sonne weg. Sie schiene sonst ohne Schatten in die Räume ohne Decke.

## Code

- `js/szene1/ablauf.js`: Kamera, Handy, Sendungen und Gerätezustand je Akt und Klick. Hier ändert man Zeiten und Posen.
- `js/szene1/sendungen.js`: die Teile einer Sendung (Zettel, Umschlag, Falten, Flug, Auspacken).
- `js/szene1/papier.js`: Zettel, Umschlag und faltbares Blatt mit ihren Texten.
- `js/szene1/flur.js`: Flur, Tür, Paket, Schlauch, Schloss, Karten und Schlüssel.
- `blender/szene1_build.py`: das Zimmer selbst mit Geräten, Kabeln und Kleinkram. Nach einer Änderung neu bauen und mit `szene1_export.py` backen.
- `js/szene1/wohnung.js`: die Wohnung von oben mit Schein, Wellen, Linien und Schildern. Was je Klick zu sehen ist, steht unter `netz` in `ablauf.js`.
- `js/szene1/nachbearbeitung.js`: das geteilte Bild. Ein Schritt mit `split: true` zeichnet die Szene zweimal nebeneinander. `seite: 1` ist nur links zu sehen, `seite: 2` nur rechts.
- `blender/wohnung_build.py` und `blender/wohnung_export.py`: Flur, Küche und Wohnzimmer. Bauen dauert 1 Minute, Backen 3 Minuten.
- `blender/bau.py` und `blender/backen.py`: gemeinsames Werkzeug beider Blender-Szenen.
- `js/szene1/apps.js`: die Apps auf dem Handy und die Karte über der Szene.
- Eine Folie gehört über `data-akt="name"` zu ihrem Akt. Das Foto landet im `<img class="bild">` mit der ID aus `ACTS`.
