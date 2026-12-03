idf_component_register(SRCS "thread_netz.c"
                       INCLUDE_DIRS "."
                       REQUIRES openthread
                       PRIV_REQUIRES esp_event nvs_flash vfs xiao_antenne)
