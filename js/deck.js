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

// Die Referentenansicht lädt das Deck noch zweimal in iframes. Dort bleibt die 3D-Szene aus.
const isReceiver = new URLSearchParams(location.search).has('receiver');
if (!isReceiver) {
  setupKlicker(Reveal);

  const slide = document.getElementById('szene-1');
  const after = document.getElementById('szene-1-ende');
  const szene = await createSzene1(
    document.getElementById('szene-1-canvas'),
    document.querySelector('.reveal .slides'),
    document.getElementById('szene-1-standbild'),
  );

  // Schritt = Anzahl der gezeigten Fragmente. Schritt 0 ist die Office-Folie, Schritt 9 die Folie danach.
  const sync = () => {
    const current = Reveal.getCurrentSlide();
    if (current === slide) szene.setStep((Reveal.getIndices().f ?? -1) + 1);
    else if (current === after) szene.setStep(9);
  };
  for (const event of ['slidechanged', 'fragmentshown', 'fragmenthidden']) Reveal.on(event, sync);
  sync();
}
