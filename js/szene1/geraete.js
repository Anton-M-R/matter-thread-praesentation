// Was die Geräte sichtbar tun: Lampenfarbe, Display des Luftreinigers, Ventilator, Lichtring des Echo, LEDs.
import * as THREE from 'three';
import { wisps } from './effekte.js';

// Farbe und Stärke der Hue-Lampe als Gewicht ihrer Lightmap
export const HUE = {
  warm: new THREE.Color(1.0, 0.72, 0.42).multiplyScalar(0.09),
  violet: new THREE.Color(0.32, 0.2, 1.0).multiplyScalar(0.12),
  amber: new THREE.Color(1.0, 0.3, 0.06).multiplyScalar(0.15),
  aus: new THREE.Color(0, 0, 0),
};

// Anzeige oben auf dem Luftreiniger: Ring und drei Balken für die Lüfterstufe
function levoitDisplay(level) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = ctx.fillStyle = level ? '#fff' : '#555';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(128, 128, 104, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = i < level ? 1 : 0.22;
    ctx.fillRect(78 + i * 38, 150 - i * 26, 24, 34 + i * 26);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createDevices(scene, room) {
  const get = (name) => room.getObjectByName(name);
  const center = (name) => new THREE.Box3().setFromObject(get(name)).getCenter(new THREE.Vector3());
  const own = (name) => (get(name).material = get(name).material.clone()); // eigenes Material, damit nur dieses Teil sich ändert

  // Hue: Schirm und Birne leuchten in der Farbe der Lampe. Der Schirm ist dunkel, damit sein eigenes Leuchten die Farbe bestimmt.
  const shade = own('Hue_Schirm');
  shade.color.setScalar(0.04);
  const glow = new THREE.Color();
  const bulb = own('Hue_Birne');

  // Levoit: neue Anzeige über der alten, dazu ein Luftstrom nach oben
  const old = get('Levoit_Display');
  const top = center('Levoit_Display');
  old.visible = false;
  const display = [0, 3].map((level) => {
    const material = new THREE.MeshBasicMaterial({ map: levoitDisplay(level), transparent: true, color: new THREE.Color().setScalar(1 + level) });
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.057, 48), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.copy(top).y += 0.0006 + level * 0.0002;
    scene.add(mesh);
    return mesh.material;
  });
  const air = wisps(top, { count: 12, life: 1.5, rise: 0.55, spread: 0.07, size: 0.14, opacity: 0 });
  scene.add(air);

  // Ventilator: dreht sich um seine Achse, eine blasse Scheibe deutet die Bewegungsunschärfe an
  const blades = get('Ventilator_Fluegel');
  const blur = new THREE.Mesh(
    new THREE.CircleGeometry(0.134, 48),
    new THREE.MeshBasicMaterial({ color: 0x9aa4ad, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
  );
  blur.position.z = 0.012;
  blades.add(blur);
  const tapoLed = own('Tapo_LED');
  // Der ganze Ventilator schwenkt langsam hin und her, solange er läuft. Der runde Fuß verrät die Drehung nicht.
  const fan = get('Ventilator');
  const fanStart = fan.quaternion.clone();
  const swing = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  let swingPhase = 0;

  // Echo: der Lichtring bekommt ein eigenes Material mit umlaufendem Licht
  const ring = get('Echo_Ring');
  ring.material = new THREE.ShaderMaterial({
    uniforms: { uCenter: { value: center('Echo_Ring') }, uTime: { value: 0 }, uListening: { value: 0 }, uError: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform vec3 uCenter;
      varying float vAngle;
      void main() {
        vec3 world = (modelMatrix * vec4(position, 1.0)).xyz;
        vAngle = atan(world.z - uCenter.z, world.x - uCenter.x);
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uListening, uError;
      varying float vAngle;
      void main() {
        float sweep = pow(0.5 + 0.5 * cos(vAngle - uTime * 2.6), 6.0);
        vec3 listening = vec3(0.03, 0.2, 1.0) * 2.2 + vec3(0.0, 0.85, 1.0) * 5.0 * sweep;
        vec3 error = vec3(1.0, 0.13, 0.03) * (1.6 + 2.6 * (0.5 + 0.5 * sin(uTime * 3.0)));
        gl_FragColor = vec4(vec3(0.02) + listening * uListening + error * uError, 1.0);
      }`,
  });

  // Router: die Internet-LED wird ohne Verbindung rot
  const internet = own('Router_LED_Internet');
  const green = internet.emissive.clone();
  const red = new THREE.Color(1, 0.06, 0.03);

  let angle = 0;
  return {
    update(state, time, dt, pointScale) {
      // Ist die Lampe aus, zeigt der Schirm seinen hellen Stoff
      const strength = Math.max(state.hue.r, state.hue.g, state.hue.b);
      const on = Math.min(strength / 0.05, 1);
      glow.copy(state.hue).multiplyScalar(on / Math.max(strength, 1e-4));
      shade.color.setScalar(0.5 - 0.46 * on);
      shade.emissive.copy(glow).multiplyScalar(1.6);
      bulb.emissive.copy(glow);

      display[1].opacity = state.levoit;
      air.material.uniforms.uTime.value = time;
      air.material.uniforms.uScale.value = pointScale;
      air.material.uniforms.uOpacity.value = 0.055 * state.levoit;

      angle += state.fan * 16 * dt;
      blades.rotation.z = angle; // im GLB zeigt die Achse des Ventilators entlang z
      swingPhase += state.fan * 0.55 * dt;
      fan.quaternion.copy(fanStart).premultiply(swing.setFromAxisAngle(UP, 0.5 * Math.sin(swingPhase)));
      blur.material.opacity = 0.3 * state.fan;
      tapoLed.emissiveIntensity = 0.15 + 2.85 * state.fan;

      ring.material.uniforms.uTime.value = time;
      ring.material.uniforms.uListening.value = state.listening;
      ring.material.uniforms.uError.value = state.error;

      internet.emissive.copy(red).lerp(green, state.internet);
      internet.emissiveIntensity = 3 * (state.internet > 0.5 ? 1 : 0.55 + 0.45 * Math.sin(time * 5));
    },
  };
}
