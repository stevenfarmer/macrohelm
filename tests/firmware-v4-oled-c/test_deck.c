#include <assert.h>
#include "keymap.c"
#include "expected_frames.h"
static void req(uint8_t b[32],uint8_t op){memset(b,0,32);b[0]=0xD7;memcpy(b+1,"CDK",3);b[4]=1;b[5]=op;b[24]=9;b[25]=8;b[26]=7;b[27]=6;if(op<=4)b[31]=0x5A;}
static void check_reply(uint8_t b[32],uint8_t status){assert(b[0]==0xD7&&b[6]==status&&b[7]==DECK_SIDE&&b[24]==9&&b[25]==8&&b[26]==7&&b[27]==6&&b[31]==0);}
static void call_set(uint8_t b[32],uint8_t l,uint8_t r,uint8_t c,uint16_t code,const char *name){req(b,3);b[6]=l;b[7]=r;b[8]=c;b[9]=code&255;b[10]=code>>8;b[11]=strlen(name);memcpy(b+12,name,b[11]);raw_hid_receive_kb(b,32);}
static void call_map(uint8_t b[32],uint8_t l,uint8_t r,uint8_t c,uint16_t old,uint16_t value){
 req(b,5);b[6]=l;b[7]=r;b[8]=c;b[9]=old&255;b[10]=old>>8;b[11]=value&255;b[12]=value>>8;b[13]=0xA0|DECK_SIDE;raw_hid_receive_kb(b,32);
}
static void call_rotation(uint8_t b[32],uint8_t expected,uint8_t requested){
 req(b,6);b[6]=expected;b[7]=requested;b[13]=0xA0|DECK_SIDE;raw_hid_receive_kb(b,32);
}
static bool frame_text(uint8_t x,uint8_t y,const char *s){
 for(;*s;s++,x+=6)for(uint8_t dx=0;dx<6;dx++)if(oled_raw[(y/8)*128+x+dx]!=font[(uint8_t)*s*6+dx])return false;
 return true;
}
static bool frame_rail(uint8_t p){
 uint8_t expected[512]={0};mh_rail(expected,p);
 for(uint8_t row=0;row<4;row++)for(uint8_t x=0;x<9;x++)if(expected[row*128+x]!=oled_raw[row*128+x])return false;
 return true;
}
static bool mark_state(uint8_t row){return oled_raw[128*row+112]==0xFF;}
static mh_matrix_pos screen_key(uint8_t p,uint8_t a){mh_matrix_pos pos;assert(mh_view_to_matrix(DECK_SIDE,DECK_TOP_CLOCKWISE,DECK_TOP_THUMB_REVERSE,p,a,&pos));return pos;}
static void test_mapping(void){
 for(int side=0;side<2;side++)for(int cw=0;cw<2;cw++)for(int tr=0;tr<2;tr++){
  uint32_t seen=0;
  for(uint8_t p=0;p<7;p++)for(uint8_t a=0;a<3;a++){
   mh_matrix_pos m;mh_view_pos v;assert(mh_view_to_matrix(side,cw,tr,p,a,&m));
   assert(m.row<4&&m.col<6&&!(m.row==3&&m.col<3));assert(!(seen&(1u<<(m.row*6+m.col))));seen|=1u<<(m.row*6+m.col);
   assert(mh_matrix_to_view(side,cw,tr,m.row,m.col,&v)&&v.page==p&&v.action==a);
   if(p<6){uint8_t native_x=side?5-m.col:m.col;assert(p==(cw?native_x:5-native_x));assert(a==(cw?2-m.row:m.row));}
   else {uint8_t native_thumb=side?5-m.col:m.col-3;assert(a==(tr?2-native_thumb:native_thumb));}
  }
  assert(seen==0xE3FFFFu);
  mh_view_pos v;mh_matrix_pos m;assert(!mh_matrix_to_view(side,cw,tr,3,2,&v));assert(!mh_view_to_matrix(side,cw,tr,7,0,&m));assert(!mh_view_to_matrix(side,cw,tr,0,3,&m));
 }
}
static void pixel_goldens(void){
 uint8_t out[512];
 const char labels1[3][13]={"START RECORD","MUTE MIC","SWITCH SCENE"};
 const char labels3[3][13]={"VOLUME DOWN","SCREENSHOT","PLAY SOUND"};
 const char thumb[3][13]={"OLED PREV","LAYER TOGGLE","OLED NEXT"};
 mh_oled_render_c(out,0,0,false,true,false,0,labels1);assert(!memcmp(out,gold_c1,sizeof out));
 mh_oled_render_c(out,2,1,true,true,false,0,labels3);assert(!memcmp(out,gold_c3,sizeof out));
 mh_oled_render_c(out,6,1,true,true,false,0,thumb);assert(!memcmp(out,gold_ct,sizeof out));
 // Every page/layer/pause/ready/press combination with max-length labels; canaries and rail protection.
 const char full[3][13]={"ABCDEFGHIJKL","MNOPQRSTUVWX","123456789012"};
 struct {uint8_t before;uint8_t frame[512];uint8_t after;} safe={.before=0xA5,.after=0x5A};
 for(uint8_t p=0;p<7;p++)for(uint8_t l=0;l<4;l++)for(uint8_t pause=0;pause<2;pause++)for(uint8_t ready=0;ready<2;ready++){
  mh_oled_render_c(out,p,l,pause,ready,false,0,full);
  for(uint8_t a=0;a<3;a++){
   mh_oled_render_c(safe.frame,p,l,pause,ready,true,a,full);assert(safe.before==0xA5&&safe.after==0x5A);
   for(uint16_t i=0;i<512;i++){uint8_t y=i/128,x=i%128;
    assert(safe.frame[i]==((y==a+1&&x>=12&&x<127)?(uint8_t)(out[i]^0xFFu):out[i]));
   }
  }
 }
 // Explicit photographed physical order: T/G/B or N/H/Y; both thumb pages raw c5,c4,c3.
 for(uint8_t a=0;a<3;a++){
  mh_matrix_pos left,right,tl,tr;
  assert(mh_view_to_matrix(false,false,true,0,a,&left)&&left.row==a&&left.col==5);
  assert(mh_view_to_matrix(true,true,false,0,a,&right)&&right.row==2-a&&right.col==5);
  assert(mh_view_to_matrix(false,false,true,6,a,&tl)&&tl.row==3&&tl.col==5-a);
  assert(mh_view_to_matrix(true,true,false,6,a,&tr)&&tr.row==3&&tr.col==5-a);
 }
}
int main(void){
 pixel_goldens();
 test_mapping();
 uint8_t b[32];char label[13];keyrecord_t key={.event={.pressed=true,.key={.row=0,.col=0}}};
 // First boot: invalid data and VIA marker; initialize label header, map reset request.
 via_init_kb();assert(storage_ready&&interval_valid()&&!via_valid&&read_interval()==2200);
 via_valid=true;matrix[0]=1;for(now=0;now<200;now+=10)matrix_scan_user();assert(!armed&&!pre_process_record_user(KC_A,&key));
 matrix[0]=0;matrix_scan_user();now+=99;matrix_scan_user();assert(!armed);now++;matrix_scan_user();assert(armed&&pre_process_record_user(KC_A,&key));
 req(b,1);raw_hid_receive_kb(b,32);check_reply(b,0);assert(b[8]==4&&b[9]==21&&b[10]==12&&b[11]==1&&b[14]==(CDK_CAP_GUARDED_KEYMAP|CDK_CAP_OLED_ROTATION));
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
 layer_state=2;dynamic_map[1][0][col]=KC_TRNS;current_label(0,col,label);assert(!strcmp(label,"MUTE MIC"));mh_matrix_pos first=screen_key(0,0);dynamic_map[0][first.row][first.col]=KC_F13;dynamic_map[1][first.row][first.col]=KC_TRNS;
 assert(write_label(0,first.row,first.col,KC_F13,(const uint8_t*)"MUTE MIC",8));
 oled_task_user();assert(frame_rail(0)&&frame_text(80,0,"AUTO  L1")&&frame_text(20,8,"MUTE MIC"));
 // Rotation and seventh page on same OLED.
 for(int i=0;i<6;i++){now+=3000;oled_task_user();}assert(frame_rail(6)&&frame_text(12,0,"THUMBS"));assert(actual_thumb(0)==(DECK_SIDE?5:3));now+=3000;oled_task_user();
#ifdef MACROHELM_INFO_PAGE
 assert(page==7&&frame_text(0,0,"MACROHELM"));
 assert(frame_text(0,8,MACROHELM_SITE_LINE1));
 assert(frame_text(0,16,MACROHELM_SITE_LINE2));
 assert(frame_text(0,24,MACROHELM_SITE_LINE3));
 keyrecord_t info_prev={.event={.pressed=true,.key={.row=3,.col=actual_thumb(0)}}};
 keyrecord_t info_next={.event={.pressed=true,.key={.row=3,.col=actual_thumb(2)}}};
 assert(!pre_process_record_user(OLED_PREV,&info_prev));assert(!pre_process_record_user(OLED_NEXT,&info_next)&&display_paused);
 info_prev.event.pressed=false;info_next.event.pressed=false;
 assert(!pre_process_record_user(OLED_PREV,&info_prev));assert(!pre_process_record_user(OLED_NEXT,&info_next)&&page==7);
 now+=6000;layer_state=4;oled_task_user();assert(page==7&&frame_text(80,0,"PAUSE "));
 layer_state=2;oled_task_user();assert(page==7&&display_paused);
 info_next.event.pressed=true;assert(!pre_process_record_user(OLED_NEXT,&info_next));info_next.event.pressed=false;assert(!pre_process_record_user(OLED_NEXT,&info_next)&&page==0);
 info_prev.event.pressed=true;assert(!pre_process_record_user(OLED_PREV,&info_prev));info_prev.event.pressed=false;assert(!pre_process_record_user(OLED_PREV,&info_prev)&&page==7);
 info_prev.event.pressed=true;info_next.event.pressed=true;
 assert(!pre_process_record_user(OLED_PREV,&info_prev));assert(!pre_process_record_user(OLED_NEXT,&info_next)&&!display_paused);
 info_prev.event.pressed=false;info_next.event.pressed=false;
 assert(!pre_process_record_user(OLED_PREV,&info_prev));assert(!pre_process_record_user(OLED_NEXT,&info_next)&&page==7);
 now+=3000;oled_task_user();
#endif
 assert(frame_rail(0)&&frame_text(80,0,"AUTO  L1"));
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
 now+=6000;oled_task_user();assert(page==0&&frame_text(80,0,"PAUSE "));
 next.event.pressed=true;assert(!pre_process_record_user(OLED_NEXT,&next));next.event.pressed=false;assert(!pre_process_record_user(OLED_NEXT,&next)&&page==1&&display_paused);
 layer_state=4;oled_task_user();assert(page==1&&frame_rail(1)&&frame_text(80,0,"PAUSE L2"));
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
 key.event.pressed=true;mh_matrix_pos middle=screen_key(3,1);key.event.key.row=middle.row;key.event.key.col=middle.col;
 assert(pre_process_record_user(KC_A,&key)&&page==3);oled_task_user();
 assert(frame_rail(3)&&frame_text(80,0,"AUTO  L1")&&mark_state(2)&&!mark_state(0)&&!mark_state(1)&&!mark_state(3));
 now+=851;oled_task_user();assert(!mark_state(2)&&page==3&&frame_rail(3)&&frame_text(80,0,"AUTO  L1"));
 key.event.key.row=3;key.event.key.col=screen_key(6,2).col;
 assert(pre_process_record_user(KC_A,&key)&&page==DECK_THUMB_PAGE);oled_task_user();
 assert(frame_rail(6)&&frame_text(12,0,"THUMBS")&&mark_state(3)&&!mark_state(1)&&!mark_state(2));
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
 now=UINT32_MAX-100;key.event.key.row=first.row;key.event.key.col=first.col;
 assert(pre_process_record_user(KC_A,&key));oled_task_user();assert(mark_state(1));
 now=200;oled_task_user();assert(mark_state(1));
 now=800;oled_task_user();assert(!mark_state(1));
 // Normal reboot preserves committed label and interval; changed mapping prevents stale label.
 armed=false;release_wait=false;via_init_kb();assert(storage_ready&&via_valid);read_label(0,0,col,KC_F13,label);assert(!strcmp(label,"MUTE MIC")&&read_interval()==3000);
 dynamic_map[0][0][col]=KC_A;current_label(0,col,label);assert(!strcmp(label,"A"));dynamic_map[0][0][col]=KC_F13;
 // A torn record fails integrity checking and falls back.
 nvm[slot_offset(0,0,col)+4]^=1;current_label(0,col,label);assert(!strcmp(label,"F13"));
 // Unlock challenge suppresses actual key events until release baseline done.
 vial_unlock_in_progress=1;armed=true;matrix_scan_user();assert(!armed&&!pre_process_record_user(KC_A,&key));vial_unlock_in_progress=0;matrix_scan_user();now+=100;matrix_scan_user();assert(armed);
 // Rotation flips only display controller orientation at boot; no keymap/label/interval mutation.
 mh_matrix_pos old_position=screen_key(0,0);
 uint8_t def=DEFAULT_ROTATION,flip=def^1u,mode;
 assert(read_rotation(&mode)&&mode==def&&oled_init_user(OLED_ROTATION_0)==(def?OLED_ROTATION_180:OLED_ROTATION_0));
 req(b,1);raw_hid_receive_kb(b,32);check_reply(b,0);assert(b[15]==def&&b[16]==def);
 unsigned r_writes=writes,r_map=map_writes,r_release=release_calls;
 vial_unlocked=0;call_rotation(b,def,flip);check_reply(b,3);assert(writes==r_writes);
 vial_unlocked=1;vial_unlock_in_progress=1;call_rotation(b,def,flip);check_reply(b,3);vial_unlock_in_progress=0;
 matrix[0]=1;call_rotation(b,def,flip);check_reply(b,3);matrix[0]=0;matrix_scan_user();now+=100;matrix_scan_user();
 req(b,6);b[6]=def;b[7]=flip;b[13]=0xA0|(DECK_SIDE^1);raw_hid_receive_kb(b,32);check_reply(b,4);
 req(b,6);b[6]=def;b[7]=flip;b[13]=0xA0|DECK_SIDE;b[31]=1;raw_hid_receive_kb(b,32);check_reply(b,4);
 call_rotation(b,def,2);check_reply(b,4);call_rotation(b,flip,def);check_reply(b,4);assert(writes==r_writes);
 call_rotation(b,def,def);check_reply(b,0);assert(writes==r_writes&&b[8]==def&&b[9]==def);
 fail_label_erase=true;call_rotation(b,def,flip);check_reply(b,4);fail_label_erase=false;assert(read_rotation(&mode)&&mode==def);
 // Save known-good labels and interval, then prove neither changes when flipping.
 uint8_t prefix[ROTATION_OFFSET];memcpy(prefix,nvm,sizeof prefix);
 call_rotation(b,def,flip);check_reply(b,0);assert(b[8]==flip&&b[9]==def&&writes==r_writes+1);
 assert(!memcmp(prefix,nvm,sizeof prefix)&&map_writes==r_map&&release_calls==r_release);
 req(b,1);raw_hid_receive_kb(b,32);check_reply(b,0);assert(b[15]==flip&&b[16]==def);
 via_init_kb();assert(storage_ready&&via_valid&&read_rotation(&mode)&&mode==flip);
 assert(oled_init_user(OLED_ROTATION_0)==(flip?OLED_ROTATION_180:OLED_ROTATION_0));
 mh_matrix_pos flipped_position=screen_key(0,0);assert(old_position.row==flipped_position.row&&old_position.col==flipped_position.col);
 req(b,1);raw_hid_receive_kb(b,32);check_reply(b,0);assert(b[15]==flip&&b[16]==flip);
 // Corrupt single rotation record fails closed; boot repairs only the record to side default.
 nvm[ROTATION_OFFSET+4]^=1;req(b,1);raw_hid_receive_kb(b,32);check_reply(b,4);
 call_rotation(b,def,flip);check_reply(b,4);
 via_init_kb();assert(via_valid&&storage_ready&&read_rotation(&mode)&&mode==def&&!memcmp(prefix,nvm,sizeof prefix));
 assert(oled_init_user(OLED_ROTATION_0)==(def?OLED_ROTATION_180:OLED_ROTATION_0));
 // Corrupt header forces safe initialization/new blank native map path.
 nvm[0]^=1;via_init_kb();assert(storage_ready&&!via_valid&&read_interval()==2200);
 puts(DECK_SIDE?"PASS actual right keymap C logic, mocked QMK HAL":"PASS actual left keymap C logic, mocked QMK HAL");return 0;
}

