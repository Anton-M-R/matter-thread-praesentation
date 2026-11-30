// Welche 3D-Modelle auf welcher Folie stehen, und wo. Ausschnitte in Folienpixeln: [links, oben, Breite, Höhe].
import { createEbene } from './ebene.js';
import { createLeiste } from './leiste.js';
import { createHandy, createBirne, createTaster, createSensor } from './geraete.js';

export function setupModelle(Reveal) {
  createEbene(document.getElementById('datenmodell'), Reveal, [
    createLeiste([0, 300, 800, 300]),
  ]);
  createEbene(document.getElementById('selbst'), Reveal, [
    createHandy([70, 174, 330, 456]),
    createBirne([1004, 186, 188, 130], 0),
    createTaster([1004, 326, 188, 130], 1),
    createSensor([1004, 466, 188, 130], 2),
  ]);
}
