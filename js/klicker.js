// Die Fernbedienung blättert weiter. klicker/laptop/klicker.py schickt bei jedem Tastendruck eine Nachricht.
// Ohne das Skript läuft das Deck normal, die Seite versucht es weiter.
export function setupKlicker(Reveal) {
  const verbinden = () => {
    const ws = new WebSocket('ws://127.0.0.1:5580');
    ws.onmessage = () => Reveal.next();
    ws.onclose = () => setTimeout(verbinden, 2000);
  };
  verbinden();
}
