// Wildwake's galaxy (static/keys/world.js), without a browser: the same weather and seed give the same galaxy, storms
// come from the wind's strength and never its direction, weather that can't be read is uncharted, every system can be
// reached along the lanes, a change in the weather changes storms without moving anything, older worlds wear their
// age, and the game's own sixty stars and their weather are the same for everyone.
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const World=require('./static/keys/world.js'),{madeUp}=require('./made_up_galaxy.cjs');

const coin=(id,rank,change,home,extra={})=>({id,name:id[0].toUpperCase()+id.slice(1),symbol:id.slice(0,3),rank,price:1,
 market_cap:2e12/Math.pow(rank,1.8),change_24h:change,labels:[],home,...extra});
// A small made-up galaxy's weather, in the shape World.own gives.
function snapshot(changes={}){
 const coins=[coin('corvane',1,1.2,null),coin('elthera',2,-2.5,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),
  coin('sunmere',4,-6.4,'starherd-reach'),coin('quayside',5,0,'glass-verge',{labels:['Port']}),coin('dapple',6,12,null),
  coin('tamsin',7,-22,'starherd-reach'),coin('brindle',8,null,'starherd-reach'),coin('aerowen',9,3,'ember-drift'),coin('dellin',10,-1,'ember-drift'),
  coin('pelham',11,30,'glass-verge'),coin('orrin',12,4.4,'far-shoal')].map(c=>({...c,...(changes[c.id]||{})}));
 return {ok:true,coins,fetched_at:'2026-10-24T12:00:00Z',constellations:[
  {id:'glass-verge',name:'Glass Verge',supported:true},{id:'far-shoal',name:'Far Shoal',supported:false},
  {id:'starherd-reach',name:'Starherd Reach',supported:true},{id:'ember-drift',name:'Ember Drift',supported:true}]};
}
const flip=s=>({...s,coins:s.coins.map(c=>({...c,change_24h:typeof c.change_24h==='number'?-c.change_24h:c.change_24h}))});

test('the same snapshot and seed give the same galaxy; another seed lays it out differently with the same storms',()=>{
 const a=World.build(snapshot(),42),b=World.build(snapshot(),42),c=World.build(snapshot(),43);
 assert.equal(JSON.stringify(a),JSON.stringify(b));
 assert.notEqual(JSON.stringify(a.systems.map(s=>[s.x,s.z])),JSON.stringify(c.systems.map(s=>[s.x,s.z])));
 assert.deepEqual(a.systems.map(s=>s.storm),c.systems.map(s=>s.storm));
 assert.equal(a.code,World.code(42));assert.equal(World.fromCode(a.code),42);assert.equal(World.fromCode('not a code!'),null);
 assert.equal(a.at,'2026-10-24T12:00:00Z');assert.equal('practice' in a,false);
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
 const g=World.build(snapshot(),7),brindle=g.systems.find(s=>s.id==='brindle');
 assert.equal(brindle.uncharted,true);assert.equal(brindle.storm,null);assert.equal(brindle.flavour,null);assert.equal(brindle.coin.change,null);
});

test('size, not direction: flipping every move leaves storms, places, sizes and lanes alone and swaps only the flavour',()=>{
 const up=World.build(snapshot(),9),down=World.build(flip(snapshot()),9);
 const shape=g=>g.systems.map(s=>({id:s.id,storm:s.storm,x:s.x,y:s.y,z:s.z,star:s.star,world:s.world,uncharted:s.uncharted,port:s.port}));
 assert.deepEqual(shape(up),shape(down));assert.deepEqual(up.lanes,down.lanes);
 const swap={siege:'stampede',stampede:'siege',null:null};
 for(let i=0;i<up.systems.length;i++)assert.equal(down.systems[i].flavour,swap[up.systems[i].flavour]);
});

test('sectors: the galaxy\'s own first, then the rest, then deep space; the greatest star is the core',()=>{
 const g=World.build(snapshot(),3);
 assert.deepEqual(g.sectors.map(s=>s.name),['Glass Verge','Starherd Reach','Ember Drift','Far Shoal','Deep space']);
 const core=g.systems[0];assert.equal(core.id,'corvane');assert.equal(core.core,true);assert.deepEqual([core.x,core.y,core.z],[0,0,0]);
 assert.equal(g.sectors[g.systems.find(s=>s.id==='dapple').sector].name,'Deep space');
 // Bigger coins have bigger stars and sit nearer the core.
 const sun=g.systems.find(s=>s.id==='sunmere'),pelham=g.systems.find(s=>s.id==='pelham');
 assert.ok(sun.star.size>pelham.star.size);assert.ok(Math.hypot(sun.x,sun.z)<Math.hypot(pelham.x,pelham.z));
});

test('quiet ports have no storm story',()=>{
 const g=World.build(snapshot(),3);
 for(const id of ['harbren','quayside']){const s=g.systems.find(x=>x.id===id);assert.equal(s.port,true);assert.equal(s.flavour,null);}
 assert.equal(g.systems.find(s=>s.id==='elthera').port,false);
});

test('every system can be reached along the lanes from the core',()=>{
 for(const seed of [1,2,3,99,12345]){
  const g=World.build(snapshot(),seed),seen=new Set([0]),todo=[0];
  while(todo.length){const i=todo.pop();for(const n of World.neighbours(g,i))if(!seen.has(n)){seen.add(n);todo.push(n);}}
  assert.equal(seen.size,g.systems.length,'seed '+seed);
  for(const [a,b] of g.lanes){assert.ok(a<b);assert.ok(g.systems[a]&&g.systems[b]);}
 }
});

test('a change in the weather changes storms where the coins are, moves nothing, and lists the storms that grew',()=>{
 const g=World.build(snapshot(),5);
 const next=snapshot({elthera:{change_24h:-11},sunmere:{change_24h:1},brindle:{change_24h:6},pelham:{change_24h:null},harbren:{change_24h:9}});
 next.coins.push(coin('newcoin',13,50,'ember-drift'));next.fetched_at='2026-10-24T12:05:00Z';
 // Dapple drops out of the new reading.
 next.coins=next.coins.filter(c=>c.id!=='dapple');
 const {galaxy,rose}=World.shift(g,next);
 // Elthera's storm grew. Brindle's reading was lost and has come back: that isn't a storm growing.
 assert.deepEqual(rose.sort(),['elthera']);
 assert.equal(galaxy.systems.find(s=>s.id==='elthera').storm.name,'Severe');
 assert.equal(galaxy.systems.find(s=>s.id==='pelham').uncharted,true);
 // A coin the new snapshot doesn't have keeps its place but loses its old storm: missing evidence is uncharted.
 const gone=galaxy.systems.find(s=>s.id==='dapple'),was=g.systems.find(s=>s.id==='dapple');
 assert.equal(was.storm.name,'Severe');
 assert.deepEqual({storm:gone.storm,uncharted:gone.uncharted,flavour:gone.flavour,change:gone.coin.change},{storm:null,uncharted:true,flavour:null,change:null});
 assert.deepEqual([gone.x,gone.y,gone.z],[was.x,was.y,was.z]);
 assert.deepEqual(galaxy.systems.map(s=>[s.id,s.x,s.y,s.z]),g.systems.map(s=>[s.id,s.x,s.y,s.z]));
 assert.equal(galaxy.systems.length,g.systems.length,'a new coin waits for the next run');
 assert.equal(galaxy.at,'2026-10-24T12:05:00Z');assert.deepEqual(galaxy.lanes,g.lanes);
 // Ages, rings and moons stay as the run began.
 assert.deepEqual(galaxy.systems.map(s=>[s.age,s.world]),g.systems.map(s=>[s.age,s.world]));
});

test('the game builds no practice galaxy; stars with no date read have no age, so no rings or moons',()=>{
 assert.equal(World.practice,undefined);
 const a=madeUp(8),b=madeUp(8);
 assert.equal(a.at,null);assert.equal(JSON.stringify(a),JSON.stringify(b));assert.ok(a.systems.length>20);
 assert.ok(a.systems.every(s=>s.age===null&&!s.world.rings&&s.world.moons===0));
});

test('older worlds wear their age: a moon for every five years, up to three, and rings like Saturn\'s from ten',()=>{
 const founded={corvane:'2009-02-11',harbren:'2014-05-19',elthera:'2015-08-02',quayside:'2018-06-30',sunmere:'2020-01-09'};
 const g=World.build(snapshot(Object.fromEntries(Object.entries(founded).map(([id,day])=>[id,{founded:day}]))),4);
 const marks=id=>{const s=g.systems.find(x=>x.id===id);return {years:s.age&&s.age.years,rings:s.world.rings,moons:s.world.moons};};
 // On 24 October 2026.
 assert.deepEqual(marks('corvane'),{years:17,rings:true,moons:3});
 assert.deepEqual(marks('harbren'),{years:12,rings:true,moons:2});
 assert.deepEqual(marks('elthera'),{years:11,rings:true,moons:2});
 assert.deepEqual(marks('quayside'),{years:8,rings:false,moons:1});
 assert.deepEqual(marks('sunmere'),{years:6,rings:false,moons:1});
 assert.equal(g.systems.find(s=>s.id==='corvane').age.launched,'2009-02-11');
 // A world whose founding isn't known has neither.
 for(const id of ['tamsin','brindle','aerowen','dellin','pelham','orrin'])assert.deepEqual(marks(id),{years:null,rings:false,moons:0},id);
});

test('a world is a year older on each anniversary of its founding, counted on the day its weather was read, and with no date it has no age',()=>{
 const zephra=at=>World.build({...snapshot(),coins:[coin('zephra',1,2,null,{founded:'2016-10-28'})],fetched_at:at},1).systems[0];
 const before=zephra('2026-10-27T23:59:59Z'),on=zephra('2026-10-28T00:00:00Z');
 assert.deepEqual([before.age.years,before.world.rings,before.world.moons],[9,false,1]);
 assert.deepEqual([on.age.years,on.world.rings,on.world.moons],[10,true,2]);
 for(const at of [null,undefined,'','not a date','2016-10-27T00:00:00Z']){const s=zephra(at);assert.deepEqual([s.age,s.world.rings,s.world.moons],[null,false,0],String(at));}
 // A founding that isn't a day written as year-month-day is no founding.
 for(const founded of [undefined,null,2016,'2016','28 October 2016','yesterday',{}]){
  const s=World.build({...snapshot(),coins:[coin('zephra',1,2,null,{founded})]},1).systems[0];assert.equal(s.age,null,String(founded));}
});

test('the game\'s own stars: 60 of them, each with a name and a real founding day, in four sectors round a core, three of them quiet ports',()=>{
 assert.equal(World.STARS.length,60);assert.equal(new Set(World.STARS.map(s=>s.id)).size,60);
 for(const star of World.STARS){
  assert.match(star.id,/^[a-z]+$/,star.id);assert.equal(star.name.toLowerCase(),star.id);
  assert.equal(new Date(star.founded+'T00:00:00Z').toISOString().slice(0,10),star.founded,star.id);
  assert.ok(star.founded<'2026-01-01',star.id);
 }
 assert.deepEqual(World.STARS.map(s=>s.rank),Array.from({length:60},(_,i)=>i+1));
 assert.equal(World.STARS[0].home,null);
 assert.deepEqual([...new Set(World.STARS.slice(1).map(s=>s.home))].sort(),World.SECTORS.map(s=>s.id).sort());
 assert.equal(World.STARS.filter(s=>s.labels.includes('Port')).length,3);
});

test('the galaxy\'s weather is the same for everyone at the same time, changes every quarter of an hour, and moves nothing',()=>{
 const T=Date.parse('2026-12-03T10:07:00Z'),a=World.own(T),b=World.own(T+60e3),later=World.own(T+World.WEATHER_MS);
 assert.deepEqual(a,b);assert.equal(a.fetched_at,'2026-12-03T10:00:00.000Z');assert.equal(later.fetched_at,'2026-12-03T10:15:00.000Z');
 assert.equal(World.usable(a),a);
 assert.notDeepEqual(a.coins.map(c=>c.change_24h),later.coins.map(c=>c.change_24h));
 const g=World.build(a,11),next=World.shift(g,later).galaxy;
 assert.deepEqual(next.systems.map(s=>[s.id,s.x,s.y,s.z,s.world,s.age]),g.systems.map(s=>[s.id,s.x,s.y,s.z,s.world,s.age]));
 assert.equal(g.systems.length,60);assert.deepEqual(g.sectors.map(s=>s.name),['Starherd Reach','Ursine Deep','Glass Verge','Ember Drift','Deep space']);
 assert.equal(g.systems[0].core,true);
 // A quiet port is always calm and has no storm story; a wind that can't be read is uncharted, never calm.
 for(let i=0;i<200;i++){
  const w=World.build(World.own(T+i*World.WEATHER_MS),1);
  for(const s of w.systems){
   if(s.port){assert.equal(s.storm.level,0);assert.equal(s.flavour,null);}
   if(s.coin.change===null)assert.equal(s.uncharted,true);
  }
 }
 // Over a day and a night most stars are calm or breezy, some are stormy or worse, and a few are uncharted.
 const seen={calm:0,rough:0,lost:0,all:0};
 for(let i=0;i<96;i++)for(const s of World.build(World.own(T+i*World.WEATHER_MS),1).systems){
  seen.all++;if(s.uncharted)seen.lost++;else if(s.storm.level>=2)seen.rough++;else seen.calm++;}
 assert.ok(seen.calm>seen.all*.5,'calm '+seen.calm);assert.ok(seen.rough>seen.all*.1,'rough '+seen.rough);assert.ok(seen.lost>0&&seen.lost<seen.all*.1,'lost '+seen.lost);
 // A time that isn't a number, or is past the end of dates, reads the first window, and never throws.
 for(const bad of [NaN,Infinity,-Infinity,undefined,'soon',8.7e15,-8.7e15,1e300])assert.equal(World.own(bad).fetched_at,'1970-01-01T00:00:00.000Z',String(bad));
 assert.equal(World.own(-1).fetched_at,'1969-12-31T23:45:00.000Z');
});

test('the weather holds for a spell: at each quarter-hour only a few stars\' storms grow, and only when a spell turns, so a bonus defence stays rare; a lost reading is back within the quarter-hour',()=>{
 const T=Date.parse('2026-12-03T10:00:00Z'),level=s=>s.uncharted?null:s.storm.level,spellOf=(id,w)=>Math.floor((w+World.hash(id)%8)/8);
 let grown=0,most=0,changes=400,within=0,lostFor=new Map(),longest=0,lost=0,readings=0;
 let g=World.build(World.own(T),3);const w0=Math.floor(T/World.WEATHER_MS);
 for(let i=1;i<=changes;i++){
  const {galaxy}=World.shift(g,World.own(T+i*World.WEATHER_MS));let here=0;
  galaxy.systems.forEach((s,k)=>{
   const before=level(g.systems[k]),after=level(s);readings++;
   if(after===null){lost++;lostFor.set(s.id,(lostFor.get(s.id)||0)+1);longest=Math.max(longest,lostFor.get(s.id));}else lostFor.delete(s.id);
   // A storm grown: a higher level than the last one read. Within a spell the level never changes at all.
   if(before!==null&&after!==null&&after>before)here++;
   if(before!==null&&after!==null&&after!==before&&spellOf(s.id,w0+i)===spellOf(s.id,w0+i-1))within++;
  });
  grown+=here;most=Math.max(most,here);g=galaxy;
 }
 assert.equal(within,0,'a level changed inside a spell');
 assert.ok(grown/changes<=4,'storms grown at a change, on average: '+grown/changes);assert.ok(most<=14,'at most: '+most);
 assert.ok(grown/changes>=1,'the weather moves: '+grown/changes);
 // About one reading in twenty is lost, and it's rare for a star to stay lost past a quarter-hour or two.
 assert.ok(lost/readings>.03&&lost/readings<.07,'lost: '+lost/readings);assert.ok(longest<=3,'longest lost: '+longest);
 // Each star's spell turns at its own moment, so they don't all change together.
 const turns=new Set(World.STARS.map(s=>World.hash(s.id)%8));assert.ok(turns.size>=6);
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
 for(const file of ['static/keys/world.js','static/keys/rules.js','static/keys/sway.js','static/keys/missions.js','static/keys/ground.js','static/keys/places.js','static/keys/deck.js','static/keys/hangar_bay.js','static/keys/carrier.js','static/keys/carrier_page.js','static/keys/fight.js','static/keys/look.js','static/keys/scene.js','static/keys/reentry.js','static/keys/cockpit.js','static/keys/surface.js','static/keys/map.js','static/keys/sound.js']){
  const source=fs.readFileSync(file,'utf8');
  for(const call of ['fetch(','XMLHttpRequest','sendBeacon','WebSocket','EventSource','localStorage','/api/'])assert.ok(!source.includes(call),file+': '+call);
 }
});

test('the page keeps only the view (in the ship, on foot and at the rover\'s wheel), whether the details are open, the sound switch, the controls, and the best score, under its own name',()=>{
 const source=fs.readFileSync('static/keys/page.js','utf8'),uses=source.match(/localStorage\.\w+\([^)]*\)/g);
 // (and it clears away one thing an older game kept, which nothing reads now)
 // And one thing of the game's: which worlds' valleys the Starherd hold or the Hush have taken (docs/BATTLES.md, "A world
 // won or lost"), by each world's id.
 assert.deepEqual(uses,['localStorage.getItem("seb-keys-"+key)','localStorage.setItem("seb-keys-"+key,value)','localStorage.removeItem("seb-keys-snapshot")']);
 assert.deepEqual([...source.matchAll(/\bkeep\("(\w+)"/g)].map(m=>m[1]).sort(),['best','details','driveview','footview','invert','sound','sticks','view','worlds']);
 assert.deepEqual([...source.matchAll(/\bkept\("(\w+)"/g)].map(m=>m[1]).sort(),['best','details','driveview','footview','invert','sound','sticks','view','worlds']);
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
 const galaxies=[...Array.from({length:40},(_,i)=>madeUp(i+1)),...[100,200].flatMap(n=>[1,2,3].map(seed=>World.build(big(n),seed)))];
 for(const g of galaxies){const {stars,worlds}=roomy(g);
  assert.ok(stars>=World.SPACING-.05,g.code+': two stars '+stars.toFixed(1)+' apart');
  assert.ok(worlds>=60,g.code+': a world '+worlds.toFixed(1)+' from the next system');
 }
 // Packed as before, made-up galaxy 181 has a world inside another system's star: the case this guards against.
 assert.ok(roomy(madeUp(181,{packed:true})).worlds<0);assert.ok(roomy(madeUp(181)).worlds>=60);
 assert.deepEqual(madeUp(7),madeUp(7));assert.deepEqual(World.build(big(100),5),World.build(big(100),5));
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

// A world's belt of rock (World.beltOf) used to reach out to 5.3 times the world's radius, through the star in most
// systems. Here each belt is turned right round, tilted as the scene tilts it, and every rock is measured at its largest.
const {tilt}=World.BELT,TURNS=72;
function* turned(rocks){
 const cx=Math.cos(tilt.x),sx=Math.sin(tilt.x),cz=Math.cos(tilt.z),sz=Math.sin(tilt.z);
 for(let n=0;n<TURNS;n++){
  const a=n/TURNS*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
  for(const k of rocks){
   // The belt's own turn about y, then the tilt: about z, then about x.
   const x=k.x*c+k.z*s,z=k.z*c-k.x*s,x1=x*cz-k.y*sz,y1=x*sz+k.y*cz;
   yield {x:x1,y:y1*cx-z*sx,z:y1*sx+z*cx,r:Math.max(...k.size)*World.BELT.bump};
  }
 }
}
// What a system's rocks touch at any point of the turn: its star, its world, its rings (anywhere within their outer edge,
// so whichever way they lean) or its moons (anywhere out to the furthest one's far side).
function touches(sys,rocks){
 const at=World.worldAt(sys),r=at.r,star={x:sys.x-at.x,y:sys.y-at.y,z:sys.z-at.z},out=new Set();
 const moons=Math.max(0,...World.moonsOf(sys).map(m=>m.far+m.size));
 for(const k of turned(rocks)){
  const d=Math.hypot(k.x,k.y,k.z)-k.r;
  if(Math.hypot(k.x-star.x,k.y-star.y,k.z-star.z)-k.r<=World.starRadius(sys))out.add('star');
  if(d<=r*1.11)out.add('world');if(sys.world.rings&&d<=r*2.3)out.add('rings');if(d<=moons)out.add('moons');
 }
 return [...out];
}
const galaxies=()=>[...[1,5,42,2026,987654].map(seed=>World.build(World.own(Date.UTC(2026,11,30)),seed)),...[3,77,4096].map(seed=>madeUp(seed)),World.build(snapshot(),42)];
test('no rock of a world\'s belt touches its star, world, rings or moons at any point of its turn, in any system',()=>{
 for(const g of galaxies()){
  let belts=0;
  for(const sys of g.systems){
   const belt=World.beltOf(sys,38);if(!belt)continue;belts++;
   assert.equal(belt.rocks.length,38);assert.deepEqual(touches(sys,belt.rocks),[],sys.id);
   for(const k of belt.rocks){const d=Math.hypot(k.x,k.y,k.z),r=Math.max(...k.size)*World.BELT.bump;
    assert.ok(d-r>=belt.inner-1e-9&&d+r<=belt.outer+1e-9,sys.id+': inside the belt\'s own edges');}
  }
  assert.ok(belts>g.systems.length/2,'most worlds have room for a belt: '+belts+' of '+g.systems.length);
 }
});
test('a belt is the same on every visit and in every run, fewer rocks being the first of more, and none is squeezed in where there\'s no room',()=>{
 const [a,b]=[1,42].map(seed=>World.build(World.own(Date.UTC(2026,11,30)),seed));
 for(const [i,sys] of a.systems.entries()){
  const belt=World.beltOf(sys,38),again=World.beltOf(b.systems[i],38);
  if(!belt){assert.equal(again,null);assert.ok(sys.world.moons>0,sys.id+': only moons fill the room');continue;}
  assert.deepEqual(belt.rocks,World.beltOf(sys,38).rocks);assert.deepEqual(belt.rocks.slice(0,22),World.beltOf(sys,22).rocks);
  // Another run puts the star somewhere else, so its sums can differ in the last place.
  belt.rocks.forEach((k,j)=>assert.ok(Math.hypot(k.x-again.rocks[j].x,k.y-again.rocks[j].y,k.z-again.rocks[j].z)<1e-6,sys.id));
 }
});
