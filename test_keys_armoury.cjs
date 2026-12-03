// Wildwake's armoury (static/keys/armoury.js) and the weapon in a run (static/keys/fight.js), without a browser: the
// Taurus's laser to start, firing just as before; every weapon fair, the same bolts a second and the same reach; a twin's
// bolts side by side, a fan's spread, a burst's one after another, at any frame rate; and a weapon as a code and back.
const test=require('node:test');const assert=require('node:assert/strict');
const A=require('./static/keys/armoury.js');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js');
const seeded=seed=>{let s=seed;return ()=>(s=s*16807%2147483647)/2147483647;};
const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
// A labelled, made-up snapshot, as in test_keys_fight.cjs: the core is stormy, so it offers a defence.
function snapshot(){
 return {fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
  coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),
   coin('sunmere',4,-25,'starherd-reach'),coin('brindle',5,null,'starherd-reach'),coin('dellin',6,.5,'glass-verge')]};
}
const newRun=(weapon,seed=77)=>{const run=Fight.createRun({galaxy:World.build(snapshot(),5),seed,weapon});assert.equal(run.take('defend'),true);return run;};
// Hold fire for a while at a frame rate, counting the bolts that leave and when each one's reach ends.
function holdFire(run,seconds,dt){
 const seen=new Set(),ends=[];let shots=0;
 for(let t=0;t<seconds-1e-9;t+=dt){run.step(dt,{fire:true});
  for(const l of run.state.lasers)if(!seen.has(l)){seen.add(l);shots++;ends.push(run.state.time+l.life);}}
 return {shots,ends};
}
const anyWeapon=R=>A.tidy({frame:A.ORDER[Math.floor(R()*A.ORDER.length)],speed:200+R()*140,spread:R(),gap:.03+R()*.05,size:.6+R(),colour:'#'+Math.floor(R()*0xffffff).toString(16).padStart(6,'0'),name:'Test'});

test('the Taurus\'s laser is the weapon every pilot starts with, and fires just as the laser always has',()=>{
 const s=A.shots(A.DEFAULT);
 assert.deepEqual({speed:s.speed,life:s.life,cooldown:s.cooldown,most:s.most},{speed:Fight.LASER.speed,life:Fight.LASER.life,cooldown:Fight.LASER.cooldown,most:Fight.LASER.most});
 assert.deepEqual(s.bolts,[{side:0,up:0,yaw:0,pitch:0,delay:0}]);
 assert.deepEqual(A.tidy(undefined),A.DEFAULT);assert.equal(A.DEFAULT.colour,'#5dff9a','the laser\'s own green');
 // A run with no weapon chosen and one with the laser chosen play out the same, shot for shot.
 const a=newRun(),b=newRun(A.DEFAULT);
 for(let i=0;i<400;i++){const input={fire:i%30<20,left:i%90<30};a.step(.016,input);b.step(.016,input);}
 assert.deepEqual(b.state.lasers,a.state.lasers);assert.equal(b.state.score,a.state.score);assert.equal(b.state.turned,a.state.turned);
});

test('every weapon is fair: whatever its frame and tuning, the same bolts a second and the same reach',()=>{
 const R=seeded(5),base=A.stats(A.DEFAULT);
 for(let i=0;i<300;i++){const w=anyWeapon(R),s=A.stats(w),shots=A.shots(w);
  assert.equal(s.perSecond,base.perSecond,w.frame);assert.equal(s.reach,base.reach,w.frame);
  assert.ok(shots.most>=shots.bolts.length,'a whole volley can be in flight');
  for(const b of shots.bolts){assert.ok(Math.abs(b.side)<=1.6&&Math.abs(b.yaw)<=.1&&b.delay>=0&&b.delay<shots.cooldown);}}
 // And in a run: held fire for 6 seconds, each frame fires as many bolts as the laser, give or take one volley.
 const laser=holdFire(newRun(),6,1/60).shots;
 for(const frame of A.ORDER){const n=A.FRAMES[frame].bolts,got=holdFire(newRun({frame}),6,1/60).shots;
  assert.ok(Math.abs(got-laser)<=n,frame+': '+got+' against '+laser);}
});

test('a twin\'s bolts leave side by side, a fan\'s spread out from the aim, and a quad does both',()=>{
 const run=newRun({frame:'twin',spread:1});run.state.fight.bears.length=0;run.state.fight.next=1e9;
 run.step(.016,{fire:true});const [a,b]=run.state.lasers;
 const s=run.state.flight.ship,right={x:Math.cos(s.yaw),z:Math.sin(s.yaw)};
 const apart=(a.x-b.x)*right.x+(a.z-b.z)*right.z;assert.ok(Math.abs(Math.abs(apart)-3.2)<1e-6,'1.6 either side: '+apart);
 assert.ok(Math.abs(a.vx-b.vx)<1e-9&&Math.abs(a.vz-b.vz)<1e-9,'parallel');
 const fan=newRun({frame:'tri',spread:1});fan.state.fight.bears.length=0;fan.state.fight.next=1e9;
 fan.step(.016,{fire:true});const dirs=fan.state.lasers.map(l=>Math.atan2(l.vx,-l.vz));
 assert.equal(dirs.length,3);assert.ok(Math.abs((dirs[2]-dirs[1])-.1)<1e-6&&Math.abs((dirs[1]-dirs[0])-.1)<1e-6,dirs.join());
 const quad=newRun({frame:'quad'});quad.state.fight.bears.length=0;quad.state.fight.next=1e9;
 for(let i=0;i<6;i++)quad.step(.016,{fire:true});assert.equal(quad.state.lasers.length,4);
});

test('a burst\'s bolts follow one another, and each one\'s reach ends at the same moment at any frame rate',()=>{
 const w={frame:'burst',gap:.05};
 const at=dt=>{const run=newRun(w);run.state.fight.bears.length=0;run.state.fight.next=1e9;return holdFire(run,1.5,dt);};
 const slow=at(1/30),fast=at(1/120);
 assert.equal(slow.shots,fast.shots);
 // The first bolt of each volley leaves at a frame, so the rest keep the same gap after it to within a frame.
 for(let i=0;i<slow.ends.length;i++)assert.ok(Math.abs(slow.ends[i]-fast.ends[i])<=1/30+1e-9,i+': '+slow.ends[i]+' '+fast.ends[i]);
 // A jump cancels the bolts still to leave.
 const run=newRun(w);run.step(.016,{fire:true});assert.equal(run.state.lasers.length,1);assert.equal(run.state.queued.length,2);
 const next=World.neighbours(run.state.flight.galaxy,run.state.flight.system)[0];assert.equal(run.target(next),true);assert.equal(run.jump(),true);
 for(let i=0;i<10;i++)run.step(.016,{});assert.equal(run.state.queued.length,0);assert.equal(run.state.lasers.length,1,'no bolt left after the jump');
});

test('a slower bolt lives longer and a faster one shorter, so every bolt reaches as far; a slow weapon may have more in flight',()=>{
 const slow=A.shots({speed:200}),fast=A.shots({speed:340});
 assert.ok(Math.abs(slow.speed*slow.life-A.RANGE)<1e-9&&Math.abs(fast.speed*fast.life-A.RANGE)<1e-9);
 assert.ok(slow.life>fast.life);assert.ok(slow.most>=fast.most);
});

test('a weapon goes into a code and comes back exactly the same, the Taurus\'s laser too, and any code is a weapon or nothing',()=>{
 const R=seeded(9);
 for(let i=0;i<300;i++){const w=anyWeapon(R),code=A.encode(w),back=A.decode(code);
  assert.match(code,/^ARMS1-[0-9A-HJKMNP-TV-Z]+$/);assert.ok(back);assert.equal(A.encode(back),code);
  assert.equal(back.frame,w.frame);assert.equal(back.colour,w.colour);assert.equal(back.name,w.name);
  for(const k of Object.keys(A.SLIDERS))assert.equal(back[k],w[k],k);}
 const code=A.encode(A.DEFAULT);assert.deepEqual(A.decode(code),A.DEFAULT);assert.deepEqual(A.shots(A.decode(code)),A.shots(A.DEFAULT));
 assert.deepEqual(A.decode(code.toLowerCase()),A.decode(code));
 for(let i=6;i<code.length;i++){const bad=code.slice(0,i)+(code[i]==='0'?'1':'0')+code.slice(i+1),d=A.decode(bad);if(d)assert.deepEqual(A.tidy(d),d);}
 for(const junk of ['','ARMS1-','KEYS1-ABC','hello',null,42,'ARMS1-'+'Z'.repeat(200)])assert.equal(A.decode(junk),null,String(junk));
});

test('any design is a whole weapon, with a name safe to show anywhere',()=>{
 assert.deepEqual(A.tidy({frame:'laser cannon',speed:9999,spread:-4,gap:'x',size:NaN,colour:'red',name:'<b>Zap</b>!!'}),
  {...A.DEFAULT,frame:'single',speed:340,spread:0,name:'bZapb'});
 assert.equal(A.cleanName('x'.repeat(40)).length,20);
});

test('nothing in the armoury is worth money or reads the market',()=>{
 const text=require('node:fs').readFileSync('static/keys/armoury.js','utf8').replace(/\/\/.*$/gm,'');
 assert.ok(!/\b(usd|dollars?|price|buy|sell|purchase|wallet|token|coin|market|change_24h)\b/i.test(text));
});

const H=require('./static/keys/hangar.js');
test('in the hangar: the Taurus\'s laser is fitted to start, single and twin are free, and the other frames unlock with parts',()=>{
 const h=H.fresh();assert.deepEqual(H.weapon(h),A.DEFAULT);
 const frames=H.choices().filter(c=>c.slot==='frame');assert.deepEqual(frames.map(c=>c.shape),A.ORDER);
 assert.deepEqual(frames.filter(c=>c.free).map(c=>c.shape),['single','twin']);
 for(let i=H.FREE_FRAMES+1;i<frames.length;i++)assert.ok(frames[i].cost.parts>frames[i-1].cost.parts);
 // A locked frame can be tuned and looked at, but not fitted.
 const burst=A.tidy({frame:'burst',colour:'#ff8800'});
 assert.deepEqual(H.lockedWeapon(h,burst).map(c=>c.id),['frame:burst']);assert.equal(H.fit(h,burst).error,'locked');
 const twin=A.tidy({frame:'twin',spread:1});assert.equal(H.fit(h,twin).error,null);assert.deepEqual(H.weapon(H.fit(h,twin).hangar),twin);
 const rich={...h,parts:20},out=H.unlock(rich,'frame:burst');assert.equal(out.error,null);
 assert.equal(out.hangar.parts,20-frames.find(c=>c.shape==='burst').cost.parts);
 const fitted=H.fit(out.hangar,burst);assert.equal(fitted.error,null);assert.equal(H.weapon(fitted.hangar).frame,'burst');
});

test('the weapon fitted is kept with the hangar and read back safely',()=>{
 const h=H.fit({...H.fresh(),unlocked:['frame:quad']},A.tidy({frame:'quad',name:'Hail'})).hangar;
 const back=H.read(H.write(h));assert.equal(back.weapon,h.weapon);assert.equal(H.weapon(back).name,'Hail');
 assert.equal(H.read(JSON.stringify({weapon:'ARMS1-NOPE'})).weapon,A.encode(A.DEFAULT));
 // A hangar kept before the armoury came in has the laser fitted.
 assert.equal(H.read(JSON.stringify({parts:3})).weapon,A.encode(A.DEFAULT));
});

test('a burst\'s later bolts reach as far as the first at any frame rate, however their moment falls between frames',()=>{
 // Codex's case: the fastest bolts, with the shortest gap, at 20 and at 60 frames a second.
 for(const fps of [20,60,144]){
  const run=newRun({frame:'burst',speed:340,gap:.031});run.state.fight.bears.length=0;run.state.fight.next=1e9;
  const reach=new Map(),dt=1/fps;
  // Each bolt's reach, as first seen: how far it has flown and how far its life left will carry it.
  for(let t=0;t<1.2;t+=dt){run.step(dt,{fire:t<.01});for(const l of run.state.lasers)if(!reach.has(l))reach.set(l,l.run+Math.max(0,l.life)*340);}
  const ranges=[...reach.values()];assert.equal(ranges.length,3,fps+' fps');
  for(const r of ranges)assert.ok(Math.abs(r-A.RANGE)<1e-6,fps+' fps: '+ranges.map(r=>r.toFixed(2)).join(', '));
 }
});

test('a burst\'s later bolt never hits anything before it has left: a volley leaves at its step\'s start and each later bolt its gap after',()=>{
 for(const fps of [20,30,60]){
  const run=newRun({frame:'burst',gap:.03});const f=run.state.fight;f.bears.length=0;f.next=1e9;f.waiting=0;
  // Three bears held still, one behind another just ahead of the nose, so each bolt turns one.
  const s=run.state.flight.ship,ahead=Rules.forward(s.yaw,s.pitch);
  for(let i=0;i<3;i++){const d=8+i*.01;f.bears.push({id:950+i,x:s.x+ahead.x*d,y:s.y+ahead.y*d,z:s.z+ahead.z*d,fx:s.x+ahead.x*d,fy:s.y+ahead.y*d,fz:s.z+ahead.z*d,
   vx:0,vy:0,vz:0,r:1,speed:0,axis:{x:0,y:1,z:0},wobble:0,at:0});}
  const dt=1/fps,hits=[];let left=null;
  for(let t=0;t<.6;t+=dt){
   run.step(dt,{fire:left===null});
   // A bolt fired in a step leaves at the step's start.
   if(left===null&&run.state.events.some(e=>e.kind==='fire'))left=run.state.time-dt;
   for(const e of run.state.events)if(e.kind==='bull')hits.push(e.at);
  }
  assert.equal(hits.length,3,fps+' fps');
  // Each bolt flies 8 units at 260 a second before it reaches its bear.
  hits.forEach((h,i)=>assert.ok(Math.abs(h-(left+i*.03+(8-1-.9-2.6)/260))<.002,fps+' fps: hit '+i+' at '+h.toFixed(4)+', expected near '+(left+i*.03+(8-1-.9-2.6)/260).toFixed(4)));
 }
});
