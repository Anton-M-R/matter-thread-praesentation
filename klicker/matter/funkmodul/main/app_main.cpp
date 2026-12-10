// Funkmodul am Laptop: eine Matter-Steckdose (On/Off Plug-in Unit) über Thread. Sie schaltet nichts.
// Jeden Toggle-Befehl der Fernbedienung meldet das Funkmodul über USB.

#include <stdio.h>

#include <esp_matter.h>

#include "matter_gruppe.h"

using namespace esp_matter;
using namespace chip::app::Clusters;

// Läuft im Matter-Thread. laptop/klicker.py wartet auf genau diese Zeile.
// Der Befehl zählt, nicht das Attribut OnOff: Das Attribut ändert sich auch beim Start des Funkmoduls.
static esp_err_t toggle_empfangen(const chip::app::ConcreteCommandPath &, chip::TLV::TLVReader &, void *)
{
    printf("KLICK\n");
    return ESP_OK;
}

extern "C" void app_main()
{
    node::config_t node_config;
    node_t *node = node::create(&node_config, nullptr, nullptr);
    endpoint::on_off_plug_in_unit::config_t plug_config;
    uint16_t steckdose = endpoint::get_id(endpoint::on_off_plug_in_unit::create(node, &plug_config, ENDPOINT_FLAG_NONE, nullptr));
    command::set_user_callback(command::get(steckdose, OnOff::Id, OnOff::Commands::Toggle::Id), toggle_empfangen);

    matter_gruppe_starten(true, steckdose);
}
