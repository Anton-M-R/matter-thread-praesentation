cmake_minimum_required(VERSION 3.22)

# Erst die Thread-Netzdaten der Thread-Version, danach die Einstellungen für Matter
set(SDKCONFIG_DEFAULTS "${CMAKE_CURRENT_LIST_DIR}/../../sdkconfig.defaults;${CMAKE_CURRENT_LIST_DIR}/../sdkconfig.defaults")
include($ENV{IDF_PATH}/tools/cmake/project.cmake)
project(schalter)

# Wie in den esp-matter-Beispielen
idf_build_set_property(CXX_COMPILE_OPTIONS "-std=gnu++17;-Os;-DCHIP_HAVE_CONFIG_H" APPEND)
idf_build_set_property(C_COMPILE_OPTIONS "-Os" APPEND)
idf_build_set_property(COMPILE_OPTIONS "-Wno-format-nonliteral;-Wno-format-security" APPEND)

# Ohne Netz sucht die Fernbedienung alle 3 bis 7 Sekunden neu. OpenThread wartet sonst bis zu 20 Minuten.
idf_build_set_property(COMPILE_DEFINITIONS "OPENTHREAD_CONFIG_MLE_ATTACH_BACKOFF_MAXIMUM_INTERVAL=5000" APPEND)
