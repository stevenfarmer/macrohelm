#pragma once
// Override Vial's compile-time static serial only in this keymap.
#undef SERIAL_NUMBER
#define SERIAL_NUMBER "vial:f64c2b3c-R"
#undef SERIAL_NUMBER_USE_HARDWARE_ID
#define SERIAL_NUMBER_USE_HARDWARE_ID FALSE
#define VIAL_KEYBOARD_UID { 0xE7, 0x35, 0x7A, 0xA4, 0x7A, 0x74, 0xEA, 0x71 }
#define VIAL_UNLOCK_COMBO_ROWS {0,0}
#define VIAL_UNLOCK_COMBO_COLS {0,1}
#undef DYNAMIC_KEYMAP_LAYER_COUNT
#define DYNAMIC_KEYMAP_LAYER_COUNT 4

#define DECK_SIDE 1
#define EECONFIG_USER_DATA_SIZE 1696
#define EECONFIG_USER_DATA_VERSION 0x43444B02u
#define OLED_DISPLAY_128X32
#define OLED_TIMEOUT 300000


// Steven-confirmed photographed orientation: OLED at top; alpha legend order T/G/B or N/H/Y.
#define DECK_TOP_CLOCKWISE 1
#define DECK_TOP_THUMB_REVERSE 0
