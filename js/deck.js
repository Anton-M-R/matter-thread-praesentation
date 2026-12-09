import { createSzene1 } from './szene1/szene.js';
import { setupOffice } from './office.js';
import { setupModelle } from './modelle/folien.js';
import { setupKlicker } from './klicker.js';

const { Reveal, RevealNotes } = window;

setupOffice(document.querySelector('.reveal .slides'));

await Reveal.initialize({
  width: 1280,
  height: 720,
  margin: 0,
  hash: true,
  controls: false,
  progress: false,
  transition: 'none',
  plugins: [RevealNotes],
});

setupModelle(Reveal);

// Foliennummer für Folien mit einer 3D-Szene. Sie liegt über der Szene, an der Stelle der Office-Foliennummer.
// So weiß man auch mitten in einer Szene, auf welcher Folie man ist.
const nummer = document.body.appendChild(document.createElement('div'));
nummer.className = 'szenennummer';
const zeigeNummer = () => {
  const slides = document.querySelector('.reveal .slides');
  const r = slides.getBoundingClientRect();
  const k = r.width / slides.offsetWidth;
  nummer.hidden = !Reveal.getCurrentSlide().dataset.akt;
  nummer.textContent = Reveal.getIndices().h + 1;
  Object.assign(nummer.style, { left: `${r.left + 1192 * k}px`, top: `${r.top + 667 * k}px`, fontSize: `${16 * k}px` });
};
for (const event of ['slidechanged', 'resize', 'ready']) Reveal.on(event, zeigeNummer);
zeigeNummer();

// Die Referentenansicht lädt das Deck noch zweimal in iframes. Dort bleibt die 3D-Szene aus.
const isReceiver = new URLSearchParams(location.search).has('receiver');
if (!isReceiver) {
  setupKlicker(Reveal);

  const szene = await createSzene1(document.getElementById('szene-1-canvas'), document.querySelector('.reveal .slides'));

  // Jede Folie mit data-akt gehört zu einem Akt der Szene. Schritt = Anzahl der gezeigten Fragmente.
  // Szene 1 läuft über zwei Folien: Schritt 0 ist die Office-Folie, Schritt 9 die Folie danach.
  const sync = () => {
    const current = Reveal.getCurrentSlide();
    const { akt, schritt } = current.dataset;
    if (!akt) szene.leave();
    else szene.setStep(akt, schritt !== undefined ? Number(schritt) : (Reveal.getIndices().f ?? -1) + 1);
  };
  for (const event of ['slidechanged', 'fragmentshown', 'fragmenthidden']) Reveal.on(event, sync);
  sync();
}
