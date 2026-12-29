import {initial,update,labels,heading,pages,sides,rowMarkers,press} from "./demo-state.mjs";
import {oledFrame,drawOLED} from "./oled-demo-frame.mjs";
const el=id=>document.getElementById(id);
let s=initial(),side="left",timer,tourTimer,pressTimer,tourRunning=false,pressed=null;
const keyGrid=el("keys"),keys=[];
function makeKeys(){
 keyGrid.replaceChildren();keys.length=0;
 for(let page=0;page<6;page++)for(let action=0;action<3;action++){
  const key=document.createElement("button");key.type="button";key.textContent=sides[side].caps[page][action];if(page===5)key.classList.add("outer");
  key.addEventListener("click",()=>{stopTour();clearPress();const p=press(s,page,action);s=p.state;pressed=p.pressed;render("Simulated "+p.label+". No shortcut or app action was sent.");if(pressed!==null)pressTimer=setTimeout(()=>{pressed=null;render()},850);schedule();});
  keyGrid.append(key);keys.push({page,action,key});
 }
}
function clearPress(){clearTimeout(pressTimer);pressed=null;}
function setSide(value){
 stopTour();clearPress();side=value;s=initial();el("board").dataset.side=side;
 for(const id of ["left","right"])el("side-"+id).setAttribute("aria-pressed",String(id===side));
 el("keys").setAttribute("aria-label",side+" Corne six rows of three keys, OLED at top");
 ["prev","layer","next"].forEach((id,i)=>el(id).querySelector(".cap").textContent=sides[side].thumbs[i]);
 makeKeys();render((side==="left"?"Left":"Right")+" half selected. Both work independently.");schedule();
}
function render(msg){
 const names=labels(s);drawOLED(el("oledCanvas"),oledFrame({...s,pressed},names));
 el("oledCanvas").setAttribute("aria-label",heading(s)+": "+names.map((v,i)=>rowMarkers(s)[i]+" "+v).join(", "));
 el("demo-page").textContent=(s.page===6?"Thumbs":"Row "+(s.page+1)+" / 6")+" · Layer "+s.layer;
 el("demo-mode").textContent=s.paused?"PAUSED":"AUTO";
 for(const {page,action,key} of keys){const name=pages[s.layer][page][action];key.setAttribute("aria-label",name+" (row "+(page+1)+", "+["left","middle","right"][action]+")");key.classList.toggle("lit",s.page===page);}
 for(const id of ["prev","layer","next"])el(id).classList.toggle("lit",s.page===6);
 el("layer").setAttribute("aria-label",s.layer?"Toggle to layer zero":"Toggle to layer one");
 el("pause").setAttribute("aria-pressed",String(s.paused));el("pause").textContent=s.paused?"Resume (both thumbs)":"Pause (both thumbs)";
 if(msg)el("demo-status").textContent=msg;
}
function schedule(){clearTimeout(timer);if(!tourRunning&&!s.paused)timer=setTimeout(()=>{clearPress();s=update(s,"tick");render();schedule()},2200);}
function stopTour(){if(tourRunning){clearTimeout(tourTimer);tourRunning=false;el("tour").textContent="Play demo";}}
function act(action,msg){stopTour();clearPress();s=update(s,action);render(msg);schedule();}
el("side-left").addEventListener("click",()=>setSide("left"));el("side-right").addEventListener("click",()=>setSide("right"));
el("prev").addEventListener("click",()=>act("prev","Previous page: tap the top thumb."));
el("next").addEventListener("click",()=>act("next","Next page: tap the bottom thumb."));
el("pause").addEventListener("click",()=>act("pause",s.paused?"Automatic rotation resumed.":"Paused. Keep these three shortcuts visible while you work."));
el("layer").addEventListener("click",()=>act("layer","Layer changed. The same physical row now shows that layer's actions when paused."));
const tour=[
 ["tick","Automatic rotation: the next physical row appears."],
 ["next","Tap Next to find the example streaming shortcuts."],
 ["pause","Press both navigation thumbs to pause on streaming shortcuts. The three labels stay visible."],
 [null,"While paused, match L/M/R to the physical row. For example, L is Mic Mute. Nothing is actually sent."],
 ["prev","Previous still works while paused."],["next","Next returns to your chosen row."],
 ["layer","Switch layers while paused. The row stays fixed but its actions change."],
 ["next","Next works on the new layer."],["prev","Previous works on the new layer too."],
 ["pause","Press both thumbs to resume rotation on layer one."],
 ["tick","Automatic rotation is running again."],["layer","Return to layer zero. Running display resets to row one."]
];
el("tour").addEventListener("click",()=>{
 if(tourRunning){stopTour();schedule();return}
 clearTimeout(timer);clearPress();s=initial();tourRunning=true;el("tour").textContent="Stop demo";render("Start at layer zero, row one.");
 let i=0;const step=()=>{if(!tourRunning)return;if(i>=tour.length){stopTour();schedule();return}const [a,msg]=tour[i++];if(a)s=update(s,a);render(msg);tourTimer=setTimeout(step,a==="pause"?3600:2400)};
 tourTimer=setTimeout(step,1200)
});
makeKeys();render();schedule();
