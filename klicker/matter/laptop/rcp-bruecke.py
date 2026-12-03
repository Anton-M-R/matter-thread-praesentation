"""Stellt das Funkmodul im Container als serielles Gerät bereit.

Docker läuft auf dem Mac in einer Linux-VM und sieht den USB-Port nicht. Auf dem Mac reicht socat den Port
per TCP weiter. Dieses Skript verbindet sich mit dem TCP-Port und legt dafür ein Pseudo-Terminal an, das
otbr-agent wie einen USB-Port öffnet. Läuft mit dem Python 3.6 aus dem OTBR-Image.
"""
import os
import pty
import select
import socket
import sys
import time
import tty

host, port, link = sys.argv[1], int(sys.argv[2]), sys.argv[3]

master, slave = pty.openpty()
tty.setraw(slave)
if os.path.lexists(link):
    os.remove(link)
os.symlink(os.ttyname(slave), link)

while True:
    try:
        conn = socket.create_connection((host, port))
    except OSError as err:
        print("rcp-bruecke: keine Verbindung zu %s:%d (%s)" % (host, port, err), flush=True)
        time.sleep(1)
        continue
    print("rcp-bruecke: verbunden mit %s:%d" % (host, port), flush=True)
    try:
        while True:
            ready, _, _ = select.select([master, conn], [], [])
            if master in ready:
                conn.sendall(os.read(master, 4096))
            if conn in ready:
                data = conn.recv(4096)
                if not data:
                    raise ConnectionError("Verbindung geschlossen")
                os.write(master, data)
    except OSError as err:
        print("rcp-bruecke: getrennt (%s)" % err, flush=True)
        conn.close()
        time.sleep(1)
