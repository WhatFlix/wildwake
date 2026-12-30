// Wildwake (docs/WILDWAKE.md): missions. What a system offers, where a storm run's gates, eye
// and rocks lie, a salvage's wreck (where it hangs, its seams and the pods sealed behind them), a raid's mothership
// (where it holds station, its generators, turrets, bay and core) and a landing's beacon (static/keys/ground.js has the
// valley it leads down to). Pure and seeded like the rest: the same run, system and try always lay them out the same
// way, and nothing here reads or sends anything.
//
// Size, not direction. Which missions a system offers, how long and hard they are and what they pay come from the
// mission and the system's storm level alone:
// - calm worlds offer a salvage, a recon of their anomalies and a landing;
// - breezy ones offer a defence, a salvage, a recon and a landing;
// - stormy ones offer a defence, a raid, a convoy to escort and a landing;
// - severe ones offer a defence, a storm run, a raid and a convoy to escort, as they're too stormy to land on;
// - tempest ones offer a defence, a storm run and a raid;
// - a system whose storm grew when the weather changed offers a bonus defence;
// - home offers the Long Haul, its freighter, till its last seam is open, whatever its weather, a quiet port too.
// - the system the Hush have quietened offers their shoal till it's done, whatever its weather.
// Otherwise quiet ports and uncharted systems offer none: a move that couldn't be read is never treated as calm.
(function(root){
"use strict";
const World=typeof module!=="undefined"?require("./world.js"):root.SebKeysWorld;
const TAU=Math.PI*2;
const MISSIONS={
 defend:{name:"Defend the world"},
 // One wave, as big and fast as the last wave of a defence at the same storm level, for twice its bonus.
 bonus:{name:"Bonus defence",reward:500,lead:2},
 // Gates to fly through in order, then the eye, against the clock, past rocks and bears that hunt the ship.
 storm:{name:"Storm run",gates:{3:5,4:6},seconds:{3:45,4:40},spacing:110,gate:11,eye:14,reward:300,perSecond:20,
  rocks:{3:16,4:24},bears:{3:2,4:3},start:40},
 // A wreck to crack open: shoot its glowing seams, each a few hits, and each spills its pods, every one a part or a pot
 // of paint for the hangar. Bears scavenge the loose pods. Pods caught close together chain, one pod is rare and worth
 // more, and the reward is shared out by the pods caught.
 salvage:{name:"Salvage",seams:{0:3,1:4},hits:{0:4,1:5},pods:{0:6,1:8},bears:{0:2,1:3},pod:3,perPod:40,rare:3,reward:200,perLevel:100,
  chain:{window:2,most:3}},
 // A bear mothership to bring down: generators that feed its core's shield, turrets that fire slow bolts at the ship,
 // a bay that launches bears till it's shot shut for a while, and the core set into its spine, open once every
 // generator is down. Then the ship has seconds to get clear before it blows. Its targets pay as they go down, and the
 // core the reward, for each storm level, with parts for the hangar from what's left of it.
 raid:{name:"Raid the mothership",generators:{2:3,3:4,4:5},turrets:{2:2,3:3,4:4},
  hits:{generator:6,turret:4,bay:5,core:{2:8,3:10,4:12}},points:{generator:100,turret:60,bay:30},reward:300,parts:2,
  bay:{every:{2:11,3:9,4:7},bears:2,most:6,shut:20,lead:3},bolt:{every:{2:2.6,3:2.2,4:1.8},first:2,speed:44,life:4,range:120,r:.9,aim:.6},
  escape:{seconds:6,clear:95}},
 // A landing: fly through the beacon above the world's day side and the Taurus takes itself down to a valley. Walk it,
 // cut open its caches, each a part or a pot of paint for the hangar and worth points, and walk back to the ship, which
 // takes off back to the beacon. Finding every cache pays the reward, for each storm level. The seconds the ship takes
 // to go down, for the pilot to climb out, to climb back in and for the ship to go back up.
 // The Long Haul (Wildwake's home sector): home's own freighter, a salvage that stays cracked. Laid out from the home's
 // coin id alone, it's the same freighter every run. It has more seams than a run's wreck, each taking more hits, with one
 // pod behind each, and the seams cracked stay open from run to run (static/keys/home.js keeps them). The last frees the
 // heat shield. Its reward is a salvage's, shared out by the pods caught.
 haul:{name:"The Long Haul",seams:6,hits:6,pods:1,bears:2,reward:300,perLevel:100},
 // The Whale (docs/WILDWAKE.md, "The story"): one of URSA's harvesting ships, visiting one world a run, picked from
 // the run's seed. Its harvesters each hold escape pods of people: shoot one open, catch its pods before the bear drones
 // take them, and before the Whale moves on, taking everyone left. It's never destroyed. The reward is shared out by the
 // people brought out, for each storm level, as a salvage's is.
 whale:{name:"The Whale",harvesters:5,hits:6,pods:2,bears:{1:3,2:4,3:5,4:6},seconds:75,reward:400,perLevel:150},
 // The quiet (docs/PLAN.md, "The aliens: the Hush"): a shoal of the Hush's glass shards, at one system a run, an uncharted
 // one when there is one (hushWorld). Their glass rings when the Taurus's light strikes it, each shard at one of three notes.
 // First contact: ring a shard of every note and the frequency is learned (the story keeps it). From then on a shard
 // struck again while it rings shatters, and sets those near it ringing; the shoal broken pays the reward.
 // A shard that touches the ship grows crystal over it, which slows it for a few seconds; one that darts takes a shield.
 shoal:{name:"The quiet",shards:{first:9,fight:14},notes:3,ring:3.2,stun:.2,chain:16,points:150,heard:100,
  reward:{first:300,fight:600},speed:17,r:1.5,out:[70,95],frost:{seconds:4,slow:.45},
  round:{calm:5,gather:.9,dart:.8,fast:3.2},split:{every:9,apart:36},orbit:26,
 // Prisms: bigger glass, some of the shoal's pieces. Once the note is known a prism broken splits into two shards, which
 // drift back into one after a while unless they're shattered, so a shoal to break counts each prism as two of its shards.
 // One prism at a time fires a light lance: its line shows while it charges, and never moves.
 prisms:3,prism:{r:2,speed:14,orbit:36,apart:14},recombine:{after:8,snap:4},
 lance:{first:3,every:4,charge:1.5,fire:.35,range:120,bend:14,hit:2.5,reach:140}},
 // The battle for the valley (docs/BATTLES.md, "A world won or lost"): once the Hush's shoal over the quietened system is
 // dealt with, they're found to have landed, and the world offers a battle on its surface (static/keys/battle.js). Won,
 // the world is held, for the reward; lost, the Hush hold it, and it offers the battle again, this run and after.
 battle:{name:"Battle for the valley",reward:800},
 land:{name:"Land and explore",caches:{0:3,1:4,2:5,3:6,4:7},perCache:50,reward:150,perLevel:100,down:5,out:1.5,climb:1.5,up:4.5},
 // Beyond the core (the story's ending, docs/WILDWAKE.md "The story"): offered at the core once the Starherd has
 // argued over what to do with URSA. A line of lights leads out beyond the core to URSA's heart, with its drones after
 // the ship. There the run waits for the pilot's choice. The same course every run, from the core alone.
 heart:{name:"Beyond the core",gates:4,spacing:130,gate:13,heart:34,depth:200,reward:800,bears:3},
 // Escort the convoy: a few of the Starherd's freighters cross the system in a column, from just off the world out to
 // their jump ring, at their own slow pace whatever the ship does. Bears come at them in raids from ahead, each raid a few
 // seconds after the last; a bear that reaches a freighter dents its hull, and a freighter with none left is lost. The
 // mission is done when the last freighter still flying goes through the ring, and fails if every one is lost. The
 // reward, for each storm level, is shared out by the freighters that get through, as a salvage's is by its pods.
 // Scan the anomalies: a few strange lights hang round a quiet world. Hold the ship within reach of each for a moment and
 // its scan fills, paying as each one is done; leaving keeps what was scanned. Scan them all before the clock runs out
 // for the reward, for each storm level, and a little for every second to spare. A bear or two circles the world.
 escort:{name:"Escort the convoy",ships:{2:3,3:4},hull:3,raids:{2:3,3:4},raiders:{2:3,3:4},every:{2:9,3:8},lead:4,ahead:60,spread:24,
  speed:7,length:220,spacing:9,side:3,start:30,r:2.6,ring:12,clear:30,reward:300,perLevel:150},
 recon:{name:"Scan the anomalies",anomalies:{0:3,1:4},scan:2,reach:12,seconds:{0:75,1:70},bears:{0:1,1:2},out:[40,100],apart:45,clear:20,
  r:2.2,perScan:60,reward:150,perLevel:100,perSecond:5},
};
const ORDER=["bonus","defend","storm","raid","escort","salvage","recon","land"];
// The wreck: a freighter whose hull is built round a row of spheres along its length, which is what it blocks, hanging
// this far out from the world's surface; and how big a seam is to a shot.
const WRECK={hull:5,spacing:4,radius:3.6,out:34,lift:7,seam:1.8,flank:.92,clear:20};
// The mothership: a far bigger row of spheres, close together so its hull is smooth to a shot, holding station further
// out and tried further out still where it must be to keep clear of every star; the two that make its bridge tower,
// above its stern; and how big each of its targets is to a shot. Its sections, where its targets go, are every
// other sphere. Its core sits a little sunk into its spine, so only a shot from above reaches it.
const MOTHER={hull:17,spacing:5,radius:9,out:72,lift:12,clear:72,rings:3,tower:{at:-30,up:12,half:2.5,r:4.5},
 generator:2.4,turret:2.2,bay:4,core:3.2,sunk:1.6,flank:1};

const unit=v=>{const d=Math.hypot(v.x,v.y,v.z)||1;return {x:v.x/d,y:v.y/d,z:v.z/d};};
const cross=(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
const along=(p,d,k)=>({x:p.x+d.x*k,y:p.y+d.y*k,z:p.z+d.z*k});

// The missions a system offers now, in the order they're listed: a bonus first, then a defence, a storm run, a raid, an
// escort, salvage, a recon, a landing.
// The Whale's world offers the Whale first of all, till it's done (whale: that world's exact coin id).
// Home's freighter comes first, at home only, given by the home's exact coin id (haul), till it's done. A home whose
// move can't be read has no weather to lay it out in, so it waits till its weather is known again.
// A ship whose launch fitting allows storm landings (static/keys/parts.js: the heat shield) is offered a landing on
// severe and tempest worlds too.
// heart: whether the story has reached the argument with no choice made yet, so the core offers the flight to URSA.
function offers(sys,{decided={},done={},bonus={},haul=null,stormLanding=false,whale=null,heart=false,hush=null,worlds={},contested=null}={}){
 if(!sys)return [];
 const out=heart===true&&sys.core&&!done["heart:"+sys.id]?["heart"]:[];
 if(typeof whale==="string"&&sys.id===whale&&sys.storm&&!sys.port&&!sys.uncharted&&!done["whale:"+sys.id])out.push("whale");
 if(typeof haul==="string"&&sys.id===haul&&sys.storm&&!sys.uncharted&&!done["haul:"+sys.id])out.push("haul");
 // The quietened system offers the shoal, whatever its weather has done since, till it's done (hush: its exact id).
 if(typeof hush==="string"&&sys.id===hush&&!sys.port&&!done["shoal:"+sys.id])out.push("shoal");
 // The battle for its valley: where the Hush have landed (the quietened system, its shoal done), and on any world they
 // hold from a battle lost before (worlds: each world's id, "held" or "lost"). Never on a world already held.
 const fought=worlds&&Object.prototype.hasOwnProperty.call(worlds,sys.id)?worlds[sys.id]:null;
 // And on the world they've come down on of their own accord this run (contested: its exact id; the campaign,
 // docs/WILDWAKE.md).
 if(!sys.port&&!done["battle:"+sys.id]&&fought!=="held"&&(fought==="lost"||typeof contested==="string"&&sys.id===contested||
  typeof hush==="string"&&sys.id===hush&&done["shoal:"+sys.id]===true))out.push("battle");
 if(sys.port||sys.uncharted||!sys.storm)return out;
 const level=sys.storm.level;
 for(const kind of ORDER){
  if(kind==="bonus"&&bonus[sys.id]&&level>=1&&!done["bonus:"+sys.id])out.push(kind);
  if(kind==="defend"&&level>=1&&!decided[sys.id])out.push(kind);
  if(kind==="storm"&&level>=3&&!done["storm:"+sys.id])out.push(kind);
  if(kind==="raid"&&level>=2&&!done["raid:"+sys.id])out.push(kind);
  if(kind==="escort"&&level>=2&&level<=3&&!done["escort:"+sys.id])out.push(kind);
  if(kind==="salvage"&&level<=1&&!done["salvage:"+sys.id])out.push(kind);
  if(kind==="recon"&&level<=1&&!done["recon:"+sys.id])out.push(kind);
  if(kind==="land"&&(level<=2||stormLanding===true)&&!done["land:"+sys.id])out.push(kind);
 }
 return out;
}
// What a mission asks, in numbers, for the board and the docs.
function brief(kind,level){
 const m=MISSIONS[kind];
 if(kind==="heart")return {gates:m.gates};
 if(kind==="storm")return {gates:m.gates[level],seconds:m.seconds[level]};
 if(kind==="salvage")return {seams:m.seams[level],pods:m.pods[level],bears:m.bears[level]};
 if(kind==="haul")return {seams:m.seams,pods:m.seams*m.pods,bears:m.bears};
 if(kind==="whale")return {harvesters:m.harvesters,people:m.harvesters*m.pods,seconds:m.seconds};
 if(kind==="raid")return {generators:m.generators[level],turrets:m.turrets[level],core:m.hits.core[level]};
 if(kind==="land")return {caches:m.caches[level]};
 if(kind==="escort")return {ships:m.ships[level],raids:m.raids[level],bears:m.raids[level]*m.raiders[level]};
 if(kind==="recon")return {anomalies:m.anomalies[level],seconds:m.seconds[level]};
 if(kind==="shoal")return {notes:m.notes};
 return {};
}

// A storm run's course: it starts a little way out from the world, away from the star, and winds out through its gates
// to the eye. Rocks lie near the line of the course, never in a gate or the eye.
function course(sys,seed){
 const M=MISSIONS.storm,R=World.random(seed),w=World.worldAt(sys),level=sys.storm.level,n=M.gates[level];
 let dir=unit({x:w.x-sys.x,y:0,z:w.z-sys.z});
 const points=[along(w,dir,w.r+M.start)],gates=[];
 for(let i=0;i<=n;i++){
  // Each leg bends a little, left or right and up or down.
  const yaw=(R()-.5)*1.2,pitch=(R()-.5)*.5,c=Math.cos(yaw),s=Math.sin(yaw);
  dir=unit({x:dir.x*c-dir.z*s,y:Math.max(-.45,Math.min(.45,dir.y+pitch)),z:dir.x*s+dir.z*c});
  const p=along(points[points.length-1],dir,M.spacing);points.push(p);
  if(i<n)gates.push({...p,nx:dir.x,ny:dir.y,nz:dir.z,r:M.gate});
 }
 const end=points[points.length-1],eye={x:end.x,y:end.y,z:end.z,r:M.eye};
 const clear=[...gates,eye],rocks=[];
 for(let k=0,tries=0;k<M.rocks[level]&&tries<M.rocks[level]*12;tries++){
  const leg=Math.floor(R()*(points.length-1)),a=points[leg],b=points[leg+1],t=R();
  const mid={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t},d=unit({x:b.x-a.x,y:b.y-a.y,z:b.z-a.z});
  const side=unit(cross(d,{x:0,y:1,z:0})),up=unit(cross(side,d)),angle=R()*TAU,off=8+R()*20,radius=2.5+R()*2.5;
  const rock={x:mid.x+(side.x*Math.cos(angle)+up.x*Math.sin(angle))*off,y:mid.y+(side.y*Math.cos(angle)+up.y*Math.sin(angle))*off,
   z:mid.z+(side.z*Math.cos(angle)+up.z*Math.sin(angle))*off,r:radius,spin:R()*TAU};
  if(clear.some(g=>Math.hypot(g.x-rock.x,g.y-rock.y,g.z-rock.z)<g.r+radius+4))continue;
  rocks.push(rock);k++;
 }
 return {gates,eye,rocks,start:points[0]};
}

// A salvage's wreck, a derelict freighter. It hangs out from the world, on the side away from the star and clear of
// every other system's star too (it's tried further round the world until it is), its length lying across the way out, its stern (where its bridge is) at the start of its length. Its seams are cargo hatches on
// its flanks, one to a section and never on the stern, taking turns from one side to the other so no one side shows
// them all, and never so near the top or the bottom that the ship would have to climb or dive past its limit to face
// one. Each seals in its share of the pods; one pod, behind a seam of its own, is rare. Each seam is where it is on the
// hull: how far along it (at, from the middle) and how far round (angle, from the top), for drawing it there.
// Where a big ship hangs: out from the world on the side away from the star, tried further round the world until it's
// clear of every star (and, for one with rings to try, round again further out), its length lying across the way out;
// its row of spheres; and a place on its hull, a section and how far round from the top, with the way out from there.
function hang(sys,R,others,W){
 const w=World.worldAt(sys),away=unit({x:w.x-sys.x,y:0,z:w.z-sys.z}),stars=[sys,...others.filter(o=>o!==sys)];let out,centre;
 for(let k=0;k<16*(W.rings||1);k++){
  const far=w.r+W.out*(1+Math.floor(k/16)/2),turn=(R()-.5)*Math.min(TAU,1.2+k%16*.5),c=Math.cos(turn),s=Math.sin(turn);
  out={x:away.x*c-away.z*s,y:0,z:away.x*s+away.z*c};centre={x:w.x+out.x*far,y:w.y+(R()-.5)*2*W.lift,z:w.z+out.z*far};
  if(stars.every(o=>Math.hypot(centre.x-o.x,centre.y-o.y,centre.z-o.z)>World.starRadius(o)+W.clear))break;
 }
 const lie=Math.atan2(out.z,out.x)+Math.PI/2+(R()-.5)*.8,tip=(R()-.5)*.4;
 const ax={x:Math.cos(lie)*Math.cos(tip),y:Math.sin(tip),z:Math.sin(lie)*Math.cos(tip)};
 const side=unit(cross(ax,{x:0,y:1,z:0})),up=unit(cross(side,ax)),at=i=>(i-(W.hull-1)/2)*W.spacing;
 const hull=Array.from({length:W.hull},(_,i)=>({...along(centre,ax,at(i)),r:W.radius}));
 const spot=(i,angle,depth=0)=>{const ca=Math.cos(angle),sa=Math.sin(angle),n={x:up.x*ca+side.x*sa,y:up.y*ca+side.y*sa,z:up.z*ca+side.z*sa};
  const p=along(hull[i],n,W.radius-depth);return {x:p.x,y:p.y,z:p.z,nx:n.x,ny:n.y,nz:n.z,at:at(i),angle};};
 return {centre,ax,up,side,hull,spot,length:(W.hull-1)*W.spacing+W.radius*2,radius:W.radius};
}
const shuffle=(list,R)=>{for(let i=list.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[list[i],list[j]]=[list[j],list[i]];}return list;};
function wreck(sys,seed,others=[]){
 const M=MISSIONS.salvage,W=WRECK,R=World.random(seed),level=sys.storm.level;
 const {centre,ax,up,side,hull,spot,length,radius}=hang(sys,R,others,W);
 const n=M.seams[level],each=M.pods[level]/n,order=shuffle(Array.from({length:W.hull-1},(_,i)=>i+1),R);
 const first=R()<.5?0:1,rare=Math.floor(R()*n),seams=[];let id=0;
 for(let i=0;i<n;i++){
  const angle=((i+first)%2?1.5:.5)*Math.PI+(R()*2-1)*W.flank,pods=[];
  for(let k=0;k<each;k++)pods.push({id:id++,kind:R()<.5?"part":"paint",rare:i===rare&&k===0});
  seams.push({id:i,...spot(order[i],angle),r:W.seam,hits:M.hits[level],pods});
 }
 return {...centre,ax,up,side,hull,seams,pods:M.pods[level],length,radius};
}
// The Long Haul: a freighter like a salvage's wreck, hanging where a wreck would at home, its six seams on the four
// sections between its stern and its bow, so two sections have a seam on each flank. Its seams and pods come from the
// home's coin id alone, on a source of their own, so they're the same however far round the world it has to hang to be
// clear of every star; it's tried round the world on another, from the same id.
function longHaul(sys,others=[]){
 const M=MISSIONS.haul,W=WRECK,key=World.hash("long-haul:"+sys.id)>>>0,R=World.random(key),place=World.random((key^0x68e31da4)>>>0);
 const {centre,ax,up,side,hull,spot,length,radius}=hang(sys,place,others,W);
 const sections=shuffle(Array.from({length:W.hull-1},(_,i)=>i+1),R),first=R()<.5?0:1,rare=Math.floor(R()*M.seams),seams=[];
 for(let i=0;i<M.seams;i++){
  const k=i%sections.length,flank=(k+first+Math.floor(i/sections.length))%2,angle=(flank?1.5:.5)*Math.PI+(R()*2-1)*W.flank;
  seams.push({id:i,...spot(sections[k],angle),r:W.seam,hits:M.hits,pods:[{id:i,kind:R()<.5?"part":"paint",rare:i===rare}]});
 }
 return {...centre,ax,up,side,hull,seams,pods:M.seams*M.pods,length,radius};
}
// The pilot's carrier (docs/WILDWAKE.md, "Your carrier"): the Starherd's moving refuge, made the pilot's own. It
// hangs further out from the home world than the Long Haul, laid out from the home's coin id alone on a source of its
// own, so it's the same carrier every run, clear of every star. Its bay opens from the middle of its starboard flank, a
// ring to fly through. It's built to a mothership's lines, as the Starherd's carriers are taken from URSA's, so the scene
// draws it with a mothership's hull in the Starherd's colours.
const CARRIER={hull:MOTHER.hull,spacing:MOTHER.spacing,radius:MOTHER.radius,out:120,lift:6,clear:MOTHER.clear,rings:3,bay:10};
function carrier(sys,others=[]){
 const W=CARRIER,R=World.random(World.hash("carrier:"+sys.id)>>>0);
 const {centre,ax,up,side,hull,spot,length,radius}=hang(sys,R,others,W),mid=(W.hull-1)/2,b=spot(mid,Math.PI/2);
 return {...centre,ax,up,side,hull,length,radius,bay:{x:b.x,y:b.y,z:b.z,nx:b.nx,ny:b.ny,nz:b.nz,r:W.bay}};
}
// The Whale: a wreck's hull grown three times over, hanging further out, its harvesters along its flanks where a
// wreck's seams are, each with its escape pods of people. The scene draws a wreck's hull at its scale, dark.
const WHALE={scale:3,hull:WRECK.hull,spacing:WRECK.spacing*3,radius:WRECK.radius*3,out:90,lift:12,seam:WRECK.seam*2,flank:WRECK.flank,clear:40,rings:3};
function whale(sys,seed,others=[]){
 const M=MISSIONS.whale,W=WHALE,R=World.random(seed);
 const {centre,ax,up,side,hull,spot,length,radius}=hang(sys,R,others,W);
 const order=shuffle(Array.from({length:W.hull},(_,i)=>i),R),first=R()<.5?0:1,seams=[];let id=0;
 for(let i=0;i<M.harvesters;i++){
  const angle=((i+first)%2?1.5:.5)*Math.PI+(R()*2-1)*W.flank*.6,pods=[];
  for(let k=0;k<M.pods;k++)pods.push({id:id++,kind:"people",rare:false});
  seams.push({id:i,...spot(order[i%order.length],angle),r:W.seam,hits:M.hits,pods});
 }
 return {...centre,ax,up,side,hull,seams,pods:M.harvesters*M.pods,length,radius,scale:W.scale};
}
// The Whale's world for a run: from the run's seed alone, among every world but the core, a quiet port or an uncharted
// one, so which world it visits never comes from which way any coin moved, or how far (Codex on #430): a calm world can
// have it too. Null with none.
// The system the Hush have quietened this run, picked once, as it starts: by the run's seed among those uncharted
// then, or with none uncharted among the rest. Never the core, a quiet port or the pilot's home (home: its exact id).
// It stays quietened as the weather changes: a star is uncharted for only a quarter-hour at a time (world.js, own).
// Null with nowhere to be.
function hushWorld(galaxy,seed,home=null){
 const all=(galaxy&&Array.isArray(galaxy.systems)?galaxy.systems:[]).filter(s=>s.index!==0&&!s.port&&s.id!==home),lost=all.filter(s=>s.uncharted);
 const list=lost.length?lost:all;if(!list.length)return null;
 return list[Math.floor(World.random(World.hash("hush:"+(seed>>>0)))()*list.length)].id;
}
// The campaign (docs/WILDWAKE.md, "The campaign"): once the Hush have arrived, each run they come down on one more
// world of their own accord, from the run's seed. They spread from what they have: a world a lane away from one they
// hold, or from the system they've quietened, comes first; with none of those, any world will do. Never the core, a
// quiet port, the pilot's home, the quietened system itself, or a world already held or lost.
function contestedWorld(galaxy,seed,{home=null,hush=null,worlds={}}={}){
 const systems=galaxy&&Array.isArray(galaxy.systems)?galaxy.systems:[],has=id=>Object.prototype.hasOwnProperty.call(worlds||{},id);
 const open=systems.filter(s=>s.index!==0&&!s.port&&s.id!==home&&s.id!==hush&&!has(s.id));
 if(!open.length)return null;
 const theirs=new Set(systems.filter(s=>s.id===hush||has(s.id)&&worlds[s.id]==="lost").map(s=>s.index));
 const beside=open.filter(s=>World.neighbours(galaxy,s.index).some(i=>theirs.has(i))),list=beside.length?beside:open;
 return list[Math.floor(World.random(World.hash("contested:"+(seed>>>0)))()*list.length)].id;
}
function whaleWorld(galaxy,seed){
 const list=(galaxy&&Array.isArray(galaxy.systems)?galaxy.systems:[]).filter(s=>s.index!==0&&s.storm&&!s.port&&!s.uncharted);
 if(!list.length)return null;
 return list[Math.floor(World.random(World.hash("whale:"+(seed>>>0)))()*list.length)].id;
}
// A raid's mothership. Its core is set into the top of its middle section. Its generators are on its flanks, one to a
// section and taking turns side to side, never on the middle section or the ends. Its turrets ride its back and its
// belly near the ends and between, and its bay is under its bow. Each is a target with a few hits in it. Its bridge
// tower, above the stern, is solid too, so the hull it blocks with is its row of spheres and the tower's.
function mothership(sys,seed,others=[]){
 const M=MISSIONS.raid,W=MOTHER,R=World.random(seed),level=sys.storm.level,last=(W.hull-1)/2,section=k=>k*2,targets=[];let id=0;
 const {centre,ax,up,side,hull,spot,length,radius}=hang(sys,R,others,W),mid=last/2;
 targets.push({id:id++,kind:"core",...spot(section(mid),0,W.sunk),r:W.core,hits:M.hits.core[level]});
 const sections=shuffle(Array.from({length:last-1},(_,i)=>i+1).filter(i=>i!==mid),R),first=R()<.5?0:1;
 for(let i=0;i<M.generators[level];i++)
  targets.push({id:id++,kind:"generator",...spot(section(sections[i]),((i+first)%2?1.5:.5)*Math.PI+(R()*2-1)*W.flank*.5),r:W.generator,hits:M.hits.generator});
 const mounts=shuffle([[0,0],[2,0],[last-2,0],[last,0],[1,1],[last-1,1]],R);
 for(let i=0;i<M.turrets[level];i++){const [at,belly]=mounts[i];
  targets.push({id:id++,kind:"turret",...spot(section(at),(belly?Math.PI:0)+(R()*2-1)*.35),r:W.turret,hits:M.hits.turret});}
 targets.push({id:id++,kind:"bay",...spot(section(last),Math.PI),r:W.bay,hits:M.hits.bay});
 const T=W.tower,tower=[-1,1].map(k=>({...along(along(centre,ax,T.at+k*T.half),up,T.up),r:T.r}));
 return {...centre,ax,up,side,hull:[...hull,...tower],targets,length,radius};
}

// A landing's beacon: a ring of light above the world's day side, leaning towards its star, facing out from the world.
// The ship flies through it to go down, and comes back up just outside it.
const BEACON={out:10,lean:.7,r:6};
function beacon(sys){
 const w=World.worldAt(sys),toStar=unit({x:sys.x-w.x,y:0,z:sys.z-w.z}),n=unit({x:toStar.x*BEACON.lean,y:1,z:toStar.z*BEACON.lean});
 return {...along(w,n,w.r+BEACON.out),r:BEACON.r,nx:n.x,ny:n.y,nz:n.z};
}

// An escort's convoy: its column sets off from just off the world, on the side away from the star and tried further
// round until its whole way out is clear of every star, and runs straight and level-ish to its jump ring, which faces
// along the way. Each freighter flies a place in the column: this far behind the one before, a little to one side and
// then the other. Where a freighter is at a moment comes from how far the column has gone (convoyAt).
function convoy(sys,seed,others=[]){
 const M=MISSIONS.escort,R=World.random(seed),w=World.worldAt(sys),level=sys.storm.level,stars=[sys,...others.filter(o=>o!==sys)];
 const away=unit({x:w.x-sys.x,y:0,z:w.z-sys.z});let dir,start;
 for(let k=0;k<24;k++){
  const turn=(R()-.5)*Math.min(TAU,1+k*.4),c=Math.cos(turn),s=Math.sin(turn),out={x:away.x*c-away.z*s,y:0,z:away.x*s+away.z*c};
  const across={x:-out.z,y:0,z:out.x},lean=(R()-.5)*.5,bend=(R()-.5)*1.2;
  dir=unit({x:out.x*Math.cos(bend)+across.x*Math.sin(bend),y:lean,z:out.z*Math.cos(bend)+across.z*Math.sin(bend)});
  start=along(w,out,w.r+M.start);
  const line=Array.from({length:9},(_,i)=>along(start,dir,M.length*i/8));
  if(line.every(p=>stars.every(o=>Math.hypot(p.x-o.x,p.y-o.y,p.z-o.z)>World.starRadius(o)+M.clear)))break;
 }
 const side=unit(cross(dir,{x:0,y:1,z:0})),end=along(start,dir,M.length);
 const ships=Array.from({length:M.ships[level]},(_,i)=>({id:i,back:i*M.spacing,off:(i%2?1:-1)*M.side*(i?1:0),r:M.r,hull:M.hull}));
 return {start,dir,side,length:M.length,ring:{...end,nx:dir.x,ny:dir.y,nz:dir.z,r:M.ring},ships};
}
// Where a freighter is with the column this far along its way (from the column's start, the lead freighter's place).
function convoyAt(c,ship,gone){const k=gone-ship.back;return {...along(along(c.start,c.dir,k),c.side,ship.off),along:k};}
// A recon's anomalies: strange lights round the world, each this far out from its surface in a direction of its own,
// never close to another, nor in a star.
function anomalies(sys,seed,others=[]){
 const M=MISSIONS.recon,R=World.random(seed),w=World.worldAt(sys),level=sys.storm.level,stars=[sys,...others.filter(o=>o!==sys)],out=[];
 for(let tries=0;out.length<M.anomalies[level]&&tries<200;tries++){
  const u=(R()*2-1)*.55,a=R()*TAU,k=Math.sqrt(1-u*u),d=w.r+M.out[0]+R()*(M.out[1]-M.out[0]);
  const p={x:w.x+k*Math.cos(a)*d,y:w.y+u*d,z:w.z+k*Math.sin(a)*d};
  if(out.some(o=>Math.hypot(o.x-p.x,o.y-p.y,o.z-p.z)<M.apart))continue;
  if(!stars.every(o=>Math.hypot(p.x-o.x,p.y-o.y,p.z-o.z)>World.starRadius(o)+M.clear+M.reach))continue;
  out.push({id:out.length,...p,r:M.r,reach:M.reach,spin:R()*TAU});
 }
 return out;
}

// URSA's heart, beyond the core: down below the galaxy's plane, where nothing else is, and a line of lights leading there
// from just below the core's star, each facing the way the line runs. Laid out from the core alone.
function heart(core){
 const M=MISSIONS.heart,start={x:core.x,y:core.y-90,z:core.z},dir=unit({x:.35,y:-1,z:.2}),gates=[];
 for(let i=0;i<M.gates;i++){const p=along(start,dir,M.spacing*i);gates.push({...p,nx:dir.x,ny:dir.y,nz:dir.z,r:M.gate});}
 const end=along(start,dir,M.spacing*(M.gates-1)+M.depth);
 return {gates,heart:{x:end.x,y:end.y,z:end.z,r:M.heart}};
}
const api={MISSIONS,ORDER,heart,convoy,convoyAt,anomalies,WRECK,WHALE,MOTHER,BEACON,CARRIER,carrier,offers,brief,course,wreck,longHaul,whale,whaleWorld,hushWorld,contestedWorld,mothership,beacon};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysMissions=api;
})(typeof window!=="undefined"?window:globalThis);
