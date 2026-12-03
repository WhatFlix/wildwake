// Your carrier, part 1 (docs/WILDWAKE.md, "Your carrier"): the Starherd's moving refuge, made the pilot's own. It
// waits at the home world, laid out from the home's id alone. Outside a mission, the Taurus docks by flying through its
// lit bay: the shields are repaired and nothing in space moves till it launches again. Pure: the layout
// (static/keys/missions.js) and the run (static/keys/fight.js).
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Fight=require('./static/keys/fight.js'),Missions=require('./static/keys/missions.js');
const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
// A labelled, made-up snapshot, as in test_keys_haul.cjs: Dellin calm, the core stormy.
const snapshot=()=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),coin('sunmere',4,-25,'starherd-reach'),
  coin('brindle',5,null,'starherd-reach'),coin('dellin',6,.5,'glass-verge'),coin('orrin',7,15,'glass-verge')]});
const galaxyOf=seed=>World.build(snapshot(),seed);
const indexOf=(g,id)=>g.systems.findIndex(s=>s.id===id);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const runAt=(id,carrier='dellin')=>{const galaxy=galaxyOf(5);return Fight.createRun({galaxy,seed:77,at:indexOf(galaxy,id),carrier});};
// Fly the ship through the bay from just outside it, along its opening.
function flyIn(run){
 const d=run.state.dock.bay,s=run.state.flight.ship;
 Object.assign(s,{x:d.x+d.nx*6,y:d.y+d.ny*6,z:d.z+d.nz*6,vx:-d.nx*40,vy:-d.ny*40,vz:-d.nz*40});
 const events=[];for(let i=0;i<30&&!run.state.docked;i++){run.step(.016,{});events.push(...run.state.events);}return events;
}

test('the carrier is laid out from the home\'s id alone: the same carrier every run, clear of every star, its bay on its flank',()=>{
 const g=galaxyOf(5),sys=g.systems[indexOf(g,'dellin')],a=Missions.carrier(sys,g.systems);
 assert.deepEqual(a,Missions.carrier(sys,g.systems));
 const other=galaxyOf(91),there=Missions.carrier(other.systems[indexOf(other,'dellin')],other.systems);
 assert.deepEqual([there.bay.r,there.hull.length],[a.bay.r,a.hull.length]);
 assert.ok(g.systems.every(o=>dist(a,o)>World.starRadius(o)+Missions.CARRIER.clear));
 // The bay opens outwards from the hull's side, big enough to fly through.
 const n={x:a.bay.nx,y:a.bay.ny,z:a.bay.nz};assert.ok(Math.abs(Math.hypot(n.x,n.y,n.z)-1)<1e-9);assert.ok(a.bay.r>=6);
 assert.ok(dist(a.bay,a)<=Missions.CARRIER.radius+1e-9);
});

test('flying through the bay outside a mission docks: the shields are repaired, and nothing in space moves till launch',()=>{
 const run=runAt('dellin'),r=run.state;assert.ok(r.dock,'the carrier is here');r.shields=1;
 const events=flyIn(run);
 assert.equal(r.docked,true);assert.deepEqual(events.filter(e=>e.kind==='docked'),[{kind:'docked',shields:3}]);assert.equal(r.shields,3);
 // Docked: the ship stays in the bay, fires nothing, jumps nowhere and takes no mission.
 const s=r.flight.ship,at={x:s.x,y:s.y,z:s.z};
 for(let i=0;i<60;i++)run.step(.016,{thrust:true,fire:true,left:true});
 assert.ok(dist(s,at)<1e-9);assert.equal(r.lasers.length,0);assert.deepEqual(r.offers,[]);
 run.target?.(0);assert.equal(run.jump(),false);
 assert.equal(run.take('defend'),false);
});

test('launching puts the ship back out of the bay, moving away; flying back in docks again',()=>{
 const run=runAt('dellin'),r=run.state;flyIn(run);assert.equal(r.docked,true);
 assert.equal(run.launch(),true);assert.equal(r.docked,false);assert.deepEqual(r.events.slice(-1),[{kind:'launched'}]);
 const d=r.dock.bay,s=r.flight.ship,out=(s.x-d.x)*d.nx+(s.y-d.y)*d.ny+(s.z-d.z)*d.nz;
 assert.ok(out>0,'outside the bay');assert.ok(s.vx*d.nx+s.vy*d.ny+s.vz*d.nz>0,'moving away');
 assert.ok(r.offers.length>0,'the system\'s missions are on offer again');
 // Launching while not docked does nothing.
 assert.equal(run.launch(),false);
 for(let i=0;i<30;i++)run.step(.016,{});assert.equal(r.docked,false,'it doesn\'t dock again of itself');
 flyIn(run);assert.equal(r.docked,true);
});

test('there\'s no carrier without a home, and none away from home; flying through the bay during a mission doesn\'t dock',()=>{
 assert.equal(runAt('dellin',null).state.dock,null);
 assert.equal(runAt('dellin','not a world!').state.dock,null);
 const away=runAt('elthera');assert.equal(away.state.dock,null);
 const run=runAt('dellin'),r=run.state;assert.ok(r.offers.length);assert.equal(run.take(r.offers[0]),true);
 flyIn(run);assert.equal(r.docked,false);
});

test('the carrier is the home world\'s wherever the run goes: back at home, it\'s there again',()=>{
 const galaxy=galaxyOf(5),run=Fight.createRun({galaxy,seed:77,at:indexOf(galaxy,'dellin'),carrier:'dellin'}),r=run.state;
 const first=r.dock;assert.ok(first);
 // Arrived somewhere else, there's none; back home, the same carrier.
 run.setGalaxy(galaxy);r.flight.system=indexOf(galaxy,'elthera');run.step(.016,{});assert.equal(r.dock,null);
 r.flight.system=indexOf(galaxy,'dellin');run.step(.016,{});assert.deepEqual(r.dock,first);
});

// Seb, 7 November: "I flew into the circle on the hangar and it gets stuck and doesn't go in." The bay docked only from
// outside, and said nothing when it wouldn't.
test('the bay docks flown through from either side, and is wider to fly through',()=>{
 assert.ok(Missions.CARRIER.bay>=9,'a wider bay');
 const run=runAt('dellin'),r=run.state,d=r.dock.bay,s=r.flight.ship;
 // From inside the hull, out through the bay.
 Object.assign(s,{x:d.x-d.nx*6,y:d.y-d.ny*6,z:d.z-d.nz*6,vx:d.nx*40,vy:d.ny*40,vz:d.nz*40});
 for(let i=0;i<30&&!r.docked;i++)run.step(.016,{});
 assert.equal(r.docked,true);
});

test('during a mission the bay says why it won\'t take the ship in, once each time through',()=>{
 const run=runAt('dellin'),r=run.state;assert.equal(run.take(r.offers[0]),true);
 const events=flyIn(run);
 assert.equal(r.docked,false);
 assert.deepEqual(events.filter(e=>e.kind==='bayshut'),[{kind:'bayshut'}]);
});
