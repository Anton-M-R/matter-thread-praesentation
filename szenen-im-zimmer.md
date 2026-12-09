# Szenen im Zimmer

Das Zimmer aus Szene 1 kommt im Vortrag sechsmal wieder. Jeder Besuch gehört zu einer Folie und heißt im Code „Akt“.

## Ablauf eines Besuchs

- Die Folie zeigt ein Foto des Zimmers im Office-Rahmen.
- Klick 1: Das Foto wächst auf die ganze Fläche und läuft los.
- Nach dem letzten Klick friert das Bild ein und wandert zurück in den Rahmen. Daneben erscheint das Fazit als Office-Form.
- Die Zahl der Klicks ist dieselbe wie vor dem Umbau.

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
| Wie kommt ein Gerät ins Netz? | `tuer` | Flur vor der Wohnungstür. Die neue Steckdose steht auf ihrem Paket. Zertifikat, Hausausweis und Schlüssel gehen durch den Briefschlitz. Bei Klick 7 geht die Tür auf, die Kamera fährt ins Zimmer. |
| Ein Gerät, mehrere Systeme | `wg` | Zwei Handys. Jedes stellt der Steckdose einen Hausausweis aus. Nach dem Ausfall des Internets schaltet das zweite Handy weiter. |
| Und die alten Geräte? | `bruecke` | Die Hue Bridge öffnet den Umschlag, dreht den Zettel um und schickt ihn in Zigbee zur Stehlampe. |
| Kommt jetzt Ordnung ins Smart Home? | `antwort` | Das graue Foto vom Ende von Szene 1 wird lebendig. Sonne und Kerze kommen zurück, die Internet-LED bleibt rot. Bridge und MQTT sind noch da. |

## Stimmung

- Sie wird nie angesprochen.
- Von Besuch zu Besuch reißt der Himmel weiter auf: bedeckt bei `reise`, ziehende Wolken ab `tuer`, sonnig bei `antwort`.

## Code

- `js/szene1/ablauf.js`: Kamera, Handy, Sendungen und Gerätezustand je Akt und Klick. Hier ändert man Zeiten und Posen.
- `js/szene1/sendungen.js`: die Teile einer Sendung (Zettel, Umschlag, Falten, Flug, Auspacken).
- `js/szene1/papier.js`: Zettel, Umschlag und faltbares Blatt mit ihren Texten.
- `js/szene1/flur.js`: Flur, Tür, Paket und alles, was durch den Briefschlitz geht.
- `js/szene1/apps.js`: die Apps auf dem Handy und die Karte über der Szene.
- Eine Folie gehört über `data-akt="name"` zu ihrem Akt. Das Foto landet im `<img class="bild">` mit der ID aus `ACTS`.
