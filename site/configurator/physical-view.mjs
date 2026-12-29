// Native matrix is unchanged; only the viewer-relative OLED-top board layout changes.
export function screenSlots(side){
 if(!["left","right"].includes(side))throw Error("Unknown half");
 const out=[];
 for(let page=0;page<7;page++)for(let action=0;action<3;action++){
  const r=page===6?3:side==="left"?action:2-action,c=page===6?5-action:5-page;
  out.push({r,c,page,action,gridRow:page===6?action+1:page+1,gridColumn:page===6?(side==="left"?4:1):action+(side==="left"?1:2)});
 }return out;
}
export function viewOf(side,r,c){return screenSlots(side).find(x=>x.r===r&&x.c===c)}
export function positionLabel(side,r,c){const p=viewOf(side,r,c);if(!p)throw Error("Invalid matrix position");return p.page===6?"Thumb · "+["Top","Middle","Bottom"][p.action]:"Row "+(p.page+1)+" · "+["Left","Middle","Right"][p.action]}
export function actionCategory(n){if(n===0)return "Unassigned";if(n===1)return "Transparent";if(n===0x7e00||n===0x7e01)return "OLED navigation";if(n>=0x5200&&n<=0x5263)return "Layer";if(n>=0xa8&&n<=0xae)return "Media";if(n>=0x100&&n<=0x1fff)return "Shortcut";if(n<0x100)return "Keyboard";return "Vial action"}
