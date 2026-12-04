// Fighting in Wildwake (static/keys/fight.js), without a browser: only a storm brings bears, a laser turns a bear
// into a bull with Bearfall's points and combos, it locks on near the nose, bears that reach the ship or the world take
// their shields, clearing every wave defends the world, a quiet port repairs the ship, and the same run flown the same
// way scores the same whichever way every coin moved.
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js');

const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
// A labelled, made-up snapshot: the core is stormy (7%), Elthera breezy, Harbren a quiet port, Sunmere a tempest, Brindle
// uncharted and Dellin calm.
function snapshot(sign=1){
 return {fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
  coins:[coin('corvane',1,sign*7,null),coin('elthera',2,sign*-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),
   coin('sunmere',4,sign*-25,'starherd-reach'),coin('brindle',5,null,'starherd-reach'),coin('dellin',6,sign*.5,'glass-verge')]};
}
const at=(run,id)=>run.state.flight.galaxy.systems.findIndex(s=>s.id===id);
// A run at the core, with its defence taken: the core is stormy, so it offers one.
const newRun=(sign=1,seed=77)=>{const run=Fight.createRun({galaxy:World.build(snapshot(sign),5),seed});assert.equal(run.take('defend'),true);return run;};
const steps=(run,seconds,input={},dt=.016)=>{const events=[];for(let t=0;t<seconds-1e-9;t+=dt){run.step(dt,typeof input==='function'?input():input);events.push(...run.state.events);}return events;};
// Jump along the lanes to a system, the shortest way.
function goTo(run,index){
 const g=run.state.flight.galaxy,from=run.state.flight.system,prev=new Map([[from,null]]),todo=[from];
 while(todo.length){const i=todo.shift();for(const n of World.neighbours(g,i))if(!prev.has(n)){prev.set(n,i);todo.push(n);}}
 const path=[];for(let i=index;i!==from;i=prev.get(i))path.unshift(i);
 for(const hop of path){assert.equal(run.target(hop),true);assert.equal(run.jump(),true);for(let k=0;k<400&&run.state.flight.jump;k++)run.step(.016,{});}
 assert.equal(run.state.flight.system,index);
}
// A bear held still where the test puts it, so a shot can be aimed at it.
function bearAt(run,ahead,side=0,up=0){
 const s=run.state.flight.ship,f=Rules.forward(s.yaw,s.pitch),right={x:Math.cos(s.yaw),y:0,z:Math.sin(s.yaw)};
 const b={id:900+run.state.fight.bears.length,x:s.x+f.x*ahead+right.x*side,y:s.y+f.y*ahead+up,z:s.z+f.z*ahead+right.z*side,
  vx:0,vy:0,vz:0,r:2,speed:0,axis:{x:0,y:1,z:0},wobble:0};
 run.state.fight.bears.push(b);return b;
}
// Hold a fight still: no more bears come in until the test has had its shot.
const hold=f=>{f.next=0;f.waiting=0;f.wave=1;f.bears.length=0;};
const shoot=run=>{const events=steps(run,.02,{fire:true});return events.concat(steps(run,.7));};
// Fly a fight the way a good player might: face the nearest bear and fire.
function autopilot(run){
 return ()=>{
  const s=run.state.flight.ship,f=run.state.fight;if(!f||!f.bears.length)return {};
  let best=null,bd=Infinity;for(const b of f.bears){const d=Math.hypot(b.x-s.x,b.y-s.y,b.z-s.z);if(d<bd){bd=d;best=b;}}
  const dx=best.x-s.x,dy=best.y-s.y,dz=best.z-s.z,d=Math.hypot(dx,dy,dz)||1;
  s.yaw=Math.atan2(dx,-dz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(dy/d)));return {fire:true};
 };
}

test('only a storm brings bears: breezy and stormier worlds have a fight; calm worlds, quiet ports and uncharted systems have none',()=>{
 const g=World.build(snapshot(),5),by=id=>g.systems.find(s=>s.id===id);
 assert.deepEqual(['corvane','elthera','sunmere','harbren','brindle','dellin'].map(id=>Fight.fightable(by(id))),[true,true,true,false,false,false]);
 // The waves, bears and bonus on offer at each storm level, as docs/WILDWAKE.md sets them out.
 assert.deepEqual([1,2,3,4].map(Fight.offer),[
  {waves:2,bears:[4,5],bonus:250},{waves:3,bears:[5,6,7],bonus:500},{waves:4,bears:[6,7,8,9],bonus:750},{waves:5,bears:[7,8,9,10,11],bonus:1000}]);
 for(let level=1;level<4;level++)assert.ok(Fight.speedOf(level+1,1)>Fight.speedOf(level,1));
 const run=newRun(),f=run.state.fight;
 assert.deepEqual({system:f.system,level:f.level,waves:f.waves,flavour:f.flavour,shield:f.shield},{system:0,level:2,waves:3,flavour:'stampede',shield:5});
 goTo(run,at(run,'dellin'));assert.equal(run.state.fight,null);
});

test('a laser turns a bear into a bull, scored as Bearfall scores: 100 times the combo, 4× at most, and 50 more for a long shot',()=>{
 const run=newRun(),r=run.state;hold(r.fight);
 const scored=[];
 for(let i=0;i<5;i++){bearAt(run,20);for(const e of shoot(run))if(e.kind==='bull')scored.push([e.points,e.combo,e.long]);}
 // Each within a second and a half of the last: 1×, 2×, 3×, then 4× at most.
 assert.deepEqual(scored,[[100,1,false],[200,2,false],[300,3,false],[400,4,false],[400,4,false]]);
 assert.equal(r.score,1400);assert.equal(r.turned,5);assert.equal(r.bulls.length>0,true);
 // A longer gap starts the combo again; a shot that has flown 70 units or more is a long shot, and the combo doesn't
 // multiply its 50.
 steps(run,1.6);assert.equal(r.combo,1);
 bearAt(run,100);let bull=shoot(run).find(e=>e.kind==='bull');assert.deepEqual([bull.points,bull.combo,bull.long],[150,1,true]);
 bearAt(run,100);bull=shoot(run).find(e=>e.kind==='bull');assert.deepEqual([bull.points,bull.combo,bull.long],[250,2,true]);
 assert.equal(r.score,1800);
 // Its points rise where it was hit, and a bull runs off and is gone in a few seconds.
 steps(run,3);assert.equal(r.bulls.length,0);assert.equal(r.pops.length,0);
});

test('a shot that passes two bears turns the one it reaches first, not the one whose middle it passes first',()=>{
 const run=newRun(),r=run.state;hold(r.fight);
 const s=r.flight.ship,f=Rules.forward(s.yaw,s.pitch),right={x:Math.cos(s.yaw),y:0,z:Math.sin(s.yaw)},n=Fight.LASER.nose;
 const at=(along,side,id)=>({id,x:s.x+f.x*(n+along)+right.x*side,y:s.y+f.y*(n+along),z:s.z+f.z*(n+along)+right.z*side,vx:0,vy:0,vz:0,r:2,speed:0,axis:{x:0,y:1,z:0},wobble:0});
 // With the lock's reach of 0.9, the shot enters the first bear's reach about 5.46 units out and the second's about 4.52.
 r.fight.bears.push(at(6,2.85,801),at(7,-1.5,802));
 const nose={x:s.x+f.x*n,y:s.y+f.y*n,z:s.z+f.z*n};
 r.lasers.push({...nose,px:nose.x,py:nose.y,pz:nose.z,vx:f.x*Fight.LASER.speed,vy:f.y*Fight.LASER.speed,vz:f.z*Fight.LASER.speed,life:Fight.LASER.life,run:0});
 run.step(.05,{});
 assert.deepEqual(r.fight.bears.map(b=>b.id),[801]);assert.equal(r.turned,1);
});

test('a long shot is measured to where the laser met the bear, so the frame rate never changes the points',()=>{
 const points=(ahead,dt)=>{
  const run=newRun(),r=run.state;hold(r.fight);bearAt(run,ahead);
  for(let t=0;t<.8&&!r.turned;t+=dt)run.step(dt,{fire:true});
  return r.score;};
 // 71 units from the ship is under 70 from the nose to the bear's reach: not a long shot, at any frame rate.
 assert.deepEqual([.05,.033,.016].map(dt=>points(71,dt)),[100,100,100]);
 // 80 units out is a long shot at any frame rate.
 assert.deepEqual([.05,.033,.016].map(dt=>points(80,dt)),[150,150,150]);
});

test('a laser locks on to a bear near the nose and leads it, and goes straight past one outside the lock',()=>{
 const run=newRun(),r=run.state;hold(r.fight);
 // About 8 degrees off the nose and drifting sideways: locked on, and hit.
 const near=bearAt(run,50,7);near.vx=6;near.vz=0;
 let events=steps(run,.02,{fire:true});assert.equal(events.find(e=>e.kind==='fire').locked,near.id);
 events=events.concat(steps(run,.5));assert.ok(events.some(e=>e.kind==='bull'));assert.equal(r.fight.bears.length,0);
 steps(run,.3);
 // About 30 degrees off: no lock, and the shot misses.
 const wide=bearAt(run,40,23);
 events=steps(run,.02,{fire:true});assert.equal(events.find(e=>e.kind==='fire').locked,null);
 events=events.concat(steps(run,.7));assert.ok(!events.some(e=>e.kind==='bull'));assert.ok(r.fight.bears.includes(wide));
});

test('a bear that reaches the ship takes a shield and ends the combo; the ship is safe for two seconds; with the last shield the run is over',()=>{
 const run=newRun(),r=run.state;hold(r.fight);
 bearAt(run,20);shoot(run);assert.equal(r.combo,1);bearAt(run,20);shoot(run);assert.equal(r.combo,2);
 const ram=()=>{const s=r.flight.ship,b=bearAt(run,0);b.x=s.x;b.y=s.y;b.z=s.z+1;return b;};
 ram();let events=steps(run,.05);
 assert.deepEqual(events.filter(e=>e.kind==='hit'),[{kind:'hit',shields:2}]);assert.equal(r.combo,1);assert.ok(r.safe>1.9);
 // While it's safe, another bear on the ship does nothing.
 r.fight.bears.length=0;ram();events=steps(run,1);assert.ok(!events.some(e=>e.kind==='hit'));assert.equal(r.shields,2);
 r.fight.bears.length=0;steps(run,1.1);ram();steps(run,.05);assert.equal(r.shields,1);
 r.fight.bears.length=0;steps(run,2.1);ram();events=steps(run,.05);
 assert.equal(r.shields,0);assert.equal(r.over,true);
 assert.deepEqual(events.find(e=>e.kind==='over'),{kind:'over',score:300,turned:2,defended:0});
 // Nothing moves after the end.
 const held=JSON.stringify(r);steps(run,2,{thrust:true,fire:true,left:true});assert.equal(JSON.stringify(r),held);
});

test('a laser\'s range is the same at any frame rate: it flies only as far as its life allows',()=>{
 const points=(ahead,dt)=>{
  const run=newRun(),r=run.state;hold(r.fight);bearAt(run,ahead);
  run.step(dt,{fire:true});for(let t=dt;t<1;t+=dt)run.step(dt,{});
  return r.score;};
 const range=Fight.LASER.speed*Fight.LASER.life;assert.equal(range,156);
 // 165 units from the ship is beyond the laser's reach at any frame rate; 150 is within it, and a long shot.
 assert.deepEqual([.05,.033,.016].map(dt=>points(165,dt)),[0,0,0]);
 assert.deepEqual([.05,.033,.016].map(dt=>points(150,dt)),[150,150,150]);
});

test('a shot meets a moving bear where both were during the step, so a bear sliding clear can\'t dodge a hit that landed',()=>{
 const points=dt=>{
  const run=newRun(),r=run.state,s=r.flight.ship;hold(r.fight);
  const b=bearAt(run,4.6,2.5),right={x:Math.cos(s.yaw),y:0,z:Math.sin(s.yaw)};b.vx=right.x*20;b.vz=right.z*20;
  run.step(dt,{fire:true});for(let t=dt;t<.5;t+=dt)run.step(dt,{});
  return r.score;};
 assert.deepEqual([.05,.033,.016].map(points),[100,100,100]);
});

test('the combo window is measured between the moments two bears were hit, whatever the frame rate',()=>{
 // A shot at a bear 20 units out at once, and one at a second bear 1.4 seconds later. Its distance sets the gap
 // between the two hits: 1.49 seconds (inside the 1.5-second window) or 1.51 (outside it).
 const second=(far,dt)=>{
  const run=newRun(),r=run.state;hold(r.fight);bearAt(run,20);bearAt(run,far);const later=Math.round(1.4/dt);let got=null;
  for(let i=0;i<later+40;i++){run.step(dt,{fire:i===0||i===later});for(const e of r.events)if(e.kind==='bull'&&e.points!==undefined&&r.turned===2&&got===null)got=e.combo;}
  return got;};
 const reach=Fight.LASER.nose+2+Fight.LASER.assist,gap=g=>reach+(20-reach)+(g-1.4)*Fight.LASER.speed;
 assert.deepEqual([.05,.035,.02,.01].map(dt=>second(gap(1.49),dt)),[2,2,2,2]);
 assert.deepEqual([.05,.035,.02,.01].map(dt=>second(gap(1.51),dt)),[1,1,1,1]);
});

test('hits in the same step are scored in the order they happened, so the combo is the same at any frame rate',()=>{
 // Two lasers side by side, the first listed aimed at a bear 10 units out and the second at one 5 units out, so the
 // second laser's hit comes first. The bull before them was 1.495 seconds before that first hit, on a 2x combo.
 const points=dt=>{
  const run=newRun(),r=run.state,s=r.flight.ship;hold(r.fight);s.y+=200;
  const f=Rules.forward(s.yaw,s.pitch),right={x:Math.cos(s.yaw),y:0,z:Math.sin(s.yaw)},v=Fight.LASER.speed;
  const laser=side=>({x:s.x+right.x*side,y:s.y,z:s.z+right.z*side,px:0,py:0,pz:0,vx:f.x*v,vy:f.y*v,vz:f.z*v,life:Fight.LASER.life,run:0});
  const bear=(along,side,id)=>({id,x:s.x+f.x*along+right.x*side,y:s.y+f.y*along,z:s.z+f.z*along+right.z*side,vx:0,vy:0,vz:0,r:2,speed:0,axis:{x:0,y:1,z:0},wobble:0});
  r.lasers.push(laser(-10),laser(10));r.fight.bears.push(bear(10,-10,701),bear(5,10,702));
  const reach=2+Fight.LASER.assist,first=r.time+(5-reach)/v;r.combo=2;r.lastHit=first-1.495;
  for(let i=0;i<20&&r.turned<2;i++)run.step(dt,{});
  return [r.turned,r.score];};
 // 300 for the first (3x), 400 for the second (4x), at any frame rate.
 assert.deepEqual([.05,.033,.01].map(points),[[2,700],[2,700],[2,700]]);
});

test('a bear reaching the ship and a bull in the same step are taken in the order they happened',()=>{
 // A bear against the ship at the start of the step, and a laser that reaches another bear a moment later: the shield goes
 // first, so the bull starts a new combo at 1x rather than counting as the third of a 2x run.
 const points=dt=>{
  const run=newRun(),r=run.state,s=r.flight.ship;hold(r.fight);s.y+=200;
  const f=Rules.forward(s.yaw,s.pitch),right={x:Math.cos(s.yaw),y:0,z:Math.sin(s.yaw)},v=Fight.LASER.speed,n=Fight.LASER.nose;
  // Against the ship's side, clear of the laser's line.
  r.fight.bears.push({id:601,x:s.x+right.x*3.5,y:s.y,z:s.z+right.z*3.5,vx:0,vy:0,vz:0,r:2,speed:0,axis:{x:0,y:1,z:0},wobble:0});
  r.fight.bears.push({id:602,x:s.x+f.x*(n+10),y:s.y+f.y*(n+10),z:s.z+f.z*(n+10),vx:0,vy:0,vz:0,r:2,speed:0,axis:{x:0,y:1,z:0},wobble:0});
  r.lasers.push({x:s.x+f.x*n,y:s.y+f.y*n,z:s.z+f.z*n,px:0,py:0,pz:0,vx:f.x*v,vy:f.y*v,vz:f.z*v,life:Fight.LASER.life,run:0});
  r.combo=2;r.lastHit=r.time-.1;
  for(let i=0;i<20&&!r.turned;i++)run.step(dt,{});
  return [r.shields,r.score];};
 assert.deepEqual([.05,.01].map(points),[[2,100],[2,100]]);
});

test('when the last shield goes, a bull later in the same step doesn\'t count, and the end says the score as it was',()=>{
 const run=newRun(),r=run.state,s=r.flight.ship;hold(r.fight);s.y+=200;r.shields=1;
 const f=Rules.forward(s.yaw,s.pitch),right={x:Math.cos(s.yaw),y:0,z:Math.sin(s.yaw)},v=Fight.LASER.speed,n=Fight.LASER.nose;
 r.fight.bears.push({id:611,x:s.x+right.x*3.5,y:s.y,z:s.z+right.z*3.5,vx:0,vy:0,vz:0,r:2,speed:0,axis:{x:0,y:1,z:0},wobble:0});
 r.fight.bears.push({id:612,x:s.x+f.x*(n+10),y:s.y+f.y*(n+10),z:s.z+f.z*(n+10),vx:0,vy:0,vz:0,r:2,speed:0,axis:{x:0,y:1,z:0},wobble:0});
 r.lasers.push({x:s.x+f.x*n,y:s.y+f.y*n,z:s.z+f.z*n,px:0,py:0,pz:0,vx:f.x*v,vy:f.y*v,vz:f.z*v,life:Fight.LASER.life,run:0});
 run.step(.05,{});
 assert.equal(r.over,true);assert.equal(r.score,0);assert.equal(r.turned,0);
 assert.deepEqual(r.events.find(e=>e.kind==='over'),{kind:'over',score:0,turned:0,defended:0});
});

test('holding fire shoots at the same rate at any frame rate',()=>{
 const shots=dt=>{const run=newRun(),r=run.state;hold(r.fight);r.flight.ship.y+=200;let n=0;
  for(let t=0;t<2-1e-9;t+=dt){run.step(dt,{fire:true});n+=r.events.filter(e=>e.kind==='fire').length;}return n;};
 // One every 0.17 seconds: 12 in two seconds, whatever the frame rate.
 assert.deepEqual([.05,.033,.016,.01].map(shots),[12,12,12,12]);
});

test('a bear in the ship\'s path takes a shield even when one long frame carries the ship right through it',()=>{
 const hitAt=dt=>{
  const run=newRun(),r=run.state,s=r.flight.ship;hold(r.fight);s.y+=200;
  const f=Rules.forward(s.yaw,s.pitch);s.vx=f.x*Rules.FLY.boostTop;s.vy=f.y*Rules.FLY.boostTop;s.vz=f.z*Rules.FLY.boostTop;
  bearAt(run,5);for(let t=0;t<.1-1e-9;t+=dt)run.step(dt,{boost:true});
  return r.shields;};
 // At top boost speed a twentieth of a second is 10 units, more than the bear and the ship together.
 assert.deepEqual([.05,.033,.016].map(hitAt),[2,2,2]);
});

test('bears that reach the world take its shield; with the last, they overrun it for this run, with no bonus and no fight there again',()=>{
 const run=newRun(),r=run.state;
 const events=steps(run,40);
 assert.deepEqual(events.filter(e=>e.kind==='landed').map(e=>e.shield),[4,3,2,1,0]);
 assert.ok(events.some(e=>e.kind==='overrun'));assert.equal(r.fight,null);assert.deepEqual(r.decided,{corvane:'overrun'});assert.equal(r.score,0);
 goTo(run,at(run,'elthera'));assert.ok(r.offers.includes('defend'));
 goTo(run,0);assert.deepEqual(r.offers,['raid','escort','land'],'the core stays overrun: only its mothership is left to raid, and its valley to land in');assert.equal(run.take('defend'),false);assert.equal(r.fight,null);
});

test('a bear that reaches the world before a shot reaches it lands, at any frame rate: a later shot can\'t save the world',()=>{
 for(const dt of [.05,.033,.01]){
  const run=newRun(),r=run.state,f=r.fight;hold(f);f.shield=1;
  // A bear just outside the world's reach, above it, heading in at 20 units a second, and a laser 11 units behind it.
  const w=f.world,reach=w.r+2*.6,b={id:950,x:w.x,y:w.y+reach+.1,z:w.z,vx:0,vy:-20,vz:0,r:2,speed:20,axis:{x:1,y:0,z:0},wobble:0};
  f.bears.push(b);
  r.lasers.push({x:b.x,y:b.y+11,z:b.z,px:b.x,py:b.y+11,pz:b.z,vx:0,vy:-Fight.LASER.speed,vz:0,life:Fight.LASER.life,run:0});
  const events=steps(run,.2,{},dt);
  assert.deepEqual(events.filter(e=>e.kind==='landed'||e.kind==='overrun'||e.kind==='bull').map(e=>e.kind),['landed','overrun'],'at '+dt);
  assert.equal(r.score,0,'at '+dt);assert.deepEqual(r.decided,{corvane:'overrun'});
 }
});

test('clearing every wave defends the world: 250 points a storm level, a shield back, and no bears there again this run',()=>{
 const run=newRun(),r=run.state;r.shields=2;
 const events=steps(run,90,autopilot(run)).filter(e=>e.kind!=='fire');
 assert.deepEqual(events.filter(e=>e.kind==='wave').map(e=>e.wave+' of '+e.waves),['1 of 3','2 of 3','3 of 3']);
 assert.equal(events.filter(e=>e.kind==='bull').length,18);
 assert.deepEqual(events.find(e=>e.kind==='defended'),{kind:'defended',system:0,level:2,bonus:500,shield:true,mission:'defend'});
 assert.equal(r.shields,3);assert.deepEqual(r.decided,{corvane:'defended'});assert.equal(r.fight,null);assert.equal(run.defended(),1);
 const bulls=events.filter(e=>e.kind==='bull').reduce((n,e)=>n+e.points,0);assert.equal(r.score,bulls+500);
 goTo(run,at(run,'elthera'));goTo(run,0);assert.deepEqual(r.offers,['raid','escort','land']);assert.equal(run.take('defend'),false);
});

test('size, not direction: the same run flown the same way, with every coin\'s move flipped, scores the same; only the story changes',()=>{
 // Every event with its time, and every half second where each bear and the ship are, so any difference in how the
 // fight plays shows, not just in what it scores.
 const fly=sign=>{const run=newRun(sign),r=run.state,log=[],flavour=r.fight.flavour,pilot=autopilot(run);
  const play=seconds=>{for(let i=0;i<seconds/.016;i++){run.step(.016,pilot());
   for(const e of r.events)if(e.kind!=='arrive')log.push([r.time.toFixed(3),e]);
   if(i%31===0)log.push(['where',[r.flight.ship,...(r.fight?r.fight.bears:[])].map(o=>[o.x,o.y,o.z].map(v=>v.toFixed(3)).join(' '))]);}};
  play(90);goTo(run,at(run,'sunmere'));assert.equal(run.take('defend'),true);const tempest={level:r.fight.level,waves:r.fight.waves,flavour:r.fight.flavour};play(120);
  return {flavour,tempest,log,score:r.score,turned:r.turned,shields:r.shields,decided:r.decided,bulls:r.bulls.length};};
 const up=fly(1),down=fly(-1);
 assert.equal(up.flavour,'stampede');assert.equal(down.flavour,'siege');
 assert.deepEqual(up.tempest,{level:4,waves:5,flavour:'siege'});assert.deepEqual(down.tempest,{level:4,waves:5,flavour:'stampede'});
 const plain=x=>JSON.stringify({...x,flavour:null,tempest:{...x.tempest,flavour:null}});
 assert.equal(plain(up),plain(down));
 assert.ok(up.score>1000);assert.deepEqual(up.decided,{corvane:'defended',sunmere:'defended'});
});

test('a quiet port repairs the ship\'s shields',()=>{
 const run=newRun(),r=run.state;r.shields=1;
 const port=at(run,'harbren');goTo(run,at(run,'elthera'));
 assert.equal(run.target(port),true);run.jump();const events=steps(run,3);
 assert.deepEqual(events.find(e=>e.kind==='repaired'),{kind:'repaired',shields:3});assert.equal(r.shields,3);assert.equal(r.fight,null);
});

test('jumping away lets the fight go and keeps the points; coming back offers it again, with new bears',()=>{
 const run=newRun(),r=run.state,first=r.fight;hold(first);bearAt(run,20);shoot(run);assert.equal(r.score,100);
 steps(run,4);const before=r.fight.bears.map(b=>[b.x,b.y,b.z]);
 goTo(run,at(run,'elthera'));assert.equal(r.score,100);assert.equal(r.fight,null);
 assert.equal(run.take('defend'),true);assert.equal(r.fight.id,'elthera');
 goTo(run,0);assert.equal(r.fight,null);assert.deepEqual(r.offers,['defend','raid','escort','land']);assert.equal(run.take('defend'),true);assert.equal(r.fight.id,'corvane');assert.notEqual(r.fight,first);assert.equal(r.fight.wave,0);assert.equal(r.fight.shield,5);
 steps(run,4);assert.notDeepEqual(r.fight.bears.map(b=>[b.x,b.y,b.z]),before);
});

test('a change in the weather mid-fight changes the galaxy\'s storms, but the fight keeps the storm it started with',()=>{
 const run=newRun(),r=run.state;steps(run,4);
 const {galaxy}=World.shift(r.flight.galaxy,{...snapshot(),coins:snapshot().coins.map(c=>({...c,change_24h:c.id==='corvane'?30:c.change_24h}))});
 run.setGalaxy(galaxy);assert.equal(r.flight.galaxy.systems[0].storm.name,'Tempest');assert.equal(r.fight.level,2);assert.equal(r.fight.waves,3);
});

test('the same run and inputs play the same, and a long pause is one short step',()=>{
 const play=()=>{const run=newRun(1,123),pilot=autopilot(run);for(let i=0;i<1500;i++)run.step(.016,i%5?pilot():{thrust:true});return JSON.stringify(run.state);};
 assert.equal(play(),play());
 const run=newRun(),t=run.state.time;run.step(10,{});assert.ok(run.state.time-t<=.05+1e-9);
});

