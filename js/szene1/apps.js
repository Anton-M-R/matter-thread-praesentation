// Apps auf dem Handy der Szene. Das CSS dazu steht in css/office.css. Die Kacheln reagieren auf den Zustand,
// den phoneState() in ablauf.js setzt: [data-zustand~="an"] schaltet zum Beispiel den Schalter ein.
import { qrTextur } from '../modelle/teile.js';

const QR = qrTextur().image.toDataURL(); // derselbe Code wie auf dem Aufkleber der Steckdose
const kopf = (titel, farbe = '') => `<div class="a-zeit">9:41</div><div class="a-offline">Kein Internet</div><div class="a-titel ${farbe}">${titel}</div>`;
const gruppe = (name) => `<div class="a-gruppe">${name}</div>`;
// klasse: k1 hört auf die Zustände "tipp" und "an". "neu": erscheint erst mit dem Zustand "da".
const kachel = (klasse, name, info = '') => `
  <div class="a-kachel ${klasse}"><i class="a-bild"></i><div>${name}<small>${info}</small></div><i class="a-schalter"></i><i class="a-tipp"></i></div>`;

export const APPS = {
  steckdose: `${kopf('Zuhause')}${gruppe('Arbeitszimmer')}${kachel('k1', 'Steckdose', 'Ventilator')}`,
  bridge: `${kopf('Zuhause')}${gruppe('Arbeitszimmer')}<div class="a-leer">Keine Geräte</div>${kachel('k1 neu', 'Stehlampe', 'über Hue Bridge')}`,
  apple: `${kopf('Apple Home', 'orange')}${gruppe('WG')}${kachel('k1 neu', 'Steckdose', 'Ventilator')}
    <div class="a-dialog"><b>Mit anderer App koppeln</b>Code für das nächste System<strong>2741-883-0196</strong></div>`,
  google: `${kopf('Google Home', 'gruen')}${gruppe('WG')}${kachel('k1 neu', 'Steckdose', 'Ventilator')}`,
  // Einrichtung einer neuen Steckdose: Tafel p0 bis p7, der Zustand wählt eine aus
  einrichten: `${kopf('Gerät hinzufügen', 'klein')}
    <div class="a-tafel a-p0"><div class="a-sucher" style="background-image:url(${QR})"><i></i></div>QR-Code scannen</div>
    <div class="a-tafel a-p1"><em>✓</em><b>Code erkannt</b>ACME Steckdose S1<br>3497-011-2332</div>
    <div class="a-tafel a-p2"><b>Gerät gefunden</b>„Steckdose“<br>über Bluetooth</div>
    <div class="a-tafel a-p3"><svg viewBox="0 0 100 100"><use href="#i-schloss"/></svg><b>Verbindung verschlüsselt</b></div>
    <div class="a-tafel a-p4"><em>✓</em><b>Gerät ist echt</b>ACME ✓ &nbsp;→&nbsp; CSA ✓<br>von der CSA zertifiziert</div>
    <div class="a-tafel a-p5"><b>Hausausweis ausgestellt</b>Mein Zuhause<br>Gerät 8FC7</div>
    <div class="a-tafel a-p6"><svg viewBox="0 0 100 100"><use href="#i-schluessel"/></svg><b>Thread-Zugang übertragen</b></div>
    <div class="a-tafel a-p7"><em>✓</em><b>Steckdose ist bereit</b></div>`,
};

// Karten über der Szene (createCard in handy.js)
export const CARDS = {
  // Folie "Vom WLAN ins Thread-Netz": Der Balken zeigt schematisch, wie viel Platz die Adresse im Funkrahmen braucht.
  grenze: `<div class="k-kopf">Nachricht an die Steckdose</div>
    <div class="k-zeile"><span>Matter</span>Ein</div>
    <div class="k-zeile"><span>IPv6-Ziel</span><div>Adresse der Steckdose<i class="k-balken"></i></div></div>
    <div class="k-zeile"><span>Funknetz</span><div class="k-wechsel"><b>WLAN</b><b>Thread · 6LoWPAN</b></div></div>`,
};
