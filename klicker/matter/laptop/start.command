#!/bin/sh
# Startet den Klicker: reicht das Funkmodul per TCP an Docker weiter und startet Border Router und Matter-Controller.
# Aufruf: Doppelklick, oder ./start.command /dev/cu.usbmodemXXXX, wenn mehrere ESPs angeschlossen sind.
# Colima muss laufen. Strg+C beendet alles.
cd "$(dirname "$0")"

port="$1"
if [ -z "$port" ]; then
  set -- /dev/cu.usbmodem*
  if [ "$#" -ne 1 ] || [ ! -e "$1" ]; then
    echo "Bitte genau ein Funkmodul anschließen oder den Port angeben: ./start.command /dev/cu.usbmodemXXXX"
    exit 1
  fi
  port="$1"
fi
echo "Funkmodul: $port"

# socat beendet sich, wenn der Border Router die Verbindung trennt. Die Schleife startet es neu.
(while true; do
  socat TCP-LISTEN:7777,bind=127.0.0.1,reuseaddr "FILE:$port,raw,echo=0,clocal=1,nonblock"
  sleep 0.5
done) &
bruecke=$!
trap 'pkill -P $bruecke socat; kill $bruecke 2>/dev/null; docker compose down; exit 0' INT TERM HUP

docker compose up -d
# Im Hintergrund, damit die Shell auf ein Signal sofort reagiert und aufräumt
docker compose logs -f &
wait $!
