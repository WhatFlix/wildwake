// The first Whale encounter (docs/WILDWAKE.md, "The story", "The Whale"): one world in each run is visited by a
// Whale, one of URSA's harvesting ships. Its harvesters hold escape pods of people: shoot a harvester open and catch
// its pods before the bear drones take them, and before the Whale moves on, taking everyone left. The Whale is never
// destroyed. Pure: the layout and offer (static/keys/missions.js) and the run (static/keys/fight.js); the story's chapter
// (static/keys/story.js).
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js'),
 Missions=require('./static/keys/missions.js'),Story=require('./static/keys/story.js');
const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
// A labelled, made-up snapshot, as in test_keys_haul.cjs.
const snapshot=()=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),coin('sunmere',4,-25,'starherd-reach'),
  coin('brindle',5,null,'starherd-reach'),coin('dellin',6,.5,'glass-verge'),coin('orrin',7,15,'glass-verge')]});
const flip=s=>({...s,coins:s.coins.map(c=>c.change_24h===null?c:{...c,change_24h:-c.change_24h})});
const galaxyOf=(seed,snap=snapshot())=>World.build(snap,seed);
const along=(p,d,k)=>({x:p.x+d.x*k,y:p.y+d.y*k,z:p.z+d.z*k});
const face=(s,p)=>{const dx=p.x-s.x,dy=p.y-s.y,dz=p.z-s.z,d=Math.hypot(dx,dy,dz)||1;
 s.yaw=Math.atan2(dx,-dz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(dy/d)));};
// A run at the Whale's world, its mission taken.
function atWhale(seed=77){
 const galaxy=galaxyOf(5),id=Missions.whaleWorld(galaxy,seed),run=Fight.createRun({galaxy,seed,at:galaxy.systems.findIndex(s=>s.id===id),whales:true});
 assert.ok(run.state.offers.includes('whale'),'offered at '+id);assert.equal(run.take('whale'),true);return run;
}
function crack(run,seam,events=[]){
 const s=run.state.flight.ship;
 for(let t=0;t<6&&!seam.cracked;t+=.016){Object.assign(s,along(seam,{x:seam.nx,y:seam.ny,z:seam.nz},30),{vx:0,vy:0,vz:0,speed:0});face(s,seam);
  run.step(.016,{fire:true});events.push(...run.state.events);}
 assert.ok(seam.cracked,'harvester '+seam.id+' opened');return events;
}
function catchAll(run,events=[]){
 const f=run.state.fight,s=run.state.flight.ship;
 for(let i=0;i<4000&&run.state.fight===f;i++){
  f.bears.length=0;const p=f.pods.find(q=>!q.got&&!q.lost&&q.carried===null);if(!p)break;
  Object.assign(s,{x:p.x,y:p.y+1,z:p.z,vx:0,vy:0,vz:0,speed:0});run.step(.016,{});events.push(...run.state.events);
 }
 return events;
}

test('one world in each run is the Whale\'s, from the run\'s seed: never the core, a port or an uncharted world, and the same whichever way the coins moved',()=>{
 const seen=new Set();
 for(let seed=1;seed<=40;seed++){
  const g=galaxyOf(5),id=Missions.whaleWorld(g,seed),sys=g.systems.find(s=>s.id===id);
  assert.ok(sys,'seed '+seed);assert.notEqual(sys.index,0);assert.ok(!sys.port&&!sys.uncharted&&sys.storm,id);
  assert.equal(Missions.whaleWorld(galaxyOf(5),seed),id,'the same run, the same world');
  assert.equal(Missions.whaleWorld(galaxyOf(5,flip(snapshot())),seed),id,'never from which way a coin moved');
  seen.add(id);
 }
 assert.ok(seen.size>=2,'different runs, different worlds');
 assert.equal(Missions.whaleWorld({systems:[]},1),null);
});

test('only the Whale\'s world offers it, once; the Whale is vast, its harvesters hold people\'s pods',()=>{
 const g=galaxyOf(5),id=Missions.whaleWorld(g,77),sys=g.systems.find(s=>s.id===id);
 assert.ok(Missions.offers(sys,{whale:id}).includes('whale'));
 assert.ok(!Missions.offers(sys).includes('whale'));assert.ok(!Missions.offers(sys,{whale:id,done:{['whale:'+id]:true}}).includes('whale'));
 for(const other of g.systems.filter(s=>s.id!==id))assert.ok(!Missions.offers(other,{whale:id}).includes('whale'),other.id);
 const w=Missions.whale(sys,77,g.systems),M=Missions.MISSIONS.whale;
 assert.ok(w.length>3*Missions.WRECK.spacing*(Missions.WRECK.hull-1),'far bigger than a wreck');assert.equal(w.scale,Missions.WHALE.scale);
 assert.equal(w.seams.length,M.harvesters);assert.ok(w.seams.every(s=>s.pods.length===M.pods&&s.pods.every(p=>p.kind==='people')));
 assert.ok(g.systems.every(o=>Math.hypot(w.x-o.x,w.y-o.y,w.z-o.z)>World.starRadius(o)+Missions.WHALE.clear));
 assert.deepEqual(Missions.brief('whale',2),{harvesters:M.harvesters,people:M.harvesters*M.pods,seconds:M.seconds});
});

test('a harvester shot open spills its pods; people caught are brought out, not put in the hold; all of them out, the evacuation is done early',()=>{
 const run=atWhale(),r=run.state,f=r.fight,M=Missions.MISSIONS.whale;
 assert.equal(f.whale,true);assert.equal(f.kind,'salvage');assert.ok(f.deadline>r.time);
 const hold={...r.salvage},events=[];
 for(const s of f.seams){crack(run,s,events);catchAll(run,events);if(run.state.fight!==f)break;}
 const pods=events.filter(e=>e.kind==='pod');assert.ok(pods.length>0&&pods.every(e=>e.item==='people'));
 // Each says it's from the market's galaxy, so the home record brings them home (static/keys/home.js, brought).
 assert.ok(pods.every(e=>e.practice===false));
 assert.deepEqual(r.salvage,hold,'people are not parts or paint');assert.equal(r.rescued,f.total);
 const done=events.find(e=>e.kind==='done');assert.equal(done.mission,'whale');assert.equal(done.got,f.total);
 assert.equal(done.points,M.reward+M.perLevel*f.level);assert.equal(r.fight,null);assert.equal(r.done['whale:'+f.id],true);
 assert.equal(r.standing,1,'one world still standing because the pilot showed up');
});

test('when the Whale moves on it takes everyone left; with some brought out the evacuation is done for its share, with none it failed',()=>{
 const run=atWhale(),r=run.state,f=r.fight,M=Missions.MISSIONS.whale;
 const events=crack(run,f.seams[0]);catchAll(run,events);
 const got=f.got;assert.ok(got>0&&got<f.total);
 f.bears.length=0;f.deadline=r.time+.01;run.step(.05,{});events.push(...r.events);
 const gone=events.find(e=>e.kind==='departed');assert.deepEqual(gone,{kind:'departed',saved:got,lost:f.total-got,total:f.total});
 const done=events.find(e=>e.kind==='done');assert.equal(done.mission,'whale');
 assert.equal(done.points,Math.round((M.reward+M.perLevel*f.level)*got/f.total/10)*10);assert.equal(r.fight,null);
 // None brought out: it failed, and it's offered again.
 const other=atWhale(78),o=other.state.fight;o.bears.length=0;o.deadline=other.state.time+.01;other.step(.05,{});
 assert.ok(other.state.events.some(e=>e.kind==='failed'&&e.mission==='whale'));assert.ok(other.state.offers.includes('whale'));
 assert.equal(other.state.standing,0);
});

test('the Whale is never destroyed: a shot on its hull does nothing to it',()=>{
 const run=atWhale(),f=run.state.fight,s=run.state.flight.ship,h=f.hull[Math.floor(f.hull.length/2)];
 Object.assign(s,along(h,{x:f.wreck.up.x,y:f.wreck.up.y,z:f.wreck.up.z},h.r+25),{vx:0,vy:0,vz:0});face(s,h);
 for(let i=0;i<120;i++)run.step(.016,{fire:true});
 assert.equal(run.state.fight,f);assert.equal(f.hull.length,Missions.WHALE.hull);
});

test('the story counts an evacuation under a Whale, and tells it once',()=>{
 let s=Story.advance(Story.fresh(),[{kind:'started'}]).story;
 const out=Story.advance(s,[{kind:'done',mission:'whale',points:400,got:3,total:10}]);
 assert.deepEqual(out.unlocked,['whale']);assert.equal(out.story.whale,1);
 assert.deepEqual(Story.advance(out.story,[{kind:'done',mission:'whale'}]).unlocked,[]);
 const said=Story.lines('whale').map(l=>l.text).join(' ');assert.match(said,/Whale/);assert.match(said,/still standing/);
});

// Whales come once Wren's recording has warned of one: the Long Haul's first seam opened (the home record keeps it).
test('no Whale comes till the pilot has been warned of one; then one world in each run has one',()=>{
 const galaxy=galaxyOf(5),id=Missions.whaleWorld(galaxy,77),at=galaxy.systems.findIndex(s=>s.id===id);
 for(const whales of [undefined,false,'yes',1]){const run=Fight.createRun({galaxy,seed:77,at,whales});
  assert.equal(run.state.whale,null,String(whales));assert.ok(!run.state.offers.includes('whale'));}
 const run=Fight.createRun({galaxy,seed:77,at,whales:true});assert.equal(run.state.whale,id);assert.ok(run.state.offers.includes('whale'));
});

// Codex on #430: which world the Whale visits doesn't depend on how far any coin moved, either: a coin that moved
// less, even to calm, never moves the Whale, and a galaxy gone calm still has one.
test('the Whale\'s world is the same however far each coin moved, and a calm galaxy still has one',()=>{
 const scale=(snap,k)=>({...snap,coins:snap.coins.map(c=>c.change_24h===null?c:{...c,change_24h:c.change_24h*k})});
 for(let seed=1;seed<=40;seed++){
  const id=Missions.whaleWorld(galaxyOf(5),seed);
  for(const k of [.001,.1,3])assert.equal(Missions.whaleWorld(galaxyOf(5,scale(snapshot(),k)),seed),id,'seed '+seed+' at x'+k);
  // One coin calmed alone.
  const calmed={...snapshot(),coins:snapshot().coins.map(c=>c.id===id?{...c,change_24h:.001}:c)};
  assert.equal(Missions.whaleWorld(galaxyOf(5,calmed),seed),id,'seed '+seed+' with '+id+' calm');
 }
 assert.ok(Missions.whaleWorld(galaxyOf(5,scale(snapshot(),.001)),1),'a calm galaxy still has a Whale');
});

test('people brought out of a practice galaxy\'s made-up Whale say so, and aren\'t brought home; parts and paint pods say nothing of it',()=>{
 const galaxy=galaxyOf(5);galaxy.practice=true;const id=Missions.whaleWorld(galaxy,77);
 const run=Fight.createRun({galaxy,seed:77,at:galaxy.systems.findIndex(s=>s.id===id),whales:true});assert.equal(run.take('whale'),true);
 const f=run.state.fight,events=crack(run,f.seams[0]);catchAll(run,events);
 const pods=events.filter(e=>e.kind==='pod');assert.ok(pods.length>0&&pods.every(e=>e.practice===true));
});

// The page's home record hears each pod as it's caught (static/keys/home_page.js): people caught in the market's galaxy
// are brought home, one a pod, and saved at once; a practice galaxy's are not. The card's elements are stand-ins.
async function homePage(){
 const fs=require('node:fs'),path=require('node:path');
 globalThis.SebKeysHome=require('./static/keys/home.js');globalThis.SebKeysMine=require('./static/keys/mine.js');
 globalThis.SebKeysPostcode=require('./static/keys/postcode.js');
 const stub={hidden:true,addEventListener(){},replaceChildren(){},append(){},focus(){}};
 globalThis.document={getElementById:()=>stub,createElement:()=>({...stub,dataset:{}})};
 if(!globalThis.addEventListener)globalThis.addEventListener=()=>{};
 const source=fs.readFileSync(path.join(__dirname,'static/keys/home_page.js'),'utf8');
 return import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
}
for(const practice of [false,true])test(practice?'a practice galaxy\'s Whale brings nobody home':'each person caught from a Whale is brought home and saved at once, one a pod',async()=>{
 const {createHome}=await homePage(),store=new Map(),home=createHome({kept:(k,d)=>store.has(k)?store.get(k):d,keep:(k,v)=>{store.set(k,v);return true;}});
 assert.ok(home,'the page made its home record');assert.equal(home.brought(),0);
 const galaxy=galaxyOf(5);if(practice)galaxy.practice=true;const id=Missions.whaleWorld(galaxy,77);
 const run=Fight.createRun({galaxy,seed:77,at:galaxy.systems.findIndex(s=>s.id===id),whales:true});assert.equal(run.take('whale'),true);
 const f=run.state.fight,events=crack(run,f.seams[0]);catchAll(run,events);
 const caught=events.filter(e=>e.kind==='pod'&&e.item==='people').length;assert.ok(caught>0,'pods caught');
 // Another tab chose a home meanwhile: hearing a pod reads the record afresh first, so that isn't lost.
 const H=globalThis.SebKeysHome,other=H.read(JSON.stringify({version:1,home:{id:'corvane',name:'Corvane',chosen_at:'2026-11-07T10:00:00Z'}}));
 store.set('home',H.write(other));
 home.hear(events);
 assert.equal(home.brought(),practice?0:caught);
 assert.equal(JSON.parse(store.get('home')).home.id,'corvane','another tab\'s newer record is kept');
 assert.equal(JSON.parse(store.get('home')||'{}').brought||0,practice?0:caught,'kept on the device');
 home.hear([]);assert.equal(home.brought(),practice?0:caught,'nothing heard twice');
});
