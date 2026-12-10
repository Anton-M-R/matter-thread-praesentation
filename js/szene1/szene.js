// Das Zimmer. Es kommt aus Blender (blender/szene1_*.py), der Ablauf aller Akte steht in ablauf.js.
// Akt "heute" ist Szene 1: Schritt 0 ist die Office-Folie, bei Schritt 1 fährt die Kamera aus dem Monitor heraus
// in das Zimmer, bei Schritt 9 friert das Bild ein und landet als Foto auf der nächsten Folie.
// Die anderen Akte sind Besuche im selben Zimmer. Sie beginnen und enden als Foto im Rahmen ihrer eigenen Folie.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ACTS, SIGNS, TOTALE, targets, phoneState, traceStep } from './ablauf.js';
import { drawSlide } from './folie.js';
import { createOutside } from './aussen.js';
import { createEffects, sway } from './effekte.js';
import { createDevices, HUE } from './geraete.js';
import { createTraces, label } from './spuren.js';
import { createPhone, createCard } from './handy.js';
import { createPost } from './nachbearbeitung.js';
import { createShipments } from './sendungen.js';
import { createFlur, STATIONS } from './flur.js';
import { createWohnung } from './wohnung.js';

const ASSETS = new URL('../../assets/szene1/', import.meta.url).href;
const FOV = 50;
const FADE = 0.35;    // Sekunden für die Überblendung zwischen Folie und Szene
const FREEZE = 1.4;   // Sekunden, in denen das eingefrorene Bild auf die nächste Folie wandert
const MAX_PIXELS = 2560 * 1440; // mehr rechnet die Szene nicht, sonst ruckelt es auf Retina-Bildschirmen
const EXPOSURE = 1.0;

// Licht je Stimmung, die Stimmung blendet von sonnig nach grau. Die Lightmaps sind mit weißem Licht der Stärke 1 gebacken.
const SUNNY = { sky: new THREE.Color(0.9, 0.95, 1.0).multiplyScalar(13), warmth: 0.4, saturation: 1.08, skyGain: 2.6, gardenGain: 4.5 };
const GREY = { sky: new THREE.Color(0.9, 0.96, 1.06).multiplyScalar(21), warmth: -0.55, saturation: 0.66, skyGain: 2.3, gardenGain: 3.4 };
const SUN = new THREE.Color(1.0, 0.9, 0.76).multiplyScalar(12);
const SUN_BOUNCE = 2.0; // das indirekte Sonnenlicht etwas stärker als gerechnet: gibt dem Zimmer Wärme
const TENT = new THREE.Color(1.0, 0.85, 0.95).multiplyScalar(0.07);
const LAMPS = new THREE.Color(1.0, 0.8, 0.56).multiplyScalar(0.42); // die Lampen der Wohnung, warm

// Die Folie auf dem Monitor soll nach dem Tonemapping so aussehen wie im Browser.
// Deshalb rechnet dieses Material die ACES-Kurve von three.js vorab heraus. Weiß landet bei 93 %.
function screenMaterial(map) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uExposure: { value: EXPOSURE } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float uExposure;
      varying vec2 vUv;
      void main() {
        vec3 y = texture2D(map, vUv).rgb * 0.93;
        vec3 a = 1.0 - 0.983729 * y, b = 0.0245786 - 0.4329510 * y, c = 0.000090537 + 0.238081 * y;
        gl_FragColor = vec4((-b + sqrt(b * b + 4.0 * a * c)) / (2.0 * a) * 0.6 / uExposure, 1.0);
      }`,
  });
}

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const damp = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt));

// Mischt gebackene Lightmaps zu einer. layers: bis zu vier Kanäle { map, scale }. So lassen sich Sonne, Himmel und Lampen getrennt regeln.
function createLightmap(renderer, layers) {
  const size = layers[0].map.image.width;
  // Ohne Mipmaps: sonst mischen sich bei flachem Blick benachbarte Inseln des Atlas in die Wandränder
  const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false });
  target.texture.channel = 1; // zweiter UV-Satz
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  black.needsUpdate = true;
  const colors = [0, 1, 2, 3].map(() => new THREE.Color());
  const quad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: {
      tA: { value: layers[0].map }, tB: { value: layers[1]?.map ?? black }, tC: { value: layers[2]?.map ?? black }, tD: { value: layers[3]?.map ?? black },
      uA: { value: colors[0] }, uB: { value: colors[1] }, uC: { value: colors[2] }, uD: { value: colors[3] },
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D tA, tB, tC, tD;
      uniform vec3 uA, uB, uC, uD;
      varying vec2 vUv;
      vec3 decode(sampler2D map) { return pow(texture2D(map, vUv).rgb, vec3(2.2)); }
      void main() {
        gl_FragColor = vec4(decode(tA) * uA + decode(tB) * uB + decode(tC) * uC + decode(tD) * uD, 1.0);
      }`,
  }));
  return {
    texture: target.texture,
    // light: je Kanal die Farbe seines Lichts
    update(...light) {
      light.forEach((color, i) => colors[i].copy(color).multiplyScalar(layers[i].scale));
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      quad.render(renderer);
      renderer.setRenderTarget(previous);
    },
  };
}

// Objekte mit Lightmap bekommen ihr diffuses Licht nur von dort, nicht zusätzlich aus der Umgebungskarte.
function useLightmapOnly(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <lights_fragment_maps>',
    THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', ''),
  );
}

function prepareMaterials(room, lightmap, uTime) {
  const variants = new Map();
  room.traverse((o) => {
    if (!o.isMesh) return;
    const baked = Boolean(o.userData.lm || o.parent.userData.lm);
    const key = o.material.uuid + baked;
    if (!variants.has(key)) {
      const m = o.material.clone();
      if (baked) {
        m.lightMap = lightmap;
        m.lightMapIntensity = Math.PI; // Blender backt Leuchtdichte, three.js erwartet Bestrahlungsstärke
        m.onBeforeCompile = useLightmapOnly;
      }
      if (m.name.endsWith('_leaves')) sway(m, uTime, '0.006');
      if (m.name.startsWith('LED_')) m.emissiveIntensity = m.name === 'LED_Blau' ? 1.5 : 3; // hell, aber unter der Schwelle für den Bloom
      variants.set(key, m);
    }
    o.material = variants.get(key);
    o.castShadow = o.receiveShadow = true;
    if (o.name.startsWith('Blocker')) { // massive Wände: werfen nur Schatten
      o.receiveShadow = false;
      // Die Außenseite zählt für den Schatten: so liegt er sicher vor der Wand, und an den Kanten dringt kein Licht durch
      o.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.FrontSide });
    }
    if (o.name.endsWith('_Glas') || o.material.name.endsWith('_glass')) {
      o.castShadow = false;
      o.material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.03, transparent: true, opacity: 0.06, depthWrite: false });
    }
  });
}

export async function createSzene1(canvas, slides) {
  const textures = new THREE.TextureLoader();
  const load = (file, colorSpace = THREE.SRGBColorSpace, flipY = true) => textures.loadAsync(ASSETS + file).then((t) => {
    t.colorSpace = colorSpace;
    t.flipY = flipY;
    return t;
  });
  const info = await (await fetch(ASSETS + 'szene.json')).json();
  const layer = (set, name) => load(set[name].file, THREE.NoColorSpace, false).then((map) => ({ map, scale: set[name].scale }));
  const [gltf, flatGltf, roomLayers, flatLayers, skySunny, skyCloudy, gardenSunny, gardenCloudy, treeShadow] = await Promise.all([
    new GLTFLoader().loadAsync(ASSETS + 'zimmer.glb'), new GLTFLoader().loadAsync(ASSETS + 'wohnung.glb'),
    Promise.all(['himmel', 'sonne', 'hue', 'zelt'].map((name) => layer(info.lightmaps, name))),
    Promise.all(['himmel', 'lampen'].map((name) => layer(info.wohnung.lightmaps, name))),
    load('himmel_sonnig.jpg'), load('himmel_bedeckt.jpg'), load(info.garten.files[0]), load(info.garten.files[1]), load(info.schatten.file),
    document.fonts.load('700 76px Carlito'), // für die Schilder der Clouds
  ]);

  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;

  const scene = new THREE.Scene();
  const graphics = new THREE.Scene(); // Datenspuren und Schilder: liegen über der Szene und bleiben scharf
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.05, 800);
  const room = gltf.scene;
  scene.add(room);
  room.updateMatrixWorld(true);

  const sunDir = new THREE.Vector3().fromArray(info.sonne);
  const lightmap = createLightmap(renderer, roomLayers);
  const flatLightmap = createLightmap(renderer, flatLayers);
  const outside = createOutside(scene, room, info, { skySunny, skyCloudy, gardenSunny, gardenCloudy, treeShadow });
  const effects = createEffects(scene, room, sunDir, treeShadow, info);
  prepareMaterials(room, lightmap.texture, effects.uTime);
  room.getObjectByName('Raum_Decke').material.side = THREE.FrontSide; // von oben sieht man durch die Decke ins Zimmer
  const flat = flatGltf.scene;
  prepareMaterials(flat, flatLightmap.texture, effects.uTime);
  const wohnung = createWohnung(scene, graphics, room, flat, ACTS);
  const devices = createDevices(scene, room);
  const post = createPost(renderer, scene, graphics, camera);
  const HEUTE = ACTS.heute.steps;
  const cameras = { 3: HEUTE[3].camera[0].pose.position, 4: HEUTE[4].camera[0].pose.position, wide: TOTALE.position };
  const traces = createTraces(graphics, room, cameras, post.depth, post.resolution);
  const shipments = createShipments(scene, room, camera, { ...STATIONS, ...wohnung.stations });
  const flur = createFlur(scene, room, camera);
  // Schilder über einzelnen Geräten, im Stil der Cloud-Schilder aus Szene 1
  const signs = Object.entries(SIGNS).map(([name, { text, at, size }]) => {
    const sign = label({}, text, new THREE.Vector3(...at), size, Math.max(512, text.length * 50));
    graphics.add(sign.mesh);
    return { name, ...sign };
  });
  const card = createCard();
  const allSteps = Object.values(ACTS).flatMap((a) => a.steps);
  const phones = { handy: createPhone(allSteps.map((s) => s.phone?.screen)), handy2: createPhone(allSteps.map((s) => s.phone2?.screen)) };

  // Sonne: direktes Licht mit Schatten. Ihr indirekter Anteil steckt in der Lightmap.
  const sun = new THREE.DirectionalLight(SUN, 1);
  const center = new THREE.Vector3(0, 1.3, 2.6);
  sun.position.copy(center).addScaledVector(sunDir, -25);
  sun.target.position.copy(center);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(4096);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 45 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  sun.shadow.radius = 2.5;
  sun.shadow.autoUpdate = false; // nichts Großes bewegt sich: der Schatten wird einmal gerechnet
  sun.shadow.needsUpdate = true;
  scene.add(sun, sun.target);

  // Der Monitor zeigt die Office-Folie
  const screen = room.getObjectByName('Monitor_Bild');
  const slideTexture = new THREE.CanvasTexture(drawSlide(slides));
  slideTexture.colorSpace = THREE.SRGBColorSpace;
  slideTexture.flipY = false; // wie alle Texturen aus dem GLB
  slideTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  screen.material = screenMaterial(slideTexture);
  screen.castShadow = false;
  const screenBox = new THREE.Box3().setFromObject(screen);
  const screenCenter = screenBox.getCenter(new THREE.Vector3());

  // Spiegelungen: die Umgebung von der Zimmermitte aus aufnehmen, neu nach jedem Wechsel der Stimmung
  const cubeTarget = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  const cubeCamera = new THREE.CubeCamera(0.1, 500, cubeTarget);
  cubeCamera.position.set(0, 1.4, 2.4);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let reflectedMood = -1;
  let reflections = null;
  function captureReflections(mood) {
    cubeCamera.update(renderer, scene);
    reflections?.dispose();
    reflections = pmrem.fromCubemap(cubeTarget.texture);
    scene.environment = reflections.texture;
    reflectedMood = mood;
  }

  // Geteiltes Bild: links sieht man zusätzlich Ebene 1, rechts Ebene 2. So zeigt jede Hälfte ihr eigenes Netz.
  const halves = [1, 2].map((layer) => {
    const half = camera.clone();
    half.layers.enable(layer);
    return half;
  });
  let pointScale = 1;
  function resize() {
    const ratio = Math.min(window.devicePixelRatio, Math.sqrt(MAX_PIXELS / (window.innerWidth * window.innerHeight)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    post.setSize(window.innerWidth, window.innerHeight, ratio);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    for (const half of halves) {
      half.aspect = camera.aspect / 2;
      half.updateProjectionMatrix();
    }
    pointScale = (window.innerHeight * ratio) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
  }
  window.addEventListener('resize', resize);
  resize();

  // Pose vor dem Monitor: Er deckt sich genau mit der Folie im Browserfenster.
  let startDistance = 0;
  function startPose() {
    const height = screenBox.max.y - screenBox.min.y;
    const fit = window.innerHeight / slides.getBoundingClientRect().height;
    startDistance = (height / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2))) * fit;
    const position = screenCenter.clone().setZ(screenCenter.z + startDistance);
    return { position, target: screenCenter.clone(), focusOn: screenCenter.clone(), blur: 0 };
  }

  // Zustand: Die Geräte nähern sich weich ihrem Ziel aus ablauf.js. So bleibt jeder Klick unterbrechbar, auch rückwärts.
  const state = { mood: 0, rain: 0, hue: HUE.warm.clone(), levoit: 0, fan: 0, listening: 0, error: 0, candle: 1, steam: 1, internet: 1 };
  const RATES = { mood: 0.55, rain: 0.35, levoit: 2.5, fan: 1.4, listening: 4, error: 4, candle: 3, steam: 0.5, internet: 12 };
  const light = { sky: new THREE.Color(), sun: new THREE.Color(), bounce: new THREE.Color() };

  function applyState(time, dt) {
    const goal = targets(act, step, stepTime, traces.arrival, shipments.landed[act]);
    for (const key in RATES) state[key] = damp(state[key], goal[key], RATES[key], dt);
    state.hue.lerp(HUE[goal.hue], 1 - Math.exp(-3 * dt));

    // Stimmung: Die Sonne verschwindet hinter Wolken, der Himmel wird heller und kühler
    const m = state.mood;
    const clouds = 4 * m * (1 - m); // ziehende Wolken, solange es weder sonnig noch ganz bedeckt ist
    const sunAmount = (1 - THREE.MathUtils.smoothstep(m, 0.15, 0.75)) * (1 - 0.45 * clouds * (0.5 + 0.5 * Math.sin(time * 0.45)));
    light.sun.copy(SUN).multiplyScalar(sunAmount);
    light.sky.copy(SUNNY.sky).lerp(GREY.sky, THREE.MathUtils.smoothstep(m, 0.05, 0.6)); // der Himmel hellt auf, bevor die Sonne ganz weg ist
    sun.color.copy(light.sun);
    lightmap.update(light.sky, light.bounce.copy(light.sun).multiplyScalar(SUN_BOUNCE), state.hue, TENT);
    if (def().netz) flatLightmap.update(light.sky, LAMPS);
    effects.setSun(light.sun);
    const mix = THREE.MathUtils.smoothstep(m, 0, 0.9);
    outside.sky.uMix.value = outside.garden.uMix.value = mix;
    outside.sky.uGain.value = THREE.MathUtils.lerp(SUNNY.skyGain, GREY.skyGain, m);
    outside.garden.uGain.value = THREE.MathUtils.lerp(SUNNY.gardenGain, GREY.gardenGain, m);
    post.grade.uWarmth.value = THREE.MathUtils.lerp(SUNNY.warmth, GREY.warmth, m);
    post.grade.uSaturation.value = THREE.MathUtils.lerp(SUNNY.saturation, GREY.saturation, m);

    effects.update(time, dt, pointScale, state);
    devices.update(state, time, dt, pointScale);
    outside.garden.uTime.value = outside.uTime.value = time;
    outside.rain.value = state.rain;
    if (Math.abs(goal.mood - m) < 0.02 && Math.abs(reflectedMood - m) > 0.1) captureReflections(m);
  }

  // Kamera: Jede Pose aus ablauf.js wird von der aktuellen Pose aus angefahren.
  let act = 'heute';
  let step = 0;
  let stepTime = 0;
  let cameraKey = HEUTE[0].camera[0];
  let tween = null;
  let fade = 0;
  let running = false;
  let leaving = false; // die Folie hat gewechselt, während die Szene lief: sie blendet aus
  let time = 0;
  const timer = new THREE.Timer();
  const pose = { ...startPose(), focus: 3, exposure: 1 };
  const def = () => ACTS[act].steps[step];

  const resolve = (key) => {
    const p = key.pose === 'folie' ? startPose() : key.pose;
    return { position: p.position, target: p.target, blur: key.follow ?? p.blur, focus: p.position.distanceTo(p.focusOn), exposure: p.exposure ?? 1 };
  };

  // Wählt die Pose, die jetzt dran ist, und startet die Fahrt dorthin
  function aimCamera(instantly) {
    let key = def().camera[0];
    for (const k of def().camera) if (stepTime >= (k.at ?? 0)) key = k;
    if (key !== cameraKey && key.pose === cameraKey.pose && !instantly) cameraKey = key; // dieselbe Einstellung: Die Kamera bleibt, wo sie ist
    if (key !== cameraKey || instantly) {
      const to = resolve(key);
      const from = { position: pose.position.clone(), target: pose.target.clone(), blur: pose.blur, focus: pose.focus, exposure: pose.exposure };
      let duration = key.duration;
      const monitor = act === 'heute' && step <= 1;
      if (monitor) { // aus der Folie heraus oder zurück: kürzer, wenn die Kamera schon unterwegs ist
        const share = from.position.distanceTo(to.position) / startPose().position.distanceTo(TOTALE.position);
        duration *= THREE.MathUtils.clamp(share, 0.35, 1);
      }
      // Die Fahrt aus der Folie beginnt erst, wenn die Szene die Folie überblendet hat
      tween = { from, to, duration, t: fade === 0 && monitor && step === 1 ? -FADE / duration : 0 };
      if (instantly) tween.t = 1 - 1e-6;
      cameraKey = key;
    }
  }

  function moveCamera(dt) {
    if (tween) {
      tween.t = Math.min(tween.t + dt / tween.duration, 1);
      const e = easeInOut(Math.max(tween.t, 0));
      pose.position.lerpVectors(tween.from.position, tween.to.position, e);
      pose.target.lerpVectors(tween.from.target, tween.to.target, e);
      pose.blur = THREE.MathUtils.lerp(tween.from.blur, tween.to.blur, e);
      pose.focus = THREE.MathUtils.lerp(tween.from.focus, tween.to.focus, e);
      pose.exposure = THREE.MathUtils.lerp(tween.from.exposure, tween.to.exposure, e);
      if (tween.t === 1) tween = null;
      crept = 0;
    }
    // Farbkorrektur und ein leichtes Atmen der Kamera setzen ein, sobald sie den Monitor verlässt
    const away = THREE.MathUtils.smoothstep(pose.position.distanceTo(screenCenter), startDistance, startDistance + 1.5);
    // Steht die Kamera, schiebt sie sich ganz langsam auf ihr Ziel zu: Das Bild bleibt in Bewegung
    if (!tween && away > 0.99 && crept < CREEP_MAX) {
      const step = Math.min(CREEP * dt, CREEP_MAX - crept);
      pose.position.addScaledVector(creepDirection.subVectors(pose.target, pose.position).normalize(), step);
      crept += step;
    }
    post.grade.uAmount.value = away;
    renderer.toneMappingExposure = EXPOSURE * pose.exposure;
    camera.position.copy(pose.position);
    camera.position.x += away * 0.025 * Math.sin(time * 0.21);
    camera.position.y += away * 0.012 * Math.sin(time * 0.17 + 1.3);
    camera.lookAt(pose.target);
    camera.updateMatrixWorld();
  }

  const CREEP = 0.012, CREEP_MAX = 0.12; // Meter pro Sekunde und Meter insgesamt
  const creepDirection = new THREE.Vector3();
  let crept = 0;

  // Schärfe: Mit "follow" stellt die Kamera auf die Sendung scharf, die gerade unterwegs ist.
  let focus = 3;
  function setFocus(dt) {
    const wanted = cameraKey.follow && shipments.focus ? camera.position.distanceTo(shipments.focus) : pose.focus;
    focus = damp(focus, wanted, 5, dt);
    post.setFocus(focus, pose.blur);
  }

  // Punkte in der Szene, an denen ein Handy sitzt. hinten: dort beginnen die Datenspuren.
  // ort und schweb: hinter dem Handy und daneben, dort erscheinen die Sendungen.
  const FRONT = 0.62; // so weit vor der Kamera
  const atScreen = (x, y, distance) => {
    const p = new THREE.Vector3((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2, 0.5).unproject(camera);
    return p.sub(camera.position).normalize().multiplyScalar(distance).add(camera.position);
  };
  function locatePhones() {
    const points = {};
    for (const [name, phone] of Object.entries(phones)) {
      const r = phone.rect();
      if (!r) continue;
      const inward = r.left > window.innerWidth / 2 ? -1 : 1; // zur Bildmitte
      const edge = inward < 0 ? r.left : r.right;
      const y = r.top + r.height * 0.5;
      points[name] = {
        top: atScreen(r.left + r.width / 2, r.top + r.height * 0.04, 0.7),
        ort: atScreen(r.left + r.width / 2, y, FRONT),
        schweb: atScreen(edge + inward * 0.4 * window.innerHeight, y, FRONT),
      };
    }
    return points;
  }

  function update(dt, instantly = false) {
    aimCamera(instantly);
    moveCamera(dt);
    applyState(time, instantly ? 1e3 : dt);
    const points = locatePhones();
    traces.update(traceStep(act, step), stepTime, instantly ? 1e3 : dt, time, points.handy?.top ?? null, post.resolution.y);
    const moving = shipments.update(act, step, stepTime, time, points);
    flur.update(act === 'tuer' ? step : -1, stepTime, time, points.handy, state.fan);
    wohnung.update(def().netz, stepTime, time, instantly ? 1e3 : dt, camera);
    outside.setAbove(camera.position.y > 2.6); // über der Decke: kein Gartenbild, kein Regen im Blick
    sun.shadow.needsUpdate = moving; // Papier wirft Schatten, solange es im Bild ist
    for (const [name, phone] of Object.entries(phones)) phone.state(phoneState(act, step, stepTime, shipments.landed[act], name));
    card.state(phoneState(act, step, stepTime, shipments.landed[act], 'karte'));
    for (const sign of signs) {
      sign.alpha = damp(sign.alpha, def().signs?.includes(sign.name) ? 1 : 0, 5, instantly ? 1e3 : dt);
      sign.mesh.visible = sign.alpha > 0.01;
      sign.uniforms.uAlpha.value = sign.alpha;
    }
    setFocus(instantly ? 1e3 : dt);
    for (const half of halves) {
      half.position.copy(camera.position);
      half.quaternion.copy(camera.quaternion);
      half.updateMatrixWorld();
    }
    post.render(dt, def().split ? halves : null);
  }

  function frame(now) {
    if (!running) return;
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.05);
    time += dt;
    stepTime += dt;
    aimCamera(false);
    const show = !leaving && (act !== 'heute' || step > 0 || tween !== null);
    fade = THREE.MathUtils.clamp(fade + (show ? dt : -dt) / FADE, 0, 1);
    canvas.style.opacity = fade;
    if (!show && fade === 0) {
      running = false;
      canvas.style.visibility = 'hidden';
      return;
    }
    if (def().back !== undefined && stepTime >= def().back) return freeze(true); // der Besuch ist vorbei: zurück in den Rahmen
    update(dt);
    requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true;
    canvas.style.visibility = 'visible';
    timer.reset();
    requestAnimationFrame(frame);
  }

  // Das Bild friert ein und wandert als Foto in den Rahmen auf der Folie. Rückwärts wächst es wieder auf.
  let frozen = false;
  let freezeTimer = 0;
  const picture = () => document.getElementById(ACTS[act].picture);
  const overPicture = () => {
    const r = picture().getBoundingClientRect();
    return `translate(${r.left}px, ${r.top}px) scale(${r.width / window.innerWidth}, ${r.height / window.innerHeight})`;
  };
  const setPhones = (on) => {
    phones.handy.set(on ? def().phone ?? null : null);
    phones.handy2.set(on ? def().phone2 ?? null : null);
    card.set(on ? def().card ?? null : null);
  };

  let settle = () => {};
  function freeze(animate) {
    const p = picture();
    setPhones(false);
    update(0, !animate);
    p.src = canvas.toDataURL('image/jpeg', 0.92); // direkt nach dem Zeichnen, sonst ist der Puffer leer
    p.style.aspectRatio = `${canvas.width} / ${canvas.height}`;
    running = false;
    frozen = true;
    clearTimeout(freezeTimer);
    settle = () => {
      clearTimeout(freezeTimer);
      p.classList.add('da');
      canvas.style.visibility = 'hidden';
    };
    if (!animate) return settle();
    canvas.style.transition = `transform ${FREEZE}s cubic-bezier(0.6, 0, 0.2, 1)`;
    canvas.style.transform = overPicture();
    freezeTimer = setTimeout(settle, FREEZE * 1000 + 50);
  }

  function unfreeze() {
    frozen = false;
    clearTimeout(freezeTimer);
    picture().classList.remove('da');
    canvas.style.transition = 'none';
    canvas.style.transform = overPicture();
    canvas.style.opacity = fade = 1;
    canvas.getBoundingClientRect(); // Startlage übernehmen, bevor die Rückfahrt beginnt
    canvas.style.transition = `transform ${FREEZE * 0.7}s cubic-bezier(0.6, 0, 0.2, 1)`;
    canvas.style.transform = 'none';
    start();
  }

  // Zeigt Schritt "next" des Akts. Der nächste Klick läuft ab, alles andere zeigt gleich den Endzustand.
  function setStep(nextAct, next) {
    next = THREE.MathUtils.clamp(next, 0, ACTS[nextAct].steps.length - 1);
    if (nextAct === act && next === step && !leaving) return;
    const sameAct = nextAct === act;
    const alive = (running && !leaving) || frozen || (act === 'heute' && step === 0); // Szene 1 wartet bei Schritt 0 hinter der Folie
    const follows = sameAct && alive && next === step + 1;
    const stepBack = sameAct && frozen && next === step - 1; // aus dem Rahmen einen Klick zurück: das Bild wächst wieder auf
    if (frozen && !follows && !stepBack) { // Sprung aus einem eingefrorenen Bild: wie ein neuer Einstieg
      settle();
      frozen = false;
    }
    const wasRunning = sameAct && ((running && !leaving) || frozen); // ein anderer Akt beginnt immer neu
    leaving = false;
    if (!wasRunning) { // Einstieg aus der Folie oder mitten in die Szene
      slideTexture.image = drawSlide(slides);
      slideTexture.needsUpdate = true;
      Object.assign(pose, startPose(), { focus: 3, exposure: 1 });
      cameraKey = HEUTE[0].camera[0];
      canvas.style.transition = 'none';
      canvas.style.transform = 'none';
    }
    act = nextAct;
    step = next;
    stepTime = follows ? 0 : 1e3;
    // Eingefroren: Nach dem nächsten Klick wandert das Bild in den Rahmen, sonst steht es sofort dort.
    // "back" ohne Klick davor: der Besuch ist schon vorbei.
    if (def().frozen || (def().back !== undefined && !follows)) return freeze(follows && wasRunning && !frozen);
    setPhones(true);
    if (frozen) return unfreeze();
    if (!wasRunning && !follows) update(0, true);
    if (act !== 'heute') canvas.style.opacity = fade = 1;
    start();
  }

  // Die Folie gehört zu keinem Akt: Eine laufende Szene blendet aus, ein wanderndes Foto kommt sofort an.
  function leave() {
    setPhones(false);
    if (frozen) settle();
    if (running) leaving = true;
  }

  camera.position.copy(pose.position);
  camera.lookAt(pose.target);
  applyState(0, 1e3);
  captureReflections(0);
  flat.visible = true; // einmal mit der Wohnung übersetzen: sonst ruckelt der erste Blick von oben
  flatLightmap.update(light.sky, LAMPS);
  await renderer.compileAsync(scene, camera);
  await renderer.compileAsync(scene, halves[1]); // die rechte Hälfte des geteilten Bildes hat ein Licht mehr
  flat.visible = false;
  post.render(0);

  return { setStep, leave };
}
