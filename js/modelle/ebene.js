// 3D-Modelle auf einer Office-Folie, wie "Einfügen > 3D-Modelle" in PowerPoint.
// Eine WebGL-Fläche liegt hinter allen HTML-Elementen der Folie. Jedes Modell hat einen eigenen Ausschnitt
// (rect in Folienpixeln), eine eigene Szene und eine eigene Kamera. Gezeichnet wird nur, solange die Folie sichtbar ist.
//
// Alle Folien teilen sich diese eine Fläche. Sie hängt immer in der Folie, die gerade gezeigt wird.
// Ein Browser erlaubt nur etwa 16 WebGL-Flächen. Die Referentenansicht lädt das Deck noch zweimal,
// mit einer Fläche je Folie gingen deshalb im Hauptfenster alle Modelle verloren.
//
// HTML-Elemente können an 3D-Punkten der Modelle hängen und folgen ihnen, wenn sich die Modelle bewegen:
//   data-anker="name" [data-versatz="dx,dy"]          Mitte des Elements auf dem Punkt
//   data-anker-box="name" [data-rand="px"]            Element überdeckt die Umrandung eines Körpers
//   data-von-anker / data-nach-anker (+ -versatz)     Start oder Ende von .pfeil, .linie und .paket
//   data-ueber-anker (+ -versatz)                     Zwischenpunkt eines .paket.ueber: es fliegt darüber und bleibt am Ziel
//   data-abstand="a[,b]"                              kürzt die Strecke am Start um a und am Ziel um b Pixel. So reicht
//                                                     die Mitte zweier Modelle als Anker, die Linie endet an ihrem Rand.
//   Ein Anker aus vier Ecken (Display) nimmt einen Punkt auf seiner Fläche: "display@u,v", 0,0 = oben links,
//   1,1 = unten rechts. Werte außerhalb von 0 bis 1 liegen neben der Fläche, zum Beispiel am Rand des Handys.
//   data-bildschirm="name"                            Element wird perspektivisch auf eine Fläche gelegt
import * as THREE from 'three';
import { studioUmgebung } from './formen.js';
import { lege } from '../office.js';

const W = 1280;
const H = 720;

const zahlen = (text) => (text ? text.split(',').map(Number) : [0, 0]);

let flaeche;
function gemeinsameFlaeche(Reveal) {
  if (flaeche) return flaeche;
  const canvas = document.createElement('canvas');
  canvas.className = 'modelle';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.autoClear = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  const groesse = () => {
    renderer.setPixelRatio(Math.min(Reveal.getScale() * devicePixelRatio, 3));
    renderer.setSize(W, H, false);
  };
  groesse();
  Reveal.on('resize', groesse);
  flaeche = { canvas, renderer, umgebung: studioUmgebung(renderer) };
  return flaeche;
}

export function createEbene(section, Reveal, modelle) {
  const { canvas, renderer, umgebung } = gemeinsameFlaeche(Reveal);
  for (const m of modelle) {
    m.scene.environment = umgebung;
    m.camera.aspect = m.rect[2] / m.rect[3];
    m.camera.updateProjectionMatrix();
  }

  // Punkt eines Modells in Folienpixel umrechnen
  const v = new THREE.Vector3();
  const projiziere = (m, punkt) => {
    v.copy(punkt).applyMatrix4(m.wurzel.matrixWorld).project(m.camera);
    const [x, y, w, h] = m.rect;
    return [x + ((v.x + 1) / 2) * w, y + ((1 - v.y) / 2) * h];
  };
  const finde = (name) => {
    for (const m of modelle) if (m.anker?.[name]) return [m, m.anker[name]];
    throw new Error(`Unbekannter Anker: ${name}`);
  };
  const oben = new THREE.Vector3();
  const unten = new THREE.Vector3();
  const punkt = (name, versatz) => {
    const [basis, uv] = name.split('@');
    let [m, p] = finde(basis);
    if (uv) {
      const [u, w] = zahlen(uv);
      p = oben.lerpVectors(p[0], p[1], u).lerp(unten.lerpVectors(p[2], p[3], u), w);
    }
    const [x, y] = projiziere(m, p);
    const [dx, dy] = zahlen(versatz);
    return [x + dx, y + dy];
  };
  const box = (name) => {
    const [m, b] = finde(name);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z);
      const [x, y] = projiziere(m, p);
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    return [x0, y0, x1, y1];
  };

  const elemente = [...section.querySelectorAll('[data-anker],[data-anker-box],[data-von-anker],[data-nach-anker],[data-bildschirm]')];
  const anker = () => {
    for (const el of elemente) {
      const d = el.dataset;
      if (d.anker) {
        const [x, y] = punkt(d.anker, d.versatz);
        const bw = el.offsetWidth ?? parseFloat(el.style.width); // SVG-Elemente haben kein offsetWidth
        const bh = el.offsetHeight ?? parseFloat(el.style.height);
        el.style.left = `${x - bw / 2}px`;
        el.style.top = `${y - bh / 2}px`;
      }
      if (d.ankerBox) {
        const r = Number(d.rand ?? 0);
        const [x0, y0, x1, y1] = box(d.ankerBox);
        Object.assign(el.style, { left: `${x0 - r}px`, top: `${y0 - r}px`, width: `${x1 - x0 + 2 * r}px`, height: `${y1 - y0 + 2 * r}px` });
      }
      if (d.vonAnker || d.nachAnker) {
        let a = d.vonAnker ? punkt(d.vonAnker, d.vonVersatz) : zahlen(d.von);
        let b = d.nachAnker ? punkt(d.nachAnker, d.nachVersatz) : zahlen(d.nach);
        if (d.abstand) {
          const [ra, rb = ra] = zahlen(d.abstand);
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
          a = [a[0] + e[0] * ra, a[1] + e[1] * ra];
          b = [b[0] - e[0] * rb, b[1] - e[1] * rb];
        }
        lege(el, a, b, d.ueberAnker && punkt(d.ueberAnker, d.ueberVersatz));
      }
      if (d.bildschirm) {
        const [m, ecken] = finde(d.bildschirm);
        const ziel = ecken.map((p) => projiziere(m, p));
        el.style.transform = perspektive(el.offsetWidth, el.offsetHeight, ziel);
      }
    }
  };

  // Welcher Klick ist gerade dran, und seit wann?
  let f = -1;
  let seit = performance.now();
  const sync = () => {
    const neu = Reveal.getCurrentSlide() === section ? (Reveal.getIndices().f ?? -1) : -1;
    if (neu !== f) {
      f = neu;
      seit = performance.now();
    }
    if (Reveal.getCurrentSlide() === section && !laeuft) {
      laeuft = true;
      section.prepend(canvas);
      zeichne(performance.now()); // sofort, sonst steht für ein Bild noch die vorige Folie in der Fläche
      requestAnimationFrame(schleife);
    }
  };

  let laeuft = false;
  const zeichne = (jetzt) => {
    const t = jetzt / 1000;
    const tf = (jetzt - seit) / 1000;
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    for (const m of modelle) {
      m.update?.(f, tf, t);
      m.wurzel.updateMatrixWorld();
      const [x, y, w, h] = m.rect;
      renderer.setViewport(x, H - y - h, w, h);
      renderer.setScissor(x, H - y - h, w, h);
      renderer.render(m.scene, m.camera);
    }
    anker();
  };
  const schleife = (jetzt) => {
    if (Reveal.getCurrentSlide() !== section) {
      laeuft = false;
      return;
    }
    zeichne(jetzt);
    requestAnimationFrame(schleife);
  };

  for (const e of ['slidechanged', 'fragmentshown', 'fragmenthidden', 'ready']) Reveal.on(e, sync);
  zeichne(performance.now()); // ein Bild vorab, damit die Anker schon stimmen
  sync();
}

// CSS-Matrix, die ein Element der Größe w × h auf vier Zielpunkte legt (oben links, oben rechts, unten links, unten rechts)
function perspektive(w, h, [[x1, y1], [x2, y2], [x3, y3], [x4, y4]]) {
  const adj = (m) => [
    m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4],
    m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5],
    m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3],
  ];
  const mal = (a, b) => {
    const c = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      c[3 * i + j] = a[3 * i] * b[j] + a[3 * i + 1] * b[3 + j] + a[3 * i + 2] * b[6 + j];
    }
    return c;
  };
  const malV = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];
  const basis = (a, b, c, d, e, g, k, l) => {
    const m = [a, c, e, b, d, g, 1, 1, 1];
    const s = malV(adj(m), [k, l, 1]);
    return mal(m, [s[0], 0, 0, 0, s[1], 0, 0, 0, s[2]]);
  };
  const quelle = basis(0, 0, w, 0, 0, h, w, h);
  const ziel = basis(x1, y1, x2, y2, x3, y3, x4, y4);
  const t = mal(ziel, adj(quelle)).map((x, _, a) => x / a[8]);
  return `matrix3d(${t[0]},${t[3]},0,${t[6]},${t[1]},${t[4]},0,${t[7]},0,0,1,0,${t[2]},${t[5]},0,${t[8]})`;
}
