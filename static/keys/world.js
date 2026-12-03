// No Man's Keys (working title; docs/NO_MANS_KEYS.md): the market's galaxy. One market snapshot (the one Market in
// orbit reads) and one seed become sectors, star systems and the jump lanes between them. It's a pure function: the same snapshot
// and seed always give the same galaxy, and nothing here reads or sends anything.
//
// Size, not direction. A system's storm comes from how far its coin moved in 24 hours, whichever way. Direction only
// sets the flavour (a bear siege or a stampede), never the storm, the layout or anything a player earns. A move that
// can't be read is uncharted, never calm. Coins are places here: nothing says a coin is good, bad or worth having.
(function(root){
"use strict";
const TAU=Math.PI*2;
// Storm levels by the size of the 24-hour move, in percent.
const STORMS=[{level:0,name:"Calm",below:2},{level:1,name:"Breezy",below:5},{level:2,name:"Stormy",below:10},
 {level:3,name:"Severe",below:20},{level:4,name:"Tempest",below:Infinity}];
// The galaxy's size, in the game's units: the largest coins near the core, the smallest out at the rim.
const GALAXY={core:0,inner:140,rim:1100,depth:70};
// Star colours run from warm to cool white; worlds take blues, violets and sands. Neither uses the gain or loss colours.
const STARS=["#fff4e0","#ffe9c4","#fff9f0","#e6eeff","#d6e4ff"];
const WORLD_HUES=[200,215,230,250,265,280,35,42];
const DEEP={id:"deep-space",name:"Deep space",supported:false};
// When each long-lived coin launched, by its exact CoinGecko id: the day it first existed as a coin of its own, on its
// own chain or as a token on another, and for a coin split from another, the day of the split. Only dates on record
// are listed. Where only the month is on record, the month's last day stands in, so a world never looks older than its
// coin. A coin not listed has no age here, so its world has neither rings nor moons, whatever its age.
const LAUNCHED=Object.freeze(Object.assign(Object.create(null),{
 bitcoin:"2009-01-03",litecoin:"2011-10-13",ripple:"2012-06-30",dogecoin:"2013-12-06",digibyte:"2014-01-10",dash:"2014-01-18",
 monero:"2014-04-18",stellar:"2014-07-31",tether:"2014-10-06",siacoin:"2015-06-07",ethereum:"2015-07-30",decred:"2016-02-08",
 iota:"2016-07-11","ethereum-classic":"2016-07-20",zcash:"2016-10-28",golem:"2016-11-11",
 qtum:"2017-03-31",gnosis:"2017-04-24","basic-attention-token":"2017-05-31",status:"2017-06-20",binancecoin:"2017-07-31",
 "bitcoin-cash":"2017-08-01",decentraland:"2017-08-18",loopring:"2017-08-31",chainlink:"2017-09-19",cardano:"2017-09-29",
 tron:"2017-09-30","bitcoin-gold":"2017-10-24","render-token":"2017-10-31",
 ravencoin:"2018-01-03",zilliqa:"2018-01-31","true-usd":"2018-03-31",arweave:"2018-06-08",tezos:"2018-06-30",vechain:"2018-06-30",
 "usd-coin":"2018-09-26","bitcoin-sv":"2018-11-15","crypto-com-chain":"2018-11-30",
 "wrapped-bitcoin":"2019-01-31","fetch-ai":"2019-02-25",cosmos:"2019-03-13","terra-luna":"2019-04-24","matic-network":"2019-04-30",
 harmony:"2019-05-31","leo-token":"2019-05-31",algorand:"2019-06-19",helium:"2019-07-29",thorchain:"2019-07-31",
 "hedera-hashgraph":"2019-09-16","pax-gold":"2019-09-30",kava:"2019-10-31",dai:"2019-11-18",
 "tether-gold":"2020-01-31",solana:"2020-03-16",celo:"2020-04-22",near:"2020-04-22",polkadot:"2020-05-26",
 "compound-governance-token":"2020-06-15","yearn-finance":"2020-07-17","curve-dao-token":"2020-08-13","the-sandbox":"2020-08-14",
 sushi:"2020-08-28","shiba-inu":"2020-08-31",uniswap:"2020-09-16","pancakeswap-token":"2020-09-20","avalanche-2":"2020-09-21",
 aave:"2020-10-02",filecoin:"2020-10-15","conflux-token":"2020-10-29","injective-protocol":"2020-10-31","axie-infinity":"2020-11-04",
 ecash:"2020-11-15","oasis-network":"2020-11-18","the-graph":"2020-12-17","staked-ether":"2020-12-18","1inch":"2020-12-25",
 frax:"2020-12-31","lido-dao":"2020-12-31",
 "mina-protocol":"2021-03-23","internet-computer":"2021-05-10",kaspa:"2021-11-07",
}));

// A small seeded random source, as in Bearfall, so a galaxy can be built again exactly.
function random(seed){let s=(seed>>>0)||1;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
// A run code is the seed in base 36: short enough to read out, and the same code builds the same galaxy.
const code=seed=>(seed>>>0).toString(36).toUpperCase().padStart(7,"0");
const fromCode=text=>{const t=String(text||"").trim();if(!/^[0-9A-Za-z]{1,7}$/.test(t))return null;const n=parseInt(t,36);return n>0&&n<=0xffffffff?n>>>0:null;};
// A number from text, so a coin's own look doesn't move when the run's seed changes.
function hash(text){let h=2166136261;for(const ch of String(text)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}

function storm(change){
 if(change===null||change===undefined||typeof change!=="number"||!Number.isFinite(change))return null;
 const size=Math.abs(change);return STORMS.find(s=>size<s.below);
}
function flavour(change){
 const s=storm(change);if(!s||s.level===0)return null;
 return change<0?"siege":"stampede";
}
const isPort=coin=>Array.isArray(coin.labels)&&coin.labels.includes("Stablecoin");
// A coin's age in whole years on the day the snapshot was read, a year more on each anniversary of its launch; null
// when its launch isn't on record, the snapshot has no date, or the date is before the launch.
function ageOf(id,at){
 const from=typeof id==="string"?LAUNCHED[id]:undefined,to=new Date(at||NaN);
 if(!from||!Number.isFinite(to.getTime()))return null;
 const [y,m,d]=from.split("-").map(Number),month=to.getUTCMonth()+1,day=to.getUTCDate();
 const years=to.getUTCFullYear()-y-(month<m||(month===m&&day<d)?1:0);
 return years>=0?{launched:from,years}:null;
}
// A world's look, from its coin's own seed, with its rings and moons from its coin's age: a moon for every five years,
// up to three, and rings like Saturn's from ten. Age only: it says nothing about safety or value, and changes nothing
// in a run.
function worldOf(own,age){
 const years=age?age.years:0;
 return {radius:2+own()*2.5,hue:WORLD_HUES[Math.floor(own()*WORLD_HUES.length)],rings:years>=10,moons:Math.min(3,Math.floor(years/5)),
  clouds:own()<.6,pattern:Math.floor(own()*4),tilt:(own()-.5)*.8};
}

// Sectors: SEB's own networks first, then the other chains by market value, then deep space for coins with a chain of
// their own or none known. The largest coin of all sits at the core.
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
  const sector=sectorOf(coin),s=sectors[sector],own=random(hash(coin.id)),age=ageOf(String(coin.id),snapshot&&snapshot.fetched_at);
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
 return {seed:seed>>>0,code:code(seed),at:(snapshot&&snapshot.fetched_at)||null,practice:!!(snapshot&&snapshot.practice),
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

// A new snapshot while a run is going: storms change where the coins are, and nothing moves. Systems whose storm grew
// are listed (for bonus missions, later); coins new to the snapshot wait for the next run. A coin the new snapshot
// doesn't have keeps its place but not its old storm: with no fresh reading it is uncharted.
function shift(galaxy,snapshot){
 const byId=new Map(((snapshot&&snapshot.coins)||[]).filter(c=>c&&c.id).map(c=>[String(c.id),c]));
 const rose=[];
 const systems=galaxy.systems.map(sys=>{
  const coin=byId.get(sys.id);
  if(!coin)return {...sys,coin:{...sys.coin,change:null},storm:null,uncharted:true,flavour:null};
  const change=typeof coin.change_24h==="number"&&Number.isFinite(coin.change_24h)?coin.change_24h:null;
  const st=storm(change),before=sys.storm?sys.storm.level:-1,after=st?st.level:-1;
  if(after>before&&!sys.port)rose.push(sys.id);
  return {...sys,coin:{...sys.coin,change},storm:st?{level:st.level,name:st.name}:null,uncharted:change===null,
   flavour:sys.port?null:flavour(change)};
 });
 return {galaxy:{...galaxy,systems,at:(snapshot&&snapshot.fetched_at)||galaxy.at},rose};
}

// A snapshot kept from an earlier read is used only if a galaxy can be built from it and it says when it was read, so
// the galaxy can say how old it is (rule 6). Anything else is null.
function usable(snapshot){
 const s=snapshot,at=s&&typeof s.fetched_at==="string"?new Date(s.fetched_at).getTime():NaN;
 return s&&typeof s==="object"&&s.ok===true&&Array.isArray(s.coins)&&s.coins.some(c=>c&&c.id&&Number(c.market_cap)>0)&&
  Number.isFinite(at)?s:null;
}

// A practice galaxy for when the market can't be read: made-up stars with made-up moves, and it says so.
function practice(seed,options){
 const rand=random(seed),first=["Ast","Bri","Cal","Dor","Eld","Fen","Gal","Hel","Ior","Jun","Kel","Lum","Mir","Nor","Ory","Pel"],
  last=["ara","eth","ion","ova","ume","ys","ant","ix"];
 const chains=[{id:"practice-a",name:"Practice sector A",supported:false},{id:"practice-b",name:"Practice sector B",supported:false}];
 const coins=Array.from({length:36},(_,i)=>({id:"practice-"+i,name:first[i%first.length]+last[Math.floor(rand()*last.length)],symbol:"",
  rank:i+1,market_cap:1e12/Math.pow(i+1,1.6),change_24h:(rand()-.5)*(i%7===0?50:12),labels:[],home:i===0?null:chains[i%2].id}));
 return build({coins,constellations:chains,fetched_at:null,practice:true},seed,options);
}

const api={SPACING,build,shift,practice,usable,neighbours,worldAt,starRadius,storm,flavour,ageOf,random,hash,code,fromCode,STORMS,GALAXY,LAUNCHED};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysWorld=api;
})(typeof window!=="undefined"?window:globalThis);
