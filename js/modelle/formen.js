// Hilfen für die 3D-Modelle: abgerundete Körper, Materialien, weicher Schatten, Helligkeit.
// Maße in Zentimetern.
import * as THREE from 'three';

// Umriss eines Rechtecks mit runden Ecken, Mitte im Ursprung
export function rundesRechteck(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, 1.5 * Math.PI, false);
  return s;
}

export function kreis(x, y, r) {
  const p = new THREE.Path();
  p.absarc(x, y, r, 0, Math.PI * 2, true);
  return p;
}

// Platte aus einem Umriss mit gerundeter Kante. Die Fase liegt außen, deshalb wird der Umriss vorher verkleinert übergeben.
// Ergebnis: Dicke "tiefe" entlang z, mittig um z = 0.
export function platte(shape, tiefe, fase, segmente = 5) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(tiefe - 2 * fase, 0.001),
    bevelEnabled: true,
    bevelThickness: fase,
    bevelSize: fase,
    bevelSegments: segmente,
    curveSegments: 40,
  });
  g.translate(0, 0, -(tiefe - 2 * fase) / 2);
  g.computeVertexNormals();
  return g;
}

export const material = {
  kunststoff: (farbe = 0xf3f3f0) => new THREE.MeshPhysicalMaterial({ color: farbe, roughness: 0.34, clearcoat: 0.3, clearcoatRoughness: 0.35 }),
  matt: (farbe) => new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.6 }),
  metall: (farbe = 0xd0d0d0, rauheit = 0.28) => new THREE.MeshStandardMaterial({ color: farbe, metalness: 1, roughness: rauheit }),
  glas: (farbe = 0x060606) => new THREE.MeshPhysicalMaterial({ color: farbe, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, metalness: 0.1 }),
  led: (farbe) => new THREE.MeshStandardMaterial({ color: 0x202020, roughness: 0.2, emissive: farbe, emissiveIntensity: 0 }),
};

// Weicher Kontaktschatten auf dem "Tisch", wie bei Produktfotos
let schattenTextur;
export function kontaktschatten(breite, tiefe, staerke = 0.32) {
  if (!schattenTextur) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const v = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    v.addColorStop(0, 'rgba(0,0,0,1)');
    v.addColorStop(0.55, 'rgba(0,0,0,0.45)');
    v.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = v;
    g.fillRect(0, 0, 128, 128);
    schattenTextur = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(breite, tiefe),
    new THREE.MeshBasicMaterial({ map: schattenTextur, transparent: true, opacity: staerke, depthWrite: false, toneMapped: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = -1;
  return m;
}

// Helligkeit eines Modells zwischen 0 (schwarze Silhouette) und 1 (normal beleuchtet)
export function merkeFarben(root) {
  root.traverse((o) => {
    for (const m of [].concat(o.material ?? [])) {
      if (m.userData.farbe || !m.color) continue;
      m.userData.farbe = m.color.clone();
      m.userData.leuchten = m.emissiveIntensity ?? 0;
    }
  });
}
export function setzeHelligkeit(root, scene, lichter, k) {
  root.traverse((o) => {
    for (const m of [].concat(o.material ?? [])) {
      if (!m.userData.farbe || m.userData.festesLeuchten) continue;
      m.color.copy(m.userData.farbe).multiplyScalar(k);
    }
  });
  scene.environmentIntensity = UMGEBUNG * k;
  for (const l of lichter) l.intensity = l.userData.basis * k;
}

// Licht wie bei einem Produktfoto: wenig Umgebung, ein kräftiges Licht von oben links.
// So bekommen weiße Geräte auf der weißen Folie eine helle und eine graue Seite.
const UMGEBUNG = 0.6;
export function studiolicht(scene, staerke = 2.2) {
  scene.environmentIntensity = UMGEBUNG;
  const l = new THREE.DirectionalLight(0xffffff, staerke);
  l.position.set(-6, 10, 8);
  l.userData.basis = staerke;
  scene.add(l);
  return l;
}

export const glatt = (x) => x * x * (3 - 2 * x);
export const rampe = (t, start, dauer) => glatt(Math.min(Math.max((t - start) / dauer, 0), 1));
