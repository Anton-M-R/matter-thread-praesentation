// Bausteine der Office-Folien, die sich aus Koordinaten ergeben. Koordinaten sind Folienpixel (1280 × 720).
//   .pfeil / .linie  data-von="x,y" data-nach="x,y": gerade Linie, beim Pfeil mit Spitze am Ziel
//   .paket           data-von="x,y" data-nach="x,y": fliegt als Fragment vom Start zum Ziel (Mittelpunkte)

const punkt = (text) => text.split(',').map(Number);

// Legt eine Linie von a nach b oder gibt einem Paket seinen Weg. --winkel steht für Schilder auf der Linie bereit.
export function lege(el, [x0, y0], [x1, y1], ueber) {
  if (el.classList.contains('paket')) {
    const weg = { x0, y0, x1, y1, ...(ueber && { xm: ueber[0], ym: ueber[1] }) };
    for (const [name, wert] of Object.entries(weg)) el.style.setProperty(`--${name}`, `${wert}px`);
  } else {
    const winkel = Math.atan2(y1 - y0, x1 - x0);
    el.style.left = `${x0}px`;
    el.style.top = `${y0}px`;
    el.style.width = `${Math.hypot(x1 - x0, y1 - y0)}px`;
    el.style.transform = `rotate(${winkel}rad)`;
    el.style.setProperty('--winkel', `${winkel}rad`);
  }
}

export function setupOffice(slides) {
  for (const el of slides.querySelectorAll('[data-von][data-nach]')) {
    lege(el, punkt(el.dataset.von), punkt(el.dataset.nach));
  }

  // Foliennummer unten rechts, wie im Office-Standardlayout. Folien mit einer 3D-Szene bekommen ihre Nummer
  // in deck.js: Dort liegt sie über der Szene.
  slides.querySelectorAll(':scope > section').forEach((section, i) => {
    if (!section.classList.contains('office') || section.dataset.akt) return;
    const nr = document.createElement('div');
    nr.className = 'nr';
    nr.textContent = i + 1;
    section.append(nr);
  });
}
