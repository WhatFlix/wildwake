'use strict';
// The fabricator's attachments (docs/WILDWAKE.md, "Wildwake, milestone 3: life aboard", "Building, at the
// fabricator"): each a gain and a cost on the ship's own numbers, never the weapon's; a second fitting place with the
// carrier's workshop; made from what the mines and veins dig. Pure: parts.js, home.js and fight.js, made-up data only.
const test=require('node:test'),assert=require('node:assert/strict');
const Rules=require('./static/keys/rules.js'),P=require('./static/keys/parts.js'),H=require('./static/keys/home.js'),Fight=require('./static/keys/fight.js'),World=require('./static/keys/world.js');
const base={...Rules.FLY},close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
const snapshot=()=>({fetched_at:'2026-11-11T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),coin('sunmere',4,-25,'starherd-reach'),coin('dellin',6,.5,'glass-verge')]});
const changed=f=>Object.keys(base).filter(k=>Math.abs(f[k]-base[k])>1e-12).sort();

test('each attachment changes only its own flight numbers, by its own amounts, and says its gain and cost',()=>{
 const want={tractor_beam:{top:.95},afterburner:{boostTop:1.15,turn:.9},shield_capacitor:{climb:.9},air_brakes:{brake:1.4,thrust:.9}};
 for(const [id,m] of Object.entries(want)){
  const f=P.flight([id]);assert.deepEqual(changed(f),Object.keys(m).sort(),id);
  for(const [k,x] of Object.entries(m))close(f[k],base[k]*x);
  const d=P.describe(id);assert.ok(d.name&&d.gain&&d.cost,id);assert.match(d.gain+d.cost,/\d+%|\d+ (units|seconds)/);
  for(const x of Object.values(m))assert.ok(x>=.7&&x<=1.5,id);
 }
 // Two gains aren't flight numbers: a tractor beam's reach for pods, and the shield capacitor's safe time.
 assert.deepEqual(P.effects(['tractor_beam']),{podReach:4,safe:null});assert.deepEqual(P.effects(['shield_capacitor']),{podReach:0,safe:3});
 assert.deepEqual(P.effects([]),{podReach:0,safe:null});
});

test('one fitting place, or two with the workshop: both fitted, their gains and costs add up, never a third',()=>{
 assert.deepEqual(P.fit(['afterburner','air_brakes']),['afterburner']);
 assert.deepEqual(P.fit(['afterburner','air_brakes','tractor_beam'],2),['afterburner','air_brakes']);
 assert.deepEqual(P.fit(['afterburner','air_brakes'],3),['afterburner'],'only 1 or 2 places');
 const f=P.flight(['afterburner','air_brakes'],2);close(f.boostTop,base.boostTop*1.15);close(f.turn,base.turn*.9);close(f.brake,base.brake*1.4);close(f.thrust,base.thrust*.9);
 // Trim vanes beside the heat shield take back most of its cost.
 close(P.flight(['heat_shield','trim_vanes'],2).turn,base.turn*.85*1.15);assert.equal(P.allows(['trim_vanes','heat_shield'],'storm_landing',2),true);
 assert.equal(P.allows(['trim_vanes','heat_shield'],'storm_landing'),false,'the shield in the second place needs it');
 assert.deepEqual(P.effects(['tractor_beam','shield_capacitor'],2),{podReach:4,safe:3});assert.deepEqual(P.effects(['tractor_beam','shield_capacitor']),{podReach:4,safe:null});
});

test('the home record makes each from what the mines and veins dug, once, largest piles first, and fits up to the places there are',()=>{
 let r=H.read(JSON.stringify({resources:{corvane:30,dellin:10}}));
 for(const [id,n] of [['air_brakes',16],['tractor_beam',20]]){const o=H.make(r,id);assert.ok(!o.error,id);r=o.record;assert.ok(r.components.includes(id));}
 assert.deepEqual(r.resources,{dellin:4},'corvane, the largest pile, first');
 assert.equal(H.make(r,'afterburner').error,'short');assert.equal(H.make(r,'air_brakes').error,'owned');assert.equal(H.make(r,'heat_shield').error,'unknown');
 // Fitted: one place, then two with the workshop; only what's owned.
 r=H.fit(r,['air_brakes','tractor_beam','afterburner'],2);assert.deepEqual(H.fitted(r,2),['air_brakes','tractor_beam']);assert.deepEqual(H.fitted(r),['air_brakes']);
 assert.deepEqual(H.fitted(H.read(H.write(r)),2),['air_brakes','tractor_beam'],'kept');
});

test('in a run, the fitting\'s flight, a tractor beam\'s pod reach and a capacitor\'s safe time apply from launch',()=>{
 const galaxy=()=>World.build(snapshot(),5);
 const plain=Fight.createRun({galaxy:galaxy(),seed:7}),r0=plain.state;
 assert.equal(r0.podReach,0);assert.equal(r0.safeFor,Fight.SHIP.safe);
 const run=Fight.createRun({galaxy:galaxy(),seed:7,slots:2,fitted:['tractor_beam','shield_capacitor']}),r=run.state;
 assert.deepEqual(r.fitted,['tractor_beam','shield_capacitor']);assert.equal(r.podReach,4);assert.equal(r.safeFor,3);
 close(r.flight.fly.top,base.top*.95);close(r.flight.fly.climb,base.climb*.9);
 // With one place, only the first applies.
 const one=Fight.createRun({galaxy:galaxy(),seed:7,fitted:['tractor_beam','shield_capacitor']}).state;assert.equal(one.podReach,4);assert.equal(one.safeFor,Fight.SHIP.safe);
});

// In play, not only on the run's state (from the review of #500): a tractor beam catches a pod the plain ship flies
// past, and a capacitor keeps the ship, or the pilot on foot after a guard, safe for its 3 seconds.
const Ground=require('./static/keys/ground.js'),Missions=require('./static/keys/missions.js');
const index=(run,id)=>run.state.flight.galaxy.systems.findIndex(s=>s.id===id);
const playSteps=(run,seconds,input={},dt=1/60)=>{const e=[];for(let t=0;t<seconds-1e-9;t+=dt){run.step(dt,input);e.push(...run.state.events);}return e;};
const fittedRun=(fitted,id)=>{const g=World.build(snapshot(),5);return Fight.createRun({galaxy:g,seed:7,slots:2,fitted,at:g.systems.findIndex(s=>s.id===id)});};

test('in play, a tractor beam catches a pod 2 units beyond the plain ship\'s reach, which the plain ship misses',()=>{
 const caught=fitted=>{
  const run=fittedRun(fitted,'dellin'),r=run.state;assert.equal(run.take('salvage'),true,'salvage on offer');
  const f=r.fight,s=r.flight.ship;f.bears.length=0;f.next=Infinity;s.vx=s.vy=s.vz=0;s.speed=0;
  // A pod as a cracked seam spills one, held still just ahead.
  const q=f.seams[0].pods[0],ahead=Rules.forward(s.yaw,s.pitch),R=Missions.MISSIONS.salvage.pod,d=R+Fight.SHIP.r+2;
  const p={id:q.id,kind:q.kind,rare:q.rare,r:R,x:s.x+ahead.x*d,y:s.y+ahead.y*d,z:s.z+ahead.z*d,vx:0,vy:0,vz:0,
   got:false,lost:false,carried:null,spin:0,at:r.time,phase:0,ran:0,running:false,tired:true};p.fx=p.x;p.fy=p.y;p.fz=p.z;f.pods.push(p);
  const e=playSteps(run,.1);return e.some(x=>x.kind==='pod')&&p.got;
 };
 assert.equal(caught([]),false,'out of the plain ship\'s reach');assert.equal(caught(['tractor_beam']),true,'in the beam\'s');
});

test('in play, a shield capacitor keeps the ship safe for 3 seconds after a hit, where the plain ship is safe for 2',()=>{
 const secondHit=fitted=>{
  const run=fittedRun(fitted,'corvane'),r=run.state;assert.equal(run.take('defend'),true);
  const f=r.fight;f.next=0;f.waiting=0;f.wave=1;f.bears.length=0;
  const ram=()=>{const s=r.flight.ship;f.bears.length=0;f.bears.push({id:900+r.next++,x:s.x,y:s.y,z:s.z+1,vx:0,vy:0,vz:0,r:2,speed:0,axis:{x:0,y:1,z:0},wobble:0});};
  ram();let e=playSteps(run,.05);assert.equal(e.filter(x=>x.kind==='hit').length,1,'the first hit');
  f.bears.length=0;playSteps(run,2.3);ram();e=playSteps(run,.05);return e.some(x=>x.kind==='hit');
 };
 assert.equal(secondHit([]),true,'2.35 seconds on, the plain ship is hit again');assert.equal(secondHit(['shield_capacitor']),false,'still safe');
});

test('on foot, a shield capacitor keeps the pilot safe for 3 seconds after a guard takes a swipe, where it\'s 2 without',()=>{
 const after=fitted=>{
  const run=fittedRun(fitted,'corvane'),r=run.state;assert.equal(run.take('land'),true);
  const f=r.fight,b=f.beacon,s=r.flight.ship;
  Object.assign(s,{x:b.x+b.nx*12,y:b.y+b.ny*12,z:b.z+b.nz*12,vx:-b.nx*60,vy:-b.ny*60,vz:-b.nz*60});
  s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(-b.ny)));
  for(let i=0;i<200&&f.phase==='beacon';i++)run.step(.016,{thrust:true});
  for(let i=0;i<1000&&f.phase!=='ground';i++)run.step(1/60,{});assert.equal(f.phase,'ground');
  f.nextStrike=null;f.weather.push=0;f.pack.next=Infinity;f.perks.guard=true;
  const w=f.walker,x=w.x+Math.sin(w.yaw)*(Ground.PROWL.reach+.05),z=w.z-Math.cos(w.yaw)*(Ground.PROWL.reach+.05);
  f.pack.bears.push({id:r.next++,bear:true,x,y:Ground.height(f.valley,x,z),z,vx:0,vz:0,yaw:0,dazed:0,turned:false,bound:0,round:0,side:0});f.pack.come++;
  const e=[];for(let i=0;i<4&&!e.length;i++){run.step(1/60,{});e.push(...r.events.filter(x=>x.kind==='guarded'));}
  assert.equal(e.length,1,'the guard took the swipe');return r.safe;
 };
 const plain=after([]),kept=after(['shield_capacitor']);
 assert.ok(plain>1.9&&plain<=2,'plain: '+plain);assert.ok(kept>2.9&&kept<=3,'with the capacitor: '+kept);
});
