import {readFileSync} from "node:fs";import test from "node:test";import assert from "node:assert/strict";import {FakeDevice} from "./fake-device.mjs";import {magic} from "./core.mjs";
class Element {constructor(tag="input"){this.tag=tag;this.children=[];this.listeners={};this.style={};this.dataset={};this.attributes={};this.value="";this.checked=false;this.disabled=false;this.textContent="";this.classList={toggle(){},add(){}}}append(...x){this.children.push(...x)}replaceChildren(...x){this.children=x}querySelectorAll(t){return this.children.filter(x=>x.tag===t)}setAttribute(k,v){this.attributes[k]=v}addEventListener(k,v){this.listeners[k]=v}async fire(k){return await this.listeners[k]?.()}}
test("actual UI per-half saved and active display, legacy gate, reconnect and no extra flash",async()=>{
 const html=readFileSync(new URL("./index.html",import.meta.url),"utf8"),ids=Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1]),els=new Map(ids.map(id=>[id,new Element()]));const el=id=>els.get(id)??null;
 el("side").value="left";el("layer").value="0";el("profileMode").value="labels";
 globalThis.document={getElementById:el,createElement:t=>new Element(t)};globalThis.window={};
 const left=new FakeDevice("left"),right=new FakeDevice("right");let choice=left;
 left.orientation=1;left.active=1;left.orientationWrites=0;
 left.mutate=(r,q)=>{if(q[0]===0xd7&&q[5]===1){r[14]|=2;r[15]=left.orientation;r[16]=left.active}return r};
 const prior=left.sendReport.bind(left);left.sendReport=async(id,b)=>{if(b[0]!==0xd7||b[5]!==6)return prior(id,b);const r=new Uint8Array(32);r.set([...magic,6,0,0]);r.set(b.slice(24,28),24);assert(left.unlocked&&!left.holding);assert.equal(b[6],left.orientation);assert.equal(b[13],0xa0);left.orientation=b[7];left.orientationWrites++;r[8]=left.orientation;r[9]=left.active;queueMicrotask(()=>left.emit(r));};
 Object.defineProperty(globalThis,"navigator",{configurable:true,value:{hid:{addEventListener(){},requestDevice:async()=>[choice]}}});
 const set=globalThis.setTimeout;globalThis.setTimeout=(f,ms,...a)=>set(f,ms===135?0:ms,...a);
 try{
 await import("./app.mjs");assert(el("orientation").disabled);await el("connect").fire("click");assert(!el("orientation").disabled);assert(el("saveOrientation").disabled);assert.match(el("orientationState").textContent,/Saved: 180°; active: 180°/);
 left.holding=true;await el("unlock").fire("click");left.holding=false;assert(!el("orientation").disabled);assert(el("saveOrientation").disabled);
 el("orientation").value="0";await el("orientation").fire("change");assert(!el("saveOrientation").disabled);await el("saveOrientation").fire("click");assert.equal(left.orientationWrites,1);assert.match(el("orientationState").textContent,/Saved: 0°; active: 180°/);assert.match(el("orientationState").textContent,/No flash needed/);
 await el("disconnect").fire("click");assert(!left.opened&&!left.unlocked);left.active=left.orientation;await el("connect").fire("click");assert.match(el("orientationState").textContent,/Saved: 0°; active: 0°/);
 await el("disconnect").fire("click");el("side").value="right";await el("side").fire("change");choice=right;await el("connect").fire("click");assert(el("orientation").disabled);assert.match(el("orientationState").textContent,/does not support/);right.holding=true;await el("unlock").fire("click");right.holding=false;assert(el("orientation").disabled);assert(!el("interval").disabled);assert.equal(right.writes,0);
 await el("disconnect").fire("click");
 }finally{globalThis.setTimeout=set;delete globalThis.document;delete globalThis.window}
});

