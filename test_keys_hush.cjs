// The Hush in space (docs/PLAN.md, "The aliens: the Hush"): pure Node tests for shoal placement, splitting and
// recombining, resonance shattering, refracting light lances, crystal frost slowing + boost shedding, and the story's turn.
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Hush=require('./static/keys/hush.js'),
 Missions=require('./static/keys/missions.js'),Fight=require('./static/keys/fight.js'),Story=require('./static/keys/story.js');

const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
const snapshot=()=>({fetched_at:'2026-10-24T12:00:00Z',
 constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),
  coin('sunmere',4,-25,'starherd-reach'),coin('brindle',5,null,'starherd-reach'),coin('dellin',6,.5,'glass-verge'),coin('orrin',7,15,'glass-verge')]});
const flip=s=>({...s,coins:s.coins.map(c=>c.change_24h===null?c:{...c,change_24h:-c.change_24h})});
const galaxyOf=(seed,snap=snapshot())=>World.build(snap,seed);

test('hushWorld picks one silent system from the seed alone, never the core, a port, an uncharted world or the Whale\'s world',()=>{
 const seen=new Set();
 for(let seed=1;seed<=40;seed++){
  const g=galaxyOf(5),whale=Missions.whaleWorld(g,seed),id=Hush.hushWorld(g,seed,whale);
  const sys=g.systems.find(s=>s.id===id);
  assert.ok(sys,'seed '+seed);assert.notEqual(sys.index,0);assert.notEqual(id,whale);
  assert.ok(!sys.port&&!sys.uncharted&&sys.storm,id);
  assert.equal(Hush.hushWorld(galaxyOf(5),seed,whale),id,'deterministic per seed');
  assert.equal(Hush.hushWorld(galaxyOf(5,flip(snapshot())),seed,whale),id,'independent of weather direction');
  seen.add(id);
 }
 assert.ok(seen.size>=2);
 assert.equal(Hush.hushWorld({systems:[]},1),null);
});

test('a struck untuned prism splits into two darting shards, which drift back together and recombine into a fresh prism if left alone',()=>{
 const g=galaxyOf(5),sys=g.systems[1];
 const shoal=Hush.createShoal(sys,42,g.systems,{tuned:false,time:0});
 const startPrisms=shoal.units.length;
 assert.ok(startPrisms>=3&&shoal.units.every(u=>u.kind==='prism'));
 const target=shoal.units[0];
 // Slow spaced hits (past resonance.window) break the prism without triggering resonance -> splits into 2 shards.
 assert.equal(Hush.hitUnit(shoal,target,0).outcome,'hit');
 assert.equal(Hush.hitUnit(shoal,target,3).outcome,'hit');
 const split=Hush.hitUnit(shoal,target,6);
 assert.equal(split.outcome,'split');assert.equal(split.spawned.length,2);
 assert.equal(shoal.units.filter(u=>u.kind==='shard').length,2);
 assert.equal(shoal.units.filter(u=>u.kind==='prism').length,startPrisms-1);
 // Step forward past recombine.after so the two loose shards seek each other and fuse back into a prism.
 const ship={x:9999,y:9999,z:9999,vx:0,vy:0,vz:0,speed:0};
 let recombined=false,t=6;
 for(let i=0;i<600&&!recombined;i++){
  t+=.05;
  const out=Hush.stepShoal(shoal,ship,.05,t,{boosting:false,safe:true,jump:false});
  if(out.events.some(e=>e.kind==='recombined'))recombined=true;
 }
 assert.equal(recombined,true,'loose shards recombined into a prism');
 assert.equal(shoal.units.filter(u=>u.kind==='shard').length,0);
 assert.equal(shoal.units.filter(u=>u.kind==='prism').length,startPrisms);
});

test('rapid hits ring a prism at resonance and shatter it clean without splitting; once tuned in the story, two hits shatter any prism',()=>{
 const g=galaxyOf(5),sys=g.systems[1];
 // Untuned: rapid strikes within resonance window ring on hit 2 and shatter on hit 3 with zero split shards.
 const s1=Hush.createShoal(sys,99,g.systems,{tuned:false,time:0});
 const p1=s1.units[0];
 assert.equal(Hush.hitUnit(s1,p1,1.0).outcome,'hit');
 assert.equal(Hush.hitUnit(s1,p1,1.4).outcome,'ring');
 assert.ok(p1.ringing>0);
 const sh1=Hush.hitUnit(s1,p1,1.8);
 assert.equal(sh1.outcome,'shatter');assert.equal(sh1.spawned.length,0);assert.equal(sh1.points,Hush.SHOAL.points.shatter);
 // Tuned (learnt in the story): hit 1 rings immediately, hit 2 shatters clean with no split.
 const s2=Hush.createShoal(sys,99,g.systems,{tuned:true,time:0});
 const p2=s2.units[0];
 assert.equal(Hush.hitUnit(s2,p2,1.0).outcome,'ring');
 const sh2=Hush.hitUnit(s2,p2,1.5);
 assert.equal(sh2.outcome,'shatter');assert.equal(sh2.spawned.length,0);
});

test('refracting light lances bend through a relay point, damage shields and seed crystal frost; boost sheds frost faster',()=>{
 const g=galaxyOf(5),sys=g.systems[1];
 const shoal=Hush.createShoal(sys,7,g.systems,{tuned:false,time:0});
 const p=shoal.units[0];p.nextLance=.1;
 const ship={x:p.x+40,y:p.y,z:p.z,vx:0,vy:0,vz:0,speed:0};
 let charged=false,fired=false,hit=false,t=0;
 for(let i=0;i<120;i++){
  t+=.05;
  const out=Hush.stepShoal(shoal,ship,.05,t,{boosting:false,safe:false,jump:false});
  if(out.events.some(e=>e.kind==='lance'&&e.phase==='charge'))charged=true;
  if(out.events.some(e=>e.kind==='lance'&&e.phase==='fire'))fired=true;
  if(out.lanceHit)hit=true;
  if(shoal.lances.length){
   const lc=shoal.lances[0];
   // Verify the beam genuinely bends (bend point is distinct from shooter and end).
   assert.ok(Math.hypot(lc.bend.x-lc.from.x,lc.bend.y-lc.from.y,lc.bend.z-lc.from.z)>2);
  }
 }
 assert.equal(charged,true);assert.equal(fired,true);assert.equal(hit,true);
 assert.ok(shoal.frost>=.4,'lance hit seeded crystal frost on the hull');
 const before=shoal.frost;
 // Boost sheds frost significantly faster than coasting.
 const farShip={x:9999,y:9999,z:9999};
 const coastClone={...shoal,units:[],lances:[],frost:before};
 const boostClone={...shoal,units:[],lances:[],frost:before};
 Hush.stepShoal(coastClone,farShip,.5,t+.5,{boosting:false});
 Hush.stepShoal(boostClone,farShip,.5,t+.5,{boosting:true});
 assert.ok(boostClone.frost<coastClone.frost-.2,'boost sheds crystal frost much faster');
});

test('a full Hush space encounter plays out in fight.js, locks on, clears for points, and unlocks First silence and Why URSA counted',()=>{
 const g=galaxyOf(5),id=Hush.hushWorld(g,77),at=g.systems.findIndex(s=>s.id===id);
 // Opt-in: without hush:true, no Hush shoal is offered so existing tests stay untouched.
 const plain=Fight.createRun({galaxy:g,seed:77,at});
 assert.equal(plain.state.hush,null);assert.ok(!plain.state.offers.includes('hush'));
 // With hush:true, the silent world offers The Hush and locks on cleanly.
 const run=Fight.createRun({galaxy:g,seed:77,at,hush:true,tuned:true});
 assert.equal(run.state.hush,id);assert.ok(run.state.offers.includes('hush'));
 assert.equal(run.take('hush'),true);
 const f=run.state.fight,s=run.state.flight.ship,events=[];
 assert.equal(f.kind,'hush');assert.equal(f.quiet,true);
 // Aim at and shatter every prism in the shoal with tuned light.
 for(let guard=0;guard<400&&run.state.fight===f;guard++){
  const u=f.shoal.units[0];if(!u)break;
  s.x=u.x;s.y=u.y;s.z=u.z+22;s.vx=s.vy=s.vz=0;s.yaw=0;s.pitch=0;
  run.step(.05,{fire:true});events.push(...run.state.events);
 }
 assert.equal(run.state.fight,null,'shoal cleared');
 const done=events.find(e=>e.kind==='done'&&e.mission==='hush');
 assert.ok(done&&done.points>0);assert.equal(run.state.done['hush:'+id],true);
 // Story: unlocks First silence, and with a raid (mother) unlocks Why URSA counted (the story's turn).
 let st=Story.advance(Story.fresh(),[{kind:'started'}]).story;
 const first=Story.advance(st,[done]);
 assert.deepEqual(first.unlocked,['hush']);assert.equal(first.story.hush,1);
 const turn=Story.advance(first.story,[{kind:'done',mission:'raid'}]);
 assert.deepEqual(turn.unlocked,['mother','turn']);
 const said=Story.lines('turn').map(l=>l.text).join(' ');
 assert.match(said,/Hush/);assert.match(said,/URSA|counted/);
});

test('hush.js reads and sends nothing and keeps no market or money words',()=>{
 const src=fs.readFileSync('./static/keys/hush.js','utf8');
 assert.ok(!/\b(fetch|XMLHttpRequest|WebSocket|localStorage|document|window\.location)\b/.test(src));
 assert.ok(!/\b(usd|dollars?|price|prices|buy|sell|profit|loss|wallet|token|crypto|coin|ticker|btc|eth|sol)\b/i.test(src));
});
