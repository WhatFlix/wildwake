// A battle to command (battle.html; docs/BATTLES.md, "Seeing the battle" and "Giving orders"). It runs the rules
// (static/keys/battle.js), draws them (static/keys/battle_scene.js) and gives the player the commander's camera and the
// Starherd's orders, on every control:
// - Touch and mouse: drag to move across the field; pinch or the wheel to come closer. Tap one of your units to choose
//   it, then tap the ground to march it there or an enemy to go for it. Its card has Hold, Fall back and Rally.
// - Keyboard: arrows or WASD move the view, Q and E turn it, + and - bring it closer. 1 to 5 choose a unit, [ and ] the
//   one before and the next. A mark at the middle of the view is the point: Enter orders the chosen unit to it (or
//   chooses the unit under it). H holds, R falls back, Y rallies, Escape lets the unit go. P or Space pauses.
// - Controller: the left stick moves the view, the right turns it and brings it closer, L1 and R1 choose a unit, × orders
//   to the mark, □ holds, ○ falls back, △ rallies, Options pauses.
// Auto hands the Starherd to their standing plan (static/keys/battle_view.js), to watch a battle fight itself.
// Nothing is read, sent or kept. ?seed=N plays that battle again, and ?auto starts with Auto on.
import {createBattleScene} from "./battle_scene.js";
const Battle=window.SebKeysBattle,View=window.SebKeysBattleView,Pad=window.SebKeysPad;
const el=id=>document.getElementById(id);
const canvas=el("battle-canvas"),still=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const count=(n,one,many)=>n+" "+(n===1?one:many);
const STATE={formed:"steady",wavering:"wavering",routing:"routed and running"};
const DOING={hold:"holding its ground",move:"on the march",attack:"attacking",charge:"charging",retreat:"falling back",rally:"rallying"};
const SPEEDS=[1,2,4];
// How much of the field the opening view takes in from side to side: the Starherd's line and a little to spare.
const LINE=330;
const query=new URLSearchParams(location.search);
// Fought from the game (docs/BATTLES.md, "A world won or lost"): the page is in a frame over the game, which is told
// who won and nothing else. The ways back to the game and to another battle are the game's, so they're put away here.
// The world's name is only ever shown as text.
const embed=query.has("embed")&&window.parent!==window,world=(query.get("world")||"").replace(/[^\p{L}\p{N} '’.-]/gu,"").slice(0,40);
if(embed)for(const n of document.querySelectorAll(".battle-solo"))n.hidden=true;

const tellGame=message=>window.parent.postMessage(message,location.origin==="null"?"*":location.origin);

// The battle the address asks for, if it asks for one; and a new one, never the one just played.
function askedSeed(){const asked=Number(query.get("seed"));return Number.isInteger(asked)&&asked>0?asked>>>0:0;}
function freshSeed(){
 let n=0;try{const a=new Uint32Array(1);crypto.getRandomValues(a);n=a[0];}catch(_){n=Date.now()>>>0;}
 return n&&n!==seed?n:((seed||0)+1)>>>0||1;
}
let scene=null;
try{scene=createBattleScene(canvas,{still});}catch(_){el("battle-failed").hidden=false;}
let battle,camera,places,seed,paused=false,speed=0,selected=null,last=null,clock=0,said="",noteLeft=0,moved=false,auto=query.has("auto"),marked=false,padBefore=null;
function start(s){
 seed=s;battle=Battle.createBattle({seed});camera=View.createCamera();places=View.createPlaces();places.sync(battle);selected=null;noteLeft=0;clock=0;last=null;paused=false;
 // The opening view takes in the Starherd's whole line where the screen is wide enough to.
 camera.fit(LINE,(canvas.clientWidth||1)/(canvas.clientHeight||1));
 el("battle-over").hidden=true;el("battle-unit").hidden=true;el("battle-pause").setAttribute("aria-pressed","false");el("battle-pause").textContent="Pause";
 say(auto?"The Starherd hold the near edge of the valley, and the Hush the far one. Whoever holds the beacon at the end has the world."
  :(embed&&world?"The Hush are down on "+world+". ":"")+"You command the Starherd, at the near edge. Choose a unit, then where it should go. Hold the beacon at the end and the world is yours.");
 setAuto(auto);hud();
}
// Why something can't be done, or what an order has changed: said like the rest, and written for a few seconds on the
// unit's card, where the smallest phones show it (they've no room for the line above it while the card is open).
const NOTE=6;
function explain(text){say(text);noteLeft=NOTE;el("battle-unit-note").textContent=text;}
function say(text){if(text&&text!==said){said=text;el("battle-say").textContent=text;}}
const nameOf=u=>Battle.KINDS[u.kind].name,by=id=>battle.state.units.find(u=>u.id===id)||null;
// A single machine "is"; a body of soldiers "are".
const single=u=>Battle.KINDS[u.kind].men===1,are=u=>single(u)?" is":" are",have=u=>single(u)?" has":" have";
const mine=u=>!!u&&u.side==="starherd"&&u.state!=="gone";
// What happened in a step, in words: the latest thing worth saying.
function tell(events){
 for(const e of events){
  const u=by(e.unit);if(!u)continue;
  const who=nameOf(u),theirs=u.side==="hush";
  if(e.kind==="routing")say(who+(theirs?(single(u)?" breaks and runs.":" break and run."):have(u)+" broken, and"+are(u)+" running."));
  else if(e.kind==="wavering")say(who+are(u)+" wavering.");
  else if(e.kind==="rallied")say(who+have(u)+" rallied.");
  else if(e.kind==="charge")say(who+(single(u)?" charges.":" charge."));
  else if(e.kind==="gone"||e.kind==="fled")say(who+(Battle.KINDS[u.kind].still?" has fallen.":have(u)+" left the field."));
 }
}
// An order to the chosen unit, said back in words; and, refused, why. With Auto on, the standing plan would put its own
// order in place of the player's at the next step, so the player's order turns Auto off.
function give(o){
 const u=by(selected);if(!mine(u)||battle.state.ended)return false;
 const target=o.target?by(o.target):null;
 if(battle.order(u.id,o)){
  const was=auto;if(was)setAuto(false);noteLeft=0;
  (was?explain:say)(nameOf(u)+": "+(o.kind==="move"?"march there.":o.kind==="attack"?"attack the "+nameOf(target)+".":o.kind==="charge"?"charge the "+nameOf(target)+".":
   o.kind==="hold"?"hold here.":o.kind==="retreat"?"fall back.":"rally.")+(was?" Auto is off now, and the rest keep the orders they have.":""));
  hud();return true;
 }
 explain(u.state==="routing"?(o.kind==="rally"?nameOf(u)+" can't rally yet: the enemy is too close.":nameOf(u)+are(u)+" running. Only a rally will bring "+(single(u)?"it":"them")+" back.")
  :u.engaged?nameOf(u)+are(u)+" fighting hand to hand: "+(single(u)?"it":"they")+" can only hold or fall back."
  :o.kind==="rally"?nameOf(u)+have(u)+"n't broken: there's no one to rally."
  :Battle.KINDS[u.kind].still?nameOf(u)+" can't move.":nameOf(u)+" can't do that.");
 return false;
}
// The point on the ground: a tap's, or the mark at the middle of the view. On one of your own units it chooses it; with
// a unit chosen, anywhere else is its order.
function point(x,z){
 // Units are found where they're drawn, which is a tenth of a second behind where the rules have them.
 const units=battle.state.units.map(places.at),at=View.unitAt(units,x,z),u=by(selected);
 if(mine(at)&&at.id!==selected){choose(at.id);return;}
 if(mine(u)&&!(at&&at.id===selected)){give(View.orderAt(units,u,x,z));return;}
 selected=at?at.id:null;noteLeft=0;hud();
}
function choose(id,look=false){
 const u=by(id);selected=u&&u.state!=="gone"?u.id:null;noteLeft=0;
 if(u&&look)camera.lookAt(u.x,u.z-(u.side==="starherd"?25:-25));
 if(mine(u))say(nameOf(u)+" chosen. The ground marches "+(single(u)?"it there; an enemy, it goes":"them there; an enemy, they go")+" for it.");
 hud();
}
function setAuto(on){
 auto=on;el("battle-auto").setAttribute("aria-pressed",String(on));el("battle-auto").textContent=on?"Auto: on":"Auto: off";
}
function hud(){
 const s=battle.state,left=Math.max(0,Math.ceil(s.seconds-s.time)),mm=Math.floor(left/60),ss=String(left%60).padStart(2,"0");
 el("battle-clock").textContent=mm+":"+ss+" left";
 const on=side=>s.units.filter(u=>u.side===side&&u.state!=="gone"),steady=list=>list.filter(u=>u.state!=="routing").length;
 const a=on("starherd"),h=on("hush");
 el("battle-tally").textContent="Starherd: "+count(steady(a),"unit","units")+" standing · Hush: "+count(steady(h),"unit","units")+" standing";
 const u=by(selected);
 if(u&&u.state!=="gone"){
  const k=Battle.KINDS[u.kind],one=k.men===1,target=u.order&&u.order.target?by(u.order.target):null,n=View.numbered(s.units).indexOf(u)+1;
  el("battle-unit-name").textContent=(n?n+". ":"")+k.name+(u.side==="hush"?" (the Hush)":" (the Starherd)");
  el("battle-unit-state").textContent=(one?"":u.men+" of "+k.men+" left · ")+"Morale "+Math.round(u.morale)+": "+(STATE[u.state]||u.state);
  el("battle-unit-doing").textContent=u.engaged?"Fighting hand to hand"+(by(u.engaged)?" with the "+nameOf(by(u.engaged)):"")+".":
   "It's "+(DOING[u.order&&u.order.kind]||"waiting")+(target?" the "+nameOf(target):"")+".";
  // Orders are for your own units, while the battle lasts. Rally shows only for a unit that has broken.
  const orders=mine(u)&&!s.ended;el("battle-orders").hidden=!orders;
  if(orders){el("battle-rally").hidden=u.state!=="routing";el("battle-hold").hidden=el("battle-retreat").hidden=u.state==="routing";}
  el("battle-unit").classList.toggle("noting",noteLeft>0);el("battle-unit").hidden=false;
 }else{selected=null;el("battle-unit").hidden=true;}
 // The hint goes once the view has been moved, and stands aside for the unit's card.
 el("battle-hint").hidden=moved||!!selected;
 if(s.ended&&el("battle-over").hidden){
  el("battle-over-title").textContent=s.winner==="starherd"?"The Starherd hold the valley":"The Hush hold the valley";
  el("battle-over-text").textContent=(s.winner==="starherd"?"The world stays loud. ":"Glass will grow here now. ")+
   count(steady(a),"Starherd unit","Starherd units")+" and "+count(steady(h),"Hush unit","Hush units")+" were still standing.";
  // The game counts the result now, not when the pilot goes back, so it can't be lost on the way.
  if(embed)tellGame({type:"wildwake-battle",winner:s.winner});
  el("battle-over").hidden=false;(embed?el("battle-return"):el("battle-again")).focus({preventScroll:true});
 }
}
// The keys held, for moving the view smoothly; and what a controller asks of it.
const held=new Set();
function controller(dt){
 const list=Pad&&typeof navigator.getGamepads==="function"?navigator.getGamepads():[],gp=Pad?Pad.pick(list):null;
 if(!gp){padBefore=null;return;}
 // The first look only notes what's held, so a button already down when the controller is found isn't a press.
 const s=Pad.read(gp),hits=padBefore?Pad.pressed(padBefore,s).filter(n=>s.held[n]):[];padBefore=s;
 if(s.left.x||s.left.y){camera.pan(s.left.x*140*dt,s.left.y*140*dt);moved=marked=true;}
 if(s.right.x)camera.turn(s.right.x*1.4*dt);if(s.right.y)camera.zoom(Math.pow(.35,s.right.y*dt));
 if(s.right.x||s.right.y)marked=true;
 for(const b of hits){
  marked=true;
  if(b==="options")pause(!paused);
  else if(battle.state.ended){if(b==="cross"){if(embed)el("battle-return").click();else again();}}
  else if(b==="r1"||b==="right")choose(View.nextUnit(battle.state.units,selected,1)?.id,true);
  else if(b==="l1"||b==="left")choose(View.nextUnit(battle.state.units,selected,-1)?.id,true);
  else if(b==="cross")point(camera.state.x,camera.state.z);
  else if(b==="square")give({kind:"hold"});
  else if(b==="circle")give({kind:"retreat"});
  else if(b==="triangle")give({kind:"rally"});
 }
}
function frame(now){
 requestAnimationFrame(frame);
 const dt=last===null?0:Math.min(.1,(now-last)/1000);last=now;
 if(!battle)return;
 noteLeft=Math.max(0,noteLeft-dt);
 // The view moves whether or not the battle is paused: 140 units a second across the field at the starting distance.
 const pan=140*dt,right=(held.has("right")?1:0)-(held.has("left")?1:0),forward=(held.has("up")?1:0)-(held.has("down")?1:0);
 if(right||forward){camera.pan(right*pan,forward*pan);moved=marked=true;}
 if(held.has("turnLeft"))camera.turn(-1.4*dt);if(held.has("turnRight"))camera.turn(1.4*dt);
 if(held.has("closer"))camera.zoom(Math.pow(.35,dt));if(held.has("further"))camera.zoom(Math.pow(1/.35,dt));
 controller(dt);
 if(!paused&&!battle.state.ended){
  // The rules step in tenths of a second whatever the frame rate, so the same battle always plays out the same.
  let span=dt*SPEEDS[speed];clock+=span;
  while(span>1e-9){const step=Math.min(Battle.TICK,span);if(auto)View.standingPlan(battle);battle.step(step);places.sync(battle);tell(battle.state.events);span-=step;}
 }
 hud();places.sync(battle);
 if(scene)scene.draw(battle,camera,{places,time:still?0:clock,selected,mark:marked});
}
function pause(on){
 paused=on;el("battle-pause").setAttribute("aria-pressed",String(on));el("battle-pause").textContent=on?"Resume":"Pause";
}
function again(){start(freshSeed());canvas.focus({preventScroll:true});}
el("battle-pause").addEventListener("click",()=>pause(!paused));
el("battle-speed").addEventListener("click",()=>{speed=(speed+1)%SPEEDS.length;el("battle-speed").textContent="Speed "+SPEEDS[speed]+"×";});
el("battle-auto").addEventListener("click",()=>{setAuto(!auto);if(!battle.state.ended)explain(auto?"The Starherd fight on their own plan now.":"Auto is off. The Starherd keep the orders they have till you give them new ones.");});
el("battle-again").addEventListener("click",again);
// Back to the game with who won. To this page's own origin only (a page opened from a file has none to name).
el("battle-return").hidden=!embed;
el("battle-return").addEventListener("click",()=>{if(embed&&battle.state.ended)tellGame({type:"wildwake-battle-back"});});
el("battle-unit-close").addEventListener("click",()=>{selected=null;hud();canvas.focus({preventScroll:true});});
for(const [id,kind] of [["battle-hold","hold"],["battle-retreat","retreat"],["battle-rally","rally"]])el(id).addEventListener("click",()=>give({kind}));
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
 // But [ and ] are typed with AltGr (which arrives as Ctrl and Alt together) or Option on many keyboards.
 const typed=(e.key==="["||e.key==="]")&&e.altKey&&!e.metaKey;
 if((e.ctrlKey||e.metaKey||e.altKey)&&!typed)return;
 const onButton=e.target instanceof HTMLButtonElement||e.target instanceof HTMLAnchorElement;
 if(onButton&&(e.key===" "||e.key==="Enter"))return;
 const key=e.key.length===1?e.key.toLowerCase():e.key,k=KEYS[key];
 if(k){held.add(k);e.preventDefault();return;}
 if(key==="p"||key===" "){pause(!paused);e.preventDefault();return;}
 if(key==="Escape"){if(selected){selected=null;hud();}return;}
 if(battle.state.ended)return;
 if(/^[1-9]$/.test(key)){const u=View.numbered(battle.state.units)[Number(key)-1];if(mine(u)){marked=true;choose(u.id,true);}else if(u)explain("Unit "+key+" is no longer on the field.");}
 else if(key==="]"){marked=true;choose(View.nextUnit(battle.state.units,selected,1)?.id,true);}
 else if(key==="["){marked=true;choose(View.nextUnit(battle.state.units,selected,-1)?.id,true);}
 else if(key==="Enter"){marked=true;point(camera.state.x,camera.state.z);e.preventDefault();}
 else if(key==="h")give({kind:"hold"});
 else if(key==="r")give({kind:"retreat"});
 else if(key==="y")give({kind:"rally"});
});
addEventListener("keyup",e=>{const k=KEYS[e.key.length===1?e.key.toLowerCase():e.key];if(k)held.delete(k);});
addEventListener("blur",()=>held.clear());
// Dragging moves the view; two fingers pinch it closer or further; a press that hardly moves is a tap on the field.
// Only the main button counts: a right or middle click is no order.
const fingers=new Map();let pinch=null,travelled=0;
canvas.addEventListener("pointerdown",e=>{if(e.button!==0)return;canvas.setPointerCapture?.(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});travelled=fingers.size>1?99:0;pinch=null;marked=false;canvas.focus({preventScroll:true});});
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
 if(!f||!scene||travelled>8||e.type!=="pointerup"||e.button!==0)return;
 const r=canvas.getBoundingClientRect(),at=scene.groundAt((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
 if(at)point(at.x,at.z);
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
  return {seed,paused,auto,embed,world,speed:SPEEDS[speed],still,time:+s.time.toFixed(2),ended:s.ended,winner:s.winner,selected,mark:marked,
   camera:{x:+camera.state.x.toFixed(2),z:+camera.state.z.toFixed(2),dist:+camera.state.dist.toFixed(2),yaw:+camera.state.yaw.toFixed(3)},
   units:s.units.map(u=>({id:u.id,kind:u.kind,side:u.side,men:u.men,state:u.state,x:+u.x.toFixed(1),z:+u.z.toFixed(1),order:u.order?u.order.kind:null,target:u.order&&u.order.target||null})),
   scene:scene?scene.info():null};
 },
 // Where a unit, or a point on the field, is on the screen, in CSS pixels, for a test's tap.
 where(id){const u=by(id);return u?this.spot(u.x,u.z):null;},
 spot(x,z){const p=scene?scene.screenOf(x,z,1):null,r=canvas.getBoundingClientRect();return p?{x:r.left+p.x*r.width,y:r.top+p.y*r.height}:null;}
};
