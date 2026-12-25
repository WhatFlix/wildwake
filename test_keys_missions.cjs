// Missions in Wildwake (static/keys/missions.js and the run in static/keys/fight.js), without a browser: what each
// system offers comes from its storm level alone; a storm run is gates in order to the eye against the clock, past rocks
// that cost seconds; a salvage is a wreck to crack open, its pods to catch for the hangar before the bears carry them
// off; a raid is a mothership to bring down, its generators, turrets and bay, then its core, before getting clear of
// its blast; a change in the weather that grows a storm offers a bonus defence; and the same run flown the same way plays the
// same whichever way every coin moved, at any frame rate.
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js'),Missions=require('./static/keys/missions.js'),{madeUp}=require('./made_up_galaxy.cjs');

const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
// A labelled, made-up snapshot: the core is stormy (7%), Elthera breezy, Harbren a quiet port, Sunmere a tempest, Brindle
// uncharted, Dellin calm and Orrin severe.
function snapshot(sign=1,change={}){
 const c=(id,v)=>id in change?change[id]:v;
 return {fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
  coins:[coin('corvane',1,c('corvane',sign*7),null),coin('elthera',2,c('elthera',sign*-3),'elthera'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),
   coin('sunmere',4,c('sunmere',sign*-25),'sunmere'),coin('brindle',5,c('brindle',null),'sunmere'),coin('dellin',6,c('dellin',sign*.5),'elthera'),
   coin('orrin',7,c('orrin',sign*15),'elthera')]};
}
const newRun=(sign=1,seed=77)=>Fight.createRun({galaxy:World.build(snapshot(sign),5),seed});
const at=(run,id)=>run.state.flight.galaxy.systems.findIndex(s=>s.id===id);
const steps=(run,seconds,input={},dt=.016)=>{const events=[];for(let t=0;t<seconds-1e-9;t+=dt){run.step(dt,typeof input==='function'?input():input);events.push(...run.state.events);}return events;};
function goTo(run,index){
 const g=run.state.flight.galaxy,from=run.state.flight.system,prev=new Map([[from,null]]),todo=[from];
 while(todo.length){const i=todo.shift();for(const n of World.neighbours(g,i))if(!prev.has(n)){prev.set(n,i);todo.push(n);}}
 const path=[];for(let i=index;i!==from;i=prev.get(i))path.unshift(i);
 for(const hop of path){assert.equal(run.target(hop),true);assert.equal(run.jump(),true);for(let k=0;k<400&&run.state.flight.jump;k++)run.step(.016,{});}
 assert.equal(run.state.flight.system,index);
}
const face=(s,p)=>{const dx=p.x-s.x,dy=p.y-s.y,dz=p.z-s.z,d=Math.hypot(dx,dy,dz)||1;
 s.yaw=Math.atan2(dx,-dz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(dy/d)));return d;};
// Fly a storm run the way a good player might: face the next gate, or the eye, and boost.
const runner=run=>()=>{const f=run.state.fight;if(!f||f.kind!=='storm')return {};face(run.state.flight.ship,f.gate<f.gates.length?f.gates[f.gate]:f.eye);return {boost:true};};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const unit=v=>{const d=Math.hypot(v.x,v.y,v.z)||1;return {x:v.x/d,y:v.y/d,z:v.z/d};};
const toward=(from,to)=>unit({x:to.x-from.x,y:to.y-from.y,z:to.z-from.z});
const along=(p,d,k)=>({x:p.x+d.x*k,y:p.y+d.y*k,z:p.z+d.z*k});
const off=(seam,k)=>along(seam,{x:seam.nx,y:seam.ny,z:seam.nz},k);
// Fly a salvage the way a good player might: catch the nearest loose pod; shoot a bear making off with one; or stand
// off the next sealed seam, out from its face, and shoot it.
const salvager=run=>()=>{
 const f=run.state.fight,s=run.state.flight.ship;if(!f||f.kind!=='salvage')return {};
 const loose=f.pods.filter(p=>!p.got&&!p.lost&&p.carried===null);
 if(loose.length){let best=null,bd=Infinity;for(const p of loose){const d=dist(p,s);if(d<bd){bd=d;best=p;}}const d=face(s,best);return {thrust:true,boost:d>60,brake:d<18};}
 const carrier=f.bears.find(b=>b.cargo!==null);if(carrier)return {fire:true,thrust:face(s,carrier)>50};
 const seam=f.seams.find(x=>!x.cracked);if(!seam)return {};
 const spot=off(seam,28),d=dist(spot,s);if(d>5){face(s,spot);return {thrust:true,brake:d<30};}
 face(s,seam);return {fire:true,brake:true};
};
// Hold the ship still off a seam, out from its face, facing it; and shoot from there till it cracks.
function standOff(run,seam,k){const s=run.state.flight.ship;Object.assign(s,off(seam,k),{vx:0,vy:0,vz:0,speed:0});face(s,seam);}
function crack(run,seam,k=30){for(let t=0;t<5&&!seam.cracked;t+=.016){standOff(run,seam,k);run.step(.016,{fire:true});}assert.ok(seam.cracked);}
// Park the ship well above the wreck, still, where it reaches nothing and the rare pod doesn't run from it.
function park(run){const w=run.state.fight.wreck;Object.assign(run.state.flight.ship,along(w,w.up,90),{vx:0,vy:0,vz:0,speed:0});}
// What a shot from the ship's nose would lock on to.
const lockFrom=run=>{const s=run.state.flight.ship,a=Rules.forward(s.yaw,s.pitch);return run.lockOn(along(s,a,Fight.LASER.nose),a);};
// Fly a defence: face the nearest bear and fire.
const gunner=run=>()=>{
 const s=run.state.flight.ship,f=run.state.fight;if(!f||!f.bears.length)return {};
 let best=null,bd=Infinity;for(const b of f.bears){const d=Math.hypot(b.x-s.x,b.y-s.y,b.z-s.z);if(d<bd){bd=d;best=b;}}
 face(s,best);return {fire:true};
};
// A raid's targets of one kind; and a raid made quiet, its turrets and bay waiting and no bears about.
const kinds=(f,kind)=>f.targets.filter(t=>t.kind===kind);
const quiet=f=>{for(const t of f.targets)if(t.kind==='turret'||t.kind==='bay')t.next=1e9;f.bears.length=0;};
// Whether the line between two points passes within a little of the hull.
const through=(f,a,b,margin)=>f.hull.some(h=>{const u=toward(a,b),k=Math.max(0,Math.min(dist(a,b),(h.x-a.x)*u.x+(h.y-a.y)*u.y+(h.z-a.z)*u.z));
 return dist(along(a,u,k),h)<h.r+margin;});
// Where a shot at a target is taken from, this far off: straight out from one on a flank; for one on the back or the
// belly, a slant along the mothership or across it with a clear line to the target, as the ship can't climb or dive
// past 66 degrees; the one nearest the ship.
function slant(run,t,k){
 const f=run.state.fight,m=f.mothership,s=run.state.flight.ship,n={x:t.nx,y:t.ny,z:t.nz};
 const ways=Math.abs(t.nx*m.up.x+t.ny*m.up.y+t.nz*m.up.z)>.8?[m.ax,m.side].flatMap(a=>[1,-1].map(j=>unit({x:n.x+a.x*j,y:n.y+a.y*j,z:n.z+a.z*j}))):[n];
 const spots=ways.map(w=>along(t,w,k)),clear=spots.filter(p=>!through(f,p,along(t,toward(t,p),t.r+1),.4));
 return (clear.length?clear:spots).reduce((a,p)=>dist(p,s)<dist(a,s)?p:a);
}
// Hold the ship still at a place, facing a point; and shoot a target from its slant till it's down.
function hover(run,p,to){const s=run.state.flight.ship;Object.assign(s,{x:p.x,y:p.y,z:p.z,vx:0,vy:0,vz:0,speed:0});face(s,to);}
function knock(run,t,k=30){const at=slant(run,t,k);for(let i=0;i<500&&!t.down;i++){hover(run,at,t);run.step(.016,{fire:true});}assert.ok(t.down,t.kind+' '+t.id+' down');}
// Fly a raid the way a good player might: once the core is down, boost away from the mothership; fly across a bolt
// that would hit; shoot a bear that's close; or stand off the next target (turrets, then generators, then the core
// once it's open), going round the hull by a corner off its middle when it's in the way, and shoot it.
const coming=(f,s)=>f.bolts.some(b=>{const rel={x:s.x-b.x,y:s.y-b.y,z:s.z-b.z},v2=b.vx*b.vx+b.vy*b.vy+b.vz*b.vz,t=(rel.x*b.vx+rel.y*b.vy+rel.z*b.vz)/v2;
 return t>=0&&t<=1.3&&Math.hypot(rel.x-b.vx*t,rel.y-b.vy*t,rel.z-b.vz*t)<7;});
const raider=run=>()=>{
 const f=run.state.fight,s=run.state.flight.ship;if(!f||f.kind!=='raid')return {};
 const m=f.mothership,out=toward(m,s);
 if(f.escape){face(s,along(s,out,50));return {boost:true};}
 const bolt=f.bolts.find(b=>coming(f,s)&&b);
 if(bolt){const v=unit({x:bolt.vx,y:bolt.vy,z:bolt.vz}),k=out.x*v.x+out.y*v.y+out.z*v.z;face(s,along(s,unit({x:out.x-v.x*k,y:out.y-v.y*k,z:out.z-v.z*k}),30));return {boost:true};}
 const near=f.bears.find(b=>dist(b,s)<30);if(near){face(s,near);return {fire:true,brake:true};}
 const open=f.targets.filter(t=>!t.down&&(t.kind!=='core'||f.down>=f.generators));
 const t=['turret','generator','core'].map(k=>open.find(o=>o.kind===k)).find(Boolean);if(!t)return {};
 const spot=slant(run,t,t.kind==='core'?26:35);let goal=spot;
 if(through(f,s,spot,3)){
  const corners=[m.up,m.side,m.ax].flatMap(a=>[1,-1].map(j=>along(m,a,j*(a===m.ax?95:75)))),seen=corners.filter(c=>!through(f,s,c,3));
  goal=seen.filter(c=>!through(f,c,spot,3)).reduce((a,c)=>!a||dist(s,c)+dist(c,spot)<dist(s,a)+dist(a,spot)?c:a,null)||
   seen.reduce((a,c)=>!a||dist(c,spot)<dist(a,spot)?c:a,null)||spot;
 }
 const d=dist(goal,s);if(goal!==spot||d>6){face(s,goal);return {thrust:true,brake:goal===spot&&d<25||goal!==spot&&d<15};}
 face(s,t);return {fire:true,brake:true};
};
// Put the ship just short of a point, heading straight for it at top boost.
function lineUp(run,p,short,normal){
 const s=run.state.flight.ship,n=normal||{x:0,y:0,z:-1};
 s.x=p.x-n.x*short;s.y=p.y-n.y*short;s.z=p.z-n.z*short;s.vx=n.x*Rules.FLY.boostTop;s.vy=n.y*Rules.FLY.boostTop;s.vz=n.z*Rules.FLY.boostTop;
 face(s,p);
}

test('what each system offers comes from its storm level alone, and quiet ports and uncharted systems offer nothing',()=>{
 const offered=sign=>{const g=World.build(snapshot(sign),5);return Object.fromEntries(g.systems.map(s=>[s.id,Missions.offers(s)]));};
 // Calm, breezy and stormy worlds can be landed on; severe and tempest ones are too stormy.
 assert.deepEqual(offered(1),{corvane:['defend','raid','escort','land'],elthera:['defend','salvage','recon','land'],harbren:[],sunmere:['defend','storm','raid'],brindle:[],
  dellin:['salvage','recon','land'],orrin:['defend','storm','raid','escort']});
 assert.deepEqual(offered(-1),offered(1));
 // The numbers each mission asks, as docs/WILDWAKE.md sets them out.
 assert.deepEqual([3,4].map(l=>Missions.brief('storm',l)),[{gates:5,seconds:45},{gates:6,seconds:40}]);
 assert.deepEqual([0,1].map(l=>Missions.brief('salvage',l)),[{seams:3,pods:6,bears:2},{seams:4,pods:8,bears:3}]);
 assert.deepEqual([2,3,4].map(l=>Missions.brief('raid',l)),[{generators:3,turrets:2,core:8},{generators:4,turrets:3,core:10},{generators:5,turrets:4,core:12}]);
 assert.deepEqual([0,1,2].map(l=>Missions.brief('land',l)),[{caches:3},{caches:4},{caches:5}]);
 // A defence the bears overran, or a world defended, isn't offered again; nor is a storm run, a raid or a salvage done.
 const g=World.build(snapshot(),5),sun=g.systems.find(s=>s.id==='sunmere'),elt=g.systems.find(s=>s.id==='elthera');
 assert.deepEqual(Missions.offers(sun,{decided:{sunmere:'overrun'}}),['storm','raid']);
 assert.deepEqual(Missions.offers(sun,{done:{'storm:sunmere':true}}),['defend','raid']);
 assert.deepEqual(Missions.offers(sun,{done:{'raid:sunmere':true}}),['defend','storm']);
 assert.deepEqual(Missions.offers(elt,{decided:{elthera:'defended'},done:{'salvage:elthera':true}}),['recon','land']);
 assert.deepEqual(Missions.offers(elt,{decided:{elthera:'defended'},done:{'salvage:elthera':true,'land:elthera':true}}),['recon']);
 assert.deepEqual(Missions.offers(elt,{decided:{elthera:'defended'},done:{'salvage:elthera':true,'land:elthera':true,'recon:elthera':true}}),[]);
});

test('a mission is taken from what the system offers, one at a time, and not while jumping',()=>{
 const run=newRun(),r=run.state;
 assert.deepEqual(r.offers,['defend','raid','escort','land']);assert.equal(r.fight,null);
 assert.equal(run.take('storm'),false);assert.equal(run.take('salvage'),false);
 steps(run,5);assert.equal(r.fight,null,'nothing starts by itself');
 assert.equal(run.take('defend'),true);assert.equal(r.fight.kind,'defend');assert.deepEqual(r.offers,[]);assert.equal(run.take('defend'),false);
 const told=r.events.find(e=>e.kind==='mission');assert.deepEqual({mission:told.mission,level:told.level,waves:told.waves},{mission:'defend',level:2,waves:3});
 // A jump lets it go; nothing can be taken mid-jump, and arriving lists what the next system offers.
 assert.equal(run.target(at(run,'elthera')),true);assert.equal(run.jump(),true);assert.equal(r.fight,null);assert.deepEqual(r.offers,[]);
 assert.equal(run.take('defend'),false);
 const arrived=[];for(let k=0;k<400&&r.flight.jump;k++){run.step(.016,{});arrived.push(...r.events);}
 assert.deepEqual(arrived.find(e=>e.kind==='offers'),{kind:'offers',system:at(run,'elthera'),offers:['defend','salvage','recon','land']});
 assert.equal(run.take('salvage'),true);assert.equal(r.fight.kind,'salvage');
});

test('a storm run: through the gates in order to the eye before the clock runs out, for 300 a storm level and 20 for every second left',()=>{
 const run=newRun(),r=run.state;goTo(run,at(run,'sunmere'));assert.equal(run.take('storm'),true);
 const f=r.fight;assert.equal(f.gates.length,6);assert.equal(f.seconds,40);assert.equal(f.rocks.length,24);
 // No rock sits in a gate or the eye.
 for(const rock of f.rocks)for(const g of [...f.gates,f.eye])assert.ok(Math.hypot(rock.x-g.x,rock.y-g.y,rock.z-g.z)>=g.r+rock.r+4);
 const events=steps(run,40,runner(run));
 assert.deepEqual(events.filter(e=>e.kind==='gate').map(e=>e.gate+' of '+e.gates),['1 of 6','2 of 6','3 of 6','4 of 6','5 of 6','6 of 6']);
 const done=events.find(e=>e.kind==='done');assert.equal(done.mission,'storm');
 assert.ok(done.seconds>0);assert.equal(done.points,1200+20*done.seconds);assert.equal(r.score,done.points);
 assert.equal(r.fight,null);assert.deepEqual(r.offers,['defend','raid'],'a storm run done is not offered again');
});

test('a gate counts only in its turn, and a gate passed in one long frame at top boost still counts',()=>{
 for(const dt of [.05,.033,.016]){
  const run=newRun();goTo(run,at(run,'sunmere'));run.take('storm');const f=run.state.fight;f.bears.length=0;
  const n=g=>({x:g.nx,y:g.ny,z:g.nz});
  // Through the second gate first: nothing.
  lineUp(run,f.gates[1],6,n(f.gates[1]));run.step(dt,{boost:true});assert.equal(run.state.events.some(e=>e.kind==='gate'),false);assert.equal(f.gate,0);
  // Through the first, 6 units short of it, in one step of up to 10 units: it counts.
  lineUp(run,f.gates[0],6,n(f.gates[0]));run.step(dt,{boost:true});
  if(dt<.03)steps(run,.05,{boost:true},dt);
  assert.equal(f.gate,1,'at '+dt);
  // Past the eye's edge before the last gate does nothing either.
  lineUp(run,f.eye,6);steps(run,.1,{boost:true},dt);assert.equal(run.state.fight,f);
 }
});

test('a rock knocks 3 seconds off the clock and the ship bounces off it, at most once a moment',()=>{
 const run=newRun();goTo(run,at(run,'sunmere'));run.take('storm');const f=run.state.fight;f.bears.length=0;
 const s=run.state.flight.ship,rock={x:s.x,y:s.y+40,z:s.z-200,r:4,spin:0};f.rocks=[rock];const deadline=f.deadline;
 lineUp(run,rock,10);const events=steps(run,.3,{boost:true},.05);
 assert.deepEqual(events.filter(e=>e.kind==='rock'),[{kind:'rock',seconds:3}]);assert.equal(f.deadline,deadline-3);
 assert.ok(Math.hypot(s.x-rock.x,s.y-rock.y,s.z-rock.z)>=rock.r+Fight.SHIP.r,'the ship is never inside the rock');
});

test('a rock stays solid while its penalty cools down: boosting into it after a slow bump never carries the ship inside',()=>{
 for(const dt of [.05,.016]){
  const run=newRun();goTo(run,at(run,'sunmere'));run.take('storm');const f=run.state.fight;f.bears.length=0;
  const s=run.state.flight.ship,rock={x:s.x,y:s.y+40,z:s.z-200,r:4,spin:0};f.rocks=[rock];const deadline=f.deadline;
  // Seven units from the rock's middle, a unit short of touching it, at 20 units a second.
  lineUp(run,rock,7);const n=Rules.forward(s.yaw,s.pitch);s.vx=n.x*20;s.vy=n.y*20;s.vz=n.z*20;
  let rocks=0,inside=0;
  for(let t=0;t<1-1e-9;t+=dt){
   face(s,rock);run.step(dt,{boost:true});rocks+=run.state.events.filter(e=>e.kind==='rock').length;
   if(Math.hypot(s.x-rock.x,s.y-rock.y,s.z-rock.z)<rock.r+Fight.SHIP.r-1e-6)inside++;
  }
  assert.equal(inside,0,'the ship went inside the rock at '+dt);
  // The penalty still comes at most once in each 0.8 seconds.
  assert.ok(rocks>=1&&rocks<=2,'at '+dt+': '+rocks);assert.equal(f.deadline,deadline-3*rocks);
 }
});

test('the clock running out fails a storm run, and it is offered again with a new course',()=>{
 const run=newRun(),r=run.state;goTo(run,at(run,'sunmere'));run.take('storm');const first=r.fight;first.bears.length=0;
 const events=steps(run,41);
 const failed=events.findIndex(e=>e.kind==='failed');assert.ok(failed>=0);assert.equal(events[failed].mission,'storm');
 assert.equal(r.fight,null);assert.deepEqual(r.offers,['defend','storm','raid']);assert.equal(r.score,0);
 assert.equal(run.take('storm'),true);assert.notDeepEqual(r.fight.gates,first.gates);
});

test('passing another system never cuts a mission short: the ship stays in the mission\'s system till it ends, then arrives where it is',()=>{
 // Made-up galaxy 97 (made_up_galaxy.cjs) on run 97: the first storm run at practice-7 has its fourth gate 9.46 units from practice-31's star,
 // closer than the distance at which flying by hand arrives at a star.
 const run=Fight.createRun({galaxy:madeUp(97),seed:97}),r=run.state,home=at(run,'practice-7'),near=at(run,'practice-31');
 goTo(run,home);assert.equal(run.take('storm'),true);
 const star=r.flight.galaxy.systems[near],gate=r.fight.gates[3];
 assert.ok(Math.hypot(gate.x-star.x,gate.y-star.y,gate.z-star.z)<Rules.ARRIVE,'the course runs by another star');
 const fly=runner(run),events=[];
 for(let t=0;t<45&&r.fight;t+=.016){run.step(.016,fly());events.push(...r.events);}
 assert.deepEqual(events.filter(e=>e.kind==='arrive'||e.kind==='left'),[]);
 assert.equal(events.find(e=>e.kind==='done').mission,'storm');assert.equal(r.flight.system,home);
 // With the run over, flying close to another star arrives there again.
 Object.assign(r.flight.ship,{x:star.x,y:star.y+10,z:star.z+10,vx:0,vy:0,vz:0,speed:0});
 run.step(.016,{});assert.equal(r.flight.system,near);
 // Made-up galaxy 1 on run 1, packed as galaxies were before they were spread out (world.js, spread), so a saved or
 // future layout can still bring a star this close: salvaging at practice-30 takes the ship 3.2 units from
 // practice-32's star.
 const galaxy=madeUp(1,{packed:true}),home2=galaxy.systems.find(o=>o.id==='practice-30').index,other=galaxy.systems.find(o=>o.id==='practice-32');
 const second=Fight.createRun({galaxy,seed:1,at:home2}),s=second.state;assert.equal(second.take('salvage'),true);
 const salvage=salvager(second),more=[];let closest=Infinity;
 for(let t=0;t<90&&s.fight;t+=.016){second.step(.016,salvage());more.push(...s.events);closest=Math.min(closest,dist(s.flight.ship,other));}
 assert.ok(closest<Rules.ARRIVE,'the salvage takes the ship by another star: '+closest);
 assert.deepEqual(more.filter(e=>e.kind==='arrive'||e.kind==='left'),[]);
 assert.equal(more.find(e=>e.kind==='done').mission,'salvage');assert.equal(s.flight.system,home2);
});

test('a salvage is a wreck: its seams are on its flanks, taking turns side to side, it hangs clear of every star and the world, and one pod in it is rare',()=>{
 for(const [id,seams,hits,pods] of [['dellin',3,4,6],['elthera',4,5,8]]){
  const run=newRun(),r=run.state;goTo(run,at(run,id));assert.equal(run.take('salvage'),true);
  const f=r.fight,w=f.wreck,W=Missions.WRECK;
  assert.deepEqual({seams:f.seams.length,hits:f.seams.map(x=>x.hits),pods:f.total,loose:f.pods.length,cracked:f.cracked},
   {seams,hits:Array(seams).fill(hits),pods,loose:0,cracked:0});
  const sealed=f.seams.flatMap(x=>x.pods);assert.equal(sealed.length,pods);assert.equal(sealed.filter(p=>p.rare).length,1);
  // One seam to a section and never on the stern, each on the hull, on a flank, and on the other side from the last.
  assert.equal(new Set(f.seams.map(x=>x.at)).size,seams);assert.ok(f.seams.every(x=>x.at>-(W.hull-1)/2*W.spacing));
  const sides=f.seams.map(x=>{
   assert.ok(Math.abs(Math.min(...w.hull.map(h=>dist(x,h)))-W.radius)<1e-9,'on the hull');
   assert.ok(Math.abs(x.nx*w.up.x+x.ny*w.up.y+x.nz*w.up.z)<=Math.sin(W.flank)+1e-9,'on a flank');
   return Math.sign(x.nx*w.side.x+x.ny*w.side.y+x.nz*w.side.z);
  });
  for(let i=1;i<sides.length;i++)assert.equal(sides[i],-sides[i-1]);
  for(const h of w.hull){
   for(const o of r.flight.galaxy.systems)assert.ok(dist(h,o)>World.starRadius(o)+h.r+5,'clear of '+o.id);
   assert.ok(dist(h,f.world)>f.world.r+h.r+20,'clear of the world');
  }
 }
 // Made-up galaxy 2 on run 2: laid out round its world alone, the first wreck at practice-16 would hang 11 units from
 // practice-18's star. It's tried further round until it's clear of it.
 const galaxy=madeUp(2),run=Fight.createRun({galaxy,seed:2,at:galaxy.systems.find(o=>o.id==='practice-16').index});
 assert.equal(run.take('salvage'),true);const other=galaxy.systems.find(o=>o.id==='practice-18');
 for(const h of run.state.fight.wreck.hull)assert.ok(dist(h,other)>World.starRadius(other)+h.r+5,'clear of practice-18');
});

test('a seam takes its hits from off its face and cracks, its pods tumbling out and drifting to a stop; the hull stops a shot, and the ship bounces off it',()=>{
 const run=newRun(),r=run.state;goTo(run,at(run,'dellin'));run.take('salvage');const f=r.fight,w=f.wreck,s=r.flight.ship;f.bears.length=0;
 const seam=f.seams.find(x=>!x.pods.some(p=>p.rare));
 // Off its face a shot locks on to it; from the far side of the wreck it never does.
 standOff(run,seam,30);const lock=lockFrom(run);assert.deepEqual({bear:lock.bear,seam:lock.seam},{bear:null,seam:seam.id});
 Object.assign(s,off(seam,-30));face(s,seam);assert.notEqual((lockFrom(run)||{}).seam,seam.id);
 const events=[];for(let t=0;t<5&&!seam.cracked;t+=.016){standOff(run,seam,30);run.step(.016,{fire:true});events.push(...r.events);}
 assert.deepEqual(events.filter(e=>e.kind==='seam').map(e=>e.left),[3,2,1]);
 assert.deepEqual(events.find(e=>e.kind==='cracked'),{kind:'cracked',seam:seam.id,cracked:1,seams:3,spilled:2,rare:false});
 assert.deepEqual({cracked:f.cracked,loose:f.pods.length},{cracked:1,loose:2});
 for(const p of f.pods)assert.ok(p.vx*seam.nx+p.vy*seam.ny+p.vz*seam.nz>Fight.POD.spill*.5,'out from the hull');
 park(run);steps(run,10,{});
 for(const p of f.pods){
  assert.ok(Math.hypot(p.vx,p.vy,p.vz)<.1,'at rest');const d=dist(p,seam);assert.ok(d>p.r+seam.r&&d<30,'near its seam: '+d);
  for(const h of w.hull)assert.ok(dist(p,h)>h.r,'outside the hull');
 }
 // A shot along the wreck at its stern stops on the hull, well short of its range, and no seam takes a hit.
 const stern=w.hull[0];Object.assign(s,along(stern,w.ax,-30),{vx:0,vy:0,vz:0,speed:0});face(s,stern);
 assert.equal(lockFrom(run),null,'nothing to lock on to along the wreck');
 const left=f.seams.map(x=>x.left);run.step(.016,{fire:true});assert.equal(r.lasers.length,1);
 steps(run,.2,{});assert.equal(r.lasers.length,0,'stopped on the hull');assert.deepEqual(f.seams.map(x=>x.left),left);
 // Flown at its side, the ship bounces off and is never inside it.
 const mid=w.hull[2];Object.assign(s,along(mid,w.side,12));face(s,mid);Object.assign(s,{vx:-w.side.x*40,vy:-w.side.y*40,vz:-w.side.z*40,speed:40});
 let bumps=0;
 for(let t=0;t<.5;t+=.016){run.step(.016,{});bumps+=r.events.filter(e=>e.kind==='bump').length;
  for(const h of w.hull)assert.ok(dist(s,h)>=h.r+Fight.SHIP.r-1e-6,'inside the hull');}
 assert.equal(bumps,1);assert.ok(s.vx*w.side.x+s.vy*w.side.y+s.vz*w.side.z>0,'bounced back');
});

test('salvage pods caught within 2 seconds of each other chain, up to three times the points; the rare one is worth three; the reward is shared by the pods caught',()=>{
 for(const [id,pods,full] of [['dellin',6,200],['elthera',8,300]]){
  const run=newRun(),r=run.state;goTo(run,at(run,id));run.take('salvage');const pilot=salvager(run),caught=[];let bulls=0,done=null;
  for(let t=0;t<90&&r.fight;t+=.016){run.step(.016,pilot());for(const e of r.events){if(e.kind==='pod')caught.push({...e,at:r.time});
   if(e.kind==='bull')bulls+=e.points;if(e.kind==='done')done=e;}}
  assert.ok(done,'done at '+id);
  caught.forEach((e,i)=>{
   assert.equal(e.points,40*(e.rare?3:1)*e.chain);assert.equal(e.got,i+1);
   const gap=i?e.at-caught[i-1].at:Infinity;
   if(e.chain>1){assert.ok(gap<=2+.017);assert.equal(e.chain,Math.min(3,caught[i-1].chain+1));}else assert.ok(gap>2-.017);
  });
  assert.ok(caught.some(e=>e.chain>1),'pods chain in play');
  assert.deepEqual({got:done.got,total:done.total,points:done.points},{got:caught.length,total:pods,points:Math.round(full*caught.length/pods/10)*10});
  assert.equal(r.score,caught.reduce((n,e)=>n+e.points,0)+bulls+done.points);
  assert.deepEqual(r.salvage,{parts:caught.filter(e=>e.item==='part').length,paint:caught.filter(e=>e.item==='paint').length});
  assert.ok(!r.offers.includes('salvage'),'a salvage done is not offered again');
 }
});

test('bears scavenge a salvage: one goes for a loose pod and makes off with it; turned, it lets it go; one that gets clear away loses it, and the rest share the reward',()=>{
 const run=newRun(),r=run.state;goTo(run,at(run,'dellin'));run.take('salvage');const f=r.fight,s=r.flight.ship,[bear]=f.bears;f.bears.length=0;
 for(const x of f.seams){crack(run,x);park(run);}
 steps(run,8,{});assert.equal(f.pods.length,6);
 // It goes for the loose pod nearest it.
 const near=f.pods.find(p=>!p.rare);Object.assign(bear,along(near,toward(f.world,near),8),{vx:0,vy:0,vz:0,cargo:null});f.bears.push(bear);
 const pod=f.pods.reduce((a,b)=>dist(b,bear)<dist(a,bear)?b:a);
 let ev=steps(run,3,{});assert.deepEqual(ev.filter(e=>e.kind==='taken'),[{kind:'taken',pod:pod.id}]);
 assert.deepEqual({carried:pod.carried,cargo:bear.cargo},{carried:bear.id,cargo:pod.id});
 const from=dist(bear,f.world);steps(run,1,{});
 assert.ok(dist(bear,f.world)>from+5,'off out from the world');assert.ok(dist(pod,bear)<bear.r+pod.r,'the pod goes with it');
 // Turned into a bull, it lets the pod go.
 ev=[];for(let t=0;t<3&&f.bears.includes(bear);t+=.016){Object.assign(s,along(bear,toward(f.wreck,bear),20),{vx:0,vy:0,vz:0,speed:0});face(s,bear);run.step(.016,{fire:true});ev.push(...r.events);}
 assert.equal(ev.filter(e=>e.kind==='bull').length,1);assert.deepEqual(ev.filter(e=>e.kind==='dropped'),[{kind:'dropped',pod:pod.id}]);assert.equal(pod.carried,null);
 // Another gets clear away with it, 150 units from the world: it's lost, and the bear with it.
 park(run);const out=toward(f.world,pod),thief={...bear,id:999,cargo:pod.id,...along(f.world,out,149),vx:out.x*10,vy:out.y*10,vz:out.z*10};
 Object.assign(thief,{fx:thief.x,fy:thief.y,fz:thief.z});pod.carried=thief.id;f.bears.push(thief);
 ev=steps(run,.5,{});assert.deepEqual(ev.filter(e=>e.kind==='lost'),[{kind:'lost',lost:1,total:6}]);
 assert.deepEqual({lost:pod.lost,bears:f.bears.length,line:f.lost},{lost:true,bears:0,line:1});
 // The other five caught: five sixths of the reward, to the nearest ten.
 ev=steps(run,60,salvager(run));
 assert.deepEqual(ev.find(e=>e.kind==='done'),{kind:'done',mission:'salvage',points:170,got:5,total:6});
});

test('a salvage the bears take every pod from has failed, and it is offered again, laid out afresh',()=>{
 const run=newRun(),r=run.state;goTo(run,at(run,'dellin'));run.take('salvage');const f=r.fight,[bear]=f.bears,first=JSON.stringify(f.wreck);f.bears.length=0;
 for(const x of f.seams){crack(run,x);park(run);}
 f.pods.forEach((p,i)=>{const out=toward(f.world,p),b={...bear,id:900+i,cargo:p.id,...along(f.world,out,149.5),vx:out.x*10,vy:out.y*10,vz:out.z*10};
  Object.assign(b,{fx:b.x,fy:b.y,fz:b.z});p.carried=b.id;f.bears.push(b);});
 const ev=steps(run,.5,{});
 assert.equal(ev.filter(e=>e.kind==='lost').length,6);assert.deepEqual(ev.find(e=>e.kind==='failed'),{kind:'failed',mission:'salvage'});
 assert.equal(r.fight,null);assert.equal(r.done['salvage:dellin'],false);assert.ok(r.offers.includes('salvage'));
 assert.equal(run.take('salvage'),true);assert.notEqual(JSON.stringify(r.fight.wreck),first);
});

test('the rare pod runs from the ship when it comes near, weaving, for 6 seconds in all, never into the world; tired, it is caught for three times a pod',()=>{
 const run=newRun(),r=run.state;goTo(run,at(run,'dellin'));run.take('salvage');const f=r.fight,s=r.flight.ship;f.bears.length=0;
 // Cracked from well off, so its pods spill too far from the ship for the rare one to run.
 crack(run,f.seams.find(x=>x.pods.some(p=>p.rare)),70);park(run);steps(run,10,{});
 const rare=f.pods.find(p=>p.rare),keep=()=>{Object.assign(s,along(rare,toward(f.wreck,rare),-20),{vx:0,vy:0,vz:0,speed:0});};
 assert.ok(Math.hypot(rare.vx,rare.vy,rare.vz)<.2,'at rest while the ship is far');
 keep();let ev=steps(run,1,{});assert.deepEqual(ev.filter(e=>e.kind==='runs'),[{kind:'runs',pod:rare.id}]);assert.ok(dist(rare,s)>45,'it ran');
 // Chased towards the world, it stays out of it.
 const ran=rare.ran;Object.assign(rare,along(f.world,toward(f.world,rare),f.world.r+rare.r+4),{vx:0,vy:0,vz:0});
 for(let t=0;t<1;t+=.016){Object.assign(s,along(rare,toward(f.world,rare),15),{vx:0,vy:0,vz:0,speed:0});run.step(.016,{});
  assert.ok(dist(rare,f.world)>=f.world.r+rare.r-1e-9,'inside the world');}
 assert.ok(rare.ran>ran);
 // Kept running, it tires once it has run 6 seconds in all, and doesn't run again.
 ev=[];for(let t=0;t<7&&!rare.tired;t+=.016){keep();run.step(.016,{});ev.push(...r.events);}
 assert.equal(rare.tired,true);assert.ok(Math.abs(rare.ran-Fight.RARE.runs)<.02);assert.equal(ev.filter(e=>e.kind==='runs').length,0);
 const speed=()=>Math.hypot(rare.vx,rare.vy,rare.vz),tiredAt=speed();steps(run,1,{});keep();const before=speed();steps(run,.5,{});
 assert.ok(before<tiredAt&&speed()<before,'tired, it slows to a drift with the ship right behind it');
 lineUp(run,rare,6,toward(s,rare));ev=steps(run,.2,{boost:true});
 const got=ev.find(e=>e.kind==='pod');assert.equal(got.rare,true);assert.equal(got.points,120*got.chain);
});

test('a loose pod in the ship\'s path is caught even when one long frame carries the ship right through it',()=>{
 for(const dt of [.05,.033,.016]){
  const run=newRun();goTo(run,at(run,'dellin'));run.take('salvage');const f=run.state.fight;f.bears.length=0;
  crack(run,f.seams.find(x=>!x.pods.some(p=>p.rare)));park(run);steps(run,6,{});
  const pod=f.pods[0];lineUp(run,{x:pod.x,y:pod.y,z:pod.z},5,toward(along(pod,toward(f.wreck,pod),30),pod));run.step(dt,{boost:true});
  if(dt<.03)steps(run,.06,{boost:true},dt);
  assert.equal(pod.got,true,'at '+dt);
 }
});

test('a pod spilled partway through a step can\'t be caught at a moment before it was out',()=>{
 const run=newRun(),r=run.state;goTo(run,at(run,'dellin'));run.take('salvage');const f=r.fight,w=f.wreck,s=r.flight.ship;f.bears.length=0;
 // A shot a hit from cracking the seam reaches it 92% of the way through a long step. The ship, boosting along the
 // wreck, passes the place its pods spill out a fifth of the way through, and is well clear of it when they do.
 const seam=f.seams.find(x=>!x.pods.some(p=>p.rare)),n={x:seam.nx,y:seam.ny,z:seam.nz},spill=off(seam,seam.r+3);seam.left=1;
 const from=off(seam,seam.r+Fight.LASER.assist+12);
 r.lasers.push({...from,px:from.x,py:from.y,pz:from.z,vx:-n.x*Fight.LASER.speed,vy:-n.y*Fight.LASER.speed,vz:-n.z*Fight.LASER.speed,life:Fight.LASER.life,run:0});
 Object.assign(s,along(spill,w.ax,-2),{vx:w.ax.x*Rules.FLY.boostTop,vy:w.ax.y*Rules.FLY.boostTop,vz:w.ax.z*Rules.FLY.boostTop});face(s,along(spill,w.ax,10));
 run.step(.05,{boost:true});
 assert.ok(r.events.some(e=>e.kind==='cracked'),'the seam cracked in the step');
 assert.deepEqual(r.events.filter(e=>e.kind==='pod'),[]);assert.ok(f.pods.every(p=>!p.got));
 assert.ok(dist(s,spill)>f.pods[0].r+Fight.SHIP.r,'the ship is well clear of where they spilled');
});

test('a change in the weather that grows a storm offers a bonus defence: one wave as big as a defence\'s last, for 500 a storm level',()=>{
 const run=newRun(),r=run.state,g=r.flight.galaxy;
 // Corvane's storm grows to severe; Sunmere's falls; Brindle's move is read for the first time. Only Corvane grew.
 const {galaxy}=World.shift(g,snapshot(1,{corvane:15,sunmere:4,brindle:30}));run.setGalaxy(galaxy);
 assert.deepEqual(r.events.find(e=>e.kind==='bonuses'),{kind:'bonuses',systems:[0]});
 assert.deepEqual(r.offers,['bonus','defend','storm','raid','escort'],'severe now, so a storm run too');
 assert.deepEqual(Missions.offers(galaxy.systems[at(run,'brindle')],{bonus:r.bonus}),['defend','storm','raid']);assert.equal(r.bonus.brindle,undefined);
 assert.equal(run.take('bonus'),true);const f=r.fight;
 assert.deepEqual({waves:f.waves,size:f.size,level:f.level},{waves:1,size:Fight.bearsIn(3,4),level:3});
 const events=steps(run,60,gunner(run)).filter(e=>e.kind!=='fire');
 assert.deepEqual(events.filter(e=>e.kind==='wave').map(e=>e.wave+' of '+e.waves),['1 of 1']);
 // Nine bears; a Panda among them (static/keys/fight.js, "TYPES") splits into two cubs, one bull more for each split.
 assert.equal(events.filter(e=>e.kind==='bull').length,9+events.filter(e=>e.kind==='split').length);
 const won=events.find(e=>e.kind==='defended');assert.deepEqual({bonus:won.bonus,mission:won.mission},{bonus:1500,mission:'bonus'});
 assert.deepEqual(r.offers,['defend','storm','raid','escort'],'the bonus is flown; the defence is still there');assert.deepEqual(r.decided,{});
 // It comes back only if the storm grows again.
 run.setGalaxy(World.shift(r.flight.galaxy,snapshot(1,{corvane:15})).galaxy);assert.deepEqual(r.offers,['defend','storm','raid','escort']);
 run.setGalaxy(World.shift(r.flight.galaxy,snapshot(1,{corvane:30})).galaxy);assert.deepEqual(r.offers,['bonus','defend','storm','raid']);
});

test('size, not direction: every coin\'s move flipped lays out the same courses and pods, and plays the same',()=>{
 const fly=sign=>{
  const run=newRun(sign),r=run.state,log=[];
  const play=(seconds,pilot)=>{for(let i=0;i<seconds/.016;i++){run.step(.016,pilot());
   for(const e of r.events)log.push([r.time.toFixed(3),e]);
   if(i%31===0)log.push(['where',[r.flight.ship,...(r.fight?r.fight.bears:[]),...(r.fight&&r.fight.pods||[])].map(o=>[o.x,o.y,o.z].map(v=>v.toFixed(3)).join(' '))]);}};
  goTo(run,at(run,'sunmere'));run.take('storm');const course=JSON.stringify({gates:r.fight.gates,eye:r.fight.eye,rocks:r.fight.rocks});play(40,runner(run));
  goTo(run,at(run,'elthera'));run.take('salvage');const wreck=JSON.stringify(r.fight.wreck);play(60,salvager(run));
  return {course,wreck,log,score:r.score,shields:r.shields,salvage:r.salvage,done:r.done};
 };
 const up=fly(1),down=fly(-1);
 assert.equal(JSON.stringify(up),JSON.stringify(down));
 assert.deepEqual(up.done,{'storm:sunmere':true,'salvage:elthera':true});
});

test('the same run, system and try lay out the same course, and the same inputs play the same',()=>{
 const play=()=>{const run=newRun(1,123);goTo(run,at(run,'orrin'));run.take('storm');const course=JSON.stringify(run.state.fight.gates);
  steps(run,50,runner(run));return course+JSON.stringify(run.state);};
 assert.equal(play(),play());
 const other=Fight.createRun({galaxy:World.build(snapshot(),5),seed:124});goTo(other,at(other,'orrin'));other.take('storm');
 const run=newRun(1,123);goTo(run,at(run,'orrin'));run.take('storm');
 assert.notDeepEqual(other.state.fight.gates,run.state.fight.gates,'another run, another course');
});

test('a raid\'s mothership: its core in its spine, its generators on its flanks taking turns side to side, its turrets on its back and belly, its bay under its bow; it hangs clear of every star and the world',()=>{
 for(const [id,level,generators,turrets,core] of [['corvane',2,3,2,8],['orrin',3,4,3,10],['sunmere',4,5,4,12]]){
  const run=newRun(),r=run.state;goTo(run,at(run,id));assert.equal(run.take('raid'),true);
  const f=r.fight,m=f.mothership,W=Missions.MOTHER,row=m.hull.slice(0,W.hull),end=(W.hull-1)/2*W.spacing;
  const up=t=>t.nx*m.up.x+t.ny*m.up.y+t.nz*m.up.z,side=t=>t.nx*m.side.x+t.ny*m.side.y+t.nz*m.side.z;
  assert.deepEqual({level:f.level,generators:kinds(f,'generator').length,turrets:kinds(f,'turret').length,bays:kinds(f,'bay').length,cores:kinds(f,'core').length,
   hits:kinds(f,'core')[0].hits,brief:r.events.find(e=>e.kind==='mission').generators},{level,generators,turrets,bays:1,cores:1,hits:core,brief:generators});
  // Each on the hull, the core a little sunk into it, and each where it belongs.
  for(const t of f.targets)assert.ok(Math.abs(Math.min(...row.map(h=>dist(t,h)))-(t.kind==='core'?W.radius-W.sunk:W.radius))<1e-9,t.kind+' on the hull');
  const [c]=kinds(f,'core');assert.equal(c.at,0);assert.ok(up(c)>1-1e-9,'the core on its spine');
  const g=kinds(f,'generator');assert.equal(new Set(g.map(t=>t.at)).size,generators,'one generator to a section');
  for(const t of g){assert.ok(Math.abs(up(t))<=Math.sin(W.flank*.5)+1e-9,'on a flank');assert.ok(t.at!==0&&Math.abs(t.at)<end,'not mid-ship or at an end');}
  for(let i=1;i<g.length;i++)assert.equal(Math.sign(side(g[i])),-Math.sign(side(g[i-1])),'taking turns side to side');
  for(const t of kinds(f,'turret'))assert.ok(Math.abs(up(t))>=Math.cos(.35)-1e-9,'a turret on its back or its belly');
  const [b]=kinds(f,'bay');assert.ok(up(b)<-1+1e-9,'the bay under it');assert.equal(b.at,end,'under its bow');
  for(const h of m.hull){
   for(const o of r.flight.galaxy.systems)assert.ok(dist(h,o)>World.starRadius(o)+h.r+20,'clear of '+o.id);
   assert.ok(dist(h,f.world)>f.world.r+h.r+40,'clear of the world');
  }
 }
 // Made-up galaxy 43 on run 43, packed as galaxies were before they were spread out: tried only round its world at
 // its usual distance, the mothership at practice-26 would hang 56 units from practice-24's star, closer than it may.
 // It's tried further out until it's clear of every star.
 const galaxy=madeUp(43,{packed:true}),home=galaxy.systems.find(o=>o.id==='practice-26').index,other=galaxy.systems.find(o=>o.id==='practice-24');
 const lay=()=>{const run=Fight.createRun({galaxy,seed:43,at:home});assert.equal(run.take('raid'),true);return run.state.fight.mothership;};
 const clear=(m,o)=>dist(m,o)-World.starRadius(o);
 const rings=Missions.MOTHER.rings;let close;try{Missions.MOTHER.rings=1;close=lay();}finally{Missions.MOTHER.rings=rings;}const far=lay();
 assert.ok(Math.abs(clear(close,other)-55.8)<.1,'at its usual distance: '+clear(close,other).toFixed(1));
 assert.ok(galaxy.systems.every(o=>clear(far,o)>Missions.MOTHER.clear),'further out, clear of every star');
});

test('a raid\'s core shrugs off shots while any generator stands; each generator takes 6 hits, for 100 points; with every one down, the core can be locked on to and hit',()=>{
 const run=newRun(),r=run.state;assert.equal(run.take('raid'),true);const f=r.fight;quiet(f);
 const [core]=kinds(f,'core');
 // From over the spine a shot goes at the core and its shield takes it; the crosshair never locks on to it.
 let ev=[];const over=slant(run,core,26);for(let t=0;t<1;t+=.016){hover(run,over,core);assert.notEqual((lockFrom(run)||{}).target,core.id);run.step(.016,{fire:true});ev.push(...r.events);}
 assert.ok(ev.filter(e=>e.kind==='shielded').length>=4);assert.deepEqual(ev.find(e=>e.kind==='shielded'),{kind:'shielded',standing:3});
 assert.equal(core.left,core.hits);assert.equal(r.score,0);
 kinds(f,'generator').forEach((g,i)=>{
  ev=[];const at=slant(run,g,30);hover(run,at,g);assert.deepEqual({bear:lockFrom(run).bear,target:lockFrom(run).target},{bear:null,target:g.id});
  for(let t=0;t<3&&!g.down;t+=.016){hover(run,at,g);run.step(.016,{fire:true});ev.push(...r.events);}
  assert.deepEqual(ev.filter(e=>e.kind==='struck').map(e=>e.left),[5,4,3,2,1]);
  assert.deepEqual(ev.find(e=>e.kind==='generator'),{kind:'generator',down:i+1,generators:3,points:100});
 });
 assert.equal(r.score,300);assert.equal(f.down,3);
 hover(run,over,core);assert.equal(lockFrom(run).target,core.id,'locked on to the open core');
 ev=[];for(let t=0;t<.5;t+=.016){hover(run,over,core);run.step(.016,{fire:true});ev.push(...r.events);}
 assert.ok(ev.some(e=>e.kind==='struck'&&e.part==='core'));assert.ok(core.left<core.hits);assert.equal(ev.filter(e=>e.kind==='shielded').length,0);
});

test('a raid\'s turret fires at a still ship in range and over its horizon, and a bolt that reaches it costs a shield; a ship flying across is missed; shot out, a turret is worth 60 and fires no more',()=>{
 const run=newRun(),r=run.state;assert.equal(run.take('raid'),true);const f=r.fight,s=r.flight.ship;quiet(f);
 const [gun]=kinds(f,'turret'),away=p=>along(p,toward(f.mothership,p),40);
 const watch=(seconds,place)=>{const ev=[];for(let t=0;t<seconds;t+=.016){if(place)place();run.step(.016,{});ev.push(...r.events);}return ev;};
 // Still, 60 units out from it: the bolt comes, and it costs a shield.
 hover(run,off(gun,60),away(off(gun,60)));gun.next=.01;
 let ev=watch(2.5,()=>hover(run,off(gun,60),away(off(gun,60))));
 assert.deepEqual(ev.filter(e=>e.kind==='bolt'),[{kind:'bolt',turret:gun.id}]);assert.deepEqual(ev.filter(e=>e.kind==='hit'),[{kind:'hit',shields:2,by:'bolt'}]);
 assert.equal(f.bolts.length,0,'the bolt is spent');
 // It aims where the ship is when it fires, led six tenths of the way it would go while the bolt flies there.
 r.safe=2;const B=Missions.MISSIONS.raid.bolt,muzzle=along(gun,{x:gun.nx,y:gun.ny,z:gun.nz},gun.r+B.r);
 hover(run,off(gun,60),f.mothership);Object.assign(s,{vx:9,vy:-4,vz:6});gun.next=.001;run.step(.001,{});
 const [b]=f.bolts,lead=dist(s,muzzle)/B.speed*.6,aim=toward(muzzle,{x:s.x+s.vx*lead,y:s.y+s.vy*lead,z:s.z+s.vz*lead});
 assert.ok(Math.hypot(b.vx/B.speed-aim.x,b.vy/B.speed-aim.y,b.vz/B.speed-aim.z)<1e-3,'led six tenths of the way');
 f.bolts.length=0;r.safe=0;
 // Flying across its line at 60 units a second, it's missed.
 r.safe=0;gun.next=.01;const across=unit({x:f.mothership.ax.x,y:f.mothership.ax.y,z:f.mothership.ax.z});Object.assign(s,off(gun,70));
 ev=watch(3,()=>{Object.assign(s,{vx:across.x*60,vy:across.y*60,vz:across.z*60});});
 assert.equal(ev.filter(e=>e.kind==='bolt').length,1);assert.equal(ev.filter(e=>e.kind==='hit').length,0,'missed');
 // Out of range, or below its horizon, it doesn't fire.
 gun.next=.01;ev=watch(1,()=>hover(run,off(gun,Missions.MISSIONS.raid.bolt.range+15),f.mothership));assert.equal(ev.filter(e=>e.kind==='bolt').length,0,'out of range');
 const under=along(gun,{x:-gun.nx,y:-gun.ny,z:-gun.nz},40);gun.next=.01;ev=watch(1,()=>hover(run,under,f.mothership));
 assert.equal(ev.filter(e=>e.kind==='bolt').length,0,'below its horizon');
 // Shot out, for 60, it fires no more.
 r.safe=0;const before=r.score;knock(run,gun,30);assert.equal(r.score,before+60);
 gun.next=.01;ev=watch(2,()=>hover(run,off(gun,60),f.mothership));assert.equal(ev.filter(e=>e.kind==='bolt').length,0,'silenced');
 assert.equal(f.silenced,1);
});

test('a raid\'s bolt stops on the hull, can\'t reach a ship that was hit a moment ago, and can\'t pass through the ship in one long frame',()=>{
 const run=newRun(),r=run.state;assert.equal(run.take('raid'),true);const f=r.fight,s=r.flight.ship,m=f.mothership;quiet(f);
 const bolt=(from,to,extra={})=>{const v=toward(from,to),B=Missions.MISSIONS.raid.bolt;
  f.bolts.push({id:900+f.bolts.length,r:B.r,...from,fx:from.x,fy:from.y,fz:from.z,vx:v.x*B.speed,vy:v.y*B.speed,vz:v.z*B.speed,at:r.time,until:r.time+B.life,...extra});};
 // At the hull: it stops there, and the ship beyond it isn't touched.
 const mid=m.hull[8],far=along(mid,m.side,-60);hover(run,far,mid);bolt(along(mid,m.side,30),mid);
 let ev=steps(run,2,{});assert.equal(f.bolts.length,0);assert.equal(ev.filter(e=>e.kind==='hit').length,0);
 // So does the bridge tower, two spheres above the stern.
 const T=Missions.MOTHER.tower,tower=m.hull.slice(Missions.MOTHER.hull);assert.equal(tower.length,2);
 for(const h of tower){assert.equal(h.r,T.r);assert.ok(Math.abs(dist(h,along(along(m,m.ax,T.at),m.up,T.up))-T.half)<1e-9,'above the stern');}
 const top=along(along(m,m.ax,T.at),m.up,T.up),behind=along(top,m.side,-40);hover(run,behind,top);bolt(along(top,m.side,25),top);
 ev=steps(run,2,{});assert.equal(f.bolts.length,0);assert.equal(ev.filter(e=>e.kind==='hit').length,0,'the tower stopped it');
 // Safe a moment after a hit, a second bolt passes.
 r.safe=1.5;const spot=along(m,m.up,60);hover(run,spot,m);bolt(along(spot,m.side,20),spot);ev=steps(run,.8,{});
 assert.equal(ev.filter(e=>e.kind==='hit').length,0,'safe');
 // Boosting at a bolt 8 units ahead, both closing at over 240 units a second, it's met in a twentieth of a second
 // however it's cut up: one long frame can't carry the ship through it.
 for(const dt of [.05,.025,.0125]){
  f.bolts.length=0;r.safe=0;r.shields=3;const at=along(m,m.up,70),ahead=along(at,m.side,8);hover(run,at,ahead);
  const n=toward(at,ahead);Object.assign(s,{vx:n.x*Rules.FLY.boostTop,vy:n.y*Rules.FLY.boostTop,vz:n.z*Rules.FLY.boostTop});bolt(ahead,at);
  assert.deepEqual(steps(run,.05,{boost:true},dt).filter(e=>e.kind==='hit'),[{kind:'hit',shields:2,by:'bolt'}],'at '+dt);
 }
});

test('a raid\'s bay launches two bears every few seconds while it\'s open, up to six at once; shot shut, for 30, it launches none for 20 seconds, then opens again',()=>{
 const run=newRun(),r=run.state;assert.equal(run.take('raid'),true);const f=r.fight,[bay]=kinds(f,'bay'),A=Missions.MISSIONS.raid;quiet(f);
 Object.assign(r.flight.ship,along(f.mothership,f.mothership.up,100));bay.next=.01;
 let ev=steps(run,A.bay.every[2]+.1,{});
 assert.deepEqual(ev.filter(e=>e.kind==='launched'),[{kind:'launched',bears:2},{kind:'launched',bears:2}]);assert.equal(f.bears.length,4);
 assert.ok(f.bears.every(b=>b.hunter),'they hunt the ship');
 ev=steps(run,A.bay.every[2],{});assert.deepEqual(ev.filter(e=>e.kind==='launched'),[{kind:'launched',bears:2}]);assert.equal(f.bears.length,6);
 ev=steps(run,A.bay.every[2],{});assert.equal(ev.filter(e=>e.kind==='launched').length,0,'six at once at most');
 f.bears.length=5;ev=steps(run,A.bay.every[2],{});assert.deepEqual(ev.filter(e=>e.kind==='launched'),[{kind:'launched',bears:1}]);
 f.bears.length=0;const before=r.score;ev=[];const at=slant(run,bay,30);
 for(let t=0;t<3&&!bay.down;t+=.016){hover(run,at,bay);run.step(.016,{fire:true});ev.push(...r.events);}
 assert.deepEqual(ev.find(e=>e.kind==='bay'),{kind:'bay',seconds:20,points:30});assert.equal(r.score,before+30);
 Object.assign(r.flight.ship,along(f.mothership,f.mothership.up,100));
 ev=steps(run,A.bay.shut-.1,{});assert.equal(ev.filter(e=>e.kind==='launched'||e.kind==='reopened').length,0,'shut');
 ev=steps(run,.2+A.bay.lead+.1,{});assert.deepEqual(ev.filter(e=>e.kind==='reopened'||e.kind==='launched').map(e=>e.kind),['reopened','launched']);
 assert.equal(bay.left,bay.hits);
});

// A laser that reaches a target this many seconds into the next step, coming in from straight out from it, or from
// along a way given.
function shotAt(run,o,seconds,way={x:o.nx,y:o.ny,z:o.nz}){
 const L=Fight.LASER,p=along(o,way,o.r+L.assist+L.speed*seconds);
 run.state.lasers.push({...p,px:p.x,py:p.y,pz:p.z,vx:-way.x*L.speed,vy:-way.y*L.speed,vz:-way.z*L.speed,life:L.life,run:0});
}

test('a raid\'s turret shot out partway through a step, before its moment to fire, doesn\'t fire; a bay shot shut first launches nothing; and nothing fires once the core is down; however the step is cut up',()=>{
 // The same 50 ms from the same start, as one step or five.
 const fly=(dt,setup,input)=>{const run=newRun(),r=run.state;assert.equal(run.take('raid'),true);const f=r.fight;quiet(f);
  const [gun]=kinds(f,'turret'),[bay]=kinds(f,'bay');hover(run,off(gun,60),f.mothership);setup(run,f,gun,bay);
  return {events:steps(run,.05,input,dt).map(e=>e.kind),bolts:f.bolts.length,bears:f.bears.length};};
 const both=(setup,input={})=>{const one=fly(.05,setup,input);assert.deepEqual(fly(.01,setup,input),one);return one;};
 // Due to fire at 40 ms, its last hit reaching it at 10 ms: it's out, and it never fires.
 assert.deepEqual(both((run,f,gun)=>{gun.left=1;gun.next=.04;shotAt(run,gun,.01);}),{events:['turret'],bolts:0,bears:0});
 // Due at 10 ms, its last hit at 40 ms: it fires, then it's out.
 assert.deepEqual(both((run,f,gun)=>{gun.left=1;gun.next=.01;shotAt(run,gun,.04);}),{events:['bolt','turret'],bolts:1,bears:0});
 // The bay due to launch at 40 ms and shot shut at 10 ms launches nothing; due at 10 ms and shut at 40, it launches
 // first. The shot comes in at a slant, clear of where its bears come out.
 assert.deepEqual(both((run,f,gun,bay)=>{bay.left=1;bay.next=.04;shotAt(run,bay,.01);}),{events:['bay'],bolts:0,bears:0});
 const slanted=(f,bay)=>unit({x:bay.nx+f.mothership.side.x,y:bay.ny+f.mothership.side.y,z:bay.nz+f.mothership.side.z});
 assert.deepEqual(both((run,f,gun,bay)=>{bay.left=1;bay.next=.01;shotAt(run,bay,.04,slanted(f,bay));}),{events:['launched','bay'],bolts:0,bears:2});
 // The core down at 10 ms, the turret due at 40 ms doesn't fire: the mothership is breaking up.
 assert.deepEqual(both((run,f,gun)=>{for(const g of kinds(f,'generator'))g.down=true;f.down=f.generators;const [core]=kinds(f,'core');core.left=1;
  gun.next=.04;shotAt(run,core,.01);}),{events:['breaking'],bolts:0,bears:0});
 // The bay's bears count from the moment they're out: a shot through where one comes out, at 5 ms, before it does,
 // flies on; one through there at 30 ms, after it came out at 10 ms, turns it into a bull.
 const across=(run,f,bay,seconds)=>{const m=f.mothership,n={x:bay.nx,y:bay.ny,z:bay.nz},L=Fight.LASER;
  const p=along(along(along(bay,n,bay.r+Fight.BEAR.max+1),m.ax,-3),m.side,-L.speed*seconds);
  run.state.lasers.push({...p,px:p.x,py:p.y,pz:p.z,vx:m.side.x*L.speed,vy:m.side.y*L.speed,vz:m.side.z*L.speed,life:L.life,run:0});};
 assert.deepEqual(both((run,f,gun,bay)=>{bay.next=.04;across(run,f,bay,.005);}),{events:['launched'],bolts:0,bears:2});
 assert.deepEqual(both((run,f,gun,bay)=>{bay.next=.01;across(run,f,bay,.03);}),{events:['launched','bull'],bolts:0,bears:1});
 // Nor does the ship: boosting through where one comes out, 35 ms before it does, it isn't hit; still beside it as it
 // comes out, it is.
 const through=(v,input)=>both((run,f,gun,bay)=>{const m=f.mothership,n={x:bay.nx,y:bay.ny,z:bay.nz},s=run.state.flight.ship;bay.next=.04;
  const spot=along(along(bay,n,bay.r+Fight.BEAR.max+1),m.ax,-3);Object.assign(s,along(spot,m.side,-v*.005),{vx:m.side.x*v,vy:m.side.y*v,vz:m.side.z*v});
  face(s,along(spot,m.side,50));},input);
 assert.deepEqual(through(Rules.FLY.boostTop,{boost:true}),{events:['launched'],bolts:0,bears:2});
 assert.deepEqual(through(20,{}),{events:['launched','hit'],bolts:0,bears:2});
});

test('a raid\'s ship is clear of the mothership only from the moment its core went down: still inside the 95 units then, it isn\'t; already outside them, it is at once; however the step is cut up',()=>{
 const fly=(dt,distance,inward)=>{const run=newRun(),r=run.state;assert.equal(run.take('raid'),true);const f=r.fight,m=f.mothership,s=r.flight.ship;quiet(f);
  for(const g of kinds(f,'generator'))g.down=true;f.down=f.generators;const [core]=kinds(f,'core');core.left=1;shotAt(run,core,.04);
  const way=inward?{x:-m.side.x,y:-m.side.y,z:-m.side.z}:m.side;
  Object.assign(s,along(m,m.side,distance),{vx:way.x*Rules.FLY.boostTop,vy:way.y*Rules.FLY.boostTop,vz:way.z*Rules.FLY.boostTop});face(s,along(s,way,10));
  return {events:steps(run,.05,{boost:true},dt).map(e=>e.kind),on:!!r.fight};};
 for(const dt of [.05,.01]){
  // 97 units out and flying in at top boost, it's inside 95 when the core goes down at 40 ms: the countdown starts.
  assert.deepEqual(fly(dt,97,true),{events:['breaking'],on:true},'inside, at '+dt);
  // 120 units out and flying away, it's clear the moment the core goes down.
  assert.deepEqual(fly(dt,120,false),{events:['breaking','done'],on:false},'outside, at '+dt);
 }
});

test('a raid\'s bay stays shut 20 seconds from the moment the shot reached it, and a shot that passed it before it opened again, in the same step, isn\'t a hit on it; however the steps fall',()=>{
 const start=()=>{const run=newRun(),r=run.state;assert.equal(run.take('raid'),true);const f=r.fight,[bay]=kinds(f,'bay');quiet(f);
  Object.assign(r.flight.ship,along(f.mothership,f.mothership.up,100),{vx:0,vy:0,vz:0,speed:0});return {run,r,f,bay};};
 for(const dt of [.05,.016,.01]){
  const {run,r,bay}=start(),shot=r.time+.013;bay.left=1;shotAt(run,bay,.013);
  const ev=[];for(let i=0;i<22/dt&&!ev.includes('reopened');i++){run.step(dt,{});ev.push(...r.events.map(e=>e.kind));}
  assert.deepEqual(ev,['bay','reopened'],'at '+dt);assert.ok(Math.abs(bay.since-shot-20)<1e-9,'opens 20 seconds after the shot, at '+dt);
  const A=Missions.MISSIONS.raid;assert.ok(Math.abs(r.time+bay.next-bay.since-A.bay.lead)<1e-9,'launches 3 seconds after it opens, at '+dt);
 }
 // A shot grazing the bay, clear of the hull, passes through its reach from 10 ms to about 38 ms. Shut till 40 ms, the
 // bay isn't hit; shut till 20 ms, the shot is still passing when it opens, and counts at that moment.
 const graze=(dt,opens)=>{const {run,f,bay}=start(),m=f.mothership,n={x:bay.nx,y:bay.ny,z:bay.nz},L=Fight.LASER;bay.down=true;bay.shut=opens;
  const outward=m.ax.x*(bay.x-m.x)+m.ax.y*(bay.y-m.y)+m.ax.z*(bay.z-m.z)>0?m.ax:{x:-m.ax.x,y:-m.ax.y,z:-m.ax.z};
  const by=bay.r*.8,inside=Math.sqrt((bay.r+L.assist)**2-by*by),p=along(along(bay,n,by),outward,-(inside+L.speed*.01));
  run.state.lasers.push({...p,px:p.x,py:p.y,pz:p.z,vx:outward.x*L.speed,vy:outward.y*L.speed,vz:outward.z*L.speed,life:L.life,run:0});
  return {events:steps(run,.05,{},dt).map(e=>e.kind),left:bay.left};};
 for(const dt of [.05,.01]){
  assert.deepEqual(graze(dt,.04),{events:['reopened'],left:5},'opens after it passed, at '+dt);
  assert.deepEqual(graze(dt,.02),{events:['reopened','struck'],left:4},'opens while it passes, at '+dt);
 }
});

test('a raid\'s core down, the mothership breaks up: clear of it in time, the raid pays 300 a storm level and 2 parts for the hangar; still too near when it blows, the blast costs a shield; a jump gets the ship clear',()=>{
 const open=()=>{const run=newRun(),r=run.state;assert.equal(run.take('raid'),true);const f=r.fight;quiet(f);
  for(const g of kinds(f,'generator'))knock(run,g);const [core]=kinds(f,'core'),ev=[];const at=slant(run,core,26);
  for(let t=0;t<3&&!core.down;t+=.016){hover(run,at,core);run.step(.016,{fire:true});ev.push(...r.events);}
  assert.deepEqual(ev.find(e=>e.kind==='breaking'),{kind:'breaking',seconds:6});return run;};
 // Away at once: clear, unhurt, the reward and the parts.
 let run=open(),r=run.state,f=r.fight,s=r.flight.ship;const score=r.score;
 const out=toward(f.mothership,s);face(s,along(s,out,50));let ev=steps(run,6,{boost:true});
 const done=ev.find(e=>e.kind==='done');assert.deepEqual(done,{kind:'done',mission:'raid',points:600,parts:2,clear:true});
 assert.deepEqual({shields:r.shields,score:r.score,parts:r.salvage.parts,fight:r.fight,missions:r.missions},{shields:3,score:score+600,parts:2,fight:null,missions:1});
 assert.ok(!r.offers.includes('raid'),'a raid done is not offered again');assert.equal(r.done['raid:corvane'],true);
 // While it breaks up, nothing on it fires, launches or can be locked on to.
 run=open();r=run.state;f=r.fight;for(const t of f.targets)if(t.kind==='turret'||t.kind==='bay')t.next=.01;
 const [gen]=kinds(f,'generator');hover(run,off(gen,40),gen);
 ev=steps(run,1,{fire:true});assert.equal(ev.filter(e=>['bolt','launched','struck'].includes(e.kind)).length,0);assert.equal(lockFrom(run),null);
 // Still beside it when it blows: done all the same, but the blast costs a shield.
 ev=steps(run,5.5,{});assert.deepEqual(ev.filter(e=>e.kind==='done'||e.kind==='hit'),[{kind:'done',mission:'raid',points:600,parts:2,clear:false},{kind:'hit',shields:2,by:'blast'}]);
 // A jump while it breaks up is clear of it.
 run=open();r=run.state;assert.equal(run.target(r.flight.galaxy.systems.findIndex(o=>o.id==='elthera')),true);assert.equal(run.jump(),true);
 assert.deepEqual(r.events.filter(e=>e.kind==='done'),[{kind:'done',mission:'raid',points:600,parts:2,clear:true}]);assert.equal(r.shields,3);
});

test('leaving a raid by a jump before its core is down lets it go; coming back offers it again, laid out afresh',()=>{
 const run=newRun(),r=run.state;assert.equal(run.take('raid'),true);const first=JSON.stringify(r.fight.targets.map(t=>[t.kind,t.at,t.angle]));
 goTo(run,at(run,'elthera'));assert.equal(r.fight,null);goTo(run,0);assert.ok(r.offers.includes('raid'));
 assert.equal(run.take('raid'),true);assert.notEqual(JSON.stringify(r.fight.targets.map(t=>[t.kind,t.at,t.angle])),first);
});

test('size, not direction: a raid flown the way a good player might, at every storm level, brings the mothership down, and every coin\'s move flipped plays the same',()=>{
 const fly=sign=>{
  const run=newRun(sign),r=run.state,log=[],won=[];
  for(const id of ['corvane','orrin','sunmere']){
   goTo(run,at(run,id));assert.equal(run.take('raid'),true);const pilot=raider(run);
   for(let i=0;i<120/.016&&r.fight;i++){run.step(.016,pilot());
    for(const e of r.events){log.push([r.time.toFixed(3),e]);if(e.kind==='done')won.push(e);}
    if(i%31===0&&r.fight)log.push(['where',[r.flight.ship,...r.fight.bears,...r.fight.bolts].map(o=>[o.x,o.y,o.z].map(v=>v.toFixed(3)).join(' '))]);}
   r.shields=3;
  }
  return {log,won,score:r.score,salvage:r.salvage,done:r.done};
 };
 const up=fly(1),down=fly(-1);
 assert.deepEqual(up.won.map(e=>e.points),[600,900,1200]);assert.ok(up.won.every(e=>e.clear&&e.parts===2));
 assert.deepEqual(up.done,{'raid:corvane':true,'raid:orrin':true,'raid:sunmere':true});assert.equal(up.salvage.parts,6);
 assert.equal(JSON.stringify(up),JSON.stringify(down));
});
