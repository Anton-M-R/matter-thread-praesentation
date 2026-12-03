#!/bin/sh
# Startet die Präsentation und die Fernbedienung (klicker/README.md).
# Die 3D-Szene braucht einen lokalen Webserver, eine Doppelklick-Datei reicht dafür nicht.
cd "$(dirname "$0")"
uv run -q klicker/laptop/klicker.py &
fernbedienung=$!
trap 'kill $fernbedienung' EXIT
(sleep 1; open "http://localhost:8137/") &
# Wie python3 -m http.server, aber Safari fragt bei jedem Laden nach neuen Dateien und nimmt keine alten aus dem Cache.
python3 -c '
import http.server
class OhneCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()
http.server.test(HandlerClass=OhneCache, port=8137, bind="127.0.0.1")
'
