// Welche 3D-Modelle auf welcher Folie stehen, wo, und wie sie auf die Klicks reagieren.
// Ausschnitte in Folienpixeln: [links, oben, Breite, Höhe]. f = Klick der Folie (-1 = noch keiner), tf = Sekunden seit dem Klick.
import { createEbene } from './ebene.js';
import { createLeiste } from './leiste.js';
import { createHandy, createBirne, createTaster, createSensor, createStecker, createBridge, createLaptop } from './geraete.js';
import { rampe } from './formen.js';

const folie = (id) => document.getElementById(id);

export function setupModelle(Reveal) {
  // Wie beschreibt Matter ein Gerät?
  createEbene(folie('datenmodell'), Reveal, [
    createLeiste([0, 300, 800, 300]),
  ]);

  // Was kann dieses Gerät? Die App kennt die Geräte erst nach dem Auslesen.
  createEbene(folie('selbst'), Reveal, [
    createHandy([70, 174, 330, 456]),
    createBirne([1004, 186, 188, 130], { silhouette: 0, licht: () => 0.6, hof: 7.5 }),
    createTaster([1004, 326, 188, 130], { silhouette: 1 }),
    createSensor([1004, 466, 188, 130], { silhouette: 2 }),
  ]);

  // Wie kommt ein Gerät ins Netz? Der Ring blinkt blau, bis das Gerät eingerichtet ist.
  createEbene(folie('einrichtung'), Reveal, [
    createHandy([70, 246, 260, 414], { yaw: 0.3 }),
    createStecker([850, 262, 340, 300], {
      led: (f, tf, t) => (f > 6 || (f === 6 && tf > 1.8) ? [1, 1] : [0, 0.55 + 0.45 * Math.sin(t * 5)]),
    }),
  ]);

  // Ein Gerät, mehrere Systeme. Klick 4: Apple schaltet ein, Klick 6: Google schaltet aus.
  createEbene(folie('multi-admin'), Reveal, [
    createHandy([50, 176, 300, 460], { anker: 'displayA', yaw: 0.32 }),
    createHandy([930, 176, 300, 460], { anker: 'displayB', yaw: -0.32 }),
    createBirne([470, 166, 340, 290], {
      neigung: 0, wiegen: 0.4, abstand: 25,
      licht: (f, tf) => (f === 3 ? rampe(tf, 1.3, 0.3) : f === 4 ? 1 : f === 5 ? 1 - rampe(tf, 1.3, 0.3) : 0),
    }),
  ]);

  // Wie reden Geräte miteinander? Taster und Controller erscheinen mit dem Mitschnitt.
  createEbene(folie('interaktion'), Reveal, [
    createTaster([1010, 196, 180, 150], { ab: 0, druck: (f, tf) => (f === 1 && tf < 0.4 ? Math.sin((Math.PI * tf) / 0.4) : 0) }),
    createLaptop([975, 380, 235, 215], {
      ab: 0,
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

  // Und die alten Geräte? Die Hue Bridge übersetzt Matter in Zigbee.
  createEbene(folie('bridges'), Reveal, [
    createHandy([50, 176, 300, 460], { yaw: 0.32 }),
    createBridge([480, 340, 300, 190], { blitz: (f, tf) => (f === 1 ? rampe(tf, 1.3, 0.2) * (1 - rampe(tf, 2.1, 0.4)) : 0) }),
    createBirne([900, 176, 260, 210], { anker: 'birne1', abstand: 25, licht: (f, tf) => (f === 1 ? rampe(tf, 2.9, 0.3) : f > 1 ? 1 : 0) }),
    createBirne([900, 394, 260, 180], { anker: 'birne2', abstand: 25, neigung: 0.25 }),
  ]);
}
