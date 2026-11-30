#!/bin/sh
# Startet die Präsentation. Die 3D-Szene braucht einen lokalen Webserver, eine Doppelklick-Datei reicht dafür nicht.
cd "$(dirname "$0")"
(sleep 1; open "http://localhost:8137/") &
exec python3 -m http.server 8137 --bind 127.0.0.1
