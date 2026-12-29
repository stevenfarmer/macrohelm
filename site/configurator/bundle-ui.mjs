import {makeBundle,parseBundle,explainBundle,strictJSON,validateHost,BUNDLE_MAX,NATIVE_MAX,AUDIO_MAX,TOTAL_AUDIO_MAX} from "./bundle.mjs";
import {parseProfile} from "./profile.mjs";
const $=id=>document.getElementById(id);
const desktop=document.documentElement?.dataset?.platform==="desktop";
const say=s=>$("bundleStatus").textContent=s;
let current=null,encoded=null,busy=false,generation=0,runGeneration=0;
function reset(){generation++;current=null;encoded=null;$("bundleDownload").disabled=true;$("bundleExtractNative").disabled=true;$("bundleStageProfile").disabled=true;$("bundleExtractHost").disabled=true;$("bundleAudioDownload").disabled=true;$("bundleAudioSelect").replaceChildren();say("No validated bundle. No writes made.");}
const file=async(id,limit,required=true)=>{const f=$(id).files?.[0];if(!f){if(required)throw Error("Select required "+id+" file.");return null}if(!f.size||f.size>limit)throw Error("File exceeds limit or is empty.");return new Uint8Array(await f.arrayBuffer())};
const text=b=>new TextDecoder("utf-8",{fatal:true}).decode(b);
function download(bytes,name,type="application/octet-stream"){const u=URL.createObjectURL(new Blob([bytes],{type})),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function show(x,source){if(runGeneration!==generation)throw Error("File selection changed; validate again");current=x;say(explainBundle(x));$("bundleExtractNative").disabled=false;$("bundleStageProfile").disabled=false;$("bundleExtractHost").disabled=!x.host;
 for(const a of x.audio){const o=document.createElement("option");o.value=a.alias;o.textContent=a.alias+" ("+Math.round(a.format.seconds)+"s)";$("bundleAudioSelect").append(o)}$("bundleAudioDownload").disabled=!x.audio.length;$("bundleDownload").disabled=!source;encoded=source;}
async function run(fn){if(busy)return;busy=true;reset();runGeneration=generation;try{await fn()}catch(e){say("Bundle rejected: "+e.message+". No writes made.")}finally{busy=false}}
$("bundleCreate").addEventListener("click",()=>run(async()=>{
 const useCaptured=$("bundleUseCaptured")?.checked,capturedText=useCaptured?$("profileText").value:null;const profile=parseProfile(useCaptured?capturedText:text(await file("bundleProfileFile",65536))),native=await file("bundleNativeFile",NATIVE_MAX);
 const h=desktop?await file("bundleHostFile",65536,false):null,host=h?validateHost(strictJSON(text(h),65536)):null;
 const selected=desktop?[...($("bundleAudioFiles").files??[])]:[];if(selected.length&&!$("bundleIncludeAudio").checked)throw Error("Opt in to embedding selected audio first");
 if(selected.length>16||selected.reduce((n,f)=>n+f.size,0)>TOTAL_AUDIO_MAX)throw Error("Audio total limit exceeded"); const audio=[];for(const f of selected){if(f.size>AUDIO_MAX||!f.name.toLowerCase().endsWith(".wav"))throw Error("Only bounded PCM WAV audio");audio.push({alias:f.name.slice(0,-4),bytes:new Uint8Array(await f.arrayBuffer())})}
 const bundle=await makeBundle(profile,native,host,audio,{includeAudio:desktop&&$("bundleIncludeAudio").checked});
 if(useCaptured&&capturedText!==$("profileText").value)throw Error("Captured profile changed; prepare backup again");const json=JSON.stringify(bundle);show(await parseBundle(json),json);
}));
$("bundleOpen").addEventListener("click",()=>run(async()=>{const b=await file("bundleFile",BUNDLE_MAX);show(await parseBundle(text(b)),null)}));
$("bundleUseCaptured")?.addEventListener("change",reset);
for(const id of ["bundleProfileFile","bundleNativeFile","bundleHostFile","bundleAudioFiles","bundleIncludeAudio","bundleFile"])$(id).addEventListener("change",reset);
$("bundleDownload").addEventListener("click",()=>{if(current&&encoded)download(encoded,"macrohelm-"+current.profile.side+".bundle.json","application/json")});
$("bundleExtractNative").addEventListener("click",()=>{if(current)download(current.native,"macrohelm-"+current.profile.side+".vil","application/json")});
$("bundleExtractHost").addEventListener("click",()=>{if(desktop&&current?.host)download(JSON.stringify(current.host,null,2),"macrohelm-portable-intents.json","application/json")});
$("bundleStageProfile").addEventListener("click",()=>{if(!current)return;$("profileText").value=JSON.stringify(current.profile,null,2);$("profileMode").value="labels";$("profileText").dispatchEvent(new Event("input"));$("profileMode").dispatchEvent(new Event("change"));say(explainBundle(current)+"\nProfile staged for review (labels + display settings). Restoring still requires device preview and explicit apply after Vial restore.");$("previewProfile").scrollIntoView({block:"center"})});
$("bundleAudioDownload").addEventListener("click",()=>{const a=current?.audio.find(x=>x.alias===$("bundleAudioSelect").value);if(desktop&&a)download(a.bytes,a.alias+".wav","audio/wav")});reset();



