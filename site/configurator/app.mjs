import {DeckAPI,HidTransport,matches,slots,formatCode,VID,PID,PAGE,USAGE} from "./core.mjs";
import {choices,assignable,isBasic,decodeChoice,encodeChoice,describeCode} from "./keycodes.mjs";
import {parseProfile,explainDiff,validLabel} from "./profile.mjs";
import {oledFrame,drawOLED} from "../oled-demo-frame.mjs";
import {screenSlots,viewOf,positionLabel,actionCategory} from "./physical-view.mjs";
const $=id=>document.getElementById(id);
let device=null,transport=null,api=null,selected=null,records=[],caps=null,status=null,busy=false,preview=null,previewPage=0,previewPaused=false,labelEdited=false,unlockRequested=false,unlockArea="keys",lastDisplayArea="interval";
const mods=["modCtrl","modShift","modAlt","modGui"];
const unlockAreas={
 keys:{button:"unlockKeysInline",anchor:"unlockKeysAnchor",area:"keysActionArea",save:"saveKey"},
 interval:{button:"unlockIntervalInline",anchor:"unlockIntervalAnchor",area:"intervalActionArea",save:"saveInterval"},
 orientation:{button:"unlockOrientationInline",anchor:"unlockOrientationAnchor",area:"orientationActionArea",save:"saveOrientation"},
 profiles:{button:"unlockProfilesInline",anchor:"unlockProfilesAnchor",area:"profilesActionArea",save:"applyProfile"},
 integrations:{anchor:"unlockIntegrationsAnchor",area:"unlockIntegrationsAnchor"}
};
function currentUnlockArea(){const tab=document.body?.dataset?.tab??"Keys";return tab==="Display"?(lastDisplayArea==="orientation"&&caps?.orientation===undefined?"interval":lastDisplayArea):tab==="Profiles"?"profiles":tab==="Integrations"?"integrations":"keys";}
function placeUnlock(area){const target=unlockAreas[area];if(!target)return;unlockArea=area;const a=$(target.anchor),panel=$("unlockPanel");if(a&&panel&&panel.parentElement!==a)a.append(panel);}
function revealUnlock(area,focus=true){placeUnlock(area);const target=unlockAreas[area];const host=$(target.area);if(focus)host?.focus?.({preventScroll:true});host?.scrollIntoView?.({block:"nearest"});}
function syncUnlockButtons(active){const visible=active&&!!status&&!status.unlocked,disabled=busy||!active||!caps||!status||status.unlocked||status.inProgress;for(const [area,target] of Object.entries(unlockAreas)){if(!target.button)continue;const b=$(target.button),unsupported=area==="orientation"&&caps?.orientation===undefined;b.hidden=!visible||unsupported;b.disabled=disabled||unsupported;b.textContent=unlockRequested||status?.inProgress?"Unlocking…":"Unlock keyboard";}}

const say=(text,error=false)=>{$("message").textContent=text;$("message").classList.toggle("error",error);};
const sayUnlock=(text,error=false)=>{$("unlockProgress").textContent=text;$("unlockProgress").classList.toggle("error",error);};
const clearPreview=()=>{preview=null;$("profilePreview").textContent="No preview. No writes have been made.";};
const selectedCode=()=>{
 if($("baseAction").value==="")return null;
 try{return encodeChoice(Number($("baseAction").value),mods.reduce((n,id,i)=>n|($ (id).checked?1<<i:0),0),$("modRight").checked);}
 catch{return null;}
};
function sync(){
 const active=!!api&&!transport.closed;
 const writable=active&&!busy&&caps&&status?.unlocked&&!status.inProgress&&api.unlockedHere;
 const editable=active&&!busy&&caps&&!!selected&&!status?.inProgress;
 const mapEditable=editable&&caps.guardedMapping&&caps.portableReady;
 const mappingWritable=writable&&caps.guardedMapping&&caps.portableReady&&!!selected;
 const next=selectedCode();
 for(const id of ["side","connect"])$(id).disabled=busy||active;
 $("disconnect").disabled=busy||!active;
 for(const id of ["refresh","layer","exportProfile","previewProfile"])$(id).disabled=busy||!active||status?.inProgress;
 $("unlock").disabled=busy||!active||!caps||!status||status.unlocked||status.inProgress; $("unlock").hidden=!active||!status||status.unlocked; $("unlock").textContent=status?.inProgress||unlockRequested?"Unlocking…":"Unlock keyboard";
 $("lock").disabled=busy||!active||!status||(!status.unlocked&&!status.inProgress); $("lock").hidden=!active||!status||(!status.unlocked&&!status.inProgress);
 $("label").disabled=!editable;$("save").disabled=!writable||!selected;
 $("labelCount").textContent=$("label").value.length+" / 12";
 const labelValid=validLabel($("label").value),mapChanged=next!==null&&selected&&next!==selected.keycode,labelChanged=selected&&$("label").value!==selected.label;
 $("saveKey").disabled=!writable||!selected||!labelValid||(!mapChanged&&!labelChanged)||(mapChanged&&!mappingWritable);
 $("saveHint").textContent=!active?"Connect a keyboard to start.":!selected?"Choose a key.":!mapChanged&&!labelChanged?"No unsaved changes.":!labelValid?"Use up to 12 printable ASCII characters.":!writable?"Draft ready. Unlock the keyboard to save.":"Ready to save.";
 syncUnlockButtons(active);$("unlockPanel").hidden=!active||(!unlockRequested&&!status?.inProgress); if(!busy&&status&&!status.unlocked&&!status.inProgress&&$("unlockProgress").textContent.startsWith("Unlocked"))sayUnlock("Locked.");
 $("interval").disabled=!active||busy||!caps;$("saveInterval").disabled=!writable;
 const orient=active&&caps?.orientation!==undefined;$("orientation").disabled=busy||!orient;$("saveOrientation").disabled=!writable||!orient||Number($("orientation").value)===caps?.orientation;
 $("orientationState").textContent=!active?"Connect to check firmware support.":!caps?"Orientation status unknown; read again.":!orient?"Current firmware does not support OLED orientation changes. Other settings stay usable.":"Saved: "+(caps.orientation*180)+"°; active: "+(caps.activeOrientation*180)+"°."+(caps.orientation!==caps.activeOrientation?" Disconnect in this page, then unplug and reconnect USB to apply. No flash needed.":"");
 $("baseAction").disabled=!mapEditable;
 for(const id of [...mods,"modRight"])$(id).disabled=!mapEditable||!isBasic(Number($("baseAction").value));
 $("saveMapping").disabled=!mappingWritable||next===null||next===selected?.keycode;
 $("mappingSupport").textContent=!active?"Connect a keyboard to edit its keys.":caps?.guardedMapping?(!caps.portableReady?"Release the physical keys to finish keyboard startup.":"You can edit drafts while locked. Unlock only to save."):"This firmware supports label and timing edits here. Use Vial to change key assignments.";
 $("mappingProposal").textContent=next===null?"Choose an action.":selected&&next!==selected.keycode?"New action: "+describeCode(next)+(!labelEdited&&selected.label?" — existing custom label will be cleared unless you edit it.":""):"";
 $("profileText").disabled=busy;$("profileMode").disabled=busy;$("profileFile").disabled=busy;
 $("downloadProfile").disabled=busy||!$("profileText").value;
 $("applyProfile").disabled=!writable||!preview||!!preview.blocked||!(preview.maps.length||preview.labels.length||preview.interval||preview.orientation);
 $("state").textContent=!active?"Disconnected":!caps||!status?"Status unknown":(status.inProgress||unlockRequested)?"Unlock in progress":status.unlocked?(api.unlockedHere?"Unlocked":"Unlocked elsewhere — lock first"):"Locked · drafts allowed";
 if(transport?.closed){$("device").textContent="Connection closed. Reconnect to check the lock state.";}
 for(const button of $("matrix").querySelectorAll("button"))button.disabled=busy||!active;
}
const categories=new Map();for(const {code,name} of choices){const groupName=actionCategory(code);let group=categories.get(groupName);if(!group){group=document.createElement("optgroup");group.label=groupName;categories.set(groupName,group);$("baseAction").append(group);}const opt=document.createElement("option");opt.value=String(code);opt.textContent=name;group.append(opt);}
function setSelection(value){
 selected=value;labelEdited=false;const d=value&&decodeChoice(value.keycode);
 $("selected").textContent=value?positionLabel($("side").value,value.r,value.c)+" · Layer "+$("layer").value:"No key selected";
 $("currentCode").textContent=value?formatCode(value.keycode):"—";
 $("currentLabel").textContent=value?(value.label||"(blank)"):"—";$("label").value=value?value.label:"";
 $("currentAction").textContent=value?describeCode(value.keycode):"—";
 $("baseAction").value=d?String(d.base):"";mods.forEach((id,i)=>$(id).checked=!!(d?.modifiers&(1<<i)));$("modRight").checked=!!d?.right;
}
function renderPreview(){
 const side=$("side").value,view=screenSlots(side).filter(x=>x.page===previewPage),labels=view.map(({r,c})=>{const x=records.find(k=>k.r===r&&k.c===c);return x?(x.label||describeCode(x.keycode)).replace(/[^ -~]/g,"?").slice(0,12):"—".replace(/[^ -~]/g,"-")});
 if(!records.length)labels.splice(0,3,"CONNECT","SELECT HALF","READ KEYS");
 const canvas=$("oledCanvas");if(typeof canvas.getContext==="function")drawOLED(canvas,oledFrame({page:previewPage,layer:Number($("layer").value)||0,paused:previewPaused,ready:!!records.length},labels));
 canvas.setAttribute("aria-label","Simulated OLED "+(previewPage===6?"thumbs":"row "+(previewPage+1))+" "+labels.join(", "));
 $("previewCaption").textContent=(previewPage===6?"Thumbs":"Row "+(previewPage+1)+" of 6")+" · Layer "+$("layer").value+" · Preview only"+(previewPaused?" · Paused":"");
 $("previewPause").setAttribute("aria-pressed",String(previewPaused));$("previewPause").textContent=previewPaused?"Resume":"Pause";
}
function render(){
 const grid=$("matrix");grid.replaceChildren();const side=$("side").value;
 $("board").dataset.side=side;$("boardName").textContent="Corne "+(side==="left"?"Left":"Right")+" · 21 keys";
 $("unlockHint").textContent="OLED-at-top view of the "+side+" half.";
 const hint=$("unlockKeys");hint.replaceChildren();hint.dataset.side=side;
 for(const pos of screenSlots(side)){
  const {r,c,page,action,gridRow,gridColumn}=pos;const k=document.createElement("span");k.style.gridRow=gridRow;k.style.gridColumn=gridColumn;
  if(r===0&&(c===0||c===1))k.dataset.unlock="";hint.append(k);
  const value=records.find(x=>x.r===r&&x.c===c),btn=document.createElement("button");btn.className="key";btn.type="button";btn.style.gridRow=gridRow;btn.style.gridColumn=gridColumn;
  if(page===6)btn.classList.add("thumb-key");
  if(page===previewPage)btn.classList.add("row-active");
  const label=document.createElement("span");label.textContent=value?(value.label||describeCode(value.keycode)):"—";
  const type=document.createElement("small");type.textContent=value?actionCategory(value.keycode):"Not connected";
  const marker=document.createElement("i");marker.textContent=(page===6?"TMB":"LMR")[action];
  btn.append(label,type,marker);btn.setAttribute("aria-label",positionLabel(side,r,c)+", "+label.textContent);
  btn.setAttribute("aria-pressed",String(!!selected&&selected.r===r&&selected.c===c));
  btn.addEventListener("click",()=>{if(!value)return;setSelection(value);previewPage=page;render();sync();});grid.append(btn);
 }
 renderPreview();sync();
}
$("previewPrev").addEventListener("click",()=>{previewPage=(previewPage+6)%7;render()});
$("previewNext").addEventListener("click",()=>{previewPage=(previewPage+1)%7;render()});
$("previewPause").addEventListener("click",()=>{previewPaused=!previewPaused;renderPreview()});
async function refresh({keepSelection=false}={}){
 const old=selected;clearPreview();caps=await api.capabilities();status=await api.status();records=status.inProgress?[]:await api.readLayer(Number($("layer").value));
 setSelection(keepSelection&&old?records.find(x=>x.r===old.r&&x.c===old.c)||null:null);
 $("currentInterval").textContent=caps.interval+" ms";$("interval").value=caps.interval;$("orientation").value=String(caps.orientation??0);render();}
async function safely(fn,report=say){if(busy)return;busy=true;sync();try{await fn();}catch(e){report(e.message,true);if(api&&!transport.closed){caps=null;status=null;try{caps=await api.capabilities();status=await api.status();}catch{}}}finally{busy=false;sync();}}
async function close(){if(transport){if(!transport.closed)await transport.close();}device=null;transport=null;api=null;setSelection(null);records=[];caps=null;status=null;clearPreview();$("unlockProgress").textContent="";$("currentInterval").textContent="—";$("device").textContent="Disconnected";render();}
$("connect").addEventListener("click",()=>safely(async()=>{
 if(!navigator.hid)throw Error("WebHID unavailable. Use a supported Chromium browser on HTTPS or localhost.");
 if(transport)await close();
 const side=$("side").value;
 const chosen=await navigator.hid.requestDevice({filters:[{vendorId:VID,productId:PID,usagePage:PAGE,usage:USAGE}]});
 if(chosen.length!==1||!matches(chosen[0],side))throw Error("Choose exactly the compatible "+side+" half; no automatic switch.");
 device=chosen[0];transport=new HidTransport(device);
 try{await transport.open();api=new DeckAPI(transport,side);await refresh();}catch(e){await close();throw e;}
 $("device").textContent=device.productName+" · Connected";say(status.unlocked?"This keyboard was already unlocked. Lock it, then unlock here when ready to save.":"Connected. Choose a key to edit its action or OLED label.");
}));
$("disconnect").addEventListener("click",()=>safely(async()=>{
 if(status?.unlocked||status?.inProgress){try{await api.lock();}catch{say("Lock could not be verified. Physically check device state.",true);await close();return}}
 await close();say("Disconnected.");
}));
$("refresh").addEventListener("click",()=>safely(async()=>{await refresh();say("Keyboard refreshed.");}));
$("layer").addEventListener("change",()=>safely(()=>refresh()));$("side").addEventListener("change",()=>{setSelection(null);records=[];clearPreview();render();});
function requestUnlock(area,header=false){
 if(busy||!api||!status||status.unlocked||status.inProgress)return;
 if(header&&area==="integrations"){$("tabKeys")?.click?.();area="keys";}
 if(header){placeUnlock(area);const target=unlockAreas[area];$(target.button)?.focus?.({preventScroll:true});$(target.area)?.scrollIntoView?.({block:"nearest"});}
 let completed=false;return safely(async()=>{
  unlockRequested=true;placeUnlock(area);sync();revealUnlock(area,header);sayUnlock("Press and hold the highlighted keys until unlocked.");
  try{status=await api.unlock(n=>sayUnlock("Keep holding both keys: "+n+" remaining."));}
  catch(e){say("Unlock not completed: "+e.message,true);throw e;}
  finally{unlockRequested=false;}
  completed=true;sayUnlock("Unlocked.");say("Keyboard unlocked.");
  // Same area remains in view. Focus its container for a stable keyboard journey.
  $(unlockAreas[unlockArea].area)?.focus?.({preventScroll:true});
 },error=>sayUnlock(error,true)).then(()=>{if(completed){const target=unlockAreas[unlockArea],host=$(target.area),save=target.save&&$(target.save);host?.scrollIntoView?.({block:"nearest"});if(save&&!save.disabled)save.focus?.({preventScroll:true});}});
}
$("unlock").addEventListener("click",()=>requestUnlock(currentUnlockArea(),true));
for(const [area,target] of Object.entries(unlockAreas))if(target.button)$(target.button).addEventListener("click",()=>{if(area==="interval"||area==="orientation")lastDisplayArea=area;return requestUnlock(area);});
$("lock").addEventListener("click",()=>safely(async()=>{status=await api.lock();sayUnlock("Locked. Lock verified.");},sayUnlock));
$("label").addEventListener("input",()=>{labelEdited=true;sync()});
$("baseAction").addEventListener("change",()=>{if(!isBasic(Number($("baseAction").value))){for(const id of [...mods,"modRight"])$(id).checked=false;}sync();});
for(const id of [...mods,"modRight"])$(id).addEventListener("change",sync);
$("saveKey").addEventListener("click",()=>safely(async()=>{
 const l=Number($("layer").value),{r,c}=selected,code=selectedCode(),desired=code!==null&&code!==selected.keycode&&!labelEdited?"":$("label").value;
 if(!validLabel(desired))throw Error("Invalid label");clearPreview();let record=selected,changedMap=false;
 try{if(code!==null&&code!==record.keycode){record=await api.setMapping(l,r,c,record,code,()=>true);changedMap=true;}if(desired!==record.label)record=await api.setLabel(l,r,c,record,desired,()=>true);
 await refresh({keepSelection:true});say("Key saved and independently verified.");}
 catch(e){try{await refresh({keepSelection:true})}catch{};throw Error((changedMap?"Assignment saved and verified; label or final readback may be incomplete. Review current state before retrying. ":"")+e.message);}
}));
$("saveMapping").addEventListener("click",()=>safely(async()=>{
 const l=Number($("layer").value),{r,c}=selected,code=selectedCode();if(code===null||!assignable(code))throw Error("Choose a supported native action");
 clearPreview();await api.setMapping(l,r,c,selected,code,()=>true);await refresh({keepSelection:true});say("Assignment saved and independently read back. Set the new OLED label.");
}));
$("save").addEventListener("click",()=>safely(async()=>{
 const l=Number($("layer").value),{r,c}=selected;clearPreview();
 await api.setLabel(l,r,c,selected,$("label").value,()=>true);await refresh({keepSelection:true});say("Label saved and independently read back.");
}));
$("saveInterval").addEventListener("click",()=>safely(async()=>{
 clearPreview();await api.setInterval(Number($("interval").value),caps.interval,()=>true);await refresh();say("Interval saved and independently read back.");
}));
$("orientation").addEventListener("change",()=>{lastDisplayArea="orientation";sync()});
$("interval").addEventListener("input",()=>{lastDisplayArea="interval";sync()});
for(const [id,area] of [["interval","interval"],["orientation","orientation"]])$(id).addEventListener("focus",()=>{lastDisplayArea=area});
document.addEventListener?.("macrohelm-tab-change",()=>{if(unlockRequested||status?.inProgress)revealUnlock(currentUnlockArea(),false);sync()});
$("saveOrientation").addEventListener("click",()=>safely(async()=>{clearPreview();const value=Number($("orientation").value);await api.setOrientation(value,caps.orientation,()=>true);await refresh();say(caps.orientation===caps.activeOrientation?"OLED orientation saved and active.":"OLED orientation saved and verified. Disconnect here, then unplug and reconnect USB to apply.");}));
$("exportProfile").addEventListener("click",()=>safely(async()=>{
 clearPreview();$("profileText").value=JSON.stringify(await api.snapshot(),null,2);say("Profile captured: all 84 key assignments, labels and display settings. Download it or include it in a complete backup.");
}));
$("downloadProfile").addEventListener("click",()=>safely(async()=>{
 const p=parseProfile($("profileText").value),url=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)+"\n"],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="macrohelm-"+p.side+"-profile.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}));
$("profileFile").addEventListener("change",()=>safely(async()=>{clearPreview();const f=$("profileFile").files?.[0];if(!f)return;if(f.size>65536)throw Error("Profile file exceeds 64 KiB");$("profileText").value=JSON.stringify(parseProfile(await f.text()),null,2);}));
$("profileText").addEventListener("input",()=>{clearPreview();sync();});
$("profileMode").addEventListener("change",()=>{clearPreview();sync();});
$("previewProfile").addEventListener("click",()=>safely(async()=>{
 clearPreview();const p=parseProfile($("profileText").value,api.side);preview=await api.previewProfile(p,$("profileMode").value);$("profilePreview").textContent=explainDiff(preview);
}));
$("applyProfile").addEventListener("click",()=>safely(async()=>{
 const plan=preview;clearPreview();if(!plan)throw Error("Make a fresh preview first");
  try{
  const result=await api.applyProfile(plan,()=>true);
  const verified="Complete profile independently verified (84 keys + timing). "+result.progress.maps.length+" maps, "+result.progress.labels.length+" labels, "+(result.progress.interval?"1":"0")+" timing writes."+(result.progress.orientation?" OLED orientation stored; reconnect USB to apply.":"");
  try{status=await api.lock();await refresh();$("profilePreview").textContent=verified+" Lock verified.";say("Profile restored, verified and locked.");}
  catch(e){$("profilePreview").textContent=verified+" Lock/read could not be verified. Inspect device lock state after reconnect.";say("Profile verified, but lock/read verification failed. "+e.message,true);}
 }
 catch(e){
  let lock=" Lock state needs checking.";
  if(api?.unlockedHere&&!transport.closed){try{status=await api.lock();lock=" Device re-locked.";}catch{}}
  records=[];setSelection(null);render();$("profilePreview").textContent=e.message+lock+" Read again before further edits.";throw Error(e.message+lock);
 }
}));
 // Best-effort only: pagehide asynchronous HID writes may not complete.
 window.addEventListener?.("pagehide",()=>{if(api?.unlockedHere&&!busy&&!transport.closed)void api.lock().catch(()=>{});});
navigator.hid?.addEventListener("disconnect",e=>{if(e.device===device){transport?.abort(Error("Device unplugged"));clearPreview();say("Device removed. Explicit reconnect required; pending writes and lock state may have unknown outcome.",true);sync();}});
render();
