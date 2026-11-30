// Bausteine der Office-Folien, die sich aus Koordinaten ergeben. Koordinaten sind Folienpixel (1280 × 720).
//   .pfeil / .linie  data-von="x,y" data-nach="x,y": gerade Linie, beim Pfeil mit Spitze am Ziel
//   .paket           data-von="x,y" data-nach="x,y": fliegt als Fragment vom Start zum Ziel (Mittelpunkte)

const punkt = (text) => text.split(',').map(Number);

export function setupOffice(slides) {
  for (const el of slides.querySelectorAll('[data-von][data-nach]')) {
    const [x0, y0] = punkt(el.dataset.von);
    const [x1, y1] = punkt(el.dataset.nach);
    if (el.classList.contains('paket')) {
      el.style.setProperty('--x0', `${x0}px`);
      el.style.setProperty('--y0', `${y0}px`);
      el.style.setProperty('--x1', `${x1}px`);
      el.style.setProperty('--y1', `${y1}px`);
    } else {
      el.style.left = `${x0}px`;
      el.style.top = `${y0}px`;
      el.style.width = `${Math.hypot(x1 - x0, y1 - y0)}px`;
      el.style.transform = `rotate(${Math.atan2(y1 - y0, x1 - x0)}rad)`;
    }
  }

  // Foliennummer unten rechts, wie im Office-Standardlayout
  slides.querySelectorAll(':scope > section').forEach((section, i) => {
    if (!section.classList.contains('office')) return;
    const nr = document.createElement('div');
    nr.className = 'nr';
    nr.textContent = i + 1;
    section.append(nr);
  });
}
