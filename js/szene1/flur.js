// Der Flur vor der Wohnungstür, für die Folie "Wie kommt ein Gerät ins Netz?" (Akt "tuer").
// Die Tür sitzt in der Vorderwand des Zimmers, hinter der Totale. Sie steht für das Heimnetz: Die neue Steckdose
// steht auf ihrem Paket davor und kommt erst hinein, wenn sie Hausausweis und Schlüssel hat.
// Alles läuft zwischen Steckdose und Handy:
//   Schritt 1  das Handy liest den QR-Code (der Zettel dazu ist eine Sendung in ablauf.js)
//   Schritt 2  Bluetooth: Ringe um die Steckdose, ein blauer Flieger bringt "Ich bin neu" zum Handy
//   Schritt 3  beide kennen den Code: zwischen ihnen wächst ein Schlauch aus Licht, ein Schloss schnappt zu
//   Schritt 4  das Geräte-Zertifikat reist durch den Schlauch zum Handy und bekommt zwei Stempel
//   Schritt 5  der Hausausweis reist zur Steckdose und bleibt an ihr hängen
//   Schritt 6  der Schlüssel für das Thread-Netz reist zur Steckdose
//   Schritt 7  der Schlüssel schließt die Tür auf, die Steckdose fliegt an ihren Platz in der Wand
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStecker } from '../modelle/geraete.js';
import { textur } from '../modelle/teile.js';
import { createZettel } from './papier.js';

const X0 = -0.25, X1 = 0.65, HOCH = 2.05; // Türöffnung in der Vorderwand
const AUSSEN = 5.5, INNEN = 5.2;          // die Wand ist 30 cm dick
export const OPEN = 2.4;                  // Sekunden nach Klick 7, bis die Tür aufgeht
export const ARRIVED = 8.6;               // dann steckt die Steckdose in der Wand

// Das Paket auf der Fußmatte und die Steckdose darauf
const PAKET = new THREE.Vector3(0.1, 0.016, AUSSEN + 0.4);
const PAKET_HOCH = 0.12, PAKET_DREHUNG = 0.32, DREHUNG = -0.25;
export const PLUG = new THREE.Vector3(0.02, PAKET_HOCH + 0.037, 0.02).applyAxisAngle(new THREE.Vector3(0, 1, 0), PAKET_DREHUNG).add(PAKET);
const OBEN = PLUG.clone().add(new THREE.Vector3(0, 0.2, 0.02)); // dort endet der Schlauch, dort zeigt die Steckdose ihre Karten
// Der QR-Aufkleber sitzt auf der rechten Seite der Steckdose
const QR_NORMAL = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), DREHUNG);
const QR = PLUG.clone().addScaledVector(QR_NORMAL, 0.038).add(new THREE.Vector3(0, -0.005, 0));
// Stationen für die Sendungen aus ablauf.js
export const STATIONS = {
  stecker: { ort: PLUG.clone().add(new THREE.Vector3(0, 0.04, 0)), schweb: OBEN },
  qr: { ort: QR, schweb: QR.clone().addScaledVector(QR_NORMAL, 0.06) }, // der Zettel selbst steht gut 10 cm darüber
};

const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const glatt = (x) => x * x * (3 - 2 * x);
const stueck = (t, a, b) => glatt(clamp01((t - a) / (b - a)));

// Körniges Bild für Fußmatte und Karton: farbe als Grundton, dazu Flecken
function koernig(farbe, dunkel, hell, laenge = 3) {
  return textur(512, 512, (g, w, h) => {
    g.fillStyle = farbe;
    g.fillRect(0, 0, w, h);
    let s = 5;
    const zufall = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = zufall() < 0.5 ? dunkel : hell;
      g.fillRect(zufall() * w, zufall() * h, 1 + zufall() * 2, 1 + zufall() * laenge);
    }
  });
}

// Weicher Lichtfleck, der nach außen ausläuft
function lichtfleck() {
  return textur(64, 256, (g, w, h) => {
    const v = g.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, 'rgba(255,255,255,1)');
    v.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
  });
}

export function createFlur(scene, room, camera) {
  const flur = new THREE.Group();
  scene.add(flur);
  const add = (mesh, x, y, z, parent = flur) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d, material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);

  // Materialien des Zimmers ohne die gebackene Lightmap. Der Flur bekommt sein Licht von der Deckenlampe.
  const ohneLightmap = (name, repeat) => {
    const m = room.getObjectByName(name).material.clone();
    m.lightMap = null;
    m.onBeforeCompile = () => {};
    m.customProgramCacheKey = () => 'flur';
    m.side = THREE.FrontSide;
    m.envMapIntensity = 0.55;
    for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
      if (!m[key]) continue;
      m[key] = m[key].clone();
      m[key].wrapS = m[key].wrapT = THREE.RepeatWrapping;
      m[key].repeat.set(...repeat);
    }
    m.aoMap = null;
    return m;
  };
  const wand = ohneLightmap('Raum_Waende', [0.62, 0.62]);
  const boden = ohneLightmap('Raum_Boden', [0.385, 0.385]);
  const holz = ohneLightmap('Schreibtisch_Platte', [0.55, 1.33]);
  const lack = new THREE.MeshStandardMaterial({ color: 0xe9e8e3, roughness: 0.38, envMapIntensity: 0.6 });
  const chrom = new THREE.MeshStandardMaterial({ color: 0xc8c8cc, metalness: 1, roughness: 0.22 });
  const messing = new THREE.MeshStandardMaterial({ color: 0xc9a45c, metalness: 1, roughness: 0.3 });

  // Das Zimmer zeigt seine Wände nur nach innen. So ist die Vorderwand vom Flur aus offen, und die Kamera kann durch die Tür.
  const zimmerwand = room.getObjectByName('Raum_Waende').material;
  zimmerwand.side = THREE.FrontSide;
  zimmerwand.shadowSide = THREE.DoubleSide;
  room.getObjectByName('Blocker003').castShadow = false; // die massive Vorderwand: an ihrer Stelle steht jetzt die Wand mit Tür

  // Wand mit Türöffnung, Boden, Decke, Seitenwände
  const umriss = new THREE.Shape([new THREE.Vector2(-2.2, 0), new THREE.Vector2(2.6, 0), new THREE.Vector2(2.6, 2.7), new THREE.Vector2(-2.2, 2.7)]);
  umriss.holes.push(new THREE.Path([new THREE.Vector2(X0, 0), new THREE.Vector2(X0, HOCH), new THREE.Vector2(X1, HOCH), new THREE.Vector2(X1, 0)]));
  add(new THREE.Mesh(new THREE.ShapeGeometry(umriss), wand), 0, 0, AUSSEN);
  const flaeche = (w, h, material, x, y, z, rx, ry) => {
    const geometry = new THREE.PlaneGeometry(w, h);
    const uv = geometry.attributes.uv; // Texturkoordinaten in Metern, wie bei der Wand mit der Tür
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
    const m = add(new THREE.Mesh(geometry, material), x, y, z);
    m.rotation.set(rx, ry, 0);
    return m;
  };
  flaeche(4.8, 3.7, boden, 0.2, 0, INNEN + 1.85, -Math.PI / 2, 0); // reicht unter der Tür durch bis an den Boden des Zimmers
  flaeche(4.8, 3.4, wand, 0.2, 2.7, AUSSEN + 1.7, Math.PI / 2, 0);
  flaeche(3.4, 2.7, wand, -2.2, 1.35, AUSSEN + 1.7, 0, Math.PI / 2);
  flaeche(3.4, 2.7, wand, 2.6, 1.35, AUSSEN + 1.7, 0, -Math.PI / 2);
  for (const [x0, x1] of [[-2.2, X0 - 0.07], [X1 + 0.07, 2.6]]) add(box(x1 - x0, 0.07, 0.012, lack), (x0 + x1) / 2, 0.035, AUSSEN + 0.006); // Sockelleiste

  // Zarge: füllt die Wanddicke, dazu die Bekleidung auf der Flurseite
  const tief = AUSSEN - INNEN + 0.03, mitteZ = (AUSSEN + INNEN) / 2, mitteX = (X0 + X1) / 2;
  add(box(0.035, HOCH, tief, lack), X0 + 0.0175, HOCH / 2, mitteZ);
  add(box(0.035, HOCH, tief, lack), X1 - 0.0175, HOCH / 2, mitteZ);
  add(box(X1 - X0, 0.035, tief, lack), mitteX, HOCH - 0.0175, mitteZ);
  add(box(0.07, HOCH + 0.07, 0.016, lack), X0 - 0.035, (HOCH + 0.07) / 2, AUSSEN + 0.008);
  add(box(0.07, HOCH + 0.07, 0.016, lack), X1 + 0.035, (HOCH + 0.07) / 2, AUSSEN + 0.008);
  add(box(X1 - X0, 0.07, 0.016, lack), mitteX, HOCH + 0.035, AUSSEN + 0.008);
  add(box(X1 - X0 - 0.07, 0.012, 0.09, new THREE.MeshStandardMaterial({ color: 0xb9bbbf, metalness: 1, roughness: 0.4 })), mitteX, 0.006, AUSSEN - 0.04); // Schwelle

  // Türblatt: Angel links, geht nach innen auf
  const BREIT = X1 - X0 - 0.08;
  const tuer = new THREE.Group();
  tuer.position.set(X0 + 0.04, 0, AUSSEN - 0.045);
  flur.add(tuer);
  add(box(BREIT, HOCH - 0.05, 0.04, holz), BREIT / 2, (HOCH - 0.05) / 2 + 0.014, 0, tuer);
  const GRIFF = BREIT - 0.07, SCHLOSS_HOCH = 0.96;
  for (const z of [0.03, -0.03]) { // Langschild mit Drücker, auf beiden Seiten
    const v = Math.sign(z);
    add(new THREE.Mesh(new RoundedBoxGeometry(0.042, 0.24, 0.008, 3, 0.004), chrom), GRIFF, 1.0, v * 0.024, tuer);
    add(new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.02, 0.02, 3, 0.009), chrom), GRIFF - 0.055, 1.05, z + v * 0.03, tuer);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.036, 16), chrom), GRIFF, 1.05, z + v * 0.018, tuer).rotation.x = Math.PI / 2;
  }
  // Schließzylinder unter dem Drücker: Hier schließt am Ende der Schlüssel auf
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.012, 32), messing), GRIFF, SCHLOSS_HOCH, 0.03, tuer).rotation.x = Math.PI / 2;
  add(new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.012, 0.002), new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: 0.6 })), GRIFF, SCHLOSS_HOCH, 0.0365, tuer);
  add(new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.003, 12, 32), messing), BREIT / 2, 1.5, 0.021, tuer); // Türspion
  // Türschild: Die Tür steht für das Heimnetz
  const schildBild = textur(512, 150, (g, w, h) => {
    const v = g.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, '#d9bb78');
    v.addColorStop(1, '#b8934a');
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a2114';
    g.font = '700 78px Calibri, Carlito, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Mein Zuhause', w / 2, h / 2 + 4);
  });
  add(new THREE.Mesh(new RoundedBoxGeometry(0.27, 0.08, 0.004, 3, 0.002), messing), BREIT / 2, 1.2, 0.022, tuer);
  add(new THREE.Mesh(new THREE.PlaneGeometry(0.262, 0.074), new THREE.MeshStandardMaterial({ map: schildBild, metalness: 0.6, roughness: 0.38 })), BREIT / 2, 1.2, 0.0245, tuer).castShadow = false;

  // Klingel rechts neben der Tür
  add(new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.115, 0.018, 3, 0.008), lack), X1 + 0.26, 1.12, AUSSEN + 0.009);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.008, 32), messing), X1 + 0.26, 1.1, AUSSEN + 0.02).rotation.x = Math.PI / 2;

  // Licht: eine warme Deckenlampe im Flur. Unter der Tür fällt Licht aus dem Zimmer auf den Boden.
  const lampe = new THREE.SpotLight(new THREE.Color(1.0, 0.86, 0.68), 46, 6, 0.75, 0.7, 1.6);
  lampe.position.set(1.15, 2.5, AUSSEN + 1.75);
  lampe.target.position.set(0.15, 0.2, AUSSEN + 0.35);
  lampe.castShadow = true;
  lampe.shadow.mapSize.setScalar(2048);
  lampe.shadow.camera.near = 0.5;
  lampe.shadow.camera.far = 4.2;
  lampe.shadow.bias = -0.0006;
  lampe.shadow.normalBias = 0.01;
  lampe.shadow.radius = 4;
  flur.add(lampe, lampe.target);
  const fuell = new THREE.PointLight(new THREE.Color(0.75, 0.85, 1.0), 2.2, 5, 1.6); // Licht vom Treppenhaus hinter der Kamera
  fuell.position.set(-0.9, 1.3, AUSSEN + 2.6);
  flur.add(fuell);
  const spalt = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 - 0.08, 0.3), new THREE.MeshBasicMaterial({ map: lichtfleck(), color: new THREE.Color(1.0, 0.8, 0.5), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  spalt.rotation.x = -Math.PI / 2;
  spalt.position.set(mitteX, 0.014, AUSSEN + 0.14);
  flur.add(spalt);

  // Fußmatte, Paket und die neue Steckdose
  const matte = new THREE.MeshStandardMaterial({ map: koernig('#6f5334', 'rgba(40,26,12,0.5)', 'rgba(190,150,100,0.35)', 5), roughness: 1, envMapIntensity: 0.4 });
  matte.map.wrapS = matte.map.wrapT = THREE.RepeatWrapping;
  matte.map.repeat.set(4, 2.5); // feine Fasern statt grober Flecken
  matte.bumpMap = matte.map;
  matte.bumpScale = 3;
  add(new THREE.Mesh(new RoundedBoxGeometry(0.8, 0.016, 0.5, 2, 0.006), matte), 0.2, 0.008, AUSSEN + 0.42);
  const paket = new THREE.Group();
  paket.position.copy(PAKET);
  paket.rotation.y = PAKET_DREHUNG;
  flur.add(paket);
  const karton = new THREE.MeshStandardMaterial({ map: koernig('#b88f5e', 'rgba(110,80,45,0.25)', 'rgba(225,195,150,0.25)'), roughness: 0.92, envMapIntensity: 0.5 });
  add(new THREE.Mesh(new RoundedBoxGeometry(0.27, PAKET_HOCH, 0.2, 2, 0.004), karton), 0, PAKET_HOCH / 2, 0, paket);
  add(box(0.272, 0.002, 0.05, new THREE.MeshStandardMaterial({ color: 0xd9c08d, roughness: 0.35, transparent: true, opacity: 0.85 })), 0, PAKET_HOCH + 0.0005, 0, paket); // Klebeband
  const etikett = textur(256, 160, (g, w, h) => {
    g.fillStyle = '#f4f2ec';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#222';
    for (let x = 16; x < 240; x += 3 + ((x * 7) % 5)) g.fillRect(x, 96, 1 + ((x * 3) % 3), 48);
    g.fillRect(16, 20, 130, 10);
    g.fillRect(16, 42, 90, 8);
    g.fillRect(16, 62, 110, 8);
  });
  add(new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.053), new THREE.MeshStandardMaterial({ map: etikett, roughness: 0.6 })), -0.06, PAKET_HOCH * 0.52, 0.1005, paket).castShadow = false;

  // Die Steckdose: dasselbe Modell wie auf den Office-Folien, Maße dort in Zentimetern.
  // In allen anderen Szenen steckt sie an ihrem Platz in der Wand, anstelle des schlichten Steckers aus Blender.
  // Ihr Ring leuchtet grün, solange sie Strom gibt.
  const led = [0, 0];
  const modell = createStecker([0, 0, 1, 1], { yaw: 0, pitch: 0, wiegen: 0, led: () => led });
  const stecker = new THREE.Group();
  stecker.add(modell.wurzel);
  stecker.scale.setScalar(0.01);
  scene.add(stecker);
  const tapo = room.getObjectByName('Tapo');
  const WANDPLATZ = new THREE.Box3().setFromObject(tapo).getCenter(new THREE.Vector3()).setZ(0.027);
  for (const name of ['Tapo', 'Tapo_LED']) room.getObjectByName(name).visible = false;

  // QR-Scan: ein heller Strich fährt über den Aufkleber an der rechten Seite
  const strich = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.003), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.0, 0.4).multiplyScalar(9), transparent: true, depthWrite: false }));
  strich.rotation.y = Math.PI / 2;
  stecker.add(strich);
  strich.scale.setScalar(100);

  // Bluetooth: Ringe, die sich von der Steckdose ausbreiten
  const ringe = [0, 1, 2].map((i) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.955, 1, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.45, 1.0).multiplyScalar(3.2), transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.userData.phase = i / 3;
    flur.add(m);
    return m;
  });

  // Der sichere Kanal: ein Schlauch aus Licht zwischen Steckdose und Handy. Er wächst von beiden Enden zur Mitte.
  const kanalMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uGrow: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: /* glsl */ `
      uniform float uTime, uGrow, uAlpha;
      varying vec2 vUv; varying vec3 vN, vV;
      void main() {
        float fromEnd = min(vUv.y, 1.0 - vUv.y) * 2.0;                // 0 an den Enden, 1 in der Mitte
        if (fromEnd > uGrow) discard;
        float rim = pow(max(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0), 1.6); // der Rand leuchtet, die Mitte ist klar
        float flow = 0.75 + 0.25 * sin(vUv.y * 60.0 - uTime * 5.0);
        gl_FragColor = vec4(vec3(1.0, 0.74, 0.3) * (0.22 + 1.5 * rim) * flow, uAlpha * smoothstep(0.0, 0.06, uGrow - fromEnd));
      }`,
  });
  const kanal = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1, 32, 1, true), kanalMaterial);
  kanal.geometry.translate(0, 0.5, 0); // reicht von seinem Anfang (Steckdose) eine Einheit weit
  kanal.frustumCulled = false;
  flur.add(kanal);

  // Das Schloss auf dem Schlauch: Bügel aus Stahl, Körper aus Messing
  const schloss = new THREE.Group();
  schloss.add(new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.055, 0.024, 3, 0.007), messing));
  const buegel = new THREE.Group();
  const halb = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.006, 12, 28, Math.PI), chrom);
  halb.position.y = 0.02;
  buegel.add(halb);
  for (const x of [-0.021, 0.021]) {
    const bein = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.03, 12), chrom);
    bein.position.set(x, 0.006, 0);
    buegel.add(bein);
  }
  buegel.position.y = 0.027;
  schloss.add(buegel);
  flur.add(schloss);

  // Geräte-Zertifikat mit zwei Stempeln, Hausausweis und der Schlüssel für das Thread-Netz
  const zertifikat = createZettel('zertifikat', 0.19);
  const stempel = [['ACME ✓', -0.045, -0.032, -0.2], ['CSA ✓', 0.045, -0.036, 0.14]].map(([text, x, y, winkel]) => {
    const bild = textur(256, 256, (g) => {
      g.strokeStyle = g.fillStyle = '#1f8f3a';
      g.lineWidth = 12;
      g.beginPath();
      g.arc(128, 128, 112, 0, Math.PI * 2);
      g.stroke();
      g.lineWidth = 4;
      g.beginPath();
      g.arc(128, 128, 94, 0, Math.PI * 2);
      g.stroke();
      g.font = '700 56px Calibri, Carlito, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 128, 132);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.062), new THREE.MeshBasicMaterial({ map: bild, transparent: true, depthWrite: false }));
    m.position.set(x, y, 0.002);
    m.rotation.z = winkel;
    zertifikat.add(m);
    return m;
  });
  const ausweis = createZettel('hausausweis', 0.19);
  zertifikat.castShadow = ausweis.castShadow = false; // ihr Schatten läge sonst groß auf der Tür

  // Schlüssel mit grünem Anhänger "Thread". Der zweite steckt später im Schloss.
  const bart = new THREE.Shape();
  bart.absarc(0, 0, 0.02, 0, Math.PI * 2);
  bart.holes.push(new THREE.Path().absarc(0, 0, 0.011, 0, Math.PI * 2, true));
  const schaft = new THREE.Shape([[0.018, 0.005], [0.085, 0.005], [0.085, -0.02], [0.073, -0.02], [0.073, -0.006], [0.063, -0.006], [0.063, -0.015], [0.052, -0.015], [0.052, -0.005], [0.018, -0.005]].map(([x, y]) => new THREE.Vector2(x, y)));
  const schluesselForm = new THREE.ExtrudeGeometry([bart, schaft], { depth: 0.004, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 2 });
  schluesselForm.translate(0, 0, -0.002);
  const anhaengerBild = textur(256, 128, (g, w, h) => {
    g.fillStyle = '#6CBB3C';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.font = '700 76px Calibri, Carlito, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Thread', w / 2, h / 2 + 4);
  });
  const neuerSchluessel = () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(schluesselForm, messing));
    const anhaenger = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.035), new THREE.MeshStandardMaterial({ map: anhaengerBild, roughness: 0.6, side: THREE.DoubleSide }));
    anhaenger.position.set(-0.03, -0.045, 0);
    anhaenger.rotation.z = 0.5;
    g.add(anhaenger);
    return g;
  };
  const schluessel = neuerSchluessel();
  schluessel.scale.setScalar(1.5);
  const imSchloss = neuerSchluessel(); // Schaft zeigt in die Tür
  imSchloss.position.set(GRIFF, SCHLOSS_HOCH, 0.126);
  tuer.add(imSchloss);
  flur.add(zertifikat, ausweis, schluessel);
  const SCHLOSS_ORT = new THREE.Vector3(GRIFF, SCHLOSS_HOCH, 0.036).add(tuer.position);

  // Der Weg der Steckdose vom Paket durch die Tür an die Wand
  const flug = new THREE.CatmullRomCurve3([PLUG, PLUG.clone().add(new THREE.Vector3(0.1, 0.5, -0.1)), new THREE.Vector3(mitteX, 1.2, INNEN - 0.2), new THREE.Vector3(1.5, 1.3, 2.6), WANDPLATZ.clone().add(new THREE.Vector3(-0.12, 0.05, 0.4)), WANDPLATZ]);

  const p = new THREE.Vector3(), ende = new THREE.Vector3(), lesen = new THREE.Vector3();
  const zurTuer = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  const LESEN = 0.7; // an dieser Stelle des Schlauchs bleibt eine Karte stehen, damit man sie lesen kann

  return {
    // step: Schritt des Akts "tuer", sonst -1. t: Sekunden seit dem Klick. phone: Punkte des Handys aus szene.js.
    // on: 0 bis 1, wie stark die Steckdose in den anderen Szenen gerade Strom gibt.
    update(step, t, time, phone, on) {
      const da = step >= 0;
      flur.visible = da;
      if (!da) { // die Steckdose an ihrem Platz in der Wand
        stecker.position.copy(WANDPLATZ);
        stecker.rotation.y = 0;
        led[0] = 1;
        led[1] = 0.06 + 0.94 * on;
        modell.update(0, 0, time);
        return;
      }
      const after = (s, t0 = 0) => step > s || (step === s && t >= t0);
      const zuletzt = step === 7 ? t : -1; // Sekunden seit Klick 7

      // Steckdose: blinkt blau, bis sie eingerichtet ist. Dann fliegt sie durch die Tür an die Wand.
      const k = stueck(zuletzt, OPEN + 0.3, ARRIVED); // sie fliegt vor der Kamera her
      flug.getPoint(k, stecker.position);
      stecker.rotation.y = DREHUNG * (1 - k);
      const fertig = zuletzt >= 2.2; // der Schlüssel hat gedreht
      led[0] = fertig ? 1 : 0;
      led[1] = fertig ? 1 : 0.55 + 0.45 * Math.sin(time * 5);
      modell.update(0, 0, time);

      // Schritt 1: der Scan
      const scan = step === 1 ? clamp01((t - 1.3) / 1.3) : -1;
      strich.visible = scan > 0 && scan < 1;
      strich.position.set(7.4 / 2 + 0.03, -0.5 + 1.2 * Math.cos(scan * Math.PI * 2), 0.1);

      // Schritt 2 bis 6: Bluetooth
      const funkt = after(2, 0.3) && zuletzt < 0;
      for (const ring of ringe) {
        const u = (time / 2.4 + ring.userData.phase) % 1;
        ring.visible = funkt;
        ring.position.copy(PLUG);
        ring.quaternion.copy(camera.quaternion);
        ring.scale.setScalar(0.06 + 0.42 * u);
        ring.material.opacity = 0.75 * (1 - u) * (1 - u);
      }

      // Der Schlauch reicht von der Steckdose bis unter den Rand des Handys
      if (phone) ende.lerpVectors(phone.schweb, phone.ort, 0.85);
      else ende.set(0.42, 0, -0.62).applyQuaternion(camera.quaternion).add(camera.position); // das Handy gleitet gerade erst herein
      lesen.lerpVectors(OBEN, ende, LESEN);
      const sicher = (step === 3 ? stueck(t, 2.2, 2.4) : after(3) ? 1 : 0) * (1 - stueck(zuletzt, 0, 0.5));
      kanal.visible = sicher > 0.01;
      kanal.position.copy(OBEN);
      kanal.quaternion.setFromUnitVectors(p.set(0, 1, 0), ende.clone().sub(OBEN).normalize());
      kanal.scale.y = OBEN.distanceTo(ende);
      kanalMaterial.uniforms.uTime.value = time;
      kanalMaterial.uniforms.uGrow.value = step === 3 ? stueck(t, 2.2, 3.3) : 1;
      kanalMaterial.uniforms.uAlpha.value = 0.6 * sicher;
      // Das Schloss sitzt in der Mitte und schnappt zu, sobald der Schlauch geschlossen ist
      const zu = step === 3 ? stueck(t, 3.5, 3.75) : 1;
      schloss.visible = sicher > 0.01 && (step > 3 || t > 3.1);
      schloss.position.lerpVectors(OBEN, ende, 0.27).y += 0.08;
      schloss.quaternion.copy(camera.quaternion);
      schloss.scale.setScalar((step === 3 ? stueck(t, 3.1, 3.4) : 1) * sicher * 1.3);
      buegel.position.y = 0.027 + 0.014 * (1 - zu);
      buegel.rotation.y = 0.9 * (1 - zu);

      // Punkt auf dem Schlauch: 0 an der Steckdose, 1 am Handy
      const imKanal = (object, wo, gross) => {
        object.position.lerpVectors(OBEN, ende, wo);
        object.quaternion.copy(camera.quaternion);
        object.scale.setScalar(Math.max(gross, 1e-4));
      };

      // Schritt 4: Das Zertifikat steigt aus der Steckdose, reist zum Handy und wird dort geprüft: zwei Stempel.
      // Mit Klick 5 verschwindet es im Handy.
      const z = step === 4 ? t : step === 5 ? 1e3 : -1;
      const weg = step === 5 ? stueck(t, 0, 0.5) : 0;
      zertifikat.visible = z > 0 && weg < 1;
      if (zertifikat.visible) {
        imKanal(zertifikat, LESEN * stueck(z, 1.0, 2.3) + (1 - LESEN) * weg, stueck(z, 0, 0.5) * (1 - weg) * (1 + 0.25 * stueck(z, 1.0, 2.3)));
        if (z < 1.0) zertifikat.position.lerpVectors(STATIONS.stecker.ort, OBEN, stueck(z, 0, 0.6));
        stempel.forEach((m, i) => {
          const an = stueck(z, 2.8 + i * 0.7, 2.95 + i * 0.7);
          m.visible = an > 0;
          m.scale.setScalar(2 - an); // der Stempel fällt von oben auf das Papier
          m.material.opacity = an;
        });
      }

      // Schritt 5: Der Hausausweis kommt aus dem Handy, zeigt sich und reist zur Steckdose. Dort bleibt er als Schild hängen.
      ausweis.visible = after(5, 0.4);
      if (ausweis.visible) {
        const raus = step === 5 ? stueck(t, 0.4, 1.0) : 1;
        const reise = step === 5 ? stueck(t, 2.1, 3.3) : 1;
        const fest = step === 5 ? stueck(t, 3.3, 3.9) : 1;
        imKanal(ausweis, 1 - (1 - LESEN) * raus - LESEN * reise, raus * (1 - 0.62 * fest));
        ausweis.position.lerp(p.copy(stecker.position).add(new THREE.Vector3(-0.005, 0.085, 0.01)), fest);
      }

      // Schritt 6: der Schlüssel. Mit Klick 7 fliegt er zum Schloss, steckt sich hinein und dreht.
      const hin = stueck(zuletzt, 0.3, 1.5);
      schluessel.visible = after(6, 0.3) && zuletzt < 1.5;
      if (schluessel.visible) {
        const raus = step === 6 ? stueck(t, 0.3, 0.9) : 1;
        const reise = step === 6 ? stueck(t, 1.8, 3.0) : 1;
        imKanal(schluessel, 1 - (1 - LESEN) * raus - LESEN * reise, 1.5 * raus);
        schluessel.position.add(p.set(0.12, 0.03 + 0.004 * Math.sin(time * 1.9), 0).multiplyScalar(reise));
        schluessel.rotateY(0.45 * Math.sin(time * 0.9) * (1 - hin));
        schluessel.position.lerp(p.copy(SCHLOSS_ORT).add(new THREE.Vector3(0, 0.15 * Math.sin(hin * Math.PI), 0.09)), hin);
        schluessel.quaternion.slerp(zurTuer, hin);
        schluessel.scale.setScalar(1.5 - 0.5 * hin);
      }
      imSchloss.visible = zuletzt >= 1.5;
      imSchloss.position.z = 0.071 + 0.055 * (1 - stueck(zuletzt, 1.5, 1.8)); // hinein
      imSchloss.quaternion.setFromAxisAngle(p.set(0, 0, 1), (-Math.PI / 2) * stueck(zuletzt, 1.85, 2.2)).multiply(zurTuer); // und drehen

      // Schritt 7: die Tür geht auf
      const auf = stueck(zuletzt, OPEN, OPEN + 1.9);
      tuer.rotation.y = 1.75 * auf;
      spalt.material.opacity = 0.5 + 0.4 * auf;
    },
  };
}
