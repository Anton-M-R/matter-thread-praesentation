#include "xiao_antenne.h"

#include "driver/gpio.h"

#define RF_SCHALTER_AN GPIO_NUM_3  /* low: Antennenschalter bekommt Strom */
#define ANTENNE_WAHL   GPIO_NUM_14 /* low: Keramikantenne, high: externe Antenne */

void xiao_antenne_einschalten(void)
{
    gpio_config_t cfg = {
        .pin_bit_mask = (1ULL << RF_SCHALTER_AN) | (1ULL << ANTENNE_WAHL),
        .mode = GPIO_MODE_OUTPUT,
    };
    gpio_config(&cfg);
    gpio_set_level(RF_SCHALTER_AN, 0);
    gpio_set_level(ANTENNE_WAHL, 0);
}
