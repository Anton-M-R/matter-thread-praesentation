# Szene 1: Mein Smart Home

Realistische 3D-Szene im Browser. Beginnt und endet auf einer Office-Folie.

## Skript und Szene

| Klick | Gesagt | Szene |
|---|---|---|
| 0 | „Wer von euch hat Smart-Home-Geräte oder nutzt Smart-Home-ähnliche Dinge zuhause?“ | Office-Folie mit der Frage. |
| 1 | „Ich habe zuhause auch so etwas.“ | Die Kamera fährt rückwärts aus der Folie heraus. Die Folie ist das Bild auf dem Monitor am Schreibtisch. Das Zimmer erscheint und lebt: Kerze flackert, Staub tanzt, Tee dampft. |
| 2 | „Zum einen habe ich Hue für mein Licht, mit seiner eigenen Bridge.“ | Fokus auf die Lampe. Spur Handy -> Router -> Bridge, dann per Zigbee zur Lampe. Die Lampe wechselt die Farbe. Handy zeigt die Hue-App. |
| 3 | „Einen Levoit-Luftreiniger, der über VeSync läuft.“ | Fokus auf den Levoit. Spur Handy -> Router -> durch das Fenster („VeSync“) -> zurück -> Levoit. Lüfter dreht hoch, Display wechselt. VeSync-App. |
| 4 | „WLAN-Steckdosen, um andere Dinge zu steuern und den Stromverbrauch zu sehen.“ | Fokus auf den Tapo-Stecker, der Ventilator geht an. Spur über den Router hinaus („Tapo“) und zurück. Tapo-App mit Stromverbrauch. |
| 5 | „Mein Pilz-Zelt, das über MQTT seine Daten preisgibt.“ | Kamera halbnah an der offenen Zeltklappe, Pilze im Nebel, Sensor und ESP. MQTT-Pakete wandern ESP -> Router -> Raspberry Pi. Handy zeigt das Zelt-Dashboard. |
| 6 | „Und natürlich auch eine Alexa, um damit alles ‚smart‘ steuern zu können ...“ | Fokus auf den Echo, der Lichtring dreht auf. Dann fährt die Kamera zurück in die Totale. Spur über „Amazon“ und „Philips“ zurück zur Lampe, über „Amazon“ und „Tapo“ zum Ventilator. Beide schalten. Kein Text. |
| 7 | „Nur leider ist das alles weniger smart, als ich es gerne hätte ... Zig Apps. Alle eigene Schnittstellen. Alle mit ihrer eigenen Cloud.“ | Totale. Handy zeigt einen vollen Ordner „Smart Home“. Alle Wege aus Klick 2 bis 6 erscheinen gleichzeitig, ein dichtes Geflecht. Die Kerze geht aus. |
| 8 | „Und dann fällt das Internet mal aus ... da kann man sich bei den ganzen Cloud-Teilen schon denken, was passiert ...“ | Handy gleitet weg. Kamera driftet kurz zum Regal, die Internet-LED springt auf Rot. Alle Spuren durch das Fenster reißen ab. Zurück zur Totalen. Nur Hue und Zelt laufen weiter, der Echo-Ring zeigt einen Fehler. |
| 9 | Übergang zu Matter und Thread | Das Bild friert ein und landet im Office-Rahmen auf der Folie „Kommt jetzt Ordnung ins Smart Home?“. |

## Raum

- Wohn- und Arbeitszimmer.
- Rückwand: Fenster mit Baum davor, daneben ein Regal mit Router, Hue Bridge und Raspberry Pi (MQTT-Broker).
- Davor in einem flachen Bogen, von links: Hue-Stehlampe, Levoit, Schreibtisch mit Echo, Tee und Kerze, Steckdose mit Tapo-Stecker und Tischventilator, Pilz-Zelt.
- Jede Einstellung zeigt Gerät, Router und Fenster zugleich.

## Stimmung

Wird nie angesprochen. Ändert sich nur über Lichtfarbe, Sättigung und Details, nie über Dunkelheit.

- Klick 1: sonniger Nachmittag, warmes Licht, Staub im Sonnenstrahl, Kerze brennt, Tee dampft.
- Klick 2-4: von Klick zu Klick ziehen mehr Wolken vor die Sonne.
- Klick 5-6: bewölkt, Licht neutraler.
- Klick 7: bedeckt, kühler, kein Sonnenstrahl, Tee dampft nicht mehr, Kerze geht aus. Die ersten Tropfen fallen.
- Klick 8: Regen. Grau und kühl, aber hell genug für den Beamer.

## Lebendige Elemente

Kerze, Dampf, Staub im Licht und in der Luft, Pflanze und Baum bewegen sich leicht, Levoit-Lüfter, Nebel im Zelt, blinkende LEDs an Router und Raspberry Pi, die Wanduhr läuft, der Ventilator schwenkt, die Kamera schiebt sich im Stand langsam vor. Die Hue-Lampe leuchtet bis Klick 2 ruhig.

## Darstellung

- Datenwege: feine, leuchtende Lichtspuren. Alle WLAN-Wege über den Router. Cloud-Wege durch das Fenster in den Himmel, dort ein klares Namensschild.
- Handy: fest am Bildrand, etwa halbe Bildhöhe, als HTML-Element über der Szene. Die Bilder liegen in `assets/szene1/handy/` (`hue.png`, `vesync.png`, `tapo.png`, `zelt.png`, `ordner.png`). Dort liegen bisher gezeichnete Platzhalter, echte Screenshots ohne persönliche Daten ersetzen sie unter demselben Namen. Die Spuren starten am Handy.

## Technik

- three.js mit PBR-Materialien und ACES-Tonemapping.
- Lightmaps aus Blender (Cycles), je Lichtquelle eine: Himmel, indirektes Sonnenlicht, Hue-Lampe, Zeltlicht. three.js mischt sie, so lassen sich Stimmung und Lampenfarbe später ändern. Sonne als echtes Licht mit Schatten. Himmel blendet von sonnig zu bedeckt. Farbkorrektur per Shader (Farbtemperatur, Sättigung).
- Leichter Bloom, sanfte Tiefenschärfe nur im Fokus, kaum Vignette, kein Filmkorn, keine Echtzeit-AO.
- Möbel, Pflanzen, Texturen, Himmel von Poly Haven (CC0). Raum und Geräte in Blender (`blender/szene1_build.py`, `blender/szene1_export.py`). Der Garten vor dem Fenster ist ein in Blender gerendertes Bild. Alles lokal, läuft offline. Start über `start.command`, weil die Szene einen lokalen Webserver braucht.
- Kamera fährt pro Klick ca. 2 s auf weicher Bahn.
- Canvas in voller Auflösung außerhalb der reveal.js-Skalierung. Die Schritte sind eine Zustandsmaschine: Ein früher Klick unterbricht sauber, die Pfeiltaste zurück funktioniert.
- Die Szene rendert nur von Klick 1 bis 9.
- Früh am Vortragslaptop und am Beamer testen. Qualitätsstufen als Reserve.

## Offen

- Was hängt am Tapo-Stecker? Bis dahin: Tischventilator.
- Idee, nur wenn Zeit bleibt: dieselbe Szene am Ende des Vortrags mit Matter. Sonne und Kerze kehren zurück.
