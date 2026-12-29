import unittest
from deck_api import packet,parse,Deck,ProfileApplyError,frame
from profile_model import assignable,validate,parse as parse_profile
class Fake:
 def __init__(self,side=0,guarded=True):self.side=side;self.guarded=guarded;self.unlocked=False;self.pending=False;self.holding=False;self.armed=True;self.ms=2200;self.counter=50;self.map={};self.writes=0;self.maps=0;self.labels=0;self.intervals=0;self.commands=[];self.mutate=lambda q,r:r
 def get(self,l,r,c):return self.map.get((l,r,c),{"keycode":104,"label":""})
 def __call__(self,q):
  self.commands.append(q);r=bytearray(32)
  if q[0]==0xfe:
   op=q[1]
   if op==5:r[:]=bytes([self.unlocked,self.pending,0,0,0,1])+bytes([255])*26
   elif op==6:self.pending=True;self.counter=50;r[:]=frame(0xfe,6)
   elif op==7:
    if self.pending and self.holding:
     self.counter-=1
     if self.counter==0:self.unlocked=True;self.pending=False
    else:self.counter=50
    r[:3]=bytes([self.unlocked,self.pending,self.counter])
   elif op==8:self.unlocked=False;r[:]=frame(0xfe,8)
  elif q[0]==4:
   r[:4]=q[:4];r[4:6]=self.get(*q[1:4])["keycode"].to_bytes(2,"big")
  else:
   assert q[0]==0xd7,"Do not transmit stock native write";r[:6]=q[:6];r[24:28]=q[24:28];r[7]=self.side
   op=q[5]
   if op==1:r[8:15]=bytes([4,21,12,self.armed,self.ms&255,self.ms>>8,self.guarded])
   elif op in (2,3,5):
    pos=tuple(q[6:9]);v=self.get(*pos);kc=int.from_bytes(q[9:11],"little")
    if op!=2:
     if not self.unlocked or self.holding or self.pending or (op==5 and not self.armed):r[6]=3;return bytes(r)
     if kc!=v["keycode"]:r[6]=4;return bytes(r)
     if op==3:
      self.writes+=1;self.labels+=1;v=dict(keycode=kc,label=q[12:12+q[11]].decode("ascii"));self.map[pos]=v
     else:
      new=int.from_bytes(q[11:13],"little")
      if q[13]!=(0xa0|self.side) or not assignable(new):r[6]=4;return bytes(r)
      if not self.guarded:r[6]=1;return bytes(r)
      if kc!=new:self.writes+=1;self.maps+=1;v=dict(keycode=new,label="");self.map[pos]=v
    r[8:10]=v["keycode"].to_bytes(2,"little");r[10]=len(v["label"]);r[11:11+r[10]]=v["label"].encode("ascii")
   elif op==4:
    if not self.unlocked or self.holding:r[6]=3;return bytes(r)
    self.writes+=1;self.intervals+=1;self.ms=int.from_bytes(q[6:8],"little");r[8:10]=self.ms.to_bytes(2,"little")
  return self.mutate(q,bytes(r))
class Tests(unittest.TestCase):
 def setUp(self):self.f=Fake();self.d=Deck(self.f,0,sleep=lambda _:None)
 def unlock(self):self.f.holding=True;self.d.unlock();self.f.holding=False
 def test_caps(self):self.assertEqual(self.d.caps()["slots"],21)
 def test_dry_run(self):self.assertFalse(self.d.set_label(0,0,0,104,"MUTE")["applied"]);self.assertEqual(self.f.writes,0)
 def test_label_write(self):
  self.unlock();self.assertEqual(self.d.set_label(0,0,0,104,"MUTE",True,"")["label"],"MUTE")
 def test_stale(self):
  self.unlock()
  with self.assertRaises(RuntimeError):self.d.set_label(0,0,0,105,"BAD",True,"")
 def test_locked(self):
  with self.assertRaisesRegex(RuntimeError,"Physical unlock"):self.d.set_label(0,0,0,104,"MUTE",True,"")
 def test_preexisting_unlock(self):
  self.f.unlocked=True
  with self.assertRaisesRegex(RuntimeError,"this connection"):self.d.set_mapping(0,0,0,104,105,True,"")
 def test_expected_label_required(self):
  self.unlock()
  with self.assertRaisesRegex(RuntimeError,"expected label"):self.d.set_label(0,0,0,104,"MUTE",True)
 def test_held(self):
  self.unlock();self.f.holding=True
  with self.assertRaisesRegex(RuntimeError,"keys held"):self.d.set_label(0,0,0,104,"MUTE",True,"")
 def test_nonce(self):
  q=packet(1,nonce=1);r=self.f(q);q2=packet(1,nonce=2)
  with self.assertRaises(ValueError):parse(q2,r,0)
 def test_wrong_side(self):
  q=packet(1)
  with self.assertRaises(ValueError):parse(q,self.f(q),1)
 def test_bad_label(self):
  for x in ["x"*13,"unicode\u00e9","newline\n"]:
   with self.assertRaises(ValueError):packet(3,label=x)
 def test_bad_position(self):
  for r,c in [(3,0),(4,1),(0,6)]:
   with self.assertRaises(ValueError):packet(2,r=r,c=c)
 def test_interval(self):
  self.unlock();self.assertEqual(self.d.set_interval(3000,True,2200)["rotation_ms"],3000)
 def test_bad_interval(self):
  for v in [0,10001]:
   with self.assertRaises(ValueError):self.d.set_interval(v,False)
 def test_layout(self):self.assertEqual(len(self.d.get_layout(0)),21)
 def test_mapping_side_and_clear(self):
  self.f=Fake(side=1);self.d=Deck(self.f,1,sleep=lambda _:None);self.unlock();self.f.map[(0,0,5)]={"keycode":104,"label":"OLD"}
  self.assertEqual(self.d.set_mapping(0,0,5,104,105,True,"OLD"),dict(applied=True,keycode=105,label=""))
  writes=[q for q in self.f.commands if q[:6]==b"\xd7CDK\x01\x05"];self.assertEqual(writes[0][6:14],bytes([0,0,5,104,0,105,0,0xa1]))
  self.assertEqual(self.f.maps,1);self.assertTrue(self.d.lock()["unlocked"] is False)
 def test_unsupported_and_no_downgrade(self):
  self.unlock()
  with self.assertRaises(ValueError):self.d.set_mapping(0,0,0,104,0x7c00,True,"")
  self.f.guarded=False
  with self.assertRaisesRegex(RuntimeError,"unavailable"):self.d.set_mapping(0,0,0,104,105,True,"")
  self.assertEqual(self.f.writes,0);self.assertFalse(any(x[0]==0xd7 and x[5]==5 for x in self.f.commands))
 def test_native_readback_mismatch(self):
  self.unlock()
  self.f.mutate=lambda q,r:r[:5]+bytes([r[5]^1])+r[6:] if self.f.maps and q[0]==4 else r
  with self.assertRaisesRegex(RuntimeError,"disagrees"):self.d.set_mapping(0,0,0,104,105,True,"")
  self.assertEqual(self.f.maps,1)
 def test_schema_rejects_bad_shape_and_hosts(self):
  p=self.d.snapshot();self.assertEqual(len(p["entries"]),84)
  for bad in [dict(p,hostActions=[]),dict(p,side="right"),dict(p,entries=p["entries"][:-1]),dict(p,entries=[p["entries"][0]]*84),dict(p,entries=[dict(p["entries"][0],hostAction="arbitrary shell")]+p["entries"][1:]),dict(p,rotationMs=0)]:
   with self.assertRaises(ValueError):validate(bad,"left")
  with self.assertRaises(ValueError):parse_profile("X"*65537)
 def test_restore_labels_only_requires_full_matching_maps(self):
  self.unlock();p=self.d.snapshot();p["entries"][83]["keycode"]=105;p["entries"][0]["label"]="ONE";plan=self.d.preview_profile(p);self.assertIn("all 84",plan["blocked"]);plan["blocked"]=""
  with self.assertRaisesRegex(RuntimeError,"all 84"):self.d.apply_profile(plan,lambda p:True)
  self.assertEqual(self.f.writes,0)
 def test_restore_native_and_complete_readback(self):
  self.unlock();p=self.d.snapshot();p["entries"][0]["keycode"]=105;p["entries"][0]["label"]="ONE";p["entries"][83]["label"]="LAST";p["rotationMs"]=3000
  preview=self.d.preview_profile(p,"native");self.assertFalse(preview["blocked"]);v=self.d.apply_profile(preview,lambda p:True);self.assertEqual(v["profile"],validate(p));self.assertEqual((self.f.maps,self.f.labels,self.f.intervals),(1,2,1))
 def test_restore_stale_no_writes(self):
  self.unlock();p=self.d.snapshot();p["entries"][0]["label"]="ONE";plan=self.d.preview_profile(p)
  self.f.map[(0,0,1)]={"keycode":104,"label":"EXTERNAL"}
  with self.assertRaisesRegex(RuntimeError,"since preview"):self.d.apply_profile(plan,lambda p:True)
  self.assertEqual(self.f.writes,0)
 def test_restore_partial_stops(self):
  self.unlock();p=self.d.snapshot();p["entries"][0]["keycode"]=105;p["entries"][1]["keycode"]=106;p["entries"][0]["label"]="ONE";plan=self.d.preview_profile(p,"native")
  def mutate(q,r):
   if self.f.maps==1 and q[0]==4:self.f.holding=True
   return r
  self.f.mutate=mutate
  with self.assertRaises(ProfileApplyError) as e:self.d.apply_profile(plan,lambda p:True)
  self.assertEqual(len(e.exception.verified["maps"]),1);self.assertEqual(e.exception.attempted,"map L0 r0 c1");self.assertEqual((self.f.maps,self.f.labels,self.f.intervals),(1,0,0))
 def test_bad_response_closes(self):
  self.f.mutate=lambda q,r:r[:-1]
  with self.assertRaises(ValueError):self.d.caps()
  self.assertTrue(self.d.closed)
 def test_allowlist(self):
  for x in (0,1,4,0x65,0x67,0x73,0xe0,0xe7,0xa8,0xae,0x104,0x111d,0x5203,0x5223,0x5263,0x7e00,0x7e01):self.assertTrue(assignable(x))
  for x in (-1,2,3,0x66,0x74,0xa5,0xaf,0x1000,0x1066,0x1e0,0x5224,0x7c00,0x7e02,0xbeef,65536):self.assertFalse(assignable(x))
 def test_duplicate_json_members(self):
  with self.assertRaisesRegex(ValueError,"Duplicate JSON"):parse_profile('{"side":"left","side":"right"}')
  with self.assertRaisesRegex(ValueError,"Duplicate JSON"):parse_profile('{"side":"left","\\u0073ide":"right"}')
 def test_two_full_reads_reject_mixed_snapshot(self):
  changed=False
  def mutate(q,r):
   nonlocal changed
   if not changed and q[0]==4 and q[1:4]==bytes([3,3,5]):
    self.f.map[(0,0,0)]={"keycode":105,"label":"OTHER"};changed=True
   return r
  self.f.mutate=mutate
  with self.assertRaisesRegex(RuntimeError,"changed during full snapshot"):self.d.snapshot()
  self.assertEqual(self.f.writes,0)
 def test_pinned_via_literal_cdk_echo_fails_closed(self):
  for op in (1,2,3,4,5):
   f=Fake();d=Deck(f,0,sleep=lambda _:None)
   if op>=3:f.holding=True;d.unlock();f.holding=False
   def exchange(q):
    if q[0]==0xd7 and q[5]==op:return q
    return f(q)
   d.exchange=exchange
   action={1:lambda:d.caps(),2:lambda:d.get_mapping(0,0,0),3:lambda:d.set_label(0,0,0,104,"ECHO",True,""),4:lambda:d.set_interval(3000,True,2200),5:lambda:d.set_mapping(0,0,0,104,105,True,"")}[op]
   with self.assertRaisesRegex(ValueError,"response"):action()
   self.assertTrue(d.closed);self.assertEqual(f.writes,0)
 def test_legacy_valid_blank_slot_distinguished_by_cleared_marker(self):
  self.f.guarded=False;self.f.map[(0,0,0)]={"keycode":0,"label":""}
  self.assertEqual(self.d.get_mapping(0,0,0),{"keycode":0,"label":""})
  self.assertFalse(self.d.closed);self.assertEqual(next(q[31] for q in self.f.commands if q[0]==0xd7 and q[5]==2),0x5a)
if __name__=="__main__":unittest.main()
