// Die Wohnung um das Zimmer, von oben gesehen (blender/wohnung_build.py). Sie gehört zu den Thread-Folien:
// Der Fensterkontakt im Zimmer funkt zur Steckdose im Flur, von dort geht es durch Küche oder Wohnzimmer weiter.
// Dieses Modul zeigt alles, was man vom Funknetz sieht. Was wann zu sehen ist, steht je Klick unter "netz" in ablauf.js:
//   offen     Sekunde, in der das Fenster aufgeht, oder true, wenn es schon offen ist
//   led       Zeiten [von, bis], in denen der Fensterkontakt funkt
//   wach      Geräte, die immer zuhören: unter ihnen liegt ein grüner Schein
//   linien    Funkstrecken [von, nach, art, ab, seite], art: frei, weg, tot, wlan, stern. ab: Sekunde, in der die Strecke erscheint
//   zeichen   Schilder an einem Gerät: { an, text, art, versatz, von, bis } oder mit zeiten: [[von, bis], ...]
//   wellen    Funkwellen am Boden: { at, von, farbe, radius, dauer }
//   raeume    die Namen der Räume liegen auf dem Boden
//   licht     Sekunde, in der die Stehlampe im Wohnzimmer angeht. Sie brennt nur in der rechten Hälfte des geteilten Bildes.
//   wachSeite der Schein unter den wachen Geräten liegt nur in dieser Hälfte
// "seite" an einer Linie, einem Zeichen oder einer Welle: 1 oder 2. Dann ist es nur in einer Hälfte des geteilten Bildes zu sehen.
import * as THREE from 'three';
import { textur } from '../modelle/teile.js';
import { FUNK } from './papier.js';

const SCHRIFT = 'Calibri, Carlito, sans-serif';
const hell = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const FARBEN = { thread: hell(FUNK.thread.farbe, 2.2), wlan: hell(FUNK.wlan.farbe, 2.0), orange: hell('#FF7B22', 2.2), blau: hell('#4C8DF0', 2.0) };
const LINIEN = { // Farbe, Breite in Metern, gestrichelt
  frei: [hell('#C9CED6', 1.2), 0.028, 1],
  weg: [hell(FUNK.thread.farbe, 1.9), 0.05, 0],
  wlan: [hell(FUNK.wlan.farbe, 1.8), 0.05, 0],
  stern: [hell('#4C8DF0', 1.8), 0.05, 0],
  tot: [hell('#E0402A', 1.7), 0.034, 1],
};
const damp = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt));
const zwischen = (t, item) => (item.zeiten ? item.zeiten.some(([von, bis]) => t >= von && t < bis) : t >= (item.von ?? 0) && t < (item.bis ?? Infinity));
const schluessel = (item, felder) => felder.map((f) => JSON.stringify(item[f] ?? null)).join('|');

// Schild, das sich zur Kamera dreht und immer lesbar bleibt. art: pin, rolle, blase, warnung, frage, schlaf, kreuz, batterie, leer
function schild({ text = '', art = 'pin', hoch = 0.5 }) {
  const stil = {
    pin: ['#ffffff', '#1d1d1f', 700], rolle: [null, '#ffffff', 400], blase: ['#6CBB3C', '#ffffff', 700], gelb: ['#FFC40A', '#1d1d1f', 700],
    warnung: ['#ED7D31', '#ffffff', 700], frage: ['#ffffff', '#7F7F7F', 700], schlaf: [null, '#ffffff', 700], kreuz: [null, '#FF4A30', 700],
    batterie: ['#ffffff', '#6CBB3C', 700], leer: ['#ffffff', '#F2A900', 700],
  }[art];
  const messen = document.createElement('canvas').getContext('2d');
  messen.font = `${stil[2]} 96px ${SCHRIFT}`;
  const batterie = art === 'batterie' || art === 'leer';
  const breite = batterie ? 250 : Math.max(Math.ceil(messen.measureText(text).width) + 96, 160);
  const map = textur(breite, 160, (g, w, h) => {
    if (stil[0]) {
      g.fillStyle = stil[0];
      g.beginPath();
      g.roundRect(6, 6, w - 12, h - 12, 74);
      g.fill();
    }
    g.fillStyle = stil[1];
    if (batterie) { // Batterie: Rahmen, Pol und Füllstand
      g.strokeStyle = '#404040';
      g.lineWidth = 9;
      g.strokeRect(56, 46, 124, 68);
      g.fillStyle = '#404040';
      g.fillRect(184, 64, 12, 32);
      g.fillStyle = stil[1];
      g.fillRect(66, 56, (art === 'leer' ? 0.45 : 1) * 104, 48);
      return;
    }
    g.font = `${art === 'schlaf' ? 'italic ' : ''}${stil[2]} ${art === 'kreuz' ? 150 : 96}px ${SCHRIFT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (!stil[0]) { // Schrift ohne Schild: ein dunkler Rand hält sie lesbar
      g.lineWidth = 14;
      g.strokeStyle = 'rgba(20,24,30,0.75)';
      g.lineJoin = 'round';
      g.strokeText(text, w / 2, 86);
    }
    g.fillText(text, w / 2, 86);
  });
  const material = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { map: { value: map }, uSize: { value: new THREE.Vector2(hoch * breite / 160, hoch) }, uAlpha: { value: 0 }, uWeit: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform vec2 uSize;
      uniform float uAlpha, uWeit;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mv.xy += position.xy * uSize * uWeit * (0.8 + 0.2 * uAlpha); // zur Kamera gedreht, springt leicht auf
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float uAlpha;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(map, vUv);
        gl_FragColor = vec4(c.rgb * 1.9, c.a * uAlpha);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return { mesh, uAlpha: material.uniforms.uAlpha, uWeit: material.uniforms.uWeit };
}

// Name eines Raums, flach auf dem Boden. Alle Namen haben dieselbe Schrifthöhe.
function bodenschrift(text, x, z) {
  const messen = document.createElement('canvas').getContext('2d');
  messen.font = `700 150px ${SCHRIFT}`;
  const breite = Math.ceil(messen.measureText(text).width) + 40;
  const map = textur(breite, 220, (g, w, h) => {
    g.font = `700 150px ${SCHRIFT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.fillText(text, w / 2, h / 2 + 8);
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.42 * breite / 220, 0.42), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.03, z);
  mesh.renderOrder = 1;
  return mesh;
}

// Funkstrecke: ein Band zwischen zwei Geräten, immer über der Szene
function linie(a, b, art) {
  const [farbe, breit, strich] = LINIEN[art];
  const lang = a.distanceTo(b);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { uColor: { value: farbe }, uAlpha: { value: 0 }, uLang: { value: lang }, uStrich: { value: strich }, uWachsen: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uAlpha, uLang, uStrich, uWachsen;
      varying vec2 vUv;
      void main() {
        if (vUv.y > uWachsen) discard;
        float luecke = step(0.55, fract(vUv.y * uLang / 0.42)) * uStrich;
        gl_FragColor = vec4(uColor, uAlpha * (1.0 - luecke));
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(breit / 2, breit / 2, 1, 8, 1, true), material);
  mesh.position.lerpVectors(a, b, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  mesh.scale.y = lang;
  mesh.frustumCulled = false;
  return { mesh, uAlpha: material.uniforms.uAlpha, uWachsen: material.uniforms.uWachsen };
}

export function createWohnung(scene, graphics, room, flat, acts) {
  scene.add(flat);
  flat.updateMatrixWorld(true);
  const zentrale = flat.getObjectByName('Zentrale');
  flat.getObjectByName('Aussen_Rasen').position.y += 0.012; // knapp über der grünen Fläche, die man aus dem Zimmer sieht

  // Schnittflächen und alles unter freiem Himmel: gleichmäßig hell, wie bei bedecktem Wetter
  flat.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.name === 'Schnitt') o.material = new THREE.MeshBasicMaterial({ color: 0x34373c });
    else if (m.name.startsWith('Aussen_')) {
      o.material = new THREE.MeshBasicMaterial({ map: m.map, color: m.map ? new THREE.Color(0.36, 0.38, 0.38) : m.color.clone().multiplyScalar(0.3) });
      o.castShadow = o.receiveShadow = false;
    }
  });
  zentrale.layers.set(1); // die Zentrale gibt es nur im Stern, in der linken Hälfte des geteilten Bildes

  // Orte der Geräte
  const ziel = new THREE.Vector3();
  const anker = (name) => flat.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  const mitte = (name) => new THREE.Box3().setFromObject(room.getObjectByName(name)).getCenter(new THREE.Vector3());
  const oben = (name) => {
    const b = new THREE.Box3().setFromObject(room.getObjectByName(name));
    return b.getCenter(new THREE.Vector3()).setY(b.max.y);
  };
  const NODES = {
    kontakt: mitte('Kontakt'), flur: anker('A_Flur_Stecker'), kueche: anker('A_Kueche_Stecker'), wohn: anker('A_Wohn_Stecker'),
    router: mitte('Router'), tv: anker('A_TV'), drucker: anker('A_Drucker'), laptop: anker('A_Laptop'), flurlampe: anker('A_Flurlampe'),
    levoit: oben('Levoit_Oben'), tuerkontakt: anker('A_Tuerkontakt'), thermo: anker('A_Thermometer'), kuechenkontakt: anker('A_Kuechenkontakt'),
    schalter: anker('A_Schalter'), zentrale: anker('A_Zentrale'), wohnlampe: anker('A_Wohnlampe'),
  };
  NODES.luecke = NODES.zentrale.clone().lerp(NODES.wohnlampe, 0.5); // dort endet im Stern der Befehl an die Lampe
  // Stationen für die Sendungen: Dort verschwindet eine Nachricht im Gerät, darüber schwebt sie.
  const SCHWEB = { kontakt: [0.3, -0.25, 0.6], flur: [0.1, 0.75, 0.3], kueche: [-0.45, 0.6, 0.1], wohn: [-0.45, 0.85, 0.15], schalter: [0.4, 0.3, 0.1], wohnlampe: [-0.3, 0.45, 0.3], luecke: [0, 0.4, 0] };
  const stations = {};
  for (const [name, p] of Object.entries(NODES)) {
    if (name === 'router') continue; // der Border Router im Regal ist schon eine Station des Zimmers
    stations[name] = { ort: p, schweb: p.clone().add(new THREE.Vector3(...(SCHWEB[name] ?? [0, 0.7, 0.15]))) };
  }

  // Fenster: Der rechte Flügel dreht sich an seinen Bändern nach innen
  const fluegel = room.getObjectByName('Fenster_Hinten_Fluegel');
  const led = room.getObjectByName('Kontakt_LED');
  led.material = led.material.clone();
  let offen = 0;
  let funkt = 0;

  // Alles, was in irgendeinem Schritt vorkommt, wird einmal angelegt und später nur ein- und ausgeblendet
  const netze = Object.values(acts).flatMap((a) => a.steps).map((s) => s.netz).filter(Boolean);
  const ebene = (mesh, seite) => {
    if (seite) mesh.layers.set(seite);
    return mesh;
  };
  const zeichen = new Map();
  const linien = new Map();
  const ZEICHEN = ['an', 'text', 'art', 'versatz', 'seite', 'hoch'];
  const LINIE = ['0', '1', '2', '4'];
  for (const n of netze) {
    for (const z of n.zeichen ?? []) {
      const key = schluessel(z, ZEICHEN);
      if (zeichen.has(key)) continue;
      const s = schild(z);
      s.mesh.position.copy(NODES[z.an]).add(new THREE.Vector3(...(z.versatz ?? [0, 0.35, 0.55])));
      s.alpha = 0;
      graphics.add(ebene(s.mesh, z.seite));
      zeichen.set(key, s);
    }
    for (const l of n.linien ?? []) {
      const key = schluessel(l, LINIE);
      if (linien.has(key)) continue;
      const s = linie(NODES[l[0]], NODES[l[1]], l[2]);
      s.alpha = 0;
      graphics.add(ebene(s.mesh, l[4]));
      if (l[2] === 'tot') { // ein rotes Kreuz in der Mitte der Strecke
        s.kreuz = schild({ text: '×', art: 'kreuz', hoch: 0.9 });
        s.kreuz.mesh.position.lerpVectors(NODES[l[0]], NODES[l[1]], 0.5);
        graphics.add(ebene(s.kreuz.mesh, l[4]));
      }
      linien.set(key, s);
    }
  }

  // Schein am Boden unter Geräten, die immer zuhören
  const fleck = textur(256, 256, (g) => {
    const v = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    v.addColorStop(0, 'rgba(255,255,255,1)');
    v.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    v.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = v;
    g.fillRect(0, 0, 256, 256);
  });
  const schein = {};
  for (const name of new Set(netze.flatMap((n) => n.wach ?? []))) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: fleck, color: FARBEN.thread, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(NODES[name].x, 0.035, NODES[name].z);
    m.position.add(ziel.set(2.8 - m.position.x, 0, 4 - m.position.z).normalize().multiplyScalar(0.35)); // ein Stück von der Wand weg in den Raum
    flat.add(m);
    schein[name] = { mesh: m, alpha: 0 };
  }

  // Die Stehlampe im Wohnzimmer brennt: ein warmer Hof um den Schirm und echtes Licht im Raum.
  // Das Licht liegt auf Ebene 2: Es zählt nur für die rechte Hälfte des geteilten Bildes.
  const warm = new THREE.Color(1.0, 0.72, 0.4);
  const hof = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: fleck, color: warm.clone().multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  const lampenlicht = new THREE.PointLight(warm, 0, 7.5, 1.6);
  for (const o of [hof, lampenlicht]) {
    o.position.copy(NODES.wohnlampe);
    o.layers.set(2);
    flat.add(o);
  }
  let licht = 0;

  // Funkwellen: Ringe, die sich am Boden ausbreiten. Sie liegen über der Szene, damit man sie durch alle Räume sieht.
  const wellen = Array.from({ length: 14 }, () => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 128), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color() }, uAlpha: { value: 0 } },
      vertexShader: 'varying float vR; void main() { vR = length(position.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uColor; uniform float uAlpha; varying float vR; void main() { float k = (vR - 0.9) / 0.1; gl_FragColor = vec4(uColor, uAlpha * k * k); }',
    }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    m.frustumCulled = false;
    graphics.add(m);
    return m;
  });

  const raeume = [['Flur', 0.9, 7.6], ['Küche', 6.3, 7.74], ['Wohnzimmer', 5.5, 4.25], ['Zimmer', -1.7, 4.25]].map((r) => {
    const m = bodenschrift(...r);
    graphics.add(m);
    return m;
  });
  let schriftAlpha = 0;

  return {
    stations,

    // n: "netz" des aktuellen Schritts oder undefined außerhalb der Wohnung. t: Sekunden seit dem Klick.
    update(n, t, time, dt, camera) {
      flat.visible = Boolean(n);
      const hoehe = THREE.MathUtils.smoothstep(camera.position.y, 2.6, 6); // Schilder gelten nur für den Blick von oben
      n ??= {};

      // Fenster und Kontakt
      const auf = n.offen === true || (n.offen !== undefined && t >= n.offen) ? 1 : 0;
      offen = damp(offen, auf, 3.2, dt);
      fluegel.rotation.y = -0.74 * offen;
      const sendet = (n.led ?? []).some(([von, bis]) => t >= von && t < bis) ? 1 : 0;
      funkt = damp(funkt, sendet, 12, dt);
      led.material.emissiveIntensity = 0.15 + 7 * funkt;

      // Stehlampe im Wohnzimmer
      licht = damp(licht, n.licht !== undefined && t >= n.licht ? 1 : 0, 6, dt);
      hof.visible = licht > 0.01;
      hof.material.opacity = licht;
      hof.quaternion.copy(camera.quaternion);
      lampenlicht.intensity = 12 * licht;

      const jetztZeichen = new Map((n.zeichen ?? []).map((z) => [schluessel(z, ZEICHEN), z]));
      for (const [key, s] of zeichen) {
        const z = jetztZeichen.get(key);
        const sichtbar = z && zwischen(t, z) ? (z.immer ? 1 : hoehe) : 0;
        s.alpha = damp(s.alpha, sichtbar, 7, dt);
        s.mesh.visible = s.alpha > 0.01;
        s.uAlpha.value = s.alpha;
        // Größe: bleibt aus der Ferne lesbar, wächst in der Nähe nicht über ihr Maß
        s.uWeit.value = THREE.MathUtils.clamp(camera.position.distanceTo(s.mesh.position) / 15, 0.36, 1.6);
        if (z?.art === 'schlaf') s.mesh.position.y = NODES[z.an].y + (z.versatz?.[1] ?? 0.35) + 0.05 * Math.sin(time * 1.6);
      }
      const jetztLinien = new Map((n.linien ?? []).map((l) => [schluessel(l, LINIE), l]));
      for (const [key, s] of linien) {
        const l = jetztLinien.get(key);
        const von = l?.[3] ?? 0;
        s.alpha = damp(s.alpha, l && t >= von ? hoehe : 0, 6, dt);
        s.mesh.visible = s.alpha > 0.01;
        s.uAlpha.value = s.alpha * 0.95;
        s.uWachsen.value = l ? THREE.MathUtils.clamp((t - von) / 0.5, 0, 1) : 1;
        if (s.kreuz) {
          s.kreuz.mesh.visible = s.mesh.visible;
          s.kreuz.uAlpha.value = s.alpha;
        }
      }
      for (const [name, s] of Object.entries(schein)) {
        s.alpha = damp(s.alpha, n.wach?.includes(name) ? 1 : 0, 4, dt);
        s.mesh.visible = s.alpha > 0.01;
        s.mesh.layers.set(n.wachSeite ?? 0);
        s.mesh.material.opacity = s.alpha * (0.5 + 0.08 * Math.sin(time * 1.3 + s.mesh.position.x));
      }
      schriftAlpha = damp(schriftAlpha, n.raeume ? hoehe * 0.62 : 0, 5, dt);
      for (const m of raeume) {
        m.visible = schriftAlpha > 0.01;
        m.material.opacity = schriftAlpha;
      }
      wellen.forEach((m, i) => {
        const w = n.wellen?.[i];
        const u = w ? (t - w.at) / (w.dauer ?? 1.1) : -1;
        m.visible = u >= 0 && u < 1;
        if (!m.visible) return;
        m.layers.set(w.seite ?? 0);
        m.position.copy(NODES[w.von]).setY(0.06);
        m.scale.setScalar(0.15 + (w.radius ?? 2.6) * (1 - (1 - u) * (1 - u)));
        m.material.uniforms.uColor.value.copy(FARBEN[w.farbe ?? 'thread']);
        m.material.uniforms.uAlpha.value = 0.95 * (1 - u) * (1 - u);
      });
    },
  };
}
