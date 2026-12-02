// No Man's Keys (docs/NO_MANS_KEYS.md, "The screen"): panels the pilot can put away. Each has a close box (×); a panel
// put away leaves a small tab under the top row with its name, and the tab brings it back. H puts them all away, and H
// again brings them all back. Which are away is kept on this device, so the screen stays as the pilot left it.
//
// Put away, a panel is only out of sight: what it says is still said to a screen reader (#keys-say says what happens),
// the story is still kept in the logbook, and Pause, Leave, the map, the buttons and the sticks are never put away.
export const PANELS=[
 {id:"keys-here",name:"System",close:"Hide the system's panel",show:"Show the system's panel"},
 {id:"keys-tally",name:"Score",close:"Hide the points and shields",show:"Show the points and shields"},
 {id:"keys-fight",name:"Mission",close:"Hide the mission line",show:"Show the mission line"},
 {id:"keys-comms",name:"Story",close:"Hide the story's messages",show:"Show the story's messages"},
];
const KEY="keys-tucked";

export function createTuck({store,doc=document}={}){
 const el=id=>doc.getElementById(id),tabs=el("keys-tabs");
 if(!tabs)return null;
 // A browser that refuses its storage can throw on reading localStorage itself; then the panels still work for the
 // visit, and nothing is kept.
 if(store===undefined){try{store=globalThis.localStorage;}catch(_){store=null;}}
 let away=new Set();
 try{const kept=JSON.parse(store?.getItem(KEY)||"[]");if(Array.isArray(kept))away=new Set(kept.filter(id=>PANELS.some(p=>p.id===id)));}catch(_){}
 const keep=()=>{try{store?.setItem(KEY,JSON.stringify([...away]));}catch(_){}};
 // Each panel's close box, at its top right corner.
 for(const panel of PANELS){
  const node=el(panel.id);if(!node)continue;
  // The × is drawn by the style sheet, so a panel's own words stay what they were.
  const close=doc.createElement("button");close.type="button";close.className="keys-tuck";
  close.setAttribute("aria-label",panel.close);close.dataset.tuck=panel.id;
  // A close box inside the story's message closes it without opening anything else.
  close.addEventListener("click",e=>{e.stopPropagation();set(panel.id,true);});
  close.addEventListener("pointerdown",e=>e.stopPropagation());
  node.append(close);
 }
 function paint(){
  tabs.replaceChildren();
  for(const panel of PANELS){
   const node=el(panel.id);if(!node)continue;
   const out=away.has(panel.id);node.classList.toggle("is-tucked",out);
   if(!out)continue;
   const tab=doc.createElement("button");tab.type="button";tab.className="keys-tab quiet";tab.dataset.tab=panel.id;
   tab.textContent="+ "+panel.name;tab.setAttribute("aria-label",panel.show);
   tab.addEventListener("click",()=>set(panel.id,false));
   tabs.append(tab);
  }
  tabs.hidden=!tabs.childElementCount;
 }
 function set(id,out){
  const had=away.has(id);if(out)away.add(id);else away.delete(id);
  if(had!==out){keep();paint();if(!out)el(id)?.querySelector(".keys-tuck")?.focus?.({preventScroll:true});else tabs.querySelector('[data-tab="'+id+'"]')?.focus?.({preventScroll:true});}
 }
 // H: everything away, or, once everything is away, everything back. So a pilot who closed one panel and presses H
 // gets a clear screen, and a second H brings it all back.
 function toggleAll(){
  const all=PANELS.every(p=>away.has(p.id));
  away=all?new Set():new Set(PANELS.map(p=>p.id));keep();paint();
 }
 paint();
 return {set,toggleAll,away:()=>[...away],paint};
}
