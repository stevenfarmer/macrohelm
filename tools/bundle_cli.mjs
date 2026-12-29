#!/usr/bin/env node
// Shared, local-only bundle CLI. No HID, runtime, network or execution.
import fs from "node:fs/promises";
import {makeBundle,parseBundle,explainBundle,strictJSON,validateHost,BUNDLE_MAX,NATIVE_MAX,AUDIO_MAX,TOTAL_AUDIO_MAX} from "../site/configurator/bundle.mjs";
import {parseProfile} from "../site/configurator/profile.mjs";
const read=async(p,limit)=>{const h=await fs.open(p,"r");try{const s=await h.stat();if(!s.isFile()||s.size<=0||s.size>limit)throw Error("Invalid file or size");const b=Buffer.alloc(s.size+1);const {bytesRead}=await h.read(b,0,b.length,0);if(bytesRead!==s.size)throw Error("File changed during read");return new Uint8Array(b.subarray(0,bytesRead))}finally{await h.close()}};
const text=b=>new TextDecoder("utf-8",{fatal:true}).decode(b);
const out=(p,b)=>fs.writeFile(p,b,{flag:"wx",mode:0o600});
const usage="bundle_cli.mjs create PROFILE.json NATIVE.vil OUTPUT.bundle.json [--host HOST.json] [--include-audio ALIAS=CLIP.wav ...]\n  inspect BUNDLE.json\n  extract BUNDLE.json native|profile|host OUTPUT\n  extract BUNDLE.json audio ALIAS OUTPUT";
export async function main(args){
 const [cmd,...rest]=args;if(cmd==="create"){
  const [profile,native,dest,...opts]=rest;if(!profile||!native||!dest)throw Error(usage);let host=null,audio=[],total=0,includeAudio=false;
  for(let i=0;i<opts.length;i++){const k=opts[i];if(k==="--host"&&!host){if(!opts[++i])throw Error(usage);host=validateHost(strictJSON(text(await read(opts[i],65536)),65536));}
   else if(k==="--include-audio"){includeAudio=true;const a=opts[++i],eq=a?.indexOf("=")??-1;if(eq<=0||audio.length>=16)throw Error(usage);const alias=a.slice(0,eq);const bytes=await read(a.slice(eq+1),AUDIO_MAX);total+=bytes.length;if(total>TOTAL_AUDIO_MAX)throw Error("Audio exceeds total size");audio.push({alias,bytes});}
   else throw Error(usage);
  }
  const b=await makeBundle(parseProfile(text(await read(profile,65536))),await read(native,NATIVE_MAX),host,audio,{includeAudio});const json=JSON.stringify(b);const checked=await parseBundle(json);await out(dest,json+"\n");console.log(explainBundle(checked));return;
 }
 if(cmd==="inspect"&&rest.length===1){console.log(explainBundle(await parseBundle(text(await read(rest[0],BUNDLE_MAX)))));return}
 if(cmd==="extract"&&(rest.length===3||rest.length===4)){
   const [src,kind,...v]=rest;const x=await parseBundle(text(await read(src,BUNDLE_MAX)));let b,dest;
   if(kind==="native"&&v.length===1){b=x.native;[dest]=v}
   else if(kind==="profile"&&v.length===1){b=JSON.stringify(x.profile,null,2)+"\n";[dest]=v}
   else if(kind==="host"&&v.length===1&&x.host){b=JSON.stringify(x.host,null,2)+"\n";[dest]=v}
   else if(kind==="audio"&&v.length===2){const a=x.audio.find(z=>z.alias===v[0]);if(!a)throw Error("Audio alias not present");b=a.bytes;dest=v[1]}
   else throw Error(usage);
   await out(dest,b);console.log("Extracted selected payload only. No device/host actions performed.");return;
 }
 throw Error(usage);
}
if(process.argv[1]&&new URL(import.meta.url).pathname.endsWith("/bundle_cli.mjs"))main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1});

