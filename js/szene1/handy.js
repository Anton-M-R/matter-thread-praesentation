// Das Handy am Bildrand: ein HTML-Element über der Szene. Es zeigt ein Bild aus assets/szene1/handy/ oder eine App aus apps.js.
import { APPS, CARDS } from './apps.js';

const IMAGES = new URL('../../assets/szene1/handy/', import.meta.url).href;
const SLIDE = 480; // Millisekunden, bis das Handy aus dem Bild geglitten ist

export function createPhone(screens) {
  const phone = document.createElement('div');
  phone.className = 'handy weg rechts';
  const image = phone.appendChild(document.createElement('img'));
  image.alt = '';
  const app = phone.appendChild(document.createElement('div'));
  app.className = 'app';
  document.body.append(phone);
  for (const name of screens) if (name && !APPS[name]) new Image().src = `${IMAGES}${name}.png`; // vorladen

  let wanted = null;
  let shown = false;
  let timer = 0;
  const key = (p) => (p ? `${p.side} ${p.screen} ${p.y}` : '');

  return {
    // next: { side: 'links' | 'rechts', screen, y } oder null für kein Handy
    set(next) {
      if (key(next) === key(wanted)) return;
      // Dieselbe Seite und Höhe: nur der Inhalt wechselt, das Handy bleibt stehen
      const stays = shown && next && wanted && next.side === wanted.side && next.y === wanted.y;
      wanted = next;
      clearTimeout(timer);
      const show = () => {
        const isApp = Boolean(APPS[next.screen]);
        image.hidden = isApp;
        app.hidden = !isApp;
        if (isApp) app.innerHTML = APPS[next.screen];
        else image.src = `${IMAGES}${next.screen}.png`;
      };
      if (stays) return show();
      const wait = shown ? SLIDE : 0; // erst hinausgleiten, dann mit dem neuen Bild hereinkommen
      phone.classList.add('weg');
      shown = false;
      if (!next) return;
      timer = setTimeout(() => {
        show();
        phone.classList.toggle('links', next.side === 'links');
        phone.classList.toggle('rechts', next.side === 'rechts');
        phone.style.setProperty('--y', next.y ?? '50%');
        phone.getBoundingClientRect(); // Position ohne Übergang übernehmen, bevor das Handy hereingleitet
        phone.classList.remove('weg');
        shown = true;
      }, wait);
    },

    // Zustand der App: Wörter, auf die das CSS hört, zum Beispiel "tipp an"
    state(words) {
      if (phone.dataset.zustand !== words) phone.dataset.zustand = words;
    },

    // Lage des Handys im Fenster, solange es im Bild ist
    rect() {
      return shown ? phone.getBoundingClientRect() : null;
    },
  };
}

// Eine Office-Karte über der Szene, oben rechts. Sie steht dort, wenn der Sprechertext auf sie zeigt.
export function createCard() {
  const card = document.createElement('div');
  card.className = 'szenenkarte weg';
  document.body.append(card);
  let shown = null;
  return {
    set(name) {
      if (name === shown) return;
      shown = name;
      if (name) {
        card.innerHTML = CARDS[name];
        card.dataset.karte = name; // das CSS stellt jede Karte an ihren Platz
      }
      card.classList.toggle('weg', !name);
    },
    state(words) {
      if (card.dataset.zustand !== words) card.dataset.zustand = words;
    },
  };
}
