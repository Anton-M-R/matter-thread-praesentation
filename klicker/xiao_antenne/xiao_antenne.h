#pragma once

#ifdef __cplusplus
extern "C" {
#endif

/* Schaltet beim XIAO ESP32-C6 den Antennenschalter ein und wählt die Keramikantenne auf dem Board.
 * Ohne diesen Aufruf ist der Schalter stromlos, und die Funkleistung ist stark gedämpft. */
void xiao_antenne_einschalten(void);

#ifdef __cplusplus
}
#endif
