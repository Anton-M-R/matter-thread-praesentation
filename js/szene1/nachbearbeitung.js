// Bildaufbau: Szene, Tiefenschärfe, Grafik (Datenspuren und Schilder, immer scharf), Bloom, Tonemapping, Farbkorrektur.
// Geteiltes Bild: Zwei Kameras zeichnen dieselbe Szene nebeneinander, jede in ihre Hälfte.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const QUAD = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// Tiefenschärfe in einem Durchgang: sammelt Nachbarn auf einer Spirale, je unschärfer, desto weiter.
const DOF = {
  uniforms: {
    tColor: { value: null }, tDepth: { value: null }, uPixel: { value: new THREE.Vector2() },
    uFocus: { value: 3 }, uBlur: { value: 0 }, uNear: { value: 0.05 }, uFar: { value: 800 },
  },
  vertexShader: QUAD,
  fragmentShader: /* glsl */ `
    uniform sampler2D tColor, tDepth;
    uniform vec2 uPixel;
    uniform float uFocus, uBlur, uNear, uFar;
    varying vec2 vUv;
    float distanceAt(vec2 uv) {
      return uNear * uFar / (uFar - texture2D(tDepth, uv).x * (uFar - uNear));
    }
    float blurAt(float d) { // Radius in Pixeln, hängt nur vom Verhältnis zur Schärfeebene ab
      return abs(clamp((1.0 - uFocus / d) * 1.6, -1.0, 1.0)) * uBlur;
    }
    void main() {
      vec3 color = texture2D(tColor, vUv).rgb;
      if (uBlur < 0.5) { gl_FragColor = vec4(color, 1.0); return; }
      float centerDistance = distanceAt(vUv);
      float centerBlur = blurAt(centerDistance);
      float total = 1.0;
      float radius = 0.8;
      for (int i = 0; i < 90; i++) {
        if (radius >= uBlur) break;
        float angle = float(i) * 2.39996323;
        vec2 uv = vUv + vec2(cos(angle), sin(angle)) * uPixel * radius;
        float d = distanceAt(uv);
        float blur = blurAt(d);
        if (d > centerDistance) blur = clamp(blur, 0.0, centerBlur * 2.0); // Hintergrund blutet nicht in Scharfes
        color += mix(color / total, texture2D(tColor, uv).rgb, smoothstep(radius - 0.5, radius + 0.5, blur));
        total += 1.0;
        radius += 1.2 / radius;
      }
      gl_FragColor = vec4(color / total, 1.0);
    }`,
};

// Farbkorrektur nach dem Tonemapping: Farbtemperatur, Sättigung und eine kaum sichtbare Vignette
const GRADE = {
  uniforms: { tDiffuse: { value: null }, uWarmth: { value: 0 }, uSaturation: { value: 1 }, uAmount: { value: 0 } },
  vertexShader: QUAD,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uWarmth, uSaturation, uAmount;
    varying vec2 vUv;
    void main() {
      vec3 plain = texture2D(tDiffuse, vUv).rgb;
      vec3 c = plain * vec3(1.0 + 0.07 * uWarmth, 1.0, 1.0 - 0.09 * uWarmth);
      c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, uSaturation);
      c *= 1.0 - 0.22 * dot(vUv - 0.5, vUv - 0.5);
      gl_FragColor = vec4(mix(plain, c, uAmount), 1.0); // uAmount 0: unverändert, damit die Folie auf dem Monitor weiß bleibt
    }`,
};

export function createPost(renderer, scene, graphics, camera) {
  const depth = new THREE.DepthTexture(1, 1);
  const sceneTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: depth });
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
  const dof = new ShaderPass(DOF);
  dof.uniforms.tColor.value = sceneTarget.texture;
  dof.uniforms.tDepth.value = depth;
  dof.uniforms.uNear.value = camera.near;
  dof.uniforms.uFar.value = camera.far;
  // Zeichnet in ein Ziel: mit einer Kamera auf die ganze Fläche oder mit zweien in je eine Hälfte
  let views = null;
  const draw = (target, content) => {
    const { width, height } = target;
    for (const [i, view] of (views ?? [camera]).entries()) {
      const w = views ? width / 2 : width;
      target.viewport.set(i * w, 0, w, height);
      target.scissor.set(i * w, 0, w, height);
      target.scissorTest = Boolean(views);
      renderer.setRenderTarget(target);
      renderer.render(content, view);
    }
    target.viewport.set(0, 0, width, height);
    target.scissorTest = false;
  };
  const overlay = new Pass(); // die Grafik kommt auf das Bild nach der Tiefenschärfe
  overlay.needsSwap = false;
  overlay.render = (_, writeBuffer, readBuffer) => {
    renderer.autoClear = false;
    draw(readBuffer, graphics);
    renderer.autoClear = true;
  };
  const grade = new ShaderPass(GRADE);
  composer.addPass(dof);
  composer.addPass(overlay);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.6, 3.2));
  composer.addPass(new OutputPass());
  composer.addPass(grade);

  const resolution = new THREE.Vector2(1, 1);
  return {
    depth,
    resolution, // Größe des Bildes in Pixeln, für Shader, die selbst gegen die Tiefe prüfen
    grade: grade.uniforms,
    setSize(width, height, ratio) {
      resolution.set(Math.round(width * ratio), Math.round(height * ratio));
      sceneTarget.setSize(resolution.x, resolution.y);
      composer.setPixelRatio(ratio);
      composer.setSize(width, height);
      dof.uniforms.uPixel.value.set(1 / resolution.x, 1 / resolution.y);
    },
    setFocus(distance, blur) {
      dof.uniforms.uFocus.value = distance;
      dof.uniforms.uBlur.value = blur * resolution.y / 1080;
    },
    // split: zwei Kameras für die linke und die rechte Hälfte, sonst zeichnet die Kamera der Szene das ganze Bild
    render(dt, split = null) {
      views = split;
      draw(sceneTarget, scene);
      renderer.setRenderTarget(null);
      composer.render(dt);
    },
  };
}
