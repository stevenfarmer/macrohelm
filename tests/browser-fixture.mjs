const assert={equal(a,b,m){if(a!==b)throw Error(m||"fixture mismatch")}};import {productNames,magic} from "/configurator/core.mjs";import {assignable} from "/configurator/keycodes.mjs";
export class FakeDevice extends EventTarget{
 constructor(side="left"){super();this.side=side;this.productName=productNames[side];this.vendorId=0xfeed;this.productId=0xc032;this.collections=[{usagePage:0xff60,usage:0x61}];this.opened=false;this.unlocked=false;this.pending=false;this.portableReady=true;this.guardedMapping=true;this.interval=1000;this.count=50;this.holding=false;this.writes=0;this.map=new Map();this.mutate=null;this.mapWrites=0;this.labelWrites=0;this.intervalWrites=0;this.commands=[];}
 async open(){this.opened=true} async close(){this.opened=false}
 key(l,r,c){return l+":"+r+":"+c}
 get(l,r,c){return this.map.get(this.key(l,r,c))??{keycode:4+l*21+r*6+c,label:""}}
 emit(b){const report=new Event("inputreport");Object.assign(report,{device:this,reportId:0,data:new DataView(b.buffer)});this.dispatchEvent(report);}
 async sendReport(id,b){assert.equal(id,0);assert.equal(b.length,32);this.commands.push([...b]);let out=new Uint8Array(32);const op=b[5],l=b[6],r=b[7],c=b[8],kc=b[9]+256*b[10];if(b[0]===0xfe){
  const action=b[1];
  if(action===5){out.fill(255);out.set([+this.unlocked,+this.pending,0,0,0,1]);}
  if(action===6){this.pending=true;this.count=50;out.set([0xfe,6]);}
  if(action===7){if(this.holding&&this.pending){if(--this.count===0){this.unlocked=true;this.pending=false}}else this.count=50;out.set([+this.unlocked,+this.pending,this.count]);}
  if(action===8){this.unlocked=false;out.set([0xfe,8]);}
 }else if(b[0]===4){
  const value=this.get(b[1],b[2],b[3]);out.set([4,b[1],b[2],b[3],value.keycode>>8,value.keycode&255]);
 }else{
  assert.equal(b[0],magic[0],"No unguarded native writes allowed");out.set([...magic,op,0,this.side==="left"?0:1]);out.set(b.slice(24,28),24);
  if(op===1)out.set([4,21,12,+this.portableReady,this.interval&255,this.interval>>8,+this.guardedMapping],8);
  if(op===2||op===3||op===5){let item=this.get(l,r,c);if(op===3){
   if(this.holding||!this.unlocked||this.pending)out[6]=3;
   else if(kc!==item.keycode)out[6]=4;
   else {this.writes++;this.labelWrites++;item={keycode:kc,label:String.fromCharCode(...b.slice(12,12+b[11]))};this.map.set(this.key(l,r,c),item);}
  }
  if(op===5){
   const next=b[11]+256*b[12];
   if(!this.guardedMapping)out[6]=1;
   else if(this.holding||!this.unlocked||this.pending||!this.portableReady)out[6]=3;
   else if(b[13]!==(this.side==="left"?0xA0:0xA1)||kc!==item.keycode||!assignable(next))out[6]=4;
   else if(next!==kc){this.writes++;this.mapWrites++;item={keycode:next,label:""};this.map.set(this.key(l,r,c),item);}
  }
  out.set([item.keycode&255,item.keycode>>8,item.label.length,...[...item.label].map(x=>x.charCodeAt(0))],8);}
  if(op===4){if(this.holding||!this.unlocked||this.pending)out[6]=3;else{this.writes++;this.intervalWrites++;this.interval=b[6]+256*b[7];}out.set([this.interval&255,this.interval>>8],8);}
 }
 if(this.mutate){out=this.mutate(out,b);if(!out)return;}queueMicrotask(()=>this.emit(out));
 }
}

// Test-only in-memory USB endpoint. Never shipped as part of the served site.
class VisualDevice extends FakeDevice {
 constructor(side,supported){super(side);this.supported=supported;this.orientation=side==="left"?1:0;this.activeOrientation=this.orientation;this.writes=0;this.orientationWrites=0;this.interval=2200;this.mutate=(out,b)=>{if(b[0]===0xd7&&b[5]===1&&this.supported){out[14]|=2;out[15]=this.orientation;out[16]=this.activeOrientation;}return out;};
 const names=["COPY","PASTE","UNDO","SNIP","SELECT ALL","FIND","MUTE","VOL UP","VOL DOWN","SAVE","OPEN","NEW TAB","F13","F14","F15","PLAY","NEXT TRACK","PREV TRACK"];const codes=[0x0106,0x0119,0x011d,0x1016,0x0104,0x0109,0xa8,0xa9,0xaa,0x0116,0x0112,0x0117,104,105,106,0xae,0xab,0xac];
 for(let l=0;l<4;l++)for(let page=0;page<7;page++)for(let a=0;a<3;a++){const r=page===6?3:side==="left"?a:2-a,c=page===6?5-a:5-page;const i=page*3+a;const code=page===6?[0x7e00,0x5261,0x7e01][a]:codes[i];this.map.set(this.key(l,r,c),{keycode:code,label:page===6?["OLED PREV","LAYER TOGGLE","OLED NEXT"][a]:l===0?names[i]:l===1?["RECORD","STOP REC","MARK"][a]:names[i]})}}
 async sendReport(id,b){if(b[0]===0xfe&&b[1]===6)this.holding=this.autoHold!==false;if(b[0]===0xd7&&b[5]===6){const r=new Uint8Array(32);r.set([...magic,6,0,this.side==="left"?0:1]);r.set(b.slice(24,28),24);if(!this.unlocked||this.holding||this.pending)r[6]=3;else if(!this.supported||b[6]!==this.orientation||b[7]>1||b[13]!==(this.side==="left"?0xa0:0xa1))r[6]=4;else{this.orientation=b[7];this.orientationWrites++;this.writes++;}r[8]=this.orientation;r[9]=this.activeOrientation;queueMicrotask(()=>this.emit(r));return}
 await super.sendReport(id,b);if(b[0]===0xfe&&b[1]===7&&this.unlocked&&!this.pending)this.holding=false;}
}
const left=new VisualDevice("left",true),right=new VisualDevice("right",false),hid=new EventTarget();let choice="left";
hid.requestDevice=async()=>[choice==="left"?left:right];
Object.defineProperty(navigator,"hid",{value:hid,configurable:false});
const nativeSetTimeout=globalThis.setTimeout;globalThis.setTimeout=(f,n,...a)=>nativeSetTimeout(f,n===135&&!globalThis.fixture?.pausePolling?2:n,...a);
globalThis.fixture={left,right,choose:s=>choice=s,makeNative(side){const uid=side==="left"?0x3762258293d65b0en:0x71ea747aa47a35e7n;return JSON.stringify({version:1,uid:"UID",layout:Array.from({length:4},()=>Array.from({length:4},(_,r)=>Array.from({length:6},(_,c)=>r<3||c>=3?"KC_NO":-1))),encoder_layout:[[],[],[],[]],layout_options:0,macro:[[]],vial_protocol:6,via_protocol:9,tap_dance:[],combo:[],key_override:[],alt_repeat_key:[],settings:{}}).replace('"UID"',uid.toString())}};
