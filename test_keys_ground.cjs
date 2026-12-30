// Landing in Wildwake (static/keys/ground.js, and the landing in static/keys/missions.js and static/keys/fight.js),
// without a browser: a world's valley is its own coin's, the same in every run; the caches are laid out for the run,
// system and try; the pilot walks, looks about, hops on the suit's jets and works the cutter, the same at any frame
// rate; the ship and the big rocks are solid; and a landing goes down through the beacon, pays for what's found, and
// comes back up, the same whichever way every coin moved. The weather goes by the storm's size: gusts push the pilot
// about, and lightning strikes where a ring glows on the ground; a buried cache is a bonus the scanner finds.
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js'),
 Missions=require('./static/keys/missions.js'),Ground=require('./static/keys/ground.js'),Foes=require('./static/keys/foes.js');
const {WALK,CUT,PAD,VALLEY,CACHE,WEATHER,BURIED,PROWL,CELL,CELLS}=Ground;

const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
// The core is Corbane: several tests walk its valley by a fixed route, and want one where the route meets no rock or
// strike it can't walk round. Another name is another valley.
// A labelled, made-up snapshot: the core is stormy (7%), Elthera breezy, Harbren a quiet port, Sunmere a tempest, Brindle
// uncharted, Dellin calm and Orrin severe.
function snapshot(sign=1){
 return {fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
  coins:[coin('corbane',1,sign*7,null),coin('elthera',2,sign*-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),
   coin('sunmere',4,sign*-25,'starherd-reach'),coin('brindle',5,null,'starherd-reach'),coin('dellin',6,sign*.5,'glass-verge'),coin('orrin',7,sign*15,'glass-verge')]};
}
const newRun=(sign=1,seed=77)=>Fight.createRun({galaxy:World.build(snapshot(sign),5),seed});
const systemOf=id=>World.build(snapshot(),5).systems.find(s=>s.id===id);
const at=(run,id)=>run.state.flight.galaxy.systems.findIndex(s=>s.id===id);
function goTo(run,index){
 const g=run.state.flight.galaxy,from=run.state.flight.system,prev=new Map([[from,null]]),todo=[from];
 while(todo.length){const i=todo.shift();for(const n of World.neighbours(g,i))if(!prev.has(n)){prev.set(n,i);todo.push(n);}}
 const path=[];for(let i=index;i!==from;i=prev.get(i))path.unshift(i);
 for(const hop of path){assert.equal(run.target(hop),true);assert.equal(run.jump(),true);for(let k=0;k<400&&run.state.flight.jump;k++)run.step(.016,{});}
}
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Line the ship up a little way out from the beacon, heading through it, and fly till it's going down.
function throughBeacon(run,dt=.016){
 const f=run.state.fight,b=f.beacon,s=run.state.flight.ship,events=[];
 Object.assign(s,{x:b.x+b.nx*12,y:b.y+b.ny*12,z:b.z+b.nz*12,vx:-b.nx*60,vy:-b.ny*60,vz:-b.nz*60});
 s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(-b.ny)));
 for(let i=0;i<200&&f.phase==='beacon';i++){run.step(dt,{thrust:true});events.push(...run.state.events);}
 assert.equal(f.phase,'down');return events;
}
const steps=(run,seconds,input={},dt=.016)=>{const events=[];for(let t=0;t<seconds-1e-9;t+=dt){run.step(dt,typeof input==='function'?input():input);events.push(...run.state.events);}return events;};
// The pilot the way a player might be: face the next cache still shut and walk to it, and hold the cutter on it once in
// reach; with every cache open, or none left to try, walk back to the ship's hatch, by a point out from it so as to come
// round the ship. A walk that stalls turns aside for a moment, then tries the jets. A ring glowing round the pilot,
// lightning's or a Polar's ice, is walked out of first, and a Grizzly's line stepped out of.
function explorer(run,{leave=Infinity}={}){
 let stalled=0,hop=0,aside=0,last=null;
 return ()=>{
  const f=run.state.fight;if(!f||f.kind!=='land'||f.phase!=='ground')return {};
  const w=f.walker,ring=[...f.strikes,...f.pack.lobs].find(s=>!s.struck&&flat(w,s)<s.r+1.5);
  if(ring){w.yaw=Math.atan2(w.x-ring.x,-(w.z-ring.z));return {thrust:true};}
  const line=f.pack.bears.find(b=>b.phase==='charge'&&flat(b,w)<24);
  if(line){const side=Math.sign(line.ux*(w.z-line.z)-line.uz*(w.x-line.x))||1;w.yaw=Math.atan2(-line.uz*side,-line.ux*side);return {thrust:true};}
  const next=f.found<leave?f.caches.find(c=>!c.open):null,h=f.pad.hatch;
  const o={x:h.x-f.pad.x,z:h.z-f.pad.z},n=Math.hypot(o.x,o.z),porch={x:h.x+o.x/n*6,z:h.z+o.z/n*6};
  const goal=next||(flat(w,porch)>2&&flat(w,h)>4?porch:h);
  w.yaw=Math.atan2(goal.x-w.x,-(goal.z-w.z))+(aside>0?1.2:0);
  if(next&&flat(w,goal)<3)return {fire:true};
  if(last&&flat(w,last)<.02)stalled++;else stalled=0;last={x:w.x,z:w.z};
  if(stalled>20&&aside<=0&&hop<=0){aside=40;stalled=0;}else if(stalled>20&&hop<=0)hop=50;
  if(aside>0)aside--;if(hop>0)hop--;
  return {thrust:true,boost:hop>0};
 };
}

test('a world\'s valley is its own coin\'s, the same in every run and whichever way the coin moved: a flat pad, a rolling floor and ridges round it',()=>{
 const sys=systemOf('dellin'),v=Ground.valleyOf(sys),again=Ground.valleyOf(World.build(snapshot(-1),9).systems.find(s=>s.id==='dellin'));
 for(const [x,z] of [[0,0],[30,-40],[120,60],[-200,10],[17,3]])assert.equal(Ground.height(v,x,z),Ground.height(again,x,z));
 assert.deepEqual(v.rocks,again.rocks);assert.deepEqual(v.features,again.features);
 // The pad is flat, and the ground eases into it.
 for(let a=0;a<6.3;a+=.5)for(const r of [0,5,13.9])assert.equal(Ground.height(v,Math.cos(a)*r,Math.sin(a)*r),0);
 // The floor rolls a little out to 140 metres; the ridges stand at least 30 metres high by 215, but for the passes.
 let floor=0,ridge=Infinity;
 for(let a=0;a<6.28;a+=.1){for(let r=20;r<=140;r+=10)floor=Math.max(floor,Math.abs(Ground.height(v,Math.cos(a)*r,Math.sin(a)*r)));
  if(Ground.inPass(v,Math.cos(a)*215,Math.sin(a)*215)===0)ridge=Math.min(ridge,Ground.height(v,Math.cos(a)*215,Math.sin(a)*215));}
 assert.ok(floor<12,'floor '+floor);assert.ok(ridge>30,'ridge '+ridge);
 // Rocks lie clear of the pad; the big ones are solid.
 assert.equal(v.rocks.length,VALLEY.rocks);assert.ok(v.rocks.every(k=>Math.hypot(k.x,k.z)>=VALLEY.clear));
 assert.ok(v.rocks.some(k=>k.solid)&&v.rocks.some(k=>!k.solid));assert.ok(v.rocks.every(k=>k.solid===(k.r>=Ground.ROCK.solid)));
 // Another coin's valley is another valley.
 const other=Ground.valleyOf(systemOf('elthera'));assert.notEqual(Ground.height(other,60,60),Ground.height(v,60,60));
});

test('a world\'s pattern shapes its valley\'s floor: spots make craters and continents mesas too steep to walk up',()=>{
 const sys=systemOf('dellin'),as=p=>Ground.valleyOf({...sys,id:'shape-'+p,world:{...sys.world,pattern:p}});
 const craters=as(1),mesas=as(3);
 assert.ok(craters.features.length>=5&&craters.features.length<=8);assert.ok(mesas.features.length>=3&&mesas.features.length<=4);
 assert.deepEqual(as(0).features,[]);assert.deepEqual(as(2).features,[]);
 // A crater's bowl is below its lip.
 const c=craters.features[0],lip=Ground.height(craters,c.x+c.r,c.z),bowl=Ground.height(craters,c.x,c.z);assert.ok(lip-bowl>1,'crater '+(lip-bowl));
 // A mesa's top is well above the floor round it, and its side is steeper than the pilot can walk.
 for(const m of mesas.features){
  const top=Ground.height(mesas,m.x,m.z),out=Ground.height(mesas,m.x+m.r*1.3,m.z);
  assert.ok(top-out>2.5,'mesa '+(top-out));
  const a=Ground.height(mesas,m.x+m.r*.8,m.z),b=Ground.height(mesas,m.x+m.r,m.z);assert.ok((a-b)/(m.r*.2)>WALK.climb,'side');
 }
});

test('the caches lie round the valley floor for this run, system and try: 3, 4 or 5 by the storm level, each in its own share of the way round, clear of the rocks and on gentle ground',()=>{
 for(const [id,level,count] of [['dellin',0,3],['elthera',1,4],['corbane',2,5]]){
  const run=newRun();if(id!=='corbane')goTo(run,at(run,id));
  assert.ok(run.state.offers.includes('land'));assert.equal(run.take('land'),true);
  const f=run.state.fight,v=f.valley;assert.equal(f.level,level);assert.equal(f.caches.length,count);assert.equal(f.total,count);
  assert.deepEqual(run.state.events.find(e=>e.kind==='mission'),{kind:'mission',mission:'land',system:f.system,level,flavour:f.flavour,caches:count,waves:undefined,bears:undefined});
  const angles=f.caches.map(c=>Math.atan2(c.z,c.x)).sort((a,b)=>a-b);
  for(let i=0;i<count;i++){const gap=((angles[(i+1)%count]-angles[i])+Math.PI*4)%(Math.PI*2);assert.ok(gap>=.3*Math.PI*2/count-1e-9,'spread '+gap);}
  for(const c of f.caches){
   const d=Math.hypot(c.x,c.z);assert.ok(d>=CACHE.near-1e-9&&d<=CACHE.far+1e-9,'distance '+d);
   assert.ok(Ground.slope(v,c.x,c.z)<=CACHE.steep);assert.ok(v.rocks.every(k=>Math.hypot(c.x-k.x,c.z-k.z)>=k.r+CACHE.r+CACHE.gap));
   assert.equal(c.y,Ground.height(v,c.x,c.z));assert.ok(c.kind==='part'||c.kind==='paint');assert.equal(c.open,false);
  }
  // The same run and try lay them out the same; another try lays them out afresh.
  const same=newRun();if(id!=='corbane')goTo(same,at(same,id));same.take('land');
  assert.deepEqual(same.state.fight.caches,f.caches);
  assert.equal(run.jump(),false,'no system chosen');run.target(World.neighbours(run.state.flight.galaxy,run.state.flight.system)[0]);
  assert.equal(run.jump(),true);for(let k=0;k<400&&run.state.flight.jump;k++)run.step(.016,{});
  goTo(run,at(run,id));assert.equal(run.take('land'),true);assert.notDeepEqual(run.state.fight.caches,f.caches);
 }
});

test('the pilot walks at 6 metres a second and backs away at 3.5, turns and looks about, and walks the same at any frame rate',()=>{
 const v=Ground.valleyOf(systemOf('dellin')),pad=Ground.padOf(v);
 const walk=(dt,secs,input,turn=0)=>{const w=Ground.walker(pad);w.yaw+=turn;for(let t=0;t<secs-1e-9;t+=dt)Ground.walk(v,pad,w,input,dt);return w;};
 const start=Ground.walker(pad),a=walk(1/60,3,{thrust:true}),b=walk(1/20,3,{thrust:true}),c=walk(1/30,3,{thrust:true});
 const went=WALK.speed*3-WALK.speed*(1-Math.exp(-WALK.grip*3))/WALK.grip;
 assert.ok(Math.abs(flat(a,start)-went)<.05,'walked '+flat(a,start));
 assert.ok(flat(a,b)<.2&&flat(a,c)<.2,'about the same over rolling ground at any frame rate');
 // On the flat pad, exactly the same.
 const pa=walk(1/60,1,{thrust:true}),pb=walk(1/20,1,{thrust:true});assert.ok(Math.hypot(pa.x,pa.z)<VALLEY.pad);assert.ok(flat(pa,pb)<1e-9,'exactly the same on the pad');
 // Facing the ship, the pilot backs away from it.
 const back=walk(1/60,2,{brake:true},Math.PI);assert.ok(Math.abs(flat(back,start)-(WALK.back*2-WALK.back*(1-Math.exp(-WALK.grip*2))/WALK.grip))<.05);
 // Keys turn at a steady rate and a drag by the angle it asks for; looking up and down stops short of straight up or
 // down.
 const w=Ground.walker(pad),yaw=w.yaw;Ground.walk(v,pad,w,{right:true},.05);assert.ok(Math.abs(w.yaw-yaw-WALK.turn*.05)<1e-9);
 Ground.walk(v,pad,w,{turnBy:.3,climbBy:-.2},.016);assert.ok(Math.abs(w.yaw-yaw-WALK.turn*.05-.3)<1e-9);assert.ok(Math.abs(w.pitch+.2)<1e-9);
 for(let i=0;i<100;i++)Ground.walk(v,pad,w,{up:true},.05);assert.equal(w.pitch,WALK.pitchMost);
 // Footsteps come every 1.7 metres walked.
 const ww=Ground.walker(pad);let footsteps=0;for(let t=0;t<5;t+=1/60)footsteps+=Ground.walk(v,pad,ww,{thrust:true},1/60).filter(e=>e.kind==='footstep').length;
 assert.equal(footsteps,Math.floor((flat(ww,start)+.001)/WALK.stride));
});

test('the stick walks in any direction: a full push forward as Thrust does, half a push half as fast, sideways across where the pilot faces, back as Brake does, never faster than a full push, and the same at any frame rate',()=>{
 const v=Ground.valleyOf(systemOf('dellin')),pad=Ground.padOf(v);
 // Each walk starts 9 metres out on the flat pad, facing away from the ship, so the hull is well out of the way.
 const out=()=>{const w=Ground.walker(pad);w.x=Math.sin(w.yaw)*9;w.z=-Math.cos(w.yaw)*9;return w;};
 const walk=(dt,secs,input)=>{const w=out();for(let t=0;t<secs-1e-9;t+=dt)Ground.walk(v,pad,w,input,dt);return w;};
 const start=out(),went=speed=>speed-speed*(1-Math.exp(-WALK.grip))/WALK.grip;
 // Along and across where the pilot faces, from the start, after a second on the flat pad.
 const moved=w=>{const dx=w.x-start.x,dz=w.z-start.z;
  return {along:dx*Math.sin(start.yaw)-dz*Math.cos(start.yaw),across:dx*Math.cos(start.yaw)+dz*Math.sin(start.yaw)};};
 const full=walk(1/60,1,{stick:{x:0,y:1}});
 assert.ok(flat(full,walk(1/60,1,{thrust:true}))<1e-9,'a full push forward walks as Thrust does');
 assert.ok(Math.abs(moved(walk(1/60,1,{stick:{x:0,y:.5}})).along-went(WALK.speed/2))<1e-6,'half a push, half as fast');
 assert.ok(flat(walk(1/60,1,{stick:{x:0,y:-1}}),walk(1/60,1,{brake:true}))<1e-9,'a full push back backs away as Brake does');
 // Sideways: to the pilot's right, at its own speed, without turning.
 const right=walk(1/60,1,{stick:{x:1,y:0}}),side=moved(right);
 assert.ok(Math.abs(side.along)<1e-9);assert.ok(Math.abs(side.across-went(WALK.side))<1e-6,'stepped '+side.across);assert.equal(right.yaw,start.yaw);
 assert.ok(moved(walk(1/60,1,{stick:{x:-1,y:0}})).across<0,'to the left');
 // However far it's pushed, and with Thrust held too, a push is never more than a full one.
 const corner=walk(1/60,1,{stick:{x:.8,y:.8}});
 assert.ok(flat(walk(1/60,1,{stick:{x:5,y:5}}),corner)<1e-9);
 assert.ok(flat(walk(1/60,1,{thrust:true,stick:{x:0,y:1}}),full)<1e-9);
 const diag=moved(corner);assert.ok(diag.along<went(WALK.speed)&&diag.across<went(WALK.side));
 // On the jets, a push forward goes as fast as Thrust does on them.
 assert.ok(flat(walk(1/60,.5,{stick:{x:0,y:1},boost:true}),walk(1/60,.5,{thrust:true,boost:true}))<1e-9);
 // A missing or broken push is no push.
 for(const stick of [undefined,null,{},{x:NaN,y:Infinity},{x:'1',y:'1'}])assert.ok(flat(walk(1/60,1,{stick}),start)<1e-9,JSON.stringify(stick));
 // The same at any frame rate.
 assert.ok(flat(walk(1/60,1,{stick:{x:.6,y:.3}}),walk(1/20,1,{stick:{x:.6,y:.3}}))<1e-9);
});

test('the suit\'s jets lift the pilot about 6 metres on 1.2 seconds of fuel, which comes back on the ground; a mesa\'s side is too steep to walk up, but the jets clear it',()=>{
 const v=Ground.valleyOf(systemOf('dellin')),pad=Ground.padOf(v),w=Ground.walker(pad),events=[];let peak=0;
 for(let t=0;t<4;t+=1/60){events.push(...Ground.walk(v,pad,w,{boost:true},1/60));peak=Math.max(peak,w.y-Ground.groundAt(v,w.x,w.z));}
 // Held all the while, the jets fire once: dry, they light again only when Boost is let go and pressed again.
 assert.ok(peak>5.5&&peak<6.8,'peak '+peak);assert.equal(events.filter(e=>e.kind==='jets').length,1);
 assert.equal(w.ground,true,'back down');assert.ok(w.fuel<.6,'fuel spent '+w.fuel);
 Ground.walk(v,pad,w,{},1/60);assert.deepEqual(Ground.walk(v,pad,w,{boost:true},1/60),[{kind:'jets'}]);
 for(let t=0;t<4;t+=1/60)Ground.walk(v,pad,w,{},1/60);assert.equal(w.fuel,WALK.fuel,'fuel back');
 // A mesa: walked at, the pilot stays at its foot; on the jets, the pilot ends up on its top.
 const sys=systemOf('dellin'),mv=Ground.valleyOf({...sys,id:'shape-3',world:{...sys.world,pattern:3}}),mp=Ground.padOf(mv),m=mv.features[0];
 const top=Ground.height(mv,m.x,m.z),foot=(boost)=>{
  const p=Ground.walker(mp);p.x=m.x+m.r*1.6;p.z=m.z;p.y=Ground.groundAt(mv,p.x,p.z);
  for(let t=0;t<6;t+=1/60){p.yaw=Math.atan2(m.x-p.x,-(m.z-p.z));Ground.walk(mv,mp,p,{thrust:true,boost:boost&&t<1.2},1/60);}
  return p;};
 const walked=foot(false),jetted=foot(true);
 assert.ok(walked.y<top-2,'walked up to '+walked.y+' of '+top);
 assert.ok(Math.abs(jetted.y-top)<1&&flat(jetted,m)<m.r*.8,'jetted to '+jetted.y+' of '+top);
});

test('the ship and the big rocks are solid; a big rock\'s top can be stood on',()=>{
 const v=Ground.valleyOf(systemOf('dellin')),pad=Ground.padOf(v);
 // Walked at from every side, the ship stops the pilot outside its hull, and a walk aimed past it slides round it.
 for(let a=0;a<6.28;a+=.4){
  const w=Ground.walker(pad);w.x=pad.x+Math.cos(a)*20;w.z=pad.z+Math.sin(a)*20;
  for(let t=0;t<6;t+=1/60){w.yaw=Math.atan2(pad.x-w.x,-(pad.z-w.z));Ground.walk(v,pad,w,{thrust:true},1/60);}
  assert.ok(Ground.gap(pad,w)>=WALK.r-1e-9,'outside the hull from '+a.toFixed(1));
 }
 const by=Ground.walker(pad);by.x=pad.x+pad.hull.b.x*1.1+Math.cos(pad.yaw)*1;by.z=pad.z+pad.hull.b.z*1.1+Math.sin(pad.yaw)*1;
 const goal={x:pad.x-pad.hull.b.x*3,z:pad.z-pad.hull.b.z*3};
 for(let t=0;t<12;t+=1/60){by.yaw=Math.atan2(goal.x-by.x,-(goal.z-by.z));Ground.walk(v,pad,by,{thrust:true},1/60);}
 assert.ok(flat(by,goal)<2,'slid round the hull to '+flat(by,goal).toFixed(1)+' metres off');
 const rock=v.rocks.filter(k=>k.solid).sort((a,b)=>b.r-a.r)[0],p=Ground.walker(pad);
 p.x=rock.x+rock.r+8;p.z=rock.z;p.y=Ground.groundAt(v,p.x,p.z);
 for(let t=0;t<5;t+=1/60){p.yaw=Math.atan2(rock.x-p.x,-(rock.z-p.z));Ground.walk(v,pad,p,{thrust:true},1/60);}
 assert.ok(Math.hypot(p.x-rock.x,p.z-rock.z)>=rock.r+WALK.r-1e-9,'outside the rock');
 // Dropped over its top, the pilot lands on it and stands there.
 Object.assign(p,{x:rock.x,z:rock.z,y:rock.y+rock.r*2+3,vy:0,ground:false});for(let t=0;t<3;t+=1/60)Ground.walk(v,pad,p,{},1/60);
 assert.equal(p.ground,true);assert.ok(Math.abs(p.y-(rock.y+rock.r*Ground.ROCK.top))<1e-9,'on its top');
});

test('held on a cache in reach and in front, the cutter opens it after a second, at the same moment at any frame rate; let go, out of reach or facing away, it starts again',()=>{
 const run=newRun();run.take('land');const f=run.state.fight,c=f.caches[0];
 const near=(d,away=false)=>{const w=Ground.walker(f.pad),a=Math.atan2(c.z,c.x);w.x=c.x-Math.cos(a)*d;w.z=c.z-Math.sin(a)*d;w.y=c.y;
  w.yaw=Math.atan2(c.x-w.x,-(c.z-w.z))+(away?Math.PI:0);return w;};
 const opens=(w,dt,input={fire:true},most=3)=>{for(let t=0;t<most;t+=dt){const k=Ground.cut(w,[c],input,dt);if(k)return +(t+k.after).toFixed(9);}return null;};
 assert.equal(opens(near(3),1/60),CUT.time);assert.equal(opens(near(3),.05),CUT.time);assert.equal(opens(near(3),.03),CUT.time);
 assert.equal(Ground.cutterOn(near(3),[c]),c);
 // Let go after .6 seconds and it starts again: a full second more.
 const w=near(3);for(let t=0;t<.6-1e-9;t+=.05)Ground.cut(w,[c],{fire:true},.05);assert.ok(Math.abs(w.cut.held-.6)<1e-9);
 Ground.cut(w,[c],{},.05);assert.equal(w.cut,null);assert.equal(opens(w,.05),CUT.time);
 assert.equal(opens(near(CUT.reach+c.r+1),.05),null,'out of reach');assert.equal(opens(near(3,true),.05),null,'facing away');
 assert.equal(Ground.cutterOn(near(CUT.reach+c.r+1),[c]),null);assert.equal(Ground.cutterOn(near(3,true),[c]),null);
});

test('back at the ship\'s hatch, once the pilot has been away from the ship, the pilot climbs aboard; walking past it anywhere else doesn\'t; one long step can\'t carry the pilot past the hatch',()=>{
 const v=Ground.valleyOf(systemOf('dellin')),pad=Ground.padOf(v),w=Ground.walker(pad);
 assert.equal(Ground.boards(pad,w,{x:w.x,z:w.z}),null,'not before going away');assert.equal(w.away,false);
 for(let t=0;t<3;t+=1/60)Ground.walk(v,pad,w,{thrust:true},1/60);assert.equal(w.away,true);
 // A step clean across the hatch still reaches it, where it first comes within reach.
 const h=pad.hatch,out={x:h.x-pad.x,z:h.z-pad.z},n=Math.hypot(out.x,out.z),u={x:out.x/n,z:out.z/n},along={x:-u.z,z:u.x};
 const was={x:h.x+along.x*10+u.x,z:h.z+along.z*10+u.z},step={...w,x:h.x-along.x*10+u.x,z:h.z-along.z*10+u.z},t=Ground.boards(pad,step,was);
 assert.ok(t>0&&t<.5,'reached on the way, at '+t);
 assert.ok(Math.abs(Math.hypot(was.x+(step.x-was.x)*t-h.x,was.z+(step.z-was.z)*t-h.z)-PAD.board)<1e-6);
 // Brushing past the far side of the ship doesn't.
 const far={x:pad.x-u.x*5,z:pad.z-u.z*5};
 assert.equal(Ground.boards(pad,{...w,x:far.x+along.x*8,z:far.z+along.z*8},{x:far.x-along.x*8,z:far.z-along.z*8}),null);
});

test('Land and explore: through the beacon, the ship goes down and the run is on the ground; every cache found and back aboard, it pays 50 a cache and the reward, and comes back up outside the beacon',()=>{
 const run=newRun(),r=run.state;assert.equal(run.take('land'),true);const f=r.fight;assert.equal(f.phase,'beacon');
 const told=throughBeacon(run);assert.equal(told.filter(e=>e.kind==='landing').length,1);
 // The ship stopped where it passed through the beacon, and nothing in space moves while it's down: not the ship, not a
 // shot. A jump is refused.
 const s=r.flight.ship,where={x:s.x,y:s.y,z:s.z},b=f.beacon;
 assert.ok(Math.abs((s.x-b.x)*b.nx+(s.y-b.y)*b.ny+(s.z-b.z)*b.nz)<1e-6,'on the beacon\'s face');
 steps(run,1,{thrust:true,fire:true,left:true});assert.deepEqual({x:s.x,y:s.y,z:s.z},where);assert.equal(r.lasers.length,0);
 run.target(World.neighbours(r.flight.galaxy,r.flight.system)[0]);assert.equal(run.jump(),false);assert.deepEqual(r.events,[{kind:'grounded'}]);
 const down=steps(run,6);assert.deepEqual(down.filter(e=>['touchdown','out'].includes(e.kind)).map(e=>e.kind),['touchdown','out']);
 assert.equal(f.phase,'ground');assert.ok(f.walker);
 // Out on the ground, each cache found pays 50 points and a part or a pot of paint for the hold.
 const ground=[];for(let t=0;t<400&&r.fight;t+=1/60){run.step(1/60,explorer(run)());ground.push(...r.events);}
 const found=ground.filter(e=>e.kind==='cache');assert.equal(found.length,5);
 assert.deepEqual(found.map(e=>e.found),[1,2,3,4,5]);assert.ok(found.every(e=>e.points===50&&e.total===5));
 assert.equal(r.salvage.parts+r.salvage.paint,5);
 assert.deepEqual(ground.filter(e=>['aboard','done'].includes(e.kind)).map(e=>e.kind),['aboard','done']);
 const done=ground.find(e=>e.kind==='done');assert.deepEqual(done,{kind:'done',mission:'land',points:150+100*2,found:5,total:5});
 assert.equal(r.score,5*50+350);assert.equal(r.missions,1);assert.equal(r.fight,null);assert.ok(!r.offers.includes('land'),'done for this run');
 // The core is stormy: lightning struck while the pilot was out, but a ring gives time to walk out of it.
 assert.ok(ground.filter(e=>e.kind==='strike').length>=3);assert.equal(ground.filter(e=>e.kind==='hit').length,0);assert.equal(r.shields,3);
 // Back up, the ship is just outside the beacon, facing out from the world and drifting away from it.
 assert.ok(Math.abs(s.x-(b.x+b.nx*4))<2&&Math.abs(s.y-(b.y+b.ny*4))<2&&Math.abs(s.z-(b.z+b.nz*4))<2);
 const out=Rules.forward(s.yaw,s.pitch);assert.ok(out.x*b.nx+out.y*b.ny+out.z*b.nz>.95);
});

test('back aboard with caches left, the landing is offered again, laid out afresh, and what was found stays in the hold',()=>{
 const run=newRun(),r=run.state;run.take('land');const first=r.fight.caches;throughBeacon(run);steps(run,7);
 const events=steps(run,300,explorer(run,{leave:2}),1/60);
 assert.equal(events.filter(e=>e.kind==='cache').length,2);
 assert.deepEqual(events.find(e=>e.kind==='back'),{kind:'back',mission:'land',found:2,total:5});assert.equal(events.find(e=>e.kind==='done'),undefined);
 assert.equal(r.fight,null);assert.equal(r.score,100);assert.equal(r.salvage.parts+r.salvage.paint,2);assert.equal(r.missions,0);
 assert.ok(r.offers.includes('land'));assert.equal(run.take('land'),true);assert.notDeepEqual(r.fight.caches,first);
});

test('round the world\'s edge to the other side, the bears, bulls, lightning and bolts about the pilot come round with them',()=>{
 const run=newRun(),r=run.state;run.take('land');const f=r.fight;throughBeacon(run);steps(run,7);
 const H=Ground.OPEN.size/2,w=f.walker;
 Object.assign(w,{x:H-.5,z:0,y:Ground.groundAt(f.valley,H-.5,0),yaw:Math.PI/2,pitch:0,vx:6,vz:0,vy:0,away:true});
 const bear=Ground.prowler(f.valley,f.pad,w,()=>.5,77);Object.assign(bear,{x:H-12,z:4,y:Ground.height(f.valley,H-12,4),dazed:1});
 f.pack.bears.push(bear);f.pack.bulls.push({x:H-8,z:-3,y:0,yaw:0,life:5});
 f.strikes.push({id:999,at:r.time+100,x:H-6,y:0,z:-5,r:3.5,aimed:false,struck:false});
 const before={bear:{x:bear.x-w.x,z:bear.z-w.z},strike:{x:f.strikes.at(-1).x-w.x,z:f.strikes.at(-1).z-w.z}};
 const events=steps(run,.2,{thrust:true},.05).map(e=>e.kind);
 assert.ok(events.includes('wrapped'),'it wrapped');assert.ok(w.x<-H+3,'pilot at '+w.x);
 // The dazed bear and the waiting strike are where they were beside the pilot, give or take the step.
 assert.ok(Math.abs(bear.x-w.x-before.bear.x)<3&&Math.abs(bear.z-w.z-before.bear.z)<1,'bear');
 const s=f.strikes.find(s=>s.id===999);assert.ok(Math.abs(s.x-w.x-before.strike.x)<3&&Math.abs(s.z-before.strike.z)<1e-9,'strike');
 assert.ok(f.pack.bulls.every(u=>Math.abs(u.x-w.x)<20),'bull');
});

test('defending a friend\'s outpost, its bears stay at the outpost when the pilot goes round the world\'s edge',()=>{
 const run=newRun(),r=run.state;run.take('land');const f=r.fight;throughBeacon(run);steps(run,7);
 f.defence={turned:0,breached:0,held:false};f.pack.come=999;
 const H=Ground.OPEN.size/2,w=f.walker;
 Object.assign(w,{x:H-.5,z:0,y:Ground.groundAt(f.valley,H-.5,0),yaw:Math.PI/2,pitch:0,vx:6,vz:0,vy:0,away:true});
 const bear=Ground.prowler(f.valley,f.pad,f.site,()=>.5,77);f.pack.bears=[bear];const near=Math.hypot(bear.x-f.site.x,bear.z-f.site.z);
 const events=steps(run,.3,{thrust:true},.05).map(e=>e.kind);assert.ok(events.includes('wrapped'));
 // Still by the outpost, as near as it was or nearer: it was heading there.
 assert.ok(Math.hypot(bear.x-f.site.x,bear.z-f.site.z)<=near+1e-6,'bear '+Math.hypot(bear.x-f.site.x,bear.z-f.site.z).toFixed(0)+' from the outpost');
});
test('the step round the world\'s edge is the step it was: a footstep or so, not a world\'s worth',()=>{
 const v=Ground.valleyOf(systemOf('dellin')),pad=Ground.padOf(v),H=Ground.OPEN.size/2;
 const w={...Ground.walker(pad),x:H-.2,z:0,y:Ground.groundAt(v,H-.2,0),yaw:Math.PI/2,vx:6};
 const events=Ground.walk(v,pad,w,{thrust:true},.05);
 assert.ok(events.some(e=>e.kind==='wrapped'));assert.ok(events.filter(e=>e.kind==='footstep').length<=1);
});

test('a cache opening and the pilot climbing aboard in the same step are taken in the order they happened',()=>{
 const order=(cutBefore)=>{
  const run=newRun(),r=run.state;run.take('land');const f=r.fight;throughBeacon(run);steps(run,7);
  const w=f.walker,h=f.pad.hatch,o={x:h.x-f.pad.x,z:h.z-f.pad.z},n=Math.hypot(o.x,o.z),side={x:o.x/n,z:o.z/n},R=PAD.board,c=f.caches[0];
  // The pilot, away and heading for the hatch, a step from reaching it; a cache in reach just ahead, nearly cut open.
  Object.assign(w,{x:h.x+side.x*(R+.2),z:h.z+side.z*(R+.2),away:true,vx:-side.x*6,vz:-side.z*6});
  w.yaw=Math.atan2(-side.x,side.z);Object.assign(c,{x:w.x-side.x*2,z:w.z-side.z*2,y:w.y});
  w.cut={id:c.id,held:CUT.time-(cutBefore?.01:.045)};
  run.step(.05,{thrust:true,fire:true});return {open:c.open,phase:f.phase,events:r.events.map(e=>e.kind).filter(k=>k!=='footstep')};
 };
 assert.deepEqual(order(true),{open:true,phase:'up',events:['cache','aboard']});
 assert.deepEqual(order(false),{open:false,phase:'up',events:['aboard']});
});

test('size, not direction: every coin\'s move flipped lays out the same valley, beacon, caches, buried cache and weather, and a landing plays the same',()=>{
 const fly=sign=>{
  const run=newRun(sign),r=run.state;run.take('land');const f=r.fight,{rand,...weather}=f.weather;
  const layout=JSON.stringify({b:f.beacon,c:f.caches,v:f.valley.rocks,pad:f.pad,buried:f.buried,weather,first:rand()});
  const events=[...throughBeacon(run),...steps(run,7),...steps(run,400,explorer(run),1/60)];
  return {layout,events:JSON.stringify(events),score:r.score,hold:{...r.salvage}};
 };
 const up=fly(1),down=fly(-1);assert.equal(down.layout,up.layout);assert.equal(down.events,up.events);
 assert.equal(down.score,up.score);assert.deepEqual(down.hold,up.hold);assert.ok(up.score>=600);
});

// A landing at a system, through the beacon and out on the ground.
function outAt(id,seed=77){
 const run=newRun(1,seed),r=run.state;goTo(run,at(run,id));assert.equal(run.take('land'),true);throughBeacon(run);steps(run,7);
 assert.equal(r.fight.phase,'ground');return run;
}

test('the weather goes by the storm\'s size: none on a calm world; gusts that swing about and come and go on a breezy one, harder on a stormy one; lightning only on a stormy one',()=>{
 const gusts=level=>{const w=Ground.weatherOf(99,level),k=[];for(let t=0;t<120;t+=.25){const g=Ground.gustAt(w,t);k.push(Math.hypot(g.x,g.z));}return {w,k};};
 const calm=gusts(0),breezy=gusts(1),stormy=gusts(2);
 assert.ok(calm.k.every(v=>v===0));assert.equal(calm.w.lightning,false);assert.equal(breezy.w.lightning,false);assert.equal(stormy.w.lightning,true);
 assert.ok(Math.max(...breezy.k)>WEATHER.gust.push[1]*.95&&Math.max(...breezy.k)<=WEATHER.gust.push[1]+1e-9);
 assert.ok(Math.max(...stormy.k)>WEATHER.gust.push[2]*.95);
 // They come and go: still air for a while between gusts.
 assert.ok(breezy.k.filter(v=>v<.1).length>20&&breezy.k.filter(v=>v>1.5).length>20);
 // The same seed and moment always blow the same.
 assert.deepEqual(Ground.gustAt(Ground.weatherOf(99,1),37.5),Ground.gustAt(Ground.weatherOf(99,1),37.5));
});

test('gusts push the pilot about: a little on the ground, and far more in the air on the jets',()=>{
 const v=Ground.valleyOf(systemOf('dellin')),pad=Ground.padOf(v),wind={x:3,z:0};
 const drift=(airborne,blow)=>{
  const w=Ground.walker(pad);w.x=30;w.z=30;w.y=Ground.groundAt(v,30,30);
  if(airborne){w.ground=false;w.y+=40;}
  for(let i=0;i<60;i++)Ground.walk(v,pad,w,{},1/60,blow?wind:null);
  return {dx:w.x-30,dz:w.z-30,vx:w.vx};
 };
 const still=drift(false,false),ground=drift(false,true),air=drift(true,true);
 assert.ok(Math.abs(still.dx)<1e-9&&Math.abs(still.dz)<1e-9,'no wind, no drift');
 assert.ok(ground.dx>.15&&ground.dx<.5,'pushed a little on the ground: '+ground.dx);
 assert.ok(air.dx>3*ground.dx,'pushed far more in the air');assert.ok(Math.abs(air.dz)<1e-9);
 // On the ground it settles at the wind's push over the walk's grip; in the air at twice the push over its slower one.
 assert.ok(Math.abs(ground.vx-3/WALK.grip)<.01);assert.ok(air.vx>2&&air.vx<3*WEATHER.gust.air/WALK.air);
});

test('a calm world has no weather: no gusts and no lightning while the pilot is out',()=>{
 const run=outAt('dellin'),r=run.state,f=r.fight,w=f.walker,from={x:w.x,z:w.z};
 assert.equal(f.weather.level,0);const events=steps(run,40,{},.05);
 assert.equal(events.filter(e=>['warning','strike'].includes(e.kind)).length,0);assert.ok(Math.hypot(w.x-from.x,w.z-from.z)<1e-9);
});

test('on a stormy world lightning strikes near the pilot: its ring glows 1.8 seconds first, and a pilot still in it when it falls loses a shield, but not one who walked out, rose clear on the jets or is back aboard',()=>{
 const S=WEATHER.strike;
 // Out on the ground, the first ring lights 8 seconds on, 1.8 before its strike.
 const ring=(dt=.05)=>{
  const run=outAt('corbane'),r=run.state,f=r.fight;assert.equal(f.weather.lightning,true);
  let t=0,lit=null;for(;t<S.first+1&&!f.strikes.length;t+=dt){run.step(dt,{});if(f.strikes.length)lit=r.events.find(e=>e.kind==='warning');}
  assert.ok(lit&&lit.first===true);const s=f.strikes[0];
  assert.ok(Math.abs(s.at-(r.time+S.warn))<dt+1e-9,'lit 1.8 seconds before it falls');assert.equal(s.r,S.r);
  // Aim it at the pilot, for the cases below.
  Object.assign(s,{x:f.walker.x,z:f.walker.z,y:Ground.height(f.valley,f.walker.x,f.walker.z)});return {run,r,f,s};
 };
 const fall=(run,f,s,input,dt=.05)=>{const events=[];for(let i=0;i<200&&!s.struck;i++){run.step(dt,typeof input==='function'?input():input);events.push(...run.state.events);}return events;};
 // Standing still in it: struck, a shield gone, and only once.
 {const {run,r,f,s}=ring();const e=fall(run,f,s,{});
  assert.deepEqual(e.filter(x=>['strike','hit'].includes(x.kind)),[{kind:'strike',hit:true},{kind:'hit',shields:2,by:'lightning'}]);assert.equal(r.shields,2);}
 // Walked out of it in time: missed.
 {const {run,r,f,s}=ring();const e=fall(run,f,s,{thrust:true});
  assert.deepEqual(e.filter(x=>['strike','hit'].includes(x.kind)),[{kind:'strike',hit:false}]);assert.equal(r.shields,3);}
 // Up on the jets, more than 2.5 metres above it, as it falls: clear.
 {const {run,r,f,s}=ring();const w=f.walker;let e=[];
  for(let i=0;i<200&&!s.struck;i++){const left=s.at-r.time;run.step(.05,{boost:left<1.15});e.push(...r.events);}
  assert.deepEqual(e.filter(x=>['strike','hit'].includes(x.kind)),[{kind:'strike',hit:false}]);assert.equal(r.shields,3);}
 // At any frame rate the strike falls at its moment, and hits the same.
 for(const dt of [.016,.05]){const {run,r,f,s}=ring(dt);const at=s.at;let fell=null;
  for(let i=0;i<400&&!s.struck;i++){run.step(dt,{});if(s.struck)fell=r.time;}
  assert.ok(fell>=at-1e-9&&fell<at+dt+1e-9);assert.equal(r.shields,2);}
 // Strikes keep coming, about every 10 seconds, while the pilot is out. The bears are kept away, as it's the strikes
 // being counted.
 {const run=outAt('corbane'),r=run.state,f=r.fight;f.pack.next=Infinity;const e=steps(run,60,()=>({thrust:true,left:true}),.05);
  const n=e.filter(x=>x.kind==='warning').length;assert.ok(n>=4&&n<=7,'rings: '+n);}
});

test('a ring that falls once the pilot is back aboard does nothing, and boarding clears the rings',()=>{
 const S=WEATHER.strike,run=outAt('corbane'),r=run.state,f=r.fight;
 for(let i=0;i<400&&!f.strikes.length;i++)run.step(.05,{});const s=f.strikes[0];
 // Put the pilot, away from the ship, a step from the hatch, with the ring on them, and step aboard before it falls.
 const w=f.walker,h=f.pad.hatch,o={x:h.x-f.pad.x,z:h.z-f.pad.z},n=Math.hypot(o.x,o.z),side={x:o.x/n,z:o.z/n};
 Object.assign(w,{x:h.x+side.x*(PAD.board+.2),z:h.z+side.z*(PAD.board+.2),away:true,vx:-side.x*6,vz:-side.z*6});w.yaw=Math.atan2(-side.x,side.z);
 Object.assign(s,{x:w.x,z:w.z});const e=steps(run,S.warn+1,{thrust:true},.05);
 assert.equal(f.phase,'up');assert.deepEqual(f.strikes,[]);assert.equal(e.filter(x=>x.kind==='hit').length,0);assert.equal(r.shields,3);
});

test('a strike that takes the last shield ends the landing where it falls: a cache cut open or the buried one found later in the same step doesn\'t count, so one long frame ends as short ones do',()=>{
 // Out on a stormy world with one shield left: a strike due on the pilot, and a cache due to open or the scanner due to
 // find the buried cache a moment before or after it. Flown in one step of 0.05 seconds, or five of 0.01.
 const play=(what,strikeIn,thenIn,dts)=>{
  const run=outAt('corbane'),r=run.state,f=r.fight,w=f.walker,b=f.buried;
  for(let i=0;i<400&&!f.strikes.length;i++)run.step(.05,{});const s=f.strikes[0],c=f.caches.find(k=>!k.open);
  r.shields=1;let input;
  if(what==='cut'){
   // A cache just ahead, in the cutter's reach, nearly cut open.
   Object.assign(w,{vx:0,vz:0});Object.assign(c,{x:w.x+Math.sin(w.yaw)*2,z:w.z-Math.cos(w.yaw)*2,y:w.y});
   w.cut={id:c.id,held:CUT.time-thenIn};input={fire:true};
  }else{
   // Walking straight at the buried cache, just outside the scanner's reach.
   const a=Math.atan2(w.x-b.x,w.z-b.z),d=BURIED.scan+thenIn*WALK.speed;
   Object.assign(w,{x:b.x+Math.sin(a)*d,z:b.z+Math.cos(a)*d,vx:-Math.sin(a)*WALK.speed,vz:-Math.cos(a)*WALK.speed});
   w.y=Ground.groundAt(f.valley,w.x,w.z);w.yaw=Math.atan2(b.x-w.x,-(b.z-w.z));input={thrust:true};
  }
  Object.assign(s,{at:r.time+strikeIn,x:w.x,z:w.z,y:Ground.height(f.valley,w.x,w.z)});
  const score=r.score;for(const dt of dts)run.step(dt,input);
  return {over:r.over,points:r.score-score,open:c.open,seen:b.seen};
 };
 const long=[.05],short=[.01,.01,.01,.01,.01];
 for(const dts of [long,short]){
  // Struck down first, the pilot never sees the cache open, nor the scanner find anything.
  assert.deepEqual(play('cut',.01,.04,dts),{over:true,points:0,open:false,seen:false});
  assert.deepEqual(play('scan',.01,.03,dts),{over:true,points:0,open:false,seen:false});
  // Before the strike, they count.
  assert.deepEqual(play('cut',.04,.01,dts),{over:true,points:50,open:true,seen:false});
  assert.deepEqual(play('scan',.04,.015,dts),{over:true,points:0,open:false,seen:true});
 }
});

test('a buried cache lies in every valley, further out and away from the others; the scanner finds it within 20 metres, and cut free it\'s a bonus of 2 parts and 100 points that the landing doesn\'t need',()=>{
 const run=newRun(),r=run.state;run.take('land');const f=r.fight,b=f.buried;
 assert.equal(b.buried,true);assert.equal(b.seen,false);assert.equal(b.open,false);assert.ok(!f.caches.includes(b));assert.equal(f.total,5);
 const d=Math.hypot(b.x,b.z);assert.ok(d>=BURIED.near-1e-9&&d<=BURIED.far+1e-9);
 assert.ok(f.caches.every(c=>flat(c,b)>=BURIED.apart));assert.ok(f.valley.rocks.every(k=>flat(k,b)>=k.r+CACHE.r+CACHE.gap));
 // The same run, system and try lay it out the same.
 const again=newRun();again.take('land');assert.deepEqual(again.state.fight.buried,b);
 throughBeacon(run);steps(run,7);const w=f.walker;
 // Off the radar and out of the cutter's reach till the scanner finds it.
 const face=(dist)=>{const a=Math.atan2(w.x-b.x,w.z-b.z);Object.assign(w,{x:b.x+Math.sin(a)*dist,z:b.z+Math.cos(a)*dist,vx:0,vz:0});
  w.y=Ground.groundAt(f.valley,w.x,w.z);w.yaw=Math.atan2(b.x-w.x,-(b.z-w.z));};
 face(BURIED.scan+3);let e=steps(run,.2,{},.05);assert.equal(b.seen,false);assert.equal(e.filter(x=>x.kind==='scanned').length,0);
 face(BURIED.scan-2);e=steps(run,.1,{},.05);assert.equal(b.seen,true);assert.deepEqual(e.filter(x=>x.kind==='scanned'),[{kind:'scanned'}]);
 // Cut free: 100 points and 2 parts, not one of the landing's caches.
 face(2.5);assert.equal(run.cutterOn(),b);const score=r.score,parts=r.salvage.parts;
 e=steps(run,CUT.time+.1,{fire:true},.05);
 assert.deepEqual(e.filter(x=>x.kind==='dug'),[{kind:'dug',parts:BURIED.parts,points:BURIED.points}]);assert.equal(e.filter(x=>x.kind==='cache').length,0);
 assert.equal(b.open,true);assert.equal(r.score,score+100);assert.equal(r.salvage.parts,parts+2);assert.equal(f.found,0);
 assert.equal(run.cutterOn(),null);
});

// Bears on foot. A pilot who faces the nearest bear and holds the cutter's beam on it once it's in reach, standing still
// but for stepping out of a ring or a Grizzly's line.
function guard(run){
 return ()=>{
  const f=run.state.fight;if(!f||f.kind!=='land'||f.phase!=='ground')return {};const w=f.walker;
  const near=f.pack.bears.map(b=>({b,d:flat(b,w)})).sort((p,q)=>p.d-q.d)[0];if(!near)return {};
  w.yaw=Math.atan2(near.b.x-w.x,-(near.b.z-w.z));
  // A Polar won't come to the beam: shoot it.
  if(near.b.type==='polar'){const e=Ground.eye(w);w.pitch=Math.atan2(near.b.y+1.1-e.y,near.d);}
  const ring=f.pack.lobs.find(l=>!l.struck&&flat(w,l)<l.r+.5),line=f.pack.bears.find(b=>b.phase==='charge');
  return {fire:near.d<PROWL.beam||near.b.type==='polar',...(ring||line?{stick:{x:1,y:0}}:{})};
 };
}
// Out on the ground at a system, with the weather kept off, as it's the bears being watched: no lightning, and no gusts
// pushing the pilot about. Returns the run and the moment the pilot got out.
function landed(id,seed=77){
 const run=newRun(1,seed),r=run.state;goTo(run,at(run,id));assert.equal(run.take('land'),true);throughBeacon(run);
 let out=null;for(let i=0;i<1000&&out===null;i++){run.step(1/60,{});if(r.events.some(e=>e.kind==='out'))out=r.time;}
 assert.equal(r.fight.phase,'ground');r.fight.nextStrike=null;r.fight.weather.push=0;return {run,out};
}
const outQuiet=(id,seed)=>landed(id,seed).run;

test('bears on foot go by the storm\'s size: 3, 5 or 8 come in all, 2, 3 or 3 about at once, the first 6 seconds after the pilot is out and the rest in groups, each from 30 metres or more away inside the valley\'s floor',()=>{
 const S=Foes.SQUAD,ALL=[3,5,8],MOST=[2,3,3];
 for(const [id,k] of [['dellin',0],['elthera',1],['corbane',2]]){
  const {run,out}=landed(id),r=run.state,f=r.fight;assert.equal(f.level,k);const w=f.walker,came=[];let most=0;
  for(let i=0;i<60*120&&!r.over;i++){
   run.step(1/60,guard(run)());most=Math.max(most,f.pack.bears.length);
   for(const e of r.events)if(e.kind==='prowler'){const b=f.pack.bears[f.pack.bears.length-1];came.push({at:r.time,e,off:flat(b,w),out:Math.hypot(b.x,b.z)});}
   if(f.pack.come===ALL[k]&&!f.pack.bears.length)break;
  }
  assert.equal(came.length,ALL[k],id+': bears in all');assert.ok(most<=MOST[k]&&most>=S.sizes[k][0],id+': most about at once');assert.equal(S.most[k],MOST[k]);
  assert.ok(Math.abs(came[0].at-out-PROWL.first)<.05,id+': the first comes 6 seconds after the pilot is out');
  assert.deepEqual(came.map(c=>c.e.first),came.map((c,i)=>i===0));assert.deepEqual(came.map(c=>c.e.left),came.map((c,i)=>ALL[k]-1-i));
  for(let i=1;i<came.length;i++)assert.ok(came[i].at-came[i-1].at>=S.gap[k]-1/60-1e-9,id+': spaced out');
  assert.ok(came.every(c=>c.off>=PROWL.near&&c.out<=VALLEY.floor+1e-9),id+': far enough off, inside the floor');
  // Every one turned by the beam, for 50 points each, and the pilot never hit.
  // And 25 for each group of two or more.
  assert.equal(r.turned,ALL[k]);assert.equal(r.score,ALL[k]*PROWL.points+[1,2,3][k]*S.points);assert.equal(r.shields,3);
 }
});

test('a bear on foot bounds at the pilot slower than the pilot walks; one that reaches a pilot near the ground swipes: a shield gone, the bear thrown back and dazed, and the pilot safe for two seconds; with the last shield the run is over',()=>{
 // Standing still, the first bear comes on at its speed and swipes.
 {const run=outQuiet('corbane'),r=run.state,f=r.fight,w=f.walker;const e=[];let first=null;
  for(let i=0;i<60*40&&!r.over;i++){run.step(1/60,{});e.push(...r.events.map(x=>({...x,at:r.time})));
   if(!first&&f.pack.bears.length)first={at:r.time,d:flat(f.pack.bears[0],w)};}
  const swipes=e.filter(x=>x.kind==='swipe'),hits=e.filter(x=>x.kind==='hit');
  assert.ok(swipes.length>=3&&hits.length===3,'swiped till the shields were gone');assert.ok(hits.every(h=>h.by==='bear'));
  assert.deepEqual(hits.map(h=>h.shields),[2,1,0]);assert.equal(r.over,true);assert.equal(e.filter(x=>x.kind==='over').length,1);
  // It took as long to come as its speed says, give or take a step.
  const took=swipes[0].at-first.at,want=(first.d-PROWL.reach)/PROWL.speed[2];assert.ok(Math.abs(took-want)<.1,took+' against '+want);
  // Swipes are at least the safe two seconds apart.
  for(let i=1;i<hits.length;i++)assert.ok(hits[i].at-hits[i-1].at>=2-1e-9);}
 // Thrown 6 metres back from where it swiped, and dazed: it comes on again only once the daze is over.
 {const run=outQuiet('corbane'),r=run.state,f=r.fight,w=f.walker;
  for(let i=0;i<60*40&&!r.events.some(x=>x.kind==='swipe');i++)run.step(1/60,{});
  const b=f.pack.bears.find(x=>x.dazed>0);assert.ok(b);assert.ok(Math.abs(b.dazed-PROWL.daze)<1/60+1e-9);
  steps(run,1.5,{},1/60);assert.ok(Math.abs(flat(b,w)-(PROWL.reach+PROWL.back))<1,'thrown back: '+flat(b,w));
  const d=flat(b,w);steps(run,.5,{},1/60);assert.ok(Math.abs(flat(b,w)-d)<.2,'still dazed');
  steps(run,1,{},1/60);assert.ok(flat(b,w)<d-1,'coming on again');}
 // Walking away, the pilot keeps ahead of it.
 {const run=outQuiet('corbane'),r=run.state,f=r.fight,w=f.walker;
  for(let i=0;i<60*20&&!f.pack.bears.length;i++)run.step(1/60,{});
  const b=f.pack.bears[0];steps(run,4,{},1/60);w.yaw=Math.atan2(w.x-b.x,-(w.z-b.z));const d=flat(b,w);
  steps(run,3,{thrust:true},1/60);assert.ok(flat(b,w)>d,'the gap grows');assert.equal(r.shields,3);}
});

test('the cutter\'s beam reaches a bear 12 metres off and round in front, before any cache; held on it for 0.6 seconds it turns the bear into a bull that runs off, at the same moment at any frame rate',()=>{
 const run=newRun();run.take('land');const f=run.state.fight,c=f.caches[0];
 const set=(d,round=0)=>{
  const w=Ground.walker(f.pad);Object.assign(w,{x:c.x+3,z:c.z,y:c.y});w.yaw=Math.atan2(c.x-w.x,-(c.z-w.z));
  const a=w.yaw+round,b={id:'bear1',bear:true,x:w.x+Math.sin(a)*d,y:w.y,z:w.z-Math.cos(a)*d,dazed:0,turned:false};return {w,b};
 };
 const turns=(d,dt,round=0,most=2)=>{const {w,b}=set(d,round);for(let t=0;t<most;t+=dt){const k=Ground.cut(w,[c],{fire:true},dt,[b]);if(k)return k.cache===b?+(t+k.after).toFixed(9):'cache';}return null;};
 for(const dt of [1/60,1/30,.05])assert.equal(turns(10,dt),PROWL.hold);
 // A bear in the beam comes before a cache in reach; out of its reach, or round from where the pilot faces, it doesn't.
 {const {w,b}=set(10);assert.equal(Ground.cutterOn(w,[c],[b]),b);assert.equal(Ground.cutterOn(w,[c],[{...b,turned:true}]),c);}
 assert.equal(turns(PROWL.beam+PROWL.r+.5,.05),'cache','out of the beam\'s reach, the cutter works on the cache');
 assert.equal(turns(10,.05,PROWL.cone+.05),'cache','round from where the pilot faces');
 // In the run: turned, 50 points, a bull running off away from the pilot, and the beam free again.
 {const run=outQuiet('corbane'),r=run.state,f=r.fight,w=f.walker;for(let i=0;i<60*20&&!f.pack.bears.length;i++)run.step(1/60,{});
  const b=f.pack.bears[0];let e=[];for(let i=0;i<60*15&&!r.turned;i++){run.step(1/60,guard(run)());e.push(...r.events);}
  assert.deepEqual(e.filter(x=>x.kind==='bull'),[{kind:'bull',ground:true,score:50,points:50,combo:1,long:false,left:8-1+run.state.fight.wild.length}]);  // the wild bears still lying out count as still to turn
  assert.equal(b.turned,true);assert.ok(!f.pack.bears.includes(b));assert.equal(f.pack.bulls.length,1);const u=f.pack.bulls[0],d=flat(u,w);
  steps(run,1,{},1/60);assert.ok(flat(u,w)>d+4,'the bull runs off');steps(run,PROWL.life,{},1/60);assert.equal(f.pack.bulls.length,0);}
});

test('a pilot up on the jets, or on a big rock\'s top, is out of a bear\'s reach; a bear turned in the same step it would swipe doesn\'t; and back aboard, the bears are gone',()=>{
 const stood=(rise)=>{
  const run=outQuiet('corbane'),r=run.state,f=r.fight,w=f.walker;for(let i=0;i<60*20&&!f.pack.bears.length;i++)run.step(1/60,{});
  const b=f.pack.bears[0],a=Math.atan2(b.x-w.x,-(b.z-w.z));Object.assign(b,{x:w.x+Math.sin(a)*(PROWL.reach+.1),z:w.z-Math.cos(a)*(PROWL.reach+.1)});
  b.y=Ground.height(f.valley,b.x,b.z);w.y=b.y+rise;w.ground=rise===0;w.vy=0;
  run.step(.05,{boost:rise>0});return r.events.filter(x=>x.kind==='swipe').length;
 };
 assert.equal(stood(0),1);assert.equal(stood(PROWL.high+.5),0);
 // Turned the moment before it would have swiped: no swipe, and no shield gone.
 {const run=outQuiet('corbane'),r=run.state,f=r.fight,w=f.walker;for(let i=0;i<60*20&&!f.pack.bears.length;i++)run.step(1/60,{});
  const b=f.pack.bears[0],a=Math.atan2(b.x-w.x,-(b.z-w.z));Object.assign(b,{x:w.x+Math.sin(a)*(PROWL.reach+.1),z:w.z-Math.cos(a)*(PROWL.reach+.1)});
  b.y=Ground.height(f.valley,b.x,b.z);w.yaw=a;w.cut={id:b.id,held:PROWL.hold-.001};run.step(.05,{fire:true});
  assert.deepEqual(r.events.filter(x=>['bull','swipe','hit'].includes(x.kind)).map(x=>x.kind),['bull']);assert.equal(r.shields,3);}
 // Back aboard, the bears are gone and none swipes.
 {const run=outQuiet('corbane'),r=run.state,f=r.fight,w=f.walker;for(let i=0;i<60*20&&!f.pack.bears.length;i++)run.step(1/60,{});
  const h=f.pad.hatch;Object.assign(w,{x:h.x+.5,z:h.z,away:true});const b=f.pack.bears[0];Object.assign(b,{x:w.x+PROWL.reach+.2,z:w.z});
  run.step(.05,{});assert.equal(f.phase,'up');assert.deepEqual(f.pack.bears,[]);assert.equal(r.events.filter(x=>x.kind==='swipe').length,0);}
});

test('size, not direction: bears on foot come, bound and swipe the same whichever way every coin moved',()=>{
 const fly=sign=>{
  const run=newRun(sign),r=run.state;run.take('land');throughBeacon(run);steps(run,7);r.fight.nextStrike=null;
  const e=steps(run,40,{},1/60);return JSON.stringify({e,bears:r.fight.pack.bears,shields:r.shields});
 };
 const up=fly(1);assert.equal(fly(-1),up);assert.ok(up.includes('"swipe"'));
});

test('a bear on foot comes in at least 30 metres from the pilot, even when every try would land too near, as it can with the pilot out by the ridges',()=>{
 const run=newRun();run.take('land');const f=run.state.fight;
 // Just past the floor's edge, every try outwards is drawn back to the edge, 10 metres off.
 const w={x:VALLEY.floor+10,y:0,z:0},b=Ground.prowler({...f.valley,rocks:[]},f.pad,w,()=>0,1);
 assert.ok(flat(b,w)>=PROWL.near,'too near: '+flat(b,w));assert.ok(Math.hypot(b.x,b.z)<=VALLEY.floor+1e-9);
 // From anywhere in the valley, out to the ridges' crest.
 const R=World.random(5);
 for(let i=0;i<400;i++){
  const a=R()*Math.PI*2,d=R()*VALLEY.edge,p={x:Math.cos(a)*d,y:0,z:Math.sin(a)*d},k=Ground.prowler(f.valley,f.pad,p,R,i);
  assert.ok(flat(k,p)>=PROWL.near-1e-9,'too near: '+flat(k,p));assert.ok(Math.hypot(k.x,k.z)<=VALLEY.floor+1e-9);
 }
});

test('a bear on foot goes round the ship, and round a big rock, to reach a pilot on its far side, whichever way along it the bear comes',()=>{
 const run=newRun();run.take('land');const f=run.state.fight,pad=f.pad,R=pad.hull.r;
 const reaches=(v,w,b,most=30)=>{for(let t=0;t<most;t+=1/60){Ground.prowl(v,pad,b,w,1/60,PROWL.speed[0]);if(flat(b,w)<PROWL.reach)return t;}return null;};
 const bear=(x,z)=>({id:'bear1',bear:true,x,y:0,z,vx:0,vz:0,yaw:0,dazed:0,turned:false,bound:0});
 // The pilot 2 metres off one side of the ship; the bear coming from the other side, straight across it or a little
 // way either way along it.
 const left={x:-Math.cos(pad.yaw),z:-Math.sin(pad.yaw)},along={x:Math.sin(pad.yaw),z:-Math.cos(pad.yaw)},v={...f.valley,rocks:[]};
 for(const off of [0,.5,-.5,1.5,-1.5]){
  const w={x:pad.x+left.x*(R+2),y:0,z:pad.z+left.z*(R+2)},b=bear(pad.x-left.x*(R+6)+along.x*off,pad.z-left.z*(R+6)+along.z*off);
  const t=reaches(v,w,b);assert.ok(t!==null,'stuck behind the ship, '+off+' m along: '+flat(b,w).toFixed(2)+' m off');
  assert.ok(t<15,'took '+t+' seconds round the ship');
 }
 // A big rock right between them, and a little to one side.
 for(const off of [0,.8,-.8]){
  const k={x:40,y:0,z:40,r:3,solid:true},w={x:45,y:0,z:40},b=bear(32,40+off);
  const t=reaches({...f.valley,rocks:[k]},w,b);assert.ok(t!==null,'stuck behind the rock, '+off+' m aside: '+flat(b,w).toFixed(2)+' m off');
  assert.ok(t<10,'took '+t+' seconds round the rock');
 }
});

// Cells lie about the valley for the pilot to walk into and pick up, each doing something for the rest of the landing
// or till it runs down. None is worth anything off the ground: no points, no parts, nothing kept for the next landing.
const cellOf=(f,kind)=>f.cells.find(c=>c.kind===kind);
// Stand the pilot on the ground 4 metres short of a cell, facing it.
function before(f,c,d=4,a=0){
 const w=f.walker,x=c.x-Math.sin(a)*d,z=c.z+Math.cos(a)*d;Object.assign(w,{x,z,y:Ground.height(f.valley,x,z),vx:0,vy:0,vz:0,ground:true});
 w.yaw=Math.atan2(c.x-w.x,-(c.z-w.z));w.pitch=0;return w;
}
// Pick a cell up in the run by walking into it.
function pickUp(run,kind,dt=1/60){
 const f=run.state.fight,c=cellOf(f,kind);if(!c)return null;before(f,c);const e=[];
 for(let t=0;t<3&&!c.taken;t+=dt){run.step(dt,{thrust:true});e.push(...run.state.events);}
 assert.equal(c.taken,true,kind+' picked up');return e;
}
// A run on the ground with a cell of the kind in its valley, the weather and the bears kept off till wanted.
function landedWith(kind,id='corbane'){
 for(let seed=77;seed<140;seed++){const {run}=landed(id,seed),f=run.state.fight;if(cellOf(f,kind)){f.pack.next=Infinity;return run;}}
 assert.fail('no valley with a '+kind+' cell');
}
// A bear on foot set where the test wants it, off from the pilot and round from where the pilot faces.
function bearNear(run,d,round=0){
 const f=run.state.fight,w=f.walker,a=w.yaw+round,x=w.x+Math.sin(a)*d,z=w.z-Math.cos(a)*d;
 const b={id:run.state.next++,bear:true,x,y:Ground.height(f.valley,x,z),z,vx:0,vz:0,yaw:0,dazed:0,turned:false,bound:0,round:0,side:0};
 f.pack.bears.push(b);f.pack.come++;return b;
}

test('cells lie about the valley for the run, system and try: 3, 4 or 5 by the storm level, each of a different kind, clear of the rocks, the caches and one another, floating just off the ground; the same whichever way every coin moved',()=>{
 for(const [id,k] of [['dellin',0],['elthera',1],['corbane',2]])for(const seed of [77,78,79,80]){
  const run=newRun(1,seed);goTo(run,at(run,id));run.take('land');const f=run.state.fight,cells=f.cells;
  assert.equal(cells.length,CELL.count[k],id+': cells by the storm level');
  assert.equal(new Set(cells.map(c=>c.kind)).size,cells.length,'each of a different kind');assert.ok(cells.every(c=>CELLS.includes(c.kind)));
  for(const c of cells){
   assert.equal(c.taken,false);const out=Math.hypot(c.x,c.z);assert.ok(out>=CELL.near-1e-9&&out<=CELL.far+1e-9,'out from the pad: '+out);
   assert.ok(Math.abs(c.y-Ground.height(f.valley,c.x,c.z)-CELL.float)<1e-9,'floating just off the ground');
   assert.ok(f.valley.rocks.every(r=>Math.hypot(c.x-r.x,c.z-r.z)>=r.r+CELL.r+CACHE.gap),'clear of the rocks');
   assert.ok([...f.caches,f.buried,...cells.filter(o=>o!==c)].every(o=>Math.hypot(c.x-o.x,c.z-o.z)>=CELL.gap),'clear of the caches and the others');
  }
  // Size, not direction.
  const flipped=newRun(-1,seed);goTo(flipped,at(flipped,id));flipped.take('land');assert.deepEqual(flipped.state.fight.cells,cells);
 }
 // Not the same everywhere: the kinds and where they lie differ from run to run.
 const lay=seed=>{const run=newRun(1,seed);run.take('land');return JSON.stringify(run.state.fight.cells.map(c=>[c.kind,Math.round(c.x)]));};
 assert.ok(new Set([77,78,79,80,81].map(lay)).size>1);
});

test('walking into a cell picks it up, at the same moment at any frame rate; a pilot high above it on the jets passes over it',()=>{
 const when=dt=>{const run=landedWith('pulse'),f=run.state.fight,c=cellOf(f,'pulse'),t0=run.state.time;pickUp(run,'pulse',dt);return +(c.at-t0).toFixed(6);};
 const t=when(1/60);for(const dt of [1/30,.05])assert.ok(Math.abs(when(dt)-t)<1e-3,'the same moment: '+when(dt)+' against '+t);
 // About when the walk should reach it: 4 metres less the pick-up reach, at 6 metres a second once going.
 assert.ok(t>(4-CELL.take)/WALK.speed&&t<(4-CELL.take)/WALK.speed+.6,'picked up at '+t);
 // Across the ground in reach, but too far above or below, it isn't picked up.
 const c={x:0,y:CELL.float,z:0};
 assert.notEqual(Ground.takes({x:-3,y:0,z:0},{x:3,y:0,z:0},c),null);
 assert.equal(Ground.takes({x:-3,y:CELL.high+2,z:0},{x:3,y:CELL.high+2,z:0},c),null);
 assert.equal(Ground.takes({x:-3,y:0,z:3},{x:3,y:0,z:3},c),null,'off to the side');
 // In the run: a pilot rising high on the jets over a cell doesn't take it.
 {const run=landedWith('pulse'),f=run.state.fight,c=cellOf(f,'pulse'),w=before(f,c,2.2);w.y=c.y+CELL.high+1;w.ground=false;w.vy=0;w.fuel=WALK.fuel;
  for(let i=0;i<12;i++)run.step(1/60,{thrust:true,boost:true});assert.equal(c.taken,false);}
});

test('a wide beam, for 20 seconds, reaches round further from where the pilot faces and turns a bear faster; then it runs down, and says so',()=>{
 const run=landedWith('wide'),r=run.state,f=r.fight;const e=pickUp(run,'wide');
 assert.deepEqual(e.filter(x=>x.kind==='cell'),[{kind:'cell',cell:'wide',seconds:CELL.wide.seconds}]);
 // A bear round past the plain beam's reach, but in the wide one's, is turned, sooner than the plain beam would.
 const b=bearNear(run,8,PROWL.cone+.15);let held=0;
 for(let i=0;i<60&&!b.turned;i++){run.step(1/60,{fire:true});held+=1/60;}
 assert.equal(b.turned,true,'turned in the wide beam');assert.ok(held<=CELL.wide.hold+2/60&&held<PROWL.hold,'quicker: '+held);
 // It runs down after 20 seconds, says so once, and the beam is as it was.
 const e2=steps(run,CELL.wide.seconds,{},1/60);assert.equal(e2.filter(x=>x.kind==='rundown'&&x.cell==='wide').length,1);
 const late=bearNear(run,8,PROWL.cone+.15);steps(run,1.5,{fire:true},1/60);assert.equal(late.turned,false,'the plain beam doesn\'t reach round so far');
});

test('a long beam, for 20 seconds, reaches a bear 17 metres off; the plain beam doesn\'t, and leaves it to the sidearm',()=>{
 // The sidearm reaches further than either beam, so what counts is which of them turned the bear: a turn by the sidearm
 // says so, and one by the beam names nothing (static/keys/fight.js, calf). The sidearm holds its fire
 // while the beam has a bear to work on, so before a turn by the beam it hasn't shot.
 const turns=(long,dist)=>{const run=landedWith('long'),f=run.state.fight;if(long)pickUp(run,'long');else before(f,cellOf(f,'long'),4,Math.PI);
  const b=bearNear(run,dist);f.pack.next=Infinity;const events=steps(run,1.2,{fire:true},1/60),bulls=events.filter(e=>e.kind==='bull');
  assert.equal(b.turned,true);assert.equal(bulls.length,1);
  return {by:bulls[0].by||'beam',shots:events.slice(0,events.indexOf(bulls[0])).some(e=>e.kind==='shot')};};
 assert.ok(17>Ground.BEAM.reach&&17<CELL.long.reach,'between the two beams\' reaches');
 assert.deepEqual(turns(true,17),{by:'beam',shots:false});
 assert.deepEqual(turns(false,17),{by:'sidearm',shots:true});
 // Close by, the plain beam does the turning itself.
 assert.deepEqual(turns(false,5),{by:'beam',shots:false});
});

test('a pulse, with Fire held and bears within 10 metres, turns them all into bulls at once, for 50 points each; with none near it waits; one only',()=>{
 const run=landedWith('pulse'),r=run.state,f=r.fight;pickUp(run,'pulse');assert.equal(f.perks.pulse,1);
 // No bear near: Fire held keeps it.
 steps(run,.2,{fire:true},1/60);assert.equal(f.perks.pulse,1);
 const score=r.score,bears=[bearNear(run,4,2),bearNear(run,7,-2.5),bearNear(run,9,Math.PI)],far=bearNear(run,14,Math.PI);
 run.step(1/60,{fire:true});
 assert.deepEqual(r.events.filter(x=>x.kind==='pulse'),[{kind:'pulse',bears:3}]);
 assert.ok(bears.every(b=>b.turned),'every bear near turned, wherever it was round the pilot');assert.equal(far.turned,false,'one further off not');
 assert.equal(r.score,score+3*PROWL.points);assert.equal(f.perks.pulse,0);
 // Spent: another bear close by isn't pulsed.
 const next=bearNear(run,4,2);run.step(1/60,{fire:true});assert.equal(next.turned,false);
 // A bear that would swipe in the step the pulse goes off doesn't.
 {const run=landedWith('pulse'),r=run.state;pickUp(run,'pulse');bearNear(run,PROWL.reach+.05,1);run.step(1/60,{fire:true});
  assert.deepEqual(r.events.filter(x=>['pulse','swipe','hit'].includes(x.kind)).map(x=>x.kind),['pulse']);assert.equal(r.shields,3);}
});

test('a jet cell gives the suit\'s jets twice the fuel, coming back quicker, for the rest of the landing; the next landing starts as before',()=>{
 const run=landedWith('jets'),r=run.state,f=r.fight,w=f.walker;pickUp(run,'jets');assert.equal(w.fuel,CELL.jets.fuel);
 // Twice as long on the jets.
 let up=0;for(let i=0;i<60*4&&w.fuel>0;i++){run.step(1/60,{boost:true});up+=1/60;}
 assert.ok(Math.abs(up-CELL.jets.fuel)<.05,'on the jets for '+up);
 for(let i=0;i<60*12&&!w.ground;i++)run.step(1/60,{});assert.equal(w.ground,true,'back down');steps(run,CELL.jets.fuel/CELL.jets.refill+.1,{},1/60);assert.ok(Math.abs(w.fuel-CELL.jets.fuel)<1e-9,'refilled to the jet cell\'s, at its quicker rate: '+w.fuel);
 // Back aboard and down again, the suit is as it was.
 const h=f.pad.hatch;Object.assign(w,{x:h.x+.5,z:h.z,y:Ground.height(f.valley,h.x+.5,h.z),away:true,ground:true});run.step(1/60,{});assert.equal(f.phase,'up');
 steps(run,8,{},1/60);assert.equal(r.fight,null,'lifted off');assert.ok(r.offers.includes('land'),'offered: '+r.offers+' over '+r.over);assert.equal(run.take('land'),true);throughBeacon(run);
 for(let i=0;i<1000&&r.fight.phase!=='ground';i++)run.step(1/60,{});
 assert.equal(r.fight.walker.fuel,WALK.fuel);assert.equal(r.fight.walker.fuelMost,undefined);
 assert.ok(r.fight.cells.every(c=>!c.taken),'laid out afresh');assert.deepEqual(r.fight.perks,{wide:0,long:0,pulse:0,guard:false});
});

test('a guard takes the next swipe or strike instead of a shield, and the pilot is safe for two seconds after it; then it\'s gone',()=>{
 // A swipe.
 {const run=landedWith('guard'),r=run.state,f=r.fight;pickUp(run,'guard');assert.equal(f.perks.guard,true);steps(run,2.1,{},1/60);
  const b=bearNear(run,PROWL.reach+.05,1),e=[];for(let i=0;i<4&&!e.length;i++){run.step(1/60,{});e.push(...r.events.filter(x=>['guarded','swipe','hit'].includes(x.kind)));}
  assert.deepEqual(e,[{kind:'guarded',by:'bear'}]);assert.equal(r.shields,3);assert.equal(f.perks.guard,false);assert.ok(b.dazed>0,'the bear thrown back');
  // The next swipe, after the safe two seconds, takes a shield.
  const later=steps(run,8,{},1/60);assert.ok(later.some(x=>x.kind==='hit'&&x.by==='bear'));assert.equal(r.shields<3,true);}
 // A strike.
 {const run=landedWith('guard'),r=run.state,f=r.fight,w=f.walker;pickUp(run,'guard');steps(run,2.1,{},1/60);
  f.strikes.push({id:99,x:w.x,y:w.y,z:w.z,r:WEATHER.strike.r,at:r.time+.01,struck:false,aimed:true});f.weather.lightning=true;
  const e=steps(run,.1,{},1/60).filter(x=>['guarded','strike','hit'].includes(x.kind));
  assert.deepEqual(e.map(x=>x.kind),['strike','guarded']);assert.equal(e[1].by,'lightning');assert.equal(r.shields,3);}
});

test('a scanner puts the buried cache on the radar at once, as walking near it would',()=>{
 const run=landedWith('scan'),r=run.state,f=r.fight;assert.equal(f.buried.seen,false);const e=pickUp(run,'scan');
 assert.equal(f.buried.seen,true);assert.deepEqual(e.filter(x=>x.kind==='scanned'),[{kind:'scanned',by:'cell'}]);
});

test('size, not direction: cells lie, are picked up and work the same whichever way every coin moved',()=>{
 const fly=sign=>{
  const run=newRun(sign),r=run.state;run.take('land');throughBeacon(run);steps(run,7);r.fight.nextStrike=null;
  const f=r.fight,e=[];for(const c of f.cells){before(f,c);for(let i=0;i<120&&!c.taken&&!r.over;i++){run.step(1/60,{thrust:true,fire:true});e.push(...r.events);}}
  return JSON.stringify({e,cells:f.cells,perks:f.perks,shields:r.shields});
 };
 const up=fly(1);assert.equal(fly(-1),up);assert.ok(up.includes('"cell"'));
});

test('a pulse picked up with Fire held goes off the moment it\'s picked up, in the same step, so a bear that would swipe after it doesn\'t, at any frame rate',()=>{
 const play=dt=>{
  const run=landedWith('pulse'),r=run.state,f=r.fight,c=cellOf(f,'pulse'),w=before(f,c,1.7);r.shields=1;
  // Already walking at the cell.
  w.vx=Math.sin(w.yaw)*WALK.speed;w.vz=-Math.cos(w.yaw)*WALK.speed;
  // A bear to one side, about to swipe.
  const b=bearNear(run,PROWL.reach+.14,Math.PI/2);const e=[];
  for(let t=0;t<.05-1e-9;t+=dt){run.step(dt,{thrust:true,fire:true});e.push(...r.events);}
  return {kinds:e.filter(x=>['cell','pulse','swipe','hit'].includes(x.kind)).map(x=>x.kind),over:r.over,turned:b.turned};
 };
 const one=play(.05);
 assert.deepEqual(one,{kinds:['cell','pulse'],over:false,turned:true});
 assert.deepEqual(play(.025),one);assert.deepEqual(play(.01),one);
 // A swipe that lands before the pulse is picked up still lands.
 {const run=landedWith('pulse'),r=run.state,f=r.fight,c=cellOf(f,'pulse');before(f,c,3);
  bearNear(run,PROWL.reach-.05,Math.PI/2);run.step(.05,{thrust:true,fire:true});
  assert.deepEqual(r.events.filter(x=>['cell','pulse','swipe','hit'].includes(x.kind)).map(x=>x.kind),['swipe','hit']);}
});

test('a wide beam picked up with the cutter on a bear turns it faster from the moment it\'s picked up, in the same step, at any frame rate',()=>{
 const play=dt=>{
  const run=landedWith('wide'),r=run.state,f=r.fight,c=cellOf(f,'wide'),w=before(f,c,1.7);r.shields=1;
  w.vx=Math.sin(w.yaw)*WALK.speed;w.vz=-Math.cos(w.yaw)*WALK.speed;
  // A bear straight ahead, the beam already 0.34 seconds on it: the wide beam's 0.35 is a moment away, the plain 0.6 isn't.
  const b=bearNear(run,1.8);w.cut={id:b.id,held:.34};const e=[];
  for(let t=0;t<.05-1e-9&&!r.over;t+=dt){run.step(dt,{thrust:true,fire:true});e.push(...r.events);}
  return {kinds:e.filter(x=>['cell','bull','swipe','hit'].includes(x.kind)).map(x=>x.kind),over:r.over,turned:b.turned};
 };
 const one=play(.05);
 assert.deepEqual(one,{kinds:['cell','bull'],over:false,turned:true});
 assert.deepEqual(play(.025),one);assert.deepEqual(play(.01),one);
});

test('a jet cell picked up on the jets fills the tank from the moment it\'s picked up, the same at any frame rate',()=>{
 const play=dt=>{
  const run=landedWith('jets'),r=run.state,f=r.fight,c=cellOf(f,'jets'),w=before(f,c,1.7);
  w.vx=Math.sin(w.yaw)*WALK.speed;w.vz=-Math.cos(w.yaw)*WALK.speed;w.fuel=.5;
  for(let t=0;t<.2-1e-9;t+=dt)run.step(dt,{thrust:true,boost:true});
  assert.equal(c.taken,true);return w.fuel;
 };
 const one=play(.05);for(const dt of [.025,.01])assert.ok(Math.abs(play(dt)-one)<.02,play(dt)+' against '+one);
 assert.ok(one<CELL.jets.fuel&&one>CELL.jets.fuel-.2,'filled at the pickup, then burned since: '+one);
});

test('with a pulse to be picked up later in the step, the cutter keeps working up to that moment, at any frame rate',()=>{
 const play=dt=>{
  const run=landedWith('pulse'),r=run.state,f=r.fight,c=cellOf(f,'pulse'),w=before(f,c,1.85);r.shields=1;
  w.vx=Math.sin(w.yaw)*WALK.speed;w.vz=-Math.cos(w.yaw)*WALK.speed;
  // A bear straight ahead, the beam 0.59 seconds on it: it turns a hundredth of a second in, before the pulse is reached.
  const b=bearNear(run,1.8);w.cut={id:b.id,held:.59};const e=[];
  for(let t=0;t<.05-1e-9&&!r.over;t+=dt){run.step(dt,{thrust:true,fire:true});e.push(...r.events);}
  return {kinds:e.filter(x=>['cell','bull','pulse','swipe','hit'].includes(x.kind)).map(x=>x.kind),over:r.over,turned:b.turned,pulse:f.perks.pulse};
 };
 const one=play(.05);
 assert.deepEqual(one,{kinds:['bull','cell'],over:false,turned:true,pulse:1});
 assert.deepEqual(play(.025),one);assert.deepEqual(play(.01),one);
});

test('a wide beam that runs down within a step stops at that moment, so the plain beam carries on from there, at any frame rate',()=>{
 const play=dt=>{
  const run=landedWith('wide'),r=run.state,f=r.fight,w=f.walker;r.shields=1;
  // The wide beam runs down 0.01 seconds in, with the beam 0.32 seconds on a bear 1.65 metres ahead: the wide beam's
  // 0.35 would turn it in time, but by then it's the plain 0.6, and the bear swipes first.
  f.perks.wide=r.time+.01;const b=bearNear(run,1.65);w.cut={id:b.id,held:.32};const e=[];
  for(let t=0;t<.05-1e-9&&!r.over;t+=dt){run.step(dt,{fire:true});e.push(...r.events);}
  return {kinds:e.filter(x=>['bull','swipe','hit'].includes(x.kind)).map(x=>x.kind),over:r.over,turned:b.turned};
 };
 const fine=play(.01);
 assert.equal(fine.turned,false);assert.ok(fine.kinds.includes('swipe'));
 assert.deepEqual(play(.025),fine);assert.deepEqual(play(.05),fine);
});
