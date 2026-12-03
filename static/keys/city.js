(function(root){
"use strict";
// Wildwake (docs/WILDWAKE.md, "Cities"): each world's city, a skyline on the ridges round the valley the Taurus lands in.
// Pure: what stands where, from the star's own id, its place in the galaxy and its sector, for static/keys/surface.js
// to draw. It's the same whatever the weather, and carries nothing written on it: the world's name is at the top of the
// screen, as it always is.
//
// It stands beyond the ridges' crest, so the valley's ground, its rocks, caches, cells and bears are just as they were.
// Where the world's passes come up onto the ridges (static/keys/ground.js), it leaves a street clear: no tower, no
// landmark, no pylon and no bridge stands in one, so a pass leads out through the city (docs/NO_MANS_KEYS.md,
// "Wildwake, milestone 2").
const World=typeof module!=="undefined"?require("./world.js"):root.SebKeysWorld;
const Ground=typeof module!=="undefined"?require("./ground.js"):root.SebKeysGround;
const TAU=Math.PI*2;

// Where the city stands: in a ring from far enough past the crest (the pilot stops at 226 metres) that not even the
// broadest tower's corner reaches it, to near the ground's edge.
const RING={from:250,to:294};
// A street keeps this many metres clear either side of a pass's middle line, beyond the size of what stands by it, and a
// landmark that would stand in one moves this far round the ring at a time till it's clear.
const STREET={clear:12,step:.25};
// Three cities made by hand for the three greatest stars, and the styles every other world's city is made in. None of
// the colours is a gain, loss or warning colour.
const STYLES={
 // The vault: heavy stepped towers in dark bronze with warm ivory windows, sky-bridges between neighbours like a
 // chain's links, and the first block: one plain dark monolith, with nothing written on it.
 vault:{name:"The vault",body:"#3b2a1d",trim:"#b07a43",light:"#efe0c4",dark:"#22170f",landmark:"monolith"},
 // The lattice: slender faceted spires of violet glass on silver, with platforms floating between them.
 lattice:{name:"The lattice",body:"#6f63d8",trim:"#cfd3de",light:"#d4ccff",dark:"#1c1838",landmark:"platforms"},
 // The rail: low white ceramic towers lit along their edges in the game's own cyan, and a maglev ring round the valley
 // with a pod running along it.
 rail:{name:"The rail",body:"#e4e8ee",trim:"#6ee6ff",light:"#d6f6ff",dark:"#20262e",landmark:"loop"},
 // Every other world: plain towers in the world's own colour, with a spire on the tallest.
 spires:{name:"The spires",body:null,trim:null,light:"#f2ead8",dark:null,landmark:"spire"}
};
// The three greatest stars, by their place in the galaxy's own list (static/keys/world.js, own), each have a grand city
// made by hand: the core's vault, then the lattice and the rail.
const GRAND={1:"vault",2:"lattice",3:"rail"};
// Every other world's city is a smaller one in its sector's style; one with no sector (beside the core) is a smaller
// vault, like the core's.
const HOME={"glass-verge":"lattice","starherd-reach":"rail","ursine-deep":"vault"};
const COUNT={grand:72,town:40};
const HEIGHT={grand:[28,92],town:[18,58]},WIDTH={grand:[14,26],town:[10,18]};

function styleOf(sys){
 const rank=sys&&sys.coin?sys.coin.rank:null,home=sys&&sys.coin?sys.coin.home:null;
 if(GRAND[rank])return {style:GRAND[rank],grand:true};
 if(home&&HOME[home])return {style:HOME[home],grand:false};
 if(!home)return {style:"vault",grand:false};
 return {style:"spires",grand:false};
}

// A world's city: its style, its towers round the ring, and its landmark, all from the star's id.
// The streets: one out along each of the world's passes, worked out from the star's id as the ground works them out.
function streetsOf(id){
 if(!Ground||!Ground.passesOf)return [];
 return Ground.passesOf({id,seed:World.hash("valley:"+id)}).map(p=>({a:p.a}));
}
// Whether something this big, standing here, would be in one of the city's streets.
function inStreet(plan,x,z,size=0){
 for(const s of plan.streets||[]){
  const along=x*Math.cos(s.a)+z*Math.sin(s.a);if(along<=0)continue;
  if(Math.abs(-x*Math.sin(s.a)+z*Math.cos(s.a))<STREET.clear+size)return true;
 }
 return false;
}
function cityOf(sys){
 const {style,grand}=styleOf(sys),own=World.random(World.hash("city:"+String(sys&&sys.id||""))),def=STYLES[style];
 const plan={streets:streetsOf(String(sys&&sys.id||""))};
 const size=grand?"grand":"town",n=COUNT[size],[lo,hi]=HEIGHT[size],[wlo,whi]=WIDTH[size],a0=own()*TAU,towers=[];
 for(let i=0;i<n;i++){
  // Spread evenly round the ring, each a little off its place, the tall ones nearer the crest so the skyline steps up.
  const a=a0+(i+.2+own()*.6)*TAU/n,far=own(),d=RING.from+far*(RING.to-RING.from);
  const w=wlo+own()*(whi-wlo),h=lo+Math.pow(own(),1.4)*(hi-lo)*(1-.35*far),depth=w*(.7+own()*.5),lit=own();
  // A tower in a street isn't built; every draw is still made, so the towers either side stand where they always did.
  if(inStreet(plan,Math.cos(a)*d,Math.sin(a)*d,Math.hypot(w,depth)/2))continue;
  towers.push({x:Math.cos(a)*d,z:Math.sin(a)*d,a,w:+w.toFixed(2),depth:+depth.toFixed(2),h:+h.toFixed(2),turn:-a,lit:+lit.toFixed(3)});
 }
 // The landmark stands on the ring, the tallest thing in the city.
 let la=a0+own()*TAU;const ld=RING.from+6;
 for(let i=0;i<Math.ceil(TAU/STREET.step)&&inStreet(plan,Math.cos(la)*ld,Math.sin(la)*ld,9);i++)la+=STREET.step;
 const landmark={kind:def.landmark,a:la,x:Math.cos(la)*ld,z:Math.sin(la)*ld,
  h:def.landmark==="monolith"?(grand?140:96):def.landmark==="spire"?hi*1.5:hi*1.2};
 if(def.landmark==="platforms"){
  landmark.platforms=[];
  for(let i=0;i<(grand?14:8);i++){const a=a0+own()*TAU,d=RING.from+own()*(RING.to-RING.from);
   landmark.platforms.push({x:Math.cos(a)*d,z:Math.sin(a)*d,r:+(4+own()*6).toFixed(2),y:+(30+own()*50).toFixed(2),phase:+(own()*TAU).toFixed(3)});}
 }
 if(def.landmark==="loop"){
  Object.assign(landmark,{r:RING.from+18,lift:grand?62:44,pylons:grand?36:24,speed:.09});
  // The ring's pylons, evenly round it, but for any that would stand in a street.
  landmark.posts=[];
  for(let i=0;i<landmark.pylons;i++){const a=i/landmark.pylons*TAU,x=Math.cos(a)*landmark.r,z=Math.sin(a)*landmark.r;if(!inStreet(plan,x,z,1.2))landmark.posts.push({x,z});}
 }
 return {id:String(sys&&sys.id||""),style,grand,name:def.name,palette:{...def},towers,landmark,streets:plan.streets};
}

const api={RING,STREET,streetsOf,inStreet,STYLES,GRAND,HOME,COUNT,HEIGHT,WIDTH,styleOf,cityOf};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysCity=api;
})(typeof window!=="undefined"?window:globalThis);
