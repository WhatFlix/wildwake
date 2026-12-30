// Wildwake's galaxy (docs/WILDWAKE.md): its own stars and sectors, made up and the same on every device, and one seed
// become star systems and the jump lanes between them. A galaxy is a pure function of its stars and the seed, and
// nothing here reads or sends anything. The galaxy's records still call a star's details "coin", from the days the
// game drew its stars from a market; nothing in it now comes from one.
//
// Storms come from the galaxy's space weather (own, below): a wind for each star that changes every quarter of an hour,
// the same for everyone at the same time. Its strength sets the storm; whether it blows in or out sets the flavour (a
// bear siege or a stampede), never the storm, the layout or anything a player earns. A star whose weather can't be
// read is uncharted, never calm.
(function(root){
"use strict";
const TAU=Math.PI*2;
// Storm levels by the wind's force.
const STORMS=[{level:0,name:"Calm",below:2},{level:1,name:"Breezy",below:5},{level:2,name:"Stormy",below:10},
 {level:3,name:"Severe",below:20},{level:4,name:"Tempest",below:Infinity}];
// The galaxy's size, in the game's units: the greatest stars near the core, the least out at the rim.
const GALAXY={core:0,inner:140,rim:1100,depth:70};
// Star colours run from warm to cool white; worlds take blues, violets and sands. Neither uses a warning colour.
const STARS=["#fff4e0","#ffe9c4","#fff9f0","#e6eeff","#d6e4ff"];
const WORLD_HUES=[200,215,230,250,265,280,35,42];
const DEEP={id:"deep-space",name:"Deep space",supported:false};
// The worlds' ages come from the stars themselves (own, below): a world founded long ago has moons and rings.


// A small seeded random source, as in Bearfall, so a galaxy can be built again exactly.
function random(seed){let s=(seed>>>0)||1;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
// A run code is the seed in base 36: short enough to read out, and the same code builds the same galaxy.
const code=seed=>(seed>>>0).toString(36).toUpperCase().padStart(7,"0");
const fromCode=text=>{const t=String(text||"").trim();if(!/^[0-9A-Za-z]{1,7}$/.test(t))return null;const n=parseInt(t,36);return n>0&&n<=0xffffffff?n>>>0:null;};
// A number from text, so a star's own look doesn't move when the run's seed changes.
function hash(text){let h=2166136261;for(const ch of String(text)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}

function storm(change){
 if(change===null||change===undefined||typeof change!=="number"||!Number.isFinite(change))return null;
 const size=Math.abs(change);return STORMS.find(s=>size<s.below);
}
function flavour(change){
 const s=storm(change);if(!s||s.level===0)return null;
 return change<0?"siege":"stampede";
}
// A quiet port: a harbour the weather never reaches.
const isPort=coin=>Array.isArray(coin.labels)&&coin.labels.includes("Port");
// A world's age in whole years on the day its weather was read, a year more on each anniversary of its founding; null
// when its founding isn't known, the weather has no date, or the date is before the founding.
function ageOf(founded,at){
 const to=new Date(at||NaN);
 if(typeof founded!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(founded)||!Number.isFinite(to.getTime()))return null;
 const [y,m,d]=founded.split("-").map(Number),month=to.getUTCMonth()+1,day=to.getUTCDate();
 const years=to.getUTCFullYear()-y-(month<m||(month===m&&day<d)?1:0);
 return years>=0?{launched:founded,years}:null;
}
// A world's look, from its star's own seed, with its rings and moons from its age: a moon for every five years, up to
// three, and rings like Saturn's from ten. Age changes nothing in a run.
function worldOf(own,age){
 const years=age?age.years:0;
 return {radius:2+own()*2.5,hue:WORLD_HUES[Math.floor(own()*WORLD_HUES.length)],rings:years>=10,moons:Math.min(3,Math.floor(years/5)),
  clouds:own()<.6,pattern:Math.floor(own()*4),tilt:(own()-.5)*.8};
}

// Sectors: the galaxy's own first, then any others, then deep space for stars with no sector known. The greatest star
// of all sits at the core.
function sectorsOf(snapshot,coins){
 const listed=(snapshot.constellations||[]).filter(c=>c&&c.id&&coins.some(coin=>coin.home===c.id));
 const order=[...listed.filter(c=>c.supported),...listed.filter(c=>!c.supported)];
 const sectors=order.map(c=>({id:c.id,name:String(c.name||c.id),supported:!!c.supported}));
 if(coins.some(c=>!c.home||!sectors.some(s=>s.id===c.home)))sectors.push({...DEEP});
 return sectors;
}

function build(snapshot,seed,{packed=false}={}){
 const rand=random(seed),coins=((snapshot&&snapshot.coins)||[]).filter(c=>c&&c.id&&Number(c.market_cap)>0)
  .slice().sort((a,b)=>(a.rank||1e9)-(b.rank||1e9)||String(a.id).localeCompare(String(b.id)));
 const sectors=sectorsOf(snapshot||{},coins);
 const sectorOf=coin=>{const i=sectors.findIndex(s=>s.id===coin.home);return i>=0?i:sectors.length-1;};
 const caps=coins.map(c=>Math.log10(Number(c.market_cap))),low=Math.min(...caps),high=Math.max(...caps);
 // Each sector gets a wedge of the disc, wider for more systems.
 const weight=sectors.map((s,i)=>Math.max(1,Math.sqrt(coins.filter(c=>sectorOf(c)===i).length)));
 const total=weight.reduce((a,b)=>a+b,0)||1,turn=rand()*TAU;
 let start=turn;
 for(let i=0;i<sectors.length;i++){const width=TAU*weight[i]/total;sectors[i].from=start;sectors[i].width=width;start+=width;}
 const systems=coins.map((coin,index)=>{
  const sector=sectorOf(coin),s=sectors[sector],own=random(hash(coin.id)),age=ageOf(coin.founded,snapshot&&snapshot.fetched_at);
  const change=typeof coin.change_24h==="number"&&Number.isFinite(coin.change_24h)?coin.change_24h:null;
  const share=coins.length>1?index/(coins.length-1):0;
  const core=index===0,distance=core?GALAXY.core:GALAXY.inner+(GALAXY.rim-GALAXY.inner)*Math.sqrt(share);
  const angle=s.from+s.width*(.08+.84*rand()),y=core?0:(rand()-.5)*GALAXY.depth;
  const size=high>low?(caps[index]-low)/(high-low):1,st=storm(change),port=isPort(coin);
  return {id:String(coin.id),index,sector,core,
   coin:{id:String(coin.id),name:String(coin.name||coin.id),symbol:String(coin.symbol||""),rank:coin.rank||index+1,change,home:coin.home?String(coin.home):null},
   x:Math.cos(angle)*distance,y,z:Math.sin(angle)*distance,
   star:{size:4+10*size,colour:STARS[Math.floor(own()*STARS.length)]},
   storm:st?{level:st.level,name:st.name}:null,uncharted:change===null,port,flavour:port?null:flavour(change),
   age,world:worldOf(own,age)};
 });
 if(!packed)spread(systems);
 return {seed:seed>>>0,code:code(seed),at:(snapshot&&snapshot.fetched_at)||null,own:!!(snapshot&&snapshot.own),
  sectors:sectors.map(({from,width,...s})=>s),systems,lanes:lanes(systems,sectors.length)};
}

// Room for every system. Placed at random in its sector, two stars could sit almost on top of each other, and one
// system's world inside the other's star or world, so their lights fought to be drawn in front and the view flashed.
// So systems are pushed apart, along the disc, until every two stars are at least SPACING apart: room for a star's
// corona, its world a fixed way out and the world's moons, clear of the next system's. The core stays where it is, and
// the pushes are the same for the same galaxy, so a galaxy's code still makes the same galaxy. A galaxy built packed
// (build's third argument) is left as placed, as every galaxy was before: the tests use it for crowded layouts.
//
// It holds for galaxies of up to about 200 systems, which is far more than the game flies. Past about 250 the disc is
// full: the rounds run out with some stars still a little closer than SPACING, and every round compares every pair, so
// it gets slow as well. A much bigger galaxy would want a bigger disc first.
const SPACING=150;
function spread(systems){
 const rim=GALAXY.rim*1.35;
 for(let round=0;round<200;round++){
  let moved=false;
  for(let i=0;i<systems.length;i++)for(let j=i+1;j<systems.length;j++){
   const a=systems[i],b=systems[j];let dx=b.x-a.x,dz=b.z-a.z;const dy=b.y-a.y,d=Math.hypot(dx,dy,dz);
   if(d>=SPACING)continue;
   // Two at the same place part along the line from the core, the one further out going further.
   if(Math.hypot(dx,dz)<1e-6){const k=(i*7+j*13)%360*Math.PI/180;dx=Math.cos(k);dz=Math.sin(k);}
   const flat=Math.hypot(dx,dz),need=(SPACING-d)/2+.5,ux=dx/flat,uz=dz/flat;
   if(a.core){b.x+=ux*need*2;b.z+=uz*need*2;}
   else if(b.core){a.x-=ux*need*2;a.z-=uz*need*2;}
   else{a.x-=ux*need;a.z-=uz*need;b.x+=ux*need;b.z+=uz*need;}
   moved=true;
  }
  // None leaves the galaxy's edge by much, or comes inside the core's own room.
  for(const s of systems){if(s.core)continue;const r=Math.hypot(s.x,s.z),to=Math.min(rim,Math.max(GALAXY.inner,r));if(r>0&&to!==r){s.x*=to/r;s.z*=to/r;}}
  if(!moved)break;
 }
 for(const s of systems){s.x=Math.round(s.x*100)/100;s.z=Math.round(s.z*100)/100;}
}

// Jump lanes. In each sector, every system links to the nearest larger system there, so the lanes run inwards like
// rivers. Each sector's largest system links to the core, and to the next sector's, so the galaxy has loops as well.
function lanes(systems,count){
 const out=[],key=new Set(),add=(a,b)=>{if(a===b)return;const k=a<b?a+":"+b:b+":"+a;if(!key.has(k)){key.add(k);out.push([Math.min(a,b),Math.max(a,b)]);}};
 if(!systems.length)return out;
 const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),heads=[];
 for(let s=0;s<count;s++){
  const here=systems.filter(x=>x.sector===s);if(!here.length)continue;
  heads.push(here[0]);
  for(let i=1;i<here.length;i++){let best=here[0];for(let j=0;j<i;j++)if(d(here[i],here[j])<d(here[i],best))best=here[j];add(here[i].index,best.index);}
 }
 for(let i=0;i<heads.length;i++){add(heads[i].index,0);if(heads.length>2)add(heads[i].index,heads[(i+1)%heads.length].index);}
 return out;
}
const neighbours=(galaxy,index)=>galaxy.lanes.filter(l=>l[0]===index||l[1]===index).map(l=>l[0]===index?l[1]:l[0]);

// Where a system's world is: on its own side of its star, a fixed way out, the same in every run. The scene draws it
// there, the ship can't fly into it, and a fight is fought round it.
const starRadius=sys=>2.2+sys.star.size*.35;
function worldAt(sys){
 const angle=random(hash(sys.id))()*TAU,r=sys.world.radius*2,d=starRadius(sys)+16+r;
 return {x:sys.x+Math.cos(angle)*d,y:sys.y,z:sys.z-Math.sin(angle)*d,r};
}

// A world's moons: how big each is, how far out it goes round, how its orbit leans and swings, and where it starts. The
// same on every visit; the scene draws them, and the belt keeps outside them.
function moonsOf(sys){
 const own=random(hash(sys.id)+23),r=sys.world.radius*2,first=sys.world.rings?2.6:1.9,out=[];
 for(let i=0;i<sys.world.moons;i++)
  out.push({size:.7+r*(.1+.07*own()),far:r*(first+.45*i+.15*own()),lean:.7+.28*own(),swing:(own()-.5)*1.2,angle:own()*TAU});
 return out;
}
// A world's belt of rock, for the look alone, in the room between the world, its rings and its moons on one side and
// its star on the other. Every part of every rock stays between inner and outer from the world's middle, however the
// belt is tilted and wherever it has turned to, so none ever meets them. Less room makes a narrower belt of smaller
// rocks, and with less than `least` there's none (null): many worlds with rings and moons have no room for one.
// Each rock has its place, its turn and its size along each axis, the same on every visit; `reach` is how far the
// biggest rock's furthest point is from its middle, its shape's own bumps (`bump`, look.js's rockGeometry) included.
const BELT={ring:2.3,bare:1.5,gap:.8,starGap:1.5,least:3,small:.45,spread:2.1,stretch:1.2,bump:1.2,share:.3,scatter:.55,tilt:{x:.26,z:-.18}};
function beltOf(sys,count){
 const r=sys.world.radius*2,at=worldAt(sys),toStar=Math.hypot(at.x-sys.x,at.y-sys.y,at.z-sys.z);
 const inner=Math.max(r*(sys.world.rings?BELT.ring:BELT.bare),...moonsOf(sys).map(m=>m.far+m.size))+BELT.gap;
 const outer=toStar-starRadius(sys)-BELT.starGap,room=outer-inner;if(room<BELT.least)return null;
 const full=(BELT.small+BELT.spread)*BELT.stretch*BELT.bump,reach=Math.min(full,room*BELT.share),scale=reach/full;
 const own=random(hash(sys.id)^0x61c88647),rocks=[];
 for(let i=0;i<count;i++){
  // Its middle is this far out, whatever its height, so the scatter up and down takes nothing from the room.
  const angle=own()*TAU,out=inner+reach+own()*(room-2*reach),y=(own()-.5)*r*BELT.scatter,flat=Math.sqrt(out*out-y*y);
  const size=(BELT.small+Math.pow(own(),1.8)*BELT.spread)*scale,turn=[own()*6,own()*6,own()*6];
  rocks.push({x:Math.cos(angle)*flat,y,z:Math.sin(angle)*flat,turn,size:[size,size*(.65+own()*.45),size*(.7+own()*.5)]});
 }
 return {inner,outer,reach,tilt:BELT.tilt,rocks};
}

// New weather while a run is going: storms change where the stars are, and nothing moves. Systems whose storm grew
// are listed (for bonus missions); stars new to the reading wait for the next run. A star the new reading doesn't
// have keeps its place but not its old storm: with no fresh reading it is uncharted.
function shift(galaxy,snapshot){
 const byId=new Map(((snapshot&&snapshot.coins)||[]).filter(c=>c&&c.id).map(c=>[String(c.id),c]));
 const rose=[];
 const systems=galaxy.systems.map(sys=>{
  const coin=byId.get(sys.id);
  if(!coin)return {...sys,coin:{...sys.coin,change:null},storm:null,uncharted:true,flavour:null};
  const change=typeof coin.change_24h==="number"&&Number.isFinite(coin.change_24h)?coin.change_24h:null;
  const st=storm(change),before=sys.storm?sys.storm.level:-1,after=st?st.level:-1;
  // Grown: a higher level than the one read before. A reading that was lost and has come back hasn't grown.
  if(before>=0&&after>before&&!sys.port)rose.push(sys.id);
  return {...sys,coin:{...sys.coin,change},storm:st?{level:st.level,name:st.name}:null,uncharted:change===null,
   flavour:sys.port?null:flavour(change)};
 });
 return {galaxy:{...galaxy,systems,at:(snapshot&&snapshot.fetched_at)||galaxy.at},rose};
}

// A weather reading is used only if a galaxy can be built from it and it says when it was read. Anything else is null.
function usable(snapshot){
 const s=snapshot,at=s&&typeof s.fetched_at==="string"?new Date(s.fetched_at).getTime():NaN;
 return s&&typeof s==="object"&&s.ok===true&&Array.isArray(s.coins)&&s.coins.some(c=>c&&c.id&&Number(c.market_cap)>0)&&
  Number.isFinite(at)?s:null;
}

// Wildwake's own galaxy: 60 stars with names of their own, in four sectors round the core, each with the year its world
// was founded; three are quiet ports. They're the same on every device and in every run (a run lays them out from its
// own seed). Their space weather is read every WEATHER_MS, the same for everyone at the same time: most stars calm or
// breezy, a few stormy, now and then a tempest, and one in twenty uncharted.
const WEATHER_MS=15*60*1000;
const SECTORS=[{id:"starherd-reach",name:"Starherd Reach"},{id:"ursine-deep",name:"Ursine Deep"},{id:"glass-verge",name:"Glass Verge"},
 {id:"ember-drift",name:"Ember Drift"}];
const STARS_OWN=(()=>{
 const rand=random(2026),open=["Ae","Bri","Ca","Dra","El","Fen","Gal","Hes","Io","Ka","Lu","Mar","Ne","Or","Pel","Qua","Ry","Sel","Tha","Ul","Ves","Wy","Xan","Zor"],
  mid=["","ra","li","no","ve","ta","mi","do","ri","sa"],end=["ra","on","is","eth","ova","ume","ys","ant","ix","ar","el","os"],names=new Set(),out=[];
 while(out.length<60){
  const name=open[Math.floor(rand()*open.length)]+mid[Math.floor(rand()*mid.length)]+end[Math.floor(rand()*end.length)];
  if(names.has(name))continue;names.add(name);const i=out.length;
  const years=Math.floor(1+rand()*rand()*40),founded=(2026-years)+"-"+String(1+Math.floor(rand()*12)).padStart(2,"0")+"-"+String(1+Math.floor(rand()*28)).padStart(2,"0");
  out.push({id:name.toLowerCase(),name,symbol:"",rank:i+1,market_cap:1e12/Math.pow(i+1,1.6),home:i===0?null:SECTORS[i%SECTORS.length].id,
   labels:i===7||i===23||i===41?["Port"]:[],founded});
 }
 return Object.freeze(out.map(Object.freeze));
})();
// A star's weather holds for a spell of SPELL quarter-hours (two hours), each star's spells turning at its own moment, so
// at any change only a few stars' storms grow or fade. Within a spell the wind gusts a little each quarter-hour, but
// never across a storm level's edge, so a storm grows only when the weather really turns. A reading is lost (the star
// uncharted) for one quarter-hour at a time, never a whole spell.
const SPELL=8,MOST_WINDOW=Math.floor(8.64e15/WEATHER_MS);
function own(time){
 // A time that isn't a number, or is past the end of dates, reads the first window.
 let window=Math.floor((Number.isFinite(time)?time:0)/WEATHER_MS);if(!(Math.abs(window)<=MOST_WINDOW))window=0;
 const coins=STARS_OWN.map(star=>{
  const spell=Math.floor((window+hash(star.id)%SPELL)/SPELL),r=random(hash(star.id+":"+spell)),now=random(hash(star.id+":gust:"+window)),gust=now(),lost=now()<.05;let wind;
  if(star.labels.includes("Port"))wind=(gust-.5)*.04;
  else if(lost)wind=null;
  else{
   const steady=-Math.log(1-r()*.999)*4.2,band=STORMS.findIndex(s=>steady<s.below),from=band?STORMS[band-1].below:0,to=STORMS[band].below-.1;
   const strength=Math.min(to,Math.max(from,Math.round(steady*(.9+.2*gust)*10)/10));wind=(r()<.5?-1:1)*strength;
  }
  return {...star,labels:[...star.labels],change_24h:wind};
 });
 return {ok:true,own:true,fetched_at:new Date(window*WEATHER_MS).toISOString(),coins,constellations:SECTORS.map(s=>({...s,supported:true}))};
}

const api={own,WEATHER_MS,SECTORS,STARS:STARS_OWN,SPACING,build,shift,usable,neighbours,worldAt,moonsOf,beltOf,BELT,starRadius,storm,flavour,ageOf,random,hash,code,fromCode,STORMS,GALAXY};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysWorld=api;
})(typeof window!=="undefined"?window:globalThis);
