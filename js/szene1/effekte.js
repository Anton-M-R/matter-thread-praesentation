// Die lebendigen Elemente: Kerzenflamme, Rauch, Dampf, Nebel, Staub im Sonnenstrahl und in der Luft,
// blinkende LEDs, Blätter, die Wanduhr.
import * as THREE from 'three';

const hash = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

function flame(position) {
  const geometry = new THREE.PlaneGeometry(0.03, 0.07);
  geometry.translate(0, 0.031, 0);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uLit: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mv.xy += position.xy; // immer zur Kamera gedreht
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLit;
      varying vec2 vUv;
      void main() {
        float flicker = 0.5 + 0.5 * sin(uTime * 9.0) * sin(uTime * 5.3 + 1.0);
        float y = vUv.y / ((0.86 + 0.14 * flicker) * max(uLit, 0.001)); // beim Verlöschen schrumpft die Flamme
        float x = (vUv.x - 0.5) * 2.0;
        x += y * y * 0.22 * sin(uTime * 6.0 + y * 3.0) + y * 0.08 * sin(uTime * 13.0);
        float width = 0.62 * pow(max(y, 0.0), 0.45) * pow(max(1.0 - y, 0.0), 0.8);
        float body = smoothstep(width, width * 0.25, abs(x)) * step(y, 1.0);
        float core = smoothstep(width * 0.6, 0.0, abs(x)) * smoothstep(0.05, 0.3, y) * smoothstep(1.0, 0.5, y);
        vec3 color = mix(vec3(1.0, 0.36, 0.05), vec3(1.0, 0.85, 0.5), core);
        color = mix(vec3(0.1, 0.25, 1.0), color, smoothstep(0.02, 0.2, y)); // blauer Fuß
        gl_FragColor = vec4(color * body * (2.5 + 5.0 * core) * smoothstep(0.0, 0.15, uLit), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  return mesh;
}

// Weiche Schwaden, die von einem Punkt aufsteigen: Dampf über dem Tee, Nebel im Zelt, Rauch der Kerze
export function wisps(origin, { count, life, rise, spread, size, opacity }) {
  const seeds = new Float32Array(count).map((_, i) => hash(i + 1));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.boundingSphere = new THREE.Sphere(origin.clone(), rise + spread + 1);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 }, uScale: { value: 1 }, uOrigin: { value: origin },
      uLife: { value: life }, uRise: { value: rise }, uSpread: { value: spread }, uSize: { value: size }, uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      uniform float uTime, uScale, uLife, uRise, uSpread, uSize;
      uniform vec3 uOrigin;
      attribute float aSeed;
      varying float vFade;
      void main() {
        float t = fract(uTime / uLife + aSeed);
        float a = aSeed * 50.0;
        vec3 p = uOrigin + vec3(
          sin(t * 5.0 + a) * uSpread * t + sin(a * 3.0) * uSpread * 0.3,
          t * uRise,
          cos(t * 4.0 + a * 1.7) * uSpread * t + cos(a * 5.0) * uSpread * 0.3);
        vFade = sin(t * 3.14159) * (1.0 - t * 0.5);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * (0.35 + t) * uScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vFade;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vec3(1.0), exp(-r * r * 3.5) * smoothstep(1.0, 0.7, r) * vFade * uOpacity);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

// Wo der Baum die Sonne verdeckt: die Schattenmaske aus Blender, quer zur Sonne aufgespannt
const SUNLIGHT = /* glsl */ `
  uniform sampler2D tMask;
  uniform vec3 uMaskCenter, uMaskRight, uMaskUp;
  uniform float uMaskSize;
  float sunlight(vec3 p) {
    vec3 d = p - uMaskCenter;
    return 1.0 - texture2D(tMask, vec2(dot(d, uMaskRight), dot(d, uMaskUp)) / uMaskSize + 0.5).a;
  }`;

function sunlightUniforms(mask, info) {
  return {
    tMask: { value: mask },
    uMaskCenter: { value: new THREE.Vector3().fromArray(info.center) },
    uMaskRight: { value: new THREE.Vector3().fromArray(info.right) },
    uMaskUp: { value: new THREE.Vector3().fromArray(info.up) },
    uMaskSize: { value: info.size },
  };
}

// Der Weg des Sonnenlichts vom Fenster zum Boden als schiefes Prisma: e1, e2 spannen das Fenster auf, e3 folgt der Sonne
function beam(glass, sunDir) {
  const size = glass.getSize(new THREE.Vector3());
  const e1 = size.x > size.z ? new THREE.Vector3(size.x, 0, 0) : new THREE.Vector3(0, 0, size.z);
  const e2 = new THREE.Vector3(0, size.y, 0);
  const e3 = sunDir.clone().multiplyScalar(glass.max.y / -sunDir.y);
  return new THREE.Matrix4().makeBasis(e1, e2, e3).setPosition(glass.min);
}

// Sichtbarer Sonnenstrahl: summiert entlang des Sehstrahls, wie viel Licht in der Luft hängt
function shaft(fromBeam, sun) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...sun, uToBeam: { value: fromBeam.clone().invert() }, uColor: { value: new THREE.Color() } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${SUNLIGHT}
      uniform mat4 uToBeam;
      uniform vec3 uColor;
      varying vec3 vWorld;
      void main() {
        vec3 dir = normalize(vWorld - cameraPosition);
        vec3 ro = (uToBeam * vec4(cameraPosition, 1.0)).xyz;
        vec3 rd = (uToBeam * vec4(dir, 0.0)).xyz;
        vec3 a = -ro / rd, b = (1.0 - ro) / rd;
        float near = max(max(max(min(a.x, b.x), min(a.y, b.y)), min(a.z, b.z)), 0.0);
        float far = min(min(max(a.x, b.x), max(a.y, b.y)), max(a.z, b.z));
        if (dir.y < 0.0) far = min(far, -cameraPosition.y / dir.y); // am Boden ist Schluss
        float len = max(far - near, 0.0);
        float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float sum = 0.0;
        for (int i = 0; i < 12; i++) {
          vec3 p = cameraPosition + dir * (near + len * (float(i) + jitter) / 12.0);
          float across = (uToBeam * vec4(p, 1.0)).x;
          sum += sunlight(p) * smoothstep(0.03, 0.05, abs(across - 0.5)); // Mittelsteg des Fensters
        }
        gl_FragColor = vec4(uColor * len * sum / 12.0, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5), material);
  mesh.matrix.copy(fromBeam);
  mesh.matrixAutoUpdate = false;
  return mesh;
}

// Staubkörner, die im Sonnenstrahl aufblitzen
function dust(fromBeam, sun, count) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const bottom = fromBeam.elements[13]; // Höhe der Fensterunterkante
  const top = bottom + fromBeam.elements[5];
  for (let i = 0; i < count; i++) {
    const height = hash(i * 3 + 2);
    const toFloor = (bottom + height * (top - bottom)) / top; // so weit reicht der Strahl bis zum Boden
    const p = new THREE.Vector3(hash(i * 3 + 1), height, (0.05 + 0.9 * hash(i * 3 + 3)) * toFloor).applyMatrix4(fromBeam);
    positions.set([p.x, p.y, p.z], i * 3);
    seeds[i] = hash(i + 0.5);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...sun, uTime: { value: 0 }, uScale: { value: 1 }, uColor: { value: new THREE.Color() } },
    vertexShader: /* glsl */ `
      ${SUNLIGHT}
      uniform float uTime, uScale;
      attribute float aSeed;
      varying float vGlint;
      void main() {
        float a = aSeed * 80.0;
        vec3 p = position + 0.07 * vec3(sin(uTime * 0.11 + a), sin(uTime * 0.07 + a * 1.3), cos(uTime * 0.09 + a * 0.7));
        float glint = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * (0.6 + aSeed * 1.8) + a), 3.0);
        vGlint = glint * sunlight(p);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = max(1.2, (0.0015 + 0.003 * aSeed) * uScale / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vGlint;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(uColor * vGlint * smoothstep(1.0, 0.2, r), 1.0);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

// Staub in der Luft des ganzen Zimmers. Nah vor der Kamera werden die Körner zu großen, blassen Scheiben:
// Das gibt Nahaufnahmen Tiefe, ohne dass man den Staub bewusst sieht.
function airDust(count) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions.set([-2.8 + 5.6 * hash(i * 3 + 11), 0.15 + 2.3 * hash(i * 3 + 12), 0.1 + 5.0 * hash(i * 3 + 13)], i * 3);
    seeds[i] = hash(i + 0.25);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uColor: { value: new THREE.Color() } },
    vertexShader: /* glsl */ `
      uniform float uTime, uScale;
      attribute float aSeed;
      varying float vAlpha;
      void main() {
        float a = aSeed * 90.0;
        vec3 p = position + 0.12 * vec3(sin(uTime * 0.07 + a), sin(uTime * 0.05 + a * 1.3), cos(uTime * 0.06 + a * 0.7));
        p.y += 0.03 * sin(uTime * 0.31 + a * 2.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        float size = max((0.0016 + 0.0022 * aSeed) * uScale / d, 1.0);
        float bokeh = smoothstep(1.2, 0.25, d);                 // nah an der Kamera: unscharf, also groß und blass
        gl_PointSize = size * (1.0 + 5.0 * bokeh);
        vAlpha = (0.5 + 0.5 * sin(uTime * (0.4 + aSeed) + a)) / (1.0 + 22.0 * bokeh) * smoothstep(0.12, 0.3, d);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(uColor * vAlpha * smoothstep(1.0, 0.55, r), 1.0);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

// Leichte Bewegung für Blätter: verschiebt die Punkte umso mehr, je höher sie sitzen
export function sway(material, uTime, amount) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `#include <begin_vertex>
      float swayHeight = max(position.y, 0.0);
      transformed.x += ${amount} * swayHeight * sin(uTime * 1.1 + position.y * 5.0 + position.z * 3.0);
      transformed.z += ${amount} * swayHeight * sin(uTime * 0.8 + position.x * 4.0);`,
    );
  };
  material.customProgramCacheKey = () => 'sway' + amount;
}

export function createEffects(scene, room, sunDir, treeShadow, info) {
  const at = (name) => room.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  const uTime = { value: 0 };

  const candleFlame = flame(at('A_Flamme'));
  const candleLight = new THREE.PointLight(0xff9a45, 0.05, 1.6, 2);
  candleLight.position.copy(candleFlame.position).y += 0.03;
  const steam = wisps(at('A_Dampf'), { count: 9, life: 5, rise: 0.22, spread: 0.035, size: 0.075, opacity: 0.16 });
  const smoke = wisps(at('A_Flamme'), { count: 7, life: 3.2, rise: 0.4, spread: 0.03, size: 0.05, opacity: 0 });
  const fog = wisps(at('A_Nebel'), { count: 26, life: 11, rise: 1.0, spread: 0.2, size: 0.42, opacity: 0.1 });
  scene.add(candleFlame, candleLight, steam, smoke, fog);
  const timed = [candleFlame, steam, smoke, fog].map((o) => o.material.uniforms.uTime);
  const scaled = [steam, smoke, fog].map((o) => o.material.uniforms.uScale);
  let smoking = 0; // Rauchfahne direkt nach dem Verlöschen
  let wasLit = 1;

  // Sonnenstrahl und Staub am Fenster in der Rückwand
  const sun = sunlightUniforms(treeShadow, info.schatten);
  const fromBeam = beam(new THREE.Box3().setFromObject(room.getObjectByName('Fenster_Hinten_Glas')), sunDir);
  const light = shaft(fromBeam, sun);
  const motes = dust(fromBeam, sun, 450);
  scene.add(light, motes);
  timed.push(motes.material.uniforms.uTime);
  scaled.push(motes.material.uniforms.uScale);
  const sunColors = [[light.material.uniforms.uColor, 0.022], [motes.material.uniforms.uColor, 0.06]];

  // Staub in der Luft: schwach, in der Farbe des Himmelslichts
  const air = airDust(1400);
  scene.add(air);
  timed.push(air.material.uniforms.uTime);
  scaled.push(air.material.uniforms.uScale);

  // LEDs flackern wie bei Datenverkehr: WLAN und Netzwerk am Router, die grüne LED am Raspberry Pi
  const own = (name) => {
    const o = room.getObjectByName(name);
    o.material = o.material.clone();
    return o.material;
  };
  const wlan = own('Router_LED_WLAN');
  const lan = own('Router_LED_LAN');
  const pi = own('Pi_LED_Gruen');
  const wlanOn = 3;

  // Die Wanduhr läuft: Der Sekundenzeiger springt, der Minutenzeiger wandert mit
  const hands = ['second', 'minute'].map((name) => {
    const hand = room.getObjectByName(`wall_clock_${name}_hand`);
    return { hand, start: hand.quaternion.clone() };
  });
  const turn = new THREE.Quaternion();
  const AXIS = new THREE.Vector3(0, 0, 1); // die Uhr hängt an der Rückwand

  return {
    uTime,
    setSun(color) { // Sonnenstrahl und Staub leuchten in der Farbe der Sonne
      for (const [uniform, amount] of sunColors) uniform.value.copy(color).multiplyScalar(amount);
    },
    // state.candle und state.steam: 1 an, 0 aus
    update(time, dt, pointScale, state) {
      uTime.value = time;
      for (const u of timed) u.value = time;
      for (const u of scaled) u.value = pointScale;
      if (wasLit > 0.5 && state.candle <= 0.5) smoking = 1;
      wasLit = state.candle;
      smoking = state.candle > 0.5 ? 0 : Math.max(smoking - dt / 6, 0);
      candleFlame.material.uniforms.uLit.value = state.candle;
      smoke.material.uniforms.uOpacity.value = 0.3 * smoking;
      steam.material.uniforms.uOpacity.value = 0.16 * state.steam;
      candleLight.intensity = 0.05 * state.candle * (0.8 + 0.2 * Math.sin(time * 9.0) * Math.sin(time * 5.3 + 1.0));
      wlan.emissiveIntensity = hash(Math.floor(time * 9)) > 0.35 ? wlanOn : wlanOn * 0.1;
      lan.emissiveIntensity = hash(Math.floor(time * 13) + 40) > 0.5 ? wlanOn : wlanOn * 0.15;
      pi.emissiveIntensity = hash(Math.floor(time * 6) + 90) > 0.6 ? wlanOn : wlanOn * 0.05;
      air.material.uniforms.uColor.value.setRGB(0.9, 0.95, 1.0).multiplyScalar(0.05 + 0.1 * (1 - state.mood));
      const seconds = Math.floor(time) + Math.min((time % 1) / 0.12, 1); // jede Sekunde ein kurzer Sprung
      hands.forEach(({ hand, start }, i) => hand.quaternion.copy(start).premultiply(turn.setFromAxisAngle(AXIS, (-seconds * Math.PI) / (i ? 1800 : 30))));
    },
  };
}
