#pragma once

#include <stdbool.h>

/* UDP-Port, an den die Fernbedienung jeden Tastendruck schickt */
#define THREAD_NETZ_PORT 4711

/* Schaltet die Antenne ein und startet Thread mit den festen Netzdaten aus klicker/sdkconfig.defaults.
 * router = true: Das Gerät baut das Netz auf, wenn es keines findet (Funkmodul).
 * router = false: Das Gerät wird nie Router. Es sucht nur ein Netz und tritt bei (Fernbedienung).
 * OpenThread-Aufrufe danach nur mit esp_openthread_lock_acquire(). */
void thread_netz_starten(bool router);
