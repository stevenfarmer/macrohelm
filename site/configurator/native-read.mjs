// Read-only diagnostic native data from exact pinned Vial6/VIA9 handlers.
// Never emits native write commands, unlock, or matrix scan; not a .vil serializer.
// This transport has no native nonces, so require locked, stable identity and two identical passes.
const UID={left:[0x0e,0x5b,0xd6,0x93,0x82,0x25,0x62,0x37],right:[0xe7,0x35,0x7a,0xa4,0x7a,0x74,0xea,0x71]};
const need=(x,m)=>{if(!x)throw Error(m)};
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const frame=(...x)=>{let p=new Uint8Array(32);p.set(x);return p};
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,"0")).join("");
const be=(b,i)=>b[i]*256+b[i+1],le=(b,i)=>b[i]+256*b[i+1];
async function exchange(t,p,valid){return t.exchange(p,b=>b.length===32&&!equal(b,p)&&valid(b))}
async function identity(api){
 const c=await api.capsInternal();need(c.layers===4&&c.slots===21,"Unsupported deck");
 const st=await api.statusInternal();need(!st.unlocked&&!st.inProgress,"Close Vial and lock device before native audit");
 const t=api.transport,side=api.side;
 const id=await exchange(t,frame(0xfe,0),b=>equal([...b.slice(0,4)],[6,0,0,0])&&equal([...b.slice(4,12)],UID[side])&&b.slice(12).every(v=>v===0));
 const ver=await exchange(t,frame(1,0xff,0xff),b=>b[0]===1&&be(b,1)===9&&b.slice(3).every(v=>v===0));
 need(be(ver,1)===9,"VIA version mismatch");return hex(id.slice(4,12));
}
async function pass(api){
 const uid=await identity(api),t=api.transport;
 const layers=await exchange(t,frame(0x11,0xff),b=>b[0]===0x11&&b[1]===4&&b.slice(2).every(v=>v===0));
 need(layers[1]===4,"Layer count mismatch");
 const layout=await exchange(t,frame(2,2,0xff,0xff,0xff,0xff),b=>b[0]===2&&b[1]===2&&b.slice(6).every(v=>v===0));
 const count=(await exchange(t,frame(0x0c,0xff),b=>b[0]===0x0c&&b[1]<=64&&b.slice(2).every(v=>v===0)))[1];
 const size=be(await exchange(t,frame(0x0d,0xff,0xff),b=>b[0]===0x0d&&be(b,1)<=65535&&b.slice(3).every(v=>v===0)),1);
 need((count===0&&size===0)||(count>0&&size>=count&&size<=16384),"Macro memory outside bounded target");
 // Capture only active NUL-terminated slots: do not persist unused EEPROM, which may contain old text.
 let macro=[],terminators=0;
 for(let i=0;i<size&&terminators<count;i+=28){const n=Math.min(28,size-i),p=frame(0x0e,i>>8,i&255,n);p.fill(0xa5,4,4+n);
  const b=await exchange(t,p,r=>equal([...r.slice(0,4)],[0x0e,i>>8,i&255,n])&&r.slice(4+n).every(v=>v===0));
  for(const x of b.slice(4,4+n)){macro.push(x);if(x===0&&++terminators===count)break}
 }
 need(terminators===count,"Macro slots not fully terminated; no export");
 const dynamic=await exchange(t,frame(0xfe,0x0d,0),b=>b.slice(0,4).every(x=>x<=64)&&b.slice(4,31).every(x=>x===0)&&(b[31]&~3)===0);
 const names=["tapDance","combos","overrides","altRepeat"],sizes=[10,10,10,6],ops=[1,3,5,7],entries={};
 for(let k=0;k<4;k++){entries[names[k]]=[];for(let j=0;j<dynamic[k];j++){
  const b=await exchange(t,frame(0xfe,0x0d,ops[k],j),r=>r[0]===0);
  entries[names[k]].push(hex(b.slice(1,1+sizes[k])));
 }}
 let ids=[],after=0,ended=false;
 for(let i=0;i<33&&!ended;i++){const b=await exchange(t,frame(0xfe,9,after&255,after>>8),r=>r.length===32);
  for(let j=0;j<32;j+=2){const x=le(b,j);if(x===65535){ended=true;need(b.slice(j).every(v=>v===255),"Malformed settings terminator");break}need(x>after&&ids.length<512,"Unexpected settings order/count");ids.push(x);after=x}
 }
 need(ended,"Unterminated QMK settings list");const settings=[];
 for(const id of ids){const b=await exchange(t,frame(0xfe,10,id&255,id>>8),r=>r[0]===0);settings.push({id,responseHex:hex(b.slice(1))})}
 need(await identity(api)===uid,"Device changed during native read");
 return {schema:"macrohelm.native-read-evidence.v1",uid,side:api.side,vialProtocol:6,viaProtocol:9,layoutOptions:new DataView(layout.buffer,layout.byteOffset,layout.byteLength).getUint32(2,false),macroCount:count,macroBufferSize:size,macroHex:hex(macro),features:dynamic[31],entries,settings};
}
export async function readNativeEvidence(api){return api.run(async()=>{
 const a=await pass(api),b=await pass(api);need(JSON.stringify(a)===JSON.stringify(b),"Native settings changed between passes; do not export");
 return b;
})}

