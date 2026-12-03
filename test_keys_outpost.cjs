// Wildwake, milestone 1, step 5 (docs/WILDWAKE.md, "Outposts"): the first tier of an outpost, a pad and a beacon,
// built at a landing's level site from parts in the run's hold. Pure: the site (static/keys/ground.js), building it on
// a landing (static/keys/fight.js) and the record kept on the device (static/keys/home.js).
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js'),Missions=require('./static/keys/missions.js'),
 Ground=require('./static/keys/ground.js'),Home=require('./static/keys/home.js');
const {SITE,PAD}=Ground;
const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
// A labelled, made-up snapshot: the core is stormy, Elthera breezy, Harbren a quiet port, Sunmere a tempest, Brindle
// uncharted, Dellin calm and Orrin severe.
const snapshot=()=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),coin('sunmere',4,-25,'starherd-reach'),
  coin('brindle',5,null,'starherd-reach'),coin('dellin',6,.5,'glass-verge'),coin('orrin',7,15,'glass-verge')]});
const galaxyOf=seed=>World.build(snapshot(),seed);
const indexOf=(g,id)=>g.systems.findIndex(s=>s.id===id);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const steps=(run,seconds,input={},dt=.016)=>{const events=[];for(let t=0;t<seconds-1e-9;t+=dt){run.step(dt,typeof input==='function'?input():input);events.push(...run.state.events);}return events;};
// A landing at a world, through its beacon and down, till the pilot is out on the ground, the bears kept away.
function landAt(id,{outposts,tiers,seed=77}={}){
 const galaxy=galaxyOf(5),run=Fight.createRun({galaxy,seed,at:indexOf(galaxy,id),outposts,tiers}),r=run.state;
 assert.equal(run.take('land'),true);const f=r.fight,b=f.beacon,s=r.flight.ship;
 Object.assign(s,{x:b.x+b.nx*12,y:b.y+b.ny*12,z:b.z+b.nz*12,vx:-b.nx*60,vy:-b.ny*60,vz:-b.nz*60});
 s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(-b.ny)));
 for(let i=0;i<200&&f.phase==='beacon';i++)run.step(.016,{thrust:true});
 for(let i=0;i<2000&&f.phase!=='ground';i++)run.step(.016,{});
 assert.equal(f.phase,'ground');f.pack.next=Infinity;
 return {run,r,f};
}
// Stand the pilot in the site's ring, facing away from its middle, and hold Fire.
function standIn(f){const w=f.walker;Object.assign(w,{x:f.site.x+.6,z:f.site.z,y:f.site.y,vx:0,vy:0,vz:0,yaw:Math.PI/2});}

test('every valley has a level site: the same for its world in every run, flat, clear of the rocks, the ship and the caches\' ground, a little way from the pad',()=>{
 for(const id of ['dellin','elthera','corvane','harbren']){
  const sys=galaxyOf(5).systems.find(s=>s.id===id),v=Ground.valleyOf(sys),site=Ground.siteOf(v);
  assert.deepEqual(site,Ground.siteOf(Ground.valleyOf(galaxyOf(91).systems.find(s=>s.id===id))),id+': the same site in another galaxy');
  const d=Math.hypot(site.x,site.z);assert.ok(d>=SITE.near&&d<=SITE.far,id+': '+d);
  assert.ok(Ground.slope(v,site.x,site.z)<=SITE.steep,id+': flat');
  assert.ok(v.rocks.every(k=>Math.hypot(site.x-k.x,site.z-k.z)>=k.r+SITE.r+SITE.clear),id+': clear of the rocks');
  assert.ok(Ground.gapAt(Ground.padOf(v),site.x,site.z)>SITE.r+SITE.clear,id+': clear of the ship');
  assert.equal(site.y,Ground.height(v,site.x,site.z));assert.equal(site.r,SITE.r);
 }
});

test('with 4 parts in the hold, Fire held in the ring for a second builds a pad and beacon: the parts go, and it\'s said once',()=>{
 const {run,r,f}=landAt('dellin');
 assert.equal(f.outpost,false);r.salvage.parts=5;standIn(f);
 const before=r.score,events=steps(run,1.2,{fire:true});
 assert.deepEqual(events.filter(e=>e.kind==='built'),[{kind:'built',world:'dellin',parts:SITE.parts}]);
 assert.equal(r.salvage.parts,5-SITE.parts);assert.equal(f.outpost,true);assert.deepEqual(r.outposts,['dellin']);
 // It's worth no points: what a run scores is the same whatever's built.
 assert.equal(r.score,before);
 // Built once: holding on builds nothing more.
 assert.equal(steps(run,2,{fire:true}).filter(e=>e.kind==='built').length,0);assert.equal(r.salvage.parts,1);
 // No cache was found by it: the landing's own count is the caches'.
 assert.equal(f.found,0);
});

test('without 4 parts in the hold, the ring builds nothing; Fire held there takes nothing',()=>{
 const {run,r,f}=landAt('dellin');r.salvage.parts=3;standIn(f);
 assert.equal(steps(run,2,{fire:true}).filter(e=>e.kind==='built').length,0);
 assert.equal(r.salvage.parts,3);assert.equal(f.outpost,false);assert.deepEqual(r.outposts,[]);
 // With the fourth part, it builds.
 r.salvage.parts=4;assert.equal(steps(run,1.2,{fire:true}).filter(e=>e.kind==='built').length,1);
});

test('the cutter works on the site only from inside its ring, and a cache in reach is cut as before',()=>{
 const {run,r,f}=landAt('dellin');r.salvage.parts=4;const w=f.walker;
 // Facing the ring's middle from outside it: nothing is built.
 Object.assign(w,{x:f.site.x+SITE.r+1.5,z:f.site.z,y:f.site.y,vx:0,vy:0,vz:0});w.yaw=Math.atan2(f.site.x-w.x,-(f.site.z-w.z));
 assert.equal(steps(run,1.5,{fire:true}).filter(e=>e.kind==='built').length,0);
 // A cache cut open still opens.
 const c=f.caches[0];Object.assign(w,{x:c.x+2,z:c.z,y:c.y});w.yaw=Math.atan2(c.x-w.x,-(c.z-w.z));
 assert.equal(steps(run,1.2,{fire:true}).filter(e=>e.kind==='cache').length,1);
});

test('a world with an outpost has it there from the start of the landing; with everything built its site builds nothing more',()=>{
 const {run,r,f}=landAt('dellin',{outposts:['dellin','nonsense!',7],tiers:{dellin:{mine:true,dome:true,drill:true,bay:true,stock:30}}});
 assert.equal(f.outpost,true);assert.deepEqual(r.outposts,['dellin']);assert.deepEqual(f.tiers,{mine:true,dome:true,drill:true,bay:true,stock:30});
 r.salvage.parts=20;standIn(f);assert.equal(steps(run,2,{fire:true}).filter(e=>e.kind==='built').length,0);assert.equal(r.salvage.parts,20);
 // Another world's landing has none.
 assert.equal(landAt('elthera',{outposts:['dellin']}).f.outpost,false);
});

test('the home record keeps each outpost by its world\'s exact id, with when its tiers were built; a broken one reads as the nearest whole one',()=>{
 const g=galaxyOf(5),practice=World.practice(5),now=Date.UTC(2026,10,6,22);
 let r=Home.build(Home.fresh(),'dellin',now);
 assert.deepEqual(r.outposts,{dellin:{tiers:{pad:'2026-11-06T22:00:00.000Z',beacon:'2026-11-06T22:00:00.000Z'}}});
 // Built again: kept as it was first built.
 assert.deepEqual(Home.build(r,'dellin',now+1000).outposts,r.outposts);
 assert.deepEqual(Home.outpostsFor(r,g),['dellin']);
 // A practice galaxy's made-up worlds have none.
 assert.deepEqual(Home.outpostsFor(r,practice),[]);
 assert.deepEqual(Home.read(Home.write(r)),r);
 const bad=Home.read(JSON.stringify({outposts:{dellin:{tiers:{pad:'2026-11-06T22:00:00Z',beacon:'never',dome:5,lift:'2026-11-06T22:00:00Z'}},
  'bad id!':{tiers:{pad:'2026-11-06T22:00:00Z'}},empty:{tiers:{}},broken:'x',elthera:{tiers:{pad:'2026-11-06T22:00:00Z',mine:'2026-11-07T08:00:00Z'}}}}));
 assert.deepEqual(bad.outposts,{dellin:{tiers:{pad:'2026-11-06T22:00:00.000Z'}},elthera:{tiers:{pad:'2026-11-06T22:00:00.000Z',mine:'2026-11-07T08:00:00.000Z'}}});
 assert.equal(Home.build(Home.fresh(),'bad id!',now).outposts['bad id!'],undefined);
});

// Codex on #419: an outpost built where it can't be kept would take the parts and promise what can't be kept.
test('a practice galaxy\'s valleys have no level site, as its made-up worlds keep no outposts',()=>{
 const galaxy=World.practice(5),sys=galaxy.systems.find(s=>Missions.offers(s).includes('land'));assert.ok(sys,'a practice world to land on');
 const run=Fight.createRun({galaxy,seed:77,at:galaxy.systems.indexOf(sys)});assert.equal(run.take('land'),true);
 assert.equal(run.state.fight.site,null);
});

test('with the most outposts the device keeps already built, the ring takes no parts, and the run says why',()=>{
 const many=Array.from({length:SITE.most},(_,i)=>'world-'+i);
 const {run,r,f}=landAt('dellin',{outposts:many});
 assert.equal(f.outpost,false);assert.equal(run.outpostsFull(),true);
 r.salvage.parts=9;standIn(f);
 assert.equal(steps(run,2,{fire:true}).filter(e=>e.kind==='built').length,0);assert.equal(r.salvage.parts,9);
 // One fewer, and it builds.
 const {run:other,r:r2,f:f2}=landAt('dellin',{outposts:many.slice(1)});assert.equal(other.outpostsFull(),false);
 r2.salvage.parts=4;standIn(f2);assert.equal(steps(other,1.2,{fire:true}).filter(e=>e.kind==='built').length,1);
 // The device keeps as many as a run allows building.
 assert.equal(SITE.most,Home.MOST_OUTPOSTS);
 let rec=Home.fresh();for(const id of many)rec=Home.build(rec,id,0);assert.equal(Object.keys(rec.outposts).length,SITE.most);
});

// Wildwake step 6 (docs/WILDWAKE.md, "The first mine"): back in an outpost's ring with more parts, the cutter builds
// its mine, then its shield dome. Each scores nothing, and the run says which world and tier, for the device to keep.
test('an outpost\'s ring builds its mine for 8 parts, then its dome for 6, one at a time; parts alone build nothing more',()=>{
 const Mine=require('./static/keys/mine.js');
 const {run,r,f}=landAt('dellin',{outposts:['dellin']});
 assert.deepEqual(f.tiers,{mine:false,dome:false,drill:false,bay:false,stock:0});assert.equal(run.nextTier(),'mine');
 // Short of the mine's parts, nothing is built.
 r.salvage.parts=Mine.COST.mine-1;standIn(f);assert.equal(steps(run,2,{fire:true}).filter(e=>e.kind==='built').length,0);
 r.salvage.parts=Mine.COST.mine+Mine.COST.dome-1;standIn(f);
 let built=steps(run,1.3,{fire:true}).filter(e=>e.kind==='built');
 assert.deepEqual(built,[{kind:'built',world:'dellin',parts:Mine.COST.mine,tier:'mine'}]);
 assert.equal(r.salvage.parts,Mine.COST.dome-1);assert.equal(r.score,0);assert.deepEqual(r.tiers,{dellin:{mine:true,dome:false,drill:false,bay:false,stock:0}});
 assert.equal(run.nextTier(),'dome');
 // One short of the dome: not yet.
 steps(run,.5,{});standIn(f);assert.equal(steps(run,2,{fire:true}).filter(e=>e.kind==='built').length,0);
 r.salvage.parts=Mine.COST.dome;standIn(f);built=steps(run,1.3,{fire:true}).filter(e=>e.kind==='built');
 assert.deepEqual(built,[{kind:'built',world:'dellin',parts:Mine.COST.dome,tier:'dome'}]);
 // Next is the deeper drill, which takes the world's own resource: parts alone don't build it.
 assert.equal(run.nextTier(),'drill');assert.equal(f.site.open,false);
 r.salvage.parts=30;standIn(f);assert.equal(steps(run,2,{fire:true}).filter(e=>e.kind==='built').length,0);assert.equal(r.salvage.parts,30);
 // The next landing there has them from the start.
 const again=landAt('dellin',{outposts:['dellin'],tiers:r.tiers});assert.deepEqual(again.f.tiers,{mine:true,dome:true,drill:false,bay:false,stock:0});
 // A pad's landing still builds the pad first, with no tier on its event.
 const fresh=landAt('elthera',{outposts:[]});fresh.r.salvage.parts=20;standIn(fresh.f);
 assert.deepEqual(steps(fresh.run,1.3,{fire:true}).filter(e=>e.kind==='built'),[{kind:'built',world:'elthera',parts:SITE.parts}]);
 assert.equal(fresh.run.nextTier(),'mine');
});
test('broken or edited tiers read as none, and a name every object inherits is never one',()=>{
 const {r,f}=landAt('dellin',{outposts:['dellin'],tiers:{dellin:{mine:'yes',dome:true},'bad id!':{mine:true},constructor:{mine:true}}});
 assert.deepEqual(f.tiers,{mine:false,dome:true,drill:false,bay:false,stock:0});assert.deepEqual(Object.keys(r.tiers),['dellin','constructor']);
 const run2=landAt('elthera',{tiers:{constructor:{mine:true}}});assert.deepEqual(run2.f.tiers,{mine:false,dome:false,drill:false,bay:false,stock:0});
});

// What resources build, part 2 (docs/WILDWAKE.md, "What resources build"): with its mine and dome built, an outpost's
// ring fits its deeper drill from 12 of that world's own resource, banked from what its mine dug; no parts are spent.
test('an outpost\'s ring fits its deeper drill from 12 of that world\'s own resource, and nothing more till there\'s enough for the bay',()=>{
 const Mine=require('./static/keys/mine.js');
 const short=landAt('dellin',{outposts:['dellin'],tiers:{dellin:{mine:true,dome:true,stock:11}}});
 assert.equal(short.run.nextTier(),'drill');short.r.salvage.parts=30;standIn(short.f);
 assert.equal(steps(short.run,2,{fire:true}).filter(e=>e.kind==='built').length,0);
 const {run,r,f}=landAt('dellin',{outposts:['dellin'],tiers:{dellin:{mine:true,dome:true,stock:13}}});
 r.salvage.parts=2;standIn(f);
 const built=steps(run,1.3,{fire:true}).filter(e=>e.kind==='built');
 assert.deepEqual(built,[{kind:'built',world:'dellin',resource:Mine.DRILL.resource,tier:'drill',level:f.level}]);
 assert.equal(r.salvage.parts,2,'no parts spent');assert.equal(r.score,0);
 assert.deepEqual(r.tiers.dellin,{mine:true,dome:true,drill:true,bay:false,stock:1});
 // Next is the repair bay, for 10 more: with 1 left, nothing more is built yet.
 assert.equal(run.nextTier(),'bay');assert.equal(f.site.open,false);
 r.salvage.parts=30;standIn(f);assert.equal(steps(run,2,{fire:true}).filter(e=>e.kind==='built').length,0);
 // Not without the mine: a world with only its pad builds its mine first.
 const bare=landAt('elthera',{outposts:['elthera'],tiers:{elthera:{stock:40}}});assert.equal(bare.run.nextTier(),'mine');
});
// Codex on #458: the drill's event says the world's storm level, so the device settles the mine at that world's rate.
test('the drill\'s event says the world\'s storm level',()=>{
 const {run,r,f}=landAt('dellin',{outposts:['dellin'],tiers:{dellin:{mine:true,dome:true,stock:12}}});standIn(f);
 const built=steps(run,1.3,{fire:true}).filter(e=>e.kind==='built');
 assert.deepEqual(built,[{kind:'built',world:'dellin',resource:12,tier:'drill',level:f.level}]);assert.equal(typeof f.level,'number');
});

// What resources build, part 3: with its mine, dome and drill, an outpost's ring builds its repair bay from 10 of the
// world's own resource; and climbing out at an outpost with a bay repairs one of the ship's shields, once a landing.
test('an outpost\'s ring builds its repair bay last, from 10 of the world\'s own resource, then nothing more',()=>{
 const Mine=require('./static/keys/mine.js');
 const {run,r,f}=landAt('dellin',{outposts:['dellin'],tiers:{dellin:{mine:true,dome:true,drill:true,stock:12}}});
 assert.equal(run.nextTier(),'bay');r.salvage.parts=5;standIn(f);
 const built=steps(run,1.3,{fire:true}).filter(e=>e.kind==='built');
 assert.deepEqual(built,[{kind:'built',world:'dellin',resource:Mine.BAY.resource,tier:'bay',level:f.level}]);
 assert.equal(r.salvage.parts,5);assert.deepEqual(r.tiers.dellin,{mine:true,dome:true,drill:true,bay:true,stock:2});
 assert.equal(run.nextTier(),null);assert.equal(f.site.open,true);
 standIn(f);assert.equal(steps(run,2,{fire:true}).filter(e=>e.kind==='built').length,0);
 const short=landAt('dellin',{outposts:['dellin'],tiers:{dellin:{mine:true,dome:true,drill:true,stock:9}}});standIn(short.f);
 assert.equal(steps(short.run,2,{fire:true}).filter(e=>e.kind==='built').length,0);
});
test('climbing out at an outpost with a repair bay repairs one shield, once a landing, and none when they\'re whole',()=>{
 const galaxy=galaxyOf(5),at=indexOf(galaxy,'dellin');
 const land=(shields,tiers)=>{const run=Fight.createRun({galaxy,seed:77,at,outposts:['dellin'],tiers}),r=run.state;r.shields=shields;
  assert.equal(run.take('land'),true);const f=r.fight,b=f.beacon,s=r.flight.ship;
  Object.assign(s,{x:b.x+b.nx*12,y:b.y+b.ny*12,z:b.z+b.nz*12,vx:-b.nx*60,vy:-b.ny*60,vz:-b.nz*60});
  s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(-b.ny)));
  const events=[];for(let i=0;i<200&&f.phase==='beacon';i++){run.step(.016,{thrust:true});events.push(...r.events);}
  for(let i=0;i<2000&&f.phase!=='ground';i++){run.step(.016,{});events.push(...r.events);}
  f.pack.next=Infinity;for(let i=0;i<60;i++){run.step(.016,{});events.push(...r.events);}
  return {r,events};};
 let {r,events}=land(1,{dellin:{mine:true,dome:true,drill:true,bay:true}});
 assert.equal(r.shields,2);assert.deepEqual(events.filter(e=>e.kind==='repaired'),[{kind:'repaired',shields:2,by:'bay'}]);
 ({r,events}=land(3,{dellin:{mine:true,dome:true,drill:true,bay:true}}));
 assert.equal(r.shields,3);assert.equal(events.filter(e=>e.kind==='repaired').length,0);
 ({r,events}=land(1,{dellin:{mine:true,dome:true,drill:true}}));
 assert.equal(r.shields,1);assert.equal(events.filter(e=>e.kind==='repaired').length,0);
});
