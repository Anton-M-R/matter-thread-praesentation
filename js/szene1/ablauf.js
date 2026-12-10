// Der Ablauf aller Szenen im Zimmer: pro Klick die Kamera, das Handy, die Sendungen und was die Geräte tun.
// Jeder Akt gehört zu einer Folie. "heute" ist Szene 1 nach szene-1-smart-home.md, die anderen Akte sind Besuche
// im selben Zimmer (szenen-im-zimmer.md).
import * as THREE from 'three';
import { OPEN, ARRIVED, PLUG } from './flur.js';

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
const LANGSAM = 1.6;
const zumStecker = (at, duration = 2.3) => [{ pose: TOTALE, duration: 1.6, follow: 6 }, { at, pose: STECKER, duration, follow: 5 }];
const REISE = [
  ruhe(TOTALE),
  // Beim ersten Mal läuft das Packen langsam, damit man jede Hülle sieht. Beim zweiten Mal kennt man es schon.
  { camera: zumStecker(1.2 + WRAP * LANGSAM - 0.2, 2.3 * LANGSAM), phone: LINKS, shipments: [lang('wlan', 1.2, 'handy', 'tapo', 'wlan', { tempo: LANGSAM })] },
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

// "tuer": Wie kommt ein Gerät ins Netz? Der Flur vor der Wohnungstür (flur.js). Die Tür steht für das Heimnetz.
// Alles läuft zwischen der Steckdose auf ihrem Paket und dem Handy. Am Ende schließt der Schlüssel die Tür auf.
const plug = (x, y, z) => [PLUG.x + x, PLUG.y + y, PLUG.z + z];
const VOR_TUER = pose([0.98, 0.62, 7.05], [0.3, 0.6, 5.5], plug(0, 0, 0), 4);
const AM_QR = pose(plug(0.33, 0.07, 0.24), plug(0.1, 0.01, 0), plug(0.04, 0, 0), 6);
const EINRICHTEN = { side: 'rechts', screen: 'einrichten' };
const vorTuer = (shipments = []) => ({ camera: [{ pose: VOR_TUER, duration: 2.2, follow: 4 }], phone: EINRICHTEN, shipments });
const zeigeCode = (name, von, zettelSkala) => ({ name, ab: 0.3, von, zettel: 'geheim', inhalt: 'zettel', zettelSkala, parts: [['zettel'], ['halt', 1.0], ['verschwinden']] });
const TUER = [
  ruhe(VOR_TUER),
  { // 1: Das Handy liest den QR-Code. Was darin steht, wandert als Zettel zum Handy.
    camera: [{ pose: AM_QR, duration: 2.0, follow: 6 }], phone: EINRICHTEN,
    shipments: [{ name: 'code', ab: 2.7, von: 'qr', zettel: 'setup', inhalt: 'zettel', zettelSkala: 1.2, parts: [['zettel'], ['halt', 0.5], ['flug', 'handy', 1.3], ['halt', 1.8], ['einziehen']] }],
  },
  // 2: Bluetooth. Die Steckdose meldet sich mit einem blauen Flieger.
  vorTuer([{ name: 'neu', ab: 1.4, von: 'stecker', zettel: 'neu', inhalt: 'zettel', zettelSkala: 1.5, parts: [['erscheinen', 'bluetooth'], ['flug', 'handy', 1.6], ['entfalten'], ['halt', 1.8], ['einziehen']] }]),
  // 3: Beide zeigen denselben Code. Daraus wächst der Schlauch (flur.js).
  vorTuer([zeigeCode('codeHandy', 'handy', 1.3), zeigeCode('codeStecker', 'stecker', 2.4)]),
  vorTuer(), vorTuer(), vorTuer(), // 4 bis 6: Zertifikat, Hausausweis und Schlüssel reisen durch den Schlauch
  { // 7: Der Schlüssel schließt auf, die Kamera folgt der Steckdose durch die Tür an ihren Platz
    camera: [{ pose: VOR_TUER, duration: 1 }, { at: OPEN + 1.5, pose: TOTALE, duration: 3.4 }, { at: OPEN + 4.5, pose: WG, duration: 2.4 }],
    phone: EINRICHTEN, back: ARRIVED + 2.8,
  },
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

// ---------- Die Wohnung von oben (wohnung.js) ----------
// Die Kamera steigt vom Fenster durch die Decke und sieht die Wohnung von oben. "netz": was vom Funknetz zu sehen ist.
const G = 2.5; // ab diesem Abstand zur Kamera wächst das Papier mit, damit es von oben lesbar bleibt
const FENSTER = pose([-0.78, 1.74, 1.36], [-1.36, 1.7, 0], [-1.3, 1.9, 0.1], 5, 0.82);
const UEBER_ZIMMER = pose([0.3, 10.6, 9.7], [0.3, 0, 3.9], [0.3, 1, 4.2], 7, 1.25); // Zimmer und Flur
const OBEN = pose([2.8, 13.6, 10.9], [2.8, 0, 4.05], [2.8, 0.8, 4.4], 7, 1.25);    // die ganze Wohnung
const oben = (p = OBEN) => [{ pose: p, duration: 1.4, follow: 7 }];
const pin = (an, text, versatz) => ({ an, text, art: 'pin', versatz });
const rolle = (an, text, versatz = [0, 0.35, 1.12]) => ({ an, text, art: 'rolle', versatz, hoch: 0.36 });
const schlaf = (an, zeiten) => ({ an, text: 'zZ', art: 'schlaf', versatz: [0.2, 0.2, 0.12], hoch: 0.34, immer: true, zeiten });
const IMMER = [[0, Infinity]];

// "fenster": Der Fensterkontakt funkt nur kurz. Er meldet "Fenster offen" an seinen Router im Flur und schläft wieder.
// Die Bestätigung wartet am Router, bis der Kontakt mit einem Data Poll nachfragt.
const SENDEN = 1.3 + WRAP;          // Sekunden nach Klick 1, bis der Flieger am Fenster abhebt
const GELANDET = SENDEN + 3.2;      // dann ist er an der Steckdose im Flur
const WARTET = 8.2 + 0.3 + 2.2;     // dann liegt die Bestätigung am Router bereit
const AM_FENSTER = [0, 0.8, -0.3]; // das Schild steht über dem Fenster, davor ist Platz für das Papier
const FENSTER_PINS = [pin('kontakt', 'Fensterkontakt', AM_FENSTER), pin('flur', 'Thread-Router', [0.2, 0.35, 0.75])];
const FENSTERAKT = [
  { ...ruhe(FENSTER), netz: { zeichen: [schlaf('kontakt', IMMER)] } },
  {
    camera: [{ pose: FENSTER, duration: 1, follow: 5 }, { at: SENDEN - 0.3, pose: UEBER_ZIMMER, duration: 3.6, follow: 7 }],
    card: 'funk',
    shipments: [
      { name: 'offen', ab: 1.3, von: 'kontakt', zettel: 'offen', adresse: 'fd00::7c', gross: G, parts: [['zettel'], ['umschlag'], ['falten', 'thread'], ['flug', 'flur', 3.2], ['eintauchen']] },
      { name: 'bestaetigung', ab: 8.2, von: 'wohn', bleibt: true, bis: 1, gross: G, parts: [['erscheinen', 'thread'], ['flug', 'flur', 2.2]] },
    ],
    netz: {
      offen: 0.3, led: [[1.2, SENDEN + 0.4]], wach: ['flur'],
      zeichen: [schlaf('kontakt', [[0, 0.9], [SENDEN + 0.8, Infinity]]), ...FENSTER_PINS, { an: 'flur', text: 'wartet', art: 'rolle', versatz: [0.1, 1.6, -0.45], hoch: 0.42, von: WARTET }],
      wellen: [{ at: SENDEN, von: 'kontakt', radius: 2.4 }, { at: GELANDET, von: 'flur', radius: 1.5 }, { at: WARTET, von: 'flur', radius: 1.5 }],
    },
  },
  {
    camera: oben(UEBER_ZIMMER), card: 'funk',
    shipments: [
      { name: 'poll', ab: 0.4, von: 'kontakt', gross: G, parts: [['erscheinen', 'thread'], ['flug', 'flur', 1.4], ['eintauchen']] },
      { name: 'antwort', ab: 0, von: 'flur', zettel: 'bestaetigung', adresse: 'fd00::51', gross: G, parts: [['wartet', 'thread', 2.5, 'wohn'], ['flug', 'kontakt', 1.8], ['entfalten'], ['oeffnen'], ['halt', 1.0], ['abgeben']] },
    ],
    netz: {
      offen: true, led: [[0.2, 7.2]], wach: ['flur'],
      zeichen: [schlaf('kontakt', [[0, 0.2], [7.6, Infinity]]), ...FENSTER_PINS,
        { an: 'kontakt', text: 'Liegt etwas für mich bereit?', art: 'blase', versatz: [1.2, 0.5, 1.3], von: 0.3, bis: 3.4 },
        { an: 'flur', text: 'Data Poll', art: 'rolle', versatz: [0.1, 1.6, -0.45], hoch: 0.42, von: 1.9, bis: 3.4 }],
      wellen: [{ at: 0.4, von: 'kontakt', radius: 2.4 }, { at: 2.1, von: 'flur', radius: 1.5 }],
    },
  },
  { camera: oben(UEBER_ZIMMER), netz: { offen: true, wach: ['flur'], zeichen: [schlaf('kontakt', IMMER), ...FENSTER_PINS] }, back: 0.6 },
];

// Weg einer Nachricht über mehrere Funkstrecken: An jedem Router hält der Flieger kurz und fliegt weiter.
const STRECKE = 1.5, HOP = 0.5;
const route = (name, ab, weg, funk = 'thread', extra = {}) => ({
  name, ab, von: weg[0], gross: G, ...extra,
  parts: [['erscheinen', funk], ...weg.slice(1).flatMap((ziel, i, rest) => [['flug', ziel, STRECKE], i < rest.length - 1 ? ['hop'] : ['eintauchen']])],
});
const ankunft = (ab, i) => ab + 0.3 + (i + 1) * STRECKE + i * HOP; // dann erreicht die Nachricht ihr Ziel Nummer i
const wellen = (ab, weg, extra = {}) => [{ at: ab + 0.2, von: weg[0], radius: 2.0, ...extra }, ...weg.slice(1).map((von, i) => ({ at: ankunft(ab, i), von, radius: 1.6, ...extra }))];

// "mesh": Ein zweiter Funkweg durch die Küche. Erst Fenster, Flur, Wohnzimmer. Dann fällt die direkte Strecke aus.
const ROUTER = ['flur', 'kueche', 'wohn'];
const MESH_PINS = [pin('kontakt', 'Fensterkontakt', AM_FENSTER), pin('flur', 'Steckdose'), pin('kueche', 'Router', [-0.75, 0.35, 0.35]), pin('wohn', 'Router', [-0.8, 0.35, 0.3])];
const ROLLEN = [rolle('kontakt', 'Endgerät', [0, 0.6, 0.02]), rolle('flur', 'Thread-Router')];
const DIREKT = ['kontakt', 'flur', 'wohn'], UMWEG = ['kontakt', 'flur', 'kueche', 'wohn'];
const STRECKEN = [['kontakt', 'flur', 'weg'], ['flur', 'wohn', 'weg'], ['flur', 'kueche', 'frei'], ['kueche', 'wohn', 'frei']];
const MESH = [
  { ...ruhe(OBEN), netz: { raeume: true, wach: ROUTER, zeichen: MESH_PINS, linien: STRECKEN } },
  {
    camera: oben(), shipments: [route('offen', 1.2, DIREKT)],
    netz: { raeume: true, wach: ROUTER, zeichen: [...MESH_PINS, ...ROLLEN], linien: STRECKEN, offen: 0.2, led: [[0.9, 2.0]], wellen: wellen(1.2, DIREKT) },
  },
  {
    camera: oben(), shipments: [route('offen', 1.6, UMWEG)],
    netz: {
      raeume: true, wach: ROUTER, zeichen: [...MESH_PINS, ...ROLLEN], offen: true, led: [[1.3, 2.4]], wellen: wellen(1.6, UMWEG),
      linien: [['kontakt', 'flur', 'weg'], ['flur', 'wohn', 'tot'], ['flur', 'kueche', 'weg', 0.5], ['kueche', 'wohn', 'weg', 1.0]],
    },
    back: ankunft(1.6, 2) + 1.6,
  },
];

// "stern": Stern und Mesh im Vergleich. Das Bild ist geteilt (split): links dieselbe Wohnung als Stern um eine Zentrale,
// rechts als Thread-Mesh. "seite" 1 ist nur links zu sehen, "seite" 2 nur rechts.
const TEILUNG = pose([2.8, 19.4, 15.9], [2.8, 0, 6.4], [2.8, 0.8, 4.6], 7, 1.25);
const links = (item) => (Array.isArray(item) ? [item[0], item[1], item[2], item[3] ?? 0, 1] : { ...item, seite: 1 });
const rechts = (item) => (Array.isArray(item) ? [item[0], item[1], item[2], item[3] ?? 0, 2] : { ...item, seite: 2 });
const LAMPE_PIN = pin('wohnlampe', 'Lampe', [-0.75, 0.3, 0.35]);
const STERN_PINS = [
  ...[pin('schalter', 'Schalter', [0.5, 0.3, 0.6]), LAMPE_PIN, pin('zentrale', 'Zentrale', [0.2, 0.3, 0.7]), pin('kontakt', 'Fensterkontakt', AM_FENSTER)].map(links),
  ...[pin('schalter', 'Schalter', [0.5, 0.3, 0.6]), LAMPE_PIN, pin('flur', 'Router im Flur', [0.3, 0.3, 0.75]), pin('kueche', 'Router in der Küche', [-1.5, 0.35, 0.35])].map(rechts),
];
const sternNetz = (linienLinks, linienRechts, extra = {}) => ({
  wach: ['flur', 'kueche'], wachSeite: 2, zeichen: STERN_PINS,
  linien: [['schalter', 'zentrale', 'wlan'], ['zentrale', 'kontakt', 'frei'], ...linienLinks].map(links).concat([['schalter', 'flur', 'weg'], ...linienRechts].map(rechts)),
  ...extra,
});
const UEBER_KUECHE = ['schalter', 'flur', 'kueche', 'wohnlampe'];
const LICHT_AN = ankunft(0.5, 2);
const STERN = [
  { ...ruhe(TEILUNG), split: true, card: 'teilung', netz: sternNetz([['zentrale', 'wohnlampe', 'wlan']], [['flur', 'wohnlampe', 'weg'], ['flur', 'kueche', 'frei'], ['kueche', 'wohnlampe', 'frei']]) },
  { // 1: Auf beiden Seiten fällt die direkte Strecke zur Lampe aus
    camera: oben(TEILUNG), split: true, card: 'teilung',
    netz: sternNetz([['zentrale', 'wohnlampe', 'tot']], [['flur', 'wohnlampe', 'tot'], ['flur', 'kueche', 'frei'], ['kueche', 'wohnlampe', 'frei']]),
  },
  { // 2: Beide Schalter werden gedrückt. Links fällt der Befehl an der Lücke herunter, rechts kommt er über die Küche an.
    camera: oben(TEILUNG), split: true, card: 'teilung',
    shipments: [
      { name: 'stern', ab: 0.5, von: 'schalter', gross: G, seite: 1, parts: [['erscheinen', 'wlan'], ['flug', 'zentrale', STRECKE], ['hop'], ['flug', 'luecke', 1.2], ['fallen']] },
      route('mesh', 0.5, UEBER_KUECHE, 'thread', { seite: 2 }),
    ],
    netz: sternNetz([['zentrale', 'wohnlampe', 'tot']], [['flur', 'wohnlampe', 'tot'], ['flur', 'kueche', 'weg', 1.6], ['kueche', 'wohnlampe', 'weg', 3.6]], {
      licht: LICHT_AN,
      wellen: [...wellen(0.5, ['schalter', 'zentrale'], { farbe: 'wlan', seite: 1 }), ...wellen(0.5, UEBER_KUECHE, { seite: 2 })],
    }),
    back: LICHT_AN + 2.6,
  },
];

// "finden": Wie finden sich Geräte? Im WLAN fragt der Controller alle. Im Thread-Mesh würde das jeden Sensor wecken,
// deshalb meldet sich jedes Gerät einmal beim Border Router an, und der antwortet für sie.
const SENSOREN = ['kontakt', 'tuerkontakt', 'thermo', 'kuechenkontakt'];
const SENSOR_VERSATZ = { kontakt: [0, 0.3, 0.5], tuerkontakt: [0.45, 0.3, -0.35], thermo: [0.55, 0.3, 0], kuechenkontakt: [-0.6, 0.3, 0.1] };
const batterie = (art = 'batterie') => SENSOREN.map((an) => ({ an, art, versatz: SENSOR_VERSATZ[an], hoch: 0.34 }));
const schlafen = (zeiten = IMMER) => SENSOREN.map((an) => ({ ...schlaf(an, zeiten), versatz: SENSOR_VERSATZ[an].map((v, i) => v + [0.42, 0.1, -0.3][i]), immer: false }));
const FINDEN_PINS = [
  pin('laptop', 'Controller', [-0.2, 0.3, 0.6]), pin('tv', 'Fernseher', [0, 0.3, 0.75]), pin('drucker', 'Drucker', [0.35, 0.3, 0.6]),
  pin('levoit', 'Luftreiniger'), pin('flurlampe', 'Lampe', [-0.45, 0.3, 0.6]), pin('router', 'Border Router', [0, 0.3, 0.7]),
];
const THREAD = ['flur', 'kueche', 'wohn'];
const FRAGE = { an: 'laptop', text: 'an alle: Wo ist 8FC7…?', art: 'gelb', versatz: [-0.2, 1.2, -0.55] };
const SRP = SENSOREN.map((von, i) => ({ name: `srp${i}`, ab: 0.4 + 0.35 * i, von, gross: G, parts: [['erscheinen', 'thread'], ['flug', 'router', 1.7], ['eintauchen']] }));
export const EINGETRAGEN = SRP.map((s) => s.ab + 0.3 + 1.7); // dann steht das Gerät im Telefonbuch
const FINDEN = [
  { ...ruhe(OBEN), netz: { raeume: true, wach: THREAD, zeichen: [...FINDEN_PINS, ...batterie(), ...schlafen()] } },
  { // 1: WLAN. Die Frage geht an alle, nur die Lampe antwortet.
    camera: oben(), shipments: [{ name: 'ich', ab: 2.5, von: 'flurlampe', gross: G, parts: [['erscheinen', 'wlan'], ['flug', 'laptop', 1.5], ['eintauchen']] }],
    netz: {
      raeume: true, wach: THREAD,
      zeichen: [...FINDEN_PINS, ...batterie(), ...schlafen(), { ...FRAGE, von: 0.2 },
        ...['tv', 'drucker', 'levoit'].map((an, i) => ({ an, text: '?', art: 'frage', versatz: [0.1, 1.1, -0.4], von: 1.3 + 0.15 * i })),
        { an: 'flurlampe', text: 'Ich! fd00::12', art: 'blase', versatz: [-0.3, 1.2, -0.5], von: 2.2 }],
      wellen: [0.2, 0.55, 0.9].map((at) => ({ at, von: 'laptop', farbe: 'wlan', radius: 12, dauer: 2.0 })),
    },
  },
  { // 2: derselbe Ruf im Thread-Mesh. Jeder Router reicht ihn weiter, jeder Sensor wacht auf und verliert Batterie.
    camera: oben(),
    netz: {
      raeume: true, wach: THREAD,
      zeichen: [...FINDEN_PINS, ...SENSOREN.map((an) => ({ an, art: 'batterie', versatz: SENSOR_VERSATZ[an], hoch: 0.34, bis: 2.3 })), ...SENSOREN.map((an) => ({ an, art: 'leer', versatz: SENSOR_VERSATZ[an], hoch: 0.34, von: 2.3 })),
        ...schlafen([[0, 1.5]]), ...SENSOREN.map((an, i) => ({ an, text: '!', art: 'warnung', versatz: SENSOR_VERSATZ[an].map((v, k) => v + [0.42, 0.1, -0.3][k]), hoch: 0.36, von: 1.7 + 0.1 * i }))],
      wellen: [{ at: 0.2, von: 'router', farbe: 'orange', radius: 5.5, dauer: 1.4 }, ...THREAD.map((von, i) => ({ at: 0.9 + 0.25 * i, von, farbe: 'orange', radius: 4.2, dauer: 1.4 }))],
    },
  },
  { // 3: Jedes Gerät meldet sich einmal beim Border Router an (SRP).
    camera: oben(), card: 'buch', shipments: SRP,
    netz: { raeume: true, wach: THREAD, zeichen: [...FINDEN_PINS, ...batterie(), ...schlafen([[3.2, Infinity]])], wellen: EINGETRAGEN.map((at) => ({ at, von: 'router', radius: 1.3 })) },
  },
  { // 4: Der Border Router antwortet aus seinem Telefonbuch. Die Sensoren schlafen weiter.
    camera: oben(), card: 'buch',
    shipments: [
      { name: 'frage', ab: 0.5, von: 'laptop', gross: G, parts: [['erscheinen', 'wlan'], ['flug', 'router', 1.6], ['eintauchen']] },
      { name: 'antwort', ab: 3.1, von: 'router', zettel: 'antwort', inhalt: 'zettel', zettelSkala: 1.7, gross: G, parts: [['erscheinen', 'wlan'], ['flug', 'laptop', 1.6], ['entfalten'], ['halt', 2.2], ['abgeben']] },
    ],
    netz: { raeume: true, wach: THREAD, zeichen: [...FINDEN_PINS, ...batterie(), ...schlafen(), { an: 'laptop', text: 'Wo ist 8FC7…?', art: 'gelb', versatz: [-0.2, 1.2, -0.55], von: 0.2, bis: 2.6 }], wellen: [{ at: 2.4, von: 'router', radius: 1.3 }] },
    back: 9.2,
  },
];
export const TREFFER = 2.4; // Sekunden nach Klick 4, bis der Border Router den Eintrag gefunden hat

// Jeder Akt: Rahmen für das eingefrorene Bild und Schritte. Schritt = Anzahl der gezeigten Fragmente.
export const ACTS = {
  heute: { picture: 'szene-1-standbild', steps: HEUTE },
  reise: { picture: 'bild-reise', steps: REISE },
  grenze: { picture: 'bild-grenze', steps: GRENZE },
  bruecke: { picture: 'bild-bruecke', steps: BRUECKE },
  tuer: { picture: 'bild-tuer', steps: TUER },
  wg: { picture: 'bild-wg', steps: WG_STEPS },
  fenster: { picture: 'bild-fenster', steps: FENSTERAKT },
  mesh: { picture: 'bild-mesh', steps: MESH },
  stern: { picture: 'bild-stern', steps: STERN },
  finden: { picture: 'bild-finden', steps: FINDEN },
};

// Schilder an der Regalkante unter einem Gerät: Text, Ort und Breite in Metern
export const SIGNS = {
  router: { text: 'Thread Border Router', at: [1.15, 1.115, 0.39], size: 0.3 },
  bridge: { text: 'Hue Bridge', at: [1.52, 1.115, 0.39], size: 0.17 },
};

// Stimmung je Schritt: 0 sonnig, 1 grau. Sie kippt langsam, von Klick zu Klick ziehen mehr Wolken auf.
// Sie wird nie dunkel, nur kühler und blasser. Am Ende regnet es.
const MOOD = [0, 0, 0.1, 0.2, 0.32, 0.46, 0.6, 0.82, 1, 1];

// Zielzustand der Geräte. arrival: Sekunden nach dem Klick, bis die Datenspur am Gerät ankommt.
// landed[schritt][name]: dasselbe für die Sendungen des Akts.
export function targets(act, step, t, arrival, landed) {
  const after = (s, t0 = 0) => step > s || (step === s && t >= t0);
  // Das Zimmer zwischen den Besuchen: alles aus, das Internet läuft. Von Besuch zu Besuch lässt der Regen nach,
  // und der Himmel reißt weiter auf.
  const quiet = { mood: 0.95, rain: 0, hue: 'aus', levoit: 0, fan: 0, listening: 0, error: 0, candle: 0, steam: 0, internet: 1 };
  switch (act) {
    case 'reise':
      return { ...quiet, rain: 0.7, fan: after(1, landed[1].wlan) && !after(2, landed[2].thread) ? 1 : 0 };
    case 'grenze':
      return { ...quiet, mood: 0.88, rain: 0.3, fan: after(2, landed[2].ein) ? 1 : 0 };
    case 'tuer':
      return { ...quiet, mood: 0.42 };
    case 'wg':
      return { ...quiet, mood: 0.42, fan: after(4, landed[4].befehl) && !after(6, landed[6].befehl) ? 1 : 0, internet: after(5, 1.9) ? 0 : 1 };
    case 'bruecke':
      return { ...quiet, mood: 0.12, hue: after(2, landed[2].toggle) ? 'warm' : 'aus' };
    // Von oben bleibt die Sonne weg: Sie schiene sonst ohne Schatten in die Räume ohne Decke.
    case 'fenster':
    case 'mesh':
    case 'stern':
      return { ...quiet, mood: 0.9, rain: 0.3 };
    case 'finden':
      return { ...quiet, mood: 0.8 };
  }
  return {
    mood: MOOD[step],
    rain: after(8) ? 1 : after(7, 1.2) ? 0.4 : 0, // erst einzelne Tropfen, dann kräftiger Regen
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
  if (name === 'karte') { // Karten über der Szene (apps.js)
    if (act === 'fenster') return [wort(after(1, 0.05), 's1'), wort(after(2, 0.05), 's2')].join(' '); // die Spur zeichnet sich mit
    if (act === 'finden') return [...EINGETRAGEN.map((t0, i) => wort(after(3, t0), `r${i + 1}`)), wort(after(4, TREFFER), 'treffer')].join(' ');
    return wort(act === 'grenze' && after(2, 4.9), 'thread'); // der Umschlag bekommt sein grünes Blatt
  }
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
      const wechsel = [0, 5.3, 4.0, 3.8, 3.9, 1.0, 3.0, 2.3][step];
      return `p${step > 0 && t < wechsel ? step - 1 : step}`;
    }
  }
  return '';
}

// Welchen Schritt von Szene 1 die Datenspuren zeigen. Außerhalb von Szene 1 gibt es keine Spuren.
export const traceStep = (act, step) => (act === 'heute' ? step : -1);
