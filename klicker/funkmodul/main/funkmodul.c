// Funkmodul am Laptop: baut das Thread-Netz auf und meldet jeden Tastendruck der Fernbedienung über USB.

#include <stdio.h>

#include "esp_openthread.h"
#include "esp_openthread_lock.h"
#include "openthread/udp.h"
#include "thread_netz.h"

static otUdpSocket empfaenger;

// Läuft im OpenThread-Task. laptop/klicker.py wartet auf genau diese Zeile.
static void klick_empfangen(void *ctx, otMessage *nachricht, const otMessageInfo *info)
{
    printf("KLICK\n");
}

void app_main(void)
{
    thread_netz_starten(true);

    esp_openthread_lock_acquire(portMAX_DELAY);
    otInstance *ot = esp_openthread_get_instance();
    otSockAddr adresse = {.mPort = THREAD_NETZ_PORT};
    otUdpOpen(ot, &empfaenger, klick_empfangen, NULL);
    otUdpBind(ot, &empfaenger, &adresse, OT_NETIF_THREAD_INTERNAL);
    esp_openthread_lock_release();
}
