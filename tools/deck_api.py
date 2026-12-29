"""MacroHelm local configuration SDK/CLI. No HTTP server, global key capture, or host actions."""
from __future__ import annotations
import argparse, functools, json, secrets, sys, threading, time
from pathlib import Path
from profile_model import SCHEMA,ORIENTATION_SCHEMA,HARDWARE,SIDES,assignable,valid_label,positions,validate,diff,strict_json
MAGIC=b"\xd7CDK\x01"
VID,PID,PAGE,USAGE=0xFEED,0xC032,0xFF60,0x61
SERIALS=("vial:f64c2b3c-L","vial:f64c2b3c-R")
PRODUCTS=("Corne Classic Deck Left (dev)","Corne Classic Deck Right (dev)")
STATUS={1:"unknown operation (no native-write fallback)",2:"invalid layer or position",3:"locked, keys held/not yet stable, or input unsafe; release, reread and reconfirm",4:"write rejected or partial storage failure; reread before retry"}
def need(b,m):
 if not b:raise RuntimeError(m)
def valid_position(l,r,c): return all(type(x) is int for x in (l,r,c)) and (l,r,c) in positions()
def frame(*data):return bytes(data)+bytes(32-len(data))
def packet(op,l=0,r=0,c=0,code=0,label="",interval=None,nonce=None,new_code=None,side=None,orientation=None,expected_orientation=None):
 if op not in (1,2,3,4,5,6): raise ValueError("operation")
 if op in (2,3,5) and not valid_position(l,r,c): raise ValueError("position")
 if type(code)is not int or not 0<=code<=65535: raise ValueError("keycode")
 b=bytearray(32);b[:5]=MAGIC;b[5]=op
 if op in (2,3,5):b[6:11]=bytes((l,r,c,code&255,code>>8))
 if op in (2,3):
  if not valid_label(label): raise ValueError("label must be 0-12 printable ASCII chars")
  b[11]=len(label);b[12:12+len(label)]=label.encode("ascii")
 if op==5:
  if not assignable(new_code) or side not in (0,1):raise ValueError("unsupported guarded native action or side")
  b[11:13]=new_code.to_bytes(2,"little");b[13]=0xA0|side
 if op==4:
  if type(interval)is not int or not 800<=interval<=10000:raise ValueError("interval")
  b[6:8]=interval.to_bytes(2,"little")
 if op==6:
  if type(orientation)is not int or orientation not in (0,1) or type(expected_orientation)is not int or expected_orientation not in (0,1) or side not in (0,1):raise ValueError("invalid OLED orientation or side")
  b[6]=expected_orientation;b[7]=orientation;b[13]=0xA0|side
 if op not in (5,6):b[31]=0x5a
 b[24:28]=(secrets.randbits(32) if nonce is None else nonce).to_bytes(4,"little")
 return bytes(b)
def parse(req,resp,side):
 if len(resp)==33 and resp[0]==0:resp=resp[1:]
 if len(resp)!=32 or resp==req or resp[31]!=0 or resp[:6]!=req[:6] or resp[24:28]!=req[24:28] or resp[7]!=side:raise ValueError("mismatched frame; reconnect required")
 if resp[6]:raise RuntimeError(STATUS.get(resp[6],f"status {resp[6]}"))
 op=req[5]
 if op==1:
  if tuple(resp[8:11])!=(4,21,12) or resp[11] not in (0,1):raise ValueError("unexpected capabilities")
  interval=int.from_bytes(resp[12:14],"little")
  if not 800<=interval<=10000:raise ValueError("invalid interval")
  value={"side":side,"layers":4,"slots":21,"label_max":12,"portable_ready":bool(resp[11]),"rotation_ms":interval,"guarded_mapping":bool(resp[14]&1)}
  if resp[14]&2:
   if resp[15] not in (0,1) or resp[16] not in (0,1):raise ValueError("malformed orientation capability")
   value.update(orientation=resp[15],active_orientation=resp[16])
  return value
 if op in (2,3,5):
  n=resp[10]
  if n>12 or any(not 32<=x<=126 for x in resp[11:11+n]):raise ValueError("malformed label")
  return {"keycode":int.from_bytes(resp[8:10],"little"),"label":resp[11:11+n].decode("ascii")}
 if op==6:
  if resp[8] not in (0,1) or resp[9] not in (0,1):raise ValueError("malformed orientation response")
  return dict(orientation=resp[8],active_orientation=resp[9])
 v=int.from_bytes(resp[8:10],"little")
 if not 800<=v<=10000:raise ValueError("interval readback")
 return {"rotation_ms":v}
def serial(fn):
 @functools.wraps(fn)
 def run(self,*a,**kw):
  need(self._mutex.acquire(blocking=False),"Another configuration operation is running")
  try:return fn(self,*a,**kw)
  finally:self._mutex.release()
 return run
class ProfileApplyError(RuntimeError):
 def __init__(self,cause,verified,attempted):
  self.verified,self.attempted=verified,attempted
  super().__init__(f"Profile stopped: verified {len(verified['maps'])} map(s), {len(verified['labels'])} label(s), timing={verified['interval']}, orientation={verified.get('orientation','not supported')}. Last attempted: {attempted or 'none'} (may be partial). Reconnect, reread and preview; no automatic rollback/retry. {cause}")
class Deck:
 def __init__(self,exchange,side,sleep=time.sleep):
  if side not in (0,1):raise ValueError("explicit side required")
  self.exchange,self.side,self.sleep=exchange,side,sleep;self.unlocked_here=False;self.closed=False;self._mutex=threading.RLock()
 def abort(self):
  self.closed=True;self.unlocked_here=False
  transport=getattr(self.exchange,"__self__",None)
  if hasattr(transport,"close"):transport.close()
 def raw(self,req,match):
  need(not self.closed,"Connection closed; reconnect")
  try:
   raw=bytes(self.exchange(req))
   if len(raw)==33 and raw[0]==0:raw=raw[1:]
   if len(raw)!=32 or not match(raw):raise ValueError("Unexpected or stale HID response; reconnect")
   return raw
  except Exception:self.abort();raise
 def _call(self,op,**kw):
  a=packet(op,**kw);r=self.raw(a,lambda b:b!=a and b[31]==0 and b[:6]==a[:6] and b[24:28]==a[24:28] and b[7]==self.side)
  try:return parse(a,r,self.side)
  except ValueError:self.abort();raise
 @serial
 def caps(self):return self._call(1)
 @serial
 def status(self):
  b=self.raw(frame(0xfe,5),lambda r:r[0]<=1 and r[1]<=1 and r[2:6]==bytes([0,0,0,1]) and r[6:]==bytes([255])*26)
  return {"unlocked":bool(b[0]),"inProgress":bool(b[1])}
 def command(self,op):return self.raw(frame(0xfe,op),lambda r:r==frame(0xfe,op))
 @serial
 def unlock(self,progress=lambda n:None):
  self.caps();st=self.status();need(not st["unlocked"] and not st["inProgress"],"Already unlocked/pending: lock separately and physically unlock here")
  self.command(6)
  for _ in range(120):
   self.sleep(.135);r=self.raw(frame(0xfe,7),lambda b:b[0]<=1 and b[1]<=1 and b[2]<=50 and b[3:]==bytes(29));progress(r[2])
   if r[0]==1 and r[1]==0:
    st=self.status();need(st["unlocked"] and not st["inProgress"],"Unlock not confirmed");self.unlocked_here=True;return st
   need(r[0]==0 and r[1]==1,"Physical unlock did not progress")
  raise RuntimeError("Physical unlock not confirmed; reconnect")
 @serial
 def lock(self):
  self.unlocked_here=False;self.command(8);st=self.status();need(not st["unlocked"] and not st["inProgress"],"Lock not confirmed; reconnect");return st
 def readable(self):
  self.caps();need(not self.status()["inProgress"],"Unlock in progress")
 def ensure_write(self,mapping=False):
  caps=self.caps();st=self.status();need(self.unlocked_here and st["unlocked"] and not st["inProgress"],"Physical unlock required in this connection")
  if mapping:need(caps["guarded_mapping"] and caps["portable_ready"],"Guarded mapping unavailable or input not ready. Old firmware requires stock Vial for assignment.")
 def record(self,l,r,c):return self._call(2,l=l,r=r,c=c)
 def verified(self,l,r,c):
  v=self.record(l,r,c);b=self.raw(frame(4,l,r,c),lambda b:b[:4]==bytes((4,l,r,c)) and b[6:]==bytes(26))
  need(int.from_bytes(b[4:6],"big")==v["keycode"],"Native read disagrees with label record; reread and close other clients");return v
 @serial
 def get_label(self,l,r,c):
  self.readable();return self.record(l,r,c)
 @serial
 def get_mapping(self,l,r,c):
  self.readable();return self.verified(l,r,c)
 def write_label(self,l,r,c,expected,label):
  self.ensure_write();need(self.record(l,r,c)==expected,"Key or label changed; reread")
  new=self._call(3,l=l,r=r,c=c,code=expected["keycode"],label=label)
  need(new=={"keycode":expected["keycode"],"label":label} and self.record(l,r,c)==new,"Label readback mismatch; do not retry blindly");return new
 @serial
 def set_label(self,l,r,c,code,label,apply=False,expected_label=None):
  packet(3,l=l,r=r,c=c,code=code,label=label)
  old=self.get_label(l,r,c)
  need(old["keycode"]==code and (expected_label is None or old["label"]==expected_label),"Map or label changed; reread before editing")
  if not apply:return {"old":old,"proposed":{"keycode":code,"label":label},"applied":False}
  need(expected_label is not None,"Explicit expected label is required to write")
  return {"applied":True,**self.write_label(l,r,c,old,label)}
 def write_mapping(self,l,r,c,expected,keycode):
  need(assignable(keycode),"Unsupported native action; use stock Vial")
  self.ensure_write(True);need(self.verified(l,r,c)==expected,"Mapping or label changed; reread")
  if keycode==expected["keycode"]:return expected
  v=self._call(5,l=l,r=r,c=c,code=expected["keycode"],new_code=keycode,side=self.side)
  need(v=={"keycode":keycode,"label":""} and self.verified(l,r,c)==v,"Mapping readback mismatch; do not retry blindly");return v
 @serial
 def set_mapping(self,l,r,c,code,keycode,apply=False,expected_label=None):
  packet(5,l=l,r=r,c=c,code=code,new_code=keycode,side=self.side)
  old=self.get_mapping(l,r,c)
  need(old["keycode"]==code and (expected_label is None or old["label"]==expected_label),"Mapping or label changed; reread")
  if not apply:return {"old":old,"proposed":{"keycode":keycode,"label":"" if old["keycode"]!=keycode else old["label"]},"applied":False}
  need(expected_label is not None,"Explicit expected label is required to write")
  return {"applied":True,**self.write_mapping(l,r,c,old,keycode)}
 def write_interval(self,ms,expected):
  self.ensure_write();need(self.caps()["rotation_ms"]==expected,"Interval changed; reread")
  v=self._call(4,interval=ms);need(v["rotation_ms"]==ms and self.caps()["rotation_ms"]==ms,"Interval readback mismatch");return v
 @serial
 def set_interval(self,ms,apply=False,expected=None):
  packet(4,interval=ms);old=self.caps()["rotation_ms"]
  need(expected is None or old==expected,"Interval changed; reread")
  if not apply:return {"old":old,"proposed":ms,"applied":False}
  need(expected is not None,"Explicit expected interval required to write")
  return {"applied":True,**self.write_interval(ms,old)}
 @serial
 def get_layout(self,l):
  if type(l)is not int or not 0<=l<4:raise ValueError("Invalid layer")
  self.readable();return [{"row":r,"col":c,**self.verified(l,r,c)} for ll,r,c in positions() if ll==l]
 def write_orientation(self,value,expected):
  self.ensure_write();old=self.caps();need(old.get("orientation")==expected,"OLED orientation changed or unavailable; reread")
  r=self._call(6,orientation=value,expected_orientation=expected,side=self.side);need(r==dict(orientation=value,active_orientation=old["active_orientation"]),"OLED orientation response mismatch; reread")
  rb=self.caps();need(rb.get("orientation")==value and rb.get("active_orientation")==old["active_orientation"],"OLED orientation readback mismatch; no automatic retry");return rb
 @serial
 def set_orientation(self,value,expected,apply=False):
  packet(6,orientation=value,expected_orientation=expected,side=self.side);old=self.caps();need(old.get("orientation")==expected,"OLED orientation changed or unavailable; reread")
  if not apply:return dict(old=expected,proposed=value,requiresReconnect=value!=old["active_orientation"],applied=False)
  return dict(applied=True,**self.write_orientation(value,expected))
 @serial
 def snapshot_pass(self):
  first=self.caps();need(not self.status()["inProgress"],"Unlock in progress")
  entries=[dict(l=l,r=r,c=c,**self.verified(l,r,c)) for l,r,c in positions()]
  last=self.caps();need(first["rotation_ms"]==last["rotation_ms"] and first.get("orientation")==last.get("orientation") and first.get("active_orientation")==last.get("active_orientation") and not self.status()["inProgress"],"Device changed during read")
  profile=dict(schema=ORIENTATION_SCHEMA if "orientation" in last else SCHEMA,hardware=HARDWARE,side=SIDES[self.side],rotationMs=last["rotation_ms"],entries=entries)
  if "orientation" in last:profile["orientation"]=last["orientation"]
  return validate(profile,SIDES[self.side])
 @serial
 def snapshot(self):
  a,b=self.snapshot_pass(),self.snapshot_pass();need(a==b,"Device changed during full snapshot; close other clients and reread");return b
 @serial
 def preview_profile(self,target,mode="labels"):
  checked=validate(target,SIDES[self.side]);return diff(self.snapshot(),checked,mode,self.caps()["guarded_mapping"])
 @serial
 def apply_profile(self,preview,confirm):
  target=validate(preview["target"],SIDES[self.side]);expected=validate(preview["current"],SIDES[self.side]);mode=preview["mode"]
  current=self.snapshot();need(current==expected,"Device changed since preview; make a fresh preview")
  plan=diff(current,target,mode,self.caps()["guarded_mapping"]);need(not plan["blocked"],plan["blocked"]);target=plan["target"]
  need(callable(confirm) and confirm(plan),"Profile apply cancelled")
  self.ensure_write(bool(plan["maps"]));need(self.snapshot()==expected,"Device changed during confirmation; make a fresh preview")
  progress=dict(maps=[],labels=[],interval=False);attempted=None
  if "orientation" in plan:progress["orientation"]=False
  try:
   for item in plan["maps"]:
    a,b=item["from"],item["to"];l,r,c=(b[k] for k in ("l","r","c"));attempted=f"map L{l} r{r} c{c}"
    self.write_mapping(l,r,c,{"keycode":a["keycode"],"label":a["label"]},b["keycode"]);progress["maps"].append(dict(l=l,r=r,c=c));attempted=None
   restored=self.snapshot()
   need(all(a["keycode"]==b["keycode"] for a,b in zip(restored["entries"],target["entries"])),"All 84 native keycodes must match before label writes")
   need(all(a["label"]==(o["label"] if o["keycode"]==b["keycode"] else "") for a,b,o in zip(restored["entries"],target["entries"],expected["entries"])),"Labels changed during restore; preview again")
   for a,b in zip(restored["entries"],target["entries"]):
    if a["label"]==b["label"]:continue
    l,r,c=(b[k] for k in ("l","r","c"));attempted=f"label L{l} r{r} c{c}"
    self.write_label(l,r,c,{"keycode":a["keycode"],"label":a["label"]},b["label"]);progress["labels"].append(dict(l=l,r=r,c=c));attempted=None
   if plan["interval"]:
    attempted="rotation interval";self.write_interval(target["rotationMs"],expected["rotationMs"]);progress["interval"]=True;attempted=None
   if plan.get("orientation"):
    attempted="OLED orientation";self.write_orientation(target["orientation"],expected["orientation"]);progress["orientation"]=True;attempted=None
   final=self.snapshot();need(final==target,"Final profile readback differs; inspect device");return dict(verified=True,progress=progress,profile=final)
  except Exception as e:raise ProfileApplyError(e,progress,attempted) from e
class HidTransport:
 def __init__(self,serial):
  import hid
  if serial not in SERIALS:raise ValueError("explicit supported device serial required")
  side=SERIALS.index(serial)
  ds=[d for d in hid.enumerate(VID,PID) if d["serial_number"]==serial and d["product_string"]==PRODUCTS[side] and d["usage_page"]==PAGE and d["usage"]==USAGE]
  if len(ds)!=1:raise RuntimeError("expected exactly one matching vendor HID endpoint")
  self.dev=hid.Device(path=ds[0]["path"]);self.side=side;self._lock=threading.Lock()
 def close(self):
  if self.dev:self.dev.close();self.dev=None
 def exchange(self,req):
  need(self.dev is not None,"closed; reconnect")
  need(self._lock.acquire(blocking=False),"Another HID request in flight")
  try:
   if self.dev.write(b"\0"+req)!=33:raise RuntimeError("short HID write")
   raw=bytes(self.dev.read(33,timeout=1500))
   if len(raw)==33 and raw[0]==0:raw=raw[1:]
   if len(raw)!=32:raise RuntimeError("Unexpected response length or timeout")
   return raw
  except Exception:self.close();raise
  finally:self._lock.release()
def read_json(path,limit=65536):
 p=Path(path)
 with p.open("rb") as f:raw=f.read(limit+1)
 if len(raw)>limit:raise ValueError("File is too large")
 return strict_json(raw.decode("utf-8"))
def main(argv=None):
 a=argparse.ArgumentParser(description=__doc__);a.add_argument("--serial",required=True,choices=SERIALS);s=a.add_subparsers(dest="op",required=True)
 s.add_parser("caps");s.add_parser("lock");p=s.add_parser("layout");p.add_argument("layer",type=int)
 p=s.add_parser("get");p.add_argument("layer",type=int);p.add_argument("row",type=int);p.add_argument("col",type=int)
 for n in ("set-label","set-key"):
  p=s.add_parser(n);p.add_argument("layer",type=int);p.add_argument("row",type=int);p.add_argument("col",type=int);p.add_argument("--expect-keycode",required=True,type=lambda x:int(x,0));p.add_argument("--expect-label")
  if n=="set-label":p.add_argument("--label",required=True)
  else:p.add_argument("--keycode",required=True,type=lambda x:int(x,0))
  p.add_argument("--apply",action="store_true")
 p=s.add_parser("interval");p.add_argument("ms",type=int);p.add_argument("--expect",type=int);p.add_argument("--apply",action="store_true")
 p=s.add_parser("orientation");p.add_argument("value",type=int,choices=(0,1));p.add_argument("--expect",required=True,type=int,choices=(0,1));p.add_argument("--apply",action="store_true")
 p=s.add_parser("profile-export");p.add_argument("--output")
 p=s.add_parser("profile-preview");p.add_argument("profile_file");p.add_argument("--mode",choices=("labels","native"),default="labels");p.add_argument("--output")
 p=s.add_parser("profile-apply");p.add_argument("preview_file");p.add_argument("--apply",action="store_true",required=True)
 o=a.parse_args(argv)
 # Reject invalid / unapproved writes BEFORE opening the target device.
 if o.op in ("set-label","set-key") and o.apply and o.expect_label is None:a.error("--apply requires --expect-label from a recent read")
 if o.op=="interval" and o.apply and o.expect is None:a.error("--apply requires --expect from a recent read")
 profile=None
 if getattr(o,"output",None) and Path(o.output).exists():a.error("Output already exists; refusing to overwrite backup or preview")
 if o.op=="profile-preview":profile=validate(read_json(o.profile_file),SIDES[SERIALS.index(o.serial)])
 if o.op=="profile-apply":
  profile=read_json(o.preview_file,131072);validate(profile["current"],SIDES[SERIALS.index(o.serial)]);validate(profile["target"],SIDES[SERIALS.index(o.serial)])
  if profile["mode"] not in ("labels","native"):a.error("Invalid preview restore mode")
 t=HidTransport(o.serial);d=Deck(t.exchange,t.side);unlock_attempted=False
 def phys_unlock():
  nonlocal unlock_attempted
  unlock_attempted=True
  print("Hold both "+("leftmost" if d.side==0 else "rightmost")+" keys on top row of chosen half; release after unlock.",file=sys.stderr,flush=True)
  d.unlock(lambda n:print(f"Unlock remaining: {n}",file=sys.stderr,flush=True))
  print("Release both keys now; waiting one second before guarded write.",file=sys.stderr,flush=True);time.sleep(1.0)
 try:
  d.caps()
  if o.op=="caps":v=d.caps()
  elif o.op=="lock":v=d.lock()
  elif o.op=="layout":v=d.get_layout(o.layer)
  elif o.op=="get":v=d.get_mapping(o.layer,o.row,o.col)
  elif o.op in ("set-label","set-key"):
   method=d.set_label if o.op=="set-label" else d.set_mapping
   args=(o.layer,o.row,o.col,o.expect_keycode,o.label if o.op=="set-label" else o.keycode)
   v=method(*args,False,o.expect_label)
   if o.apply:phys_unlock();v=method(*args,True,o.expect_label)
  elif o.op=="interval":
   v=d.set_interval(o.ms,False,o.expect)
   if o.apply:phys_unlock();v=d.set_interval(o.ms,True,o.expect)
  elif o.op=="orientation":
   v=d.set_orientation(o.value,o.expect,False)
   if o.apply:phys_unlock();v=d.set_orientation(o.value,o.expect,True)
  elif o.op=="profile-export":v=d.snapshot()
  elif o.op=="profile-preview":v=d.preview_profile(profile,o.mode)
  else:
   actual=d.preview_profile(profile["target"],profile["mode"]);need(not actual["blocked"],actual["blocked"]);need(actual["current"]==validate(profile["current"]),"Preview stale; generate again")
   phys_unlock();v=d.apply_profile(profile,lambda p:True)
  if getattr(o,"output",None):
   with Path(o.output).open("x",encoding="utf-8") as out:json.dump(v,out,indent=2)
  print(json.dumps(v,indent=2))
 finally:
  if d.unlocked_here:
   try:d.lock()
   except Exception as e:print("Lock could not be verified: physically inspect device state. "+str(e),file=sys.stderr)
  elif unlock_attempted:print("Session ended before lock could be verified. Inspect device lock state after reconnect.",file=sys.stderr)
  t.close()
if __name__=="__main__":main()
