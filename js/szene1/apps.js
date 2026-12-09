// Apps auf dem Handy der Szene. Das CSS dazu steht in css/office.css. Die Kacheln reagieren auf den Zustand,
// den phoneState() in ablauf.js setzt: [data-zustand~="an"] schaltet zum Beispiel den Schalter ein.
const kopf = (titel, farbe = '') => `<div class="a-zeit">9:41</div><div class="a-offline">Kein Internet</div><div class="a-titel ${farbe}">${titel}</div>`;
const gruppe = (name) => `<div class="a-gruppe">${name}</div>`;
// klasse: k1, k2 oder k3 für die Zustände an, an2, an3. "neu": erscheint erst mit dem Zustand "da".
const kachel = (klasse, name, info = '') => `
  <div class="a-kachel ${klasse}"><i class="a-bild"></i><div>${name}<small>${info}</small></div><i class="a-schalter"></i><i class="a-tipp"></i></div>`;

export const APPS = {
  steckdose: `${kopf('Zuhause')}${gruppe('Arbeitszimmer')}${kachel('k1', 'Steckdose', 'Ventilator')}`,
  bridge: `${kopf('Zuhause')}${gruppe('Arbeitszimmer')}<div class="a-leer">Keine Geräte</div>${kachel('k1 neu', 'Stehlampe', 'über Hue Bridge')}`,
  apple: `${kopf('Apple Home', 'orange')}${gruppe('WG')}${kachel('k1 neu', 'Steckdose', 'Ventilator')}
    <div class="a-dialog"><b>Mit anderer App koppeln</b>Code für das nächste System<strong>2741-883-0196</strong></div>`,
  google: `${kopf('Google Home', 'gruen')}${gruppe('WG')}${kachel('k1 neu', 'Steckdose', 'Ventilator')}`,
  alle: `${kopf('Zuhause')}${gruppe('Arbeitszimmer')}${kachel('k1', 'Stehlampe', 'über Hue Bridge')}${kachel('k2', 'Luftreiniger', 'Matter')}${kachel('k3', 'Steckdose', 'Ventilator')}`,
};

// Karten über der Szene (createCard in handy.js)
export const CARDS = {
  // Folie "Vom WLAN ins Thread-Netz": Der Balken zeigt schematisch, wie viel Platz die Adresse im Funkrahmen braucht.
  grenze: `<div class="k-kopf">Nachricht an die Steckdose</div>
    <div class="k-zeile"><span>Matter</span>Ein</div>
    <div class="k-zeile"><span>IPv6-Ziel</span><div>Adresse der Steckdose<i class="k-balken"></i></div></div>
    <div class="k-zeile"><span>Funknetz</span><div class="k-wechsel"><b>WLAN</b><b>Thread · 6LoWPAN</b></div></div>`,
};
