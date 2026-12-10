// Sendungen: Nachrichten als Papier. Der Zettel ist der Matter-Befehl, der Umschlag das IPv6-Paket,
// das gefaltete Blatt der Funkrahmen. Eine Sendung ist eine Folge von Teilen aus ablauf.js:
//   ['zettel']             der Zettel kommt aus dem Handy
//   ['umschlag']           der Umschlag kommt, der Zettel rutscht hinein, die Klappe schließt
//   ['falten', funk]       ein Blatt kommt und faltet sich um den Inhalt zum Flieger
//   ['erscheinen', funk]   kurz: der fertige Flieger taucht am Start auf
//   ['flug', ziel, dauer]  Flug zum Schwebepunkt des Ziels
//   ['entfalten']          der Flieger wird wieder ein Blatt, es fällt weg, der Inhalt bleibt
//   ['oeffnen']            die Klappe geht auf, der Zettel kommt heraus, der Umschlag fällt weg
//   ['wenden']             der Zettel dreht sich auf seine Rückseite (zettel2)
//   ['abgeben']            der Inhalt verschwindet im Gerät
//   ['eintauchen']         kurz: der Flieger verschwindet im Gerät
//   ['einziehen']          der Inhalt rutscht hinter das Handy
//   ['auslegen']           Blatt, Umschlag und Zettel bleiben nebeneinander liegen
//   ['ablegen', x, y]      der Zettel bleibt klein neben dem Gerät hängen
//   ['verschwinden']       der Inhalt schrumpft an seinem Platz weg
//   ['halt', dauer]        Pause
//   ['hop']                Zwischenhalt an einem Router: der Flieger taucht kurz ein und fliegt weiter
//   ['wartet', funk, dauer, von]  der fertige Flieger schwebt am Start, als wäre er eben von "von" gekommen
//   ['fallen']             der Flieger kommt nicht weiter: Er fällt und verblasst
// Angaben an der Sendung: tempo (Dauer der Teile), bleibt (liegt nach dem Ende weiter im Bild), bis (letzter Schritt, in dem
// sie liegen bleibt), gross (Abstand zur Kamera in Metern, ab dem das Papier mitwächst: so bleibt es von oben lesbar),
// seite (1 oder 2: nur in dieser Hälfte des geteilten Bildes zu sehen).
// Jede Stellung hängt nur von der Zeit seit dem Klick ab. So bleibt jeder Klick unterbrechbar, auch rückwärts.
import * as THREE from 'three';
import { ACTS } from './ablauf.js';
import { createBundle, UH, ZH } from './papier.js';

const DAUER = { zettel: 0.8, umschlag: 0.8, falten: 0.75, erscheinen: 0.3, entfalten: 0.75, oeffnen: 0.75, wenden: 1.0, abgeben: 0.35, verschwinden: 0.3, eintauchen: 0.25, einziehen: 0.45, auslegen: 0.9, ablegen: 0.6, hop: 0.5, fallen: 0.9 };
// tempo: so viel länger dauert jeder Teil dieser Sendung. Eine Pause bleibt, wie sie ist.
const dauer = (part, tempo = 1) => (part[0] === 'halt' ? part[1] : part[0] === 'wartet' ? part[2] : tempo * (part[0] === 'flug' ? part[2] : DAUER[part[0]]));

const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const glatt = (x) => x * x * (3 - 2 * x);
const stueck = (u, a, b) => glatt(clamp01((u - a) / (b - a))); // weicher Anstieg von 0 auf 1 zwischen a und b
const HUB = (UH + ZH) / 2 + 0.008; // so hoch steht der Zettel über dem Umschlag

// extra: weitere Stationen, zum Beispiel die im Flur
export function createShipments(scene, room, camera, extra = {}) {
  const box = (name) => new THREE.Box3().setFromObject(room.getObjectByName(name));
  const center = (name) => box(name).getCenter(new THREE.Vector3());
  const oben = (name) => center(name).setY(box(name).max.y);
  // ort: wo die Nachricht im Gerät verschwindet. schweb: wo sie davor in der Luft steht.
  const station = (ort, dx, dy, dz) => ({ ort, schweb: ort.clone().add(new THREE.Vector3(dx, dy, dz)) });
  const stationen = {
    lampe: station(center('Hue_Schirm'), 0.5, -0.06, 0.45),
    router: station(center('Router_LED_WLAN').add(new THREE.Vector3(0, 0.03, -0.07)), 0.02, 0.36, 0.1),
    bridge: station(oben('Hue_Bridge'), -0.02, 0.34, 0.1),
    tapo: station(center('Tapo'), -0.2, 0.12, 0.26),
    levoit: station(oben('Levoit_Oben'), 0.05, 0.3, 0.2),
    echo: station(oben('Echo_Deckel'), 0, 0.22, 0.15),
    ...extra,
  };

  // Punkt vor der Kamera: x nach rechts, y nach oben, z nach vorn, in Metern
  const tmp = new THREE.Vector3();
  const vorKamera = (x, y, z) => new THREE.Vector3(x, y, -z).applyQuaternion(camera.quaternion).add(camera.position);
  let handys = {};
  function ort(name) {
    if (stationen[name]) return stationen[name];
    if (name.startsWith('kamera:')) {
      const p = vorKamera(...name.slice(7).split(',').map(Number));
      return { ort: p, schweb: p };
    }
    // Handy: versteckt hinter dem Gerät, sichtbar daneben. Ohne Handy ein Platz rechts vor der Kamera.
    return handys[name] ?? { ort: vorKamera(0.75, 0, 0.85), schweb: vorKamera(0.32, 0, 0.85) };
  }

  // Fahrplan: Start und Ende jedes Teils, dazu die Ankunftszeit je Schritt und Name
  const all = [];
  const landed = {};
  for (const [act, { steps }] of Object.entries(ACTS)) {
    landed[act] = steps.map((s, step) => {
      const times = {};
      for (const spec of s.shipments ?? []) {
        let t = 0;
        const parts = spec.parts.map((part) => ({ part, t0: t, t1: (t += dauer(part, spec.tempo)) }));
        const funk = spec.parts.filter((p) => ['falten', 'erscheinen', 'wartet'].includes(p[0])).map((p) => p[1]);
        const bundle = createBundle({ ...spec, funk: [...new Set(funk)] });
        if (spec.seite) bundle.group.traverse((o) => o.layers.set(spec.seite));
        scene.add(bundle.group);
        all.push({ act, step, spec, parts, end: spec.ab + t, bundle, phase: all.length * 1.7 });
        times[spec.name] = spec.ab + t;
      }
      return times;
    });
  }

  const basis = new THREE.Matrix4();
  const qFlach = new THREE.Quaternion();
  const qFlug = new THREE.Quaternion();
  const qRoll = new THREE.Quaternion();
  const LIEGEND = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  const AUF = new THREE.Vector3(0, 1, 0);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), mitte = new THREE.Vector3(), richtung = new THREE.Vector3(), seite = new THREE.Vector3();
  const pos = new THREE.Vector3();

  // Punkt auf dem Flugbogen von a nach b, der Scheitel liegt etwas über der Mitte
  const bogen = (u, out) => {
    mitte.lerpVectors(a, b, 0.5);
    mitte.y += 0.12 * a.distanceTo(b) + 0.08;
    const k = 1 - u;
    return out.set(0, 0, 0).addScaledVector(a, k * k).addScaledVector(mitte, 2 * k * u).addScaledVector(b, u * u);
  };

  function stelle(s, t, time) {
    const { bundle, spec } = s;
    const start = ort(spec.von);
    let schweb = start.schweb, ziel = start.ort; // wo die Sendung gerade steht und wohin sie abgegeben wird
    // Zustand, den die Teile der Reihe nach verändern
    const z = {
      blatt: null, falt: 0, flug: 0, blattWeg: 0, blattRein: 0,
      umschlag: 0, klappe: 0, umschlagWeg: 0, umschlagRein: 0, inhalt: spec.inhalt ?? 'umschlag',
      zettel: 0, hub: 1, wende: 0, skala: 1, weg: false,
      ux: 0, uy: 0, uz: 0.006, zx: 0, zy: 0, zz: 0.004, zs: 1,
    };
    pos.copy(schweb);
    richtung.set(0, 0, -1).applyQuaternion(camera.quaternion);
    let fliegt = false;

    for (const [i, { part, t0, t1 }] of s.parts.entries()) {
      if (t < t0) break;
      const u = clamp01((t - t0) / (t1 - t0));
      const fertig = t >= t1;
      switch (part[0]) {
        case 'zettel':
          z.inhalt = 'zettel';
          z.zettel = 1;
          z.zs = 0.6 + 0.4 * stueck(u, 0, 0.55);
          pos.lerpVectors(start.ort, schweb, stueck(u, 0, 0.55));
          break;
        case 'umschlag':
          z.inhalt = 'umschlag';
          z.umschlag = 1;
          z.umschlagRein = 1 - stueck(u, 0, 0.4);
          z.hub = 1 - stueck(u, 0.35, 0.7);
          z.klappe = 1 - stueck(u, 0.65, 0.95);
          if (u >= 0.7) z.zettel = 0;
          break;
        case 'falten': {
          z.blatt = part[1];
          z.blattWeg = 0;
          z.blattRein = 1 - stueck(u, 0, 0.35);
          z.falt = stueck(u, 0.3, 1);
          const klein = 1 - stueck(u, 0.3, 0.6);
          if (z.inhalt === 'umschlag') z.umschlag = klein;
          else { z.zs = klein; z.hub = klein; }
          if (fertig) z.umschlag = z.zettel = 0;
          break;
        }
        case 'erscheinen':
          z.blatt = part[1];
          z.falt = z.flug = 1;
          z.skala = glatt(u);
          pos.lerpVectors(start.ort, schweb, glatt(u));
          richtung.subVectors(ort(s.parts.find((p) => p.part[0] === 'flug').part[1]).schweb, schweb).normalize();
          break;
        case 'fallen':
          z.blattWeg = u * u;
          pos.y -= 0.25 * u * u;
          if (fertig) z.weg = true;
          break;
        case 'wartet':
          z.blatt = part[1];
          z.falt = z.flug = 1;
          richtung.subVectors(schweb, ort(part[3]).schweb).normalize();
          break;
        case 'hop': { // kurz in den Router hinein, dann zeigt die Spitze schon zur nächsten Strecke
          const k = glatt(Math.sin(Math.PI * u));
          pos.lerpVectors(schweb, ziel, 0.8 * k);
          z.skala = 1 - 0.5 * k;
          const weiter = s.parts.slice(i + 1).find((p) => p.part[0] === 'flug');
          if (weiter && u > 0.5) richtung.subVectors(ort(weiter.part[1]).schweb, schweb).normalize();
          break;
        }
        case 'flug': {
          const nach = ort(part[1]);
          a.copy(schweb);
          b.copy(nach.schweb);
          const e = u * u * u * (u * (u * 6 - 15) + 10);
          bogen(e, pos);
          richtung.subVectors(bogen(Math.min(e + 0.02, 1), tmp), bogen(Math.max(e - 0.02, 0), seite)).normalize();
          z.flug = Math.max(z.flug, stueck(u, 0, 0.18));
          fliegt = !fertig;
          schweb = nach.schweb;
          ziel = nach.ort;
          break;
        }
        case 'entfalten':
          z.falt = 1 - stueck(u, 0, 0.55);
          z.flug = 1 - stueck(u, 0, 0.45);
          if (z.inhalt === 'umschlag') z.umschlag = stueck(u, 0.2, 0.6);
          else { z.zettel = 1; z.hub = 0; z.zs = stueck(u, 0.2, 0.6); }
          z.blattWeg = stueck(u, 0.6, 1);
          if (fertig) z.blatt = null;
          break;
        case 'oeffnen':
          z.klappe = stueck(u, 0, 0.35);
          z.zettel = 1;
          z.zs = 1;
          z.hub = stueck(u, 0.25, 0.65);
          z.umschlagWeg = stueck(u, 0.6, 1);
          if (fertig) { z.umschlag = 0; z.inhalt = 'zettel'; }
          break;
        case 'wenden':
          z.wende = stueck(u, 0, 0.6);
          break;
        case 'abgeben':
        case 'einziehen':
          pos.lerpVectors(schweb, ziel, glatt(u));
          z.skala = 1 - 0.8 * glatt(u);
          if (fertig) z.weg = true;
          break;
        case 'verschwinden':
          z.skala = 1 - glatt(u);
          if (fertig) z.weg = true;
          break;
        case 'eintauchen':
          pos.lerpVectors(schweb, ziel, glatt(u));
          richtung.subVectors(ziel, schweb).normalize();
          z.skala = 1 - glatt(u);
          if (fertig) z.weg = true;
          break;
        case 'auslegen': {
          z.falt = 1 - stueck(u, 0, 0.6);
          z.flug = 1 - stueck(u, 0, 0.5);
          z.umschlag = stueck(u, 0.3, 0.7);
          z.zettel = 1;
          z.zs = stueck(u, 0.45, 0.85);
          z.hub = 0;
          const k = stueck(u, 0.3, 0.9);
          [z.ux, z.uy, z.uz] = [-0.05 * k, -0.035 * k, 0.012];
          [z.zx, z.zy, z.zz] = [0.075 * k, 0.05 * k, 0.02];
          break;
        }
        case 'ablegen': {
          const k = glatt(u);
          z.zettel = 1;
          z.hub = 0;
          [z.zx, z.zy] = [part[1] * k, part[2] * k];
          break;
        }
      }
    }

    bundle.group.visible = !z.weg;
    if (z.weg) return null;
    if (!fliegt) pos.y += 0.005 * Math.sin(time * 1.7 + s.phase);
    bundle.group.position.copy(pos);
    const fern = spec.gross ? Math.max(camera.position.distanceTo(pos) / spec.gross, 1) : 1;
    bundle.group.scale.setScalar(Math.max(z.skala * fern, 1e-4));
    bundle.flach.quaternion.copy(camera.quaternion);

    for (const [name, sheet] of Object.entries(bundle.sheets)) {
      sheet.mesh.visible = name === z.blatt;
      if (name !== z.blatt) continue;
      sheet.falte(z.falt);
      // flach: Blatt zur Kamera. Im Flug: Spitze in Flugrichtung, leichtes Schaukeln.
      qFlach.copy(camera.quaternion).multiply(LIEGEND);
      seite.crossVectors(richtung, AUF).normalize();
      basis.makeBasis(richtung, tmp.crossVectors(seite, richtung), seite);
      qFlug.setFromRotationMatrix(basis).multiply(qRoll.setFromAxisAngle(a.set(1, 0, 0), 0.16 * Math.sin(time * 2.6 + s.phase)));
      sheet.mesh.quaternion.slerpQuaternions(qFlach, qFlug, z.flug);
      // Das Blatt kommt vom Start herein und fällt am Ende nach unten weg
      sheet.mesh.position.subVectors(start.ort, start.schweb).multiplyScalar(z.blattRein);
      sheet.mesh.position.y -= 0.3 * z.blattWeg * z.blattWeg;
      sheet.mesh.material.opacity = 1 - clamp01((z.blattWeg - 0.3) / 0.7);
    }

    const { envelope, note, klappe, opacity } = bundle;
    envelope.visible = z.umschlag > 0.01;
    envelope.scale.setScalar(Math.max(z.umschlag, 1e-4));
    envelope.position.set(z.ux, z.uy - 0.3 * z.umschlagWeg * z.umschlagWeg, z.uz);
    if (z.umschlagRein > 0) envelope.position.add(tmp.subVectors(start.ort, start.schweb).multiplyScalar(z.umschlagRein).applyQuaternion(qRoll.copy(camera.quaternion).invert()));
    klappe.rotation.x = -Math.PI * (1 - z.klappe);
    for (const m of opacity.envelope) m.opacity = 1 - clamp01((z.umschlagWeg - 0.3) / 0.7);
    // Schatten nur dort, wo Papier dahinter liegt
    const aufBlatt = z.blatt ? (1 - z.falt) * (1 - z.blattWeg) : 0;
    bundle.shadow.envelope.opacity = 0.4 * aufBlatt;
    bundle.shadow.note.opacity = 0.4 * aufBlatt * (z.hub < 0.05 ? 1 : 0);

    note.visible = z.zettel > 0;
    note.scale.setScalar(Math.max(z.zs * (spec.zettelSkala ?? 1), 1e-4));
    note.position.set(z.zx, z.zy + z.hub * HUB, z.zz);
    note.rotation.y = Math.PI * z.wende;
    return pos;
  }

  const focus = new THREE.Vector3();
  return {
    landed,
    // Punkt der Sendung, die gerade unterwegs ist: darauf stellt die Kamera scharf
    focus: null,
    // phones: { handy: { ort, schweb }, handy2: ... } oder leer, wenn kein Handy im Bild ist
    update(act, step, t, time, phones) {
      handys = phones;
      this.focus = null;
      let moving = false;
      for (const s of all) {
        const stays = s.spec.bleibt && s.act === act && step > s.step && step <= (s.spec.bis ?? Infinity);
        const now = s.act === act && s.step === step && t >= s.spec.ab && (t < s.end || s.spec.bleibt);
        if (!stays && !now) {
          s.bundle.group.visible = false;
          continue;
        }
        const p = stelle(s, stays ? 1e3 : t - s.spec.ab, time);
        if (p && !stays && !this.focus) this.focus = focus.copy(p);
        moving = true;
      }
      return moving;
    },
  };
}
