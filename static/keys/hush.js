// Wildwake (docs/PLAN.md, "The aliens: the Hush"): pure rules for a Hush shoal in space.
//
// The Hush are a silent, crystalline people from beyond the galaxy's dark dust lanes. Their ships are grown from glass
// and light, with no engines anyone can hear; radios go quiet when they are near. A shoal fights by splitting and
// recombining: a struck prism splits into two fast darting shards, and loose shards drift back together to fuse into a
// prism again if left alone. Their weapons are refracting light lances that bend through a neighbouring crystal or
// relay point before striking, and crystal growth that clings to a nearby ship and slows it until boost shakes it free.
// Their weakness is resonance: their glass rings at one note, and the Taurus's warm light shatters a ringing prism
// outright without letting it split — once tuned in the story, a single strike sets any prism ringing.
//
// Pure and deterministic: zero DOM, reads and sends nothing, pays game points only.
(function(root){
"use strict";
const World=typeof module!=="undefined"?require("./world.js"):root.SebKeysWorld;
const TAU=Math.PI*2;

const SHOAL={
 prisms:{0:3,1:3,2:4,3:4,4:5},
 prism:{r:2.8,hp:3,speed:12,orbit:42,split:2},
 shard:{r:1.5,hp:1,speed:22,orbit:34},
 recombine:{after:5.5,range:18,pull:18,snap:5.2},
 resonance:{window:1.25,ringTime:2.4},
 lance:{every:3.6,first:2.2,charge:1.1,fire:.34,range:118,bend:15,hit:2.6,reach:135},
 frost:{lance:.65,grazeRange:10.5,grazeRate:.34,decay:.24,boostDecay:1.05,slow:.45},
 points:{shard:120,prism:160,shatter:260,reward:450,perLevel:120},
 anchor:{out:56,lift:10,clear:36}
};

const sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
const len=v=>Math.hypot(v.x,v.y,v.z);
const unit=v=>{const d=len(v)||1;return {x:v.x/d,y:v.y/d,z:v.z/d};};
const cross=(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

// Shortest distance from point p to line segment a-b.
function segmentDist(p,a,b){
 const ab=sub(b,a),ab2=ab.x*ab.x+ab.y*ab.y+ab.z*ab.z;
 if(ab2<=1e-9)return len(sub(p,a));
 const ap=sub(p,a),t=clamp((ap.x*ab.x+ap.y*ab.y+ap.z*ab.z)/ab2,0,1);
 return Math.hypot(p.x-(a.x+ab.x*t),p.y-(a.y+ab.y*t),p.z-(a.z+ab.z*t));
}

// One silent system in each run where a Hush shoal waits: picked from the run's seed alone, never the core, a quiet
// port or an uncharted system, and distinct from another reserved world (such as a Whale's) when any other exists.
// Never depends on how far or which way weather moved.
function hushWorld(galaxy,seed,excludeId=null){
 const all=(galaxy&&Array.isArray(galaxy.systems)?galaxy.systems:[]).filter(s=>s.index!==0&&s.storm&&!s.port&&!s.uncharted);
 if(!all.length)return null;
 const pool=excludeId&&all.length>1?all.filter(s=>s.id!==excludeId):all;
 const r=World.random(World.hash("hush:"+(seed>>>0)));
 return pool[Math.floor(r()*pool.length)].id;
}

// Pick the shoal's anchor point out from the world on its night/flank side, clear of every star.
function anchorFor(sys,R,others=[]){
 const w=World.worldAt(sys),away=unit({x:w.x-sys.x,y:0,z:w.z-sys.z});
 const stars=[sys,...others.filter(o=>o&&o!==sys)],A=SHOAL.anchor;
 let out=away,centre={x:w.x+away.x*(w.r+A.out),y:w.y,z:w.z+away.z*(w.r+A.out)};
 for(let k=0;k<24;k++){
  const far=w.r+A.out*(1+Math.floor(k/12)*.4),turn=(R()-.5)*TAU,c=Math.cos(turn),s=Math.sin(turn);
  out={x:away.x*c-away.z*s,y:0,z:away.x*s+away.z*c};
  centre={x:w.x+out.x*far,y:w.y+(R()-.5)*2*A.lift,z:w.z+out.z*far};
  if(stars.every(o=>Math.hypot(centre.x-o.x,centre.y-o.y,centre.z-o.z)>World.starRadius(o)+A.clear))break;
 }
 return centre;
}

function makeUnit(id,kind,at,R,t=0){
 const spec=kind==="prism"?SHOAL.prism:SHOAL.shard;
 return {
  id,kind,x:at.x,y:at.y,z:at.z,fx:at.x,fy:at.y,fz:at.z,vx:0,vy:0,vz:0,
  r:spec.r,hp:spec.hp,maxHp:spec.hp,speed:spec.speed,
  phase:R()*TAU,orbitAngle:R()*TAU,orbitTilt:(R()-.5)*.7,
  born:t,lastHit:-99,ringing:0,nextLance:kind==="prism"?t+SHOAL.lance.first+R()*SHOAL.lance.every:Infinity
 };
}

function createShoal(sys,seed,others=[],{tuned=false,time=0}={}){
 const R=World.random((seed^0x6d2b79f5)>>>0);
 const level=sys&&sys.storm?sys.storm.level:0;
 const count=SHOAL.prisms[level]||3;
 const anchor=anchorFor(sys,R,others);
 const units=[];
 let nextId=1;
 for(let i=0;i<count;i++){
  const a=i/count*TAU+R()*.35,rad=16+R()*10,up=(R()-.5)*12;
  const u=makeUnit(nextId++,"prism",{x:anchor.x+Math.cos(a)*rad,y:anchor.y+up,z:anchor.z+Math.sin(a)*rad},R,time);
  u.orbitAngle=a;
  u.nextLance=time+SHOAL.lance.first+i*1.15+R()*.6;
  units.push(u);
 }
 return {
  anchor,units,lances:[],frost:0,quiet:true,tuned:tuned===true,nextId,rand:R,
  prismsStart:count,splits:0,recombined:0,shattered:0,broken:0
 };
}

// Compute the crooked refraction relay point for a prism's light lance: bends through a nearby crystal unit if one sits
// off-axis, or through a floating refraction node offset laterally from the line to the ship.
function relayFor(shoal,shooter,ship){
 const to=sub(ship,shooter),d=len(to)||1,dir={x:to.x/d,y:to.y/d,z:to.z/d};
 let best=null,bestScore=Infinity;
 for(const u of shoal.units){
  if(u.id===shooter.id)continue;
  const v=sub(u,shooter),du=len(v);if(du<6||du>d*.92)continue;
  const along=(v.x*dir.x+v.y*dir.y+v.z*dir.z)/du;
  if(along<.25||along>.94)continue;
  const off=Math.abs(du-d*.5);
  if(off<bestScore){bestScore=off;best=u;}
 }
 if(best)return {x:best.x,y:best.y,z:best.z,unit:best.id};
 const side=unit(Math.abs(dir.y)>.9?cross(dir,{x:1,y:0,z:0}):cross(dir,{x:0,y:1,z:0}));
 const sign=shoal.rand()<.5?1:-1,mid={x:shooter.x+dir.x*d*.48,y:shooter.y+dir.y*d*.48,z:shooter.z+dir.z*d*.48};
 return {x:mid.x+side.x*SHOAL.lance.bend*sign,y:mid.y+side.y*SHOAL.lance.bend*sign+(shoal.rand()-.5)*6,z:mid.z+side.z*SHOAL.lance.bend*sign,unit:null};
}

// Apply a single laser strike to a prism or shard in the shoal.
// Returns an outcome object so fight.js can score, spark and emit events without duplicating rules.
function hitUnit(shoal,u,t){
 const idx=shoal.units.indexOf(u);if(idx<0)return null;
 const res=SHOAL.resonance;
 const rapid=t-u.lastHit<=res.window;
 u.lastHit=t;
 if(u.kind==="prism"){
  const wasRinging=u.ringing>0;
  // Tuned light rings a prism on the very first strike; untuned light discovers the resonance on rapid repeat hits.
  if(shoal.tuned||rapid)u.ringing=res.ringTime;
  u.hp--;
  // A ringing prism shatters cleanly once it takes its next resonant hit (2 hits total when tuned, or final hit while ringing).
  const shatters=(wasRinging&&(shoal.tuned||u.hp<=0))||(u.hp<=0&&u.ringing>0&&rapid);
  if(shatters){
   shoal.units.splice(idx,1);
   shoal.shattered++;shoal.broken++;
   shoal.lances=shoal.lances.filter(l=>l.shooter!==u.id);
   return {outcome:"shatter",points:SHOAL.points.shatter,spawned:[],cleared:shoal.units.length===0};
  }
  if(u.hp<=0){
   // Untuned non-ringing prism splits into two fast darting shards that will try to recombine later.
   shoal.units.splice(idx,1);
   shoal.splits++;shoal.broken++;
   shoal.lances=shoal.lances.filter(l=>l.shooter!==u.id);
   const spawned=[];
   const axis=shoal.rand()*TAU;
   for(let k=0;k<SHOAL.prism.split;k++){
    const a=axis+k*Math.PI,off=3.2;
    const sh=makeUnit(shoal.nextId++,"shard",{x:u.x+Math.cos(a)*off,y:u.y+(k?.8:-.8),z:u.z+Math.sin(a)*off},shoal.rand,t);
    sh.vx=Math.cos(a)*16;sh.vy=(k?4:-4);sh.vz=Math.sin(a)*16;
    sh.orbitAngle=u.orbitAngle+(k?.45:-.45);
    shoal.units.push(sh);spawned.push(sh);
   }
   return {outcome:"split",points:SHOAL.points.prism,spawned,cleared:false};
  }
  return {outcome:u.ringing>0&&!wasRinging?"ring":"hit",points:0,spawned:[],cleared:false};
 }
 // Shard: shatters cleanly in one hit.
 shoal.units.splice(idx,1);
 shoal.broken++;
 return {outcome:"shard",points:SHOAL.points.shard,spawned:[],cleared:shoal.units.length===0};
}

// Advance the shoal by dt seconds at run time t.
function stepShoal(shoal,ship,dt,t,{boosting=false,safe=false,jump=false}={}){
 const events=[],anchor=shoal.anchor,R=SHOAL.recombine,L=SHOAL.lance,F=SHOAL.frost;
 // 1. Move every prism and shard: cohesive shoal orbit, separation, darting weave, and shard recombination drift.
 const shardsReady=shoal.units.filter(u=>u.kind==="shard"&&t-u.born>=R.after);
 const paired=new Set();
 for(const u of shoal.units){
  u.fx=u.x;u.fy=u.y;u.fz=u.z;
  if(u.ringing>0)u.ringing=Math.max(0,u.ringing-dt);
  u.phase+=dt*(u.kind==="shard"?3.4:1.6);
  u.orbitAngle+=dt*(u.kind==="shard"?.55:.28);
  const spec=u.kind==="prism"?SHOAL.prism:SHOAL.shard;
  // Target point on a tilted shoal orbit round the anchor.
  const rad=spec.orbit*(.75+.25*Math.sin(u.phase*.45));
  const goal={
   x:anchor.x+Math.cos(u.orbitAngle)*rad,
   y:anchor.y+Math.sin(u.orbitAngle+u.phase*.25)*14*Math.cos(u.orbitTilt),
   z:anchor.z+Math.sin(u.orbitAngle)*rad
  };
  let wx=goal.x-u.x,wy=goal.y-u.y,wz=goal.z-u.z;
  const gd=Math.hypot(wx,wy,wz)||1;
  wx=wx/gd*spec.speed;wy=wy/gd*spec.speed;wz=wz/gd*spec.speed;
  // Shards dart toward the ship briefly, or seek a partner shard to recombine once their scatter timer finishes.
  if(u.kind==="shard"){
   let partner=null,pd=Infinity;
   if(t-u.born>=R.after){
    for(const o of shardsReady){if(o===u)continue;const d=len(sub(o,u));if(d<pd){pd=d;partner=o;}}
   }
   if(partner&&pd<=R.range*1.8){
    const to=unit(sub(partner,u));
    wx=to.x*R.pull;wy=to.y*R.pull;wz=to.z*R.pull;
   }else if(!jump){
    const toShip=sub(ship,u),sd=len(toShip)||1;
    if(sd<58){
     // Skim past the ship's flanks to seed crystal frost rather than crashing head-on.
     const d=unit(toShip),flank={x:-d.z,y:Math.sin(u.phase)*.35,z:d.x};
     const pull=sd>14?.75:-.35;
     wx=(d.x*pull+flank.x*.85)*spec.speed;wy=(d.y*pull+flank.y*.5)*spec.speed;wz=(d.z*pull+flank.z*.85)*spec.speed;
    }
   }
  }
  // Gentle separation between non-recombining neighbours so the shoal reads cleanly.
  for(const o of shoal.units){
   if(o===u)continue;
   if(u.kind==="shard"&&o.kind==="shard"&&t-u.born>=R.after&&t-o.born>=R.after)continue;
   const gap=sub(u,o),d=len(gap);
   if(d>1e-5&&d<9){const push=(9-d)*2.2/d;wx+=gap.x*push;wy+=gap.y*push;wz+=gap.z*push;}
  }
  const k=1-Math.exp(-dt*2.8);
  u.vx+=(wx-u.vx)*k;u.vy+=(wy-u.vy)*k;u.vz+=(wz-u.vz)*k;
  u.x+=u.vx*dt;u.y+=u.vy*dt;u.z+=u.vz*dt;
 }

 // 2. Recombine pairs of ready shards that have drifted close together.
 for(let i=0;i<shoal.units.length;i++){
  const a=shoal.units[i];
  if(!a||a.kind!=="shard"||t-a.born<R.after||paired.has(a.id))continue;
  for(let j=i+1;j<shoal.units.length;j++){
   const b=shoal.units[j];
   if(!b||b.kind!=="shard"||t-b.born<R.after||paired.has(b.id))continue;
   if(len(sub(a,b))<=R.snap){
    paired.add(a.id);paired.add(b.id);
    const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2};
    const p=makeUnit(shoal.nextId++,"prism",mid,shoal.rand,t);
    p.orbitAngle=a.orbitAngle;
    shoal.units.push(p);
    shoal.recombined++;
    events.push({kind:"recombined",id:p.id,x:mid.x,y:mid.y,z:mid.z});
    break;
   }
  }
 }
 if(paired.size)shoal.units=shoal.units.filter(u=>!paired.has(u.id));

 // 3. Prisms charge and fire refracting light lances.
 if(!jump){
  for(const u of shoal.units){
   if(u.kind!=="prism"||t<u.nextLance)continue;
   const sd=len(sub(ship,u));
   if(sd>L.range){u.nextLance=t+.6;continue;}
   u.nextLance=t+L.every+shoal.rand()*1.4;
   const relay=relayFor(shoal,u,ship);
   const dir=unit(sub(ship,relay));
   const end={x:relay.x+dir.x*L.reach,y:relay.y+dir.y*L.reach,z:relay.z+dir.z*L.reach};
   shoal.lances.push({
    id:shoal.nextId++,shooter:u.id,
    from:{x:u.x,y:u.y,z:u.z},bend:relay,to:end,
    phase:"charge",at:t,until:t+L.charge,hitDone:false
   });
   events.push({kind:"lance",phase:"charge"});
  }
 }

 let lanceHit=false;
 const nextLances=[];
 for(const lc of shoal.lances){
  const shooter=shoal.units.find(u=>u.id===lc.shooter);
  if(shooter)lc.from={x:shooter.x,y:shooter.y,z:shooter.z};
  if(lc.bend.unit){const rel=shoal.units.find(u=>u.id===lc.bend.unit);if(rel){lc.bend.x=rel.x;lc.bend.y=rel.y;lc.bend.z=rel.z;}}
  if(lc.phase==="charge"){
   // Track slightly early in the charge, then lock aim for the final 0.35s so the pilot can dodge cleanly.
   if(lc.until-t>.35&&!jump){
    const dir=unit(sub(ship,lc.bend));
    lc.to={x:lc.bend.x+dir.x*L.reach,y:lc.bend.y+dir.y*L.reach,z:lc.bend.z+dir.z*L.reach};
   }
   if(t>=lc.until){
    if(!shooter)continue;
    lc.phase="fire";lc.at=t;lc.until=t+L.fire;
    events.push({kind:"lance",phase:"fire"});
   }
   nextLances.push(lc);
  }else{
   if(!lc.hitDone&&!safe&&!jump){
    const d1=segmentDist(ship,lc.from,lc.bend),d2=segmentDist(ship,lc.bend,lc.to);
    if(Math.min(d1,d2)<=L.hit){
     lc.hitDone=true;lanceHit=true;
     const before=shoal.frost;
     shoal.frost=clamp(shoal.frost+F.lance,0,1);
     if(before<.15&&shoal.frost>=.15)events.push({kind:"frost",level:+shoal.frost.toFixed(2)});
    }
   }
   if(t<lc.until)nextLances.push(lc);
  }
 }
 shoal.lances=nextLances;

 // 4. Crystal growth on the ship from nearby shards, decaying naturally or shaken off quickly under Boost.
 const wasFrost=shoal.frost;
 let grazed=false;
 if(!jump){
  for(const u of shoal.units){
   if(len(sub(ship,u))<=F.grazeRange+u.r){grazed=true;break;}
  }
 }
 if(grazed&&!boosting)shoal.frost=clamp(shoal.frost+F.grazeRate*dt,0,1);
 else shoal.frost=clamp(shoal.frost-(boosting?F.boostDecay:F.decay)*dt,0,1);
 if(wasFrost<.15&&shoal.frost>=.15)events.push({kind:"frost",level:+shoal.frost.toFixed(2)});
 if(wasFrost>=.15&&shoal.frost<.05)events.push({kind:"thawed"});

 return {events,lanceHit,slow:shoal.frost*F.slow};
}

const api={SHOAL,hushWorld,createShoal,stepShoal,hitUnit,segmentDist};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysHush=api;
})(typeof window!=="undefined"?window:globalThis);
