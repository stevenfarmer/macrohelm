#include <assert.h>
#include "keymap.c"
static void req(uint8_t b[32],uint8_t op){memset(b,0,32);b[0]=0xD7;memcpy(b+1,"CDK",3);b[4]=1;b[5]=op;b[24]=9;b[25]=8;b[26]=7;b[27]=6;if(op<=4)b[31]=0x5A;}
static void check_reply(uint8_t b[32],uint8_t status){assert(b[0]==0xD7&&b[6]==status&&b[7]==DECK_SIDE&&b[24]==9&&b[25]==8&&b[26]==7&&b[27]==6&&b[31]==0);}
static void call_set(uint8_t b[32],uint8_t l,uint8_t r,uint8_t c,uint16_t code,const char *name){req(b,3);b[6]=l;b[7]=r;b[8]=c;b[9]=code&255;b[10]=code>>8;b[11]=strlen(name);memcpy(b+12,name,b[11]);raw_hid_receive_kb(b,32);}
static void call_map(uint8_t b[32],uint8_t l,uint8_t r,uint8_t c,uint16_t old,uint16_t value){
 req(b,5);b[6]=l;b[7]=r;b[8]=c;b[9]=old&255;b[10]=old>>8;b[11]=value&255;b[12]=value>>8;b[13]=0xA0|DECK_SIDE;raw_hid_receive_kb(b,32);
}
int main(void){
 uint8_t b[32];char label[13];keyrecord_t key={.event={.pressed=true,.key={.row=0,.col=0}}};
 // First boot: invalid data and VIA marker; initialize label header, map reset request.
 via_init_kb();assert(storage_ready&&interval_valid()&&!via_valid&&read_interval()==2200);
 via_valid=true;matrix[0]=1;for(now=0;now<200;now+=10)matrix_scan_user();assert(!armed&&!pre_process_record_user(KC_A,&key));
 matrix[0]=0;matrix_scan_user();now+=99;matrix_scan_user();assert(!armed);now++;matrix_scan_user();assert(armed&&pre_process_record_user(KC_A,&key));
 req(b,1);raw_hid_receive_kb(b,32);check_reply(b,0);assert(b[8]==4&&b[9]==21&&b[10]==12&&b[11]==1&&b[14]==CDK_CAP_GUARDED_KEYMAP);
 uint8_t col=actual_col(0);dynamic_map[0][0][col]=KC_F13;
 unsigned old=writes;call_set(b,0,0,col,KC_F13,"MUTE MIC");check_reply(b,3);assert(writes==old);
 vial_unlocked=1;matrix[1]=1;call_set(b,0,0,col,KC_F13,"MUTE MIC");check_reply(b,3);assert(writes==old);matrix[1]=0;
 call_set(b,0,0,col,KC_F13,"MUTE MIC");check_reply(b,0);assert(b[10]==8&&!memcmp(b+11,"MUTE MIC",8));
 call_set(b,0,0,col,KC_A,"STALE");check_reply(b,4);read_label(0,0,col,KC_F13,label);assert(!strcmp(label,"MUTE MIC"));
 call_set(b,0,3,0,KC_F13,"BAD");check_reply(b,2);
 req(b,3);b[6]=0;b[7]=0;b[8]=col;b[9]=KC_F13;b[11]=13;raw_hid_receive_kb(b,32);check_reply(b,4);
 req(b,4);b[6]=0xB8;b[7]=0x0B;raw_hid_receive_kb(b,32);check_reply(b,0);assert(read_interval()==3000);
 req(b,4);b[6]=0;b[7]=0;raw_hid_receive_kb(b,32);check_reply(b,4);assert(read_interval()==3000);
 // Transparent layer with real underlying custom label and physical direction.
 layer_state=2;dynamic_map[1][0][col]=KC_TRNS;current_label(0,col,label);assert(!strcmp(label,"MUTE MIC"));oled_task_user();assert(!strncmp(display[0],"L1 COL 1/6",10)&&!strncmp(display[1],"MUTE MIC",8));
 // Rotation and seventh page on same OLED.
 for(int i=0;i<6;i++){now+=3000;oled_task_user();}assert(!strncmp(display[0],"L1 THUMBS",9));assert(actual_thumb(0)==(DECK_SIDE?5:3));now+=3000;oled_task_user();
#ifdef MACROHELM_INFO_PAGE
 assert(page==7&&!strncmp(display[0],"MACROHELM",9));
 assert(!strncmp(display[1],MACROHELM_SITE_LINE1,strlen(MACROHELM_SITE_LINE1)));
 assert(!strncmp(display[2],MACROHELM_SITE_LINE2,strlen(MACROHELM_SITE_LINE2)));
 assert(!strncmp(display[3],MACROHELM_SITE_LINE3,strlen(MACROHELM_SITE_LINE3)));
 keyrecord_t info_prev={.event={.pressed=true,.key={.row=3,.col=actual_thumb(0)}}};
 keyrecord_t info_next={.event={.pressed=true,.key={.row=3,.col=actual_thumb(2)}}};
 assert(!pre_process_record_user(OLED_PREV,&info_prev));assert(!pre_process_record_user(OLED_NEXT,&info_next)&&display_paused);
 info_prev.event.pressed=false;info_next.event.pressed=false;
 assert(!pre_process_record_user(OLED_PREV,&info_prev));assert(!pre_process_record_user(OLED_NEXT,&info_next)&&page==7);
 now+=6000;layer_state=4;oled_task_user();assert(page==7&&strstr(display[0],"PAUSED"));
 layer_state=2;oled_task_user();assert(page==7&&display_paused);
 info_next.event.pressed=true;assert(!pre_process_record_user(OLED_NEXT,&info_next));info_next.event.pressed=false;assert(!pre_process_record_user(OLED_NEXT,&info_next)&&page==0);
 info_prev.event.pressed=true;assert(!pre_process_record_user(OLED_PREV,&info_prev));info_prev.event.pressed=false;assert(!pre_process_record_user(OLED_PREV,&info_prev)&&page==7);
 info_prev.event.pressed=true;info_next.event.pressed=true;
 assert(!pre_process_record_user(OLED_PREV,&info_prev));assert(!pre_process_record_user(OLED_NEXT,&info_next)&&!display_paused);
 info_prev.event.pressed=false;info_next.event.pressed=false;
 assert(!pre_process_record_user(OLED_PREV,&info_prev));assert(!pre_process_record_user(OLED_NEXT,&info_next)&&page==7);
 now+=3000;oled_task_user();
#endif
 assert(!strncmp(display[0],"L1 COL 1/6",10));
 // OLED nav: wrap, hold without step, chord toggles once, manual stepping while paused.
 keyrecord_t prev={.event={.pressed=true,.key={.row=3,.col=actual_thumb(0)}}};
 keyrecord_t next={.event={.pressed=true,.key={.row=3,.col=actual_thumb(2)}}};
 assert(page==0&&!display_paused);
 assert(!pre_process_record_user(OLED_PREV,&prev)&&page==0);prev.event.pressed=false;
 assert(!pre_process_record_user(OLED_PREV,&prev)&&page==DECK_PAGE_COUNT-1);next.event.pressed=true;
 assert(!pre_process_record_user(OLED_NEXT,&next));next.event.pressed=false;
 assert(!pre_process_record_user(OLED_NEXT,&next)&&page==0);
 prev.event.pressed=true;next.event.pressed=true;assert(!pre_process_record_user(OLED_PREV,&prev));assert(!pre_process_record_user(OLED_NEXT,&next)&&display_paused&&page==0);
 prev.event.pressed=false;next.event.pressed=false;assert(!pre_process_record_user(OLED_PREV,&prev));assert(!pre_process_record_user(OLED_NEXT,&next)&&page==0);
 now+=6000;oled_task_user();assert(page==0&&strstr(display[0],"PAUSED"));
 next.event.pressed=true;assert(!pre_process_record_user(OLED_NEXT,&next));next.event.pressed=false;assert(!pre_process_record_user(OLED_NEXT,&next)&&page==1&&display_paused);
 layer_state=4;oled_task_user();assert(page==1&&!strncmp(display[0],"L2 COL 2/6",10));
 assert(pre_process_record_user(KC_A,&key)&&page==1);
 next.event.pressed=true;prev.event.pressed=true;assert(!pre_process_record_user(OLED_NEXT,&next));assert(!pre_process_record_user(OLED_PREV,&prev)&&!display_paused);
 next.event.pressed=false;prev.event.pressed=false;assert(!pre_process_record_user(OLED_NEXT,&next));assert(!pre_process_record_user(OLED_PREV,&prev)&&page==1);
 now+=3000;oled_task_user();assert(page==2);
 fallback(0x5221,label);assert(!strcmp(label,"MO(1)"));fallback(0x5262,label);assert(!strcmp(label,"TG(2)"));fallback(0x5203,label);assert(!strcmp(label,"TO(3)"));fallback(0x5242,label);assert(!strcmp(label,"DF(2)"));fallback(0x5281,label);assert(!strcmp(label,"OSL(1)"));fallback(0x52C1,label);assert(!strcmp(label,"TT(1)"));fallback(0x52E2,label);assert(!strcmp(label,"PDF(2)"));fallback(0x7C7B,label);assert(!strcmp(label,"LAYER LOCK"));fallback(0x4204,label);assert(!strcmp(label,"LT L2"));fallback(0x5060,label);assert(!strcmp(label,"LM L3"));fallback(OLED_NEXT,label);assert(!strcmp(label,"OLED NEXT"));
 // A layer remap while held cannot leak a release or get stuck.
 prev.event.pressed=true;assert(!pre_process_record_user(OLED_PREV,&prev));prev.event.pressed=false;assert(!pre_process_record_user(KC_A,&prev)&&!nav_prev&&!nav_next&&page==1);
 // Staggered chord re-press does not toggle twice or move a page until both release.
 uint8_t held_page=page;prev.event.pressed=true;next.event.pressed=true;
 assert(!pre_process_record_user(OLED_PREV,&prev));assert(!pre_process_record_user(OLED_NEXT,&next)&&display_paused);
 next.event.pressed=false;assert(!pre_process_record_user(OLED_NEXT,&next));next.event.pressed=true;assert(!pre_process_record_user(OLED_NEXT,&next)&&display_paused);
 prev.event.pressed=false;next.event.pressed=false;assert(!pre_process_record_user(OLED_PREV,&prev));assert(!pre_process_record_user(OLED_NEXT,&next)&&page==held_page&&display_paused);
 // Mid-chord suspend clears held bits, stale key-up ignored, paused page retained.
 prev.event.pressed=true;next.event.pressed=true;assert(!pre_process_record_user(OLED_PREV,&prev));assert(!pre_process_record_user(OLED_NEXT,&next)&&!display_paused);
 suspend_power_down_user();assert(!armed&&!nav_chord&&!nav_prev&&!nav_next&&!vial_unlocked&&!vial_unlock_in_progress);prev.event.pressed=false;next.event.pressed=false;
 assert(!pre_process_record_user(OLED_PREV,&prev));assert(!pre_process_record_user(OLED_NEXT,&next)&&page==held_page);
 matrix_scan_user();now+=100;matrix_scan_user();assert(armed);assert(!pre_process_record_user(OLED_PREV,&prev)&&page==held_page);
 // Mid-hold Vial unlock also clears pending movement then requires neutral baseline.
 prev.event.pressed=true;assert(!pre_process_record_user(OLED_PREV,&prev));vial_unlock_in_progress=1;matrix_scan_user();assert(!armed&&!nav_prev&&!nav_next&&!nav_chord);prev.event.pressed=false;assert(!pre_process_record_user(OLED_PREV,&prev));vial_unlock_in_progress=0;matrix_scan_user();now+=100;matrix_scan_user();assert(armed&&page==held_page);
 layer_state=2;vial_unlocked=1;
 // On a physical action, the column header and all labels remain, with the active row inverted.
 oled_task_user();
 key.event.pressed=true;key.event.key.row=1;key.event.key.col=actual_col(3);
 assert(pre_process_record_user(KC_A,&key)&&page==3);oled_task_user();
 assert(!strncmp(display[0],"L1 COL 4/6",10)&&inverted[2]&&!inverted[0]&&!inverted[1]&&!inverted[3]);
 now+=851;oled_task_user();assert(!inverted[2]&&page==3&&!strncmp(display[0],"L1 COL 4/6",10));
 key.event.key.row=3;key.event.key.col=actual_thumb(2);
 assert(pre_process_record_user(KC_A,&key)&&page==DECK_THUMB_PAGE);oled_task_user();
 assert(!strncmp(display[0],"L1 THUMBS",9)&&inverted[3]&&!inverted[1]&&!inverted[2]);
 // Guarded map compare-and-write checks every boundary and invalidates a prior label.
 unsigned mw=map_writes, lw=writes, rc=release_calls;
 // Recent physical key press requires a fresh 100ms debounced all-release baseline.
 call_map(b,0,0,col,KC_F13,KC_A);check_reply(b,3);assert(map_writes==mw&&writes==lw);
 matrix_scan_user();now+=99;call_map(b,0,0,col,KC_F13,KC_A);check_reply(b,3);now++;matrix_scan_user();
 vial_unlocked=0;call_map(b,0,0,col,KC_F13,KC_A);check_reply(b,3);assert(map_writes==mw&&writes==lw);
 vial_unlocked=1;matrix[1]=1;call_map(b,0,0,col,KC_F13,KC_A);check_reply(b,3);assert(map_writes==mw&&writes==lw);matrix[1]=0;matrix_scan_user();now+=100;matrix_scan_user();
 armed=false;call_map(b,0,0,col,KC_F13,KC_A);check_reply(b,3);assert(map_writes==mw&&writes==lw);armed=true;
 vial_unlock_in_progress=1;call_map(b,0,0,col,KC_F13,KC_A);check_reply(b,3);assert(map_writes==mw&&writes==lw);vial_unlock_in_progress=0;matrix_scan_user();now+=100;matrix_scan_user();
 call_map(b,4,0,col,KC_F13,KC_A);check_reply(b,2);
 call_map(b,0,3,0,KC_F13,KC_A);check_reply(b,2);
 call_map(b,0,0,col,KC_A,KC_F13);check_reply(b,4);assert(map_writes==mw&&writes==lw);
 call_map(b,0,0,col,KC_F13,0x7C00);check_reply(b,4);assert(map_writes==mw&&writes==lw);
 call_map(b,0,0,col,KC_F13,0x0066);check_reply(b,4);assert(map_writes==mw&&writes==lw);
 call_map(b,0,0,col,KC_F13,0x5224);check_reply(b,4);assert(map_writes==mw&&writes==lw);
 // Wrong or missing side tags and nonzero reserved bytes reject before any write.
 req(b,5);b[8]=col;b[9]=KC_F13;b[11]=KC_A;b[13]=0xA0|(1-DECK_SIDE);raw_hid_receive_kb(b,32);check_reply(b,4);
 req(b,5);b[8]=col;b[9]=KC_F13;b[11]=KC_A;raw_hid_receive_kb(b,32);check_reply(b,4);
 req(b,5);b[8]=col;b[9]=KC_F13;b[11]=KC_A;b[13]=0xA0|DECK_SIDE;b[15]=1;raw_hid_receive_kb(b,32);check_reply(b,4);
 req(b,5);b[8]=col;b[9]=KC_F13;b[11]=KC_A;b[13]=0xA0|DECK_SIDE;b[31]=1;raw_hid_receive_kb(b,32);check_reply(b,4);
 req(b,5);b[8]=col;b[9]=KC_F13;b[11]=KC_A;b[13]=0xA0|DECK_SIDE;raw_hid_receive_kb(b,31);assert(b[0]==id_unhandled);
 req(b,5);b[4]=2;b[8]=col;b[9]=KC_F13;b[11]=KC_A;b[13]=0xA0|DECK_SIDE;raw_hid_receive_kb(b,32);assert(b[0]==id_unhandled);
 req(b,5);b[0]=0;b[8]=col;b[9]=KC_F13;b[11]=KC_A;b[13]=0xA0|DECK_SIDE;raw_hid_receive_kb(b,32);assert(b[0]==id_unhandled);
 assert(map_writes==mw&&writes==lw&&release_calls==rc);
 read_label(0,0,col,KC_F13,label);assert(!strcmp(label,"MUTE MIC"));
 call_map(b,0,0,col,KC_F13,KC_F13);check_reply(b,0);assert(map_writes==mw&&writes==lw&&b[10]==8);
 fail_label_erase=true;call_map(b,0,0,col,KC_F13,KC_A);check_reply(b,4);assert(map_writes==mw&&writes==lw);fail_label_erase=false;
 corrupt_label_erase=true;call_map(b,0,0,col,KC_F13,KC_A);check_reply(b,4);assert(map_writes==mw&&writes==lw+1);corrupt_label_erase=false;
 call_set(b,0,0,col,KC_F13,"MUTE MIC");check_reply(b,0);lw=writes;
 fail_native_write=true;call_map(b,0,0,col,KC_F13,KC_A);check_reply(b,4);assert(map_writes==mw+1&&writes==lw+1&&dynamic_map[0][0][col]==KC_F13);fail_native_write=false;
 read_label(0,0,col,KC_F13,label);assert(!label[0]);call_set(b,0,0,col,KC_F13,"MUTE MIC");check_reply(b,0);
 call_map(b,0,0,col,KC_F13,KC_A);check_reply(b,0);assert(b[8]==KC_A&&!b[10]&&dynamic_map[0][0][col]==KC_A);
 call_map(b,0,0,col,KC_A,KC_F13);check_reply(b,0);assert(b[8]==KC_F13&&!b[10]);read_label(0,0,col,KC_F13,label);assert(!label[0]);
 call_set(b,0,0,col,KC_F13,"MUTE MIC");check_reply(b,0);assert(release_calls==rc);
 // Independent construction of the protocol whitelist, checked against every uint16_t value.
 static bool allowed[65536]={false};
 allowed[0]=allowed[1]=true;
 for(unsigned basic=4;basic<=0x73;basic++){
   if(basic==0x66)continue;
   allowed[basic]=true;
   for(unsigned mods=1;mods<=15;mods++){
    allowed[(mods<<8)|basic]=true;allowed[((0x10u|mods)<<8)|basic]=true;
   }
 }
 for(unsigned i=0xE0;i<=0xE7;i++)allowed[i]=true;
 for(unsigned i=0xA8;i<=0xAE;i++)allowed[i]=true;
 for(unsigned i=0;i<4;i++){allowed[0x5200+i]=true;allowed[0x5220+i]=true;allowed[0x5260+i]=true;}
 allowed[0x7E00]=allowed[0x7E01]=true;
 unsigned count=0;for(unsigned i=0;i<65536;i++){assert(guarded_keycode_ok((uint16_t)i)==allowed[i]);count+=allowed[i];}
 assert(count==3472);
 assert(guarded_keycode_ok(0x1104)&&guarded_keycode_ok(0x1F73)&&guarded_keycode_ok(0x00AE)&&guarded_keycode_ok(0x00E7));
 assert(!guarded_keycode_ok(0x1004)&&!guarded_keycode_ok(0x0166)&&!guarded_keycode_ok(0x00A5)&&!guarded_keycode_ok(0x4004));
 // Timer rollover must not expire the press mark early or get stuck.
 now=UINT32_MAX-100;key.event.key.row=0;key.event.key.col=actual_col(0);
 assert(pre_process_record_user(KC_A,&key));oled_task_user();assert(inverted[1]);
 now=200;oled_task_user();assert(inverted[1]);
 now=800;oled_task_user();assert(!inverted[1]);
 // Normal reboot preserves committed label and interval; changed mapping prevents stale label.
 armed=false;release_wait=false;via_init_kb();assert(storage_ready&&via_valid);read_label(0,0,col,KC_F13,label);assert(!strcmp(label,"MUTE MIC")&&read_interval()==3000);
 dynamic_map[0][0][col]=KC_A;current_label(0,col,label);assert(!strcmp(label,"A"));dynamic_map[0][0][col]=KC_F13;
 // A torn record fails integrity checking and falls back.
 nvm[slot_offset(0,0,col)+4]^=1;current_label(0,col,label);assert(!strcmp(label,"F13"));
 // Unlock challenge suppresses actual key events until release baseline done.
 vial_unlock_in_progress=1;armed=true;matrix_scan_user();assert(!armed&&!pre_process_record_user(KC_A,&key));vial_unlock_in_progress=0;matrix_scan_user();now+=100;matrix_scan_user();assert(armed);
 // Corrupt header forces safe initialization/new blank native map path.
 nvm[0]^=1;via_init_kb();assert(storage_ready&&!via_valid&&read_interval()==2200);
 puts(DECK_SIDE?"PASS actual right keymap C logic, mocked QMK HAL":"PASS actual left keymap C logic, mocked QMK HAL");return 0;
}

