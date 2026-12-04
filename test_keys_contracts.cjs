// Wildwake's contracts beyond the salvage (static/keys/missions.js and the run in static/keys/fight.js), without a
// browser: escorting a convoy of the Starherd's freighters out to their jump ring through raids of bears, and scanning a
// quiet world's anomalies against the clock. Which worlds offer them, how big they are and what they pay come from the
// storm level alone; the same run flown the same way plays out the same; and every reward is in-game points.
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js'),Missions=require('./static/keys/missions.js');

const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
// A labelled, made-up snapshot (the same as test_keys_missions.cjs): the core is stormy (7%), Elthera breezy, Harbren a
// quiet port, Sunmere a tempest, Brindle uncharted, Dellin calm and Orrin severe.
function snapshot(sign=1){
 return {fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
  coins:[coin('corvane',1,sign*7,null),coin('elthera',2,sign*-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),
   coin('sunmere',4,sign*-25,'starherd-reach'),coin('brindle',5,null,'starherd-reach'),coin('dellin',6,sign*.5,'glass-verge'),coin('orrin',7,sign*15,'glass-verge')]};
}
const newRun=(sign=1,seed=77)=>Fight.createRun({galaxy:World.build(snapshot(sign),5),seed});
const at=(run,id)=>run.state.flight.galaxy.systems.findIndex(s=>s.id===id);
const sysOf=(run,id)=>run.state.flight.galaxy.systems[at(run,id)];
function goTo(run,index){
 const g=run.state.flight.galaxy,from=run.state.flight.system,prev=new Map([[from,null]]),todo=[from];
 while(todo.length){const i=todo.shift();for(const n of World.neighbours(g,i))if(!prev.has(n)){prev.set(n,i);todo.push(n);}}
 const path=[];for(let i=index;i!==from;i=prev.get(i))path.unshift(i);
 for(const hop of path){assert.equal(run.target(hop),true);assert.equal(run.jump(),true);for(let k=0;k<400&&run.state.flight.jump;k++)run.step(.016,{});}
 assert.equal(run.state.flight.system,index);
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const face=(s,p)=>{const dx=p.x-s.x,dy=p.y-s.y,dz=p.z-s.z,d=Math.hypot(dx,dy,dz)||1;
 s.yaw=Math.atan2(dx,-dz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(dy/d)));return d;};
// Steps the run for so many seconds, gathering its events.
const steps=(run,seconds,input={},dt=.016)=>{const events=[];for(let t=0;t<seconds-1e-9&&!run.state.over;t+=dt){run.step(dt,typeof input==='function'?input():input);events.push(...run.state.events);}return events;};
// Hold the ship still somewhere, out of the way of everything.
const hold=(run,p)=>Object.assign(run.state.flight.ship,{x:p.x,y:p.y,z:p.z,vx:0,vy:0,vz:0,speed:0,thrusting:false,boosting:false});
// Guard the convoy the way a good player might: face the nearest bear and fire, or keep just ahead of the lead freighter.
const guard=run=>()=>{
 const f=run.state.fight,s=run.state.flight.ship;if(!f||f.kind!=='escort')return {};
 if(f.bears.length){const b=f.bears.reduce((a,c)=>dist(c,s)<dist(a,s)?c:a),d=face(s,b);return {fire:d<150,thrust:d>40,brake:d<25};}
 const lead=f.ships.find(x=>!x.lost&&!x.through);if(!lead)return {};
 const d=face(s,{x:lead.x+f.convoy.dir.x*25,y:lead.y,z:lead.z+f.convoy.dir.z*25});return {thrust:d>10,boost:d>60,brake:d<15};
};

test('which worlds offer an escort or a recon comes from the storm level alone, and each goes once it is done',()=>{
 const run=newRun();
 assert.deepEqual(Missions.offers(sysOf(run,'dellin')),['salvage','recon','land']);
 assert.deepEqual(Missions.offers(sysOf(run,'elthera')),['defend','salvage','recon','land']);
 assert.deepEqual(Missions.offers(sysOf(run,'corvane')),['defend','raid','escort','land']);
 assert.deepEqual(Missions.offers(sysOf(run,'orrin')),['defend','storm','raid','escort']);
 assert.deepEqual(Missions.offers(sysOf(run,'sunmere')),['defend','storm','raid']);
 assert.deepEqual(Missions.offers(sysOf(run,'harbren')),[]);assert.deepEqual(Missions.offers(sysOf(run,'brindle')),[]);
 assert.deepEqual(Missions.offers(sysOf(run,'corvane'),{done:{'escort:corvane':true}}),['defend','raid','land']);
 assert.deepEqual(Missions.offers(sysOf(run,'dellin'),{done:{'recon:dellin':true}}),['salvage','land']);
 // The same moves the other way round: the same offers everywhere.
 const down=newRun(-1);
 for(const s of run.state.flight.galaxy.systems)assert.deepEqual(Missions.offers(sysOf(down,s.id)),Missions.offers(s),s.id);
});

test('an escort and a recon are sized by the storm level: more freighters, raids and bears, more anomalies and less time',()=>{
 assert.deepEqual(Missions.brief('escort',2),{ships:3,raids:3,bears:9});
 assert.deepEqual(Missions.brief('escort',3),{ships:4,raids:4,bears:16});
 assert.deepEqual(Missions.brief('recon',0),{anomalies:3,seconds:75});
 assert.deepEqual(Missions.brief('recon',1),{anomalies:4,seconds:70});
});

test('the convoy and the anomalies are laid out the same for the same run and try, clear of every star and the world',()=>{
 const run=newRun(),g=run.state.flight.galaxy;
 for(const s of g.systems.filter(x=>x.storm&&!x.port&&!x.uncharted)){
  const lvl=s.storm.level,w=World.worldAt(s),stars=g.systems;
  if(lvl>=2&&lvl<=3){
   const c=Missions.convoy(s,1234,stars);assert.deepEqual(Missions.convoy(s,1234,stars),c);
   assert.equal(c.ships.length,Missions.MISSIONS.escort.ships[lvl]);
   assert.ok(Math.abs(dist(c.ring,c.start)-Missions.MISSIONS.escort.length)<1e-6);
   for(let k=0;k<=8;k++){const p={x:c.start.x+c.dir.x*c.length*k/8,y:c.start.y+c.dir.y*c.length*k/8,z:c.start.z+c.dir.z*c.length*k/8};
    assert.ok(dist(p,w)>w.r,s.id+': the way out never goes through the world');
    for(const o of stars)assert.ok(dist(p,o)>World.starRadius(o),s.id+': the way out is clear of '+o.id);}
  }
  if(lvl<=1){
   const list=Missions.anomalies(s,99,stars);assert.deepEqual(Missions.anomalies(s,99,stars),list);
   assert.equal(list.length,Missions.MISSIONS.recon.anomalies[lvl]);
   for(const a of list){assert.ok(dist(a,w)>w.r+Missions.MISSIONS.recon.reach,s.id+': out of the world');
    for(const o of stars)assert.ok(dist(a,o)>World.starRadius(o)+a.reach,s.id+': out of '+o.id+"'s star");
    for(const b of list)if(b!==a)assert.ok(dist(a,b)>=Missions.MISSIONS.recon.apart);}
  }
 }
});

test('escort: raids come from ahead, each bear that reaches a freighter dents it, and with every freighter lost the escort fails and stays on offer',()=>{
 const run=newRun();assert.equal(run.state.flight.system,at(run,'corvane'));
 assert.ok(run.state.offers.includes('escort'));assert.equal(run.take('escort'),true);
 const f=run.state.fight;assert.equal(f.ships.length,3);assert.equal(f.raids,3);
 const taken=run.state.events.find(e=>e.kind==='mission');assert.deepEqual({mission:taken.mission,ships:taken.ships,raids:taken.raids,bears:taken.bears},{mission:'escort',ships:3,raids:3,bears:9});
 // Out of the way, far above the world, the ship does nothing.
 const w=World.worldAt(sysOf(run,'corvane')),away={x:w.x,y:w.y+400,z:w.z};
 const events=steps(run,60,()=>{hold(run,away);return {};});
 const raids=events.filter(e=>e.kind==='raiders');assert.deepEqual(raids.map(e=>e.raid),[1,2,3]);assert.ok(raids.every(e=>e.bears===3));
 assert.equal(events.filter(e=>e.kind==='rammed').length,6,'two dents each, and the third loses it');
 assert.deepEqual(events.filter(e=>e.kind==='freighter').map(e=>e.lost),[1,2,3]);
 assert.ok(events.some(e=>e.kind==='failed'&&e.mission==='escort'));
 assert.equal(run.state.fight,null);assert.equal(run.state.score,0);assert.ok(run.state.offers.includes('escort'));
});

test('escort: guarded, the convoy goes through its ring, and the reward is shared out by the freighters through',()=>{
 const run=newRun();run.take('escort');const f=run.state.fight;
 const events=steps(run,60,guard(run));
 assert.deepEqual(events.filter(e=>e.kind==='through').map(e=>e.through),[1,2,3]);
 const done=events.find(e=>e.kind==='done'&&e.mission==='escort');
 const E=Missions.MISSIONS.escort,full=E.reward+E.perLevel*2;
 assert.deepEqual(done,{kind:'done',mission:'escort',points:full,through:3,ships:3});
 assert.equal(run.state.done['escort:corvane'],true);assert.ok(!run.state.offers.includes('escort'));
 // Each freighter goes through as its place in the column reaches the ring, at the convoy's own pace.
 for(const s of f.ships)assert.ok(s.through&&!s.lost);
 // One lost: two thirds of the reward, to the nearest ten.
 const two=newRun();two.take('escort');const g=two.state.fight;g.ships[0].hull=1;
 const lone={...g.ships[0]};two.state.fight.bears.length=0;
 // A bear placed on the lead freighter reaches it at once.
 const b={id:999,x:lone.x,y:lone.y,z:lone.z,fx:lone.x,fy:lone.y,fz:lone.z,vx:0,vy:0,vz:0,r:2,speed:0,axis:{x:0,y:1,z:0},wobble:0,hunter:false,raider:true,cargo:null,type:'bear',t0:0};
 g.bears.push(b);g.raids=0;
 const more=steps(two,60,()=>{hold(two,{x:0,y:9999,z:0});return {};});
 assert.deepEqual(more.filter(e=>e.kind==='freighter').map(e=>e.lost),[1]);
 assert.equal(more.find(e=>e.kind==='done').points,Math.round(full*2/3/10)*10);
});

test('escort: the convoy keeps its pace at any frame rate, so each freighter is through at the same moment',()=>{
 const when=dt=>{const run=newRun();run.take('escort');run.state.fight.raids=0;const t0=run.state.time,out=[];
  for(let t=0;t<60&&run.state.fight;t+=dt){run.step(dt,{});for(const e of run.state.events)if(e.kind==='through')out.push(run.state.time-t0);}return out;};
 const fine=when(.01),coarse=when(.05),E=Missions.MISSIONS.escort;
 assert.equal(fine.length,3);assert.equal(coarse.length,3);
 // The step it happens in: never more than one step after the moment.
 fine.forEach((t,i)=>{const due=(E.length+i*E.spacing)/E.speed;assert.ok(t>=due-1e-9&&t<due+.01+1e-9,'fine '+i);assert.ok(coarse[i]>=due-1e-9&&coarse[i]<due+.05+1e-9,'coarse '+i);});
});

test('recon: holding within reach of an anomaly fills its scan, leaving keeps what was scanned, and each scan pays as it is done',()=>{
 const run=newRun();goTo(run,at(run,'dellin'));assert.ok(run.state.offers.includes('recon'));assert.equal(run.take('recon'),true);
 const f=run.state.fight,R=Missions.MISSIONS.recon;f.bears.length=0;
 const taken=run.state.events.find(e=>e.kind==='mission');assert.equal(taken.anomalies,3);assert.equal(taken.seconds,75);
 const a=f.anomalies[0],inside={x:a.x+a.reach*.5,y:a.y,z:a.z},outside={x:a.x+a.reach*3,y:a.y,z:a.z};
 // Half the scan, then away: it keeps its half.
 steps(run,R.scan/2,()=>{hold(run,inside);return {};});assert.ok(Math.abs(a.scan-R.scan/2)<.02);assert.equal(a.done,false);
 steps(run,1,()=>{hold(run,outside);return {};});assert.ok(Math.abs(a.scan-R.scan/2)<.02,'kept');
 const back=steps(run,R.scan/2+.05,()=>{hold(run,inside);return {};});
 assert.deepEqual(back.filter(e=>e.kind==='anomaly'),[{kind:'anomaly',scanned:1,total:3,points:R.perScan}]);
 assert.equal(a.done,true);assert.equal(run.state.score,R.perScan);
});

test('recon: every anomaly scanned in time pays the reward and a little for each second to spare; out of time, it fails and stays on offer',()=>{
 const run=newRun();goTo(run,at(run,'dellin'));run.take('recon');const f=run.state.fight,R=Missions.MISSIONS.recon;f.bears.length=0;
 const start=run.state.time;let events=[];
 for(const a of f.anomalies)events.push(...steps(run,R.scan+.05,()=>{hold(run,a);return {};}));
 const done=events.find(e=>e.kind==='done');
 const left=Math.floor(f.deadline-(start+(R.scan+.05)*2+R.scan)+1e-9);
 assert.equal(done.mission,'recon');assert.equal(done.total,3);assert.ok(Math.abs(done.seconds-left)<=1);
 assert.equal(done.points,R.reward+R.perLevel*0+R.perSecond*done.seconds);
 assert.equal(run.state.score,R.perScan*3+done.points);assert.equal(run.state.done['recon:dellin'],true);assert.ok(!run.state.offers.includes('recon'));
 // Another run, and nothing scanned before the clock runs out.
 const late=newRun();goTo(late,at(late,'dellin'));late.take('recon');late.state.fight.bears.length=0;
 const gone=steps(late,R.seconds[0]+1,()=>{hold(late,{x:0,y:9999,z:0});return {};});
 assert.ok(gone.some(e=>e.kind==='failed'&&e.mission==='recon'));assert.equal(late.state.fight,null);assert.ok(late.state.offers.includes('recon'));
});

test('recon: a scan fills at the same moment at any frame rate, and only while the ship is within reach',()=>{
 const moment=dt=>{const run=newRun();goTo(run,at(run,'dellin'));run.take('recon');const f=run.state.fight;f.bears.length=0;
  const a=f.anomalies[1],t0=run.state.time;let t=null;
  // Flying slowly straight through the anomaly's reach, from one side to the other.
  hold(run,{x:a.x-a.reach-1,y:a.y,z:a.z});
  for(let k=0;k<4/dt&&t===null;k++){const s=run.state.flight.ship;run.step(dt,{});Object.assign(s,{x:a.x-a.reach-1+(run.state.time-t0)*6,y:a.y,z:a.z,vx:0,vy:0,vz:0,speed:0});
   if(run.state.events.some(e=>e.kind==='anomaly'))t=run.state.time-t0;}
  return {t,scan:a.scan};};
 // Within reach from 1/6 of a second in, the scan fills R.scan seconds later.
 const R=Missions.MISSIONS.recon,due=1/6+R.scan;
 for(const dt of [.01,.05]){const {t}=moment(dt);assert.ok(t!==null&&t>=due-1e-6&&t<due+dt+1e-6,dt+': '+t);}
 assert.deepEqual(Fight.within({x:-10,y:0,z:0},{x:20,y:0,z:0},5),[.25,.75]);
 assert.equal(Fight.within({x:-10,y:20,z:0},{x:20,y:0,z:0},5),null);
 assert.deepEqual(Fight.within({x:1,y:0,z:0},{x:0,y:0,z:0},5),[0,1]);
});

test('the contracts pay in-game points only, and no reward or line names a coin or reads a price',()=>{
 for(const kind of ['escort','recon']){
  const m=Missions.MISSIONS[kind];for(const k of Object.keys(m))assert.ok(!/price|ticker|coin|usd|token/i.test(k),kind+'.'+k);
 }
});
