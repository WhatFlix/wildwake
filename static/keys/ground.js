// Wildwake (docs/WILDWAKE.md): on the ground. A world's landing valley, the pilot walking about
// it, and the caches lying in it to cut open. Pure and seeded like the rest, in metres, and it reads and sends nothing.
//
// The valley comes from the world's own coin, so it's the same valley in every run. Its floor, about 150 metres out
// from the pad the Taurus lands on, rolls a little, and the world's pattern shapes it: bands become terraces, spots
// craters, swirls dunes and continents mesas. Ridges ring it, and rocks lie about it, the big ones solid enough to
// stand on. The caches come from the run's seed, the system and the try, spread round the floor.
//
// The pilot walks with Thrust and backs away with Brake, or walks any way at all with the stick (on a touch screen, or A
// and D for sideways), turns and looks about with the arrows or a drag, hops on the suit's jets with Boost while they
// have fuel, and works the cutter with Fire. Jets that run dry light again only once
// Boost is let go, or once they're full. Ground too steep to walk up can't be climbed on foot at all, not even across
// it; the jets carry the pilot over it. A slope too steep to walk up needs the
// jets; the rocks and the ship are solid. Held on a cache in reach for a second, the cutter opens it. Back at the
// ship's hatch, by the ladder on its left, once the pilot has been away from the ship, the pilot climbs aboard; walking
// past the ship anywhere else doesn't.
//
// The weather goes by the storm's size, never which way the coin moved. On a breezy or stormy world, gusts push the
// pilot about, harder in the air. On a stormy world lightning strikes near the pilot: a ring glows on the ground where
// it will fall, and a pilot still in it when it falls loses a shield. One more cache lies buried in every valley, off
// the radar till the scanner finds it with the pilot close by; it's a bonus, and the landing doesn't need it.
(function(root){
"use strict";
const World=typeof module!=="undefined"?require("./world.js"):root.SebKeysWorld;
const TAU=Math.PI*2;
// The valley: its floor out to 150 metres, rising to ridges 46 metres high by 215, with a pad 14 metres across the
// middle; how much its floor rolls and its ridges are broken; how many rocks lie about it, none near the pad; and
// where the pilot is stopped, at the ridges' crest.
const VALLEY={floor:150,rim:215,ridge:46,rough:9,roll:2.2,pad:14,blend:10,edge:226,rocks:84,clear:22};
// The whole world (docs/WILDWAKE.md, "Wildwake, milestone 2"): a square this many metres on a side, wrapping at its
// edges, with the valley in its middle. Past the city the ridges' top comes down into the open country between these
// distances from the pad. The passes: this many, cut into the ridges as ramps rising from this far out to this far, a
// street this wide with this much to ease into it either side, each this far round from the others and from the siege
// lander's place on the ridges (static/keys/surface.js draws it).
const OPEN={size:2400,down:{from:300,to:420},pass:{least:2,most:4,from:145,to:260,half:8,ease:10,apart:.8,lander:.35,tries:64}};
// A rock is a lump sunk a quarter of its size into the ground. From this size it's solid: the pilot walks round it, or
// stands on its top, which is this much of its size above its middle, over this much of its width.
const ROCK={sunk:.25,solid:1.1,top:.8,cap:.75,pass:.7};
// Walking, in metres and seconds: speeds forwards, back and sideways, how fast the pilot turns and looks up and down, how quickly
// a walk gets going on the ground and in the air, gravity, the jets' push and speed, their fuel and how fast it comes
// back on the ground, the eye's height, the steepest slope that can be walked up (as height for length), the pilot's
// size, a footstep's length, and how far down a slope a walk keeps to the ground.
const WALK={speed:6,back:3.5,side:4.5,turn:2.2,look:1.5,pitchMost:1.35,grip:9,air:1.4,gravity:7,jet:12,jetSpeed:9,fuel:1.2,refill:.8,
 eye:1.7,climb:.85,r:.45,stride:1.7,snap:1};
// The cutter: how far it reaches, how far round from where the pilot faces, and how long it's held on a cache to open it.
const CUT={reach:5,cone:.6,time:1};
// The caches: their size, how far out from the pad they lie, how far from a rock, and the steepest ground they rest on.
const CACHE={r:.9,near:40,far:135,gap:2.5,steep:.55};
// The level site (Wildwake's outposts): a ring of light on flat ground this far out from the pad, this wide, this far
// clear of the rocks and the ship, on ground no steeper than this, tried this many times. The parts an outpost's pad and
// beacon take from the run's hold.
// The most outposts a device keeps; with that many built, the ring takes no parts.
const SITE={near:22,far:36,r:3,clear:3,steep:.2,tries:64,parts:4,most:64};
// The Taurus on its pad: the hatch on its left, by the cockpit, where the pilot climbs down and back in; how near the
// hatch the pilot comes to climb aboard, and how far from the ship the pilot has to have been first; and its hull, a
// rounded shape along its length with no hollows to get caught in, which the pilot can't walk through.
const PAD={hatch:{side:3.4,along:1.6},board:2,away:6,hull:{from:-4.6,to:4.6,r:2.6}};
// The weather. Gusts push the pilot up to this hard, in metres a second each second, on a calm, breezy or stormy world,
// and this many times as hard in the air; they swing slowly about their way and come and go. Lightning strikes on a
// stormy world: first this long after the pilot is out, then every so often, give or take a little. Its ring glows this
// long before it falls, and is this wide. One strike in this many is aimed where the pilot stands; the rest fall this
// far away. A pilot this high above the ring is clear of it.
const WEATHER={gust:{push:[0,3,4,5],air:2,swing:.9,turn:.05,beat:.31},strike:{first:8,every:10,jitter:2,warn:1.8,r:3.5,aimed:.5,near:7,far:16,high:2.5}};
// The buried cache: how far out from the pad it lies, how far from the other caches, how close the pilot comes before
// the scanner finds it, and the parts and points it holds.
const BURIED={near:55,far:130,apart:25,scan:20,parts:2,points:100};
// Bears on foot, by the storm level (calm, breezy, stormy): the first comes this long after the pilot is out, and the
// next this long after the one before, while fewer than this many are about, till this many have come in all. They
// bound along at this speed, slower than the pilot walks. Each comes in from this far away, and never nearer than this.
// A bear is this wide; it reaches the pilot this close, unless the pilot is this high above its feet, and swipes; then
// it's thrown back this far and stays dazed this long. The cutter's beam reaches a bear this far away and this far
// round from where the pilot faces; held on it this long, it turns the bear into a bull, for these points, which runs
// off at this speed for this long. Provisional numbers, till Gemini's tables come in.
const PROWL={first:6,every:[10,8,6,5],most:[1,2,3,4],all:[2,4,6,8],speed:[3.2,3.8,4.4,4.8],from:[45,80],near:30,r:.8,reach:1.5,high:1.6,
 back:6,daze:2.5,beam:12,cone:.35,hold:.6,points:50,run:6,life:3};
// What the cutter's beam does to a bear, as it is: how far it reaches, how far round from where the pilot faces, and how
// long it's held on a bear to turn it.
const BEAM={reach:PROWL.beam,cone:PROWL.cone,hold:PROWL.hold};
// Pickups on foot: cells lying about the valley, by the storm level this many, each of its own kind. A cell is this
// wide and floats this high; the pilot picks one up within this distance across the ground and this far above or below
// it. They lie this far out from the pad, this far from a rock, the caches and each other, on ground no steeper than
// this. Three work the cutter: the wide beam reaches round further and turns a bear faster, and the long beam reaches
// further, each for a while; the pulse, once, turns every bear this close at once. Three work the suit: the jet cell
// gives the jets this much fuel, filling this fast, for the rest of the landing; the guard takes the next swipe or
// strike; the scanner finds the buried cache at once. Provisional numbers, till Gemini's tables come in.
const CELL={count:[3,4,5,5],r:.6,float:1.1,take:1.6,high:2,near:25,far:120,gap:6,steep:.55,
 wide:{seconds:20,cone:.7,hold:.35},long:{seconds:20,reach:20},pulse:{reach:10},jets:{fuel:2.4,refill:1.6}};
const CELLS=["wide","long","pulse","jets","guard","scan"];
// The weather's tier by the storm's size (never its direction): calm, breezy and stormy each their own, and severe and
// tempest worlds, landed on only with a heat shield fitted, share the storm tier, the last in each table above: stronger
// gusts, more bears and faster (still slower than the pilot walks), and lightning every this many seconds.
const tier=level=>Math.max(0,Math.min(3,level|0)),STORM_EVERY=7;
// The sidearm's bolts (static/keys/kit.js says what each sidearm fires): they leave this far in front of the pilot's eye,
// and hit a bear whose body is within this distance of its middle: a standing capsule from this low above its feet to
// this high (its middle is `body`), whatever size the bolts are drawn. They shove a bear back this fast for this long
// (a flinch), away along the bolt's way. A sidearm crate lies this far out from the pad, this far from a rock, a cache,
// a cell and the buried cache, on ground no steeper than this, and is picked up as a cell is, walked into.
const SHOT={muzzle:.6,body:1,low:.45,high:1.85,hit:1.2,shove:3.2,flinch:.28};
const CRATE={r:.7,near:30,far:110,gap:6,steep:.45,take:1.8};

const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
// Value noise: a seeded number at each whole point of a grid, eased between them, so the same seed and place always
// give the same ground.
function lattice(seed,i,j){
 let h=(seed^Math.imul(i,0x27d4eb2d)^Math.imul(j,0x165667b1))>>>0;
 h=Math.imul(h^(h>>>15),0x85ebca6b)>>>0;h=Math.imul(h^(h>>>13),0xc2b2ae35)>>>0;
 return ((h^(h>>>16))>>>0)/4294967296;
}
function noise(seed,x,z){
 const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j);
 const a=lattice(seed,i,j),b=lattice(seed,i+1,j),c=lattice(seed,i,j+1),d=lattice(seed,i+1,j+1);
 return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
}
// A few octaves of it, from -1 to 1.
function fbm(seed,x,z,octaves){
 let sum=0,amp=1,norm=0,f=1;
 for(let o=0;o<octaves;o++){sum+=amp*(noise((seed+Math.imul(o,0x9e3779b1))>>>0,x*f,z*f)*2-1);norm+=amp;amp*=.5;f*=2;}
 return sum/norm;
}

// The valley's ground, as it was before the world opened up: kept exactly, so nothing inside the ridges moves but the
// passes.
function valleyHeight(v,x,z){
 const d=Math.hypot(x,z),rise=smooth((d-VALLEY.floor)/(VALLEY.rim-VALLEY.floor)),low=1-rise;
 let h=fbm(v.seed,x/40,z/40,3)*VALLEY.roll;
 if(low>0){
  if(v.pattern===0){
   // Bands: terraces, each a step of 1.7 metres up a short rise, following the lie of the land.
   const n=(fbm(v.seed^0x51ed27,x/70,z/70,2)*.5+.5)*4,step=Math.floor(n);
   h+=(step+smooth((n-step-.82)/.18))*1.7*low;
  }else if(v.pattern===1){
   // Spots: craters, a bowl inside a raised lip.
   for(const c of v.features){
    const k=Math.hypot(x-c.x,z-c.z)/c.r;if(k>1.8)continue;
    h+=((k<1?-c.h*(1-k*k):0)+c.h*.55*Math.exp(-Math.pow((k-1)/.3,2)))*low;
   }
  }else if(v.pattern===2){
   // Swirls: dunes, crests across the wind with a long back and a short face, bending with the land.
   const u=x*Math.cos(v.turn)+z*Math.sin(v.turn)+fbm(v.seed^0x2545f491,x/50,z/50,2)*16;
   h+=Math.pow(.5+.5*Math.sin(u/21*TAU),1.6)*1.6*low;
  }else{
   // Continents: mesas, flat tops on sides too steep to walk up.
   for(const m of v.features){const k=Math.hypot(x-m.x,z-m.z)/m.r;if(k<1)h+=m.h*smooth((1-k)/.12)*low;}
  }
 }
 h+=rise*(VALLEY.ridge+fbm(v.seed^0x68e31da4,x/34,z/34,4)*VALLEY.rough);
 // The pad is flat, and the ground eases into it.
 return h*smooth((d-VALLEY.pad)/VALLEY.blend)||0;
}

// Where a place is on the world, wrapped into the square round the pad; and the shortest way from one place to another
// across it, round the wrap where that's shorter.
const half=OPEN.size/2;
// (A place already on the world is left exactly as it is.)
function wrap(x){return x>=-half&&x<half?x:((x+half)%OPEN.size+OPEN.size)%OPEN.size-half;}
function toward(from,to){return {x:wrap(to.x-from.x),z:wrap(to.z-from.z)};}
function apart(a,b){const d=toward(a,b);return Math.hypot(d.x,d.z);}
// Walking past the world's edge comes round to the other side (docs/WILDWAKE.md, "Wildwake, milestone 2"): the
// pilot's place is wrapped back onto the world, and the step says how far it moved so whatever is with the pilot (bears,
// bulls, lightning, bolts) moves with them. Everything else is read the shortest way round.

// The city's solid parts (static/keys/city.js): each tower's footprint, a box turned as it's drawn (a lattice spire's
// round plinth), its landmark and the rail's pylons, so the pilot and the bears walk round them, never through.
function blocksOf(sys){
 const City=root.SebKeysCity||(typeof module!=="undefined"?require("./city.js"):null);
 if(!City||!City.cityOf)return [];
 const c=City.cityOf(sys),out=[];
 for(const o of c.towers){
  if(c.style==="lattice")out.push({x:o.x,z:o.z,r:o.w*.46});
  else out.push({x:o.x,z:o.z,hw:o.w/2,hd:o.depth/2,turn:o.turn});
 }
 const L=c.landmark;
 if(L.kind==="monolith")out.push({x:L.x,z:L.z,hw:4.5,hd:1.8,turn:-L.a});
 else if(L.kind==="spire")out.push({x:L.x,z:L.z,r:5});
 if(L.posts)for(const p of L.posts)out.push({x:p.x,z:p.z,r:1.2});
 return out;
}
// The city's solid parts, as the rules see them: whether a thing this big standing here is in one, and the nearest
// places just outside it, out each side of a box or straight out from a round one.
const CLEAR=1e-6;
function overlaps(b,x,z,r){
 const dx=x-b.x,dz=z-b.z;
 if(b.r!==undefined)return Math.hypot(dx,dz)<b.r+r-CLEAR;
 if(Math.abs(dx)>b.hw+b.hd+r||Math.abs(dz)>b.hw+b.hd+r)return false;
 const c=Math.cos(b.turn),s=Math.sin(b.turn),lx=dx*c-dz*s,lz=dx*s+dz*c;
 return Math.abs(lx)<b.hw+r-CLEAR&&Math.abs(lz)<b.hd+r-CLEAR;
}
function exits(b,x,z,r){
 const dx=x-b.x,dz=z-b.z,E=CLEAR*4;
 if(b.r!==undefined){const d=Math.hypot(dx,dz),ux=d>1e-9?dx/d:1,uz=d>1e-9?dz/d:0;return [{x:b.x+ux*(b.r+r+E),z:b.z+uz*(b.r+r+E)}];}
 const c=Math.cos(b.turn),s=Math.sin(b.turn),lx=dx*c-dz*s,lz=dx*s+dz*c,back=(px,pz)=>({x:b.x+px*c+pz*s,z:b.z-px*s+pz*c});
 return [back(b.hw+r+E,lz),back(-(b.hw+r+E),lz),back(lx,b.hd+r+E),back(lx,-(b.hd+r+E))];
}
// Push a thing this big out of the city's solid parts: to the nearest place clear of them all, even where two touch or
// overlap (out of one side and then out of the other's, at the corner they make). Where it stood before this step, if
// given, is always one place it can go back to, so a push is never further than the step was. Returns where, and the
// way it was pushed, or null if it's clear already.
function pushOut(blocks,x,z,r,from=null){
 const near=blocks.filter(b=>overlaps(b,x,z,r));if(!near.length)return null;
 const clear=p=>!blocks.some(b=>overlaps(b,p.x,p.z,r));
 let best=null,most=Infinity;
 const take=p=>{const d=Math.hypot(p.x-x,p.z-z);if(d<most&&clear(p)){most=d;best=p;}};
 if(from)take({x:from.x,z:from.z});
 for(const b of near)for(const p of exits(b,x,z,r)){
  take(p);
  // Into another part: out of that one too, at the corner the two make.
  for(const o of blocks)if(o!==b&&overlaps(o,p.x,p.z,r)){
   for(const q of exits(o,p.x,p.z,r))take(q);
   // Two round ones meet where their edges cross.
   if(b.r!==undefined&&o.r!==undefined){
    const R1=b.r+r+CLEAR*4,R2=o.r+r+CLEAR*4,dx=o.x-b.x,dz=o.z-b.z,d=Math.hypot(dx,dz);
    if(d>1e-9&&d<R1+R2&&d>Math.abs(R1-R2)){const k=(R1*R1-R2*R2+d*d)/(2*d),h=Math.sqrt(Math.max(0,R1*R1-k*k)),mx=b.x+dx*k/d,mz=b.z+dz*k/d;
     take({x:mx-dz*h/d,z:mz+dx*h/d});take({x:mx+dz*h/d,z:mz-dx*h/d});}
   }
  }
 }
 // Failing that, out of each in turn till clear.
 if(!best){
  let p={x,z};
  for(let round=0;round<16&&!clear(p);round++)for(const b of blocks)if(overlaps(b,p.x,p.z,r)){
   let q=null,qd=Infinity;for(const e of exits(b,p.x,p.z,r)){const d=Math.hypot(e.x-p.x,e.z-p.z);if(d<qd){qd=d;q=e;}}p=q;
  }
  best=p;most=Math.hypot(p.x-x,p.z-z);
 }
 const d=most||1;return {x:best.x,z:best.z,nx:(best.x-x)/d,nz:(best.z-z)/d};
}

// Noise that repeats across the world: its grid is a whole number of cells to a side, wrapped round, so the open country
// joins up wherever the world wraps. A cell is this many metres, and each octave halves it.
function wrappedNoise(seed,x,z,cell){
 const n=Math.round(OPEN.size/cell),u=x/cell,w=z/cell,i=Math.floor(u),j=Math.floor(w),fu=smooth(u-i),fw=smooth(w-j);
 const m=k=>((k%n)+n)%n,I=m(i),J=m(j),I1=m(i+1),J1=m(j+1);
 const a=lattice(seed,I,J),b=lattice(seed,I1,J),c=lattice(seed,I,J1),d=lattice(seed,I1,J1);
 return a+(b-a)*fu+(c-a)*fw+(a-b-c+d)*fu*fw;
}
function wrappedFbm(seed,x,z,cell,octaves){
 let sum=0,amp=1,norm=0;
 for(let o=0;o<octaves;o++){sum+=amp*(wrappedNoise((seed+Math.imul(o,0x9e3779b1))>>>0,x,z,cell/Math.pow(2,o))*2-1);norm+=amp;amp*=.5;}
 return sum/norm;
}
// The open country past the city, from the world's coin alone: lowlands, highlands and basins, a little roll, and the
// world's pattern on a larger scale than in the valley. Bands are stepped plateaus, spots crater fields, swirls dune
// seas and continents mesa country. Every scale divides the world, so it repeats with it.
function openHeight(v,x,z){
 const s=v.seed;
 let h=10+wrappedFbm(s^0x1b873593,x,z,300,3)*16+wrappedFbm(s^0x7feb352d,x,z,40,3)*VALLEY.roll;
 if(v.pattern===0){
  const n=(wrappedFbm(s^0x51ed27,x,z,200,2)*.5+.5)*5,step=Math.floor(n);h+=(step+smooth((n-step-.8)/.2))*4;
 }else if(v.pattern===1){
  // A crater in some of the 150-metre cells, at its own place in the cell, a bowl inside a raised lip.
  const cell=150,n=OPEN.size/cell,ci=Math.floor(x/cell),cj=Math.floor(z/cell);
  for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
   const i=ci+di,j=cj+dj,I=((i%n)+n)%n,J=((j%n)+n)%n,k0=s^0x2545f491;
   if(lattice(k0,I,J)>.6)continue;
   const cx=(i+.2+lattice(k0^1,I,J)*.6)*cell,cz=(j+.2+lattice(k0^2,I,J)*.6)*cell,r=15+lattice(k0^3,I,J)*25,dep=3+lattice(k0^4,I,J)*4;
   const k=Math.hypot(x-cx,z-cz)/r;if(k>1.8)continue;
   h+=(k<1?-dep*(1-k*k):0)+dep*.55*Math.exp(-Math.pow((k-1)/.3,2));
  }
 }else if(v.pattern===2){
  // Dunes across the wind: a wave whose crests lie a whole number of times across the world each way, bent a little.
  const kx=Math.round(80*Math.cos(v.turn)),kz=Math.round(80*Math.sin(v.turn));
  const u=(kx*x+kz*z)/OPEN.size*TAU+wrappedFbm(s^0x68e31da4,x,z,100,2)*2.5;
  h+=Math.pow(.5+.5*Math.sin(u),1.6)*2.4;
 }else{
  const n=wrappedFbm(s^0x3c6ef372,x,z,240,3);h+=16*smooth((n-.15)/.06);
 }
 return h;
}
// The passes through the ridges, from the world's coin alone (their own stream of numbers, so nothing else in the valley
// moves): two to four ramps, each well round from the others and clear of the siege lander's place.
function passesOf(v){
 const P=OPEN.pass,own=World.random(World.hash("passes:"+v.id)),lander=World.random(v.seed^0x3c6ef372)()*TAU,n=P.least+Math.floor(own()*(P.most-P.least+1));
 const round=(a,b)=>{const d=Math.abs(((a-b)%TAU+TAU)%TAU);return Math.min(d,TAU-d);},out=[];
 for(let tries=0;out.length<n&&tries<P.tries;tries++){
  const a=own()*TAU;
  if(round(a,lander)<P.lander||out.some(p=>round(a,p.a)<P.apart))continue;
  out.push({a});
 }
 return out;
}
// How much of a pass a place is in: 1 in its street, easing to 0 either side of it, and 0 inside the valley floor.
function inPass(v,x,z){
 const P=OPEN.pass,d=Math.hypot(x,z);if(d<P.from-15||!v.passes)return 0;
 let most=0;
 for(const p of v.passes){
  const along=x*Math.cos(p.a)+z*Math.sin(p.a);if(along<=0)continue;
  const across=Math.abs(-x*Math.sin(p.a)+z*Math.cos(p.a));most=Math.max(most,1-smooth((across-P.half)/P.ease));
 }
 return most*smooth((d-(P.from-15))/15);
}

// The ground's height at a place, without the rocks: the valley as it was, with its passes, coming down past the city
// into the open country; anywhere on the world, wrapping at its edges.
function height(v,x,z){
 // A place already on the world is read as it is, so the valley's heights are exactly what they were.
 if(Math.abs(x)>=half)x=wrap(x);if(Math.abs(z)>=half)z=wrap(z);
 const d=Math.hypot(x,z),P=OPEN.pass;
 let h=d<OPEN.down.to?valleyHeight(v,x,z):0;
 if(d<OPEN.down.to&&v.passes){
  // A pass: a ramp up the ridges' inner side to their top, at a slope a pilot can walk, then a street at that height.
  const k=inPass(v,x,z);
  if(k>0)h+=(smooth((d-P.from)/(P.to-P.from))*VALLEY.ridge+fbm(v.seed,x/40,z/40,3)*VALLEY.roll*.5-h)*k;
 }
 if(d>OPEN.down.from){const s=smooth((d-OPEN.down.from)/(OPEN.down.to-OPEN.down.from));h=h*(1-s)+openHeight(v,x,z)*s;}
 return h;
}

// A world's valley, from its coin's own seed: the same in every run.
function valleyOf(sys){
 const seed=World.hash("valley:"+sys.id),own=World.random(seed),w=sys.world;
 const v={id:sys.id,seed,pattern:w.pattern,hue:w.hue,rings:w.rings,moons:w.moons,clouds:w.clouds,tilt:w.tilt,turn:own()*TAU,features:[],rocks:[]};
 v.passes=passesOf(v);
 v.blocks=blocksOf(sys);
 if(w.pattern===1)for(let i=0,n=5+Math.floor(own()*4);i<n;i++){
  const a=own()*TAU,d=40+own()*95;v.features.push({x:Math.cos(a)*d,z:Math.sin(a)*d,r:7+own()*11,h:1.6+own()*1.8});
 }
 if(w.pattern===3)for(let i=0,n=3+Math.floor(own()*2);i<n;i++){
  const a=own()*TAU,d=50+own()*80;v.features.push({x:Math.cos(a)*d,z:Math.sin(a)*d,r:13+own()*12,h:3.5+own()*3});
 }
 for(let i=0;i<VALLEY.rocks;i++){
  const a=own()*TAU,d=VALLEY.clear+Math.sqrt(own())*(VALLEY.edge-VALLEY.clear),x=Math.cos(a)*d,z=Math.sin(a)*d;
  // A rock in a pass is only ever a small one, below the size where a rock is solid, so every pass can be walked up
  // and nothing big is walked through; it lies where it always did.
  let r=.35+Math.pow(own(),2.4)*3.1;if(inPass(v,x,z)>0)r=Math.min(r,ROCK.pass);
   v.rocks.push({x,z,r,y:height(v,x,z)-r*ROCK.sunk,solid:r>=ROCK.solid,spin:own()*TAU});
 }
 return v;
}

// The ground under a place: the valley's, or a solid rock's top where the pilot can stand on it.
function groundAt(v,x,z){
 let h=height(v,x,z);
 for(const k of v.rocks){if(!k.solid)continue;const d=Math.hypot(x-k.x,z-k.z);if(d<k.r*ROCK.cap)h=Math.max(h,k.y+k.r*ROCK.top);}
 return h;
}
// How steep the ground is at a place, as height for length.
function slope(v,x,z){
 const e=1,dx=height(v,x+e,z)-height(v,x-e,z),dz=height(v,x,z+e)-height(v,x,z-e);
 return Math.hypot(dx,dz)/(2*e);
}

// The Taurus on its pad, facing the valley's own way: where it is, its hatch and its hull.
function padOf(v){return padAt(v,0,0,v.turn,0);}
// The Taurus set down anywhere, facing this way: its hatch where it is on the world, its hull's ends from its middle.
function padAt(v,x,z,yaw,y=height(v,x,z)){
 const f={x:Math.sin(yaw),z:-Math.cos(yaw)},left={x:-Math.cos(yaw),z:-Math.sin(yaw)};
 const at=(along,side)=>({x:f.x*along+left.x*side,z:f.z*along+left.z*side}),hatch=at(PAD.hatch.along,PAD.hatch.side);
 // On the world as it wraps round: the hatch too, never off its edge.
 return {x:wrap(x),y,z:wrap(z),yaw,hatch:{x:wrap(x+hatch.x),z:wrap(z+hatch.z)},hull:{a:at(PAD.hull.from,0),b:at(PAD.hull.to,0),r:PAD.hull.r}};
}
// Bears in the open country (docs/WILDWAKE.md, "Bears and danger"): by the storm's size (calm, breezy, stormy, and
// severe and tempest sharing the last), this many wander out past the city, this far out from the pad and this far
// from each other, each roaming slowly round where it lies, at this speed and never more than this far from it. One
// that sees the pilot (this close, the shortest way round) comes for them as any bear on foot does. Never during a
// defence of a friend's outpost, whose bears are the outpost's.
const WILD={count:[2,3,4,6],near:450,far:1100,apart:120,roam:25,speed:1.1,sight:55,tries:24,turn:1.2};
function wildIn(v,seed,level){
 const own=World.random((seed^0x3d4d51cb)>>>0),n=WILD.count[tier(level)],out=[];
 for(let i=0;i<n;i++){
  let spot=null;
  for(let t=0;t<WILD.tries&&!spot;t++){
   const a=own()*TAU,d=Math.sqrt(WILD.near*WILD.near+own()*(WILD.far*WILD.far-WILD.near*WILD.near)),x=wrap(Math.cos(a)*d),z=wrap(Math.sin(a)*d);
   if(!out.some(b=>apart(b.home,{x,z})<WILD.apart))spot={x,z};
  }
  if(!spot)continue;
  out.push({id:"wild"+(i+1),bear:true,wild:true,idle:true,home:spot,x:spot.x,y:height(v,spot.x,spot.z),z:spot.z,vx:0,vz:0,yaw:own()*TAU,
   dazed:0,flinch:0,turned:false,bound:own()*TAU,round:0,side:i%2?1:-1,heading:own()*TAU});
 }
 return out;
}
// A wild bear that hasn't seen the pilot ambles about where it lies: on along its heading, turning a little, and back
// towards where it lies once it's strayed too far. Seeded by its own heading, so nothing random is drawn while it walks.
function amble(v,b,dt){
 const back=toward(b,b.home),away=Math.hypot(back.x,back.z);
 b.heading+=dt*.35*Math.sin(b.bound*1.7);
 // Strayed too far, it turns back towards where it lies, a little at a time, never in one frame.
 if(away>WILD.roam){const want=Math.atan2(back.x,-back.z),gap=Math.atan2(Math.sin(want-b.heading),Math.cos(want-b.heading));
  b.heading+=Math.sign(gap)*Math.min(Math.abs(gap),WILD.turn*dt);}
 const go=WILD.speed*dt;b.x=wrap(b.x+Math.sin(b.heading)*go);b.z=wrap(b.z-Math.cos(b.heading)*go);
 b.yaw=b.heading;b.bound+=dt*.8;b.y=height(v,b.x,b.z);
}
// Calling the ship (docs/WILDWAKE.md, "Finding your way and getting about"): from the pause card, the Taurus comes
// down on level ground near the pilot, taking this long, as long as the pilot is this far from it already and no bear is
// this close. Where: this far from the pilot or a little further, on ground no steeper than this under its whole hull,
// clear of the solid rocks and the city's towers by this much, its hatch side towards the pilot. Tried round the pilot
// this many ways at each distance, nearest first, starting from where the pilot faces.
const CALL={down:6,from:60,bears:40,near:14,far:34,step:5,ways:12,steep:.22,clear:1.5};
function callSpot(v,w){
 for(let d=CALL.near;d<=CALL.far;d+=CALL.step)for(let i=0;i<CALL.ways;i++){
  // On the world as it wraps round (step 3): a spot past the edge is the same spot on the other side.
  const a=w.yaw+(i%2?1:-1)*Math.ceil(i/2)*TAU/CALL.ways,x=wrap(w.x+Math.sin(a)*d),z=wrap(w.z-Math.cos(a)*d);
  // Its left, where the hatch is, faces the pilot: it lies across the way back to them.
  const back=toward({x,z},w),yaw=Math.atan2(back.x,-back.z)+Math.PI/2,pad=padAt(v,x,z,yaw);
  if(!levelUnder(v,pad))continue;
  if(v.rocks.some(k=>k.solid&&gapAt(pad,k.x,k.z)<k.r+CALL.clear))continue;
  if(v.blocks&&[0,.5,1].some(t=>{const p={x:x+pad.hull.a.x+(pad.hull.b.x-pad.hull.a.x)*t,z:z+pad.hull.a.z+(pad.hull.b.z-pad.hull.a.z)*t};
   return v.blocks.some(b=>overlaps(b,p.x,p.z,pad.hull.r+CALL.clear));}))continue;
  return pad;
 }
 return null;
}
// The ground under a pad's hull: no steeper than a ship sets down on, along its length and to either side.
function levelUnder(v,pad){
 for(const t of [0,.25,.5,.75,1])for(const side of [-1,0,1]){
  const along={x:pad.hull.a.x+(pad.hull.b.x-pad.hull.a.x)*t,z:pad.hull.a.z+(pad.hull.b.z-pad.hull.a.z)*t};
  const x=pad.x+along.x+Math.cos(pad.yaw)*side*pad.hull.r,z=pad.z+along.z+Math.sin(pad.yaw)*side*pad.hull.r;
  if(slope(v,x,z)>CALL.steep)return false;
 }
 return true;
}

// The level site, from the world alone, so it's the same in every run: of the places tried round the pad, clear of the
// rocks and the ship, the flattest. An outpost stands there once it's built.
function siteOf(v){
 const own=World.random((v.seed^0x51735173)>>>0),pad=padOf(v);let best=null,flattest=Infinity;
 for(let i=0;i<SITE.tries;i++){
  const a=own()*TAU,d=SITE.near+own()*(SITE.far-SITE.near),x=Math.cos(a)*d,z=Math.sin(a)*d;
  if(v.rocks.some(k=>Math.hypot(x-k.x,z-k.z)<k.r+SITE.r+SITE.clear))continue;
  if(gapAt(pad,x,z)<=SITE.r+SITE.clear)continue;
  const s=slope(v,x,z);if(s<flattest){flattest=s;best={x,z};}
 }
 if(!best){const a=v.turn+Math.PI/2;best={x:Math.cos(a)*SITE.near,z:Math.sin(a)*SITE.near};}
 return {id:"site",site:true,x:best.x,y:height(v,best.x,best.z),z:best.z,r:SITE.r,open:false};
}

// The caches, from the run's seed, the system and the try: spread round the floor, each in its own share of the way
// round, out of the pad's way, clear of every rock and on ground gentle enough to rest on. Each holds a part or a pot of
// paint for the hangar.
function cachesIn(v,seed,count){
 const own=World.random(seed),out=[],a0=own()*TAU;
 for(let i=0;i<count;i++){
  let best=null;
  for(let tries=0;tries<16&&!best;tries++){
   const a=a0+(i+.15+own()*.7)*TAU/count,d=CACHE.near+own()*(CACHE.far-CACHE.near),x=Math.cos(a)*d,z=Math.sin(a)*d;
   if(v.rocks.some(k=>Math.hypot(x-k.x,z-k.z)<k.r+CACHE.r+CACHE.gap))continue;
   if(slope(v,x,z)>CACHE.steep)continue;
   best={x,z};
  }
  // Somewhere along its share of the way round always takes it, at the near edge if nowhere else would.
  if(!best){const a=a0+(i+.5)*TAU/count;best={x:Math.cos(a)*CACHE.near,z:Math.sin(a)*CACHE.near};}
  out.push({id:i,x:best.x,y:height(v,best.x,best.z),z:best.z,r:CACHE.r,kind:own()<.6?"part":"paint",turn:own()*TAU,open:false});
 }
 return out;
}

// The buried cache, from the run's seed, the system and the try: further out than most, away from the other caches,
// clear of the rocks and on gentle ground. It holds parts for the hangar.
function buriedIn(v,seed,caches){
 const own=World.random(seed);let best=null;
 for(let tries=0;tries<40&&!best;tries++){
  const a=own()*TAU,d=BURIED.near+own()*(BURIED.far-BURIED.near),x=Math.cos(a)*d,z=Math.sin(a)*d;
  if(v.rocks.some(k=>Math.hypot(x-k.x,z-k.z)<k.r+CACHE.r+CACHE.gap))continue;
  if(slope(v,x,z)>CACHE.steep||caches.some(c=>Math.hypot(x-c.x,z-c.z)<BURIED.apart))continue;
  best={x,z};
 }
 if(!best){const a=own()*TAU;best={x:Math.cos(a)*BURIED.near,z:Math.sin(a)*BURIED.near};}
 return {id:"buried",x:best.x,y:height(v,best.x,best.z),z:best.z,r:CACHE.r,kind:"part",buried:true,seen:false,turn:own()*TAU,open:false};
}

// The cells for this run, system and try: by the storm level this many, each of a different kind, each in its own share of
// the way round, out of the pad's way, clear of the rocks, the caches, the buried cache and each other, and on gentle
// ground. They float a little above it.
function cellsIn(v,seed,level,caches,buried){
 const own=World.random(seed),k=tier(level),n=CELL.count[k],kinds=[...CELLS],out=[],a0=own()*TAU;
 for(let i=kinds.length-1;i>0;i--){const j=Math.floor(own()*(i+1));[kinds[i],kinds[j]]=[kinds[j],kinds[i]];}
 const taken=[...caches,buried];
 for(let i=0;i<n;i++){
  let best=null;
  for(let tries=0;tries<20&&!best;tries++){
   const a=a0+(i+.15+own()*.7)*TAU/n,d=CELL.near+own()*(CELL.far-CELL.near),x=Math.cos(a)*d,z=Math.sin(a)*d;
   if(v.rocks.some(r=>Math.hypot(x-r.x,z-r.z)<r.r+CELL.r+CACHE.gap))continue;
   if(slope(v,x,z)>CELL.steep||[...taken,...out].some(c=>Math.hypot(x-c.x,z-c.z)<CELL.gap))continue;
   best={x,z};
  }
  if(!best){const a=a0+(i+.5)*TAU/n;best={x:Math.cos(a)*CELL.near,z:Math.sin(a)*CELL.near};}
  out.push({id:"cell"+i,kind:kinds[i],x:best.x,y:groundAt(v,best.x,best.z)+CELL.float,z:best.z,r:CELL.r,taken:false,spin:own()*TAU});
 }
 return out;
}
// The sidearm crate for this run, system and try, if the valley has one (kit.js's crateFrame says which frame, one landing
// in two): out of the pad's way, clear of the rocks, the caches, the buried cache and the cells, on gentle ground.
function crateIn(v,seed,frame,taken){
 if(!frame)return null;
 const own=World.random(seed);let best=null;
 for(let tries=0;tries<40&&!best;tries++){
  const a=own()*TAU,d=CRATE.near+own()*(CRATE.far-CRATE.near),x=Math.cos(a)*d,z=Math.sin(a)*d;
  if(v.rocks.some(k=>Math.hypot(x-k.x,z-k.z)<k.r+CRATE.r+CACHE.gap))continue;
  if(slope(v,x,z)>CRATE.steep||taken.some(c=>Math.hypot(x-c.x,z-c.z)<CRATE.gap))continue;
  best={x,z};
 }
 if(!best)return null;
 return {id:"crate",frame,x:best.x,y:groundAt(v,best.x,best.z),z:best.z,r:CRATE.r,turn:own()*TAU,taken:false};
}
// Where along a step the pilot first walks into the crate, or null.
function opens(was,w,c){
 const t=within(was,w,c.x,c.z,CRATE.take);if(t===null)return null;
 const y=was.y+(w.y-was.y)*t;return Math.abs(y-c.y)<CELL.high?t:null;
}
// Where along a bolt's flight, from 0 to 1, it first meets a bear: its body is a standing capsule, the line from
// SHOT.low to SHOT.high above its feet, and a bolt within SHOT.hit of that line meets it wherever along the body it
// passes, so a bear's whole height and width count and not just a small ball at its middle. Returns the first such
// point, or null.
function strikes(from,to,b){
 const R=SHOT.hit,lo=b.y+SHOT.low,hi=b.y+SHOT.high;
 const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z,fx=from.x-b.x,fy=from.y-b.y,fz=from.z-b.z;
 // Inside the barrel already, between its ends; or inside either rounded end.
 if(fy>=lo-b.y&&fy<=hi-b.y&&fx*fx+fz*fz<=R*R)return 0;
 const cap=fy<lo-b.y?lo-b.y:fy>hi-b.y?hi-b.y:fy,cy=fy-cap;
 if(fx*fx+cy*cy+fz*fz<=R*R)return 0;
 let best=null,room,t;
 // The barrel: within R across the ground, and between the ends as it passes.
 const across=dx*dx+dz*dz;
 if(across>1e-12){
  const h=fx*dx+fz*dz,c=fx*fx+fz*fz-R*R,hit=h*h-across*c;
  if(hit>=0){
   const r=Math.sqrt(hit);
   for(const u of [(-h-r)/across,(-h+r)/across]){
    if(u<0||u>1)continue;const y=fy+dy*u;if(y<lo-b.y||y>hi-b.y)continue;
    if(best===null||u<best)best=u;
   }
  }
 }
 // The rounded ends: a sphere at the low end and another at the high end.
 for(const end of [lo-b.y,hi-b.y]){
  const ey=fy-end,ay=dx*dx+dy*dy+dz*dz,hy=fx*dx+ey*dy+fz*dz,cy2=fx*fx+ey*ey+fz*fz-R*R;
  if(ay<1e-12){if(cy2<=0&&best===null)best=0;continue;}
  room=hy*hy-ay*cy2;if(room<0)continue;
  t=(-hy-Math.sqrt(room))/ay;if(t>=0&&t<=1&&(best===null||t<best))best=t;
 }
 return best;
}
// A bolt's hit makes a bear flinch: it's shoved away along the bolt's way for a moment, and doesn't press forward while
// it reels (static/keys/ground.js's prowl).
function flinch(b,dx,dz){
 // A bear already thrown or dazed is reeling anyway: don't leave a flinch waiting to start as it recovers.
 if(b.dazed>0)return;
 const d=Math.hypot(dx,dz),ux=d>1e-6?dx/d:Math.sin(b.yaw+Math.PI),uz=d>1e-6?dz/d:-Math.cos(b.yaw+Math.PI);
 b.vx=(b.vx||0)*.25+ux*SHOT.shove;b.vz=(b.vz||0)*.25+uz*SHOT.shove;b.flinch=SHOT.flinch;
}
// Where along a step the pilot first comes close enough to a cell to pick it up, or null: across the ground, and not too
// far above or below it, as on the jets.
function takes(was,w,c){
 const t=within(was,w,c.x,c.z,CELL.take);if(t===null)return null;
 const y=was.y+(w.y-was.y)*t+WALK.eye/2;return Math.abs(y-c.y)<CELL.high?t:null;
}

// A landing's weather, by the storm's size: the gusts' way and timing, and whether lightning strikes.
function weatherOf(seed,level){
 const own=World.random(seed),k=tier(level);
 return {level:k,push:WEATHER.gust.push[k],way:own()*TAU,phase:own()*TAU,lightning:k>=2,every:k>=3?STORM_EVERY:WEATHER.strike.every,rand:World.random(seed^0x9e3779b9)};
}
// The wind's push at a moment, swinging slowly about its way and coming in gusts; none on a calm world.
function gustAt(weather,t){
 if(!weather||!weather.push)return {x:0,z:0};
 const G=WEATHER.gust,a=weather.way+G.swing*Math.sin(t*G.turn*TAU),k=Math.pow(.5+.5*Math.sin(t*G.beat*TAU+weather.phase),3)*weather.push;
 return {x:Math.cos(a)*k,z:Math.sin(a)*k};
}
// Where the next strike falls, from where the pilot stands as its ring lights: on the pilot, give or take a little, or
// a way off, wherever on the world the pilot is.
function strikeAt(v,weather,w){
 const S=WEATHER.strike,R=weather.rand,aimed=R()<S.aimed,a=R()*TAU,d=aimed?R()*S.r*.6:S.near+R()*(S.far-S.near);
 const x=w.x+Math.cos(a)*d,z=w.z+Math.sin(a)*d;
 return {x,y:height(v,x,z),z,r:S.r,aimed};
}

// The pilot, stepping down by the hatch and facing away from the ship.
function walker(pad){
 const out={x:pad.hatch.x-pad.x,z:pad.hatch.z-pad.z},d=Math.hypot(out.x,out.z)||1,x=pad.hatch.x+out.x/d,z=pad.hatch.z+out.z/d;
 return {x,y:0,z,vx:0,vy:0,vz:0,yaw:Math.atan2(out.x,-out.z),pitch:0,ground:true,fuel:WALK.fuel,jetting:false,dry:false,walked:0,away:false,cut:null};
}
const forward=(yaw,pitch)=>({x:Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:-Math.cos(yaw)*Math.cos(pitch)});
const eye=w=>({x:w.x,y:w.y+WALK.eye,z:w.z});

// The stick's push, forwards (y) and to the right (x) of where the pilot faces: each at most a full push, and a missing or
// broken one no push at all.
const amount=v=>typeof v==="number"&&Number.isFinite(v)?Math.max(-1,Math.min(1,v)):0;
// One step of walking. The pilot turns and looks; walks, or backs away, at a speed the step eases towards, quickly on
// the ground and slowly in the air, worked out exactly for the step; falls, or rises on the jets while Boost is held and
// they have fuel; and lands on the ground. The wind, if there is any, pushes the pilot along, harder in the air. On the
// ground, a slope too steep stops a walk up it, the rocks and the ship push the pilot out, and the jets fill up again.
// Returns what happened: the jets lighting, a footstep, landing hard.
function walk(v,pad,w,input={},dt,wind=null){
 dt=Math.max(0,Math.min(.05,dt));const events=[];
 const turnBy=Number.isFinite(input.turnBy)?input.turnBy:0,climbBy=Number.isFinite(input.climbBy)?input.climbBy:0;
 w.yaw+=((input.right?1:0)-(input.left?1:0))*WALK.turn*dt+turnBy;
 w.pitch=Math.max(-WALK.pitchMost,Math.min(WALK.pitchMost,w.pitch+((input.up?1:0)-(input.down?1:0))*WALK.look*dt+climbBy));
 const full=w.fuelMost||WALK.fuel;
 if(!input.boost||w.fuel>=full)w.dry=false;
 const jets=!!input.boost&&w.fuel>0&&!w.dry;
 if(jets&&!w.jetting)events.push({kind:"jets"});
 w.jetting=jets;
 // Where the pilot is going on the level: Thrust or Brake, and the stick's push, forwards and back along where the pilot
 // faces and sideways across it, never more than a full push all told; then the wind's push carrying it along.
 const stick=input.stick&&typeof input.stick==="object"?input.stick:{};
 let ahead=(input.thrust?1:input.brake?-1:0)+amount(stick.y),aside=amount(stick.x);
 const most=Math.hypot(ahead,aside);if(most>1){ahead/=most;aside/=most;}
 const fast=jets?WALK.jetSpeed/WALK.speed:1,want=ahead>=0?ahead*WALK.speed*fast:ahead*WALK.back,step=aside*WALK.side*fast;
 const fx=Math.sin(w.yaw),fz=-Math.cos(w.yaw),rx=Math.cos(w.yaw),rz=Math.sin(w.yaw);
 const k=w.ground?WALK.grip:WALK.air,blow=wind?(w.ground?1:WEATHER.gust.air)/k:0,e=Math.exp(-k*dt),ease=(1-e)/k;
 const tx=fx*want+rx*step+(wind?wind.x*blow:0),tz=fz*want+rz*step+(wind?wind.z*blow:0);
 const dx=tx*dt+(w.vx-tx)*ease,dz=tz*dt+(w.vz-tz)*ease;w.vx=tx+(w.vx-tx)*e;w.vz=tz+(w.vz-tz)*e;
 // Up and down: the jets push while their fuel lasts, then gravity alone.
 const burn=jets?Math.min(dt,w.fuel):0,rest=dt-burn,up=WALK.jet-WALK.gravity;
 let dy=w.vy*burn+.5*up*burn*burn,vy=w.vy+up*burn;dy+=vy*rest-.5*WALK.gravity*rest*rest;vy-=WALK.gravity*rest;
 if(jets){w.fuel=Math.max(0,w.fuel-burn);if(w.fuel<=0)w.dry=true;}
 // A walk up ground too steep, or onto a rock, slides along it instead, or stops if it would still climb; the jets
 // carry the pilot over anything.
 let nx=w.x+dx,nz=w.z+dz;
 const from=groundAt(v,w.x,w.z),steep=(x,z)=>{const up=groundAt(v,x,z)-from;
  return up>.02&&(up>WALK.climb*Math.hypot(x-w.x,z-w.z)+.02||slope(v,x,z)>WALK.climb);};
 if(w.ground&&!jets&&steep(nx,nz)){
  const gx=height(v,w.x+1,w.z)-height(v,w.x-1,w.z),gz=height(v,w.x,w.z+1)-height(v,w.x,w.z-1),gl=Math.hypot(gx,gz);
  const ux=gl>1e-6?gx/gl:0,uz=gl>1e-6?gz/gl:0,up=Math.max(0,dx*ux+dz*uz),vup=Math.max(0,w.vx*ux+w.vz*uz);
  nx=w.x+dx-up*ux;nz=w.z+dz-up*uz;w.vx-=vup*ux;w.vz-=vup*uz;
  if(steep(nx,nz)){nx=w.x;nz=w.z;w.vx=w.vz=0;}
 }
 // The ship's hull and the solid rocks push the pilot out. A pilot already above a rock's top comes down on it rather
 // than being pushed off it.
 const feet=w.y;
 const push=(cx,cz,r)=>{const ox=nx-cx,oz=nz-cz,d=Math.hypot(ox,oz),most=r+WALK.r;if(d>=most)return;
  const nxv=d>1e-6?ox/d:1,nzv=d>1e-6?oz/d:0;nx=cx+nxv*most;nz=cz+nzv*most;const into=w.vx*nxv+w.vz*nzv;if(into<0){w.vx-=into*nxv;w.vz-=into*nzv;}};
 {const near=hullPoint(pad,nx,nz);push(near.x,near.z,pad.hull.r);}
 for(const rock of v.rocks)if(rock.solid&&feet<rock.y+rock.r*ROCK.top-.05)push(rock.x,rock.z,rock.r);
 // The city's towers, its landmark and its pylons are solid.
 {const p=v.blocks&&pushOut(v.blocks,nx,nz,WALK.r,w);if(p){nx=p.x;nz=p.z;const into=w.vx*p.nx+w.vz*p.nz;if(into<0){w.vx-=into*p.nx;w.vz-=into*p.nz;}}}
 // Landing on the ground, or keeping to it down a slope.
 const floor=groundAt(v,nx,nz),moved=Math.hypot(nx-w.x,nz-w.z);let ny=w.y+dy;
 // Past the world's edge, round to the other side (once the step's length is known, so it's the step it was).
 {const wx=wrap(nx),wz=wrap(nz);if(wx!==nx||wz!==nz){events.push({kind:"wrapped",dx:wx-nx,dz:wz-nz});nx=wx;nz=wz;}}
 if(ny<=floor){if(!w.ground&&vy<-6)events.push({kind:"touch"});ny=floor;if(vy<0)vy=0;w.ground=true;}
 else if(w.ground&&!jets&&vy<=0&&ny-floor<=WALK.snap*moved+.05){ny=floor;vy=0;}
 else w.ground=false;
 if(w.ground&&!jets)w.fuel=Math.min(full,w.fuel+(w.refill||WALK.refill)*dt);
 if(w.ground){w.walked+=moved;while(w.walked>=WALK.stride){w.walked-=WALK.stride;events.push({kind:"footstep"});}}
 w.x=nx;w.y=ny;w.z=nz;w.vy=vy;
 if(!w.away&&gap(pad,w)>PAD.away)w.away=true;
 return events;
}

// What the cutter would work on: the nearest bear its beam reaches round in front of the pilot, as a bear coming comes
// first; or else the nearest unopened cache in reach and round in front, whichever way the pilot is looking up or down.
// The beam is as it is, or as a cell picked up makes it.
function cutterOn(w,caches,bears=[],beam=BEAM){
 const fx=Math.sin(w.yaw),fz=-Math.cos(w.yaw);
 const nearest=(list,reach,cone,size,skip)=>{
  let best=null,near=Infinity;
  for(const c of list){
   if(skip(c))continue;const dx=c.x-w.x,dz=c.z-w.z,d=Math.hypot(dx,dz);
   if(d>reach+size(c)||Math.abs(c.y-w.y)>reach)continue;
   // The level site is worked from inside its ring, whichever way the pilot faces, and only from there.
   if(c.site){if(d<c.r&&d<near){near=d;best=c;}continue;}
   const angle=d<1e-6?0:Math.acos(Math.max(-1,Math.min(1,(dx*fx+dz*fz)/d)));
   if(angle<cone&&d<near){near=d;best=c;}
  }
  return best;
 };
 return nearest(bears,beam.reach,beam.cone,()=>PROWL.r,b=>b.turned)||nearest(caches,CUT.reach,CUT.cone,c=>c.r,c=>c.open);
}
// The cutter held on a cache or a bear: the time it's been held carries over from step to step, so a cache opens after
// the same second, and a bear turns after the same moment, at any frame rate. Returns what it opened or turned and how
// far into the step, or null.
// pace, if given, says how fast the beam works on a bear, as a share of its usual pace (static/keys/foes.js).
function cut(w,caches,input,dt,bears=[],beam=BEAM,pace=null){
 const c=input.fire?cutterOn(w,caches,bears,beam):null;
 if(!c){w.cut=null;return null;}
 const before=w.cut&&w.cut.id===c.id?w.cut.held:0,need=c.bear?beam.hold:CUT.time,k=c.bear&&pace?pace(c,w):1;
 w.cut={id:c.id,held:before+dt*k};
 if(w.cut.held<need)return null;
 w.cut=null;return {cache:c,after:Math.max(0,need-before)/k};
}

// A bear on foot coming in: from somewhere round the pilot, this far off or a little further, but inside the valley's
// floor, clear of the ship and the big rocks and never too near. Of a few tries, the first that's far enough and clear;
// if none is, as can happen with the pilot out by the ridges, it comes in from the valley's middle side of the pilot,
// which is always far enough. It faces the pilot.
function prowler(v,pad,w,rand,id){
 // A bear comes in on the valley's floor while the pilot is in the valley, and round the pilot anywhere else on the world.
 const inside=Math.hypot(w.x,w.z)<=VALLEY.edge,S=PROWL,floor=(x,z)=>{if(!inside)return {x,z};const out=Math.hypot(x,z);return out>VALLEY.floor?{x:x*VALLEY.floor/out,z:z*VALLEY.floor/out}:{x,z};};
 let best=null;
 for(let tries=0;tries<8&&!best;tries++){
  const a=rand()*TAU,d=S.from[0]+rand()*(S.from[1]-S.from[0]),p=floor(w.x+Math.cos(a)*d,w.z+Math.sin(a)*d);
  const clear=!v.rocks.some(k=>k.solid&&Math.hypot(p.x-k.x,p.z-k.z)<k.r+S.r)&&gapAt(pad,p.x,p.z)>S.r&&!(v.blocks&&pushOut(v.blocks,p.x,p.z,S.r));
  if(clear&&Math.hypot(p.x-w.x,p.z-w.z)>=S.near)best=p;
 }
 if(!best){const d=Math.hypot(w.x,w.z),ux=d>1e-6?-w.x/d:1,uz=d>1e-6?-w.z/d:0;best=floor(w.x+ux*S.from[0],w.z+uz*S.from[0]);}
 return {id:"bear"+id,bear:true,x:best.x,y:height(v,best.x,best.z),z:best.z,vx:0,vz:0,yaw:Math.atan2(w.x-best.x,-(w.z-best.z)),
  dazed:0,flinch:0,turned:false,bound:rand()*TAU,round:0,side:id%2?1:-1};
}
// The way out from the ship or a big rock that a bear is up against and heading into, the nearest if more than one,
// or null.
function against(v,pad,b,ux,uz){
 let best=null,near=Infinity;
 const test=(cx,cz,r)=>{const ox=b.x-cx,oz=b.z-cz,d=Math.hypot(ox,oz),gap=d-r-PROWL.r;
  if(gap>.3||d<1e-6)return;const nx=ox/d,nz=oz/d;if(ux*nx+uz*nz>=0||gap>=near)return;near=gap;best={x:nx,z:nz};};
 {const p=hullPoint(pad,b.x,b.z);test(p.x,p.z,pad.hull.r);}
 for(const k of v.rocks)if(k.solid)test(k.x,k.z,k.r);
 return best;
}
// A step for a bear on foot. Dazed, it slides on from its throw, slowing, worked out exactly for the step. Struck (a
// flinch), it reels back along the bolt's way, slowing, and doesn't come on till it's steady. Otherwise it bounds at its
// speed towards where the pilot was as the step began, and stops just inside its reach rather than walking into them.
// The ship and the big rocks push it out, and it never climbs onto a rock. Up against one with the pilot beyond it, it
// goes round along its edge, the way nearer the pilot, or its own way if neither is, and keeps going that way till it's
// clear, so it never stands stuck against the ship or a rock. One holding off (static/keys/foes.js) stops further away.
function prowl(v,pad,b,to,dt,speed,stop=PROWL.reach*.6){
 dt=Math.max(0,Math.min(.05,dt));
 let nx=b.x,nz=b.z;
 if(b.dazed>0){
  const k=4,e=Math.exp(-k*dt);nx+=b.vx*(1-e)/k;nz+=b.vz*(1-e)/k;b.vx*=e;b.vz*=e;b.dazed=Math.max(0,b.dazed-dt);b.round=0;
 }else if(b.flinch>0){
  const k=6,e=Math.exp(-k*dt);nx+=b.vx*(1-e)/k;nz+=b.vz*(1-e)/k;b.vx*=e;b.vz*=e;b.flinch=Math.max(0,b.flinch-dt);b.round=0;
  if(b.flinch<=0){b.vx=0;b.vz=0;}
 }else{
  const dx=to.x-b.x,dz=to.z-b.z,d=Math.hypot(dx,dz),go=Math.min(speed*dt,Math.max(0,d-stop));
  if(d>1e-6){
   let ux=dx/d,uz=dz/d;const n=against(v,pad,b,ux,uz);
   if(n){if(!b.round){const t=-n.z*ux+n.x*uz;b.round=Math.abs(t)>.05?Math.sign(t):(b.side||1);}ux=-n.z*b.round;uz=n.x*b.round;}
   else b.round=0;
   nx+=ux*go;nz+=uz*go;b.yaw=Math.atan2(ux,-uz);
  }
  b.bound+=go/1.4;
 }
 settle(v,pad,b,nx,nz);
}
// A bear going this far one way, round the ship or a big rock in it as above.
function stride(v,pad,b,ux,uz,go){
 const n=against(v,pad,b,ux,uz);
 if(n){if(!b.round){const t=-n.z*ux+n.x*uz;b.round=Math.abs(t)>.05?Math.sign(t):(b.side||1);}ux=-n.z*b.round;uz=n.x*b.round;}
 else b.round=0;
 b.yaw=Math.atan2(ux,-uz);b.bound+=go/1.4;settle(v,pad,b,b.x+ux*go,b.z+uz*go);
}
// Put a bear where a step takes it, pushed out of the ship, the big rocks and the city, on the ground.
function settle(v,pad,b,nx,nz){
 const push=(cx,cz,r)=>{const ox=nx-cx,oz=nz-cz,d=Math.hypot(ox,oz),most=r+PROWL.r;if(d>=most)return;
  const ux=d>1e-6?ox/d:1,uz=d>1e-6?oz/d:0;nx=cx+ux*most;nz=cz+uz*most;};
 {const near=hullPoint(pad,nx,nz);push(near.x,near.z,pad.hull.r);}
 for(const rock of v.rocks)if(rock.solid)push(rock.x,rock.z,rock.r);
 // The city is solid to bears too, and they follow the pilot anywhere on the world.
 {const p=v.blocks&&pushOut(v.blocks,nx,nz,PROWL.r,b);if(p){nx=p.x;nz=p.z;}}
 b.x=nx;b.z=nz;b.y=height(v,nx,nz);
}
// Where along a step a bear first comes within its reach of the pilot, both moving: 0 where the step began, 1 where it
// ended, or null. A pilot this high above the bear's feet, on the jets or a rock's top, is out of its reach.
function swipes(b,was,bw,w){
 const t=within({x:was.x-bw.x,z:was.z-bw.z},{x:w.x-b.x,z:w.z-b.z},0,0,PROWL.reach);
 if(t===null)return null;
 const y=was.y+(w.y-was.y)*t,feet=bw.y+(b.y-bw.y)*t;
 return y-feet<PROWL.high?t:null;
}
// A swipe throws the bear back from the pilot, dazed for a moment, in place of any flinch.
function thrown(b,w){
 const dx=b.x-w.x,dz=b.z-w.z,d=Math.hypot(dx,dz),ux=d>1e-6?dx/d:Math.sin(b.yaw+Math.PI),uz=d>1e-6?dz/d:-Math.cos(b.yaw+Math.PI);
 b.vx=ux*PROWL.back*4;b.vz=uz*PROWL.back*4;b.dazed=PROWL.daze;b.flinch=0;
}
// The point on the line along the middle of the ship's hull nearest a place; and how far the pilot is from the hull.
// The nearest point of the hull to a place, the shortest way round the world from it: a ship set down by the world's
// edge pushes back a pilot or a bear across it.
function hullPoint(pad,x,z){
 const cx=x+wrap(pad.x-x),cz=z+wrap(pad.z-z);
 const a={x:cx+pad.hull.a.x,z:cz+pad.hull.a.z},b={x:cx+pad.hull.b.x,z:cz+pad.hull.b.z},dx=b.x-a.x,dz=b.z-a.z;
 const k=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));return {x:a.x+dx*k,z:a.z+dz*k};
}
// How far a place is from the ship's hull, the shortest way round the world.
function gapAt(pad,x,z){x=pad.x+wrap(x-pad.x);z=pad.z+wrap(z-pad.z);const p=hullPoint(pad,x,z);return Math.hypot(x-p.x,z-p.z)-pad.hull.r;}
function gap(pad,w){return gapAt(pad,w.x,w.z);}
// Where along a step the pilot, going from one place to another, first comes within a distance of a point across the
// ground: 0 where the step began, 1 where it ended, or null. Checked along the whole step, so one long frame can't
// carry the pilot past it.
function within(was,w,x,z,most){
 const ax=was.x-x,az=was.z-z,dx=w.x-was.x,dz=w.z-was.z,a=dx*dx+dz*dz,b=ax*dx+az*dz,c=ax*ax+az*az-most*most;
 if(c<=0)return 0;
 if(a<1e-12)return null;
 const room=b*b-a*c;if(room<0)return null;
 const t=(-b-Math.sqrt(room))/a;return t>=0&&t<=1?t:null;
}
// Where along a step the pilot comes close enough to the hatch to climb aboard, once they've been away from the ship.
// The hatch the shortest way round from where the step began, so it's reached across the world's edge too.
function boards(pad,w,was){return w.away?within(was,w,was.x+wrap(pad.hatch.x-was.x),was.z+wrap(pad.hatch.z-was.z),PAD.board):null;}

const api={WILD,wildIn,amble,CALL,padAt,callSpot,levelUnder,valleyOf,height,blocksOf,pushOut,valleyHeight,openHeight,passesOf,inPass,wrap,toward,apart,OPEN,groundAt,slope,padOf,siteOf,gapAt,cachesIn,buriedIn,cellsIn,takes,weatherOf,gustAt,strikeAt,walker,walk,cutterOn,cut,gap,hullPoint,within,boards,forward,eye,fbm,
 prowler,prowl,stride,swipes,thrown,flinch,tier,crateIn,opens,strikes,SHOT,CRATE,VALLEY,ROCK,WALK,CUT,CACHE,SITE,PAD,WEATHER,BURIED,PROWL,BEAM,CELL,CELLS};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysGround=api;
})(typeof window!=="undefined"?window:globalThis);
