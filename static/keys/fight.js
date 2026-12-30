// Wildwake (docs/WILDWAKE.md): a run, with missions and fighting. Arriving at a system lists the
// missions it offers (static/keys/missions.js), and the player takes one:
// - Defend the world: bears gather round the world and come for it, and for the ship when it's close. Clear every wave
//   and the world is defended, for a bonus and a shield back. Let them reach it too often and they overrun it.
// - Bonus defence: one big wave, for twice the bonus, where a change in the weather grew the storm.
// - Storm run: fly through the gates in order to the eye before the clock runs out, past rocks that knock seconds off
//   it and bears that hunt the ship.
// - Salvage: crack open a wreck by shooting its glowing seams, and catch the pods each spills, parts and paint for the
//   hangar, before the bears scavenging them carry them off. Pods caught close together chain, and a rare one runs.
// - Raid the mothership: shoot out the generators on its hull to drop its core's shield, its turrets before their bolts
//   find the ship, and its bay shut before it launches more bears. Then hit the core set into its spine, and get clear
//   before it blows.
// - The Long Haul: at home only, home's own freighter, cracked as a salvage's wreck is, with the bears scavenging it the
//   same way. It's laid out from the home's coin id, and its seams stay open from run to run: the run starts with the
//   ones cracked before (haul), says each one it cracks, and the last frees the heat shield. Static/keys/home.js keeps it.
// - Land and explore: fly through the beacon above the world's day side, and the Taurus takes itself down to a valley
//   (static/keys/ground.js). The pilot climbs out, walks the valley and cuts open its caches, parts and paint for the
//   hangar, then walks back to the ship, which takes off back to the beacon. While the ship is down, the run is on the
//   ground: nothing in space moves, and only the pilot's walk counts. Gusts push the pilot about on a breezy or stormy
//   world, and on a stormy one lightning strikes where a ring glows on the ground: caught in it, the pilot loses a
//   shield. A buried cache, found by the scanner close by, is a bonus of parts. A ring of light marks the valley's level
//   site, where 4 parts from the hold build an outpost's pad and beacon: the cutter held there from inside the ring. It
//   scores nothing. A world with an outpost (outposts, by exact coin id) has it there from the start. Back in its ring
//   with more parts, the cutter builds its mine (8 parts), then its shield dome (6): tiers, by exact coin id, says which
//   each outpost has (static/keys/mine.js).
// A green laser turns a bear into a bull, scored as Bearfall scores: 100 points a bull, times a combo of quick hits, and
// 50 more for a long shot. A bear or a bolt that reaches the ship takes one of its three shields, and the run ends with
// the last.
// A quiet port repairs the shields.
//
// Size, not direction. Every mission, its length, its bears and every point on offer come from the system's storm
// level, which is the size of its coin's 24-hour move. Whether the coin rose or fell changes only the story told about
// it (a bear siege or a stampede). Like the flight, it reads and sends nothing, and the same run and inputs always play
// out the same, at any frame rate: what happens within a step is taken in the order it happened.
(function(root){
"use strict";
const World=typeof module!=="undefined"?require("./world.js"):root.SebKeysWorld;
const Rules=typeof module!=="undefined"?require("./rules.js"):root.SebKeysRules;
const Missions=typeof module!=="undefined"?require("./missions.js"):root.SebKeysMissions;
const Ground=typeof module!=="undefined"?require("./ground.js"):root.SebKeysGround;
const Armoury=typeof module!=="undefined"?require("./armoury.js"):root.SebKeysArmoury;
const Kit=typeof module!=="undefined"?require("./kit.js"):root.SebKeysKit;
const Parts=typeof module!=="undefined"?require("./parts.js"):root.SebKeysParts;
const Deck=typeof module!=="undefined"?require("./deck.js"):root.SebKeysDeck;
const Rover=typeof module!=="undefined"?require("./rover.js"):root.SebKeysRover;
const Mine=typeof module!=="undefined"?require("./mine.js"):root.SebKeysMine;
const Places=typeof module!=="undefined"?require("./places.js"):root.SebKeysPlaces;
const Foes=typeof module!=="undefined"?require("./foes.js"):root.SebKeysFoes;
const M=Missions.MISSIONS;
const TAU=Math.PI*2;
// Bearfall's points in the galaxy's units: a long shot has flown at least 70 units. A defended world is worth 250 for
// each storm level, and a friend's outpost held with no bear through 150.
const SCORE={bull:100,window:1.5,most:4,long:50,reach:70,pop:.9,defended:250,held:150};
// Well fed (a meal at the galley, once a run): the jets' fuel on every landing, in seconds, a quarter more than WALK.fuel.
const MEAL={fuel:1.5};
// The sidearm's recoil, for the view and the hand alone: each volley adds this much, it settles this fast (per second,
// exponentially, from the moment each volley leaves, so the same at any frame rate), and it never goes past this. It
// changes nothing about where bolts go.
const RECOIL={kick:1.1,settle:9,most:1.6};
const SHIP={shields:3,safe:2,r:2};
const WORLD={shield:5};
// A laser locks on to a bear within about 14 degrees of the nose and in range, and leads it.
const LASER={speed:260,life:.6,cooldown:.17,most:7,aim:.25,assist:.9,nose:2.6};
// Bears come in from a shell round the world, never close to the ship, one at a time. Each wave has one more than the
// last and comes a little faster; a stormier world has more waves, more bears and faster ones.
const BEAR={min:1.6,max:2.5,speed:8,level:2.4,wave:1.1,chase:24,spawn:[58,80],clear:30,every:.6,most:12,lead:3,calm:2.2};
const WAVES=[0,2,3,4,5];
// Gemini's bear types (docs/WILDWAKE.md, "Bears"), in a defence's waves after the first, by the storm's size only:
// - a Grizzly, from a severe storm (level 2): every so often it rears up, all but still, then charges;
// - a Panda, from level 3: turned, it splits into two cubs, smaller and quicker, each to be turned in its turn;
// - a Polar, from a tempest (level 4): part of each few seconds it's out of phase, a ring round it, and lasers pass
//   through it.
// Each bear's type comes from the mission's own seed and the bear's number, so the same run always has the same bears,
// and the share of each is the same whichever way its coin moved.
const TYPES={
 grizzly:{from:2,share:[.4,.65],big:1.15,calm:4,rear:.8,dash:.9,still:.2,fast:2.6},
 panda:{from:3,share:[.2,.4],cubs:2,size:.62,quick:1.2,apart:1.4},
 polar:{from:4,share:[0,.2],solid:2.4,phase:1.2},
};
const BULL_LIFE=2.4,SPARKS=160;
// Bears that hunt the ship on a storm run or a salvage: how fast, how near the ship before a salvage's bears give chase,
// and how far out they circle the world till then. A rock knocks seconds off a storm run's clock, at most once a moment.
// A salvage's bears go for loose pods first, and one carrying a pod makes off with it a little slower, lost for good
// once it's this far from the world.
const HUNT={pace:.85,near:70,ring:55,rock:3,bump:.8,carry:.9,away:150};
// A salvage's pods: how fast a cracked seam throws them out, and the drag that brings them to a stop. The rare one runs
// from the ship when it comes this near, weaving, for this many seconds in all before it tires, and never strays much
// further than this from the wreck.
const POD={spill:7,spread:3,drag:.55,drop:.3};
const RARE={near:32,speed:55,weave:2.4,sway:.45,runs:6,leash:110};

const waves=level=>WAVES[level]||0;
// The Ursa Major (docs/WILDWAKE.md, "Bears"): one of URSA's great drones, which comes to a tempest's defence once
// its last wave is turned, so the world isn't defended till it's turned too. Big and slow, it takes this many hits, each
// worth a little, and every few seconds it calls two bears to it, while there are few enough about. Reaching the world, it
// takes two pieces of its shield and is thrown back out to where bears come in; reaching the ship, it takes a shield and
// is thrown back, as any bear. Turned at last, it's a great bull, for these points on top of a bull's.
const BOSS={level:4,hits:14,hit:25,points:1500,size:6,pace:.6,every:7,calls:2,most:8,land:2};
// A defence's bear's type, or "bear": from its mission's seed and its number, for a wave after the first.
function typeOf(level,own,id,wave){
 if(!(wave>=2))return "bear";
 // Mixed well (a 32-bit finaliser), so bears one after another aren't alike.
 let h=(own^Math.imul(id,0x9e3779b1)^0x5bd1e995)>>>0;h=Math.imul(h^(h>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);h=(h^(h>>>16))>>>0;
 const u=h/4294967296;
 for(const [type,T] of Object.entries(TYPES))if(level>=T.from&&u>=T.share[0]&&u<T.share[1])return type;
 return "bear";
}
// Where a Grizzly is in its round at a moment: going as any bear, rearing up, or charging.
function grizzlyAt(b,t){
 const G=TYPES.grizzly,c=G.calm+G.rear+G.dash,k=((t-b.t0)%c+c)%c;
 return k<G.calm?"calm":k<G.calm+G.rear?"rear":"dash";
}
// Where a Hush shard is in its round at a moment: keeping with its shoal, gathering itself, or darting at the ship.
function shardAt(b,t){
 const H=M.shoal.round,c=H.calm+H.gather+H.dart,k=((t-b.t0)%c+c)%c;
 return k<H.calm?"calm":k<H.calm+H.gather?"gather":"dart";
}
// Whether a Polar is out of phase at a moment, when lasers pass through it.
function phasedAt(b,t){
 if(b.type!=="polar")return false;
 const P=TYPES.polar,c=P.solid+P.phase;return (((t-b.t0)%c+c)%c)>=P.solid;
}
const bearsIn=(level,wave)=>Math.min(BEAR.most,2+level+wave);
const speedOf=(level,wave)=>BEAR.speed+BEAR.level*level+BEAR.wave*wave;
// The fight a system has: one for a storm of breezy or more, none for a calm world, a quiet port or an uncharted system.
const fightable=sys=>!!sys&&!sys.port&&!sys.uncharted&&!!sys.storm&&sys.storm.level>=1;
// The points on offer at each storm level, for the docs and the tests: bears, waves and the bonus.
const offer=level=>({waves:waves(level),bears:Array.from({length:waves(level)},(_,i)=>bearsIn(level,i+1)),bonus:SCORE.defended*level});
const sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
const len=v=>Math.hypot(v.x,v.y,v.z);
const unit=v=>{const d=len(v)||1;return {x:v.x/d,y:v.y/d,z:v.z/d};};
// Shortest distance from point p to line segment a-b.
function segmentDist(p,a,b){
 const ab=sub(b,a),ab2=ab.x*ab.x+ab.y*ab.y+ab.z*ab.z;
 if(ab2<=1e-9)return len(sub(p,a));
 const ap=sub(p,a),t=Math.max(0,Math.min(1,(ap.x*ab.x+ap.y*ab.y+ap.z*ab.z)/ab2));
 return Math.hypot(p.x-(a.x+ab.x*t),p.y-(a.y+ab.y*t),p.z-(a.z+ab.z*t));
}
// The first moment, as a share of a step from 0 to 1, that something starting at a0 and moving by d during the step
// comes within reach of the origin; 0 if it starts within reach, and null if it never does.
function meet(a0,d,reach){
 const a=d.x*d.x+d.y*d.y+d.z*d.z,h=d.x*a0.x+d.y*a0.y+d.z*a0.z,c=a0.x*a0.x+a0.y*a0.y+a0.z*a0.z-reach*reach;
 if(c<=0)return 0;
 const room=h*h-a*c;if(a<=0||room<0)return null;
 const t=(-h-Math.sqrt(room))/a;return t>=0&&t<=1?t:null;
}
// The other way: the first moment that something starting at a0 and moving by d gets further than reach from the
// origin; 0 if it starts out there, and null if it stays within reach.
function leaves(a0,d,reach){
 const a=d.x*d.x+d.y*d.y+d.z*d.z,h=d.x*a0.x+d.y*a0.y+d.z*a0.z,c=a0.x*a0.x+a0.y*a0.y+a0.z*a0.z-reach*reach;
 if(c>=0)return 0;
 if(a<=0)return null;
 const t=(-h+Math.sqrt(h*h-a*c))/a;return t<=1?t:null;
}
// The part of a step, as shares from 0 to 1, that something starting at a0 and moving by d spends within reach of the
// origin: null if none.
function within(a0,d,reach){
 const a=d.x*d.x+d.y*d.y+d.z*d.z,h=d.x*a0.x+d.y*a0.y+d.z*a0.z,c=a0.x*a0.x+a0.y*a0.y+a0.z*a0.z-reach*reach;
 if(a<=1e-12)return c<0?[0,1]:null;
 const room=h*h-a*c;if(room<=0)return null;
 const k=Math.sqrt(room),lo=Math.max(0,(-h-k)/a),hi=Math.min(1,(-h+k)/a);
 return hi>lo?[lo,hi]:null;
}
// Either, counted only from a share k of the way through the step, for something that only starts to count then: a
// bear launched, a bay opened again or a mothership breaking up partway through a step.
function onlyFrom(test,a0,d,reach,k){
 if(!(k>0))return test(a0,d,reach);if(k>=1)return null;
 const t=test({x:a0.x+d.x*k,y:a0.y+d.y*k,z:a0.z+d.z*k},{x:d.x*(1-k),y:d.y*(1-k),z:d.z*(1-k)},reach);
 return t===null?null:k+t*(1-k);
}

// Home's freighter for a run: its home's exact coin id, the seams cracked before, each once and in order, and whether
// the last is open. Anything else is no freighter.
// The worlds fought over, read safely: only an id that could be a world's, held or lost.
function tidyWorlds(w){
 const out={};if(!w||typeof w!=="object")return out;
 for(const [id,v] of Object.entries(w).slice(0,500))if(/^[a-z0-9][a-z0-9._-]{0,79}$/i.test(id)&&(v==="held"||v==="lost"))out[id]=v;
 return out;
}
function tidyHaul(h){
 if(!h||typeof h!=="object"||typeof h.id!=="string"||!h.id)return null;
 const n=M.haul.seams,open=[...new Set((Array.isArray(h.open)?h.open:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<n))].sort((a,b)=>a-b);
 return {id:h.id,open,done:h.done===true||open.length===n};
}
// The worlds with an outpost, by their exact coin ids, each once and in order.
const tidyOutposts=list=>[...new Set((Array.isArray(list)?list:[]).filter(id=>typeof id==="string"&&/^[a-z0-9][a-z0-9._-]{0,79}$/i.test(id)))].sort();
// Each outpost's mine, shield dome and deeper drill, by its world's exact coin id: whether each is built, and how much of
// that world's own resource is banked (its stock), which pays for the drill.
const tidyStock=n=>typeof n==="number"&&Number.isFinite(n)&&n>0?Math.floor(n):0;
function tidyTiers(t){
 const out={};if(!t||typeof t!=="object"||Array.isArray(t))return out;
 for(const [id,v] of Object.entries(t))if(/^[a-z0-9][a-z0-9._-]{0,79}$/i.test(id)&&v&&typeof v==="object")
  out[id]={mine:v.mine===true,dome:v.dome===true,drill:v.drill===true,bay:v.bay===true,stock:tidyStock(v.stock)};
 return out;
}
// Friends' outposts opened from their codes (static/keys/postcode.js), by world id: what's built and whose it is. Only
// seen: nothing in a run changes one or takes from it.
function tidyVisits(v){
 const out={};if(!v||typeof v!=="object"||Array.isArray(v))return out;
 for(const [id,x] of Object.entries(v))if(/^[a-z0-9][a-z0-9._-]{0,79}$/i.test(id)&&x&&typeof x==="object")
  out[id]={tiers:tidyTiers({[id]:x.tiers||{}})[id],pilot:typeof x.pilot==="string"?x.pilot.slice(0,20):""};
 return out;
}
// The places found on worlds (static/keys/places.js, static/keys/home.js keeps them), by world id: which have been found,
// whether the waymark's been seen, and when each vein was last dug and each wreck last cut. Only a world's own place ids.
function tidyTimes(m,kind){
 const out={};if(!m||typeof m!=="object"||Array.isArray(m))return out;
 for(const id of Places.IDS)if(id.startsWith(kind)&&Object.prototype.hasOwnProperty.call(m,id)&&typeof m[id]==="string"&&Number.isFinite(Date.parse(m[id])))out[id]=m[id];
 return out;
}
function tidyPlaces(v){
 const out={};if(!v||typeof v!=="object"||Array.isArray(v))return out;
 for(const [id,x] of Object.entries(v))if(/^[a-z0-9][a-z0-9._-]{0,79}$/i.test(id)&&x&&typeof x==="object")
  out[id]={found:[...new Set(Array.isArray(x.found)?x.found.filter(p=>Places.IDS.includes(p)):[])],seen:x.seen===true,dug:tidyTimes(x.dug,"vein"),cut:tidyTimes(x.cut,"wreck")};
 return out;
}
// The sidearm carried down to a landing (static/keys/kit.js): the one chosen, if its frame has been found, or else the
// pistol; and the frames found so far.
function tidyKit(sidearm,found){
 const owned=Kit.owned(found),t=Kit.tidy(sidearm);
 return {carried:owned.includes(t.frame)?t:Kit.tidy(null),found:owned.filter(f=>!Kit.FRAMES[f].start)};
}
// fitted: the launch fitting (static/keys/parts.js), already checked against what the pilot owns. Its flight is taken
// once here, and whether it can make a storm landing, for the whole run.
// whales: whether Whales come yet, true once the pilot has been warned of one (the Long Haul's first seam opened, as
// static/keys/home.js keeps it). Till then no world has one. carrier: the home world's exact coin id, where the pilot's
// carrier waits (docs/WILDWAKE.md, "Your carrier"); none without a home. heart: true once the story has reached the
// argument over URSA and no choice is made yet, so the core offers the flight to URSA's heart.
function createRun({galaxy,seed=1,at,now,clock,work,slots=1,weapon,made,haul,outposts,tiers,visits,places,sidearm,found:frames,fitted,whales,carrier,heart,roverKit,note,worlds}={}){
 // The rover's fittings built at the fabricator (static/keys/rover.js, KIT): a list, or a function giving it, read at
 // each landing, so one made mid-run (the hangar opens from the pause card and the fabricator) is on the next rover.
 const kit=()=>Rover.kitOf(typeof roverKit==="function"?roverKit():roverKit);
 // slots: the fitting places there are (two with the carrier's workshop built). What's fitted also sets a tractor beam's
 // reach for pods and how long the ship is safe after a hit (static/keys/parts.js, effects).
 const fit=Parts.fit(fitted,slots),fx=Parts.effects(fit,slots),flight=Rules.createFlight({galaxy,at,fly:Parts.flight(fit,slots)}),rand=World.random((seed^0x5bd1e995)>>>0),tries={};
 // The pilot's weapon (static/keys/armoury.js): the Taurus's laser unless another was chosen. Every weapon fires the
 // same bolts a second and reaches as far, so it changes how a run looks and plays, never what a score is worth. A frame
 // the fabricator builds flies as the Single frame until it's built (made: the frames built).
 const W=Armoury.shots(Armoury.flying(weapon,made));
 const r={flight:flight.state,seed:seed>>>0,score:0,turned:0,combo:1,lastHit:null,shields:SHIP.shields,safe:0,cooldown:0,
  over:false,time:0,decided:{},done:{},bonus:{},offers:[],salvage:{parts:0,paint:0},missions:0,fight:null,
  lasers:[],bulls:[],met:[],metAfoot:[],sparks:[],pops:[],events:[],next:1,weapon:Armoury.tidy(weapon),queued:[],haul:tidyHaul(haul),outposts:tidyOutposts(outposts),tiers:tidyTiers(tiers),visits:tidyVisits(visits),places:tidyPlaces(places),
  // The clock when the run began (ms), for when a vein or a wreck gives again; the run's own time counts on from it.
  began:typeof now==="number"&&Number.isFinite(now)?now:0,
  kit:tidyKit(sidearm,frames),fitted:fit,stormLanding:Parts.allows(fit,"storm_landing",slots),podReach:fx.podReach,safeFor:fx.safe||SHIP.safe,
  // The world a Whale visits this run, from its seed alone; the people brought out from under one, and the worlds left
  // standing because the pilot showed up.
  whale:whales===true?Missions.whaleWorld(galaxy,seed):null,rescued:0,standing:0,heart:heart===true,
  // The system the Hush have quietened this run (missions.js, hushWorld); whether the pilot knows the note their glass
  // rings at (note: the story keeps it), so a ringing shard struck again shatters; and how long the crystal a shard
  // grew over the ship still slows it.
  hush:Missions.hushWorld(galaxy,seed,tidyHaul(haul)?.id||(typeof carrier==="string"?carrier:null)),note:note===true,frost:0,
  // The worlds fought over on the ground (docs/BATTLES.md, "A world won or lost"): each world's exact id, "held" by the
  // Starherd or "lost" to the Hush. The page keeps them from run to run.
  worlds:tidyWorlds(worlds),
  // The world the Hush have come down on of their own accord this run (the campaign): only once they've arrived, which
  // is once the pilot knows their note. Filled in below, as it needs the quietened system.
  contested:null,
  carrier:typeof carrier==="string"&&/^[a-z0-9][a-z0-9._-]{0,79}$/i.test(carrier)?carrier:null,dock:null,docked:false,
  // Out on the carrier's hangar deck (static/keys/deck.js), the pilot walking about it; and whether Fire was held at the
  // last step, so it takes a fresh press to use a station (getting out and back in is the hatch's own button).
  deck:null,held:false,rooms:[],crew:[],fed:false,rested:false};
 if(r.note)r.contested=Missions.contestedWorld(galaxy,seed,{home:tidyHaul(haul)?.id||(typeof carrier==="string"?carrier:null),hush:r.hush,worlds:r.worlds});

 let stepFrom=0;
 const systems=()=>r.flight.galaxy.systems;
 // What the system the ship is in offers now: nothing while a mission is going.
 // The carrier where the ship is: only in the home world's system, the same layout each time it's met.
 const carriers=new Map();
 function dockHere(){
  const sys=systems()[r.flight.system];
  if(!r.carrier||!sys||sys.id!==r.carrier){r.dock=null;return;}
  if(!carriers.has(sys.id))carriers.set(sys.id,Missions.carrier(sys,systems()));r.dock=carriers.get(sys.id);
 }
 // Docked, the ship sits just inside the bay, still.
 function berth(){const d=r.dock.bay,s=r.flight.ship;Object.assign(s,{x:d.x-d.nx*3,y:d.y-d.ny*3,z:d.z-d.nz*3,vx:0,vy:0,vz:0,speed:0,thrusting:false,boosting:false});}
 function dock(){
  r.docked=true;r.offers=[];r.lasers=[];r.queued=[];berth();
  r.shields=SHIP.shields;r.safe=0;r.deck=null;r.held=true;r.events.push({kind:"docked",shields:r.shields});
 }
 // Launch from the carrier: out of the bay, facing away and drifting clear. Says whether it launched. (Named apart
 // from a mothership bay's launch of its bears.)
 // Life aboard (docs/WILDWAKE.md, "Eating and sleeping"): a meal at the galley and a sleep in the bunk, each once a
 // run, are small boosts for the rest of the run, never points. Well fed, the suit's jets carry this much fuel on every
 // landing (WALK.fuel, 1.2 seconds, otherwise); rested, every landing starts with the guard.
 function wellKept(f){
  const w=f.walker;
  if(r.fed&&(w.fuelMost||Ground.WALK.fuel)<MEAL.fuel){w.fuelMost=MEAL.fuel;w.fuel=MEAL.fuel;}
  if(r.rested)f.perks.guard=true;
 }
 // Docked, the pilot walks the hangar deck once out of the ship; a fresh press of Fire facing a station uses it. Getting
 // out and back in is the hatch's own button (hatch, below), never Fire (Seb, 13 November).
 function onDeck(dt,input){
  const press=!!input.fire&&!r.held;r.held=!!input.fire;
  if(!r.deck)return;
  const w=r.deck;
  for(const e of Deck.walk(w,input,dt,r.rooms,r.crew))r.events.push(e);
  if(press){const near=Deck.facing(w,r.rooms,r.crew);if(!near)return;
   // The galley and the bunk give their boost once a run; used again, they say so. One of the crew, faced, talks.
   if(near.crew)r.events.push({kind:"talk",crew:near.id});
   else if(near.id==="galley"){r.events.push({kind:"ate",again:r.fed});r.fed=true;}
   else if(near.id==="bunk"){r.events.push({kind:"slept",again:r.rested});r.rested=true;}
   else r.events.push({kind:"station",station:near.id});}
 }
 // The hatch, docked: Climb out puts the pilot on the deck by the ladder; Board, standing at the hatch, climbs back
 // aboard. Says what it did: "out", "in", "far" (on the deck, not at the hatch) or null (not docked, or the run is over).
 function hatch(){
  if(!r.docked||r.over)return null;
  if(!r.deck){r.deck=Deck.walker();r.held=true;r.events.push({kind:"disembarked"});return "out";}
  if(!Deck.atHatch(r.deck))return "far";
  r.deck=null;r.events.push({kind:"embarked"});return "in";
 }
 function undock(){
  if(!r.docked||r.over||r.deck)return false;
  const d=r.dock.bay,s=r.flight.ship,drift=20;r.docked=false;
  Object.assign(s,{x:d.x+d.nx*8,y:d.y+d.ny*8,z:d.z+d.nz*8,vx:d.nx*drift,vy:d.ny*drift,vz:d.nz*drift,speed:drift,
   yaw:Math.atan2(d.nx,-d.nz),pitch:Math.max(-r.flight.fly.pitchMost,Math.min(r.flight.fly.pitchMost,Math.asin(d.ny)))});
  r.events.push({kind:"launched"});offerHere();return true;
 }
 function offerHere(){
  r.offers=r.fight||r.docked?[]:Missions.offers(systems()[r.flight.system],{decided:r.decided,done:r.done,bonus:r.bonus,haul:r.haul&&!r.haul.done?r.haul.id:null,stormLanding:r.stormLanding,whale:r.whale,heart:r.heart,hush:r.hush,worlds:r.worlds,contested:r.contested});
 }
 // A mission's own seeded source: the same run, system, mission and try always play out the same.
 function missionAt(kind,index){
  const sys=systems()[index],key=kind+":"+sys.id,n=(tries[key]=(tries[key]||0)+1),level=sys.storm?sys.storm.level:0;
  const own=(r.seed^World.hash(sys.id)^World.hash(kind)^Math.imul(n,2654435761))>>>0;
  const f={kind,system:index,id:sys.id,level,flavour:sys.flavour,world:World.worldAt(sys),bears:[],rand:World.random(own),started:r.time,own};
  if(kind==="defend")Object.assign(f,{waves:waves(level),wave:0,waiting:0,spawnIn:0,next:BEAR.lead,shield:WORLD.shield});
  if(kind==="bonus")Object.assign(f,{waves:1,wave:0,waiting:0,spawnIn:0,next:M.bonus.lead,shield:WORLD.shield,
   size:bearsIn(level,waves(level)),pace:speedOf(level,waves(level))});
  if(kind==="storm"){
   const c=Missions.course(sys,own^0x9e3779b9);
   Object.assign(f,{gates:c.gates,gate:0,eye:c.eye,rocks:c.rocks,seconds:M.storm.seconds[level],deadline:r.time+M.storm.seconds[level],bumped:0});
   for(let i=0;i<M.storm.bears[level];i++){const g=c.gates[Math.min(c.gates.length-1,1+i)];hunter(f,{x:g.x+30,y:g.y+10,z:g.z-30},speedOf(level,1)*HUNT.pace);}
  }
  if(kind==="salvage"){
   const w=Missions.wreck(sys,own^0x85ebca6b,systems());
   // Loose pods keep out of the world, where the ship can't fly, and out of the star.
   const clear=[{...f.world},{x:sys.x,y:sys.y,z:sys.z,r:World.starRadius(sys)+2}];
   Object.assign(f,{wreck:w,hull:w.hull,seams:w.seams.map(seam=>({...seam,left:seam.hits,cracked:false})),pods:[],got:0,lost:0,total:w.pods,
    cracked:0,chain:1,lastPod:null,clear});
   for(let i=0;i<M.salvage.bears[level];i++){const a=f.rand()*TAU;hunter(f,{x:f.world.x+Math.cos(a)*HUNT.ring,y:f.world.y,z:f.world.z+Math.sin(a)*HUNT.ring},speedOf(Math.max(1,level),1)*HUNT.pace);}
  }
  if(kind==="shoal"){
   // The shoal hangs out from the world, away from the ship, each piece of glass with its note and its school (which way
   // a shard goes when the shoal splits) from the mission's own seed. The last few are prisms, spaced out round the rest.
   // Till the note is known nothing breaks, so each is one piece; after that a prism counts as the two shards in it.
   const H=M.shoal,R=f.rand,ship=r.flight.ship,w=f.world,first=!r.note,n=H.shards[first?"first":"fight"],shards=n-H.prisms*(first?1:2);
   const away=sub(w,ship),al=len(away)||1,d=H.out[0]+R()*(H.out[1]-H.out[0]);
   const centre={x:ship.x+away.x/al*d,y:ship.y+away.y/al*d*.3+8,z:ship.z+away.z/al*d};
   Object.assign(f,{shoal:true,first,total:n,shattered:0,heard:[],notes:H.notes,lances:[],nextLance:r.time+H.lance.first,recombined:0,splitShards:0});
   for(let i=0;i<shards;i++){
    const u=R()*2-1,a=R()*TAU,k=Math.sqrt(1-u*u),q=6+R()*10;
    const b=bearAt(f,{x:centre.x+k*Math.cos(a)*q,y:centre.y+u*q*.6,z:centre.z+k*Math.sin(a)*q},H.speed*(.9+R()*.2),"shard");
    Object.assign(b,{r:H.r,hunter:true,note:i%H.notes,school:i%3,ringUntil:-Infinity,t0:r.time-R()*(H.round.calm+H.round.gather+H.round.dart)});
   }
   for(let i=0;i<H.prisms;i++){const a=i/H.prisms*TAU;prismAt(f,{x:centre.x+Math.cos(a)*20,y:centre.y,z:centre.z+Math.sin(a)*20},{note:i%H.notes,school:i%3,slot:i});}
  }
  // The battle for the valley is fought on the ground, by the page (static/keys/battle.js): the run waits for how it
  // went (battleDone) or for the pilot to turn back (battleLeave). Its valley and line-up come from the mission's seed.
  if(kind==="battle")Object.assign(f,{waiting:true,battle:(own>>>0)||1});
  if(kind==="haul"){
   // A salvage of home's freighter: the seams cracked before are open, with nothing left behind them.
   const w=Missions.longHaul(sys,systems()),open=new Set(r.haul.open);
   const seams=w.seams.map(seam=>open.has(seam.id)?{...seam,pods:[],left:0,cracked:true}:{...seam,left:seam.hits,cracked:false});
   const clear=[{...f.world},{x:sys.x,y:sys.y,z:sys.z,r:World.starRadius(sys)+2}];
   Object.assign(f,{kind:"salvage",haul:true,wreck:w,hull:w.hull,seams,pods:[],got:0,lost:0,total:seams.reduce((k,seam)=>k+seam.pods.length,0),
    cracked:open.size,chain:1,lastPod:null,clear});
   for(let i=0;i<M.haul.bears;i++){const a=f.rand()*TAU;hunter(f,{x:f.world.x+Math.cos(a)*HUNT.ring,y:f.world.y,z:f.world.z+Math.sin(a)*HUNT.ring},speedOf(Math.max(1,level),1)*HUNT.pace);}
  }
  if(kind==="whale"){
   // A salvage of a Whale's harvesters, against its clock: when it runs out the Whale moves on with everyone left.
   const w=Missions.whale(sys,own^0x1b56c4e9,systems()),clear=[{...f.world},{x:sys.x,y:sys.y,z:sys.z,r:World.starRadius(sys)+2}];
   Object.assign(f,{kind:"salvage",whale:true,wreck:w,hull:w.hull,seams:w.seams.map(seam=>({...seam,left:seam.hits,cracked:false})),pods:[],got:0,lost:0,
    total:w.pods,cracked:0,chain:1,lastPod:null,clear,deadline:r.time+M.whale.seconds});
   const n=M.whale.bears[Math.max(1,Math.min(4,level))];
   for(let i=0;i<n;i++){const a=f.rand()*TAU;hunter(f,{x:f.world.x+Math.cos(a)*HUNT.ring,y:f.world.y,z:f.world.z+Math.sin(a)*HUNT.ring},speedOf(Math.max(1,level),1)*HUNT.pace);}
  }
  if(kind==="heart"){
   // Beyond the core: the line of lights out to URSA's heart, and its drones after the ship from the first light.
   const c=Missions.heart(sys),g=c.gates[0];
   Object.assign(f,{gates:c.gates,gate:0,heart:c.heart,arrived:false});
   for(let i=0;i<M.heart.bears;i++){const a=i/M.heart.bears*TAU;hunter(f,{x:g.x+Math.cos(a)*40,y:g.y-20,z:g.z+Math.sin(a)*40},speedOf(Math.max(1,level),1)*HUNT.pace);}
  }
  if(kind==="raid"){
   // The turrets first fire a couple of seconds in, each a little apart from the others, and the bay launches its first
   // bears soon after.
   const m=Missions.mothership(sys,own^0xc2b2ae35,systems()),A=M.raid,targets=m.targets.map(t=>({...t,left:t.hits,down:false}));
   for(const t of targets){if(t.kind==="turret")t.next=A.bolt.first+A.bolt.every[level]*f.rand();if(t.kind==="bay"){t.next=A.bay.lead;t.shut=0;}}
   Object.assign(f,{mothership:m,hull:m.hull,targets,generators:targets.filter(t=>t.kind==="generator").length,down:0,
    turrets:targets.filter(t=>t.kind==="turret").length,silenced:0,bolts:[],escape:null});
  }
  if(kind==="escort"){
   // The convoy sets off as the mission is taken; its first raid comes a few seconds later.
   const c=Missions.convoy(sys,own^0x3c6ef372,systems()),E=M.escort;
   Object.assign(f,{convoy:c,ships:c.ships.map(s=>{const at=Missions.convoyAt(c,s,0);return {...s,...at,fx:at.x,fy:at.y,fz:at.z,was:at.along,lost:false,through:false};}),
    gone:0,raid:0,raids:E.raids[level],nextRaid:r.time+E.lead,lost:0,through:0});
  }
  if(kind==="recon"){
   // The anomalies, each with its scan to fill, against the clock, and a bear or two circling the world.
   const R=M.recon,list=Missions.anomalies(sys,own^0x510e527f,systems());
   Object.assign(f,{anomalies:list.map(a=>({...a,scan:0,done:false,due:null})),scanned:0,total:list.length,seconds:R.seconds[level],deadline:r.time+R.seconds[level]});
   for(let i=0;i<R.bears[level];i++){const a=f.rand()*TAU;hunter(f,{x:f.world.x+Math.cos(a)*HUNT.ring,y:f.world.y,z:f.world.z+Math.sin(a)*HUNT.ring},speedOf(Math.max(1,level),1)*HUNT.pace);}
  }
  if(kind==="land"){
   // The valley is the world's own; the caches are laid out for this run, system and try.
   const valley=Ground.valleyOf(sys),caches=Ground.cachesIn(valley,own^0x27d4eb2f,M.land.caches[level]);
   Object.assign(f,{phase:"beacon",beacon:Missions.beacon(sys),valley,pad:Ground.padOf(valley),caches,found:0,total:caches.length,
    walker:null,since:r.time,touched:false,buried:Ground.buriedIn(valley,own^0x7feb352d,caches),weather:Ground.weatherOf(own^0x5bd1e995,level),
    strikes:[],strikeCount:0,nextStrike:null,pack:Foes.packOf(World.random((own^0x2c1b3c6d)>>>0),World.hash("groups:"+own),Ground.tier(level))});
   f.cells=Ground.cellsIn(valley,(own^0x632be59b)>>>0,level,caches,f.buried);f.perks={wide:0,long:0,pulse:0,guard:false};
   f.site=Ground.siteOf(valley);f.outpost=r.outposts.includes(sys.id);
   const had=Object.prototype.hasOwnProperty.call(r.tiers,sys.id)?r.tiers[sys.id]:null;f.tiers={mine:!!(had&&had.mine),dome:!!(had&&had.dome),drill:!!(had&&had.drill),bay:!!(had&&had.bay),stock:had?had.stock:0};
   // A friend's outpost at a world with none of your own: theirs stands at the level site, built as their code says,
   // and nothing is built there.
   const friend=!f.outpost&&f.site&&Object.prototype.hasOwnProperty.call(r.visits,sys.id)?r.visits[sys.id]:null;
   f.visit=friend?{pilot:friend.pilot}:null;if(friend)f.tiers={...friend.tiers,stock:0};
   // Defending it: its bears head for the friend's outpost, not the pilot. What's turned and what gets through counts in
   // this run only; nothing is kept for the friend or sent anywhere.
   f.defence=friend?{turned:0,breached:0,held:false}:null;
   // Bears in the open country (Ground.WILD): by the storm's size, from the run's seed, none during a defence.
   f.wild=f.defence?[]:Ground.wildIn(valley,(own^0x6a09e667)>>>0,level);
   if(f.site)f.site.open=f.visit?true:f.outpost&&!nextTier(f);
   // The sidearm crate, one landing in two, and the sidearm in hand: the one carried down, till a crate's is picked up.
   // Its seeds are hashed, as a source's first draw barely moves between seeds a little apart.
   const frame=Kit.crateFrame(World.random(World.hash("crate:"+own)));
   f.crate=Ground.crateIn(valley,World.hash("crate at:"+own),frame,[...caches,f.buried,...f.cells]);
   f.arms={carried:r.kit.carried,found:null,using:"carried",cutter:false};
   // The world's places (static/keys/places.js), out past the city: the same every landing, and those found already.
   const kept=Object.prototype.hasOwnProperty.call(r.places,sys.id)?r.places[sys.id]:{found:[],seen:false,dug:{},cut:{}};
   f.places=Places.placesOf(valley);f.placesFound=new Set(kept.found);f.waymarkSeen=kept.seen||kept.found.includes("waymark");
   // The veins and wrecks the cutter works (static/keys/places.js): each gives again 20 hours after it last gave.
   f.lastWorked={...kept.dug,...kept.cut};
   f.works=f.places.filter(p=>Places.WORK[p.kind])
    .map(p=>({id:p.id,kind:p.kind,place:true,x:p.x,y:p.y,z:p.z,r:Places.WORK[p.kind].r,open:false}));f.gun={next:-Infinity,bolts:[],queue:[],ids:0,shotAt:-Infinity,recoil:0};
  }
  return f;
 }
 // Take a mission the system offers. One at a time, and not mid-jump or after the end.
 function take(kind){
  if(r.over||r.fight||r.docked||r.flight.jump||!r.offers.includes(kind))return false;
  const f=missionAt(kind,r.flight.system);r.fight=f;r.offers=[];
  // The Long Haul says the seams still sealed, how many are open already, and the pods behind them.
  const brief=f.haul?{seams:f.seams.length-f.cracked,open:f.cracked,pods:f.total}:kind==="battle"?{seed:f.battle,world:f.id}:kind==="shoal"?{shards:f.total,notes:f.notes,first:f.first}:kind==="recon"?{anomalies:f.total,seconds:f.seconds}:Missions.brief(kind,f.level);
  r.events.push({kind:"mission",mission:kind,system:f.system,level:f.level,flavour:f.flavour,...brief,
   waves:f.waves,bears:kind==="bonus"?f.size:kind==="escort"?brief.bears:undefined});
  return true;
 }
 function end(f,result,points){
  r.fight=null;if(result==="done"){r.missions++;if(points)r.score+=points;}
  const key=(f.haul?"haul":f.whale?"whale":f.kind)+":"+f.id;
  if(f.kind!=="defend")r.done[key]=result==="done"||f.kind==="bonus"||r.done[key]||false;
  offerHere();
 }
 // A landing. Through the beacon, the ship goes down: it stops where it passed through, and the run is on the ground
 // till it comes back up. The ship lands, the pilot climbs out and walks, the cutter opens caches, and back at the
 // hatch the pilot climbs aboard and the ship takes off.
 const grounded=()=>!!r.fight&&r.fight.kind==="land"&&r.fight.phase!=="beacon";
 function down(f,at){
  const s=r.flight.ship;f.phase="down";f.since=at;s.vx=s.vy=s.vz=0;s.speed=0;s.thrusting=s.boosting=false;r.lasers=[];r.queued=[];
  r.events.push({kind:"landing"});
 }
 function found(f,c,at){
  const L=M.land,points=L.perCache;c.open=true;c.at=at;f.found++;r.score+=points;r.salvage[c.kind==="part"?"parts":"paint"]++;
  r.pops.push({x:c.x,y:c.y+c.r+1,z:c.z,points,long:false,life:SCORE.pop});
  r.events.push({kind:"cache",found:f.found,total:f.total,item:c.kind,points});
 }
 // The buried cache cut free: parts for the hangar and points, a bonus the landing's reward doesn't need.
 function dug(f,c,at){
  const B=Ground.BURIED;c.open=true;c.at=at;r.score+=B.points;r.salvage.parts+=B.parts;
  r.pops.push({x:c.x,y:c.y+c.r+1,z:c.z,points:B.points,long:false,life:SCORE.pop});
  r.events.push({kind:"dug",parts:B.parts,points:B.points});
 }
 // What the level site builds next: its pad and beacon, then its mine, then its shield dome, then its deeper drill; or
 // nothing, all built. The drill takes the world's own resource; everything else takes parts.
 const nextTier=f=>f.visit?null:!f.outpost?"pad":Mine.NEXT.find(t=>!f.tiers[t])||null;
 // The drill and the repair bay take the world's own resource; everything else takes parts.
 const owes=t=>t==="drill"?Mine.DRILL.resource:t==="bay"?Mine.BAY.resource:0;
 const tierCost=t=>t==="pad"?Ground.SITE.parts:owes(t)?0:Mine.COST[t];
 const affords=(f,t)=>owes(t)?f.tiers.stock>=owes(t):r.salvage.parts>=tierCost(t);
 // Built at the level site from parts in the hold: an outpost's pad and beacon, then its mine, then its dome. It scores
 // nothing. The ring is done with once everything's built.
 function build(f){
  const tier=nextTier(f),n=tierCost(tier);r.salvage.parts-=n;
  if(tier==="pad"){f.outpost=true;r.outposts=tidyOutposts([...r.outposts,f.id]);r.events.push({kind:"built",world:f.id,parts:n});}
  else if(owes(tier)){const k=owes(tier);f.tiers[tier]=true;f.tiers.stock-=k;r.tiers={...r.tiers,[f.id]:{...f.tiers}};r.events.push({kind:"built",world:f.id,resource:k,tier,level:f.level});}
  else{f.tiers[tier]=true;r.tiers={...r.tiers,[f.id]:{...f.tiers}};r.events.push({kind:"built",world:f.id,parts:n,tier});}
  f.site.open=!nextTier(f);
 }
 // The caches the cutter can work on: those laid out for the landing, and the buried one once the scanner has found it.
 // The level site too, with something left to build there and the parts for it in the hold: a new outpost only while
 // the device keeps fewer than the most.
 const workable=f=>{const list=f.buried.seen&&!f.buried.open?[...f.caches,f.buried]:[...f.caches];
  if(f.works)for(const w of f.works)if(workReady(f,w))list.push(w);
  const tier=f.site?nextTier(f):null;
  if(tier&&!(tier==="pad"&&outpostsFull())&&affords(f,tier))list.push(f.site);return list;};
 // With the most outposts the device keeps already built, no more are built.
 const outpostsFull=()=>r.outposts.length>=Ground.SITE.most;
 // Lightning in a step. Its ring lights where the next strike will fall. Returns the strikes that fall in the step, in
 // the order they fall, each with whether it hits: one that falls on the pilot, close to the ground and not just hit,
 // before they're back aboard, takes a shield. Where the pilot was when it fell is taken along the step.
 function lightning(f,w,was,t0,dt,boards){
  const S=Ground.WEATHER.strike,falls=[];
  f.strikes=f.strikes.filter(s=>!s.struck||r.time-s.at<1);
  if(f.nextStrike!==null&&r.time>=f.nextStrike-S.warn){
   f.strikes.push({id:f.strikeCount++,at:f.nextStrike,...Ground.strikeAt(f.valley,f.weather,w),struck:false});
   f.nextStrike+=f.weather.every+(f.weather.rand()*2-1)*S.jitter;r.events.push({kind:"warning",first:f.strikeCount===1});
  }
  for(const s of [...f.strikes].sort((a,b)=>a.at-b.at)){
   if(s.struck||s.at>r.time)continue;s.struck=true;
   const k=dt>0?Math.max(0,Math.min(1,(s.at-t0)/dt)):1,x=was.x+(w.x-was.x)*k,y=was.y+(w.y-was.y)*k,z=was.z+(w.z-was.z)*k;
   falls.push({at:s.at,near:(boards===null||s.at<boards)&&Math.hypot(x-s.x,z-s.z)<s.r&&y-s.y<S.high,hit:false});
  }
  return falls;
 }
 // How many bears a landing has in all: its groups' (static/keys/foes.js), or at a friend's outpost one after another.
 const bearsAll=f=>f.defence?Ground.PROWL.all[Ground.tier(f.level)]:f.pack.total;
 // Bears on foot in a step. Returns each bear that comes within reach of the pilot in the step, and where along the step
 // it does, before the pilot is back aboard; the ice that comes down in it; and what the bears do, to be said, each with
 // its moment.
 function prowling(f,w,was,t0,dt,boards){
  if(f.defence)return besieging(f,w,was,t0,dt,boards);
  const P=Ground.PROWL,pack=f.pack,near=[],ice=[],said=[];
  // The wild bears amble about where they lie till one sees the pilot; then it comes for them as any bear on foot does,
  // from the nearest way round the wrap.
  if(f.wild&&f.wild.length){
   for(const b of [...f.wild]){
    Ground.amble(f.valley,b,dt);
    // Not in the step the pilot climbs aboard: the ship lifts with no bear on foot left behind it.
    if(boards===null&&Ground.apart(b,was)<Ground.WILD.sight){
     wake(f,b,was);
    }
   }
  }
  hunting(f,w,was,t0,dt,boards,near,ice,said);
  running(f,dt);
  return {near,through:[],ice,said};
 }
 // The bulls run off, till they're gone.
 function running(f,dt){
  const P=Ground.PROWL,pack=f.pack;
  for(const u of pack.bulls){
   const go=P.run*Math.max(0,Math.min(dt,u.life));u.x+=Math.sin(u.yaw)*go;u.z-=Math.cos(u.yaw)*go;u.life-=dt;
   u.y=Ground.height(f.valley,u.x,u.z);
  }
  if(pack.bulls.some(u=>u.life<=0))pack.bulls=pack.bulls.filter(u=>u.life>0);
 }
 // The bears that come for the pilot (static/keys/foes.js), through a step. They decide what to do on a clock of their own,
 // so the step is played in parts: up to each beat of it (there are Foes.BEATS to a tick) and each moment another bear
 // comes in, with the pilot where they are at that moment. So one long step plays out as short ones would.
 const paw={x:0,y:0,z:0},herePilot={x:0,y:0,z:0},nextPilot={x:0,y:0,z:0};
 function hunting(f,w,was,t0,dt,boards,near,ice,said){
  const pack=f.pack,k=Ground.tier(f.level),end=t0+dt,T=Foes.TICK/Foes.BEATS;
  if(pack.from===null)pack.from=t0;
  // Time spent off the ground, if any, isn't caught up on.
  if(pack.from+pack.beats*T<t0-T*1.5)pack.beats=Math.floor((t0-pack.from)/T);
  const place=(at,out)=>{const u=dt>0?Math.max(0,Math.min(1,(at-t0)/dt)):1;out.x=was.x+(w.x-was.x)*u;out.y=was.y+(w.y-was.y)*u;out.z=was.z+(w.z-was.z)*u;return out;};
  const vx=dt>0?(w.x-was.x)/dt:0,vz=dt>0?(w.z-was.z)/dt:0;
  const room=()=>{let n=0;for(const b of pack.bears)if(!b.wild)n++;return n<Foes.SQUAD.most[k];};
  let from=t0;place(from,herePilot);
  for(;;){
   while(pack.come<pack.total&&pack.group<pack.plan.length&&from>=pack.next-1e-9&&room())comes(f,herePilot,k,from,said);
   const due=pack.from+(pack.beats+1)*T,beat=due<=end+1e-9;let to=beat?Math.max(from,Math.min(end,due)):end,arrival=false;
   if(pack.come<pack.total&&pack.next>from+1e-9&&pack.next<to-1e-9&&room()){to=pack.next;arrival=true;}
   place(to,nextPilot);
   if(to>from)for(const b of pack.bears){
    paw.x=b.x;paw.y=b.y;paw.z=b.z;const dazed=b.dazed>0;Foes.move(f.valley,f.pad,pack,b,herePilot,to-from,k);
    const t=dazed?null:Ground.swipes(b,herePilot,paw,nextPilot),at=t===null?null:from+t*(to-from);
    if(at!==null&&(boards===null||at<boards)&&!near.some(h=>h.b===b)&&Foes.swipes(pack,b,nextPilot,k))near.push({at,b,x:paw.x+(b.x-paw.x)*t,z:paw.z+(b.z-paw.z)*t,from:place(at,{})});
   }
   from=to;const p=herePilot;p.x=nextPilot.x;p.y=nextPilot.y;p.z=nextPilot.z;
   if(beat&&!arrival&&++pack.beats%Foes.BEATS===0){pack.ticks++;const n=said.length;Foes.think(f.valley,f.pad,pack,herePilot,vx,vz,k,from,said);for(let i=n;i<said.length;i++)said[i]={at:from,e:said[i]};}
   if(from>=end-1e-12&&pack.from+(pack.beats+1)*T>end+1e-9)break;
  }
  // Ice coming down in the step: on the pilot, if they're still in its ring then and near the ground.
  for(const l of pack.lobs){
   if(l.struck||l.at>end+1e-9)continue;l.struck=true;const at=Math.min(l.at,end),p=place(at,nextPilot);
   ice.push({at,ice:true,l,near:(boards===null||at<boards)&&Math.hypot(p.x-l.x,p.z-l.z)<l.r&&p.y-l.y<Foes.POLAR.high,hit:false});
  }
  if(pack.lobs.some(l=>l.struck&&end-l.at>1))pack.lobs=pack.lobs.filter(l=>!l.struck||end-l.at<=1);
 }
 // A bear thrown back by a swipe, from where it was at the moment it swiped, sliding on through the rest of the step.
 function flung(f,h){
  const b=h.b,w=f.walker;if(!h.from){Ground.thrown(b,w);return;}
  b.x=h.x;b.z=h.z;Ground.thrown(b,h.from);Ground.prowl(f.valley,f.pad,b,w,r.time-h.at,0);
 }
 // The next bear comes in: a group is said as its first does, with any type in it the pilot hasn't met on foot in this run.
 function comes(f,p,k,at,said){
  const pack=f.pack,S=Foes.SQUAD,i=pack.group,plan=pack.plan[i],start=pack.out===0,b=Foes.arrives(f.valley,f.pad,pack,p,k);
  const say=e=>said.push({at,e});say({kind:"prowler",first:pack.come===1,left:pack.total-pack.come,...(b.type?{type:b.type}:{})});
  if(start){
   if(plan.length>1)say({kind:"group",number:i+1,of:pack.plan.length,bears:plan.length,types:plan.filter(t=>t!=="bear")});
   for(const type of plan)if(type!=="bear"&&!r.metAfoot.includes(type)){r.metAfoot.push(type);say({kind:"newfoe",type});}
  }
  if(++pack.out>=plan.length){pack.group++;pack.out=0;pack.next=at+S.patience;}else pack.next=at+S.gap[k];
 }
 // A bear of a group turned. The whole of it turned, there's a lull before the next, and a few points for a group of two
 // or more.
 function thinned(f,b,at){
  const pack=f.pack,S=Foes.SQUAD,q=pack.squads&&b.squad!==undefined?pack.squads[b.squad]:null;if(!q||--q.left>0)return;
  const points=q.size>1?S.points:0,last=pack.squads.every(o=>o.left===0);
  if(points){r.score+=points;r.pops.push({x:b.x,y:b.y+3.2,z:b.z,points,long:false,life:SCORE.pop});}
  if(q.size>1)r.events.push({kind:"cleared",bears:q.size,points,score:r.score,last});
  // (Put off for good, as the tests do, stays put off.)
  if(!last&&pack.out===0&&Number.isFinite(pack.next)&&pack.squads.every((o,i)=>i>=pack.group||o.left===0))pack.next=Math.min(pack.next,at+S.lull[Ground.tier(f.level)]);
 }
 // At a friend's outpost, bears on foot in a step. While fewer than the storm level allows are about, and not all have
 // come, the next comes once it's due. Each comes in round the outpost and heads for it instead of the pilot, or slides on
 // from its throw, still swiping a pilot in its way. Each that
 // reaches it in the step is returned too, with the moment it does, so a bear turned before that moment is turned and
 // one turned after it has got through, whatever the frame rate (Codex on #461).
 function besieging(f,w,was,t0,dt,boards){
  const P=Ground.PROWL,k=Ground.tier(f.level),pack=f.pack,near=[],through=[],aim=f.site;
  if(pack.come<P.all[k]&&pack.bears.length<P.most[k]&&r.time>=pack.next){
   pack.bears.push(Ground.prowler(f.valley,f.pad,aim,pack.rand,++pack.come));pack.next=r.time+P.every[k];
   r.events.push({kind:"prowler",first:pack.come===1,left:P.all[k]-pack.come,visit:f.visit.pilot});
  }
  for(const b of [...pack.bears]){
   const bw={x:b.x,y:b.y,z:b.z},dazed=b.dazed>0;Ground.prowl(f.valley,f.pad,b,aim,dt,P.speed[k]);
   const gets=dazed?null:Ground.within(bw,b,f.site.x,f.site.z,f.site.r+P.r),gone=gets===null?Infinity:t0+gets*dt;
   if(gets!==null)through.push({at:gone,b});
   const t=dazed?null:Ground.swipes(b,was,bw,w),at=t===null?null:t0+t*dt;
   if(at!==null&&at<gone&&(boards===null||at<boards))near.push({at,b});
  }
  running(f,dt);
  return {near,through,ice:[],said:[]};
 }
 // A wild bear wakes, seeing the pilot or struck by a bolt: it joins the bears on foot, set the nearest way round the
 // world from the pilot, as they and the bolts are.
 function wake(f,b,from){
  const d=Ground.toward(from,b);b.x=from.x+d.x;b.z=from.z+d.z;b.idle=false;
  f.wild.splice(f.wild.indexOf(b),1);f.pack.bears.push(b);r.events.push({kind:"wild",left:f.wild.length});
 }
 // When along a step the first bear at a friend's outpost would get through, as prowling moves it, or null.
 function firstThrough(f,dt){
  const P=Ground.PROWL,k=Ground.tier(f.level),R=f.site.r+P.r;let first=null;
  for(const b of f.pack.bears){if(b.dazed>0)continue;const c={...b};Ground.prowl(f.valley,f.pad,c,f.site,dt,P.speed[k]);
   // A bear already there at the step's start gets through at its start, so it's no reason to split the step.
   const t=Ground.within(b,c,f.site.x,f.site.z,R);if(t!==null&&t*dt>1e-6&&(first===null||t<first))first=t;}
  return first===null?null:first*dt;
 }
 // A bear at a friend's outpost gets through: it does no harm, and it's gone, and counted, so nothing after in the step
 // turns or tags it (Codex on #461). One thrown back by a swipe or the guard earlier in the step was dazed then, and no
 // longer on the way it was heading, so it doesn't get through.
 function breach(f,b){
  const P=Ground.PROWL,d=f.defence,pack=f.pack,i=pack.bears.indexOf(b);if(b.turned||b.through||b.dazed>0||i<0)return;
  pack.bears.splice(i,1);b.through=true;d.breached++;
  r.events.push({kind:"breach",breached:d.breached,left:pack.bears.length+P.all[Ground.tier(f.level)]-pack.come,visit:f.visit.pilot});
 }
 // A bear on foot turned into a bull by the cutter's beam: points, and the bull runs off away from the pilot.
 function calf(f,b,at,by){
  const P=Ground.PROWL,w=f.walker,pack=f.pack,i=pack.bears.indexOf(b);if(b.turned||b.through||i<0)return;
  b.turned=true;pack.bears.splice(i,1);
  pack.bulls.push({id:b.id,x:b.x,y:b.y,z:b.z,yaw:Math.atan2(b.x-w.x,-(b.z-w.z)),life:P.life,bound:b.bound});
  if(f.defence)f.defence.turned++;
  r.score+=P.points;r.turned++;r.pops.push({x:b.x,y:b.y+2.2,z:b.z,points:P.points,long:false,life:SCORE.pop});
  r.events.push({kind:"bull",ground:true,score:r.score,points:P.points,combo:1,long:false,
   // Still to turn: those about, those still to come and the wild ones still lying out in the open country.
   left:pack.bears.length+bearsAll(f)-pack.come+(f.wild?f.wild.length:0),...(by?{by}:{}),...(b.type?{type:b.type}:{})});
  thinned(f,b,at);
 }
 // A friend's outpost held: every bear has come and none is left. Turned without one getting through scores a bonus.
 function held(f){
  const d=f.defence,P=Ground.PROWL,pack=f.pack;
  if(!d||d.held||pack.come<P.all[Ground.tier(f.level)]||pack.bears.length)return;
  d.held=true;const points=d.breached?0:SCORE.held;r.score+=points;
  r.events.push({kind:"held",turned:d.turned,breached:d.breached,points,score:r.score,visit:f.visit.pilot});
 }
 // The rover's bed unloaded at the ship: its load banked as the world's resource, where the page keeps the home record
 // (work), which says how much it took; without one, all of it.
 function unload(f){
  const load=f.rover.bed;f.rover.bed=0;
  const given=typeof work==="function"?work("load",f.id,null,load):null;
  r.events.push({kind:"unloaded",world:f.id,got:given?Math.max(0,Math.floor(Number(given.got)||0)):load});
 }
 function aboard(f,at){
  // Climbing aboard with a load still in the rover's bed, away from the ship, leaves the load on the world.
  if(f.rover&&f.rover.bed>0)r.events.push({kind:"unloaded",world:f.id,got:0,left:f.rover.bed});
  f.phase="up";f.since=at;f.walker.cut=null;if(f.rover&&f.rover.phase!=="stowed")f.rover=Rover.stowed(f.pad,f.rover.kit);f.strikes=[];f.pack.bears=[];f.pack.lobs=[];f.gun.bolts=[];f.gun.queue=[];r.events.push({kind:"aboard",found:f.found,total:f.total});}
 // The cutter's beam as the cells picked up make it at a moment: the wide beam reaches round further and turns a bear
 // faster, the long beam reaches further, each till it runs down.
 function beamOf(f,t){
  const C=Ground.CELL,wide=f.perks.wide>t,long=f.perks.long>t;
  return {reach:long?C.long.reach:Ground.BEAM.reach,cone:wide?C.wide.cone:Ground.BEAM.cone,hold:wide?C.wide.hold:Ground.BEAM.hold};
 }
 // A cell picked up: what it does, from that moment.
 function pick(f,c,at){
  const C=Ground.CELL,w=f.walker;c.taken=true;c.at=at;
  if(c.kind==="wide")f.perks.wide=at+C.wide.seconds;
  if(c.kind==="long")f.perks.long=at+C.long.seconds;
  if(c.kind==="pulse")f.perks.pulse++;
  // A full tank from the moment it's picked up: on the jets, less what they've burned since, a second a second.
  if(c.kind==="jets"){w.fuelMost=C.jets.fuel;w.refill=C.jets.refill;w.fuel=Math.max(0,C.jets.fuel-(w.jetting?r.time-at:0));w.dry=false;}
  if(c.kind==="guard")f.perks.guard=true;
  r.events.push({kind:"cell",cell:c.kind,...(c.kind==="wide"||c.kind==="long"?{seconds:C[c.kind].seconds}:{})});
  if(c.kind==="scan"&&!f.buried.seen&&!f.buried.open){f.buried.seen=true;f.buried.seenAt=at;r.events.push({kind:"scanned",by:"cell"});}
 }
 // The pulse, held with bears close by: every one of them turns into a bull at once, and it's spent.
 function pulse(f,at){
  const w=f.walker,near=f.pack.bears.filter(b=>!b.turned&&Math.hypot(b.x-w.x,b.z-w.z)<Ground.CELL.pulse.reach);
  if(!near.length)return;f.perks.pulse--;r.events.push({kind:"pulse",bears:near.length});
  for(const b of near)calf(f,b,at);
 }
 // Back up, the ship is just outside the beacon, drifting out from the world. Every cache found, the landing is done
 // and pays its reward; any left behind, and it's offered here again, laid out afresh.
 function lifted(f){
  const b=f.beacon,s=r.flight.ship,drift=12;
  Object.assign(s,{x:b.x+b.nx*4,y:b.y+b.ny*4,z:b.z+b.nz*4,vx:b.nx*drift,vy:b.ny*drift,vz:b.nz*drift,speed:drift,thrusting:false,boosting:false,
   yaw:Math.atan2(b.nx,-b.nz),pitch:Math.max(-r.flight.fly.pitchMost,Math.min(r.flight.fly.pitchMost,Math.asin(b.ny)))});
  if(f.found===f.total){
   const points=M.land.reward+M.land.perLevel*f.level;
   r.events.push({kind:"done",mission:"land",points,found:f.found,total:f.total});end(f,"done",points);
  }else{r.events.push({kind:"back",mission:"land",found:f.found,total:f.total});end(f,"back");}
 }
 // The sidearm in hand, and what it fires.
 const inHand=f=>f.arms.using==="found"&&f.arms.found?f.arms.found:f.arms.carried;
 // The crate walked into: its frame is in the pilot's hand for the rest of the landing, and theirs from then on.
 // A place found, walked up to: kept for the rest of the run, and said, with how many of the world's are found now. The
 // waymark found is seen too.
 function keepPlaces(f){const kept=Object.prototype.hasOwnProperty.call(r.places,f.id)?r.places[f.id]:{dug:{},cut:{}};
  r.places={...r.places,[f.id]:{found:[...f.placesFound],seen:f.waymarkSeen,dug:{...kept.dug},cut:{...kept.cut}}};}
 function reached(f,p){
  if(f.placesFound.has(p.id))return;f.placesFound.add(p.id);if(p.kind==="waymark")f.waymarkSeen=true;keepPlaces(f);
  const at=r.flight.galaxy.systems.find(s=>s.id===f.id);
  r.events.push({kind:"place",world:f.id,name:at&&at.coin?at.coin.name:f.id,ready:!!f.works&&f.works.some(w=>w.id===p.id&&workReady(f,w)),id:p.id,place:p.kind,found:f.places.filter(q=>f.placesFound.has(q.id)).length,total:f.places.length});
 }
 // The time now, for veins and wrecks: the clock the run began at and its own time since, or the device's clock where the
 // page gives it and it's later (a run left paused for hours keeps no time of its own).
 const runNow=()=>{const own=r.began+r.time*1000,wall=typeof clock==="function"?Number(clock()):NaN;return Number.isFinite(wall)&&wall>own?wall:own;};
 // Whether a vein or a wreck gives now.
 const workReady=(f,w)=>!w.open&&Places.ready(w.kind,f.lastWorked[w.id],runNow());
 // A vein dug: 4 of the world's own resource, kept by the home record (static/keys/home.js). A wreck cut open: 2 parts
 // for the run's hold. Either gives nothing more for 20 hours.
 function worked(f,w,at){
  w.open=true;f.lastWorked[w.id]=new Date(runNow()).toISOString();
  const kept=Object.prototype.hasOwnProperty.call(r.places,f.id)?r.places[f.id]:{found:[],seen:false,dug:{},cut:{}};
  r.places={...r.places,[f.id]:{...kept,[w.kind==="vein"?"dug":"cut"]:{...(w.kind==="vein"?kept.dug:kept.cut),[w.id]:f.lastWorked[w.id]}}};
  // Where the page keeps the home record (work), it says what this gave: in another tab the vein may have been dug or
  // the wreck cut since this run began, and a full store banks less. Without one, what a vein or a wreck gives.
  const given=typeof work==="function"?work(w.kind,f.id,w.id):null;
  if(w.kind==="vein"){const got=given?Math.max(0,Math.floor(Number(given.got)||0)):Places.WORK.vein.resource;
   // With the rover parked by the vein, its bed takes as much again, to bank at the ship (Rover.BED).
   const v=f.rover,bed=got>0&&v&&v.phase==="out"&&!v.driving&&Ground.apart(v,w)<=Rover.BED.reach?Math.min(got,v.kit.most-v.bed):0;
   if(bed>0)v.bed+=bed;
   r.events.push({kind:"vein",world:f.id,id:w.id,got,...(bed>0?{bed,load:v.bed}:{})});}
  else{const parts=given&&!given.cut?0:Places.WORK.wreck.parts;r.salvage.parts+=parts;r.events.push({kind:"wreck",world:f.id,id:w.id,parts});}
 }
 function sighted(f){
  if(f.waymarkSeen)return;f.waymarkSeen=true;keepPlaces(f);r.events.push({kind:"waymark",world:f.id});
 }
 function armed(f,at){
  const c=f.crate;c.taken=true;c.at=at;f.arms.found=Kit.tidy({frame:c.frame});f.arms.using="found";
  const first=!r.kit.found.includes(c.frame);if(first)r.kit.found=Kit.owned([...r.kit.found,c.frame]).filter(x=>!Kit.FRAMES[x].start);
  r.events.push({kind:"armed",frame:c.frame,name:Kit.FRAMES[c.frame].name,first});
 }
 // Swap between the sidearm carried down and the one found, on the ground. Says whether it swapped.
 function swap(){
  const f=r.fight;if(!f||f.kind!=="land"||f.phase!=="ground"||!f.arms.found||r.over)return false;
  f.arms.using=f.arms.using==="found"?"carried":"found";f.gun.queue=[];
  const t=inHand(f);r.events.push({kind:"swapped",frame:t.frame,name:t.name});return true;
 }
 // A bolt leaving the sidearm at a moment: from in front of the pilot's eye, along their aim turned by its yaw.
 function release(f,w,b,when,s,frame){
  const yaw=w.yaw+b.yaw,d=Ground.forward(yaw,w.pitch+(b.pitch||0)),e=Ground.eye(w),m=Ground.SHOT.muzzle;
  f.gun.bolts.push({id:++f.gun.ids,x:e.x+d.x*m,y:e.y+d.y*m,z:e.z+d.z*m,dx:d.x,dy:d.y,dz:d.z,speed:s.speed,left:s.life,from:when,
   size:s.size,colour:s.colour,frame});
 }
 // The sidearm through a step: volleys at its own pace while Fire is held, from the moment the last allowed (so the same
 // bolts leave at any frame rate), a burst's later bolts leaving after their gap, Fire held or not, and every bolt in
 // flight flown to the step's end, or to the moment the pilot is aboard. Hits are taken in the order they happen: a bear
 // turned by one (or by the beam or a pulse, given in gone with when) is passed through by the bolts after it, so one
 // long step plays out as short ones would. Returns the hits, soonest first, and when each bear turned by them turns.
 function shooting(f,w,t0,dt,firing,until,gone){
  const g=f.gun,t=inHand(f),s=Kit.shots(t),end=t0+dt,stop=Math.min(end,until),most=Kit.BASE.hits;
  // Each volley kicks at the moment it leaves, and the recoil settles between them and on to the step's end.
  let since=t0;const settle=to=>{g.recoil=Math.max(0,g.recoil||0)*Math.exp(-(to-since)*RECOIL.settle);since=to;};
  if(firing){
   for(let v=Math.max(g.next,t0);v<=end&&v<until;v+=s.cooldown){
    g.next=v+s.cooldown;g.shotAt=v;settle(v);g.recoil=Math.min(RECOIL.most,g.recoil+RECOIL.kick);
    r.events.push({kind:"shot",frame:t.frame,bolts:s.bolts.length});
    for(const b of s.bolts)g.queue.push({b,at:v+b.delay,s,frame:t.frame});
   }
  }
  settle(end);
  const due=g.queue.filter(q=>q.at<=end&&q.at<until);g.queue=g.queue.filter(q=>!due.includes(q));
  for(const q of due)release(f,w,q.b,q.at,q.s,q.frame);
  // Each bolt's flight through the step, and the first bear in its way not yet turned when it gets there.
  const flights=g.bolts.map(b=>{const from=Math.max(b.from,t0),span=Math.max(0,Math.min(stop-from,b.left)),go=b.speed*span;
   return {b,from,span,a:{x:b.x,y:b.y,z:b.z},z:{x:b.x+b.dx*go,y:b.y+b.dy*go,z:b.z+b.dz*go},hit:null};});
  // A wild bear is seen from further off than it sees the pilot, so a bolt finds one still ambling too, the nearest way
  // round from the pilot; not in the step they climb aboard, as then none wakes to be left behind.
  const wild=until===Infinity&&f.wild?f.wild.map(b=>{const d=Ground.toward(w,b);return {bear:b,at:{x:w.x+d.x,y:b.y,z:w.z+d.z}};}):[];
  const marks=[...f.pack.bears.map(b=>({bear:b,at:b})),...wild];
  const first=l=>{let best=null;for(const {bear,at:place} of marks){if(bear.turned)continue;const u=Ground.strikes(l.a,l.z,place);if(u===null)continue;
   const at=l.from+u*l.span,off=gone.get(bear);if(at>=until||off!==undefined&&at>=off)continue;if(!best||at<best.at)best={bear,at};}return best;};
  for(const l of flights)l.hit=first(l);
  const hits=[],count=new Map(),turned=new Map();
  for(;;){
   let next=null;for(const l of flights)if(l.hit&&!l.done&&(!next||l.hit.at<next.hit.at))next=l;
   if(!next)break;next.done=true;const {bear,at}=next.hit;
   // A bolt a Panda's shield stops does nothing but glance off it.
   if(Foes.shielded(bear,next.b.dx,next.b.dz)){hits.push({bear,at,blocked:true});continue;}
   const n=(count.get(bear)??(bear.hits||0))+1,need=Foes.hits(bear,most);count.set(bear,n);
   hits.push({bear,at,dx:next.b.dx,dz:next.b.dz,need});
   if(n>=need&&!turned.has(bear)){turned.set(bear,at);if(!gone.has(bear)||gone.get(bear)>at)gone.set(bear,at);
    for(const l of flights)if(!l.done&&l.hit&&l.hit.bear===bear&&l.hit.at>=at)l.hit=first(l);}
  }
  for(const l of flights){
   const b=l.b;b.from=end;if(l.done){b.left=0;continue;}
   // Flown on: gone once its life is up, once it meets the ground, and once the pilot is aboard.
   Object.assign(b,l.z);b.left-=l.span;if(stop<end||b.y<Ground.groundAt(f.valley,b.x,b.z))b.left=0;
  }
  g.bolts=g.bolts.filter(b=>b.left>1e-9);
  return {hits,turned};
 }
 // A step on the ground: the ship going down or up, or the pilot walking. What happens as the pilot walks is taken in
 // the order it happened, so one long frame plays out as short ones would: the scanner finding the buried cache, a
 // cache cut open, the pilot reaching the hatch and lightning striking. A cache that opens after the pilot is aboard
 // doesn't count, and a strike that takes the last shield ends the run where it falls, so nothing after it counts.
 function landStep(f,dt,input){
  const L=M.land,t0=r.time-dt;
  if(f.phase==="down"){
   if(!f.touched&&r.time-f.since>=L.down){f.touched=true;r.events.push({kind:"touchdown"});}
   if(r.time-f.since>=L.down+L.out){
    f.phase="ground";f.walker=Ground.walker(f.pad);f.rover=Rover.stowed(f.pad,kit());wellKept(f);f.nextStrike=f.weather.lightning?r.time+Ground.WEATHER.strike.first:null;
    f.pack.next=r.time+Ground.PROWL.first;
    r.events.push({kind:"out",world:f.id,name:(r.flight.galaxy.systems.find(x=>x.id===f.id)?.coin?.name)||f.id,wind:f.weather.push>0,lightning:f.weather.lightning,...(f.visit?{visit:f.visit.pilot}:{})});
    // An outpost's repair bay (static/keys/mine.js) repairs one of the ship's shields each landing there.
    if(f.outpost&&f.tiers.bay&&r.shields<SHIP.shields){r.shields++;r.events.push({kind:"repaired",shields:r.shields,by:"bay"});}
   }
   return;
  }
  if(f.phase==="up"){if(r.time-f.since>=L.climb+L.up)lifted(f);return;}
  // At a friend's outpost, a step in which a bear gets through is played as two: up to just before that moment, and
  // from it. The step works out what the pilot, the beam, the bolts and the bears do in turn, each knowing what came
  // before it but not what a bear getting through later changes, so no bear gets through partway through a step;
  // it does so at the start of one, before anything else then (Codex on #461).
  const split=f.defence?firstThrough(f,dt):null;
  if(split!==null&&split>1e-6&&split<dt-1e-6){
   // How long the pilot is safe for after a hit goes across the cut unchanged, and not being safe stays so (Codex).
   const end=r.time,safeTill=r.safe>0?end+r.safe:-Infinity,part=split-1e-7;
   r.time=end-dt+part;r.safe=Math.max(0,safeTill-r.time);landStep(f,part,input);
   const till=r.safe>0?r.time+r.safe:-Infinity;r.time=end;r.safe=Math.max(0,till-end);
   if(!r.over&&r.fight===f&&f.phase==="ground")landStep(f,dt-part,input);
   return;
  }
  const w=f.walker,was={x:w.x,y:w.y,z:w.z},at=k=>k===null?null:t0+k*dt;
  // At the rover's wheel (static/keys/rover.js), the pilot goes where it goes: no cutter, no sidearm and no jets, and
  // no climbing aboard the ship till they're out of it.
  const rover=f.rover&&f.rover.driving?f.rover:null;
  if(rover)input={...input,fire:false,boost:false};
  // A wide or long beam that has run down says so.
  for(const k of ["wide","long"])if(f.perks[k]&&f.perks[k]<=t0){f.perks[k]=0;r.events.push({kind:"rundown",cell:k});}
  let moves;
  if(rover){Rover.settle(f.valley,f.pad,rover,r.time);moves=Rover.drive(f.valley,f.pad,rover,input,dt).filter(e=>e.kind!=="wrapped");Rover.seat(rover,w);
   // Across the world's edge (driving, or down a ramp beside it), the step says so as a walk does: by how far the pilot
   // jumped round, so everything with them moves the same way.
   const size=Ground.OPEN.size,jx=Math.round((w.x-was.x)/size)*size,jz=Math.round((w.z-was.z)/size)*size;
   if(jx||jz)moves.push({kind:"wrapped",dx:jx,dz:jz});
   if(!w.away&&Ground.gap(f.pad,w)>Ground.PAD.away)w.away=true;}
  else moves=Ground.walk(f.valley,f.pad,w,input,dt,Ground.gustAt(f.weather,r.time-dt/2));
  for(const e of moves){
   r.events.push(e);
   // Round the world's edge to the other side: where the pilot was, and everything with them (bulls, lightning, bolts,
   // and bears, unless they're defending a friend's outpost, where they belong to the outpost), moves the same way, so
   // nothing they were near is any further off.
   if(e.kind==="wrapped"){was.x+=e.dx;was.z+=e.dz;follow(f,e.dx,e.dz);}
  }
  // A ship called down is boarded only once it's down, and says so as it touches down.
  if(f.call&&!f.call.down&&r.time-f.call.at>=Ground.CALL.down){f.call.down=true;r.events.push({kind:"shipdown"});}
  // The rover back by the ship with a load in its bed: it's unloaded and banked. A ship called down is there to unload
  // to only once it's down; called down by a parked rover, it takes the load as it lands.
  if(f.rover&&f.rover.bed>0&&f.rover.phase==="out"&&!(f.call&&!f.call.down)&&Ground.gap(f.pad,f.rover)<=Rover.BED.home)unload(f);
  const boards=f.call&&!f.call.down||rover?null:at(Ground.boards(f.pad,w,was)),falls=f.weather.lightning?lightning(f,w,was,t0,dt,boards):[];
  const {near,through,ice,said}=prowling(f,w,was,t0,dt,boards);falls.push(...ice);
  // The cells the pilot walks into in the step, each at its moment, before they're back aboard.
  const picks=[];for(const c of f.cells){if(c.taken)continue;const t=at(Ground.takes(was,w,c));if(t!==null&&(boards===null||t<boards))picks.push({c,at:t});}
  const guardFrom=f.perks.guard?-Infinity:(picks.find(p=>p.c.kind==="guard")||{at:Infinity}).at;
  // The pulse goes off the moment Fire is held with a bear close by and a pulse to hand: at the start of the step if
  // one was held already, or else the moment one is picked up in it. The beam is as the cells make it.
  const bearsNear=!!input.fire&&f.pack.bears.some(b=>!b.turned&&Math.hypot(b.x-w.x,b.z-w.z)<Ground.CELL.pulse.reach);
  const pulseAt=!bearsNear?null:f.perks.pulse>0?t0:(picks.find(p=>p.c.kind==="pulse")||{at:null}).at,pulsing=pulseAt!==null;
  // The cutter works through the step up to the moment a pulse goes off, when Fire goes to the pulse instead. The beam
  // changes within the step when a wide or long beam is picked up and when one runs down, so the cutter's step is split
  // at every such moment, the beam as it is in each part, and the time held carries over from part to part.
  const until=pulsing?pulseAt:t0+dt,C=Ground.CELL,beams=picks.filter(p=>p.c.kind==="wide"||p.c.kind==="long");
  const perksAt=t=>{const p={...f.perks};for(const b of beams)if(b.at<=t)p[b.c.kind]=b.at+C[b.c.kind].seconds;return p;};
  const marks=[...new Set([t0,until,...beams.map(b=>b.at),...[f.perks.wide,f.perks.long,...beams.map(b=>b.at+C[b.c.kind].seconds)]]
   .filter(t=>t>=t0&&t<=until))].sort((a,b)=>a-b);
  let cut=null,opens=null;
  for(let i=0;i+1<marks.length&&!cut;i++){
   const from=marks[i],span=marks[i+1]-from;if(span<=0)continue;
   cut=Ground.cut(w,workable(f),input,span,f.pack.bears,beamOf({perks:perksAt(from)},from),Foes.beam);opens=cut?from+cut.after:null;
  }
  const turns=opens!==null&&cut.cache.bear&&(boards===null||opens<=boards);
  // With nothing for the cutter to work on, Fire shoots the sidearm, till the pilot is aboard. A bear hit enough times
  // turns into a bull at that moment, so it never swipes after it.
  // The bears the beam or a pulse turns in the step, and when, so the bolts after pass them by.
  const aimed=Ground.cutterOn(w,workable(f),f.pack.bears,beamOf(f,t0)),gone=new Map();
  // In the hand (static/keys/surface.js draws it): the cutter while it has something to work on, else the sidearm.
  f.arms.cutter=!!aimed||!!w.cut;
  if(turns)gone.set(cut.cache,opens);
  if(pulsing)for(const b of f.pack.bears)if(!b.turned&&Math.hypot(b.x-w.x,b.z-w.z)<Ground.CELL.pulse.reach&&!(gone.get(b)<=pulseAt))gone.set(b,pulseAt);
  // A bear that gets through to a friend's outpost is gone from then too, so a bolt after flies on past it to the next
  // (Codex on #461). Not one whose swipe throws it back first, and then it doesn't get through: a swipe throws only once
  // the pilot is no longer safe after a hit, as worked out below for what hurts.
  const throws=new Map();
  if(through.length){let safe=r.safe>0?r.time+r.safe:-Infinity;
   for(const h of [...falls.filter(s=>s.near).map(s=>({at:s.at})),...near].sort((p,q)=>p.at-q.at)){
    if(h.at<safe)continue;safe=h.at+r.safeFor;if(h.b&&!throws.has(h.b))throws.set(h.b,h.at);}}
  for(const h of through)if((boards===null||h.at<boards)&&!(throws.get(h.b)<h.at)&&!(gone.get(h.b)<=h.at))gone.set(h.b,h.at);
  const {hits,turned:shotAt}=shooting(f,w,t0,dt,!!input.fire&&!pulsing&&!aimed,boards===null?Infinity:boards,gone);
  // What could hurt the pilot in the step, in the order it would: lightning falling on them, and bears swiping, unless
  // the cutter turned that bear first. Each takes a shield, and the pilot is safe for two seconds after, as in space, so
  // one close behind another does nothing. The one that takes the last shield ends the run where it lands, so nothing
  // after it counts.
  // A guard picked up takes the first of them instead, and the pilot is safe for two seconds after it as after a hit.
  const harms=[...falls.filter(s=>s.near).map(s=>({at:s.at,s})),...near.filter(h=>!(pulsing&&h.at>=pulseAt||turns&&cut.cache===h.b&&opens<=h.at||shotAt.has(h.b)&&shotAt.get(h.b)<=h.at))].sort((p,q)=>p.at-q.at);
  let safe=r.safe>0?r.time+r.safe:-Infinity,left=r.shields,fatal=Infinity,guard=guardFrom;
  for(const h of harms){if(h.at<safe)continue;safe=h.at+r.safeFor;if(h.at>=guard){h.guarded=true;guard=Infinity;continue;}
   h.hit=true;if(h.s)h.s.hit=true;if(--left<=0){fatal=h.at;break;}}
  // The scanner finds the buried cache the moment the pilot comes close to it.
  // At the rover's wheel the scanner reaches further (Rover.SCAN).
  const b=f.buried,seen=b.seen?null:at(Ground.within(was,w,b.x,b.z,rover?rover.kit.reach:Ground.BURIED.scan)),plan=[];
  if(seen!==null&&seen<=fatal){b.seen=true;b.seenAt=seen;plan.push({t:seen,n:0,go:()=>r.events.push({kind:"scanned",...(rover?{by:"rover"}:{})})});}
  if(opens!==null&&(boards===null||opens<=boards))plan.push({t:opens,n:1,go:()=>cut.cache.bear?(cut.cache.turned?null:calf(f,cut.cache,opens)):cut.cache.site?build(f):cut.cache.place?worked(f,cut.cache,opens):(cut.cache.buried?dug:found)(f,cut.cache,opens)});
  if(boards!==null)plan.push({t:boards,n:2,go:()=>aboard(f,boards)});
  for(const p of picks)plan.push({t:p.at,n:.5,go:()=>pick(f,p.c,p.at)});
  if(pulsing)plan.push({t:pulseAt,n:.6,go:()=>pulse(f,pulseAt)});
  for(const h of hits)plan.push({t:h.at,n:1.5,go:()=>{const b=h.bear;if(b.turned||b.through)return;if(f.wild&&f.wild.includes(b))wake(f,b,w);
   if(h.blocked){b.rang=h.at;r.events.push({kind:"blocked",bear:b.id});return;}
   b.hits=(b.hits||0)+1;
   r.events.push({kind:"tagged",bear:b.id,hits:b.hits,need:h.need});
   // A bolt doesn't put a Grizzly off its stride.
   if(b.hits>=h.need)calf(f,b,h.at,"sidearm");else if(b.type!=="grizzly")Ground.flinch(b,h.dx,h.dz);}});
  // The places the pilot walks up to in the step, each at its moment, and the waymark once it's in sight.
  if(f.places)for(const p of f.places){if(f.placesFound.has(p.id))continue;const t=at(Ground.within(was,w,p.x,p.z,Places.FIND));
   if(t!==null&&(boards===null||t<boards))plan.push({t,n:.57,go:()=>reached(f,p)});}
  if(f.places&&!f.waymarkSeen){const way=f.places.find(p=>p.kind==="waymark");if(way&&Places.sees(w,way))plan.push({t:t0+dt,n:5,go:()=>sighted(f)});}
  if(f.crate&&!f.crate.taken){const t=at(Ground.opens(was,w,f.crate));if(t!==null&&(boards===null||t<boards))plan.push({t,n:.55,go:()=>armed(f,t)});}
  for(const s of said)plan.push({t:s.at,n:0,go:()=>r.events.push(s.e)});
  for(const s of falls)plan.push({t:s.at,n:3,go:()=>{if(s.l)s.l.hit=s.hit;r.events.push({kind:s.ice?"ice":"strike",hit:s.hit});if(s.hit)hurt(s.ice?"ice":"lightning");}});
  for(const h of harms)if(h.guarded)plan.push({t:h.at,n:3.5,go:()=>{f.perks.guard=false;r.safe=Math.max(r.safe,h.at+r.safeFor-r.time);
   if(h.b)flung(f,h);r.events.push({kind:"guarded",by:h.b?"bear":h.s.ice?"ice":"lightning"});}});
  for(const h of harms)if(h.b&&h.hit)plan.push({t:h.at,n:4,go:()=>{const by=h.b.phase==="charge"?"charge":"bear";flung(f,h);r.events.push({kind:"swipe",bear:h.b.id});hurt(by);}});
  for(const h of through)if(boards===null||h.at<boards)plan.push({t:h.at,n:1.6,go:()=>breach(f,h.b)});
  plan.sort((p,q)=>p.t-q.t||p.n-q.n);
  for(const p of plan){if(r.over)break;p.go();}
  // Once every bear has come and none is left, the defence of a friend's outpost is over, and said.
  if(!r.over&&f.phase==="ground")held(f);
 }
 function leave(){if(!r.fight)return;r.events.push({kind:"left",system:r.fight.system,mission:r.fight.kind});r.fight=null;}
 // Call the mission under way off, as leaving the system would drop it: no points, nothing marked done, and it's on
 // offer here again. Not while the ship is down in a valley, mid-jump, or with a mothership breaking up (that raid is won).
 // Says whether it was called off.
 // Calling the ship (docs/WILDWAKE.md, "Finding your way and getting about"): on foot, far from the ship, with no
 // bear close, the Taurus comes down on level ground near the pilot and waits there; it can be boarded once it's down,
 // and takes off from there. Returns why not, or null.
 function callShip(now=false){
  const f=r.fight,C=Ground.CALL;
  if(!f||f.kind!=="land"||f.phase!=="ground"||r.over)return "afoot";
  if(f.call&&r.time-f.call.at<C.down)return "coming";
  const w=f.walker,far=Ground.gap(f.pad,w);
  if(far<C.from)return "near";
  if(f.pack.bears.some(b=>!b.turned&&!b.through&&Ground.apart(b,w)<C.bears))return "bear";
  const pad=Ground.callSpot(f.valley,w);if(!pad)return "nowhere";
  // With reduced motion (now), the ship is down at once, and boarded at once: one line says so, and where, rather than a
  // line saying it's coming that the next frame's "down" would replace before it's read.
  f.pad=pad;f.call={at:now?r.time-C.down:r.time,down:!!now};w.away=true;
  r.events.push({kind:"called",distance:Math.round(Ground.apart(pad,w)),from:Math.round(far),...(now?{down:true}:{})});
  return null;
 }
 // The rover, landed: out of the ship's hold down its ramp, near the ship; out of its seat; back into it, near it. Says
 // what it did ("out", "left", "in") or why not ("far", "ramp", "away": too far from it to get in; "afoot": not landed).
 // Into the seat at once, outside a step, so the step after doesn't take the move into it for a walk past whatever lies
 // between (a cell, a bear). With reduced motion (now), the rover is at the ramp's foot at once, ready to drive.
 // What goes about with the pilot (bears, unless they're defending a friend's outpost; bulls, lightning, bolts) moves
 // round the world with them when they cross its edge.
 function follow(f,dx,dz){for(const o of [...(f.defence?[]:f.pack.bears),...f.pack.bulls,...f.strikes,...f.pack.lobs,...f.gun.bolts]){o.x+=dx;o.z+=dz;}
  for(const l of f.pack.lobs){l.fx+=dx;l.fz+=dz;}if(f.pack.lead){f.pack.lead.x+=dx;f.pack.lead.z+=dz;}}
 // Into the rover's seat or out of it, the pilot moves at once; if that's round the world's edge (the rover parked just
 // across it), it's said as a walk across it is, and what goes about with the pilot comes too.
 function across(f,from){
  const w=f.walker,size=Ground.OPEN.size,dx=Math.round((w.x-from.x)/size)*size,dz=Math.round((w.z-from.z)/size)*size;
  if(dx||dz){r.events.push({kind:"wrapped",dx,dz});follow(f,dx,dz);}
 }
 function roverAct(now=false){
  const f=r.fight;if(!f||f.kind!=="land"||f.phase!=="ground"||r.over||!f.rover)return "afoot";
  const v=f.rover,w=f.walker,from={x:w.x,z:w.z};
  if(v.phase==="ramp")return "ramp";
  if(v.driving){Rover.leave(f.valley,v,w);across(f,from);r.events.push({kind:"rover",did:"left"});return "left";}
  if(v.phase==="stowed"){const why=Rover.deploy(f.valley,f.pad,v,w,now?r.time-Rover.RAMP.time:r.time);if(why)return why;if(now)Rover.settle(f.valley,f.pad,v,r.time);
   Rover.seat(v,w);across(f,from);w.cut=null;r.events.push({kind:"rover",did:"out"});return "out";}
  if(!Rover.enter(v,w))return "away";
  Rover.seat(v,w);across(f,from);w.cut=null;r.events.push({kind:"rover",did:"in"});return "in";
 }
 function callOff(){
  const f=r.fight;if(!f||r.over||grounded()||r.flight.jump||f.escape)return false;
  const mission=f.haul?"haul":f.whale?"whale":f.kind;r.fight=null;r.lasers=[];r.queued=[];
  r.events.push({kind:"calledoff",mission});offerHere();return true;
 }
 // At URSA's heart: the choice made, the mission's done; or the pilot turns back, to come another time. Each says
 // whether there was a mission at the heart to end.
 function heartDone(){
  const f=r.fight;if(!f||f.kind!=="heart"||!f.arrived||r.over)return false;
  r.events.push({kind:"done",mission:"heart",points:M.heart.reward});end(f,"done",M.heart.reward);return true;
 }
 // Whether the heart is due, as the story changes mid-run (static/keys/story_page.js says): the offer here follows it, and
 // a flight to the heart already under way is left alone.
 function setHeart(due){r.heart=due===true;if(!r.fight&&!r.docked)offerHere();}
 // The battle for the valley, as the page reports it. Won, the world is held and the mission is done, for the reward.
 // Lost, the Hush hold the world, and it offers the battle again. Turned back from, nothing changes. Each says whether
 // there was a battle waiting to end.
 function battleDone(winner){
  const f=r.fight;if(!f||f.kind!=="battle"||r.over||(winner!=="starherd"&&winner!=="hush"))return false;
  const won=winner==="starherd",points=won?M.battle.reward:0;r.worlds[f.id]=won?"held":"lost";
  r.events.push({kind:"battled",winner,world:f.id,system:f.system,points});end(f,won?"done":"failed",points);return true;
 }
 function battleLeave(){
  const f=r.fight;if(!f||f.kind!=="battle"||r.over)return false;
  // The try is handed back, so the battle that waits is this one, over the same valley with the same line-up.
  tries["battle:"+f.id]--;
  r.fight=null;r.events.push({kind:"left",mission:"battle"});offerHere();return true;
 }
 function heartLeave(){
  const f=r.fight;if(!f||f.kind!=="heart"||!f.arrived||r.over)return false;
  r.fight=null;r.events.push({kind:"left",mission:"heart"});offerHere();return true;
 }
 function arrive(index){
  if(r.fight&&r.fight.system!==index)leave();
  const sys=systems()[index];dockHere();
  if(sys.port&&r.shields<SHIP.shields){r.shields=SHIP.shields;r.events.push({kind:"repaired",shields:r.shields});}
  // A world the Starherd hold is friendly ground (the campaign): its crews mend one shield each time the ship arrives.
  else if(r.worlds[sys.id]==="held"&&r.shields<SHIP.shields){r.shields++;r.events.push({kind:"repaired",shields:r.shields,by:"held",system:index});}
  offerHere();
  if(r.offers.length)r.events.push({kind:"offers",system:index,offers:[...r.offers]});
 }
 function spark(at,n,colour){
  for(let i=0;i<n&&r.sparks.length<SPARKS;i++){
   const u=rand()*2-1,a=rand()*TAU,k=Math.sqrt(1-u*u),s=8+rand()*22;
   r.sparks.push({x:at.x,y:at.y,z:at.z,vx:k*Math.cos(a)*s,vy:u*s,vz:k*Math.sin(a)*s,life:.35+rand()*.45,colour});
  }
 }
 function wave(f){f.wave++;f.waiting=f.kind==="bonus"?f.size:bearsIn(f.level,f.wave);f.spawnIn=0;r.events.push({kind:"wave",wave:f.wave,waves:f.waves});}
 function bearAt(f,p,speed,given=null){
  const R=f.rand,ax=R()*2-1,ay=R()*2-1,az=R()*2-1,al=Math.hypot(ax,ay,az)||1,id=r.next++;
  // A defence's bears after its first wave may be of a type (TYPES above); every other mission's are bears.
  const type=given||(f.waves?typeOf(f.level,f.own,id,f.kind==="bonus"?2:f.wave):"bear"),size=BEAR.min+R()*(BEAR.max-BEAR.min);
  f.bears.push({id,...p,fx:p.x,fy:p.y,fz:p.z,vx:0,vy:0,vz:0,r:type==="grizzly"?size*TYPES.grizzly.big:size,speed,
   axis:{x:ax/al,y:ay/al,z:az/al},wobble:R()*TAU,hunter:false,cargo:null,type,t0:r.time,rearing:false,phased:false});
  const b=f.bears[f.bears.length-1];
  // The first of each type in a run says what it does.
  if(type!=="bear"&&type!=="ursa"&&!r.met.includes(type)){r.met.push(type);r.events.push({kind:"newbear",type});}
  return b;
 }
 // The Hush's prisms (missions.js, shoal). One is put at a point with its note, its school and its place round the circle.
 function prismAt(f,p,as){const P=M.shoal.prism;return Object.assign(bearAt(f,p,P.speed*(.9+f.rand()*.2),"prism"),{r:P.r,hunter:true,ringUntil:-Infinity,fired:-Infinity,...as});}
 // Broken, a prism is two shards, either side of where it was as the ship sees it, ringing. It pays once: a prism made
 // again from its shards (again) pays nothing for splitting, so a shoal's points have a limit.
 function split(f,b,at){
  const H=M.shoal,v=sub(b,r.flight.ship),side={x:-v.z,z:v.x},sl=Math.hypot(side.x,side.z)||1,points=b.again?0:H.points;f.splitShards++;
  for(let i=0;i<2;i++){const s=i?3:-3,o=bearAt(f,{x:b.x+side.x/sl*s,y:b.y,z:b.z+side.z/sl*s},H.speed*(.9+f.rand()*.2),"shard");
   Object.assign(o,{r:H.r,hunter:true,note:b.note,school:b.school,slot:b.slot,ringUntil:at+H.ring,t0:at-i,at,joins:at+H.recombine.after});}
  if(points){r.score+=points;r.pops.push({x:b.x,y:b.y+b.r,z:b.z,points,long:false,life:SCORE.pop});}
  spark(b,18,"shield");r.events.push({kind:"hushsplit",prism:b.id,note:b.note,points,first:f.splitShards===1,score:r.score,at});
 }
 // The other shard of a broken prism, once the two have been left long enough to join. A ringing shard can't.
 function mateOf(f,b){
  const can=o=>o.joins<=r.time&&!(o.ringUntil>r.time);
  return b.joins!==undefined&&can(b)&&f.bears.find(o=>o!==b&&o.type==="shard"&&o.joins!==undefined&&o.slot===b.slot&&can(o))||null;
 }
 function join(f){
  for(const b of [...f.bears]){
   const o=f.bears.includes(b)?mateOf(f,b):null;if(!o||len(sub(o,b))>M.shoal.recombine.snap)continue;
   f.bears=f.bears.filter(x=>x!==b&&x!==o);f.recombined++;
   const p=prismAt(f,{x:(b.x+o.x)/2,y:(b.y+o.y)/2,z:(b.z+o.z)/2},{note:b.note,school:b.school,slot:b.slot,again:true});
   r.events.push({kind:"recombined",prism:p.id,note:p.note});
  }
 }
 // The light lances, one at a time. A prism in range charges, the one that has waited longest first, and its lance's path
 // is set there and then: from the prism, bent through another piece of glass off to the side (or a point off the line,
 // with none), and on through where the ship was. It never moves after that, so a ship that does is missed. A prism
 // struck or broken while it charges loses the lance.
 function lances(f,t0){
  const H=M.shoal,L=H.lance,ship=r.flight.ship,lc=f.lances[0];
  if(lc){
   const b=f.bears.find(o=>o.id===lc.shooter);
   if(lc.phase==="charge"&&(!b||b.ringUntil>r.time))f.lances.length=0;
   else if(lc.phase==="charge"&&r.time>=lc.fires){lc.phase="fire";r.events.push({kind:"lance",phase:"fire"});}
   else if(lc.phase==="fire"&&t0>=lc.until)f.lances.length=0;
   return;
  }
  if(r.time<f.nextLance)return;
  let b=null;for(const o of f.bears)if(o.type==="prism"&&!(o.ringUntil>r.time)&&len(sub(ship,o))<=L.range&&(!b||o.fired<b.fired))b=o;
  if(!b)return;
  const v=sub(ship,b),d=len(v)||1,dir=unit(v);let bend=null,best=Infinity;
  for(const o of f.bears){
   if(o===b)continue;
   const to=sub(o,b),k=len(to),along=(to.x*dir.x+to.y*dir.y+to.z*dir.z)/(k||1);
   if(k<6||k>d*.92||along<.25||along>.94)continue;
   const off=Math.abs(k-d*.5);if(off<best){best=off;bend={x:o.x,y:o.y,z:o.z};}
  }
  if(!bend){
   const side=unit(Math.abs(dir.y)>.9?{x:dir.z,y:0,z:-dir.x}:{x:0,y:1,z:0}),s=f.rand()<.5?-L.bend:L.bend;
   bend={x:b.x+v.x*.48+side.x*s,y:b.y+v.y*.48+side.y*s,z:b.z+v.z*.48+side.z*s};
  }
  const on=unit(sub(ship,bend)),first=!r.met.includes("lance");if(first)r.met.push("lance");
  b.fired=r.time;f.nextLance=r.time+L.every*(1+f.rand());
  f.lances.push({id:r.next++,shooter:b.id,from:{x:b.x,y:b.y,z:b.z},bend,to:{x:bend.x+on.x*L.reach,y:bend.y+on.y*L.reach,z:bend.z+on.z*L.reach},
   phase:"charge",at:r.time,fires:r.time+L.charge,until:r.time+L.charge+L.fire});
  r.events.push({kind:"lance",phase:"charge",first});
 }
 // When, as a share of the step, a burning lance first catches the ship going from a place by d: looked at every unit of
 // its way, so a fast ship can't slip through between steps. Null if it doesn't.
 function lanceMeets(lc,was,d,t0,dt){
  if(lc.phase!=="fire"||!(dt>0))return null;
  const k0=Math.max(0,(lc.fires-t0)/dt),k1=Math.min(1,(lc.until-t0)/dt),n=Math.max(1,Math.ceil(len(d)));if(k1<=k0)return null;
  for(let i=0;i<=n;i++){const k=k0+(k1-k0)*i/n,p={x:was.x+d.x*k,y:was.y+d.y*k,z:was.z+d.z*k};
   if(Math.min(segmentDist(p,lc.from,lc.bend),segmentDist(p,lc.bend,lc.to))<=M.shoal.lance.hit)return k;}
  return null;
 }
 function hunter(f,p,speed){bearAt(f,p,speed).hunter=true;}
 function spawn(f){
  const R=f.rand,w=f.world,ship=r.flight.ship;let p,n=0;
  do{
   const u=R()*2-1,a=R()*TAU,k=Math.sqrt(1-u*u),d=BEAR.spawn[0]+R()*(BEAR.spawn[1]-BEAR.spawn[0]);
   p={x:w.x+k*Math.cos(a)*d,y:w.y+u*d*.5,z:w.z+k*Math.sin(a)*d};n++;
  }while(len(sub(p,ship))<BEAR.clear&&n<20);
  bearAt(f,p,f.kind==="bonus"?f.pace:speedOf(f.level,f.wave));
 }
 // A bear in a defence spirals in on a plane of its own, tighter as it nears the world, and leans towards the ship when
 // it's close. A hunter on a storm run or a raid goes for the ship. On a salvage it goes for the nearest loose pod, and
 // one with a pod makes off with it, out from the world; with no pod about, it circles the world till the ship comes
 // near. It keeps out of the wreck's hull and the mothership's.
 function steer(f,b,dt){
  b.fx=b.x;b.fy=b.y;b.fz=b.z;
  // A Grizzly goes all but still as it rears up, and charges at more than twice its pace; a Polar's ring shows while it's
  // out of phase.
  let pace=1;
  if(b.type==="grizzly"){const G=TYPES.grizzly,was=grizzlyAt(b,r.time-dt),now=grizzlyAt(b,r.time),mid=grizzlyAt(b,r.time-dt/2);
   pace=mid==="rear"?G.still:mid==="dash"?G.fast:1;b.rearing=now==="rear";
   if(now==="rear"&&was!=="rear")r.events.push({kind:"rear",bear:b.id});}
  b.phased=phasedAt(b,r.time);
  const w=f.world,ship=r.flight.ship,near=sub(ship,b),nd=len(near),pod=f.wreck&&b.cargo===null?nearestPod(f,b):null;let want;
  if(f.wreck&&b.cargo!==null){
   const out=sub(b,w),od=len(out)||1,k=b.speed*HUNT.carry;want={x:out.x/od*k,y:(out.y/od+.25)*k,z:out.z/od*k};
  }else if(pod){
   const to=sub(pod,b),d=len(to)||1;want={x:to.x/d*b.speed,y:to.y/d*b.speed,z:to.z/d*b.speed};
  }else if(b.raider){
   // A raider goes for the nearest freighter still flying, and leans towards the ship when it's close.
   const t=nearestShip(f,b);want={x:0,y:0,z:0};
   if(t){const to=sub(t,b),d=len(to)||1;want={x:to.x/d*b.speed,y:to.y/d*b.speed,z:to.z/d*b.speed};}
   if(nd<BEAR.chase&&nd>1e-6&&!r.safe&&!r.flight.jump){want.x+=near.x/nd*b.speed*.6;want.y+=near.y/nd*b.speed*.6;want.z+=near.z/nd*b.speed*.6;}
  }else if(b.type==="shard"){
   // A shard keeps with its shoal, which circles the ship; every so often the shoal splits into its three schools, each
   // out to its own side, then closes again. Each shard in its own round gathers itself, all but still, then darts at
   // the ship. One that's ringing hangs where it is.
   const H=M.shoal,age=r.time-f.started,turn=age*.35,splitting=Math.floor(age/H.split.every)%2===1,now=shardAt(b,r.time-dt/2);
   const side=splitting?(b.school-1)*H.split.apart:0,a=turn+b.school*.4+(b.id%7)*.35;
   const spot={x:ship.x+Math.cos(a)*(H.orbit+side*.3)-Math.sin(a)*side,y:ship.y+Math.sin(a*1.7+b.id)*6+(b.school-1)*5,z:ship.z+Math.sin(a)*(H.orbit+side*.3)+Math.cos(a)*side};
   // The two shards of a broken prism, left long enough, make for each other instead of their places.
   const to=now==="dart"&&nd>1e-6&&!r.flight.jump?near:sub(mateOf(f,b)||spot,b),d=len(to)||1;
   b.rearing=shardAt(b,r.time)==="gather";b.ringing=b.ringUntil>r.time;
   pace=b.ringing?H.stun:now==="gather"?H.stun:now==="dart"?H.round.fast:1;
   want={x:to.x/d*b.speed,y:to.y/d*b.speed,z:to.z/d*b.speed};
  }else if(b.type==="prism"){
   // A prism circles the ship further out than the shards, each at its own place round the circle, and keeps clear of the
   // ship and of the other prisms. It never darts. Ringing, or charging its lance, it all but stops.
   const P=M.shoal.prism,a=b.slot/M.shoal.prisms*TAU+(r.time-f.started)*.12;
   const to=sub({x:ship.x+Math.cos(a)*P.orbit,y:ship.y+Math.sin(a)*P.orbit*.3,z:ship.z+Math.sin(a)*P.orbit},b),d=Math.max(1,len(to));
   want={x:to.x/d*b.speed,y:to.y/d*b.speed,z:to.z/d*b.speed};
   const clear=(o,reach)=>{const v=sub(b,o),k=len(v);if(k<reach&&k>1e-6){want.x+=v.x/k*b.speed*1.5;want.y+=v.y/k*b.speed*1.5;want.z+=v.z/k*b.speed*1.5;}};
   clear(ship,P.orbit*.6);for(const o of f.bears)if(o!==b&&o.type==="prism")clear(o,P.apart);
   b.ringing=b.ringUntil>r.time;b.rearing=f.lances.some(l=>l.shooter===b.id&&l.phase==="charge");
   if(b.ringing||b.rearing)pace=M.shoal.stun;
  }else if(b.hunter){
   const chase=f.kind==="storm"||f.kind==="raid"||f.kind==="heart"||nd<HUNT.near;
   if(chase&&nd>1e-6&&!r.flight.jump)want={x:near.x/nd*b.speed,y:near.y/nd*b.speed,z:near.z/nd*b.speed};
   else{
    const out=sub(b,w),od=len(out)||1,u={x:out.x/od,y:out.y/od,z:out.z/od},t={x:-u.z,y:0,z:u.x},tl=len(t)||1,pull=(HUNT.ring-od)*.08;
    want={x:(t.x/tl+u.x*pull)*b.speed*.6,y:-out.y*.05,z:(t.z/tl+u.z*pull)*b.speed*.6};
   }
  }else{
   const to=sub(w,b),d=len(to)||1,u={x:to.x/d,y:to.y/d,z:to.z/d};
   let t={x:b.axis.y*u.z-b.axis.z*u.y,y:b.axis.z*u.x-b.axis.x*u.z,z:b.axis.x*u.y-b.axis.y*u.x};const tl=len(t)||1;t={x:t.x/tl,y:t.y/tl,z:t.z/tl};
   const inward=d<w.r*4?.85:.5,around=Math.sqrt(1-inward*inward);
   want={x:(u.x*inward+t.x*around)*b.speed,y:(u.y*inward+t.y*around)*b.speed,z:(u.z*inward+t.z*around)*b.speed};
   if(nd<BEAR.chase&&nd>1e-6&&!r.safe&&!r.flight.jump){want.x+=near.x/nd*b.speed*.9;want.y+=near.y/nd*b.speed*.9;want.z+=near.z/nd*b.speed*.9;}
  }
  if(pace!==1){want.x*=pace;want.y*=pace;want.z*=pace;}
  const k=1-Math.exp(-dt*(pace>1?5:2.2));b.vx+=(want.x-b.vx)*k;b.vy+=(want.y-b.vy)*k;b.vz+=(want.z-b.vz)*k;
  b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.wobble+=dt*2;
  if(f.hull)for(const h of f.hull){const v=sub(b,h),d=len(v),most=h.r+b.r;
   if(d<most&&d>1e-6){b.x=h.x+v.x/d*most;b.y=h.y+v.y/d*most;b.z=h.z+v.z/d*most;}}
 }
 // The freighter of an escort's convoy nearest a bear, still flying: not lost and not through its ring yet.
 function nearestShip(f,b){
  let best=null,bd=Infinity;for(const s of f.ships){if(s.lost||s.through)continue;const d=len(sub(s,b));if(d<bd){bd=d;best=s;}}
  return best;
 }
 // A raid on the convoy: a few bears, from ahead of its lead freighter, spread across its way.
 function raidOn(f){
  const E=M.escort,R=f.rand,c=f.convoy,lead=f.ships.find(s=>!s.lost&&!s.through);f.raid++;if(!lead)return;
  const n=E.raiders[f.level],centre={x:lead.x+c.dir.x*E.ahead,y:lead.y+c.dir.y*E.ahead,z:lead.z+c.dir.z*E.ahead};
  for(let i=0;i<n;i++){const a=(R()-.5)*2*E.spread,up=(R()-.5)*E.spread;
   bearAt(f,{x:centre.x+c.side.x*a,y:centre.y+up,z:centre.z+c.side.z*a},speedOf(f.level,1)).raider=true;}
  r.events.push({kind:"raiders",raid:f.raid,raids:f.raids,bears:n});
 }
 // A bear reaching a freighter dents its hull, and is gone; the last dent and the freighter is lost.
 function rammed(f,b,s){
  f.bears.splice(f.bears.indexOf(b),1);s.hull--;spark(s,10,"land");
  if(s.hull>0){r.events.push({kind:"rammed",ship:s.id,hull:s.hull});return;}
  s.lost=true;f.lost++;spark(s,24,"hit");r.events.push({kind:"freighter",lost:f.lost,ships:f.ships.length});convoyDone(f);
 }
 function arrived(f,s){s.through=true;f.through++;r.events.push({kind:"through",through:f.through,ships:f.ships.length});convoyDone(f);}
 // Once every freighter is through its ring or lost: done, for the reward shared out by those through; or failed, with
 // none through.
 function convoyDone(f){
  if(f.ships.some(s=>!s.lost&&!s.through))return;
  if(!f.through){r.events.push({kind:"failed",mission:"escort"});end(f,"failed");return;}
  const E=M.escort,points=Math.round((E.reward+E.perLevel*f.level)*f.through/f.ships.length/10)*10;
  r.events.push({kind:"done",mission:"escort",points,through:f.through,ships:f.ships.length});end(f,"done",points);
 }
 // An anomaly's scan done: its points now, and the recon done once every one is.
 function scanned(f,a,at){
  const R=M.recon;a.done=true;a.scan=R.scan;a.due=null;f.scanned++;r.score+=R.perScan;
  r.pops.push({x:a.x,y:a.y+a.r+1,z:a.z,points:R.perScan,long:false,life:SCORE.pop});
  r.events.push({kind:"anomaly",scanned:f.scanned,total:f.total,points:R.perScan});
  if(f.scanned<f.total)return;
  const left=Math.max(0,Math.floor(f.deadline-at+1e-9)),points=R.reward+R.perLevel*f.level+R.perSecond*left;
  r.events.push({kind:"done",mission:"recon",points,seconds:left,total:f.total});end(f,"done",points);
 }
 // A pod no one has: out of its seam, not caught, not carried off and not lost.
 const loose=p=>!p.got&&!p.lost&&p.carried===null;
 function nearestPod(f,b){
  let best=null,bd=Infinity;for(const p of f.pods){if(!loose(p))continue;const d=len(sub(p,b));if(d<bd){bd=d;best=p;}}
  return best;
 }
 // When, as a share of the step, something going from a to b during it first comes within reach of a pod, counted only
 // from the moment the pod was loose: a pod spilled or dropped partway through a step can't be reached before then.
 function reaches(a,b,p,reach,t0,dt){
  const s0=dt>0?Math.min(1,Math.max(0,(p.at-t0)/dt)):0;
  const gap=k=>({x:a.x+(b.x-a.x)*k-p.fx-(p.x-p.fx)*k,y:a.y+(b.y-a.y)*k-p.fy-(p.y-p.fy)*k,z:a.z+(b.z-a.z)*k-p.fz-(p.z-p.fz)*k});
  const g0=gap(s0),t=meet(g0,sub(gap(1),g0),reach);
  return t===null?null:s0+t*(1-s0);
 }
 // Whether a wreck's or a mothership's hull stands between two points, short of the second by the given distance, so a
 // shot from one would stop on the hull before it got there.
 function blocked(f,from,to,short){
  if(!f.hull)return false;
  const v=sub(to,from),d=len(v),end=d-short;if(end<=0)return false;const u={x:v.x/d,y:v.y/d,z:v.z/d};
  for(const h of f.hull){
   const o=sub(h,from),k=Math.max(0,Math.min(end,o.x*u.x+o.y*u.y+o.z*u.z));
   if(Math.hypot(from.x+u.x*k-h.x,from.y+u.y*k-h.y,from.z+u.z*k-h.z)<h.r*.98)return true;
  }
  return false;
 }
 // A pod out of its seam moves under the drag alone, worked out exactly for the step, so it comes to rest in the same
 // place at any frame rate. The rare one, while the ship is near and it isn't tired, runs from it, weaving, and turns
 // back towards the wreck when it strays too far. Neither goes into the world or the star.
 function drift(f,p,dt){move(f,p,dt);for(const o of f.clear){const v=sub(p,o),d=len(v),most=o.r+p.r;
  if(d<most&&d>1e-6){p.x=o.x+v.x/d*most;p.y=o.y+v.y/d*most;p.z=o.z+v.z/d*most;}}}
 function move(f,p,dt){
  if(p.rare&&!p.tired&&!r.flight.jump){
   const away=sub(p,r.flight.ship),d=len(away)||1;
   if(d<RARE.near||(p.running&&d<RARE.near*2.2)){
    if(!p.ran)r.events.push({kind:"runs",pod:p.id});
    p.running=true;p.ran+=dt;if(p.ran>=RARE.runs){p.tired=true;p.running=false;}
    const u={x:away.x/d,y:away.y/d,z:away.z/d},across=Math.abs(u.y)>.95?{x:1,y:0,z:0}:{x:-u.z,y:0,z:u.x},al=len(across)||1;
    const sway=Math.sin(p.ran*RARE.weave+p.phase)*RARE.sway,home=sub(f.wreck,p),hd=len(home)||1,pull=Math.max(0,(hd-RARE.leash)/20);
    const want={x:(u.x+across.x/al*sway+home.x/hd*pull)*RARE.speed,y:(u.y+home.y/hd*pull)*RARE.speed,z:(u.z+across.z/al*sway+home.z/hd*pull)*RARE.speed};
    const k=1-Math.exp(-dt*3);p.vx+=(want.x-p.vx)*k;p.vy+=(want.y-p.vy)*k;p.vz+=(want.z-p.vz)*k;
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;return;
   }
   p.running=false;
  }
  const e=Math.exp(-POD.drag*dt),k=(1-e)/POD.drag;
  p.x+=p.vx*k;p.y+=p.vy*k;p.z+=p.vz*k;p.vx*=e;p.vy*=e;p.vz*=e;
 }
 // The bear, the wreck's seam or the mothership's target a shot from here would lock on to: the one nearest the line of
 // the nose, within the lock and in range, that the hull doesn't hide. A seam or a target is only seen from outside the
 // hull. The core is a target only once its shield is down, and nothing on the mothership is while it's breaking up.
 const open=(f,t)=>!t.down&&!f.escape&&(t.kind!=="core"||f.down>=f.generators);
 function lockOn(from,ahead){
  const f=r.fight;if(!f)return null;let best=null,part=false,most=LASER.aim,range=W.speed*W.life;
  const look=(o,onHull)=>{
   const v=sub(o,from),d=len(v);if(d<1e-6||d>range)return;
   if(onHull&&v.x*o.nx+v.y*o.ny+v.z*o.nz>=0)return;
   const angle=Math.acos(Math.max(-1,Math.min(1,(v.x*ahead.x+v.y*ahead.y+v.z*ahead.z)/d)));
   if(angle<most&&!blocked(f,from,o,o.r+(onHull?LASER.assist:0))){most=angle;best=o;part=onHull;}
  };
  for(const b of f.bears)if(!phasedAt(b,r.time))look(b,false);
  if(f.seams)for(const s of f.seams)if(!s.cracked)look(s,true);
  if(f.targets)for(const t of f.targets)if(open(f,t))look(t,true);
  if(!best)return null;
  if(part){const v=sub(best,from),d=len(v)||1;return {x:v.x/d,y:v.y/d,z:v.z/d,bear:null,seam:f.seams?best.id:null,target:f.targets?best.id:null};}
  const t=len(sub(best,from))/W.speed,p={x:best.x+best.vx*t,y:best.y+best.vy*t,z:best.z+best.vz*t},v=sub(p,from),d=len(v)||1;
  return {x:v.x/d,y:v.y/d,z:v.z/d,bear:best.id,seam:null,target:null};
 }
 // One bolt of a volley, from round the nose (side, to the ship's right, and up, above it), turned from the aim (yaw,
 // to the right, and pitch, up).
 function bolt(bolt,life){
  const s=r.flight.ship,ahead=Rules.forward(s.yaw,s.pitch),nose={x:s.x+ahead.x*LASER.nose,y:s.y+ahead.y*LASER.nose,z:s.z+ahead.z*LASER.nose};
  const lock=lockOn(nose,ahead);let dir=lock||ahead;
  const right={x:Math.cos(s.yaw),y:0,z:Math.sin(s.yaw)};
  // The ship's up: square to its nose and its right, so a bolt above the nose is above it however the ship is pitched.
  const up={x:right.y*ahead.z-right.z*ahead.y,y:right.z*ahead.x-right.x*ahead.z,z:right.x*ahead.y-right.y*ahead.x};
  if(bolt.yaw){const c=Math.cos(bolt.yaw),k=Math.sin(bolt.yaw);dir={x:dir.x*c-dir.z*k,y:dir.y,z:dir.x*k+dir.z*c};}
  if(bolt.pitch){const c=Math.cos(bolt.pitch),k=Math.sin(bolt.pitch),v={x:dir.x*c+up.x*k,y:dir.y*c+up.y*k,z:dir.z*c+up.z*k},d=Math.hypot(v.x,v.y,v.z)||1;dir={x:v.x/d,y:v.y/d,z:v.z/d};}
  const u=bolt.up||0,at={x:nose.x+right.x*bolt.side+up.x*u,y:nose.y+up.y*u,z:nose.z+right.z*bolt.side+up.z*u};
  r.lasers.push({...at,px:at.x,py:at.y,pz:at.z,vx:dir.x*W.speed,vy:dir.y*W.speed,vz:dir.z*W.speed,life,run:0});
  return lock;
 }
 // A volley: the bolts that leave together go now, and a burst's later bolts wait their turn.
 function fire(){
  let lock=null;
  // A volley fired in a step leaves at the step's start, as every bolt does, and a burst's later bolts follow from then.
  for(const b of W.bolts){if(b.delay>0)r.queued.push({...b,due:stepFrom+b.delay});else lock=bolt(b,W.life)||lock;}
  r.cooldown=Math.max(0,r.cooldown+W.cooldown);
  r.events.push({kind:"fire",locked:lock?lock.bear:null,...(lock&&lock.seam!==null?{seam:lock.seam}:{}),...(lock&&lock.target!==null?{target:lock.target}:{})});
 }
 // Where along a laser's last step it first reaches a bear (its size and the lock's reach), if it does: 0 where the
 // laser started the step, 1 where it stopped. Where the shot enters the bear, not where it passes the bear's middle, so
 // a shot that passes two turns the one it reaches first. Both have moved during the step, so it is the laser's
 // movement against the bear's that counts: a bear sliding clear by the step's end can't dodge a shot that reached it.
 // A bear launched partway through the step counts only from then.
 function crossing(l,b,t0,dt){
  if(!(l.span>0))return null;
  // A bolt that left partway through the step (a burst's later one) meets the bear over the part of the step it flew.
  const j=l.lead||0,k=j+l.span,sx=b.fx+(b.x-b.fx)*j,sy=b.fy+(b.y-b.fy)*j,sz=b.fz+(b.z-b.fz)*j;
  const bx=b.fx+(b.x-b.fx)*k,by=b.fy+(b.y-b.fy)*k,bz=b.fz+(b.z-b.fz)*k,start=t0+j*dt;
  const m={x:l.px-sx,y:l.py-sy,z:l.pz-sz};
  return onlyFrom(meet,m,{x:l.x-bx-m.x,y:l.y-by-m.y,z:l.z-bz-m.z},b.r+LASER.assist,b.at>start?(b.at-start)/(l.span*dt):0);
 }
 // A long shot is measured to where the laser met the bear, and the combo by the moments two bears were hit, so the
 // frame rate never changes the points.
 function bull(f,b,flown,at){
  // A shot on the Ursa Major takes one of its hits, till the last turns it.
  if(b.type==="ursa"&&b.hp>1){
   b.hp--;r.score+=BOSS.hit;spark(b,8,"laser");r.pops.push({x:b.x,y:b.y+b.r,z:b.z,points:BOSS.hit,long:false,life:SCORE.pop});
   r.events.push({kind:"bosshit",left:b.hp,hits:BOSS.hits,score:r.score,at});return;
  }
  // The Hush's glass rings at its note when the light strikes it. Struck again while it rings, by a pilot who knows the
  // note, a shard shatters and a prism splits into two shards, still ringing; either sets the glass near it ringing. Till
  // the note is known, each new note heard is kept, and the last of them is the frequency learned.
  if(b.type==="shard"||b.type==="prism"){
   const H=M.shoal;
   if(!(r.note&&b.ringUntil>at)){
    b.ringUntil=at+H.ring;spark(b,6,"shield");r.events.push({kind:"ring",shard:b.id,note:b.note,at});
    if(f.first&&!f.heard.includes(b.note)){
     f.heard.push(b.note);r.score+=H.heard;r.pops.push({x:b.x,y:b.y+b.r,z:b.z,points:H.heard,long:false,life:SCORE.pop});
     r.events.push({kind:"heard",note:b.note,heard:f.heard.length,notes:f.notes,score:r.score});
     if(f.heard.length>=f.notes){r.note=true;r.events.push({kind:"note",system:f.system,reward:H.reward.first});end(f,"done",H.reward.first);}
    }
    return;
   }
   f.bears.splice(f.bears.indexOf(b),1);
   for(const o of f.bears)if(len(sub(o,b))<=H.chain)o.ringUntil=Math.max(o.ringUntil,at+H.ring);
   if(b.type==="prism"){split(f,b,at);return;}
   f.shattered++;
   r.combo=r.lastHit!==null&&at-r.lastHit<=SCORE.window?Math.min(SCORE.most,r.combo+1):1;r.lastHit=at;
   const points=H.points*r.combo;r.score+=points;r.pops.push({x:b.x,y:b.y+b.r,z:b.z,points,long:false,life:SCORE.pop});
   spark(b,18,"shield");r.events.push({kind:"shatter",shard:b.id,note:b.note,left:f.total-f.shattered,total:f.total,points,combo:r.combo,score:r.score,at});
   if(!f.bears.length){r.events.push({kind:"shoaldone",system:f.system,reward:H.reward.fight,shards:f.total});end(f,"done",H.reward.fight);}
   return;
  }
  f.bears.splice(f.bears.indexOf(b),1);
  if(b.type==="ursa"){b.hp=0;f.boss.down=true;r.score+=BOSS.points;r.events.push({kind:"bossdown",points:BOSS.points,score:r.score,at});}
  // A Panda turned splits into its cubs, either side of where it was, for no points itself: the cubs are the points.
  // They're born where it was at that moment, partway through the step, and go on as it was going for the rest of the
  // step: laid out along the step's path (fx to x) so they're at their birthplace at that moment, and counted from then
  // on, so nothing they meet before they're born counts (Codex on #463).
  if(b.type==="panda"){
   const P=TYPES.panda,v=len({x:b.vx,y:b.vy,z:b.vz})>1e-6?{x:b.vx,y:b.vy,z:b.vz}:sub(f.world,b),side={x:-v.z,y:0,z:v.x},sl=len(side)||1,cubs=[];
   const span=r.time-stepFrom,k=span>0?Math.max(0,Math.min(1,(at-stepFrom)/span)):1,d={x:b.x-b.fx,y:b.y-b.fy,z:b.z-b.fz};
   const then={x:b.fx+d.x*k,y:b.fy+d.y*k,z:b.fz+d.z*k};
   for(let i=0;i<P.cubs;i++){const s=i?1:-1,p={x:then.x+side.x/sl*P.apart*s,y:then.y,z:then.z+side.z/sl*P.apart*s};
    f.bears.push({...b,id:r.next++,x:p.x+d.x*(1-k),y:p.y+d.y*(1-k),z:p.z+d.z*(1-k),fx:p.x-d.x*k,fy:p.y-d.y*k,fz:p.z-d.z*k,
     r:b.r*P.size,speed:b.speed*P.quick,type:"cub",at,t0:at,axis:{x:b.axis.x*s,y:b.axis.y,z:b.axis.z*s},cargo:null});cubs.push(f.bears[f.bears.length-1].id);}
   spark(b,10,"laser");r.events.push({kind:"split",bear:b.id,cubs,at});
   return;
  }
  r.combo=r.lastHit!==null&&at-r.lastHit<=SCORE.window?Math.min(SCORE.most,r.combo+1):1;r.lastHit=at;
  const long=flown>=SCORE.reach,points=SCORE.bull*r.combo+(long?SCORE.long:0);
  r.score+=points;r.turned++;r.pops.push({x:b.x,y:b.y+b.r,z:b.z,points,long,life:SCORE.pop});
  const out=sub(b,f.world),od=len(out)||1;
  r.bulls.push({x:b.x,y:b.y,z:b.z,r:b.r,vx:out.x/od*16+b.vx*.3,vy:out.y/od*16+7,vz:out.z/od*16+b.vz*.3,life:BULL_LIFE,a:0});
  spark(b,14,"laser");r.events.push({kind:"bull",score:r.score,points,combo:r.combo,long,at});
  // A bear turned with a pod lets it go, drifting on a little the way the bear was going.
  const p=b.cargo!==null&&f.pods?f.pods.find(o=>o.id===b.cargo):null;
  if(p){p.carried=null;p.at=at;p.fx=p.x;p.fy=p.y;p.fz=p.z;p.vx=b.vx*POD.drop;p.vy=b.vy*POD.drop;p.vz=b.vz*POD.drop;r.events.push({kind:"dropped",pod:p.id});}
 }
 // A shot on a seam: a few and it cracks, and its pods tumble out, away from the hull.
 function strike(f,s,at,when){
  s.left--;spark(at,6,"seam");
  if(s.left>0){r.events.push({kind:"seam",seam:s.id,left:s.left,hits:s.hits});return;}
  s.cracked=true;f.cracked++;spark(s,24,"seam");
  const R=f.rand,n={x:s.nx,y:s.ny,z:s.nz},out=[];
  for(const q of s.pods){
   const a=R()*TAU,u=R()*2-1,k=Math.sqrt(1-u*u),speed=POD.spill*(.8+R()*.4),from=M.salvage.pod+s.r;
   const p={id:q.id,kind:q.kind,rare:q.rare,r:M.salvage.pod,x:s.x+n.x*from,y:s.y+n.y*from,z:s.z+n.z*from,
    vx:n.x*speed+k*Math.cos(a)*POD.spread,vy:n.y*speed+u*POD.spread,vz:n.z*speed+k*Math.sin(a)*POD.spread,
    got:false,lost:false,carried:null,spin:R()*TAU,at:when,phase:R()*TAU,ran:0,running:false,tired:false};
   p.fx=p.x;p.fy=p.y;p.fz=p.z;f.pods.push(p);out.push(p);
  }
  r.events.push({kind:"cracked",seam:s.id,cracked:f.cracked,seams:f.seams.length,spilled:out.length,rare:out.some(p=>p.rare)});
  // Home's freighter: this seam stays open, and the last one frees the heat shield, there and then.
  if(f.haul&&r.haul&&!r.haul.open.includes(s.id)){
   r.haul.open=[...r.haul.open,s.id].sort((a,b)=>a-b);r.events.push({kind:"haul",seam:s.id,open:[...r.haul.open]});
   if(!r.haul.done&&r.haul.open.length===M.haul.seams){r.haul.done=true;r.events.push({kind:"freed",part:"heat_shield"});}
  }
 }
 // A salvage is over once every seam is open and every pod is caught or lost. With some caught it's done, for its
 // reward shared out by the pods caught, to the nearest ten; with none it failed, and it's offered again.
 function settle(f){
  if(f.cracked<f.seams.length||f.got+f.lost<f.total)return;
  const mission=f.haul?"haul":f.whale?"whale":"salvage",m=M[mission];
  if(!f.got){r.events.push({kind:"failed",mission});end(f,"failed");return;}
  if(f.whale)r.standing++;
  const full=m.reward+m.perLevel*f.level,points=Math.round(full*f.got/f.total/10)*10;
  r.events.push({kind:"done",mission,points,got:f.got,total:f.total});end(f,"done",points);
 }
 const defended=()=>Object.values(r.decided).filter(v=>v==="defended").length;
 // A bear or a bolt that reaches the ship, or the blast of a mothership it didn't get clear of, takes a shield, and the
 // ship is safe for a moment after. A bear that hit it is thrown back.
 function hurt(by){
  r.shields--;r.safe=r.safeFor;r.combo=1;r.lastHit=null;spark(r.flight.ship,18,"hit");r.events.push({kind:"hit",shields:r.shields,...(by?{by}:{})});
  if(r.shields<=0){r.over=true;r.events.push({kind:"over",score:r.score,turned:r.turned,defended:defended()});}
 }
 // Crystal grows over the ship, from a touch of the Hush's glass or from a light lance (by).
 function frosted(by){r.frost=M.shoal.frost.seconds;r.safe=r.safeFor;spark(r.flight.ship,10,"shield");r.events.push({kind:"frost",seconds:r.frost,...(by?{by}:{})});}
 function struckBy(b,v){
  // A Hush shard grows crystal over the ship, which slows it, and takes no shield, unless it was darting. Either way
  // it's thrown back, and the ship is safe for a moment as after any hit.
  const d=len(v),darting=b.type==="shard"&&shardAt(b,r.time)==="dart";
  if((b.type==="shard"||b.type==="prism")&&!darting)frosted();
  else hurt(darting?"lance":undefined);
  if(d<1e-6){b.vx=0;b.vy=-24;b.vz=0;}else{b.vx=-v.x/d*24;b.vy=-v.y/d*24;b.vz=-v.z/d*24;}
 }
 // A shot on one of a raid's targets. The core shrugs it off while any generator stands. A few and a target is down,
 // for its points: a generator's brings the shield nearer down, a turret stops firing, and the bay shuts for a while.
 // The core down, the mothership breaks up, and the ship has a few seconds to get clear before it blows.
 function hit(f,o,at,when){
  const A=M.raid;
  if(o.kind==="core"&&f.down<f.generators){spark(at,4,"shield");r.events.push({kind:"shielded",standing:f.generators-f.down});return;}
  o.left--;spark(at,6,"target");
  if(o.left>0){r.events.push({kind:"struck",target:o.id,part:o.kind,left:o.left,hits:o.hits});return;}
  o.down=true;spark(o,24,o.kind==="core"?"core":"target");
  if(o.kind==="core"){f.escape={at:when,until:when+A.escape.seconds};r.events.push({kind:"breaking",seconds:A.escape.seconds});return;}
  const points=A.points[o.kind];r.score+=points;r.pops.push({x:o.x,y:o.y+o.r,z:o.z,points,long:false,life:SCORE.pop});
  if(o.kind==="generator"){f.down++;r.events.push({kind:"generator",down:f.down,generators:f.generators,points});}
  else if(o.kind==="turret"){f.silenced++;r.events.push({kind:"turret",silenced:f.silenced,turrets:f.turrets,points});}
  else{o.shut=A.bay.shut-(r.time-when);r.events.push({kind:"bay",seconds:A.bay.shut,points});}
 }
 // A raid's turret fires a bolt when its time comes round, if the ship is in range, over its horizon and not behind the
 // hull: aimed where the ship is then, led a little the way it's going, so a ship that keeps still is hit and one that
 // flies across is missed. It fires at the moment its time came, partway through the step, from where the ship was
 // then, and the bolt flies on from there.
 function shoot(f,t,s0,t0,dt,was){
  const B=M.raid.bolt,s=r.flight.ship;if(r.flight.jump)return;
  const at={x:was.x+(s.x-was.x)*s0,y:was.y+(s.y-was.y)*s0,z:was.z+(s.z-was.z)*s0},n={x:t.nx,y:t.ny,z:t.nz};
  const muzzle={x:t.x+n.x*(t.r+B.r),y:t.y+n.y*(t.r+B.r),z:t.z+n.z*(t.r+B.r)},v=sub(at,muzzle),d=len(v);
  if(d>B.range||v.x*n.x+v.y*n.y+v.z*n.z<=0||blocked(f,muzzle,at,SHIP.r))return;
  const k=d/B.speed*B.aim,aim=sub({x:at.x+s.vx*k,y:at.y+s.vy*k,z:at.z+s.vz*k},muzzle),al=len(aim)||1;
  const vx=aim.x/al*B.speed,vy=aim.y/al*B.speed,vz=aim.z/al*B.speed,ahead=(1-s0)*dt,behind=s0*dt;
  // Where it is at the step's end, and where it would have been at the step's start had it been flying then, so its
  // flight through the step is one straight line; it counts only from the moment it was fired, and until it's spent.
  f.bolts.push({id:r.next++,r:B.r,x:muzzle.x+vx*ahead,y:muzzle.y+vy*ahead,z:muzzle.z+vz*ahead,fx:muzzle.x-vx*behind,fy:muzzle.y-vy*behind,
   fz:muzzle.z-vz*behind,vx,vy,vz,at:t0+behind,until:t0+behind+B.life});
  r.events.push({kind:"bolt",turret:t.id});
 }
 // The bay launches its bears, a few at a time, while there's room for them. Each comes out at the moment of the
 // launch and keeps still till the step's end; it counts only from that moment, so nothing reaches it before then.
 function launch(f,t,when){
  const A=M.raid,n={x:t.nx,y:t.ny,z:t.nz},ax=f.mothership.ax,room=Math.max(0,Math.min(A.bay.bears,A.bay.most-f.bears.length));
  for(let i=0;i<room;i++){const out=t.r+BEAR.max+1,along=(i-(room-1)/2)*6;
   hunter(f,{x:t.x+n.x*out+ax.x*along,y:t.y+n.y*out+ax.y*along,z:t.z+n.z*out+ax.z*along,at:when},speedOf(f.level,1)*HUNT.pace);}
  if(room)r.events.push({kind:"launched",bears:room});
 }
 // A raid's turrets and bay keep time. What they do when their moment comes is taken in the step's order, with the
 // shots: a turret shot out before its moment doesn't fire, a bay shot shut first doesn't launch, and nothing does once
 // the mothership is breaking up.
 function arm(f,dt){
  for(const t of f.targets){
   if(t.kind==="turret"&&!t.down)t.next-=dt;
   else if(t.kind==="bay"){if(t.down)t.shut-=dt;else t.next-=dt;}
  }
 }
 // The raid is done once the mothership has blown: its reward for the storm level, and parts for the hangar from what's
 // left of it. A ship that got clear in time, or jumped clear, is unhurt; one that didn't loses a shield to the blast.
 function won(f,clear){
  const A=M.raid,points=A.reward*f.level;r.salvage.parts+=A.parts;
  r.events.push({kind:"done",mission:"raid",points,parts:A.parts,clear});end(f,"done",points);
  if(!clear)hurt("blast");
 }
 // The ship bounces off something solid at the point they met.
 function bounce(o,reach,v){
  const s=r.flight.ship,d=len(v)||1,n={x:v.x/d,y:v.y/d,z:v.z/d};
  s.x=o.x+n.x*(reach+.01);s.y=o.y+n.y*(reach+.01);s.z=o.z+n.z*(reach+.01);
  const into=s.vx*n.x+s.vy*n.y+s.vz*n.z;if(into<0){s.vx-=1.6*into*n.x;s.vy-=1.6*into*n.y;s.vz-=1.6*into*n.z;}
 }
 // A rock costs seconds, not a shield. A rock is always solid; only the seconds wait out the moment after a bump.
 function bumped(f,rock,v){
  bounce(rock,rock.r+SHIP.r,v);
  if(f.bumped)return;
  f.deadline-=HUNT.rock;f.bumped=HUNT.bump;spark(r.flight.ship,12,"rock");r.events.push({kind:"rock",seconds:HUNT.rock});
 }
 // Where along the ship's step it passes through a gate's ring, either way: null if it doesn't.
 function through(gate,was,ship){
  const n={x:gate.nx,y:gate.ny,z:gate.nz},a=(was.x-gate.x)*n.x+(was.y-gate.y)*n.y+(was.z-gate.z)*n.z,
   b=(ship.x-gate.x)*n.x+(ship.y-gate.y)*n.y+(ship.z-gate.z)*n.z;
  if(a===b||(a>0&&b>0)||(a<0&&b<0))return null;
  const t=a/(a-b),p={x:was.x+(ship.x-was.x)*t-gate.x,y:was.y+(ship.y-was.y)*t-gate.y,z:was.z+(ship.z-was.z)*t-gate.z};
  return len(p)<=gate.r?t:null;
 }
 function fightStep(f,dt,was){
  const t0=r.time-dt;
  if(f.waves){
   if(f.next>0){f.next-=dt;if(f.next<=0){f.next=0;wave(f);}}
   if(f.waiting>0){f.spawnIn-=dt;if(f.spawnIn<=0){spawn(f);f.waiting--;f.spawnIn=Math.max(0,f.spawnIn+BEAR.every);}}
   // The Ursa Major calls its bears: two, either side of it, every few seconds, while there are few enough about.
   if(f.boss&&!f.boss.down&&r.time>=f.boss.next){
    f.boss.next+=BOSS.every;const u=f.bears.find(o=>o.type==="ursa");
    if(u&&f.bears.length+BOSS.calls<=BOSS.most){
     for(let i=0;i<BOSS.calls;i++){const s=i?1:-1;bearAt(f,{x:u.x+s*u.r*1.6,y:u.y+u.r*.4,z:u.z},speedOf(f.level,f.waves));}
     r.events.push({kind:"roar",calls:BOSS.calls,first:!f.boss.roared});f.boss.roared=true;
    }
   }
  }
  if(f.pods)for(const p of f.pods){if(p.got||p.lost)continue;p.fx=p.x;p.fy=p.y;p.fz=p.z;if(p.carried===null)drift(f,p,dt);}
  // The convoy keeps its own pace, and each raid comes when its time does.
  if(f.convoy){
   f.gone+=M.escort.speed*dt;
   for(const s of f.ships){s.fx=s.x;s.fy=s.y;s.fz=s.z;s.was=s.along;if(!s.lost&&!s.through)Object.assign(s,Missions.convoyAt(f.convoy,s,f.gone));}
   if(f.raid<f.raids&&r.time>=f.nextRaid){f.nextRaid+=M.escort.every[f.level];raidOn(f);}
  }
  if(f.bolts)for(const b of f.bolts){b.fx=b.x;b.fy=b.y;b.fz=b.z;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;}
  if(f.targets&&!f.escape)arm(f,dt);
  if(f.bumped)f.bumped=Math.max(0,f.bumped-dt);
  for(const b of f.bears)steer(f,b,dt);
  if(f.shoal&&!r.flight.jump){lances(f,t0);join(f);}
  // A pod a bear has goes where the bear goes, just under it.
  if(f.pods)for(const p of f.pods){if(p.carried===null)continue;const b=f.bears.find(o=>o.id===p.carried);
   if(b){p.x=b.x;p.y=b.y-b.r-p.r*.5;p.z=b.z;}}
  // What happened in the step, taken in the order it happened, so the combo, the shields and the clock count it in that
  // order: lasers reaching bears, bears and rocks reaching the ship, bears reaching the world, gates passed, the eye
  // reached, pods collected and the clock running out; on a salvage, too, lasers reaching a seam or the hull, the ship
  // reaching the hull, bears taking pods and getting away with them; and on a raid, lasers reaching a target, a turret
  // firing, the bay launching and opening again, bolts reaching the ship or the hull, and the ship getting clear before
  // the blast. A shot that would have reached a bear later in the step can't save a world the bears had already
  // overrun. A bear two lasers reach goes to the first while the other flies on. Everything is checked along its whole
  // movement in the step, so one long frame can't carry the ship through a bear, a bolt, a rock, a gate, a pod or the
  // hull.
  const ship=r.flight.ship,spent=new Set();let struck=!!(r.safe||r.flight.jump);
  // A recon: the time the ship spends within reach of each anomaly in the step fills its scan, and a scan that fills
  // partway through the step is done at that moment, taken in order below. Not while jumping.
  if(f.anomalies&&!r.flight.jump){
   const go={x:ship.x-was.x,y:ship.y-was.y,z:ship.z-was.z};
   for(const a of f.anomalies){if(a.done)continue;const span=within(sub(was,a),go,a.reach);if(!span)continue;
    const need=M.recon.scan-a.scan,have=(span[1]-span[0])*dt;if(have>=need)a.due=t0+span[0]*dt+need;else a.scan+=have;}
  }
  for(;;){
   let best=null;const take=(at,apply)=>{if(at!==null&&(!best||at<best.at))best={at,apply};};
   const d={x:ship.x-was.x,y:ship.y-was.y,z:ship.z-was.z};
   for(const l of r.lasers){
    if(spent.has(l))continue;
    // A Polar out of phase as the laser reaches it lets the laser through.
    for(const b of f.bears){const t=crossing(l,b,t0,dt);if(t!==null){const when=t0+((l.lead||0)+t*l.span)*dt;if(phasedAt(b,when))continue;take(when,()=>{spent.add(l);l.life=0;bull(f,b,l.from+(l.run-l.from)*t,when);});}}
   }
   if(!struck)for(const b of f.bears){
    const a0={x:was.x-b.fx,y:was.y-b.fy,z:was.z-b.fz},a1=sub(ship,b),m={x:a1.x-a0.x,y:a1.y-a0.y,z:a1.z-a0.z},t=onlyFrom(meet,a0,m,b.r+SHIP.r,b.at>t0?(b.at-t0)/dt:0);
    if(t!==null)take(t0+t*dt,()=>{struck=true;struckBy(b,{x:a0.x+m.x*t,y:a0.y+m.y*t,z:a0.z+m.z*t});});
   }
   // A light lance catches the ship at the first moment the two meet while it burns. Not while the ship is safe, and never
   // while crystal is still on the hull.
   if(!struck&&!r.frost&&f.lances&&f.lances.length){const lc=f.lances[0],t=lanceMeets(lc,was,d,t0,dt);if(t!==null)take(t0+t*dt,()=>{struck=true;frosted("lance");});}
   // A bear that reaches the world takes a piece of its shield. With the last, the bears overrun it: a defence for the
   // rest of the run, a bonus for good.
   if(f.waves)for(const b of f.bears){
    // A bear born partway through the step (a Panda's cub) counts only from then.
    const t=onlyFrom(meet,{x:b.fx-f.world.x,y:b.fy-f.world.y,z:b.fz-f.world.z},{x:b.x-b.fx,y:b.y-b.fy,z:b.z-b.fz},f.world.r+b.r*.6,b.at>t0?(b.at-t0)/dt:0);
    if(t!==null)take(t0+t*dt,()=>{
     // The Ursa Major takes two pieces and is thrown back out to where bears come in, from that moment, so it can't
     // reach the world again in the step.
     if(b.type==="ursa"){
      f.shield=Math.max(0,f.shield-BOSS.land);spark(b,24,"land");
      const out=sub(b,f.world),od=len(out)||1,d=BEAR.spawn[0];
      Object.assign(b,{x:f.world.x+out.x/od*d,y:f.world.y+out.y/od*d,z:f.world.z+out.z/od*d,vx:0,vy:0,vz:0,at:t0+t*dt});b.fx=b.x;b.fy=b.y;b.fz=b.z;
      r.events.push({kind:"landed",shield:f.shield,boss:true});
     }else{f.bears.splice(f.bears.indexOf(b),1);f.shield--;spark(b,10,"land");r.events.push({kind:"landed",shield:f.shield});}
     if(f.shield<=0){
      if(f.kind==="defend")r.decided[f.id]="overrun";
      r.events.push({kind:"overrun",system:f.system,mission:f.kind});end(f,"failed");
     }
    });
   }
   // Each rock turns the ship back at most once a step, so the queue always ends.
   if(f.kind==="storm")for(const rock of f.rocks){
    if(spent.has(rock))continue;
    const a0=sub(was,rock),t=meet(a0,d,rock.r+SHIP.r);
    if(t!==null)take(t0+t*dt,()=>{spent.add(rock);bumped(f,rock,{x:a0.x+d.x*t,y:a0.y+d.y*t,z:a0.z+d.z*t});});
   }
   if(f.kind==="storm"){
    if(f.gate<f.gates.length){const t=through(f.gates[f.gate],was,ship);if(t!==null)take(t0+t*dt,()=>{f.gate++;r.events.push({kind:"gate",gate:f.gate,gates:f.gates.length});});}
    else{const t=meet(sub(was,f.eye),d,f.eye.r+SHIP.r);if(t!==null){const at=t0+t*dt;take(at,()=>{
     const left=Math.max(0,Math.floor(f.deadline-at+1e-9)),points=M.storm.reward*f.level+M.storm.perSecond*left;
     r.events.push({kind:"done",mission:"storm",points,seconds:left});end(f,"done",points);});}}
    if(f.deadline<=r.time)take(Math.max(t0,f.deadline),()=>{r.events.push({kind:"failed",mission:"storm"});end(f,"failed");});
   }
   // Beyond the core: the lights in order, then URSA's heart. There the drones stop, the ship holds still, and the run
   // waits for the pilot's choice (heartDone) or for them to turn back (heartLeave).
   if(f.kind==="heart"&&!f.arrived){
    if(f.gate<f.gates.length){const t=through(f.gates[f.gate],was,ship);if(t!==null)take(t0+t*dt,()=>{f.gate++;r.events.push({kind:"gate",gate:f.gate,gates:f.gates.length});});}
    else{const t=meet(sub(was,f.heart),d,f.heart.r+SHIP.r);if(t!==null)take(t0+t*dt,()=>{
     f.arrived=true;f.bears.length=0;const s=r.flight.ship;s.vx=s.vy=s.vz=0;s.speed=0;r.lasers=[];r.queued=[];
     r.events.push({kind:"heart",system:f.system});});}
   }
   // The Whale moves on when its clock runs out, with everyone not yet brought out.
   if(f.whale&&f.deadline<=r.time)take(Math.max(t0,f.deadline),()=>{
    for(const p of f.pods)if(!p.got&&!p.lost){p.lost=true;p.carried=null;}
    for(const b of f.bears)b.cargo=null;
    f.lost=f.total-f.got;f.cracked=f.seams.length;
    r.events.push({kind:"departed",saved:f.got,lost:f.lost,total:f.total});settle(f);
   });
   if(f.hull){
    // A laser reaching a seam or a target takes a hit off it; one reaching the hull stops there. A target counts only
    // from the moment it's up: a shot passing the bay as it opens again partway through a step hits it then, and one
    // that passed it before then doesn't.
    for(const l of r.lasers){
     if(spent.has(l)||!(l.span>0))continue;
     const from={x:l.px,y:l.py,z:l.pz},go={x:l.x-l.px,y:l.y-l.py,z:l.z-l.pz},at=t=>({x:from.x+go.x*t,y:from.y+go.y*t,z:from.z+go.z*t});
     if(f.seams)for(const s of f.seams){if(s.cracked)continue;const t=meet(sub(from,s),go,s.r+LASER.assist);
      if(t!==null){const when=t0+((l.lead||0)+t*l.span)*dt;take(when,()=>{spent.add(l);l.life=0;strike(f,s,at(t),when);});}}
     if(f.targets&&!f.escape)for(const o of f.targets){if(o.down)continue;
      const start=t0+(l.lead||0)*dt,t=onlyFrom(meet,sub(from,o),go,o.r+LASER.assist,o.since>start?(o.since-start)/(l.span*dt):0);
      if(t!==null){const when=start+t*l.span*dt;take(when,()=>{spent.add(l);l.life=0;hit(f,o,at(t),when);});}}
     for(const h of f.hull){const t=meet(sub(from,h),go,h.r);if(t!==null)take(t0+((l.lead||0)+t*l.span)*dt,()=>{spent.add(l);l.life=0;spark(at(t),4,"hull");});}
    }
    // The hull is solid: the ship bounces off it, at no cost.
    for(const h of f.hull){
     if(spent.has(h))continue;
     const a0=sub(was,h),t=meet(a0,d,h.r+SHIP.r);
     if(t!==null)take(t0+t*dt,()=>{spent.add(h);bounce(h,h.r+SHIP.r,{x:a0.x+d.x*t,y:a0.y+d.y*t,z:a0.z+d.z*t});spark(ship,8,"hull");r.events.push({kind:"bump"});});
    }
   }
   if(f.bolts){
    // A turret fires, and the bay launches or opens again, at the moment its time came in the step.
    if(!f.escape)for(const t of f.targets){
     const due=t.kind==="turret"&&!t.down?t.next:t.kind==="bay"?(t.down?t.shut:t.next):null;
     if(due===null||due>0)continue;const when=Math.max(t0,r.time+due);
     if(t.kind==="turret")take(when,()=>{t.next+=M.raid.bolt.every[f.level];shoot(f,t,dt>0?(when-t0)/dt:1,t0,dt,was);});
     else if(t.down)take(when,()=>{t.down=false;t.left=t.hits;t.since=when;t.shut=0;t.next=M.raid.bay.lead-(r.time-when);r.events.push({kind:"reopened"});});
     else take(when,()=>{t.next+=M.raid.bay.every[f.level];launch(f,t,when);});
    }
    // A bolt reaching the ship costs a shield, unless the ship is safe from a moment ago; one reaching the hull stops
    // there. Each counts only from the moment it was fired till it's spent.
    for(const b of f.bolts){
     if(spent.has(b))continue;
     if(!struck){const t=reaches(was,ship,b,b.r+SHIP.r,t0,dt),when=t===null?null:t0+t*dt;
      if(when!==null&&when<=b.until)take(when,()=>{spent.add(b);struck=true;hurt("bolt");});}
     for(const h of f.hull){const t=reaches(h,h,b,h.r+b.r,t0,dt),when=t===null?null:t0+t*dt;
      if(when!==null&&when<=b.until)take(when,()=>{spent.add(b);spark({x:b.fx+(b.x-b.fx)*t,y:b.fy+(b.y-b.fy)*t,z:b.fz+(b.z-b.fz)*t},4,"bolt");});}
    }
    // Once the core is down: the ship getting clear before the blast, counted from the moment the core went down, or
    // the blast.
    if(f.escape){
     const t=onlyFrom(leaves,sub(was,f.mothership),d,M.raid.escape.clear,f.escape.at>t0?(f.escape.at-t0)/dt:0);
     if(t!==null)take(t0+t*dt,()=>won(f,true));
     if(f.escape.until<=r.time)take(Math.max(t0,f.escape.until),()=>won(f,false));
    }
   }
   if(f.wreck){
    for(const b of f.bears){
     // A bear reaching a loose pod takes it.
     if(b.cargo===null)for(const p of f.pods){
      if(!loose(p))continue;
      const t=reaches({x:b.fx,y:b.fy,z:b.fz},b,p,b.r+p.r,t0,dt);
      if(t!==null)take(t0+t*dt,()=>{b.cargo=p.id;p.carried=b.id;r.events.push({kind:"taken",pod:p.id});});
     }
     // One that gets clear away with a pod loses it for good.
     else{const t=leaves({x:b.fx-f.world.x,y:b.fy-f.world.y,z:b.fz-f.world.z},{x:b.x-b.fx,y:b.y-b.fy,z:b.z-b.fz},HUNT.away);
      if(t!==null)take(t0+t*dt,()=>{
       f.bears.splice(f.bears.indexOf(b),1);const p=f.pods.find(o=>o.id===b.cargo);p.carried=null;p.lost=true;f.lost++;
       r.events.push({kind:"lost",lost:f.lost,total:f.total});settle(f);
      });}
    }
    // Pods caught within a moment of each other chain, up to three times the points.
    for(const p of f.pods){
     if(!loose(p))continue;
     const t=reaches(was,ship,p,p.r+SHIP.r+r.podReach,t0,dt);
     if(t!==null){const when=t0+t*dt;take(when,()=>{
      const C=M.salvage.chain;f.chain=f.lastPod!==null&&when-f.lastPod<=C.window?Math.min(C.most,f.chain+1):1;f.lastPod=when;
      const points=M.salvage.perPod*(p.rare?M.salvage.rare:1)*f.chain;
      p.got=true;f.got++;r.score+=points;if(p.kind==="people")r.rescued++;else r.salvage[p.kind==="part"?"parts":"paint"]++;
      r.pops.push({x:p.x,y:p.y+p.r,z:p.z,points,long:false,life:SCORE.pop});
      r.events.push({kind:"pod",got:f.got,total:f.total,item:p.kind,points,chain:f.chain,rare:p.rare});
      settle(f);
     });}
    }
   }
   // An escort: a raider reaching a freighter, each counted from its place at the step's start to its place at the end,
   // and a freighter going through the convoy's ring.
   if(f.convoy){
    for(const b of f.bears){if(!b.raider)continue;
     for(const s of f.ships){if(s.lost||s.through)continue;
      const a0={x:b.fx-s.fx,y:b.fy-s.fy,z:b.fz-s.fz},a1=sub(b,s),t=meet(a0,{x:a1.x-a0.x,y:a1.y-a0.y,z:a1.z-a0.z},b.r+s.r);
      if(t!==null)take(t0+t*dt,()=>rammed(f,b,s));}}
    for(const s of f.ships){if(s.lost||s.through||s.along<f.convoy.length)continue;
     const k=s.along>s.was?(f.convoy.length-s.was)/(s.along-s.was):1;take(t0+Math.max(0,Math.min(1,k))*dt,()=>arrived(f,s));}
   }
   // A recon: each scan filled, and the clock running out.
   if(f.anomalies){
    for(const a of f.anomalies)if(!a.done&&a.due!==null)take(a.due,()=>scanned(f,a,a.due));
    if(f.deadline<=r.time)take(Math.max(t0,f.deadline),()=>{r.events.push({kind:"failed",mission:"recon",scanned:f.scanned,total:f.total});end(f,"failed");});
   }
   // A landing: the ship through the beacon, either way, goes down from where it passed through.
   if(f.kind==="land"&&f.phase==="beacon"){const t=through(f.beacon,was,ship);
    if(t!==null)take(t0+t*dt,()=>{ship.x=was.x+d.x*t;ship.y=was.y+d.y*t;ship.z=was.z+d.z*t;down(f,t0+t*dt);});}
   if(!best)break;
   best.apply();if(r.over||r.fight!==f)break;
  }
  // The run ends with the last shield, and a mission that has ended is over: nothing later in the step counts.
  if(r.over||r.fight!==f)return;
  if(f.bolts)f.bolts=f.bolts.filter(b=>!spent.has(b)&&b.until>r.time);
  if(!f.waves)return;
  // A wave cleared: a short calm and the next, or, after the last, the world is defended.
  if(f.wave&&!f.waiting&&!f.bears.length&&!f.next){
   if(f.wave<f.waves)f.next=BEAR.calm;
   // A tempest's defence isn't won till the Ursa Major comes, after its last wave, and is turned.
   else if(f.kind==="defend"&&f.level>=BOSS.level&&!f.boss){
    const R=f.rand,u=R()*2-1,a=R()*TAU,k=Math.sqrt(1-u*u),d=BEAR.spawn[1],w=f.world;
    const b=bearAt(f,{x:w.x+k*Math.cos(a)*d,y:w.y+u*d*.4,z:w.z+k*Math.sin(a)*d},speedOf(f.level,f.waves)*BOSS.pace,"ursa");
    Object.assign(b,{r:BOSS.size,hp:BOSS.hits,at:r.time});
    f.boss={down:false,next:r.time+BOSS.every,roared:false};r.events.push({kind:"boss",hits:BOSS.hits});
   }
   else{
    const bonus=f.kind==="bonus"?M.bonus.reward*f.level:SCORE.defended*f.level,back=r.shields<SHIP.shields;
    r.shields=Math.min(SHIP.shields,r.shields+1);if(f.kind==="defend")r.decided[f.id]="defended";
    r.events.push({kind:"defended",system:f.system,level:f.level,bonus,shield:back,mission:f.kind});end(f,"done",bonus);
   }
  }
 }
 function step(dt,input={}){
  dt=Math.max(0,Math.min(.05,dt));r.events=[];
  if(r.over)return r;
  r.time+=dt;stepFrom=r.time-dt;
  r.safe=Math.max(0,r.safe-dt);
  // Docked with the carrier, nothing in space moves: the ship sits in its bay till it launches.
  if(r.docked){dockHere();if(!r.dock){r.docked=false;r.deck=null;}else{berth();r.cooldown=0;onDeck(dt,input);return r;}}
  // On the ground, nothing in space moves: the ship is down, and Fire works the cutter.
  if(grounded()){r.cooldown=0;landStep(r.fight,dt,input);}
  // At URSA's heart, nothing moves while the choice waits: the ship holds still before it.
  else if(r.fight&&(r.fight.kind==="heart"&&r.fight.arrived||r.fight.kind==="battle")){const s=r.flight.ship;s.vx=s.vy=s.vz=0;s.speed=0;r.cooldown=0;r.lasers=[];r.queued=[];}
  else{
   const was={x:r.flight.ship.x,y:r.flight.ship.y,z:r.flight.ship.z};
   // While a mission is under way the ship stays in its system: flying close to another star doesn't arrive there, so a
   // course or a pod that passes another system never cuts the mission short. Only a jump lets a mission go.
   flight.step(dt,input,{stay:!!r.fight});
   // Crystal over the ship holds it to under half its speed till it has flaked away.
   if(r.frost>0){
    r.frost=Math.max(0,r.frost-dt);const s=r.flight.ship,most=Rules.FLY.top*M.shoal.frost.slow,v=Math.hypot(s.vx,s.vy,s.vz);
    if(v>most){const k=most/v;s.vx*=k;s.vy*=k;s.vz*=k;s.speed=most;}
    if(!r.frost)r.events.push({kind:"thawed"});
   }
   for(const e of r.flight.events){r.events.push(e);if(e.kind==="arrive")arrive(e.system);}
   // The carrier's bay, flown through either way outside a mission, docks the ship. During a mission it won't take the
   // ship in, and says so each time the ship goes through.
   dockHere();
   if(r.dock&&!r.flight.jump&&through(r.dock.bay,was,r.flight.ship)!==null){if(r.fight)r.events.push({kind:"bayshut"});else dock();}
   // The time left before the next shot carries over from step to step, so holding fire shoots at the same rate at any
   // frame rate; letting go resets it.
   r.cooldown-=dt;
   if(input.fire&&r.cooldown<=0&&!r.flight.jump&&r.lasers.length<W.most)fire();
   else if(r.cooldown<0)r.cooldown=0;
   // A burst's later bolts leave in the step their moment comes, and fly only the part of the step after it, with
   // their whole life, so each reaches as far as the first at any frame rate. A jump cancels them.
   if(r.queued.length){
    if(r.flight.jump)r.queued=[];
    else{const due=r.queued.filter(b=>b.due<=r.time);r.queued=r.queued.filter(b=>b.due>r.time);
     for(const b of due)if(r.lasers.length<W.most){bolt(b,W.life);r.lasers[r.lasers.length-1].wait=Math.max(0,b.due-(r.time-dt));}}
   }
   // A laser flies only as far as its life allows, so its range is the same at any frame rate.
   for(const l of r.lasers){
    const late=l.wait||0,go=Math.max(0,Math.min(dt-late,l.life));
    l.px=l.x;l.py=l.y;l.pz=l.z;l.from=l.run;l.span=dt>0?go/dt:0;l.lead=dt>0?late/dt:0;
    l.x+=l.vx*go;l.y+=l.vy*go;l.z+=l.vz*go;l.life-=dt-late;l.run+=W.speed*go;l.wait=0;
   }
   if(r.fight)fightStep(r.fight,dt,was);
  }
  // Once the window since the last bull has passed, no later hit can continue the combo.
  if(r.combo>1&&r.time-r.lastHit>SCORE.window)r.combo=1;
  r.lasers=r.lasers.filter(l=>l.life>0);
  for(const b of r.bulls){b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.life-=dt;b.a+=dt*5;}
  r.bulls=r.bulls.filter(b=>b.life>0);
  for(const s of r.sparks){s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;s.vx*=.96;s.vy*=.96;s.vz*=.96;s.life-=dt;}
  r.sparks=r.sparks.filter(s=>s.life>0);
  for(const p of r.pops)p.life-=dt;
  r.pops=r.pops.filter(p=>p.life>0);
  return r;
 }
 // Leaving by a jump lets the mission go: the bears stay, and coming back offers it again. A jump while the mothership
 // is breaking up gets the ship clear, and the raid is done.
 // The ship can't jump while it's down: the pilot has to be aboard and back up first.
 function jump(){
  if(grounded()){r.events.push({kind:"grounded"});return false;}
  // Docked, the ship launches before it can jump.
  if(r.docked){r.events.push({kind:"berthed",deck:!!r.deck});return false;}
  const ok=flight.jump();if(ok){if(r.fight&&r.fight.escape)won(r.fight,true);else leave();r.offers=[];}return ok;
 }
 // What the cutter would work on now, while the pilot is out on the ground: a bear coming, or a cache.
 function cutterOn(){const f=r.fight;return f&&f.kind==="land"&&f.phase==="ground"?Ground.cutterOn(f.walker,workable(f),f.pack.bears,beamOf(f,r.time)):null;}
 // A change in the weather changes storms; a mission already going keeps the storm it started with. A system whose storm grew
 // offers a bonus defence until it's flown. Only a storm read both before and after can have grown: a coin whose move
 // couldn't be read before hasn't grown, it has only been read.
 function setGalaxy(next){
  const before=new Map(systems().map(s=>[s.id,s.storm?s.storm.level:null]));
  flight.setGalaxy(next);const grew=[];
  for(const sys of next.systems){
   const was=before.get(sys.id);
   if(sys.port||sys.uncharted||!sys.storm||sys.storm.level<1||was===null||was===undefined||sys.storm.level<=was)continue;
   r.bonus[sys.id]=true;delete r.done["bonus:"+sys.id];grew.push(sys.index);
  }
  if(grew.length)r.events.push({kind:"bonuses",systems:grew});
  if(!r.fight&&!r.flight.jump)offerHere();
 }
 dockHere();offerHere();
 // The system the Hush hold quiet now, by its place in the galaxy: null with none, or once its shoal is done.
 // The campaign, for the map: the systems whose worlds the Starherd hold, those the Hush hold, and those being fought
 // over now (a battle is on offer there: a lost world, the one the Hush came down on this run, or the quietened
 // system once its shoal is done), each by its place in the galaxy.
 const campaign=()=>{
  const list=systems(),at=want=>list.filter(want).map(s=>s.index),on=s=>!s.port&&!r.done["battle:"+s.id]&&r.worlds[s.id]!=="held";
  return {held:at(s=>r.worlds[s.id]==="held"),lost:at(s=>r.worlds[s.id]==="lost"),
   contested:at(s=>on(s)&&(r.worlds[s.id]==="lost"||s.id===r.contested||s.id===r.hush&&r.done["shoal:"+s.id]===true))};
 };
 const quiet=()=>{const i=r.hush===null||r.done["shoal:"+r.hush]?-1:systems().findIndex(s=>s.id===r.hush);return i<0?null:i;};
 return {state:r,step,jump,take,setGalaxy,quiet,campaign,flight,target:flight.target,nextTarget:flight.nextTarget,lockOn,cutterOn,defended,outpostsFull,
  // How much of a world's own resource is banked, as the device keeps it now: after a landing collects its mine, or the
  // hangar spends some. It pays for the deeper drill.
  setStock:(id,n)=>{if(!Object.prototype.hasOwnProperty.call(r.tiers,id))return;r.tiers={...r.tiers,[id]:{...r.tiers[id],stock:tidyStock(n)}};
   const f=r.fight;if(f&&f.kind==="land"&&f.id===id&&f.tiers)f.tiers.stock=tidyStock(n);},
  nextTier:()=>r.fight&&r.fight.kind==="land"&&r.fight.site?nextTier(r.fight):null,tierCost,swap,rover:roverAct,launch:undock,hatch,atHatch:()=>!!r.deck&&Deck.atHatch(r.deck),callOff,callShip,heartDone,heartLeave,battleDone,battleLeave,setHeart,facing:()=>r.deck?Deck.facing(r.deck,r.rooms,r.crew):null,
  // The rooms built on the carrier (static/keys/carrier.js), whose doorways on the deck can be used: only names known.
  setRooms:list=>{r.rooms=(Array.isArray(list)?list:[]).filter(id=>Deck.DOORS.some(d=>d.id===id));},
  // The crew aboard the carrier (static/keys/crew.js's aboard()), where they stand: solid on the deck, and Fire talks to
  // one faced in reach.
  setCrew:list=>{r.crew=(Array.isArray(list)?list:[]).filter(c=>c&&typeof c.id==="string"&&Number.isFinite(c.x)&&Number.isFinite(c.z)).map(c=>({...c,crew:true}));}};
}

const api={MEAL,createRun,fightable,offer,waves,bearsIn,speedOf,meet,leaves,within,typeOf,SCORE,SHIP,WORLD,LASER,BEAR,TYPES,BOSS,HUNT,POD,RARE};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysFight=api;
})(typeof window!=="undefined"?window:globalThis);
