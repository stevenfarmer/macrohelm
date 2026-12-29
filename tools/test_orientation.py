import unittest
from deck_api import Deck,packet,parse
from test_deck_api import Fake
from profile_model import SCHEMA,ORIENTATION_SCHEMA,validate
class Oriented(Fake):
 def __init__(self,side=0,supported=True):
  super().__init__(side);self.supported=supported;self.orientation=1-side;self.active=self.orientation;self.orientation_writes=0;self.mode=""
 def __call__(self,q):
  if q[0]!=0xd7 or q[5]!=6:
   r=bytearray(super().__call__(q))
   if q[:6]==b"\xd7CDK\x01\x01" and self.supported:
    r[14]|=2;r[15]=self.orientation;r[16]=self.active
    if self.mode=="badcap":r[15]=2
    if self.mode=="badread" and self.orientation_writes:r[15]^=1
   return bytes(r)
  self.commands.append(q);r=bytearray(32);r[:6]=q[:6];r[7]=self.side;r[24:28]=q[24:28]
  if self.mode=="echo":return q
  if not self.supported:r[6]=1
  elif not self.unlocked or self.holding or self.pending or not self.armed:r[6]=3
  elif q[13]!=(0xa0|self.side) or q[6]!=self.orientation or q[7]>1 or any(q[8:13]+q[14:24]+q[28:]):r[6]=4
  elif q[7]!=self.orientation:self.orientation=q[7];self.orientation_writes+=1;self.writes+=1
  r[8:10]=bytes((self.orientation,self.active))
  if self.mode=="badresponse":r[9]^=1
  return bytes(r)
class OrientationTests(unittest.TestCase):
 def setup(self,side=0,supported=True):
  f=Oriented(side,supported);d=Deck(f,side,sleep=lambda _:None);return f,d
 def unlock(self,f,d):f.holding=True;d.unlock();f.holding=False
 def ops(self,f):return [q for q in f.commands if q[:6]==b"\xd7CDK\x01\x06"]
 def test_legacy(self):
  f,d=self.setup(supported=False);self.assertNotIn("orientation",d.caps());self.assertEqual(d.snapshot()["schema"],SCHEMA);self.unlock(f,d)
  with self.assertRaisesRegex(RuntimeError,"unavailable"):d.set_orientation(0,1,True)
  self.assertEqual(self.ops(f),[])
 def test_sides_and_reconnect(self):
  for side in (0,1):
   f,d=self.setup(side);old=1-side;self.unlock(f,d);v=d.set_orientation(side,old,True);self.assertEqual(v["orientation"],side);self.assertEqual(v["active_orientation"],old)
   q=self.ops(f)[0];self.assertEqual(q[6:14],bytes((old,side,0,0,0,0,0,0xa0|side)));self.assertFalse(any(q[14:24]+q[28:]));d.lock();f.active=f.orientation;self.assertEqual(Deck(f,side).caps()["active_orientation"],side)
 def test_lock_stale_held(self):
  f,d=self.setup();f.unlocked=True
  with self.assertRaisesRegex(RuntimeError,"this connection"):d.set_orientation(0,1,True)
  f.unlocked=False;self.unlock(f,d);self.assertFalse(d.set_orientation(0,1)["applied"]);self.assertEqual(self.ops(f),[])
  f.orientation=0
  with self.assertRaisesRegex(RuntimeError,"changed"):d.set_orientation(0,1,True)
  f.orientation=1;f.holding=True
  with self.assertRaisesRegex(RuntimeError,"keys held"):d.set_orientation(0,1,True)
  self.assertEqual(f.orientation_writes,0)
 def test_bad_responses(self):
  for mode in ("echo","badcap","badresponse","badread"):
   f,d=self.setup();self.unlock(f,d);f.mode=mode
   with self.assertRaises((ValueError,RuntimeError)):d.set_orientation(0,1,True)
   self.assertLessEqual(f.orientation_writes,1)
 def test_v1_preserves(self):
  f,d=self.setup();self.unlock(f,d);p=d.snapshot();self.assertEqual(p["schema"],ORIENTATION_SCHEMA);p["schema"]=SCHEMA;del p["orientation"];p["entries"][0]["label"]="A";plan=d.preview_profile(p);self.assertFalse(plan["orientation"]);v=d.apply_profile(plan,lambda _:True);self.assertEqual(v["profile"]["orientation"],1);self.assertEqual(f.orientation_writes,0)
 def test_v2_restore_and_downgrade(self):
  f,d=self.setup();self.unlock(f,d);p=d.snapshot();p["orientation"]=0;p["entries"][0]["label"]="a";q=d.preview_profile(p);v=d.apply_profile(q,lambda _:True);self.assertTrue(v["progress"]["orientation"]);self.assertEqual(v["profile"]["orientation"],0);self.assertEqual(f.active,1)
  f2,d2=self.setup(supported=False);self.unlock(f2,d2);q=d2.preview_profile(p);self.assertIn("cannot restore",q["blocked"])
  with self.assertRaisesRegex(RuntimeError,"cannot restore"):d2.apply_profile(q,lambda _:True)
  self.assertEqual(f2.writes,0)
 def test_strict_v2_and_stale(self):
  f,d=self.setup();self.unlock(f,d);p=d.snapshot()
  for v in (2,True,None):
   with self.assertRaises(ValueError):validate(dict(p,orientation=v))
  with self.assertRaises(ValueError):validate(dict(p,schema=SCHEMA))
  p["orientation"]=0;plan=d.preview_profile(p);f.orientation=0
  with self.assertRaisesRegex(RuntimeError,"since preview"):d.apply_profile(plan,lambda _:True)
 def test_partial(self):
  f,d=self.setup();self.unlock(f,d);p=d.snapshot();p["orientation"]=0;p["entries"][0]["label"]="A";q=d.preview_profile(p);f.mode="badresponse"
  with self.assertRaises(RuntimeError) as c:d.apply_profile(q,lambda _:True)
  self.assertEqual(c.exception.attempted,"OLED orientation");self.assertFalse(c.exception.verified["orientation"]);self.assertEqual(len(c.exception.verified["labels"]),1);self.assertEqual(len(self.ops(f)),1)
if __name__=="__main__":unittest.main()

