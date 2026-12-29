#pragma once
#include <stdbool.h>
#include <stdint.h>
#include <stddef.h>
#include <string.h>
#include <stdio.h>
#define MATRIX_ROWS 4
#define MATRIX_COLS 6
#define PROGMEM
#define LAYOUT(...) {{0}}
#define EECONFIG_USER_DATA_SIZE 1696
#define KC_NO 0
#define KC_TRNS 1
#define KC_A 4
#define KC_Z 29
#define KC_1 30
#define KC_9 38
#define KC_0 39
#define KC_ENT 40
#define KC_ESC 41
#define KC_SPC 44
#define KC_F1 58
#define KC_F12 69
#define KC_F13 104
#define KC_F24 115
#define KC_MUTE 0xA8
#define KC_VOLU 0xA9
#define KC_VOLD 0xAA
#define KC_MPLY 0xAB
#define id_unhandled 0xFF
typedef uint8_t matrix_row_t;
typedef uint8_t oled_rotation_t;
#define OLED_ROTATION_0 0
#define OLED_ROTATION_180 2
#define OLED_FONT_START 0
#define OLED_FONT_WIDTH 6
#define OLED_FONT_HEIGHT 8
#define OLED_FONT_H "glcdfont.c"
#define pgm_read_byte(p) (*(const uint8_t*)(p))
typedef struct {uint8_t row,col;} keypos_t;
typedef struct {struct {bool pressed;keypos_t key;} event;} keyrecord_t;
static uint8_t nvm[EECONFIG_USER_DATA_SIZE];
static bool nvm_valid=false,via_valid=false;
static uint16_t dynamic_map[4][4][6];
static int vial_unlocked=0,vial_unlock_in_progress=0;
static uint32_t layer_state=1,default_layer_state=1,now=0;
static matrix_row_t matrix[4];
static uint8_t current_line;
static char display[4][22];
static bool inverted[4];
static bool fail_native_write=false, fail_label_erase=false, corrupt_label_erase=false;
static unsigned map_writes=0;
static unsigned writes=0,release_calls=0;
static bool eeconfig_is_user_datablock_valid(void){return nvm_valid;}
static void eeconfig_init_user_datablock(void){memset(nvm,0,sizeof nvm);nvm_valid=true;}
static uint32_t eeconfig_read_user_datablock(void *out,uint32_t off,uint32_t n){if(off+n>sizeof nvm)return 0;memcpy(out,nvm+off,n);return n;}
static uint32_t eeconfig_update_user_datablock(const void *in,uint32_t off,uint32_t n){if(off+n>sizeof nvm||fail_label_erase)return 0;memcpy(nvm+off,in,n);if(corrupt_label_erase)nvm[off]^=1;writes++;return n;}
static bool via_eeprom_is_valid(void){return via_valid;}
static void via_eeprom_set_valid(bool v){via_valid=v;}
static uint16_t dynamic_keymap_get_keycode(uint8_t l,uint8_t r,uint8_t c){return l<4&&r<4&&c<6?dynamic_map[l][r][c]:0;}
static void dynamic_keymap_set_keycode(uint8_t l,uint8_t r,uint8_t c,uint16_t code){map_writes++;if(!fail_native_write)dynamic_map[l][r][c]=code;}
static uint8_t layer_switch_get_layer(keypos_t key){for(int i=3;i>=0;i--)if(((layer_state|default_layer_state)>>i&1)&&dynamic_map[i][key.row][key.col]!=KC_TRNS)return i;return 0;}
static uint8_t get_highest_layer(uint32_t s){for(int i=3;i>=0;i--)if(s>>i&1)return i;return 0;}
static uint32_t timer_read32(void){return now;}
static uint32_t timer_elapsed32(uint32_t then){return now-then;}
static matrix_row_t matrix_get_row(uint8_t r){return matrix[r];}
static void clear_keyboard(void){release_calls++;}
static void layer_clear(void){layer_state=0;}
static uint8_t oled_max_chars(void){return 21;}
static void oled_set_cursor(uint8_t c,uint8_t row){(void)c;current_line=row;}
static void oled_write(const char *s,bool invert){inverted[current_line]=invert;strncpy(display[current_line],s,21);display[current_line][21]=0;}


#define QK_KB_0 0x7E00
#define QK_KB_1 0x7E01

static uint8_t oled_raw[512];
static void oled_write_raw(const char *data,uint16_t size){if(size==sizeof oled_raw)memcpy(oled_raw,data,size);}
