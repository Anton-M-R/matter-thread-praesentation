#include "matter_gruppe.h"

#include <access/AccessControl.h>
#include <app/server/Server.h>
#include <credentials/GroupDataProvider.h>
#include <esp_log.h>
#include <esp_matter.h>
#include <esp_openthread.h>
#include <esp_openthread_lock.h>
#include <nvs_flash.h>
#include <openthread/thread_ftd.h>
#include <platform/ESP32/OpenthreadLauncher.h>

#include "xiao_antenne.h"
#include "zertifikate.h"

using chip::ByteSpan;
using chip::Credentials::GroupDataProvider;

static const char *TAG = "gruppe";

static constexpr chip::KeysetId SCHLUESSELSATZ = 1;
// Aus diesem Schlüssel leitet Matter den Schlüssel für die Gruppennachrichten ab. Beide Geräte brauchen denselben.
static constexpr uint8_t GRUPPENSCHLUESSEL[] = {'K', 'l', 'i', 'c', 'k', 'e', 'r', '-', 'G', 'r', 'u', 'p', 'p', 'e', '0', '1'};

// Legt Fabric, Gruppenschlüssel und Gruppe an. Das übernimmt sonst der Controller bei der Inbetriebnahme.
static CHIP_ERROR einrichten(bool empfaenger, chip::EndpointId endpoint, chip::FabricIndex &fabric)
{
    chip::FabricTable &fabrics = chip::Server::GetInstance().GetFabricTable();
    if (fabrics.FabricCount() > 0) {
        fabric = fabrics.begin()->GetFabricIndex();
        return CHIP_NO_ERROR;
    }

    if (empfaenger) {
        ReturnErrorOnFailure(fabrics.AddNewFabricForTest(ByteSpan(ZERT_WURZEL), ByteSpan(), ByteSpan(ZERT_FUNKMODUL),
                                                         ByteSpan(SCHLUESSEL_FUNKMODUL), &fabric));
    } else {
        ReturnErrorOnFailure(fabrics.AddNewFabricForTest(ByteSpan(ZERT_WURZEL), ByteSpan(ZERT_ZWISCHEN),
                                                         ByteSpan(ZERT_SCHALTER), ByteSpan(SCHLUESSEL_SCHALTER), &fabric));
    }

    uint8_t fabric_kennung[sizeof(chip::CompressedFabricId)];
    chip::MutableByteSpan kennung(fabric_kennung);
    ReturnErrorOnFailure(fabrics.FindFabricWithIndex(fabric)->GetCompressedFabricIdBytes(kennung));

    GroupDataProvider *gruppen = chip::Credentials::GetGroupDataProvider();
    GroupDataProvider::KeySet satz(SCHLUESSELSATZ, GroupDataProvider::SecurityPolicy::kTrustFirst, 1);
    satz.epoch_keys[0].start_time = 1;
    memcpy(satz.epoch_keys[0].key, GRUPPENSCHLUESSEL, sizeof(GRUPPENSCHLUESSEL));
    ReturnErrorOnFailure(gruppen->SetKeySet(fabric, kennung, satz));
    ReturnErrorOnFailure(gruppen->SetGroupKeyAt(fabric, 0, GroupDataProvider::GroupKey(MATTER_GRUPPE, SCHLUESSELSATZ)));
    ReturnErrorOnFailure(gruppen->SetGroupInfo(fabric, GroupDataProvider::GroupInfo(MATTER_GRUPPE, "Klicker")));
    if (!empfaenger) {
        return CHIP_NO_ERROR;
    }

    ReturnErrorOnFailure(gruppen->AddEndpoint(fabric, MATTER_GRUPPE, endpoint));
    // Zugriffsregel: Wer den Gruppenschlüssel hat, darf die Befehle der Gruppe ausführen.
    chip::Access::AccessControl &zugriff = chip::Access::GetAccessControl();
    chip::Access::AccessControl::Entry regel;
    ReturnErrorOnFailure(zugriff.PrepareEntry(regel));
    ReturnErrorOnFailure(regel.SetFabricIndex(fabric));
    ReturnErrorOnFailure(regel.SetPrivilege(chip::Access::Privilege::kOperate));
    ReturnErrorOnFailure(regel.SetAuthMode(chip::Access::AuthMode::kGroup));
    ReturnErrorOnFailure(regel.AddSubject(nullptr, chip::NodeIdFromGroupId(MATTER_GRUPPE)));
    return zugriff.CreateEntry(nullptr, fabric, nullptr, regel);
}

chip::FabricIndex matter_gruppe_starten(bool empfaenger, chip::EndpointId endpoint)
{
    xiao_antenne_einschalten();
    nvs_flash_init();

    esp_openthread_platform_config_t ot_config = {
        .radio_config = {.radio_mode = RADIO_MODE_NATIVE},
        .host_config = {.host_connection_mode = HOST_CONNECTION_MODE_NONE},
        .port_config = {.storage_partition_name = "nvs", .netif_queue_size = 10, .task_queue_size = 10},
    };
    set_openthread_platform_config(&ot_config);
    ESP_ERROR_CHECK(esp_matter::start(nullptr));

    chip::FabricIndex fabric = chip::kUndefinedFabricIndex;
    {
        esp_matter::lock::ScopedChipStackLock sperre(portMAX_DELAY);
        CHIP_ERROR fehler = einrichten(empfaenger, endpoint, fabric);
        if (fehler != CHIP_NO_ERROR) {
            ESP_LOGE(TAG, "Einrichten fehlgeschlagen: %" CHIP_ERROR_FORMAT, fehler.Format());
            abort();
        }
    }

    esp_openthread_lock_acquire(portMAX_DELAY);
    otThreadSetRouterEligible(esp_openthread_get_instance(), empfaenger);
    // NULL: Netzdaten aus CONFIG_OPENTHREAD_NETWORK_*, bei jedem Start neu gesetzt
    ESP_ERROR_CHECK(esp_openthread_auto_start(NULL));
    esp_openthread_lock_release();
    return fabric;
}
