// Handy, smarte Glühbirne, Taster und Temperatursensor für die Folie "Was kann dieses Gerät?".
// Das Handy zeigt kein eigenes Bild: Die App ist HTML und wird über den Anker "display" auf das Glas gelegt.
// Die drei Geräte beginnen als schwarze Silhouette und werden hell, sobald die App ihren Steckbrief kennt.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rundesRechteck, platte, material, merkeFarben, setzeHelligkeit, rampe, studiolicht } from './formen.js';

function rahmen(rect, fov, abstand, hoehe = 0) {
  const scene = new THREE.Scene();
  const wurzel = new THREE.Group();
  scene.add(wurzel);
  const licht = studiolicht(scene, 1.5);
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.5, 200);
  camera.position.set(0, hoehe, abstand);
  camera.lookAt(0, 0, 0);
  return { rect, scene, wurzel, camera, licht };
}

// ---------- Handy ----------
const HW = 7.2, HH = 14.8, HD = 0.82, HR = 1.15;
const DW = 6.3, DH = 13.9; // sichtbare Displayfläche, Verhältnis wie das HTML (220 × 485 px)

export function createHandy(rect) {
  const m = rahmen(rect, 28, 37);
  const f = 0.3;
  const koerper = new THREE.Mesh(platte(rundesRechteck(HW - 2 * f, HH - 2 * f, HR - f), HD, f, 6), material.metall(0x3a3a3e, 0.32));
  const glas = new THREE.Mesh(new THREE.ShapeGeometry(rundesRechteck(HW - 2 * f + 0.1, HH - 2 * f + 0.1, HR - f + 0.05), 32), material.glas());
  glas.position.z = HD / 2 + 0.002;
  const ruecken = new THREE.Mesh(new THREE.ShapeGeometry(rundesRechteck(HW - 2 * f + 0.1, HH - 2 * f + 0.1, HR - f + 0.05), 32), material.glas(0x2c2d33));
  ruecken.rotation.y = Math.PI;
  ruecken.position.z = -HD / 2 - 0.002;
  m.wurzel.add(koerper, glas, ruecken);
  const tastenMat = material.metall(0x46464a, 0.3);
  for (const [x, y, l] of [[HW / 2 + 0.03, 3.3, 2.2], [-HW / 2 - 0.03, 4.4, 1.4], [-HW / 2 - 0.03, 2.4, 1.4]]) {
    const taste = new THREE.Mesh(new RoundedBoxGeometry(0.16, l, 0.34, 2, 0.07), tastenMat);
    taste.position.set(x, y, 0);
    m.wurzel.add(taste);
  }
  const z = HD / 2 + 0.003;
  m.anker = {
    display: [[-DW / 2, DH / 2], [DW / 2, DH / 2], [-DW / 2, -DH / 2], [DW / 2, -DH / 2]].map(([x, y]) => new THREE.Vector3(x, y, z)),
  };
  m.update = (fi, tf, t) => {
    m.wurzel.rotation.set(-0.07 + 0.015 * Math.sin(t * 0.4), 0.36 + 0.035 * Math.sin(t * 0.45), 0);
  };
  return m;
}

// ---------- Geräte, die erst eine Silhouette sind ----------
function silhouette(m, index, extra) {
  merkeFarben(m.wurzel);
  m.update = (f, tf, t) => {
    const k = f > index ? 1 : f === index ? rampe(tf, 1.0, 0.8) : 0;
    setzeHelligkeit(m.wurzel, m.scene, [m.licht], k);
    extra?.(k, t);
  };
  return m;
}

export function createBirne(rect, index) {
  const m = rahmen(rect, 30, 22);
  const birne = new THREE.Group();
  // Profil von oben nach unten: Glaskolben, Hals, Gewinde E27, Isolator, Kontakt
  const glasPunkte = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 0.78;
    glasPunkte.push(new THREE.Vector2(3 * Math.sin(a), 8.9 + 2.6 * Math.cos(a) * (a < Math.PI / 2 ? 0.9 : 1)));
  }
  const letzter = glasPunkte[glasPunkte.length - 1];
  for (let i = 1; i <= 8; i++) {
    const s = i / 8;
    glasPunkte.push(new THREE.Vector2(letzter.x + (1.75 - letzter.x) * s, letzter.y + (6.1 - letzter.y) * s));
  }
  const glas = new THREE.MeshPhysicalMaterial({ color: 0xf6f6f3, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.2, emissive: 0xffc46b, emissiveIntensity: 0 });
  birne.add(new THREE.Mesh(new THREE.LatheGeometry(glasPunkte.reverse(), 64), glas));
  const hals = [[1.75, 6.1], [1.8, 5.6], [1.62, 4.7], [1.45, 4.1]].map(([r, y]) => new THREE.Vector2(r, y)).reverse();
  birne.add(new THREE.Mesh(new THREE.LatheGeometry(hals, 64), material.kunststoff(0xf0f0ec)));
  const gewinde = [];
  for (let i = 0; i <= 60; i++) {
    const y = 4.1 - (i / 60) * 2.7;
    gewinde.push(new THREE.Vector2(1.33 + 0.11 * Math.sin((i / 60) * Math.PI * 9), y));
  }
  birne.add(new THREE.Mesh(new THREE.LatheGeometry(gewinde.reverse(), 64), material.metall(0xc9c9c9, 0.3)));
  const isolator = [[1.2, 1.4], [1.0, 1.0], [0.55, 0.75]].map(([r, y]) => new THREE.Vector2(r, y)).reverse();
  birne.add(new THREE.Mesh(new THREE.LatheGeometry(isolator, 48), material.matt(0x111111)));
  const spitze = [[0.5, 0.75], [0.42, 0.45], [0, 0.4]].map(([r, y]) => new THREE.Vector2(r, y)).reverse();
  birne.add(new THREE.Mesh(new THREE.LatheGeometry(spitze, 32), material.metall(0xb08d57, 0.3)));
  birne.position.y = -6;
  const halter = new THREE.Group();
  halter.add(birne);
  halter.rotation.z = -0.32;
  m.wurzel.add(halter);
  return silhouette(m, index, (k, t) => {
    m.wurzel.rotation.y = 0.5 * Math.sin(t * 0.35);
    glas.emissiveIntensity = 1.1 * k; // die App zeigt die Lampe an, gedimmt auf 60 %
  });
}

export function createTaster(rect, index) {
  const m = rahmen(rect, 30, 10.5, 7.5);
  const sockel = new THREE.Mesh(new RoundedBoxGeometry(5.4, 1.3, 5.4, 5, 0.6), material.kunststoff(0xf5f5f2));
  const kappeProfil = [[0, 1.12], [1.2, 1.06], [1.85, 0.92], [2.0, 0.7], [2.0, 0.55]].map(([r, y]) => new THREE.Vector2(r, y)).reverse();
  const kappe = new THREE.Mesh(new THREE.LatheGeometry(kappeProfil, 64), material.kunststoff(0xdedfdb));
  const fuge = new THREE.Mesh(new THREE.TorusGeometry(2.02, 0.05, 8, 64), material.matt(0x8a8a86));
  fuge.rotation.x = -Math.PI / 2;
  fuge.position.y = 0.6;
  const led = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16), material.led(0x35d07f));
  led.position.set(0, 0.66, 2.35);
  m.wurzel.add(sockel, kappe, fuge, led);
  return silhouette(m, index, (k, t) => {
    m.wurzel.rotation.y = 0.35 * Math.sin(t * 0.4) - 0.3;
    led.material.emissiveIntensity = 2 * k; // online
  });
}

export function createSensor(rect, index) {
  const m = rahmen(rect, 30, 11.5, 1.5);
  const gehaeuse = new THREE.Mesh(new RoundedBoxGeometry(5.0, 5.0, 1.6, 5, 0.5), material.kunststoff(0xf5f5f2));
  // E-Ink-Anzeige
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const g = c.getContext('2d');
  g.fillStyle = '#d9dcd5';
  g.fillRect(0, 0, 512, 384);
  g.fillStyle = '#1d1f1c';
  g.font = 'bold 168px Calibri, Carlito, sans-serif';
  g.textBaseline = 'alphabetic';
  g.fillText('21,5', 36, 230);
  g.font = 'bold 72px Calibri, Carlito, sans-serif';
  g.fillText('°C', 384, 150);
  g.font = '56px Calibri, Carlito, sans-serif';
  g.fillText('48 %', 40, 330);
  g.fillRect(36, 262, 440, 4);
  const textur = new THREE.CanvasTexture(c);
  textur.colorSpace = THREE.SRGBColorSpace;
  textur.anisotropy = 8;
  const anzeige = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.85), new THREE.MeshStandardMaterial({ map: textur, roughness: 0.7 }));
  anzeige.position.z = 0.81;
  const scheibe = new THREE.Mesh(new THREE.ShapeGeometry(rundesRechteck(4.3, 3.3, 0.3)), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.05, clearcoat: 1 }));
  scheibe.position.z = 0.815;
  scheibe.position.y = 0;
  m.wurzel.add(gehaeuse, anzeige, scheibe);
  return silhouette(m, index, (k, t) => {
    m.wurzel.rotation.y = 0.32 * Math.sin(t * 0.38) - 0.15;
    m.wurzel.rotation.x = -0.12;
  });
}
