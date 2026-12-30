// Wildwake sidearms, PR 2 (docs/WILDWAKE.md, "Sidearms: weapons on foot"): firing on foot and the sidearm crate.
// Pure: the bolts a landing's pilot fires, what they hit (static/keys/fight.js), the crate in the valley
// (static/keys/ground.js) and the frames kept on the device (static/keys/home.js). What a sidearm fires is
// static/keys/kit.js's.
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js'),
 Ground=require('./static/keys/ground.js'),Home=require('./static/keys/home.js'),Kit=require('./static/keys/kit.js'),Missions=require('./static/keys/missions.js');
const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
// A labelled, made-up snapshot, as in test_keys_outpost.cjs.
const snapshot=()=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),coin('sunmere',4,-25,'starherd-reach'),
  coin('brindle',5,null,'starherd-reach'),coin('dellin',6,.5,'glass-verge'),coin('orrin',7,15,'glass-verge')]});
const galaxyOf=seed=>World.build(snapshot(),seed);
const indexOf=(g,id)=>g.systems.findIndex(s=>s.id===id);
const steps=(run,seconds,input={},dt=.016)=>{const events=[];for(let t=0;t<seconds-1e-9;t+=dt){run.step(dt,typeof input==='function'?input():input);events.push(...run.state.events);}return events;};
// A landing at a world, through its beacon and down, till the pilot is out on the ground, no bears coming of themselves.
function landAt(id,{seed=77,sidearm,found,galaxy=galaxyOf(5)}={}){
 const run=Fight.createRun({galaxy,seed,at:indexOf(galaxy,id),sidearm,found}),r=run.state;
 assert.equal(run.take('land'),true);const f=r.fight,b=f.beacon,s=r.flight.ship;
 Object.assign(s,{x:b.x+b.nx*12,y:b.y+b.ny*12,z:b.z+b.nz*12,vx:-b.nx*60,vy:-b.ny*60,vz:-b.nz*60});
 s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(-b.ny)));
 for(let i=0;i<200&&f.phase==='beacon';i++)run.step(.016,{thrust:true});
 for(let i=0;i<2000&&f.phase!=='ground';i++)run.step(.016,{});
 assert.equal(f.phase,'ground');f.pack.next=Infinity;
 return {run,r,f};
}
// The pilot at the level site's middle (flat, clear of the caches), and a bear standing this far in front (along a yaw,
// 0 being straight ahead down the valley), held still, with the pilot aiming at its middle.
function faceBear(f,far,{side=0,along=0}={}){
 const w=f.walker,x0=f.site.x,z0=f.site.z;Object.assign(w,{x:x0,z:z0,y:Ground.height(f.valley,x0,z0),vx:0,vy:0,vz:0,yaw:0});
 const bx=x0+Math.sin(along)*far+Math.cos(along)*side,bz=z0-Math.cos(along)*far+Math.sin(along)*side;
 const b={id:'bearT',bear:true,x:bx,y:Ground.height(f.valley,bx,bz),z:bz,vx:0,vz:0,yaw:Math.PI,dazed:1e9,turned:false,flinch:0,bound:0,round:0,side:1};
 f.pack.bears.push(b);f.caches.forEach(c=>{c.open=true;});
 const eye=w.y+Ground.WALK.eye,mid=b.y+Ground.SHOT.body;w.yaw=Math.atan2(bx-x0,-(bz-z0));w.pitch=Math.atan2(mid-eye,Math.hypot(bx-x0,bz-z0));
 return b;
}
const fire={fire:true};

test('custom forge pattern is carried, fired with both aim axes and keeps its delayed bolts after release',()=>{
 const d=Kit.decode(Kit.encode({name:'Orchard',forge:{bolts:[{yaw:-12,pitch:15,delay:0},{yaw:12,pitch:10,delay:150}]}}));
 const {run,r,f}=landAt('dellin',{sidearm:d});faceBear(f,33);f.walker.yaw=.3;f.walker.pitch=.1;
 assert.deepEqual(r.kit.carried,d);run.step(.016,fire);assert.equal(f.gun.bolts.length,1);
 const first=f.gun.bolts[0],expected=Ground.forward(.3-12*Math.PI/180,.1+15*Math.PI/180);
 for(const [axis,value] of Object.entries(expected))assert.ok(Math.abs(first['d'+axis]-value)<1e-9,axis);
 steps(run,.20,{});assert.equal(f.gun.bolts.length,2);
 assert.ok(f.gun.bolts[1].dx>first.dx);assert.ok(f.gun.bolts[1].dy<first.dy);
 steps(run,2,{});assert.equal(f.gun.bolts.length,0);assert.equal(f.gun.queue.length,0);
});

test('custom forge fire stays bounded and deterministic at both simulation rates',()=>{
 for(const dt of [.01,.05]){
  const d={speed:28,forge:{bolts:Array.from({length:6},(_,i)=>({yaw:i-3,pitch:12,delay:i*40}))}};
  const {run,f}=landAt('dellin',{sidearm:d});faceBear(f,33);let most=0,queued=0;
  const events=steps(run,6,()=>{most=Math.max(most,f.gun.bolts.length);queued=Math.max(queued,f.gun.queue.length);return fire;},dt);
  assert.equal(events.filter(e=>e.kind==='shot').length,4);assert.ok(most<=12);assert.ok(queued<=6);
 }
});

test('Fire with nothing in the cutter\'s reach shoots the sidearm: two pistol bolts turn a bear 20 metres off, for the beam\'s 50 points',()=>{
 const {run,r,f}=landAt('dellin'),b=faceBear(f,20),before=r.score;
 const events=steps(run,1.2,fire);
 const shots=events.filter(e=>e.kind==='shot');assert.ok(shots.length>=2,'shots: '+shots.length);
 assert.ok(shots.every(e=>e.frame==='pistol'&&e.bolts===1));
 const tags=events.filter(e=>e.kind==='tagged');assert.deepEqual(tags[0],{kind:'tagged',bear:'bearT',hits:1,need:2});
 const bulls=events.filter(e=>e.kind==='bull');assert.equal(bulls.length,1);
 assert.equal(bulls[0].ground,true);assert.equal(bulls[0].by,'sidearm');assert.equal(bulls[0].points,Ground.PROWL.points);
 assert.equal(r.score,before+Ground.PROWL.points);assert.equal(b.turned,true);assert.equal(f.pack.bears.length,0);
});

test('one hit doesn\'t turn a bear; it waits for the second, however long after',()=>{
 const {run,f}=landAt('dellin'),b=faceBear(f,20);
 steps(run,.05,fire);steps(run,2,{});
 assert.equal(b.hits,1);assert.equal(b.turned,false);
 assert.equal(steps(run,.05,fire).length>=0,true);steps(run,1,{});
 assert.equal(b.turned,true);
});

test('a bolt reaches 80 metres: a bear 78 metres off down a clear line is hit and turned, and one beyond the reach is never hit',()=>{
 assert.equal(Kit.RANGE,80);
 // The way down the valley is clear of ground for 80 metres at 5 degrees off straight ahead.
 const along=5*Math.PI/180,{run,r,f}=landAt('dellin'),b=faceBear(f,78,{along});
 const events=steps(run,3.2,fire);
 assert.ok(events.some(e=>e.kind==='shot'));
 const tags=events.filter(e=>e.kind==='tagged');assert.deepEqual(tags.map(e=>e.hits),[1,2]);assert.equal(b.turned,true);
 // A bear 83 metres off is beyond the bolt's 80 metres, reach and body together: never hit, though it's aimed at.
 const far=landAt('dellin'),b2=faceBear(far.f,83,{along}),out=steps(far.run,3.2,fire);
 assert.ok(out.some(e=>e.kind==='shot'));assert.equal(out.filter(e=>e.kind==='tagged').length,0);assert.equal(b2.turned,false);
 // Bolts in flight go when their life is up.
 steps(far.run,2.5,{});assert.equal(far.f.gun.bolts.length,0);
});

// The hit area on a bear is its whole standing body, wider and taller than the old ball at its middle: a bolt that passes
// 1.05 metres to one side of its middle, or 1.5 metres above it, still finds it.
test('a bear\'s hit area forgives a bolt that passes wide or high of its middle',()=>{
 const wide=landAt('dellin'),b=faceBear(wide.f,20,{side:1.05}),w=wide.f.walker;
 // Aim straight down the valley at the middle's height: the bolt passes 1.05 metres to the bear's side.
 w.yaw=0;w.pitch=Math.atan2(b.y+Ground.SHOT.body-(w.y+Ground.WALK.eye),20);
 const wideOut=steps(wide.run,.7,fire);assert.equal(wideOut.filter(e=>e.kind==='tagged').length,1);assert.equal(b.hits,1);
 const high=landAt('dellin'),h=faceBear(high.f,15),wh=high.f.walker;
 // Aim at a point well above its middle, still inside the height of its body.
 wh.pitch=Math.atan2(h.y+2.5-(wh.y+Ground.WALK.eye),15);
 const highOut=steps(high.run,.6,fire);assert.equal(highOut.filter(e=>e.kind==='tagged').length,1);assert.equal(h.hits,1);
});

test('a bolt\'s hit makes a bear flinch: shoved back along the bolt\'s way for a moment, and it holds off coming on',()=>{
 const {run,r,f}=landAt('dellin'),b=faceBear(f,20);b.dazed=0;
 let tag=null;for(let i=0;i<120&&!tag;i++){run.step(.016,fire);tag=r.events.find(e=>e.kind==='tagged');}
 assert.ok(tag&&tag.hits===1,'hit once');assert.equal(b.hits,1);assert.ok(b.flinch>0,'flinching');assert.ok(b.vz<0,'shoved away from the pilot');
 const z=b.z;steps(run,.12,{});assert.ok(b.z<z-.08,'reeled back: '+(z-b.z));assert.ok(b.flinch>0);
 steps(run,1,{});assert.equal(b.flinch,0);
});

test('recoil builds with each volley, never past its cap, and settles once Fire is let go',()=>{
 const {run,f}=landAt('dellin');let peak=0;
 for(let i=0;i<40;i++){run.step(.016,fire);peak=Math.max(peak,f.gun.recoil);}
 assert.ok(peak>0.5,'peak '+peak);assert.ok(peak<=1.6+1e-9,'capped '+peak);assert.ok(f.gun.recoil>0.5);
 steps(run,1.2,{});assert.ok(f.gun.recoil<.05,'settled: '+f.gun.recoil);
 const long=landAt('dellin');let peakLong=0;
 for(let i=0;i<13;i++){long.run.step(.05,fire);peakLong=Math.max(peakLong,long.f.gun.recoil);}
 assert.ok(peakLong>0.5&&peakLong<=1.6+1e-9,'long frames: '+peakLong);
});

test('recoil is the same a moment after a volley, at any frame rate',()=>{
 const after=dt=>{const {run,f}=landAt('dellin');run.step(dt,fire);for(let i=1;i<Math.round(.2/dt);i++)run.step(dt,{});return f.gun.recoil;};
 const want=1.1*Math.exp(-9*.2);for(const dt of [1/240,1/60,.05])assert.ok(Math.abs(after(dt)-want)<1e-6,dt+': '+after(dt)+' not '+want);
});

test('a bear thrown back by a swipe drops its flinch, so none is left waiting when its daze is over',()=>{
 const b={x:0,z:-2,yaw:0,vx:0,vz:0,dazed:0,flinch:0};Ground.flinch(b,0,-1);assert.ok(b.flinch>0);
 Ground.thrown(b,{x:0,z:0});assert.ok(b.dazed>0);assert.equal(b.flinch,0);
 // And one already dazed doesn't take one.
 Ground.flinch(b,0,-1);assert.equal(b.flinch,0);
});

// A wild bear held where it lies till it wakes, the pilot aiming at it and firing: what happens.
function shootWild(run,f,b,x,z,seconds=5){
 const w=f.walker,events=[];f.wild=f.wild.filter(o=>o===b);f.caches.forEach(c=>{c.open=true;});
 for(let t=0;t<seconds&&!b.turned;t+=.016){
  if(b.idle)Object.assign(b,{x,z,y:Ground.height(f.valley,x,z),home:{x,z}});
  const d=Ground.toward(w,b);w.yaw=Math.atan2(d.x,-d.z);w.pitch=Math.atan2(b.y+Ground.SHOT.body-(w.y+Ground.WALK.eye),Math.hypot(d.x,d.z));
  run.step(.016,fire);events.push(...run.state.events);
 }
 return events;
}
test('a wild bear in sight past where it wakes is hit: the first bolt wakes it, once, and the second turns it',()=>{
 const {run,f}=landAt('dellin'),b=f.wild[0],w=f.walker,along=5*Math.PI/180,far=70;assert.ok(far>Ground.WILD.sight);
 Object.assign(w,{x:f.site.x,z:f.site.z,y:Ground.height(f.valley,f.site.x,f.site.z),vx:0,vy:0,vz:0});
 const events=shootWild(run,f,b,w.x+Math.sin(along)*far,w.z-Math.cos(along)*far);
 assert.deepEqual(events.filter(e=>e.kind==='wild'||e.kind==='tagged').map(e=>e.kind+(e.hits||'')),['wild','tagged1','tagged2']);
 assert.equal(b.turned,true);assert.equal(f.wild.length,0);assert.equal(f.pack.bears.length,0);
});
test('a wild bear across the world\'s edge is hit the near way round',()=>{
 const {run,f}=landAt('dellin'),b=f.wild[0],w=f.walker,half=Ground.OPEN.size/2,x=half-20,bx=Ground.wrap(x+62),g=(x,z)=>Ground.groundAt(f.valley,x,z);
 // Somewhere along the edge with nothing in the way between the pilot and the bear.
 let z=null;for(let k=-half+50;k<half-50&&z===null;k+=10){const a=g(x,k)+Ground.WALK.eye,c=g(bx,k)+Ground.SHOT.body;let clear=true;
  for(let i=1;i<62&&clear;i++)clear=g(Ground.wrap(x+i),k)<a+(c-a)*i/62-.4;if(clear)z=k;}
 assert.notEqual(z,null,'a clear line across the edge');
 Object.assign(w,{x,z,y:g(x,z),vx:0,vy:0,vz:0,away:true});
 const events=shootWild(run,f,b,bx,z);
 assert.deepEqual(events.filter(e=>e.kind==='tagged').map(e=>e.hits),[1,2]);assert.equal(b.turned,true);
});

test('with a cache in the cutter\'s reach, Fire cuts it open as before and fires nothing',()=>{
 const {run,f}=landAt('dellin'),w=f.walker,c=f.caches[0];
 Object.assign(w,{x:c.x+2,z:c.z,y:c.y,vx:0,vy:0,vz:0});w.yaw=Math.atan2(c.x-w.x,-(c.z-w.z));
 const events=steps(run,1.2,fire),cut=events.findIndex(e=>e.kind==='cache');
 assert.ok(cut>=0);assert.equal(events.slice(0,cut).filter(e=>e.kind==='shot').length,0);
 // Opened, there's nothing for the cutter, so Fire held on shoots.
 assert.ok(steps(run,.4,fire).some(e=>e.kind==='shot'));
});

test('a bear in the beam\'s reach is turned by the beam, not shot at',()=>{
 const {run,f}=landAt('dellin'),b=faceBear(f,8);
 const events=steps(run,1,fire),bull=events.findIndex(e=>e.kind==='bull');
 assert.ok(bull>=0);assert.equal(events.slice(0,bull).filter(e=>e.kind==='shot').length,0);assert.equal(b.turned,true);
 assert.equal(events[bull].by,undefined);
});

test('every frame, however tuned, fires the same bolts a second; a volley of three comes a third as often',()=>{
 for(const frame of Kit.ORDER)for(const tune of [{},{speed:28,spread:1,gap:.1,size:.6},{speed:56,spread:0,gap:.04,size:1.6}]){
  const {run,f}=landAt('dellin',{sidearm:{frame,...tune},found:Kit.FOUND});faceBear(f,33);
  const events=steps(run,6,fire),n=events.filter(e=>e.kind==='shot').reduce((a,e)=>a+e.bolts,0);
  const volleys=events.filter(e=>e.kind==='shot').length,each=Kit.FRAMES[frame].bolts;
  assert.ok(Math.abs(n/6-1/Kit.BASE.cooldown)<each/6+.01,frame+': '+n/6+' bolts a second');
  assert.ok(events.filter(e=>e.kind==='shot').every(e=>e.frame===frame&&e.bolts===each),frame);
  assert.ok(volleys>=Math.floor(6/(Kit.BASE.cooldown*each)),frame+' volleys '+volleys);
 }
});

test('the same shots land at the same moments at any frame rate',()=>{
 const when=dt=>{const {run,r,f}=landAt('dellin'),b=faceBear(f,22);let t=null;
  for(let i=0;i<Math.round(1.5/dt)&&t===null;i++){run.step(dt,fire);if(b.turned)t=r.time;}return t;};
 const a=when(.008),b=when(.05);assert.ok(a!==null&&b!==null);assert.ok(Math.abs(a-b)<.06,a+' '+b);
});

test('a repeater\'s burst leaves its three bolts a gap apart, and the burst goes on if Fire is let go',()=>{
 const {run,f}=landAt('dellin',{sidearm:{frame:'repeater',gap:.1},found:['repeater']});faceBear(f,33);
 run.step(.016,fire);assert.equal(f.gun.bolts.length,1);
 steps(run,.25,{});assert.equal(f.gun.bolts.length,3);
});

test('a scatter\'s fan leaves together, spread about the aim',()=>{
 const {run,f}=landAt('dellin',{sidearm:{frame:'scatter',spread:1},found:['scatter']});faceBear(f,33);
 run.step(.016,fire);const yaws=f.gun.bolts.map(b=>Math.atan2(b.dx,-b.dz));
 assert.equal(yaws.length,3);assert.ok(yaws[0]<yaws[1]&&yaws[1]<yaws[2]);
});

test('a frame not found can\'t be carried down: it\'s the pistol instead',()=>{
 const {r}=landAt('dellin',{sidearm:{frame:'lance'},found:['scatter','nonsense',7]});
 assert.deepEqual(r.kit.found,['scatter']);assert.equal(r.kit.carried.frame,'pistol');
 assert.equal(landAt('dellin',{sidearm:{frame:'lance'},found:['lance']}).r.kit.carried.frame,'lance');
});

test('a valley has a sidearm crate one landing in two, laid out from the run: clear of the rocks, the caches and the cells',()=>{
 let crates=0;const n=60;
 for(let seed=1;seed<=n;seed++){
  const galaxy=galaxyOf(5),run=Fight.createRun({galaxy,seed,at:indexOf(galaxy,'dellin')});run.take('land');const f=run.state.fight;
  const again=Fight.createRun({galaxy,seed,at:indexOf(galaxy,'dellin')});again.take('land');
  assert.deepEqual(again.state.fight.crate,f.crate,'the same run, the same crate');
  if(!f.crate)continue;crates++;
  assert.ok(Kit.FOUND.includes(f.crate.frame));assert.equal(f.crate.taken,false);
  const v=f.valley,c=f.crate;assert.equal(c.y,Ground.groundAt(v,c.x,c.z));
  assert.ok(v.rocks.every(k=>Math.hypot(c.x-k.x,c.z-k.z)>=k.r+Ground.CRATE.r));
  assert.ok([...f.caches,f.buried,...f.cells].every(o=>Math.hypot(c.x-o.x,c.z-o.z)>=Ground.CRATE.gap));
 }
 assert.ok(crates>n*.3&&crates<n*.7,'crates: '+crates);
});

// The first seed whose landing at a world has a crate.
function crateLanding(id,opts={}){
 for(let seed=1;seed<200;seed++){const out=landAt(id,{...opts,seed});if(out.f.crate)return out;}
 throw new Error('no crate');
}
test('walking into the crate arms the pilot with its frame, kept from then on; Swap goes between it and the one carried down',()=>{
 const {run,r,f}=crateLanding('dellin'),c=f.crate,w=f.walker;
 assert.equal(run.swap(),false,'nothing to swap to yet');assert.equal(f.arms.using,'carried');
 Object.assign(w,{x:c.x+3,z:c.z,y:Ground.height(f.valley,c.x+3,c.z),vx:0,vy:0,vz:0});w.yaw=-Math.PI/2;
 const events=steps(run,1.5,{thrust:true});
 assert.deepEqual(events.filter(e=>e.kind==='armed'),[{kind:'armed',frame:c.frame,name:Kit.FRAMES[c.frame].name,first:true}]);
 assert.equal(c.taken,true);assert.equal(f.arms.using,'found');assert.equal(f.arms.found.frame,c.frame);assert.deepEqual(r.kit.found,[c.frame]);
 assert.equal(run.swap(),true);assert.equal(f.arms.using,'carried');assert.deepEqual(r.events.slice(-1),[{kind:'swapped',frame:'pistol',name:'Pistol'}]);
 assert.equal(run.swap(),true);assert.equal(f.arms.using,'found');
 // What's fired is the frame in use.
 faceBear(f,33);const shot=steps(run,.1,fire).find(e=>e.kind==='shot');assert.equal(shot.frame,c.frame);
});

test('a crate of a frame already found arms the pilot all the same, and says it was had before',()=>{
 const first=crateLanding('dellin'),frame=first.f.crate.frame;
 const {run,f}=crateLanding('dellin',{found:[frame]}),c=f.crate,w=f.walker;
 Object.assign(w,{x:c.x+3,z:c.z,y:Ground.height(f.valley,c.x+3,c.z),vx:0,vy:0,vz:0});w.yaw=-Math.PI/2;
 const armed=steps(run,1.5,{thrust:true}).find(e=>e.kind==='armed');assert.equal(armed.first,c.frame!==frame);
});

test('the home record keeps the frames found, each once, in the frames\' order; anything else is left out',()=>{
 let r=Home.find(Home.fresh(),'lance');r=Home.find(r,'scatter');r=Home.find(r,'lance');r=Home.find(r,'pistol');r=Home.find(r,'nonsense');
 assert.deepEqual(r.sidearms,['scatter','lance']);
 assert.deepEqual(Home.read(Home.write(r)),r);
 assert.deepEqual(Home.read(JSON.stringify({sidearms:['repeater','x',5,'repeater']})).sidearms,['repeater']);
 assert.deepEqual(Home.fresh().sidearms,[]);
});

test('bolts stop where they meet the ground',()=>{
 const {run,f}=landAt('dellin'),w=f.walker;faceBear(f,33);w.pitch=-.6;
 run.step(.016,fire);assert.equal(f.gun.bolts.length,1);steps(run,.3,{});assert.equal(f.gun.bolts.length,0);
});

test('aboard, the sidearm is put away: no bolts are left in flight',()=>{
 const {run,f}=landAt('dellin');faceBear(f,33);run.step(.016,fire);assert.equal(f.gun.bolts.length,1);
 const w=f.walker;Object.assign(w,{x:f.pad.hatch.x+.5,z:f.pad.hatch.z,y:Ground.height(f.valley,f.pad.hatch.x+.5,f.pad.hatch.z),away:true});
 steps(run,.1,{});assert.equal(f.phase,'up');assert.equal(f.gun.bolts.length,0);
});

// Codex on #427: hits and the beam taken in the order they happen within a step.
// A bolt in flight towards a bear, this far short of its middle.
function boltAt(f,b,short){
 const w=f.walker,G=Ground,e=G.eye(w),mid={x:b.x,y:b.y+G.SHOT.body,z:b.z},d=Math.hypot(mid.x-e.x,mid.y-e.y,mid.z-e.z);
 const u={x:(mid.x-e.x)/d,y:(mid.y-e.y)/d,z:(mid.z-e.z)/d},k=d-short;
 f.gun.bolts.push({id:++f.gun.ids,x:e.x+u.x*k,y:e.y+u.y*k,z:e.z+u.z*k,dx:u.x,dy:u.y,dz:u.z,speed:40,left:.5,from:-Infinity,size:1,colour:'#ffffff',frame:'pistol'});
}
test('a bear a bolt turns while the beam is about to turn it is turned once: one bull, 50 points, and no other bear goes',()=>{
 const {run,r,f}=landAt('dellin'),b=faceBear(f,8);b.hits=1;
 const other={...b,id:'bearO',x:b.x+40,z:b.z+40,hits:0};other.y=Ground.height(f.valley,other.x,other.z);f.pack.bears.push(other);
 f.walker.cut={id:b.id,held:Ground.BEAM.hold-.03};boltAt(f,b,.9+.4);
 const before=r.score;run.step(.05,fire);
 assert.equal(r.events.filter(e=>e.kind==='bull').length,1);assert.equal(r.score,before+50);
 assert.deepEqual(f.pack.bears.map(x=>x.id),['bearO']);assert.equal(f.pack.bulls.length,1);
});
test('a bolt behind one that turns a bear flies on past it to the bear behind, at any frame rate',()=>{
 const rear=dt=>{const {run,f}=landAt('dellin'),front=faceBear(f,20);front.hits=1;
  const back={...front,id:'bearB',x:front.x,z:front.z-1.6,hits:0};back.y=front.y;f.pack.bears.push(back);
  boltAt(f,front,1.1);boltAt(f,front,1.6);
  for(let t=0;t<.3-1e-9;t+=dt)run.step(dt,{});return back.hits||0;};
 assert.equal(rear(.005),rear(.05));assert.equal(rear(.05),1);
});
test('bolts in flight hit nothing once the pilot is aboard',()=>{
 const {run,r,f}=landAt('dellin'),w=f.walker,h=f.pad.hatch,b=faceBear(f,20);b.hits=1;
 Object.assign(w,{x:h.x+.5,z:h.z,y:Ground.height(f.valley,h.x+.5,h.z),away:true});
 boltAt(f,b,1.6);const before=r.score;run.step(.05,{});
 const kinds=r.events.map(e=>e.kind);assert.ok(kinds.includes('aboard'));
 assert.equal(kinds.includes('bull'),false);assert.equal(kinds.includes('tagged'),false);assert.equal(r.score,before);
});
