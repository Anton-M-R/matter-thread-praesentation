#pragma once

#include <lib/core/DataModelTypes.h>

/* Gruppe, an die der Schalter sendet. Das Funkmodul ist ihr einziges Mitglied. */
inline constexpr chip::GroupId MATTER_GRUPPE = 1;

/* Startet Matter über Thread ohne Inbetriebnahme. Beim ersten Start legt das Gerät das Thread-Netz aus
 * klicker/sdkconfig.defaults, die Fabric aus zertifikate.h und die Gruppe an. Danach stehen sie im Flash.
 * empfaenger = true: Das Gerät baut das Netz auf und nimmt Befehle an die Gruppe auf endpoint an (Funkmodul).
 * empfaenger = false: Das Gerät wird nie Router und sendet nur an die Gruppe (Schalter).
 * Vorher muss der Matter-Knoten mit seinen Endpoints angelegt sein. Gibt den Index der Fabric zurück. */
chip::FabricIndex matter_gruppe_starten(bool empfaenger, chip::EndpointId endpoint);
