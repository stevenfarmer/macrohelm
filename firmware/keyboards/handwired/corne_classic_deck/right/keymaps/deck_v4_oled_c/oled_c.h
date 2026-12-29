// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include <stdbool.h>
#include <stdint.h>
#include <string.h>
#include OLED_FONT_H

enum { MH_OLED_WIDTH=128,MH_OLED_HEIGHT=32,MH_OLED_BYTES=512,MH_THUMBS=6 };
_Static_assert(OLED_FONT_START==0&&OLED_FONT_WIDTH==6&&OLED_FONT_HEIGHT==8,"OLED C requires pinned 6x8 font");
typedef struct {uint8_t row,col;} mh_matrix_pos;
typedef struct {uint8_t page,action;} mh_view_pos;
// A normal physical matrix has six columns across from left to right, three rows top to bottom.
// Corne right raw column numbers are mirrored, independent of how a physical board is placed.
static bool mh_view_to_matrix(bool right,bool clockwise,bool thumb_reverse,uint8_t page,uint8_t action,mh_matrix_pos *out){
 if(page>MH_THUMBS||action>=3)return false;
 if(page==MH_THUMBS){uint8_t thumb=thumb_reverse?2-action:action;out->row=3;out->col=right?5-thumb:3+thumb;}
 else {uint8_t col=clockwise?page:5-page;out->col=right?5-col:col;out->row=clockwise?2-action:action;}
 return true;
}
static bool mh_matrix_to_view(bool right,bool clockwise,bool thumb_reverse,uint8_t row,uint8_t col,mh_view_pos *out){
 if(row>3||col>=6||(row==3&&col<3))return false;
 if(row==3){uint8_t thumb=right?5-col:col-3;out->page=MH_THUMBS;out->action=thumb_reverse?2-thumb:thumb;}
 else{uint8_t physical_col=right?5-col:col;out->page=clockwise?physical_col:5-physical_col;out->action=clockwise?2-row:row;}
 return true;
}
static void mh_pixel(uint8_t frame[MH_OLED_BYTES],uint8_t x,uint8_t y){
 if(x<MH_OLED_WIDTH&&y<MH_OLED_HEIGHT)frame[x+(y/8)*MH_OLED_WIDTH]|=(uint8_t)(1u<<(y%8));
}
static void mh_glyph(uint8_t frame[MH_OLED_BYTES],uint8_t x,uint8_t y,char ch){
 uint8_t c=(uint8_t)ch;if(c<32||c>126)c='?';
 for(uint8_t dx=0;dx<6;dx++){uint8_t v=pgm_read_byte(&font[c*6+dx]);
  for(uint8_t dy=0;dy<8;dy++)if(v&(1u<<dy))mh_pixel(frame,x+dx,y+dy);
 }
}
static void mh_text(uint8_t frame[MH_OLED_BYTES],uint8_t x,uint8_t y,const char *s){
 for(;*s&&x<=122;s++,x+=6)mh_glyph(frame,x,y,*s);
}
static void mh_rail(uint8_t frame[MH_OLED_BYTES],uint8_t page){
 static const uint8_t ys[7]={0,4,8,12,17,21,25};
 if(page>MH_THUMBS)return;
 for(uint8_t y=0;y<32;y++)mh_pixel(frame,8,y);
 mh_glyph(frame,1,ys[page],page==MH_THUMBS?'T':(char)('1'+page));
}
static void mh_status(uint8_t frame[MH_OLED_BYTES],uint8_t layer,bool paused,bool ready){
 char status[9]="AUTO  L0";status[7]=(char)('0'+layer);
 if(paused)memcpy(status,"PAUSE ",6);else if(!ready)memcpy(status,"WAIT  ",6);
 mh_text(frame,80,0,status);
}
// Labels remain actual printable 12-character device strings, no wrap or truncation within limit.
static void mh_oled_render_c(uint8_t frame[MH_OLED_BYTES],uint8_t page,uint8_t layer,bool paused,bool ready,bool pressed,uint8_t pressed_action,const char labels[3][13]){
 memset(frame,0,MH_OLED_BYTES);
 mh_rail(frame,page);mh_text(frame,12,0,page==MH_THUMBS?"THUMBS":"KEYS");mh_status(frame,layer,paused,ready);
 for(uint8_t i=0;i<3;i++){
  uint8_t y=8*(i+1);for(uint8_t dx=0;dx<3;dx++)for(uint8_t dy=0;dy<3;dy++)mh_pixel(frame,13+dx,y+3+dy);
  mh_text(frame,20,y,labels[i]);mh_glyph(frame,120,y,(page==MH_THUMBS?"TMB":"LMR")[i]);
  // Only the chosen action line is inverted: rail, header and other lines untouched.
  if(pressed&&i==pressed_action)for(uint8_t x=12;x<127;x++)frame[(i+1)*MH_OLED_WIDTH+x]^=0xFF;
 }
}
#if defined(MACROHELM_INFO_PAGE)
static void mh_oled_render_info(uint8_t frame[MH_OLED_BYTES],uint8_t layer,bool paused,bool ready,const char *a,const char *b,const char *c){
 memset(frame,0,MH_OLED_BYTES);mh_text(frame,0,0,"MACROHELM");mh_status(frame,layer,paused,ready);
 mh_text(frame,0,8,a);mh_text(frame,0,16,b);mh_text(frame,0,24,c);
}
#endif
