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

// Schatten auf dem "Tisch", wie bei Produktfotos: ein weicher Fleck direkt unter dem Gerät,
// dazu eine unsichtbare Fläche, auf die das Studiolicht den echten Schatten wirft.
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
  const fleck = new THREE.Mesh(
    new THREE.PlaneGeometry(breite, tiefe),
    new THREE.MeshBasicMaterial({ map: schattenTextur, transparent: true, opacity: staerke, depthWrite: false, toneMapped: false }),
  );
  fleck.renderOrder = -1;
  const boden = new THREE.Mesh(new THREE.PlaneGeometry(breite * 2.5, tiefe * 2.5), new THREE.ShadowMaterial({ opacity: 0.2, depthWrite: false }));
  boden.receiveShadow = true;
  boden.renderOrder = -1;
  const g = new THREE.Group();
  g.add(fleck, boden);
  g.rotation.x = -Math.PI / 2;
  g.userData.ohneSchatten = true;
  return g;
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

// Studio wie bei einem Produktfoto. Die Umgebung spiegelt sich in Glas und Metall und beleuchtet weich:
// oben eine helle Decke, links vorn eine große Lichtfläche, rechts hinten ein schmaler Streifen für die Kante.
// Die rechte Seite bleibt dunkler. So bekommen weiße Geräte auf der weißen Folie eine helle und eine graue Seite.
export function studioUmgebung(renderer) {
  const scene = new THREE.Scene();
  const kuppel = new THREE.SphereGeometry(60, 48, 24);
  const farben = [];
  const n = new THREE.Vector3();
  for (let i = 0; i < kuppel.attributes.position.count; i++) {
    n.fromBufferAttribute(kuppel.attributes.position, i).normalize();
    const h = 0.5 + 0.7 * Math.max(n.y, 0) ** 2 - 0.15 * Math.max(-n.y, 0) + 0.22 * Math.max(-n.x, 0) - 0.3 * Math.max(n.x, 0) + 0.12 * Math.max(n.z, 0);
    farben.push(h, h, h);
  }
  kuppel.setAttribute('color', new THREE.Float32BufferAttribute(farben, 3));
  scene.add(new THREE.Mesh(kuppel, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const flaeche = (breite, hoehe, ort, helligkeit) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(breite, hoehe), new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(helligkeit), side: THREE.DoubleSide }));
    m.position.set(...ort);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  flaeche(34, 24, [-26, 26, 24], 6);
  flaeche(7, 44, [36, 10, -14], 4);
  flaeche(44, 14, [4, 44, -4], 2.5);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const textur = pmrem.fromScene(scene, 0.03).texture;
  pmrem.dispose();
  return textur;
}

// Das Hauptlicht von oben links vorn. Es wirft den Schatten. radius: halbe Größe des Modells in Zentimetern.
const UMGEBUNG = 0.85;
export function studiolicht(scene, radius = 10, staerke = 1.7) {
  scene.environmentIntensity = UMGEBUNG;
  const l = new THREE.DirectionalLight(0xffffff, staerke);
  l.position.set(-0.42, 0.72, 0.55).multiplyScalar(radius * 5);
  l.userData.basis = staerke;
  l.castShadow = true;
  l.shadow.mapSize.setScalar(2048);
  Object.assign(l.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: radius, far: radius * 9 });
  l.shadow.radius = 5;
  l.shadow.blurSamples = 16;
  l.shadow.bias = -0.0004;
  l.shadow.normalBias = radius * 0.004;
  scene.add(l);
  return l;
}

// Alle Körper eines Modells werfen und empfangen Schatten. Lichtflecken und Schattenflächen sind ausgenommen.
export function mitSchatten(wurzel) {
  wurzel.traverse((o) => {
    if (!o.isMesh || o.material.transparent) return;
    for (let p = o; p; p = p.parent) if (p.userData.ohneSchatten) return;
    o.castShadow = o.receiveShadow = true;
  });
}

export const glatt = (x) => x * x * (3 - 2 * x);
export const rampe = (t, start, dauer) => glatt(Math.min(Math.max((t - start) / dauer, 0), 1));
