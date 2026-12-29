const $=id=>document.getElementById(id);
const tabs={Keys:"Choose a key, give it an action, then save.",Display:"Tune the onboard OLED, without reflashing compatible firmware.",Profiles:"Keep your keyboard setup safe and portable.",Integrations:"Plan optional PC actions; no execution or machine binding here."};
function select(tab){document.body.dataset.tab=tab;for(const k of Object.keys(tabs)){$("tab"+k).setAttribute("aria-selected",String(k===tab));$("tab"+k).tabIndex=k===tab?0:-1;$("panel"+k).hidden=k!==tab;}$("workspaceTitle").textContent=tab;$("workspaceSubtitle").textContent=tabs[tab];document.dispatchEvent(new Event("macrohelm-tab-change"));}
// Release metadata is explicit build-time policy, never a browser install probe.
const desktop=document.documentElement.dataset.platform==="desktop";
const companionRelease={downloadAvailable:false,uriRegistrationAvailable:false};
const showOpen=!desktop&&companionRelease.downloadAvailable&&companionRelease.uriRegistrationAvailable;
$("openCompanion").hidden=!showOpen;$("companionOpenHint").hidden=!showOpen;
if(companionRelease.downloadAvailable){$("companionAvailability").textContent="Available for Windows.";$("companionDownload").textContent="Download for Windows";}
if(!desktop)delete tabs.Integrations;
for(const el of document.querySelectorAll("[data-desktop-only]"))el.hidden=!desktop;
$("companionNote").hidden=desktop;if(desktop)document.querySelector(".top-title").textContent="Windows Companion";
const names=Object.keys(tabs);
for(const [i,k] of names.entries()){$("tab"+k).addEventListener("click",()=>select(k));$("tab"+k).addEventListener("keydown",e=>{let n;if(e.key==="ArrowRight"||e.key==="ArrowDown")n=(i+1)%names.length;else if(e.key==="ArrowLeft"||e.key==="ArrowUp")n=(i+names.length-1)%names.length;else if(e.key==="Home")n=0;else if(e.key==="End")n=names.length-1;else return;e.preventDefault();select(names[n]);$("tab"+names[n]).focus();});}
select("Keys");
