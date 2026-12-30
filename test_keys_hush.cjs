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

// Prisms: one glass in four. Before the note is known, a prism struck while it rings wears, then splits into two shards.
const worn=run=>{const e=[];for(let i=0;i<=Missions.MISSIONS.shoal.prism.hp;i++)e.push(...shot(run,.3));return e;};
const put=(b,p)=>{Object.assign(b,p);b.fx=b.x;b.fy=b.y;b.fz=b.z;return b;};
test('the prisms come in all three notes, and each keeps its own place on the ring',()=>{
 const run=shoalRun(),prisms=run.state.fight.bears.filter(b=>b.type==='prism');
 assert.deepEqual(prisms.map(b=>b.note).sort(),[0,1,2]);assert.deepEqual(prisms.map(b=>b.school).sort(),[0,1,2]);
 steps(run,15);for(const a of prisms)for(const b of prisms)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>15,'two prisms in one place');
});

test('before the note is known, a ringing prism wears and splits in two; the halves drift back into a prism, which pays nothing again',()=>{
 const run=shoalRun(),f=run.state.fight,H=Missions.MISSIONS.shoal;away(run);const a=ahead(run,0);assert.equal(a.type,'prism');
 let e=worn(run);assert.equal(e.some(x=>x.kind==='shatter'),false);assert.equal(e.find(x=>x.kind==='hushsplit').points,H.points);
 assert.equal(run.state.score,H.heard+H.points);assert.equal(f.bears.includes(a),false);assert.equal(f.bears.length,H.shards.first+1);
 const halves=f.bears.filter(b=>b.loose!==undefined),s=run.state.flight.ship;
 assert.equal(halves.length,2);assert.equal(new Set(f.bears.map(b=>b.id)).size,f.bears.length,'nothing is in the shoal twice');assert.ok(halves.every(b=>b.type==='shard'&&b.note===a.note));
 // Apart and out of the snap's reach, they close the gap themselves, but not before their time.
 halves.forEach((b,i)=>put(b,{x:s.x+60+i*24,y:s.y+40,z:s.z,vx:0,vy:0,vz:0,loose:run.state.time}));
 steps(run,H.recombine.after-.5);assert.equal(f.recombined,0);
 e=steps(run,6);assert.equal(e.filter(x=>x.kind==='recombined').length,1);assert.equal(f.recombined,1);assert.equal(f.bears.length,H.shards.first);
 // Split again, the same prism pays nothing, so there are no points to farm.
 const again=f.bears.find(b=>b.regrown),before=run.state.score;for(const b of f.bears)b.placed=b!==again;ahead(run,0);
 e=worn(run);assert.equal(e.find(x=>x.kind==='hushsplit').points,0);assert.equal(run.state.score,before);
});

test('with the note known, a ringing prism struck again shatters clean and never splits',()=>{
 const run=shoalRun({note:true}),f=run.state.fight;away(run);const a=ahead(run,0);assert.equal(a.type,'prism');
 const e=shot(run,.3).concat(shot(run,.3));assert.equal(e.filter(x=>x.kind==='shatter').length,1);assert.equal(e.some(x=>x.kind==='hushsplit'),false);
 assert.equal(f.bears.includes(a),false);assert.equal(f.splits,0);
});

// A prism's lance bends on its way, holds its aim before it fires, and grows crystal over a ship that stays in it.
const lancer=(dist=50)=>{const run=shoalRun(),f=run.state.fight;away(run);const b=ahead(run,0,dist);
 for(const o of f.bears)if(o.type==='prism')o.nextLance=o===b?0:Infinity;return {run,f,b,L:Missions.MISSIONS.shoal.lance};};
test('a prism in range charges a lance that bends off the line, then fires, and one that hits grows crystal and takes no shield',()=>{
 const {run,f,b,L}=lancer(),s=run.state.flight.ship;let e=steps(run,.05);
 assert.deepEqual(e.filter(x=>x.kind==='lance'),[{kind:'lance',fire:false,first:true}]);
 const l=f.lances[0],one=[l.bend.x-l.from.x,l.bend.y-l.from.y,l.bend.z-l.from.z],two=[l.to.x-l.bend.x,l.to.y-l.bend.y,l.to.z-l.bend.z],dot=one.reduce((t,v,i)=>t+v*two[i],0)/Math.hypot(...one)/Math.hypot(...two);
 assert.ok(dot<.99,'it bends');assert.equal(run.state.frost>0,false);
 b.nextLance=Infinity;Object.assign(s,{vx:0,vy:0,vz:0});e=steps(run,L.charge+L.fire+.1);
 assert.equal(e.filter(x=>x.kind==='lance'&&x.fire).length,1);assert.equal(e.filter(x=>x.kind==='frost'&&x.by==='lance').length,1);
 assert.equal(run.state.shields,Fight.SHIP.shields);assert.equal(f.lances.length,0);
});
test('a lance bends through other glass when some is in the way of it',()=>{
 const {run,f}=lancer(),o=f.bears.find(b=>b.type==='shard'),s=run.state.flight.ship,d=Rules.forward(s.yaw,s.pitch);
 put(calm(o),{x:s.x+d.x*25+12,y:s.y+d.y*25,z:s.z+d.z*25});steps(run,.02);
 assert.equal(f.lances[0].bend.shard,o.id);
});
test('a lance can be slipped once its aim holds, spares a ship that is safe, and none comes from out of range, a ringing prism or a broken one',()=>{
 let {run,f,b,L}=lancer(),s=run.state.flight.ship;steps(run,.02);b.nextLance=Infinity;
 steps(run,L.charge-L.hold+.1);s.y+=20;assert.equal(steps(run,L.hold+L.fire).some(x=>x.kind==='frost'),false,'slipped');
 ({run,f,b,L}=lancer());steps(run,.02);b.nextLance=Infinity;run.state.safe=9;assert.equal(steps(run,L.charge+L.fire+.1).some(x=>x.kind==='frost'),false,'safe');
 ({run,f,b,L}=lancer(L.range+20));steps(run,.05);assert.equal(f.lances.length,0,'out of range');
 ({run,f,b,L}=lancer());b.ringUntil=run.state.time+1;steps(run,.05);assert.equal(f.lances.length,0,'ringing');
 ({run,f,b,L}=lancer());steps(run,.02);assert.equal(f.lances.length,1);f.bears.splice(f.bears.indexOf(b),1);
 assert.equal(steps(run,L.charge+L.fire).some(x=>x.kind==='lance'&&x.fire),false,'broken');
});

test("a shard's touch grows crystal that slows the ship and takes no shield; a darting shard takes one",()=>{
 const run=shoalRun(),H=Missions.MISSIONS.shoal,s=run.state.flight.ship;away(run);
 const b=ahead(run,1,1);assert.equal(b.type,'shard');let e=steps(run,.05);
 assert.deepEqual(e.find(x=>x.kind==='frost'),{kind:'frost',seconds:H.frost.seconds});assert.equal(run.state.shields,Fight.SHIP.shields);
 // Under crystal the ship can't pass under half its speed, however hard it thrusts; then it flakes away.
 for(const o of run.state.fight.bears){o.x=s.x+900;o.fx=o.x;}
 steps(run,2,{thrust:true,boost:true});assert.ok(Math.hypot(s.vx,s.vy,s.vz)<=Rules.FLY.top*H.frost.slow+1e-6);
 e=steps(run,H.frost.seconds);assert.equal(e.filter(x=>x.kind==='thawed').length,1);
 steps(run,3,{thrust:true});assert.ok(Math.hypot(s.vx,s.vy,s.vz)>Rules.FLY.top*H.frost.slow);
 // A shard in the dart of its round, reaching the ship, takes a shield.
 Object.assign(s,{vx:0,vy:0,vz:0});steps(run,.05);
 const d=run.state.fight.bears.find(o=>o.type==='shard'),R=H.round;Object.assign(d,{placed:false});ahead(run,d.note,1);d.t0=run.state.time-(R.calm+R.gather+.1);
 e=steps(run,.05);assert.equal(e.find(x=>x.kind==='hit').by,'lance');assert.equal(run.state.shields,Fight.SHIP.shields-1);
});

test('the shoal plays out the same for the same run, and splits into its schools and closes again',()=>{
 const play=()=>{const run=shoalRun();steps(run,12,{thrust:true});return run.state.fight.bears.map(b=>[b.x,b.y,b.z].map(v=>+v.toFixed(6)));};
 assert.deepEqual(play(),play());
 const run=shoalRun(),H=Missions.MISSIONS.shoal,spread=()=>{const f=run.state.fight.bears,s=run.state.flight.ship;
  const mean=k=>{const g=f.filter(b=>b.school===k&&b.type==='shard');return {x:g.reduce((t,b)=>t+b.x,0)/g.length-s.x,z:g.reduce((t,b)=>t+b.z,0)/g.length-s.z};};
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
