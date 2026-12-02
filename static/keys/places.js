// No Man's Keys (working title; docs/NO_MANS_KEYS.md, "Wildwake, milestone 2: a world to walk"): the places to find on a
// world. Pure and seeded: where they lie comes from the world's coin id alone, so they're the same places on every
// landing, every run and every device, and nothing here reads a price or a holding (rules 14 to 16).
//
// Each world has one waymark (a standing ring of the Starherd's, for finding your way), two or three veins of its own
// resource, one or two wrecks and one ruin. They lie out in the open country, past the city and never in the valley,
// each well apart from the others the shortest way round the wrap, on ground level enough to stand a thing on.
//
// static/keys/home.js keeps which have been found (and, later, when a vein was dug and a wreck cut); this file only says
// where they are, which is near enough to find, and which to point the compass at.
(function(root){
"use strict";
const World=typeof module!=="undefined"?require("./world.js"):root.SebKeysWorld;
const Ground=typeof module!=="undefined"?require("./ground.js"):root.SebKeysGround;
const TAU=Math.PI*2;
// Where they lie: this far out from the pad (the city ends at 294 metres and the ridges come down by 420), at least this
// far from each other, on ground no steeper than this (as height for length) at its middle and at 32 points round it
// (16 ways round, half way out and this far out), tried this many times each. Between those points the ground isn't
// checked, so a little of it can be steeper. How many of
// each kind a world has, from its own seed. A place is found with the pilot this close across the ground, and the
// waymark is seen from this far, where the haze ends.
const LIE={near:400,far:1100,apart:220,steep:.35,foot:6,tries:48};
const COUNT={waymark:[1,1],vein:[2,3],wreck:[1,2],ruin:[1,1]};
const KINDS=["waymark","vein","wreck","ruin"];
const FIND=14,SEE=700;
// What the cutter gets from a place, and how long till it gives again (docs/NO_MANS_KEYS.md, "Places to find"): a vein,
// 4 of its world's own resource; a wreck, 2 parts. Each then gives nothing for 20 hours. How far round a vein or a wreck
// is, for the cutter's reach.
const WORK={vein:{resource:4,every:20*3600e3,r:2.4},wreck:{parts:2,every:20*3600e3,r:4}};
// Whether a vein or a wreck gives now: never worked, or last worked at least 20 hours before. A time that can't be read
// counts as never.
// A time in the future (kept while the device's clock was wrong) counts as long ago, so a corrected clock never locks
// a place away.
function ready(kind,last,now){
 const w=WORK[kind];if(!w)return false;
 const t=typeof last==="string"?Date.parse(last):NaN;return !Number.isFinite(t)||t>now||now-t>=w.every;
}
// Every place id a world can have, in the order they're laid out: what home.js accepts and nothing else.
const IDS=KINDS.flatMap(k=>Array.from({length:COUNT[k][1]},(_,i)=>COUNT[k][1]>1?k+(i+1):k));

// Where under a place the ground is checked: its middle, and 16 ways round it at half its footprint and at its edge.
const FOOT=[[0,0],...[.5,1].flatMap(k=>Array.from({length:16},(_,i)=>[Math.cos(i*TAU/16)*LIE.foot*k,Math.sin(i*TAU/16)*LIE.foot*k]))];
// The steepest the ground is under a place, at those points.
function steepest(v,x,z){let s=0;for(const [dx,dz] of FOOT)s=Math.max(s,Ground.slope(v,x+dx,z+dz));return s;}
// A world's places, from its valley (Ground.valleyOf), which carries the coin's id and seed. Each is
// {id,kind,x,y,z,turn}: x and z on the world, y the ground under it.
function placesOf(v){
 const own=World.random(World.hash("places:"+String(v&&v.id||""))),out=[];
 for(const kind of KINDS){
  const [least,most]=COUNT[kind],n=least+Math.floor(own()*(most-least+1));
  for(let i=0;i<n;i++){
   const id=most>1?kind+(i+1):kind;let best=null,flattest=Infinity;
   for(let t=0;t<LIE.tries;t++){
    // Spread evenly over the ring's area, so the far side isn't thinner than the near.
    const a=own()*TAU,d=Math.sqrt(LIE.near*LIE.near+own()*(LIE.far*LIE.far-LIE.near*LIE.near)),x=Ground.wrap(Math.cos(a)*d),z=Ground.wrap(Math.sin(a)*d);
    if(out.some(p=>Ground.apart(p,{x,z})<LIE.apart))continue;
    const s=steepest(v,x,z);
    if(s<flattest){flattest=s;best={x,z};}
    if(s<=LIE.steep)break;
   }
   // With nowhere clear (never on a real world: the ring holds far more than seven), the place still lies somewhere.
   if(!best){const a=v.turn+out.length*TAU/IDS.length;best={x:Ground.wrap(Math.cos(a)*LIE.near*1.5),z:Ground.wrap(Math.sin(a)*LIE.near*1.5)};}
   out.push({id,kind,x:best.x,y:Ground.height(v,best.x,best.z),z:best.z,turn:own()*TAU});
  }
 }
 return out;
}
// How far a place is from where the pilot stands, across the ground, the shortest way round the wrap.
const distance=(at,p)=>Ground.apart(at,p);
// The places the pilot is close enough to find now, nearest first.
function within(places,at,reach=FIND){
 return places.map(p=>({p,d:distance(at,p)})).filter(x=>x.d<=reach).sort((a,b)=>a.d-b.d).map(x=>x.p);
}
// What the compass strip points at, from where the pilot stands and faces (yaw, as the walk keeps it: 0 faces -z,
// turning towards +x). Each mark has its kind, which the strip draws as its own shape, the way to it relative to the
// pilot's facing (from -PI to PI, negative to the left), and its distance in metres:
// - the ship, always;
// - the outpost on this world, if there is one;
// - the nearest place not yet found;
// - the waymark, once it's been seen (or found).
// found and seen are sets (or arrays) of place ids.
function compass(o){
 const at=o.at,yaw=o.yaw||0,found=new Set(o.found||[]),seen=new Set(o.seen||[]),marks=[];
 const mark=(kind,id,to)=>{
  const d=Ground.toward(at,to),way=Math.atan2(d.x,-d.z)-yaw;
  marks.push({kind,id,way:Math.atan2(Math.sin(way),Math.cos(way)),distance:Math.hypot(d.x,d.z)});
 };
 if(o.ship)mark("ship","ship",o.ship);
 if(o.outpost)mark("outpost","outpost",o.outpost);
 const places=o.places||[],next=places.filter(p=>!found.has(p.id)).sort((a,b)=>distance(at,a)-distance(at,b))[0];
 if(next)mark("next",next.id,next);
 const way=places.find(p=>p.kind==="waymark");
 if(way&&(seen.has(way.id)||found.has(way.id))&&(!next||next.id!==way.id))mark("waymark",way.id,way);
 return marks;
}
// Whether the pilot can see the waymark from here: within the haze's reach, the shortest way round.
const sees=(at,p)=>distance(at,p)<=SEE;

const api={WORK,ready,steepest,FOOT,LIE,COUNT,KINDS,IDS,FIND,SEE,placesOf,distance,within,compass,sees};
if(typeof module!=="undefined")module.exports=api;
else root.SebKeysPlaces=api;
})(typeof window!=="undefined"?window:globalThis);
