// Der Ablauf aller Szenen im Zimmer: pro Klick die Kamera, das Handy, die Sendungen und was die Geräte tun.
// Jeder Akt gehört zu einer Folie. "heute" ist Szene 1 nach szene-1-smart-home.md, die anderen Akte sind Besuche
// im selben Zimmer (szenen-im-zimmer.md).
import * as THREE from 'three';
import { OPEN, ARRIVED } from './flur.js';

const v = (p) => new THREE.Vector3(...p);

// focusOn: Punkt, auf den die Kamera scharf stellt. blur: größte Unschärfe in Pixeln bei 1080p, 0 = alles scharf.
// exposure: Belichtung. In der dunkleren Ecke am Regal belichtet die Kamera länger, wie eine echte.
const pose = (position, target, focusOn = target, blur = 0, exposure = 1) => ({ position: v(position), target: v(target), focusOn: v(focusOn), blur, exposure });

export const TOTALE = pose([0.2, 1.42, 4.95], [0.2, 1.12, 0]);
const SHELF = pose([1.0, 1.36, 1.0], [1.22, 1.2, 0.2], [1.15, 1.2, 0.27], 6);

export const BREAK = 1.8; // Sekunden nach Klick 8, bis das Internet ausfällt

// ---------- Sendungen ----------
// Eine Sendung ist eine Folge von Teilen (sendungen.js). name: unter diesem Namen steht ihre Ankunftszeit bereit.
// ab: Sekunden nach dem Klick. von: Station oder 'handy'. bleibt: liegt nach dem Ende weiter im Bild.
const WRAP = 2.35; // Sekunden, bis Zettel, Umschlag und Flieger gepackt sind

// Ausführlich: Zettel, Umschlag, Flieger, Flug, alles wieder auspacken
const lang = (name, ab, von, nach, funk, extra = {}) => ({
  name, ab, von, ...extra,
  parts: [['zettel'], ['umschlag'], ['falten', funk], ['flug', nach, 2.0], ['entfalten'], ['oeffnen'], ['abgeben']],
});
// Kurz: der fertige Flieger fliegt los und verschwindet im Gerät
const kurz = (name, ab, von, nach, funk, dauer = 1.5, extra = {}) => ({
  name, ab, von, ...extra,
  parts: [['erscheinen', funk], ['flug', nach, dauer], ['eintauchen']],
});

// ---------- Akt "heute": Szene 1 ----------
// camera: Posen in Folge, "at" in Sekunden nach dem Klick. "folie" ist die Pose direkt vor dem Monitor.
// phone: Seite, Bild aus assets/szene1/handy/ oder App aus apps.js, und Höhe der Mitte im Fenster.
const HEUTE = [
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
  { camera: [{ pose: TOTALE, duration: 0.1 }], frozen: true }, // Klick 9: das Bild friert ein
];

// ---------- Besuche im Zimmer ----------
// Jeder Besuch beginnt als Foto im Rahmen seiner Folie (frozen). Mit dem ersten Klick wächst das Foto auf die
// ganze Fläche. "back": so viele Sekunden nach dem letzten Klick friert das Bild wieder in den Rahmen ein.
const ruhe = (p) => ({ camera: [{ pose: p, duration: 0.1 }], frozen: true });

// Die Steckdose an der rechten Wand, daran der Ventilator
const STECKER = pose([1.8, 1.26, 1.3], [2.38, 0.96, 0.15], [2.3, 1.15, 0.29], 5, 1.6);
const REGAL = pose([1.3, 1.46, 1.3], [1.42, 1.3, 0.2], [1.3, 1.25, 0.25], 5, 1.45);
const RECHTS = pose([1.25, 1.34, 3.1], [1.55, 1.02, 0], [1.6, 1.2, 0.3], 0); // Regal, Steckdose und Ventilator
const LINKS = { side: 'links', screen: 'steckdose' };
const WG = pose([1.72, 1.24, 1.5], [2.4, 0.98, 0.15], [2.4, 1.05, 0.25], 0, 1.6); // nah an Steckdose und Ventilator

// "reise": Wie reist eine Nachricht? Zweimal derselbe Zettel im selben Umschlag, erst im gelben, dann im grünen Flieger.
const AUSLAGE = pose([0.2, 1.42, 4.95], [0.2, 1.3, 0], [0.2, 1.4, 4.33], 7);
const zumStecker = (at) => [{ pose: TOTALE, duration: 1.6, follow: 6 }, { at, pose: STECKER, duration: 2.3, follow: 5 }];
const REISE = [
  ruhe(TOTALE),
  { camera: zumStecker(1.2 + WRAP - 0.2), phone: LINKS, shipments: [lang('wlan', 1.2, 'handy', 'tapo', 'wlan')] },
  { camera: zumStecker(1.5 + WRAP - 0.2), phone: LINKS, shipments: [lang('thread', 1.5, 'handy', 'tapo', 'thread')] },
  { // Beide Hüllen liegen nebeneinander: gleicher Zettel, gleicher Umschlag, anderes Blatt
    camera: [{ pose: AUSLAGE, duration: 1.8 }],
    shipments: [
      { name: 'links', ab: 0.3, von: 'tapo', bleibt: true, parts: [['erscheinen', 'wlan'], ['flug', 'kamera:-0.2,0.01,0.62', 1.5], ['auslegen']] },
      { name: 'rechts', ab: 0.6, von: 'tapo', bleibt: true, parts: [['erscheinen', 'thread'], ['flug', 'kamera:0.2,0.01,0.62', 1.5], ['auslegen']] },
    ],
    back: 4.2,
  },
];

// "grenze": Vom WLAN ins Thread-Netz. Am Border Router bleibt der Umschlag zu, nur das Blatt wechselt.
const EIN = { zettel: 'ein', adresse: 'fd00::2a' };
const GRENZE = [
  ruhe(RECHTS),
  { camera: [{ pose: REGAL, duration: 2.6 }], phone: LINKS, signs: ['router'], card: 'grenze' },
  {
    camera: [{ pose: REGAL, duration: 1.0, follow: 5 }, { at: 5.3, pose: STECKER, duration: 1.9, follow: 5 }],
    phone: LINKS, signs: ['router'], card: 'grenze',
    shipments: [{
      name: 'ein', ab: 1.0, von: 'handy', ...EIN,
      parts: [['erscheinen', 'wlan'], ['flug', 'router', 1.5], ['entfalten'], ['halt', 0.9], ['falten', 'thread'], ['flug', 'tapo', 1.6], ['eintauchen']],
    }],
    back: 9.5,
  },
];

// "bruecke": Und die alten Geräte? Die Bridge öffnet den Umschlag und schreibt den Zettel neu.
const BRIDGE = pose([1.42, 1.44, 1.25], [1.38, 1.3, 0.2], [1.5, 1.3, 0.35], 5, 1.45);
const HALBNAH = pose([-0.3, 1.42, 4.1], [-0.55, 1.2, 0], [-2.0, 1.42, 1.0], 3);
const HUE_APP = { side: 'rechts', screen: 'bridge' };
const BRUECKE = [
  ruhe(TOTALE),
  {
    camera: [{ pose: BRIDGE, duration: 2.4, follow: 5 }], phone: HUE_APP, signs: ['bridge'],
    shipments: [{
      name: 'steckbrief', ab: 2.6, von: 'bridge', zettel: 'steckbrief', inhalt: 'zettel', zettelSkala: 1.9,
      parts: [['erscheinen', 'wlan'], ['flug', 'handy', 1.4], ['entfalten'], ['halt', 2.2], ['einziehen']],
    }],
  },
  {
    camera: [{ pose: BRIDGE, duration: 1.0, follow: 5 }, { at: 7.2, pose: HALBNAH, duration: 2.2, follow: 3 }],
    phone: HUE_APP, signs: ['bridge'],
    shipments: [{
      name: 'toggle', ab: 1.0, von: 'handy', zettel2: 'zigbee',
      parts: [['erscheinen', 'wlan'], ['flug', 'bridge', 1.4], ['entfalten'], ['oeffnen'], ['wenden'], ['falten', 'zigbee'], ['flug', 'lampe', 2.2], ['eintauchen']],
    }],
    back: 11.5,
  },
];

// "tuer": Wie kommt ein Gerät ins Netz? Der Flur vor der Wohnungstür (flur.js). Am Ende fährt die Kamera durch die Tür ins Zimmer.
const VOR_TUER = pose([0.82, 0.44, 6.72], [0.2, 0.42, 5.6], [0.1, 0.17, 5.9], 5);
const AM_PAKET = pose([0.56, 0.24, 6.3], [0.13, 0.17, 5.92], [0.12, 0.17, 5.9], 6);
const EINRICHTEN = { side: 'rechts', screen: 'einrichten' };
const vorTuer = { camera: [{ pose: VOR_TUER, duration: 2.0 }], phone: EINRICHTEN };
const TUER = [
  ruhe(VOR_TUER),
  { camera: [{ pose: AM_PAKET, duration: 2.0 }], phone: EINRICHTEN },
  vorTuer, vorTuer, vorTuer, vorTuer, vorTuer,
  { camera: [{ pose: VOR_TUER, duration: 1 }, { at: OPEN + 0.7, pose: TOTALE, duration: 3.6 }, { at: OPEN + 3.9, pose: WG, duration: 2.6 }], phone: EINRICHTEN, back: ARRIVED + 2.8 },
];

// "wg": Ein Gerät, mehrere Systeme. Zwei Handys, jedes stellt der Steckdose einen eigenen Hausausweis aus.
const APPLE = { side: 'links', screen: 'apple' };
const GOOGLE = { side: 'rechts', screen: 'google' };
const ausweis = (name, von, zettel, x) => ({
  name, ab: 1.3, von, zettel, inhalt: 'zettel', bleibt: true, zettelSkala: 2.1,
  parts: [['erscheinen', 'wlan'], ['flug', 'tapo', 1.5], ['entfalten'], ['halt', 0.5], ['ablegen', x, 0.1]],
});
const befehl = (von, zettel) => kurz('befehl', 1.0, von, 'tapo', 'wlan', 1.3, { zettel });
const bericht = (nach, ab) => kurz('bericht', ab, 'tapo', nach, 'wlan', 1.2);
const WG_STEPS = [
  ruhe(WG),
  { camera: [{ pose: WG, duration: 1 }], phone: APPLE, shipments: [ausweis('a', 'handy', 'fabricA', -0.07)] },
  {
    camera: [{ pose: WG, duration: 1 }], phone: APPLE, phone2: GOOGLE,
    shipments: [{ name: 'code', ab: 1.2, von: 'handy', zettel: 'code', inhalt: 'zettel', zettelSkala: 1.5, parts: [['zettel'], ['halt', 0.5], ['flug', 'handy2', 1.5], ['halt', 0.4], ['einziehen']] }],
  },
  { camera: [{ pose: WG, duration: 1 }], phone: APPLE, phone2: GOOGLE, shipments: [ausweis('b', 'handy2', 'fabricB', 0.18)] },
  { camera: [{ pose: WG, duration: 1 }], phone: APPLE, phone2: GOOGLE, shipments: [befehl('handy', 'ein'), bericht('handy2', 2.7)] },
  { camera: [{ pose: SHELF, duration: 1.7 }, { at: 3.4, pose: WG, duration: 2.2 }], phone: APPLE, phone2: GOOGLE },
  { camera: [{ pose: WG, duration: 1 }], phone: APPLE, phone2: GOOGLE, shipments: [befehl('handy2', 'aus'), bericht('handy', 2.7)], back: 7 },
];

// "antwort": Kommt jetzt Ordnung ins Smart Home? Das graue Foto vom Ende von Szene 1 wird lebendig.
const ALLE = { side: 'rechts', screen: 'alle' };
const ANTWORT = [
  ruhe(TOTALE),
  {
    camera: [{ pose: TOTALE, duration: 1 }], phone: ALLE,
    shipments: [
      kurz('levoit', 2.4, 'handy', 'levoit', 'wlan', 1.7),
      kurz('tapo', 3.3, 'handy', 'tapo', 'wlan', 1.1),
      kurz('zurBridge', 4.2, 'handy', 'bridge', 'wlan', 1.2),
      kurz('lampe', 4.2 + 1.75, 'bridge', 'lampe', 'zigbee', 1.9, { inhalt: 'zettel' }),
    ],
  },
  { // Die Bridge steht noch im Regal, das Zelt funkt weiter über MQTT, die Internet-LED ist rot
    camera: [{ pose: SHELF, duration: 2.2 }], phone: { side: 'links', screen: 'alle' },
    shipments: [
      kurz('zurBridge', 2.6, 'handy', 'bridge', 'wlan', 1.2),
      kurz('lampe', 2.6 + 1.75, 'bridge', 'lampe', 'zigbee', 1.9, { inhalt: 'zettel' }),
    ],
  },
  { camera: [{ pose: TOTALE, duration: 2.2 }], back: 3.2 },
];

// Jeder Akt: Rahmen für das eingefrorene Bild und Schritte. Schritt = Anzahl der gezeigten Fragmente.
export const ACTS = {
  heute: { picture: 'szene-1-standbild', steps: HEUTE },
  reise: { picture: 'bild-reise', steps: REISE },
  grenze: { picture: 'bild-grenze', steps: GRENZE },
  bruecke: { picture: 'bild-bruecke', steps: BRUECKE },
  tuer: { picture: 'bild-tuer', steps: TUER },
  wg: { picture: 'bild-wg', steps: WG_STEPS },
  antwort: { picture: 'bild-antwort', steps: ANTWORT },
};

// Schilder an der Regalkante unter einem Gerät: Text, Ort und Breite in Metern
export const SIGNS = {
  router: { text: 'Thread Border Router', at: [1.15, 1.115, 0.39], size: 0.3 },
  bridge: { text: 'Hue Bridge', at: [1.52, 1.115, 0.39], size: 0.17 },
};

// Stimmung je Schritt: 0 sonnig, 1 grau. Sie wird nie dunkel, nur kühler und blasser.
const MOOD = [0, 0, 0, 0, 0, 0.45, 0.5, 0.82, 1, 1];

// Zielzustand der Geräte. arrival: Sekunden nach dem Klick, bis die Datenspur am Gerät ankommt.
// landed[schritt][name]: dasselbe für die Sendungen des Akts.
export function targets(act, step, t, arrival, landed) {
  const after = (s, t0 = 0) => step > s || (step === s && t >= t0);
  // Das Zimmer zwischen den Besuchen: alles aus, das Internet läuft. Von Besuch zu Besuch reißt der Himmel weiter auf.
  // Werte um 0,6 meidet die Stimmung: dort ist die Sonne schon weg und der Himmel noch nicht hell.
  const quiet = { mood: 0.95, hue: 'aus', levoit: 0, fan: 0, listening: 0, error: 0, candle: 0, steam: 0, internet: 1 };
  switch (act) {
    case 'reise':
      return { ...quiet, fan: after(1, landed[1].wlan) && !after(2, landed[2].thread) ? 1 : 0 };
    case 'grenze':
      return { ...quiet, mood: 0.88, fan: after(2, landed[2].ein) ? 1 : 0 };
    case 'tuer':
      return { ...quiet, mood: 0.42 };
    case 'wg':
      return { ...quiet, mood: 0.42, fan: after(4, landed[4].befehl) && !after(6, landed[6].befehl) ? 1 : 0, internet: after(5, 1.9) ? 0 : 1 };
    case 'bruecke':
      return { ...quiet, mood: 0.3, hue: after(2, landed[2].toggle) ? 'warm' : 'aus' };
    case 'antwort': {
      if (step === 0) return targets('heute', 9, 1e3, arrival);
      // Die Sonne kommt zurück, die Kerze brennt wieder. Das Internet bleibt weg, und alles läuft trotzdem.
      // Die Lampe wechselt erst die Farbe wie in Szene 1, am Ende leuchtet sie warm
      return {
        mood: 0, candle: 1, steam: 1, internet: 0, error: 0, listening: 0,
        hue: after(2, landed[2].lampe) ? 'warm' : after(1, landed[1].lampe) ? 'violet' : 'amber',
        levoit: after(1, landed[1].levoit) ? 1 : 0,
        fan: after(1, landed[1].tapo) ? 1 : 0,
      };
    }
  }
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

// Zustand der App auf einem Handy: Wörter, auf die das CSS der Apps hört (apps.js).
// "tipp": Fingertipp auf den Schalter, "an": Schalter ein, "da": das Gerät ist in der App angekommen.
export function phoneState(act, step, t, landed, name) {
  const after = (s, t0 = 0) => step > s || (step === s && t >= t0);
  const wort = (bedingung, w) => (bedingung ? w : '');
  if (name === 'karte') return wort(act === 'grenze' && after(2, 4.9), 'thread'); // der Umschlag bekommt sein grünes Blatt
  switch (act) {
    case 'reise':
      return [wort((step === 1 && t > 1.0) || (step === 2 && t > 1.3), 'tipp'), wort(after(1, landed[1].wlan) && !after(2, landed[2].thread), 'an')].join(' ');
    case 'grenze':
      return [wort(step === 2 && t > 0.7, 'tipp'), wort(after(2, landed[2].ein), 'an')].join(' ');
    case 'bruecke':
      return [wort(after(1, landed[1].steckbrief - 0.2), 'da'), wort(step === 2 && t > 0.7, 'tipp'), wort(after(2, landed[2].toggle), 'an')].join(' ');
    case 'wg': {
      const eigener = name === 'handy' ? 4 : 6; // Schritt, in dem dieses Handy selbst schaltet
      const an = after(4, name === 'handy' ? landed[4].befehl : landed[4].bericht) && !after(6, name === 'handy' ? landed[6].bericht : landed[6].befehl);
      const da = name === 'handy' ? after(1, landed[1].a) : after(3, landed[3].b);
      return [wort(da, 'da'), wort(step === eigener && t > 0.7, 'tipp'), wort(an, 'an'), wort(name === 'handy' && step === 2, 'koppeln'), wort(after(5, 1.9), 'offline')].join(' ');
    }
    case 'tuer': { // die Anzeige wechselt, sobald im Flur der Schritt zu sehen war
      const wechsel = [0, 3.0, 1.2, 1.9, 3.4, 1.9, 1.9, 1.2][step];
      return `p${step > 0 && t < wechsel ? step - 1 : step}`;
    }
    case 'antwort':
      return [wort(after(1, landed[1].lampe), 'an'), wort(after(1, landed[1].levoit), 'an2'), wort(after(1, landed[1].tapo), 'an3'),
        wort(step === 1 && t > 2.1, 'tipp2'), wort(step === 1 && t > 3.0, 'tipp3'), wort((step === 1 && t > 3.9) || (step === 2 && t > 2.3), 'tipp'), 'offline'].join(' ');
  }
  return '';
}

// Welchen Fahrplan die Datenspuren zeigen. Außerhalb von Szene 1 gibt es nur die Spur des Pilz-Zelts am Ende.
export const traceStep = (act, step) => (act === 'heute' ? step : act === 'antwort' ? (step === 0 ? 9 : 'lokal') : -1);
