// Native QMK codes derived from the pinned Vial-QMK quantum/keycodes.h.
// This narrow whitelist must agree with the guarded firmware command.
// Keep advanced macros, tap dances, combos, boot and other system actions in stock Vial.
const inRange=(n,a,b)=>n>=a&&n<=b;
export const isBasic=n=>Number.isInteger(n)&&(inRange(n,4,0x65)||inRange(n,0x67,0x73));
export function assignable(n){
 if(!Number.isInteger(n)||n<0||n>65535)return false;
 return n===0||n===1||isBasic(n)||inRange(n,0xe0,0xe7)||inRange(n,0xa8,0xae)||
  (inRange(n,0x100,0x1fff)&&((n>>8)&15)!==0&&isBasic(n&255))||
  inRange(n,0x5200,0x5203)||inRange(n,0x5220,0x5223)||inRange(n,0x5260,0x5263)||n===0x7e00||n===0x7e01;
}
const ordinary=new Map([[0,"No action"],[1,"Transparent"]]);
const put=(n,name)=>ordinary.set(n,name);
for(let i=0;i<26;i++)put(4+i,String.fromCharCode(65+i));
for(let i=0;i<10;i++)put(0x1e+i,String((i+1)%10));
["Enter","Escape","Backspace","Tab","Space","Minus","Equals","Left bracket","Right bracket","Backslash","Non-US hash","Semicolon","Quote","Grave","Comma","Period","Slash","Caps Lock"].forEach((v,i)=>put(0x28+i,v));
for(let i=0;i<12;i++)put(0x3a+i,"F"+(i+1));
["Print Screen","Scroll Lock","Pause","Insert","Home","Page Up","Delete","End","Page Down","Right arrow","Left arrow","Down arrow","Up arrow","Num Lock","Keypad /","Keypad *","Keypad -","Keypad +","Keypad Enter","Keypad 1","Keypad 2","Keypad 3","Keypad 4","Keypad 5","Keypad 6","Keypad 7","Keypad 8","Keypad 9","Keypad 0","Keypad .","Non-US backslash","Application menu"].forEach((v,i)=>put(0x46+i,v));
put(0x67,"Keypad =");for(let i=0;i<12;i++)put(0x68+i,"F"+(i+13));
["Mute","Volume up","Volume down","Next track","Previous track","Stop media","Play / pause"].forEach((v,i)=>put(0xa8+i,v));
["Left Ctrl","Left Shift","Left Alt","Left GUI","Right Ctrl","Right Shift","Right Alt","Right GUI"].forEach((v,i)=>put(0xe0+i,v));
for(let i=0;i<4;i++){put(0x5200+i,"Go to layer "+i);put(0x5220+i,"Hold layer "+i);put(0x5260+i,"Toggle layer "+i);}
put(0x7e00,"OLED previous");put(0x7e01,"OLED next");
export const choices=[...ordinary].map(([code,name])=>({code,name}));
const hex=n=>"0x"+n.toString(16).toUpperCase().padStart(4,"0");
export function describeCode(n){
 if(ordinary.has(n))return ordinary.get(n);
 if(assignable(n)&&inRange(n,0x100,0x1fff)){
  const flags=n>>8;const modifiers=["Ctrl","Shift","Alt","GUI"].filter((_,i)=>flags&(1<<i));
  return ((flags&16)?"Right ":"")+modifiers.join("+")+"+"+ordinary.get(n&255);
 }
 return "Vial / unsupported ("+hex(n)+")";
}
export function decodeChoice(code){
 if(ordinary.has(code))return {base:code,modifiers:0,right:false};
 if(assignable(code)&&inRange(code,0x100,0x1fff))return {base:code&255,modifiers:(code>>8)&15,right:!!(code&0x1000)};
 return null;
}
export function encodeChoice(base,mods,right=false){
 if(!Number.isInteger(base)||!Number.isInteger(mods)||mods<0||mods>15||!ordinary.has(base))throw Error("Choose a supported key");
 if(!mods)return base;
 if(!isBasic(base))throw Error("Modifier chords require an ordinary keyboard key");
 const code=((mods|(right?16:0))<<8)|base;if(!assignable(code))throw Error("Unsupported keycode");return code;
}
