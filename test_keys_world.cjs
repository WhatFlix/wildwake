// No Man's Keys' galaxy (static/keys/world.js), without a browser: the same snapshot and seed give the same galaxy,
// storms come from the size of a move and never its direction, a move that can't be read is uncharted, every system
// can be reached along the lanes, a market shift changes storms without moving anything, and older coins have older
// worlds, by their exact id.
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const World=require('./static/keys/world.js');

const coin=(id,rank,change,home,extra={})=>({id,name:id[0].toUpperCase()+id.slice(1),symbol:id.slice(0,3),rank,price:1,
 market_cap:2e12/Math.pow(rank,1.8),change_24h:change,labels:[],home,...extra});
// A labelled, made-up snapshot in the shape /api/market-orbit answers.
function snapshot(changes={}){
 const coins=[coin('bitcoin',1,1.2,null),coin('ethereum',2,-2.5,'ethereum'),coin('tether',3,.01,'ethereum',{labels:['Stablecoin']}),
  coin('solana',4,-6.4,'solana'),coin('usd-coin',5,0,'ethereum',{labels:['Stablecoin']}),coin('dogecoin',6,12,null),
  coin('jupiter',7,-22,'solana'),coin('bonk',8,null,'solana'),coin('aerodrome',9,3,'base'),coin('degen',10,-1,'base'),
  coin('pepe',11,30,'ethereum'),coin('arbitrum',12,4.4,'arbitrum-one')].map(c=>({...c,...(changes[c.id]||{})}));
 return {ok:true,coins,fetched_at:'2026-10-24T12:00:00Z',constellations:[
  {id:'ethereum',name:'Ethereum',supported:true},{id:'arbitrum-one',name:'Arbitrum One',supported:false},
  {id:'solana',name:'Solana',supported:true},{id:'base',name:'Base',supported:true}]};
}
const flip=s=>({...s,coins:s.coins.map(c=>({...c,change_24h:typeof c.change_24h==='number'?-c.change_24h:c.change_24h}))});

test('the same snapshot and seed give the same galaxy; another seed lays it out differently with the same storms',()=>{
 const a=World.build(snapshot(),42),b=World.build(snapshot(),42),c=World.build(snapshot(),43);
 assert.equal(JSON.stringify(a),JSON.stringify(b));
 assert.notEqual(JSON.stringify(a.systems.map(s=>[s.x,s.z])),JSON.stringify(c.systems.map(s=>[s.x,s.z])));
 assert.deepEqual(a.systems.map(s=>s.storm),c.systems.map(s=>s.storm));
 assert.equal(a.code,World.code(42));assert.equal(World.fromCode(a.code),42);assert.equal(World.fromCode('not a code!'),null);
 assert.equal(a.at,'2026-10-24T12:00:00Z');assert.equal(a.practice,false);
});

test('storms come from the size of a 24-hour move, at the documented bands, whichever way it went',()=>{
 const level=c=>World.storm(c)&&World.storm(c).name;
 assert.deepEqual([0,1.99,2,4.99,5,9.99,10,19.99,20,85].map(level),
  ['Calm','Calm','Breezy','Breezy','Stormy','Stormy','Severe','Severe','Tempest','Tempest']);
 for(const c of [1.5,3,7,15,40])assert.equal(level(-c),level(c));
 assert.equal(World.flavour(-7),'siege');assert.equal(World.flavour(7),'stampede');assert.equal(World.flavour(1),null);
});

test('a move that can\'t be read is uncharted, never calm',()=>{
 for(const bad of [null,undefined,NaN,Infinity,'3'])assert.equal(World.storm(bad),null);
 const g=World.build(snapshot(),7),bonk=g.systems.find(s=>s.id==='bonk');
 assert.equal(bonk.uncharted,true);assert.equal(bonk.storm,null);assert.equal(bonk.flavour,null);assert.equal(bonk.coin.change,null);
});

test('size, not direction: flipping every move leaves storms, places, sizes and lanes alone and swaps only the flavour',()=>{
 const up=World.build(snapshot(),9),down=World.build(flip(snapshot()),9);
 const shape=g=>g.systems.map(s=>({id:s.id,storm:s.storm,x:s.x,y:s.y,z:s.z,star:s.star,world:s.world,uncharted:s.uncharted,port:s.port}));
 assert.deepEqual(shape(up),shape(down));assert.deepEqual(up.lanes,down.lanes);
 const swap={siege:'stampede',stampede:'siege',null:null};
 for(let i=0;i<up.systems.length;i++)assert.equal(down.systems[i].flavour,swap[up.systems[i].flavour]);
});

test('sectors: SEB\'s own networks first, then the rest, then deep space; the largest coin is the core',()=>{
 const g=World.build(snapshot(),3);
 assert.deepEqual(g.sectors.map(s=>s.name),['Ethereum','Solana','Base','Arbitrum One','Deep space']);
 const core=g.systems[0];assert.equal(core.id,'bitcoin');assert.equal(core.core,true);assert.deepEqual([core.x,core.y,core.z],[0,0,0]);
 assert.equal(g.sectors[g.systems.find(s=>s.id==='dogecoin').sector].name,'Deep space');
 // Bigger coins have bigger stars and sit nearer the core.
 const sol=g.systems.find(s=>s.id==='solana'),pepe=g.systems.find(s=>s.id==='pepe');
 assert.ok(sol.star.size>pepe.star.size);assert.ok(Math.hypot(sol.x,sol.z)<Math.hypot(pepe.x,pepe.z));
});

test('dollar stablecoins are quiet ports, with no storm story',()=>{
 const g=World.build(snapshot(),3);
 for(const id of ['tether','usd-coin']){const s=g.systems.find(x=>x.id===id);assert.equal(s.port,true);assert.equal(s.flavour,null);}
 assert.equal(g.systems.find(s=>s.id==='ethereum').port,false);
});

test('every system can be reached along the lanes from the core',()=>{
 for(const seed of [1,2,3,99,12345]){
  const g=World.build(snapshot(),seed),seen=new Set([0]),todo=[0];
  while(todo.length){const i=todo.pop();for(const n of World.neighbours(g,i))if(!seen.has(n)){seen.add(n);todo.push(n);}}
  assert.equal(seen.size,g.systems.length,'seed '+seed);
  for(const [a,b] of g.lanes){assert.ok(a<b);assert.ok(g.systems[a]&&g.systems[b]);}
 }
});

test('a market shift changes storms where the coins are, moves nothing, and lists the storms that grew',()=>{
 const g=World.build(snapshot(),5);
 const next=snapshot({ethereum:{change_24h:-11},solana:{change_24h:1},bonk:{change_24h:6},pepe:{change_24h:null},tether:{change_24h:9}});
 next.coins.push(coin('newcoin',13,50,'base'));next.fetched_at='2026-10-24T12:05:00Z';
 // Dogecoin drops out of the new snapshot (it keeps only up to 300 coins with a price and a market value).
 next.coins=next.coins.filter(c=>c.id!=='dogecoin');
 const {galaxy,rose}=World.shift(g,next);
 assert.deepEqual(rose.sort(),['bonk','ethereum']);
 assert.equal(galaxy.systems.find(s=>s.id==='ethereum').storm.name,'Severe');
 assert.equal(galaxy.systems.find(s=>s.id==='pepe').uncharted,true);
 // A coin the new snapshot doesn't have keeps its place but loses its old storm: missing evidence is uncharted.
 const doge=galaxy.systems.find(s=>s.id==='dogecoin'),was=g.systems.find(s=>s.id==='dogecoin');
 assert.equal(was.storm.name,'Severe');
 assert.deepEqual({storm:doge.storm,uncharted:doge.uncharted,flavour:doge.flavour,change:doge.coin.change},{storm:null,uncharted:true,flavour:null,change:null});
 assert.deepEqual([doge.x,doge.y,doge.z],[was.x,was.y,was.z]);
 assert.deepEqual(galaxy.systems.map(s=>[s.id,s.x,s.y,s.z]),g.systems.map(s=>[s.id,s.x,s.y,s.z]));
 assert.equal(galaxy.systems.length,g.systems.length,'a new coin waits for the next run');
 assert.equal(galaxy.at,'2026-10-24T12:05:00Z');assert.deepEqual(galaxy.lanes,g.lanes);
 // Ages, rings and moons stay as the run began.
 assert.deepEqual(galaxy.systems.map(s=>[s.age,s.world]),g.systems.map(s=>[s.age,s.world]));
});

test('the practice galaxy is made up, says so, and builds the same way each time',()=>{
 const a=World.practice(8),b=World.practice(8);
 assert.equal(a.practice,true);assert.equal(a.at,null);assert.equal(JSON.stringify(a),JSON.stringify(b));
 assert.ok(a.systems.length>20);assert.ok(a.systems.every(s=>s.id.startsWith('practice-')));
 // Its made-up stars have no age, so no rings or moons.
 assert.ok(a.systems.every(s=>s.age===null&&!s.world.rings&&s.world.moons===0));
});

test('older coins have older worlds: a moon for every five years, up to three, and rings like Saturn\'s from ten',()=>{
 const g=World.build(snapshot(),4),marks=id=>{const s=g.systems.find(x=>x.id===id);return {years:s.age&&s.age.years,rings:s.world.rings,moons:s.world.moons};};
 // On 24 October 2026. Bitcoin launched on 3 January 2009, Tether on 6 October 2014, Ethereum on 30 July 2015, USD Coin
 // on 26 September 2018 and Solana on 16 March 2020.
 assert.deepEqual(marks('bitcoin'),{years:17,rings:true,moons:3});
 assert.deepEqual(marks('tether'),{years:12,rings:true,moons:2});
 assert.deepEqual(marks('ethereum'),{years:11,rings:true,moons:2});
 assert.deepEqual(marks('usd-coin'),{years:8,rings:false,moons:1});
 assert.deepEqual(marks('solana'),{years:6,rings:false,moons:1});
 assert.equal(g.systems.find(s=>s.id==='bitcoin').age.launched,'2009-01-03');
 // A coin whose launch isn't on record has neither, whatever its age.
 for(const id of ['jupiter','bonk','aerodrome','degen','pepe','arbitrum'])assert.deepEqual(marks(id),{years:null,rings:false,moons:0},id);
});

test('a coin is a year older on each anniversary of its launch, counted on the snapshot\'s date, and with no date it has no age',()=>{
 // Zcash launched on 28 October 2016.
 const zcash=at=>World.build({...snapshot(),coins:[coin('zcash',1,2,null)],fetched_at:at},1).systems[0];
 const before=zcash('2026-10-27T23:59:59Z'),on=zcash('2026-10-28T00:00:00Z');
 assert.deepEqual([before.age.years,before.world.rings,before.world.moons],[9,false,1]);
 assert.deepEqual([on.age.years,on.world.rings,on.world.moons],[10,true,2]);
 for(const at of [null,undefined,'','not a date','2016-10-27T00:00:00Z']){const s=zcash(at);assert.deepEqual([s.age,s.world.rings,s.world.moons],[null,false,0],String(at));}
 // Every launch date on record is a real day, under a lower-case CoinGecko id.
 for(const [id,day] of Object.entries(World.LAUNCHED)){
  assert.match(id,/^[a-z0-9]+(?:-[a-z0-9]+)*$/,id);assert.equal(new Date(day+'T00:00:00Z').toISOString().slice(0,10),day,id);
 }
});

test('an age belongs to a coin\'s exact CoinGecko id, never to a coin with a similar name or symbol',()=>{
 const g=World.build({...snapshot(),coins:[coin('bitcoin-cash',1,1,null,{name:'Bitcoin Cash',symbol:'bch'}),coin('wrapped-bitcoin',2,1,'ethereum',{name:'Wrapped Bitcoin'}),
  coin('bitcoin-on-base',3,1,'base',{name:'Bitcoin',symbol:'btc'}),coin('Bitcoin',4,1,null),coin('constructor',5,1,null),coin('__proto__',6,1,null)]},2);
 const years=Object.fromEntries(g.systems.map(s=>[s.id,s.age&&s.age.years]));
 // Bitcoin Cash split off on 1 August 2017; Wrapped Bitcoin launched in January 2019.
 assert.deepEqual(years,{'bitcoin-cash':9,'wrapped-bitcoin':7,'bitcoin-on-base':null,Bitcoin:null,constructor:null,['__proto__']:null});
});

test('a kept snapshot is used only if a galaxy can be built from it and it says when it was read',()=>{
 const good=snapshot();
 assert.equal(World.usable(good),good);assert.equal(World.build(World.usable(good),1).systems.length,good.coins.length);
 const at=good.fetched_at;
 for(const bad of [null,undefined,'snapshot',42,[],{},{...good,ok:false},{...good,ok:'yes'},{...good,coins:[]},{...good,coins:'all'},
  {...good,coins:[{id:'x'}]},{...good,coins:[{id:'x',market_cap:0}]},{...good,coins:[{market_cap:5}]},{...good,coins:[null]},
  {...good,fetched_at:undefined},{...good,fetched_at:null},{...good,fetched_at:0},{...good,fetched_at:'yesterday'},{...good,fetched_at:''}])
  assert.equal(World.usable(bad),null,JSON.stringify(bad===undefined?'undefined':bad).slice(0,80));
 // One coin a galaxy can be built from is enough; the rest are left out, as they would be from a fresh read.
 const one={ok:true,fetched_at:at,coins:[{id:'x',market_cap:5},{id:'y'}],constellations:[]};
 assert.equal(World.usable(one),one);assert.equal(World.build(one,1).systems.length,1);
});

test('the galaxy, the flight, the ship\'s sway, the missions, the ground, the fight, the drawing, the cockpit, the valley, the maps and the sound read and send nothing',()=>{
 for(const file of ['static/keys/world.js','static/keys/rules.js','static/keys/sway.js','static/keys/missions.js','static/keys/ground.js','static/keys/places.js','static/keys/deck.js','static/keys/hangar_bay.js','static/keys/carrier.js','static/keys/carrier_page.js','static/keys/fight.js','static/keys/look.js','static/keys/scene.js','static/keys/cockpit.js','static/keys/surface.js','static/keys/map.js','static/keys/sound.js']){
  const source=fs.readFileSync(file,'utf8');
  for(const call of ['fetch(','XMLHttpRequest','sendBeacon','WebSocket','EventSource','localStorage','/api/'])assert.ok(!source.includes(call),file+': '+call);
 }
});

test('the page keeps only the view (in the ship, on foot and at the rover\'s wheel), whether the details are open, the sound switch, the controls, the best score and the last snapshot read, under its own name',()=>{
 const source=fs.readFileSync('static/keys/page.js','utf8'),uses=source.match(/localStorage\.\w+\([^)]*\)/g);
 assert.deepEqual(uses,['localStorage.getItem("seb-keys-"+key)','localStorage.setItem("seb-keys-"+key,value)']);
 assert.deepEqual([...source.matchAll(/\bkeep\("(\w+)"/g)].map(m=>m[1]).sort(),['best','details','driveview','footview','invert','snapshot','sound','sticks','view']);
 assert.deepEqual([...source.matchAll(/\bkept\("(\w+)"/g)].map(m=>m[1]).sort(),['best','details','driveview','footview','invert','snapshot','sound','sticks','view']);
});

// Room for every system (world.js, spread). Placed at random in a sector, two stars could sit almost on top of each
// other and a world inside the next system's star or world, and their lights flashed as each was drawn in front. So
// every two stars are at least SPACING apart and every world is well clear of every other system's star and world, in
// small and large galaxies alike; and the same seed still makes the same galaxy.
test('every two stars have room, every world is clear of the next system, and a galaxy is still the same for its seed',()=>{
 const roomy=g=>{const s=g.systems;let stars=Infinity,worlds=Infinity;
  for(let i=0;i<s.length;i++)for(let j=i+1;j<s.length;j++){
   const a=s[i],b=s[j],d=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z),wa=World.worldAt(a),wb=World.worldAt(b);
   stars=Math.min(stars,d(a,b));
   worlds=Math.min(worlds,d(wa,b)-wa.r-World.starRadius(b),d(wb,a)-wb.r-World.starRadius(a),d(wa,wb)-wa.r-wb.r);
  }
  return {stars,worlds};};
 const big=n=>({ok:true,fetched_at:'2026-12-01T00:00:00Z',constellations:['a','b','c','d','e'].map(x=>({id:'ch-'+x,name:x,supported:true})),
  coins:Array.from({length:n},(_,i)=>({id:'c'+i,name:'C'+i,symbol:'',rank:i+1,market_cap:1e12/Math.pow(i+1,1.4),change_24h:(i%9)-4,home:i?'ch-'+'abcde'[i%5]:null}))});
 const galaxies=[...Array.from({length:40},(_,i)=>World.practice(i+1)),...[100,200].flatMap(n=>[1,2,3].map(seed=>World.build(big(n),seed)))];
 for(const g of galaxies){const {stars,worlds}=roomy(g);
  assert.ok(stars>=World.SPACING-.05,g.code+': two stars '+stars.toFixed(1)+' apart');
  assert.ok(worlds>=60,g.code+': a world '+worlds.toFixed(1)+' from the next system');
 }
 // Packed as before, practice galaxy 181 has a world inside another system's star: the case this guards against.
 assert.ok(roomy(World.practice(181,{packed:true})).worlds<0);assert.ok(roomy(World.practice(181)).worlds>=60);
 assert.deepEqual(World.practice(7),World.practice(7));assert.deepEqual(World.build(big(100),5),World.build(big(100),5));
 // A lopsided galaxy, nearly all of it in one sector, has room too.
 const lopsided={...big(200),coins:big(200).coins.map((c,i)=>({...c,home:i?(i%20?'ch-a':'ch-b'):null}))};
 for(const seed of [1,2,3]){const {stars,worlds}=roomy(World.build(lopsided,seed));assert.ok(stars>=World.SPACING-.05,'lopsided '+seed+': '+stars.toFixed(2));assert.ok(worlds>=60);}
 // The lanes are laid after the stars are spread, and still reach every system; new weather keeps every star where it is.
 for(const g of galaxies){const seen=new Set([0]),todo=[0];while(todo.length){const i=todo.pop();for(const n of World.neighbours(g,i))if(!seen.has(n)){seen.add(n);todo.push(n);}}
  assert.equal(seen.size,g.systems.length,g.code);}
 const before=World.build(big(100),9),after=World.shift(before,{...big(100),coins:big(100).coins.map(c=>({...c,change_24h:-c.change_24h*3})),fetched_at:'2026-12-01T00:05:00Z'}).galaxy;
 assert.deepEqual(after.systems.map(s=>[s.x,s.y,s.z]),before.systems.map(s=>[s.x,s.y,s.z]));assert.deepEqual(after.lanes,before.lanes);
 // The core stays at the middle, and nothing is pushed far past the rim.
 for(const g of galaxies){assert.deepEqual([g.systems[0].x,g.systems[0].z],[0,0]);
  for(const s of g.systems)assert.ok(Math.hypot(s.x,s.z)<=World.GALAXY.rim*1.35+.01);}
});
