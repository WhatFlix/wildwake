// Wildwake, milestone 1, step 7 (docs/WILDWAKE.md, "Showing a friend"): an outpost code ("POST1-…") carries an
// outpost to a friend's device, where they can land at it in their own game. Without a server their visit can't change
// it. Pure: the code (static/keys/postcode.js) and the visits a home keeps (static/keys/home.js).
const test=require('node:test');const assert=require('node:assert/strict');
const Post=require('./static/keys/postcode.js'),Home=require('./static/keys/home.js');
const T0=Date.parse('2026-11-09T12:00:00Z');

test('an outpost becomes a short code and back: its world by exact coin id, what is built, and the pilot\'s name',()=>{
 const post={world:'sunmere',tiers:{mine:true,dome:false,drill:true,bay:false},pilot:'Ash'};
 const code=Post.encode(post);
 assert.match(code,/^POST1-[0-9A-HJKMNP-TV-Z]+$/);assert.ok(code.length<60,code);
 assert.deepEqual(Post.decode(code),post);
 // Read however it's pasted: lower case, spaces, dashes, and the letters people mistake for digits.
 assert.deepEqual(Post.decode(' '+code.toLowerCase().replace(/(.{4})/g,'$1 ')+' '),post);
 // A pad and beacon alone, no pilot's name: the name reads as empty.
 assert.deepEqual(Post.decode(Post.encode({world:'injective-protocol',tiers:{}})),{world:'injective-protocol',tiers:{mine:false,dome:false,drill:false,bay:false},pilot:''});
});

test('a code mistyped, edited or made up reads as nothing, never as another outpost',()=>{
 const code=Post.encode({world:'corvane',tiers:{mine:true},pilot:'Ash'});
 const swap=code.slice(0,-3)+(code.at(-3)==='A'?'B':'A')+code.slice(-2);
 for(const bad of [swap,code.slice(0,-2),'POST1-','POST2'+code.slice(5),'KEYS1-ABC','',null,7,{},code+'X'.repeat(200)])
  assert.equal(Post.decode(bad),null,String(bad));
 // A world id that isn't a coin id can't be written.
 assert.equal(Post.encode({world:'bad id!',tiers:{}}),null);assert.equal(Post.encode({world:'',tiers:{}}),null);
 // A pilot's name is kept as the logbook keeps it: letters, digits, spaces and a little punctuation, up to 20.
 assert.equal(Post.decode(Post.encode({world:'corvane',tiers:{},pilot:'<b>Ash</b> the very long pilot name'})).pilot,'bAshb the very long');
});

test('a home keeps up to 8 visits by world id, each the latest code for it; a visit can be forgotten',()=>{
 let r=Home.fresh();
 const v=w=>Post.decode(Post.encode({world:w,tiers:{mine:true},pilot:'Ash'}));
 r=Home.visit(r,v('sunmere'),T0);
 assert.deepEqual(r.visits.sunmere,{tiers:{mine:true,dome:false,drill:false,bay:false},pilot:'Ash',at:new Date(T0).toISOString()});
 r=Home.visit(r,{...v('sunmere'),pilot:'Bo'},T0+1000);assert.equal(r.visits.sunmere.pilot,'Bo','the latest code for a world');
 for(let i=0;i<12;i++)r=Home.visit(r,v('world-'+i),T0+2000+i);
 assert.equal(Object.keys(r.visits).length,Home.MOST_VISITS);assert.equal(Home.MOST_VISITS,8);
 assert.ok(r.visits['world-11']&&!r.visits.sunmere,'the oldest go first');
 r=Home.forget(r,'world-11');assert.equal(r.visits['world-11'],undefined);
 assert.deepEqual(Home.read(Home.write(r)).visits,r.visits);
 // Nothing that isn't a decoded outpost is kept; an inherited name is never one.
 assert.deepEqual(Home.visit(r,null,T0),r);assert.deepEqual(Home.visit(r,{world:'constructor',tiers:{}},T0).visits.constructor,{tiers:{mine:false,dome:false,drill:false,bay:false},pilot:'',at:new Date(T0).toISOString()});
 const broken=Home.read(JSON.stringify({visits:{sunmere:{tiers:{mine:'yes'},pilot:7,at:'never'},'bad id!':{tiers:{}}}}));
 assert.deepEqual(broken.visits,{sunmere:{tiers:{mine:false,dome:false,drill:false,bay:false},pilot:'',at:null}});
});

test('a visit is for the market\'s galaxy only, and a world with an outpost of your own shows your own',()=>{
 let r=Home.build(Home.fresh(),'corvane',T0);
 r=Home.visit(r,Post.decode(Post.encode({world:'corvane',tiers:{bay:true},pilot:'Ash'})),T0);
 r=Home.visit(r,Post.decode(Post.encode({world:'sunmere',tiers:{mine:true},pilot:'Bo'})),T0);
 assert.deepEqual(Home.visitsFor(r,{practice:false}),{sunmere:{tiers:{mine:true,dome:false,drill:false,bay:false},pilot:'Bo'}});
 assert.deepEqual(Home.visitsFor(r,{practice:true}),{});
});

// In a run (static/keys/fight.js): landing at a world with a friend's outpost shows theirs at the level site, built as
// their code says, and nothing can be built there or taken from it.
test('landing at a friend\'s outpost shows it, built as their code says; nothing is built there, and nothing is taken',()=>{
 const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js');
 const coin=(id,rank,change,home)=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home});
 const galaxy=World.build({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true}],
  coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('dellin',6,.5,'glass-verge')]},5);
 const land=(opts)=>{const run=Fight.createRun({galaxy,seed:77,at:galaxy.systems.findIndex(s=>s.id==='dellin'),...opts}),r=run.state;r.shields=1;
  assert.equal(run.take('land'),true);const f=r.fight,b=f.beacon,s=r.flight.ship;
  Object.assign(s,{x:b.x+b.nx*12,y:b.y+b.ny*12,z:b.z+b.nz*12,vx:-b.nx*60,vy:-b.ny*60,vz:-b.nz*60});
  s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(-b.ny)));
  const events=[];for(let i=0;i<200&&f.phase==='beacon';i++){run.step(.016,{thrust:true});events.push(...r.events);}
  for(let i=0;i<2000&&f.phase!=='ground';i++){run.step(.016,{});events.push(...r.events);}
  f.pack.next=Infinity;return {run,r,f,events};};
 const {run,r,f,events}=land({visits:{dellin:{tiers:{mine:true,dome:true,bay:true},pilot:'Ash'},'bad id!':{tiers:{}}}});
 assert.equal(f.outpost,false);assert.deepEqual(f.visit,{pilot:'Ash'});
 // No bears lie out in the open country at a friend's outpost, whose bears are the outpost's (docs/WILDWAKE.md, step 8).
 assert.deepEqual(f.wild,[]);assert.ok(land({}).f.wild.length>0,'but there are on the same world without the visit');
 assert.deepEqual(f.tiers,{mine:true,dome:true,drill:false,bay:true,stock:0});
 assert.deepEqual(Object.keys(r.visits),['dellin']);
 assert.equal(run.nextTier(),null);assert.equal(f.site.open,true);
 assert.deepEqual(events.find(e=>e.kind==='out'),{kind:'out',world:'dellin',name:'dellin',practice:false,wind:false,lightning:false,visit:'Ash'});
 // A friend's repair bay is theirs: it mends nothing of yours.
 assert.equal(r.shields,1);assert.equal(events.filter(e=>e.kind==='repaired').length,0);
 // Holding Fire in the ring builds nothing, whatever's in the hold.
 r.salvage.parts=40;const w=f.walker;Object.assign(w,{x:f.site.x+.6,z:f.site.z,y:f.site.y,vx:0,vy:0,vz:0,yaw:Math.PI/2});
 const built=[];for(let i=0;i<120;i++){run.step(.016,{fire:true});built.push(...r.events.filter(e=>e.kind==='built'));}
 assert.deepEqual(built,[]);assert.equal(r.salvage.parts,40);
 // An outpost of your own there is the one shown.
 const mine=land({outposts:['dellin'],visits:{dellin:{tiers:{bay:true},pilot:'Ash'}}});
 assert.equal(mine.f.outpost,true);assert.equal(mine.f.visit,null);
});

// Step 7, part 2 (docs/WILDWAKE.md, "Showing a friend"): at a friend's outpost the bears head for it, not the
// pilot. One that reaches it gets through and does no harm; turned before it does, it's a bull as ever. Once all have
// come, the defence is said, with a bonus if none got through. It's in this run only: nothing is kept for the friend.
test('at a friend\'s outpost the bears head for it: let through they do no harm, and turned they hold it, for a bonus',()=>{
 const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js'),Ground=require('./static/keys/ground.js');
 const coin=(id,rank,change,home)=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home});
 const galaxy=World.build({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true}],
  coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('dellin',6,.5,'glass-verge')]},5);
 const land=(opts)=>{const run=Fight.createRun({galaxy,seed:77,at:galaxy.systems.findIndex(s=>s.id==='dellin'),...opts}),r=run.state;
  assert.equal(run.take('land'),true);const f=r.fight,b=f.beacon,s=r.flight.ship;
  Object.assign(s,{x:b.x+b.nx*12,y:b.y+b.ny*12,z:b.z+b.nz*12,vx:-b.nx*60,vy:-b.ny*60,vz:-b.nz*60});
  s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(-b.ny)));
  for(let i=0;i<200&&f.phase==='beacon';i++)run.step(.016,{thrust:true});
  for(let i=0;i<2000&&f.phase!=='ground';i++)run.step(.016,{});
  assert.equal(f.phase,'ground');return {run,r,f};};
 const visits={dellin:{tiers:{mine:true},pilot:'Ash'}},all=Ground.PROWL.all[Ground.tier(0)];
 // Left alone, with the pilot by the ship: every bear makes for the outpost and gets through, and none swipes the pilot.
 {const {run,r,f}=land({visits}),events=[];assert.deepEqual(f.defence,{turned:0,breached:0,held:false});
  for(let i=0;i<8000&&!f.defence.held;i++){run.step(.016,{});events.push(...r.events);}
  const first=events.find(e=>e.kind==='prowler');assert.equal(first.visit,'Ash');
  assert.equal(events.filter(e=>e.kind==='breach').length,all);assert.equal(events.filter(e=>e.kind==='swipe').length,0);
  assert.equal(r.shields,3);
  assert.deepEqual(events.find(e=>e.kind==='held'),{kind:'held',turned:0,breached:all,points:0,score:r.score,visit:'Ash'});
  assert.deepEqual(r.visits,Fight.createRun({galaxy,visits}).state.visits,'the friend\'s outpost is as their code says');}
 // Standing at it and turning each as it comes: held, every bear a bull, with the bonus.
 {const {run,r,f}=land({visits}),events=[],w=f.walker;
  for(let i=0;i<8000&&!f.defence.held;i++){
   Object.assign(w,{x:f.site.x,z:f.site.z,y:f.site.y,vx:0,vy:0,vz:0});
   const b=f.pack.bears[0];if(b)w.yaw=Math.atan2(b.x-w.x,-(b.z-w.z));
   run.step(.016,{fire:!!b});events.push(...r.events);}
  const held=events.find(e=>e.kind==='held');
  assert.equal(held.turned,all);assert.equal(held.breached,0);assert.equal(held.points,150);
  assert.equal(events.filter(e=>e.kind==='bull'&&e.ground).length,all);assert.equal(events.filter(e=>e.kind==='breach').length,0);
  assert.equal(events.filter(e=>e.kind==='held').length,1,'said once');}
 // At a world of your own, or with no outpost there, the bears come for the pilot, as ever.
 {const {f}=land({outposts:['dellin']});assert.equal(f.defence,null);}
 {const {f}=land({});assert.equal(f.defence,null);}
});
// Codex on #461: a bear turned in the same frame it reaches the outpost is turned or gets through by which came first,
// never by the frame rate.
test('a bear turned just before or just after it reaches a friend\'s outpost: the same whether a frame is long or short',()=>{
 const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js'),Ground=require('./static/keys/ground.js');
 const coin=(id,rank,change,home)=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home});
 const galaxy=World.build({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true}],
  coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('dellin',6,.5,'glass-verge')]},5);
 const P=Ground.PROWL;
 // The pilot at the outpost's middle facing one bear coming straight in, this far past the ring's edge; Fire held for
 // a second and a half in steps of this length. Whether it was turned, and the points.
 const play=(off,dt,stand=0,fire=true,left=null,setup=null)=>{const run=Fight.createRun({galaxy,seed:77,at:galaxy.systems.findIndex(s=>s.id==='dellin'),visits:{dellin:{tiers:{},pilot:'Ash'}}}),r=run.state;
  run.take('land');const f=r.fight,bc=f.beacon,s=r.flight.ship;
  Object.assign(s,{x:bc.x+bc.nx*12,y:bc.y+bc.ny*12,z:bc.z+bc.nz*12,vx:-bc.nx*60,vy:-bc.ny*60,vz:-bc.nz*60});
  s.yaw=Math.atan2(-bc.nx,bc.nz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(-bc.ny)));
  for(let i=0;i<200&&f.phase==='beacon';i++)run.step(.016,{thrust:true});
  for(let i=0;i<2000&&f.phase!=='ground';i++)run.step(.016,{});
  f.pack.next=r.time;run.step(.016,{});assert.equal(f.pack.bears.length,1);
  f.pack.come=P.all[Ground.tier(f.level)];f.pack.next=Infinity;
  const w=f.walker,b=f.pack.bears[0],far=f.site.r+P.r+off;
  const wz=f.site.z-stand;Object.assign(w,{x:f.site.x,z:wz,y:Ground.height(f.valley,f.site.x,wz),vx:0,vy:0,vz:0,yaw:0,cut:null});
  Object.assign(b,{x:f.site.x,z:f.site.z-far,y:Ground.height(f.valley,f.site.x,f.site.z-far),dazed:0,vx:0,vz:0});
  // A second bear, dazed far off, that nothing should touch.
  const other={id:'other',bear:true,x:f.site.x+30,z:f.site.z+30,y:0,vx:0,vz:0,yaw:0,dazed:99,turned:false,bound:0,round:0,side:1};
  f.pack.bears.push(other);const score=r.score;if(left!==null)w.cut={id:b.id,held:Ground.BEAM.hold-left};if(setup)setup(f,b,r);
  for(let t=0;t<1.5-1e-9;t+=dt)run.step(dt,{fire});
  return {turned:f.defence.turned,through:f.defence.breached,points:r.score-score,shields:r.shields,other:f.pack.bears.includes(other)};};
 const ends=new Set();
 for(const off of [1.6,1.8,1.9,1.95,2,2.05,2.1,2.2,2.4]){
  const long=play(off,.05),short=play(off,.005);
  assert.deepEqual(long,short,'starting '+off+' past the ring');assert.equal(long.turned+long.through,1);ends.add(long.turned);
  assert.equal(long.other,true,'the other bear is untouched');
 }
 // Codex on #461: finer, round where a turn and a crossing meet in the same frame. At 1.92 the bear reaches the ring
 // at 0.6 s, just as the beam's hold does: a true tie, left out.
 for(const off of [1.86,1.88,1.89,1.9,1.91,1.93,1.94,1.96,1.98]){const long=play(off,.05),short=play(off,.005);
  assert.deepEqual(long,short,'starting '+off.toFixed(2)+' past the ring, finely');assert.equal(long.other,true);}
 // Codex on #461: the beam all but done on a bear just outside the ring: it gets through first, and isn't turned after.
 for(const [off,left] of [[.03,.03],[.03,.02],[.02,.04],[.06,.01]]){const long=play(off,.05,0,true,left),short=play(off,.005,0,true,left);
  assert.deepEqual(long,short,'the beam '+left+' s from done, starting '+off+' past the ring');assert.equal(long.turned+long.through,1);assert.equal(long.other,true);}
 // Codex on #461: a bolt already flying at a bear about to get through, with another bear behind it a hit from being
 // turned. If the first gets through before the bolt reaches it, the bolt flies on and turns the one behind.
 const behind=(f,b,r)=>{const y=b.y+Ground.SHOT.body,u={...b,id:'behind',z:b.z-2,x:b.x,hits:1,dazed:99};u.y=Ground.height(f.valley,u.x,u.z);f.pack.bears.push(u);
  f.gun.bolts.push({id:99,x:b.x,y,z:b.z+Ground.SHOT.hit+1,dx:0,dy:0,dz:-1,speed:Ground.SHOT.speed||60,left:1,from:r.time,size:.1,colour:'#fff',frame:'x'});};
 for(const off of [.01,.02,.03]){const long=play(off,.05,0,false,null,behind),short=play(off,.005,0,false,null,behind);
  assert.deepEqual(long,short,'a bolt past a bear through, starting '+off+' past the ring');}
 // Codex on #461: and with the pilot in the bear's way but safe for a moment after a hit, its swipe throws nothing, so
 // it still gets through, and the bolt flies on past it.
 const safe=(f,b,r)=>{behind(f,b,r);r.safe=2;};
 for(const off of [.01,.02,.03]){const stand=Ground.SITE.r+P.r-1,long=play(off,.05,stand,false,null,safe),short=play(off,.005,stand,false,null,safe);
  assert.deepEqual(long,short,'a bolt past a bear through, the pilot safe in its way, starting '+off+' past the ring');assert.equal(long.through,1);}
 // Codex on #461: a bolt turns one bear before its swipe, so that swipe never happens and opens no safe moment; the
 // bear behind it, just outside the ring, does swipe the pilot and is thrown, so it doesn't get through, and the bolt
 // flying at it meets it rather than flying on to a third.
 const two=(f,b,r)=>{const h=(x,z)=>Ground.height(f.valley,x,z),S=f.site;
  for(const ax of [-.6,.6]){const a={...b,id:'first'+ax,x:S.x+ax,z:S.z-3.9,hits:1,dazed:0};a.y=h(a.x,a.z);f.pack.bears.unshift(a);
   f.gun.bolts.push({id:98,x:a.x,y:a.y+Ground.SHOT.body,z:a.z,dx:0,dy:0,dz:-1,speed:60,left:.01,from:r.time,size:.1,colour:'#fff',frame:'x'});}
  const u={...b,id:'behind',z:b.z-2,hits:1,dazed:99};u.y=h(u.x,u.z);f.pack.bears.push(u);
  f.gun.bolts.push({id:99,x:b.x,y:b.y+Ground.SHOT.body,z:b.z+Ground.SHOT.hit+.5,dx:0,dy:0,dz:-1,speed:60,left:1,from:r.time,size:.1,colour:'#fff',frame:'x'});};
 for(const off of [.01,.02,.03]){const stand=Ground.SITE.r+P.r-1,long=play(off,.05,stand,false,null,two),short=play(off,.005,stand,false,null,two);
  assert.deepEqual(long,short,'a bolt turning a bear before its swipe, starting '+off+' past the ring');}
 // Codex on #461: lightning falling on the pilot just after a step begins, in a step that's split where a bear gets
 // through: not safe before the split, so it takes a shield however long the step. And a bear already at the outpost
 // at a step's start doesn't stop the step being split for another later in it.
 const strike=(f,b,r)=>{const w=f.walker;f.weather.lightning=true;f.nextStrike=null;
  f.strikes.push({id:90,at:r.time+.005,x:w.x,y:w.y,z:w.z,r:3,struck:false});};
 const inside=(f,b,r)=>{strike(f,b,r);const a={...b,id:'inside',x:f.site.x+1,z:f.site.z,dazed:0};a.y=Ground.height(f.valley,a.x,a.z);f.pack.bears.unshift(a);};
 for(const setup of [strike,inside])for(const off of [.05,.08,.12]){const long=play(off,.05,0,false,null,setup),short=play(off,.005,0,false,null,setup);
  assert.deepEqual(long,short,(setup===strike?'lightning':'lightning, a bear inside')+', starting '+off+' past the ring');assert.equal(long.shields,2);}
 // Codex on #461: the pilot inside the ring in the bear's way, not firing: the swipe throws the bear back, and the
 // crossing it was heading for no longer happens, whatever the frame.
 for(const off of [.02,.05,.08,.12,.2]){
  const stand=Ground.SITE.r+P.r-1,long=play(off,.05,stand,false),short=play(off,.005,stand,false);
  assert.deepEqual(long,short,'thrown, starting '+off+' past the ring');}
 assert.deepEqual([...ends].sort(),[0,1],'some turned in time and some not');
});
