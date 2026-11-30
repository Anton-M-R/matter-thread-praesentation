// Der Ablauf von Szene 1 nach szene-1-smart-home.md: pro Klick die Kamera, das Handy und was die Geräte tun.
import * as THREE from 'three';

const v = (p) => new THREE.Vector3(...p);

// focusOn: Punkt, auf den die Kamera scharf stellt. blur: größte Unschärfe in Pixeln bei 1080p, 0 = alles scharf.
const pose = (position, target, focusOn = target, blur = 0) => ({ position: v(position), target: v(target), focusOn: v(focusOn), blur });

export const TOTALE = pose([0.2, 1.42, 4.95], [0.2, 1.12, 0]);
const SHELF = pose([1.0, 1.36, 1.0], [1.22, 1.2, 0.2], [1.15, 1.2, 0.27], 6);

export const BREAK = 1.8; // Sekunden nach Klick 8, bis das Internet ausfällt

// camera: Posen in Folge, "at" in Sekunden nach dem Klick. "folie" ist die Pose direkt vor dem Monitor.
// phone: Seite, Bild aus assets/szene1/handy/ und Höhe der Mitte im Fenster.
export const STEPS = [
  { camera: [{ pose: 'folie', duration: 4.5 }] },
  { camera: [{ pose: TOTALE, duration: 4.5 }] },
  { // Hue
    camera: [{ pose: pose([-0.25, 1.45, 3.9], [-0.45, 1.25, 0], [-2.5, 1.47, 0.55], 4), duration: 2.4 }],
    phone: { side: 'rechts', screen: 'hue' },
  },
  { // Levoit
    camera: [{ pose: pose([-0.6, 1.05, 3.2], [-0.6, 0.8, 0], [-1.45, 0.3, 0.8], 4), duration: 2.4 }],
    phone: { side: 'links', screen: 'vesync', y: '42%' },
  },
  { // Tapo-Stecker und Ventilator
    camera: [{ pose: pose([1.2, 1.3, 3.3], [1.1, 1.05, 0], [2.5, 0.95, 0.2], 4), duration: 2.6 }],
    phone: { side: 'rechts', screen: 'tapo' },
  },
  { // Pilz-Zelt
    camera: [{ pose: pose([1.6, 1.02, 2.85], [1.95, 0.82, 0.9], [2.35, 0.8, 1.65], 5), duration: 2.6 }],
    phone: { side: 'links', screen: 'zelt' },
  },
  { // Alexa: erst nah am Echo, dann zurück, damit Lampe und Ventilator im Bild sind
    camera: [
      { pose: pose([0.12, 1.2, 1.5], [0.3, 0.95, 0.1], [0.4, 0.86, 0.24], 6), duration: 2.2 },
      { at: 2.8, pose: TOTALE, duration: 2.2 },
    ],
  },
  { camera: [{ pose: TOTALE, duration: 2.0 }], phone: { side: 'links', screen: 'ordner', y: '77%' } }, // tief, damit die Lampe frei bleibt
  { camera: [{ pose: SHELF, duration: 1.7 }, { at: 3.6, pose: TOTALE, duration: 2.4 }] },
  { camera: [{ pose: TOTALE, duration: 0.1 }] }, // Klick 9: das Bild friert ein
];

// Stimmung je Schritt: 0 sonnig, 1 grau. Sie wird nie dunkel, nur kühler und blasser.
const MOOD = [0, 0, 0, 0, 0, 0.45, 0.5, 0.82, 1, 1];

// Zielzustand der Geräte. arrival: Sekunden nach dem Klick, bis die Datenspur am Gerät ankommt.
export function targets(step, t, arrival) {
  const after = (s, t0 = 0) => step > s || (step === s && t >= t0);
  return {
    mood: MOOD[step],
    hue: after(6, arrival.alexaLamp) ? 'amber' : after(2, arrival.hue) ? 'violet' : 'warm',
    levoit: after(3, arrival.levoit) ? 1 : 0,
    fan: after(4, arrival.tapo) && !after(6, arrival.alexaFan) ? 1 : 0,
    listening: step === 6 && t >= 0.5 ? 1 : 0,
    error: after(8, BREAK + 0.8) ? 1 : 0,
    candle: after(7, 2.6) ? 0 : 1,
    steam: after(7) ? 0 : 1,
    internet: after(8, BREAK) ? 0 : 1,
  };
}
