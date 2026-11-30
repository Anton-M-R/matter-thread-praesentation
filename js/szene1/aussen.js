// Alles vor den Fenstern: Himmel, Garten als Bildfläche, Rasen und der Schatten des Baums.
import * as THREE from 'three';

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

export function createOutside(scene, info, tex) {
  // Himmel: zwei Panoramen, die sich von sonnig zu bedeckt überblenden lassen
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(300, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { tA: { value: tex.skySunny }, tB: { value: tex.skyCloudy }, uMix: { value: 0 }, uGain: { value: 1 } },
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        uniform sampler2D tA, tB;
        uniform float uMix, uGain;
        varying vec2 vUv;
        void main() {
          gl_FragColor = vec4(mix(texture2D(tA, vUv).rgb, texture2D(tB, vUv).rgb, uMix) * uGain, 1.0);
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
        uMix: { value: 0 }, uGain: { value: 1 }, uTime: { value: 0 },
      },
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        uniform sampler2D tA, tB;
        uniform float uMix, uGain, uTime;
        varying vec2 vUv;
        void main() {
          float crown = smoothstep(0.08, 0.45, vUv.y);
          vec2 uv = vUv;
          uv.x += crown * 0.0012 * (sin(uTime * 0.9 + vUv.x * 45.0) + 0.6 * sin(uTime * 1.7 + vUv.y * 70.0 + vUv.x * 13.0));
          uv.y += crown * 0.0008 * sin(uTime * 1.3 + vUv.x * 60.0);
          vec4 c = mix(texture2D(tA, uv), texture2D(tB, uv), uMix);
          gl_FragColor = vec4(c.rgb * uGain, c.a);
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

  return { sky: sky.material.uniforms, garden: garden.material.uniforms, lawn: lawn.material.color };
}
