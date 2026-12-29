// SPDX-License-Identifier: GPL-2.0-or-later
#include QMK_KEYBOARD_H
#include "via.h"
#include "vial.h"
#include "dynamic_keymap.h"
#include "eeconfig.h"
#include "action_layer.h"
#include "firmware_core.h"
#include "oled_c.h"
#if !defined(DECK_TOP_CLOCKWISE) || !defined(DECK_TOP_THUMB_REVERSE)
#error "Confirm physical top-OLED mapping before building"
#endif
_Static_assert((DECK_TOP_CLOCKWISE==0||DECK_TOP_CLOCKWISE==1)&&(DECK_TOP_THUMB_REVERSE==0||DECK_TOP_THUMB_REVERSE==1),"top-OLED direction flags must be 0 or 1");
#include <stdio.h>
#include <string.h>

#define DECK_MAGIC 0xD7
#define DECK_VERSION 1
#define LABEL_MAX 12
// The eighth information page is opt-in only, after a verified live project URL.
// No unverified address is compiled into the default candidate.
#if defined(MACROHELM_INFO_PAGE)
#    if !defined(MACROHELM_SITE_LINE1) || !defined(MACROHELM_SITE_LINE2) || !defined(MACROHELM_SITE_LINE3)
#        error "Supply all three verified URL line strings for the optional info page"
#    endif
_Static_assert(sizeof(MACROHELM_SITE_LINE1) <= 22, "URL line 1 exceeds 21 characters");
_Static_assert(sizeof(MACROHELM_SITE_LINE2) <= 22, "URL line 2 exceeds 21 characters");
_Static_assert(sizeof(MACROHELM_SITE_LINE3) <= 22, "URL line 3 exceeds 21 characters");
#define DECK_PAGE_COUNT 8
#else
#define DECK_PAGE_COUNT 7
#endif
#define DECK_THUMB_PAGE 6
#define CDK_CAP_GUARDED_KEYMAP 0x01
#define CDK_CAP_OLED_ROTATION 0x02
#ifdef VIAL_INSECURE
#error "MacroHelm guarded configuration requires physical Vial unlock"
#endif
#define MAP_QUIET_MS 100

#define LAYERS 4
#define SLOTS 21
#define HEADER_BYTES 8
#define RECORD_BYTES 20
#define RECORD_MAGIC 0xA7
#define ROTATION_OFFSET (HEADER_BYTES+LAYERS*SLOTS*RECORD_BYTES)
#define ROTATION_MAGIC 0xD13F
#define DEFAULT_ROTATION (DECK_SIDE?0u:1u)
#define INTERVAL_MAGIC 0xD109
#define DEFAULT_MS 2200
#define MIN_MS 800
#define MAX_MS 10000
#define NO_KEYS KC_NO,KC_NO,KC_NO,KC_NO,KC_NO,KC_NO,KC_NO,KC_NO,KC_NO,KC_NO,KC_NO,KC_NO,KC_NO,KC_NO,KC_NO,KC_NO,KC_NO,KC_NO,KC_NO,KC_NO,KC_NO
 #define DECK_LAYOUT(...) LAYOUT(__VA_ARGS__)
const uint16_t PROGMEM keymaps[][MATRIX_ROWS][MATRIX_COLS] = {
 [0]=DECK_LAYOUT(NO_KEYS), [1]=DECK_LAYOUT(NO_KEYS), [2]=DECK_LAYOUT(NO_KEYS), [3]=DECK_LAYOUT(NO_KEYS)
};
typedef struct __attribute__((packed)) {uint16_t code;uint8_t magic,len;char label[LABEL_MAX];uint32_t crc;} label_rec;
typedef struct __attribute__((packed)) {uint16_t magic,ms;uint32_t crc;} interval_rec;
typedef struct __attribute__((packed)) {uint16_t magic;uint8_t mode,side;uint32_t crc;} rotation_rec;
_Static_assert(sizeof(label_rec)==RECORD_BYTES,"label record size");
_Static_assert(sizeof(interval_rec)==HEADER_BYTES,"interval record size");
_Static_assert(sizeof(rotation_rec)==8,"rotation record size");
_Static_assert(EECONFIG_USER_DATA_SIZE>=ROTATION_OFFSET+sizeof(rotation_rec),"NVM bounds");
static bool armed=false, storage_ready=false, release_wait=false;
static uint32_t released_at=0, page_at=0, pressed_at=0,map_quiet_at=0;
static bool map_quiet_wait=false;
static uint8_t page=0, previous_layer=255;
static uint16_t interval_ms=DEFAULT_MS;
static uint8_t active_rotation=DEFAULT_ROTATION;
static bool show_pressed=false,display_paused=false,nav_chord=false;
enum custom_keycodes { OLED_PREV=QK_KB_0, OLED_NEXT=QK_KB_1 };
static uint32_t nav_prev=0,nav_next=0;
static uint8_t pressed_row;

static bool slot_ok(uint8_t r,uint8_t c){return c<6 && (r<3 || (r==3 && c>=3));}
static uint16_t slot_offset(uint8_t l,uint8_t r,uint8_t c){
 uint8_t idx=r<3?r*6+c:18+c-3;
 return HEADER_BYTES+(l*SLOTS+idx)*RECORD_BYTES;
}
static inline uint8_t actual_col(uint8_t physical){return DECK_SIDE?5-physical:physical;}
static inline uint8_t actual_thumb(uint8_t physical){return DECK_SIDE?5-physical:3+physical;}
static void read_label(uint8_t l,uint8_t r,uint8_t c,uint16_t code,char *out){
 out[0]=0;
 if(l>=LAYERS||!slot_ok(r,c)||!eeconfig_is_user_datablock_valid())return;
 label_rec rec={0};
 if(eeconfig_read_user_datablock(&rec,slot_offset(l,r,c),sizeof rec)!=sizeof rec)return;
 if(rec.magic!=RECORD_MAGIC||rec.code!=code||rec.len>LABEL_MAX||rec.crc!=cdk_crc32((uint8_t*)&rec,16))return;
 for(uint8_t i=0;i<rec.len;i++){if(rec.label[i]<32||rec.label[i]>126)return;}
 memcpy(out,rec.label,rec.len); out[rec.len]=0;
}
static bool write_label(uint8_t l,uint8_t r,uint8_t c,uint16_t code,const uint8_t *s,uint8_t len){
 if(l>=LAYERS||!slot_ok(r,c)||len>LABEL_MAX)return false;
 if(dynamic_keymap_get_keycode(l,r,c)!=code)return false;
 for(uint8_t i=0;i<len;i++)if(s[i]<32||s[i]>126)return false;
 label_rec rec={.code=code,.magic=RECORD_MAGIC,.len=len};
 memcpy(rec.label,s,len);rec.crc=cdk_crc32((uint8_t*)&rec,16);
 if(!eeconfig_is_user_datablock_valid())eeconfig_init_user_datablock();
 if(eeconfig_update_user_datablock(&rec,slot_offset(l,r,c),sizeof rec)!=sizeof rec)return false;
 label_rec check={0};return eeconfig_read_user_datablock(&check,slot_offset(l,r,c),sizeof check)==sizeof check && !memcmp(&rec,&check,sizeof rec);
}

// Guarded CDK mapping is a deliberately smaller surface than stock Vial.
static bool basic_keycode(uint16_t code) {
 return (code>=0x0004 && code<=0x0065)||(code>=0x0067 && code<=0x0073);
}
static bool guarded_keycode_ok(uint16_t code) {
 if(code<=1 || basic_keycode(code) || (code>=0x00E0&&code<=0x00E7) ||
    (code>=0x00A8&&code<=0x00AE) || code==OLED_PREV || code==OLED_NEXT) return true;
 if((code>=0x5200&&code<=0x5203)||(code>=0x5220&&code<=0x5223)||(code>=0x5260&&code<=0x5263))return true;
 return code>=0x0100 && code<=0x1FFF && ((code>>8)&0x0F) && basic_keycode(code&0xFF);
}
// Delete and verify the old label before changing the keycode. If native write fails,
// the label may already be clear; never report transactional or automatic rollback.
static bool guarded_map_write(uint8_t l,uint8_t r,uint8_t c,uint16_t expected,uint16_t value) {
 if(!storage_ready||!via_eeprom_is_valid()||!eeconfig_is_user_datablock_valid())return false;
 if(!guarded_keycode_ok(value)||dynamic_keymap_get_keycode(l,r,c)!=expected)return false;
 if(expected==value)return true;
 label_rec erased={0}, check={0};
 if(eeconfig_update_user_datablock(&erased,slot_offset(l,r,c),sizeof erased)!=sizeof erased)return false;
 if(eeconfig_read_user_datablock(&check,slot_offset(l,r,c),sizeof check)!=sizeof check||memcmp(&erased,&check,sizeof check))return false;
 dynamic_keymap_set_keycode(l,r,c,value);
 return dynamic_keymap_get_keycode(l,r,c)==value;
}

static bool read_rotation(uint8_t *mode) {
 rotation_rec rec={0};
 *mode=DEFAULT_ROTATION;
 if(!eeconfig_is_user_datablock_valid()||eeconfig_read_user_datablock(&rec,ROTATION_OFFSET,sizeof rec)!=sizeof rec||
    rec.magic!=ROTATION_MAGIC||rec.side!=DECK_SIDE||rec.mode>1||rec.crc!=cdk_crc32((uint8_t*)&rec,4))return false;
 *mode=rec.mode;return true;
}
static bool persist_rotation(uint8_t mode) {
 if(mode>1||!eeconfig_is_user_datablock_valid())return false;
 rotation_rec rec={.magic=ROTATION_MAGIC,.mode=mode,.side=DECK_SIDE};rec.crc=cdk_crc32((uint8_t*)&rec,4);
 uint8_t actual;
 return eeconfig_update_user_datablock(&rec,ROTATION_OFFSET,sizeof rec)==sizeof rec&&read_rotation(&actual)&&actual==mode;
}
static bool op6_route_valid(const uint8_t *data) {
 if(data[13]!=(uint8_t)(0xA0u|DECK_SIDE)||data[6]>1||data[7]>1)return false;
 for(uint8_t i=8;i<24;i++)if(i!=13&&data[i])return false;
 for(uint8_t i=28;i<32;i++)if(data[i])return false;
 return true;
}
static uint16_t read_interval(void){
 interval_rec rec={0};
 if(eeconfig_read_user_datablock(&rec,0,sizeof rec)==sizeof rec&&rec.magic==INTERVAL_MAGIC&&rec.ms>=MIN_MS&&rec.ms<=MAX_MS&&rec.crc==cdk_crc32((uint8_t*)&rec,4))return rec.ms;
 return DEFAULT_MS;
}
static bool write_interval(uint16_t v){
 if(v<MIN_MS||v>MAX_MS)return false;
 interval_rec rec={.magic=INTERVAL_MAGIC,.ms=v}; rec.crc=cdk_crc32((uint8_t*)&rec,4);
 if(!eeconfig_is_user_datablock_valid())eeconfig_init_user_datablock();
 if(eeconfig_update_user_datablock(&rec,0,sizeof rec)!=sizeof rec||read_interval()!=v)return false;
 interval_ms=v;return true;
}
static void fallback(uint16_t code, char *out){
 if(code==OLED_PREV){strcpy(out,"OLED PREV");return;} if(code==OLED_NEXT){strcpy(out,"OLED NEXT");return;}
 if(code>=0x4000&&code<=0x4FFF){snprintf(out,LABEL_MAX+1,"LT L%u",(unsigned)((code>>8)&15));return;}
 if(code>=0x5000&&code<=0x51FF){snprintf(out,LABEL_MAX+1,"LM L%u",(unsigned)((code>>5)&15));return;}
 if(code>=0x5200&&code<=0x521F){snprintf(out,LABEL_MAX+1,"TO(%u)",(unsigned)(code-0x5200));return;}
 if(code>=0x5240&&code<=0x525F){snprintf(out,LABEL_MAX+1,"DF(%u)",(unsigned)(code-0x5240));return;}
 if(code>=0x5280&&code<=0x529F){snprintf(out,LABEL_MAX+1,"OSL(%u)",(unsigned)(code-0x5280));return;}
 if(code>=0x52C0&&code<=0x52DF){snprintf(out,LABEL_MAX+1,"TT(%u)",(unsigned)(code-0x52C0));return;}
 if(code>=0x52E0&&code<=0x52FF){snprintf(out,LABEL_MAX+1,"PDF(%u)",(unsigned)(code-0x52E0));return;}
 if(code==0x7C7B){strcpy(out,"LAYER LOCK");return;}
 if(code>=0x5220&&code<=0x523F){snprintf(out,LABEL_MAX+1,"MO(%u)",(unsigned)(code-0x5220));return;}
 if(code>=0x5260&&code<=0x527F){snprintf(out,LABEL_MAX+1,"TG(%u)",(unsigned)(code-0x5260));return;}
 if(code==KC_NO){strcpy(out,"-");return;} if(code==KC_TRNS){strcpy(out,"TRANS");return;}
 if(code>=KC_A&&code<=KC_Z){out[0]='A'+code-KC_A;out[1]=0;return;}
 if(code>=KC_1&&code<=KC_9){out[0]='1'+code-KC_1;out[1]=0;return;}
 if(code==KC_0){strcpy(out,"0");return;}
 if(code>=KC_F1&&code<=KC_F12){snprintf(out,LABEL_MAX+1,"F%u",(unsigned)(code-KC_F1+1));return;}
 if(code>=KC_F13&&code<=KC_F24){snprintf(out,LABEL_MAX+1,"F%u",(unsigned)(code-KC_F13+13));return;}
 if(code==KC_MUTE){strcpy(out,"MUTE");return;} if(code==KC_VOLU){strcpy(out,"VOL UP");return;} if(code==KC_VOLD){strcpy(out,"VOL DOWN");return;}
 if(code==KC_MPLY){strcpy(out,"PLAY/PAUSE");return;}
 if(code==KC_ENT){strcpy(out,"ENTER");return;} if(code==KC_ESC){strcpy(out,"ESC");return;} if(code==KC_SPC){strcpy(out,"SPACE");return;}
 snprintf(out,LABEL_MAX+1,"0x%04X",(unsigned)code);
}
static void current_label(uint8_t r,uint8_t c,char *out){
 keypos_t key={.row=r,.col=c};uint8_t l=layer_switch_get_layer(key);
 if(l>=LAYERS){l=0;}
 uint16_t code=dynamic_keymap_get_keycode(l,r,c);
 read_label(l,r,c,code,out);if(!out[0])fallback(code,out);
}
static bool interval_valid(void){
 interval_rec rec={0};
 return eeconfig_is_user_datablock_valid()&&eeconfig_read_user_datablock(&rec,0,sizeof rec)==sizeof rec&&rec.magic==INTERVAL_MAGIC&&rec.ms>=MIN_MS&&rec.ms<=MAX_MS&&rec.crc==cdk_crc32((uint8_t*)&rec,4);
}
void via_init_kb(void){
 // New firmware/storage schema or interrupted initialization: reset ONLY this controller's
 // map via native VIA initialization and zero the user label block; blank default keymap.
 if(!interval_valid()||!via_eeprom_is_valid()){
   eeconfig_init_user_datablock();
   via_eeprom_set_valid(false);
   storage_ready=write_interval(DEFAULT_MS)&&interval_valid();
 }else storage_ready=true;
 interval_ms=read_interval();
 uint8_t mode;if(storage_ready&&!read_rotation(&mode))persist_rotation(DEFAULT_ROTATION); // Only repair this record.
}
bool bootmagic_should_reset(void){return false;}
// Normal keyboard behavior: invisible startup/suspend guard, no manual arming.
// Process physical input only after the new storage is validated and all keys are released
// for 100ms. Vial's own unlock still reads the unmodified hardware matrix.
static bool all_released(void){return !matrix_get_row(0)&&!matrix_get_row(1)&&!matrix_get_row(2)&&!matrix_get_row(3);}
static bool mapping_quiet(void){
 if(vial_unlock_in_progress||!all_released()){map_quiet_wait=false;return false;}
 return map_quiet_wait&&timer_elapsed32(map_quiet_at)>=MAP_QUIET_MS;
}
static bool op5_route_valid(const uint8_t *data){
 if(data[13]!=(uint8_t)(0xA0u|DECK_SIDE))return false;
 for(uint8_t i=14;i<24;i++)if(data[i])return false;
 for(uint8_t i=28;i<32;i++)if(data[i])return false;
 return true;
}
static void nav_reset(void){nav_prev=nav_next=0;nav_chord=false;}
void matrix_scan_user(void){
 if(vial_unlock_in_progress||!all_released())map_quiet_wait=false;
 else if(!map_quiet_wait){map_quiet_wait=true;map_quiet_at=timer_read32();}
 if(vial_unlock_in_progress){nav_reset();if(armed){clear_keyboard();armed=false;}release_wait=false;return;}
 if(armed)return;
 if(!storage_ready||!via_eeprom_is_valid()||!all_released()){release_wait=false;return;}
 if(!release_wait){release_wait=true;released_at=timer_read32();}
 if(timer_elapsed32(released_at)>=100){clear_keyboard();armed=true;release_wait=false;page_at=timer_read32();}
}
// Navigation actions are local to the OLED, never emitted as keyboard input.
// A single press steps on release; an overlap toggles pause once without either step.
// Retain physical identity even if a layer changes between press and release.
static bool handle_navigation(uint16_t code,keyrecord_t *record){
 uint8_t r=record->event.key.row,c=record->event.key.col;
 if(!slot_ok(r,c))return false;
 uint32_t mask=UINT32_C(1)<<(r*6+c);
 if(record->event.pressed){
  if(code!=OLED_PREV&&code!=OLED_NEXT)return false;
  if(code==OLED_PREV)nav_prev|=mask;else nav_next|=mask;
  show_pressed=false;page_at=timer_read32();
  if(nav_prev&&nav_next&&!nav_chord){display_paused=!display_paused;nav_chord=true;}
  return true;
 }
 if(!((nav_prev|nav_next)&mask))return code==OLED_PREV||code==OLED_NEXT;
 bool prev=(nav_prev&mask)!=0;nav_prev&=~mask;nav_next&=~mask;
 if(!nav_prev&&!nav_next){
  if(!nav_chord)page=(page+(prev?DECK_PAGE_COUNT-1:1))%DECK_PAGE_COUNT;
  nav_chord=false;show_pressed=false;page_at=timer_read32();
 }
 return true;
}
bool pre_process_record_user(uint16_t code,keyrecord_t *record){
 if(record->event.pressed)map_quiet_wait=false;
 if(!armed||vial_unlock_in_progress)return false;
 if(handle_navigation(code,record))return false;
 if(record->event.pressed&&!display_paused&&!nav_prev&&!nav_next&&slot_ok(record->event.key.row,record->event.key.col)){
  uint8_t r=record->event.key.row,c=record->event.key.col;
  mh_view_pos view; if(!mh_matrix_to_view(DECK_SIDE,DECK_TOP_CLOCKWISE,DECK_TOP_THUMB_REVERSE,r,c,&view))return true;
  page=view.page;pressed_row=view.action;
  show_pressed=true;pressed_at=timer_read32();page_at=pressed_at;
 }
 return true;
}
void suspend_power_down_user(void){armed=false;release_wait=false;map_quiet_wait=false;show_pressed=false;nav_reset();clear_keyboard();vial_unlocked=0;vial_unlock_in_progress=0;}
// Unknown command ID is delegated by stock VIA raw_hid_receive_kb; VIA itself sends response.
// Request: D7 C D K 01 OP L R C CODE_LO CODE_HI LEN LABEL... (interval uses bytes 6-7), nonce bytes 24-27 echoed.
// Response: D7 C D K 01 OP STATUS SIDE ...; no extra outbound reports.
void raw_hid_receive_kb(uint8_t *data,uint8_t length){
 if(!length)return;
 if(length!=32||data[0]!=DECK_MAGIC||memcmp(data+1,"CDK",3)||data[4]!=DECK_VERSION){data[0]=id_unhandled;return;}
 uint8_t op=data[5],l=data[6],r=data[7],c=data[8],len=data[11];
 uint16_t code=(uint16_t)data[9]|((uint16_t)data[10]<<8);
 uint16_t ms=(uint16_t)data[6]|((uint16_t)data[7]<<8);
 uint16_t new_code=(uint16_t)data[11]|((uint16_t)data[12]<<8);
 bool route_ok=op==5?op5_route_valid(data):op==6?op6_route_valid(data):true;
 uint8_t value[LABEL_MAX];memcpy(value,data+12,LABEL_MAX);
 uint8_t nonce[4]; memcpy(nonce,data+24,4); memset(data+6,0,26);data[7]=DECK_SIDE;memcpy(data+24,nonce,4);
 if(op==1){data[8]=LAYERS;data[9]=SLOTS;data[10]=LABEL_MAX;data[11]=armed;data[12]=interval_ms&255;data[13]=interval_ms>>8;data[14]=CDK_CAP_GUARDED_KEYMAP|CDK_CAP_OLED_ROTATION;if(!read_rotation(&data[15]))data[6]=4;data[16]=active_rotation;return;}
 if(op==2||op==3||op==5){
  if(l>=LAYERS||!slot_ok(r,c)){data[6]=2;return;}
  if(op==3){if(!vial_unlocked||vial_unlock_in_progress||!all_released()){data[6]=3;return;}if(!write_label(l,r,c,code,value,len)){data[6]=4;return;}}
  if(op==5){if(!armed||!vial_unlocked||!mapping_quiet()){data[6]=3;return;}if(!route_ok||!guarded_map_write(l,r,c,code,new_code)){data[6]=4;return;}}
  char label[LABEL_MAX+1];uint16_t actual=dynamic_keymap_get_keycode(l,r,c);
  read_label(l,r,c,actual,label);data[8]=actual&255;data[9]=actual>>8;data[10]=strlen(label);memcpy(data+11,label,data[10]);return;
 }
 if(op==6){
  if(!armed||!vial_unlocked||!mapping_quiet()){data[6]=3;return;}
  uint8_t current;
  if(!route_ok||!storage_ready||!via_eeprom_is_valid()||!read_rotation(&current)||current!=l||
     (current!=r&&!persist_rotation(r))){data[6]=4;return;}
  data[8]=r;data[9]=active_rotation;return;
 }
 if(op==4){if(!vial_unlocked||vial_unlock_in_progress||!all_released()){data[6]=3;return;}if(!write_interval(ms)){data[6]=4;return;}data[8]=interval_ms&255;data[9]=interval_ms>>8;return;}
 data[6]=1;
}
oled_rotation_t oled_init_user(oled_rotation_t rotation){(void)rotation;read_rotation(&active_rotation);return active_rotation?OLED_ROTATION_180:OLED_ROTATION_0;}
static uint8_t oled_frame[MH_OLED_BYTES];
bool oled_task_user(void){
 uint8_t layer=get_highest_layer(layer_state|default_layer_state);
 if(layer!=previous_layer){previous_layer=layer;if(!display_paused&&!nav_prev&&!nav_next)page=0;page_at=timer_read32();show_pressed=false;}
 if(show_pressed&&timer_elapsed32(pressed_at)>850)show_pressed=false;
 if(!display_paused&&!nav_prev&&!nav_next&&!show_pressed&&timer_elapsed32(page_at)>=interval_ms){page=(page+1)%DECK_PAGE_COUNT;page_at=timer_read32();}
#if defined(MACROHELM_INFO_PAGE)
 if(page>DECK_THUMB_PAGE)mh_oled_render_info(oled_frame,layer,display_paused,armed,MACROHELM_SITE_LINE1,MACROHELM_SITE_LINE2,MACROHELM_SITE_LINE3);
 else
#endif
 {
  char labels[3][LABEL_MAX+1]={{0}};
  for(uint8_t i=0;i<3;i++){mh_matrix_pos pos;if(mh_view_to_matrix(DECK_SIDE,DECK_TOP_CLOCKWISE,DECK_TOP_THUMB_REVERSE,page,i,&pos))current_label(pos.row,pos.col,labels[i]);}
  mh_oled_render_c(oled_frame,page,layer,display_paused,armed,show_pressed,pressed_row,labels);
 }
 oled_set_cursor(0,0);
 oled_write_raw((const char*)oled_frame,sizeof oled_frame); // QMK dirties only changed bytes/blocks.
 return false;
}
