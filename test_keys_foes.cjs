// The bears on foot (static/keys/foes.js, and the landing in static/keys/fight.js), without a browser: the groups they
// come in, the three types and what each asks of the pilot, how many attack at once, and that it all plays out the same
// at any frame rate. Every attack is said before it lands, and can be walked away from. Made-up snapshots only.
const test=require('node:test');const assert=require('node:assert/strict');
const D=require('./foot_difficulty.cjs'),game=D.load(__dirname);
const Ground=game.Ground,Foes=require('./static/keys/foes.js'),World=game.World;
const {SQUAD,GRIZZLY,PANDA,POLAR,TICK}=Foes,{PROWL,WALK}=Ground;
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// A landing with nothing about: the pilot stands on open ground, well clear of the ship and every solid rock, and no
// bear comes but the ones a test sets down.
function quiet(level=2,seed=77){
 const run=D.landed(game,level,seed),f=run.state.fight,w=f.walker;f.pack.next=Infinity;f.valley.rocks=[];f.valley.blocks=null;
 for(const c of f.caches)c.open=true;for(const c of f.cells)c.taken=true;f.crate=null;f.works=[];f.places=[];f.buried.open=true;f.site=null;
 Object.assign(w,{x:60,z:60,yaw:0,pitch:0,vx:0,vy:0,vz:0,ground:true});w.y=Ground.height(f.valley,w.x,w.z);return run;
}
// A bear of a type this far off, round from north by this much, facing the pilot.
function bear(run,type,d,round=0,extra={}){
 const f=run.state.fight,w=f.walker,x=w.x+Math.sin(round)*d,z=w.z-Math.cos(round)*d;
 const b={id:'t'+run.state.next++,bear:true,x,y:Ground.height(f.valley,x,z),z,vx:0,vz:0,yaw:Math.atan2(w.x-x,-(w.z-z)),dazed:0,flinch:0,turned:false,bound:0,round:0,side:1,
  phase:'come',left:0,rest:0,slot:false,...extra};if(type!=='bear')b.type=type;f.pack.bears.push(b);return b;
}
// Walk a way across the ground, whichever way the pilot faces: only ever at walking speeds, as the stick is.
function walkTo(w,x,z){const n=Math.hypot(x,z)||1,s=Math.sin(w.yaw),c=Math.cos(w.yaw);return {stick:{y:(x*s-z*c)/n,x:(x*c+z*s)/n}};}
function steps(run,seconds,input={},dt=1/60){
 const e=[],from=run.state.time;for(let t=0;t<seconds-1e-9&&!run.state.over;t+=dt){run.step(dt,typeof input==='function'?input(t):input);e.push(...run.state.events.map(x=>({...x,t:+(run.state.time-from).toFixed(3)})));}return e;
}
const kinds=(e,...want)=>e.filter(x=>want.includes(x.kind)).map(x=>x.kind);

test('the groups go by the storm\'s size: 3, 5, 8 and 10 bears in all, the first group ordinary till a severe storm, at most one of a type on a calm world, no two alike in a group; the same for the same seed',()=>{
 assert.deepEqual(SQUAD.sizes.map(g=>g.reduce((a,b)=>a+b)),[3,5,8,10]);
 for(let seed=1;seed<=300;seed++)for(let k=0;k<4;k++){
  const plan=Foes.planOf(World.hash('groups:'+seed),k),typed=plan.map(g=>g.filter(t=>t!=='bear'));
  assert.deepEqual(plan.map(g=>g.length),SQUAD.sizes[k]);assert.deepEqual(typed.map(g=>g.length),SQUAD.typed[k]);
  if(k<3)assert.equal(typed[0].length,0);assert.equal(plan[0][0],'bear','an ordinary bear is always the first met');
  if(k===0)assert.ok(typed.flat().length<=1);
  for(const g of typed)assert.equal(new Set(g).size,g.length);
  if(k>=2)assert.equal(new Set(typed.flat()).size,3,'a stormy world has all three');
  assert.deepEqual(plan,Foes.planOf(World.hash('groups:'+seed),k));
 }
 // On calm worlds every type is met somewhere.
 const met=new Set();for(let s=1;s<=40;s++)met.add(Foes.planOf(World.hash('groups:'+s),0)[1].find(t=>t!=='bear'));assert.equal(met.size,3);
});

test('the same seed gives the same landing; what each bear is comes from a seed of its own, so nothing else laid out in the valley moves',()=>{
 const what=seed=>{const run=D.landed(game,2,seed),f=run.state.fight,e=steps(run,40);return JSON.stringify({plan:f.pack.plan,e,bears:f.pack.bears.map(b=>[b.id,b.type,b.x,b.z])});};
 assert.equal(what(5),what(5));assert.notEqual(what(5),what(6));
 // The first bear still comes in where it always has: the old source, drawn from the same number of times.
 const run=D.landed(game,2,5),f=run.state.fight,w={...f.walker},seen=[];const rand=f.pack.rand;f.pack.rand=()=>{const u=rand();seen.push(u);return u;};
 steps(run,PROWL.first+.05);const b=f.pack.bears[0];let i=0;const again=Ground.prowler(f.valley,f.pad,w,()=>seen[i++],1);
 assert.equal(i,seen.length);assert.equal(b.id,again.id);assert.ok(flat(b,again)<.5,'where it always came in');
});

test('a group comes in together from 30 metres off or more, and the next only after a lull once it\'s turned, or once it\'s been left long enough; turning a whole group of two or more pays 25 points',()=>{
 const run=D.landed(game,2,9),r=run.state,f=r.fight,came=[],e=[];const out=r.time;
 for(let i=0;i<60*8;i++){run.step(1/60,{});for(const x of r.events)if(x.kind==='prowler'){const b=f.pack.bears.at(-1);came.push({t:r.time-out,d:flat(b,f.walker)});}e.push(...r.events);}
 assert.equal(came.length,2);assert.ok(Math.abs(came[0].t-6)<.03);assert.ok(Math.abs(came[1].t-came[0].t-SQUAD.gap[2])<.03);assert.ok(came.every(c=>c.d>=PROWL.near-1e-9));
 assert.deepEqual(e.filter(x=>x.kind==='group'),[{kind:'group',number:1,of:3,bears:2,types:[]}]);
 // Turned, both of them: 50 each, and 25 for the group; then the lull.
 f.perks.pulse=1;for(const b of f.pack.bears)Object.assign(b,{x:f.walker.x+4,z:f.walker.z+(b.id==='bear1'?0:3),dazed:9});
 run.step(1/60,{fire:true});assert.equal(r.score,2*PROWL.points+SQUAD.points);const at=r.time;
 assert.deepEqual(r.events.filter(x=>x.kind==='cleared'),[{kind:'cleared',bears:2,points:25,score:125,last:false}]);
 let next=null;for(let i=0;i<60*20&&next===null;i++){run.step(1/60,{});if(r.events.some(x=>x.kind==='prowler'))next=r.time;}
 assert.ok(Math.abs(next-at-SQUAD.lull[2])<.05,'after '+(next-at));
 assert.ok(flat(f.pack.bears[0],f.walker)>=PROWL.near-1);
 // Left alone and out of reach, a group is joined by the next all the same, but never past the most about at once.
 const slow=D.landed(game,2,9),s=slow.state,g=s.fight;let most=0;const times=[];
 for(let i=0;i<60*120;i++){s.shields=3;slow.step(1/60,{});for(const b of g.pack.bears)b.dazed=9;most=Math.max(most,g.pack.bears.length);if(s.events.some(x=>x.kind==='prowler'))times.push(s.time);}
 assert.ok(times[2]-times[1]>=SQUAD.patience-.05);assert.equal(most,SQUAD.most[2]);
});

test('a Grizzly rears up for at least a second, then charges in a straight line faster than the pilot walks: standing still is a shield lost, and a step to either side, at walking pace, once it goes, is enough from anywhere it charges from',()=>{
 for(const k of [0,1,2,3])assert.ok(GRIZZLY.rear[k]>=1&&GRIZZLY.speed[k]>WALK.speed);
 for(const level of [0,1,2,3])for(const d of [GRIZZLY.near+.1,12,16,GRIZZLY.far]){
  const stood=quiet(level),b=bear(stood,'grizzly',d);const e=steps(stood,6);
  const rears=e.find(x=>x.kind==='rears'),charge=e.find(x=>x.kind==='charge'),hit=e.find(x=>x.kind==='hit');
  assert.ok(rears&&charge&&hit,'level '+level+' from '+d);assert.equal(hit.by,'charge');assert.ok(Math.abs(charge.t-rears.t-GRIZZLY.rear[Ground.tier(level)])<.05);
  assert.ok(hit.t-rears.t>=GRIZZLY.rear[level]+.4,'time enough: '+(hit.t-rears.t));
  for(const side of [-1,1]){
   // Not moving till it has gone, then straight across its line at a sideways walk.
   const run=quiet(level),w=run.state.fight.walker;bear(run,'grizzly',d);let gone=false;
   const e=steps(run,5,()=>{gone=gone||run.state.events.some(x=>x.kind==='charge');return gone&&!run.state.events.some(x=>x.kind==='dazed')?{stick:{x:side,y:0}}:{};});
   const over=e.findIndex(x=>x.kind==='dazed');assert.ok(over>0);assert.equal(kinds(e.slice(0,over),'hit').length,0,'level '+level+' from '+d+' to side '+side);
  }
 }
 // Its line doesn't bend after the pilot.
 const run=quiet(3),b=bear(run,'grizzly',16),w=run.state.fight.walker,path=[];steps(run,4,()=>{if(b.phase==='charge')path.push([b.x,b.z]);return {stick:{x:1,y:0}};});
 assert.ok(path.length>5);const [x0,z0]=path[0],[x1,z1]=path.at(-1);for(const [x,z] of path)assert.ok(Math.abs((x-x0)*(z1-z0)-(z-z0)*(x1-x0))/Math.hypot(x1-x0,z1-z0)<1e-6,'straight');
});

test('a Grizzly that misses, or runs into a big rock, is dazed: one hit turns it then, where it otherwise takes four; the jets carry the pilot over it',()=>{
 {const run=quiet(2),b=bear(run,'grizzly',15);assert.equal(Foes.hits(b,2),4);const e=steps(run,4,()=>b.phase==='charge'?{stick:{x:1,y:0}}:{});
  const d=e.find(x=>x.kind==='dazed');assert.equal(d.rock,false);
 }
 {const run=quiet(2),f=run.state.fight,b=bear(run,'grizzly',15),w=f.walker;f.valley.rocks=[{x:w.x,z:w.z-6,r:2,y:w.y-.5,solid:true}];
  let e=[];for(let i=0;i<240&&!(b.dazed>0);i++)e.push(...steps(run,1/60));assert.equal(e.find(x=>x.kind==='dazed').rock,true);assert.ok(b.dazed>GRIZZLY.miss);assert.equal(run.state.shields,3,'safe behind it');
  assert.equal(Foes.hits(b,2),1);
  // One bolt turns it.
  f.valley.rocks=[];const g=f.gun;g.bolts.push({id:99,x:b.x,y:b.y+1.2,z:b.z+3,dx:0,dy:0,dz:-1,speed:40,left:1,from:run.state.time,size:1,colour:'#fff',frame:'pistol'});
  e=steps(run,.3);assert.deepEqual(kinds(e,'tagged','bull'),['tagged','bull']);assert.equal(e.find(x=>x.kind==='bull').points,50);}
 {const run=quiet(1),b=bear(run,'grizzly',14);const e=steps(run,5,()=>b.phase==='charge'?{boost:true}:{});const over=e.findIndex(x=>x.kind==='dazed');assert.ok(over>0);assert.equal(kinds(e.slice(0,over),'hit').length,0,'jetted over');}
});

test('a Panda\'s shield stops bolts from the front, with a sound of its own; from the side or behind two turn it; the beam works from the front at half pace, and a pulse at once',()=>{
 const shoot=(round,n=4)=>{const run=quiet(2),f=run.state.fight,b=bear(run,'panda',15,0,{dazed:0}),w=f.walker;b.yaw=Math.PI+round;const yaw=b.yaw;const e=[];
  for(let i=0;i<n;i++){f.gun.bolts.push({id:200+i,x:b.x,y:b.y+1.2,z:b.z+4,dx:0,dy:0,dz:-1,speed:40,left:1,from:run.state.time,size:1,colour:'#fff',frame:'pistol'});for(let k=0;k<12;k++){b.yaw=yaw;e.push(...steps(run,1/60));}}return e;};
 const front=shoot(0);assert.equal(kinds(front,'blocked').length,4);assert.equal(kinds(front,'tagged','bull').length,0);
 for(const round of [PANDA.front-.1,-(PANDA.front-.1)])assert.equal(kinds(shoot(round),'bull').length,0);
 for(const round of [PANDA.front+.1,-(PANDA.front+.1),Math.PI/2,Math.PI])assert.deepEqual(kinds(shoot(round,2),'blocked','tagged','bull'),['tagged','tagged','bull']);
 // The beam, straight at its front, standing still with Fire held, as on a phone: turned well before it arrives.
 for(const dt of [1/20,1/60,1/120]){const run=quiet(3),b=bear(run,'panda',11);const e=steps(run,3,{fire:true},dt),bull=e.find(x=>x.kind==='bull');assert.ok(bull);assert.ok(Math.abs(bull.t-PROWL.hold/PANDA.beam)<=dt+1e-3,bull.t+'');assert.equal(run.state.shields,3);}
 {const run=quiet(3),b=bear(run,'panda',8);run.state.fight.perks.pulse=1;assert.equal(kinds(steps(run,.1,{fire:true}),'bull').length,1);}
 // Slow to turn: the pilot walks round behind it, and it can't swipe there.
 {const run=quiet(2),f=run.state.fight,w=f.walker,b=bear(run,'panda',4);b.rest=0;Object.assign(w,{x:b.x+Math.sin(b.yaw+Math.PI)*1.2,z:b.z-Math.cos(b.yaw+Math.PI)*1.2});
  assert.equal(kinds(steps(run,1),'swipe').length,0,'behind it');}
});

test('a Polar keeps its distance and lobs ice at a ring on the ground: standing in it is a shield lost, walking out of it any way at all, even backwards and from a late start, isn\'t; and it runs from a pilot who comes close',()=>{
 for(const level of [0,1,2,3])for(const dt of [1/20,1/60]){
  const run=quiet(level),f=run.state.fight;bear(run,'polar',22);const e=steps(run,3.2,{},dt),winds=e.find(x=>x.kind==='winds'),lob=e.find(x=>x.kind==='lob'),hit=e.find(x=>x.kind==='hit');
  assert.ok(winds&&lob&&hit);assert.equal(hit.by,'ice');assert.ok(Math.abs(lob.t-winds.t-POLAR.wind)<=dt+1e-3);assert.ok(Math.abs(hit.t-lob.t-POLAR.air)<=dt+1e-3);
 }
 for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const run=quiet(3),f=run.state.fight;bear(run,'polar',22);let lit=null;
  const e=steps(run,3.2,()=>{const l=f.pack.lobs.find(l=>!l.struck);if(l&&lit===null)lit=run.state.time;return lit!==null&&run.state.time-lit>.5?{stick:{x,y}}:{};});
  assert.equal(kinds(e,'ice').length,1);assert.equal(kinds(e,'hit').length,0,'walked out '+x+','+y+' from half a second late');
 }
 // Walking on past the whole time, whichever way.
 for(let a=0;a<6.28;a+=.5){const run=quiet(3),w=run.state.fight.walker;bear(run,'polar',22);const e=steps(run,3.2,()=>walkTo(w,Math.sin(a),Math.cos(a)));assert.equal(kinds(e,'hit').length,0,'walking on, '+a);}
 // It never comes in, and runs from a pilot who does.
 {const run=quiet(2),b=bear(run,'polar',22),w=run.state.fight.walker;let near=Infinity;steps(run,20,()=>{run.state.safe=1;near=Math.min(near,flat(b,w));return {};});assert.ok(near>POLAR.near,'came to '+near);assert.ok(flat(b,w)<POLAR.reach);}
 {const run=quiet(2),b=bear(run,'polar',POLAR.near-2),d=flat(b,run.state.fight.walker);steps(run,1);assert.ok(flat(b,run.state.fight.walker)>d+2);assert.ok(PROWL.speed[3]*POLAR.pace<WALK.speed,'and can be caught');}
});

test('an ordinary bear, and any type, can be walked away from: none is as fast as the pilot but a Grizzly\'s charge',()=>{
 for(const type of ['bear','grizzly','panda','polar'])for(const k of [0,1,2,3])assert.ok(PROWL.speed[k]*({grizzly:GRIZZLY.pace,panda:PANDA.pace,polar:POLAR.pace}[type]||1)<WALK.speed,type+' '+k);
 const run=quiet(3),w=run.state.fight.walker;bear(run,'bear',7);bear(run,'panda',7,.6);w.yaw=Math.PI;
 assert.equal(kinds(steps(run,10,{thrust:true}),'hit').length,0);
});

test('only so many attack at the same moment, 1, 2, 2 or 3 by the storm\'s size, and only so much ice is in the air, one lump a Polar; the rest hold off',()=>{
 for(const level of [0,1,2,3]){
  const run=quiet(level),r=run.state,f=r.fight,w=f.walker,all=['bear','bear','grizzly','grizzly','panda','polar','polar','polar'].map((t,i)=>bear(run,t,14+i,i*Math.PI/4));
  let most=0,ice=0,own=0,held=0;
  steps(run,60,()=>{r.shields=3;const n=Foes.attacks(f.pack);most=Math.max(most,n);const up=f.pack.lobs.filter(l=>!l.struck);ice=Math.max(ice,up.length);own=Math.max(own,...all.map(b=>up.filter(l=>l.bear===b.id).length));
   for(const b of all)if(!b.slot&&!(b.dazed>0)&&!b.type&&flat(b,w)<PROWL.reach)held++;return {};});
  assert.equal(most,SQUAD.attack[level],'level '+level);assert.ok(ice<=SQUAD.ice[level]&&own<=1);assert.equal(held,0,'no bear without leave stands on the pilot');
  // With nothing but Polars about, the ice is what's limited.
  const cold=quiet(level),g=cold.state.fight;for(let i=0;i<4;i++)bear(cold,'polar',20,i*1.5);let up=0;
  steps(cold,30,()=>{cold.state.shields=3;up=Math.max(up,g.pack.lobs.filter(l=>!l.struck).length);return {};});assert.equal(up,SQUAD.ice[level]);
 }
});

test('every hit is said before it lands: a bear closing in, a Grizzly rearing, a Polar winding up, each at least 0.8 seconds ahead, over many landings with a pilot who just stands there',()=>{
 for(const level of [1,2,3])for(let seed=1;seed<=12;seed++){
  const run=D.landed(game,level,seed*101),r=run.state,told=new Map();let start=null;
  for(let i=0;i<60*70&&!r.over;i++){
   run.step(1/60,{});for(const e of r.events){
    if(['closing','rears'].includes(e.kind))told.set(e.bear,r.time);if(e.kind==='winds')start=r.time;
    if(e.kind==='swipe')assert.ok(told.has(e.bear)&&r.time-told.get(e.bear)>=.8,'level '+level+' seed '+seed+': '+(r.time-told.get(e.bear)));
    if(e.kind==='hit'&&e.by==='ice')assert.ok(r.time-start>=POLAR.air);}
  }
 }
});

test('a landing plays out the same at 20, 60 and 120 steps a second: the same bears doing the same things at the same moments, to the same end',()=>{
 for(const level of [0,1,2,3])for(const seed of [3,11,29]){
  const at=n=>{const run=D.landed(game,level,seed*37),r=run.state,from=r.time,log=[];
   for(let i=0;i<n*60&&!r.over;i++){run.step(1/n,{});for(const e of r.events)if(!['footstep'].includes(e.kind))log.push({kind:e.kind,bear:e.bear,type:e.type,by:e.by,t:r.time-from});}
   return {log,shields:r.shields,score:r.score,over:r.over,bears:r.fight?r.fight.pack.bears.map(b=>[b.id,b.x,b.z]):null};};
  const a=at(20),name='level '+level+' seed '+seed;
  for(const n of [60,120]){const b=at(n);
   assert.deepEqual(b.log.map(e=>[e.kind,e.bear,e.type,e.by].join()),a.log.map(e=>[e.kind,e.bear,e.type,e.by].join()),name+' at '+n);
   a.log.forEach((e,i)=>assert.ok(Math.abs(e.t-b.log[i].t)<=.11,name+' at '+n+': '+e.kind+' at '+e.t+' against '+b.log[i].t));
   assert.deepEqual([b.shields,b.score,b.over],[a.shields,a.score,a.over],name);}
 }
 // And with a pilot walking in a circle, one of each type set on them.
 for(const type of Foes.TYPES){
  const at=n=>{const run=quiet(2),w=run.state.fight.walker;bear(run,type,18);const e=steps(run,12,t=>({thrust:true,right:true}),1/n);return e.filter(x=>!['footstep'].includes(x.kind)).map(x=>[x.kind,x.by].join());};
  const a=at(20);assert.ok(a.length);assert.deepEqual(at(60),a,type);assert.deepEqual(at(120),a,type);
 }
});

test('a guard takes the ice as it takes a swipe or a strike; ice falling as the pilot is hit doesn\'t hit again; climbing aboard leaves it all behind',()=>{
 {const run=quiet(2),f=run.state.fight;f.perks.guard=true;bear(run,'polar',22);const e=steps(run,3.2);assert.deepEqual(kinds(e,'ice','guarded','hit'),['ice','guarded']);assert.equal(e.find(x=>x.kind==='guarded').by,'ice');}
 {const run=quiet(2);bear(run,'polar',22);const e=steps(run,3.2,()=>{run.state.safe=1;return {};});assert.equal(kinds(e,'ice').length,1);assert.equal(kinds(e,'hit').length,0);}
 {const run=quiet(2),f=run.state.fight,w=f.walker,h=f.pad.hatch;bear(run,'polar',22);steps(run,1.2);assert.equal(f.pack.lobs.length,1);Object.assign(w,{x:h.x+.3,z:h.z,away:true});steps(run,.05);assert.equal(f.phase,'up');assert.deepEqual(f.pack.lobs,[]);}
});

test('a friend\'s outpost is defended as before: ordinary bears, one after another, none in groups',()=>{
 const World=game.World,Fight=game.Fight;const run=D.landed(game,2,5),r=run.state,f=r.fight;f.defence={turned:0,breached:0,held:false};f.visit={pilot:'Ash'};
 const e=steps(run,40);assert.ok(kinds(e,'prowler').length>=4);assert.equal(kinds(e,'group','newfoe','rears','winds').length,0);assert.ok(f.pack.bears.every(b=>!b.type));
});

test('it gets harder with the storm, and never too hard: a made-up pilot who dodges and shoots loses little on a calm world, more on a severe one, and nearly always turns every bear',()=>{
 // A small sample here; node foot_difficulty.cjs measures over as many as asked.
 const m=[0,2,3].map(level=>D.measure(game,level,'simple',10));
 assert.ok(m[0].hits<=.3,'calm: '+m[0].hits);assert.ok(m[2].hits>m[0].hits,'severe: '+m[2].hits);for(const x of m)assert.ok(x.lost<=.2,'runs ended: '+x.lost);
});
