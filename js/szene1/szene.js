// Szene 1: Mein Smart Home. Das Zimmer kommt aus Blender (blender/szene1_*.py), der Ablauf steht in ablauf.js.
// Schritt 0 ist die Office-Folie. Bei Schritt 1 fährt die Kamera aus dem Monitor heraus in das Zimmer.
// Bei Schritt 9 friert das Bild ein und landet als Foto auf der nächsten Folie.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { STEPS, TOTALE, targets } from './ablauf.js';
import { drawSlide } from './folie.js';
import { createOutside } from './aussen.js';
import { createEffects, sway } from './effekte.js';
import { createDevices, HUE } from './geraete.js';
import { createTraces } from './spuren.js';
import { createPhone } from './handy.js';
import { createPost } from './nachbearbeitung.js';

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

// Mischt die gebackenen Lightmaps zu einer. So lassen sich Sonne, Himmel und Lampen getrennt regeln.
function createLightmap(renderer, info, maps) {
  const size = maps.himmel.image.width;
  // Ohne Mipmaps: sonst mischen sich bei flachem Blick benachbarte Inseln des Atlas in die Wandränder
  const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false });
  target.texture.channel = 1; // zweiter UV-Satz
  const quad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: {
      tSky: { value: maps.himmel }, tSun: { value: maps.sonne }, tHue: { value: maps.hue }, tTent: { value: maps.zelt },
      uSky: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uHue: { value: new THREE.Color() },
      uTent: { value: new THREE.Color() },
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D tSky, tSun, tHue, tTent;
      uniform vec3 uSky, uSun, uHue, uTent;
      varying vec2 vUv;
      vec3 decode(sampler2D map) { return pow(texture2D(map, vUv).rgb, vec3(2.2)); }
      void main() {
        gl_FragColor = vec4(decode(tSky) * uSky + decode(tSun) * uSun + decode(tHue) * uHue + decode(tTent) * uTent, 1.0);
      }`,
  }));
  const u = quad.material.uniforms;
  const scale = info.lightmaps;
  return {
    texture: target.texture,
    update(sky, sun, hue) {
      u.uSky.value.copy(sky).multiplyScalar(scale.himmel.scale);
      u.uSun.value.copy(sun).multiplyScalar(scale.sonne.scale * SUN_BOUNCE);
      u.uHue.value.copy(hue).multiplyScalar(scale.hue.scale);
      u.uTent.value.copy(TENT).multiplyScalar(scale.zelt.scale);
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

// picture: das <img> auf der nächsten Folie, in dem das eingefrorene Bild landet
export async function createSzene1(canvas, slides, picture) {
  const textures = new THREE.TextureLoader();
  const load = (file, colorSpace = THREE.SRGBColorSpace, flipY = true) => textures.loadAsync(ASSETS + file).then((t) => {
    t.colorSpace = colorSpace;
    t.flipY = flipY;
    return t;
  });
  const info = await (await fetch(ASSETS + 'szene.json')).json();
  const data = (name) => load(info.lightmaps[name].file, THREE.NoColorSpace, false);
  const [gltf, himmel, sonne, hue, zelt, skySunny, skyCloudy, gardenSunny, gardenCloudy, treeShadow] = await Promise.all([
    new GLTFLoader().loadAsync(ASSETS + 'zimmer.glb'), data('himmel'), data('sonne'), data('hue'), data('zelt'),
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
  const lightmap = createLightmap(renderer, info, { himmel, sonne, hue, zelt });
  const outside = createOutside(scene, info, { skySunny, skyCloudy, gardenSunny, gardenCloudy, treeShadow });
  const effects = createEffects(scene, room, sunDir, treeShadow, info);
  prepareMaterials(room, lightmap.texture, effects.uTime);
  const devices = createDevices(scene, room);
  const post = createPost(renderer, scene, graphics, camera);
  const cameras = { 3: STEPS[3].camera[0].pose.position, 4: STEPS[4].camera[0].pose.position, wide: TOTALE.position };
  const traces = createTraces(graphics, room, cameras, post.depth, post.resolution);
  const phone = createPhone(STEPS.filter((s) => s.phone).map((s) => s.phone.screen));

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

  let pointScale = 1;
  function resize() {
    const ratio = Math.min(window.devicePixelRatio, Math.sqrt(MAX_PIXELS / (window.innerWidth * window.innerHeight)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    post.setSize(window.innerWidth, window.innerHeight, ratio);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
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
  const state = { mood: 0, hue: HUE.warm.clone(), levoit: 0, fan: 0, listening: 0, error: 0, candle: 1, steam: 1, internet: 1 };
  const RATES = { mood: 0.55, levoit: 2.5, fan: 1.4, listening: 4, error: 4, candle: 3, steam: 0.5, internet: 12 };
  const light = { sky: new THREE.Color(), sun: new THREE.Color() };

  function applyState(time, dt) {
    const goal = targets(step, stepTime, traces.arrival);
    for (const key in RATES) state[key] = damp(state[key], goal[key], RATES[key], dt);
    state.hue.lerp(HUE[goal.hue], 1 - Math.exp(-3 * dt));

    // Stimmung: Die Sonne verschwindet hinter Wolken, der Himmel wird heller und kühler
    const m = state.mood;
    const clouds = 4 * m * (1 - m); // ziehende Wolken, solange es weder sonnig noch ganz bedeckt ist
    const sunAmount = (1 - THREE.MathUtils.smoothstep(m, 0.15, 0.75)) * (1 - 0.45 * clouds * (0.5 + 0.5 * Math.sin(time * 0.45)));
    light.sun.copy(SUN).multiplyScalar(sunAmount);
    light.sky.copy(SUNNY.sky).lerp(GREY.sky, m);
    sun.color.copy(light.sun);
    lightmap.update(light.sky, light.sun, state.hue);
    effects.setSun(light.sun);
    const mix = THREE.MathUtils.smoothstep(m, 0, 0.9);
    outside.sky.uMix.value = outside.garden.uMix.value = mix;
    outside.sky.uGain.value = THREE.MathUtils.lerp(SUNNY.skyGain, GREY.skyGain, m);
    outside.garden.uGain.value = THREE.MathUtils.lerp(SUNNY.gardenGain, GREY.gardenGain, m);
    post.grade.uWarmth.value = THREE.MathUtils.lerp(SUNNY.warmth, GREY.warmth, m);
    post.grade.uSaturation.value = THREE.MathUtils.lerp(SUNNY.saturation, GREY.saturation, m);

    effects.update(time, dt, pointScale, state);
    devices.update(state, time, dt, pointScale);
    outside.garden.uTime.value = time;
    if (Math.abs(goal.mood - m) < 0.02 && Math.abs(reflectedMood - m) > 0.1) captureReflections(m);
  }

  // Kamera: Jede Pose aus ablauf.js wird von der aktuellen Pose aus angefahren.
  let step = 0;
  let stepTime = 0;
  let cameraKey = STEPS[0].camera[0];
  let tween = null;
  let fade = 0;
  let running = false;
  let time = 0;
  const timer = new THREE.Timer();
  const pose = { ...startPose(), focus: 3 };

  const resolve = (key) => {
    const p = key.pose === 'folie' ? startPose() : key.pose;
    return { position: p.position, target: p.target, blur: p.blur, focus: p.position.distanceTo(p.focusOn) };
  };

  // Wählt die Pose, die jetzt dran ist, und startet die Fahrt dorthin
  function aimCamera(instantly) {
    let key = STEPS[step].camera[0];
    for (const k of STEPS[step].camera) if (stepTime >= (k.at ?? 0)) key = k;
    if (key !== cameraKey || instantly) {
      const to = resolve(key);
      const from = { position: pose.position.clone(), target: pose.target.clone(), blur: pose.blur, focus: pose.focus };
      let duration = key.duration;
      if (step <= 1) { // aus der Folie heraus oder zurück: kürzer, wenn die Kamera schon unterwegs ist
        const share = from.position.distanceTo(to.position) / startPose().position.distanceTo(TOTALE.position);
        duration *= THREE.MathUtils.clamp(share, 0.35, 1);
      }
      // Die Fahrt aus der Folie beginnt erst, wenn die Szene die Folie überblendet hat
      tween = { from, to, duration, t: fade === 0 && step === 1 ? -FADE / duration : 0 };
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
      if (tween.t === 1) tween = null;
    }
    // Farbkorrektur und ein leichtes Atmen der Kamera setzen ein, sobald sie den Monitor verlässt
    const away = THREE.MathUtils.smoothstep(pose.position.distanceTo(screenCenter), startDistance, startDistance + 1.5);
    post.grade.uAmount.value = away;
    camera.position.copy(pose.position);
    camera.position.x += away * 0.025 * Math.sin(time * 0.21);
    camera.position.y += away * 0.012 * Math.sin(time * 0.17 + 1.3);
    camera.lookAt(pose.target);
    camera.updateMatrixWorld();
    post.setFocus(pose.focus, pose.blur);
  }

  // Punkt in der Szene, an dem das Handy sitzt: dort beginnen die Datenspuren
  const phonePoint = new THREE.Vector3();
  function locatePhone() {
    const a = phone.anchor();
    if (!a) return null;
    phonePoint.set((a.x / window.innerWidth) * 2 - 1, 1 - (a.y / window.innerHeight) * 2, 0.5).unproject(camera);
    return phonePoint.sub(camera.position).normalize().multiplyScalar(0.7).add(camera.position);
  }

  function update(dt, instantly = false) {
    aimCamera(instantly);
    moveCamera(dt);
    applyState(time, instantly ? 1e3 : dt);
    traces.update(step, stepTime, instantly ? 1e3 : dt, time, locatePhone(), post.resolution.y);
    post.render(dt);
  }

  function frame(now) {
    if (!running) return;
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.05);
    time += dt;
    stepTime += dt;
    aimCamera(false);
    const show = step > 0 || tween !== null;
    fade = THREE.MathUtils.clamp(fade + (show ? dt : -dt) / FADE, 0, 1);
    canvas.style.opacity = fade;
    if (!show && fade === 0) {
      running = false;
      canvas.style.visibility = 'hidden';
      return;
    }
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

  // Klick 9: Das Bild friert ein und wandert als Foto auf die nächste Folie. Rückwärts wächst es wieder auf.
  let frozen = false;
  let freezeTimer = 0;
  const overPicture = () => {
    const r = picture.getBoundingClientRect();
    return `translate(${r.left}px, ${r.top}px) scale(${r.width / window.innerWidth}, ${r.height / window.innerHeight})`;
  };

  function freeze(animate) {
    phone.set(null);
    update(0, !animate);
    picture.src = canvas.toDataURL('image/jpeg', 0.92); // direkt nach dem Zeichnen, sonst ist der Puffer leer
    picture.style.aspectRatio = `${canvas.width} / ${canvas.height}`;
    running = false;
    frozen = true;
    clearTimeout(freezeTimer);
    const settle = () => {
      picture.classList.add('da');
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
    picture.classList.remove('da');
    canvas.style.transition = 'none';
    canvas.style.transform = overPicture();
    canvas.style.opacity = fade = 1;
    canvas.getBoundingClientRect(); // Startlage übernehmen, bevor die Rückfahrt beginnt
    canvas.style.transition = `transform ${FREEZE * 0.7}s cubic-bezier(0.6, 0, 0.2, 1)`;
    canvas.style.transform = 'none';
    start();
  }

  function setStep(next) {
    next = THREE.MathUtils.clamp(next, 0, STEPS.length - 1);
    if (next === step) return;
    const last = STEPS.length - 1;
    const wasRunning = running || frozen;
    const follows = next === step + 1; // der nächste Klick läuft ab, alles andere zeigt gleich den Endzustand
    if (!wasRunning) { // Einstieg aus der Folie oder mitten in die Szene
      slideTexture.image = drawSlide(slides);
      slideTexture.needsUpdate = true;
      Object.assign(pose, startPose(), { focus: 3 });
      cameraKey = STEPS[0].camera[0];
    }
    step = next;
    stepTime = follows ? 0 : 1e3;
    phone.set(next === last ? null : STEPS[next].phone ?? null);
    if (next === last) return freeze(wasRunning && !frozen);
    if (frozen) return unfreeze();
    if (!wasRunning && !follows) update(0, true);
    start();
  }

  camera.position.copy(pose.position);
  camera.lookAt(pose.target);
  applyState(0, 1e3);
  captureReflections(0);
  await renderer.compileAsync(scene, camera);
  post.render(0);

  return { setStep };
}
