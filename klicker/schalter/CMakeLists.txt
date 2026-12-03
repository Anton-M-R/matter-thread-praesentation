cmake_minimum_required(VERSION 3.22)

set(SDKCONFIG_DEFAULTS ${CMAKE_CURRENT_LIST_DIR}/../sdkconfig.defaults)
set(EXTRA_COMPONENT_DIRS ../thread_netz ../xiao_antenne)
include($ENV{IDF_PATH}/tools/cmake/project.cmake)
idf_build_set_property(MINIMAL_BUILD ON)
project(schalter)

# Ohne Netz sucht die Fernbedienung alle 3 bis 7 Sekunden neu. OpenThread wartet sonst bis zu 20 Minuten.
idf_build_set_property(COMPILE_DEFINITIONS "OPENTHREAD_CONFIG_MLE_ATTACH_BACKOFF_MAXIMUM_INTERVAL=5000" APPEND)
