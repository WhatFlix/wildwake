// Wildwake (docs/WILDWAKE.md, "Bears on foot"): the bears that come for a pilot on foot, in groups and of different
// types. Pure and seeded like the rest, in metres and seconds, and it reads and sends nothing.
//
// Beside the ordinary bear, which bounds at the pilot and swipes, are the three types met in space (static/keys/fight.js,
// TYPES), each asking for something different:
// - a Grizzly stops, rears up, then charges in a straight line fixed a moment before it goes. Step out of its line, or
//   jet over it. Missing, or running into a rock, leaves it dazed, when any one hit turns it;
// - a Panda carries a shield: bolts from the front glance off it. It's slow to turn, so its side and back are open, and
//   the cutter's beam and a pulse work on it from anywhere;
// - a Polar keeps its distance and lobs ice at a spot marked by a ring on the ground. Walk out of the ring. Come close
//   and it runs for somewhere else.
//
// They come in groups, the next only once the last is turned (or has been left a good while), and only so many attack at
// the same moment: the rest hold off, circling, till one of those is done.
//
// Everything a bear decides, it decides on a clock of its own, twenty times a second from the moment the pilot is out,
// whatever the frame rate; between those moments it only moves, a hundred and twentieth of a second at a time at most. So
// every wait below is a whole number of ticks, and the same landing plays out the same way at any frame rate.
(function(root){
"use strict";
const World=typeof module!=="undefined"?require("./world.js"):root.SebKeysWorld;
const Ground=typeof module!=="undefined"?require("./ground.js"):root.SebKeysGround;
const TAU=Math.PI*2,TICK=.05,BEATS=6,ticks=s=>Math.round(s/TICK),P=Ground.PROWL;
// The groups, each number by the storm's tier (calm, breezy, stormy, and severe with tempest): how many bears are in
// each group, and how many of those are of a type; how long between one bear of a group and the next; the lull after a
// group is turned; how long one may be left before the next comes anyway, while no more than this many are about; how
// many may attack at the same moment, and how many lumps of ice may be on their way; and the points for turning a whole
// group of two or more. A bear with no leave to attack holds off this far away. One with it attacks from this close in,
// and gives it up once the pilot is this far off. The rest of a group come in within this much of the first's way round.
const SQUAD={sizes:[[1,2],[2,3],[2,3,3],[3,3,4]],typed:[[0,1],[0,2],[0,2,2],[1,2,3]],gap:[4,1.5,1,.8],lull:[14,12,10,9],patience:45,
 most:[2,3,3,4],attack:[1,2,2,3],ice:[1,1,1,2],points:25,hold:8,from:9.5,off:14,spread:[.6,1.2,1.8,2.4],in:[32,50]};
// After the first group, bears weave as they come, while they're further off than this: this far round to one side and
// then the other, for this long each. So one a long way off is hard to hit, and one close by isn't.
const WEAVE={beyond:9,by:.75,time:.9};
// The types' own numbers. Each one's pace is this much of an ordinary bear's.
// A Grizzly rears from between these distances, for this long, its line fixed this long before it goes; it charges this
// fast, this far past where the pilot stood, and never further than this. Then it's dazed: this long for a miss, and
// this long for a rock. It takes this many hits, or one while it's dazed, and rests this long between charges.
const GRIZZLY={pace:1.2,near:8,far:20,rear:[1.4,1.2,1.1,1],lock:.35,speed:[9,10,11,12],past:6,most:28,least:4,miss:1.8,crash:3,hits:4,rest:3.5};
// A Panda turns this fast (in radians a second), only walks once it faces the pilot this nearly, and only swipes what's
// this far round in front of it. Its shield covers this far round either side of its front; from there the cutter's beam
// works at this share of its pace.
const PANDA={pace:.75,turn:.55,walk:.7,swipe:1.2,front:1.05,beam:.5};
// A Polar throws from up to this far away, stays inside this distance, and runs from a pilot nearer than this till it's
// this far off. It winds up for this long, unless the pilot comes this close, and the ice is this long in the air, its
// ring showing all the while. It's aimed where the pilot will be in this long, but never more than this far ahead of
// them. The ring is this wide, a pilot this high above it is clear, and this long passes before the next.
const POLAR={pace:1,reach:32,far:24,near:11,clear:15,wind:.8,shy:6,air:1.8,lead:.5,ahead:3,r:3,high:2.5,rest:[5.5,5,4.5,4],strafe:.7};
const TYPES=["grizzly","panda","polar"],PACE={grizzly:GRIZZLY.pace,panda:PANDA.pace,polar:POLAR.pace};
const turnBetween=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));

// The groups for this run, system and try: each a list of what comes, in order, "bear" for an ordinary one. The first
// is always ordinary. The types are drawn like cards, so all three turn up before any comes again, and no group has two
// alike.
function planOf(seed,tier){
 const own=World.random(seed),bag=[];
 const draw=not=>{
  if(!bag.some(t=>!not.includes(t))){const fresh=[...TYPES];for(let i=fresh.length-1;i>0;i--){const j=Math.floor(own()*(i+1));[fresh[i],fresh[j]]=[fresh[j],fresh[i]];}bag.push(...fresh);}
  return bag.splice(bag.findIndex(t=>!not.includes(t)),1)[0];
 };
 return SQUAD.sizes[tier].map((n,i)=>{const typed=[];while(typed.length<SQUAD.typed[tier][i])typed.push(draw(typed));
  const all=[...Array(n-typed.length).fill("bear"),...typed];
  // The first group's ordinary bears come first, and so do a calm world's; any other comes in any order, a Panda at its
  // head as often as not.
  if(i>0&&tier>0)for(let k=n-1;k>0;k--){const j=Math.floor(own()*(k+1));[all[k],all[j]]=[all[j],all[k]];}
  return all;});
}
// A landing's bears before any has come. Where each comes in is drawn from rand, as it always was; what each is, from a
// seed of its own.
function packOf(rand,seed,tier){
 const plan=planOf(seed,tier);
 return {rand,next:null,come:0,bears:[],bulls:[],plan,total:plan.reduce((n,g)=>n+g.length,0),group:0,out:0,lead:null,
  squads:plan.map(g=>({size:g.length,left:g.length})),from:null,beats:0,ticks:0,lobs:[],thrown:0};
}
// The next bear of the group: the first from anywhere round the pilot (Ground.prowler), the rest from about the same way.
function arrives(v,pad,pack,w,tier){
 const type=pack.plan[pack.group][pack.out],id=++pack.come,S=SQUAD,[near,far]=P.from;let rand=pack.rand;
 if(pack.group>0||pack.out>0){
  const way=pack.out>0&&pack.lead?Math.atan2(pack.lead.z-w.z,pack.lead.x-w.x):null;let n=0;
  // Ground.prowler draws the way round first and how far off second, for each place it tries, so both are bent here.
  rand=()=>{const u=pack.rand();return n++%2?pack.group>0?(S.in[0]+u*(S.in[1]-S.in[0])-near)/(far-near):u:way===null?u:(((way+(u-.5)*S.spread[tier])/TAU)%1+1)%1;};
 }
 const b=Ground.prowler(v,pad,w,rand,id);
 if(type!=="bear")b.type=type;
 b.squad=pack.group;b.phase="come";b.left=0;b.rest=0;b.slot=false;
 // Out of step with one another, by how many have come.
 b.weave=pack.group>0?1+id*7:0;
 if(pack.out===0)pack.lead={x:b.x,z:b.z};
 pack.bears.push(b);return b;
}

// The attacks under way: the bears with leave to attack, and the ice in the air. One more bear gets leave only while
// there are fewer than the tier allows.
function attacks(pack){
 let n=0;for(const b of pack.bears)if(b.slot&&!(b.dazed>0)&&!b.turned)n++;
 for(const l of pack.lobs)if(!l.struck)n++;
 return n;
}
function leave(pack,b,tier){if(b.slot)return true;if(attacks(pack)>=SQUAD.attack[tier])return false;b.slot=true;return true;}
// Whether a bear that has come within reach of the pilot swipes: a Polar never does, nor a Grizzly while it rears, nor a
// Panda with the pilot behind it; and it needs leave to attack.
function swipes(pack,b,w,tier){
 if(b.type==="polar"||b.phase==="rear")return false;
 if(b.type==="panda"&&Math.abs(turnBetween(b.yaw,Math.atan2(w.x-b.x,-(w.z-b.z))))>PANDA.swipe)return false;
 return leave(pack,b,tier);
}
// How many hits from the sidearm turn a bear, where an ordinary one takes this many.
const hits=(b,most)=>b.type==="grizzly"?(b.dazed>0?1:GRIZZLY.hits):most;
// Whether a Panda's shield is between it and something coming at it this way across the ground. Dazed, it's down.
function shielded(b,dx,dz){
 if(b.type!=="panda"||b.dazed>0)return false;const d=Math.hypot(dx,dz);if(d<1e-9)return false;
 return (dx*Math.sin(b.yaw)-dz*Math.cos(b.yaw))/d<-Math.cos(PANDA.front);
}
// How fast the cutter's beam works on a bear, as a share of its usual pace.
const beam=(b,w)=>shielded(b,b.x-w.x,b.z-w.z)?PANDA.beam:1;

// How far a Grizzly can run this way before the ship, a big rock or the city stops it, up to most.
function clearRun(v,pad,b,ux,uz,most){
 const step=.2,R=P.r-.05;
 for(let d=step;d<most;d+=step){
  const x=b.x+ux*d,z=b.z+uz*d;
  if(Ground.gapAt(pad,x,z)<R||v.rocks.some(k=>k.solid&&Math.hypot(x-k.x,z-k.z)<k.r+R)||(v.blocks&&Ground.pushOut(v.blocks,x,z,R)))return d-step;
 }
 return most;
}
// A bear with no leave to attack, or resting: up to this far from the pilot, then round them, facing them.
function holdOff(v,pad,b,to,dt,speed,at){
 const dx=to.x-b.x,dz=to.z-b.z,d=Math.hypot(dx,dz);
 if(d>at+.25||d<1e-6){Ground.prowl(v,pad,b,to,dt,speed,at);return;}
 const s=b.side||1;Ground.stride(v,pad,b,-dz/d*s,dx/d*s,speed*.5*dt);b.yaw=Math.atan2(to.x-b.x,-(to.z-b.z));
}
const weaving={x:0,z:0};
// Move a bear for part of a step, between two ticks of its clock, with the pilot where they are as it begins.
function move(v,pad,pack,b,to,dt,tier){
 let left=dt;
 for(const k of ["dazed","flinch"])if(b[k]>0){const t=Math.min(left,b[k]);Ground.prowl(v,pad,b,to,t,0);left-=t;if(b[k]<1e-9)b[k]=0;if(left<=1e-9)return;}
 const speed=P.speed[tier]*(PACE[b.type]||1);
 if(b.phase==="rear"||b.phase==="wind")return;
 if(b.phase==="charge"){
  const go=Math.min(GRIZZLY.speed[tier]*left,Math.max(0,b.run-b.ran));b.x+=b.ux*go;b.z+=b.uz*go;b.ran+=go;b.bound+=go/1.4;b.y=Ground.height(v,b.x,b.z);return;
 }
 const dx=to.x-b.x,dz=to.z-b.z,d=Math.hypot(dx,dz);
 if(b.type==="panda"){
  const gap=turnBetween(b.yaw,Math.atan2(dx,-dz));b.yaw+=Math.sign(gap)*Math.min(Math.abs(gap),PANDA.turn*left);
  const stop=b.slot?P.reach*.6:SQUAD.hold,go=Math.min(speed*left,Math.max(0,d-stop));
  if(Math.abs(gap)<PANDA.walk&&go>0){const yaw=b.yaw;Ground.stride(v,pad,b,Math.sin(yaw),-Math.cos(yaw),go);b.yaw=yaw;}
  return;
 }
 if(b.type==="polar"){
  if(b.flee&&d>1e-6){
   let ux=-dx/d,uz=-dz/d;const out=Math.hypot(b.x,b.z);
   // In the valley it keeps to the floor: at its edge it runs round it, the way that leads away from the pilot.
   if(out>Ground.VALLEY.floor-1&&out<Ground.VALLEY.edge&&ux*b.x+uz*b.z>0){let tx=-b.z/out,tz=b.x/out;if(tx*ux+tz*uz<0){tx=-tx;tz=-tz;}ux=tx;uz=tz;}
   Ground.stride(v,pad,b,ux,uz,speed*left);
  }else if(d>POLAR.far)Ground.prowl(v,pad,b,to,left,speed,POLAR.far-1);
  else if(b.rest>0&&d>1e-6){const s=b.side||1;Ground.stride(v,pad,b,-dz/d*s,dx/d*s,speed*POLAR.strafe*left);b.yaw=Math.atan2(to.x-b.x,-(to.z-b.z));}
  else b.yaw=Math.atan2(dx,-dz);
  return;
 }
 // A pilot who walks right up to one holding off is fair game, if there's leave to attack.
 if(b.weave&&d>WEAVE.beyond){
  const s=Math.floor((pack.ticks+b.weave)/ticks(WEAVE.time))%2?1:-1,a=Math.atan2(dx,-dz)+s*WEAVE.by;
  weaving.x=b.x+Math.sin(a)*d;weaving.z=b.z-Math.cos(a)*d;Ground.prowl(v,pad,b,weaving,left,speed,0);return;
 }
 if(b.slot||d<P.reach+1&&leave(pack,b,tier))Ground.prowl(v,pad,b,to,left,speed);
 else holdOff(v,pad,b,to,left,speed,SQUAD.hold);
}
// A tick of the bears' clock, at this moment, with the pilot here and going this fast: each bear that isn't dazed goes on
// with what it's doing, or starts something new. Every attack is said as it begins, well before it can land.
function think(v,pad,pack,w,vx,vz,tier,at,events){
 for(const b of pack.bears){
  if(b.turned)continue;
  if(b.dazed>0){if(b.phase==="charge")b.rest=ticks(GRIZZLY.rest);b.phase="come";b.slot=false;b.flee=false;continue;}
  const dx=w.x-b.x,dz=w.z-b.z,d=Math.hypot(dx,dz),face=Math.atan2(dx,-dz);
  if(b.rest>0)b.rest--;
  if(b.phase==="rear"){
   b.left--;
   if(b.left>=ticks(GRIZZLY.lock)){b.yaw=face;b.ux=Math.sin(face);b.uz=-Math.cos(face);b.locked=false;
    if(b.left===ticks(GRIZZLY.lock)){const want=Math.min(GRIZZLY.most,d+GRIZZLY.past);b.run=clearRun(v,pad,b,b.ux,b.uz,want);b.crash=b.run<want;b.locked=true;}}
   if(b.left<=0){b.phase="charge";b.ran=0;events.push({kind:"charge",bear:b.id});}
   continue;
  }
  if(b.phase==="charge"){
   if(b.ran>=b.run-1e-9){b.phase="come";b.slot=false;b.rest=ticks(GRIZZLY.rest);b.dazed=b.crash?GRIZZLY.crash:GRIZZLY.miss;b.vx=b.vz=0;b.flinch=0;
    events.push({kind:"dazed",bear:b.id,rock:b.crash});}
   continue;
  }
  if(b.phase==="wind"){
   b.yaw=face;b.left--;
   if(d<POLAR.shy){b.phase="come";b.slot=false;b.flee=true;b.rest=ticks(1.5);continue;}
   if(b.left>0)continue;
   const fast=Math.hypot(vx,vz),go=fast>1e-6?Math.min(POLAR.ahead,fast*POLAR.lead)/fast:0,x=w.x+vx*go,z=w.z+vz*go;
   pack.lobs.push({id:"ice"+(++pack.thrown),ice:true,bear:b.id,from:at,at:at+POLAR.air,fx:b.x,fy:b.y+2.4,fz:b.z,x,y:Ground.height(v,x,z),z,r:POLAR.r,struck:false,hit:false});
   b.phase="come";b.slot=false;b.rest=ticks(POLAR.rest[tier]);b.side=-(b.side||1);events.push({kind:"lob",bear:b.id});
   continue;
  }
  if(b.type==="polar"){
   b.flee=d<POLAR.near||!!b.flee&&d<POLAR.clear;
   if(b.flee||b.rest>0||d>POLAR.reach||b.flinch>0)continue;
   let ice=0;for(const l of pack.lobs)if(!l.struck)ice++;for(const o of pack.bears)if(o.phase==="wind"&&!o.turned&&!(o.dazed>0))ice++;
   if(ice<SQUAD.ice[tier]&&leave(pack,b,tier)){b.phase="wind";b.left=ticks(POLAR.wind);b.yaw=face;events.push({kind:"winds",bear:b.id});}
   continue;
  }
  if(b.type==="grizzly"&&!(b.rest>0)&&!(b.flinch>0)&&d>=GRIZZLY.near&&d<=GRIZZLY.far&&clearRun(v,pad,b,dx/d,dz/d,GRIZZLY.least)>=GRIZZLY.least&&leave(pack,b,tier)){
   b.phase="rear";b.left=ticks(GRIZZLY.rear[tier]);b.locked=false;b.yaw=face;b.ux=dx/d;b.uz=dz/d;b.run=0;b.ran=0;events.push({kind:"rears",bear:b.id});
   continue;
  }
  if(b.slot&&d>SQUAD.off)b.slot=false;
  if(!b.slot&&d<=SQUAD.from&&leave(pack,b,tier)&&!(pack.ticks-b.told<ticks(2))){b.told=pack.ticks;events.push({kind:"closing",bear:b.id,...(b.type?{type:b.type}:{})});}
 }
}
// Where a lump of ice is at a moment, from the Polar's paws up and over to the middle of its ring.
function iceAt(l,t,out={}){
 const k=Math.max(0,Math.min(1,(t-l.from)/(l.at-l.from))),far=Math.hypot(l.x-l.fx,l.z-l.fz);
 out.x=l.fx+(l.x-l.fx)*k;out.z=l.fz+(l.z-l.fz)*k;out.y=l.fy+(l.y-l.fy)*k+4*k*(1-k)*(3+far*.2);return out;
}

const api={TICK,BEATS,SQUAD,WEAVE,GRIZZLY,PANDA,POLAR,TYPES,planOf,packOf,arrives,attacks,leave,swipes,hits,shielded,beam,clearRun,move,think,iceAt};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysFoes=api;
})(typeof window!=="undefined"?window:globalThis);
