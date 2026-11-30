// Das Handy am Bildrand: ein HTML-Element über der Szene. Die Bilder liegen in assets/szene1/handy/.
const IMAGES = new URL('../../assets/szene1/handy/', import.meta.url).href;
const SLIDE = 480; // Millisekunden, bis das Handy aus dem Bild geglitten ist

export function createPhone(screens) {
  const phone = document.createElement('div');
  phone.className = 'handy weg rechts';
  const image = phone.appendChild(document.createElement('img'));
  image.alt = '';
  document.body.append(phone);
  for (const name of screens) new Image().src = `${IMAGES}${name}.png`; // vorladen

  let wanted = null;
  let shown = false;
  let timer = 0;
  const key = (p) => (p ? `${p.side} ${p.screen} ${p.y}` : '');

  return {
    // next: { side: 'links' | 'rechts', screen, y } oder null für kein Handy
    set(next) {
      if (key(next) === key(wanted)) return;
      wanted = next;
      clearTimeout(timer);
      const wait = shown ? SLIDE : 0; // erst hinausgleiten, dann mit dem neuen Bild hereinkommen
      phone.classList.add('weg');
      shown = false;
      if (!next) return;
      timer = setTimeout(() => {
        image.src = `${IMAGES}${next.screen}.png`;
        phone.classList.toggle('links', next.side === 'links');
        phone.classList.toggle('rechts', next.side === 'rechts');
        phone.style.setProperty('--y', next.y ?? '50%');
        phone.getBoundingClientRect(); // Position ohne Übergang übernehmen, bevor das Handy hereingleitet
        phone.classList.remove('weg');
        shown = true;
      }, wait);
    },

    // Punkt im Fenster, an dem die Datenspuren beginnen: die Oberkante des Handys
    anchor() {
      if (!shown) return null;
      const r = phone.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height * 0.04 };
    },
  };
}
