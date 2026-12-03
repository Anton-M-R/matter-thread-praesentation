#include "thread_netz.h"

#include "esp_event.h"
#include "esp_log.h"
#include "esp_openthread.h"
#include "esp_openthread_lock.h"
#include "esp_vfs_eventfd.h"
#include "nvs_flash.h"
#include "openthread/thread.h"
#include "openthread/thread_ftd.h"
#include "xiao_antenne.h"

static const char *TAG = "netz";

static void zustand_geaendert(otChangedFlags flags, void *ot)
{
    if (flags & OT_CHANGED_THREAD_ROLE) {
        ESP_LOGI(TAG, "Rolle: %s", otThreadDeviceRoleToString(otThreadGetDeviceRole(ot)));
    }
}

void thread_netz_starten(bool router)
{
    xiao_antenne_einschalten();
    ESP_ERROR_CHECK(nvs_flash_init());
    ESP_ERROR_CHECK(esp_event_loop_create_default());
    // OpenThread meldet sich über eventfds: Aufgabenliste und Funktreiber
    esp_vfs_eventfd_config_t eventfd_config = {.max_fds = 2};
    ESP_ERROR_CHECK(esp_vfs_eventfd_register(&eventfd_config));

    static esp_openthread_config_t config = {
        .platform_config = {
            .radio_config = {.radio_mode = RADIO_MODE_NATIVE},
            .host_config = {.host_connection_mode = HOST_CONNECTION_MODE_NONE},
            .port_config = {.storage_partition_name = "nvs", .netif_queue_size = 10, .task_queue_size = 10},
        },
    };
    ESP_ERROR_CHECK(esp_openthread_start(&config));

    esp_openthread_lock_acquire(portMAX_DELAY);
    otInstance *ot = esp_openthread_get_instance();
    otSetStateChangedCallback(ot, zustand_geaendert, ot);
    otThreadSetRouterEligible(ot, router);
    // NULL: Netzdaten aus CONFIG_OPENTHREAD_NETWORK_*, bei jedem Start neu gesetzt
    ESP_ERROR_CHECK(esp_openthread_auto_start(NULL));
    esp_openthread_lock_release();
}
