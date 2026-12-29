"""No real HID: verify local CLI entrypoint and JS/Python schema/allowlist parity."""
import contextlib, io, json, subprocess, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
import deck_api as cli
from profile_model import assignable,validate
from test_deck_api import Fake
REAL_DECK=cli.Deck
SERIAL=cli.SERIALS[0]
class LocalTransport:
 f=None
 def __init__(self,serial):
  assert serial==SERIAL;self.side=0;self.closed=False
 def exchange(self,q):
  if q[:2]==bytes([0xfe,7]):self.f.holding=True
  r=self.f(q)
  if self.f.unlocked:self.f.holding=False
  return r
 def close(self):self.closed=True
class ContractTests(unittest.TestCase):
 def test_full_allowlist_parity(self):
  folder=Path(__file__).resolve().parents[1]/"site"/"configurator"
  r=subprocess.run(["node","--input-type=module","-e","import {assignable} from './keycodes.mjs';console.log(JSON.stringify(Array.from({length:65536},(_,i)=>i).filter(assignable)))"],cwd=folder,capture_output=True,text=True,check=True)
  self.assertEqual(json.loads(r.stdout),[i for i in range(65536) if assignable(i)])
 def test_schema_canonicalization_parity(self):
  folder=Path(__file__).resolve().parents[1]/"site"/"configurator"
  p=REAL_DECK(Fake(),0,sleep=lambda _:None).snapshot();p["entries"].reverse()
  r=subprocess.run(["node","--input-type=module","-e","import fs from 'node:fs';import {validateProfile} from './profile.mjs';console.log(JSON.stringify(validateProfile(JSON.parse(fs.readFileSync(0,'utf8')))))"],cwd=folder,input=json.dumps(p),capture_output=True,text=True,check=True)
  self.assertEqual(json.loads(r.stdout),validate(p))
class CLITests(unittest.TestCase):
 def setUp(self):LocalTransport.f=Fake()
 def run_cli(self,*args):
  output,err=io.StringIO(),io.StringIO()
  with patch.object(cli,"HidTransport",LocalTransport),patch.object(cli,"Deck",lambda exch,side:REAL_DECK(exch,side,sleep=lambda _:None)),patch.object(cli.time,"sleep",lambda _:None),contextlib.redirect_stdout(output),contextlib.redirect_stderr(err):
   cli.main(["--serial",SERIAL,*args])
  return json.loads(output.getvalue()),err.getvalue()
 def test_assignment_preview_then_approved_apply_and_relock(self):
  dry,_=self.run_cli("set-key","0","0","0","--expect-keycode","104","--keycode","105")
  self.assertFalse(dry["applied"]);self.assertEqual(LocalTransport.f.writes,0)
  v,_=self.run_cli("set-key","0","0","0","--expect-keycode","104","--expect-label","","--keycode","105","--apply")
  self.assertTrue(v["applied"]);self.assertEqual(LocalTransport.f.maps,1);self.assertFalse(LocalTransport.f.unlocked)
 def test_invalid_apply_does_not_open_hid(self):
  with patch.object(cli,"HidTransport",side_effect=AssertionError("Opening HID is forbidden")), contextlib.redirect_stderr(io.StringIO()):
   with self.assertRaises(SystemExit):cli.main(["--serial",SERIAL,"set-key","0","0","0","--expect-keycode","104","--keycode","105","--apply"])
   with self.assertRaises(SystemExit):cli.main(["--serial",SERIAL,"profile-apply","not-a-file"])
 def test_export_preview_restore_cli(self):
  exported,_=self.run_cli("profile-export");exported["entries"][0]["label"]="A"
  with tempfile.TemporaryDirectory() as td:
   p=Path(td)/"profile.json";p.write_text(json.dumps(exported),encoding="utf-8")
   plan,_=self.run_cli("profile-preview",str(p));self.assertFalse(plan["blocked"]);self.assertEqual(LocalTransport.f.writes,0)
   q=Path(td)/"preview.json";q.write_text(json.dumps(plan),encoding="utf-8")
   out,_=self.run_cli("profile-apply",str(q),"--apply")
   self.assertTrue(out["verified"]);self.assertEqual(out["profile"],validate(exported));self.assertFalse(LocalTransport.f.unlocked)
if __name__=="__main__":unittest.main()
