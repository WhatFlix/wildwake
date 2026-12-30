// The Hush in space (docs/PLAN.md, "The aliens: the Hush"; static/keys/fight.js and missions.js): one system a run,
// uncharted if there is one, is quietened and offers the shoal. Their glass rings at one of three notes when the
// Taurus's light strikes it.
// First contact is hearing every note; from then on a ringing shard struck again shatters and sets those near it
// ringing. A shard's touch grows crystal that slows the ship; a darting one takes a shield. Pure and seeded.
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js'),Missions=require('./static/keys/missions.js');

const coin=(id,rank,change,home)=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home});
// A made-up snapshot: the core stormy, Elthera breezy, and Veil with no reading at all, so uncharted.
const snapshot=(veil=null)=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('veil',3,veil,'glass-verge'),coin('dellin',6,.5,'glass-verge')]});
const galaxy=(veil=null)=>World.build(snapshot(veil),5);
const quiet=g=>g.systems.findIndex(s=>s.id==='veil');
const steps=(run,seconds,input={},dt=.016)=>{const events=[];for(let t=0;t<seconds-1e-9;t+=dt){run.step(dt,input);events.push(...run.state.events);}return events;};
const shoalRun=(opts={})=>{const g=galaxy(),run=Fight.createRun({galaxy:g,seed:77,at:quiet(g),...opts});assert.equal(run.take('shoal'),true);clock=()=>run.state.time;return run;};
// Hold the shoal off, and put one shard of a note dead ahead of the ship, still.
// Still, and at the start of its round, so it keeps with its shoal for the next five seconds.
let clock=()=>0;
const calm=b=>Object.assign(b,{speed:0,vx:0,vy:0,vz:0,t0:clock()});
function ahead(run,note,dist=40,side=0){
 const f=run.state.fight,s=run.state.flight.ship,d=Rules.forward(s.yaw,s.pitch),right={x:Math.cos(s.yaw),y:0,z:Math.sin(s.yaw)};
 const b=f.bears.find(o=>o.note===note&&!o.placed);
 Object.assign(calm(b),{placed:true,x:s.x+d.x*dist+right.x*side,y:s.y+d.y*dist,z:s.z+d.z*dist+right.z*side});b.fx=b.x;b.fy=b.y;b.fz=b.z;return b;
}
const away=run=>{const s=run.state.flight.ship;for(const b of run.state.fight.bears)if(!b.placed){Object.assign(calm(b),{x:s.x+400+b.id*9,y:s.y+300,z:s.z-400});b.fx=b.x;b.fy=b.y;b.fz=b.z;}};
const shot=(run,seconds=1.2)=>{const e=steps(run,.05,{fire:true});return e.concat(steps(run,seconds));};

test('one system a run is quietened, an uncharted one first, the same for the same seed, and only it offers the shoal',()=>{
 const g=galaxy();assert.equal(Missions.hushWorld(g,77),'veil');assert.equal(Missions.hushWorld(g,77),Missions.hushWorld(g,77));
 // With every system read, one of those is quietened instead, but never the core. A galaxy of the core alone has none.
 assert.equal(Missions.hushWorld(galaxy(2),77),'elthera');
 assert.equal(Missions.hushWorld({systems:[g.systems[0]]},77),null);
 // Never the pilot's home, even uncharted: another is picked.
 assert.equal(Missions.hushWorld(g,77,'veil'),'elthera');
 assert.deepEqual(Fight.createRun({galaxy:g,seed:77,at:quiet(g),haul:{id:'veil',open:[]}}).state.offers,[]);
 const sys=g.systems[quiet(g)];assert.equal(sys.uncharted,true);
 assert.deepEqual(Missions.offers(sys,{hush:'veil'}),['shoal']);assert.deepEqual(Missions.offers(sys,{}),[]);
 // Its shoal dealt with, the Hush are found to have landed: the battle for its valley (test_keys_battle_mission.cjs).
 assert.deepEqual(Missions.offers(sys,{hush:'veil',done:{'shoal:veil':true}}),['battle']);
 assert.deepEqual(Missions.offers(g.systems[0],{hush:'veil'}).includes('shoal'),false);
 const run=Fight.createRun({galaxy:g,seed:77,at:quiet(g)});assert.deepEqual(run.state.offers,['shoal']);
});

test('first contact: every shard rings at its note and none shatters; hearing all three notes learns the frequency',()=>{
 const run=shoalRun(),f=run.state.fight,H=Missions.MISSIONS.shoal;
 assert.equal(f.bears.length,H.shards.first);assert.equal(f.first,true);
 assert.deepEqual([...new Set(f.bears.map(b=>b.note))].sort(),[0,1,2]);assert.ok(f.bears.every(b=>b.type==='shard'||b.type==='prism'));assert.ok(f.bears.some(b=>b.type==='prism'));
 away(run);const a=ahead(run,0);
 let e=shot(run);assert.equal(e.filter(x=>x.kind==='ring').length,1);
 assert.deepEqual(e.find(x=>x.kind==='heard'),{kind:'heard',note:0,heard:1,notes:3,score:H.heard});
 // Struck again while it rings, a shard only rings: the note isn't known yet. The same note heard twice counts once.
 e=shot(run,.3);assert.equal(e.some(x=>x.kind==='shatter'),false);assert.equal(e.some(x=>x.kind==='heard'),false);
 assert.equal(run.state.fight.bears.includes(a),true);
 Object.assign(a,{x:a.x+500});a.fx=a.x;ahead(run,1);e=shot(run);assert.equal(e.find(x=>x.kind==='heard').heard,2);
 for(const b of run.state.fight.bears)if(b.note===1&&b.placed){b.x+=500;b.fx=b.x;}
 ahead(run,2);e=shot(run);
 assert.deepEqual(e.find(x=>x.kind==='note'),{kind:'note',system:quiet(run.state.flight.galaxy),reward:H.reward.first});
 assert.equal(run.state.note,true);assert.equal(run.state.fight,null);assert.equal(run.state.done['shoal:veil'],true);
 assert.equal(run.state.score,H.heard*3+H.reward.first);assert.deepEqual(run.state.offers,['battle']);
});

test('with the note known, a ringing shard struck again shatters, sets those near it ringing, and the shoal broken pays',()=>{
 const run=shoalRun({note:true}),f=run.state.fight,H=Missions.MISSIONS.shoal;
 assert.equal(f.bears.length,H.shards.fight);assert.equal(f.first,false);
 away(run);const a=ahead(run,0),near=ahead(run,1,40,8),far=ahead(run,2,40,H.chain+30);
 let e=shot(run,.3);assert.equal(e.filter(x=>x.kind==='ring').length,1);assert.equal(e.some(x=>x.kind==='heard'),false);
 e=shot(run,.3);const s=e.find(x=>x.kind==='shatter');
 assert.equal(s.points,H.points);assert.equal(s.left,H.shards.fight-1);assert.equal(run.state.fight.bears.includes(a),false);
 // The one within reach rings now; the one beyond it doesn't.
 assert.ok(near.ringUntil>run.state.time);assert.ok(!(far.ringUntil>run.state.time));
 // Left alone, a shard stops ringing, and must be rung again.
 steps(run,H.ring+.2);assert.ok(!(near.ringUntil>run.state.time));
 // The last shard broken ends it, for the reward.
 run.state.fight.bears.splice(0,run.state.fight.bears.length,far);Object.assign(far,{placed:false});ahead(run,2);
 const before=run.state.score;shot(run,.3);e=shot(run,.3);
 assert.deepEqual(e.find(x=>x.kind==='shoaldone'),{kind:'shoaldone',system:quiet(run.state.flight.galaxy),reward:H.reward.fight,shards:H.shards.fight});
 assert.equal(run.state.fight,null);assert.ok(run.state.score>=before+H.points+H.reward.fight);
});

// A prism (the old gemini/hush-in-space branch): struck while it rings and the note isn't known, its glass wears
// thin and it splits into two darting shards; scattered long enough and close together, they recombine into a
// prism again. With the note known, a ringing prism struck again shatters clean, like a shard.
test('a prism struck while it rings without the note known wears and splits into two shards that recombine',()=>{
 const run=shoalRun(),f=run.state.fight,H=Missions.MISSIONS.shoal;
 away(run);const a=ahead(run,0);assert.equal(a.type,'prism');assert.equal(a.hp,H.prism.hp);
 // The first strike rings it; struck again while it rings, with the note still unknown, it wears and doesn't shatter.
 let e=shot(run,.3);assert.equal(e.filter(x=>x.kind==='ring').length,1);assert.equal(f.splitShards,0);
 for(let hp=a.hp-1;hp>0;hp--){e=shot(run,.3);assert.equal(a.hp,hp);assert.equal(e.some(x=>x.kind==='shatter'),false);}
 // The last hit point splits it: two darting shards where one prism was, and no shatter.
 e=shot(run,.3);assert.ok(e.find(x=>x.kind==='hushsplit'));assert.equal(f.splitShards,1);assert.equal(f.bears.includes(a),false);
 const pair=f.bears.filter(b=>b.type==='shard'&&b.split===0);
 assert.equal(pair.length,2);assert.equal(f.bears.length,H.shards.first+1);
 assert.equal(pair.every(b=>b.note===a.note&&b.hp===1),true,'the shards take the note of their prism, and a shard hit points');
 // Scattered long enough and close together, the pair drifts back into one prism again, once.
 const s=run.state.flight.ship;for(const b of pair){calm(b);Object.assign(b,{x:s.x+30+(b===pair[0]?0:2),y:s.y,z:s.z});b.fx=b.x;b.fy=b.y;b.fz=b.z;b.born=run.state.time-H.recombine.after-1;}
 const before=f.bears.length;steps(run,.05);
 assert.equal(f.recombined,1);assert.equal(f.bears.length,before-1);
 assert.equal(f.bears.filter(b=>b.type==='prism'&&b.split===1).length,1);
});

// Prisms fire refracting light lances at the ship: each charges up first, then fires.
test('prisms charge and fire refracting light lances',()=>{
 const run=shoalRun({note:true}),f=run.state.fight,H=Missions.MISSIONS.shoal;
 assert.equal(f.bears.filter(b=>b.type==='prism').length,Math.ceil(H.shards.fight/3));
 away(run);const e=steps(run,8);
 assert.ok(e.some(x=>x.kind==='lance'&&x.phase==='charge'),'a prism charges its lance');
 assert.ok(e.some(x=>x.kind==='lance'&&x.phase==='fire'),'and then fires it');
 assert.ok(Array.isArray(f.lances));
});

test("a shard's touch grows crystal that slows the ship and takes no shield; a darting shard takes one",()=>{
 const run=shoalRun(),H=Missions.MISSIONS.shoal,s=run.state.flight.ship;away(run);
 const b=ahead(run,0,1);let e=steps(run,.05);
 assert.deepEqual(e.find(x=>x.kind==='frost'),{kind:'frost',seconds:H.frost.seconds});assert.equal(run.state.shields,Fight.SHIP.shields);
 // Under crystal the ship can't pass under half its speed, however hard it thrusts; then it flakes away.
 for(const o of run.state.fight.bears){o.x=s.x+900;o.fx=o.x;}
 steps(run,2,{thrust:true,boost:true});assert.ok(Math.hypot(s.vx,s.vy,s.vz)<=Rules.FLY.top*H.frost.slow+1e-6);
 e=steps(run,H.frost.seconds);assert.equal(e.filter(x=>x.kind==='thawed').length,1);
 steps(run,3,{thrust:true});assert.ok(Math.hypot(s.vx,s.vy,s.vz)>Rules.FLY.top*H.frost.slow);
 // A shard in the dart of its round, reaching the ship, takes a shield.
 Object.assign(s,{vx:0,vy:0,vz:0});steps(run,.05);
 const d=run.state.fight.bears[0],R=H.round;Object.assign(d,{placed:false});ahead(run,d.note,1);d.t0=run.state.time-(R.calm+R.gather+.1);
 e=steps(run,.05);assert.equal(e.find(x=>x.kind==='hit').by,'lance');assert.equal(run.state.shields,Fight.SHIP.shields-1);
});

test('the shoal plays out the same for the same run, and splits into its schools and closes again',()=>{
 const play=()=>{const run=shoalRun();steps(run,12,{thrust:true});return run.state.fight.bears.map(b=>[b.x,b.y,b.z].map(v=>+v.toFixed(6)));};
 assert.deepEqual(play(),play());
 const run=shoalRun(),H=Missions.MISSIONS.shoal,spread=()=>{const f=run.state.fight.bears,s=run.state.flight.ship;
  const mean=k=>{const g=f.filter(b=>b.school===k);return {x:g.reduce((t,b)=>t+b.x,0)/g.length-s.x,z:g.reduce((t,b)=>t+b.z,0)/g.length-s.z};};
  const a=mean(0),c=mean(2);return Math.hypot(a.x-c.x,a.z-c.z);};
 steps(run,H.split.every-1);const together=spread();steps(run,H.split.every-1);const apart=spread();
 assert.ok(apart>together+10,`apart ${apart.toFixed(1)} against together ${together.toFixed(1)}`);
});

// The review of PR 12: World.own leaves a star uncharted for one quarter-hour, so the shoal used to vanish at the next
// change in the weather. Played here on Wildwake's own galaxy, with the weather changing as the page changes it.
const QUARTER=World.WEATHER_MS,NOON=Date.parse('2026-12-25T12:00:00Z');
test('once a system is quietened it stays so for the whole run, whatever its weather does, till its shoal is done',()=>{
 let charted=0;
 for(let seed=1;seed<=60;seed++){
  const at=NOON+seed*QUARTER;let g=World.build(World.own(at),seed);const id=Missions.hushWorld(g,seed);assert.ok(id,'seed '+seed);
  const index=g.systems.findIndex(s=>s.id===id),run=Fight.createRun({galaxy:g,seed,at:index});assert.ok(run.state.offers.includes('shoal'));
  for(let n=1;n<=4;n++){
   g=World.shift(g,World.own(at+n*QUARTER)).galaxy;run.setGalaxy(g);if(!g.systems[index].uncharted)charted++;
   assert.equal(run.state.hush,id);assert.ok(run.state.offers.includes('shoal'),`seed ${seed}, change ${n}`);
   assert.deepEqual(g.systems.filter(s=>Missions.offers(s,{hush:run.state.hush}).includes('shoal')).map(s=>s.id),[id]);
  }
  assert.equal(run.take('shoal'),true);assert.equal(run.state.fight.kind,'shoal');
 }
 assert.ok(charted>200,'the weather did come back over most of them: '+charted);
});

test('every run has a quietened system: an uncharted one if there is any, and never the core, a quiet port or home',()=>{
 let none=0;
 for(let seed=1;seed<=300;seed++){
  const g=World.build(World.own(NOON+seed*QUARTER),seed),open=g.systems.filter(s=>s.index!==0&&s.uncharted&&!s.port),id=Missions.hushWorld(g,seed),sys=g.systems.find(s=>s.id===id);
  assert.ok(sys&&sys.index!==0&&!sys.port,'seed '+seed);if(open.length)assert.ok(sys.uncharted);else none++;
  const other=Missions.hushWorld(g,seed,id);assert.ok(other&&other!==id);
  // Home is where the carrier waits, too, once its freighter is done and there's no Long Haul to say so.
  assert.notEqual(Fight.createRun({galaxy:g,seed,at:0,carrier:id}).state.hush,id);
 }
 assert.ok(none>0,'some of these runs start with nothing uncharted');
});
