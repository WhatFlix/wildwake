// Wildwake (docs/WILDWAKE.md): the page. It builds the galaxy from the game's own stars (static/keys/world.js, own) with a
// new seed for each run, and flies the Taurus through it. While the page is open and in view it reads the space weather
// again at most every five minutes; the weather changes every quarter of an hour, which changes storms but moves
// nothing. Nothing is fetched: the game is plain files, and everything it keeps stays on the device.
//
// A run is static/keys/fight.js. Arriving at a system lists the missions it offers (static/keys/missions.js) on a board
// at the side: tap one, or press its number. The page shows the points, the combo, the ship's shields, the world's and the
// hold, says what happens in words, raises points where they were won, and marks the edge of the screen where bears,
// the next gate, pods, a mothership's generators or core, a landing's beacon, or the caches and the ship in a valley
// are out of sight. Scores never name a coin. Of a run, only the best score is kept, on this
// device: the first card and the end card say what it is, and the end card says when a run beats it. The end card also
// flies the same galaxy again, from the same seed, or a new one.
//
// The screen keeps its middle clear for flying. The system you're in is at the top left, with its storm and when the
// space weather was read, and more about it behind More; the points, the shields, the view, Pause and Leave are at the top right; the mission under way is at the top;
// the missions on offer are at the side and can be closed; and the radar, the next system and the jump are at the bottom
// left (static/keys/map.js), though on a touch screen Next and Jump sit at the bottom right, beside Boost and Thrust,
// and the next system is beside the radar, or on a phone held upright at the top right, under the points. The radar opens the galaxy map, which holds the run still while it's open. A crosshair
// shows where the nose points, and a bracket round whatever a shot would lock on to. The view is from behind the Taurus or
// from its cockpit. While a run is on, the site's bar steps aside, and Leave is at the top right, after Pause.
//
// Dragging anywhere on the galaxy, with a finger or the mouse, steers: the ship turns the way the drag goes, so a phone
// needs no arrows. A tap or click on a star a lane leads to chooses it. Keyboard: arrows or A and D turn, up and down
// climb and dive, W thrusts, Shift boosts, S brakes, Space fires, T chooses the next system along a lane, J jumps, M
// opens the map, V changes the view and P pauses; on the ground, A and D step sideways instead. Touch: drag to steer,
// and hold the buttons to fire, boost and thrust; on the ground, the stick walks and Jets fires the suit's jets.
// Fire is a big circle under the left thumb, above the map, and Boost and Thrust are under the right. As in a shooter on
// a phone, a thumb held on a button and slid steers as a drag does, so a thumb can fire and aim at once, and one thumb
// can steer while the other holds its button.
//
// Sound (static/keys/sound.js) starts with the first tap, Start, and follows a switch beside Start and on the pause card,
// which the device remembers. Each step's events have their sounds, and the engine hums with the ship's speed.
import {createScene} from "./scene.js";
import {createRadar,createGalaxyMap} from "./map.js";
import {createSound} from "./sound.js";
import {createStory} from "./story_page.js";
import {createConversation} from "./conversation_page.js";
import {createHangar} from "./hangar_page.js";
import {createHome} from "./home_page.js";
import {createCarrier} from "./carrier_page.js";
import {createSuit} from "./suit_page.js";
import {createTuck} from "./tuck.js";

const Pad=window.SebKeysPad;
const World=window.SebKeysWorld,Fight=window.SebKeysFight,Missions=window.SebKeysMissions,Rules=window.SebKeysRules,Ground=window.SebKeysGround,Rover=window.SebKeysRover,Mine=window.SebKeysMine,Places=window.SebKeysPlaces;
const SHIFT_MS=5*60*1000;
const el=id=>document.getElementById(id);
const canvas=el("keys-canvas"),stage=el("keys");
const still=window.matchMedia?window.matchMedia("(prefers-reduced-motion: reduce)").matches:false;
const phone=window.matchMedia?window.matchMedia("(pointer: coarse)").matches:false;
// On a phone held upright the bottom is the thumbs', so the next system's line goes up to the top right, under the
// points; anywhere else it's with the map. It moves as the phone turns.
const upright=window.matchMedia?window.matchMedia("(pointer: coarse) and (max-width: 600px) and (min-height: 521px)"):null;
function placeTarget(){
 const line=el("keys-target"),side=document.querySelector(".keys-side");
 if(upright&&upright.matches){if(line.parentNode!==side)side.append(line);}
 else if(line.parentNode!==el("keys-next"))el("keys-next").prepend(line);
}
if(upright){placeTarget();if(upright.addEventListener)upright.addEventListener("change",placeTarget);}
const when=v=>window.SebWhen?window.SebWhen.at(v):new Date(v).toLocaleString();

let scene=null,run=null,galaxy=null,snapshot=null,paused=false,started=false,frame=0,last=0,lastRead=0,reading=null,asked=false;
// What this device remembers: the view, whether the system's details are open, the sound switch, the best score, and
// the game's progress (the hangar, home, story and the like, each kept by its own module). Nothing leaves the device.
const kept=(key,fallback)=>{try{return localStorage.getItem("seb-keys-"+key)||fallback;}catch(_){return fallback;}};
// Whether it was kept: a full or blocked device refuses the write.
const keep=(key,value)=>{try{localStorage.setItem("seb-keys-"+key,value);return true;}catch(_){return false;}};
// The game once kept its last reading of another galaxy here; nothing reads it now, so it's cleared away.
try{localStorage.removeItem("seb-keys-snapshot");}catch(_){}
const sound=createSound();
// Sound a browser holds back starts at the first click, tap or key, wherever it lands. A run started from a controller
// alone says what's needed, as the controller's buttons can't start it.
for(const type of ["keydown","pointerdown","touchend"])addEventListener(type,e=>{if(e.isTrusted)sound.nudge();},true);
const SOUND_WAITS="Sound is waiting for a click, a tap or a key.";
// The best score on this device. It's kept the moment a run passes it, so leaving mid-run keeps it too. Anything kept
// that isn't a whole number of points counts as no best yet.
const bestKept=()=>{const n=Number(kept("best","0"));return Number.isSafeInteger(n)&&n>0?n:0;};
let best=bestKept(),bestBefore=best,runSeed=0;
const bestLine=()=>best?"Your best on this device: "+points(best)+".":"";
// A score past the best is kept at once, unless another tab has kept a higher one meanwhile.
function beat(){
 if(!run||run.state.score<=best)return;
 best=Math.max(run.state.score,bestKept());if(best===run.state.score)keep("best",String(best));
}
let view=kept("view","chase")==="cockpit"?"cockpit":"chase",footView=kept("footview","eye")==="behind"?"behind":"eye",driveView=kept("driveview","behind")==="seat"?"seat":"behind",labelledAfoot=false,labelledDriving=false,mapOpen=false,boardClosed=false;
const input={left:false,right:false,up:false,down:false,thrust:false,boost:false,brake:false,fire:false,sideLeft:false,sideRight:false};
const say=text=>{el("keys-say").textContent=text;};
const figure=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,",");
const points=n=>figure(n)+(n===1?" point":" points");
const count=(n,one,many)=>n+" "+(n===1?one:many);
const NAME={heart:"Beyond the core",whale:"The Whale",hush:"The Hush",battle:"Battle for the valley",haul:"The Long Haul",defend:"Defend the world",bonus:"Bonus defence",storm:"Storm run",salvage:"Salvage",raid:"Raid the mothership",escort:"Escort the convoy",recon:"Scan the anomalies",land:"Land and explore"};
// A mission named in a sentence: "the storm run is still on offer".
const NOUN={heart:"flight to URSA's heart",whale:"evacuation",hush:"Hush shoal",battle:"planetary battle",storm:"storm run",salvage:"salvage",raid:"raid",escort:"escort",recon:"recon",land:"landing"};
// What a mission asks and pays, for its button on the board.
function detail(kind,sys){
 if(kind==="heart")return Missions.MISSIONS.heart.gates+" lights out to URSA's heart · where the story ends";
 if(kind==="whale"){const b=Missions.brief("whale",sys.storm.level);return b.people+" people to bring out · "+b.seconds+" seconds before it moves on";}
 if(kind==="hush"){const b=Missions.brief("hush",sys.storm.level);return count(b.prisms,"crystalline prism","crystalline prisms")+" · radio silence · "+figure(Missions.MISSIONS.hush.reward+Missions.MISSIONS.hush.perLevel*sys.storm.level)+" for breaking the shoal";}
 if(kind==="battle"){const b=Missions.brief("battle",sys.storm.level);return b.starherd+" Starherd units vs "+b.hush+" Hush · hold the valley beacon";}
 if(kind==="haul"){
  // Home's freighter: the seams still sealed, as the ones cracked before stay open.
  const h=run.state.haul,sealed=Missions.MISSIONS.haul.seams-(h?h.open.length:0);
  return (sealed<Missions.MISSIONS.haul.seams?sealed+" of "+Missions.MISSIONS.haul.seams+" seams still sealed":count(sealed,"seam","seams")+" to crack")+" · each one stays open";
 }
 const level=sys.storm.level;
 if(kind==="defend"){const o=Fight.offer(level);return count(o.waves,"wave","waves")+" · "+figure(o.bonus)+" for defending";}
 if(kind==="bonus")return "1 wave of "+Fight.bearsIn(level,Fight.waves(level))+" bears · "+figure(Missions.MISSIONS.bonus.reward*level)+" for defending";
 const b=Missions.brief(kind,level);
 if(kind==="storm")return b.gates+" gates in "+b.seconds+" seconds";
 if(kind==="raid")return count(b.generators,"generator","generators")+" · "+count(b.turrets,"turret","turrets")+" · "+figure(Missions.MISSIONS.raid.reward*level)+" for the core";
 if(kind==="escort")return count(b.ships,"freighter","freighters")+" to see through · "+count(b.raids,"raid","raids")+" · "+figure(Missions.MISSIONS.escort.reward+Missions.MISSIONS.escort.perLevel*level)+" for all of them";
 if(kind==="recon")return count(b.anomalies,"anomaly","anomalies")+" to scan in "+b.seconds+" seconds · "+figure(Missions.MISSIONS.recon.reward+Missions.MISSIONS.recon.perLevel*level)+" for all of them";
 if(kind==="land")return count(b.caches,"cache","caches")+" to find · "+figure(Missions.MISSIONS.land.reward+Missions.MISSIONS.land.perLevel*level)+" for finding them all";
 return count(b.seams,"seam","seams")+" to crack · "+b.pods+" pods for the hangar";
}
const hold=h=>count(h.parts,"part","parts")+" · "+count(h.paint,"paint pot","paint pots");
// "1, 2 or 3", for the keys that take each mission on offer.
const keysFor=n=>{const k=Array.from({length:n},(_,i)=>String(i+1));return k.length<2?k[0]:k.slice(0,-1).join(", ")+" or "+k[k.length-1];};
function offersLine(list){
 if(!list.length)return "";
 const names=list.map((k,i)=>k==="haul"?(i?"the Long Haul":NAME[k]):i?NAME[k].toLowerCase().replace(/^bonus/,"a bonus").replace(/^storm/,"a storm").replace(/^salvage/,"salvage"):NAME[k]);
 const said=names.length<2?names[0]:names.slice(0,-1).join(", ")+" or "+names[names.length-1];
 const how=phone?(list.length===1?"Tap it below to take it.":"Tap one below to take it."):(list.length===1?"Press 1 to take it.":"Press "+keysFor(list.length)+" to take one.");
 return count(list.length,"mission","missions")+" here: "+said+". "+how;
}

// ?quality=high or ?quality=low chooses how richly the galaxy is drawn; otherwise the device decides (static/keys/look.js).
try{scene=createScene(canvas,{still,phone,quality:new URLSearchParams(location.search).get("quality")});}
catch(error){el("keys-intro").hidden=true;el("keys-fallback").hidden=false;}
el("keys-motion").hidden=!still;

function fresh(){
 try{const a=new Uint32Array(1);crypto.getRandomValues(a);if(a[0])return a[0];}catch(_){}
 return (Date.now()>>>0)||1;
}
function seed(){return World.fromCode(new URLSearchParams(location.search).get("run"))||fresh();}
// The galaxy's space weather now (static/keys/world.js, own): the game's own stars, their storms changing every quarter of
// an hour. Nothing is fetched.
function read(){lastRead=Date.now();return World.own(Date.now());}

// What the bar at the top says about the system you're in.
function storyOf(sys){
 if(sys.port)return "Quiet port: a harbour the space weather never reaches.";
 if(sys.uncharted)return "Uncharted: no one has read its weather.";
 const size=Math.abs(sys.coin.change).toFixed(1),story=sys.flavour==="siege"?" · Bear siege":sys.flavour==="stampede"?" · Stampede":"";
 return sys.storm.name+story+" · wind force "+size;
}
// When the system's world was founded and what it wears for its age, or nothing when its founding isn't known.
function ageLine(sys){
 if(!sys.age)return "";
 const marks=[sys.world.rings?"rings":"",sys.world.moons?count(sys.world.moons,"moon","moons"):""].filter(Boolean).join(" and ");
 return "Founded in "+sys.age.launched.slice(0,4)+" · "+count(sys.age.years,"year","years")+(marks?": "+marks:"");
}
// The mission in words. A defence: its story, the wave, the bears still to come and the world's shield. A storm run:
// the next gate and the seconds left. A salvage: the seams cracked while any are sealed, the pods caught, and any lost.
// A raid: the generators down while any stand, then the core's hits, whether the bay is shut, and once the core is down
// the seconds left to get clear. A landing: the beacon to fly through, going down, the caches found and how far the ship
// is, and taking off. A world defended says whether the bears' mothership is still there to raid.
const STORY={siege:"Bear siege",stampede:"Stampede"};
// The cells the pilot holds on a landing, for the mission line: a wide or long beam with the seconds it has left, a
// pulse ready and a guard up.
function cellsHeld(f){
 const t=run.state.time,out=[],p=f.perks||{};
 if(p.wide>t)out.push("wide beam "+Math.ceil(p.wide-t)+" s");
 if(p.long>t)out.push("long beam "+Math.ceil(p.long-t)+" s");
 if(p.pulse>0)out.push(p.pulse===1?"pulse ready":p.pulse+" pulses ready");
 if(p.guard)out.push("guard up");
 return out;
}
// The level site, for the mission line: an outpost there, or, with the pilot at its ring, what building one takes.
function siteLine(f){
 if(!f.site)return "";
 // A friend's outpost, opened from their code: theirs to change. Defending it, how many bears got through, and once
 // every bear has come, that it held.
 if(f.visit){const d=f.defence||{};
  return " · "+(f.visit.pilot||"a friend")+"'s outpost: you're visiting"+(d.breached?" · "+d.breached+" through":"")+(d.held?" · held":"");}
 const near=Math.hypot(f.walker.x-f.site.x,f.walker.z-f.site.z)<=f.site.r+2;
 // An outpost: in its ring, what its mine, then its shield dome, then its deeper drill, takes (static/keys/mine.js).
 if(f.outpost){
  const tier=run.nextTier();if(!tier)return " · your outpost, with its mine, dome, drill and repair bay";
  if(!near)return " · your outpost is here";
  if(tier==="drill"||tier==="bay"){const k=tier==="drill"?Mine.DRILL.resource:Mine.BAY.resource,have=f.tiers.stock,sys=galaxy.systems[run.state.flight.system],
   what=sys?Mine.resourceOf(sys).name:"of its resource",thing=tier==="drill"?"deeper drill":"repair bay",verb=tier==="drill"?"fit":"build";
   return have>=k?" · your outpost: hold "+(phone?"Fire":"Space")+" to "+verb+" its "+thing+", for "+k+" "+what:" · your outpost: a "+thing+" takes "+k+" "+what+", "+have+" so far";}
  const n=run.tierCost(tier),have=run.state.salvage.parts,what=tier==="mine"?"mine":"shield dome";
  return have>=n?" · your outpost: hold "+(phone?"Fire":"Space")+" to build its "+what+", for "+n+" parts":
   " · your outpost: a "+what+" takes "+n+" parts, "+have+" so far";
 }
 if(!near)return "";
 if(run.outpostsFull())return " · you've built "+Ground.SITE.most+" outposts, the most this device keeps";
 const n=Ground.SITE.parts,have=run.state.salvage.parts;
 return have>=n?" · hold "+(phone?"Fire":"Space")+" in the ring to build a pad and beacon, for "+n+" parts":
  " · a pad and beacon here take "+n+" parts from the hold: "+count(have,"part","parts")+" so far";
}
function fightLine(){
 const r=run.state,f=r.fight,sys=galaxy.systems[r.flight.system],done=r.decided[sys.id];
 if(f&&f.kind==="heart")return "Beyond the core · "+(f.arrived?"URSA is listening":f.gate<f.gates.length?"light "+(f.gate+1)+" of "+f.gates.length:"URSA's heart");
 if(f&&f.kind==="battle"&&f.battle){
  const st=f.battle.state,star=st.units.filter(u=>u.side==="starherd"&&u.state!=="gone").reduce((n,u)=>n+u.men,0);
  const hu=st.units.filter(u=>u.side==="hush"&&u.state!=="gone").reduce((n,u)=>n+u.men,0);
  return "Battle for the valley · Starherd "+star+" vs Hush "+hu;
 }
 if(f&&f.kind==="hush"&&f.shoal){
  const prisms=f.shoal.units.filter(u=>u.kind==="prism").length,shards=f.shoal.units.length-prisms;
  const parts=[prisms?count(prisms,"prism","prisms"):"",shards?count(shards,"shard","shards"):""].filter(Boolean).join(" · ");
  const frost=r.frost>=.15?" · crystal growth (boost to shed)":"";
  return "The Hush · "+(parts||"breaking")+" · radio silence"+frost;
 }
 if(f&&f.kind==="storm"){
  const left=Math.max(0,Math.ceil(f.deadline-r.time-1e-9));
  return "Storm run · "+(f.gate<f.gates.length?"gate "+(f.gate+1)+" of "+f.gates.length:"the eye")+" · "+count(left,"second","seconds")+" left";
 }
 if(f&&f.kind==="salvage"){
  const sealed=f.cracked<f.seams.length?" · "+f.cracked+" of "+f.seams.length+" seams cracked":"";
  if(f.whale)return "The Whale · "+f.cracked+" of "+f.seams.length+" harvesters open · "+f.got+" of "+f.total+" people out · "+
   count(Math.max(0,Math.ceil(f.deadline-r.time-1e-9)),"second","seconds")+" before it moves on";
  return (f.haul?"Long Haul":"Salvage")+sealed+" · "+f.got+" of "+f.total+" pods"+(f.lost?" · "+f.lost+" lost":"");
 }
 if(f&&f.kind==="escort"){
  const flying=f.ships.length-f.lost-f.through,raids=f.raid<f.raids?"raid "+(f.raid+1)+" of "+f.raids+" coming":"no more raids";
  return "Escort · "+count(flying,"freighter","freighters")+" flying"+(f.through?" · "+f.through+" through":"")+(f.lost?" · "+f.lost+" lost":"")+" · "+
   (f.bears.length?count(f.bears.length,"bear","bears")+" on them":raids);
 }
 if(f&&f.kind==="recon"){
  const left=count(Math.max(0,Math.ceil(f.deadline-r.time-1e-9)),"second","seconds"),R=Missions.MISSIONS.recon;
  // The scan under way, as a share, while the ship holds within reach of an anomaly.
  const on=f.anomalies.find(a=>!a.done&&a.scan>0&&Math.hypot(a.x-r.flight.ship.x,a.y-r.flight.ship.y,a.z-r.flight.ship.z)<=a.reach);
  return "Recon · "+f.scanned+" of "+f.total+" scanned"+(on?" · scanning "+Math.min(99,Math.floor(on.scan/R.scan*100))+"%":"")+" · "+left+" left";
 }
 if(f&&f.kind==="raid"){
  if(f.escape)return "Raid · get clear · "+count(Math.max(0,Math.ceil(f.escape.until-r.time-1e-9)),"second","seconds")+" left";
  const core=f.targets.find(t=>t.kind==="core"),bay=f.targets.find(t=>t.kind==="bay");
  const now=f.down<f.generators?f.down+" of "+f.generators+" generators down":"the core is open · "+(core.hits-core.left)+" of "+core.hits+" hits";
  return "Raid · "+now+(bay.down?" · the bay is shut":"");
 }
 if(f&&f.kind==="land"){
  if(f.phase==="beacon")return "Land and explore · fly through the beacon";
  if(f.phase==="down")return "Land and explore · going down";
  if(f.phase==="up")return "Land and explore · taking off";
  const far=Math.round(Math.max(0,Ground.gap(f.pad,f.walker)))+" m",held=cellsHeld(f);
  return (f.found<f.total?"Land and explore · "+f.found+" of "+f.total+" caches · the ship "+far+" away":"Land and explore · every cache found · back to the ship, "+far)+
   (held.length?" · "+held.join(" · "):"")+siteLine(f);
 }
 if(f){
  const left=f.bears.length+f.waiting,shield="world shield "+f.shield+" of 5";
  // With the Ursa Major come, how many of its hits are left, then the bears still about.
  const u=f.boss&&!f.boss.down?f.bears.find(b=>b.type==="ursa"):null;
  const wave=u?"the Ursa Major · "+count(u.hp,"hit left","hits left")+(left>1?" · "+count(left-1,"bear about","bears about"):""):
   f.wave?"wave "+f.wave+" of "+f.waves+" · "+count(left,"bear left","bears left"):"bears are coming";
  return (f.kind==="bonus"?"Bonus defence":STORY[f.flavour]||"Bears")+" · "+wave+" · "+shield;
 }
 if(done==="defended")return r.offers.includes("raid")?"World defended. The bears' mothership is still here.":"World defended. No more bears here this run.";
 if(done==="overrun")return "The bears hold this world for the rest of this run.";
 return "";
}
let fightShown=null;
// The mission under way keeps clear of the crosshair and of the middle of the screen, where the flying is: the middle
// 40% across, from 30% to 65% of the way down, which the board of missions keeps clear of too. Its place is under the
// top row. Where that would cover the crosshair or reach into the middle, as on most phones held upright, it goes low
// instead (play.css, .is-low): over the controls at the bottom, between those on the left and those on the right where
// they leave room, as on a phone on its side, or else over those on the right, and never over a control or the
// missions on offer. Where there's no such room, as with the missions open on a phone held upright, it stays in its
// place if that's clear of the crosshair, or else sits just under the crosshair (.is-under-sights), never over it.
// Where each place is, is measured only when its words, the screen's size, the top row or the controls change; each
// frame then only compares them with the crosshair. It moves as soon as its place would cover the crosshair, and back
// only once there's room to spare, so it doesn't jump about as the ship sways or its words change.
const CLEAR=8,GAP=8,MIDDLE={left:.3,right:.7,top:.3,bottom:.65};let clear=null;
// What the line never goes over: the controls at the bottom and the missions on offer.
const CONTROLS="#keys-dock button,#keys-dock .keys-target,#keys-board,#keys-missions";
const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
const reachInto=(box,middle)=>box.left<middle.right&&box.right>middle.left?Math.max(0,Math.min(box.bottom,middle.bottom)-Math.max(box.top,middle.top)):0;
function mode(to){
 const hud=el("keys-hud");clear.mode=to;hud.classList.toggle("is-low",to==="low");hud.classList.toggle("is-under-sights",to==="under");
}
// Where the line goes low: tried along the bottom, between the controls there, and over the controls on the right, each
// bounded only by the controls level with it. A place where the line would overlap a control or the missions on offer,
// or leave the screen, isn't taken; of the rest, the one reaching least into the middle is. In the page's pixels: its
// left and right, top and bottom. Measured with the line in each place, so only when the layout changes.
function lowPlace(stage,middle){
 const node=el("keys-fight"),hud=el("keys-hud"),mid=stage.left+stage.width/2;
 const near=[...document.querySelectorAll(CONTROLS)]
  .map(n=>n.getBoundingClientRect()).filter(q=>q.width&&q.height);
 if(!near.length)return null;
 const put=(left,right)=>{hud.style.setProperty("--keys-low-left",Math.round(left-stage.left)+"px");hud.style.setProperty("--keys-low-right",Math.round(stage.right-right)+"px");};
 const at=bottom=>{
  let left=stage.left+12,right=stage.right-12,box=null;
  for(let pass=0;pass<3;pass++){
   put(left,right);hud.style.setProperty("--keys-low-top",Math.round(bottom-stage.top-node.getBoundingClientRect().height)+"px");
   box=node.getBoundingClientRect();
   const level=near.filter(q=>q.top<box.bottom&&q.bottom>box.top);
   const l=Math.max(stage.left+12,...level.filter(q=>q.left+q.width/2<mid).map(q=>q.right+GAP));
   const r=Math.min(stage.right-12,...level.filter(q=>q.left+q.width/2>=mid).map(q=>q.left-GAP));
   if(Math.abs(l-left)<1&&Math.abs(r-right)<1)break;left=l;right=r;
  }
  const fits=box.left>=stage.left&&box.right<=stage.right&&box.top>=stage.top&&!near.some(q=>overlaps(box,q));
  return fits?{left,right,top:box.top,bottom:box.bottom,reach:reachInto(box,middle)}:null;
 };
 const rights=near.filter(q=>q.left+q.width/2>=mid);
 const tried=[at(Math.max(...near.map(q=>q.bottom))),rights.length?at(Math.min(...rights.map(q=>q.top))-GAP):null].filter(Boolean);
 return tried.sort((a,b)=>a.reach-b.reach)[0]||null;
}
function clearOfSights(aim){
 const node=el("keys-fight"),hud=el("keys-hud");
 if(!aim||node.hidden){if(clear){clear=null;hud.classList.remove("is-low","is-under-sights");}return;}
 const size=innerWidth+"x"+innerHeight;
 if(!clear||clear.size!==size||clear.line!==fightShown){
  // New words keep it where it was, low, under the crosshair or in its place, unless they change what fits.
  const was=clear&&clear.size===size?clear.mode:"place",at=clear&&clear.size===size?clear.at:0;
  hud.classList.remove("is-low","is-under-sights");
  const stage=canvas.getBoundingClientRect(),box=node.getBoundingClientRect();
  const middle={left:stage.left+stage.width*MIDDLE.left,right:stage.left+stage.width*MIDDLE.right,
   top:stage.top+stage.height*MIDDLE.top,bottom:stage.top+stage.height*MIDDLE.bottom};
  hud.classList.add("is-low");const low=lowPlace(stage,middle);hud.classList.remove("is-low");
  if(low){hud.style.setProperty("--keys-low-left",Math.round(low.left-stage.left)+"px");hud.style.setProperty("--keys-low-right",Math.round(stage.right-low.right)+"px");
   hud.style.setProperty("--keys-low-top",Math.round(low.top-stage.top)+"px");}
  // Its place counts as in the middle when it reaches further into it than low would.
  clear={size,line:fightShown,top:box.top-stage.top,bottom:box.bottom-stage.top,middle:!!low&&reachInto(box,middle)>low.reach,
   low:!!low,lowTop:low?low.top-stage.top:0,lowBottom:low?low.bottom-stage.top:0,mode:"place",at};
  if(was==="low"&&low||was!=="low"&&clear.middle)mode("low");else if(was==="under")mode("under");
 }
 const covers=clear.bottom+CLEAR>aim.top&&clear.top<aim.bottom+CLEAR,roomy=clear.bottom+CLEAR+16<=aim.top||clear.top>=aim.bottom+CLEAR+16;
 const lowCovers=clear.lowBottom+CLEAR>aim.top&&clear.lowTop<aim.bottom+CLEAR;
 // Back to its place once there's room to spare there, and nothing to gain low.
 if(clear.mode!=="place"&&roomy&&!clear.middle){mode("place");return;}
 if(clear.mode==="place"&&!covers&&!clear.middle)return;
 // Low where there's a low place clear of the crosshair; else in its place if that's clear of it; else just under it.
 if(clear.low&&!lowCovers){if(clear.mode!=="low")mode("low");return;}
 if(!covers){if(clear.mode!=="place")mode("place");return;}
 if(clear.mode!=="under"||aim.bottom>clear.at+2||aim.bottom<clear.at-16){
  clear.at=Math.round(aim.bottom);hud.style.setProperty("--keys-aim-bottom",clear.at+"px");mode("under");
 }
}
function tally(){
 const r=run.state;el("keys-points").textContent=points(r.score);
 const combo=el("keys-combo");combo.hidden=r.combo<2;combo.textContent=r.combo+"× combo";
 el("keys-shields").textContent="Shields "+r.shields+" of 3";
 const h=el("keys-hold");h.hidden=!(r.salvage.parts+r.salvage.paint);h.textContent="Hold: "+hold(r.salvage);
 // A load in the rover's bed is shown under the hold, as it isn't banked till the rover is back by the ship.
 const bed=r.fight&&r.fight.rover?r.fight.rover.bed||0:0,b=el("keys-bed");b.hidden=!bed;if(bed)b.textContent="Rover's bed: "+bed+" to bank";
 // The mission under way breaks only between its parts, so "2 bears left" stays whole on a narrow screen, and a line of
 // one sentence wraps like any other. It's written again only when it changes.
 const line=fightLine(),node=el("keys-fight");node.hidden=!line;
 if(line!==fightShown){fightShown=line;node.replaceChildren(...line.split(" · ").flatMap((part,i)=>{
  const span=document.createElement("span");span.className="keys-part";span.textContent=part;return i?[" · ",span]:[span];}),
  // Its close box (static/keys/tuck.js) stays at its end.
  ...[...node.querySelectorAll(":scope>.keys-tuck")]);}
 board();
}
// The missions this system offers, one button each, in the order they're listed. Drawn again only when they change, and
// opened again then if it was closed. Closed, it leaves a button at the side that opens it.
let boardKey=null;
function board(){
 const r=run.state,list=r.over||r.flight.jump?[]:r.offers,key=r.flight.system+":"+list.join(","),box=el("keys-offers");
 const chip=el("keys-missions"),label=count(list.length,"mission","missions");chip.hidden=!list.length||!boardClosed;
 if(chip.textContent!==label)chip.textContent=label;
 if(key===boardKey)return;boardKey=key;boardClosed=false;chip.hidden=true;
 el("keys-board").hidden=!list.length;box.textContent="";
 const sys=galaxy.systems[r.flight.system];
 list.forEach((kind,i)=>{
  const b=document.createElement("button");b.type="button";b.className="keys-offer quiet";b.dataset.mission=kind;
  const k=document.createElement("span");k.className="keys-offer-key";k.setAttribute("aria-hidden","true");k.textContent=String(i+1);
  const name=document.createElement("span");name.className="keys-offer-name";name.textContent=NAME[kind];
  const more=document.createElement("span");more.className="keys-offer-detail";more.textContent=detail(kind,sys);
  b.append(k,name,more);onPress(b,()=>take(kind),true);box.appendChild(b);
 });
}
function take(kind){
 if(!run||paused||run.state.over||!run.take(kind))return;
 sound.play("mission");tell(run.state.events.filter(e=>e.kind==="mission"));hud();canvas.focus({preventScroll:true});
}
function hud(){
 const g=run.flight.state,sys=galaxy.systems[g.system],sector=galaxy.sectors[sys.sector];
 el("keys-sector").textContent=(sys.core?"The core · ":"")+(sector?sector.name:"");
 // The heading is the star's name alone, so a long one still fits a phone beside More.
 el("keys-system").textContent=sys.coin.name;
 el("keys-storm").textContent=storyOf(sys);
 const age=el("keys-age"),line=ageLine(sys);age.hidden=!line;age.textContent=line;
 // When the space weather was read is always on screen. The run's code is behind More.
 el("keys-source").textContent="Space weather, read "+when(galaxy.at)+".";
 el("keys-run").textContent="Run "+galaxy.code+".";
 const t=g.jump?g.jump.to:g.target,jump=el("keys-jump");
 if(t===null||t===undefined){el("keys-target").textContent=phone?"Next system: tap Next, or a star a lane leads to.":"Next system: press T, or click a star a lane leads to.";jump.disabled=true;}
 else{const o=galaxy.systems[t];el("keys-target").textContent="Next: "+o.coin.name+" · "+(o.port?"Quiet port":o.uncharted?"Uncharted":o.storm.name);jump.disabled=!!g.jump;}
 jump.textContent=g.jump?"Jumping…":"Jump";
 // Docked with the carrier, Jump launches instead, and the line says where the ship is.
 if(run.state.docked){jump.textContent="Launch";jump.disabled=false;el("keys-target").textContent=run.state.deck?"On your carrier's hangar deck.":"Docked with your carrier.";}
 // Docked, the hatch's button takes Next's place: Climb out in the ship, Board on the deck (Seb, 13 November: a button to
 // get in and out, not Fire). On the deck it's strong while the pilot stands at the hatch.
 const docked=!!run.state.docked&&!run.state.over,hatchButton=el("keys-hatch");
 if(hatchButton.hidden===docked){hatchButton.hidden=!docked;el("keys-choose").hidden=docked;}
 if(docked){const word=run.state.deck?"Board":"Climb out";if(hatchButton.textContent!==word)hatchButton.textContent=word;
  const strong=!run.state.deck||run.atHatch();if(hatchButton.classList.contains("quiet")===strong)hatchButton.classList.toggle("quiet",!strong);}
 // While the ship is down the next system and the jump wait, so they make way for the valley; the radar stays.
 const f=run.state.fight,down=!!f&&f.kind==="land"&&f.phase!=="beacon",target=el("keys-target");
 // On the ground, the rover's button has Next and Jump's place (static/keys/rover.js): Rover by the ship, Get out at its
 // wheel, Get in beside it.
 const word=roverWord(),roverButton=el("keys-rover"),showRover=down&&!!word,actions=el("keys-next").querySelector(".keys-next-actions");
 if(target.hidden!==down){target.hidden=down;jump.hidden=el("keys-choose").hidden=down;}
 if(roverButton.hidden===showRover)roverButton.hidden=!showRover;if(word&&roverButton.textContent!==word)roverButton.textContent=word;
 if(actions.hidden!==(down&&!showRover))actions.hidden=down&&!showRover;
 // Out of the ship, on a touch screen, the stick walks in Thrust's place, and Boost fires the suit's jets.
 const foot=walking();
 if(stickPad.hidden===foot){
  stickPad.hidden=lookPad.hidden=!foot;el("keys-dock").classList.toggle("is-afoot",foot);
  document.querySelector(".pad-thrust").hidden=foot;document.querySelector(".pad-boost").textContent=foot?"Jets":"Boost";
  // There are no jets indoors, on the carrier's deck.
  document.querySelector(".pad-boost").hidden=foot&&onDeck();
  if(!foot){walkStick.back();lookStick.back();unlock();}
 }
 // On foot the view button changes the view on foot, and says so.
 if(afoot()!==labelledAfoot||driving()!==labelledDriving){labelledAfoot=afoot();labelledDriving=driving();viewLabel();}
 // At the rover's wheel there are no jets and no sidearm to swap, so Jets and Swap go.
 const atWheel=driving(),boost=document.querySelector(".pad-boost"),noJets=foot&&(onDeck()||atWheel);if(boost.hidden!==noJets)boost.hidden=noJets;
 const fireButton=document.querySelector(".pad-fire");if(fireButton.hidden!==atWheel)fireButton.hidden=atWheel;
 // Swap, on a touch screen, once there's a sidearm found to swap to.
 const swaps=afoot()&&!atWheel&&!!f.arms&&!!f.arms.found,swapButton=el("keys-swap");if(swapButton.hidden===swaps)swapButton.hidden=!swaps;
 // On a computer, out of the ship, a line says the mouse can look about, till it does.
 const keep=!(lends&&foot&&!locked&&!paused&&!mapOpen);if(el("keys-keep").hidden!==keep)el("keys-keep").hidden=keep;
 tally();
}
// The rover's button, as things stand: Rover near the ship with the rover in its hold, Get out at its wheel, Get in
// standing by it; nothing otherwise.
function roverWord(){
 if(!afoot())return null;const f=run.state.fight,v=f.rover;if(!v)return null;
 if(v.driving)return "Get out";
 if(v.phase==="stowed")return Ground.gap(f.pad,f.walker)<=Rover.CALL.near?"Rover":null;
 return Rover.near(v,f.walker)?"Get in":null;
}
function roverPress(){
 if(!run||paused||mapOpen)return;const did=run.rover(still);
 const lines={
  out:"The ramp comes down at the ship's tail and the rover rolls out, you at the wheel. "+(padNow?"The left stick drives and steers, and □ gets out.":
   phone?"The stick drives and steers, and Get out stops and steps out.":"W drives, S brakes and backs up, and A and D steer. R or Get out steps out."),
  left:"Out of the rover. It waits here: walk back to it and "+(padNow?"press □":phone?"tap Get in":"press R or Get in")+" to drive again.",
  in:"At the rover's wheel.",
  far:"Walk back to the ship first: the rover comes down a ramp at its tail.",
  ramp:"The rover's still coming down its ramp.",
  away:"Walk up to the rover to get in."};
 if(!lines[did])return;
 if(did==="out"||did==="in"||did==="left"){sound.play(did==="out"?"open":"shut");unlock();}else sound.play("refused");
 say(lines[did]);hud();
}
// The system's details, behind More: where it is, its coin's age and the run's code.
function details(open){
 const more=el("keys-more");el("keys-details").hidden=!open;more.setAttribute("aria-expanded",String(open));more.textContent=open?"Less":"More";
 keep("details",open?"open":"closed");
}
// The view: from behind the Taurus, or from its cockpit. The button says what it changes to.
function setView(next){
 view=next==="cockpit"?"cockpit":"chase";keep("view",view);if(scene)scene.setView(view);
 viewLabel();stage.classList.toggle("is-cockpit",view==="cockpit");
}
// On a world, out of the ship, the same button, V and L1 change the view on foot instead: through the pilot's eyes, or
// from behind them, seeing the pilot (Seb, 7 November). Each is kept on the device apart from the other.
function setFootView(next){
 footView=next==="behind"?"behind":"eye";keep("footview",footView);if(scene)scene.setFootView(footView);viewLabel();
}
// At the rover's wheel, they change the view there: from behind the rover, or from its seat, kept apart from the others.
function setDriveView(next){
 driveView=next==="seat"?"seat":"behind";keep("driveview",driveView);if(scene)scene.setDriveView(driveView);viewLabel();
}
const driving=()=>afoot()&&!!run.state.fight.rover&&run.state.fight.rover.driving;
function viewLabel(){
 const b=el("keys-view"),foot=labelledAfoot;
 if(labelledDriving){b.textContent=driveView==="seat"?"Behind the rover":"Driver's seat";b.setAttribute("aria-label",driveView==="seat"?"View from behind the rover":"View from the rover's seat");return;}
 b.textContent=foot?(footView==="behind"?"Your eyes":"Behind you"):view==="cockpit"?"Outside":"Cockpit";
 b.setAttribute("aria-label",foot?(footView==="behind"?"View through the pilot's eyes":"View from behind the pilot"):view==="cockpit"?"View from outside the ship":"View from the cockpit");
}
const toggleView=()=>{if(driving())setDriveView(driveView==="seat"?"behind":"seat");else if(afoot())setFootView(footView==="behind"?"eye":"behind");else setView(view==="cockpit"?"chase":"cockpit");};
// The sound switch, beside Start and on the pause card. Its name is always "Sound": the word after it shows whether
// sound is on, and whether it's pressed says so to a screen reader. Turned on mid-run, sound starts at once, as the
// switch is a tap.
// The controls, kept on the device (Seb, 7 November): flying inverted, so up on the stick, the arrows or a drag points the
// nose down, as in a flight simulator; and the sticks swapped, so the right stick steers and walks and the left looks
// about on foot (static/keys/pad.js). Looking about on foot is never inverted.
const controls={invert:kept("invert","off")==="on",swap:kept("sticks","standard")==="swapped"};
function controlSwitch(name,next){
 controls[name]=next;if(name==="invert")keep("invert",next?"on":"off");else keep("sticks",next?"swapped":"standard");
 const b=el(name==="invert"?"keys-invert":"keys-swap-sticks");b.setAttribute("aria-pressed",String(next));b.querySelector("span").textContent=next?" on":" off";
 if(name==="swap"&&padSaid)padHelp();
}
function soundSwitch(next){
 sound.set(next);keep("sound",next?"on":"off");if(next&&started)sound.start();
 for(const b of document.querySelectorAll(".keys-sound")){b.setAttribute("aria-pressed",String(next));b.querySelector("span").textContent=next?" on":" off";}
}
// Names beside the stars the lanes lead to, so a tap has something to aim at.
const labels=new Map();
function placeLabels(){
 const g=run.flight.state,box=el("keys-labels"),near=new Set(g.jump?[]:World.neighbours(galaxy,g.system));
 for(const [i,node] of labels)if(!near.has(i)){node.remove();labels.delete(i);}
 for(const i of near){
  let node=labels.get(i);if(!node){node=document.createElement("span");node.className="keys-label";node.textContent=galaxy.systems[i].coin.name;box.appendChild(node);labels.set(i,node);}
  const p=scene.project(i);node.hidden=!p||!p.visible;if(p&&p.visible){node.style.left=p.x+"px";node.style.top=p.y+"px";}
  node.classList.toggle("is-target",g.target===i);
 }
}

// Each bull's points rise from where it was hit and fade; with reduced motion they fade where they are.
const pops=[];
function placePops(){
 const box=el("keys-pops"),list=run.state.pops;
 while(pops.length<list.length){const node=document.createElement("span");node.className="keys-pop";box.appendChild(node);pops.push(node);}
 pops.forEach((node,i)=>{
  const p=list[i];if(!p){node.hidden=true;return;}
  const at=scene.screen(p),age=Fight.SCORE.pop-p.life;node.hidden=!at.visible;if(!at.visible)return;
  node.textContent="+"+figure(p.points)+(p.long?" long shot":"");node.style.left=at.x+"px";node.style.top=(at.y-(still?0:age*40))+"px";
  node.style.opacity=Math.min(1,p.life/.35).toFixed(2);
 });
}
// A mark at the edge of the screen for each bear out of sight, pointing the way to it, and a cyan one for the next gate
// or the eye, or the wreck while it has seams to crack and each loose pod, or each generator still standing on a
// mothership and then its core, or a landing's beacon, and on the ground each cache still shut and the ship's hatch.
const marks=[];
function placeMarks(){
 const box=el("keys-marks"),f=run.state.fight,on=f&&!run.state.flight.jump&&!run.state.over;let n=0;
 const goals=!on?[]:f.kind==="storm"?[f.gate<f.gates.length?f.gates[f.gate]:f.eye]:
  f.kind==="heart"?(f.arrived?[]:[f.gate<f.gates.length?f.gates[f.gate]:f.heart]):
  f.kind==="salvage"?[...(f.cracked<f.seams.length?[f.wreck]:[]),...f.pods.filter(p=>!p.got&&!p.lost&&p.carried===null)]:
  f.kind==="escort"?[f.convoy.ring,...f.ships.filter(s=>!s.lost&&!s.through)]:
  f.kind==="recon"?f.anomalies.filter(a=>!a.done):
  f.kind==="raid"&&!f.escape?f.targets.filter(t=>f.down<f.generators?t.kind==="generator"&&!t.down:t.kind==="core"):
  f.kind==="hush"&&f.shoal?f.shoal.units:
  f.kind==="land"?(f.phase==="beacon"?[f.beacon]:f.phase==="ground"?[...f.caches.filter(c=>!c.open).map(c=>({x:c.x,y:c.y+1,z:c.z})),
   ...(f.buried.seen&&!f.buried.open?[{x:f.buried.x,y:f.buried.y+1,z:f.buried.z}]:[]),{...nearest(f.walker,f.pad.hatch),y:f.pad.y+1.5}]:[]):[];
 const things=on?[...f.bears.map(b=>[b,false]),...goals.map(g=>[g,true])]:[];
 // On a touch screen the marks keep above the map and the buttons along the bottom.
 const below=!phone||el("keys-pad").hidden?0:Math.max(0,el("keys").getBoundingClientRect().bottom-el("keys-dock").getBoundingClientRect().top);
 for(const [b,goal] of things){
  const at=scene.screen(b);if(at.visible)continue;
  let node=marks[n];if(!node){node=document.createElement("span");node.className="keys-mark";box.appendChild(node);marks.push(node);}
  node.classList.toggle("is-goal",goal);
  const d=Math.hypot(at.dx,at.dy)||1,ux=at.dx/d,uy=at.dy/d,inset=22,cx=at.width/2,top=inset,bottom=at.height-inset-below,cy=(top+bottom)/2;
  const k=Math.min(Math.abs(ux)>1e-6?(cx-inset)/Math.abs(ux):Infinity,Math.abs(uy)>1e-6?(bottom-top)/2/Math.abs(uy):Infinity);
  node.hidden=false;node.style.left=(cx+ux*k)+"px";node.style.top=(cy+uy*k)+"px";node.style.transform="translate(-50%,-50%) rotate("+Math.atan2(uy,ux)+"rad)";n++;
 }
 for(let i=n;i<marks.length;i++)marks[i].hidden=true;
}
// The crosshair, where the nose points well ahead, turns the laser's green when a shot from here would lock on to a
// bear, a wreck's seam or a mothership's target, and a bracket closes round it. Neither shows mid-jump, at the end, or
// with the map open.
const AIM=60,sights={box:el("keys-sights"),aim:el("keys-aim"),lock:el("keys-lock"),locked:null,seam:null,target:null,cache:null};
// The compass strip on foot (docs/WILDWAKE.md, "Finding your way"): the way to the ship, the outpost on this world
// if there is one, the nearest place not found yet and the waymark once seen (static/keys/places.js), across a half
// circle from the pilot's left to their right. Each mark has its own shape and its distance; one further round than the
// strip reaches sits at its end. For a screen reader, the same in words, said afresh only when it changes enough to
// matter (to the nearest 10 metres, or 100 past a kilometre, and the nearest eighth of the way round).
// What's said of a place found (static/keys/places.js). Finding one is kept on this device; nothing found is worth
// anything outside the game.
const PLACE_SAYS={waymark:"The waymark: a ring of the Starherd's, for finding your way. Found.",
 vein:"A vein: an outcrop of this world's own resource. Found.",wreck:"A wreck: an old ship, half sunk in the ground. Found.",
 ruin:"A ruin: a marker left by the Starherd's first pilots. Captain Isa has a word about this world in the logbook."};
const compassBox=el("keys-compass"),compassMarks=[];let compassSaid="";
// Distances to the nearest 10 metres, or a tenth of a kilometre from 1,000 metres, rounded first so 996 metres reads
// "1 km" and never "1000 m"; in words, "1 kilometre" and never "1 kilometres".
const roundTo=d=>{const m=Math.round(d/10)*10;return m>=1000?{km:Math.round(d/100)/10}:{m};};
const metres=d=>{const r=roundTo(d);return r.km!==undefined?r.km.toLocaleString("en-GB")+" km":r.m+" m";};
const metresSaid=d=>{const r=roundTo(d);return r.km!==undefined?r.km.toLocaleString("en-GB")+(r.km===1?" kilometre":" kilometres"):r.m+" metres";};
// The least room each mark has on the strip, its shape and its distance side by side, in pixels.
const MARK_ROOM=48;
const COMPASS_NAME={ship:"The ship",outpost:"Your outpost",next:"The nearest place not found",waymark:"The waymark"};
function wayWords(way){
 const k=Math.round(way/(Math.PI/4));
 return k===0?"ahead":Math.abs(k)>=4?"behind you":(k<0?"to your left":"to your right")+(Math.abs(k)===1?", a little ahead":Math.abs(k)===3?", a little behind":"");
}
function compass(f){
 const on=!!f&&f.kind==="land"&&f.phase==="ground"&&!run.state.over&&!!f.places;
 compassBox.hidden=!on;el("keys-hud").classList.toggle("has-compass",on);if(!on)return;
 const w=f.walker,marks=Places.compass({at:w,yaw:w.yaw,places:f.places,ship:f.pad,outpost:f.outpost&&f.site?f.site:null,found:[...f.placesFound],seen:f.waymarkSeen?["waymark"]:[]});
 while(compassMarks.length<marks.length){const m=document.createElement("span");m.className="keys-compass-mark";m.setAttribute("aria-hidden","true");
  m.append(document.createElement("i"),document.createElement("span"));compassBox.appendChild(m);compassMarks.push(m);}
 marks.forEach((m,i)=>{const n=compassMarks[i],edge=Math.abs(m.way)>Math.PI/2*.92,at=Math.max(-.92,Math.min(.92,m.way/(Math.PI/2)));
  n.hidden=false;n.dataset.kind=m.kind;n.dataset.at=String(50+at*46);n.classList.toggle("is-edge",edge);n.classList.toggle("is-left",edge&&m.way<0);n.classList.toggle("is-right",edge&&m.way>0);
  const d=metres(m.distance);if(n.lastChild.textContent!==d)n.lastChild.textContent=d;});
 for(let i=marks.length;i<compassMarks.length;i++)compassMarks[i].hidden=true;
 // Marks close together, as two past the strip's end on the same side, are set apart so neither covers the other: in
 // order across the strip, each at least a mark's room from the one before, and the row kept inside the strip.
 {const shown=compassMarks.slice(0,marks.length).sort((a,b)=>+a.dataset.at-+b.dataset.at),width=compassBox.clientWidth||320,gap=Math.min(100/Math.max(1,shown.length),MARK_ROOM/width*100);
  const at=shown.map(n=>+n.dataset.at);for(let i=1;i<at.length;i++)at[i]=Math.max(at[i],at[i-1]+gap);
  const most=96,least=4;if(at.length&&at[at.length-1]>most){at[at.length-1]=most;for(let i=at.length-2;i>=0;i--)at[i]=Math.min(at[i],at[i+1]-gap);}
  if(at.length&&at[0]<least){at[0]=least;for(let i=1;i<at.length;i++)at[i]=Math.max(at[i],at[i-1]+gap);}
  shown.forEach((n,i)=>{const left=at[i].toFixed(2)+"%";if(n.style.left!==left)n.style.left=left;});}
 const said="Compass: "+marks.map(m=>COMPASS_NAME[m.kind]+", "+metresSaid(m.distance)+" "+wayWords(m.way)).join("; ")+".";
 if(said!==compassSaid){compassSaid=said;compassBox.setAttribute("aria-label",said);}
}
// On the ground, the crosshair is where the pilot looks, and the bracket closes round the cache the cutter would open.
// Neither shows while the ship is going down or up.
function groundSights(f){
 const r=run.state,w=f.walker,on=f.phase==="ground"&&!r.over&&!mapOpen;sights.box.hidden=!on;sights.cache=null;
 if(on){
  const e=Ground.eye(w),a=Ground.forward(w.yaw,w.pitch),p=scene.screen({x:e.x+a.x*20,y:e.y+a.y*20,z:e.z+a.z*20});
  sights.aim.hidden=!p.visible;if(p.visible)sights.aim.style.transform="translate("+p.x+"px,"+p.y+"px)";
  clearOfSights(p.visible?{top:p.y-22,bottom:p.y+22}:null);
  const c=run.cutterOn(),mid=c?{x:c.x,y:c.y+(c.bear?1.2:.4),z:c.z}:null,at=c?scene.screen(mid):null;
  if(at&&at.visible){
   const size=Math.round(Math.max(32,Math.min(180,scene.reach(mid,c.bear?1.3:1)*2.8)));sights.cache=c.id;
   sights.lock.style.width=sights.lock.style.height=size+"px";sights.lock.style.transform="translate("+(at.x-size/2)+"px,"+(at.y-size/2)+"px)";
  }
 }else clearOfSights(null);
 sights.lock.hidden=sights.cache===null;sights.aim.classList.toggle("is-locked",sights.cache!==null);
}
// On the hangar deck, the crosshair is where the pilot looks, and the bracket closes round the station Fire would use.
function deckSights(w){
 const on=!run.state.over&&!mapOpen;sights.box.hidden=!on;sights.cache=null;
 if(on){
  const e=Ground.eye(w),a=Ground.forward(w.yaw,w.pitch),p=scene.screen({x:e.x+a.x*20,y:e.y+a.y*20,z:e.z+a.z*20});
  sights.aim.hidden=!p.visible;if(p.visible)sights.aim.style.transform="translate("+p.x+"px,"+p.y+"px)";
  clearOfSights(p.visible?{top:p.y-22,bottom:p.y+22}:null);
  const s=run.facing(),mid=s?{x:s.x,y:1.4,z:s.z}:null,at=s?scene.screen(mid):null;
  if(at&&at.visible){
   const size=Math.round(Math.max(40,Math.min(200,scene.reach(mid,Math.max(1,s.r))*2.4)));sights.cache=s.id;
   sights.lock.style.width=sights.lock.style.height=size+"px";sights.lock.style.transform="translate("+(at.x-size/2)+"px,"+(at.y-size/2)+"px)";
  }
 }else clearOfSights(null);
 sights.lock.hidden=sights.cache===null;sights.aim.classList.toggle("is-locked",sights.cache!==null);
}
function placeSights(){
 const r=run.state,g=r.flight,s=g.ship,on=!g.jump&&!r.over&&!mapOpen;
 compass(r.fight);
 sights.locked=null;sights.seam=null;sights.target=null;
 if(r.fight&&r.fight.kind==="land"&&r.fight.phase!=="beacon"){groundSights(r.fight);return;}
 if(r.deck){deckSights(r.deck);return;}
 sights.box.hidden=!on;sights.cache=null;
 if(on){
  const ahead=Rules.forward(s.yaw,s.pitch),go=d=>({x:s.x+ahead.x*d,y:s.y+ahead.y*d,z:s.z+ahead.z*d}),p=scene.screen(go(AIM));
  sights.aim.hidden=!p.visible;if(p.visible)sights.aim.style.transform="translate("+p.x+"px,"+p.y+"px)";
  clearOfSights(p.visible?{top:p.y-22,bottom:p.y+22}:null);
  const f=r.fight,lock=f?run.lockOn(go(Fight.LASER.nose),ahead):null;
  const target=!lock?null:lock.bear!==null?f.bears.find(b=>b.id===lock.bear):lock.hush!==null&&f.shoal?f.shoal.units.find(u=>u.id===lock.hush):lock.seam!==null?f.seams.find(x=>x.id===lock.seam):f.targets?f.targets.find(x=>x.id===lock.target):null;
  const at=target?scene.screen(target):null;
  if(at&&at.visible){
   const size=Math.round(Math.max(32,Math.min(180,scene.reach(target,target.r)*2.8)));
   if(lock.bear!==null)sights.locked=lock.bear;else if(lock.hush!==null)sights.locked=lock.hush;else if(lock.seam!==null)sights.seam=lock.seam;else sights.target=lock.target;
   sights.lock.style.width=sights.lock.style.height=size+"px";sights.lock.style.transform="translate("+(at.x-size/2)+"px,"+(at.y-size/2)+"px)";
  }
 }else clearOfSights(null);
 const held=sights.locked!==null||sights.seam!==null||sights.target!==null;sights.lock.hidden=!held;sights.aim.classList.toggle("is-locked",held);
}
// The radar at the bottom left, drawn each frame, and the galaxy map it opens. The map holds the run still while it's
// open; a tap or click there on a star a lane leads to chooses it, and its Jump button goes.
const radar=createRadar(el("keys-radar")),galaxyMap=createGalaxyMap(el("keys-galaxy"));
// The story (static/keys/story_page.js): each run's events counted, and a chapter unlocked said in a corner and kept in
// the logbook. It never stops the run.
// The story names the pilot's home world.
let conversation=null;
const story=createStory({kept,keep,still,ruins:()=>homes?homes.ruins():[],flying:()=>started&&!paused&&!!run&&!run.state.over,
 // The flight to URSA's heart follows the story mid-run: offered once it's due, gone once the choice is made.
 heart:due=>{if(run&&!run.state.over){run.setHeart(due);hud();}},closed:()=>{if(benchHeld){benchHeld=false;if(paused)pause(false);}},
 home:()=>{const v=homes?.view();return v?.home?.name||null;},
 // The Long Haul is there to fly only with a home in the galaxy, while it's still sealed; a beacon is lit once an
 // outpost is built.
 flags:()=>{const h=galaxy&&homes?homes.haul(galaxy):null,v=homes?.view();return {haul:!!h&&!h.done,built:!!v&&Object.keys(v.outposts||{}).length>0};},
 progress:()=>{const v=homes?.view();return v?{seams:v.freighter.seams_open.length,freed:v.freighter.done,outposts:Object.keys(v.outposts||{}).length}:null;}});
// The hangar (static/keys/hangar_page.js): opened from the first card, the end card and the pause card. A run waits
// while it's open, and what each run brings home is banked there as it ends, as a new one starts and as the page goes.
// The fitting places the Taurus has: two once the carrier's workshop is built (static/keys/parts.js). The carrier's sheet
// is set up below, so until it is, one.
function fittingSlots(){try{return carrierSheet&&carrierSheet.view().rooms.includes("workshop")?2:1;}catch(_){return 1;}}
const homes=createHome({kept,keep,pilot:()=>story?story.view().pilot:"",slots:fittingSlots});
// The crew aboard the carrier (static/keys/crew.js): who's aboard by the story's chapters, where by the rooms built,
// solid on the deck and drawn there. Set at each run's start, when the carrier changes and each time the pilot climbs
// out onto the deck, as the story may have moved on.
const Crew=globalThis.SebKeysCrew;
function crewAboard(){
 if(!Crew||!run)return;const list=Crew.aboard(story?story.unlocked():["cold"],carrierSheet?carrierSheet.view().rooms:[],homes?homes.brought():0);
 run.setCrew?.(list);scene.setCrew?.(list);
}
// What the pilot has done, for what the crew say (static/keys/crew.js's progressOf).
function crewProgress(){
 const v=story?story.view():{};
 return Crew.progressOf({unlocked:story?story.unlocked():[],counts:v.counts,rooms:carrierSheet?carrierSheet.view().rooms:[],home:homes?homes.view():null});
}
// A story kept from before the convoy thread catches up with what the home record keeps.
story?.catchUp();
// Opened from the carrier's workbench, the hangar holds the run while it's open and lets it go again when it closes.
let benchHeld=false;
const hangar=scene?createHangar({scene,still,kept,keep,run:()=>run,pause:()=>{if(started&&run&&!run.state.over&&!paused)pause(true);},
 // The hangar can spend what the mines dug, so the landing under way learns how much of its world's resource is left.
 closed:()=>{const f=run?.state.fight;if(f&&f.kind==="land"&&homes)run.setStock(f.id,homes.stock(f.id));if(benchHeld){benchHeld=false;if(paused)pause(false);}},
 fitting:{owned:()=>homes?homes.components():[],fitted:()=>homes?homes.fitted():[],slots:fittingSlots,fit:list=>{const out=homes?homes.fit(list):{fitted:[],saved:false};
  // Drawn with what it flies: during a run, the new fitting shows from the next launch, as it flies; with none under way,
  // at once.
  if(!run||run.state.over)scene?.setFitted?.(out.fitted);return out;},
  makes:()=>homes?homes.makes():{},resources:()=>homes?homes.resources():0,make:id=>homes?homes.make(id):{error:"unknown"}},
 sidearms:()=>homes?homes.sidearms():[],frames:()=>homes?homes.frames():[]}):null;
// What the stations in the rooms off the deck say when used (static/keys/deck.js's ROOMS). What each does comes in the
// next steps of "Wildwake, milestone 3: life aboard" (docs/WILDWAKE.md); until then each says so. The galley and the
// bunk have their own lines (ate and slept).
const ROOM_STATION_SAYS={
 scanner:"The suit scanner. Reading your suit isn't ready yet.",
};
// Your carrier's sheet (static/keys/carrier_page.js), from its console on the deck: name, paint and rooms. Its paint shows
// in space and on the deck, and its rooms' doorways on the deck can be used, from the moment they change.
// The pilot's suit, chosen in the logbook beside their name (static/keys/suit_page.js) and worn on foot at once.
const suitPicker=createSuit({kept,keep,changed:look=>{if(scene)scene.setSuit(look);}});
const carrierSheet=scene?createCarrier({kept,keep,pause:()=>{if(started&&run&&!run.state.over&&!paused)pause(true);},
 closed:()=>{if(benchHeld){benchHeld=false;if(paused)pause(false);}},
 changed:c=>{scene.setCarrier(c);run?.setRooms(c.rooms);crewAboard();}}):null;
if(carrierSheet)scene.setCarrier(carrierSheet.view());
// Talk is an explicit action as well as the existing Fire-to-use interaction.
const nearbyCrew=()=>{if(!run||!run.state.deck||run.state.over||paused||mapOpen)return null;const c=run.facing?.();return c?.crew?c:null;};
conversation=createConversation({story,progress:crewProgress,near:nearbyCrew,hold:()=>{release();pause(true);},
 release:()=>{if(paused)pause(false);canvas.focus({preventScroll:true});}});
// Home, on the pause card and the end card: a new home for the next run, chosen from this galaxy's worlds.
for(const button of document.querySelectorAll("[data-open-home]")){if(homes)button.addEventListener("click",()=>{if(galaxy)homes.open(galaxy);});else button.hidden=true;}
for(const button of document.querySelectorAll("[data-open-hangar]")){if(hangar)button.addEventListener("click",()=>hangar.open());else button.hidden=true;}
window.addEventListener("pagehide",()=>{hangar?.bank();});
let radarSeen=radar.seen;
function mapJump(){
 const t=run.state.flight.target,b=el("keys-map-jump");b.disabled=t===null||t===undefined||!!run.state.flight.jump;
 b.textContent=b.disabled?"Jump":"Jump to "+galaxy.systems[t].coin.name;
}
function openMap(open){
 const was=mapOpen;mapOpen=!!open&&started&&!!run&&!run.state.over;el("keys-map").hidden=!mapOpen;last=0;
 if(mapOpen){release();galaxyMap.draw(run);mapJump();el("keys-map-close").focus({preventScroll:true});
  if(!was)say("The galaxy map. "+(phone?"Tap":"Click")+" a star a lane leads to, to choose it.");}
 else if(was)canvas.focus({preventScroll:true});
 pauseCard();
}
// The pause card; not while the map is open or the run is over.
function pauseCard(){const open=started&&paused&&!mapOpen&&run&&!run.state.over&&!story?.heartOpen()&&!conversation?.isOpen(),was=!el("keys-paused").hidden;
 // A why-not from calling the ship belongs to the card it was asked on: gone when the card opens afresh.
 if(open&&!was){const said=el("keys-call-said");if(said){said.hidden=true;said.textContent="";}}
 el("keys-paused").hidden=!open;el("keys-call-off").hidden=!canCallOff();el("keys-call-ship").hidden=!canCallShip();el("keys-paused-help").textContent=pauseHelp();}
// The pause card's help, for where the pilot is now and the controls in hand: on a touch screen the buttons on it, and
// with a keyboard the keys.
function pauseHelp(){
 const r=run&&run.state,f=r&&r.fight,down=!!f&&f.kind==="land"&&f.phase!=="beacon";
 if(r&&inBattle())return phone?"Commanding the valley battle. Tap units below or on the field to select, tap ground to move, tap enemies to attack or charge, and use Drop in for a low view.":
  "Commanding the valley battle. Click or drag the ground to form lines, click enemies to attack or charge, 1–5 select units, A all, H hold, F attack, C charge, R retreat, G rally, WASD pan, Q/E turn, V drop in, Space slow time.";
 if(r&&onDeck())return phone?"On your carrier's hangar deck. The left stick walks any way and the right stick looks about. Tap Fire facing the workbench, the logbook or the console to use it. To climb aboard, walk back to the ship's hatch, by the ladder, and tap Board.":
  "On your carrier's hangar deck. W and S walk and A and D step sideways. Click the view and the mouse looks about; Esc lets it go. Press Space or click facing the workbench, the logbook or the console to use it. To climb aboard, walk back to the ship's hatch, by the ladder, and press E or Board.";
 if(r&&r.docked)return phone?"Docked with your carrier. Climb out steps onto the hangar deck, and Launch flies out again.":
  "Docked with your carrier. E or Climb out steps onto the hangar deck, and J or L flies out again.";
 if(r&&afoot()&&f.rover&&f.rover.driving)return phone?"At the rover's wheel. The stick drives and steers, and the right stick looks about. Get out stops and steps out.":
  "At the rover's wheel. W drives, S brakes and backs up, and A and D or the arrows steer. Click the view and the mouse looks about. R or Get out steps out.";
 if(r&&afoot())return phone?"On foot. The left stick walks any way and the right stick looks about. Jets fires the suit's jets, and Fire held on a cache cuts it open. Anywhere else, Fire shoots your sidearm.":
  "On foot. W and S walk and A and D step sideways. Click the view and the mouse looks about; Esc lets it go. Shift fires the suit's jets, and Space or a click held on a cache cuts it open. Anywhere else, they shoot your sidearm.";
 if(down)return phone?"The ship is in the valley, so Next and Jump wait until it's back up. Tap the map to open it.":
  "The ship is in the valley, so T and J wait until it's back up. M opens the map.";
 return phone?"Tap the map to open it. Next chooses the next system and Jump jumps there. With a keyboard, M opens the map, T chooses the next system, J jumps and V changes the view.":
  "M opens the map, V changes the view, T chooses the next system and J jumps. F is full screen. On a touch screen, tap the map to open it.";
}
// A mission under way can be called off from the pause card: not while the ship is down in a valley, mid-jump, or with a
// mothership breaking up (static/keys/fight.js, callOff).
function canCallOff(){const r=run&&run.state,f=r&&r.fight;return !!f&&!r.over&&!(f.kind==="land"&&f.phase!=="beacon")&&!r.flight.jump&&!f.escape;}
// Calling the ship (static/keys/ground.js, CALL): offered on the pause card on foot once the ship is far enough off to be
// worth it; said why not if a bear is close or there's no level ground near.
function canCallShip(){const f=run&&run.state.fight;return !!f&&f.kind==="land"&&f.phase==="ground"&&!run.state.over&&!(f.call&&!f.call.down)&&Ground.gap(f.pad,f.walker)>=Ground.CALL.from;}
// A place the nearest way round the world from where the pilot stands (static/keys/ground.js).
const nearest=(from,p)=>({x:from.x+Ground.wrap(p.x-from.x),z:from.z+Ground.wrap(p.z-from.z)});
const CALL_SAYS={bear:"Not with a bear this close. Turn it first, or get clear, then call the ship.",
 nowhere:"There's no level ground near you for the ship to set down on. Try somewhere flatter.",
 near:"The ship's close by. Walk back to it.",coming:"The ship's on its way.",afoot:"You can call the ship once you're out on foot."};
function callShip(){
 if(!run)return;const why=run.callShip(still);
 // Why not, on the pause card where it was asked, as well as to a screen reader.
 const said=el("keys-call-said");
 if(why){sound.play("refused");say(CALL_SAYS[why]);if(said){said.textContent=CALL_SAYS[why];said.hidden=false;}return;}
 if(said){said.textContent="";said.hidden=true;}
 // The call's line is said now: it was pushed outside a step, and the next step starts with no events, so left to the
 // loop it would never be read.
 pause(false);tell(run.state.events.filter(e=>e.kind==="called"));hud();canvas.focus({preventScroll:true});
}
function callOff(){
 if(!run||!run.callOff())return;
 const e=run.state.events.slice(-1)[0];pause(false);sound.play("refused");hud();
 say("Mission called off: "+NAME[e.mission]+". It's still on offer here.");canvas.focus({preventScroll:true});
}
// How Swap is pressed: Q, the Swap button, or △ with a controller in hand.
const swapWord=()=>padNow?"△":phone?"Swap":"Q";
let shotSaid=false;
function swapArms(){if(run&&!paused&&!mapOpen&&run.swap()){tell(run.state.events.slice(-1));sound.hear(run.state.events.slice(-1));}}
// What each cell does, said as it's picked up.
const CELL_SAYS={wide:"A wide beam for 20 seconds: the cutter's beam reaches round further and turns a bear faster.",
 long:"A long beam for 20 seconds: the cutter's beam reaches bears 20 metres off.",
 pulse:"A pulse: hold FIRE with bears close by and it turns them all at once.",
 jets:"A jet cell: the suit's jets hold their biggest tank, and refill faster, for the rest of this landing.",
 guard:"A guard: it takes the next swipe or strike.",
 scan:"A scanner: the buried cache is on the radar."};
// When the pilot last stepped out of the ship, in the run's time. A waymark seen within this long of it was in sight
// from the pad (it's seen on the first step on the ground, a sixtieth of a second on); one walked into sight later,
// even a moment later, is said.
let outAt=-Infinity;const OUT_HOLD=.25;
// What happened in a step, said in words: one line, the most recent last.
function tell(events){
 const out=[];
 for(const e of events){
  const sys=e.system!==undefined?galaxy.systems[e.system]:null;
  if(e.kind==="arrive")out.push("Arrived at "+sys.coin.name+". "+storyOf(sys)+".");
  else if(e.kind==="offers")out.push(offersLine(e.offers));
  else if(e.kind==="refused")out.push("No lane runs from here to "+sys.coin.name+".");
  else if(e.kind==="mission"){
   if(e.mission==="defend")out.push("Bears are gathering round this world: "+e.waves+" waves.");
   else if(e.mission==="bonus")out.push("Bonus defence: one big wave of "+e.bears+" bears.");
   else if(e.mission==="storm")out.push("Storm run: fly through "+e.gates+" gates to the eye in "+e.seconds+" seconds. A rock costs 3 seconds.");
   else if(e.mission==="raid")out.push("Raid: shoot out the mothership's "+e.generators+" generators to bring down its core's shield, then hit the core in its spine. Its turrets fire back, so keep moving.");
   else if(e.mission==="land")out.push("Land and explore: fly through the beacon above the world's day side, and the Taurus takes itself down. Find "+count(e.caches,"cache","caches")+", then walk back to the ship."+
    (e.level>=3?" A storm landing: the heat shield takes you down, but the gusts are strong, more bears come and lightning falls often.":""));
   else if(e.mission==="escort")out.push("Escort the convoy: "+count(e.ships,"freighter","freighters")+" of the Starherd's are making for their jump ring. "+
    count(e.raids,"raid","raids")+" of bears will come at them from ahead, and a freighter dented three times is lost. Shoot the bears before they reach them.");
   else if(e.mission==="recon")out.push("Scan the anomalies: hold the ship close to each of the "+count(e.anomalies,"strange light","strange lights")+" round this world till its scan fills, all within "+e.seconds+" seconds.");
   else if(e.mission==="heart")out.push("Beyond the core: follow the "+e.gates+" lights out past the core to URSA's heart. Its drones will come after you, and the Starherd is with you.");
   else if(e.mission==="whale")out.push("A Whale is over this world, one of URSA's harvesters. Shoot its "+e.harvesters+" glowing harvesters open and catch the escape pods of people inside, "+
    e.people+" in all, before the bear drones take them. In "+e.seconds+" seconds it moves on, and takes everyone left.");
   else if(e.mission==="hush")out.push("…channel silent. A crystalline Hush shoal hangs over this world: "+count(e.prisms,"prism","prisms")+". "+(run.state.tuned?"Your light is tuned to their glass — two hits shatter a prism clean before it can split.":"Rapid hits make their glass ring before it splits; dodge their refracting light lances and boost to shed crystal growth."));
   else if(e.mission==="battle")out.push("Battle for the valley: command your "+e.starherd+" Starherd units against "+e.hush+" Hush formations. Click or drag the terrain to march and form lines, or click enemy banners to attack and charge.");
   else if(e.mission==="haul")out.push("The Long Haul, your home's freighter: "+(e.open?e.open+" of "+(e.open+e.seams)+" seams are open already. Shoot the "+count(e.seams,"sealed seam","sealed seams")+" left":
    "shoot its "+e.seams+" glowing seams")+" to crack them open, and catch the "+count(e.pods,"pod","pods")+" behind them. Every seam you open stays open, and the last one frees a heat shield.");
   else out.push("Salvage: shoot the wreck's "+e.seams+" glowing seams to crack it open, and catch its "+e.pods+" pods before the bears take them.");
  }
  // The Ursa Major (static/keys/fight.js, BOSS): its coming, its call, and its turning.
  else if(e.kind==="boss")out.push("The Ursa Major: one of URSA's great drones, come for this world. It takes "+e.hits+" hits to turn, and it calls bears to it. Keep your lasers on it.");
  else if(e.kind==="roar"&&e.first)out.push("The Ursa Major is calling bears to it.");
  else if(e.kind==="landed"&&e.boss&&e.shield>0)out.push("The Ursa Major reached the world and was thrown back. World shield "+e.shield+" of 5.");
  else if(e.kind==="bossdown")out.push("The Ursa Major is a great bull now, free of URSA. +"+e.points.toLocaleString("en-GB")+" points.");
  // Gemini's bear types (static/keys/fight.js): the first of each in a run says what it does.
  else if(e.kind==="newbear"&&e.type==="grizzly")out.push("A grizzly. When it rears up, it's about to charge: turn it first, or get clear.");
  else if(e.kind==="newbear"&&e.type==="panda")out.push("A panda. Turned, it splits into two cubs: turn them both.");
  else if(e.kind==="newbear"&&e.type==="polar")out.push("A polar bear. While its ring shows, it's out of phase and lasers pass through it. Wait for the ring to go.");
  else if(e.kind==="wave")out.push(e.waves===1?"Here they come.":e.wave===1?"Here they come: wave 1 of "+e.waves+".":"Wave "+e.wave+" of "+e.waves+".");
  else if(e.kind==="gate"&&run.state.fight&&run.state.fight.kind==="heart")out.push(e.gate<e.gates?"Light "+e.gate+" of "+e.gates+".":"Light "+e.gate+" of "+e.gates+". Now URSA's heart.");
  else if(e.kind==="gate")out.push(e.gate<e.gates?"Gate "+e.gate+" of "+e.gates+".":"Gate "+e.gate+" of "+e.gates+". Now the eye.");
  else if(e.kind==="heart")out.push("URSA's heart. It's listening.");
  else if(e.kind==="done"&&e.mission==="heart")out.push("URSA heard you: "+points(e.points)+". That's the story told.");
  else if(e.kind==="left"&&e.mission==="heart")out.push("You turned back. URSA's heart will wait, and the core still offers the flight.");
  else if(e.kind==="rock")out.push("A rock: "+e.seconds+" seconds lost.");
  else if(e.kind==="cracked")out.push("Seam "+e.cracked+" of "+e.seams+" cracked: "+count(e.spilled,"pod","pods")+" spilled."+(e.rare?" One is rare, and runs from the ship.":""));
  else if(e.kind==="pod"&&e.item==="people")out.push("Pod "+e.got+" of "+e.total+": people, brought out."+(e.chain>1?" "+e.chain+"× chain.":""));
  else if(e.kind==="departed")out.push("The Whale is moving on. "+(e.saved?count(e.saved,"person","people")+" brought out":"No one brought out")+(e.lost?", "+e.lost+" taken with it.":"."));
  else if(e.kind==="done"&&e.mission==="whale")out.push("Evacuation done: "+count(e.got,"person","people")+" of "+e.total+" brought out, "+points(e.points)+". That world is still standing because you showed up.");
  else if(e.kind==="failed"&&e.mission==="whale")out.push("The Whale took everyone. It's still over this world, and you can try again.");
  else if(e.kind==="ring")out.push("The prism's glass is ringing at resonance. Hit it again to shatter it clean.");
  else if(e.kind==="shatter")out.push("Prism shattered clean at resonance: +"+points(e.points)+".");
  else if(e.kind==="hushsplit")out.push("Prism split into two fast shards. Break them before they recombine.");
  else if(e.kind==="recombined")out.push("Two loose shards drifted back together and reformed a prism.");
  else if(e.kind==="frost")out.push("Hush glass is growing over the hull, slowing the ship. Pulse Boost to shed it.");
  else if(e.kind==="thawed")out.push("Crystal growth shed. Full thrust restored.");
  else if(e.kind==="done"&&e.mission==="hush")out.push("The Hush shoal broke and the radio channels are back: "+points(e.points)+".");
  else if(e.kind==="done"&&e.mission==="battle")out.push("Victory in the valley: the Hush broke and this world stands with the Starherd. +"+points(e.points)+".");
  else if(e.kind==="failed"&&e.mission==="battle")out.push("The Hush took the valley. Your units withdrew to orbit.");
  else if(e.kind==="battle"&&e.event==="charge")out.push("Charge landed on the "+e.from+"!");
  else if(e.kind==="battle"&&e.event==="routing"){const mine=String(e.unit||"").startsWith("starherd");out.push(mine?"A Starherd unit is routing! Pull them back and rally.":"A Hush formation broke and is routing!");}
  else if(e.kind==="battle"&&e.event==="rallied")out.push("Unit rallied and back in the fight.");
  else if(e.kind==="battle"&&e.event==="gone"){const mine=String(e.unit||"").startsWith("starherd");out.push(mine?"A Starherd unit has fallen.":"A Hush unit was shattered.");}
  else if(e.kind==="pod")out.push("Pod "+e.got+" of "+e.total+": "+(e.rare?"the rare one, ":"")+(e.item==="part"?"a part":"a paint pot")+" for the hangar."+(e.chain>1?" "+e.chain+"× chain.":""));
  else if(e.kind==="taken")out.push("A bear grabbed a pod. Shoot it and it lets go.");
  else if(e.kind==="dropped")out.push("The bear dropped the pod as it turned.");
  else if(e.kind==="lost")out.push("A bear got away with a pod.");
  else if(e.kind==="runs")out.push("The rare pod is running. Catch it.");
  else if(e.kind==="generator")out.push(e.down<e.generators?"Generator "+e.down+" of "+e.generators+" down.":"Generator "+e.down+" of "+e.generators+" down: the core's shield is down. Hit the core from above.");
  else if(e.kind==="shielded")out.push("The core's shield holds while "+count(e.standing,"generator stands","generators stand")+".");
  else if(e.kind==="turret")out.push("Turret "+e.silenced+" of "+e.turrets+" shot out.");
  else if(e.kind==="bay")out.push("The bay is shut for "+e.seconds+" seconds.");
  else if(e.kind==="reopened")out.push("The bay is open again.");
  else if(e.kind==="launched")out.push(count(e.bears,"bear","bears")+" launched from the bay.");
  else if(e.kind==="breaking")out.push("The core is down and the mothership is breaking up. Get clear: "+e.seconds+" seconds.");
  else if(e.kind==="landing")out.push("Through the beacon. Going down.");
  else if(e.kind==="bayshut")out.push("Your carrier won't take the ship in during a mission. Finish it, or call it off from the pause card, then fly back through the bay.");
  else if(e.kind==="docked"){hangar?.bank();out.push("Docked with your carrier. Shields repaired, and the hold is unloaded into the hangar. "+
   (padNow?"Press □ to step onto the hangar deck, or ○ to fly out again.":phone?"Tap Climb out to step onto the hangar deck, or Launch to fly out again.":"Press E or Climb out to step onto the hangar deck, or J or L to fly out again."));}
  // Out on the carrier's hangar deck (static/keys/deck.js).
  else if(e.kind==="disembarked"){crewAboard();out.push("Out on your carrier's hangar deck. The workbench and the logbook stand against the walls, the carrier's console at the back, and the bay looks out on your home world. "+
   (padNow?"Press ×":phone?"Tap Fire":"Press Space or click")+" facing one to use it. To climb aboard, walk back to the ship's hatch, by the ladder, and "+(padNow?"press □.":phone?"tap Board.":"press E or Board."));}
  else if(e.kind==="embarked")out.push("Back aboard. "+(padNow?"Press □ to step out again, or ○ to fly out.":phone?"Tap Climb out to step out again, or Launch to fly out.":"Press E or Climb out to step out again, or J or L to fly out."));
  // A meal and a sleep aboard, each once a run (static/keys/fight.js's aboard).
  else if(e.kind==="ate")out.push(e.again?"You've eaten this run. The galley's there again next run.":
   "A meal at the galley, grown in the garden. Well fed: for the rest of this run your suit's jets carry a quarter more fuel on every landing.");
  else if(e.kind==="slept")out.push(e.again?"You've slept this run. The bunk's there again next run.":
   "A few hours' sleep in your bunk. Rested: for the rest of this run every landing starts with a guard, which takes the next swipe or strike.");
  // Facing a crew member opens their conversation, using the same reach and walls as Fire-to-use.
  else if(e.kind==="talk")conversation?.open(e.crew);
  else if(e.kind==="station"){
   // The workshop's fabricator: it makes attachments, in the hangar's Fitting tab.
   if(e.station==="fabricator"){out.push("The fabricator: it makes attachments and weapon frames for the Taurus from what your mines and veins have dug. Attachments are in the Fitting tab, and frames in the Weapon tab.");if(hangar){benchHeld=!paused;hangar.open("fitting");}}
   else
   if(e.station==="workbench"){out.push("The workbench: your ship's design, its weapon and its fitting.");if(hangar){benchHeld=!paused;hangar.open();}}
   // The logbook holds the run as the hangar does, letting the mouse go so its controls can be clicked.
   else if(e.station==="logbook"){out.push("The logbook.");if(story){benchHeld=!paused;if(!paused)pause(true);story.open();}}
   // The carrier's console opens its sheet, holding the run as the hangar does.
   else if(e.station==="console"){out.push("The carrier's console: its name, its paint and the rooms off this deck.");if(carrierSheet){benchHeld=!paused;carrierSheet.open();}}
   else if(e.station==="bay")out.push("Out through the bay: "+galaxy.systems[run.state.flight.system].coin.name+", your home world, and the stars round it.");
   else if(ROOM_STATION_SAYS[e.station])out.push(ROOM_STATION_SAYS[e.station]);
   else{const room=globalThis.SebKeysCarrier?.ROOMS.find(r=>r.id===e.station);if(room)out.push(room.says+" Walk through to go in.");}
  }
  // Walking into a room built off the deck, and back out (static/keys/deck.js).
  else if(e.kind==="entered"){const room=globalThis.SebKeysCarrier?.ROOMS.find(r=>r.id===e.room);if(room)out.push(room.says);}
  else if(e.kind==="left")out.push("Back on the hangar deck.");
  else if(e.kind==="touchdown")out.push("Down in the valley.");
  else if(e.kind==="out"){if(run)outAt=run.state.time;out.push((phone?"Out of the ship. The left stick walks any way and the right stick looks about. Jets fires the suit's jets, and Fire held on a cache cuts it open.":
   "Out of the ship. W and S walk and A and D step sideways. Click the view and the mouse looks about, and a click fires; Esc lets the mouse go. The arrows look about too. Shift fires the suit's jets, and Space or a click held on a cache cuts it open.")+
   " Anywhere else, Fire shoots your sidearm. "+(phone?"Rover":"R or Rover")+" calls out the rover, down a ramp at the ship's tail."+
   (e.lightning?" A storm is up: gusts will push you about, and lightning strikes where a ring glows on the ground.":e.wind?" The wind is up: gusts will push you about.":""));
   if(e.visit!==undefined)out.push("This is "+(e.visit||"a friend")+"'s outpost, from their code. It's theirs: your visit can't change it. Bears will come for it: turn them before they reach it.");
   // Out on a world with an outpost's mine: what it's dug since the last landing, collected now (static/keys/mine.js).
   const at=e.world?galaxy.systems.find(s=>s.id===e.world):null,c=at&&homes?homes.collect(at,!!galaxy.practice):null;
   if(c)run.setStock(e.world,homes.stock(e.world));
   if(c)out.push(c.got>0?"Your mine here has dug "+c.got+" "+c.resource.name+" since you were last here. It's kept on this device.":
    "Your mine here is still digging its next "+c.resource.name+".");}
  else if(e.kind==="warning"&&e.first)out.push("A ring on the ground: lightning will strike there. Get out of it.");
  else if(e.kind==="prowler"&&e.first&&e.visit!==undefined)out.push("A bear is heading for "+(e.visit||"a friend")+"'s outpost. Turn it before it gets there: face it and hold "+(phone?"Fire":"Space")+".");
  else if(e.kind==="breach")out.push("A bear got through to "+(e.visit||"a friend")+"'s outpost. It did no harm, but it counts.");
  else if(e.kind==="held")out.push((e.visit||"A friend")+"'s outpost held: "+e.turned+" "+(e.turned===1?"bear":"bears")+" turned"+(e.breached?", "+e.breached+" got through.":", none got through, +"+e.points+" points."));
  else if(e.kind==="prowler"&&e.first)out.push("A bear is coming for you. Face it and hold "+(phone?"Fire":"Space")+": the cutter's beam turns it into a bull.");
  else if(e.kind==="bull"&&e.ground&&e.left===0&&!run.state.fight?.defence)out.push("Every bear here is a bull now.");
  else if(e.kind==="scanned"&&e.by==="rover")out.push("The rover's scanner has found something buried. It's on the radar: get out by it and cut it free.");
  else if(e.kind==="scanned"&&e.by!=="cell")out.push("The scanner has found something buried close by. Cut it free.");
  else if(e.kind==="cell")out.push(CELL_SAYS[e.cell].replace("FIRE",phone?"Fire":"Space"));
  else if(e.kind==="armed")out.push("A sidearm crate: "+(e.first?"a "+e.name+", yours to carry down from now on":"a "+e.name+", one you've found before")+". It's in your hand. "+
   swapWord()+" swaps back to the one you carried down.");
  else if(e.kind==="swapped")out.push("Your "+e.name+".");
  else if(e.kind==="called")out.push(e.down?"The Taurus is down on level ground "+e.distance+" m away. Climb aboard at its hatch, on its left.":
   "The Taurus is coming down on level ground "+e.distance+" m away. Climb aboard at its hatch, on its left, once it's down.");
  else if(e.kind==="shipdown")out.push("The Taurus is down.");
  else if(e.kind==="wild")out.push("A bear out here has seen you. Turn it with the cutter or the sidearm, or get clear.");
  else if(e.kind==="place")out.push(PLACE_SAYS[e.place]+" "+e.found+" of "+e.total+" places found on this world"+(e.found===e.total?": all of them.":".")+
   (e.place==="vein"&&e.practice?" A practice world's veins can't be dug.":(e.place==="vein"||e.place==="wreck")?(e.ready?" Hold the cutter on it to "+(e.place==="vein"?"dig it.":"cut it open."):" It's been worked in the last 20 hours."):""));
  else if(e.kind==="vein"){const at=galaxy.systems.find(s=>s.id===e.world);
   out.push(e.got>0?"Dug "+e.got+" "+(at&&Mine?Mine.resourceOf(at).name:"of this world's resource")+" from the vein. It's kept on this device, and the vein grows back in 20 hours."+
     (e.bed>0?" The rover's bed took "+e.bed+" more ("+e.load+" in it): drive it back to the ship to bank them.":""):
    e.practice?"A practice world's veins can't be dug.":"Nothing to dig: this vein was dug in the last 20 hours, or the store is full.");}
  else if(e.kind==="unloaded"){const at=galaxy.systems.find(s=>s.id===e.world),what=at&&Mine?Mine.resourceOf(at).name:"of this world's resource";
   out.push(e.left>0?"The rover's bed still held "+e.left+" "+what+", and it stays on this world. Drive the rover back to the ship before you climb aboard to bank a load.":
    e.got>0?"The rover's bed is unloaded at the ship: "+e.got+" more "+what+" kept on this device.":"The rover's bed is unloaded at the ship, but the store is full.");}
  else if(e.kind==="wreck")out.push(e.parts>0?"Cut open: "+count(e.parts,"part","parts")+" for the hangar. Nothing more in this wreck for 20 hours.":"Nothing left in this wreck: it was cut open in the last 20 hours.");
  // In sight from the pad as the pilot steps out, the waymark is on the compass already and the landing's own line (how
  // to walk, the weather, the outpost) stays; walked into sight later, it's said.
  else if(e.kind==="waymark"){const since=run?run.state.time-outAt:Infinity;if(!(since>=0&&since<OUT_HOLD))out.push("The waymark's in sight: a standing ring of the Starherd's. It's on your compass now.");}
  else if(e.kind==="bull"&&e.ground&&e.by==="sidearm"&&!shotSaid){shotSaid=true;out.push("Two hits from the sidearm turn a bear into a bull.");}
  else if(e.kind==="rundown")out.push("The "+(e.cell==="wide"?"wide":"long")+" beam has run down.");
  else if(e.kind==="pulse")out.push("The pulse turned "+(e.bears===1?"a bear":e.bears+" bears")+" into "+(e.bears===1?"a bull":"bulls")+".");
  else if(e.kind==="guarded")out.push(e.by==="bear"?"The guard took the swipe.":"The guard took the strike.");
  else if(e.kind==="built"&&e.tier){const at=galaxy.systems.find(s=>s.id===e.world),name=at?.coin.name||e.world;
   const what=at&&Mine?Mine.resourceOf(at).name:"this world's resource";
   if(e.tier==="bay")out.push("Repair bay built on "+name+", for "+e.resource+" "+what+". Each time you land here, it mends one of your shields.");
   else if(e.tier==="drill")out.push("Deeper drill fitted on "+name+", for "+e.resource+" "+what+". The mine now digs about "+Mine.DEEP+" an hour, up to "+Mine.DEEP_STORE+".");
   else out.push(e.tier==="mine"?"Mine built on "+name+", for "+e.parts+" parts. It digs "+(at&&Mine?Mine.resourceOf(at).name:"this world's resource")+
    " while you're away, about 1 an hour up to 24, and you collect it when you land here. Hold: "+hold(run.state.salvage)+".":
    "Shield dome built on "+name+", for "+e.parts+" parts. It keeps bears off the mine while you're away. Hold: "+hold(run.state.salvage)+".");}
  else if(e.kind==="built")out.push("Outpost built: a pad and beacon on "+(galaxy.systems.find(s=>s.id===e.world)?.coin.name||e.world)+", for "+e.parts+
   " parts. It's kept on this device, and it'll be here when you land again. Hold: "+hold(run.state.salvage)+".");
  else if(e.kind==="dug")out.push("A buried cache: "+e.parts+" parts for the hangar, "+points(e.points)+".");
  else if(e.kind==="cache")out.push("Cache "+e.found+" of "+e.total+": "+(e.item==="part"?"a part":"a paint pot")+" for the hangar, "+points(e.points)+"."+
   (e.found===e.total?" Every cache found. Walk back to the ship.":""));
  else if(e.kind==="aboard")out.push(e.found===e.total?"Aboard. Taking off.":"Aboard with "+e.found+" of "+e.total+" caches. Taking off.");
  else if(e.kind==="done"&&e.mission==="land")out.push("Landing done: every cache found, "+points(e.points)+". Hold: "+hold(run.state.salvage)+".");
  else if(e.kind==="back")out.push("Back in orbit with "+e.found+" of "+e.total+" caches. The landing is on offer here again.");
  else if(e.kind==="done"&&e.mission==="raid")out.push("Raid done: the mothership blew up. "+points(e.points)+". Hold: "+hold(run.state.salvage)+".");
  else if(e.kind==="done"&&e.mission==="storm")out.push("Storm run done with "+count(e.seconds,"second","seconds")+" to spare: "+points(e.points)+".");
  else if(e.kind==="raiders")out.push("Raid "+e.raid+" of "+e.raids+": "+count(e.bears,"bear","bears")+" coming at the convoy from ahead.");
  else if(e.kind==="rammed")out.push("A bear reached a freighter. "+(e.hull===1?"One more and it's lost.":e.hull+" more and it's lost."));
  else if(e.kind==="freighter")out.push(e.lost<e.ships?"A freighter is lost: "+e.lost+" of "+e.ships+".":"The last freighter is lost.");
  else if(e.kind==="through")out.push("Freighter through the ring: "+e.through+" of "+e.ships+".");
  else if(e.kind==="done"&&e.mission==="escort")out.push("Escort done: "+e.through+" of "+e.ships+" freighters through, "+points(e.points)+".");
  else if(e.kind==="failed"&&e.mission==="escort")out.push("Every freighter is lost. The escort is still on offer here.");
  else if(e.kind==="anomaly")out.push("Anomaly "+e.scanned+" of "+e.total+" scanned: "+points(e.points)+".");
  else if(e.kind==="done"&&e.mission==="recon")out.push("Recon done: every anomaly scanned with "+count(e.seconds,"second","seconds")+" to spare, "+points(e.points)+".");
  else if(e.kind==="failed"&&e.mission==="recon")out.push("Out of time with "+e.scanned+" of "+e.total+" scanned. The recon is still on offer here.");
  else if(e.kind==="freed")out.push("Every seam on the Long Haul is open: you've freed a heat shield. It's kept in your home sector.");
  else if(e.kind==="done"&&e.mission==="haul")out.push("The Long Haul's salvage is done: "+e.got+" of "+e.total+" pods, "+points(e.points)+". Hold: "+hold(run.state.salvage)+".");
  else if(e.kind==="failed"&&e.mission==="haul")out.push("The bears got away with every pod, but the Long Haul's seams are all open.");
  else if(e.kind==="done")out.push("Salvage done: "+e.got+" of "+e.total+" pods, "+points(e.points)+". Hold: "+hold(run.state.salvage)+".");
  else if(e.kind==="failed"&&e.mission==="salvage")out.push("The bears got away with every pod. The salvage is on offer here again.");
  else if(e.kind==="failed")out.push("Out of time. The storm run is still on offer here.");
  else if(e.kind==="landed"&&e.shield>0)out.push("A bear reached the world. World shield "+e.shield+" of 5.");
  else if(e.kind==="overrun")out.push(e.mission==="bonus"?"The bears overran this world. The bonus defence is lost.":"The bears overran this world. They hold it for the rest of this run.");
  else if(e.kind==="defended")out.push((e.mission==="bonus"?"Bonus defence won: ":"World defended: ")+points(e.bonus)+(e.shield?", and a shield back.":"."));
  else if(e.kind==="hit"&&e.shields>0)out.push((e.by==="bolt"?"A bolt hit the ship.":e.by==="blast"?"The blast caught the ship.":e.by==="lightning"?"Lightning struck you.":e.by==="bear"?"A bear caught you.":"A bear hit the ship.")+" Shields "+e.shields+" of 3.");
  else if(e.kind==="repaired")out.push(e.by==="bay"?"Your outpost's repair bay mended a shield: "+e.shields+" of 3.":"The quiet port repaired your shields: 3 of 3.");
 }
 if(out.length)say(out.join(" ").replace(/\.\./g,"."));
 if(events.some(e=>e.kind==="over"))over();
}
function over(){
 const r=run.state,defended=run.defended();beat();hangar?.bank();
 // Another tab may have kept a higher best since this run last looked, so the card reads it again.
 best=Math.max(best,bestKept());
 el("keys-over-text").textContent="You scored "+points(r.score)+" and turned "+(r.turned===1?"1 bear into a bull":r.turned+" bears into bulls")+
  ". Missions done: "+r.missions+". Worlds defended: "+defended+"."+(r.salvage.parts+r.salvage.paint?" Hold: "+hold(r.salvage)+".":"")+
  (r.rescued?" People brought out: "+r.rescued+".":"")+(r.standing?" "+(r.standing===1?"1 world is":r.standing+" worlds are")+" still standing because you showed up.":"");
 // A run that passed a best from before it says so; otherwise the card says what the best is.
 const line=bestBefore&&r.score>bestBefore&&r.score>=best?"A new best on this device, up from "+points(bestBefore)+".":bestLine();
 el("keys-over-best").textContent=line;el("keys-over-best").hidden=!line;
 openMap(false);
 el("keys-over").hidden=false;el("keys-pad").hidden=true;el("keys-next").hidden=true;el("keys-drag").hidden=true;el("keys-sights").hidden=true;
 el("keys-battle-hud").hidden=true;battleActive=false;
 el("keys-board").hidden=true;el("keys-missions").hidden=true;pauseCard();release();story?.settle();
 say("Run over. "+el("keys-over-text").textContent+(line?" "+line:""));el("keys-again").focus({preventScroll:true});
}
function size(){const r=canvas.getBoundingClientRect();scene.resize(Math.max(1,r.width),Math.max(1,r.height));radar.measure();if(mapOpen&&run)galaxyMap.draw(run);}
const glass=el("keys-glass");let glassShown="0",slowMo=0;
// Planetary Battle commander state & controls (docs/PLAN.md, "Battles on planets").
const inBattle=()=>!!(run&&run.state.fight&&run.state.fight.kind==="battle"&&run.state.fight.battle&&!run.state.over);
const battleSel=new Set(),battleTagNodes=new Map(),battleUnitNodes=new Map(),battleRot={left:false,right:false};
let battleActive=false,battleDrag=null,battleSlow=false;
const BATTLE_SHORT={militia:"Militia",heavy:"Heavy",bulls:"Bulls",rover:"Rover",walkers:"Walkers",lancers:"Lancers",tower:"Tower"};
function enterBattle(){
 battleActive=true;battleSel.clear();battleDrag=null;battleSlow=false;run.setBattleSpeed(1);
 for(const u of run.state.fight.battle.state.units)if(u.side==="starherd")battleSel.add(u.id);
 el("keys-battle-hud").hidden=false;el("keys-hud").hidden=true;el("keys-next").hidden=true;el("keys-pad").hidden=true;
 el("keys-sights").hidden=true;el("keys-drag").hidden=true;el("keys-board").hidden=true;el("keys-missions").hidden=true;
 for(const n of labels.values())n.hidden=true;for(const n of marks)n.hidden=true;
 const sb=el("keys-battle-slow");sb.setAttribute("aria-pressed","false");sb.textContent="Slow time";
 const db=el("keys-battle-drop");db.setAttribute("aria-pressed","false");db.textContent="Drop in";
}
function leaveBattle(){
 battleActive=false;battleDrag=null;battleSlow=false;battleRot.left=battleRot.right=false;
 el("keys-battle-hud").hidden=true;
 for(const n of battleTagNodes.values())n.remove();battleTagNodes.clear();
 for(const n of battleUnitNodes.values())n.remove();battleUnitNodes.clear();
 if(run&&!run.state.over){el("keys-hud").hidden=false;el("keys-next").hidden=false;el("keys-pad").hidden=false;radar.measure();}
}
function selectedBattleUnits(){
 if(!inBattle())return [];
 const live=run.state.fight.battle.state.units.filter(u=>u.side==="starherd"&&u.state!=="gone");
 const picked=live.filter(u=>battleSel.has(u.id));
 if(picked.length)return picked;
 for(const u of live)battleSel.add(u.id);
 return live;
}
function nearestHush(u){
 const units=run.state.fight.battle.state.units;let best=null,bd=Infinity;
 for(const o of units){if(o.side!=="hush"||o.state==="gone")continue;const d=Math.hypot(o.x-u.x,o.z-u.z);if(d<bd){bd=d;best=o;}}
 return best;
}
function orderBattle(kind,targetId=null){
 if(!inBattle()||paused||mapOpen)return;
 if(kind==="all"){
  battleSel.clear();
  for(const u of run.state.fight.battle.state.units)if(u.side==="starherd"&&u.state!=="gone")battleSel.add(u.id);
  sound.play("target");say("All Starherd units selected.");return;
 }
 const list=selectedBattleUnits();if(!list.length)return;
 let ok=0;
 for(const u of list){
  if(kind==="hold"||kind==="retreat"||kind==="rally"){if(run.battleOrder(u.id,{kind}))ok++;}
  else if(kind==="attack"||kind==="charge"){
   const tgt=targetId?run.state.fight.battle.state.units.find(o=>o.id===targetId&&o.state!=="gone"):nearestHush(u);
   if(tgt&&run.battleOrder(u.id,{kind,target:tgt.id}))ok++;
  }
 }
 if(ok){sound.play(kind==="charge"?"charge":"target");say(ok===1?"Order given: "+kind+".":ok+" units ordered: "+kind+".");}
 else sound.play("refused");
}
function toggleBattleSlow(){
 if(!inBattle())return;
 battleSlow=!battleSlow;run.setBattleSpeed(battleSlow?.3:1);
 const b=el("keys-battle-slow");b.setAttribute("aria-pressed",String(battleSlow));b.textContent=battleSlow?"Normal time":"Slow time";
 sound.play("target");say(battleSlow?"Tactical slow time.":"Normal battle speed.");
}
function toggleBattleDrop(){
 if(!inBattle())return;
 const list=selectedBattleUnits(),first=list[0]?list[0].id:null;
 const on=scene.battle.toggleDropIn(first);
 const b=el("keys-battle-drop");b.setAttribute("aria-pressed",String(on));b.textContent=on?"Commander view":"Drop in";
 sound.play("target");say(on?"Drop-in view behind your unit.":"Commander's aerial view.");
}
function syncBattleHud(){
 const f=run.state.fight,st=f.battle.state,units=st.units;
 const starMen=units.filter(u=>u.side==="starherd"&&u.state!=="gone").reduce((n,u)=>n+u.men,0);
 const hushMen=units.filter(u=>u.side==="hush"&&u.state!=="gone").reduce((n,u)=>n+u.men,0);
 el("keys-battle-star").textContent=String(starMen);el("keys-battle-hush").textContent=String(hushMen);
 const pct=starMen+hushMen>0?Math.round(starMen/(starMen+hushMen)*100):50;
 el("keys-battle-fill").style.width=pct+"%";
 const beacon=scene.battle.beacon();
 el("keys-battle-beacon").textContent=beacon==="starherd"?"Beacon: Starherd":beacon==="hush"?"Beacon: Hush":"Beacon contested";
 const left=Math.max(0,Math.ceil(st.seconds-st.time)),mm=Math.floor(left/60),ss=String(left%60).padStart(2,"0");
 el("keys-battle-clock").textContent=mm+":"+ss;
 // Roster buttons for Starherd's 5 units.
 const dock=el("keys-battle-units"),stars=units.filter(u=>u.side==="starherd");
 stars.forEach((u,idx)=>{
  let b=battleUnitNodes.get(u.id);
  if(!b){
   b=document.createElement("button");b.type="button";b.className="battle-unit";b.dataset.unit=u.id;
   b.innerHTML="<strong></strong><small></small>";
   b.addEventListener("click",ev=>{
    if(u.state==="gone")return;
    if(ev.shiftKey){if(battleSel.has(u.id)&&battleSel.size>1)battleSel.delete(u.id);else battleSel.add(u.id);}
    else{battleSel.clear();battleSel.add(u.id);}
    sound.play("target");
   });
   dock.appendChild(b);battleUnitNodes.set(u.id,b);
  }
  const gone=u.state==="gone";if(gone)battleSel.delete(u.id);
  b.disabled=gone;b.classList.toggle("is-sel",!gone&&battleSel.has(u.id));b.classList.toggle("is-gone",gone);
  b.firstChild.textContent=(idx+1)+" · "+(BATTLE_SHORT[u.kind]||u.kind)+" ("+u.men+"/"+u.start+")";
  b.lastChild.textContent=gone?"Fallen":u.state==="routing"?"Routing · "+Math.round(u.morale)+"%":u.order.kind+" · "+Math.round(u.morale)+"%";
 });
 // Floating screen-space unit banners projected from 3D world space.
 const tagBox=el("keys-battle-tags"),banners=scene.battle.banners(),seen=new Set();
 for(const bn of banners){
  seen.add(bn.id);let n=battleTagNodes.get(bn.id);
  if(!n){
   n=document.createElement("button");n.type="button";n.className="battle-tag";n.dataset.unit=bn.id;
   n.innerHTML="<span></span><div class=\"battle-tag-bar\"><i></i></div>";
   n.addEventListener("click",ev=>{
    ev.stopPropagation();
    if(bn.side==="starherd"){
     if(ev.shiftKey){if(battleSel.has(bn.id)&&battleSel.size>1)battleSel.delete(bn.id);else battleSel.add(bn.id);}
     else{battleSel.clear();battleSel.add(bn.id);}
     sound.play("target");
    }else{
     const list=selectedBattleUnits();
     const want=list.length&&list.every(u=>u.kind==="bulls")?"charge":"attack";
     orderBattle(want,bn.id);
    }
   });
   tagBox.appendChild(n);battleTagNodes.set(bn.id,n);
  }
  n.hidden=!bn.visible;if(!bn.visible)continue;
  n.style.left=bn.x.toFixed(1)+"px";n.style.top=bn.y.toFixed(1)+"px";
  n.classList.toggle("is-star",bn.side==="starherd");n.classList.toggle("is-hush",bn.side==="hush");
  n.classList.toggle("is-sel",bn.selected);n.classList.toggle("is-wavering",bn.state==="wavering");n.classList.toggle("is-routing",bn.state==="routing");
  n.firstChild.textContent=(BATTLE_SHORT[bn.kind]||bn.kind)+" "+bn.men;
  n.lastChild.firstChild.style.width=Math.max(4,Math.min(100,Math.round(bn.morale/bn.maxMorale*100)))+"%";
 }
 for(const [id,n] of battleTagNodes)if(!seen.has(id)){n.remove();battleTagNodes.delete(id);}
}
function tick(time){
 frame=0;if(!started)return;
 const dt=last?(time-last)/1000:0;last=time;
 const held=paused||mapOpen||!!hangar?.isOpen()||!!homes?.isOpen()||!!carrierSheet?.isOpen()||!!story?.heartOpen()||!!conversation?.isOpen();
 const live=!held&&!document.hidden&&!run.state.over;
 if(live){
  const stepDt=slowMo>0&&!still&&!inBattle()?dt*.38:dt;
  if(slowMo>0)slowMo=Math.max(0,slowMo-dt);
  if(inBattle()){
   const px=(input.right||input.sideRight?1:0)-(input.left||input.sideLeft?1:0);
   const pz=(input.down||input.brake?1:0)-(input.up||input.thrust?1:0);
   if(px||pz)scene.battle.pan(px,pz,Math.min(.05,dt));
   if(battleRot.left)scene.battle.rotate(-1.35*Math.min(.05,dt));
   if(battleRot.right)scene.battle.rotate(1.35*Math.min(.05,dt));
  }
  run.step(stepDt,steps(stepDt));drag.yaw=drag.pitch=0;beat();tell(run.state.events);sound.hear(run.state.events);
  if(!still&&!inBattle()&&run.state.events.some(e=>e.kind==="shatter"||e.kind==="bossdown"||(e.kind==="done"&&e.mission==="raid")))slowMo=.22;
  const unlockedNow=story?.hear(run.state.events)||[];
  if(unlockedNow.includes("hush"))run.setTuned(true);
  homes?.hear(run.state.events);
  // At URSA's heart the run waits while the pilot chooses, in the story's own words.
  if(run.state.events.some(e=>e.kind==="heart"))atHeart();
  hud();
 }
 const battleNow=inBattle();
 if(battleNow&&!battleActive)enterBattle();
 else if(!battleNow&&battleActive)leaveBattle();
 const fNow=run.state.fight;
 const musicNow=fNow&&fNow.quiet?"hush":battleNow?"battle":fNow&&(fNow.kind==="defend"||fNow.kind==="bonus"||fNow.kind==="raid"||fNow.kind==="escort"||fNow.whale)?"combat":"calm";
 sound.drive(run.state.flight.ship,live&&!battleNow,!!(fNow&&fNow.quiet));
 sound.mood(musicNow,live);
 conversation?.update();
 scene.render(run.state,time/1000,held?0:Math.min(.05,dt),battleNow?{selected:battleSel,drag:battleDrag&&battleDrag.dragged?battleDrag:null}:null);
 if(battleNow)syncBattleHud();
 else{placeLabels();placePops();placeMarks();placeSights();}
 if(!el("keys-next").hidden)radarSeen=radar.draw(run,sights.locked);
 // From the cockpit, a hit on the ship shows as a rim of light round the screen, as the ship's shield does outside.
 const rim=!battleNow&&view==="cockpit"&&run.state.safe>0?Math.min(.85,run.state.safe*.45).toFixed(2):"0";if(rim!==glassShown){glassShown=rim;glass.style.opacity=rim;}
 if(!held&&!document.hidden&&Date.now()-lastRead>SHIFT_MS&&!reading)shiftWeather();
 frame=requestAnimationFrame(tick);
}
// New space weather: storms change where the stars are; nothing moves.
async function shiftWeather(){
 reading=Promise.resolve(read());const next=await reading;reading=null;
 if(!next||!run||next.fetched_at===galaxy.at)return;
 snapshot=next;const out=World.shift(galaxy,next);galaxy=out.galaxy;run.setGalaxy(galaxy);scene.setGalaxy(galaxy);
 // A system whose storm grew offers a bonus defence. (One whose lost reading has come back hasn't grown.)
 const bonus=(run.state.events.find(e=>e.kind==="bonuses")||{systems:[]}).systems.length;
 if(out.rose.length)sound.play("shift");
 const grew=out.rose.length===1?"The space weather changed: 1 system's storm grew":out.rose.length?"The space weather changed: "+out.rose.length+" systems' storms grew":"The space weather changed";
 say(grew+(!bonus?".":bonus===out.rose.length?(bonus===1?", and it offers a bonus defence.":", and each offers a bonus defence."):
  ". "+(bonus===1?"1 of them offers":bonus+" of them offer")+" a bonus defence."));
 boardKey=null;hud();
}
// A run on the galaxy's stars, laid out from a seed.
function launch(s,same){
 hangar?.bank();
 // A new run is a new galaxy, unless it's the same one again: the last one's star names go with it.
 for(const node of labels.values())node.remove();labels.clear();
 galaxy=same&&galaxy?galaxy:World.build(snapshot,s);runSeed=s;
 homes?.prune(galaxy);
 // The first run on a galaxy of this kind asks for a home (static/keys/home_page.js), then starts there.
 if(!same&&!started&&homes?.needs(galaxy)&&!asked){asked=true;el("keys-intro").hidden=true;
  homes.open(galaxy,{first:true,after:()=>launch(s,true)});return;}
 const home=homes?homes.startAt(galaxy):{index:0,home:null,missing:false};
 // The pilot's carrier waits at home (static/keys/missions.js), when there is one.
 const carrierAt=home.home&&!home.missing?home.home.id:null;
 // The best to beat is the best when the run starts, from any tab.
 best=Math.max(best,bestKept());bestBefore=best;
 const params=new URLSearchParams(location.search);
 if(battleActive)leaveBattle();
 run=Fight.createRun({galaxy,seed:s,slots:fittingSlots(),made:homes?homes.frames():[],clock:()=>Date.now(),work:homes?(kind,world,id,practice,load)=>homes.work(kind,world,id,practice,load):undefined,weapon:hangar?.weapon(),sidearm:hangar?.sidearm(),heart:!!story?.heartDue(),at:home.index,haul:homes?homes.haul(galaxy):null,outposts:homes?homes.outposts(galaxy):[],tiers:homes?homes.tiers(galaxy):{},visits:homes?homes.visits(galaxy):{},places:homes?homes.places(galaxy):{},now:Date.now(),found:homes?homes.sidearms():[],fitted:homes?homes.fitted():[],roverKit:homes?()=>homes.rover():[],
  // Whales come once Wren's recording has warned of one: the Long Haul's first seam opened.
  // The Hush and Planetary Battles arrive in the full 60-star galaxy, or when requested with ?hush=1 / ?battle=1.
  whales:!!homes&&(homes.view()?.freighter?.seams_open?.length||0)>0,
  hush:galaxy.systems.length>=20||params.get("hush")==="1"||!!(story&&story.unlocked().some(id=>id==="mother"||id==="survivor"||id==="hush")),
  battles:galaxy.systems.length>=20||params.get("battle")==="1",
  battleAt:params.get("battle")==="1"?galaxy.systems[home.index].id:null,
  tuned:!!(story&&story.unlocked().includes("hush")),
  carrier:carrierAt});run.setRooms(carrierSheet?carrierSheet.view().rooms:[]);crewAboard();scene.setFitted?.(run.state.fitted);scene.setGalaxy(galaxy);size();
 el("keys-intro").hidden=true;el("keys-over").hidden=true;el("keys-hud").hidden=false;el("keys-next").hidden=false;el("keys-pad").hidden=false;radar.measure();
 el("keys-drag").hidden=false;drag.yaw=drag.pitch=0;
 // While a run is on, the site's bar steps aside so the galaxy has the whole screen; Leave is at the top right.
 document.body.classList.add("is-flying");
 started=true;paused=false;el("keys-pause").textContent="Pause";boardClosed=false;pauseCard();
 story?.resume();story?.hear([{kind:"started"}]);
 const where=home.home&&!home.missing?"Home: "+galaxy.systems[home.index].coin.name+".":
  (home.missing?"Your home, "+home.home.name+", isn't in this galaxy, so you start at the core: ":"Arrived at the core: ")+galaxy.systems[0].coin.name+".";
 boardKey=null;say(where+(run.state.offers.length?" "+offersLine(run.state.offers):""));sound.play("arrive");
 hud();canvas.focus({preventScroll:true});last=0;if(!frame)frame=requestAnimationFrame(tick);
 setTimeout(()=>{if(sound.waiting()){const now=el("keys-say").textContent;if(!now.includes(SOUND_WAITS))say((now?now+" ":"")+SOUND_WAITS);}},600);
}
function start(){
 if(!scene)return;
 // Start is the first tap, so sound may begin here.
 sound.start();
 snapshot=read();launch(seed());
}
// Another run on the same stars, laid out from a new seed, under the weather as it is now.
function again(){if(scene&&started){snapshot=read();launch(fresh());}}
// The same galaxy again, from the same seed: the same stars in the same places, the same run code, and the storms as the
// weather was last read. A run never changes the galaxy it flies, so it's the one just flown.
function replay(){if(scene&&started&&galaxy)launch(runSeed,true);}
function pause(on){
 // The hangar holds the run while it's open: nothing resumes it from behind.
 const want=on===undefined?!paused:on;if(!started||(!want&&(hangar?.isOpen()||homes?.isOpen()||carrierSheet?.isOpen()||story?.heartOpen()||conversation?.isOpen())))return;paused=want;el("keys-pause").textContent=paused?"Carry on":"Pause";say(paused?"Paused.":"");
 if(paused)release();last=0;pauseCard();if(paused)story?.settle();else story?.resume();
}
// At URSA's heart (the flight beyond the core): the run waits while the story's card asks the pilot to choose. Chosen,
// the mission is done; turned back, it ends and the core offers it again. Either way the run carries on.
function atHeart(){
 if(!run||!story)return;pause(true);
 // The run's ending happens outside a step, so its words are said here, as calling off a mission's are.
 const after=ended=>{if(!ended)return;const e=run.state.events.filter(x=>x.mission==="heart"&&(x.kind==="done"||x.kind==="left"));
  pause(false);tell(e);sound.hear(e);hud();canvas.focus({preventScroll:true});};
 story.openHeart({chosen:()=>after(run.heartDone()),left:()=>after(run.heartLeave())});pauseCard();
}
function choose(){
 if(!run||run.state.over)return;const t=run.nextTarget();if(t!==null){sound.play("target");const o=galaxy.systems[t];say("Next system: "+o.coin.name+". J jumps.");}hud();
 if(mapOpen){galaxyMap.draw(run);mapJump();}
}
// The hatch, docked with the carrier: Climb out onto the hangar deck, or Board back at the ship's hatch.
function hatch(){
 if(!run||run.state.over||!run.state.docked)return;if(mapOpen)openMap(false);
 const did=run.hatch();
 if(did==="far"){sound.play("refused");say("Walk to the ship's hatch, by the ladder on its left, then "+(padNow?"press □":phone?"tap Board":"press E or Board")+" to climb aboard.");}
 else if(did){unlock();tell(run.state.events.slice(-1));sound.hear(run.state.events.slice(-1));}
 hud();
}
function jump(){
 if(!run||run.state.over)return;const f=run.state.fight;
 // Docked, Jump (and J, L or ○) launches from the carrier.
 if(run.state.docked){if(mapOpen)openMap(false);if(run.launch()){sound.play("jump");say("Launched from your carrier.");}
  else if(run.state.deck){sound.play("refused");say("Climb back aboard first: walk to the ship's hatch, by the ladder on its left, and "+(padNow?"press □.":phone?"tap Board.":"press E or Board."));}hud();return;}
 // The ship can't jump while it's down in a valley.
 if(f&&f.kind==="land"&&f.phase!=="beacon"){if(mapOpen)openMap(false);run.jump();sound.play("refused");
  say(f.phase==="ground"?"The ship is down. Walk back to it and climb aboard before you jump.":"Not while the ship is going down or up.");return;}
 const behind=!f?"":f.waves?" The bears stay behind.":f.escape?"":" The "+NOUN[f.kind]+" is still on offer when you come back.";
 if(mapOpen)openMap(false);
 // J with no system chosen can't jump: a low buzz says so (the Jump button waits, greyed, till one is chosen).
 // A jump while a mothership breaks up gets the ship clear of the blast, and the raid is done.
 // Only what the jump itself adds counts: the last step's own events are still there, and may hold a raid already done.
 const before=run.state.events.length;
 if(run.jump()){sound.play("jump");const won=run.state.events.slice(before).find(e=>e.kind==="done"&&e.mission==="raid");
  // A raid done by jumping clear is done here, not in a step, so the story hears it here.
  if(won)story?.hear([won]);
  say("Jumping to "+galaxy.systems[run.flight.state.jump.to].coin.name+"."+behind+(won?" The mothership blew up behind you: "+points(won.points)+".":""));}
 else if(!run.flight.state.jump)sound.play("refused");
 hud();
}

let fired=false,lastLights=0;
const KEYS={ArrowLeft:"left",a:"sideLeft",A:"sideLeft",ArrowRight:"right",d:"sideRight",D:"sideRight",ArrowUp:"up",ArrowDown:"down",w:"thrust",W:"thrust",s:"brake",S:"brake",Shift:"boost"," ":"fire",Spacebar:"fire"};
document.addEventListener("keydown",e=>{
 // F: full screen, from anywhere but a box being typed in (in a planetary battle, F orders Attack).
 if((e.key==="f"||e.key==="F")&&!inBattle()&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!(e.target.closest&&e.target.closest("input,textarea,select"))){e.preventDefault();full();return;}
 // The hangar and the logbook keep their keys while open: Tab stays inside them. The hangar holds the run still.
 const modal=conversation?.isOpen()?"keys-conversation":hangar?.isOpen()?"keys-hangar":homes?.isOpen()?"keys-home":story?.isOpen()?"keys-logbook":story?.heartOpen()?"keys-heart":carrierSheet?.isOpen()?"keys-carrier":null;
 if(modal){
  if(e.key==="Tab"){const stops=[...el(modal).querySelectorAll("button:not([disabled]),input,select,summary,[tabindex='0']")].filter(n=>n.offsetParent!==null&&!n.disabled),i=stops.indexOf(document.activeElement);
   e.preventDefault();if(stops.length)stops[e.shiftKey?(i<=0?stops.length-1:i-1):(i<0||i===stops.length-1?0:i+1)].focus({preventScroll:true});}
  return;
 }
 if(!started||run.state.over||e.target.closest&&e.target.closest("a,input,select,textarea"))return;
 // The map holds the run still, so Tab stays inside it while it's open, as a sheet does.
 if(mapOpen&&e.key==="Tab"){
  const stops=[...el("keys-map").querySelectorAll("button:not([disabled])")],i=stops.indexOf(document.activeElement);e.preventDefault();
  if(stops.length)stops[e.shiftKey?(i<=0?stops.length-1:i-1):(i<0||i===stops.length-1?0:i+1)].focus({preventScroll:true});return;
 }
 if(e.key==="m"||e.key==="M"){e.preventDefault();openMap(!mapOpen);return;}
 if(e.key==="Escape"&&mapOpen){e.preventDefault();openMap(false);return;}
 if(e.key==="p"||e.key==="P"){e.preventDefault();pause();return;}
 // Planetary Battle Commander shortcuts: 1-5 select unit, A all, H hold, F attack, C charge, R retreat, G rally, V drop in, Space slow time, Q/E rotate, WASD/Arrows pan.
 if(inBattle()&&!paused&&!mapOpen){
  if(/^[1-5]$/.test(e.key)){
   e.preventDefault();
   const stars=run.state.fight.battle.state.units.filter(u=>u.side==="starherd"),u=stars[Number(e.key)-1];
   if(u&&u.state!=="gone"){if(!e.shiftKey)battleSel.clear();battleSel.add(u.id);sound.play("target");}
   return;
  }
  const low=e.key.toLowerCase();
  if(low==="v"){e.preventDefault();if(!e.repeat)toggleBattleDrop();return;}
  if(e.key===" "||e.key==="Spacebar"){e.preventDefault();if(!e.repeat)toggleBattleSlow();return;}
  if(low==="h"){e.preventDefault();orderBattle("hold");return;}
  if(low==="f"){e.preventDefault();orderBattle("attack");return;}
  if(low==="c"){e.preventDefault();orderBattle("charge");return;}
  if(low==="r"){e.preventDefault();orderBattle("retreat");return;}
  if(low==="g"){e.preventDefault();orderBattle("rally");return;}
  if(low==="0"||(low==="a"&&e.ctrlKey)){e.preventDefault();orderBattle("all");return;}
  if(low==="q"){e.preventDefault();battleRot.left=true;return;}
  if(low==="e"){e.preventDefault();battleRot.right=true;return;}
  const k=KEYS[e.key];if(k){e.preventDefault();input[k]=true;return;}
 }
 if(e.key==="v"||e.key==="V"){e.preventDefault();toggleView();return;}
 if(e.key==="h"||e.key==="H"){e.preventDefault();tuck?.toggleAll();return;}
 if(paused)return;
 if((e.key==="e"||e.key==="E")&&!e.repeat){const c=nearbyCrew();if(c){e.preventDefault();conversation?.open(c.id);return;}
  // Docked, E climbs out of the ship, and back in at its hatch.
  if(run.state.docked&&!mapOpen){e.preventDefault();hatch();return;}}
 // With the map open, T and J still choose and jump; flying waits till it's closed.
 if(mapOpen&&!/^[tTjJ]$/.test(e.key))return;
 if((e.key==="q"||e.key==="Q")&&afoot()){e.preventDefault();if(!e.repeat)swapArms();return;}
 // R calls the rover out by the ship, gets out of it and back in.
 if((e.key==="r"||e.key==="R")&&afoot()){e.preventDefault();if(!e.repeat)roverPress();return;}
 // B: the headlights on or off; a quick second B flashes them (static/keys/scene.js).
 if((e.key==="b"||e.key==="B")&&!afoot()&&!run.state.docked&&!e.repeat&&scene?.lights){e.preventDefault();
  const now=Date.now();if(now-lastLights<320){scene.lights.flash();sound.play("flash");lastLights=0;}
  else{sound.play(scene.lights.toggle()?"lamp":"lampoff");lastLights=now;}return;}
 if(e.key==="t"||e.key==="T"){e.preventDefault();choose();return;}
 if(e.key==="j"||e.key==="J"){e.preventDefault();if(!e.repeat)jump();return;}
 if((e.key==="l"||e.key==="L")&&run.state.docked){e.preventDefault();if(!e.repeat)jump();return;}
 if(/^[1-9]$/.test(e.key)){const kind=run.state.offers[Number(e.key)-1];if(kind){e.preventDefault();take(kind);}return;}
 const k=KEYS[e.key];if(k){e.preventDefault();input[k]=true;if(k==="fire")fired=true;if(/^(left|right|up|down|sideLeft|sideRight)$/.test(k))el("keys-drag").hidden=true;}
});
document.addEventListener("keyup",e=>{
 if(e.key==="q"||e.key==="Q")battleRot.left=false;
 if(e.key==="e"||e.key==="E")battleRot.right=false;
 const k=KEYS[e.key];if(k)input[k]=false;if(e.key==="Shift")input.boost=false;
 // A Space that fired doesn't also press whichever button has the focus; when paused or at the end, it presses it.
 if(k==="fire"&&fired)e.preventDefault();if(k==="fire")fired=false;
});
// Dragging steers. A drag across the shorter side of the screen turns the ship half way round; up climbs and down
// dives. What the drag asks for is used at the next step, and a drag while paused, jumping, with the map open or after
// the end does nothing.
// A press becomes a drag once the pointer is more than SLOP pixels from where it went down, so a tap that jitters is
// still a tap however many moves the device reports.
const STEER=Math.PI,SLOP=8,drag={id:null,x:0,y:0,sx:0,sy:0,yaw:0,pitch:0,dragged:false};
function steer(dx,dy){
 if(paused||mapOpen||!run||run.state.over||run.flight.state.jump)return;
 const r=canvas.getBoundingClientRect(),k=STEER/Math.max(1,Math.min(r.width,r.height));
 drag.yaw+=dx*k;drag.pitch-=dy*k;
}
// Touch: each button holds its key while a thumb is on it. As in a shooter on a phone, a thumb held on a button and slid
// steers as a drag does, so the thumb on Fire fires and aims at once, and the thumb on Thrust flies and steers. The
// button keeps the thumb that pressed it, so one that slides off it still holds its key and steers, even across the map,
// till it lifts; a thumb that only jitters, SLOP pixels or less, doesn't turn the ship. Each thumb is its own: one
// lifting lets go of its own button only, and a button that two thumbs hold lets go when both have lifted.
const holds=new Map();
// When the run waits or ends, nothing stays held: every key and every button let go, and a thumb still down steers no
// more till it lifts and presses again.
function release(){
 for(const k in input)input[k]=false;holds.clear();unlock();
 for(const b of document.querySelectorAll("[data-keys].is-down"))b.classList.remove("is-down");
 stickBack();
}
for(const b of document.querySelectorAll("[data-keys]")){
 const k=b.dataset.keys;
 b.addEventListener("pointerdown",e=>{
  e.preventDefault();if(paused)return;input[k]=true;b.classList.add("is-down");
  holds.set(e.pointerId,{k,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,slid:false});try{b.setPointerCapture(e.pointerId);}catch(_){}
 });
 b.addEventListener("pointermove",e=>{
  const h=holds.get(e.pointerId);if(!h)return;
  const dx=e.clientX-h.x,dy=e.clientY-h.y;h.x=e.clientX;h.y=e.clientY;
  if(!h.slid&&Math.hypot(e.clientX-h.sx,e.clientY-h.sy)>SLOP){h.slid=true;el("keys-drag").hidden=true;}
  if(h.slid)steer(dx,dy);
 });
 const off=e=>{
  if(!holds.delete(e.pointerId))return;
  if(![...holds.values()].some(h=>h.k===k)){input[k]=false;b.classList.remove("is-down");}
 };
 for(const type of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(type,off);
 b.addEventListener("contextmenu",e=>e.preventDefault());
}
// The sticks, on a touch screen while the pilot is out of the ship, one under each thumb, as in a shooter on a phone.
// The left one walks any way at all, faster the further it's pushed from the middle, up to the rim; forwards and back go
// along where the pilot faces, and sideways across it. The right one looks about: pushed, the view keeps turning that
// way, faster the further it's pushed, and stops when it's let go, so a thumb can sweep the valley without lifting.
// Each keeps the thumb that pressed it, even one slid off it, till that thumb lifts, and then it's back in the middle. A
// thumb that's only a tenth of the way out, or less, does nothing, so a resting thumb doesn't creep. The knob follows
// the thumb, to its rim.
const REST=.1;
function makeStick(pad){
 const knob=pad.querySelector(".pad-stick-knob"),s={id:null,x:0,y:0,pad};
 function to(e){
  const r=pad.getBoundingClientRect(),half=r.width/2||1,dx=(e.clientX-r.left-half)/half,dy=(e.clientY-r.top-half)/half;
  const d=Math.hypot(dx,dy),k=d>1?1/d:1,x=dx*k,y=-dy*k,m=d*k,f=m<=REST?0:(m-REST)/(1-REST)/m;
  s.x=x*f;s.y=y*f;knob.style.transform="translate("+(dx*k*half*.55).toFixed(1)+"px,"+(dy*k*half*.55).toFixed(1)+"px)";
 }
 s.back=()=>{s.id=null;s.x=s.y=0;knob.style.transform="";pad.classList.remove("is-down");};
 pad.addEventListener("pointerdown",e=>{
  e.preventDefault();if(paused||s.id!==null)return;s.id=e.pointerId;pad.classList.add("is-down");el("keys-drag").hidden=true;
  try{pad.setPointerCapture(e.pointerId);}catch(_){}to(e);
 });
 pad.addEventListener("pointermove",e=>{if(e.pointerId===s.id)to(e);});
 for(const type of ["pointerup","pointercancel","lostpointercapture"])pad.addEventListener(type,e=>{if(e.pointerId===s.id)s.back();});
 pad.addEventListener("contextmenu",e=>e.preventDefault());
 return s;
}
const stickPad=el("keys-stick"),lookPad=el("keys-look"),walkStick=makeStick(stickPad),lookStick=makeStick(lookPad),stick=walkStick;
// How fast the look stick turns the view, pushed to its rim: about a third of a turn a second side to side, a little
// slower up and down. Its push is eased (squared, keeping its sign), so a small push aims finely and a full one sweeps.
const LOOK={yaw:2.4,pitch:1.6};
const ease=v=>v*Math.abs(v);
function stickBack(){walkStick.back();lookStick.back();}
// What a step is asked to do: the keys and buttons held, the drag, and on the ground the stick, with A and D stepping
// sideways; in space A and D turn, as the arrows do.
const afoot=()=>{const f=run&&run.state.fight;return !!f&&f.kind==="land"&&f.phase==="ground"&&!run.state.over;};
// Out on the carrier's hangar deck; and on foot anywhere, in a valley or on the deck, where the stick walks and the
// mouse looks about.
const onDeck=()=>!!run&&!!run.state.deck&&!run.state.over;
const walking=()=>afoot()||onDeck();
// What the controller does, said on the pause card, for the sticks as they're set.
function padHelp(){const h=el("keys-pad-help"),help=Pad.help({swap:controls.swap});if(h){h.textContent="With the controller: "+help.space+" "+help.foot;h.hidden=false;}}
// Where the pilot looks in flight, away from straight ahead; straight ahead again on foot.
let freeLook={yaw:0,pitch:0};
function steps(dt=0){
 const out={...input,turnBy:drag.yaw,climbBy:drag.pitch},foot=walking(),t=Math.min(.05,Math.max(0,dt||0)),p=padNow;
 if(foot){
  if(freeLook.yaw||freeLook.pitch){freeLook={yaw:0,pitch:0};scene?.setLook(0,0);}
  const aside=(input.sideRight?1:0)-(input.sideLeft?1:0),f=p?Pad.foot(p,{swap:controls.swap}):null;
  out.stick={x:Math.max(-1,Math.min(1,stick.x+aside+(f?f.walk.x:0))),y:Math.max(-1,Math.min(1,stick.y+(f?f.walk.y:0)))};
  out.turnBy+=(ease(lookStick.x)+(f?ease(f.look.x):0))*LOOK.yaw*t;out.climbBy+=(ease(lookStick.y)+(f?ease(f.look.y):0))*LOOK.pitch*t;
  if(f){out.fire=out.fire||f.fire;out.boost=out.boost||f.jets;}
 }
 else{
  out.left=input.left||input.sideLeft;out.right=input.right||input.sideRight;
  // The controller's steering stick steers as the arrows do, at their rate, gently for a small push.
  // The other stick looks about (static/keys/pad.js): eased there, and back behind the ship when it's let go.
  freeLook=Pad.look(freeLook,p?Pad.flight(p,{swap:controls.swap}).look:null,t,{still});scene?.setLook(freeLook.yaw,freeLook.pitch);
  if(p){const f=Pad.flight(p,{swap:controls.swap});out.turnBy+=f.turn*Rules.FLY.turn*t;out.climbBy+=f.climb*Rules.FLY.climb*t;
   out.thrust=out.thrust||f.thrust;out.brake=out.brake||f.brake;out.boost=out.boost||f.boost;out.fire=out.fire||f.fire;}
 }
 // Flying inverted: up on anything points the nose down.
 if(!foot&&controls.invert){out.climbBy=-out.climbBy;const up=out.up;out.up=out.down;out.down=up;}
 delete out.sideLeft;delete out.sideRight;return out;
}
// On a computer, out of the ship, a click on the view takes the mouse, as in a game on a computer: it looks about with
// no button held, and a click fires (held on a cache, it cuts it open). Esc lets the mouse go, and so do pausing, the
// map and climbing back aboard. Where the browser won't lend the mouse, a drag still looks about.
const lends=!phone&&typeof canvas.requestPointerLock==="function";
let locked=false;
function unlock(){if(locked||document.pointerLockElement===canvas){try{document.exitPointerLock();}catch(_){}}}
document.addEventListener("pointerlockchange",()=>{
 locked=document.pointerLockElement===canvas;el("keys-keep").hidden=!(lends&&walking()&&!locked&&!paused&&!mapOpen);
 if(!locked)input.fire=false;
});
canvas.addEventListener("pointerdown",e=>{
 if(inBattle()&&!paused&&!mapOpen){
  if(e.pointerType==="mouse"&&e.button!==0)return;
  const pt=scene.battle.pickGround(e.clientX,e.clientY);
  if(pt){battleDrag={id:e.pointerId,sx:e.clientX,sy:e.clientY,from:pt,to:null,dragged:false};try{canvas.setPointerCapture(e.pointerId);}catch(_){}}
  return;
 }
 if(locked){if(e.button===0)input.fire=true;return;}
 if(lends&&e.pointerType==="mouse"&&e.button===0&&started&&!paused&&!mapOpen&&walking()){
  try{const asked=canvas.requestPointerLock();if(asked&&asked.catch)asked.catch(()=>{});}catch(_){}
 }
 if(!started||mapOpen||drag.id!==null||(e.pointerType==="mouse"&&e.button!==0))return;
 drag.id=e.pointerId;drag.x=drag.sx=e.clientX;drag.y=drag.sy=e.clientY;drag.dragged=false;
 try{canvas.setPointerCapture(e.pointerId);}catch(_){}
});
canvas.addEventListener("pointermove",e=>{
 if(battleDrag&&e.pointerId===battleDrag.id){
  if(!battleDrag.dragged&&Math.hypot(e.clientX-battleDrag.sx,e.clientY-battleDrag.sy)>10)battleDrag.dragged=true;
  if(battleDrag.dragged){const pt=scene.battle.pickGround(e.clientX,e.clientY);if(pt)battleDrag.to=pt;}
  return;
 }
 if(locked){steer(e.movementX||0,e.movementY||0);return;}
 if(e.pointerId!==drag.id)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
 if(!drag.dragged&&Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>SLOP){drag.dragged=true;el("keys-drag").hidden=true;}
 if(drag.dragged)steer(dx,dy);
});
const letGo=e=>{
 if(battleDrag&&e.pointerId===battleDrag.id){
  const bd=battleDrag;battleDrag=null;
  if(inBattle()&&!paused&&!mapOpen&&bd.from){
   const list=selectedBattleUnits();
   if(list.length){
    let ok=0;
    if(bd.dragged&&bd.to){
     const dx=bd.to.x-bd.from.x,dz=bd.to.z-bd.from.z,len=Math.hypot(dx,dz)||1;
     const facing=Math.atan2(dz,-dx),front=Math.max(12,Math.min(48,len/Math.max(1,list.length)));
     list.forEach((u,i)=>{
      const frac=list.length===1?.5:i/(list.length-1);
      if(run.battleOrder(u.id,{kind:"move",x:bd.from.x+dx*frac,z:bd.from.z+dz*frac,facing,frontage:front}))ok++;
     });
    }else{
     const spread=24;
     list.forEach((u,i)=>{
      const off=(i-(list.length-1)/2)*spread;
      const e0=nearestHush(u),facing=e0?Math.atan2(e0.x-(bd.from.x+off),e0.z-bd.from.z):Math.PI;
      if(run.battleOrder(u.id,{kind:"move",x:bd.from.x+off,z:bd.from.z,facing}))ok++;
     });
    }
    if(ok){sound.play("target");say(bd.dragged?"Formation line set.":"Units moving up.");}
   }
  }
  return;
 }
 if(locked&&e.button===0)input.fire=false;if(e.pointerId!==drag.id)return;drag.id=null;
};
canvas.addEventListener("pointerup",letGo);canvas.addEventListener("pointercancel",letGo);
canvas.addEventListener("wheel",e=>{if(!inBattle()||paused||mapOpen)return;e.preventDefault();scene.battle.zoom(e.deltaY*.18);},{passive:false});
// A tap or click on a star a lane leads to chooses it; the end of a drag doesn't.
canvas.addEventListener("click",e=>{
 if(inBattle())return;
 if(drag.dragged){drag.dragged=false;return;}
 if(!started||paused||mapOpen||!run||run.state.over||run.flight.state.jump)return;
 const r=canvas.getBoundingClientRect(),hit=scene.pick(e.clientX-r.left,e.clientY-r.top,World.neighbours(galaxy,run.flight.state.system));
 if(hit!==null&&run.target(hit)){sound.play("target");say("Next system: "+galaxy.systems[hit].coin.name+".");hud();}
});
el("keys-start").addEventListener("click",start);
el("keys-again").addEventListener("click",again);
el("keys-replay").addEventListener("click",replay);
// A button pressed in play: on a touch screen as the finger lands, so it works while another finger is on a stick or
// holding Thrust (a browser makes no click for a tap while another finger is down); with a mouse or the keyboard, on
// its click, as before. A greyed-out button does nothing either way (a browser still tells it a finger landed), and
// the click a browser makes after a touch isn't a second press. A button in a list that scrolls (tap) acts as the
// finger lifts instead, still on the button, so a finger scrolling the list doesn't press what it started on.
function onPress(button,act,tap=false){
 let touched=-Infinity,down=null;
 const touch=e=>e.pointerType==="touch"||e.pointerType==="pen";
 button.addEventListener("pointerdown",e=>{
  if(!touch(e)||button.disabled)return;touched=performance.now();
  if(tap){down=e.pointerId;return;}
  e.preventDefault();act();
 });
 // The click a browser makes after a touch comes as the finger lifts, so the time is counted from then too.
 const lifted=e=>{if(touch(e))touched=performance.now();};
 button.addEventListener("pointerup",lifted);button.addEventListener("pointercancel",lifted);
 if(tap){
  button.addEventListener("pointercancel",e=>{if(e.pointerId===down)down=null;});
  button.addEventListener("pointerup",e=>{
   if(e.pointerId!==down)return;down=null;
   const r=button.getBoundingClientRect();
   if(!button.disabled&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)act();
  });
 }
 button.addEventListener("click",e=>{if(touch(e)||performance.now()-touched<800)return;act();});
}
onPress(el("keys-battle-slow"),toggleBattleSlow);
onPress(el("keys-battle-drop"),toggleBattleDrop);
onPress(el("keys-battle-leave"),callOff);
for(const b of document.querySelectorAll("[data-order]"))onPress(b,()=>orderBattle(b.dataset.order));
onPress(el("keys-pause"),()=>pause());
el("keys-resume").addEventListener("click",()=>{pause(false);canvas.focus({preventScroll:true});});
el("keys-call-off").addEventListener("click",callOff);
el("keys-call-ship").addEventListener("click",callShip);
onPress(el("keys-choose"),choose);onPress(el("keys-hatch"),hatch);
onPress(el("keys-swap"),swapArms);
onPress(el("keys-jump"),jump);onPress(el("keys-rover"),roverPress);
onPress(el("keys-more"),()=>details(el("keys-details").hidden));
onPress(el("keys-view"),toggleView);
onPress(el("keys-board-close"),()=>{boardClosed=true;el("keys-board").hidden=true;board();canvas.focus({preventScroll:true});});
onPress(el("keys-missions"),()=>{
 // The list starts at the top again, where the first mission takes the focus, if it scrolled before the board closed.
 boardClosed=false;el("keys-board").hidden=false;board();const box=el("keys-offers"),first=box.querySelector("button");box.scrollTop=0;if(first)first.focus({preventScroll:true});
});
onPress(el("keys-map-open"),()=>openMap(true));
el("keys-map-close").addEventListener("click",()=>openMap(false));
el("keys-map-jump").addEventListener("click",jump);
el("keys-galaxy").addEventListener("click",e=>{
 if(!mapOpen)return;const r=e.currentTarget.getBoundingClientRect(),hit=galaxyMap.pick(run,e.clientX-r.left,e.clientY-r.top);
 if(hit!==null&&run.target(hit)){sound.play("target");say("Next system: "+galaxy.systems[hit].coin.name+".");hud();galaxyMap.draw(run);mapJump();}
});
for(const b of document.querySelectorAll(".keys-sound"))b.addEventListener("click",()=>soundSwitch(!sound.on));
details(kept("details","closed")==="open");setView(view);if(scene){scene.setFootView(footView);scene.setDriveView(driveView);}soundSwitch(kept("sound","on")!=="off");
el("keys-best").textContent=bestLine();el("keys-best").hidden=!best;
document.addEventListener("visibilitychange",()=>{sound.hide(document.hidden);if(document.hidden)pause(true);});
window.addEventListener("blur",()=>pause(true));
if(window.ResizeObserver)new ResizeObserver(()=>{if(scene)size();}).observe(stage);
// The top row and the controls bound the mission line's places, so either changing size measures them again: the next
// system's line moving as the screen turns or taking more lines, or More opened. The dock itself keeps its size
// whatever is in it, so each control is watched, and the next system's line wherever it is: on a phone held upright
// it starts in the top row.
if(window.ResizeObserver){const again=new ResizeObserver(()=>{clear=null;});again.observe(document.querySelector(".keys-top"));
 for(const node of new Set([...document.querySelectorAll(CONTROLS),el("keys-target")]))again.observe(node);}

// Panels the pilot can put away, each with its close box, and tabs to bring them back (static/keys/tuck.js).
const tuck=createTuck();
// A controller (static/keys/pad.js): a PS4 controller, or any the browser reads with the standard layout, over USB or
// Bluetooth, with nothing installed. It's looked at every frame while one is connected. Flying or on foot, its sticks,
// triggers and buttons join the keys and the touch buttons. With a card open (the first card, the pause card, the end,
// the hangar, home, the logbook or the map), the D-pad or the left stick moves between the card's buttons, × presses one
// and ○ goes back. A button counts once, as it's pressed; the D-pad and the stick step again while held, every so often.
let padNow=null,padBefore=null,padFrame=0,padPick=0,padStep=null,padSaid=false;
// The controls as kept, shown on the pause card's switches.
controlSwitch("invert",controls.invert);controlSwitch("swap",controls.swap);
el("keys-invert").addEventListener("click",()=>controlSwitch("invert",!controls.invert));
el("keys-swap-sticks").addEventListener("click",()=>controlSwitch("swap",!controls.swap));
const PAD_REPEAT=320;
const CARDS=["keys-conversation","keys-hangar","keys-home","keys-logbook","keys-map","keys-paused","keys-over","keys-intro"];
const openCard=()=>{for(const id of CARDS){const c=el(id);if(c&&!c.hidden&&c.offsetParent!==null)return c;}return null;};
// A card's buttons and links.
const stopsIn=card=>[...card.querySelectorAll("button:not([disabled]),a[href],summary,[tabindex='0'],select,input:not([type=hidden]):not([readonly])")].filter(n=>n.offsetParent!==null&&!n.disabled&&!n.closest("[hidden]"));
function padMove(card,dir){
 const stops=stopsIn(card);if(!stops.length)return;const i=stops.indexOf(document.activeElement);
 const back=dir==="up"||dir==="left",next=i<0?(back?stops.length-1:0):(i+(back?-1:1)+stops.length)%stops.length;
 stops[next].focus({preventScroll:false});
}
// ○ on a card: whatever closing it means there. The hangar and the logbook close as Esc closes them; home keeps the home;
// the map closes; the pause card carries on.
function padBack(card){
 if(card.id==="keys-conversation"){conversation?.close();return;}
 if(card.id==="keys-hangar"||card.id==="keys-logbook"){const at=card.contains(document.activeElement)?document.activeElement:card;
  at.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));return;}
 if(card.id==="keys-home"){el("keys-home-skip").click();return;}
 if(card.id==="keys-map"){openMap(false);return;}
 if(card.id==="keys-paused")pause(false);
}
// The mission the D-pad has picked on the board, shown as picked; □ takes it.
function padPicked(){
 const offers=[...document.querySelectorAll("#keys-offers .keys-offer")];
 padPick=offers.length?Math.max(0,Math.min(offers.length-1,padPick)):0;
 offers.forEach((b,i)=>b.classList.toggle("is-picked",!!padNow&&i===padPick));
}
function padLoop(now){
 padFrame=0;
 const list=typeof navigator.getGamepads==="function"?navigator.getGamepads():[],gp=Pad.pick(list);
 if(!gp){if(padNow){padNow=null;padBefore=null;padPicked();}return;}
 const s=Pad.read(gp),hits=Pad.pressed(padBefore,s);padBefore=s;
 if(!padSaid){padSaid=true;say("Controller connected. "+Pad.HELP.card);padHelp();el("keys-swap-sticks").hidden=false;}
 // The D-pad and the stick step again while they're held, every so often.
 const dirs=["up","down","left","right"],held=dirs.find(d=>s.held[d])||(Math.abs(s.left.x)>=Pad.STEP||Math.abs(s.left.y)>=Pad.STEP?"stick":null);
 if(!held)padStep=null;else if(hits.some(h=>dirs.includes(h)))padStep=now;
 else if(padStep!==null&&now-padStep>=PAD_REPEAT){padStep=now;const d=s.held.up?"up":s.held.down?"down":s.held.left?"left":s.held.right?"right":
  Math.abs(s.left.x)>Math.abs(s.left.y)?(s.left.x>0?"right":"left"):(s.left.y>0?"up":"down");hits.push(d);}
 const card=openCard(),flying=started&&run&&!run.state.over&&!paused&&!mapOpen&&!card;
 if(card){
  padNow=null;
  for(const h of hits){
   if(dirs.includes(h))padMove(card,h);
   else if(h==="cross"){const a=document.activeElement;if(a&&card.contains(a)&&a!==card){
    if(a.tagName==="SELECT"){const options=[...a.options].filter(o=>!o.disabled);if(options.length){
     a.value=options[(options.indexOf(a.selectedOptions[0])+1)%options.length].value;a.dispatchEvent(new Event("change",{bubbles:true}));}}
    else a.click();
   }else padMove(card,"down");}
   else if(h==="circle")padBack(card);
   else if(h==="options"&&card.id==="keys-paused")pause(false);
  }
 }else if(flying){
  padNow=s;
  if(Math.hypot(s.left.x,s.left.y)>0||Math.hypot(s.right.x,s.right.y)>0)el("keys-drag").hidden=true;
  for(const h of hits){
   if(h==="cross"){const c=nearbyCrew();if(c){conversation?.open(c.id);break;}}
   if(h==="options"){pause(true);break;}
   if(h==="touch"||h==="share"){openMap(true);break;}
   if(h==="l1")toggleView();
   // △ chooses the next system, or on foot swaps sidearms.
   if(h==="triangle"){if(afoot())swapArms();else choose();}
   if(h==="circle")jump();
   // Only the D-pad itself picks a mission: the left stick is steering, so its pushes up and down are climbs and dives.
   if((h==="up"||h==="down")&&s.held[h]){const n=run.state.offers.length;if(n){padPick=(padPick+(h==="down"?1:-1)+n)%n;}}
   // On foot, □ calls the rover out, gets out of it and back in.
   if(h==="square"&&afoot()){roverPress();continue;}
   // Docked, □ climbs out of the ship, and back in at its hatch.
   if(h==="square"&&run.state.docked){hatch();continue;}
   if(h==="square"){const kind=run.state.offers[padPick]||run.state.offers[0];if(kind)take(kind);}
  }
 }else padNow=null;
 padPicked();
 padFrame=requestAnimationFrame(padLoop);
}
function padWake(){if(!padFrame&&typeof navigator.getGamepads==="function")padFrame=requestAnimationFrame(padLoop);}
addEventListener("gamepadconnected",padWake);padWake();

// Full screen: a button on the first card and the pause card, and the F key, where the browser can do it. A phone's
// browser that can't (an iPhone's Safari) shows no button. Esc, or the button again, leaves it. A browser goes full
// screen only from a click, a tap or a key, so a controller's × on the button is answered with how to.
const fullOK=!!(document.fullscreenEnabled&&document.documentElement.requestFullscreen);
const fullButtons=[...document.querySelectorAll("[data-full-screen]")];
function fullLabel(){const on=!!document.fullscreenElement;for(const b of fullButtons){b.textContent=on?"Leave full screen":"Full screen";b.setAttribute("aria-pressed",String(on));}}
function full(){
 if(!fullOK)return;
 if(document.fullscreenElement){document.exitFullscreen?.().catch?.(()=>{});return;}
 let asked;try{asked=document.documentElement.requestFullscreen({navigationUI:"hide"});}catch(_){asked=null;}
 if(asked&&asked.catch)asked.catch(()=>say("Full screen needs a click, a tap or the F key."));
 else if(!asked&&!document.fullscreenElement)say("Full screen needs a click, a tap or the F key.");
}
for(const b of fullButtons){b.hidden=!fullOK;b.addEventListener("click",full);}
document.addEventListener("fullscreenchange",()=>{fullLabel();if(scene)size();});fullLabel();

// For the page's tests: what is happening, read without touching it.
window.SebKeysView={conversation:()=>conversation?.view()||null,home:()=>homes?homes.view():null,suit:()=>suitPicker?suitPicker.view():null,carrier:()=>carrierSheet?carrierSheet.view():null,story:()=>story?story.view():null,hangar:()=>hangar?hangar.view():null,input,pause,start,choose,jump,again,replay,take,where:i=>scene&&galaxy?scene.project(i):null,onScreen:p=>scene?scene.screen(p):null,
 mapShown:()=>galaxyMap.shown,
 mapWhere:i=>{const p=galaxyMap.where(i),r=el("keys-galaxy").getBoundingClientRect();return p?{x:r.left+p.x,y:r.top+p.y}:null;},
 get flight(){return run?run.flight:null;},get run(){return run;},
 state(){
  if(!run)return {started,best,scene:scene?scene.info():null,sound:sound.info()};
  const r=run.state,g=r.flight,sys=galaxy.systems[g.system],f=r.fight;
  return {started,paused,still,code:galaxy.code,at:galaxy.at,view,mapOpen,radar:{...radarSeen},
   sights:{shown:!el("keys-sights").hidden,aim:!el("keys-aim").hidden,locked:sights.locked,seam:sights.seam,target:sights.target,cache:sights.cache},
   docked:r.docked,carrier:!!r.dock,hush:r.hush,frost:+r.frost.toFixed(2),contested:[...(r.contested||[])],heldWorlds:[...(r.heldWorlds||[])],lostWorlds:[...(r.lostWorlds||[])],deck:r.deck?{x:+r.deck.x.toFixed(2),z:+r.deck.z.toFixed(2),yaw:+r.deck.yaw.toFixed(3),away:r.deck.away,facing:run.facing()?.id||null}:null,score:r.score,turned:r.turned,combo:r.combo,shields:r.shields,over:r.over,decided:{...r.decided},lasers:r.lasers.length,bulls:r.bulls.length,
   fight:f?{kind:f.kind,id:f.id,level:f.level,waves:f.waves,wave:f.wave,bears:f.bears.length,waiting:f.waiting,shield:f.shield,flavour:f.flavour,
    gate:f.gate,gates:f.gates?f.gates.length:undefined,got:f.got,total:f.total,seams:f.seams?f.seams.length:undefined,cracked:f.cracked,lost:f.lost,
     ...(f.shoal?{hush:{prisms:f.shoal.units.filter(u=>u.kind==="prism").length,shards:f.shoal.units.filter(u=>u.kind==="shard").length,lances:f.shoal.lances.length,frost:+r.frost.toFixed(2),tuned:f.shoal.tuned,quiet:!!f.quiet}}:{}),
     ...(f.battle?{battle:{time:+f.battle.state.time.toFixed(1),points:f.battle.state.points,winner:f.battle.state.winner,units:f.battle.state.units.length,starherd:f.battle.state.units.filter(u=>u.side==="starherd"&&u.state!=="gone").reduce((n,u)=>n+u.men,0),hush:f.battle.state.units.filter(u=>u.side==="hush"&&u.state!=="gone").reduce((n,u)=>n+u.men,0)}}:{}),
    ...(f.convoy?{ships:f.ships.length,through:f.through,raid:f.raid,raids:f.raids,hulls:f.ships.map(s=>s.lost?0:s.hull)}:{}),
    ...(f.anomalies?{scanned:f.scanned,scans:f.anomalies.map(a=>+(a.scan/Missions.MISSIONS.recon.scan).toFixed(2))}:{}),
    ...(f.targets?{generators:f.generators,down:f.down,turrets:f.turrets,silenced:f.silenced,bolts:f.bolts.length,escape:!!f.escape,
     bay:f.targets.find(t=>t.kind==="bay").down?"shut":"open",core:(t=>({left:t.left,hits:t.hits,down:t.down}))(f.targets.find(t=>t.kind==="core"))}:{}),
    ...(f.kind==="land"?{phase:f.phase,found:f.found,rover:f.rover?{phase:f.rover.phase,driving:f.rover.driving,x:f.rover.x,z:f.rover.z,speed:f.rover.speed}:null,walker:f.walker?{x:f.walker.x,y:f.walker.y,z:f.walker.z,yaw:f.walker.yaw,pitch:f.walker.pitch,
     ground:f.walker.ground,fuel:f.walker.fuel,cutting:!!f.walker.cut}:null,weather:f.weather.level,rings:f.strikes.filter(s=>!s.struck).length,
     buried:{seen:f.buried.seen,open:f.buried.open},pack:{come:f.pack.come,bears:f.pack.bears.map(b=>({id:b.id,x:+b.x.toFixed(2),z:+b.z.toFixed(2),dazed:b.dazed>0})),
      bulls:f.pack.bulls.length},cells:f.cells.map(c=>({id:c.id,kind:c.kind,taken:c.taken})),
      perks:{wide:f.perks.wide>r.time,long:f.perks.long>r.time,pulse:f.perks.pulse,guard:f.perks.guard,fuel:f.walker?+(f.walker.fuelMost||Ground.WALK.fuel).toFixed(2):null},
      crate:f.crate?{frame:f.crate.frame,taken:f.crate.taken}:null,arms:{using:f.arms.using,frame:(f.arms.using==="found"&&f.arms.found?f.arms.found:f.arms.carried).frame,found:f.arms.found?f.arms.found.frame:null},
      shots:f.gun.bolts.length}:{})}:null,
   kit:{found:[...r.kit.found],carried:r.kit.carried.frame},
   stick:{shown:!stickPad.hidden,x:+stick.x.toFixed(3),y:+stick.y.toFixed(3),held:stick.id!==null},
   look:{shown:!lookPad.hidden,x:+lookStick.x.toFixed(3),y:+lookStick.y.toFixed(3),held:lookStick.id!==null},mouse:{lends,locked},
   tucked:tuck?tuck.away():[],
   offers:[...r.offers],missions:r.missions,hold:{...r.salvage},
   pops:pops.filter(n=>!n.hidden).map(n=>n.textContent),marks:marks.filter(n=>!n.hidden).length,
   galaxy:{systems:galaxy.systems.length,lanes:galaxy.lanes.length,sectors:galaxy.sectors.map(s=>s.name)},lanes:galaxy.lanes,
   system:{index:g.system,id:sys.id,name:sys.coin.name,storm:sys.storm&&sys.storm.name,uncharted:sys.uncharted,port:sys.port,flavour:sys.flavour,core:sys.core},
   target:g.target,jumping:!!g.jump,visited:g.visited.length,neighbours:World.neighbours(galaxy,g.system),
   ship:{x:g.ship.x,y:g.ship.y,z:g.ship.z,speed:g.ship.speed,yaw:g.ship.yaw,pitch:g.ship.pitch},
   storms:galaxy.systems.reduce((n,s)=>{const k=s.port?"port":s.uncharted?"uncharted":s.storm.name;n[k]=(n[k]||0)+1;return n;},{}),
   best,bestBefore,scene:scene.info(),sound:sound.info(),labels:[...labels.values()].filter(n=>!n.hidden).map(n=>n.textContent)};
 }};
