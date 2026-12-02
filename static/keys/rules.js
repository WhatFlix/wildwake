// No Man's Keys (working title; docs/NO_MANS_KEYS.md): flying the Taurus through the market's galaxy, one step of time
// at a time, with no drawing. The ship turns, climbs and dives, thrusts, boosts (a harder thrust) and brakes, and keeps
// under its top speed. It turns at a steady rate while a key is held, or by the angle a drag on the screen asks for.
// Systems are joined by jump lanes: choose a system a lane leads to and jump, and the ship crosses in a moment. Flying
// close to any star by hand arrives there too, unless the step is asked to keep the ship in its system, as the run asks
// while a mission is under way. A system's world is solid: a jump stops clear of it and the ship can't fly through it.
// Like Bearfall's createGame, it reads and sends nothing.
(function(root){
"use strict";
const World=typeof module!=="undefined"?require("./world.js"):root.SebKeysWorld;
// Speeds are in the galaxy's units a second; turns in radians a second.
const FLY={turn:1.9,climb:1.3,pitchMost:1.15,thrust:70,boostThrust:160,top:95,boostTop:200,drag:.55,brake:3};
// A jump lasts longer for a longer lane, within these bounds, and ends this far from the star.
const JUMP={base:.9,perUnit:.0016,most:2.6,arrive:34};
// Flying by hand within this distance of a star arrives at its system.
const ARRIVE=30;
// The ship keeps this far from a world's surface, and a jump ends at least this far from it.
const CLEAR={fly:3,jump:8};

const forward=(yaw,pitch)=>({x:Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:-Math.cos(yaw)*Math.cos(pitch)});
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;

// A place to stop near a system: if it would be inside or against the system's world, it is lifted above the world.
// A place by a star, kept clear of every other star's arrival distance, so a run started or a jump ended there never
// arrives somewhere else at once: turned round the star, a twelfth of a turn at a time, till it's clear, then raised if
// none is.
// Each place tried is first set clear of the star's own world, as a place by a star always is (clearOf).
function clearOfStars(point,star,galaxy,world){
 const others=galaxy.systems.filter(o=>o.index!==star.index),clear=p=>others.every(o=>Math.hypot(o.x-p.x,o.y-p.y,o.z-p.z)>=ARRIVE+2);
 const first=clearOf({...point},world);if(clear(first))return first;
 const dx=point.x-star.x,dz=point.z-star.z;
 for(let k=1;k<12;k++){const a=k*Math.PI/6,c=Math.cos(a),s=Math.sin(a),p=clearOf({x:star.x+dx*c-dz*s,y:point.y,z:star.z+dx*s+dz*c},world);if(clear(p))return p;}
 for(let up=ARRIVE;up<=ARRIVE*4;up+=ARRIVE){const p=clearOf({...point,y:point.y+up},world);if(clear(p))return p;}
 return first;
}
function clearOf(point,world){
 const most=world.r+CLEAR.jump,across=Math.hypot(point.x-world.x,point.z-world.z);
 if(Math.hypot(across,point.y-world.y)<most)point.y=world.y+Math.sqrt(Math.max(0,most*most-across*across))+.01;
 return point;
}

// The flight a launch fitting gives (static/keys/parts.js's flight): every handling value there, finite and above
// nothing, or else the standard Taurus. Kept for the whole flight, so a fitting changed mid-run changes nothing.
function flyOf(f){
 if(!f||typeof f!=="object")return Object.freeze({...FLY});
 const out={};for(const k of Object.keys(FLY)){if(!(Number.isFinite(f[k])&&f[k]>0))return Object.freeze({...FLY});out[k]=f[k];}
 return Object.freeze(out);
}
function createFlight({galaxy,at,fly}={}){
 const F=flyOf(fly);
 const start=typeof at==="number"&&galaxy.systems[at]?at:0,home=galaxy.systems[start]||{x:0,y:0,z:0};
 const place=galaxy.systems[start]?clearOfStars({x:home.x,y:home.y+6,z:home.z+JUMP.arrive},home,galaxy,World.worldAt(home)):{x:0,y:6,z:JUMP.arrive};
 const g={galaxy,fly:F,system:start,target:null,time:0,events:[],visited:[start],jump:null,
  ship:{...place,yaw:0,pitch:0,vx:0,vy:0,vz:0,speed:0,thrusting:false,boosting:false}};
 const near=index=>World.neighbours(g.galaxy,index);
 const worlds=new Map(),worldOf=index=>{if(!worlds.has(index))worlds.set(index,World.worldAt(g.galaxy.systems[index]));return worlds.get(index);};
 function arrive(index,how){
  g.system=index;if(!g.visited.includes(index))g.visited.push(index);
  // A choice made from the last system is let go here unless a lane from this one still leads to it.
  if(g.target!==null&&(g.target===index||!near(index).includes(g.target)))g.target=null;
  g.events.push({kind:"arrive",system:index,id:g.galaxy.systems[index].id,how});
 }
 // Choose a system a lane leads to. Anything else is refused, and says why.
 function target(index){
  if(g.jump)return false;
  if(index===null){g.target=null;return true;}
  if(!near(g.system).includes(index)){g.events.push({kind:"refused",system:index,reason:"no-lane"});return false;}
  g.target=index;g.events.push({kind:"target",system:index});return true;
 }
 // The next system along the lanes from here, largest first, and round again.
 function nextTarget(){
  const options=near(g.system).sort((a,b)=>a-b);if(!options.length||g.jump)return null;
  const i=options.indexOf(g.target);target(options[(i+1)%options.length]);return g.target;
 }
 function jump(){
  if(g.jump||g.target===null)return false;
  // Only along a lane from where the ship is now.
  if(!near(g.system).includes(g.target)){const t=g.target;g.target=null;g.events.push({kind:"refused",system:t,reason:"no-lane"});return false;}
  const to=g.galaxy.systems[g.target],s=g.ship,dx=to.x-s.x,dy=to.y-s.y,dz=to.z-s.z,d=Math.hypot(dx,dy,dz)||1;
  const end=clearOfStars({x:to.x-dx/d*JUMP.arrive,y:to.y-dy/d*JUMP.arrive+6,z:to.z-dz/d*JUMP.arrive},to,g.galaxy,worldOf(g.target));
  g.jump={to:g.target,from:{x:s.x,y:s.y,z:s.z},end,t:0,duration:Math.min(JUMP.most,JUMP.base+d*JUMP.perUnit)};
  // Face the way the lane goes.
  s.yaw=Math.atan2(dx,-dz);s.pitch=Math.max(-F.pitchMost,Math.min(F.pitchMost,Math.asin(dy/d)));
  g.events.push({kind:"jump",system:g.target});return true;
 }
 function step(dt,input={},{stay=false}={}){
  dt=Math.max(0,Math.min(.05,dt));g.time+=dt;g.events=[];
  const s=g.ship;
  if(g.jump){
   const j=g.jump;j.t=Math.min(1,j.t+dt/j.duration);const k=ease(j.t);
   s.x=j.from.x+(j.end.x-j.from.x)*k;s.y=j.from.y+(j.end.y-j.from.y)*k;s.z=j.from.z+(j.end.z-j.from.z)*k;
   s.vx=s.vy=s.vz=0;s.speed=0;s.thrusting=s.boosting=false;
   if(j.t>=1){g.jump=null;arrive(j.to,"jump");}
   return g;
  }
  // Keys turn at a steady rate; a drag turns by the angle it asks for (turnBy and climbBy, in radians). A fitting that
  // turns or climbs slower or faster does so for a drag and a controller too, by the same share, so no way of steering
  // gets round what it costs.
  const turnBy=Number.isFinite(input.turnBy)?input.turnBy*F.turn/FLY.turn:0,climbBy=Number.isFinite(input.climbBy)?input.climbBy*F.climb/FLY.climb:0;
  s.yaw+=((input.right?1:0)-(input.left?1:0))*F.turn*dt+turnBy;
  s.pitch=Math.max(-F.pitchMost,Math.min(F.pitchMost,s.pitch+((input.up?1:0)-(input.down?1:0))*F.climb*dt+climbBy));
  s.thrusting=!!(input.thrust||input.boost);s.boosting=!!input.boost;
  if(s.thrusting){const f=forward(s.yaw,s.pitch),a=s.boosting?F.boostThrust:F.thrust;s.vx+=f.x*a*dt;s.vy+=f.y*a*dt;s.vz+=f.z*a*dt;}
  const fade=Math.exp(-(input.brake?F.brake:F.drag)*dt);s.vx*=fade;s.vy*=fade;s.vz*=fade;
  const top=s.boosting?F.boostTop:F.top;let speed=Math.hypot(s.vx,s.vy,s.vz);
  if(speed>top){s.vx*=top/speed;s.vy*=top/speed;s.vz*=top/speed;speed=top;}
  const was={x:s.x,y:s.y,z:s.z};
  s.speed=speed;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;
  // The world is solid. A step that would cross its surface stops where it meets it, however far the step, so even a
  // long frame at top boost speed can't carry the ship through; from the surface, only the part of a step along it
  // counts. The ship then slides along the world rather than into it.
  const w=worldOf(g.system),most=w.r+CLEAR.fly,d={x:s.x-was.x,y:s.y-was.y,z:s.z-was.z},m={x:was.x-w.x,y:was.y-w.y,z:was.z-w.z};
  const a=d.x*d.x+d.y*d.y+d.z*d.z,h=d.x*m.x+d.y*m.y+d.z*m.z,c=m.x*m.x+m.y*m.y+m.z*m.z-most*most;
  if(c>1e-9){
   const room=h*h-a*c;
   if(a>0&&room>=0){const t=(-h-Math.sqrt(room))/a;if(t>=0&&t<=1){s.x=was.x+d.x*t;s.y=was.y+d.y*t;s.z=was.z+d.z*t;}}
  }else{
   const ml=Math.hypot(m.x,m.y,m.z),n=ml>1e-6?{x:m.x/ml,y:m.y/ml,z:m.z/ml}:{x:0,y:1,z:0},into=d.x*n.x+d.y*n.y+d.z*n.z;
   if(into<0){s.x-=n.x*into;s.y-=n.y*into;s.z-=n.z*into;}
  }
  const wx=s.x-w.x,wy=s.y-w.y,wz=s.z-w.z,wd=Math.hypot(wx,wy,wz);
  if(wd<most+1e-6){
   const n=wd>1e-6?{x:wx/wd,y:wy/wd,z:wz/wd}:{x:0,y:1,z:0};
   if(wd<most){s.x=w.x+n.x*most;s.y=w.y+n.y*most;s.z=w.z+n.z*most;}
   const inward=s.vx*n.x+s.vy*n.y+s.vz*n.z;if(inward<0){s.vx-=inward*n.x;s.vy-=inward*n.y;s.vz-=inward*n.z;}
   s.speed=Math.hypot(s.vx,s.vy,s.vz);
  }
  // Close enough to another star, and the ship has arrived there, unless it was asked to stay.
  if(!stay)for(const sys of g.galaxy.systems){
   if(sys.index===g.system)continue;
   if(Math.hypot(sys.x-s.x,sys.y-s.y,sys.z-s.z)<ARRIVE){arrive(sys.index,"flight");break;}
  }
  return g;
 }
 // A market shift swaps in the same galaxy with new storms; where everything is stays the same.
 function setGalaxy(next){g.galaxy=next;}
 return {state:g,step,target,nextTarget,jump,setGalaxy};
}

const api={createFlight,clearOf,forward,FLY,JUMP,ARRIVE,CLEAR};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysRules=api;
})(typeof window!=="undefined"?window:globalThis);
