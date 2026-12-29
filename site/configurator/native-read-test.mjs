import test from "node:test";import assert from "node:assert/strict";
import {readNativeEvidence} from "./native-read.mjs";
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function mock({mutate=false,locked=true,wrongSide=false,echo=false,unterminated=false,badSettings=false}={}){
 let caps=0,macros=0,seen=[];
 const api={side:"left",run:async f=>f(),capsInternal:async()=>{caps++;return {layers:4,slots:21}},statusInternal:async()=>({unlocked:!locked,inProgress:false}),transport:{exchange:async(p,match)=>{
  seen.push(Array.from(p.slice(0,4)));let r=p.slice();
  if(p[0]===0xfe){
   if(p[1]===0){r.fill(0);r.set([6,0,0,0,wrongSide?0xff:0xe,0x5b,0xd6,0x93,0x82,0x25,0x62,0x37])}
   else if(p[1]===0x0d&&p[2]===0){r.fill(0);r.set([1,1,1,1]);r[31]=3}
   else if(p[1]===0x0d&&[1,3,5,7].includes(p[2])){r[0]=0;r.fill(0,1);r[1]=p[2];}
   else if(p[1]===9){r.fill(255);r.set(badSettings?[2,0,1,0]:[1,0,2,0])}
   else if(p[1]===10){r.fill(0);r[1]=p[2]+10}
   else throw Error("Forbidden native command")
  }else if(p[0]===1)r.set([0,9],1);
  else if(p[0]===0x11)r[1]=4;
  else if(p[0]===2&&p[1]===2)r.fill(0,2,6);
  else if(p[0]===0x0c)r[1]=2;
  else if(p[0]===0x0d)r.set([0,32],1);
  else if(p[0]===0x0e){if(p[2]===0)macros++;r.fill(0,4,4+p[3]);if(unterminated)r.fill(65,4,4+p[3]);else if(p[2]===0)r.set([mutate&&macros>1?66:65,0,67,0,88,88],4)}
  else throw Error("Forbidden native command");
  if(echo&&p[0]===0x0e)r=p.slice();
  if(!match(r))throw Error("Mismatched native frame");return r;
 }}};
 return {api,seen};
}
test("exact read-only opcode whitelist and stable snapshots, excludes stale trailing macros",async()=>{const {api,seen}=mock();const x=await readNativeEvidence(api);assert.equal(x.macroHex,"41004300");assert.equal(x.macroCount,2);assert.equal(x.entries.altRepeat[0].length,12);assert.equal(x.settings.length,2);assert.ok(seen.every(p=>[1,2,12,13,14,17,254].includes(p[0])));assert.ok(seen.filter(p=>p[0]===254).every(p=>[0,9,10,13].includes(p[1])));assert.ok(seen.filter(p=>p[0]===254&&p[1]===13).every(p=>[0,1,3,5,7].includes(p[2])))})
test("locked only, mismatched UID or echoed response blocked",async()=>{await assert.rejects(readNativeEvidence(mock({locked:false}).api),/lock/);await assert.rejects(readNativeEvidence(mock({wrongSide:true}).api),/Mismatched/);await assert.rejects(readNativeEvidence(mock({echo:true}).api),/Mismatched/)})
test("unstable snapshot, unterminated macros and malformed settings block",async()=>{await assert.rejects(readNativeEvidence(mock({mutate:true}).api),/changed/);await assert.rejects(readNativeEvidence(mock({unterminated:true}).api),/terminated/);await assert.rejects(readNativeEvidence(mock({badSettings:true}).api),/settings/)})

