// Geräte als 3D-Modelle. Maße in Zentimetern, nach echten Vorbildern.
// Jedes Modell bekommt einen Ausschnitt (rect) und Optionen. Gemeinsame Optionen:
//   silhouette: n     bis Klick n schwarzer Umriss, dann wird das Gerät hell (Folie "Was kann dieses Gerät?")
//   ab: n             erscheint erst mit Klick n
//   yaw, pitch        Grundhaltung in Radiant
//   anker: 'name'     Name, unter dem die Folie die Mitte des Modells findet (beim Handy: die vier Ecken des Displays)
// Zustände (Licht an, Knopf gedrückt, LED) kommen als Funktionen (f, tf) => Wert aus folien.js.
import * as THREE from 'three';
import { rundesRechteck, kreis, platte, material, merkeFarben, setzeHelligkeit, rampe, glatt, studiolicht, mitSchatten, kontaktschatten } from './formen.js';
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

// ---------- Philips Hue White and Color Ambiance, E27 (A60, ca. 6 × 10,9 cm) ----------
// Umriss aus dem Produktfoto gemessen (136 px pro cm). Höhen in cm ab dem Fußkontakt, Punkte von unten nach oben.
// Kopf: flacher, breiter Diffusor aus milchigem Kunststoff.
const DIFFUSOR = [[2.45, 7.75], [2.63, 8.16], [2.82, 8.66], [2.95, 9.11], [3.0, 9.51], [2.94, 9.96], [2.76, 10.26], [2.4, 10.51], [1.9, 10.68], [1.25, 10.79], [0.6, 10.85], [0, 10.86]];
// Körper: unten stark gerundet, dann fast gerade, oben trompetenförmig ausgestellt, ganz oben eine kurze senkrechte Lippe.
const KOERPER = [
  [1.39, 2.715], [1.47, 2.79], [1.55, 2.885], [1.61, 2.98], [1.645, 3.07], [1.665, 3.18], [1.68, 3.3], [1.695, 3.48],
  [1.709, 3.74], [1.731, 4.01], [1.768, 4.36], [1.801, 4.71], [1.842, 5.06], [1.878, 5.415], [1.93, 5.77], [1.988, 6.12],
  [2.054, 6.47], [2.142, 6.82], [2.238, 7.175], [2.333, 7.44], [2.39, 7.6], [2.4, 7.75],
];
const BIRNE_HOCH = 10.86;
const DIFFUSOR_MITTE = 9.3;

// Glatte Kurve durch Stützpunkte [Radius, Höhe]
const kurve = (punkte, n) => new THREE.SplineCurve(punkte.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(n);

// Gerolltes Gewinde: ein Zylinder, dessen Radius als Welle um die Achse läuft. An beiden Enden läuft die Welle aus.
function gewinde(y0, y1, radius, hub, steigung) {
  const ringe = 140;
  const seg = 96;
  const orte = [];
  const index = [];
  for (let i = 0; i <= ringe; i++) {
    const y = y0 + ((y1 - y0) * i) / ringe;
    const auslauf = rampe(y, y0, 0.14) * (1 - rampe(y, y1 - 0.14, 0.14));
    for (let j = 0; j <= seg; j++) {
      const phi = (j / seg) * Math.PI * 2 + Math.PI; // die Naht liegt hinten
      const r = radius + hub * auslauf * Math.cos(((y - y0) / steigung) * Math.PI * 2 - phi);
      orte.push(r * Math.sin(phi), y, r * Math.cos(phi));
    }
  }
  for (let i = 0; i < ringe; i++) for (let j = 0; j < seg; j++) {
    const a = i * (seg + 1) + j;
    const c = a + seg + 1;
    index.push(a, a + 1, c, a + 1, c + 1, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(orte, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function createBirne(rect, opts = {}) {
  // Der Lichthof ragt über den Diffusor hinaus. Damit er nicht an der Oberkante des Ausschnitts endet,
  // wird der Ausschnitt nach oben verlängert. Maßstab und Lage der Birne auf der Folie bleiben gleich.
  const abstand = opts.abstand ?? 23;
  const groesse = opts.hof ?? 9.5;
  const mitte = DIFFUSOR_MITTE - BIRNE_HOCH / 2;
  const halb = abstand * Math.tan(THREE.MathUtils.degToRad(15)); // halbe Bildhöhe in cm bei 30° Blickwinkel
  const proCm = rect[3] / 2 / halb;
  const mehr = Math.max(0, Math.ceil((mitte + groesse / 2 - halb) * proCm) + 4);
  const hoch = rect[3] + mehr;
  const versatz = mehr / 2 / proCm;
  const m = rahmen([rect[0], rect[1] - mehr, rect[2], hoch], 30, (abstand * hoch) / rect[3], versatz, versatz, 7);
  const licht = opts.licht ?? null0;
  const birne = new THREE.Group();
  const lathe = (punkte, mat, seg = 96) => {
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(punkte.map((p) => (p.isVector2 ? p : new THREE.Vector2(...p))), seg), mat);
    birne.add(mesh);
    return mesh;
  };

  // Diffusor aus mattem, milchigem Kunststoff. Die Helligkeit beim Leuchten nimmt nach unten ab.
  const glas = new THREE.MeshPhysicalMaterial({
    color: 0xf3f2ee, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.4, sheenRoughness: 0.6, sheenColor: 0xffffff,
    emissive: opts.lichtfarbe ?? 0xffd7a0, emissiveIntensity: 0, emissiveMap: verlaufTextur('#8a8a8a', '#ffffff'),
  });
  lathe(kurve(DIFFUSOR, 64), glas);

  // Körper aus seidenmattem Weiß, darunter ein schmaler weißer Kragen bis zum Metall
  const weiss = new THREE.MeshPhysicalMaterial({ color: 0xf5f5f2, roughness: 0.38, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  lathe(kurve(KOERPER, 140), weiss);
  lathe([[1.31, 2.6], [1.36, 2.6], [1.375, 2.615], [1.375, 2.7], [1.39, 2.715]], weiss);
  // Feine Fuge zwischen Körper und Diffusor
  const fuge = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.02, 8, 96), material.matt(0xc9c9c5));
  fuge.rotation.x = Math.PI / 2;
  fuge.position.y = 7.75;
  birne.add(fuge);

  // Sockel E27: glattes Band mit Körnerpunkten, gut vier Gänge Gewinde, unten eingezogen
  const nickel = material.metall(0xd4d2ce, 0.3);
  lathe([[1.255, 2.26], [1.3, 2.275], [1.31, 2.3], [1.31, 2.6]], nickel);
  birne.add(new THREE.Mesh(gewinde(0.66, 2.26, 1.255, 0.06, 0.363), nickel));
  lathe([[0.84, 0.42], [1.0, 0.44], [1.12, 0.5], [1.2, 0.58], [1.255, 0.66]], nickel);
  const korn = material.metall(0x9d9b97, 0.4);
  for (let i = 0; i < 12; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), korn);
    const phi = (i / 12) * Math.PI * 2 + 0.3;
    p.position.set(1.3 * Math.sin(phi), 2.52, 1.3 * Math.cos(phi));
    birne.add(p);
  }
  // Isolator aus hellem Glas und dunkler Fußkontakt
  lathe([[0.36, 0.04], [0.55, 0.05], [0.62, 0.12], [0.76, 0.31], [0.84, 0.42]], new THREE.MeshPhysicalMaterial({ color: 0xc4c7c8, roughness: 0.3, clearcoat: 0.6 }), 64);
  lathe([[0, 0], [0.2, 0.005], [0.33, 0.02], [0.36, 0.04]], material.metall(0x5e5e5e, 0.35), 48);

  birne.position.y = -BIRNE_HOCH / 2;
  const halter = new THREE.Group();
  halter.add(birne);
  halter.rotation.z = opts.neigung ?? -0.3;
  m.wurzel.add(halter);
  // Lichthof um den Diffusor, dazu ein schwaches Licht im Inneren
  const hof = new THREE.Sprite(new THREE.SpriteMaterial({ map: lichthofTextur(), color: 0xffc000, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  hof.scale.setScalar(groesse);
  hof.position.y = mitte;
  hof.renderOrder = -1;
  halter.add(hof);
  const innen = new THREE.PointLight(opts.lichtfarbe ?? 0xffd7a0, 0, 12, 2);
  innen.position.set(0, mitte, 0);
  halter.add(innen);
  return verhalten(m, { yaw: 0, wiegen: 0.3, ...opts }, (f, tf, t, k) => {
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

// ---------- Laptop als Controller, auf dem Bildschirm läuft ein Terminal ----------
// titel: Fenstertitel, sonst chip-tool. schrift: Schriftgröße in Pixeln der Textur (1100 breit), sonst 31.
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
    g.fillText(opts.titel ?? 'chip-tool — Controller', 30, 37);
    const schrift = opts.schrift ?? 31;
    g.font = `${schrift}px Menlo, Consolas, monospace`;
    liste.forEach(([farbe, text], i) => {
      g.fillStyle = farbe;
      g.fillText(text, 30, 79 + schrift + i * schrift * 1.8);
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

// ---------- Kleiner Router mit zwei Antennen (ca. 12 × 8 × 2,8 cm) ----------
// Weißes Gehäuse, vorn ein dunkles Band mit drei grünen LEDs, oben Lüftungsschlitze.
// aktiv: (f, tf, t) => 0..1. Solange ein Paket durchläuft, flackern die beiden rechten LEDs.
export function createRouter(rect, opts = {}) {
  const m = rahmen(rect, 30, 33, 14, 3.4, 11);
  const aktiv = opts.aktiv ?? null0;
  const B = 12, T = 8, HOCH = 2.8, F = 0.5;
  const weiss = material.kunststoff(0xf4f4f1);
  const koerper = new THREE.Mesh(platte(rundesRechteck(B - 2 * F, T - 2 * F, 1.5 - F), HOCH, F, 8), weiss);
  koerper.rotation.x = -Math.PI / 2;
  const band = new THREE.Mesh(new THREE.ShapeGeometry(rundesRechteck(8.2, 0.95, 0.45), 16), material.glas(0x121316));
  band.position.set(0, 0, T / 2 + 0.004);
  const leds = [-3.2, -2.4, -1.6].map((x) => {
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), material.led(0x35d07f));
    l.position.set(x, 0, T / 2 + 0.008);
    return l;
  });
  m.wurzel.add(koerper, band, ...leds);
  const schlitz = material.matt(0x8f8f8a);
  for (let i = -4; i <= 4; i++) {
    const s = new THREE.Mesh(new THREE.ShapeGeometry(rundesRechteck(0.9, 0.13, 0.065), 6), schlitz);
    s.rotation.x = -Math.PI / 2;
    s.rotation.z = Math.PI / 2;
    s.position.set(i * 0.42, HOCH / 2 + 0.004, -1.6);
    m.wurzel.add(s);
  }
  // Antennen: Gelenk hinten am Gehäuse, darauf ein flacher Stab, leicht nach außen geneigt
  for (const seite of [-1, 1]) {
    const gelenk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.5, 24), weiss);
    gelenk.rotation.z = Math.PI / 2;
    gelenk.position.set(seite * 4.3, 0.4, -T / 2 - 0.35);
    const stab = new THREE.Mesh(new RoundedBoxGeometry(1.05, 8.6, 0.55, 4, 0.26), weiss);
    stab.position.y = 4.3;
    const arm = new THREE.Group();
    arm.position.copy(gelenk.position);
    arm.rotation.z = -seite * 0.2;
    arm.add(stab);
    m.wurzel.add(gelenk, arm);
  }
  const schatten = kontaktschatten(19, 14, 0.32);
  schatten.position.y = -HOCH / 2 + 0.01;
  m.wurzel.add(schatten);
  return verhalten(m, { yaw: -0.5, wiegen: 0.08, anker: 'router', ...opts }, (f, tf, t) => {
    const a = aktiv(f, tf, t);
    leds.forEach((l, i) => {
      l.material.emissiveIntensity = i === 0 ? 2.4 : 1.1 + 2.6 * a * (0.5 + 0.5 * Math.sin(t * 34 + i * 2.2));
    });
  });
}

// ---------- Fenster mit Fensterkontakt ----------
// Kunststofffenster mit einem Flügel, der sich nach innen dreht. Der Kontakt sitzt am Rahmen, sein Magnet am Flügel.
// offen: (f, tf) => 0..1 dreht erst den Griff, dann den Flügel. led: (f, tf, t) => 0..1 ist die LED des Kontakts.
export function createFenster(rect, opts = {}) {
  const m = rahmen(rect, 26, opts.abstand ?? 172, 4, 0, 36);
  const offen = opts.offen ?? null0;
  const led = opts.led ?? null0;
  const W = 46, H = 56, RB = 5, RT = 7; // Rahmen: außen, Breite und Tiefe der Profile
  const FB = 5.6, FT = 6.4, UEBER = 1.5, VOR = 1.9; // Flügel: Profil, Überschlag auf den Rahmen, Vorsprung nach vorn
  const weiss = material.kunststoff(0xf4f4f1);
  const stab = (b, h, t, mat = weiss) => new THREE.Mesh(new RoundedBoxGeometry(b, h, t, 4, 0.5), mat);
  const viereck = (gruppe, b, h, profil, tiefe) => {
    for (const s of [-1, 1]) {
      const quer = stab(b, profil, tiefe);
      quer.position.y = s * (h - profil) / 2;
      const hoch = stab(profil, h, tiefe);
      hoch.position.x = s * (b - profil) / 2;
      gruppe.add(quer, hoch);
    }
  };
  viereck(m.wurzel, W, H, RB, RT);

  // Flügel: dreht um die Bänder an der linken Kante
  const fw = W - 2 * (RB - UEBER), fh = H - 2 * (RB - UEBER);
  const zf = RT / 2 - FT / 2 + VOR; // Mitte des Flügels in z
  const angel = new THREE.Group();
  angel.position.set(-fw / 2, 0, zf + FT / 2);
  const fluegel = new THREE.Group();
  fluegel.position.set(fw / 2, 0, -FT / 2);
  angel.add(fluegel);
  m.wurzel.add(angel);
  viereck(fluegel, fw, fh, FB, FT);
  const gw = fw - 2 * FB + 0.6, gh = fh - 2 * FB + 0.6;
  const dichtung = new THREE.Mesh(new THREE.PlaneGeometry(gw + 0.5, gh + 0.5), material.matt(0x55595c));
  dichtung.position.z = -0.4;
  // Glas: heller Himmel, oben kräftiger, mit einem schrägen Glanzstreifen
  const glas = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), new THREE.MeshPhysicalMaterial({
    roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03,
    map: textur(256, 256, (g) => {
      const v = g.createLinearGradient(0, 0, 0, 256);
      v.addColorStop(0, '#b9d3ee');
      v.addColorStop(1, '#e3eef9');
      g.fillStyle = v;
      g.fillRect(0, 0, 256, 256);
      const s = g.createLinearGradient(40, 0, 200, 256);
      s.addColorStop(0.3, 'rgba(255,255,255,0)');
      s.addColorStop(0.45, 'rgba(255,255,255,0.55)');
      s.addColorStop(0.52, 'rgba(255,255,255,0.1)');
      s.addColorStop(0.6, 'rgba(255,255,255,0.4)');
      s.addColorStop(0.7, 'rgba(255,255,255,0)');
      g.fillStyle = s;
      g.fillRect(0, 0, 256, 256);
    }),
  }));
  glas.position.z = -0.35;
  fluegel.add(dichtung, glas);
  // Griff rechts am Flügel: zu = nach unten, offen = waagerecht
  const alu = material.metall(0xc4c6c9, 0.34);
  const rosette = new THREE.Mesh(new RoundedBoxGeometry(2.7, 6.8, 1.0, 4, 0.45), alu);
  rosette.position.set(fw / 2 - FB / 2, 0, FT / 2 + 0.4);
  const griff = new THREE.Group();
  griff.position.set(fw / 2 - FB / 2, 0, FT / 2 + 0.9);
  const hals = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 2.6, 24), alu);
  hals.rotation.x = Math.PI / 2;
  hals.position.z = 1.2;
  const hebel = new THREE.Mesh(new RoundedBoxGeometry(2.0, 11.5, 1.5, 4, 0.7), alu);
  hebel.position.set(0, -4.6, 2.9);
  griff.add(hals, hebel);
  fluegel.add(rosette, griff);
  // Bänder links
  for (const y of [-fh / 2 + 7, fh / 2 - 7]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 6, 20), alu);
    band.position.set(-fw / 2 - 0.5, y, zf + FT / 2 - 0.2);
    m.wurzel.add(band);
  }

  // Fensterkontakt: Sender am Rahmen, Magnet am Flügel, beide auf gleicher Höhe
  const ky = 10.5;
  const kx = W / 2 - (RB - UEBER) / 2 - 0.15;
  const sender = new THREE.Mesh(new RoundedBoxGeometry(3.0, 7.6, 2.6, 4, 0.7), material.kunststoff(0xfafaf8));
  sender.position.set(kx, ky, RT / 2 + 1.3);
  const lampe = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), material.led(0x35d07f));
  lampe.position.set(kx, ky + 2.3, RT / 2 + 2.61);
  const magnet = new THREE.Mesh(new RoundedBoxGeometry(1.7, 5.2, 1.3, 4, 0.5), material.kunststoff(0xfafaf8));
  magnet.position.set(fw / 2 - 1.15, ky, FT / 2 + 0.65);
  m.wurzel.add(sender, lampe);
  fluegel.add(magnet);
  m.anker = { kontakt: new THREE.Vector3(kx, ky, RT / 2 + 2.6) };
  return verhalten(m, { yaw: -0.5, pitch: 0.04, wiegen: 0.03, anker: 'fenster', ...opts }, (f, tf, t) => {
    const o = offen(f, tf);
    griff.rotation.z = -(Math.PI / 2) * Math.min(o / 0.3, 1);
    angel.rotation.y = -0.46 * glatt(Math.max((o - 0.3) / 0.7, 0));
    lampe.material.emissiveIntensity = 5 * led(f, tf, t);
  });
}

// ---------- Seeed XIAO ESP32-C6 (21 × 17,8 mm) ----------
// Schwarze Platine mit USB-C an der einen und der Antenne an der anderen Schmalseite, darauf das Blech über dem Funkchip.
// kabel: true      ein USB-C-Kabel steckt in der Buchse
// taster: (f, tf) => 0..1   ein Taster hängt an D1 und GND, der Wert drückt seine Kappe
export function createXiao(rect, opts = {}) {
  const abstand = opts.abstand ?? 8.6;
  const m = rahmen(rect, 30, abstand, abstand * 0.63, 0, 3.4);
  const L = 2.1, B = 1.78, D = 0.12;
  const brett = new THREE.Group(); // x: Länge (USB bei −x), y: Breite, z: nach oben
  brett.rotation.x = -Math.PI / 2;
  // Kabel und Taster ragen weit über die Platine hinaus. Die Platine rückt darum aus der Mitte, damit alles im Ausschnitt liegt.
  const vx = opts.kabel ? 2.2 : 0, vz = opts.taster ? -0.75 : 0;
  brett.position.set(vx, 0, vz);
  m.wurzel.add(brett);
  const auf = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    brett.add(mesh);
    return mesh;
  };
  const oben = D / 2;
  auf(new THREE.Mesh(platte(rundesRechteck(L - 0.02, B - 0.02, 0.16), D, 0.01, 2), new THREE.MeshPhysicalMaterial({ color: 0x15171a, roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.5 })), 0, 0, 0);
  // Lötaugen: sieben je Längsseite
  const gold = material.metall(0xd8b25c, 0.35);
  for (const seite of [-1, 1]) for (let i = 0; i < 7; i++) {
    auf(new THREE.Mesh(new THREE.RingGeometry(0.038, 0.085, 24), gold), -0.762 + i * 0.254, seite * 0.775, oben + 0.002);
  }
  // Abschirmblech über dem Funkchip, daneben Keramikantenne und Antennenbuchse
  const blech = material.metall(0xcfd1d3, 0.38);
  auf(new THREE.Mesh(new RoundedBoxGeometry(1.16, 1.0, 0.2, 3, 0.03), blech), 0.2, 0, oben + 0.1);
  auf(new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.42, 0.09, 2, 0.02), material.kunststoff(0xe9e6dd)), 0.94, 0.42, oben + 0.045);
  auf(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.1, 20), gold), 0.92, -0.3, oben + 0.05).rotation.x = Math.PI / 2;
  // USB-C-Buchse, ragt über die Kante
  auf(new THREE.Mesh(new RoundedBoxGeometry(0.74, 0.9, 0.32, 4, 0.13), blech), -0.78, 0, oben + 0.16);
  const oeffnung = auf(new THREE.Mesh(new THREE.ShapeGeometry(rundesRechteck(0.76, 0.2, 0.1), 12), material.matt(0x0c0c0d)), -1.151, 0, oben + 0.16);
  oeffnung.rotation.set(Math.PI / 2, -Math.PI / 2, 0);
  // Zwei kleine Tasten neben der Buchse, dazu ein paar Bauteile
  for (const y of [-0.66, 0.66]) {
    auf(new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.22, 0.1, 2, 0.02), blech), -0.72, y, oben + 0.05);
    auf(new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.1, 0.05, 2, 0.02), material.matt(0x1b1b1c)), -0.72, y, oben + 0.12);
  }
  const bauteil = material.matt(0x3a3229);
  for (const [x, y] of [[-0.3, 0.62], [-0.44, -0.6], [-0.2, -0.62], [0.88, 0.02]]) {
    auf(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.05), bauteil), x, y, oben + 0.025);
  }

  if (opts.kabel) {
    const grau = new THREE.MeshPhysicalMaterial({ color: 0xe4e4e1, roughness: 0.45, clearcoat: 0.2 });
    auf(new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.84, 0.24, 4, 0.1), blech), -1.36, 0, oben + 0.16);
    auf(new THREE.Mesh(new RoundedBoxGeometry(1.5, 1.14, 0.56, 4, 0.2), grau), -2.36, 0, oben + 0.16);
    const leitung = auf(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 2.4, 20), grau), -4.3, 0, oben + 0.16);
    leitung.rotation.z = Math.PI / 2;
  }

  // Taster vor der Platine: zwei Litzen von D1 und GND zu seinen Beinen
  let kappe;
  if (opts.taster) {
    const tx = 0.15, ty = -2.0;
    auf(new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.62, 0.34, 3, 0.04), material.matt(0x1c1c1d)), tx, ty, 0.11);
    auf(new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.62, 0.03, 2, 0.01), blech), tx, ty, 0.295);
    kappe = auf(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.2, 28), material.kunststoff(0x2f6fd0)), tx, ty, 0.4);
    kappe.rotation.x = Math.PI / 2;
    for (const [px, farbe, bein] of [[-0.508, 0xe7b416, -0.26], [0.762, 0x202124, 0.26]]) {
      const weg = new THREE.CatmullRomCurve3([
        new THREE.Vector3(px, -0.775, oben + 0.03),
        new THREE.Vector3(px, -1.05, oben + 0.2),
        new THREE.Vector3((px + tx + bein) / 2, -1.5, 0.12),
        new THREE.Vector3(tx + bein, ty + 0.36, 0.06),
      ]);
      brett.add(new THREE.Mesh(new THREE.TubeGeometry(weg, 32, 0.038, 10), material.kunststoff(farbe)));
    }
  }
  const schatten = kontaktschatten(opts.kabel ? 6.6 : 3.2, opts.taster ? 4.6 : 2.8, 0.2);
  schatten.position.set(vx - (opts.kabel ? 1.4 : 0), -D / 2 - 0.01, vz + (opts.taster ? 1 : 0));
  m.wurzel.add(schatten);
  // Anker: die Mitte der Platine, das freie Ende des Kabels und die Kappe des Tasters
  const name = opts.anker ?? 'xiao';
  m.anker = {
    [name]: new THREE.Vector3(vx, 0.1, vz),
    [`${name}Kabel`]: new THREE.Vector3(vx - 5.5, 0.22, vz),
    [`${name}Taster`]: new THREE.Vector3(vx + 0.15, 0.5, vz + 2),
  };
  return verhalten(m, { yaw: 0.35, wiegen: 0.08, ...opts }, (f, tf) => {
    if (kappe) kappe.position.z = 0.4 - 0.07 * opts.taster(f, tf);
  });
}
