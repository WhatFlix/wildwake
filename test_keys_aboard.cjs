// Eating and sleeping aboard (docs/WILDWAKE.md, "Wildwake, milestone 3: life aboard", "Eating and sleeping"): a meal
// at the galley and a sleep in the bunk, each once a run, are small boosts for the rest of the run, never points. Pure:
// static/keys/fight.js and static/keys/deck.js, with made-up snapshots only.
const test=require('node:test'),assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js'),Deck=require('./static/keys/deck.js'),Ground=require('./static/keys/ground.js');
const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
const snapshot=()=>({fetched_at:'2026-11-11T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),coin('sunmere',4,-25,'starherd-reach'),
  coin('brindle',5,null,'starherd-reach'),coin('dellin',6,.5,'glass-verge'),coin('orrin',7,15,'glass-verge')]});
const STEP=1/60,face=(w,x,z)=>{w.yaw=Math.atan2(x-w.x,-(z-w.z));};
const at=(run,id)=>run.state.flight.galaxy.systems.findIndex(s=>s.id===id);
function goTo(run,index){
 const g=run.state.flight.galaxy,from=run.state.flight.system,prev=new Map([[from,null]]),todo=[from];
 while(todo.length){const i=todo.shift();for(const n of World.neighbours(g,i))if(!prev.has(n)){prev.set(n,i);todo.push(n);}}
 const path=[];for(let i=index;i!==from;i=prev.get(i))path.unshift(i);
 for(const hop of path){assert.equal(run.target(hop),true);assert.equal(run.jump(),true);for(let k=0;k<400&&run.state.flight.jump;k++)run.step(.016,{});}
}
function land(run,id){
 const r=run.state;if(r.flight.system!==at(run,id))goTo(run,at(run,id));assert.equal(run.take('land'),true);
 const f=r.fight,b=f.beacon,s=r.flight.ship;
 Object.assign(s,{x:b.x+b.nx*12,y:b.y+b.ny*12,z:b.z+b.nz*12,vx:-b.nx*60,vy:-b.ny*60,vz:-b.nz*60});
 s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(-b.ny)));
 for(let i=0;i<200&&f.phase==='beacon';i++)run.step(.016,{thrust:true});
 assert.equal(f.phase,'down');
 let out=false;for(let i=0;i<1000&&!out;i++){run.step(STEP,{});out=r.events.some(e=>e.kind==='out');}
 assert.equal(f.phase,'ground');return f;
}
// A run docked with its carrier at the home world, the pilot out on the deck by a room's station.
function atStation(rooms,station){
 const galaxy=World.build(snapshot(),5),run=Fight.createRun({galaxy,seed:77,at:galaxy.systems.findIndex(s=>s.id==='dellin'),carrier:'dellin'}),r=run.state;
 const d=r.dock.bay,s=r.flight.ship;Object.assign(s,{x:d.x+d.nx*6,y:d.y+d.ny*6,z:d.z+d.nz*6,vx:-d.nx*40,vy:-d.ny*40,vz:-d.nz*40});
 for(let i=0;i<30&&!r.docked;i++)run.step(.016,{fire:true});assert.equal(r.docked,true);
 run.setRooms(rooms);assert.equal(run.hatch(),"out");assert.ok(r.deck);
 const m=Deck.ROOMS.find(x=>x.station.id===station);Object.assign(r.deck,{x:m.station.x-m.side*2.5,z:m.station.z,away:true});face(r.deck,m.station.x,m.station.z);
 assert.equal(run.facing()?.id,station);return run;
}
const press=run=>{run.step(STEP,{});run.step(STEP,{fire:true});return run.state.events.filter(e=>e.kind!=='footstep');};

test('a meal at the galley: well fed, once a run; again, it says so and changes nothing',()=>{
 const run=atStation(['garden'],'galley');
 assert.equal(run.state.fed,false);assert.deepEqual(press(run),[{kind:'ate',again:false}]);assert.equal(run.state.fed,true);
 assert.deepEqual(press(run),[{kind:'ate',again:true}]);assert.equal(run.state.fed,true);
});
test('a sleep in the bunk: rested, once a run; again, it says so',()=>{
 const run=atStation(['quarters'],'bunk');
 assert.deepEqual(press(run),[{kind:'slept',again:false}]);assert.equal(run.state.rested,true);
 assert.deepEqual(press(run),[{kind:'slept',again:true}]);
});
test('well fed, every landing\'s jets carry a quarter more fuel; rested, every landing starts with the guard; neither, as before',()=>{
 assert.equal(Fight.MEAL.fuel,Ground.WALK.fuel*1.25);
 const galaxy=()=>World.build(snapshot(),5);
 const plain=Fight.createRun({galaxy:galaxy(),seed:77}),f0=land(plain,'dellin');
 assert.equal(f0.walker.fuelMost||Ground.WALK.fuel,Ground.WALK.fuel);assert.equal(f0.walker.fuel,Ground.WALK.fuel);assert.equal(f0.perks.guard,false);
 const run=Fight.createRun({galaxy:galaxy(),seed:77});run.state.fed=true;run.state.rested=true;
 const f=land(run,'dellin');assert.equal(f.walker.fuelMost,Fight.MEAL.fuel);assert.equal(f.walker.fuel,Fight.MEAL.fuel);assert.equal(f.perks.guard,true);
 // A jet cell picked up still gives its own, larger tank (this world and seed have one).
 const cell=f.cells.find(c=>c.kind==='jets');assert.ok(cell,'a jet cell on this landing');
 {const w=f.walker;Object.assign(w,{x:cell.x,z:cell.z+3,y:Ground.height(f.valley,cell.x,cell.z+3),away:true});face(w,cell.x,cell.z);
  for(let i=0;i<240&&!cell.taken;i++)run.step(STEP,{thrust:true});assert.ok(cell.taken,'the jet cell picked up');assert.equal(w.fuelMost,Ground.CELL.jets.fuel);}
 // Back aboard, up and down again: the next landing is well fed and rested afresh (the reviewer's finding on #498).
 const r=run.state,w=f.walker;Object.assign(w,{x:f.pad.hatch.x+2,z:f.pad.hatch.z,away:true});
 for(let i=0;i<120&&f.phase==='ground';i++){face(w,f.pad.hatch.x,f.pad.hatch.z);run.step(STEP,{thrust:true});}
 assert.notEqual(f.phase,'ground','back aboard');
 for(let i=0;i<3000&&r.fight;i++)run.step(STEP,{});assert.equal(r.fight,null,'the landing done');
 const again=land(run,'dellin');assert.equal(again.walker.fuelMost,Fight.MEAL.fuel);assert.equal(again.walker.fuel,Fight.MEAL.fuel);assert.equal(again.perks.guard,true);
});
