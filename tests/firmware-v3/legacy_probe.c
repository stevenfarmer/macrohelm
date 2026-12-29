#include <assert.h>
#include "keymap.c"
int main(void){
 uint8_t b[32]={0xD7,'C','D','K',1,1};
 via_init_kb();via_valid=true;matrix_scan_user();now+=100;matrix_scan_user();assert(armed);
 b[31]=0x5A;raw_hid_receive_kb(b,32);assert(b[6]==0&&b[7]==DECK_SIDE&&!(b[14]&1)&&b[31]==0);
 memset(b,0,32);b[0]=0xD7;memcpy(b+1,"CDK",3);b[4]=1;b[5]=2;b[31]=0x5A;raw_hid_receive_kb(b,32);assert(b[6]==0&&b[7]==DECK_SIDE&&b[8]==0&&b[9]==0&&b[10]==0&&b[31]==0);
 // A new host must refuse missing cap; even if it sends legacy-unsupported op5,
 // v2 replies unknown and leaves the existing mapping and label untouched.
 vial_unlocked=1;uint8_t col=actual_col(0);dynamic_map[0][0][col]=KC_F13;
 assert(write_label(0,0,col,KC_F13,(const uint8_t*)"OLD",3));
 unsigned lw=writes,mw=map_writes;
 memset(b,0,32);b[0]=0xD7;memcpy(b+1,"CDK",3);b[4]=1;b[5]=5;b[8]=col;b[9]=KC_F13;b[11]=KC_A;b[13]=0xA0|DECK_SIDE;
 raw_hid_receive_kb(b,32);assert(b[6]==1&&dynamic_map[0][0][col]==KC_F13&&writes==lw&&map_writes==mw);
 char label[13];read_label(0,0,col,KC_F13,label);assert(!strcmp(label,"OLD"));
 puts(DECK_SIDE?"PASS legacy right capability downgrade":"PASS legacy left capability downgrade");
}
