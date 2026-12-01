// Smarte Steckdosenleiste mit drei Schuko-Dosen. Ein Leuchtring je Dose zeigt, ob sie an ist.
// Der Knopf links mit Status-LED steht für Endpoint 0 (Verwaltung).
import * as THREE from 'three';
import { rundesRechteck, kreis, platte, material, kontaktschatten, rampe, studiolicht, mitSchatten } from './formen.js';
import { schukoEinsatz, textur } from './teile.js';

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
  studiolicht(scene, 24);

  const weiss = material.kunststoff(0xf5f5f2);

  // Gehäuse mit drei Öffnungen. Die Fase rundet Außenkante und Muldenrand.
  const umriss = rundesRechteck(L - 2 * FASE, T - 2 * FASE, 2.4);
  for (const x of DOSEN) umriss.holes.push(kreis(x, 0, R + FASE));
  const gehaeuse = new THREE.Mesh(platte(umriss, HOCH, FASE, 6), weiss);
  gehaeuse.rotation.x = -Math.PI / 2;
  gehaeuse.position.y = HOCH / 2;
  wurzel.add(gehaeuse);

  // Innenleben der Dosen, dazu eine Fuge zwischen Ober- und Unterschale und ein Aufdruck vorne
  const leuchtringe = [];
  for (const x of DOSEN) {
    const einsatz = schukoEinsatz(R, HOCH, BODEN);
    einsatz.position.x = x;
    wurzel.add(einsatz);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R + FASE + 0.28, 0.09, 12, 72), material.led(0x2f8fff));
    ring.material.color.set(0xd4d4d4);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, HOCH, 0);
    wurzel.add(ring);
    leuchtringe.push(ring);
  }

  const fugeForm = rundesRechteck(L + 0.04, T + 0.04, 2.4 + FASE);
  fugeForm.holes.push((() => { const h = rundesRechteck(L - 0.3, T - 0.3, 2.4 + FASE - 0.15); return new THREE.Path(h.getPoints(40).reverse()); })());
  const fuge = new THREE.Mesh(new THREE.ExtrudeGeometry(fugeForm, { depth: 0.07, bevelEnabled: false, curveSegments: 40 }), material.matt(0xb9b9b4));
  fuge.rotation.x = -Math.PI / 2;
  fuge.position.y = 1.25;
  const aufdruck = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.9), new THREE.MeshStandardMaterial({ map: textur(720, 72, (g, w, h) => {
    g.fillStyle = '#f5f5f2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#a3a39f'; g.font = '40px Calibri, Carlito, sans-serif'; g.textBaseline = 'middle';
    g.fillText('max. 3680 W · 16 A · 230 V~', 8, h / 2);
  }), roughness: 0.5 }));
  aufdruck.position.set(9, 2.55, T / 2 + 0.005);
  wurzel.add(fuge, aufdruck);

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
  mitSchatten(wurzel);

  const camera = new THREE.PerspectiveCamera(26, 1, 1, 400);
  camera.position.set(-1, 35, 26); // gerade von vorne, damit die Vorderkante waagerecht bleibt
  camera.lookAt(-1, 1.2, 1.5);

  const an = [1, 1, 0]; // Laptop und Fernseher laufen, Dose 3 ist aus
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
    // Klick 4 (Index 3): nach 1,5 s geht Dose 3 an
    update(f, tf, t) {
      wurzel.rotation.x = 0.03 * Math.sin(t * 0.5); // kippt nur nach vorn und hinten, damit die Beschriftung darunter auf einer Linie bleibt
      const dose3 = f > 3 ? 1 : f === 3 ? rampe(tf, 1.5, 0.25) : 0;
      leuchtringe.forEach((ring, i) => {
        const k = i === 2 ? dose3 : an[i];
        ring.material.emissiveIntensity = 2.6 * k;
      });
    },
  };
}
