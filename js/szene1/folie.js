// Zeichnet den Text einer Folie in ein Canvas. Das Bild liegt in der Szene auf dem Monitor.
// So kann die Kamera aus der Folie heraus in das Zimmer fahren.

const WIDTH = 2560;

export function drawSlide(slides) {
  const area = slides.getBoundingClientRect();
  const scale = WIDTH / area.width;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = Math.round(area.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textBaseline = 'alphabetic';

  const walker = document.createTreeWalker(slides.querySelector('section.present'), NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement.closest('.notes')) continue;
    const style = getComputedStyle(node.parentElement);
    const size = parseFloat(style.fontSize) * (area.width / slides.offsetWidth) * scale;
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
    ctx.fillStyle = style.color;
    // Wort für Wort, damit die Zeilenumbrüche des Browsers erhalten bleiben
    for (const match of node.data.matchAll(/\S+/g)) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const box = range.getBoundingClientRect();
      const metrics = ctx.measureText(match[0]);
      const ascent = metrics.fontBoundingBoxAscent;
      const descent = metrics.fontBoundingBoxDescent;
      const top = (box.top - area.top) * scale;
      const baseline = top + (box.height * scale - (ascent + descent)) / 2 + ascent;
      ctx.fillText(match[0], (box.left - area.left) * scale, baseline);
    }
  }
  return canvas;
}
