// Bauteile, die mehrere Modelle nutzen: Schuko-Mulde, QR-Aufkleber, Texturen aus Text.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { kreis, material } from './formen.js';

// Innenleben einer Schuko-Dose: Wand mit Verlauf (ersetzt die Umgebungsverdeckung), Boden mit zwei Stiftlöchern,
// zwei Schutzkontakte an der Wand. Aufbau mit "oben" = +y; die Öffnung selbst liefert das Gehäuse.
export function schukoEinsatz(R, oben, boden) {
  const g = new THREE.Group();
  const tiefe = oben - boden;
  const wand = new THREE.CylinderGeometry(R - 0.01, R - 0.01, tiefe, 64, 10, true);
  const farben = [];
  for (let i = 0; i < wand.attributes.position.count; i++) {
    const h = (wand.attributes.position.getY(i) + tiefe / 2) / tiefe;
    const grau = 0.5 + 0.5 * h * h;
    farben.push(grau, grau, grau * 0.99);
  }
  wand.setAttribute('color', new THREE.Float32BufferAttribute(farben, 3));
  const w = new THREE.Mesh(wand, new THREE.MeshStandardMaterial({ color: 0xf2f2ef, roughness: 0.45, vertexColors: true, side: THREE.BackSide }));
  w.position.y = (oben + boden) / 2 - 0.02;

  // Boden mit zwei Löchern, jedes mit einem leicht abgesetzten Kragen
  const form = new THREE.Shape();
  form.absarc(0, 0, R + 0.05, 0, Math.PI * 2, false);
  form.holes.push(kreis(-0.95, 0, 0.27), kreis(0.95, 0, 0.27));
  const b = new THREE.Mesh(new THREE.ShapeGeometry(form, 64), material.kunststoff(0xd6d6d1));
  b.rotation.x = -Math.PI / 2;
  b.position.y = boden;
  const loch = new THREE.Mesh(new THREE.CircleGeometry(R, 32), material.matt(0x070707));
  loch.rotation.x = -Math.PI / 2;
  loch.position.y = boden - 0.3;
  g.add(w, b, loch);
  const kragen = material.matt(0xb9b9b4);
  for (const x of [-0.95, 0.95]) {
    const k = new THREE.Mesh(new THREE.RingGeometry(0.27, 0.36, 32), kragen);
    k.rotation.x = -Math.PI / 2;
    k.position.set(x, boden + 0.003, 0);
    g.add(k);
  }
  // Schutzkontakte: zwei Federn aus Blech, die oben und unten aus der Wand ragen
  const blech = material.metall(0xdcdcdc, 0.28);
  for (const z of [-1, 1]) {
    const k = new THREE.Mesh(new RoundedBoxGeometry(0.9, tiefe * 0.66, 0.2, 3, 0.07), blech);
    k.position.set(0, boden + tiefe * 0.42, z * (R - 0.1));
    g.add(k);
  }
  return g;
}

// Textur aus einer Zeichenfunktion
export function textur(breite, hoehe, zeichne) {
  const c = document.createElement('canvas');
  c.width = breite;
  c.height = hoehe;
  zeichne(c.getContext('2d'), breite, hoehe);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// QR-Code-Aufkleber: drei Suchmuster und ein fester Zufall, damit er bei jedem Laden gleich aussieht
export function qrTextur() {
  return textur(300, 340, (g) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 300, 340);
    const n = 25;
    const m = 10;
    const x0 = 25;
    const y0 = 20;
    let s = 7;
    const zufall = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    g.fillStyle = '#111';
    const finder = (fx, fy) => {
      g.fillRect(x0 + fx * m, y0 + fy * m, 7 * m, 7 * m);
      g.fillStyle = '#fff';
      g.fillRect(x0 + (fx + 1) * m, y0 + (fy + 1) * m, 5 * m, 5 * m);
      g.fillStyle = '#111';
      g.fillRect(x0 + (fx + 2) * m, y0 + (fy + 2) * m, 3 * m, 3 * m);
    };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const imFinder = (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
      if (!imFinder && zufall() < 0.48) g.fillRect(x0 + x * m, y0 + y * m, m, m);
    }
    finder(0, 0);
    finder(n - 7, 0);
    finder(0, n - 7);
    g.font = 'bold 30px Calibri, Carlito, sans-serif';
    g.textAlign = 'center';
    g.fillText('3497-011-2332', 150, 318);
  });
}

// Weiche Helligkeit von unten nach oben, für das Leuchten im Diffusor einer Birne
export function verlaufTextur(unten, oben) {
  return textur(4, 256, (g) => {
    const v = g.createLinearGradient(0, 256, 0, 0);
    v.addColorStop(0, unten);
    v.addColorStop(0.45, unten);
    v.addColorStop(1, oben);
    g.fillStyle = v;
    g.fillRect(0, 0, 4, 256);
  });
}

export { RoundedBoxGeometry };
