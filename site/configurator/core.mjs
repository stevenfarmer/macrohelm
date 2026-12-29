import {assignable} from "./keycodes.mjs";
import {schema,orientationSchema,hardware,positions,validateProfile,profileDiff,sameProfile,validLabel} from "./profile.mjs";
export const VID=0xfeed, PID=0xc032, PAGE=0xff60, USAGE=0x61;
export const magic=[0xd7,0x43,0x44,0x4b,1];
export const productNames={left:"Corne Classic Deck Left (dev)",right:"Corne Classic Deck Right (dev)"};
export const slots=side=>{
 const columns=side==="left"?[0,1,2,3,4,5]:[5,4,3,2,1,0];
 return [0,1,2].flatMap(r=>columns.map(c=>({r,c}))).concat(columns.filter(c=>c>=3).map(c=>({r:3,c})));
};
const need=(value,message)=>{if(!value)throw Error(message);};
const bytes=(...data)=>{const out=new Uint8Array(32); out.set(data); return out;};
const u16=(b,i)=>b[i]+256*b[i+1]; const put16=(b,i,n)=>{b[i]=n&255;b[i+1]=n>>8;};
const get32=(b,i)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(i,true);
const put32=(b,i,n)=>new DataView(b.buffer,b.byteOffset,b.byteLength).setUint32(i,n,true);
const sameRecord=(a,b)=>a&&b&&a.keycode===b.keycode&&a.label===b.label;
export const formatCode=n=>"0x"+n.toString(16).toUpperCase().padStart(4,"0");
export function matches(d,side){return d.vendorId===VID&&d.productId===PID&&d.productName===productNames[side]&&d.collections.some(c=>c.usagePage===PAGE&&c.usage===USAGE);}
export class HidTransport{
 constructor(device,timeout=1500){this.device=device;this.timeout=timeout;this.pending=null;this.closed=false;this.onReport=e=>{
  if(!this.pending)return this.abort(Error("Unexpected or stale report; reconnect"));
  if(e.device!==this.device||e.reportId!==0||e.data.byteLength!==32)return this.abort(Error("Unexpected HID report"));
  const data=new Uint8Array(e.data.buffer,e.data.byteOffset,e.data.byteLength).slice();
  if(!this.pending.match(data))return this.abort(Error("Mismatched response; reconnect"));
  const p=this.pending;this.pending=null;clearTimeout(p.timer);p.resolve(data);
 }; }
 async open(){await this.device.open(); this.device.addEventListener("inputreport",this.onReport);}
 async close(){this.abort(Error("Disconnected"));await this.device.close().catch(()=>{});}
 abort(error){this.closed=true;this.device.removeEventListener("inputreport",this.onReport);if(this.pending){const p=this.pending;this.pending=null;clearTimeout(p.timer);p.reject(error);}if(this.device.opened)void this.device.close().catch(()=>{});}
 exchange(packet,match){need(!this.closed&&!this.pending,"Connection is closed or busy; reconnect");
  return new Promise((resolve,reject)=>{
   this.pending={resolve,reject,match,timer:setTimeout(()=>this.abort(Error("HID response timeout; reconnect (write outcome may be unknown)")),this.timeout)};
   this.device.sendReport(0,packet).catch(e=>this.abort(e));
  });
 }
}
export class ProfileApplyError extends Error{
 constructor(cause,progress,attempted){super("Profile stopped. "+progress.maps.length+" map writes, "+progress.labels.length+" label writes, "+(progress.interval?"1":"0")+" timing writes independently verified. "+(progress.orientation!==undefined?"OLED orientation verified: "+progress.orientation+". ":"")+(attempted?"Last attempted "+attempted+" may have changed device state. ":"")+ "No automatic rollback or retry. Reconnect, read/export current state, inspect and preview again. "+cause.message);this.name="ProfileApplyError";this.progress=progress;this.attempted=attempted;this.cause=cause;}
}
export class DeckAPI{
 constructor(transport,side,{sleep=ms=>new Promise(r=>setTimeout(r,ms)),nonce=()=>crypto.getRandomValues(new Uint32Array(1))[0]}={}){
  need(["left","right"].includes(side),"Choose a side");this.transport=transport;this.side=side;this.sleep=sleep;this.seq=nonce();this.busy=false;this.unlockedHere=false;}
 async run(fn){need(!this.busy,"Another operation is running");this.busy=true;try{return await fn();}finally{this.busy=false;}}
 packet(op){const b=bytes(...magic,op);if(op!==5&&op!==6)b[31]=0x5a;this.seq=(this.seq+1)>>>0;put32(b,24,this.seq);return b;}
 async custom(b){const tx=get32(b,24);const data=await this.transport.exchange(b,r=>r[31]===0&&!r.every((v,i)=>v===b[i])&&magic.every((v,i)=>r[i]===v)&&r[5]===b[5]&&r[7]===(this.side==="left"?0:1)&&get32(r,24)===tx);
  need(data[6]===0,data[6]===3?"Device refused write: locked, keys held or not yet stable, or input unsafe. Release all keys, wait briefly, then reread and reconfirm.":"Device rejected request or storage write partially failed (status "+data[6]+"); reread map and label before deciding whether to retry");return data;}
 async capsInternal(){const b=await this.custom(this.packet(1));need(b[8]===4&&b[9]===21&&b[10]===12&&b[11]<=1,"Unsupported capability");const interval=u16(b,12);need(interval>=800&&interval<=10000,"Invalid interval");const result={side:this.side,layers:b[8],slots:b[9],portableReady:!!b[11],interval,guardedMapping:!!(b[14]&1)};if(b[14]&2){need(b[15]<=1&&b[16]<=1,"Malformed orientation capability");result.orientation=b[15];result.activeOrientation=b[16];}return result;}
 capabilities(){return this.run(()=>this.capsInternal());}
 pos(l,r,c){need(Number.isInteger(l)&&l>=0&&l<4&&slots(this.side).some(p=>p.r===r&&p.c===c),"Invalid layer/matrix slot");}
 async getInternal(l,r,c){this.pos(l,r,c);const b=this.packet(2);b.set([l,r,c],6);return this.parseLabel(await this.custom(b));}
 parseLabel(b){need(b[10]<=12,"Invalid label length");const label=String.fromCharCode(...b.slice(11,11+b[10]));need(validLabel(label),"Invalid label bytes");return {keycode:u16(b,8),label};}
 // Native stock VIA read only (GET_DYNAMIC_KEYMAP_KEYCODE 0x04). Native VIA writes are intentionally not used.
 async nativeInternal(l,r,c){
  this.pos(l,r,c);const b=bytes(0x04,l,r,c);const out=await this.transport.exchange(b,x=>x[0]===4&&x[1]===l&&x[2]===r&&x[3]===c&&x.slice(6).every(v=>v===0));
  return (out[4]<<8)|out[5];
 }
 async verifiedRecord(l,r,c){const value=await this.getInternal(l,r,c);need(await this.nativeInternal(l,r,c)===value.keycode,"Native keycode disagrees with label record; close other clients and reread");return value;}
 async readable(){await this.capsInternal();need(!(await this.statusInternal()).inProgress,"Unlock in progress; wait or reconnect");}
 getLabel(l,r,c){return this.run(async()=>{await this.readable();return this.getInternal(l,r,c);});}
 getMapping(l,r,c){return this.run(async()=>{await this.readable();return this.verifiedRecord(l,r,c);});}
 readLayer(l){return this.run(async()=>{await this.readable();const result=[];for(const {r,c} of slots(this.side))result.push({r,c,...await this.verifiedRecord(l,r,c)});return result;});}
 async statusInternal(){const b=await this.transport.exchange(bytes(0xfe,5),r=>r[0]<=1&&r[1]<=1&&r[2]===0&&r[3]===0&&r[4]===0&&r[5]===1&&r.slice(6).every(n=>n===255));return {unlocked:!!b[0],inProgress:!!b[1]};}
 status(){return this.run(()=>this.statusInternal());}
 async command(op){return this.transport.exchange(bytes(0xfe,op),r=>r[0]===0xfe&&r[1]===op&&r.slice(2).every(v=>v===0));}
 async unlock(progress=()=>{}){return this.run(async()=>{
  await this.capsInternal();let st=await this.statusInternal();need(!st.unlocked&&!st.inProgress,"Already unlocked or unlock pending; reconnect/lock before starting");
  await this.command(6);
  for(let i=0;i<120;i++){await this.sleep(135);const r=await this.transport.exchange(bytes(0xfe,7),b=>b[0]<=1&&b[1]<=1&&b[2]<=50&&b.slice(3).every(v=>v===0));progress(r[2]);
   if(r[0]===1&&r[1]===0){const result=await this.statusInternal();need(result.unlocked&&!result.inProgress,"Unlock state not confirmed");this.unlockedHere=true;return result;}
   need(r[0]===0&&r[1]===1,"Unlock did not progress");}
  throw Error("Physical unlock not confirmed; reconnect, inspect lock state and retry");
 });}
 async lockInternal(){this.unlockedHere=false;await this.command(8);const st=await this.statusInternal();need(!st.unlocked&&!st.inProgress,"Lock not confirmed; reconnect");return st;}
 lock(){return this.run(()=>this.lockInternal());}
 async ensureWrite(mapping=false){const caps=await this.capsInternal();const st=await this.statusInternal();need(this.unlockedHere&&st.unlocked&&!st.inProgress,"Physical unlock required in this connection");
  if(mapping)need(caps.guardedMapping&&caps.portableReady,"Guarded mapping is unavailable or input is not ready. Use stock Vial on older firmware; otherwise release keys and reconnect.");
 }
 async labelWrite(l,r,c,current,label){
  await this.ensureWrite();
  const fresh=await this.getInternal(l,r,c);need(sameRecord(fresh,current),"Key or label changed; reread");
  const b=this.packet(3);b.set([l,r,c],6);put16(b,9,current.keycode);b[11]=label.length;b.set([...label].map(x=>x.charCodeAt(0)),12);
  const response=this.parseLabel(await this.custom(b));need(response.keycode===current.keycode&&response.label===label,"Write response mismatch; read again");
  const readback=await this.getInternal(l,r,c);need(readback.keycode===current.keycode&&readback.label===label,"Label readback mismatch; do not retry blindly");return readback;
 }
 async setLabel(l,r,c,expected,label,confirm){return this.run(async()=>{
  need(validLabel(label),"Label must contain 0-12 printable ASCII characters");await this.readable();this.pos(l,r,c);
  const current=await this.getInternal(l,r,c);need(sameRecord(expected,current),"Key or label changed; reread before writing");
  need(typeof confirm==="function"&&await confirm({side:this.side,l,r,c,current,label}),"Write cancelled");return this.labelWrite(l,r,c,current,label);
 });}
 async mappingWrite(l,r,c,current,keycode){
  this.pos(l,r,c);need(assignable(keycode),"Unsupported native action; use stock Vial");
  await this.ensureWrite(true);const fresh=await this.verifiedRecord(l,r,c);need(sameRecord(fresh,current),"Mapping or label changed; reread");
  if(fresh.keycode===keycode)return fresh;
  const b=this.packet(5);b.set([l,r,c],6);put16(b,9,current.keycode);put16(b,11,keycode);b[13]=this.side==="left"?0xA0:0xA1;
  // Firmware must atomically check old keycode and guard all keys released. It clears old label before writing any new code.
  const response=this.parseLabel(await this.custom(b));need(response.keycode===keycode&&response.label==="","Mapping response mismatch; reread before retry");
  const readback=await this.verifiedRecord(l,r,c);need(sameRecord(response,readback),"Mapping readback mismatch; do not retry blindly");return readback;
 }
 setMapping(l,r,c,expected,keycode,confirm){return this.run(async()=>{
  need(assignable(keycode),"Unsupported native action; use stock Vial");await this.readable();const current=await this.verifiedRecord(l,r,c);need(sameRecord(current,expected),"Mapping or label changed; reread");
  need(typeof confirm==="function"&&await confirm({side:this.side,l,r,c,current,keycode,clearsLabel:current.keycode!==keycode}),"Write cancelled");
  return this.mappingWrite(l,r,c,current,keycode);
 });}
 async intervalWrite(ms,expected){
  await this.ensureWrite();need((await this.capsInternal()).interval===expected,"Interval changed; reread");
  const b=this.packet(4);put16(b,6,ms);const result=await this.custom(b);need(u16(result,8)===ms,"Interval response mismatch");
  const readback=await this.capsInternal();need(readback.interval===ms,"Interval readback mismatch");return readback;
 }
 async setInterval(ms,expected,confirm){return this.run(async()=>{
  need(Number.isInteger(ms)&&ms>=800&&ms<=10000,"Interval must be 800-10000 ms");const current=await this.capsInternal();need(current.interval===expected,"Interval changed; reread");
  need(typeof confirm==="function"&&await confirm({side:this.side,current:current.interval,interval:ms}),"Write cancelled");return this.intervalWrite(ms,expected);
 });}
 async orientationWrite(value,expected){
  await this.ensureWrite();const old=await this.capsInternal();need(old.orientation===expected,"OLED orientation changed or unavailable; reread");
  const b=this.packet(6);b[6]=expected;b[7]=value;b[13]=this.side==="left"?0xa0:0xa1;const response=await this.custom(b);need(response[8]===value&&response[9]===old.activeOrientation,"OLED orientation response mismatch; reread");
  const readback=await this.capsInternal();need(readback.orientation===value&&readback.activeOrientation===old.activeOrientation,"OLED orientation readback mismatch; no automatic retry");return readback;
 }
 setOrientation(value,expected,confirm){return this.run(async()=>{
  need((value===0||value===1)&&(expected===0||expected===1),"Invalid OLED orientation");const current=await this.capsInternal();need(current.orientation===expected,"OLED orientation changed or unavailable; reread");
  need(typeof confirm==="function"&&await confirm({side:this.side,current:expected,orientation:value,requiresReconnect:value!==current.activeOrientation}),"Write cancelled");return this.orientationWrite(value,expected);
 });}
 async snapshotPass(){
  const first=await this.capsInternal();need(!(await this.statusInternal()).inProgress,"Unlock in progress; wait or reconnect");const entries=[];
  for(const {l,r,c} of positions())entries.push({l,r,c,...await this.verifiedRecord(l,r,c)});
  const last=await this.capsInternal();need(last.interval===first.interval&&last.orientation===first.orientation&&last.activeOrientation===first.activeOrientation&&!(await this.statusInternal()).inProgress,"Device changed during read; retry");
  return validateProfile({schema:last.orientation===undefined?schema:orientationSchema,hardware,side:this.side,rotationMs:last.interval,entries,...(last.orientation===undefined?{}:{orientation:last.orientation})},this.side);
 }
  async snapshotInternal(){const first=await this.snapshotPass(),second=await this.snapshotPass();need(sameProfile(first,second),"Device changed during full snapshot; close other clients and reread");return second;}
 snapshot(){return this.run(()=>this.snapshotInternal());}
 previewProfile(target,mode="labels"){return this.run(async()=>{const checked=validateProfile(target,this.side);return profileDiff(await this.snapshotInternal(),checked,mode,(await this.capsInternal()).guardedMapping);});}
 applyProfile(preview,confirm){return this.run(async()=>{
  // Never trust mutable preview counts/diffs; validate full snapshots and recompute from the actual device.
  let target=validateProfile(preview.target,this.side);const expected=validateProfile(preview.current,this.side),mode=preview.mode;
  const current=await this.snapshotInternal();need(sameProfile(current,expected),"Device changed since preview; make a fresh preview");
  const plan=profileDiff(current,target,mode,(await this.capsInternal()).guardedMapping);need(!plan.blocked,plan.blocked);target=plan.target;
  need(typeof confirm==="function"&&await confirm(plan),"Profile apply cancelled");await this.ensureWrite(plan.maps.length>0);
  need(sameProfile(await this.snapshotInternal(),expected),"Device changed during confirmation; make a fresh preview");
  const progress={maps:[],labels:[],interval:false,...(plan.orientation!==undefined?{orientation:false}:{})};let attempted=null;
  try{
   for(const {from,to} of plan.maps){
    attempted="map L"+to.l+" r"+to.r+" c"+to.c;
    await this.mappingWrite(to.l,to.r,to.c,from,to.keycode);progress.maps.push({l:to.l,r:to.r,c:to.c});attempted=null;
   }
   const restored=await this.snapshotInternal();need(restored.entries.every((e,i)=>e.keycode===target.entries[i].keycode),"All 84 native keycodes must match before label writes");
   for(let i=0;i<84;i++){
    const from=restored.entries[i],to=target.entries[i],original=expected.entries[i];
    need(from.label===(original.keycode===to.keycode?original.label:""),"Labels changed during native restore; preview again");
   }
   for(let i=0;i<84;i++){const from=restored.entries[i],to=target.entries[i];if(from.label===to.label)continue;
    attempted="label L"+to.l+" r"+to.r+" c"+to.c;await this.labelWrite(to.l,to.r,to.c,from,to.label);progress.labels.push({l:to.l,r:to.r,c:to.c});attempted=null;
   }
   if(plan.interval){attempted="rotation interval";await this.intervalWrite(target.rotationMs,expected.rotationMs);progress.interval=true;attempted=null;}
   if(plan.orientation){attempted="OLED orientation";await this.orientationWrite(target.orientation,expected.orientation);progress.orientation=true;attempted=null;}
   const final=await this.snapshotInternal();need(sameProfile(final,target),"Final profile readback differs; inspect device");return {verified:true,progress,profile:final};
  }catch(e){throw new ProfileApplyError(e,progress,attempted);}
 });}
}
