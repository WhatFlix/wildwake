// No Man's Keys (working title; docs/NO_MANS_KEYS.md, "The rover"): a little six-wheeled rover the Taurus carries in its
// hold (Seb, 13 November: "a little rover to get in and drive around the world … a ramp that lowers it down for you").
// Landed, the pilot calls it out: the ramp at the ship's tail comes down, the rover rolls down it, and the pilot is at
// its wheel. It drives over the world's ground, faster than a walk and up slopes a walk can't take, but it has no jets
// and can't climb a ridge's steepest faces; the rocks, the ship and the city's towers stop it. Pure, in metres and
// seconds, and it reads and sends nothing. It's only a game: the rover is the pilot's, never a coin's.
(function(root){
"use strict";
const Ground=typeof module!=="undefined"?require("./ground.js"):root.SebKeysGround;
// Driving: top speed forwards and back, how quickly it gets going, brakes and coasts to a stop, how fast it turns at full
// lock (and the speed from which it turns that fast; slower, it turns less), the steepest slope it climbs (height for
// length), its size round about (for what it bumps into), how high the driver's eye sits above the ground, and how fast
// a look about with the mouse or the right stick comes back to straight ahead once the rover is moving.
const DRIVE={speed:18,back:6,accel:7,brake:16,coast:2.5,turn:1.5,full:5,climb:1.25,r:1.5,eye:2.1,length:3.4,width:2.1,lookBack:1.6,lookMost:2.6,pitchMost:1};
// The ramp at the ship's tail: how long it takes to come down, and the rover rolls down it; how far behind the ship's
// middle the rover is in the hold and at the ramp's foot, and how high the hold's floor is above the pad; and how near
// the rover the pilot stands to get in.
const RAMP={time:2.2,hold:-2.6,foot:-10.5,high:1.7,reach:3.2};
// How far from the ship the pilot can call the rover out: near enough to see the ramp come down.
const CALL={near:16};
// The rover's scanner, from the seat: it finds a buried cache this far off, where a pilot on foot finds one at 20 metres
// (Ground.BURIED.scan), so a drive about the valley turns one up. Finding it is all: cutting it free is still on foot.
const SCAN={reach:50};
// The rover's bed: a vein dug with the rover parked this near it loads the bed with as much again of the world's
// resource, up to most. It's banked only when the rover comes back this near the ship; climbing aboard with the rover
// further off leaves the load on the world.
const BED={reach:12,home:16,most:12};
// The rover's fittings, built at the carrier's fabricator from what the mines and veins dig (home.js MAKES), each once
// and always on from then: a bigger bed, wide tyres (faster, and up steeper ground) and a long-range scanner.
const KIT={
 rover_bed:{name:"Bigger bed",says:"The rover's bed holds 24 instead of 12.",most:24},
 rover_tyres:{name:"Wide tyres",says:"The rover drives a quarter faster and climbs steeper ground.",speed:23,climb:1.6},
 rover_scanner:{name:"Long-range scanner",says:"From the seat, the scanner finds a buried cache 80 metres off instead of 50.",reach:80}};
// What the rover does with the fittings built (a list of KIT ids; anything else is ignored).
function kitOf(built){
 const on=new Set(Array.isArray(built)?built.filter(id=>Object.prototype.hasOwnProperty.call(KIT,id)):[]);
 return {built:[...on].sort(),most:on.has("rover_bed")?KIT.rover_bed.most:BED.most,speed:on.has("rover_tyres")?KIT.rover_tyres.speed:DRIVE.speed,
  climb:on.has("rover_tyres")?KIT.rover_tyres.climb:DRIVE.climb,reach:on.has("rover_scanner")?KIT.rover_scanner.reach:SCAN.reach};
}
const amount=v=>typeof v==="number"&&Number.isFinite(v)?Math.max(-1,Math.min(1,v)):0;
// A place along the ship, this far ahead of its middle (behind it, if less than 0).
const along=(pad,a)=>({x:Ground.wrap(pad.x+Math.sin(pad.yaw)*a),z:Ground.wrap(pad.z-Math.cos(pad.yaw)*a)});

// The rover in the ship's hold, behind its middle, facing as the ship does: not yet out.
function stowed(pad,kit=kitOf()){
 const at=along(pad,RAMP.hold);
 return {x:at.x,y:pad.y+RAMP.high,z:at.z,yaw:pad.yaw+Math.PI,speed:0,steer:0,look:0,pitch:0,tilt:{ahead:0,aside:0},
  phase:"stowed",since:0,driving:false,bumped:false,driven:0,bed:0,kit};
}
// Where along the ramp the rover is, from 0 in the hold to 1 at its foot, a little after the ramp starts down.
function down(r,now){if(r.phase!=="ramp")return r.phase==="stowed"?0:1;const k=Math.max(0,Math.min(1,(now-r.since)/RAMP.time));return k<.35?0:(k-.35)/.65;}
// The rover's place along the ramp, from the hold back down to the ramp's foot, facing away from the ship.
function onRamp(v,pad,r,now){
 const k=down(r,now),at=along(pad,RAMP.hold+(RAMP.foot-RAMP.hold)*k);r.x=at.x;r.z=at.z;
 const ground=Ground.groundAt(v,r.x,r.z);r.y=(pad.y+RAMP.high)*(1-k)+ground*k;r.yaw=pad.yaw+Math.PI;
 return k;
}
// Call the rover out: the ramp comes down and the rover rolls down it, the pilot at its wheel. Returns why not, or null.
function deploy(v,pad,r,w,now){
 if(r.phase!=="stowed")return "out";
 if(Ground.gap(pad,w)>CALL.near)return "far";
 r.phase="ramp";r.since=now;r.driving=true;onRamp(v,pad,r,now);return null;
}
// Get out beside the rover, on its left; get back in standing near it.
function leave(v,r,w){
 if(!r.driving||r.phase!=="out")return false;
 const left={x:-Math.cos(r.yaw),z:-Math.sin(r.yaw)},x=Ground.wrap(r.x+left.x*(DRIVE.width/2+1)),z=Ground.wrap(r.z+left.z*(DRIVE.width/2+1));
 Object.assign(w,{x,z,y:Ground.groundAt(v,x,z),vx:0,vy:0,vz:0,yaw:r.yaw,pitch:0,ground:true});r.driving=false;r.speed=0;return true;
}
function near(r,w){return r.phase==="out"&&!r.driving&&Ground.apart(r,w)<=DRIVE.width/2+RAMP.reach;}
function enter(r,w){if(!near(r,w))return false;r.driving=true;r.look=0;r.pitch=0;return true;}

// The ground's lean under the rover, along it and across it, from the heights at its ends and sides.
function lean(v,r){
 const fx=Math.sin(r.yaw),fz=-Math.cos(r.yaw),L=DRIVE.length/2,W=DRIVE.width/2;
 const at=(a,s)=>Ground.height(v,r.x+fx*a+Math.cos(r.yaw)*s,r.z+fz*a+Math.sin(r.yaw)*s);
 r.tilt={ahead:Math.atan2(at(L,0)-at(-L,0),2*L),aside:Math.atan2(at(0,W)-at(0,-W),2*W)};
}

// One step of driving. Thrust (or the stick pushed up) drives on, Brake brakes and then backs up; left and right (or the
// stick across) steer, turning more the faster it goes, and back to front when backing. A drag or the right stick looks
// about from the driver's seat, coming back to straight ahead once the rover is moving. Ground too steep stops it, and
// the rocks, the ship and the city's towers push it back. Returns what happened: a bump, the world's edge.
function drive(v,pad,r,input={},dt){
 dt=Math.max(0,Math.min(.05,dt));const events=[];
 if(r.phase!=="out"||!r.driving)return events;
 const stick=input.stick&&typeof input.stick==="object"?input.stick:{};
 const ahead=Math.max(-1,Math.min(1,(input.thrust?1:0)-(input.brake?1:0)+amount(stick.y)));
 const steer=Math.max(-1,Math.min(1,(input.right?1:0)-(input.left?1:0)+(input.sideRight?1:0)-(input.sideLeft?1:0)+amount(stick.x)));
 // The look about from the seat.
 const turnBy=Number.isFinite(input.turnBy)?input.turnBy:0,climbBy=Number.isFinite(input.climbBy)?input.climbBy:0;
 r.look=Math.max(-DRIVE.lookMost,Math.min(DRIVE.lookMost,r.look+turnBy));r.pitch=Math.max(-DRIVE.pitchMost,Math.min(DRIVE.pitchMost,r.pitch+climbBy));
 if(!turnBy&&Math.abs(r.speed)>2){const k=Math.exp(-DRIVE.lookBack*dt);r.look*=k;}
 // Speed: on towards the top speed, braking hard against the way it's going, or coasting to a stop.
 let s=r.speed;const K=r.kit||kitOf();
 if(ahead>0)s=s<0?Math.min(0,s+DRIVE.brake*dt):Math.min(K.speed*ahead,s+DRIVE.accel*dt);
 else if(ahead<0)s=s>0?Math.max(0,s-DRIVE.brake*dt):Math.max(-DRIVE.back*-ahead,s-DRIVE.accel*.6*dt);
 else s=s>0?Math.max(0,s-DRIVE.coast*dt):Math.min(0,s+DRIVE.coast*dt);
 // Steering: a turn as fast as full lock from a little speed, and less below it; back to front backing up.
 r.steer=steer;r.yaw+=steer*DRIVE.turn*Math.min(1,Math.abs(s)/DRIVE.full)*Math.sign(s)*dt;
 const fx=Math.sin(r.yaw),fz=-Math.cos(r.yaw);
 let nx=r.x+fx*s*dt,nz=r.z+fz*s*dt;
 // Ground too steep to drive up stops it where it is.
 const from=Ground.groundAt(v,r.x,r.z),up=Ground.groundAt(v,nx,nz)-from,run=Math.hypot(nx-r.x,nz-r.z);
 if(run>1e-6&&up>K.climb*run+.02){nx=r.x;nz=r.z;if(Math.abs(s)>6)events.push({kind:"bump",what:"slope"});s=0;}
 // The ship, the solid rocks and the city's towers push it back, and it stops against them.
 let hit=null;
 const push=(cx,cz,rad,what)=>{const ox=nx-cx,oz=nz-cz,d=Math.hypot(ox,oz),most=rad+DRIVE.r;if(d>=most)return;
  const ux=d>1e-6?ox/d:1,uz=d>1e-6?oz/d:0;nx=cx+ux*most;nz=cz+uz*most;hit=hit||what;};
 {const p=Ground.hullPoint(pad,nx,nz);push(p.x,p.z,pad.hull.r,"ship");}
 for(const k of v.rocks)if(k.solid)push(k.x,k.z,k.r,"rock");
 {const p=v.blocks&&Ground.pushOut(v.blocks,nx,nz,DRIVE.r,{x:r.x,z:r.z});if(p){nx=p.x;nz=p.z;hit=hit||"tower";}}
 if(hit){if(Math.abs(s)>6)events.push({kind:"bump",what:hit});s*=.2;}
 const moved=Math.hypot(nx-r.x,nz-r.z);
 {const wx=Ground.wrap(nx),wz=Ground.wrap(nz);if(wx!==nx||wz!==nz){events.push({kind:"wrapped",dx:wx-nx,dz:wz-nz});nx=wx;nz=wz;}}
 r.x=nx;r.z=nz;r.y=Ground.groundAt(v,nx,nz);r.speed=s;r.driven+=moved;
 lean(v,r);
 return events;
}
// Each step while the rover is out: down the ramp till it's at the foot, then out on the ground.
function settle(v,pad,r,now){
 if(r.phase!=="ramp")return false;
 if(onRamp(v,pad,r,now)<1-1e-6)return false;
 r.phase="out";r.yaw=pad.yaw+Math.PI;lean(v,r);return true;
}
// The driver's eye: in the seat, looking ahead, about as the look has turned.
function eye(r){return {x:r.x,y:r.y+DRIVE.eye,z:r.z,yaw:r.yaw+r.look,pitch:r.pitch};}
// Put the pilot in the seat: where the pilot is follows the rover, so everything that goes by where the pilot is (the
// cells picked up, the places found, the bears, the lightning) goes by the rover.
function seat(r,w){
 const e=eye(r);Object.assign(w,{x:r.x,z:r.z,y:r.y,yaw:e.yaw,pitch:e.pitch,vx:Math.sin(r.yaw)*r.speed,vz:-Math.cos(r.yaw)*r.speed,vy:0,ground:true});
}

// Where the rover is at the ramp's foot, and which way it faces there: for drawing it there at once with reduced motion.
function foot(v,pad){const at=along(pad,RAMP.foot);return {x:at.x,z:at.z,y:Ground.groundAt(v,at.x,at.z),yaw:pad.yaw+Math.PI};}
const api={DRIVE,RAMP,CALL,SCAN,BED,KIT,kitOf,foot,stowed,deploy,settle,drive,leave,enter,near,eye,seat,down};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysRover=api;
})(typeof window!=="undefined"?window:globalThis);
