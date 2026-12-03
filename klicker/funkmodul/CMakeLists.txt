cmake_minimum_required(VERSION 3.22)

set(SDKCONFIG_DEFAULTS ${CMAKE_CURRENT_LIST_DIR}/../sdkconfig.defaults)
set(EXTRA_COMPONENT_DIRS ../thread_netz ../xiao_antenne)
include($ENV{IDF_PATH}/tools/cmake/project.cmake)
idf_build_set_property(MINIMAL_BUILD ON)
project(funkmodul)
