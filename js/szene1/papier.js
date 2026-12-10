// Papier für die Sendungen: der Zettel (Matter), der Umschlag (IPv6) und das Blatt, das sich zum Flieger faltet (Funk).
// Die Farben sind die der Office-Formen auf den Folien: Matter blau, IPv6 grau, WLAN gelb, Thread grün, Zigbee orange.
import * as THREE from 'three';
import { textur } from '../modelle/teile.js';

export const FUNK = {
  wlan: { farbe: '#FFC40A', name: 'WLAN' },
  thread: { farbe: '#6CBB3C', name: 'Thread' },
  zigbee: { farbe: '#FF7B22', name: 'Zigbee' },
  bluetooth: { farbe: '#3D8BEA', name: 'Bluetooth' },
};
const SCHRIFT = 'Calibri, Carlito, sans-serif';

// Feine Flecken wie Papierfasern, bei jedem Laden gleich
function fasern(g, w, h, anzahl = 1400) {
  let s = 11;
  const zufall = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < anzahl; i++) {
    g.fillStyle = zufall() < 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.05)';
    g.fillRect(zufall() * w, zufall() * h, 1 + zufall() * 5, 1 + zufall() * 2);
  }
}

// envMapIntensity: Das Papier bekommt sein Licht fast nur aus der Umgebung. Mit 1 wäre weißes Papier im grauen Zimmer grau.
const papier = (map, extra = {}) => new THREE.MeshStandardMaterial({
  map, roughness: 0.92, side: THREE.DoubleSide, transparent: true, envMapIntensity: 1.7,
  emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.34, // ein wenig Eigenlicht: die Farben bleiben auch im Schatten klar
  ...extra,
});

// Weicher Schatten, den ein Blatt auf das Papier dahinter wirft
let schattenBild;
function schatten(w, h) {
  schattenBild ??= textur(128, 128, (g) => {
    const v = g.createRadialGradient(64, 64, 26, 64, 64, 64);
    v.addColorStop(0, 'rgba(0,0,0,1)');
    v.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = v;
    g.fillRect(0, 0, 128, 128);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.45, h * 1.6), new THREE.MeshBasicMaterial({ map: schattenBild, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  m.position.set(0.004, -0.006, -0.003);
  return m;
}

// ---------- Zettel ----------
// kopf: Zeile im farbigen Balken. zeilen: Text darunter, die erste Zeile groß.
const ZETTEL = {
  toggle: { kopf: 'Matter', farbe: '#4472C4', zeilen: ['Toggle'] },
  ein: { kopf: 'Matter', farbe: '#4472C4', zeilen: ['Ein'] },
  aus: { kopf: 'Matter', farbe: '#4472C4', zeilen: ['Aus'] },
  zigbee: { kopf: 'Zigbee', farbe: '#ED7D31', zeilen: ['An / Aus'] },
  steckbrief: { kopf: 'Matter · Steckbrief', farbe: '#4472C4', zeilen: ['Hue Bridge', 'Endpoint 1: Aggregator', 'Endpoint 2: Stehlampe'] },
  meldung: { kopf: 'Matter · Bericht', farbe: '#4472C4', zeilen: ['OnOff = an'] },
  meldungAus: { kopf: 'Matter · Bericht', farbe: '#4472C4', zeilen: ['OnOff = aus'] },
  code: { kopf: 'Einrichtungscode', farbe: '#7F7F7F', zeilen: ['Code', '2741-883-0196'] },
  fabricA: { kopf: 'Hausausweis', farbe: '#ED7D31', zeilen: ['Apple Home', 'Fabric A'] },
  fabricB: { kopf: 'Hausausweis', farbe: '#70AD47', zeilen: ['Google Home', 'Fabric B'] },
  zertifikat: { kopf: 'Geräte-Zertifikat', farbe: '#5B6B7F', zeilen: ['ACME Steckdose S1', 'signiert: ACME'] },
  setup: { kopf: 'QR-Code', farbe: '#404040', zeilen: ['ACME Steckdose S1', 'Einrichtungscode', '3497-011-2332'] },
  neu: { kopf: 'Bluetooth', farbe: '#2F7FE0', zeilen: ['Ich bin neu'] },
  geheim: { kopf: 'Einrichtungscode', farbe: '#7F7F7F', zeilen: ['3497-011-2332'] },
  hausausweis: { kopf: 'Hausausweis', farbe: '#ED7D31', zeilen: ['Mein Zuhause', 'Gerät 8FC7'] },
  offen: { kopf: 'Matter · Bericht', farbe: '#4472C4', zeilen: ['Fenster offen'] },
  bestaetigung: { kopf: 'Matter', farbe: '#4472C4', zeilen: ['Bestätigung ✓'] },
  srp: { kopf: 'SRP', farbe: '#548235', zeilen: ['Ich bin 8FC7', 'fd00::a1'] },
  frage: { kopf: 'DNS-SD', farbe: '#7F7F7F', zeilen: ['Wo ist 8FC7…?'] },
  antwort: { kopf: 'DNS-SD', farbe: '#548235', zeilen: ['8FC7… = fd00::a1'] },
};
export const ZW = 0.105, ZH = 0.074; // Zettel in Metern

function zettelTextur({ kopf, farbe, zeilen }) {
  return textur(840, 592, (g, w, h) => {
    g.fillStyle = '#fbfaf6';
    g.fillRect(0, 0, w, h);
    fasern(g, w, h);
    g.fillStyle = farbe;
    g.fillRect(0, 0, w, 150);
    g.fillStyle = '#fff';
    g.font = `700 92px ${SCHRIFT}`;
    g.textBaseline = 'middle';
    g.fillText(kopf, 44, 80, w - 88);
    g.fillStyle = '#1d1d1f';
    g.textAlign = 'center';
    if (zeilen.length === 1) {
      g.font = `700 210px ${SCHRIFT}`;
      g.fillText(zeilen[0], w / 2, 380, w - 70);
    } else {
      g.font = `700 108px ${SCHRIFT}`;
      g.fillText(zeilen[0], w / 2, 250, w - 70);
      g.font = `400 76px ${SCHRIFT}`;
      zeilen.slice(1).forEach((z, i) => g.fillText(z, w / 2, 372 + i * 96, w - 70));
    }
  });
}

// Ein einzelnes Blatt mit dem Text eines Zettels, zum Beispiel ein Ausweis. breite in Metern.
export function createZettel(name, breite = ZW) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(breite, breite * ZH / ZW), papier(zettelTextur(ZETTEL[name])));
  mesh.castShadow = true;
  return mesh;
}

// ---------- Umschlag ----------
export const UW = 0.162, UH = 0.114; // C6

function umschlagTextur(adresse) {
  return textur(1024, 720, (g, w, h) => {
    g.fillStyle = '#d6d4cf';
    g.fillRect(0, 0, w, h);
    fasern(g, w, h, 2400);
    // Marke oben rechts
    g.fillStyle = '#8c8c8c';
    g.fillRect(w - 250, 50, 190, 150);
    g.fillStyle = '#fff';
    g.font = `700 74px ${SCHRIFT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('IPv6', w - 155, 128);
    g.fillStyle = '#4a4a4a';
    g.textAlign = 'left';
    g.font = `400 84px ${SCHRIFT}`;
    g.fillText('an', 110, 340);
    g.fillStyle = '#1d1d1f';
    g.font = `700 172px ${SCHRIFT}`;
    g.fillText(adresse, 110, 490, w - 200);
  });
}

function leerTextur(farbe) {
  return textur(256, 256, (g, w, h) => {
    g.fillStyle = farbe;
    g.fillRect(0, 0, w, h);
    fasern(g, w, h, 500);
  });
}

// ---------- Blatt, das sich zum Flieger faltet ----------
const L = 0.28, W = 0.2, KIEL = 0.034, SPALT = 0.004; // A4, etwas schmaler

function blattTextur({ farbe, name }) {
  return textur(1024, 732, (g, w, h) => {
    g.fillStyle = farbe;
    g.fillRect(0, 0, w, h);
    fasern(g, w, h, 2600);
    // Der Name steht auf beiden Flügeln, nahe am Heck
    g.fillStyle = 'rgba(255,255,255,0.94)';
    g.font = `700 104px ${SCHRIFT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const seite of [-1, 1]) {
      g.save();
      g.translate(w * 0.27, h / 2 + seite * h * 0.265);
      g.fillText(name, 0, 0);
      g.restore();
    }
  });
}

// Eckpunkte: 0 Mitte vorn, 1 Mitte hinten, dann je Seite Falz vorn, Falz hinten, Ecke vorn, Ecke hinten
const FLACH = [[L / 2, 0, 0], [-L / 2, 0, 0]];
const KIELFORM = [[L / 2, -KIEL, 0], [-L / 2, -KIEL, 0]]; // Zwischenschritt: die Mitte ist zum Kiel gefaltet, die Flügel sind noch eckig
const FLIEGER = [[L / 2, -0.005, 0], [-L / 2, -KIEL, 0]];
for (const s of [1, -1]) {
  FLACH.push([L / 2, 0, s * KIEL], [-L / 2, 0, s * KIEL], [L / 2, 0, s * W / 2], [-L / 2, 0, s * W / 2]);
  const aussen = s * (W / 2 - KIEL + SPALT);
  KIELFORM.push([L / 2, 0, s * SPALT], [-L / 2, 0, s * SPALT], [L / 2, 0, aussen], [-L / 2, 0, aussen]);
  FLIEGER.push([L / 2, 0, s * 0.001], [-L / 2, 0, s * SPALT], [L / 2 - 0.012, 0.001, s * 0.006], [-L / 2, 0.016, s * 0.088]);
}
const DREIECKE = [0, 3, 1, 0, 2, 3, 2, 5, 3, 2, 4, 5, 0, 1, 7, 0, 7, 6, 6, 7, 9, 6, 9, 8];
const glatt = (x) => x * x * (3 - 2 * x);

function createBlatt(funk) {
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(DREIECKE.length * 3), 3);
  const uv = new Float32Array(DREIECKE.length * 2);
  DREIECKE.forEach((id, i) => uv.set([FLACH[id][0] / L + 0.5, 0.5 - FLACH[id][2] / W], i * 2));
  geometry.setAttribute('position', position);
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geometry, papier(blattTextur(FUNK[funk])));
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const p = [0, 0, 0];
  return {
    mesh,
    // 0 = flaches Blatt, 1 = Flieger. Erst faltet sich die Mitte zum Kiel, dann klappen die vorderen Ecken zur Spitze.
    falte(f) {
      const [a, b, k] = f < 0.45 ? [FLACH, KIELFORM, glatt(f / 0.45)] : [KIELFORM, FLIEGER, glatt((f - 0.45) / 0.55)];
      DREIECKE.forEach((id, i) => {
        for (let j = 0; j < 3; j++) p[j] = a[id][j] + (b[id][j] - a[id][j]) * k;
        position.setXYZ(i, p[0], p[1], p[2]);
      });
      position.needsUpdate = true;
      geometry.computeVertexNormals();
    },
  };
}

// Ein Bündel: alles Papier einer Sendung. zettel2: Rückseite des Zettels, für die Übersetzung in der Bridge.
export function createBundle({ zettel = 'toggle', zettel2, adresse = 'fd00::12', funk = [] }) {
  const group = new THREE.Group();
  const flach = new THREE.Group(); // Umschlag und Zettel: immer zur Kamera gedreht
  group.add(flach);

  const note = new THREE.Group();
  const seiten = [zettelTextur(ZETTEL[zettel]), zettel2 ? zettelTextur(ZETTEL[zettel2]) : leerTextur('#fbfaf6')].map((map, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ZW, ZH), papier(map, { side: THREE.FrontSide }));
    m.rotation.y = i * Math.PI;
    m.castShadow = true;
    note.add(m);
    return m.material;
  });
  const noteShadow = schatten(ZW, ZH);
  note.add(noteShadow);

  const envelope = new THREE.Group();
  const vorn = papier(umschlagTextur(adresse), { side: THREE.FrontSide });
  const rest = papier(leerTextur('#cfcdc8'));
  const front = new THREE.Mesh(new THREE.PlaneGeometry(UW, UH), vorn);
  front.position.z = 0.0015;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(UW, UH), rest);
  back.position.z = -0.0015;
  const klappe = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-UW / 2, 0, 0), new THREE.Vector3(UW / 2, 0, 0), new THREE.Vector3(0, 0.066, 0)]), rest);
  klappe.geometry.computeVertexNormals();
  klappe.position.set(0, UH / 2, -0.002);
  front.castShadow = back.castShadow = true;
  const envelopeShadow = schatten(UW, UH);
  envelope.add(front, back, klappe, envelopeShadow);
  flach.add(envelope, note);

  const sheets = {};
  for (const f of funk) {
    sheets[f] = createBlatt(f);
    group.add(sheets[f].mesh);
  }
  group.visible = false;
  return {
    group, flach, note, envelope, klappe, sheets,
    opacity: { note: seiten, envelope: [vorn, rest] },
    shadow: { note: noteShadow.material, envelope: envelopeShadow.material },
  };
}
