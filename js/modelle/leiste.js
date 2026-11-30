// Smarte Steckdosenleiste mit drei Schuko-Dosen. Ein Leuchtring je Dose zeigt, ob sie an ist.
// Der Knopf links mit Status-LED steht für Endpoint 0 (Verwaltung).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rundesRechteck, kreis, platte, material, kontaktschatten, rampe, studiolicht } from './formen.js';

const L = 36;      // Länge
const T = 7.2;     // Tiefe
const HOCH = 4;    // Höhe
const FASE = 0.7;
const R = 1.95;    // Innenradius einer Schuko-Mulde
const DOSEN = [-4.6, 5, 14.6];
const KNOPF = -13.4;
const BODEN = 2.25; // Höhe des Muldenbodens

export function createLeiste(rect) {
  const scene = new THREE.Scene();
  const wurzel = new THREE.Group();
  scene.add(wurzel);
  studiolicht(scene, 1.9);
  scene.environmentIntensity = 0.85;

  const weiss = material.kunststoff(0xf5f5f2);

  // Gehäuse mit drei Öffnungen. Die Fase rundet Außenkante und Muldenrand.
  const umriss = rundesRechteck(L - 2 * FASE, T - 2 * FASE, 2.4);
  for (const x of DOSEN) umriss.holes.push(kreis(x, 0, R + FASE));
  const gehaeuse = new THREE.Mesh(platte(umriss, HOCH, FASE, 6), weiss);
  gehaeuse.rotation.x = -Math.PI / 2;
  gehaeuse.position.y = HOCH / 2;
  wurzel.add(gehaeuse);

  // Boden jeder Mulde mit zwei Stiftlöchern, darunter Schwarz, dazu die Schutzkontakte aus Metall
  const boden = new THREE.Shape();
  boden.absarc(0, 0, R + 0.05, 0, Math.PI * 2, false);
  boden.holes.push(kreis(-0.95, 0, 0.29), kreis(0.95, 0, 0.29));
  const bodenGeo = new THREE.ShapeGeometry(boden, 48);
  const bodenMat = material.kunststoff(0xcfcfca);
  const wand = new THREE.CylinderGeometry(R - 0.01, R - 0.01, HOCH - BODEN, 48, 8, true);
  const farben = [];
  for (let i = 0; i < wand.attributes.position.count; i++) {
    const h = (wand.attributes.position.getY(i) + (HOCH - BODEN) / 2) / (HOCH - BODEN);
    const g = 0.6 + 0.4 * h;
    farben.push(g, g, g * 0.99);
  }
  wand.setAttribute('color', new THREE.Float32BufferAttribute(farben, 3));
  const wandMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ef, roughness: 0.45, vertexColors: true, side: THREE.BackSide });
  const schwarz = material.matt(0x0a0a0a);
  const kontakt = material.metall(0xd8d8d8, 0.25);
  const leuchtringe = [];
  for (const x of DOSEN) {
    const b = new THREE.Mesh(bodenGeo, bodenMat);
    b.rotation.x = -Math.PI / 2;
    b.position.set(x, BODEN, 0);
    const w = new THREE.Mesh(wand, wandMat);
    w.position.set(x, (HOCH + BODEN) / 2 - 0.02, 0);
    wurzel.add(w);
    const loch = new THREE.Mesh(new THREE.CircleGeometry(R, 32), schwarz);
    loch.rotation.x = -Math.PI / 2;
    loch.position.set(x, BODEN - 0.25, 0);
    wurzel.add(b, loch);
    for (const z of [-1, 1]) {
      const k = new THREE.Mesh(new RoundedBoxGeometry(1.1, 1.2, 0.24, 2, 0.08), kontakt);
      k.position.set(x, BODEN + 0.75, z * (R - 0.12));
      wurzel.add(k);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R + FASE + 0.28, 0.09, 12, 72), material.led(0x2f8fff));
    ring.material.color.set(0xd4d4d4);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, HOCH, 0);
    wurzel.add(ring);
    leuchtringe.push(ring);
  }

  // Knopf mit Status-LED (Endpoint 0)
  const knopfProfil = [[0, 0.55], [0.9, 0.52], [1.15, 0.42], [1.25, 0.2], [1.25, 0]].map(([r, y]) => new THREE.Vector2(r, y)).reverse();
  const knopf = new THREE.Mesh(new THREE.LatheGeometry(knopfProfil, 48), material.kunststoff(0xe4e4e0));
  knopf.position.set(KNOPF, HOCH - 0.05, 0);
  const statusLed = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 20), material.led(0x35d07f));
  statusLed.material.emissiveIntensity = 2.2;
  statusLed.material.userData.festesLeuchten = true;
  statusLed.position.set(KNOPF, HOCH + 0.02, 2.15);
  wurzel.add(knopf, statusLed);

  // Kabel mit Knickschutz
  const knick = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 2, 24), weiss);
  knick.rotation.z = Math.PI / 2;
  knick.position.set(-L / 2 - 0.9, HOCH / 2, 0);
  const kurve = new THREE.CatmullRomCurve3([
    [-L / 2 - 1.8, HOCH / 2, 0], [-L / 2 - 4, 1.6, 0.4], [-L / 2 - 6.5, 0.6, 2.2], [-L / 2 - 9, 0.45, 5.5], [-L / 2 - 14, 0.45, 9],
  ].map((p) => new THREE.Vector3(...p)));
  const kabel = new THREE.Mesh(new THREE.TubeGeometry(kurve, 80, 0.42, 16), weiss);
  wurzel.add(knick, kabel);

  const schatten = kontaktschatten(L + 8, T + 7, 0.38);
  schatten.position.y = 0.01;
  wurzel.add(schatten);

  const camera = new THREE.PerspectiveCamera(26, 1, 1, 400);
  camera.position.set(0, 35, 26);
  camera.lookAt(-1, 1.2, 1.5);

  const an = [1, 0, 1]; // Laptop und Fernseher laufen, Dose 2 ist aus
  return {
    rect, scene, camera, wurzel,
    anker: {
      ...Object.fromEntries(DOSEN.flatMap((x, i) => [
        [`dose${i + 1}`, new THREE.Vector3(x, HOCH, 0)],
        [`dose${i + 1}hinten`, new THREE.Vector3(x, HOCH, -(R + FASE + 0.3))],
        [`dose${i + 1}vorne`, new THREE.Vector3(x, 0, T / 2)],
      ])),
      knopf: new THREE.Vector3(KNOPF, HOCH, 0),
      knopfvorne: new THREE.Vector3(KNOPF, 0, T / 2),
      leiste: new THREE.Box3(new THREE.Vector3(-L / 2, 0, -T / 2), new THREE.Vector3(L / 2, HOCH, T / 2)),
    },
    // Klick 4 (Index 3): nach 1,5 s geht Dose 2 an
    update(f, tf, t) {
      wurzel.rotation.y = -0.035 + 0.035 * Math.sin(t * 0.5);
      const dose2 = f > 3 ? 1 : f === 3 ? rampe(tf, 1.5, 0.25) : 0;
      leuchtringe.forEach((ring, i) => {
        const k = i === 1 ? dose2 : an[i];
        ring.material.emissiveIntensity = 2.6 * k;
      });
    },
  };
}
