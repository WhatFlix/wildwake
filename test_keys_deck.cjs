// Your carrier, part 2 (docs/WILDWAKE.md, "Your carrier"): docked, the pilot climbs out of the Taurus and walks
// about the carrier's hangar deck. The walls, the bay's field, the ship's hull and the stations stop the pilot; facing a
// station in reach, Fire uses it; at the hatch, Board climbs aboard. Pure: the deck (static/keys/deck.js) and the
// run (static/keys/fight.js).
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Fight=require('./static/keys/fight.js'),Deck=require('./static/keys/deck.js'),Ground=require('./static/keys/ground.js');
const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
// A labelled, made-up snapshot, as in test_keys_carrier.cjs.
const snapshot=()=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),coin('sunmere',4,-25,'starherd-reach'),
  coin('brindle',5,null,'starherd-reach'),coin('dellin',6,.5,'glass-verge'),coin('orrin',7,15,'glass-verge')]});
const STEP=1/60;
// Walk for a while with these inputs; the events seen.
function hold(w,input,seconds){const events=[];for(let t=0;t<seconds;t+=STEP)events.push(...Deck.walk(w,input,STEP));return events;}
// Face a point on the deck.
const face=(w,x,z)=>{w.yaw=Math.atan2(x-w.x,-(z-w.z));};
// A docked run at the home world.
function docked(){
 const galaxy=World.build(snapshot(),5),at=galaxy.systems.findIndex(s=>s.id==='dellin'),run=Fight.createRun({galaxy,seed:77,at,carrier:'dellin'}),r=run.state;
 const d=r.dock.bay,s=r.flight.ship;Object.assign(s,{x:d.x+d.nx*6,y:d.y+d.ny*6,z:d.z+d.nz*6,vx:-d.nx*40,vy:-d.ny*40,vz:-d.nz*40});
 for(let i=0;i<30&&!r.docked;i++)run.step(.016,{fire:true});
 assert.equal(r.docked,true);return run;
}

test('the pilot steps down by the hatch, clear of the ship and inside the deck, the same every time',()=>{
 const w=Deck.walker(),pad=Deck.pad();
 assert.deepEqual(w,Deck.walker());
 assert.ok(Ground.gap(pad,w)>0,'outside the hull');assert.ok(Math.abs(w.x)<Deck.BOUNDS.x&&w.z>Deck.BOUNDS.front&&w.z<Deck.BOUNDS.back);
 assert.ok(Math.hypot(w.x-pad.hatch.x,w.z-pad.hatch.z)<Ground.PAD.board,'by the hatch');assert.equal(w.away,false);
});

test('walking stops at the walls and the bay\'s field, and the ship\'s hull and the stations are solid; Boost does nothing indoors',()=>{
 for(const [x,z] of [[30,0],[-30,0],[0,-40],[0,40]]){
  const w=Deck.walker();w.x=x>0?8:x<0?-8:0;w.z=z<0?-10:z>0?15:0;face(w,w.x+x,w.z+z);hold(w,{thrust:true},12);
  assert.ok(Math.abs(w.x)<=Deck.BOUNDS.x+1e-9&&w.z>=Deck.BOUNDS.front-1e-9&&w.z<=Deck.BOUNDS.back+1e-9,JSON.stringify({x,z,at:[w.x,w.z]}));
 }
 // Into the bay's field: stopped short of space.
 {const w=Deck.walker();w.x=0;w.z=-12;face(w,0,-40);hold(w,{thrust:true},8);assert.ok(Math.abs(w.z-Deck.BOUNDS.front)<1e-6);}
 // Into the ship's side: never through the hull.
 {const w=Deck.walker(),pad=Deck.pad();face(w,pad.x,pad.z);let least=Infinity;for(let t=0;t<6;t+=STEP){Deck.walk(w,{thrust:true},STEP);least=Math.min(least,Ground.gap(pad,w));}
  assert.ok(least>=Ground.WALK.r-1e-6,String(least));}
 // Into the workbench: never through it.
 {const b=Deck.STATIONS.find(s=>s.id==='workbench'),w=Deck.walker();w.x=b.x-6;w.z=b.z;face(w,b.x,b.z);hold(w,{thrust:true},5);
  assert.ok(Math.hypot(w.x-b.x,w.z-b.z)>=b.r+Ground.WALK.r-1e-6);}
 // Boost: no jets, no lift.
 {const w=Deck.walker();const events=hold(w,{boost:true},1);assert.equal(w.y,0);assert.equal(w.jetting,false);assert.ok(!events.some(e=>e.kind==='jets'));}
 // Walking far enough takes steps.
 {const w=Deck.walker();face(w,-10,-10);assert.ok(hold(w,{thrust:true},2).some(e=>e.kind==='footstep'));}
});

test('Fire uses the station in reach round in front: none turned away or too far off',()=>{
 for(const s of Deck.STATIONS){
  // Stand just in front of it, facing it: out the way it faces, or back from the bay.
  const w=Deck.walker(),out=s.id==='bay'?{x:0,z:1}:{x:Math.sin(s.yaw),z:-Math.cos(s.yaw)};w.x=s.x+out.x*(s.r+1.5);w.z=s.z+out.z*(s.r+1.5);face(w,s.x,s.z);
  assert.equal(Deck.facing(w)?.id,s.id,s.id);
  w.yaw+=Math.PI;assert.equal(Deck.facing(w),null,s.id+' turned away');
  w.yaw-=Math.PI;w.x=s.x+out.x*(s.r+Deck.USE.reach+1);w.z=s.z+out.z*(s.r+Deck.USE.reach+1);face(w,s.x,s.z);assert.equal(Deck.facing(w),null,s.id+' too far');
 }
});

// Seb, 13 November: getting in and out of the ship is its own button (Climb out, Board), never Fire.
test('docked, Fire never climbs out; Climb out does, the ship stays in its bay, it can\'t launch or jump, and nothing in space moves',()=>{
 const run=docked(),r=run.state,s=r.flight.ship,at={x:s.x,y:s.y,z:s.z};
 for(let i=0;i<6;i++){run.step(STEP,{});run.step(STEP,{fire:true});}assert.equal(r.deck,null,'Fire stays aboard');
 assert.equal(run.hatch(),'out');assert.ok(r.deck);assert.deepEqual(r.events.slice(-1),[{kind:'disembarked'}]);
 for(let i=0;i<60;i++)run.step(STEP,{thrust:true});
 assert.ok(Math.hypot(r.deck.x-Deck.walker().x,r.deck.z-Deck.walker().z)>1,'walking');
 assert.ok(Math.hypot(s.x-at.x,s.y-at.y,s.z-at.z)<1e-9,'the ship stays in its bay');assert.deepEqual(r.offers,[]);
 assert.equal(run.launch(),false);assert.equal(r.docked,true);
 run.target?.(0);assert.equal(run.jump(),false);assert.deepEqual(r.events.slice(-1),[{kind:'berthed',deck:true}]);
 assert.equal(run.take('defend'),false);
});

test('Climb out with Fire held: Fire doesn\'t use a station till it\'s let go and pressed again',()=>{
 const run=docked(),r=run.state;run.step(STEP,{fire:true});assert.equal(run.hatch(),'out');
 const b=Deck.STATIONS.find(s=>s.id==='workbench'),w=r.deck;w.x=b.x-(b.r+1.5);w.z=b.z;face(w,b.x,b.z);
 run.step(STEP,{fire:true});assert.deepEqual(r.events,[]);run.step(STEP,{});run.step(STEP,{fire:true});
 assert.deepEqual(r.events,[{kind:'station',station:'workbench'}]);
});

test('on the deck, Fire facing a station uses it; walking into the hatch doesn\'t board; Board does, only at the hatch; then Launch',()=>{
 const run=docked(),r=run.state;assert.equal(run.hatch(),'out');
 const b=Deck.STATIONS.find(s=>s.id==='workbench'),w=r.deck;w.x=b.x-(b.r+1.5);w.z=b.z;face(w,b.x,b.z);w.away=true;
 assert.equal(run.facing()?.id,'workbench');
 run.step(STEP,{});run.step(STEP,{fire:true});
 assert.deepEqual(r.events,[{kind:'station',station:'workbench'}]);
 // Held, it isn't used again.
 run.step(STEP,{fire:true});assert.deepEqual(r.events,[]);
 // Far from the hatch, Board says so and nothing changes.
 assert.equal(run.atHatch(),false);assert.equal(run.hatch(),'far');assert.ok(r.deck);
 // Walk to the hatch: the pilot stays on the deck (no climbing aboard by walking into it), and stands at it.
 const pad=Deck.pad();w.x=pad.hatch.x-4;w.z=pad.hatch.z;face(w,pad.hatch.x,pad.hatch.z);
 const seen=[];for(let i=0;i<200;i++){run.step(STEP,{thrust:true});seen.push(...r.events);}
 assert.ok(r.deck,'still on the deck');assert.ok(!seen.some(e=>e.kind==='embarked'));assert.equal(run.atHatch(),true);
 assert.ok(Math.hypot(w.x-pad.hatch.x,w.z-pad.hatch.z)<=Deck.HATCH.reach);
 // Board: aboard, still docked, and Launch flies out.
 assert.equal(run.hatch(),'in');assert.equal(r.deck,null);assert.deepEqual(r.events.slice(-1),[{kind:'embarked'}]);assert.equal(r.docked,true);
 assert.equal(run.launch(),true);assert.equal(r.docked,false);
 // Flying, the hatch does nothing.
 assert.equal(run.hatch(),null);assert.equal(r.deck,null);
});

test('away from the carrier, neither Fire nor the hatch climbs out: there\'s no deck',()=>{
 const galaxy=World.build(snapshot(),5),run=Fight.createRun({galaxy,seed:77,at:galaxy.systems.findIndex(s=>s.id==='dellin'),carrier:'dellin'}),r=run.state;
 run.step(STEP,{});run.step(STEP,{fire:true});run.step(STEP,{});run.step(STEP,{fire:true});
 assert.equal(run.hatch(),null);assert.equal(r.deck,null);assert.equal(run.facing(),null);
});

// Part 3: the carrier's console on the back wall, and the doorways of the rooms built (static/keys/carrier.js).
test('the console is a station; a room\'s doorway is one only once the room is built, and the run says which',()=>{
 const c=Deck.STATIONS.find(s=>s.id==='console');assert.ok(c&&c.solid);
 const w=Deck.walker();w.x=c.x;w.z=c.z-(c.r+1.5);face(w,c.x,c.z);assert.equal(Deck.facing(w)?.id,'console');
 const door=Deck.DOORS.find(d=>d.id==='garden');w.x=door.x-2;w.z=door.z;face(w,door.x,door.z);
 assert.equal(Deck.facing(w),null);assert.equal(Deck.facing(w,['garden'])?.id,'garden');assert.equal(Deck.facing(w,['medbay']),null);
 // In a run: setRooms takes only the rooms there are doorways for, and Fire at the doorway says it.
 const run=docked(),r=run.state;run.setRooms(['garden','bridge']);assert.deepEqual(r.rooms,['garden']);
 assert.equal(run.hatch(),"out");assert.ok(r.deck);
 Object.assign(r.deck,{x:door.x-2,z:door.z,away:true});face(r.deck,door.x,door.z);assert.equal(run.facing()?.id,'garden');
 run.step(STEP,{});run.step(STEP,{fire:true});assert.deepEqual(r.events,[{kind:'station',station:'garden'}]);
});

// Wildwake, milestone 3, step 2 (docs/WILDWAKE.md, "Wildwake, milestone 3: life aboard"): each room built is a place
// beyond its doorway, with its walls, its station and its furniture solid.
const roomsWalk=(w,input,seconds,rooms)=>{const events=[];for(let t=0;t<seconds;t+=STEP)events.push(...Deck.walk(w,input,STEP,rooms));return events.filter(e=>e.kind!=='footstep');};
test('through a built room\'s doorway the pilot walks in, and out again; a room not built is a wall',()=>{
 for(const m of Deck.ROOMS){
  const w=Deck.walker();w.x=m.side*10;w.z=m.door.z;face(w,m.side*30,m.door.z);
  // Not built: the deck's wall stops the pilot, as before.
  assert.deepEqual(roomsWalk(w,{thrust:true},4,[]),[],m.id);assert.ok(Math.abs(Math.abs(w.x)-Deck.BOUNDS.x)<1e-6,m.id+' stopped at the wall');
  // Built: on through the doorway, into the room, and stopped by its far wall's station.
  const v=Deck.walker();v.x=m.side*10;v.z=m.door.z;face(v,m.side*30,m.door.z);
  assert.deepEqual(roomsWalk(v,{thrust:true},5,[m.id]),[{kind:'entered',room:m.id}],m.id);
  assert.equal(v.room,m.id);assert.equal(Deck.roomAt(v.x,v.z,[m.id]),m.id);
  assert.ok(Math.abs(v.x)>m.inner&&Math.abs(v.x)<m.outer,m.id+' inside');
  assert.ok(Math.hypot(v.x-m.station.x,v.z-m.station.z)>=m.station.r+Ground.WALK.r-1e-6,m.id+' outside its station');
  assert.equal(Deck.facing(v,[m.id])?.id,m.station.id,'facing the room\'s station');assert.equal(Deck.facing(v,[]),null,'which is nothing with no rooms');
  // Back out the way they came: onto the deck.
  // Inside, the doorway behind isn't a station: Fire there would say to walk through.
  face(v,m.door.x,m.door.z);v.x=m.side*(m.inner+1.2);assert.notEqual(Deck.facing(v,[m.id])?.id,m.id,m.id+' doorway from inside');
  face(v,0,m.door.z);assert.deepEqual(roomsWalk(v,{thrust:true},5,[m.id]),[{kind:'left',room:m.id}],m.id);assert.equal(v.room,null);assert.ok(Math.abs(v.x)<Deck.BOUNDS.x+1e-9);
 }
 // Beside the doorway, the wall still stops the pilot.
 const m=Deck.ROOMS[0],w=Deck.walker();w.x=m.side*10;w.z=m.door.z+Deck.ROOM.door+.2;face(w,m.side*30,w.z);
 roomsWalk(w,{thrust:true},4,[m.id]);assert.ok(Math.abs(Math.abs(w.x)-Deck.BOUNDS.x)<1e-6);
});
test('in a room, its walls, its station and its furniture stop the pilot whichever way they walk',()=>{
 const all=Deck.ROOMS.map(m=>m.id),floors=Deck.floors(all);let seed=5;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
 for(const m of Deck.ROOMS){
  const w=Deck.walker();w.x=m.side*(m.inner+2);w.z=m.door.z;w.room=m.id;let been=0;
  for(let i=0;i<4000;i++){
   if(i%60===0)w.yaw=rnd()*Math.PI*2;
   const before={x:w.x,z:w.z};Deck.walk(w,{thrust:true,stick:{x:rnd()*2-1,y:0}},STEP,all);
   // Never a jump: no step goes further than walking does in one (the reviewer's finding on #493).
   assert.ok(Math.hypot(w.x-before.x,w.z-before.z)<=Ground.WALK.speed*STEP*1.5+1e-9,m.id+' a jump of '+Math.hypot(w.x-before.x,w.z-before.z).toFixed(3)+' m at '+[before.x,before.z]);
   assert.ok(floors.some(([a,b,c,d])=>w.x>=a-1e-9&&w.x<=b+1e-9&&w.z>=c-1e-9&&w.z<=d+1e-9),m.id+' on a floor at '+[w.x,w.z]);
   const t=m.thing;assert.ok(!(Math.abs(w.x-t.x)<t.w/2+Ground.WALK.r-1e-6&&Math.abs(w.z-t.z)<t.d/2+Ground.WALK.r-1e-6),m.id+' clear of its '+t.kind);
   assert.ok(Math.hypot(w.x-m.station.x,w.z-m.station.z)>=m.station.r+Ground.WALK.r-1e-6,m.id+' clear of its station');
   if(w.room===m.id)been++;
  }
  assert.ok(been>0,m.id);
 }
 // The rooms fit their doorways and one another: each room beyond its own doorway, and none overlapping.
 for(const m of Deck.ROOMS){assert.ok(m.door.z>m.z0&&m.door.z<m.z1);
  for(const o of Deck.ROOMS)if(o!==m&&o.side===m.side)assert.ok(o.z1<=m.z0||o.z0>=m.z1,m.id+' and '+o.id);}
});
test('in a run, walking into a built room says so, and its station is Fire\'s',()=>{
 const run=docked(),r=run.state,m=Deck.ROOMS.find(m=>m.id==='workshop');run.setRooms(['workshop']);
 assert.equal(run.hatch(),"out");assert.ok(r.deck);
 Object.assign(r.deck,{x:m.side*12,z:m.door.z,away:true});face(r.deck,m.side*30,m.door.z);
 const seen=[];for(let i=0;i<300;i++){run.step(STEP,{thrust:true});seen.push(...r.events.filter(e=>e.kind!=='footstep'));}
 assert.deepEqual(seen,[{kind:'entered',room:'workshop'}]);assert.equal(run.facing()?.id,'fabricator');
 run.step(STEP,{});run.step(STEP,{fire:true});assert.deepEqual(r.events.filter(e=>e.kind!=='footstep'),[{kind:'station',station:'fabricator'}]);
});

// The reviewer's finding on #493: a diagonal step into the corner of a room's furniture by the side wall jumped the
// pilot about a metre along the wall.
test('a step into the corner of a room\'s furniture by its wall stops the pilot there, with no jump',()=>{
 for(const m of Deck.ROOMS){
  const t=m.thing,w=Deck.walker(),wall=m.z1-Ground.WALK.r;
  // By the furniture's end, against the side wall, stepping diagonally into the corner at the longest step there is.
  w.x=t.x-m.side*(t.w/2+Ground.WALK.r+.05);w.z=wall-.01;w.room=m.id;w.yaw=Math.atan2(m.side,-1);w.vx=m.side*Ground.WALK.speed*.7;w.vz=Ground.WALK.speed*.7;
  for(let i=0;i<20;i++){const was={x:w.x,z:w.z};Deck.walk(w,{thrust:true},.05,Deck.ROOMS.map(r=>r.id));
   assert.ok(Math.hypot(w.x-was.x,w.z-was.z)<=Ground.WALK.speed*.05+1e-9,m.id+' jumped '+Math.hypot(w.x-was.x,w.z-was.z).toFixed(3));}
 }
});
