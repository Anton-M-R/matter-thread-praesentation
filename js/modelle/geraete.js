// Geräte als 3D-Modelle. Maße in Zentimetern, nach echten Vorbildern.
// Jedes Modell bekommt einen Ausschnitt (rect) und Optionen. Gemeinsame Optionen:
//   silhouette: n     bis Klick n schwarzer Umriss, dann wird das Gerät hell (Folie "Was kann dieses Gerät?")
//   ab: n             erscheint erst mit Klick n
//   yaw, pitch        Grundhaltung in Radiant
//   anker: 'name'     Name, unter dem die Folie die Mitte des Modells findet (beim Handy: die vier Ecken des Displays)
// Zustände (Licht an, Knopf gedrückt, LED) kommen als Funktionen (f, tf) => Wert aus folien.js.
import * as THREE from 'three';
import { rundesRechteck, kreis, platte, material, merkeFarben, setzeHelligkeit, rampe, studiolicht, mitSchatten, kontaktschatten } from './formen.js';
import { schukoEinsatz, textur, qrTextur, verlaufTextur, RoundedBoxGeometry } from './teile.js';

const null0 = () => 0;

let hofTextur;
function lichthofTextur() {
  hofTextur ??= textur(128, 128, (g) => {
    const v = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    v.addColorStop(0, 'rgba(255,255,255,0.9)');
    v.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    v.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = v;
    g.fillRect(0, 0, 128, 128);
  });
  return hofTextur;
}

// radius: halbe Größe des Modells, für den Schatten
function rahmen(rect, fov, abstand, hoehe = 0, ziel = 0, radius = 10) {
  const scene = new THREE.Scene();
  const wurzel = new THREE.Group();
  scene.add(wurzel);
  const licht = studiolicht(scene, radius);
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.5, 300);
  camera.position.set(0, hoehe, abstand);
  camera.lookAt(0, ziel, 0);
  return { rect, scene, wurzel, camera, licht };
}

// Gemeinsames Verhalten: Silhouette, spätes Erscheinen, leichtes Wiegen
function verhalten(m, opts, eigenes) {
  const { silhouette, ab, yaw = 0, pitch = 0, wiegen = 0.06, anker } = opts;
  if (anker) m.anker = { [anker]: new THREE.Vector3(), ...m.anker };
  mitSchatten(m.wurzel);
  if (silhouette !== undefined) merkeFarben(m.wurzel);
  m.update = (f, tf, t) => {
    m.wurzel.rotation.set(pitch, yaw + wiegen * Math.sin(t * 0.45), 0);
    let k = 1;
    if (silhouette !== undefined) {
      k = f > silhouette ? 1 : f === silhouette ? rampe(tf, 1.0, 0.8) : 0;
      setzeHelligkeit(m.wurzel, m.scene, [m.licht], k);
    }
    if (ab !== undefined) {
      m.wurzel.visible = f >= ab;
      const s = f === ab ? 0.001 + rampe(tf, 0.35, 0.45) : 1;
      m.wurzel.scale.setScalar(s);
    }
    eigenes?.(f, tf, t, k);
  };
  return m;
}

// ---------- Handy ----------
// Flacher Titanrahmen, vorne schwarzes Glas bis fast an die Kante, das Display mit schmalem Rand darin.
const HW = 6.95, HH = 14.78, HD = 0.8, HR = 1.25;
const DW = 6.5, DH = 14.33; // sichtbare Displayfläche, Verhältnis wie das HTML (220 × 485 px)

export function createHandy(rect, opts = {}) {
  const m = rahmen(rect, 28, 33, 0, 0, 9);
  const f = 0.16;
  const titan = material.metall(opts.farbe ?? 0x9d9992, 0.36);
  const koerper = new THREE.Mesh(platte(rundesRechteck(HW - 2 * f, HH - 2 * f, HR - f), HD, f, 6), titan);
  const glasForm = rundesRechteck(HW - 0.14, HH - 0.14, HR - 0.07);
  const glas = new THREE.Mesh(new THREE.ShapeGeometry(glasForm, 40), material.glas(0x050506));
  glas.position.z = HD / 2 + 0.002;
  const ruecken = new THREE.Mesh(new THREE.ShapeGeometry(glasForm, 40), new THREE.MeshPhysicalMaterial({ color: 0x8e8a84, roughness: 0.55, metalness: 0.3, clearcoat: 0.2 }));
  ruecken.rotation.y = Math.PI;
  ruecken.position.z = -HD / 2 - 0.002;
  m.wurzel.add(koerper, glas, ruecken);
  // Tasten an der Seite: rechts Ein/Aus, links Aktionstaste und Lautstärke. Dazu die Antennenfugen im Rahmen.
  const tastenMat = material.metall(0xa9a59e, 0.32);
  for (const [x, y, l] of [[HW / 2 + 0.035, 3.0, 2.3], [-HW / 2 - 0.035, 5.6, 0.75], [-HW / 2 - 0.035, 4.0, 1.35], [-HW / 2 - 0.035, 2.3, 1.35]]) {
    const taste = new THREE.Mesh(new RoundedBoxGeometry(0.15, l, 0.3, 3, 0.07), tastenMat);
    taste.position.set(x, y, 0);
    m.wurzel.add(taste);
  }
  const fugeMat = material.matt(0x6f6c66);
  for (const [x, y] of [[HW / 2, HH / 2 - 1.9], [-HW / 2, HH / 2 - 1.9], [HW / 2, -HH / 2 + 1.9], [-HW / 2, -HH / 2 + 1.9]]) {
    const fuge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, HD * 0.82), fugeMat);
    fuge.position.set(x - Math.sign(x) * 0.02, y, 0);
    m.wurzel.add(fuge);
  }
  const z = HD / 2 + 0.003;
  m.anker = {
    [opts.anker ?? 'display']: [[-DW / 2, DH / 2], [DW / 2, DH / 2], [-DW / 2, -DH / 2], [DW / 2, -DH / 2]].map(([x, y]) => new THREE.Vector3(x, y, z)),
  };
  return verhalten(m, { yaw: 0.36, pitch: -0.07, wiegen: 0.035, ...opts });
}

// ---------- Philips Hue E27 (A60, ca. 6,2 × 11 cm) ----------
// Opalweißer Diffusor, weißer Kunststoffhals mit Fuge, E27-Gewinde als echte Schraube, schwarzer Isolator, Fußkontakt.
export function createBirne(rect, opts = {}) {
  const m = rahmen(rect, 30, opts.abstand ?? 22, 0, 0, 7);
  const licht = opts.licht ?? null0;
  const birne = new THREE.Group();
  const lathe = (punkte, mat, seg = 72) => {
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(punkte.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);
    birne.add(mesh);
    return mesh;
  };
  // Diffusor: von der Fuge bis zur Spitze, Punkte von unten nach oben
  // Kugelkappe mit Radius 3,1 cm, Mitte bei y = 7,97: Sie trifft die Fuge genau bei Radius 2,6 cm und y = 6,28 cm.
  const diffusor = [];
  const a0 = Math.asin((6.28 - 7.97) / 3.1);
  for (let i = 0; i <= 32; i++) {
    const a = a0 + (i / 32) * (Math.PI / 2 - a0);
    diffusor.push([i === 32 ? 0 : 3.1 * Math.cos(a), 7.97 + 3.1 * Math.sin(a)]);
  }
  const glas = new THREE.MeshPhysicalMaterial({
    color: 0xf7f7f4, roughness: 0.5, sheen: 0.4, sheenRoughness: 0.6, sheenColor: 0xffffff,
    emissive: opts.lichtfarbe ?? 0xffd7a0, emissiveIntensity: 0, emissiveMap: verlaufTextur('#7a7a7a', '#ffffff'),
  });
  lathe(diffusor, glas, 96);
  // Hals aus weißem Kunststoff, oben eine feine Fuge zum Diffusor
  lathe([[1.42, 3.05], [1.5, 3.4], [1.68, 4.15], [1.98, 4.95], [2.32, 5.65], [2.55, 6.1], [2.62, 6.24]], material.kunststoff(0xedede9), 96);
  const fuge = new THREE.Mesh(new THREE.TorusGeometry(2.61, 0.035, 8, 96), material.matt(0x9c9c98));
  fuge.rotation.x = Math.PI / 2;
  fuge.position.y = 6.26;
  birne.add(fuge);
  // E27: Kern, schraubenförmiger Wulst, Bördelrand oben
  const metall = material.metall(0xd6d6d6, 0.22);
  lathe([[1.2, 0.72], [1.2, 2.95]], metall, 48);
  const windungen = 5.6;
  const helix = new THREE.Curve();
  helix.getPoint = (t) => new THREE.Vector3(1.24 * Math.cos(t * windungen * Math.PI * 2), 0.85 + t * 1.95, 1.24 * Math.sin(t * windungen * Math.PI * 2));
  birne.add(new THREE.Mesh(new THREE.TubeGeometry(helix, 420, 0.13, 10), metall));
  lathe([[1.22, 2.9], [1.38, 2.95], [1.44, 3.05], [1.36, 3.12]], metall, 48);
  lathe([[0.55, 0.42], [0.95, 0.55], [1.1, 0.68], [1.2, 0.74]], material.glas(0x111111), 48);
  lathe([[0, 0.3], [0.38, 0.33], [0.5, 0.43]], material.metall(0xb89a62, 0.3), 32);
  birne.position.y = -5.6;
  const halter = new THREE.Group();
  halter.add(birne);
  halter.rotation.z = opts.neigung ?? -0.3;
  m.wurzel.add(halter);
  // Ein schwaches Licht im Inneren, damit der Hals beim Leuchten etwas Schein abbekommt
  const hof = new THREE.Sprite(new THREE.SpriteMaterial({ map: lichthofTextur(), color: 0xffc000, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  hof.scale.setScalar(opts.hof ?? 9.5);
  hof.position.y = 2.4;
  hof.renderOrder = -1;
  halter.add(hof);
  const innen = new THREE.PointLight(opts.lichtfarbe ?? 0xffd7a0, 0, 12, 2);
  innen.position.set(0, 2.5, 0);
  halter.add(innen);
  return verhalten(m, { yaw: 0, wiegen: 0.5, ...opts }, (f, tf, t, k) => {
    const an = licht(f, tf) * k;
    glas.emissiveIntensity = 1.5 * an;
    hof.material.opacity = 0.75 * an;
    innen.intensity = 25 * an;
  });
}

// ---------- Taster (smarter Knopf, ca. 5,6 × 5,6 × 1,5 cm) ----------
// Flacher Sockel mit weichen Ecken, darin eine runde Taste aus mattem Silikon mit leichter Mulde.
export function createTaster(rect, opts = {}) {
  const m = rahmen(rect, 30, 11.5, 8, 0, 6);
  const druck = opts.druck ?? null0;
  const F = 0.38;
  const sockel = new THREE.Mesh(platte(rundesRechteck(5.6 - 2 * F, 5.6 - 2 * F, 1.5 - F), 1.25, F, 8), material.kunststoff(0xf4f4f1));
  sockel.rotation.x = -Math.PI / 2;
  // Fuge um die Taste: ein dunkler Ring knapp über dem Sockel
  const fuge = new THREE.Mesh(new THREE.RingGeometry(1.98, 2.12, 72), material.matt(0x8d8d88));
  fuge.rotation.x = -Math.PI / 2;
  fuge.position.y = 0.628;
  const profil = [[2.0, 0.5], [2.0, 0.74], [1.94, 0.82], [1.78, 0.86], [1.2, 0.83], [0.6, 0.8], [0, 0.79]];
  const kappe = new THREE.Mesh(
    new THREE.LatheGeometry(profil.map(([r, y]) => new THREE.Vector2(r, y)), 72),
    new THREE.MeshPhysicalMaterial({ color: 0xe6e6e2, roughness: 0.62, sheen: 0.5, sheenRoughness: 0.5 }),
  );
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), material.led(0x35d07f));
  led.rotation.x = -Math.PI / 2;
  led.position.set(0, 0.63, 2.45);
  const schatten = kontaktschatten(8.5, 8.5, 0.3);
  schatten.position.y = -0.62;
  m.wurzel.add(sockel, fuge, kappe, led, schatten);
  return verhalten(m, { yaw: -0.3, wiegen: 0.3, ...opts }, (f, tf, t, k) => {
    const d = druck(f, tf);
    kappe.position.y = -0.2 * d;
    led.material.emissiveIntensity = (2 + 4 * d) * k;
  });
}

// ---------- Temperatursensor mit E-Ink-Anzeige (ca. 6 × 6 × 1,9 cm) ----------
// Die Anzeige liegt vertieft hinter einem dunklen Rahmen. Unten sitzen die Lüftungsschlitze für den Fühler.
export function createSensor(rect, opts = {}) {
  const m = rahmen(rect, 30, 13.5, 1.2, 0, 5);
  const F = 0.42, D = 1.9;
  const gehaeuse = new THREE.Mesh(platte(rundesRechteck(6 - 2 * F, 6 - 2 * F, 1.1 - F), D, F, 8), material.kunststoff(0xf4f4f1));
  const vorn = D / 2;
  const rand = new THREE.Mesh(new THREE.ShapeGeometry(rundesRechteck(4.7, 3.5, 0.28), 16), material.matt(0x3b3d3c));
  rand.position.set(0, 0.45, vorn + 0.004);
  const anzeige = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.2), new THREE.MeshStandardMaterial({
    roughness: 0.75,
    map: textur(660, 480, (g) => {
      g.fillStyle = '#cfd3ca';
      g.fillRect(0, 0, 660, 480);
      g.fillStyle = '#1b1d1a';
      g.font = 'bold 216px Calibri, Carlito, sans-serif';
      g.fillText('21,5', 40, 250);
      g.font = 'bold 84px Calibri, Carlito, sans-serif';
      g.fillText('°C', 508, 150);
      g.fillRect(40, 300, 580, 5);
      g.font = '74px Calibri, Carlito, sans-serif';
      g.fillText('48 %', 44, 404);
      g.textAlign = 'right';
      g.fillText('Luftfeuchte', 620, 404);
    }),
  }));
  anzeige.position.set(0, 0.45, vorn + 0.008);
  const scheibe = new THREE.Mesh(new THREE.ShapeGeometry(rundesRechteck(4.7, 3.5, 0.28), 16), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.04, clearcoat: 1 }));
  scheibe.position.set(0, 0.45, vorn + 0.012);
  m.wurzel.add(gehaeuse, rand, anzeige, scheibe);
  const schlitz = material.matt(0x2a2b2a);
  for (let i = -3; i <= 3; i++) {
    const s = new THREE.Mesh(new THREE.ShapeGeometry(rundesRechteck(0.34, 0.09, 0.045), 6), schlitz);
    s.position.set(i * 0.52, -2.12, vorn + 0.004);
    m.wurzel.add(s);
  }
  return verhalten(m, { yaw: -0.42, pitch: -0.1, wiegen: 0.12, ...opts });
}

// ---------- Smarter Zwischenstecker mit Schuko-Dose und QR-Aufkleber ----------
export function createStecker(rect, opts = {}) {
  const m = rahmen(rect, 30, 21, 3, 0, 8);
  const led = opts.led ?? (() => [0, 0]); // [Farbe 0 = blau blinkend / 1 = grün, Stärke]
  const B = 7.4, T = 5.0, F = 0.6, R = 1.95; // die Öffnung (R + F) muss kleiner sein als die halbe Front (B / 2 - F)
  const form = rundesRechteck(B - 2 * F, B - 2 * F, 1.9 - F);
  form.holes.push(kreis(0, 0, R + F));
  const koerper = new THREE.Mesh(platte(form, T, F, 6), material.kunststoff(0xf5f5f2));
  const einsatz = schukoEinsatz(R, T / 2, T / 2 - 1.75);
  einsatz.rotation.x = Math.PI / 2; // Öffnung zeigt nach vorne (+z)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R + F + 0.3, 0.08, 12, 72), material.led(0x2f8fff));
  ring.material.color.set(0xd4d4d4);
  ring.position.z = T / 2;
  const knopf = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.25, 32), material.kunststoff(0xe2e2de));
  knopf.position.set(0, B / 2 + 0.05, 0.6);
  // Stecker hinten
  const stecker = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.95, 1.3, 48), material.kunststoff(0xefefeb));
  stecker.rotation.x = Math.PI / 2;
  stecker.position.z = -T / 2 - 0.6;
  const stiftMat = material.metall(0xcfcfcf, 0.25);
  for (const x of [-0.95, 0.95]) {
    const stift = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.9, 16), stiftMat);
    stift.rotation.x = Math.PI / 2;
    stift.position.set(x, 0, -T / 2 - 2.1);
    m.wurzel.add(stift);
  }
  // QR-Aufkleber auf der rechten Seite
  const qr = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.6), new THREE.MeshStandardMaterial({ map: qrTextur(), roughness: 0.55 }));
  qr.rotation.y = Math.PI / 2;
  qr.position.set(B / 2 + 0.005, -0.5, 0.1);
  m.wurzel.add(koerper, einsatz, ring, knopf, stecker, qr);
  m.anker = {
    stecker: new THREE.Vector3(0, 0, T / 2),
    qr: new THREE.Vector3(B / 2, -0.5, 0.1),
    qroben: new THREE.Vector3(B / 2, 0.8, 1.25),
    qrunten: new THREE.Vector3(B / 2, -1.8, 1.25),
    steckerOben: new THREE.Vector3(0, B / 2, 0),
    steckerLinks: new THREE.Vector3(-B / 2, 0, T / 2),
    steckerUnten: new THREE.Vector3(0, -B / 2, T / 2),
    steckerEcke: new THREE.Vector3(-B / 2 + 1, -B / 2 + 1, T / 2),
  };
  const blau = new THREE.Color(0x2f8fff);
  const gruen = new THREE.Color(0x35d07f);
  return verhalten(m, { yaw: -0.62, pitch: 0.12, wiegen: 0.06, ...opts }, (f, tf, t) => {
    const [farbe, staerke] = led(f, tf, t);
    ring.material.emissive.copy(blau).lerp(gruen, farbe);
    ring.material.emissiveIntensity = 2.6 * staerke;
  });
}

// ---------- Philips Hue Bridge (v2, ca. 8,9 × 8,9 × 2,6 cm) ----------
// Quadrat mit stark gerundeten Ecken, oben die große Taste mit Leuchtring, davor drei blaue Status-LEDs.
export function createBridge(rect, opts = {}) {
  const m = rahmen(rect, 30, 19, 14, 0, 9);
  const blitz = opts.blitz ?? null0;
  const F = 0.6, HOCH = 2.6;
  const koerper = new THREE.Mesh(platte(rundesRechteck(8.9 - 2 * F, 8.9 - 2 * F, 2.3 - F), HOCH, F, 8), material.kunststoff(0xf4f4f1));
  koerper.rotation.x = -Math.PI / 2;
  const oben = HOCH / 2;
  const fuge = new THREE.Mesh(new THREE.RingGeometry(1.74, 1.9, 72), material.matt(0xb4b4b0));
  fuge.rotation.x = -Math.PI / 2;
  fuge.position.y = oben + 0.004;
  const knopf = new THREE.Mesh(
    new THREE.LatheGeometry([[1.74, -0.05], [1.74, 0.06], [1.62, 0.12], [0.9, 0.1], [0, 0.09]].map(([r, y]) => new THREE.Vector2(r, y)), 72),
    material.kunststoff(0xededea),
  );
  knopf.position.y = oben;
  const ringLicht = new THREE.Mesh(new THREE.RingGeometry(1.76, 1.88, 72), material.led(0xff9a3c));
  ringLicht.rotation.x = -Math.PI / 2;
  ringLicht.position.y = oben + 0.006;
  const leds = [-0.95, 0, 0.95].map((x) => {
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), material.led(0x3a8dff));
    l.material.emissiveIntensity = 2.6;
    l.rotation.x = -Math.PI / 2;
    l.position.set(x, oben + 0.004, 3.3);
    return l;
  });
  // Naht zwischen Ober- und Unterschale
  const naht = new THREE.Mesh(platte(rundesRechteck(8.9 + 0.02, 8.9 + 0.02, 2.3), 0.05, 0.001, 1), material.matt(0xc2c2be));
  naht.rotation.x = -Math.PI / 2;
  naht.position.y = -0.55;
  const schatten = kontaktschatten(13.5, 13.5, 0.32);
  schatten.position.y = -oben + 0.01;
  m.wurzel.add(koerper, fuge, knopf, ringLicht, naht, schatten, ...leds);
  m.anker = { bridge: new THREE.Vector3(0, 0, 0), bridgeRechts: new THREE.Vector3(4.45, 0, 0), bridgeLinks: new THREE.Vector3(-4.45, 0, 0) };
  return verhalten(m, { yaw: 0.6, wiegen: 0.12, ...opts }, (f, tf) => {
    const an = blitz(f, tf);
    ringLicht.material.emissiveIntensity = 3 * an;
    ringLicht.visible = an > 0.01;
  });
}

// ---------- Laptop als Controller, auf dem Bildschirm läuft chip-tool ----------
export function createLaptop(rect, opts = {}) {
  const m = rahmen(rect, 30, 66, 30, 6, 26);
  const zeilen = opts.zeilen ?? (() => []);
  const alu = material.metall(0xc7c8cc, 0.34);
  const W = 30.4, D = 21.5;
  const unterteil = new THREE.Mesh(new RoundedBoxGeometry(W, 1.1, D, 4, 0.5), alu);
  const tastatur = new THREE.Mesh(new THREE.PlaneGeometry(26.5, 10.5), new THREE.MeshStandardMaterial({
    roughness: 0.6,
    map: textur(1060, 420, (g, w, h) => {
      g.fillStyle = '#1c1d20';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#0c0d0f';
      // Breiten der Tasten je Reihe, in Tasteneinheiten. Jede Reihe ist 14,5 Einheiten breit.
      const reihen = [
        Array(14).fill(14.5 / 14),
        [...Array(13).fill(1), 1.5],
        [1.5, ...Array(13).fill(1)],
        [1.75, ...Array(11).fill(1), 1.75],
        [2.25, ...Array(10).fill(1), 2.25],
        [1, 1, 1, 1.25, 5, 1.25, 1, 1, 1, 1],
      ];
      const e = w / 14.5;
      reihen.forEach((reihe, r) => {
        const kh = r === 0 ? 46 : 73;
        const y = r === 0 ? 6 : 6 + 46 + (r - 1) * 73;
        let x = 0;
        for (const b of reihe) {
          g.beginPath();
          g.roundRect(x + 4, y + 4, b * e - 8, kh - 8, 7);
          g.fill();
          x += b * e;
        }
      });
    }),
  }));
  tastatur.rotation.x = -Math.PI / 2;
  tastatur.position.set(0, 0.556, -3.6);
  const trackpad = new THREE.Mesh(new THREE.ShapeGeometry(rundesRechteck(12.5, 7.6, 0.6)), material.metall(0xb9babf, 0.5));
  trackpad.rotation.x = -Math.PI / 2;
  trackpad.position.set(0, 0.556, 5.9);
  const scharnier = new THREE.Group();
  scharnier.position.set(0, 0.55, -D / 2 + 0.3);
  scharnier.rotation.x = -0.22;
  const deckel = new THREE.Mesh(new RoundedBoxGeometry(W, 21, 0.5, 4, 0.24), alu);
  deckel.position.y = 10.5;
  const rand = new THREE.Mesh(new THREE.ShapeGeometry(rundesRechteck(W - 0.5, 20.5, 0.8)), material.glas(0x0b0b0c));
  rand.position.set(0, 10.5, 0.252);
  const leinwand = document.createElement('canvas');
  leinwand.width = 1100;
  leinwand.height = 700;
  const anzeigeTextur = new THREE.CanvasTexture(leinwand);
  anzeigeTextur.colorSpace = THREE.SRGBColorSpace;
  const anzeige = new THREE.Mesh(new THREE.PlaneGeometry(28.2, 17.9), new THREE.MeshBasicMaterial({ map: anzeigeTextur, toneMapped: false }));
  anzeige.position.set(0, 10.9, 0.256);
  scharnier.add(deckel, rand, anzeige);
  const schatten = kontaktschatten(40, 30, 0.3);
  schatten.position.y = -0.54;
  m.wurzel.add(unterteil, tastatur, trackpad, scharnier, schatten);
  let gezeichnet = '';
  const zeichne = (liste) => {
    const g = leinwand.getContext('2d');
    g.fillStyle = '#16181c';
    g.fillRect(0, 0, 1100, 700);
    g.fillStyle = '#2a2d33';
    g.fillRect(0, 0, 1100, 54);
    g.fillStyle = '#c8c8c8';
    g.font = '30px Menlo, Consolas, monospace';
    g.fillText('chip-tool — Controller', 30, 37);
    g.font = '31px Menlo, Consolas, monospace';
    liste.forEach(([farbe, text], i) => {
      g.fillStyle = farbe;
      g.fillText(text, 30, 110 + i * 56);
    });
    anzeigeTextur.needsUpdate = true;
  };
  return verhalten(m, { yaw: -0.38, wiegen: 0.04, ...opts }, (f, tf) => {
    const liste = zeilen(f, tf);
    const schluessel = JSON.stringify(liste);
    if (schluessel !== gezeichnet) {
      gezeichnet = schluessel;
      zeichne(liste);
    }
  });
}
