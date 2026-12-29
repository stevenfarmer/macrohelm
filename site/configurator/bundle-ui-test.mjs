import test from "node:test";import assert from "node:assert/strict";import fs from "node:fs/promises";import {positions,schema,hardware} from "./profile.mjs";
test("actual backup UI event handlers stage only after validated preview; opening a bundle never writes",async()=>{
 const html=await fs.readFile(new URL("./index.html",import.meta.url),"utf8"),ids=[...html.matchAll(/id="([^"]+)"/g)].map(x=>x[1]);const els=new Map(ids.map(id=>[id,{id,listeners:{},disabled:false,value:"",files:[],textContent:"",checked:false,children:[],addEventListener(k,f){this.listeners[k]=f},replaceChildren(){this.children=[]},append(x){this.children.push(x)},dispatchEvent(e){this.listeners[e.type]?.(e)},scrollIntoView(){}}]));
 let downloads=[],releases=[];const realURL=globalThis.URL;
 globalThis.document={getElementById:id=>els.get(id),createElement:tag=>({tag,click(){downloads.push(this.download)}})};
 const oldCreate=URL.createObjectURL,oldRevoke=URL.revokeObjectURL;URL.createObjectURL=b=>{downloads.push(b);return "blob:test"};URL.revokeObjectURL=u=>releases.push(u);
 const $=id=>els.get(id);
 const profile={schema,hardware,side:"left",rotationMs:2200,entries:positions().map(x=>({...x,keycode:0,label:""}))};
 const native=JSON.stringify({version:1,uid:"UID",layout:Array.from({length:4},()=>Array.from({length:4},(_,r)=>Array.from({length:6},(_,c)=>r<3||c>=3?"KC_NO":-1))),encoder_layout:[[],[],[],[]],layout_options:0,macro:[[]],vial_protocol:6,via_protocol:9,tap_dance:[],combo:[],key_override:[],alt_repeat_key:[],settings:{}}).replace('"UID"',0x3762258293d65b0en.toString());
 const f=s=>{const b=new TextEncoder().encode(s);return {size:b.length,arrayBuffer:async()=>b.buffer}};
 try{
 await import("./bundle-ui.mjs");assert.equal($("bundleDownload").disabled,true);
 $("bundleProfileFile").files=[f(JSON.stringify(profile))];$("bundleNativeFile").files=[f(native)];
 await $("bundleCreate").listeners.click();assert.equal($("bundleDownload").disabled,false);assert.match($("bundleStatus").textContent,/No action is applied/);
 $("bundleDownload").listeners.click();const blob=downloads.find(x=>x instanceof Blob);assert.ok(blob);const encoded=await blob.text();
 $("bundleFile").files=[f(encoded)];$("bundleFile").listeners.change();await $("bundleOpen").listeners.click();
 assert.equal($("bundleDownload").disabled,true);assert.equal($("bundleExtractNative").disabled,false);assert.equal($("profileText").value,"");
 $("bundleStageProfile").listeners.click();assert.deepEqual(JSON.parse($("profileText").value),profile);assert.equal($("profileMode").value,"labels");
 $("bundleExtractNative").listeners.click();assert.equal(await downloads.filter(x=>x instanceof Blob).at(-1).text(),native);
 $("bundleFile").files=[f('{"schema":"bad"}')];$("bundleFile").listeners.change();await $("bundleOpen").listeners.click();
 assert.match($("bundleStatus").textContent,/rejected/);assert.equal($("bundleExtractNative").disabled,true);assert.equal($("bundleStageProfile").disabled,true);
 }finally{URL.createObjectURL=oldCreate;URL.revokeObjectURL=oldRevoke;delete globalThis.document}
});

