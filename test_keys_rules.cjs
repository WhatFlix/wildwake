// Flying the Taurus in Wildwake (static/keys/rules.js), without a browser: it turns, climbs within its limits,
// thrusts, boosts, brakes and keeps under its top speed; it can choose only a system a lane leads to, a jump takes it
// there and arrives, flying close to a star arrives too, and a run replays exactly.
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js');

const coin=(id,rank,change,home)=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home});
const snapshot={coins:Array.from({length:30},(_,i)=>coin('coin-'+i,i+1,(i%9)-4,i===0?null:['glass-verge','starherd-reach','ember-drift'][i%3])),
 constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true},{id:'ember-drift',name:'Ember Drift',supported:true}],
 fetched_at:'2026-10-24T12:00:00Z'};
const fly=(seed=4)=>Rules.createFlight({galaxy:World.build(snapshot,seed)});
const run=(f,seconds,input={})=>{for(let t=0;t<seconds;t+=.016)f.step(.016,input);};

test('the ship turns, climbs and dives within its limits, thrusts and keeps under its top speed',()=>{
 const f=fly(),s=f.state.ship;
 run(f,.5,{right:true});assert.ok(s.yaw>.9);
 run(f,5,{up:true});assert.ok(Math.abs(s.pitch-Rules.FLY.pitchMost)<1e-9,'no further than its climb limit');
 run(f,5,{down:true});assert.ok(Math.abs(s.pitch+Rules.FLY.pitchMost)<1e-9);
 run(f,6,{thrust:true});assert.ok(s.speed<=Rules.FLY.top+1e-9);assert.ok(s.speed>Rules.FLY.top*.9);assert.equal(s.thrusting,true);
 run(f,6,{boost:true});assert.ok(s.speed>Rules.FLY.top);assert.ok(s.speed<=Rules.FLY.boostTop+1e-9);assert.equal(s.boosting,true);
 const fast=s.speed;run(f,.5,{brake:true});assert.ok(s.speed<fast*.4,'braking slows it hard');
});

test('a drag turns the ship by the angle it asks for, within the climb limit, and does nothing during a jump',()=>{
 const f=fly(),s=f.state.ship;
 f.step(.016,{turnBy:.4,climbBy:.25});assert.ok(Math.abs(s.yaw-.4)<1e-9);assert.ok(Math.abs(s.pitch-.25)<1e-9);
 f.step(.016,{turnBy:-.1,climbBy:5});assert.ok(Math.abs(s.yaw-.3)<1e-9);assert.equal(s.pitch,Rules.FLY.pitchMost);
 // It adds to what the keys do, and nonsense is ignored.
 f.step(.1,{right:true,turnBy:.1,climbBy:NaN});assert.ok(Math.abs(s.yaw-(.3+Rules.FLY.turn*.05+.1))<1e-9);
 f.nextTarget();f.jump();const yaw=s.yaw;f.step(.016,{turnBy:1});assert.equal(s.yaw,yaw,'no steering mid-jump');
});

test('it goes the way it points',()=>{
 // Well above the core, where no world is in the way.
 const f=fly(),s=f.state.ship;s.y+=200;const z=s.z,x=s.x;
 run(f,.4,{thrust:true});assert.ok(s.z<z,'forwards is -z at the start');assert.ok(Math.abs(s.x-x)<1e-6);
 const fw=Rules.forward(Math.PI/2,0);assert.ok(Math.abs(fw.x-1)<1e-9&&Math.abs(fw.z)<1e-9);
});

test('only a system a lane leads to can be chosen; T goes round them; a jump crosses and arrives',()=>{
 const f=fly(),g=f.state,near=World.neighbours(g.galaxy,g.system),far=g.galaxy.systems.findIndex((s,i)=>i!==g.system&&!near.includes(i));
 assert.ok(near.length>0&&far>0);
 assert.equal(f.target(far),false);assert.deepEqual(g.events.at(-1),{kind:'refused',system:far,reason:'no-lane'});assert.equal(g.target,null);
 assert.equal(f.jump(),false,'nothing chosen, no jump');
 const seen=new Set();for(let i=0;i<near.length;i++)seen.add(f.nextTarget());assert.deepEqual([...seen].sort((a,b)=>a-b),[...near].sort((a,b)=>a-b));
 const to=g.target;assert.equal(f.jump(),true);assert.ok(g.jump);assert.equal(f.target(null),false,'no change of mind mid-jump');
 // Nothing steers the ship during a jump, and it arrives within the longest jump.
 const events=[];for(let t=0;t<Rules.JUMP.most+.2&&g.jump;t+=.016){f.step(.016,{left:true,thrust:true});events.push(...g.events);}
 assert.equal(g.jump,null);assert.equal(g.system,to);assert.equal(g.target,null);
 assert.deepEqual(events.find(e=>e.kind==='arrive'),{kind:'arrive',system:to,id:g.galaxy.systems[to].id,how:'jump'});
 const star=g.galaxy.systems[to],d=Math.hypot(star.x-g.ship.x,star.y-g.ship.y,star.z-g.ship.z);
 assert.ok(d>Rules.ARRIVE&&d<Rules.JUMP.arrive+8,'it stops short of the star');assert.equal(g.visited.length,2);
});

test('a system chosen before arriving somewhere else by hand is let go, and J can\'t jump a lane that isn\'t there',()=>{
 const f=fly(),g=f.state,near=World.neighbours(g.galaxy,g.system);
 // Choose one lane, then fly by hand into a system that no lane from the new place leads back to that choice from.
 let pick=null,via=null;
 for(const a of near)for(const b of near)if(a!==b&&!World.neighbours(g.galaxy,b).includes(a)){pick=a;via=b;break;}
 assert.ok(pick!==null,'the test galaxy has such a pair');
 f.target(pick);assert.equal(g.target,pick);
 const star=g.galaxy.systems[via];g.ship.x=star.x;g.ship.y=star.y;g.ship.z=star.z+Rules.ARRIVE-1;g.ship.vx=g.ship.vy=g.ship.vz=0;
 f.step(.016,{});assert.equal(g.system,via);
 assert.equal(g.target,null,'the old choice is let go');
 assert.equal(f.jump(),false);assert.equal(g.jump,null);
 // Even if a stale choice were left behind, a jump checks the lane first.
 g.target=pick;assert.equal(f.jump(),false);assert.equal(g.jump,null);
 assert.deepEqual(g.events.at(-1),{kind:'refused',system:pick,reason:'no-lane'});assert.equal(g.target,null);
});

test('flying close to another star by hand arrives at its system',()=>{
 const f=fly(),g=f.state,other=World.neighbours(g.galaxy,g.system)[0],star=g.galaxy.systems[other];
 g.ship.x=star.x;g.ship.y=star.y;g.ship.z=star.z+Rules.ARRIVE+5;g.ship.yaw=0;g.ship.pitch=0;g.ship.vx=g.ship.vy=0;g.ship.vz=-40;
 const events=[];for(let i=0;i<40&&g.system!==other;i++){f.step(.016,{});events.push(...g.events);}
 assert.equal(g.system,other);assert.equal(events.find(e=>e.kind==='arrive').how,'flight');
});

test('a step asked to stay keeps the ship in its system, however close it flies to another star',()=>{
 const f=fly(),g=f.state,home=g.system,other=World.neighbours(g.galaxy,g.system)[0],star=g.galaxy.systems[other];
 g.ship.x=star.x;g.ship.y=star.y;g.ship.z=star.z+5;g.ship.vx=g.ship.vy=g.ship.vz=0;
 for(let i=0;i<20;i++){f.step(.016,{},{stay:true});assert.equal(g.system,home);assert.deepEqual(g.events,[]);}
 f.step(.016,{});assert.equal(g.system,other);
});

test('a world is solid: the ship starts clear of it, slides round it rather than through it, and a jump stops clear of it',()=>{
 const gap=(s,w)=>Math.hypot(s.x-w.x,s.y-w.y,s.z-w.z)-w.r;
 const f=fly(),g=f.state,w=World.worldAt(g.galaxy.systems[0]);
 assert.ok(gap(g.ship,w)>=Rules.CLEAR.jump-1e-9,'it starts clear');
 // Point the ship straight at the world from 40 units out and thrust: it never goes in.
 Object.assign(g.ship,{x:w.x,y:w.y,z:w.z+w.r+40,vx:0,vy:0,vz:0,yaw:0,pitch:0});
 let least=Infinity;for(let i=0;i<300;i++){f.step(.016,{thrust:true});least=Math.min(least,gap(g.ship,w));}
 assert.ok(least>=Rules.CLEAR.fly-1e-9,'closest '+least);assert.ok(least<Rules.CLEAR.fly+1,'it did reach the surface');
 // Jumping to each system a lane leads to stops clear of that system's world.
 for(const to of World.neighbours(g.galaxy,0)){
  const j=fly();j.target(to);j.jump();for(let i=0;i<400&&j.state.jump;i++)j.step(.016,{});
  assert.equal(j.state.system,to);assert.ok(gap(j.state.ship,World.worldAt(j.state.galaxy.systems[to]))>=Rules.CLEAR.jump-1e-6,'system '+to);
 }
 // A world sits the same way out from its star in every run.
 assert.deepEqual(World.worldAt(World.build(snapshot,4).systems[3]),World.worldAt(World.build(snapshot,4).systems[3]));
});

test('even one long frame at top boost speed can\'t carry the ship through a world: it stops on the near side',()=>{
 const f=fly(),g=f.state,w=World.worldAt(g.galaxy.systems[0]),s=g.ship;
 // Just outside the world's surface, boosting straight at its middle at top speed.
 Object.assign(s,{x:w.x,y:w.y,z:w.z+w.r+Rules.CLEAR.fly+.5,yaw:0,pitch:0,vx:0,vy:0,vz:-Rules.FLY.boostTop});
 for(const dt of [.05,.05,.05]){f.step(dt,{boost:true});
  assert.ok(s.z-w.z>0,'still on the near side');assert.ok(Math.hypot(s.x-w.x,s.y-w.y,s.z-w.z)>=w.r+Rules.CLEAR.fly-1e-9);}
});

test('the same galaxy and inputs fly the same run, and a long pause is one short step',()=>{
 const play=()=>{const f=fly(11);f.nextTarget();for(let i=0;i<400;i++){if(i===50)f.jump();f.step(.016,{thrust:i%3===0,right:i%40<15,up:i%90<10});}return JSON.stringify(f.state);};
 assert.equal(play(),play());
 const f=fly(),s=f.state.ship;s.vz=-50;const z=s.z;f.step(10,{});assert.ok(Math.abs(s.z-z)<3,'at most a twentieth of a second');
});

test('a change in the weather swaps in new storms mid-flight without moving the ship',()=>{
 const f=fly(),before={...f.state.ship};
 const next={...snapshot,coins:snapshot.coins.map(c=>({...c,change_24h:25}))};
 const {galaxy}=World.shift(f.state.galaxy,next);f.setGalaxy(galaxy);
 assert.deepEqual({...f.state.ship},before);assert.ok(f.state.galaxy.systems.every(s=>s.storm.name==='Tempest'));
});

// A run starts the ship a little way off its first star, and a jump ends a little way off the star it reached. Where
// another star was close by, that place could sit inside the other's arrival distance, so the ship "arrived" there at once
// (seen as a flaky browser test: "Arrived at Aerowen" on a run started at home, Dellin). Both places now keep clear of
// every other star.
test('a run starts, and a jump ends, clear of every other star, so the ship never arrives somewhere else at once',()=>{
 let starts=0,ends=0;
 for(let seed=1;seed<=3000;seed++){
  const g=World.build(snapshot,seed);
  for(const sys of g.systems){
   const f=Rules.createFlight({galaxy:g,at:sys.index}),s=f.state.ship;
   for(const o of g.systems)if(o.index!==sys.index&&Math.hypot(o.x-s.x,o.y-s.y,o.z-s.z)<Rules.ARRIVE)starts++;
   f.step(1/60,{});assert.equal(f.state.system,sys.index,'seed '+seed+' at '+sys.id);
  }
  // Every jump along every lane from the core ends clear of the other stars too.
  const f=Rules.createFlight({galaxy:g});
  for(const to of World.neighbours(g,0)){
   const j=Rules.createFlight({galaxy:g});j.target(to);j.jump();const end=j.state.jump.end;
   for(const o of g.systems)if(o.index!==to&&Math.hypot(o.x-end.x,o.y-end.y,o.z-end.z)<Rules.ARRIVE)ends++;
  }
 }
 assert.deepEqual([starts,ends],[0,0]);
});
