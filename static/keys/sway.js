// Wildwake (docs/WILDWAKE.md): how the Taurus moves about its flight path, for the eye alone.
// The flight (static/keys/rules.js) says where the ship is and where its nose points. This adds what makes it look flown
// rather than placed: it floats a little, never quite repeating; it banks into a turn and rolls level again after, a
// little past and back; its nose leads a climb or a dive, lifts as it speeds up and dips as it slows; it trembles under
// boost; a hit knocks it aside; and its engines' lights flicker, brighter the harder they burn, while their flames
// flicker in length. The scene (static/keys/scene.js) moves the ship's body by this pose; the flight, the aim, the
// crosshair and what a laser hits keep to the path. With reduced motion there's none of it: the ship sits exactly on its
// path and its engines burn steady. Like the rules, it reads and sends nothing.
(function(root){
"use strict";
// Distances are in the galaxy's units and angles in radians, in the ship's own frame: x to its right, y up and z back.
// A roll is positive to the left, and a pitch positive nose up. Waves are lists of [how far, how fast in radians a
// second, where they start].
// The float: slow waves on each axis, at speeds that never line up, so it never quite repeats.
const FLOAT={x:[[.07,.57,.4],[.03,1.63,2.9]],y:[[.13,.83,0],[.05,2.11,1.3],[.025,3.7,2.2]],
 roll:[[.045,.71,2.1],[.018,1.93,.6]],pitch:[[.022,.79,.7],[.01,2.41,1.9]],yaw:[[.012,.53,1.1]]};
// Under boost the ship trembles, quickly and only a little.
const TREMBLE={y:[[.03,31,0],[.015,47,1]],roll:[[.01,37,.5],[.006,53,2]]};
// Leaning: how far the ship rolls into a turn for each radian a second of it, and at most (about 34 degrees); how far its
// nose leads a climb or a dive; and how far it lifts its nose as it speeds up, for each unit a second gained each second,
// or dips it as it slows, and at most.
const LEAN={bank:.26,bankMost:.6,lead:.05,leadMost:.07,lift:.0013,liftMost:.09,dip:.0007,dipMost:.06};
// The lean follows like a spring, a little past and back. A turn is read over about an eighth of a second, so a drag's
// uneven steps don't jerk it, and none is read faster than this.
const SPRING={stiff:42,damp:9},READ=.12,FASTEST=8;
// A hit knocks the ship aside, to one side and up, and it rocks back level on a looser spring.
const KNOCK={kick:2.4,lift:.5,stiff:60,damp:5.5};
// The engines' lights: how bright idling, thrusting and boosting, and their flicker. The flames: their length thrusting
// and boosting (and through a jump), their flicker, and how they breathe in width.
const GLOW={idle:.85,thrust:1.15,boost:1.5,settle:.12,flicker:[[.06,13,.3],[.04,29,1.7],[.03,41,0]]};
const FLAME={thrust:1,boost:1.8,flicker:[[.1,37,0],[.06,61,1]],breathe:[[.05,43,.5]]};
const SWAY={FLOAT,TREMBLE,LEAN,SPRING,READ,FASTEST,KNOCK,GLOW,FLAME};

const waves=(list,t)=>{let v=0;for(const [a,w,p] of list)v+=a*Math.sin(w*t+p);return v;};
const most=(v,m)=>Math.max(-m,Math.min(m,v));
// How far the nose turned between two yaws, the short way round: the flight's yaw keeps counting past a whole turn, and
// a jump sets it afresh.
const turned=(from,to)=>{let d=(to-from)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d;};

function createSway({still=false}={}){
 const s={time:0,last:null,yaw:0,pitch:0,gain:0,boost:0,glow:GLOW.idle,lean:{at:0,v:0},nose:{at:0,v:0},knock:{at:0,v:0},side:1};
 const pose={x:0,y:0,z:0,roll:0,pitch:0,yaw:0,bank:0,glow:GLOW.idle,flame:FLAME.thrust,width:1};
 const spring=(m,want,dt,stiff,damp)=>{m.v+=(stiff*(want-m.at)-damp*m.v)*dt;m.at+=m.v*dt;};
 // One frame: the ship as the flight left it, how long since the last frame (none while the run waits), whether it's
 // jumping, whether it was just hit, and whether the run is a fresh one, which starts the reading afresh. It returns
 // the pose, and never changes the ship. Only a frame that takes time moves anything on, so while the run waits the
 // pose holds exactly as it was.
 function step(ship,dt,{jumping=false,hit=false,fresh=false}={}){
  const level=ship.boosting?GLOW.boost:ship.thrusting?GLOW.thrust:GLOW.idle,length=ship.boosting||jumping?FLAME.boost:FLAME.thrust;
  if(still){pose.glow=level;pose.flame=length;return pose;}
  if(fresh||!s.last){s.last={yaw:ship.yaw,pitch:ship.pitch,speed:ship.speed};s.yaw=s.pitch=s.gain=0;s.lean.at=s.lean.v=s.nose.at=s.nose.v=s.knock.at=s.knock.v=0;}
  if(dt>0){
   s.time+=dt;const k=1-Math.exp(-dt/READ);
   // Nothing is read through a jump, which turns the ship to face its lane at once and carries it without speed.
   const yaw=jumping?0:most(turned(s.last.yaw,ship.yaw)/dt,FASTEST),pitch=jumping?0:most((ship.pitch-s.last.pitch)/dt,FASTEST),
    gain=jumping?0:(ship.speed-s.last.speed)/dt;
   s.last.yaw=ship.yaw;s.last.pitch=ship.pitch;s.last.speed=ship.speed;
   s.yaw+=(yaw-s.yaw)*k;s.pitch+=(pitch-s.pitch)*k;s.gain+=(gain-s.gain)*k;
   // A turn to the right banks it right, and the nose leads a climb and lifts as the ship speeds up.
   const lift=s.gain>0?Math.min(LEAN.liftMost,s.gain*LEAN.lift):Math.max(-LEAN.dipMost,s.gain*LEAN.dip);
   spring(s.lean,-most(s.yaw*LEAN.bank,LEAN.bankMost),dt,SPRING.stiff,SPRING.damp);
   spring(s.nose,most(s.pitch*LEAN.lead,LEAN.leadMost)+lift,dt,SPRING.stiff,SPRING.damp);
   if(hit){s.knock.v+=KNOCK.kick*s.side;s.side=-s.side;}
   spring(s.knock,0,dt,KNOCK.stiff,KNOCK.damp);
   s.boost+=((ship.boosting?1:0)-s.boost)*(1-Math.exp(-dt/.15));s.glow+=(level-s.glow)*(1-Math.exp(-dt/GLOW.settle));
  }
  const t=s.time;
  pose.x=waves(FLOAT.x,t);pose.y=waves(FLOAT.y,t)+s.boost*waves(TREMBLE.y,t)+Math.abs(s.knock.at)*KNOCK.lift;pose.z=0;
  pose.bank=s.lean.at;pose.roll=waves(FLOAT.roll,t)+s.lean.at+s.knock.at+s.boost*waves(TREMBLE.roll,t);
  pose.pitch=waves(FLOAT.pitch,t)+s.nose.at;pose.yaw=waves(FLOAT.yaw,t);
  pose.glow=s.glow*(1+waves(GLOW.flicker,t));pose.flame=length*(1+waves(FLAME.flicker,t));pose.width=1+waves(FLAME.breathe,t);
  return pose;
 }
 return {step,pose};
}

// How hard the view shakes: a hit's shake as it dies away, or the landing dive's by its heat, from 0 to 1, whichever is
// more. The dive's heat holds while the run waits (a frame that takes no time), so its shake stops till the run goes on.
const DIVE_SHAKE=.45;
const shaking=(hit,heat,dt)=>Math.max(hit,dt>0?heat*DIVE_SHAKE:0);

const api={createSway,turned,shaking,SWAY};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysSway=api;
})(typeof window!=="undefined"?window:globalThis);
