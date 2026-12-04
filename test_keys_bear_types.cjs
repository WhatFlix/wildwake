// Gemini's bear types in Wildwake (docs/WILDWAKE.md, "Bears"; static/keys/fight.js): in a defence's waves after
// the first, a Grizzly from a severe storm rears up then charges, a Panda from level 3 splits into two cubs when turned,
// and a Polar from a tempest phases out, a ring round it, and lasers pass through it then. By the storm's size only.
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js');

const coin=(id,rank,change,home)=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home});
// A labelled, made-up snapshot: the core stormy (7%), Elthera breezy (-3%), Sunmere a tempest (-25%).
const snapshot=(sign=1)=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,sign*7,null),coin('elthera',2,sign*-3,'glass-verge'),coin('sunmere',4,sign*-25,'starherd-reach'),coin('dellin',6,sign*.5,'glass-verge')]});
const steps=(run,seconds,input={},dt=.016)=>{const events=[];for(let t=0;t<seconds-1e-9;t+=dt){run.step(dt,typeof input==='function'?input():input);events.push(...run.state.events);}return events;};
const defence=(sign=1,seed=77)=>{const run=Fight.createRun({galaxy:World.build(snapshot(sign),5),seed});assert.equal(run.take('defend'),true);return run;};
// A bear of a type, held where the test puts it, ahead of the ship, in the fight under way.
function bearAt(run,type,ahead,{t0=run.state.time,side=0}={}){
 const s=run.state.flight.ship,f=Rules.forward(s.yaw,s.pitch),right={x:Math.cos(s.yaw),y:0,z:Math.sin(s.yaw)};
 const b={id:900+run.state.fight.bears.length,x:s.x+f.x*ahead+right.x*side,y:s.y+f.y*ahead,z:s.z+f.z*ahead+right.z*side,
  vx:0,vy:0,vz:0,r:2,speed:0,axis:{x:0,y:1,z:0},wobble:0,type,t0,hunter:false,cargo:null};
 run.state.fight.bears.push(b);return b;
}
const hold=f=>{f.next=0;f.waiting=0;f.wave=1;f.bears.length=0;};

test('the types come by the storm\'s size only, in waves after the first: a Grizzly from level 2, a Panda from 3, a Polar at 4',()=>{
 const count=(level,wave)=>{const n={bear:0,grizzly:0,panda:0,polar:0};for(let id=1;id<=4000;id++)n[Fight.typeOf(level,12345,id,wave)]++;return n;};
 for(let level=0;level<=4;level++)assert.deepEqual(count(level,1),{bear:4000,grizzly:0,panda:0,polar:0},'no types in the first wave');
 assert.deepEqual(count(1,3),{bear:4000,grizzly:0,panda:0,polar:0},'a breezy world has bears only');
 const two=count(2,2),three=count(3,2),four=count(4,2);
 assert.ok(two.grizzly>800&&two.grizzly<1200&&!two.panda&&!two.polar,JSON.stringify(two));
 assert.ok(three.grizzly>800&&three.panda>600&&three.panda<1000&&!three.polar,JSON.stringify(three));
 assert.ok(four.grizzly>800&&four.panda>600&&four.polar>600&&four.polar<1000&&four.bear>1200,JSON.stringify(four));
 // The same mission's seed and bear always give the same type.
 assert.equal(Fight.typeOf(4,99,7,3),Fight.typeOf(4,99,7,3));
});

test('a real tempest defence brings each type, says the first of each once, and the same run with every coin\'s move flipped brings the same bears',()=>{
 const fly=sign=>{const g=World.build(snapshot(sign),5),run=Fight.createRun({galaxy:g,seed:77,at:g.systems.findIndex(s=>s.id==='sunmere')});
  assert.equal(run.state.flight.galaxy.systems[run.state.flight.system].storm.level,4);assert.equal(run.take('defend'),true);
  const f=run.state.fight,seen=[],events=[];
  // Clear each wave as it comes, so the waves go by: every bear there is turned to a bull at once.
  for(let i=0;i<4000&&run.state.fight===f;i++){run.step(.05,{});events.push(...run.state.events);
   for(const b of f.bears){if(!seen.some(s=>s.id===b.id))seen.push({id:b.id,type:b.type});}
   f.bears.length=0;}
  return {types:seen.map(s=>s.type),said:events.filter(e=>e.kind==='newbear').map(e=>e.type)};};
 const up=fly(1),down=fly(-1);
 assert.deepEqual(up,down,'size, not direction');
 for(const t of ['grizzly','panda','polar'])assert.ok(up.types.includes(t),t+' in '+up.types.join(','));
 assert.deepEqual([...up.said].sort(),['grizzly','panda','polar']);
});

test('a Grizzly goes as any bear, then rears up, all but still, saying so once, then charges at more than twice its pace; the same at any frame rate',()=>{
 const G=Fight.TYPES.grizzly,cycle=G.calm+G.rear+G.dash;
 const play=dt=>{const run=defence();const f=run.state.fight;hold(f);f.world={...f.world,x:5000,y:0,z:5000};
  const b=bearAt(run,'grizzly',300,{t0:run.state.time});b.speed=10;
  const at=k=>{const rounds=Math.floor(k/cycle),x=k-rounds*cycle;return x<G.calm?'calm':x<G.calm+G.rear?'rear':'dash';};
  const seen={calm:0,rear:Infinity,dash:0},events=[];
  for(let t=0;t<cycle*2-1e-9;t+=dt){const was={x:b.x,y:b.y,z:b.z},mid=run.state.time+dt/2-b.t0;run.step(dt,{});events.push(...run.state.events);
   const v=Math.hypot(b.x-was.x,b.y-was.y,b.z-was.z)/dt,phase=at(mid);
   // Its pace as any bear: just before the first rearing. Rearing: the slowest it gets. Charging: the fastest.
   if(phase==='calm'&&mid<G.calm&&mid>G.calm-.3)seen.calm=Math.max(seen.calm,v);
   if(phase==='rear')seen.rear=Math.min(seen.rear,v);if(phase==='dash')seen.dash=Math.max(seen.dash,v);}
  return {rears:events.filter(e=>e.kind==='rear').length,...seen};};
 for(const dt of [.016,.05]){const p=play(dt);
  assert.equal(p.rears,2,'rears once a round, '+dt);assert.ok(p.rear<p.calm*.5,JSON.stringify(p));assert.ok(p.dash>p.calm*2,JSON.stringify(p));}
});

test('a Polar out of phase lets lasers through, and isn\'t locked on to; in phase it\'s turned like any bear',()=>{
 const P=Fight.TYPES.polar;
 // Out of phase now and for the next second.
 let run=defence();hold(run.state.fight);const now=run.state.time;
 let b=bearAt(run,'polar',40,{t0:now-P.solid-.05});
 let events=steps(run,.02,{fire:true}).concat(steps(run,.7));
 assert.equal(events.filter(e=>e.kind==='bull').length,0,'passed through');assert.equal(events.find(e=>e.kind==='fire').locked,null,'not locked on');
 assert.ok(run.state.fight.bears.includes(b));
 // In phase: turned.
 run=defence();hold(run.state.fight);b=bearAt(run,'polar',40,{t0:run.state.time});
 events=steps(run,.02,{fire:true}).concat(steps(run,.7));
 assert.equal(events.filter(e=>e.kind==='bull').length,1);assert.equal(events.find(e=>e.kind==='fire').locked,b.id);
});

test('a Panda turned splits into two cubs, smaller and quicker, for no points itself; each cub is a bull with the points',()=>{
 const run=defence();const f=run.state.fight;hold(f);const b=bearAt(run,'panda',40);b.speed=4;
 const score=run.state.score;let events=steps(run,.02,{fire:true}).concat(steps(run,.3));
 const split=events.find(e=>e.kind==='split');assert.ok(split);assert.equal(split.bear,b.id);assert.equal(split.cubs.length,2);
 assert.equal(events.filter(e=>e.kind==='bull').length,0);assert.equal(run.state.score,score);
 const cubs=f.bears.filter(c=>split.cubs.includes(c.id));assert.equal(cubs.length,2);
 for(const c of cubs){assert.equal(c.type,'cub');assert.ok(Math.abs(c.r-b.r*Fight.TYPES.panda.size)<1e-9);assert.ok(Math.abs(c.speed-b.speed*Fight.TYPES.panda.quick)<1e-9);}
 // The cubs are bears like any other: turned, each scores a bull.
 for(const c of cubs){c.speed=0;c.vx=c.vy=c.vz=0;}
 const s=run.state.flight.ship;
 for(const c of [...cubs]){const dx=c.x-s.x,dy=c.y-s.y,dz=c.z-s.z,d=Math.hypot(dx,dy,dz);s.yaw=Math.atan2(dx,-dz);s.pitch=Math.asin(dy/d);
  events=steps(run,.02,{fire:true}).concat(steps(run,.5));assert.equal(events.filter(e=>e.kind==='bull').length,1);}
 assert.equal(f.bears.length,0);assert.ok(run.state.score>score);
});

// Codex on #463: a wave's bears and every Panda's cubs are all drawn, so no bear is moving and taking shields unseen.
// A wave has at most BEAR.most bears and each split adds one, so the scene must draw twice that.
test('the scene draws every bear a wave can have alive at once, with every Panda in it split',()=>{
 const source=require('node:fs').readFileSync('./static/keys/scene.js','utf8'),most=Number((source.match(/\bMAX_BEARS=(\d+)/)||[])[1]);
 const P=Fight.TYPES.panda;
 assert.ok(most>=Fight.BEAR.most*P.cubs,`MAX_BEARS ${most} for a wave of ${Fight.BEAR.most} that can all split`);
});

// Codex on #463: a Panda split partway through a frame leaves its cubs where it was at that moment, not where it ends
// the frame, so they can't reach the world before they're born. A world on its last two pieces of shield, a Panda coming
// in fast that a laser splits 5 ms into the frame, and another bear a laser turns 10 ms in: the other bear is turned,
// then the cubs reach the world, at any frame rate.
test('a Panda split partway through a frame leaves its cubs where it was then, so they reach the world only after they\'re born',()=>{
 const play=dt=>{const run=defence(),r=run.state,f=r.fight;hold(f);f.shield=2;
  const w=f.world,s=r.flight.ship;Object.assign(s,{x:w.x,y:w.y+400,z:w.z,vx:0,vy:0,vz:0});
  const gap=w.r+2*.6+.6,start={x:w.x+gap,y:w.y,z:w.z};
  const p={id:950,...start,fx:start.x,fy:start.y,fz:start.z,vx:-40,vy:0,vz:0,r:2,speed:40,axis:{x:0,y:1,z:0},wobble:0,type:'panda',t0:r.time,hunter:false,cargo:null};
  const o={id:951,x:w.x+gap,y:w.y+30,z:w.z+30,vx:0,vy:0,vz:0,r:2,speed:0,axis:{x:0,y:1,z:0},wobble:0,type:'bear',t0:r.time,hunter:false,cargo:null};
  o.fx=o.x;o.fy=o.y;o.fz=o.z;f.bears.push(p,o);
  // One laser down onto the Panda, meeting it 5 ms in; one at the other bear, meeting it 10 ms in.
  const laser=(at,dist)=>({x:at.x,y:at.y+dist,z:at.z,px:at.x,py:at.y+dist,pz:at.z,vx:0,vy:-Fight.LASER.speed,vz:0,life:.6,run:0});
  r.lasers.push(laser({x:start.x-.2,y:start.y,z:start.z},2.9+Fight.LASER.speed*.005),laser(o,2.9+Fight.LASER.speed*.01));
  const events=[];for(let t=0;t<.06-1e-9;t+=dt){run.step(dt,{});events.push(...r.events.filter(e=>['split','bull','landed','overrun'].includes(e.kind)).map(e=>e.kind));}
  return events;};
 const long=play(.05),short=play(.005);
 assert.deepEqual(short,['split','bull','landed','landed','overrun'],'short frames: '+short.join(','));
 assert.deepEqual(long,short,'long frames: '+long.join(','));
});
