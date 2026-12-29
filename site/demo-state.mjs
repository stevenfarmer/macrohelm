export const pages = [
  [["COPY","PASTE","UNDO"],["CUT","FIND","REDO"],["MIC MUTE","SCENE 1","SCENE 2"],["NEW TAB","CLOSE TAB","REOPEN TAB"],["VOL UP","VOL DOWN","PLAY"],["SAVE","OPEN","PRINT"]],
  [["ZOOM IN","ZOOM OUT","FIT"],["SELECT","MOVE","ROTATE"],["RECORD","STOP REC","MARK"],["PREV TAB","NEXT TAB","REFRESH"],["MUTE","PREV TRACK","NEXT TRACK"],["FIND","REPLACE","SAVE AS"]]
];
// First physical row and thumb legends confirmed; remaining keycaps are illustrative.
export const sides={
 left:{caps:[["T","G","B"],["R","F","V"],["E","D","C"],["W","S","X"],["Q","A","Z"],["TAB","ESC","SHIFT"]],thumbs:["↵","LOWER","SUPER"],thumbSide:"right"},
 right:{caps:[["N","H","Y"],["M","J","U"],[",","K","I"],[".","L","O"],["/",";","P"],["?","'","["]],thumbs:["ENTER","RAISE","ALT"],thumbSide:"left"}
};
export const initial = () => ({layer:0,page:0,paused:false});
export function update(s, action) {
 switch(action){
  case "tick": return s.paused?s:{...s,page:(s.page+1)%7};
  case "prev": return {...s,page:(s.page+6)%7};
  case "next": return {...s,page:(s.page+1)%7};
  case "pause": return {...s,paused:!s.paused};
  case "layer": return {...s,layer:1-s.layer,page:s.paused?s.page:0};
  default: throw Error("Unknown demo operation");
 }
}
export const labels=s=>s.page===6?["OLED PREV","LAYER TOGGLE","OLED NEXT"]:pages[s.layer][s.page];
export const heading=s=>"Layer "+s.layer+" "+(s.page===6?"THUMBS":"Row "+(s.page+1)+" of 6")+(s.paused?" PAUSED":" AUTO");
export const rowMarkers=s=>s.page===6?["T","M","B"]:["L","M","R"];
export function press(s,page,action){
 if(!Number.isInteger(page)||page<0||page>5||!Number.isInteger(action)||action<0||action>2)throw Error("Invalid demo key");
 return {state:s.paused?s:{...s,page},pressed:s.paused?null:action,label:pages[s.layer][page][action]};
}
// Native matrix correspondence from owner-confirmed orientation; screen rotation never changes this.
export function physicalPosition(side,page,action){
 if(!Object.hasOwn(sides,side)||!Number.isInteger(page)||page<0||page>6||!Number.isInteger(action)||action<0||action>2)throw Error("Invalid physical position");
 return {row:page===6?3:side==="left"?action:2-action,col:page===6?5-action:5-page};
}
