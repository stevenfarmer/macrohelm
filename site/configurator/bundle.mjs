// MacroHelm portable bundle, no device writes or host execution. GPL-2.0-or-later.
import {validateProfile} from "./profile.mjs";
export const BUNDLE_SCHEMA="macrohelm.bundle.v1",NATIVE_MAX=1024*1024,AUDIO_MAX=8*1024*1024,TOTAL_AUDIO_MAX=16*1024*1024,BUNDLE_MAX=24*1024*1024;
const UID={left:0x3762258293d65b0en,right:0x71ea747aa47a35e7n};
const FIELDS=["version","uid","layout","encoder_layout","layout_options","macro","vial_protocol","via_protocol","tap_dance","combo","key_override","alt_repeat_key","settings"];
const check=(x,m)=>{if(!x)throw Error(m)};
const exact=(o,k)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const integer=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const alias=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,48}$/.test(x);
const code=x=>(typeof x==="string"&&x.length>0&&x.length<=128&&!/[\u0000-\u001f\u007f]/.test(x))||integer(x,-1,65535);
const arr=(x,n)=>Array.isArray(x)&&x.length<=n;
const utf8=new TextDecoder("utf-8",{fatal:true});
export function strictJSON(text,max=BUNDLE_MAX){
 check(typeof text==="string"&&text.length<=max,"JSON exceeds limit");
 // Fully parse JSON with duplicate-member and unsafe-integer preservation, no reviver dependency.
 let i=0,nodes=0;const ws=()=>{while(i<text.length&&/[ \t\r\n]/.test(text[i]))i++};
 function string(){const start=i++;for(;i<text.length;i++){if(text[i]==="\\"){i++;continue}if(text[i]==='"'){i++;return JSON.parse(text.slice(start,i))}}throw Error("Unterminated JSON string")}
 function value(depth){check(depth<=32&&++nodes<=300000,"JSON complexity exceeds limit");ws();const c=text[i];
  if(c==='"')return string();
  if(c==="{"||c==="["){i++;const obj=c==="{",out=obj?Object.create(null):[];ws();const end=obj?"}":"]";if(text[i]===end){i++;return out}while(true){
   if(obj){ws();check(text[i]==='"',"Expected JSON member");const k=string();check(!Object.hasOwn(out,k),"Duplicate JSON member");ws();check(text[i++]===":","Expected colon");out[k]=value(depth+1)}else out.push(value(depth+1));
   ws();if(text[i]===end){i++;return out}check(text[i++]===",","Expected comma");
  }}
  const m=/^(?:-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?|true|false|null)/.exec(text.slice(i,i+128));check(m,"Invalid JSON value");i+=m[0].length;
  const tok=m[0];if(tok==="true")return true;if(tok==="false")return false;if(tok==="null")return null;
  const x=Number(tok);check(Number.isFinite(x),"Invalid numeric value");if(/^-?[0-9]+$/.test(tok)&&!Number.isSafeInteger(x))return BigInt(tok);check(!Number.isInteger(x)||Number.isSafeInteger(x),"Unsafe numeric expression");return x;
 }
 const out=value(0);ws();check(i===text.length,"Extra JSON data");return out;
}
export function validateNative(bytes,side){
 check(bytes instanceof Uint8Array&&bytes.length>0&&bytes.length<=NATIVE_MAX,"Native .vil file size invalid");
 const p=strictJSON(utf8.decode(bytes),NATIVE_MAX);
 check(exact(p,FIELDS),"Unsupported .vil format or missing native sections; export with compatible Vial 6 / VIA 9.");
 check(p.version===1&&p.vial_protocol===6&&p.via_protocol===9,"Native .vil protocol/version mismatch");
 check(typeof p.uid==="bigint"&&p.uid===UID[side],"Native .vil UID is for a different half");
 check(Array.isArray(p.layout)&&p.layout.length===4&&p.layout.every(l=>Array.isArray(l)&&l.length===4&&l.every(r=>Array.isArray(r)&&r.length===6&&r.every(code))),"Invalid native matrix dimensions/code");
 check(p.layout.every(l=>l.every((r,i)=>r.every((x,c)=>i<3||c>=3?x!==-1:x===-1))),"Native physical positions mismatch");
 check(Array.isArray(p.encoder_layout)&&p.encoder_layout.length===4&&p.encoder_layout.every(l=>Array.isArray(l)&&l.length===0),"Unexpected native encoder layout");
 check(integer(p.layout_options,0,0xffffffff),"Invalid native layout options");
 check(arr(p.macro,64)&&p.macro.every(m=>arr(m,1024)&&m.every(a=>arr(a,4096)&&a.length>=1&&typeof a[0]==="string")),"Native macro shape invalid");
 for(const key of ["tap_dance","combo"]){check(arr(p[key],64)&&p[key].every(e=>Array.isArray(e)&&e.length===5&&e.every(code)),"Invalid "+key+" entries")}
 for(const key of ["key_override","alt_repeat_key"]){check(arr(p[key],64)&&p[key].every(e=>e&&typeof e==="object"),"Invalid "+key+" entries")}
 check(p.settings&&typeof p.settings==="object"&&!Array.isArray(p.settings)&&Object.keys(p.settings).length<=512&&Object.keys(p.settings).every(k=>/^\d{1,5}$/.test(k)),"Invalid QMK settings section");
 // Native code meanings/macro semantics deliberately remain Vial's responsibility. This is byte-preservation, not an authorization or live-device verification.
 return {uid:p.uid.toString(),protocols:{vial:6,via:9},nativeSlots:84,macros:p.macro.length,tapDance:p.tap_dance.length,combos:p.combo.length,overrides:p.key_override.length,altRepeat:p.alt_repeat_key.length,settings:Object.keys(p.settings).length};
}
export function validateHost(v){
 if(v===null)return null;
 check(exact(v,["version","intents"])&&v.version===2&&arr(v.intents,32),"Invalid portable host intents");
 const events=new Set();
 const intents=v.intents.map(b=>{
  const kinds=["obs.scene","obs.mute","sound.play","sound.stop","launch"];
  check(b&&kinds.includes(b.kind),"Unknown host action kind");
  const keys=["event","intent","kind"];if(b.kind==="obs.mute")keys.push("value");if(b.kind==="sound.play")keys.push("retrigger");
  check(exact(b,keys)&&integer(b.event,0,31)&&!events.has(b.event)&&alias(b.intent),"Invalid/duplicate portable host binding");
  events.add(b.event);if(b.kind==="obs.mute")check(typeof b.value==="boolean","Mute needs explicit boolean");
  if(b.kind==="sound.play")check(["restart","ignore"].includes(b.retrigger),"Invalid sound retrigger");
  return Object.fromEntries(keys.map(k=>[k,b[k]]));
 });
 return {version:2,intents};
}
export function validateWav(b){
 check(b instanceof Uint8Array&&b.length>=44&&b.length<=AUDIO_MAX,"WAV size invalid");
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength),tag=i=>String.fromCharCode(...b.subarray(i,i+4)),u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
 // Only classic PCM with one fmt and one data chunk. Reject unexpected metadata, embedded extra payloads and trailing bytes.
 check(tag(0)==="RIFF"&&u32(4)===b.length-8&&tag(8)==="WAVE"&&tag(12)==="fmt "&&u32(16)===16&&u16(20)===1&&tag(36)==="data"&&u32(40)===b.length-44,"Only exact simple PCM WAV is accepted");
 const channels=u16(22),rate=u32(24),bits=u16(34),align=u16(32);
 check([1,2].includes(channels)&&integer(rate,8000,48000)&&bits===16&&align===channels*2&&u32(28)===rate*align&&(b.length-44)>0&&(b.length-44)%align===0&&(b.length-44)/u32(28)<=120,"Unsupported PCM format/duration");
 return {channels,rate,seconds:(b.length-44)/u32(28)};
}
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
async function sha(b){return hex(await crypto.subtle.digest("SHA-256",b))}
const b64=b=>{let s="";for(let i=0;i<b.length;i+=16384)s+=String.fromCharCode(...b.subarray(i,i+16384));return btoa(s)};
function un64(s,limit){check(typeof s==="string"&&s.length<=Math.ceil(limit/3)*4&&s.length%4===0&&!/[^A-Za-z0-9+/=]/.test(s)&&/^[^=]*={0,2}$/.test(s),"Invalid/oversized Base64");const out=Uint8Array.from(atob(s),c=>c.charCodeAt(0));check(out.length<=limit&&b64(out)===s,"Noncanonical Base64");return out}
async function seal(b){return {bytes:b.length,sha256:await sha(b),data:b64(b)}}
async function unseal(x,limit){check(exact(x,["bytes","sha256","data"])&&integer(x.bytes,1,limit)&&typeof x.sha256==="string"&&/^[a-f0-9]{64}$/.test(x.sha256),"Invalid payload envelope");const b=un64(x.data,limit);check(b.length===x.bytes&&await sha(b)===x.sha256,"Bundle payload hash/length mismatch");return b}
export async function makeBundle(profile,native,host=null,audio=[],{includeAudio=false}={}){
 profile=validateProfile(profile);validateNative(native,profile.side);host=validateHost(host);
 check(Array.isArray(audio)&&audio.length<=16&&(includeAudio||audio.length===0),"Audio requires deliberate opt-in");
 let total=0;const files=[];const seen=new Set();
 for(const x of audio){check(exact(x,["alias","bytes"])&&alias(x.alias)&&!seen.has(x.alias)&&host?.intents.some(i=>i.intent===x.alias&&i.kind.startsWith("sound.")),"Audio alias must be unique and match a portable sound intent");seen.add(x.alias);validateWav(x.bytes);total+=x.bytes.length;check(total<=TOTAL_AUDIO_MAX,"Total audio size exceeded");files.push({alias:x.alias,payload:await seal(x.bytes)})}
 return {schema:BUNDLE_SCHEMA,profile,native:{format:"vial.v1",provenance:"user-supplied-export",payload:await seal(native)},host,audio:files};
}
export async function validateBundle(b){
 check(exact(b,["schema","profile","native","host","audio"])&&b.schema===BUNDLE_SCHEMA,"Unsupported bundle or unknown fields");
 const profile=validateProfile(b.profile);check(exact(b.native,["format","provenance","payload"])&&b.native.format==="vial.v1"&&b.native.provenance==="user-supplied-export","Native source is unsupported");
 const native=await unseal(b.native.payload,NATIVE_MAX),coverage=validateNative(native,profile.side),host=validateHost(b.host);
 check(arr(b.audio,16),"Invalid audio list");const audio=[],seen=new Set();let total=0;
 for(const x of b.audio){check(exact(x,["alias","payload"])&&alias(x.alias)&&!seen.has(x.alias)&&host?.intents.some(i=>i.intent===x.alias&&i.kind.startsWith("sound.")),"Invalid audio alias or missing sound intent");seen.add(x.alias);const bytes=await unseal(x.payload,AUDIO_MAX);total+=bytes.length;check(total<=TOTAL_AUDIO_MAX,"Total audio size exceeded");audio.push({alias:x.alias,bytes,format:validateWav(bytes)})}
 return {profile,native,coverage,host,audio};
}
export async function parseBundle(text){return validateBundle(strictJSON(text))}
export function explainBundle(x){
 return ["MacroHelm "+x.profile.side+" half: 84 native codes, OLED labels, "+x.profile.rotationMs+" ms rotation."+(x.profile.orientation===undefined?" OLED orientation absent: preserve current device setting.":" Saved OLED orientation "+x.profile.orientation*180+" degrees; requires compatible firmware and reconnect after change."),"Native Vial file: exact user-supplied bytes; UID "+x.coverage.uid+".","Native sections present: "+x.coverage.macros+" macro slots, "+x.coverage.tapDance+" tap dances, "+x.coverage.combos+" combos, "+x.coverage.overrides+" overrides, "+x.coverage.altRepeat+" alt repeats, "+x.coverage.settings+" settings.","Native .vil contents are not independently correlated to the live device or semantically validated. Review in stock Vial before applying; imported macros can issue keyboard shortcuts.","Host: "+(x.host?.intents.length??0)+" portable intents; no machine paths, credentials, pairings, approvals or executable grants.",...((x.host?.intents??[]).map(i=>"  Event "+i.event+": "+i.kind+" -> "+i.intent+" (requires local rebind)")),(x.audio.length?x.audio.length+" selected PCM WAV attachments (not played or installed).":"No audio attached."),"Restore sequence: extract .vil, review/apply in stock Vial, close Vial, preview MacroHelm profile in labels-only mode and require all 84 codes match. A profile with saved OLED orientation cannot restore to older firmware; legacy profiles preserve the target orientation. Rebind any host resources separately with local approval. No action is applied by opening this bundle."].join("\n");
}



