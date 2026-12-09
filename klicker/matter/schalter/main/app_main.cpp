// Matter-Fernbedienung: ein On/Off Light Switch über Thread mit einem Taster an D1, schaltet gegen GND.
// Jeder Druck schickt den Befehl Toggle an die Matter-Gruppe.

#include <app-common/zap-generated/cluster-objects.h>
#include <app/server/Server.h>
#include <controller/InvokeInteraction.h>
#include <esp_log.h>
#include <esp_matter.h>

#include <button_gpio.h>
#include <iot_button.h>

#include "matter_gruppe.h"

using namespace esp_matter;
using namespace chip::app::Clusters;

static const char *TAG = "schalter";
static chip::FabricIndex fabric;

// Läuft im esp_timer-Task. Matter-Nachrichten dürfen nur im Matter-Thread entstehen.
static void gedrueckt(void *, void *)
{
    chip::DeviceLayer::SystemLayer().ScheduleLambda([] {
        OnOff::Commands::Toggle::Type toggle;
        CHIP_ERROR fehler = chip::Controller::InvokeGroupCommandRequest(
            &chip::Server::GetInstance().GetExchangeManager(), fabric, MATTER_GRUPPE, toggle);
        ESP_LOGI(TAG, "Taster gedrückt: %" CHIP_ERROR_FORMAT, fehler.Format());
    });
}

extern "C" void app_main()
{
    node::config_t node_config;
    node_t *node = node::create(&node_config, nullptr, nullptr);
    endpoint::on_off_light_switch::config_t switch_config;
    endpoint::on_off_light_switch::create(node, &switch_config, ENDPOINT_FLAG_NONE, nullptr);

    fabric = matter_gruppe_starten(false, chip::kInvalidEndpointId);

    const button_config_t btn_cfg = {};
    const button_gpio_config_t gpio_cfg = {.gpio_num = GPIO_NUM_1, .active_level = 0};
    button_handle_t taster = nullptr;
    ESP_ERROR_CHECK(iot_button_new_gpio_device(&btn_cfg, &gpio_cfg, &taster));
    iot_button_register_cb(taster, BUTTON_PRESS_DOWN, nullptr, gedrueckt, nullptr);
}
