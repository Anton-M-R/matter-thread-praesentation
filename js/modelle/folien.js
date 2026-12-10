// Welche 3D-Modelle auf welcher Folie stehen, wo, und wie sie auf die Klicks reagieren.
// Ausschnitte in Folienpixeln: [links, oben, Breite, Höhe]. f = Klick der Folie (-1 = noch keiner), tf = Sekunden seit dem Klick.
import { createEbene } from './ebene.js';
import { createLeiste } from './leiste.js';
import { createHandy, createBirne, createTaster, createSensor, createStecker, createLaptop, createRouter, createFenster, createXiao } from './geraete.js';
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

  // ---------- Thread ----------
  // Wie erreicht das Handy die Steckdose? Die Steckdose bleibt aus, der Weg zu ihr ist noch offen.
  createEbene(folie('thread-funknetz'), Reveal, [
    createHandy([55, 170, 300, 410], { yaw: 0.32 }),
    createStecker([925, 226, 300, 265]),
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
