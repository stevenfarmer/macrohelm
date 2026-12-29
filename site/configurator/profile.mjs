import {assignable,describeCode} from "./keycodes.mjs";
export const schema="macrohelm.profile.v1", orientationSchema="macrohelm.profile.v2", hardware="corne-classic-v2-splinky-rp2040";
export const validLabel=s=>typeof s==="string"&&/^[ -~]{0,12}$/.test(s);
const check=(v,m)=>{if(!v)throw Error(m);};
export const positions=()=>[0,1,2,3].flatMap(l=>[0,1,2,3].flatMap(r=>[0,1,2,3,4,5].filter(c=>r<3||c>=3).map(c=>({l,r,c}))));
const keysEqual=(v,names)=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===names.length&&names.every(n=>Object.hasOwn(v,n));
const id=x=>x.l+":"+x.r+":"+x.c;
const fields=["schema","hardware","side","rotationMs","entries"];
export function validateProfile(p,side){
 const oriented=p?.schema===orientationSchema;
 check(keysEqual(p,oriented?[...fields,"orientation"]:fields),"Invalid profile object or unknown fields");
 check((p.schema===schema||oriented)&&p.hardware===hardware,"Unsupported profile schema or hardware");
 if(oriented)check(p.orientation===0||p.orientation===1,"Invalid OLED orientation");
 check((p.side==="left"||p.side==="right")&&(!side||p.side===side),"Profile is for a different keyboard half");
 check(Number.isInteger(p.rotationMs)&&p.rotationMs>=800&&p.rotationMs<=10000,"Invalid profile rotation");
 check(Array.isArray(p.entries)&&p.entries.length===84,"Profile must contain exactly 84 slots");
 const expected=new Map(positions().map(x=>[id(x),x]));const seen=new Map();
 for(const e of p.entries){
  check(keysEqual(e,["l","r","c","keycode","label"]),"Unknown or missing profile entry fields");
  check([e.l,e.r,e.c].every(Number.isInteger)&&expected.has(id(e))&&!seen.has(id(e)),"Duplicate or invalid profile position");
  check(Number.isInteger(e.keycode)&&e.keycode>=0&&e.keycode<=65535,"Invalid profile keycode");
  check(validLabel(e.label),"Invalid profile label");
  seen.set(id(e),{l:e.l,r:e.r,c:e.c,keycode:e.keycode,label:e.label});
 }
 return {schema:p.schema,hardware,side:p.side,rotationMs:p.rotationMs,entries:[...expected.keys()].map(k=>seen.get(k)),...(oriented?{orientation:p.orientation}:{})};
}
export function parseProfile(text,side){
 check(typeof text==="string"&&text.length<=65536,"Profile text exceeds the 64 KiB limit");
  const parsed=JSON.parse(text);
 // JSON.parse silently accepts duplicate object member names. Reject ambiguity,
 // including escaped equivalents, so the Python and browser preview the same values.
 const stack=[];
 for(const [token] of text.matchAll(/"(?:\\.|[^"\\])*"|[{}\[\]:,]/gs)){
  if(token==="{")stack.push({object:true,expectKey:true,seen:new Set()});
  else if(token==="[")stack.push({object:false});
  else if(token==="}"||token==="]")stack.pop();
  else if(token===","){const scope=stack.at(-1);if(scope?.object)scope.expectKey=true;}
  else if(token.startsWith('"')){const scope=stack.at(-1);if(scope?.object&&scope.expectKey){const k=JSON.parse(token);check(!scope.seen.has(k),"Duplicate JSON member");scope.seen.add(k);scope.expectKey=false;}}
 }
 return validateProfile(parsed,side);
}
export function sameProfile(a,b){return JSON.stringify(validateProfile(a))===JSON.stringify(validateProfile(b));}
export function profileDiff(current,target,mode,guardedMapping){
 check(["labels","native"].includes(mode),"Unknown restore mode");current=validateProfile(current);target=validateProfile(target,current.side);
 const orientationUnsupported=target.schema===orientationSchema&&current.schema!==orientationSchema;
 // V1 imports must preserve the setting already on this device.
 if(current.schema===orientationSchema&&target.schema===schema)target=validateProfile({...target,schema:orientationSchema,orientation:current.orientation});
 const maps=[],labels=[];let unsupported=0;
 for(let i=0;i<84;i++){
  const from=current.entries[i],to=target.entries[i];
  if(from.keycode!==to.keycode){maps.push({from,to});if(!assignable(to.keycode))unsupported++;}
  // Guarded mapping clears labels before a native remap. Treat remaining nonblank target labels as writes.
  if((from.keycode!==to.keycode?"":from.label)!==to.label)labels.push({from,to});
 }
 const blocked=orientationUnsupported?"This firmware cannot restore the orientation in a v2 profile. No writes; use a separately reviewed v1 profile or compatible firmware.":maps.length&&mode==="labels"?"Restore native assignments in stock Vial first; all 84 codes must match the backup before labels are written.":
  maps.length&&!guardedMapping?"This firmware lacks guarded mapping capability. Restore the .vil file in stock Vial first.":unsupported?"Profile changes unsupported native actions. Restore the .vil file in stock Vial first.":"";
 return {mode,current,target,maps,labels,interval:current.rotationMs!==target.rotationMs,blocked,...(current.schema===orientationSchema?{orientation:target.orientation!==current.orientation}:{})};
}
export function explainDiff(plan){
 const lines=[plan.maps.length+" native changes, "+plan.labels.length+" label writes, "+(plan.interval?"1 timing change":"0 timing changes")+".",plan.blocked?"BLOCKED: "+plan.blocked:"Ready for explicit apply. No writes have been made."];
 for(const {from,to} of plan.maps)lines.push("L"+to.l+" r"+to.r+" c"+to.c+": "+describeCode(from.keycode)+" -> "+describeCode(to.keycode));
 for(const {from,to} of plan.labels)lines.push("L"+to.l+" r"+to.r+" c"+to.c+" label: "+JSON.stringify(from.label)+" -> "+JSON.stringify(to.label));
 if(plan.interval)lines.push("Rotation: "+plan.current.rotationMs+" -> "+plan.target.rotationMs+" ms");
 if(plan.orientation)lines.push("OLED orientation: "+plan.current.orientation*180+"° -> "+plan.target.orientation*180+"° (USB reconnect required).");
 return lines.join("\n");
}
