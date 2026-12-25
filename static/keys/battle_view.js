(function(root){
"use strict";
// Battles on a world, part 2 (docs/BATTLES.md, "Seeing the battle"): what's needed to draw a battle and look at it,
// with no drawing here. Pure, and tested in Node (test_battle_view.cjs):
// - where each soldier of a unit stands: in ranks across its frontage, behind its front, turned to its facing;
// - the commander's camera: it looks down at a point on the field from a distance, round a bearing. It pans across the
//   field, turns about what it looks at and comes closer or goes further, and never leaves the field or goes
//   underground;
// - which unit is under a point on the ground, for looking at one;
// - where each unit is drawn between two steps of the rules, so a march glides at any frame rate;
// - a standing plan for the Starherd, so a battle can be watched before orders are on the controls (part 3).
// static/keys/battle_scene.js draws from these, and static/keys/battle_page.js runs the page.
const Battle=typeof module!=="undefined"?require("./battle.js"):root.SebKeysBattle;
const FIELD=Battle.FIELD,KINDS=Battle.KINDS;

// How far apart soldiers stand, by kind: bulls and walkers need more room, a vehicle or a tower is one figure.
const SPACING={militia:2.6,heavy:3.2,bulls:3.6,rover:0,walkers:2.4,lancers:3,tower:0};
// A unit's ranks: as many files as fit across its frontage, and as many ranks as its soldiers need. The front rank is
// full; the last holds whoever is left, centred. x is across the front (the unit's right is +x) and z is back from it.
function ranks(kind,men){
 const k=KINDS[kind],gap=SPACING[kind]||0;if(!k||!(men>0))return [];
 if(!gap)return [{x:0,z:0}];
 const files=Math.max(1,Math.min(men,Math.floor(k.frontage/gap)+1)),out=[];
 for(let i=0;i<men;i++){
  const rank=Math.floor(i/files),inRank=Math.min(files,men-rank*files),file=i-rank*files;
  out.push({x:(file-(inRank-1)/2)*gap,z:rank*gap});
 }
 return out;
}
// Where each soldier of a unit stands on the field. A unit faces along (sin facing, cos facing), as the rules have it,
// and its ranks stand behind its front. A routed unit's ranks are loose: each soldier a little out of place, the same
// every time for the same unit and soldier.
function soldiers(u,heightAt){
 const fx=Math.sin(u.facing),fz=Math.cos(u.facing),rx=fz,rz=-fx,loose=u.state==="routing"?1.6:u.state==="wavering"?.5:0;
 return ranks(u.kind,u.men).map((p,i)=>{
  const jx=loose?(noise(u.id,i,1)-.5)*2*loose:0,jz=loose?(noise(u.id,i,2)-.5)*2*loose:0;
  const x=u.x+rx*(p.x+jx)-fx*(p.z+jz),z=u.z+rz*(p.x+jx)-fz*(p.z+jz);
  return {x,y:heightAt?heightAt(x,z):0,z,facing:u.facing};
 });
}
function noise(id,i,salt){
 let h=2166136261;for(const ch of String(id)+":"+i+":"+salt)h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;
 h=Math.imul(h^(h>>>15),0x2c1b3c6d);h=Math.imul(h^(h>>>12),0x297a2d39);return ((h^(h>>>15))>>>0)/4294967296;
}
// How much ground a unit covers, for finding it under a finger: half its frontage, and its depth.
function footprint(u){
 const list=ranks(u.kind,u.men),depth=list.length?Math.max(...list.map(p=>p.z)):0;
 return {half:Math.max(4,KINDS[u.kind].frontage/2+2),depth:depth+4};
}
// The unit under a point on the ground, if any: the nearest whose ranks cover it. Units that have left the field aren't
// there to find.
function unitAt(units,x,z){
 let best=null,bd=Infinity;
 for(const u of units){
  if(u.state==="gone")continue;
  const fx=Math.sin(u.facing),fz=Math.cos(u.facing),dx=x-u.x,dz=z-u.z,across=dx*fz-dz*fx,back=-(dx*fx+dz*fz),f=footprint(u);
  if(Math.abs(across)>f.half||back<-4||back>f.depth)continue;
  const d=Math.hypot(dx,dz);if(d<bd){bd=d;best=u;}
 }
 return best;
}

// The order a point on the field gives a unit (part 3): on an enemy still on the field, go for it, as a charge for a unit
// that only fights hand to hand and an attack for one that shoots; on open ground, march there. Friends in the way are
// not a target. (On the page a point on another of your own units chooses it, and never gets this far.)
function orderAt(units,u,x,z){
 const e=unitAt(units.filter(o=>o.side!==u.side),x,z);
 if(e)return {kind:KINDS[u.kind].range===0?"charge":"attack",target:e.id};
 return {kind:"move",x,z};
}
// The Starherd's units in the order they're numbered for the keys: as deployed, left to right, those still on the field.
const commanded=units=>numbered(units).filter(u=>u.state!=="gone");
// Every unit of theirs as deployed, lost ones too, so a unit keeps its number for the whole battle.
const numbered=units=>units.filter(u=>u.side==="starherd");
// The next of them after one (or before it), round and round; the first when none is chosen.
function nextUnit(units,id,step=1){
 const list=commanded(units);if(!list.length)return null;
 const i=list.findIndex(u=>u.id===id);return list[i<0?(step>0?0:list.length-1):(i+step+list.length)%list.length];
}

// Where units are drawn. The rules move them ten times a second and a screen draws more often than that, so each is drawn
// between its last two places, by how far time has run towards the next step: a tenth of a second behind the rules, and
// gliding. `marching` is whether its last step moved it, which holds from one step to the next. sync() is called after
// every step; when more than one has passed since the last call, units are drawn where they are.
function createPlaces(){
 const was=new Map(),now=new Map();let time=null,part=0;
 return {
  sync(battle){
   const s=battle.state;part=clamp(s.left/Battle.TICK,0,1);if(s.time===time)return;
   const next=time!==null&&Math.abs(s.time-time-Battle.TICK)<1e-6;time=s.time;
   for(const u of s.units){const p={x:u.x,z:u.z,facing:u.facing};was.set(u.id,next&&now.get(u.id)||p);now.set(u.id,p);}
  },
  // The unit as it's drawn: everything the rules say of it, at its drawn place.
  at(u){
   const a=was.get(u.id),b=now.get(u.id);if(!a||!b)return {...u,marching:false};
   const turn=Math.atan2(Math.sin(b.facing-a.facing),Math.cos(b.facing-a.facing));
   return {...u,x:a.x+(b.x-a.x)*part,z:a.z+(b.z-a.z)*part,facing:a.facing+turn*part,marching:Math.hypot(b.x-a.x,b.z-a.z)>1e-3};
  }
 };
}

// The commander's camera. It looks at a point on the ground (x, z) from `dist` away, round a bearing (`yaw`: 0 looks up
// the field from the Starherd's edge towards the Hush's), tilted down by `tilt`. Nearer, it tilts flatter, as a
// commander stooping to look along the line; further, it looks down as on a map.
const CAMERA={near:45,far:520,start:230,fov:46,tiltNear:.55,tiltFar:1.05,margin:20,lift:6};
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function createCamera(at={}){
 const c={x:0,z:FIELD.length/2-120,dist:CAMERA.start,yaw:0,...at};
 const keep=()=>{
  c.x=clamp(c.x,-FIELD.half+CAMERA.margin,FIELD.half-CAMERA.margin);c.z=clamp(c.z,-FIELD.length/2+CAMERA.margin,FIELD.length/2-CAMERA.margin);
  c.dist=clamp(c.dist,CAMERA.near,CAMERA.far);c.yaw=Math.atan2(Math.sin(c.yaw),Math.cos(c.yaw));return c;
 };
 keep();
 const tilt=()=>{const k=(c.dist-CAMERA.near)/(CAMERA.far-CAMERA.near);return CAMERA.tiltNear+(CAMERA.tiltFar-CAMERA.tiltNear)*k;};
 return {
  state:c,tilt,
  // Pan across the field: right and forward as the commander sees them, so it's the same whichever way they've turned.
  // The further out, the further a push goes, so the field crosses the screen at the same pace.
  pan(right,forward){
   const k=c.dist/CAMERA.start,fx=-Math.sin(c.yaw),fz=-Math.cos(c.yaw),rx=Math.cos(c.yaw),rz=-Math.sin(c.yaw);
   c.x+=(rx*right+fx*forward)*k;c.z+=(rz*right+fz*forward)*k;keep();
  },
  turn(by){c.yaw+=by;keep();},
  // Closer for less than 1, further for more.
  zoom(by){c.dist*=by;keep();},
  lookAt(x,z){c.x=x;c.z=z;keep();},
  // Stand back far enough to see this much of the field from side to side, on a screen of this shape (its width over
  // its height), as far as the camera may go. A tall phone can't take in a whole line at once, and is left to pan.
  fit(across,aspect){
   const half=Math.tan(CAMERA.fov*Math.PI/360)*Math.max(.2,aspect||1);
   c.dist=across/2/half;keep();return c.dist;
  },
  // Where the camera is and what it looks at, kept above the ground under it.
  eye(heightAt){
   const t=tilt(),flat=Math.cos(t)*c.dist,gy=heightAt?heightAt(c.x,c.z):0;
   const x=c.x+Math.sin(c.yaw)*flat,z=c.z+Math.cos(c.yaw)*flat,ground=heightAt?heightAt(x,z):0;
   return {x,y:Math.max(gy+Math.sin(t)*c.dist,ground+CAMERA.lift),z,target:{x:c.x,y:gy,z:c.z}};
  }
 };
}

// A standing plan for the Starherd, till orders are on the controls: each unit goes for the nearest enemy still on the
// field, the bulls charging once they're close enough to run in, and a routed unit rallies as soon as it may. A unit
// keeps the order it has while its target stands, so the plan never chatters.
const PLAN={charge:90};
function standingPlan(battle){
 const units=battle.state.units,foes=units.filter(u=>u.side==="hush"&&u.state!=="gone"&&u.state!=="routing");
 const given=[];
 for(const u of units){
  if(u.side!=="starherd"||u.state==="gone")continue;
  if(u.state==="routing"){if(battle.order(u.id,{kind:"rally"}))given.push({unit:u.id,kind:"rally"});continue;}
  if(u.engaged||!foes.length)continue;
  let target=null,td=Infinity;for(const e of foes){const d=Math.hypot(e.x-u.x,e.z-u.z);if(d<td){td=d;target=e;}}
  const kind=KINDS[u.kind].range===0?(td<=PLAN.charge?"charge":"move"):"attack";
  if(u.order&&u.order.kind===kind&&u.order.target===target.id)continue;
  if(kind==="move"&&u.order&&u.order.kind==="move"&&Math.hypot(u.order.x-target.x,u.order.z-target.z)<20)continue;
  const o=kind==="move"?{kind,x:target.x,z:target.z}:{kind,target:target.id};
  if(battle.order(u.id,o))given.push({unit:u.id,...o});
 }
 return given;
}

const api={SPACING,CAMERA,PLAN,ranks,soldiers,footprint,unitAt,orderAt,commanded,numbered,nextUnit,createPlaces,createCamera,standingPlan};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysBattleView=api;
})(typeof window!=="undefined"?window:globalThis);
