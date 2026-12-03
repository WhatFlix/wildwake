// The rover (static/keys/rover.js; docs/WILDWAKE.md, "The rover"), without a browser: called out near the ship, its
// ramp comes down and it rolls to the foot; then it drives, faster than a walk and up slopes a walk can't take; the
// ship, the rocks and the city's towers stop it; the pilot gets out beside it and back in near it. Made-up coins.
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Ground=require('./static/keys/ground.js'),Rover=require('./static/keys/rover.js');
const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
const snapshot=()=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),coin('sunmere',4,-25,'starherd-reach'),
  coin('brindle',5,null,'starherd-reach'),coin('dellin',6,.5,'glass-verge'),coin('orrin',7,15,'glass-verge')]});
const systems=World.build(snapshot(),5).systems,STEP=1/60;
// A rover out at the foot of its ramp on a world, with the pilot at its wheel.
function out(sys=systems[0]){
 const v=Ground.valleyOf(sys),pad=Ground.padOf(v),w=Ground.walker(pad),r=Rover.stowed(pad);
 assert.equal(Rover.deploy(v,pad,r,w,0),null);for(let t=0;t<=Rover.RAMP.time+.1;t+=.05)Rover.settle(v,pad,r,t);
 assert.equal(r.phase,'out');return {v,pad,w,r};
}
const go=(v,pad,r,input,seconds)=>{const ev=[];for(let t=0;t<seconds;t+=STEP)ev.push(...Rover.drive(v,pad,r,input,STEP));return ev;};

test('stowed in the hold, the rover can be called out only near the ship; the ramp brings it down to the ground behind the ship, the pilot at the wheel',()=>{
 const v=Ground.valleyOf(systems[0]),pad=Ground.padOf(v),r=Rover.stowed(pad),w=Ground.walker(pad);
 assert.equal(r.phase,'stowed');assert.equal(r.driving,false);
 // Far from the ship: no.
 const far={...w,x:pad.x+60,z:pad.z};assert.equal(Rover.deploy(v,pad,r,far,0),'far');assert.equal(r.phase,'stowed');
 assert.equal(Rover.deploy(v,pad,r,w,10),null);assert.equal(r.phase,'ramp');assert.equal(r.driving,true);
 // Driving does nothing on the ramp.
 const at={x:r.x,z:r.z};Rover.drive(v,pad,r,{thrust:true},STEP);assert.deepEqual({x:r.x,z:r.z},at);
 let was=-1;for(let t=10;t<10+Rover.RAMP.time;t+=.1){Rover.settle(v,pad,r,t);const d=Math.hypot(r.x-pad.x,r.z-pad.z);assert.ok(d>=was-1e-9,'rolls out');was=d;}
 Rover.settle(v,pad,r,10+Rover.RAMP.time);assert.equal(r.phase,'out');
 // At the foot: behind the ship, clear of its hull, on the ground, facing away from the ship.
 assert.ok(Ground.gapAt(pad,r.x,r.z)>Rover.DRIVE.r,'clear of the hull');assert.ok(Math.abs(r.y-Ground.groundAt(v,r.x,r.z))<1e-9);
 const ahead={x:Math.sin(r.yaw),z:-Math.cos(r.yaw)},fromShip={x:r.x-pad.x,z:r.z-pad.z};assert.ok(ahead.x*fromShip.x+ahead.z*fromShip.z>0,'facing away');
 // Called again: it's out already.
 assert.equal(Rover.deploy(v,pad,r,w,20),'out');
});

test('driving: Thrust goes faster than a walk, up to its top speed; Brake stops it, then backs it up; steering turns it more the faster it goes',()=>{
 const {v,pad,r}=out();
 go(v,pad,r,{thrust:true},4);assert.ok(r.speed>Ground.WALK.speed*2,'faster than a walk: '+r.speed);assert.ok(r.speed<=Rover.DRIVE.speed+1e-9);
 go(v,pad,r,{brake:true},1.5);assert.ok(r.speed<=0);go(v,pad,r,{brake:true},3);assert.ok(r.speed<0&&r.speed>=-Rover.DRIVE.back-1e-9);
 // Standing still, steering doesn't turn it; moving, it does, and more at speed.
 go(v,pad,r,{},5);r.speed=0;const yaw=r.yaw;go(v,pad,r,{right:true},.5);assert.equal(r.yaw,yaw);
 r.speed=2;let y0=r.yaw;Rover.drive(v,pad,r,{right:true,thrust:true},STEP);const slow=r.yaw-y0;
 r.speed=12;y0=r.yaw;Rover.drive(v,pad,r,{right:true,thrust:true},STEP);const fast=r.yaw-y0;assert.ok(fast>slow&&slow>0);
 // Backing up, the turn is the other way round.
 r.speed=-5;y0=r.yaw;Rover.drive(v,pad,r,{right:true},STEP);assert.ok(r.yaw<y0);
 // The stick drives too.
 r.speed=0;go(v,pad,r,{stick:{x:0,y:1}},2);assert.ok(r.speed>8);
});

test('the rover goes up the passes and out past the city, faster than a walk would, and never into a tower, a rock or the ship',()=>{
 for(const s of systems.slice(0,4)){
  const v=Ground.valleyOf(s),pad=Ground.padOf(v);
  for(const p of v.passes.slice(0,2)){
   const r={...Rover.stowed(pad),phase:'out',driving:true,x:Math.cos(p.a)*150,z:Math.sin(p.a)*150,yaw:p.a+Math.PI/2};r.y=Ground.groundAt(v,r.x,r.z);
   for(let t=0;t<20;t+=STEP){Rover.drive(v,pad,r,{thrust:true},STEP);
    assert.equal(Ground.pushOut(v.blocks,r.x,r.z,Rover.DRIVE.r*.99),null,s.id+' inside a block');
    for(const k of v.rocks)if(k.solid)assert.ok(Math.hypot(r.x-k.x,r.z-k.z)>=k.r+Rover.DRIVE.r-1e-6,'inside a rock');}
   assert.ok(Math.hypot(r.x,r.z)>310,s.id+' pass at '+p.a.toFixed(2)+' got to '+Math.hypot(r.x,r.z).toFixed(0));
  }
 }
 // Straight at the ship: it stops at the hull, and says so.
 // From 30 metres behind it, facing it, so it's going fast when it gets there.
 const {v,pad,r}=out(),back={x:-Math.sin(pad.yaw),z:Math.cos(pad.yaw)};Object.assign(r,{x:pad.x+back.x*30,z:pad.z+back.z*30,yaw:pad.yaw,speed:0});
 const ev=go(v,pad,r,{thrust:true},6);
 assert.ok(Ground.gapAt(pad,r.x,r.z)>=Rover.DRIVE.r-1e-6);assert.ok(ev.some(e=>e.kind==='bump'&&e.what==='ship'));
});

test('a wall too steep stops the rover; it climbs slopes steeper than a pilot can walk up',()=>{
 assert.ok(Rover.DRIVE.climb>Ground.WALK.climb);
 // Straight at the ridges away from any pass, it stops below their crest.
 const s=systems[0],v=Ground.valleyOf(s),pad=Ground.padOf(v);
 // The way round furthest from every pass.
 const round=(x,y)=>{const d=Math.abs(((x-y)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI);return d;};
 let a=0,most=-1;for(let i=0;i<72;i++){const t=i/72*2*Math.PI,d=Math.min(...v.passes.map(p=>round(t,p.a)));if(d>most){most=d;a=t;}}
 const r={...Rover.stowed(pad),phase:'out',driving:true,x:Math.cos(a)*150,z:Math.sin(a)*150,yaw:a+Math.PI/2};
 go(v,pad,r,{thrust:true},30);assert.ok(Math.hypot(r.x,r.z)<300,'stopped at the ridges: '+Math.hypot(r.x,r.z).toFixed(0));
});

test('round the world\'s edge the rover comes back on the other side, the step saying how far',()=>{
 const {v,pad,r}=out(),half=Ground.OPEN.size/2;
 Object.assign(r,{x:half-2,z:0,yaw:Math.PI/2,speed:15});r.y=Ground.groundAt(v,r.x,r.z);
 const ev=go(v,pad,r,{thrust:true},.5);const wrap=ev.find(e=>e.kind==='wrapped');
 assert.ok(wrap);assert.ok(r.x<0&&r.x>-half);
});

test('getting out puts the pilot beside the rover; back in only standing near it; a parked rover doesn\'t move',()=>{
 const {v,pad,w,r}=out();go(v,pad,r,{thrust:true},2);go(v,pad,r,{brake:true},2);
 assert.equal(Rover.leave(v,r,w),true);assert.equal(r.driving,false);
 const gap=Math.hypot(w.x-r.x,w.z-r.z);assert.ok(gap>Rover.DRIVE.width/2&&gap<Rover.DRIVE.width/2+Rover.RAMP.reach);
 assert.ok(Math.abs(w.y-Ground.groundAt(v,w.x,w.z))<1e-9);
 const at={x:r.x,z:r.z};go(v,pad,r,{thrust:true},1);assert.deepEqual({x:r.x,z:r.z},at,'parked');
 assert.equal(Rover.leave(v,r,w),false,'already out');
 const away={...w,x:r.x+30,z:r.z};assert.equal(Rover.near(r,away),false);assert.equal(Rover.enter(r,away),false);
 assert.equal(Rover.near(r,w),true);assert.equal(Rover.enter(r,w),true);assert.equal(r.driving,true);
});

test('the pilot in the seat goes where the rover goes, looking where the look turns, and the look comes back ahead on the move',()=>{
 const {v,pad,w,r}=out();Rover.seat(r,w);assert.equal(w.x,r.x);assert.equal(w.z,r.z);
 Rover.drive(v,pad,r,{turnBy:.8},STEP);assert.ok(Math.abs(r.look-.8)<1e-9);Rover.seat(r,w);assert.ok(Math.abs(w.yaw-(r.yaw+.8))<1e-9);
 go(v,pad,r,{thrust:true},4);assert.ok(Math.abs(r.look)<.1,'back ahead');
 // Never looks further round than its most.
 Rover.drive(v,pad,r,{turnBy:10},STEP);assert.ok(r.look<=Rover.DRIVE.lookMost+1e-9);
});

// In a run (static/keys/fight.js): the rover on a landing, from the hold to the ground and back.
const Fight=require('./static/keys/fight.js'),Rules=require('./static/keys/rules.js');
function landedRun(id='corvane'){
 const run=Fight.createRun({galaxy:World.build(snapshot(),5),seed:77}),r=run.state,g=r.flight.galaxy,to=g.systems.findIndex(s=>s.id===id);
 const from=r.flight.system,prev=new Map([[from,null]]),todo=[from];
 while(todo.length){const i=todo.shift();for(const n of World.neighbours(g,i))if(!prev.has(n)){prev.set(n,i);todo.push(n);}}
 const path=[];for(let i=to;i!==from;i=prev.get(i))path.unshift(i);
 for(const hop of path){assert.equal(run.target(hop),true);assert.equal(run.jump(),true);for(let k=0;k<400&&r.flight.jump;k++)run.step(.016,{});}
 assert.equal(run.take('land'),true);
 const f=r.fight,b=f.beacon,s=r.flight.ship;
 Object.assign(s,{x:b.x+b.nx*12,y:b.y+b.ny*12,z:b.z+b.nz*12,vx:-b.nx*60,vy:-b.ny*60,vz:-b.nz*60});
 s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(-b.ny)));
 for(let i=0;i<200&&f.phase==='beacon';i++)run.step(.016,{thrust:true});
 for(let i=0;i<1000&&f.phase!=='ground';i++)run.step(1/60,{});
 assert.equal(f.phase,'ground');f.nextStrike=null;f.weather.push=0;f.pack.next=Infinity;return run;
}

test('landed, the rover comes down its ramp with the pilot at the wheel; driving, Fire neither cuts nor shoots, and the ship can\'t be boarded',()=>{
 const run=landedRun(),r=run.state,f=r.fight,w=f.walker;
 assert.equal(f.rover.phase,'stowed');
 // Not before landing's done, nor far from the ship.
 const home={x:w.x,z:w.z};Object.assign(w,{x:f.pad.x+80,z:f.pad.z});assert.equal(run.rover(),'far');Object.assign(w,home);
 assert.equal(run.rover(),'out');assert.deepEqual(r.events.slice(-1),[{kind:'rover',did:'out'}]);
 assert.equal(run.rover(),'ramp','waits for the ramp');
 for(let t=0;t<Rover.RAMP.time+.2;t+=STEP)run.step(STEP,{});
 assert.equal(f.rover.phase,'out');assert.equal(w.x,f.rover.x);
 // Driving off: the pilot goes with it, faster than a walk; Fire held does nothing.
 const from={x:w.x,z:w.z};for(let t=0;t<3;t+=STEP)run.step(STEP,{thrust:true,fire:true});
 assert.ok(Math.hypot(w.x-from.x,w.z-from.z)>Ground.WALK.speed*3,'faster than a walk');assert.equal(f.rover.x,w.x);
 assert.equal(w.cut,null);assert.equal(f.gun.bolts.length,0);
 // Driven right past the hatch, along the ship's side, the pilot stays out.
 const p=f.pad,fw={x:Math.sin(p.yaw),z:-Math.cos(p.yaw)},left={x:-Math.cos(p.yaw),z:-Math.sin(p.yaw)},side=Ground.PAD.hatch.side+.8;
 w.away=true;Object.assign(f.rover,{x:p.x+fw.x*16+left.x*side,z:p.z+fw.z*16+left.z*side,yaw:p.yaw+Math.PI,speed:10});
 let closest=Infinity;for(let t=0;t<3;t+=STEP){run.step(STEP,{thrust:true});closest=Math.min(closest,Math.hypot(w.x-p.hatch.x,w.z-p.hatch.z));}
 assert.ok(closest<Ground.PAD.board,'passed within reach of the hatch: '+closest.toFixed(2));assert.equal(f.phase,'ground');
});

test('out of the rover the pilot walks again, gets back in only near it, and climbing aboard the ship stows it for take-off',()=>{
 const run=landedRun(),r=run.state,f=r.fight,w=f.walker;
 run.rover();for(let t=0;t<Rover.RAMP.time+.2;t+=STEP)run.step(STEP,{});
 for(let t=0;t<2;t+=STEP)run.step(STEP,{thrust:true});for(let t=0;t<2;t+=STEP)run.step(STEP,{brake:true});
 assert.equal(run.rover(),'left');assert.equal(f.rover.driving,false);assert.deepEqual(r.events.slice(-1),[{kind:'rover',did:'left'}]);
 // Walking leaves the rover where it is.
 const parked={x:f.rover.x,z:f.rover.z};for(let t=0;t<4;t+=STEP)run.step(STEP,{thrust:true});
 assert.deepEqual({x:f.rover.x,z:f.rover.z},parked);assert.equal(run.rover(),'away');
 Object.assign(w,{x:parked.x+2,z:parked.z});assert.equal(run.rover(),'in');assert.equal(f.rover.driving,true);
 assert.equal(run.rover(),'left');
 // To the hatch on foot: aboard, and the rover is back in the hold.
 const h=f.pad.hatch;Object.assign(w,{x:h.x+4,z:h.z,away:true});w.yaw=Math.atan2(-4,0);
 for(let i=0;i<200&&f.phase==='ground';i++)run.step(STEP,{thrust:true});
 assert.equal(f.phase,'up');assert.equal(f.rover.phase,'stowed');assert.equal(run.rover(),'afoot');
});

test('into the seat is no walk: a cell lying between the pilot and the rover isn\'t picked up getting in, nor calling it out',()=>{
 const run=landedRun(),r=run.state,f=r.fight,w=f.walker;
 // Calling it out from 10 metres beside the ship, a cell on the way to the hold.
 const hold={x:f.rover.x,z:f.rover.z},from={x:w.x,z:w.z},mid={x:(hold.x+from.x)/2,z:(hold.z+from.z)/2};
 const cell={...f.cells[0],x:mid.x,z:mid.z,y:Ground.groundAt(f.valley,mid.x,mid.z)+1.2,taken:false};f.cells=[cell];
 assert.equal(run.rover(),'out');run.step(STEP,{});assert.equal(cell.taken,false,'calling it out');
 for(let t=0;t<Rover.RAMP.time+.2;t+=STEP)run.step(STEP,{});
 run.rover();const v=f.rover;Object.assign(w,{x:v.x+3.5,z:v.z});
 const cell2={...cell,x:v.x+1.75,z:v.z,y:Ground.groundAt(f.valley,v.x+1.75,v.z)+1.2,taken:false};f.cells=[cell2];
 assert.equal(run.rover(),'in');run.step(STEP,{});assert.equal(cell2.taken,false,'getting in');
});

test('with reduced motion the rover is at the ramp\'s foot and drives at once',()=>{
 const run=landedRun(),f=run.state.fight;assert.equal(run.rover(true),'out');assert.equal(f.rover.phase,'out');
 const at={x:f.rover.x,z:f.rover.z};for(let t=0;t<1;t+=STEP)run.step(STEP,{thrust:true});
 assert.ok(Math.hypot(f.rover.x-at.x,f.rover.z-at.z)>2,'driving');
});

test('down a ramp across the world\'s edge the step says the pilot wrapped round, as a walk does',()=>{
 const run=landedRun(),r=run.state,f=r.fight,w=f.walker,half=Ground.OPEN.size/2;
 // The ship by the edge, its tail towards it, so the ramp's foot is round the other side.
 f.pad=Ground.padAt(f.valley,half-6,0,-Math.PI/2);f.rover=Rover.stowed(f.pad);Object.assign(w,{x:f.pad.hatch.x,z:f.pad.hatch.z});
 assert.equal(run.rover(),'out');const seen=[];
 for(let t=0;t<Rover.RAMP.time+.2;t+=STEP){run.step(STEP,{});seen.push(...r.events);}
 const wrap=seen.filter(e=>e.kind==='wrapped');assert.equal(wrap.length,1);assert.equal(Math.abs(wrap[0].dx),Ground.OPEN.size);
 assert.ok(w.x<0&&w.x>-half,'round the other side');assert.equal(w.x,f.rover.x);
});

test('getting into a rover parked just across the world\'s edge says the pilot wrapped round, and a bear by the pilot comes too',()=>{
 const run=landedRun(),r=run.state,f=r.fight,w=f.walker,half=Ground.OPEN.size/2;
 run.rover(true);const v=f.rover;assert.equal(run.rover(),'left');
 // The rover just across the edge; the pilot a step this side of it, a bear beside the pilot.
 Object.assign(v,{x:-half+1,z:0});v.y=Ground.groundAt(f.valley,v.x,v.z);Object.assign(w,{x:half-1.5,z:0});
 const bear={id:'b1',x:half-4,z:0,y:0,vx:0,vz:0,turned:false};f.pack.bears=[bear];
 const gap=Math.hypot(bear.x-w.x,bear.z-w.z);
 assert.equal(run.rover(),'in');
 assert.deepEqual(r.events.slice(-2)[0],{kind:'wrapped',dx:-Ground.OPEN.size,dz:0});
 assert.ok(Math.abs(Math.hypot(bear.x-w.x,bear.z-w.z)-gap)<3,'the bear stays as near the pilot as it was');
 // Getting out again on this side moves nothing round.
 const n=r.events.length;assert.equal(run.rover(),'left');assert.ok(!r.events.slice(n).some(e=>e.kind==='wrapped'));
});

test('from the rover\'s seat the scanner finds the buried cache from further off than a pilot on foot does',()=>{
 assert.ok(Rover.SCAN.reach>Ground.BURIED.scan);
 const at=35;assert.ok(at>Ground.BURIED.scan&&at<Rover.SCAN.reach);
 // On foot, 35 metres off: nothing.
 {const run=landedRun(),r=run.state,f=r.fight,w=f.walker,b=f.buried;Object.assign(w,{x:b.x+at,z:b.z});w.y=Ground.groundAt(f.valley,w.x,w.z);
  const seen=[];for(let t=0;t<.3;t+=STEP){run.step(STEP,{});seen.push(...r.events);}
  assert.equal(b.seen,false);assert.ok(!seen.some(e=>e.kind==='scanned'));}
 // At the wheel, the same 35 metres off: found, and said to be the rover's.
 {const run=landedRun(),r=run.state,f=r.fight,b=f.buried;run.rover(true);const v=f.rover;
  Object.assign(v,{x:b.x+at,z:b.z,speed:0});v.y=Ground.groundAt(f.valley,v.x,v.z);
  const seen=[];for(let t=0;t<.3;t+=STEP){run.step(STEP,{});seen.push(...r.events);}
  assert.equal(b.seen,true);assert.deepEqual(seen.filter(e=>e.kind==='scanned'),[{kind:'scanned',by:'rover'}]);}
});

test('with the wide tyres the rover drives a quarter faster, and climbs ground too steep for its own',()=>{
 const top=kit=>{const {v,pad,r}=out();r.kit=Rover.kitOf(kit);let most=0;for(let t=0;t<6;t+=STEP){Rover.drive(v,pad,r,{thrust:true},STEP);most=Math.max(most,r.speed);}return most;};
 const plain=top([]),tyres=top(['rover_tyres']);
 assert.ok(plain<=Rover.DRIVE.speed+1e-9&&plain>Rover.DRIVE.speed-1,'its own top speed: '+plain);
 assert.ok(tyres>Rover.DRIVE.speed+3&&tyres<=Rover.KIT.rover_tyres.speed+1e-9,'faster with the tyres: '+tyres);
 // Ground between the two: somewhere on this world, a step too steep for its own tyres but not for the wide ones. Found
 // by the drive's own rule (a rise more than climb times the run, and 2 cm), at 15 metres a second.
 const {v,pad}=out(),run=(15+Rover.DRIVE.accel*STEP)*STEP,need=k=>k*run+.02;let spot=null;
 for(let x=-600;x<=600&&!spot;x+=7)for(let z=-600;z<=600&&!spot;z+=7){if(Math.hypot(x-pad.x,z-pad.z)<60)continue;
  for(let h=0;h<16&&!spot;h++){const yaw=h/16*2*Math.PI,up=Ground.groundAt(v,x+Math.sin(yaw)*run,z-Math.cos(yaw)*run)-Ground.groundAt(v,x,z);
   if(up>need(Rover.DRIVE.climb)+.01&&up<need(Rover.KIT.rover_tyres.climb)-.01)spot={x,z,yaw};}}
 assert.ok(spot,'a slope between the two on this world');
 const step=kit=>{const r={...Rover.stowed(pad,Rover.kitOf(kit)),phase:'out',driving:true,...spot,speed:15};r.y=Ground.groundAt(v,r.x,r.z);
  Rover.drive(v,pad,r,{thrust:true},STEP);return {moved:Math.hypot(r.x-spot.x,r.z-spot.z),speed:r.speed};};
 const own=step([]),wide=step(['rover_tyres']);
 assert.equal(own.moved,0);assert.equal(own.speed,0);assert.ok(wide.moved>run*.9,'up it on the wide tyres');
});
