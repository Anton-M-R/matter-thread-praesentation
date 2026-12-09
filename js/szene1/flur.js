// Der Flur vor der Wohnungstür, für die Folie "Wie kommt ein Gerät ins Netz?" (Akt "tuer").
// Die Tür sitzt in der Vorderwand des Zimmers, hinter der Totale. Die neue Steckdose steht auf ihrem Paket
// auf der Fußmatte. Alles, was sie mit dem Zuhause austauscht, geht durch den Briefschlitz:
// Schritt 1 QR-Code, 2 Bluetooth, 3 sicherer Kanal, 4 Geräte-Zertifikat, 5 Hausausweis, 6 Schlüssel für das Thread-Netz.
// Bei Schritt 7 geht die Tür auf, und die Steckdose fliegt an ihren Platz in der Wand.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStecker } from '../modelle/geraete.js';
import { textur } from '../modelle/teile.js';
import { createZettel } from './papier.js';

const X0 = -0.25, X1 = 0.65, HOCH = 2.05; // Türöffnung in der Vorderwand
const AUSSEN = 5.5, INNEN = 5.2;          // die Wand ist 30 cm dick
const SCHLITZ = 0.62;                     // Höhe des Briefschlitzes
export const OPEN = 0.9;                  // Sekunden nach Klick 7, bis die Tür aufgeht
export const ARRIVED = 6.9;               // dann steckt die Steckdose in der Wand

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
  for (const z of [0.03, -0.03]) { // Drücker auf beiden Seiten
    const rosette = add(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.01, 32), chrom), BREIT - 0.07, 1.05, z, tuer);
    rosette.rotation.x = Math.PI / 2;
    add(new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.02, 0.02, 3, 0.009), chrom), BREIT - 0.125, 1.05, z + Math.sign(z) * 0.03, tuer);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.036, 16), chrom), BREIT - 0.07, 1.05, z + Math.sign(z) * 0.018, tuer).rotation.x = Math.PI / 2;
  }
  // Briefschlitz: Messingplatte, dahinter das helle Zimmer, davor die Klappe
  add(new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.085, 0.006, 3, 0.003), messing), BREIT / 2, SCHLITZ, 0.022, tuer);
  const schein = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.78, 0.45), toneMapped: false });
  add(new THREE.Mesh(new THREE.PlaneGeometry(0.235, 0.036), schein), BREIT / 2, SCHLITZ, 0.0255, tuer).castShadow = false;
  const klappe = new THREE.Group();
  klappe.position.set(BREIT / 2, SCHLITZ + 0.024, 0.027);
  tuer.add(klappe);
  add(new THREE.Mesh(new RoundedBoxGeometry(0.25, 0.05, 0.004, 3, 0.002), messing), 0, -0.024, 0, klappe);
  add(new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.003, 12, 32), messing), BREIT / 2, 1.5, 0.021, tuer); // Türspion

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
  const fleck = lichtfleck();
  const spalt = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 - 0.08, 0.3), new THREE.MeshBasicMaterial({ map: fleck, color: new THREE.Color(1.0, 0.8, 0.5), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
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
  paket.position.set(0.1, 0.016, AUSSEN + 0.4);
  paket.rotation.y = 0.32;
  flur.add(paket);
  const karton = new THREE.MeshStandardMaterial({ map: koernig('#b88f5e', 'rgba(110,80,45,0.25)', 'rgba(225,195,150,0.25)'), roughness: 0.92, envMapIntensity: 0.5 });
  const PH = 0.12;
  add(new THREE.Mesh(new RoundedBoxGeometry(0.27, PH, 0.2, 2, 0.004), karton), 0, PH / 2, 0, paket);
  add(box(0.272, 0.002, 0.05, new THREE.MeshStandardMaterial({ color: 0xd9c08d, roughness: 0.35, transparent: true, opacity: 0.85 })), 0, PH + 0.0005, 0, paket); // Klebeband
  const etikett = textur(256, 160, (g, w, h) => {
    g.fillStyle = '#f4f2ec';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#222';
    for (let x = 16; x < 240; x += 3 + ((x * 7) % 5)) g.fillRect(x, 96, 1 + ((x * 3) % 3), 48);
    g.fillRect(16, 20, 130, 10);
    g.fillRect(16, 42, 90, 8);
    g.fillRect(16, 62, 110, 8);
  });
  const schild = add(new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.053), new THREE.MeshStandardMaterial({ map: etikett, roughness: 0.6 })), -0.06, PH * 0.52, 0.1005, paket);
  schild.castShadow = false;

  // Die Steckdose: dasselbe Modell wie auf den Office-Folien, Maße dort in Zentimetern
  const led = [0, 0];
  const modell = createStecker([0, 0, 1, 1], { yaw: 0, pitch: 0, wiegen: 0, led: () => led });
  const stecker = new THREE.Group();
  stecker.add(modell.wurzel);
  stecker.scale.setScalar(0.01);
  flur.add(stecker);
  const SITZ = new THREE.Vector3(0.02, PH + 0.037, 0.02).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.32).add(paket.position); // auf dem Paket
  const DREHUNG = -0.25;
  // Ihr Platz in der Wand: dort steckt in den anderen Szenen der Stecker aus Blender
  const tapo = ['Tapo', 'Tapo_LED'].map((name) => room.getObjectByName(name));
  const WANDPLATZ = new THREE.Box3().setFromObject(tapo[0]).getCenter(new THREE.Vector3()).setZ(0.027);

  // Punkte: über der Steckdose und vor dem Briefschlitz
  const OBEN = SITZ.clone().add(new THREE.Vector3(0, 0.15, 0.02));
  const AM_SCHLITZ = new THREE.Vector3(mitteX + 0.02, SCHLITZ, AUSSEN - 0.01);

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

  // Der sichere Kanal: ein Schlauch aus Licht vom Briefschlitz zur Steckdose
  const kanalMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uGrow: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: /* glsl */ `
      uniform float uTime, uGrow, uAlpha;
      varying vec2 vUv; varying vec3 vN, vV;
      void main() {
        if (vUv.y > uGrow) discard;
        float rim = pow(max(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0), 1.6);                // der Rand des Schlauchs leuchtet, die Mitte ist klar
        float flow = 0.75 + 0.25 * sin(vUv.y * 46.0 - uTime * 5.0);   // feine Wellen laufen zur Steckdose
        float tip = smoothstep(0.0, 0.05, uGrow - vUv.y);
        gl_FragColor = vec4(vec3(1.0, 0.74, 0.3) * (0.25 + 1.6 * rim) * flow, uAlpha * tip);
      }`,
  });
  const kanal = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 32, 1, true), kanalMaterial);
  kanal.geometry.translate(0, 0.5, 0); // der Schlauch wächst von seinem Anfang aus
  kanal.position.copy(AM_SCHLITZ);
  kanal.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), OBEN.clone().sub(AM_SCHLITZ).normalize());
  kanal.scale.y = OBEN.distanceTo(AM_SCHLITZ);
  flur.add(kanal);

  // Geräte-Zertifikat, Hausausweis und der Schlüssel für das Thread-Netz
  const zertifikat = createZettel('zertifikat', 0.19);
  const ausweis = createZettel('hausausweis', 0.19);
  zertifikat.castShadow = ausweis.castShadow = false; // ihr Schatten läge sonst groß auf der Tür
  const bart = new THREE.Shape();
  bart.absarc(0, 0, 0.02, 0, Math.PI * 2);
  bart.holes.push(new THREE.Path().absarc(0, 0, 0.011, 0, Math.PI * 2, true));
  const schaft = new THREE.Shape([[0.018, 0.005], [0.085, 0.005], [0.085, -0.02], [0.073, -0.02], [0.073, -0.006], [0.063, -0.006], [0.063, -0.015], [0.052, -0.015], [0.052, -0.005], [0.018, -0.005]].map(([x, y]) => new THREE.Vector2(x, y)));
  const schluessel = new THREE.Mesh(new THREE.ExtrudeGeometry([bart, schaft], { depth: 0.004, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 2 }), messing);
  flur.add(zertifikat, ausweis, schluessel);

  // Weg durch den Kanal: k = 0 am Schlitz, 1 über der Steckdose. Am Schlitz ist alles klein.
  const p = new THREE.Vector3();
  const imKanal = (object, k, gross) => {
    object.position.lerpVectors(AM_SCHLITZ, OBEN, k);
    object.scale.setScalar(Math.max(gross * (0.12 + 0.88 * stueck(k, 0, 0.55)), 1e-4));
  };
  // Der Weg der Steckdose vom Paket durch die Tür an die Wand
  const flug = new THREE.CatmullRomCurve3([SITZ, SITZ.clone().add(new THREE.Vector3(0.1, 0.5, -0.1)), new THREE.Vector3(mitteX, 1.2, INNEN - 0.2), new THREE.Vector3(1.5, 1.3, 2.6), WANDPLATZ.clone().add(new THREE.Vector3(-0.12, 0.05, 0.4)), WANDPLATZ]);

  return {
    // Punkt, auf den die Kamera im Flur scharf stellt
    plug: SITZ,
    // step: Schritt des Akts "tuer", sonst -1. t: Sekunden seit dem Klick.
    update(step, t, time) {
      const da = step >= 0;
      flur.visible = da;
      for (const o of tapo) o.visible = !da; // der Platz in der Wand gehört in diesem Akt der neuen Steckdose
      if (!da) return;
      const after = (s, t0 = 0) => step > s || (step === s && t >= t0);
      const ende = step === 7 ? t : -1; // Sekunden seit Klick 7

      // Steckdose: blinkt blau, bis sie eingerichtet ist. Dann fliegt sie durch die Tür an die Wand.
      const k = stueck(ende, OPEN + 0.5, ARRIVED);
      flug.getPoint(k, stecker.position);
      stecker.rotation.y = DREHUNG * (1 - k);
      led[0] = ende >= 0.6 ? 1 : 0;
      led[1] = ende >= 0.6 ? 1 : 0.55 + 0.45 * Math.sin(time * 5);
      modell.update(0, 0, time);

      // Schritt 1: der Scan
      const scan = step === 1 ? clamp01((t - 1.6) / 1.4) : -1;
      strich.visible = scan > 0 && scan < 1;
      strich.position.set(7.4 / 2 + 0.03, -0.5 + 1.2 * Math.cos(scan * Math.PI * 2), 0.1);

      // Schritt 2 bis 6: Bluetooth
      const funkt = after(2, 0.3) && ende < 0;
      for (const ring of ringe) {
        const u = (time / 2.4 + ring.userData.phase) % 1;
        ring.visible = funkt;
        ring.position.copy(SITZ);
        ring.quaternion.copy(camera.quaternion);
        ring.scale.setScalar(0.06 + 0.42 * u);
        ring.material.opacity = 0.75 * (1 - u) * (1 - u);
      }

      // Schritt 3: die Klappe geht auf, der Kanal wächst zur Steckdose. Mit Klick 7 schließt sich beides.
      const offen = (step === 3 ? stueck(t, 0.3, 0.9) : after(3) ? 1 : 0) * (1 - stueck(ende, 0.5, 1.0));
      klappe.rotation.x = -1.25 * offen;
      schein.color.setRGB(1.0, 0.78, 0.45).multiplyScalar(0.35 + 3.2 * offen);
      kanal.visible = offen > 0.01;
      kanalMaterial.uniforms.uTime.value = time;
      kanalMaterial.uniforms.uGrow.value = step === 3 ? stueck(t, 0.8, 1.9) : 1;
      kanalMaterial.uniforms.uAlpha.value = 0.55 * offen;

      // Schritt 4: das Zertifikat steigt aus der Steckdose, zeigt sich und reist durch den Kanal ins Haus
      const z = step === 4 ? t : -1;
      zertifikat.visible = z > 0 && z < 3.1;
      if (zertifikat.visible) {
        imKanal(zertifikat, 1 - stueck(z, 2.0, 3.1), stueck(z, 0, 0.5));
        zertifikat.position.y += 0.1 * stueck(z, 0, 0.6) * (1 - stueck(z, 2.0, 2.6));
        zertifikat.quaternion.copy(camera.quaternion);
      }

      // Schritt 5: der Hausausweis kommt aus dem Schlitz und bleibt neben der Steckdose
      const rein = stueck(ende, 0, 0.6); // mit Klick 7 verschwinden Ausweis und Schlüssel in der Steckdose
      ausweis.visible = after(5, 0.2) && rein < 1;
      if (ausweis.visible) {
        const a = step === 5 ? stueck(t, 0.2, 1.5) : 1;
        const ruhe = step === 5 ? stueck(t, 1.9, 2.7) : 1;
        imKanal(ausweis, a, 1 - 0.3 * ruhe);
        ausweis.position.add(p.set(-0.17 * ruhe, 0.1 * stueck(a, 0.5, 1) + 0.02 * ruhe + 0.004 * Math.sin(time * 1.6), 0));
        ausweis.position.lerp(SITZ, rein);
        ausweis.scale.multiplyScalar(1 - rein);
        ausweis.quaternion.copy(camera.quaternion);
      }

      // Schritt 6: der Schlüssel
      schluessel.visible = after(6, 0.2) && rein < 1;
      if (schluessel.visible) {
        const a = step === 6 ? stueck(t, 0.2, 1.5) : 1;
        const ruhe = step === 6 ? stueck(t, 1.9, 2.7) : 1;
        imKanal(schluessel, a, 1.5);
        schluessel.position.add(p.set(0.1 * ruhe, 0.1 * stueck(a, 0.5, 1) + 0.03 * ruhe + 0.004 * Math.sin(time * 1.9 + 1), 0));
        schluessel.position.lerp(SITZ, rein);
        schluessel.scale.multiplyScalar(1 - rein);
        schluessel.quaternion.copy(camera.quaternion);
        schluessel.rotateY(0.5 * Math.sin(time * 0.9));
      }

      // Schritt 7: die Tür geht auf
      const auf = stueck(ende, OPEN, OPEN + 1.9);
      tuer.rotation.y = 1.75 * auf;
      spalt.material.opacity = 0.5 + 0.4 * auf;
    },
  };
}
