// SPDX-License-Identifier: GPL-2.0-or-later
// ASCII subset of the pinned QMK Helidox 6x8 OLED font (tests/firmware-v4-oled-c/font/glcdfont.c).
// This browser illustration mirrors the firmware's 128x32 pixel coordinates; no hardware I/O.
const FONT=Uint8Array.from("00000000000000005f000000000700070000147f147f1400242a7f2a1200231308646200364956205000000807030000001c224100000041221c00002a1c7f1c2a0008083e0808000080703000000808080808000000606000002010080402003e5149453e0000427f4000007249494946002141494d33001814127f10002745454539003c4a49493100412111090700364949493600464949291e000000140000000040340000000008142241001414141414000041221408000201590906003e415d594e007c1211127c007f49494936003e41414122007f4141413e007f49494941007f09090901003e41415173007f0808087f0000417f4100002040413f01007f08142241007f40404040007f021c027f007f0408107f003e4141413e007f09090906003e4151215e007f091929460026494949320003017f0103003f4040403f001f2040201f003f4038403f006314081463000304780403006159494d4300007f41414100020408102000004141417f000402010204004040404040000003070800002054547840007f2844443800384444442800384444287f0038545454180000087e09020018a4a49c78007f080404780000447d4000002040403d00007f102844000000417f4000007c04780478007c0804047800384444443800fc182424180018242418fc007c080404080048545454240004043f4424003c4040207c001c2040201c003c4030403c004428102844004c9090907c004464544c4400000836410000000077000000004136080000020102040200".match(/../g),x=>parseInt(x,16));
export function oledFrame({page,layer,paused,ready=true,pressed=null},labels){
 if(!Number.isInteger(page)||page<0||page>6||!Number.isInteger(layer)||layer<0||layer>3||!Array.isArray(labels)||labels.length!==3||labels.some(v=>typeof v!=="string"||v.length>12||!/^[ -~]*$/.test(v)))throw Error("Invalid demo frame");
 const f=new Uint8Array(512);
 const pixel=(x,y)=>{if(x>=0&&x<128&&y>=0&&y<32)f[x+Math.floor(y/8)*128]|=1<<(y%8)};
 const glyph=(x,y,c)=>{let n=c.charCodeAt(0);if(n<32||n>126)n=63;for(let dx=0;dx<6;dx++){const v=FONT[(n-32)*6+dx];for(let dy=0;dy<8;dy++)if(v&(1<<dy))pixel(x+dx,y+dy)}};
 const text=(x,y,s)=>{for(const ch of s){if(x>122)break;glyph(x,y,ch);x+=6}};
 for(let y=0;y<32;y++)pixel(8,y);
 glyph(1,[0,4,8,12,17,21,25][page],page===6?"T":String(page+1));
 text(12,0,page===6?"THUMBS":"KEYS");text(80,0,(paused?"PAUSE ":ready?"AUTO  ":"WAIT  ")+"L"+layer);
 for(let i=0;i<3;i++){const y=(i+1)*8;for(let dx=0;dx<3;dx++)for(let dy=0;dy<3;dy++)pixel(13+dx,y+3+dy);text(20,y,labels[i]);glyph(120,y,(page===6?"TMB":"LMR")[i]);if(pressed===i)for(let x=12;x<127;x++)f[(i+1)*128+x]^=255}
 return f;
}
export function drawOLED(canvas,frame){const c=canvas.getContext("2d");if(!c)return;c.fillStyle="#071012";c.fillRect(0,0,128,32);c.fillStyle="#a7efff";for(let y=0;y<32;y++)for(let x=0;x<128;x++)if(frame[x+Math.floor(y/8)*128]&(1<<(y%8)))c.fillRect(x,y,1,1)}
