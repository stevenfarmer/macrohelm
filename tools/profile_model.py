"""MacroHelm profile contract shared on the wire with site/configurator/profile.mjs.

Only portable physical keycodes, custom labels and rotation timing. No host action
executors or macro/tap dance/combos/settings definitions.
"""
import json
SCHEMA="macrohelm.profile.v1"
ORIENTATION_SCHEMA="macrohelm.profile.v2"
HARDWARE="corne-classic-v2-splinky-rp2040"
SIDES=("left","right")
def integer(v): return type(v) is int
def valid_label(s): return isinstance(s,str) and len(s)<=12 and all(32<=ord(x)<=126 for x in s)
def basic(n): return integer(n) and (4<=n<=0x65 or 0x67<=n<=0x73)
def assignable(n):
 return integer(n) and (n in (0,1,0x7e00,0x7e01) or basic(n) or 0xe0<=n<=0xe7 or 0xa8<=n<=0xae or
  (0x100<=n<=0x1fff and (n>>8)&15!=0 and basic(n&255)) or
  0x5200<=n<=0x5203 or 0x5220<=n<=0x5223 or 0x5260<=n<=0x5263)
def positions(): return [(l,r,c) for l in range(4) for r in range(4) for c in range(6) if r<3 or c>=3]
def need(b,m):
 if not b:raise ValueError(m)
def fields(d,keys): return isinstance(d,dict) and set(d)==set(keys)
def validate(p,side=None):
 oriented=isinstance(p,dict) and p.get("schema")==ORIENTATION_SCHEMA
 need(fields(p,("schema","hardware","side","rotationMs","entries","orientation") if oriented else ("schema","hardware","side","rotationMs","entries")),"Invalid profile object or unknown fields")
 need((p["schema"]==SCHEMA or oriented) and p["hardware"]==HARDWARE,"Unsupported profile schema or hardware")
 if oriented:need(integer(p["orientation"]) and p["orientation"] in (0,1),"Invalid OLED orientation")
 need(p["side"] in SIDES and (side is None or p["side"]==side),"Profile is for a different keyboard half")
 need(integer(p["rotationMs"]) and 800<=p["rotationMs"]<=10000,"Invalid profile rotation")
 need(isinstance(p["entries"],list) and len(p["entries"])==84,"Profile must contain exactly 84 slots")
 expected=set(positions());seen={}
 for e in p["entries"]:
  need(fields(e,("l","r","c","keycode","label")),"Unknown or missing profile entry fields")
  pos=(e["l"],e["r"],e["c"])
  need(all(integer(x) for x in pos) and pos in expected and pos not in seen,"Duplicate or invalid profile position")
  need(integer(e["keycode"]) and 0<=e["keycode"]<=65535,"Invalid profile keycode")
  need(valid_label(e["label"]),"Invalid profile label")
  seen[pos]={k:e[k] for k in ("l","r","c","keycode","label")}
 out=dict(schema=p["schema"],hardware=HARDWARE,side=p["side"],rotationMs=p["rotationMs"],entries=[seen[pos] for pos in positions()])
 if oriented:out["orientation"]=p["orientation"]
 return out
def strict_json(text):
 def object_pairs(pairs):
  result={}
  for k,v in pairs:
   need(k not in result,"Duplicate JSON member");result[k]=v
  return result
 return json.loads(text,object_pairs_hook=object_pairs)
def parse(text,side=None):
 need(isinstance(text,str) and len(text)<=65536,"Profile text exceeds the 64 KiB limit")
 return validate(strict_json(text),side)
def diff(current,target,mode,guarded):
 need(mode in ("labels","native"),"Unknown restore mode")
 current=validate(current);target=validate(target,current["side"]);maps=[];labels=[];unsupported=0
 orientation_unsupported=target["schema"]==ORIENTATION_SCHEMA and current["schema"]!=ORIENTATION_SCHEMA
 if current["schema"]==ORIENTATION_SCHEMA and target["schema"]==SCHEMA:target=validate(dict(target,schema=ORIENTATION_SCHEMA,orientation=current["orientation"]))
 for a,b in zip(current["entries"],target["entries"]):
  changed=a["keycode"]!=b["keycode"]
  if changed:
   maps.append({"from":a,"to":b});unsupported+=not assignable(b["keycode"])
  if ("" if changed else a["label"])!=b["label"]:labels.append({"from":a,"to":b})
 blocked=""
 if orientation_unsupported:blocked="This firmware cannot restore the orientation in a v2 profile. No writes; use a separately reviewed v1 profile or compatible firmware."
 elif maps and mode=="labels": blocked="Restore native assignments in stock Vial first; all 84 codes must match the backup before labels are written."
 elif maps and not guarded:blocked="This firmware lacks guarded mapping capability. Restore the .vil file in stock Vial first."
 elif unsupported:blocked="Profile changes unsupported native actions. Restore the .vil file in stock Vial first."
 out=dict(mode=mode,current=current,target=target,maps=maps,labels=labels,interval=current["rotationMs"]!=target["rotationMs"],blocked=blocked)
 if current["schema"]==ORIENTATION_SCHEMA:out["orientation"]=current["orientation"]!=target["orientation"]
 return out
