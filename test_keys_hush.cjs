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
function ahead(run,note,dist=40,side=0,type='shard'){
 const f=run.state.fight,s=run.state.flight.ship,d=Rules.forward(s.yaw,s.pitch),right={x:Math.cos(s.yaw),y:0,z:Math.sin(s.yaw)};
 const b=f.bears.find(o=>o.type===type&&o.note===note&&!o.placed);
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
 assert.deepEqual([...new Set(f.bears.map(b=>b.note))].sort(),[0,1,2]);assert.ok(f.bears.every(b=>b.type==='shard'||b.type==='prism'));
 // Three of the nine are prisms, one of each note.
 assert.deepEqual(f.bears.filter(b=>b.type==='prism').map(b=>b.note),[0,1,2]);
 away(run);const a=ahead(run,0);
 let e=shot(run);assert.equal(e.filter(x=>x.kind==='ring').length,1);
 assert.deepEqual(e.find(x=>x.kind==='heard'),{kind:'heard',note:0,heard:1,notes:3,score:H.heard});
 // Struck again while it rings, it only rings: the note isn't known yet. The same note heard twice counts once.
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
 // Fourteen shards in all: eight loose, and two in each of the three prisms.
 assert.equal(f.total,H.shards.fight);assert.equal(f.bears.length,H.shards.fight-H.prisms);assert.equal(f.bears.filter(b=>b.type==='prism').length,3);assert.equal(f.first,false);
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

// The prisms. With the note known, one struck again while it rings splits into its two shards, ringing, and the shards
// are what shatter; left alone, the two join into a prism again. A split pays once.
const far=(run,b,k=300)=>{const s=run.state.flight.ship;Object.assign(b,{x:s.x+k,y:s.y+k,z:s.z-k});b.fx=b.x;b.fy=b.y;b.fz=b.z;};
const glass=run=>run.state.fight.bears.reduce((n,b)=>n+(b.type==='prism'?2:1),0);
test('in a shoal fight a ringing prism struck again splits into two ringing shards, and they shatter',()=>{
 const run=shoalRun({note:true}),f=run.state.fight,H=Missions.MISSIONS.shoal;
 away(run);const p=ahead(run,1,40,0,'prism'),before=run.state.score;
 let e=shot(run,.3);assert.equal(e.filter(x=>x.kind==='ring').length,1);assert.equal(e.some(x=>x.kind==='hushsplit'),false);
 e=shot(run,.3);const s=e.find(x=>x.kind==='hushsplit');assert.ok(s,'it splits');assert.equal(s.points,H.points);assert.equal(s.first,true);
 assert.equal(e.some(x=>x.kind==='shatter'),false);assert.equal(run.state.score,before+H.points);assert.equal(f.bears.includes(p),false);
 const pair=f.bears.filter(b=>b.joins!==undefined);assert.equal(pair.length,2);
 assert.ok(pair.every(b=>b.type==='shard'&&b.note===p.note&&b.ringUntil>run.state.time));assert.equal(glass(run),H.shards.fight);
 // Still ringing from the split, one of them shatters at the next strike.
 far(run,pair[1]);const S=run.state.flight.ship,d=Rules.forward(S.yaw,S.pitch);
 Object.assign(calm(pair[0]),{x:S.x+d.x*40,y:S.y+d.y*40,z:S.z+d.z*40});
 e=shot(run,.3);assert.equal(e.find(x=>x.kind==='shatter').shard,pair[0].id);assert.equal(glass(run),H.shards.fight-1);
});

test('split shards left alone join into a prism again, a ringing one never does, and splitting that prism pays nothing',()=>{
 const run=shoalRun({note:true}),H=Missions.MISSIONS.shoal;away(run);ahead(run,0,40,0,'prism');shot(run,.3);shot(run,.3);
 const pair=()=>run.state.fight.bears.filter(b=>b.joins!==undefined);assert.equal(pair().length,2);
 for(const b of pair())Object.assign(b,{t0:1e6});run.state.safe=1e6;
 let e=steps(run,H.recombine.after-1.5);assert.equal(e.some(x=>x.kind==='recombined'),false,'not before their time');
 for(const b of pair())b.ringUntil=run.state.time+3;e=steps(run,2.5);assert.equal(e.some(x=>x.kind==='recombined'),false,'not while they ring');
 e=steps(run,6);assert.equal(e.filter(x=>x.kind==='recombined').length,1);assert.equal(pair().length,0);assert.equal(glass(run),H.shards.fight);
 const p=run.state.fight.bears.find(b=>b.again);assert.equal(p.type,'prism');p.placed=false;away(run);
 for(const b of run.state.fight.bears)if(b!==p)b.placed=true;ahead(run,p.note,40,0,'prism');const score=run.state.score;
 shot(run,.3);e=shot(run,.3);assert.equal(e.find(x=>x.kind==='hushsplit').points,0);assert.equal(run.state.score,score);
});

test('the points in a shoal have a limit, however long its prisms are split and left to join again',()=>{
 const H=Missions.MISSIONS.shoal,most=H.shards.fight*H.points*Fight.SCORE.most+H.prisms*H.points+H.reward.fight;assert.equal(most,9450);
 // Four hundred rounds of splitting every prism there is each time it joins again: three splits' points, no more.
 const run=shoalRun({note:true}),f=run.state.fight,s=run.state.flight.ship,rand=World.random(9);let splits=0,units=0;
 const strike=want=>{const b=run.state.fight.bears.find(want);if(!b)return [];
  const d=Rules.forward(s.yaw,s.pitch);for(const o of run.state.fight.bears)if(o!==b&&Math.hypot(o.x-s.x,o.y-s.y,o.z-s.z)<60)far(run,o,200+rand()*50);
  Object.assign(b,{x:s.x+d.x*30,y:s.y+d.y*30,z:s.z+d.z*30,vx:0,vy:0,vz:0});return shot(run,.25);};
 for(let i=0;i<400;i++){run.state.safe=1e6;run.state.shields=3;
  for(let k=0;k<2;k++)splits+=strike(b=>b.type==='prism').filter(x=>x.kind==='hushsplit').length;
  // The two shards of each broken prism, put side by side, join as soon as they may.
  for(const b of run.state.fight.bears)if(b.joins!==undefined){b.joins=0;b.ringUntil=-Infinity;const o=run.state.fight.bears.find(x=>x!==b&&x.slot===b.slot&&x.joins!==undefined);if(o)Object.assign(o,{x:b.x+1,y:b.y,z:b.z});}
  steps(run,.1);units=Math.max(units,run.state.fight.bears.length);assert.equal(glass(run),H.shards.fight);}
 assert.ok(splits>50,'split again and again: '+splits);assert.ok(f.recombined>50);
 assert.equal(run.state.score,H.prisms*H.points);assert.ok(units<=H.shards.fight,'never more than fourteen pieces: '+units);
 // Then broken to the last shard, as fast as it can be: still within the limit.
 let e=[];for(let i=0;i<200&&run.state.fight;i++)e=e.concat(strike(()=>true));
 assert.equal(run.state.fight,null);assert.equal(e.filter(x=>x.kind==='shatter').length,H.shards.fight);assert.ok(run.state.score<=most,String(run.state.score));
});

test('in first contact nothing breaks, so striking a prism over and over pays for its note once',()=>{
 const run=shoalRun(),f=run.state.fight,H=Missions.MISSIONS.shoal;away(run);ahead(run,0,40,0,'prism');
 for(let i=0;i<30;i++)shot(run,.3);
 assert.equal(run.state.score,H.heard);assert.equal(f.bears.length,H.shards.first);assert.equal(f.splitShards,0);
});

test('the prisms keep apart round their circle, clear of the ship, and never dart',()=>{
 const H=Missions.MISSIONS.shoal;let least=Infinity;
 for(let seed=1;seed<=12;seed++){
  const run=shoalRun({note:true,seed});run.state.shields=99;
  for(let i=0;i<60;i++){steps(run,.5);const p=run.state.fight.bears.filter(b=>b.type==='prism');assert.equal(p.length,H.prisms);
   for(const a of p)for(const b of p)if(a.id<b.id)least=Math.min(least,Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z));}
 }
 assert.ok(least>10,'the nearest two came: '+least.toFixed(1));
 // At the moment a shard would be darting, a prism's touch still only grows crystal.
 const run=shoalRun();away(run);const p=ahead(run,0,1,0,'prism');p.t0=run.state.time-(H.round.calm+H.round.gather+.1);
 const e=steps(run,.05);assert.equal(e.some(x=>x.kind==='hit'),false);assert.equal(e.filter(x=>x.kind==='frost').length,1);assert.equal(run.state.shields,Fight.SHIP.shields);
});

// The light lances. One prism alone near the ship, off to the side, and its lance about to charge.
function lancer({dist=60,front=false}={}){
 const run=shoalRun({note:true}),f=run.state.fight,s=run.state.flight.ship,d=front?Rules.forward(s.yaw,s.pitch):{x:1,y:0,z:0};away(run);
 const p=ahead(run,0,dist,0,'prism');Object.assign(p,{x:s.x+d.x*dist,y:s.y+d.y*dist,z:s.z+d.z*dist});p.fx=p.x;p.fy=p.y;p.fz=p.z;
 // The code before this kept each prism's own time for its next lance; now the shoal has one.
 for(const b of f.bears)b.nextLance=Infinity;p.nextLance=f.nextLance=run.state.time;return {run,f,s,p};
}
const PATH=lc=>JSON.stringify([lc.from,lc.bend,lc.to]);
test('a lance shows its path for its whole charge, never moves it, and grows crystal over a ship that stays in it',()=>{
 const {run,f,p}=lancer(),L=Missions.MISSIONS.shoal.lance;let e=steps(run,.016);
 assert.deepEqual(e.filter(x=>x.kind==='lance'),[{kind:'lance',phase:'charge',first:true}]);assert.equal(f.lances.length,1);
 const lc=f.lances[0],path=PATH(lc);
 // The prism moves on; the line stays where it was drawn, and nothing touches the ship before the charge is done.
 for(let i=0;i<14;i++){p.x+=1;p.z+=1;e=steps(run,.1,{},.01);assert.equal(PATH(lc),path);assert.equal(lc.phase,'charge');assert.equal(e.length,0);}
 e=steps(run,.2,{},.01);assert.equal(e.find(x=>x.kind==='lance').phase,'fire');assert.equal(PATH(lc),path);
 assert.deepEqual(e.filter(x=>x.kind==='frost'),[{kind:'frost',seconds:Missions.MISSIONS.shoal.frost.seconds,by:'lance'}]);
 assert.equal(run.state.shields,Fight.SHIP.shields);
 e=steps(run,L.fire+.1);assert.equal(f.lances.length,0);assert.equal(e.some(x=>x.kind==='frost'),false);
});

test('a ship that flies clear is missed, even one that takes half a second to start',()=>{
 const L=Missions.MISSIONS.shoal.lance;
 // With the prism to the side, any way does. Dead ahead, turning either way does, or climbing or diving away from the bend
 // (flying straight at the prism is flying into the line).
 for(const front of [false,true])for(const go of ['straight','boost','left','right','up','down'])for(const wait of [0,.5]){
  const {run,f,s}=lancer({front});steps(run,.016);assert.equal(f.lances.length,1);
  if(front&&['straight','boost',f.lances[0].bend.y>s.y?'up':'down'].includes(go))continue;
  const input={thrust:true,[go]:true};
  const e=steps(run,wait).concat(steps(run,L.charge+L.fire+.2-wait,input));
  assert.ok(e.some(x=>x.kind==='lance'&&x.phase==='fire'));assert.equal(e.some(x=>x.kind==='frost'),false,JSON.stringify({front,go,wait}));
 }
});

test('a lance bends through glass off to the side, or empty space with none, and both legs count',()=>{
 const L=Missions.MISSIONS.shoal.lance;
 {const {run,f,s,p}=lancer(),o=f.bears.find(b=>b.type==='shard');Object.assign(calm(o),{x:s.x+30,y:s.y+20,z:s.z});steps(run,.016);
  const lc=f.lances[0];assert.ok(Math.hypot(lc.bend.x-o.x,lc.bend.y-o.y,lc.bend.z-o.z)<1e-6,'through the shard');assert.ok(Math.hypot(lc.from.x-p.x,lc.from.y-p.y,lc.from.z-p.z)<1);
  // The second leg runs on through where the ship is.
  const a=[s.x-lc.bend.x,s.y-lc.bend.y,s.z-lc.bend.z],b=[lc.to.x-lc.bend.x,lc.to.y-lc.bend.y,lc.to.z-lc.bend.z],m=v=>Math.hypot(...v);
  assert.ok(a.reduce((t,v,i)=>t+v*b[i],0)/m(a)/m(b)>.9999);assert.ok(Math.abs(m(b)-L.reach)<1e-6);
  // A ship in the first leg as it fires is caught too.
  steps(run,L.charge-.1);Object.assign(s,{x:(lc.from.x+lc.bend.x)/2,y:(lc.from.y+lc.bend.y)/2,z:(lc.from.z+lc.bend.z)/2,vx:0,vy:0,vz:0});
  assert.equal(steps(run,.3).filter(x=>x.kind==='frost'&&x.by==='lance').length,1);}
 {const {run,f,s}=lancer();steps(run,.016);const b=f.lances[0].bend;assert.ok(Math.abs(Math.abs(b.y-s.y)-L.bend)<.5,'off the straight line');}
});

test('a prism charges only within range, and loses its lance if it is struck first',()=>{
 const L=Missions.MISSIONS.shoal.lance;
 {const {run}=lancer({dist:L.range+10});assert.equal(steps(run,2).some(x=>x.kind==='lance'),false);}
 {const {run}=lancer({dist:L.range-10});assert.equal(steps(run,2).some(x=>x.kind==='lance'),true);}
 {const {run,f,p}=lancer();steps(run,.5);assert.equal(f.lances.length,1);p.ringUntil=run.state.time+3;
  const e=steps(run,2);assert.equal(f.lances.length,0);assert.equal(e.some(x=>x.kind==='lance'||x.kind==='frost'),false);}
});

test('a lance never touches a ship in its safe moment, nor one with crystal still on it, and renews neither',()=>{
 const over=2;for(const [safe,frost] of [[2.5,0],[0,3],[2.5,3]]){
  const {run}=lancer();steps(run,.016);Object.assign(run.state,{safe,frost});const e=steps(run,over);
  assert.ok(e.some(x=>x.kind==='lance'&&x.phase==='fire'));assert.equal(e.some(x=>x.kind==='frost'),false,JSON.stringify([safe,frost]));
  assert.ok(Math.abs(run.state.safe-Math.max(0,safe-over))<.03);assert.ok(Math.abs(run.state.frost-Math.max(0,frost-over))<.03);
 }
 // And a lance's catch starts the same safe moment any hit does.
 const {run}=lancer();let caught=false;for(let i=0;i<250&&!caught;i++)caught=steps(run,.01,{},.01).some(x=>x.by==='lance');
 assert.ok(caught);assert.equal(run.state.safe,run.state.safeFor);
});

test('prisms, lances and catches come out the same at 30 and 60 frames a second',()=>{
 for(let seed=1;seed<=12;seed++){
  const play=fps=>{const run=shoalRun({note:true,seed});run.state.shields=99;const lances=[];
   for(let i=0;i<8*fps;i++){run.step(1/fps,{});for(const e of run.state.events)if(e.kind==='lance')lances.push([e.phase,run.state.time]);}
   return {lances,prisms:run.state.fight.bears.filter(b=>b.type==='prism').map(b=>[b.x,b.y,b.z])};};
  const a=play(30),b=play(60);assert.ok(a.lances.length>0);assert.deepEqual(a.lances.map(x=>x[0]),b.lances.map(x=>x[0]),'seed '+seed);
  a.lances.forEach((x,i)=>assert.ok(Math.abs(x[1]-b.lances[i][1])<.1,'seed '+seed));
  a.prisms.forEach((p,i)=>assert.ok(Math.hypot(...p.map((v,k)=>v-b.prisms[i][k]))<2,'seed '+seed));
 }
 for(const input of [{},{thrust:true}]){const hit=dt=>{const {run}=lancer();return steps(run,2,input,dt).filter(x=>x.kind==='frost').length;};assert.equal(hit(1/30),hit(1/60));assert.equal(hit(1/60),input.thrust?0:1);}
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
  const mean=k=>{const g=f.filter(b=>b.type==='shard'&&b.school===k);return {x:g.reduce((t,b)=>t+b.x,0)/g.length-s.x,z:g.reduce((t,b)=>t+b.z,0)/g.length-s.z};};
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
