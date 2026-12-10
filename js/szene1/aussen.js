// Alles vor den Fenstern: Himmel, Garten als Bildfläche, Rasen, der Schatten des Baums und der Regen.
import * as THREE from 'three';

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Regen: schräge Striche, die draußen fallen. Im Zimmer selbst regnet es nicht.
function createRain(rain, uTime) {
  const COUNT = 7000;
  const base = new Float32Array(COUNT * 3);
  const seed = new Float32Array(COUNT);
  let s = 3;
  const random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < COUNT; i++) {
    let x, z;
    do { // rund um das Haus, nicht darin
      x = -8 + 12 * random();
      z = -4.3 + 10 * random();
    } while (x > -3.3 && x < 3.3 && z > -0.4 && z < 5.6);
    base.set([x, random(), z], i * 3);
    seed[i] = random();
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 1, 3, 2]);
  geometry.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 3));
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
  geometry.instanceCount = COUNT;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime, uRain: rain },
    vertexShader: /* glsl */ `
      uniform float uTime, uRain;
      attribute vec3 aBase;
      attribute float aSeed;
      varying float vAlong, vAlpha;
      void main() {
        float speed = 7.0 + 3.0 * aSeed;
        float height = 4.6 * (1.0 - fract(aBase.y + uTime * speed / 4.6)); // fällt von 4,6 m bis zum Boden und beginnt oben neu
        vec3 fall = normalize(vec3(0.16, -1.0, 0.05));
        vec3 p = vec3(aBase.x, height - 0.4, aBase.z) + fall * (position.y * (0.22 + 0.2 * aSeed));
        vec4 mv = viewMatrix * vec4(p, 1.0);
        mv.x += position.x * 0.0028;
        gl_Position = projectionMatrix * mv;
        vAlong = position.y;
        vAlpha = step(aSeed, uRain * 1.15) * (0.35 + 0.4 * fract(aSeed * 7.3)); // leichter Regen: nur ein Teil der Tropfen fällt
      }`,
    fragmentShader: /* glsl */ `
      varying float vAlong, vAlpha;
      void main() {
        gl_FragColor = vec4(vec3(0.82, 0.86, 0.92) * 1.4, vAlpha * sin(vAlong * 3.14159));
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;
  return mesh;
}

// Tropfen auf einer Fensterscheibe: Perlen, die stehen bleiben, und Tropfen, die mit einer Spur hinunterlaufen.
// across: die waagerechte Richtung der Scheibe in der Welt.
function rainOnGlass(glass, across, rain, uTime) {
  const mesh = new THREE.Mesh(glass.geometry, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // uPlace: die Lage der geschlossenen Scheibe. Daran hängt das Muster der Tropfen, auch wenn der Flügel aufgeht.
    uniforms: { uTime, uRain: rain, uAcross: { value: across }, uPlace: { value: glass.matrixWorld.clone() } },
    vertexShader: /* glsl */ `
      uniform vec3 uAcross;
      uniform mat4 uPlace;
      varying vec2 vP;
      void main() {
        vec4 closed = uPlace * vec4(position, 1.0);
        vP = vec2(dot(closed.xyz, uAcross), closed.y);
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uRain;
      varying vec2 vP;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      // Helligkeit und Deckkraft eines Tropfens um den Punkt d (in Radien)
      vec2 drop(vec2 d) {
        float r = length(d);
        float body = smoothstep(1.0, 0.75, r);
        float glint = smoothstep(0.55, 0.0, length(d - vec2(-0.3, 0.35)));
        return vec2(0.35 + 0.9 * glint - 0.25 * smoothstep(0.2, 1.0, -d.y), body * (0.35 + 0.5 * glint));
      }
      void main() {
        vec2 result = vec2(0.0);
        // stehende Perlen: nach und nach werden es mehr
        vec2 cell = floor(vP / 0.022), f = fract(vP / 0.022);
        float h = hash(cell);
        vec2 bead = drop((f - 0.25 - 0.5 * vec2(hash(cell + 7.0), hash(cell + 3.0))) / (0.1 + 0.16 * h));
        result = bead * step(h, 0.38 * uRain) * vec2(1.0, 0.75);
        // laufende Tropfen: je Spalte einer, mit einer feinen Spur über sich
        vec2 column = vec2(floor(vP.x / 0.055), 0.0);
        float seed = hash(column + 11.0);
        float fall = fract(uTime * (0.06 + 0.1 * seed) + seed * 9.0);
        float y = mix(2.3, 0.9, fall); // von der Oberkante der Scheibe bis zur Fensterbank
        float x = (column.x + 0.3 + 0.4 * seed) * 0.055 + 0.004 * sin(vP.y * 30.0 + seed * 20.0);
        vec2 runner = drop(vec2(vP.x - x, (vP.y - y) * 0.7) / 0.006);
        float trail = smoothstep(0.0022, 0.0, abs(vP.x - x)) * step(y, vP.y) * smoothstep(0.5, 0.0, vP.y - y) * 0.22;
        float on = step(seed, 0.8 * uRain);
        result = max(result, runner * on);
        result = max(result, vec2(0.75, trail * on));
        gl_FragColor = vec4(vec3(result.x) * vec3(0.9, 0.95, 1.0) * 1.3, result.y * smoothstep(0.0, 0.15, uRain));
      }`,
  }));
  mesh.matrixWorld = glass.matrixWorld; // dieselbe Matrix: Die Tropfen folgen der Scheibe
  mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}

export function createOutside(scene, room, info, tex) {
  const rain = { value: 0 }; // 0 trocken, 1 kräftiger Regen
  const uTime = { value: 0 };
  const streaks = createRain(rain, uTime);
  scene.add(streaks);
  scene.add(rainOnGlass(room.getObjectByName('Fenster_Hinten_Glas'), new THREE.Vector3(1, 0, 0), rain, uTime));
  scene.add(rainOnGlass(room.getObjectByName('Fenster_Hinten_Fluegel_Glas'), new THREE.Vector3(1, 0, 0), rain, uTime));
  scene.add(rainOnGlass(room.getObjectByName('Fenster_Links_Glas'), new THREE.Vector3(0, 0, 1), rain, uTime));
  // Himmel: zwei Panoramen, die sich von sonnig zu bedeckt überblenden lassen
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(300, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { tA: { value: tex.skySunny }, tB: { value: tex.skyCloudy }, uMix: { value: 0 }, uGain: { value: 1 }, uRain: rain },
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        uniform sampler2D tA, tB;
        uniform float uMix, uGain, uRain;
        varying vec2 vUv;
        void main() {
          vec3 c = mix(texture2D(tA, vUv).rgb, texture2D(tB, vUv).rgb, uMix) * uGain;
          gl_FragColor = vec4(mix(c, vec3(dot(c, vec3(0.33))) * vec3(0.8, 0.84, 0.9), 0.6 * uRain), 1.0); // Regenhimmel: grau und etwas dunkler
        }`,
    }),
  );
  sky.rotation.y = 1.93; // dreht die Sonne des Panoramas hinter die Rückwand, passend zur Lichtrichtung
  sky.renderOrder = -3;
  scene.add(sky);

  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.13, 0.17, 0.05) }));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = -0.4;
  lawn.renderOrder = -2;
  scene.add(lawn);

  // Garten: in Blender gerendertes Bild. Die Kronen wiegen sich über eine kleine Verschiebung der UVs.
  const garden = new THREE.Mesh(
    new THREE.PlaneGeometry(info.garten.width, info.garten.height),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        tA: { value: tex.gardenSunny }, tB: { value: tex.gardenCloudy },
        uMix: { value: 0 }, uGain: { value: 1 }, uTime: { value: 0 }, uRain: rain,
      },
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        uniform sampler2D tA, tB;
        uniform float uMix, uGain, uTime, uRain;
        varying vec2 vUv;
        void main() {
          float crown = smoothstep(0.08, 0.45, vUv.y);
          vec2 uv = vUv;
          uv.x += crown * 0.0012 * (sin(uTime * 0.9 + vUv.x * 45.0) + 0.6 * sin(uTime * 1.7 + vUv.y * 70.0 + vUv.x * 13.0));
          uv.y += crown * 0.0008 * sin(uTime * 1.3 + vUv.x * 60.0);
          vec4 c = mix(texture2D(tA, uv), texture2D(tB, uv), uMix);
          // Im Regen liegt ein grauer Schleier vor dem Garten, die Farben werden stumpf
          vec3 wet = mix(vec3(dot(c.rgb, vec3(0.33))), c.rgb, 0.55) * 0.74 + vec3(0.065, 0.075, 0.09);
          gl_FragColor = vec4(mix(c.rgb, wet, 0.75 * uRain) * uGain, c.a);
        }`,
    }),
  );
  garden.position.fromArray(info.garten.center);
  garden.renderOrder = -1;
  scene.add(garden);

  // Schatten des Baums: eine unsichtbare Fläche quer zur Sonne, die nur in die Shadow Map zeichnet
  const s = info.schatten;
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(s.size, s.size),
    new THREE.MeshBasicMaterial({ map: tex.treeShadow, alphaTest: 0.5, colorWrite: false, depthWrite: false, side: THREE.DoubleSide }),
  );
  const right = new THREE.Vector3().fromArray(s.right);
  const up = new THREE.Vector3().fromArray(s.up);
  shadow.matrix.makeBasis(right, up, new THREE.Vector3().crossVectors(right, up)).setPosition(new THREE.Vector3().fromArray(s.center));
  shadow.matrixAutoUpdate = false;
  shadow.castShadow = true;
  scene.add(shadow);

  return {
    sky: sky.material.uniforms, garden: garden.material.uniforms, lawn: lawn.material.color, rain, uTime,
    // Blick von oben auf das Haus: Das Gartenbild stünde wie eine Plakatwand dahinter, und der Regen fiele nur neben das offene Dach.
    setAbove(above) {
      garden.visible = streaks.visible = !above;
    },
  };
}
