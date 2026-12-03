'use strict';
// The fabricator's weapon frames (docs/WILDWAKE.md, "Wildwake, milestone 3: life aboard", "Building, at the
// fabricator"): Cross, Column and Ring, with bolts above and below the nose as well as beside it; as fair as every other
// frame; "ARMS2-" codes, with the first five frames' codes as they always were; and a frame not built yet flies as the
// Single frame. Pure: armoury.js, hangar.js and fight.js, made-up data only.
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('./static/keys/armoury.js'),H=require('./static/keys/hangar.js');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js');
const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
const snapshot=()=>({fetched_at:'2026-11-12T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('dellin',6,.5,'glass-verge')]});
const newRun=(weapon,made)=>{const run=Fight.createRun({galaxy:World.build(snapshot(),5),seed:77,weapon,made});assert.equal(run.take('defend'),true);
 run.state.fight.bears.length=0;run.state.fight.next=1e9;return run;};
const near=(a,b,msg)=>assert.ok(Math.abs(a-b)<1e-9,(msg||'')+' '+a+' != '+b);

test('the three frames are the fabricator\'s, after the five, and their bolts make a cross, a column and a ring round the nose',()=>{
 assert.deepEqual(A.ORDER,['single','twin','tri','burst','quad']);assert.deepEqual(A.MADE,['cross','column','ring']);
 assert.deepEqual(H.choices().filter(c=>c.slot==='frame').map(c=>c.shape),A.ORDER,'the hangar\'s parts unlock only the five');
 const at=f=>A.shots({frame:f,spread:.5}).bolts,s=.4+.5*1.2;
 assert.deepEqual(at('cross').map(b=>[b.side,b.up]),[[s,0],[0,s],[-s,0],[0,-s]]);
 assert.deepEqual(at('column').map(b=>[b.side,b.up]),[[0,-s],[0,0],[0,s]]);
 const ring=at('ring');assert.equal(ring.length,6);
 for(const [i,b] of ring.entries()){near(Math.hypot(b.side,b.up),s,'on the ring');near(Math.atan2(b.up,b.side),Math.atan2(Math.sin(i*Math.PI/3),Math.cos(i*Math.PI/3)),'evenly round');}
 for(const f of A.MADE){for(const b of at(f))assert.equal(b.delay,0,f+': together');
  // With no spread they leave parallel; with spread they turn out the way they sit.
  for(const b of A.shots({frame:f,spread:0}).bolts){assert.equal(b.yaw,0);assert.equal(b.pitch,0);}
  for(const b of A.shots({frame:f,spread:1}).bolts){assert.ok(Math.sign(b.yaw)===Math.sign(b.side)&&Math.sign(b.pitch)===Math.sign(b.up),f);}}
});

test('every new frame is fair: the same bolts a second and the same reach as the laser, on paper and in a run',()=>{
 const base=A.stats(A.DEFAULT);
 for(const frame of A.MADE)for(const speed of [200,260,340])for(const spread of [0,.5,1]){const w={frame,speed,spread},s=A.stats(w),sh=A.shots(w);
  assert.equal(s.perSecond,base.perSecond,frame);assert.equal(s.reach,base.reach,frame);assert.equal(s.volley,A.FRAMES[frame].bolts);
  assert.ok(sh.most>=sh.bolts.length);for(const b of sh.bolts)assert.ok(Math.abs(b.side)<=1.6&&Math.abs(b.up)<=1.6&&Math.abs(b.yaw)<=.1&&Math.abs(b.pitch)<=.1,frame);}
 const held=run=>{const seen=new Set();for(let t=0;t<6;t+=1/60){run.step(1/60,{fire:true});for(const l of run.state.lasers)seen.add(l);}return seen.size;};
 const laser=held(newRun());
 for(const frame of A.MADE){const got=held(newRun({frame},[frame]));assert.ok(Math.abs(got-laser)<=A.FRAMES[frame].bolts,frame+': '+got+' against '+laser);}
});

test('in a run, a column\'s bolts leave one above another and a ring\'s round the nose, above and below it however the ship is pitched',()=>{
 for(const pitch of [0,.4,-.4]){
  const run=newRun({frame:'column',spread:1},['column']),s=run.state.flight.ship;s.pitch=pitch;
  run.step(1/60,{fire:true});const ls=run.state.lasers;assert.equal(ls.length,3);
  const ahead=Rules.forward(s.yaw,s.pitch),right={x:Math.cos(s.yaw),y:0,z:Math.sin(s.yaw)};
  const up={x:right.y*ahead.z-right.z*ahead.y,y:right.z*ahead.x-right.x*ahead.z,z:right.x*ahead.y-right.y*ahead.x};
  assert.ok(up.y>0,'the ship\'s up is up');
  const along=v=>(l=>(l.px-s.x)*v.x+(l.py-s.y)*v.y+(l.pz-s.z)*v.z);
  const ups=ls.map(along(up)),sides=ls.map(along(right));
  near(ups[2]-ups[1],1.6,'1.6 above');near(ups[1]-ups[0],1.6,'1.6 below');for(const x of sides)near(x,sides[0],'one above another');
  // Turned out: the top bolt climbs away from the middle one, the bottom one dives.
  const climb=ls.map(l=>(l.vx*up.x+l.vy*up.y+l.vz*up.z)/Math.hypot(l.vx,l.vy,l.vz));assert.ok(climb[2]>climb[1]&&climb[1]>climb[0],climb.join());
 }
 const ring=newRun({frame:'ring',spread:.5},['ring']);ring.step(1/60,{fire:true});assert.equal(ring.state.lasers.length,6);
});

test('a frame not built yet flies as the Single frame, with its other settings, until it\'s built',()=>{
 const w=A.tidy({frame:'ring',speed:300,size:1.4,colour:'#ff8800',name:'Halo'});
 assert.deepEqual(A.flying(w),{...w,frame:'single'});assert.deepEqual(A.flying(w,['cross']),{...w,frame:'single'});assert.deepEqual(A.flying(w,['ring']),w);
 assert.deepEqual(A.flying(A.tidy({frame:'quad'})),A.tidy({frame:'quad'}),'the five fly as they are');
 const unbuilt=newRun(w);unbuilt.step(1/60,{fire:true});assert.equal(unbuilt.state.lasers.length,1);
 const built=newRun(w,['ring']);built.step(1/60,{fire:true});assert.equal(built.state.lasers.length,6);
 assert.equal(built.state.lasers[0].vx**2+built.state.lasers[0].vy**2+built.state.lasers[0].vz**2>0,true);
 // In the hangar a design with one is fitted like any other: it isn't a parts unlock.
 assert.deepEqual(H.lockedWeapon(H.fresh(),w),[]);const {hangar,error}=H.fit(H.fresh(),w);assert.equal(error,null);assert.deepEqual(H.weapon(hangar),w);
});

test('a design with a new frame is an ARMS2- code and comes back the same; the first five keep their ARMS1- codes, and a mangled code is nothing',()=>{
 for(const frame of A.MADE)for(const spread of [0,.37,1]){const w=A.tidy({frame,spread,speed:233,size:.8,colour:'#12abef',name:'Mk '+frame});
  const code=A.encode(w);assert.match(code,/^ARMS2-[0-9A-HJKMNP-TV-Z]+$/);assert.deepEqual(A.decode(code),w);assert.deepEqual(A.decode(code.toLowerCase()),w);}
 for(const frame of A.ORDER)assert.match(A.encode({frame}),/^ARMS1-/,frame);
 // An ARMS2- code read as ARMS1-, or one naming a frame past the list, is no weapon at all.
 const two=A.encode({frame:'cross'});assert.equal(A.decode('ARMS1-'+two.slice(6)),null);
 const bytes=A.toBytes({frame:'cross'});bytes[1]=A.ALL.length;bytes[bytes.length-1]=0;
 for(let c=0;c<256;c++){bytes[bytes.length-1]=c;assert.equal(A.fromBytes(bytes),null);}
 for(let i=6;i<two.length;i++){const bad=two.slice(0,i)+(two[i]==='0'?'1':'0')+two.slice(i+1),d=A.decode(bad);if(d)assert.deepEqual(A.tidy(d),d);}
});

// From the review of #501: the first five frames' volleys pinned to the very numbers main's armoury gave (float dust
// and all), and ARMS1- codes read as before: a frame byte past the five wraps round them, and no version but 1 or 2 is
// read at all.
const GOLDEN={"single/0/0.03":{"cooldown":0.17,"life":0.52,"most":7,"bolts":[[0,0,0]]},"single/0/0.08":{"cooldown":0.17,"life":0.52,"most":7,"bolts":[[0,0,0]]},"single/0.5/0.03":{"cooldown":0.17,"life":0.52,"most":7,"bolts":[[0,0,0]]},"single/0.5/0.08":{"cooldown":0.17,"life":0.52,"most":7,"bolts":[[0,0,0]]},"single/1/0.03":{"cooldown":0.17,"life":0.52,"most":7,"bolts":[[0,0,0]]},"single/1/0.08":{"cooldown":0.17,"life":0.52,"most":7,"bolts":[[0,0,0]]},"twin/0/0.03":{"cooldown":0.34,"life":0.52,"most":7,"bolts":[[-0.4,0,0],[0.4,0,0]]},"twin/0/0.08":{"cooldown":0.34,"life":0.52,"most":7,"bolts":[[-0.4,0,0],[0.4,0,0]]},"twin/0.5/0.03":{"cooldown":0.34,"life":0.52,"most":7,"bolts":[[-1,0,0],[1,0,0]]},"twin/0.5/0.08":{"cooldown":0.34,"life":0.52,"most":7,"bolts":[[-1,0,0],[1,0,0]]},"twin/1/0.03":{"cooldown":0.34,"life":0.52,"most":7,"bolts":[[-1.6,0,0],[1.6,0,0]]},"twin/1/0.08":{"cooldown":0.34,"life":0.52,"most":7,"bolts":[[-1.6,0,0],[1.6,0,0]]},"tri/0/0.03":{"cooldown":0.51,"life":0.52,"most":7,"bolts":[[0,-0.02,0],[0,0,0],[0,0.02,0]]},"tri/0/0.08":{"cooldown":0.51,"life":0.52,"most":7,"bolts":[[0,-0.02,0],[0,0,0],[0,0.02,0]]},"tri/0.5/0.03":{"cooldown":0.51,"life":0.52,"most":7,"bolts":[[0,-0.06,0],[0,0,0],[0,0.06,0]]},"tri/0.5/0.08":{"cooldown":0.51,"life":0.52,"most":7,"bolts":[[0,-0.06,0],[0,0,0],[0,0.06,0]]},"tri/1/0.03":{"cooldown":0.51,"life":0.52,"most":7,"bolts":[[0,-0.1,0],[0,0,0],[0,0.1,0]]},"tri/1/0.08":{"cooldown":0.51,"life":0.52,"most":7,"bolts":[[0,-0.1,0],[0,0,0],[0,0.1,0]]},"burst/0/0.03":{"cooldown":0.51,"life":0.52,"most":7,"bolts":[[0,0,0],[0,0,0.03],[0,0,0.06]]},"burst/0/0.08":{"cooldown":0.51,"life":0.52,"most":7,"bolts":[[0,0,0],[0,0,0.08],[0,0,0.16]]},"burst/0.5/0.03":{"cooldown":0.51,"life":0.52,"most":7,"bolts":[[0,0,0],[0,0,0.03],[0,0,0.06]]},"burst/0.5/0.08":{"cooldown":0.51,"life":0.52,"most":7,"bolts":[[0,0,0],[0,0,0.08],[0,0,0.16]]},"burst/1/0.03":{"cooldown":0.51,"life":0.52,"most":7,"bolts":[[0,0,0],[0,0,0.03],[0,0,0.06]]},"burst/1/0.08":{"cooldown":0.51,"life":0.52,"most":7,"bolts":[[0,0,0],[0,0,0.08],[0,0,0.16]]},"quad/0/0.03":{"cooldown":0.68,"life":0.52,"most":7,"bolts":[[-0.4,-0.01,0],[0.4,0.01,0],[-0.16000000000000003,0,0.03],[0.16000000000000003,0,0.03]]},"quad/0/0.08":{"cooldown":0.68,"life":0.52,"most":7,"bolts":[[-0.4,-0.01,0],[0.4,0.01,0],[-0.16000000000000003,0,0.08],[0.16000000000000003,0,0.08]]},"quad/0.5/0.03":{"cooldown":0.68,"life":0.52,"most":7,"bolts":[[-1,-0.03,0],[1,0.03,0],[-0.4,0,0.03],[0.4,0,0.03]]},"quad/0.5/0.08":{"cooldown":0.68,"life":0.52,"most":7,"bolts":[[-1,-0.03,0],[1,0.03,0],[-0.4,0,0.08],[0.4,0,0.08]]},"quad/1/0.03":{"cooldown":0.68,"life":0.52,"most":7,"bolts":[[-1.6,-0.05,0],[1.6,0.05,0],[-0.6400000000000001,0,0.03],[0.6400000000000001,0,0.03]]},"quad/1/0.08":{"cooldown":0.68,"life":0.52,"most":7,"bolts":[[-1.6,-0.05,0],[1.6,0.05,0],[-0.6400000000000001,0,0.08],[0.6400000000000001,0,0.08]]}};
test('the first five frames fire exactly the volleys they always have, to the last digit',()=>{
 for(const [key,want] of Object.entries(GOLDEN)){const [frame,spread,gap]=key.split('/'),s=A.shots({frame,spread:+spread,gap:+gap,speed:300});
  assert.deepEqual({cooldown:s.cooldown,life:s.life,most:s.most,bolts:s.bolts.map(b=>[b.side,b.yaw,b.delay])},want,key);
  for(const b of s.bolts){assert.equal(b.up,0);assert.equal(b.pitch,0);}}
});
test('an ARMS1- frame byte past the five wraps round them, as it always has, and a version but 1 or 2 is nothing',()=>{
 const sum=b=>{let h=0x811c9dc5;for(const x of b){h^=x;h=Math.imul(h,0x01000193)>>>0;}return h&255;};
 const reframe=(f,v=1)=>{const b=A.toBytes({frame:'single',name:'Wrap'}).slice(0,-1);b[0]=v;b[1]=f;return [...b,sum(b)];};
 assert.deepEqual([5,6,7].map(f=>A.fromBytes(reframe(f)).frame),['single','twin','tri']);
 assert.equal(A.fromBytes(reframe(0,2)).frame,'single','an ARMS2- byte counts the whole list');assert.equal(A.fromBytes(reframe(5,2)).frame,'cross');
 for(const v of [0,3,4,255])assert.equal(A.fromBytes(reframe(0,v)),null,'version '+v);
});

// Part two (docs/WILDWAKE.md, step 6): the fabricator builds the frames from what's dug, the home record keeps them
// beside the attachments, and a run flies one built.
test('the home record builds each frame once from what\'s dug, keeps it beside all six attachments, and a run flies it',()=>{
 const Home=require('./static/keys/home.js');
 assert.deepEqual(['frame_column','frame_cross','frame_ring'].map(id=>Home.MAKES[id].resources),[24,28,32]);
 for(const f of A.MADE)assert.ok(Home.MAKES['frame_'+f],f+' has a recipe');
 let r=Home.read(JSON.stringify({resources:{corvane:200,dellin:60}}));
 for(const id of ['trim_vanes','air_brakes','tractor_beam','afterburner','shield_capacitor']){const o=Home.make(r,id);assert.ok(!o.error,id);r=o.record;}
 r=Home.tidy({...r,components:[...r.components,'heat_shield']});assert.deepEqual(Home.frames(r),[]);
 for(const f of ['ring','cross','column']){const o=Home.make(r,'frame_'+f);assert.ok(!o.error,f+': '+o.error);r=o.record;}
 assert.equal(Home.make(r,'frame_ring').error,'owned');
 // Nine components in all, every one kept through a write and a read (the list kept 8 before).
 const back=Home.read(Home.write(r));assert.equal(back.components.length,9);
 assert.deepEqual(Home.frames(back).sort(),['column','cross','ring']);
 // Frames never take a fitting place: chosen among the fittings, they're left out.
 const fit=Home.fit(back,['frame_ring','air_brakes','frame_cross','tractor_beam'],2);assert.deepEqual(Home.fitted(fit,2),['air_brakes','tractor_beam']);
 // Short of what's dug, nothing is built or spent.
 const poor=Home.read(JSON.stringify({resources:{dellin:10}}));assert.equal(Home.make(poor,'frame_ring').error,'short');assert.deepEqual(Home.frames(poor),[]);
 // Built, a run flies it: six bolts a volley from the ring.
 const ring=newRun({frame:'ring'},Home.frames(back));ring.step(1/60,{fire:true});assert.equal(ring.state.lasers.length,6);
});
