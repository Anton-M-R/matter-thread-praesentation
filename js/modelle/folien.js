// Welche 3D-Modelle auf welcher Folie stehen, wo, und wie sie auf die Klicks reagieren.
// Ausschnitte in Folienpixeln: [links, oben, Breite, Höhe]. f = Klick der Folie (-1 = noch keiner), tf = Sekunden seit dem Klick.
import { createEbene } from './ebene.js';
import { createLeiste } from './leiste.js';
import { createHandy, createBirne, createTaster, createSensor, createStecker, createBridge, createLaptop, createRouter, createFenster, createXiao } from './geraete.js';
import { rampe } from './formen.js';

const folie = (id) => document.getElementById(id);
// Kurzes Aufleuchten zwischen zwei Zeitpunkten, zum Beispiel eine LED, solange ein Paket durchläuft
const puls = (t, von, bis) => rampe(t, von, 0.12) * (1 - rampe(t, bis, 0.25));

export function setupModelle(Reveal) {
  // Warum Thread? Klick 1: Das Fenster geht auf, die Meldung erreicht den Router über WLAN nach 2,2 s.
  // Klick 4: dieselbe Meldung über Thread, sie kommt nach 1,8 s an.
  createEbene(folie('warum-thread'), Reveal, [
    createFenster([60, 170, 320, 270], {
      abstand: 160,
      offen: (f, tf) => (f > 0 ? 1 : f === 0 ? Math.min(tf / 0.95, 1) : 0),
      led: (f, tf) => (f === 0 ? puls(tf, 0.95, 2.2) : f === 3 ? puls(tf, 0.6, 1.8) : 0),
    }),
    createRouter([470, 200, 220, 170], {
      aktiv: (f, tf) => (f === 0 ? puls(tf, 2.2, 2.8) : f === 3 ? puls(tf, 1.8, 2.4) : 0),
    }),
  ]);

  // Wie reist eine Nachricht? Die Lampe geht an, wenn das Paket nach 7,6 s oben ankommt. Das zweite Toggle schaltet sie wieder aus.
  createEbene(folie('reise'), Reveal, [
    createHandy([30, 215, 220, 300], { yaw: 0.3 }),
    createBirne([1040, 262, 200, 200], {
      anker: 'lampe', neigung: 0,
      licht: (f, tf) => (f === 0 ? rampe(tf, 7.6, 0.3) : f === 1 ? 1 - rampe(tf, 7.6, 0.3) : 0),
    }),
  ]);

  // Wie beschreibt Matter ein Gerät?
  createEbene(folie('datenmodell'), Reveal, [
    createLeiste([0, 300, 800, 300]),
  ]);

  // Was kann dieses Gerät? Die App kennt die Geräte erst nach dem Auslesen.
  createEbene(folie('selbst'), Reveal, [
    createHandy([70, 160, 330, 456]),
    createBirne([1004, 228, 188, 130], { anker: 'lampe', silhouette: 0, licht: () => 0.6, hof: 7.5 }),
    createTaster([1004, 347, 188, 130], { anker: 'taster', silhouette: 1 }),
    createSensor([1004, 467, 188, 130], { anker: 'sensor', silhouette: 2 }),
  ]);

  // Wie kommt ein Gerät ins Netz? Der Ring blinkt blau, bis das Gerät eingerichtet ist.
  createEbene(folie('einrichtung'), Reveal, [
    createHandy([80, 244, 250, 410], { yaw: 0.3 }),
    createStecker([860, 304, 320, 290], {
      led: (f, tf, t) => (f > 6 || (f === 6 && tf > 1.8) ? [1, 1] : [0, 0.55 + 0.45 * Math.sin(t * 5)]),
    }),
    createRouter([525, 502, 160, 140], { ab: 6 }),
  ]);

  // Ein Gerät, mehrere Systeme. Klick 4: Apple schaltet ein, Klick 6: Google schaltet aus.
  // Das Licht geht an oder aus, wenn das Paket nach 1,3 s an der Lampe ankommt.
  createEbene(folie('multi-admin'), Reveal, [
    createHandy([50, 176, 300, 460], { anker: 'displayA', yaw: 0.32 }),
    createHandy([930, 176, 300, 460], { anker: 'displayB', yaw: -0.32 }),
    createBirne([490, 171, 300, 256], {
      anker: 'lampe', neigung: 0, wiegen: 0.4, abstand: 25,
      licht: (f, tf) => (f === 3 ? rampe(tf, 1.3, 0.3) : f === 4 ? 1 : f === 5 ? 1 - rampe(tf, 1.3, 0.3) : 0),
    }),
  ]);

  // Wie reden Geräte miteinander? Taster und Controller erscheinen mit dem Mitschnitt.
  createEbene(folie('interaktion'), Reveal, [
    createTaster([1000, 226, 190, 150], { anker: 'taster', ab: 0, druck: (f, tf) => (f === 1 && tf < 0.4 ? Math.sin((Math.PI * tf) / 0.4) : 0) }),
    createLaptop([985, 405, 220, 205], {
      anker: 'laptop', ab: 0,
      zeilen: (f, tf) => [
        ['#7fb2ff', '$ chip-tool interactive start'],
        ['#d0d0d0', '> switch subscribe-event initial-press 0 60 1 1'],
        ...(f > 0 || tf > 1.6 ? [['#7ee0a0', 'Abo aktiv, ID 7']] : []),
        ...(f > 1 || (f === 1 && tf > 0.4) ? [['#ffd479', 'Event: Switch / InitialPress']] : []),
        ...(f > 1 || (f === 1 && tf > 1.0) ? [['#ffd479', 'Event: Switch / ShortRelease']] : []),
        ...(f > 1 ? [['#a0a0a0', 'Bericht ohne Inhalt: Abo lebt']] : []),
      ],
    }),
  ]);

  // Wie finden sich Geräte? Rechts das Thread-Netz: Border Router, drei Steckdosen als Router, vier schlafende Endgeräte.
  // Klick 2: Der Ruf läuft durch das Mesh, die Ringe der Steckdosen blitzen, die Kontakte wachen auf.
  // Klick 3 und 4: Die LEDs des Border Routers flackern, solange Pakete bei ihm ankommen.
  const wach = (f, tf) => (f === 1 ? rampe(tf, 1, 0.3) : 0);
  createEbene(folie('finden'), Reveal, [
    createRouter([695, 160, 170, 135], { aktiv: (f, tf) => (f === 1 ? puls(tf, 0, 0.8) : f === 2 ? puls(tf, 1, 2.4) : f === 3 ? puls(tf, 1.1, 1.8) : 0) }),
    createStecker([682, 340, 96, 90], { anker: 'r1', led: (f, tf) => [1, f === 1 ? puls(tf, 0.5, 1.3) : 0] }),
    createStecker([842, 340, 96, 90], { anker: 'r2', led: (f, tf) => [1, f === 1 ? puls(tf, 0.5, 1.3) : 0] }),
    createStecker([1002, 340, 96, 90], { anker: 'r3', led: (f, tf) => [1, f === 1 ? puls(tf, 0.8, 1.6) : 0] }),
    createFenster([640, 452, 100, 100], { anker: 'e1', led: wach }),
    createTaster([760, 462, 100, 85], { anker: 'e2' }),
    createSensor([922, 456, 96, 96], { anker: 'e3' }),
    createFenster([1080, 452, 100, 100], { anker: 'e4', led: wach }),
  ]);

  // Und die alten Geräte? Die Hue Bridge übersetzt Matter in Zigbee.
  // Klick 2: Das Matter-Paket ist nach 1,3 s an der Bridge, das Zigbee-Paket nach 2,9 s an der Lampe.
  createEbene(folie('bridges'), Reveal, [
    createHandy([50, 176, 300, 460], { yaw: 0.32 }),
    createBridge([515, 340, 300, 190], { blitz: (f, tf) => (f === 1 ? rampe(tf, 1.3, 0.2) * (1 - rampe(tf, 2.1, 0.4)) : 0) }),
    createBirne([900, 170, 260, 200], { anker: 'birne1', abstand: 25, licht: (f, tf) => (f === 1 ? rampe(tf, 2.9, 0.3) : f > 1 ? 1 : 0) }),
    createBirne([900, 400, 260, 200], { anker: 'birne2', abstand: 25, neigung: 0.25 }),
  ]);

  // ---------- Thread ----------
  // Wie erreicht das Handy die Steckdose? Die Steckdose bleibt aus, der Weg zu ihr ist noch offen.
  createEbene(folie('thread-funknetz'), Reveal, [
    createHandy([55, 170, 300, 410], { yaw: 0.32 }),
    createStecker([925, 226, 300, 265]),
  ]);

  // Der Fensterkontakt funkt nur kurz. Klick 1: Fenster auf, der Kontakt sendet. Klick 2: er holt die wartende Bestätigung ab.
  // Die LED des Kontakts brennt genau so lange, wie die Spur unten auf "Funk an" steht.
  createEbene(folie('thread-batterie'), Reveal, [
    createFenster([80, 168, 340, 280], {
      abstand: 160,
      offen: (f, tf) => (f > 0 ? 1 : f === 0 ? Math.min(tf / 0.95, 1) : 0),
      led: (f, tf) => (f === 0 ? puls(tf, 0.95, 1.6) : f === 1 ? puls(tf, 0.15, 1.3) : 0),
    }),
    createRouter([890, 226, 250, 200], {
      aktiv: (f, tf) => (f === 0 ? puls(tf, 2.3, 2.9) : f === 1 ? puls(tf, 0.6, 1.3) : 0),
    }),
  ]);

  // Ein zweiter Funkweg durch die Küche. Der Ring einer Steckdose blitzt, wenn sie ein Paket weiterreicht.
  // Klick 1: Fenster → Flur → Wohnzimmer. Klick 2: Fenster → Flur → Küche → Wohnzimmer.
  createEbene(folie('thread-mesh'), Reveal, [
    createFenster([75, 192, 250, 225], {
      offen: (f, tf) => (f > 0 ? 1 : f === 0 ? Math.min(tf / 0.9, 1) : 0),
      led: (f, tf) => (f === 0 ? puls(tf, 0.9, 1.5) : f === 1 ? puls(tf, 0.4, 1.0) : 0),
    }),
    createStecker([497, 225, 136, 130], { anker: 'flur', led: (f, tf) => [1, f === 0 ? puls(tf, 1.9, 2.4) : f === 1 ? puls(tf, 1.3, 1.8) : 0] }),
    createStecker([707, 440, 136, 130], { anker: 'kueche', led: (f, tf) => [1, f === 1 ? puls(tf, 2.3, 2.8) : 0] }),
    createRouter([930, 191, 180, 150], { aktiv: (f, tf) => (f === 0 ? puls(tf, 2.9, 3.5) : f === 1 ? puls(tf, 3.3, 3.9) : 0) }),
  ]);

  // Stern und Mesh im Vergleich. Klick 2: beide Taster werden gedrückt, nur rechts geht die Lampe an (nach 2,25 s).
  const druck = (f, tf) => (f === 1 && tf < 0.4 ? Math.sin((Math.PI * tf) / 0.4) : 0);
  createEbene(folie('thread-topologie'), Reveal, [
    createTaster([70, 312, 120, 100], { anker: 'tasterA', druck }),
    createRouter([245, 262, 170, 145], { anker: 'zentrale', aktiv: (f, tf) => (f === 1 ? puls(tf, 0.9, 1.4) : 0) }),
    createBirne([470, 300, 120, 120], { anker: 'lampeA', neigung: 0, abstand: 25 }),
    createFenster([260, 462, 140, 130], { anker: 'fensterA' }),
    createTaster([680, 312, 120, 100], { anker: 'tasterB', druck }),
    createStecker([880, 302, 120, 115], { anker: 'flur', led: (f, tf) => [1, f === 1 ? puls(tf, 0.9, 1.4) : 0] }),
    createBirne([1090, 300, 120, 120], { anker: 'lampeB', neigung: 0, abstand: 25, licht: (f, tf) => (f === 1 ? rampe(tf, 2.25, 0.3) : f > 1 ? 1 : 0) }),
    createStecker([985, 468, 120, 115], { anker: 'kueche', led: (f, tf) => [1, f === 1 ? puls(tf, 1.55, 2.05) : 0] }),
  ]);

  // Vom WLAN ins Thread-Netz. Klick 2: Das Paket ist nach 1,1 s am Border Router und nach 2,2 s an der Steckdose.
  createEbene(folie('thread-border-router'), Reveal, [
    createHandy([55, 170, 300, 410], { yaw: 0.32 }),
    createRouter([520, 226, 240, 216], { ab: 0, aktiv: (f, tf) => (f === 1 ? puls(tf, 0.95, 1.5) : 0) }),
    createStecker([925, 226, 300, 265], { led: (f, tf) => [1, f === 1 ? rampe(tf, 2.2, 0.3) : 0] }),
  ]);

  // ---------- Auflösung ----------
  // Womit blättere ich hier eigentlich? Klick 1 und 2 sind je ein Tastendruck: der Taster geht hinunter,
  // nach 2,4 s steht KLICK im Terminal. So schreibt es klicker/laptop/klicker.py auch wirklich.
  const tastendruck = (f, tf) => ((f === 0 || f === 1) && tf < 0.4 ? Math.sin((Math.PI * tf) / 0.4) : 0);
  createEbene(folie('klicker'), Reveal, [
    createXiao([70, 176, 300, 300], { anker: 'fern', taster: tastendruck, abstand: 6.6 }),
    createXiao([440, 196, 400, 240], { anker: 'funk', kabel: true, yaw: Math.PI - 0.3, abstand: 8.2 }),
    createLaptop([900, 178, 330, 290], {
      anker: 'laptop', titel: 'klicker.py', schrift: 62,
      zeilen: (f, tf) => [
        ['#7fb2ff', '$ ./start.command'],
        ['#d0d0d0', 'Deck verbunden'],
        ...(f > 0 || (f === 0 && tf > 2.4) ? [['#7ee0a0', 'KLICK']] : []),
        ...(f > 1 || (f === 1 && tf > 2.4) ? [['#7ee0a0', 'KLICK']] : []),
      ],
    }),
  ]);

  // Fragen? Die Fernbedienung zum Abschluss.
  createEbene(folie('ende'), Reveal, [
    createXiao([740, 200, 420, 420], { taster: () => 0, abstand: 6.2, yaw: 0.45 }),
  ]);
}
