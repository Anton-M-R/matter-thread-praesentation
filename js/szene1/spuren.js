// Datenspuren: feine Lichtbänder zwischen Handy, Router, Cloud und Geräten, dazu die Namensschilder der Clouds.
// Sie liegen als Grafik über der Szene und bleiben scharf. Die Spuren prüfen selbst gegen die Tiefe der Szene,
// die Schilder sind immer zu sehen.
import * as THREE from 'three';
import { BREAK } from './ablauf.js';

const SAMPLES = 40;
// kräftige Farben, damit die Spuren auch vor hellen Wänden stehen: WLAN und Internet blau, Zigbee grün
const COLORS = { ip: new THREE.Color(0.05, 0.4, 1.0), zigbee: new THREE.Color(0.25, 0.9, 0.05), mqtt: new THREE.Color(0.05, 0.4, 1.0) };

// Wege als Folge von Stationen. "~" vor einer Station: Zigbee. "@": Cloud vor dem Fenster. local: läuft ohne Internet.
const PATHS = {
  hue: { stops: ['handy', 'router', 'bridge', '~lampe'], local: true },
  levoit: { stops: ['handy', 'router', '@VeSync', 'router', 'levoit'] },
  tapo: { stops: ['handy', 'router', '@Tapo', 'router', 'tapo'] },
  zelt: { stops: ['esp', 'router', 'pi'], local: true, kind: 'mqtt' },
  zeltHandy: { stops: ['pi', 'router', 'handy'] },
  alexaLamp: { stops: ['echo', 'router', '@Amazon', '@Philips', 'router', 'bridge', '~lampe'] },
  alexaFan: { stops: ['@Amazon', '@Tapo', 'router', 'tapo'] },
};

// Wo die Schilder im Fenster erscheinen (Punkt in der Fensterebene), je Kamerablick
const WINDOW_POINTS = {
  3: { VeSync: [-1.0, 1.95] },
  4: { Tapo: [-0.98, 1.8] },
  wide: { Amazon: [-0.98, 2.03], Philips: [-1.67, 2.03], Tapo: [-0.98, 1.66], VeSync: [-1.67, 1.66] },
};

const DEPTH_TEST = /* glsl */ `
  uniform sampler2D tDepth;
  uniform vec2 uResolution;
  bool hidden() { return gl_FragCoord.z > texture2D(tDepth, gl_FragCoord.xy / uResolution).x; }`;

function ribbon(shared, kind, length) {
  const count = SAMPLES * 2;
  const geometry = new THREE.BufferGeometry();
  const attribute = (name, size) => {
    const a = new THREE.BufferAttribute(new Float32Array(count * size), size);
    geometry.setAttribute(name, a);
    return a;
  };
  const position = attribute('position', 3);
  const prev = attribute('aPrev', 3);
  const next = attribute('aNext', 3);
  const side = attribute('aSide', 1);
  const along = attribute('aU', 1);
  const index = [];
  for (let i = 0; i < SAMPLES; i++) {
    side.setX(i * 2, -1);
    side.setX(i * 2 + 1, 1);
    along.setX(i * 2, i / (SAMPLES - 1));
    along.setX(i * 2 + 1, i / (SAMPLES - 1));
    if (i < SAMPLES - 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide, // das Band hat je nach Richtung im Bild die Vorder- oder Rückseite vorn
    uniforms: {
      ...shared,
      uColor: { value: COLORS[kind] }, uHead: { value: 0 }, uAlpha: { value: 0 }, uBroken: { value: 0 },
      uPackets: { value: Math.max(1, Math.round(length * (kind === 'mqtt' ? 5 : 1.5))) }, uDotted: { value: kind === 'mqtt' ? 1 : 0 },
    },
    vertexShader: /* glsl */ `
      uniform vec2 uResolution;
      uniform float uWidth;
      attribute vec3 aPrev, aNext;
      attribute float aSide, aU;
      varying float vU, vSide;
      void main() {
        mat4 m = projectionMatrix * modelViewMatrix;
        vec4 here = m * vec4(position, 1.0), before = m * vec4(aPrev, 1.0), after = m * vec4(aNext, 1.0);
        vec2 dir = normalize((after.xy / after.w - before.xy / before.w) * uResolution + 1e-5);
        here.xy += vec2(-dir.y, dir.x) * aSide * uWidth / uResolution * here.w; // feste Breite in Pixeln
        gl_Position = here;
        vU = aU;
        vSide = aSide;
      }`,
    fragmentShader: /* glsl */ `
      ${DEPTH_TEST}
      uniform vec3 uColor;
      uniform float uHead, uAlpha, uBroken, uPackets, uDotted, uTime;
      varying float vU, vSide;
      void main() {
        if (vU > uHead || hidden()) discard;
        float across = smoothstep(1.0, 0.35, abs(vSide));
        float travel = fract(vU * uPackets - uTime * 0.9);
        float pulse = mix(pow(1.0 - travel, 5.0), smoothstep(0.0, 0.08, travel) * smoothstep(0.42, 0.3, travel), uDotted);
        float head = uHead < 0.999 ? exp(-(uHead - vU) * 30.0) : 0.0; // der Kopf leuchtet, solange er unterwegs ist
        float glow = 1.1 + 4.0 * pulse + 9.0 * head; // die Grundlinie bleibt satt in der Farbe, Pakete und Kopf leuchten auf
        float solid = mix(1.0, pulse, uDotted); // MQTT: einzelne Pakete statt einer Linie
        // gerissen: rot aufflackern und verlöschen
        float flicker = step(0.5, fract(sin(floor(uTime * 24.0) * 91.7 + floor(vU * 9.0) * 13.1) * 43758.5));
        vec3 color = mix(uColor * glow, vec3(1.0, 0.1, 0.04) * 4.0, min(uBroken * 3.0, 1.0));
        float alive = mix(1.0, flicker, min(uBroken * 3.0, 1.0)) * (1.0 - uBroken);
        gl_FragColor = vec4(color, across * solid * uAlpha * alive);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return {
    mesh,
    uniforms: material.uniforms,
    setPoints(points) {
      for (let i = 0; i < SAMPLES; i++) {
        const p = points[i], a = points[Math.max(i - 1, 0)], b = points[Math.min(i + 1, SAMPLES - 1)];
        for (const k of [i * 2, i * 2 + 1]) {
          position.setXYZ(k, p.x, p.y, p.z);
          prev.setXYZ(k, a.x, a.y, a.z);
          next.setXYZ(k, b.x, b.y, b.z);
        }
      }
      position.needsUpdate = prev.needsUpdate = next.needsUpdate = true;
    },
  };
}

// size: Breite in Metern. width: Breite der Zeichenfläche, 512 reicht für ein kurzes Wort.
export function label(shared, name, position, size, width = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.roundRect(6, 6, width - 12, 148, 74);
  ctx.fill();
  ctx.fillStyle = '#1d1d1f';
  ctx.font = '700 96px Calibri, Carlito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, width / 2, 86, width - 82);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: { ...shared, map: { value: map }, uSize: { value: new THREE.Vector2(size, size * 160 / width) }, uAlpha: { value: 0 }, uBroken: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform vec2 uSize;
      uniform float uAlpha;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mv.xy += position.xy * uSize * (0.8 + 0.2 * uAlpha); // zur Kamera gedreht, springt leicht auf
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float uAlpha, uBroken;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(map, vUv); // ohne Tiefenprüfung: das Schild soll immer lesbar sein
        vec3 offline = mix(vec3(0.55), vec3(0.75, 0.2, 0.15), 1.0 - c.g); // ohne Internet: grau, die Schrift rot
        gl_FragColor = vec4(mix(c.rgb * 1.9, offline, uBroken), c.a * uAlpha * (1.0 - 0.45 * uBroken));
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.position.copy(position);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1; // über den Spuren, damit keine Linie durch den Namen läuft
  return { mesh, uniforms: material.uniforms, position, alpha: 0, broken: 0 };
}

export function createTraces(graphics, room, cameras, depth, resolution) {
  const shared = { tDepth: { value: depth }, uResolution: { value: resolution }, uTime: { value: 0 }, uWidth: { value: 6 } };
  const box = (name) => new THREE.Box3().setFromObject(room.getObjectByName(name));
  const center = (name) => box(name).getCenter(new THREE.Vector3());
  const onTop = (name, lift = 0.015) => center(name).setY(box(name).max.y + lift);
  const stations = {
    router: center('Router_LED_WLAN').add(new THREE.Vector3(0, 0.03, -0.07)),
    bridge: onTop('Hue_Bridge'),
    pi: onTop('Raspberry_Pi'),
    lampe: center('Hue_Schirm'),
    levoit: onTop('Levoit_Oben'),
    tapo: center('Tapo').add(new THREE.Vector3(0, 0, 0.03)),
    echo: onTop('Echo_Deckel'),
    esp: center('Zelt_ESP_LED'),
  };

  const legs = [];
  const labels = [];
  const views = {};
  function view(key) {
    if (!views[key]) {
      views[key] = { camera: cameras[key], labels: {}, paths: {} };
      for (const [name, [x, y]] of Object.entries(WINDOW_POINTS[key] ?? {})) {
        // Das Schild hängt draußen in der Verlängerung des Blicks durch diesen Punkt im Fenster
        const inWindow = new THREE.Vector3(x, y, 0);
        const reach = inWindow.distanceTo(cameras[key]);
        const position = inWindow.clone().addScaledVector(inWindow.clone().sub(cameras[key]).normalize(), 3);
        const l = label(shared, name, position, 0.62 * (reach + 3) / reach);
        l.inWindow = inWindow;
        graphics.add(l.mesh);
        labels.push(l);
        views[key].labels[name] = l;
      }
    }
    return views[key];
  }

  // Punkte einer Teilstrecke. from oder to darf fehlen: dann ist es das Handy, dessen Punkt sich mit der Kamera bewegt.
  function route(a, b, bend) {
    const viaWindow = (inside, cloud) => new THREE.CatmullRomCurve3([
      inside, inside.clone().lerp(cloud.inWindow, 0.5).add(new THREE.Vector3(0, 0.18 + bend, 0)), cloud.inWindow, cloud.position,
    ]);
    if (a.inWindow && b.inWindow) return new THREE.LineCurve3(a.position, b.position).getSpacedPoints(SAMPLES - 1);
    if (b.inWindow) return viaWindow(a, b).getSpacedPoints(SAMPLES - 1);
    if (a.inWindow) return viaWindow(b.clone().add(new THREE.Vector3(0, 0, 0.04)), a).getSpacedPoints(SAMPLES - 1).reverse();
    const middle = a.clone().lerp(b, 0.5);
    middle.y += 0.1 * a.distanceTo(b) + bend;
    return new THREE.QuadraticBezierCurve3(a, middle, b).getSpacedPoints(SAMPLES - 1);
  }

  // Legt die Teilstrecken eines Wegs für einen Kamerablick an. Liefert sie mit Startzeit und Dauer.
  function path(key, name, speed = 1) {
    const v = view(key);
    if (!v.paths[name]) {
      const { stops, local = false, kind = 'ip' } = PATHS[name];
      const bend = 0.035 * Object.keys(v.paths).length; // jeder Weg etwas anders gebogen, damit sie nicht aufeinander liegen
      const resolve = (stop) => (stop === 'handy' ? null : stop.startsWith('@') ? v.labels[stop.slice(1)] : stations[stop.replace('~', '')]);
      v.paths[name] = stops.slice(1).map((stop, i) => {
        const a = resolve(stops[i]), b = resolve(stop);
        const points = route(a ?? b.clone().add(new THREE.Vector3(1, 0, 1)), b ?? a.clone().add(new THREE.Vector3(1, 0, 1)), bend);
        const length = points.reduce((sum, p, j) => sum + (j ? p.distanceTo(points[j - 1]) : 0), 0);
        const r = ribbon(shared, stop.startsWith('~') ? 'zigbee' : kind, length);
        r.setPoints(points);
        graphics.add(r.mesh);
        const leg = {
          ...r, a, b, bend, length, local, head: 0, alpha: 0, broken: 0,
          phone: !a || !b, cloud: Boolean(a?.inWindow || b?.inWindow), startLabel: a?.inWindow && a, endLabel: b?.inWindow && b,
        };
        legs.push(leg);
        return leg;
      });
    }
    let at = 0;
    return v.paths[name].map((leg) => {
      const duration = THREE.MathUtils.clamp(leg.length / 6, 0.2, 0.6) / speed;
      const entry = { leg, at, duration };
      at += duration;
      return entry;
    });
  }

  const starting = (entries, start) => entries.map((e) => ({ ...e, at: e.at + start }));
  const end = (entries) => entries.at(-1).at + entries.at(-1).duration;
  const done = (entries) => starting(entries, -1e6);

  // Fahrplan je Schritt. Start in Sekunden nach dem Klick: erst wenn die Kamera angekommen ist.
  const hue = starting(path(2, 'hue'), 2.0);
  const levoit = starting(path(3, 'levoit'), 2.0);
  const tapo = starting(path(4, 'tapo'), 2.2);
  const alexaLamp = starting(path('wide', 'alexaLamp'), 4.0);
  const alexaFan = starting(path('wide', 'alexaFan'), alexaLamp[2].at); // zweigt bei Amazon ab
  const everything = ['hue', 'levoit', 'tapo', 'zelt', 'zeltHandy'].flatMap((name) => path('wide', name, 1.5));
  const schedule = {
    2: hue,
    3: levoit,
    4: tapo,
    5: [...starting(path(5, 'zelt'), 2.2), ...starting(path(5, 'zeltHandy'), 3.0)],
    6: [...alexaLamp, ...alexaFan],
    7: [...done(alexaLamp), ...done(alexaFan), ...starting(everything, 1.0)],
    8: done([...alexaLamp, ...alexaFan, ...everything]),
  };
  schedule[9] = schedule[8]; // das eingefrorene Bild
  schedule.lokal = done(path('wide', 'zelt', 1.5)); // am Ende des Vortrags: nur das Pilz-Zelt funkt noch über MQTT

  const damp = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt));
  return {
    // Sekunden nach dem Klick, bis die Spur am Gerät ankommt
    arrival: { hue: end(hue), levoit: end(levoit), tapo: end(tapo), alexaLamp: end(alexaLamp), alexaFan: end(alexaFan) },

    update(step, t, dt, time, phone, height) {
      shared.uTime.value = time;
      shared.uWidth.value = 6 * height / 1080;
      const active = new Map((schedule[step] ?? []).map((e) => [e.leg, e]));
      const offline = step >= 8 && t >= BREAK;
      for (const l of labels) l.target = 0;
      for (const leg of legs) {
        const entry = active.get(leg);
        let alpha = 0;
        if (entry) {
          leg.head = THREE.MathUtils.clamp((t - entry.at) / entry.duration, 0, 1);
          alpha = 1;
          if (step >= 8 && (leg.phone || (offline && !leg.cloud && !leg.local))) alpha = 0;
          if (leg.endLabel && leg.head >= 1) leg.endLabel.target = 1;
          if (leg.startLabel && leg.head > 0) leg.startLabel.target = 1;
        }
        leg.alpha = damp(leg.alpha, alpha, 6, dt);
        leg.broken = damp(leg.broken, entry && offline && leg.cloud ? 1 : 0, 2.2, dt);
        if (!entry && leg.alpha < 0.01) leg.head = 0;
        leg.mesh.visible = leg.alpha > 0.01 && leg.head > 0;
        leg.uniforms.uHead.value = leg.head;
        leg.uniforms.uAlpha.value = leg.alpha;
        leg.uniforms.uBroken.value = leg.broken;
        if (leg.phone && leg.mesh.visible && phone) leg.setPoints(route(leg.a ?? phone, leg.b ?? phone, leg.bend));
      }
      for (const l of labels) {
        l.alpha = damp(l.alpha, l.target, 7, dt);
        l.broken = damp(l.broken, offline ? 1 : 0, 3, dt);
        l.mesh.visible = l.alpha > 0.01;
        l.uniforms.uAlpha.value = l.alpha;
        l.uniforms.uBroken.value = l.broken;
      }
    },
  };
}
