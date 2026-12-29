import assert from "node:assert/strict";import {productNames,magic} from "./core.mjs";import {assignable} from "./keycodes.mjs";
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
