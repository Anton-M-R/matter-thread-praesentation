// Matter-Fernbedienung: ein Generic Switch über Thread mit einem Taster an D1.
// Aufgebaut nach dem Beispiel examples/generic_switch aus esp-matter.

#include <fcntl.h>
#include <stdio.h>
#include <unistd.h>

#include <driver/usb_serial_jtag.h>
#include <esp_log.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#include <linenoise/linenoise.h>
#include <nvs_flash.h>

#include <esp_matter.h>
#include <esp_matter_console.h>
#include <platform/ESP32/OpenthreadLauncher.h>

#include <button_gpio.h>
#include <iot_button.h>

#include "xiao_antenne.h"

using namespace esp_matter;
using namespace chip::app::Clusters;

static const char *TAG = "schalter";

static constexpr gpio_num_t TASTER = GPIO_NUM_1; // D1, schaltet gegen GND
static uint16_t schalter_endpoint;

static void setze_position(uint8_t position)
{
    esp_matter_attr_val_t val = esp_matter_uint8(position);
    attribute::update(schalter_endpoint, Switch::Id, Switch::Attributes::CurrentPosition::Id, &val);
}

// Die Taster-Callbacks laufen im esp_timer-Task. Matter-Events dürfen nur im Matter-Thread entstehen.
static void gedrueckt(void *, void *)
{
    ESP_LOGI(TAG, "Taster gedrückt");
    chip::DeviceLayer::SystemLayer().ScheduleLambda([] {
        setze_position(1);
        cluster::switch_cluster::event::send_initial_press(schalter_endpoint, 1);
    });
}

static void losgelassen(void *, void *)
{
    chip::DeviceLayer::SystemLayer().ScheduleLambda([] {
        setze_position(0);
        cluster::switch_cluster::event::send_short_release(schalter_endpoint, 1);
    });
}

static void taster_einrichten()
{
    const button_config_t btn_cfg = {};
    const button_gpio_config_t gpio_cfg = {
        .gpio_num = TASTER,
        .active_level = 0,
    };
    button_handle_t taster = nullptr;
    ESP_ERROR_CHECK(iot_button_new_gpio_device(&btn_cfg, &gpio_cfg, &taster));
    iot_button_register_cb(taster, BUTTON_PRESS_DOWN, nullptr, gedrueckt, nullptr);
    iot_button_register_cb(taster, BUTTON_PRESS_UP, nullptr, losgelassen, nullptr);
}

static void matter_ereignis(const ChipDeviceEvent *event, intptr_t)
{
    switch (event->Type) {
    case chip::DeviceLayer::DeviceEventType::kThreadStateChange:
        ESP_LOGI(TAG, "Thread-Zustand geändert");
        break;
    case chip::DeviceLayer::DeviceEventType::kCommissioningComplete:
        ESP_LOGI(TAG, "Inbetriebnahme abgeschlossen");
        break;
    case chip::DeviceLayer::DeviceEventType::kFailSafeTimerExpired:
        ESP_LOGW(TAG, "Inbetriebnahme abgebrochen");
        break;
    default:
        break;
    }
}

// Ohne USB-Host (Akku, Powerbank) gibt read() auf der Konsole in ESP-IDF 6 sofort -1 zurück.
// Die Eingabeschleife der Matter-Konsole (Priorität 5) läuft dann ohne Pause, und der Matter-Task
// (Priorität 1) bekommt keine Rechenzeit mehr. Darum wartet die Konsole, bis ein Host da ist.
static ssize_t konsole_lesen(int fd, void *puffer, size_t laenge)
{
    while (!usb_serial_jtag_is_connected()) {
        vTaskDelay(pdMS_TO_TICKS(500));
    }
    return read(fd, puffer, laenge);
}

// Ersetzt die schwache Standardfunktion aus linenoise, die beim Start der Konsole läuft.
// Wie das Original: blockierend lesen, aber mit konsole_lesen.
extern "C" void linenoiseSetReadCharacteristics(void)
{
    int fd = fileno(stdin);
    fcntl(fd, F_SETFL, fcntl(fd, F_GETFL) & ~O_NONBLOCK);
    linenoiseSetReadFunction(konsole_lesen);
}

static esp_err_t attribut_geaendert(attribute::callback_type_t, uint16_t, uint32_t, uint32_t, esp_matter_attr_val_t *,
                                    void *)
{
    return ESP_OK;
}

static esp_err_t identifizieren(identification::callback_type_t, uint16_t, uint8_t, uint8_t, void *)
{
    return ESP_OK;
}

extern "C" void app_main()
{
    xiao_antenne_einschalten();
    nvs_flash_init();

    node::config_t node_config;
    node_t *node = node::create(&node_config, attribut_geaendert, identifizieren);

    // Momentary Switch: InitialPress beim Drücken, ShortRelease beim Loslassen
    endpoint::generic_switch::config_t switch_config;
    switch_config.switch_cluster.feature_flags = cluster::switch_cluster::feature::momentary_switch::get_id();
    endpoint_t *ep = endpoint::generic_switch::create(node, &switch_config, ENDPOINT_FLAG_NONE, nullptr);
    cluster::switch_cluster::feature::momentary_switch_release::add(cluster::get(ep, Switch::Id));
    schalter_endpoint = endpoint::get_id(ep);

    taster_einrichten();

    esp_openthread_platform_config_t ot_config = {
        .radio_config = {.radio_mode = RADIO_MODE_NATIVE},
        .host_config = {.host_connection_mode = HOST_CONNECTION_MODE_NONE},
        .port_config = {.storage_partition_name = "nvs", .netif_queue_size = 10, .task_queue_size = 10},
    };
    set_openthread_platform_config(&ot_config);

    ESP_ERROR_CHECK(esp_matter::start(matter_ereignis));

    esp_matter::console::diagnostics_register_commands();
    esp_matter::console::factoryreset_register_commands();
    esp_matter::console::otcli_register_commands();
    esp_matter::console::init();
}
