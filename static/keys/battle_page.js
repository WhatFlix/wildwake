// A battle to watch (battle.html; docs/BATTLES.md, "Seeing the battle"). It runs the rules (static/keys/battle.js) with
// the Starherd's standing plan (static/keys/battle_view.js), draws them (static/keys/battle_scene.js) and gives the
// player the commander's camera:
// - drag to move across the field; the wheel, a pinch, or + and - bring it closer or take it further;
// - Q and E, or the buttons, turn it; the arrow keys or WASD move it;
// - a tap or a click on a unit shows what it is, how many are left, and how steady it is, in words.
// Pause and Speed are buttons, and P or Space pauses. Nothing is read, sent or kept. ?seed=N plays that battle again.
import {createBattleScene} from "./battle_scene.js";
const Battle=window.SebKeysBattle,View=window.SebKeysBattleView;
const el=id=>document.getElementById(id);
const canvas=el("battle-canvas"),still=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const count=(n,one,many)=>n+" "+(n===1?one:many);
const STATE={formed:"steady",wavering:"wavering",routing:"routed and running"};
const DOING={hold:"holding its ground",move:"on the march",attack:"attacking",charge:"charging",retreat:"falling back",rally:"rallying"};
const SPEEDS=[1,2,4];
// How much of the field the opening view takes in from side to side: the Starherd's line and a little to spare.
const LINE=330;

// The battle the address asks for, if it asks for one; and a new one, never the one just played.
function askedSeed(){const asked=Number(new URLSearchParams(location.search).get("seed"));return Number.isInteger(asked)&&asked>0?asked>>>0:0;}
function freshSeed(){
 let n=0;try{const a=new Uint32Array(1);crypto.getRandomValues(a);n=a[0];}catch(_){n=Date.now()>>>0;}
 return n&&n!==seed?n:((seed||0)+1)>>>0||1;
}
let scene=null;
try{scene=createBattleScene(canvas,{still});}catch(_){el("battle-failed").hidden=false;}
let battle,camera,places,seed,paused=false,speed=0,selected=null,last=null,clock=0,said="",moved=false;
function start(s){
 seed=s;battle=Battle.createBattle({seed});camera=View.createCamera();places=View.createPlaces();places.sync(battle);
 // The opening view takes in the Starherd's whole line where the screen is wide enough to.
 camera.fit(LINE,(canvas.clientWidth||1)/(canvas.clientHeight||1));selected=null;clock=0;last=null;paused=false;
 el("battle-over").hidden=true;el("battle-unit").hidden=true;el("battle-pause").setAttribute("aria-pressed","false");el("battle-pause").textContent="Pause";
 say("The Starherd hold the near edge of the valley, and the Hush the far one. Whoever holds the beacon at the end has the world.");hud();
}
function say(text){if(text&&text!==said){said=text;el("battle-say").textContent=text;}}
const nameOf=u=>Battle.KINDS[u.kind].name;
// What happened in a step, in words: the latest thing worth saying.
function tell(events){
 for(const e of events){
  const u=battle.state.units.find(x=>x.id===e.unit),who=u?nameOf(u):"A unit",theirs=u&&u.side==="hush";
  if(e.kind==="routing")say(who+(theirs?" break and run.":" have broken, and are running."));
  else if(e.kind==="wavering")say(who+" are wavering.");
  else if(e.kind==="rallied")say(who+" have rallied.");
  else if(e.kind==="charge")say(who+" charge.");
  else if(e.kind==="gone"||e.kind==="fled")say(who+(u&&Battle.KINDS[u.kind].still?" has fallen.":" have left the field."));
 }
}
function hud(){
 const s=battle.state,left=Math.max(0,Math.ceil(s.seconds-s.time)),mm=Math.floor(left/60),ss=String(left%60).padStart(2,"0");
 el("battle-clock").textContent=mm+":"+ss+" left";
 const on=side=>s.units.filter(u=>u.side===side&&u.state!=="gone"),steady=list=>list.filter(u=>u.state!=="routing").length;
 const a=on("starherd"),h=on("hush");
 el("battle-tally").textContent="Starherd: "+count(steady(a),"unit","units")+" standing · Hush: "+count(steady(h),"unit","units")+" standing";
 const u=selected&&s.units.find(x=>x.id===selected);
 if(u&&u.state!=="gone"){
  const k=Battle.KINDS[u.kind],one=k.men===1;
  el("battle-unit-name").textContent=k.name+(u.side==="hush"?" (the Hush)":" (the Starherd)");
  el("battle-unit-state").textContent=(one?"":u.men+" of "+k.men+" left · ")+"Morale "+Math.round(u.morale)+": "+(STATE[u.state]||u.state);
  el("battle-unit-doing").textContent=u.engaged?"Fighting hand to hand.":"It's "+(DOING[u.order&&u.order.kind]||"waiting")+".";
  el("battle-unit").hidden=false;
 }else{selected=null;el("battle-unit").hidden=true;}
 // The hint goes once the view has been moved, and stands aside for the unit's card.
 el("battle-hint").hidden=moved||!!selected;
 if(s.ended&&el("battle-over").hidden){
  el("battle-over-title").textContent=s.winner==="starherd"?"The Starherd hold the valley":"The Hush hold the valley";
  el("battle-over-text").textContent=(s.winner==="starherd"?"The world stays loud. ":"Glass will grow here now. ")+
   count(steady(a),"Starherd unit","Starherd units")+" and "+count(steady(h),"Hush unit","Hush units")+" were still standing.";
  el("battle-over").hidden=false;el("battle-again").focus({preventScroll:true});
 }
}
// The keys held, for moving the view smoothly.
const held=new Set();
function frame(now){
 requestAnimationFrame(frame);
 const dt=last===null?0:Math.min(.1,(now-last)/1000);last=now;
 if(!battle)return;
 // The view moves whether or not the battle is paused: 140 units a second across the field at the starting distance.
 const pan=140*dt,right=(held.has("right")?1:0)-(held.has("left")?1:0),forward=(held.has("up")?1:0)-(held.has("down")?1:0);
 if(right||forward){camera.pan(right*pan,forward*pan);moved=true;}
 if(held.has("turnLeft"))camera.turn(-1.4*dt);if(held.has("turnRight"))camera.turn(1.4*dt);
 if(held.has("closer"))camera.zoom(Math.pow(.35,dt));if(held.has("further"))camera.zoom(Math.pow(1/.35,dt));
 if(!paused&&!battle.state.ended){
  // The rules step in tenths of a second whatever the frame rate, so the same battle always plays out the same.
  let span=dt*SPEEDS[speed];clock+=span;
  while(span>1e-9){const step=Math.min(Battle.TICK,span);View.standingPlan(battle);battle.step(step);places.sync(battle);tell(battle.state.events);span-=step;}
 }
 hud();places.sync(battle);
 if(scene)scene.draw(battle,camera,{places,time:still?0:clock,selected});
}
function pause(on){
 paused=on;el("battle-pause").setAttribute("aria-pressed",String(on));el("battle-pause").textContent=on?"Resume":"Pause";
}
el("battle-pause").addEventListener("click",()=>pause(!paused));
el("battle-speed").addEventListener("click",()=>{speed=(speed+1)%SPEEDS.length;el("battle-speed").textContent="Speed "+SPEEDS[speed]+"×";});
el("battle-again").addEventListener("click",()=>{start(freshSeed());canvas.focus({preventScroll:true});});
el("battle-unit-close").addEventListener("click",()=>{selected=null;hud();canvas.focus({preventScroll:true});});
// The view's buttons work held down, by pointer or by keyboard.
for(const [id,key] of [["battle-turn-left","turnLeft"],["battle-turn-right","turnRight"],["battle-closer","closer"],["battle-further","further"]]){
 const b=el(id),off=()=>held.delete(key);
 b.addEventListener("pointerdown",e=>{held.add(key);b.setPointerCapture?.(e.pointerId);});
 for(const name of ["pointerup","pointercancel","pointerleave","blur"])b.addEventListener(name,off);
 // A press from the keyboard is one clear step, as there's no holding a button down with Enter.
 b.addEventListener("click",e=>{if(e.detail!==0)return;if(key==="turnLeft")camera.turn(-.35);else if(key==="turnRight")camera.turn(.35);else camera.zoom(key==="closer"?.75:1/.75);});
}
const KEYS={ArrowLeft:"left",a:"left",ArrowRight:"right",d:"right",ArrowUp:"up",w:"up",ArrowDown:"down",s:"down",q:"turnLeft",e:"turnRight","+":"closer","=":"closer","-":"further","_":"further"};
addEventListener("keydown",e=>{
 // With Ctrl, Cmd or Alt it's the browser's own shortcut (making the page bigger, saving it), not the game's.
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.target instanceof HTMLButtonElement&&(e.key===" "||e.key==="Enter"))return;
 const k=KEYS[e.key.length===1?e.key.toLowerCase():e.key];
 if(k){held.add(k);e.preventDefault();}
 else if(e.key==="p"||e.key==="P"||e.key===" "){pause(!paused);e.preventDefault();}
 else if(e.key==="Escape"&&selected){selected=null;hud();}
});
addEventListener("keyup",e=>{const k=KEYS[e.key.length===1?e.key.toLowerCase():e.key];if(k)held.delete(k);});
addEventListener("blur",()=>held.clear());
// Dragging moves the view; two fingers pinch it closer or further; a press that hardly moves is a tap on a unit.
const fingers=new Map();let pinch=null,travelled=0;
canvas.addEventListener("pointerdown",e=>{canvas.setPointerCapture?.(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});travelled=fingers.size>1?99:0;pinch=null;canvas.focus({preventScroll:true});});
canvas.addEventListener("pointermove",e=>{
 const f=fingers.get(e.pointerId);if(!f||!camera)return;
 const dx=e.clientX-f.x,dy=e.clientY-f.y;f.x=e.clientX;f.y=e.clientY;
 if(fingers.size===1){
  travelled+=Math.abs(dx)+Math.abs(dy);
  // The field follows the finger: about the width of the field for the width of the screen at the starting distance.
  const k=520/Math.max(320,canvas.clientWidth);camera.pan(-dx*k,dy*k);if(travelled>8)moved=true;
 }else if(fingers.size===2){
  const [a,b]=[...fingers.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch&&d>0)camera.zoom(pinch/d);pinch=d;
 }
});
const lift=e=>{
 const f=fingers.get(e.pointerId);fingers.delete(e.pointerId);pinch=null;
 if(!f||!scene||travelled>8||e.type!=="pointerup")return;
 const r=canvas.getBoundingClientRect(),at=scene.groundAt((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
 const u=at?View.unitAt(battle.state.units.map(places.at),at.x,at.z):null;selected=u?u.id:null;hud();
};
canvas.addEventListener("pointerup",lift);canvas.addEventListener("pointercancel",lift);
canvas.addEventListener("wheel",e=>{if(!camera)return;e.preventDefault();camera.zoom(Math.exp(Math.max(-1,Math.min(1,e.deltaY/400))));},{passive:false});
addEventListener("resize",()=>scene&&scene.resize());
document.addEventListener("visibilitychange",()=>{last=null;});

start(askedSeed()||freshSeed());
requestAnimationFrame(frame);
// For the tests, and for looking: what the page is showing.
window.SebBattleView={
 get battle(){return battle;},get camera(){return camera;},
 state(){
  const s=battle.state;
  return {seed,paused,speed:SPEEDS[speed],still,time:+s.time.toFixed(2),ended:s.ended,winner:s.winner,selected,
   camera:{x:+camera.state.x.toFixed(2),z:+camera.state.z.toFixed(2),dist:+camera.state.dist.toFixed(2),yaw:+camera.state.yaw.toFixed(3)},
   units:s.units.map(u=>({id:u.id,kind:u.kind,side:u.side,men:u.men,state:u.state,x:+u.x.toFixed(1),z:+u.z.toFixed(1)})),
   scene:scene?scene.info():null};
 },
 // Where a unit is on the screen, in CSS pixels, for a test's tap.
 where(id){const u=battle.state.units.find(x=>x.id===id),p=u&&scene?scene.screenOf(u.x,u.z,1):null,r=canvas.getBoundingClientRect();return p?{x:r.left+p.x*r.width,y:r.top+p.y*r.height}:null;}
};
