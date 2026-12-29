import test from "node:test";import assert from "node:assert/strict";import fs from "node:fs/promises";import os from "node:os";import path from "node:path";import {spawnSync} from "node:child_process";import {fileURLToPath} from "node:url";import {positions,schema,hardware} from "../site/configurator/profile.mjs";
const cli=fileURLToPath(new URL("./bundle_cli.mjs",import.meta.url));
test("actual CLI create/inspect/extract, exclusive files and exact native bytes",async()=>{
 const d=await fs.mkdtemp(path.join(os.tmpdir(),"macrohelm-bundle-test-"));
 try{
 const p=path.join(d,"profile.json"),n=path.join(d,"native.vil"),b=path.join(d,"backup.json"),out=path.join(d,"restore.vil");
 const profile={schema,hardware,side:"left",rotationMs:2200,entries:positions().map(x=>({...x,keycode:0,label:""}))};
 const native=JSON.stringify({version:1,uid:"UID",layout:Array.from({length:4},()=>Array.from({length:4},(_,r)=>Array.from({length:6},(_,c)=>r<3||c>=3?"KC_NO":-1))),encoder_layout:[[],[],[],[]],layout_options:0,macro:[[]],vial_protocol:6,via_protocol:9,tap_dance:[],combo:[],key_override:[],alt_repeat_key:[],settings:{}}).replace('"UID"',0x3762258293d65b0en.toString());
 await fs.writeFile(p,JSON.stringify(profile));await fs.writeFile(n,native);
 const run=(...x)=>spawnSync(process.execPath,[cli,...x],{encoding:"utf8"});
 let r=run("create",p,n,b);assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/No action is applied/);
 r=run("inspect",b);assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/84 native codes/);
 r=run("extract",b,"native",out);assert.equal(r.status,0,r.stderr);assert.equal(await fs.readFile(out,"utf8"),native);
 r=run("extract",b,"native",out);assert.notEqual(r.status,0);assert.equal(await fs.readFile(out,"utf8"),native);
 r=run("create",p,n,b);assert.notEqual(r.status,0);
 r=run("extract",b,"host",path.join(d,"host.json"));assert.notEqual(r.status,0);
 }finally{await fs.rm(d,{recursive:true,force:true})}
});

