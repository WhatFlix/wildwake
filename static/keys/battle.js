// Battles on a world (docs/PLAN.md, "Battles on planets"; docs/BATTLES.md): the Starherd's units against the Hush's on
// a valley, in real time, with no drawing. A unit is a body of soldiers (or one vehicle, or one tower) with a place, a
// facing, a frontage, morale and an order. Ranged units fire at the nearest enemy in range in front of them; units that
// meet fight hand to hand, a charge hitting hardest and a blow from the flank or rear harder still. Losses, being
// flanked and friends running wear morale down: a unit wavers, then routs and runs, and can be rallied once clear.
// High ground gives range and aim, woods give cover (less against the Hush's lances, whose light bends round it), and a
// river slows a crossing. The Hush are moved by a plain plan of their own. A side wins when every enemy unit has routed
// or fallen, or, when the time is up, by holding the beacon. It's only a game: a battle pays points, never anything
// else, and reads and sends nothing.
//
// Time moves in fixed ticks, so a battle stepped in big or small steps comes out the same; and nothing is random, so a
// battle replays the same from the same start and the same orders.
(function(root){
"use strict";
const TICK=.1;
// The valley: x across, z along, the Starherd's edge at +z and the Hush's at -z. Heights are in the same units.
const FIELD={half:240,length:600,beacon:{x:0,z:0,r:60}};
// Each kind of unit. men: soldiers at the start (1 for a vehicle or a tower); hp: hits each takes; speed and charge in
// units a second; range in units (0 fights only hand to hand); fire and melee: hits a second each soldier deals; morale:
// what it starts with; frontage: how wide its front is drawn and fights; points: what routing or destroying it pays.
const KINDS={
 militia:{side:"starherd",name:"Starherd militia",men:20,hp:1,speed:9,charge:13,range:70,fire:.06,melee:.035,morale:70,frontage:26,points:0},
 heavy:{side:"starherd",name:"Heavy weapons team",men:8,hp:1.2,speed:6,charge:8,range:110,fire:.12,melee:.02,morale:75,frontage:16,points:0},
 bulls:{side:"starherd",name:"Freed bulls",men:12,hp:3,speed:18,charge:30,range:0,fire:0,melee:.14,morale:80,frontage:22,impact:3,points:0},
 rover:{side:"starherd",name:"The rover",men:1,hp:30,speed:30,charge:34,range:80,fire:1.4,melee:.4,morale:100,frontage:8,vehicle:true,points:0},
 walkers:{side:"hush",name:"Shard-walkers",men:24,hp:1.2,speed:8,charge:16,range:0,fire:0,melee:.09,morale:85,frontage:28,impact:2,points:100},
 lancers:{side:"hush",name:"Hush lancers",men:10,hp:1,speed:7,charge:9,range:100,fire:.09,melee:.02,morale:75,frontage:18,refract:true,points:100},
 tower:{side:"hush",name:"Refractor tower",men:1,hp:36,speed:0,charge:0,range:150,fire:1,melee:0,morale:100,frontage:10,refract:true,still:true,points:200}
};
// Medium battles to start (Seb, 3 December 2026): five units a side.
const LINEUPS={
 medium:{starherd:["militia","militia","heavy","bulls","rover"],hush:["walkers","walkers","lancers","lancers","tower"]}
};
// Morale: below WAVER a unit wavers (it fires and fights worse), below ROUT it runs. A rally holds it at RALLIED.
const MORALE={waver:35,rout:15,rallied:40,lossScale:120,flank:4,rear:9,friendRouting:3,recover:2,rally:6,shock:10,calm:5,clearOfEnemy:80,breakOff:8};
// Breaking off: a unit pulled out of a fight by a retreat can't be caught again for this long, and a unit in a fight
// turns this fast (radians a second) to face whoever it's fighting, so a flank or rear blow tells for a few seconds.
// The units it broke from take as long to re-form before they can follow, and can't charge it while it's still falling
// back: till they next meet anyone, or it's given another order, or BREAK.spared seconds have passed. After that a
// charge at it is a charge like any other. A charge earns its impact only after a real run-in: RUN units covered at the charge.
const BREAK={clear:3,spared:20},TURN={engaged:.4},RUN=12;
// A blow is from the front within FRONT of a unit's facing, from the rear beyond REAR, and from the flank between.
const ANGLE={front:Math.PI/3,rear:Math.PI*2/3};
// pace scales every hit, so a medium battle lasts minutes, with time for orders to matter.
const HIT={pace:.35,flank:1.6,rear:2.2,wavering:.6,woods:.6,height:.25,impactTime:3};
const POINTS={win:500};
const SECONDS=600;

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;};
// Facing is an angle from +z towards +x, so a unit facing 0 looks towards the Starherd's edge.
const toward=(from,to)=>Math.atan2(to.x-from.x,to.z-from.z);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function random(seed){let s=(seed>>>0)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}

// The ground: a few hills, woods and one river, the same for the same seed. Each side's half has its own hill, so
// neither starts with the high ground; the river crosses the middle with a ford.
function valley(seed){
 const r=random(seed),half=FIELD.half;
 const hills=[{x:(r()-.5)*half,z:120+r()*60,r:70+r()*30,h:18+r()*10},{x:(r()-.5)*half,z:-120-r()*60,r:70+r()*30,h:18+r()*10},
  {x:(r()<.5?-1:1)*(120+r()*60),z:(r()-.5)*80,r:60+r()*20,h:24+r()*10}];
 const woods=[{x:(r()-.5)*half*1.4,z:(r()-.5)*200,r:35+r()*15},{x:(r()-.5)*half*1.4,z:(r()-.5)*200,r:30+r()*15}];
 const river={z:-40+r()*30,w:16,ford:{x:(r()-.5)*half,w:40}};
 return {seed:seed>>>0,hills,woods,river};
}
function heightAt(ground,x,z){let h=0;for(const k of ground.hills){const d=Math.hypot(x-k.x,z-k.z);if(d<k.r)h+=k.h*.5*(1+Math.cos(Math.PI*d/k.r));}return h;}
const inWoods=(ground,p)=>ground.woods.some(w=>Math.hypot(p.x-w.x,p.z-w.z)<w.r);
const inRiver=(ground,p)=>Math.abs(p.z-ground.river.z)<ground.river.w/2&&Math.abs(p.x-ground.river.ford.x)>ground.river.ford.w/2;
// How fast a unit can go here: slower in woods and much slower wading a river, and slower climbing.
function pace(ground,u,to){
 let k=inRiver(ground,u)?.4:inWoods(ground,u)?.7:1;
 const ahead={x:u.x+Math.sin(to)*4,z:u.z+Math.cos(to)*4},rise=heightAt(ground,ahead.x,ahead.z)-heightAt(ground,u.x,u.z);
 if(rise>0)k*=clamp(1-rise/6,.5,1);
 return k;
}

function createBattle({seed=1,lineup="medium",ground=null,seconds=SECONDS}={}){
 const sides=typeof lineup==="string"?LINEUPS[lineup]:lineup;
 if(!sides||typeof sides!=="object")throw new Error("Not a line-up: "+String(lineup));
 // A battle always has an end: a time that isn't a number above nothing is the usual ten minutes.
 if(!(Number.isFinite(seconds)&&seconds>0))seconds=SECONDS;
 const state={seed:seed>>>0,time:0,left:0,seconds,ground:ground||valley(seed),units:[],events:[],winner:null,points:0,ended:false};
 // Deployed in a line along each side's edge, the Starherd facing -z and the Hush facing +z.
 for(const side of ["starherd","hush"]){
  const list=sides[side]||[],z=side==="starherd"?FIELD.length/2-60:-(FIELD.length/2-60),face=side==="starherd"?Math.PI:0;
  list.forEach((kind,i)=>{
   const k=KINDS[kind];if(!k||k.side!==side)throw new Error("Not a "+side+" unit: "+kind);
   const x=(i-(list.length-1)/2)*60;
   state.units.push({id:side+"-"+(i+1),side,kind,x,z,facing:face,frontage:k.frontage,men:k.men,pool:k.men*k.hp,start:k.men,
    morale:k.morale,state:"formed",order:{kind:"hold"},engaged:null,impactUntil:-1,breakUntil:-1,heldUntil:-1,ran:0,spared:{},lastHit:-1e9,charging:false,flanked:null,routed:false});
  });
 }
 const by=id=>state.units.find(u=>u.id===id)||null;
 const alive=u=>u.state!=="gone";
 const fighting=u=>u.state==="formed"||u.state==="wavering";
 const enemies=u=>state.units.filter(o=>o.side!==u.side&&alive(o));
 const nearestEnemy=(u,filter=()=>true)=>{let best=null,d=Infinity;for(const o of enemies(u))if(filter(o)){const e=dist(u,o);if(e<d){d=e;best=o;}}return best;};
 const say=e=>state.events.push({at:+state.time.toFixed(1),...e});
 // Units pulled out of a fight since the last step, to be said at the start of the next.
 const broke=[];

 // Orders from the player, for the Starherd's units. A routing unit takes only a rally, and only once no enemy is near.
 // A unit in a fight takes only a retreat, which breaks it off at a cost to its morale, or a hold; any other order is
 // refused till the fight is over.
 function order(id,o){
  const u=by(id);if(!u||u.side!=="starherd"||!alive(u)||state.ended||!o)return false;
  const k=KINDS[u.kind];
  // A fresh order ends any mercy it was owed for breaking away (taken up again just below if this is the break itself).
  const fresh=()=>{for(const e of state.units)delete e.spared[u.id];};
  if(u.state==="routing"){
   if(o.kind!=="rally")return false;
   const e=nearestEnemy(u);if(e&&dist(u,e)<MORALE.clearOfEnemy)return false;
   u.order={kind:"rally"};return true;
  }
  if(u.engaged){
   if(o.kind==="hold"){u.order={kind:"hold"};return true;}
   if(o.kind!=="retreat"||k.still)return false;
   fresh();
   const foe=by(u.engaged);
   for(const e of state.units)if(e.engaged===u.id||e===foe){if(e.engaged===u.id)e.engaged=null;e.heldUntil=state.time+BREAK.clear;e.spared[u.id]=state.time+BREAK.spared;e.ran=0;}
   u.engaged=null;u.breakUntil=state.time+BREAK.clear;u.morale=Math.max(0,u.morale-MORALE.breakOff);u.order={kind:"retreat"};
   broke.push(u.id);return true;
  }
  if(o.kind==="move"&&Number.isFinite(o.x)&&Number.isFinite(o.z)){
   if(k.still)return false;
   u.order={kind:"move",x:clamp(o.x,-FIELD.half,FIELD.half),z:clamp(o.z,-FIELD.length/2,FIELD.length/2),
    facing:Number.isFinite(o.facing)?o.facing:null,frontage:Number.isFinite(o.frontage)?clamp(o.frontage,k.frontage*.5,k.frontage*1.6):null};
   fresh();return true;
  }
  if((o.kind==="charge"||o.kind==="attack")&&by(o.target)&&by(o.target).side!==u.side&&alive(by(o.target))){if(k.still&&o.kind==="charge")return false;u.order={kind:o.kind,target:o.target};fresh();return true;}
  if(o.kind==="hold"||o.kind==="retreat"){u.order={kind:o.kind};fresh();return true;}
  return false;
 }

 // The Hush's plan: the tower holds and fires; lancers keep at the edge of their range from the nearest enemy; the
 // shard-walkers go for the nearest enemy still standing, aiming at its flank, and charge once close.
 function hushPlan(u){
  const k=KINDS[u.kind];if(u.state!=="formed"&&u.state!=="wavering")return;
  if(k.still){u.order={kind:"hold"};return;}
  const e=nearestEnemy(u,o=>o.state!=="routing")||nearestEnemy(u);if(!e){u.order={kind:"hold"};return;}
  if(k.range>0){u.order={kind:"attack",target:e.id};return;}
  if(dist(u,e)<70){u.order={kind:"charge",target:e.id};return;}
  const side=e.facing+Math.PI/2*(u.x<e.x?-1:1);
  u.order={kind:"move",x:e.x+Math.sin(side)*40,z:e.z+Math.cos(side)*40,facing:null,frontage:null};
 }

 // Where a blow comes from, seen from the unit it lands on: 0 front, 1 flank, 2 rear. A tower has no flank or rear.
 function quarter(target,from){if(KINDS[target.kind].still)return 0;const a=Math.abs(wrap(toward(target,from)-target.facing));return a<ANGLE.front?0:a<ANGLE.rear?1:2;}

 function move(u){
  const k=KINDS[u.kind],o=u.order,was=u.charging;u.charging=false;
  if(!was)u.ran=0;
  if(k.still)return;
  // Re-forming after a unit broke away from it: it stands, and turns to watch it go.
  if(state.time<u.heldUntil&&u.state!=="routing"){const e=nearestEnemy(u);if(e)u.facing=turnTo(u.facing,toward(u,e),TICK*1.5);return;}
  // In a fight it turns, slowly, to face whoever it's fighting.
  if(u.engaged){const e=by(u.engaged);if(e)u.facing=turnTo(u.facing,toward(u,e),TURN.engaged*TICK);return;}
  let goal=null,speed=k.speed,stopAt=0;
  if(u.state==="routing"){
   // Running from the nearest enemy, towards its own edge.
   const e=nearestEnemy(u),home=u.side==="starherd"?1:-1,away=e?toward(e,u):(home>0?0:Math.PI);
   const run=Math.atan2(Math.sin(away)+.0,Math.cos(away)*.5+home*.8);
   goal={x:u.x+Math.sin(run)*100,z:u.z+Math.cos(run)*100};speed=k.speed*1.2;
  }else if(o.kind==="rally"){return;}
  else if(o.kind==="move")goal={x:o.x,z:o.z};
  else if(o.kind==="retreat")goal={x:u.x,z:u.side==="starherd"?FIELD.length/2:-FIELD.length/2};
  else if(o.kind==="charge"||o.kind==="attack"){
   const t=by(o.target);if(!t||!alive(t)){u.order={kind:"hold"};return;}
   goal={x:t.x,z:t.z};
   if(o.kind==="attack"&&k.range>0)stopAt=k.range*.85;
   else{const reach=(u.frontage+t.frontage)/4;stopAt=reach;if(dist(u,t)<90&&u.state==="formed"){speed=k.charge;u.charging=true;}}
  }
  if(!goal){
   // Holding: turn to face the nearest enemy in reach of its weapons, or the nearest at all.
   const e=nearestEnemy(u);if(e&&u.state!=="routing"&&dist(u,e)<Math.max(k.range,120))u.facing=turnTo(u.facing,toward(u,e),TICK*1.5);
   return;
  }
  const d=dist(u,goal),dir=toward(u,goal);
  // There already: a move turns to the facing asked for, and an attack or a charge keeps facing its target.
  // Standing where it stopped, it isn't charging any more.
  if(d<=stopAt+.01){u.charging=false;u.ran=0;if(o.kind==="move"){if(o.facing!=null)u.facing=turnTo(u.facing,o.facing,TICK*1.5);}else if(o.kind!=="retreat"&&u.state!=="routing")u.facing=turnTo(u.facing,dir,TICK*2);return;}
  u.facing=turnTo(u.facing,dir,TICK*(u.charging?3:2));
  const step=Math.min(d-stopAt,speed*pace(state.ground,u,dir)*TICK);
  u.x=clamp(u.x+Math.sin(dir)*step,-FIELD.half,FIELD.half);u.z=clamp(u.z+Math.cos(dir)*step,-FIELD.length/2,FIELD.length/2);
  if(u.charging)u.ran+=step;
  if(o.kind==="move"&&o.frontage)u.frontage=o.frontage;
 }
 function turnTo(a,b,most){const d=wrap(b-a);return wrap(a+clamp(d,-most,most));}

 // Units close enough fight hand to hand, each pair once. A unit that ran in charging hits hard for a few seconds,
 // whichever side it's on and whichever of the two is come to first. A unit that has just broken off can't be caught.
 function contact(){
  for(const u of state.units)if(u.engaged&&(!by(u.engaged)||!fighting(by(u.engaged))||!fighting(u)||dist(u,by(u.engaged))>(u.frontage+by(u.engaged).frontage)/3))u.engaged=null;
  const free=u=>state.time>=u.breakUntil;
  // A charge that tells: a real run-in, and not at a unit that broke away from it and is still falling back.
  const home=(u,e)=>u.charging&&u.ran>=RUN&&!(state.time<(u.spared[e.id]||0)&&e.order.kind==="retreat");
  const strike=(u,e)=>{const q=quarter(e,u);u.impactUntil=state.time+HIT.impactTime;e.morale-=MORALE.shock*(1+q);
   say({kind:"charge",unit:u.id,target:e.id,from:["front","flank","rear"][q]});};
  for(const u of state.units){
   if(!fighting(u)||u.engaged||!free(u))continue;
   for(const e of enemies(u)){
    if(!fighting(e)||!free(e))continue;
    if(dist(u,e)<=(u.frontage+e.frontage)/4+1){
     const both=!e.engaged;u.engaged=e.id;if(both)e.engaged=u.id;
     const mine=home(u,e),theirs=both&&home(e,u);
     if(mine)strike(u,e);
     if(theirs)strike(e,u);
     u.spared={};if(both)e.spared={};
     if(!mine&&!theirs)say({kind:"contact",unit:u.id,target:e.id,from:["front","flank","rear"][quarter(e,u)]});
     break;
    }
   }
  }
 }

 function hits(){
  const losses=new Map();const lose=(t,n)=>losses.set(t.id,(losses.get(t.id)||0)+n);
  for(const u of state.units){
   if(!fighting(u))continue;const k=KINDS[u.kind],scale=u.state==="wavering"?HIT.wavering:1;
   if(u.engaged){
    const t=by(u.engaged),q=quarter(t,u),front=Math.min(1,u.frontage/Math.max(8,t.frontage)+.25);
    let n=u.men*k.melee*front*scale*HIT.pace*TICK*[1,HIT.flank,HIT.rear][q];
    if(state.time<u.impactUntil&&k.impact)n*=k.impact;
    // A tower can't fight hand to hand: it goes on firing, at whoever is on it.
    if(k.still&&k.range>0)n=u.men*k.fire*scale*HIT.pace*TICK;
    // The worst quarter it's being hit from this tick, whatever order its attackers come in.
    lose(t,n);t.flanked=Math.max(t.flanked||0,q);continue;
   }
   if(k.range<=0)continue;
   // The nearest enemy in range and in front (a tower or a vehicle turns its gun anywhere). Not into a fight, where it
   // would hit its own side as much as the enemy.
   const t=nearestEnemy(u,o=>dist(u,o)<=k.range*(1+HIT.height*clamp((heightAt(state.ground,u.x,u.z)-heightAt(state.ground,o.x,o.z))/20,-1,1))&&
    (k.still||k.vehicle||Math.abs(wrap(toward(u,o)-u.facing))<ANGLE.front)&&!o.engaged);
   if(!t)continue;
   const up=clamp((heightAt(state.ground,u.x,u.z)-heightAt(state.ground,t.x,t.z))/20,-1,1);
   let n=u.men*k.fire*scale*HIT.pace*TICK*(1+HIT.height*up);
   if(inWoods(state.ground,t))n*=k.refract?1-(1-HIT.woods)/2:HIT.woods;
   lose(t,n);
  }
  for(const [id,n] of losses){
   const t=by(id),k=KINDS[t.kind];if(!alive(t))continue;
   t.pool=Math.max(0,t.pool-n);const was=t.men;t.men=Math.ceil(t.pool/k.hp-1e-9);t.lastHit=state.time;
   t.morale-=(was-t.men+n/k.hp*.3)/t.start*MORALE.lossScale*(k.vehicle||k.still?.3:1);
   if(t.pool<=0){t.state="gone";t.men=0;t.engaged=null;say({kind:"gone",unit:t.id});score(t);}
  }
 }

 function spirits(){
  for(const u of state.units){
   if(!alive(u))continue;const k=KINDS[u.kind];
   if(u.engaged&&u.flanked)u.morale-=(u.flanked===2?MORALE.rear:MORALE.flank)*TICK;
   if(state.units.some(o=>o!==u&&o.side===u.side&&o.state==="routing"&&dist(u,o)<60))u.morale-=MORALE.friendRouting*TICK;
   const calm=!u.engaged&&state.time-u.lastHit>MORALE.calm;
   if(u.state==="routing"){
    if(u.order.kind==="rally"){const e=nearestEnemy(u);if(e&&dist(u,e)<MORALE.clearOfEnemy){u.order={kind:"hold"};}else{u.morale+=MORALE.rally*TICK;
     if(u.morale>=MORALE.rallied){u.morale=MORALE.rallied;u.state="wavering";u.order={kind:"hold"};say({kind:"rallied",unit:u.id});}}}
    // A Hush unit that runs is beaten for good: it leaves the field.
    if(u.side==="hush"&&Math.abs(u.z)>=FIELD.length/2-1){u.state="gone";say({kind:"fled",unit:u.id});}
    u.morale=Math.max(0,u.morale);continue;
   }
   if(calm)u.morale=Math.min(k.morale,u.morale+MORALE.recover*TICK);
   u.flanked=null;u.morale=Math.max(0,u.morale);
   // A tower has nowhere to run: it stands and fires till it's destroyed.
   if(k.still)continue;
   if(u.morale<MORALE.rout){u.state="routing";u.engaged=null;u.order={kind:"hold"};say({kind:"routing",unit:u.id});if(!u.routed){u.routed=true;score(u);}}
   else if(u.morale<MORALE.waver&&u.state==="formed"){u.state="wavering";say({kind:"wavering",unit:u.id});}
   else if(u.morale>=MORALE.waver+10&&u.state==="wavering"){u.state="formed";say({kind:"steady",unit:u.id});}
  }
 }
 // Points for every Hush unit routed or destroyed, once.
 function score(u){if(u.side==="hush"&&!u.scored){u.scored=true;state.points+=KINDS[u.kind].points;}}

 function decide(){
  // A tower can't hold a field on its own: a side whose every unit that can move has routed or fallen is beaten, though
  // a side of towers alone stands till they fall.
  const beaten=side=>{const all=state.units.filter(u=>u.side===side),movers=all.filter(u=>!KINDS[u.kind].still);
   return (movers.length?movers:all).every(u=>!alive(u)||u.state==="routing");};
  // A side with no units at all can't win: with no Starherd on the field the Hush have it.
  const any=side=>state.units.some(u=>u.side===side);
  let winner=null;
  if(!any("starherd"))winner="hush";else if(beaten("hush"))winner="starherd";else if(beaten("starherd"))winner="hush";
  else if(state.time>=state.seconds-1e-9){
   const held=side=>state.units.filter(u=>u.side===side&&fighting(u)&&dist(u,FIELD.beacon)<=FIELD.beacon.r).reduce((n,u)=>n+u.men,0);
   winner=held("hush")>held("starherd")?"hush":"starherd";
  }
  if(winner){state.winner=winner;state.ended=true;if(winner==="starherd")state.points+=POINTS.win;say({kind:winner==="starherd"?"won":"lost",points:state.points});}
 }

 function tick(){
  for(const u of state.units)if(u.side==="hush"&&u.order.kind!=="rally")hushPlan(u);
  for(const u of state.units)if(alive(u))move(u);
  contact();hits();spirits();
  state.time=+(state.time+TICK).toFixed(6);decide();
 }
 // Steps by fixed ticks, carrying what's left over, so any frame rate gives the same battle.
 function step(dt){
  state.events.length=0;if(state.ended)return state;
  // A unit pulled out of a fight since the last step is said first.
  for(const id of broke.splice(0))say({kind:"broke",unit:id});
  state.left+=Math.max(0,Math.min(Number(dt)||0,1));
  while(state.left>=TICK-1e-9&&!state.ended){state.left-=TICK;tick();}
  return state;
 }
 const view=()=>({time:state.time,winner:state.winner,points:state.points,units:state.units.map(u=>({id:u.id,side:u.side,kind:u.kind,
  x:+u.x.toFixed(2),z:+u.z.toFixed(2),facing:+u.facing.toFixed(3),men:u.men,morale:Math.round(u.morale),state:u.state,order:u.order.kind,engaged:u.engaged}))});
 return {state,order,step,view,heightAt:(x,z)=>heightAt(state.ground,x,z)};
}

const api={createBattle,valley,heightAt,KINDS,LINEUPS,MORALE,HIT,FIELD,TICK,POINTS,SECONDS};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysBattle=api;
})(typeof window!=="undefined"?window:globalThis);
