// Fernbedienung: ein Taster an D1, schaltet gegen GND. Jeder Druck schickt ein UDP-Paket ins Thread-Netz.

#include "button_gpio.h"
#include "esp_log.h"
#include "esp_openthread.h"
#include "esp_openthread_lock.h"
#include "iot_button.h"
#include "openthread/udp.h"
#include "thread_netz.h"

static const char *TAG = "schalter";
static otUdpSocket sender;

// Läuft im esp_timer-Task, darum mit der OpenThread-Sperre.
static void gedrueckt(void *taster, void *ctx)
{
    esp_openthread_lock_acquire(portMAX_DELAY);
    otInstance *ot = esp_openthread_get_instance();
    // An alle Geräte im Thread-Netz. Die Fernbedienung ist Kind des Funkmoduls. Darum geht das Paket
    // per Funk direkt an das Funkmodul, und das Funkmodul bestätigt den Empfang.
    otMessageInfo ziel = {.mPeerPort = THREAD_NETZ_PORT};
    otIp6AddressFromString("ff03::1", &ziel.mPeerAddr);
    otMessage *nachricht = otUdpNewMessage(ot, NULL);
    otError fehler = nachricht ? otUdpSend(ot, &sender, nachricht, &ziel) : OT_ERROR_NO_BUFS;
    if (fehler != OT_ERROR_NONE && nachricht) {
        otMessageFree(nachricht);
    }
    esp_openthread_lock_release();
    ESP_LOGI(TAG, "Taster gedrückt: %s", otThreadErrorToString(fehler));
}

void app_main(void)
{
    thread_netz_starten(false);

    esp_openthread_lock_acquire(portMAX_DELAY);
    otUdpOpen(esp_openthread_get_instance(), &sender, NULL, NULL);
    esp_openthread_lock_release();

    const button_config_t btn_cfg = {};
    const button_gpio_config_t gpio_cfg = {.gpio_num = GPIO_NUM_1, .active_level = 0};
    button_handle_t taster = NULL;
    ESP_ERROR_CHECK(iot_button_new_gpio_device(&btn_cfg, &gpio_cfg, &taster));
    iot_button_register_cb(taster, BUTTON_PRESS_DOWN, NULL, gedrueckt, NULL);
}
