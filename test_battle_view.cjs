// Battles on a world, part 2 (docs/BATTLES.md, "Seeing the battle"; static/keys/battle_view.js): where a unit's soldiers
// stand, the commander's camera, finding a unit under a point, and the Starherd's standing plan. Pure, no browser.
const test=require('node:test');const assert=require('node:assert/strict');
const Battle=require('./static/keys/battle.js'),View=require('./static/keys/battle_view.js');
const F=Battle.FIELD,near=(a,b,eps=1e-6)=>Math.abs(a-b)<=eps;
const unit=(kind,over={})=>({id:'u1',kind,side:Battle.KINDS[kind].side,x:0,z:0,facing:0,men:Battle.KINDS[kind].men,state:'formed',...over});

test('a unit stands in ranks across its frontage: full ranks in front, the rest centred behind, one figure for a vehicle or a tower',()=>{
 for(const kind of Object.keys(Battle.KINDS)){
  const k=Battle.KINDS[kind],list=View.ranks(kind,k.men);
  assert.equal(list.length,View.SPACING[kind]?k.men:1,kind);
  // Nobody stands outside the unit's frontage, and nobody in front of its front.
  for(const p of list){assert.ok(Math.abs(p.x)<=k.frontage/2+1e-9,kind);assert.ok(p.z>=0,kind);}
  // No two soldiers on the same spot.
  assert.equal(new Set(list.map(p=>p.x.toFixed(3)+','+p.z.toFixed(3))).size,list.length,kind);
 }
 // Twenty militia, 2.6 apart on a front of 26: eleven files, so a full rank of eleven and nine centred behind.
 const m=View.ranks('militia',20);assert.equal(m.filter(p=>p.z===0).length,11);assert.equal(m.filter(p=>p.z>0).length,9);
 assert.ok(near(m.filter(p=>p.z>0).reduce((t,p)=>t+p.x,0),0));
 // Losses thin it from the back, and a unit with no one left has no one to draw.
 assert.equal(View.ranks('militia',5).length,5);assert.ok(View.ranks('militia',5).every(p=>p.z===0));assert.deepEqual(View.ranks('militia',0),[]);
});

test('soldiers stand behind their front, turned with the unit, on the ground, and a routed unit is loose but the same each time',()=>{
 const ground=(x,z)=>x*.1+5;
 // Facing 0 looks along +z, so ranks stand at smaller z; facing a quarter turn looks along +x.
 const a=View.soldiers(unit('militia'),ground);assert.ok(a.every(p=>p.z<=1e-9));assert.ok(near(Math.max(...a.map(p=>p.z)),0));
 assert.ok(a.every(p=>near(p.y,p.x*.1+5)));
 const b=View.soldiers(unit('militia',{facing:Math.PI/2}),ground);assert.ok(b.every(p=>p.x<=1e-9));
 assert.ok(near(Math.max(...b.map(p=>p.z))-Math.min(...b.map(p=>p.z)),26));
 // It goes where the unit goes.
 const c=View.soldiers(unit('militia',{x:50,z:-30}),null);assert.ok(near(c[0].x-a[0].x,50)&&near(c[0].z-a[0].z,-30));
 const r1=View.soldiers(unit('militia',{state:'routing'}),null),r2=View.soldiers(unit('militia',{state:'routing'}),null);
 assert.deepEqual(r1,r2);assert.ok(r1.some((p,i)=>Math.abs(p.x-a[i].x)>.2));
});

test("the commander's camera pans as they see it, turns about what it looks at, comes closer and goes further, and stays on the field",()=>{
 const cam=View.createCamera(),c=cam.state,C=View.CAMERA;
 assert.deepEqual([c.x,c.z,c.dist,c.yaw],[0,F.length/2-120,C.start,0]);
 // It starts behind the Starherd's line looking up the field: the eye is at greater z than what it looks at, and above it.
 let e=cam.eye();assert.ok(e.z>e.target.z&&e.y>50);assert.ok(near(e.x,e.target.x));
 // Forward goes up the field and right goes to +x, facing that way.
 cam.pan(0,40);assert.ok(near(c.z,F.length/2-160));cam.pan(25,0);assert.ok(near(c.x,25));
 // Turned a quarter, forward is across the field: what was right is now forward.
 cam.turn(Math.PI/2);const x0=c.x,z0=c.z;cam.pan(0,30);assert.ok(Math.abs(c.z-z0)<1e-6&&Math.abs(c.x-x0)>29);
 // Turning swings the eye round the same point, at the same distance.
 const t=cam.eye().target;assert.ok(near(t.x,c.x)&&near(t.z,c.z));
 // Closer and further, within limits; closer it looks flatter, further more from above; a push goes further when far out.
 cam.zoom(.001);assert.equal(c.dist,C.near);const flat=cam.tilt();cam.zoom(1e6);assert.equal(c.dist,C.far);assert.ok(cam.tilt()>flat);
 const far=c.x;cam.pan(0,10);const moved=Math.abs(c.x-far);cam.zoom(.001);const nearX=c.x;cam.pan(0,10);assert.ok(moved>Math.abs(c.x-nearX));
 // It never leaves the field, however hard it's pushed, and the bearing stays a plain angle.
 cam.zoom(1e6);cam.turn(-Math.PI/2);for(let i=0;i<200;i++)cam.pan(90,90);
 assert.equal(c.x,F.half-C.margin);assert.equal(c.z,-F.length/2+C.margin);
 for(let i=0;i<50;i++)cam.turn(1);assert.ok(Math.abs(c.yaw)<=Math.PI);
 // Close in behind a hill, the eye is kept above the ground it stands over.
 const hill=(x,z)=>z>c.z?500:0;cam.zoom(.001);cam.turn(-c.yaw);e=cam.eye(hill);assert.ok(e.y>=500+C.lift-1e-9);
 cam.lookAt(-9999,12);assert.equal(c.x,-F.half+C.margin);assert.equal(c.z,12);
 // Fitted to a screen: far enough back to see a line 330 across on a wide screen; on a tall phone, as far as it may go.
 const wide=cam.fit(330,1280/900),half=Math.tan(C.fov*Math.PI/360)*(1280/900);assert.ok(near(wide*half*2,330,1e-6));
 assert.equal(cam.fit(330,390/844),C.far);assert.equal(cam.fit(10,2),C.near);
});

test('the unit under a point is the nearest whose ranks cover it, and one that has left the field is not there',()=>{
 const a=unit('militia',{id:'a',x:0,z:0}),b=unit('bulls',{id:'b',x:60,z:0}),gone=unit('heavy',{id:'g',x:0,z:-3,state:'gone'});
 const units=[a,b,gone];
 assert.equal(View.unitAt(units,0,-2),a);assert.equal(View.unitAt(units,58,-3),b);
 // Out past its flank, in front of it, or behind its last rank: no one.
 assert.equal(View.unitAt(units,30,0),null);assert.equal(View.unitAt(units,0,20),null);assert.equal(View.unitAt(units,0,-40),null);
 // Turned about, its ranks are on the other side.
 a.facing=Math.PI;assert.equal(View.unitAt(units,0,2),a);assert.equal(View.unitAt(units,0,-8),null);
});

test("the Starherd's standing plan sends each unit at the nearest enemy, rallies the routed, doesn't chatter, and brings the battle to an end",()=>{
 const battle=Battle.createBattle({seed:7}),first=View.standingPlan(battle);
 const mine=battle.state.units.filter(u=>u.side==='starherd');
 assert.equal(first.length,mine.length);
 for(const u of mine)assert.ok(['attack','charge','move'].includes(u.order.kind),u.kind+' '+u.order.kind);
 // Ranged units attack; the bulls close first, then charge.
 assert.ok(mine.filter(u=>Battle.KINDS[u.kind].range>0).every(u=>u.order.kind==='attack'));
 assert.equal(mine.find(u=>u.kind==='bulls').order.kind,'move');
 // Asked again at once, nothing new is ordered.
 assert.deepEqual(View.standingPlan(battle),[]);
 // Played out with the plan, the battle ends with a winner, the same every time, and the Hush never take an order.
 const play=()=>{const b=Battle.createBattle({seed:7});let charged=false;
  for(let i=0;i<Battle.SECONDS*10+50&&!b.state.ended;i++){for(const o of View.standingPlan(b))if(o.kind==='charge')charged=true;b.step(.1);}
  return {winner:b.state.winner,time:+b.state.time.toFixed(1),points:b.state.points,charged,ended:b.state.ended};};
 const one=play();assert.equal(one.ended,true);assert.ok(['starherd','hush'].includes(one.winner));assert.equal(one.charged,true);
 assert.deepEqual(play(),one);
});

test('a point gives an order: an enemy under it is attacked (charged by those who only fight hand to hand), open ground or a friend is a march',()=>{
 const militia=unit('militia',{id:'m',x:0,z:100}),bulls=unit('bulls',{id:'b',x:60,z:100}),walkers=unit('walkers',{id:'w',x:0,z:-50,facing:0}),gone=unit('lancers',{id:'g',x:80,z:-50,state:'gone'});
 const units=[militia,bulls,walkers,gone];
 assert.deepEqual(View.orderAt(units,militia,0,-52),{kind:'attack',target:'w'});
 assert.deepEqual(View.orderAt(units,bulls,0,-52),{kind:'charge',target:'w'});
 assert.deepEqual(View.orderAt(units,militia,-90,20),{kind:'move',x:-90,z:20});
 // A friend isn't a target, and an enemy that has left the field isn't there.
 assert.deepEqual(View.orderAt(units,militia,60,101),{kind:'move',x:60,z:101});
 assert.deepEqual(View.orderAt(units,militia,80,-52),{kind:'move',x:80,z:-52});
 // The rules take each of them.
 const battle=Battle.createBattle({seed:7}),mine=View.commanded(battle.state.units),foe=battle.state.units.find(u=>u.side==='hush'&&u.kind==='walkers');
 for(const u of mine){const o=View.orderAt(battle.state.units,u,foe.x,foe.z-2);
  assert.equal(o.target,foe.id);assert.equal(battle.order(u.id,o),true);assert.equal(u.order.kind,Battle.KINDS[u.kind].range?'attack':'charge');}
 assert.equal(battle.order(mine[0].id,View.orderAt(battle.state.units,mine[0],10,150)),true);assert.equal(mine[0].order.kind,'move');
});

test("the Starherd's units are numbered as deployed, and the next and the one before go round and round, skipping any that have left",()=>{
 const battle=Battle.createBattle({seed:7}),units=battle.state.units,mine=View.commanded(units);
 assert.deepEqual(mine.map(u=>u.kind),['militia','militia','heavy','bulls','rover']);
 assert.equal(View.nextUnit(units,null),mine[0]);assert.equal(View.nextUnit(units,null,-1),mine[4]);
 assert.equal(View.nextUnit(units,mine[0].id),mine[1]);assert.equal(View.nextUnit(units,mine[4].id),mine[0]);assert.equal(View.nextUnit(units,mine[0].id,-1),mine[4]);
 mine[1].state='gone';assert.equal(View.nextUnit(units,mine[0].id),mine[2]);
 for(const u of mine)u.state='gone';assert.equal(View.nextUnit(units,null),null);
});

// The rules move units ten times a second. Drawn as they stood, a marching unit was still in five frames of six at 60
// frames a second, and its step came and went (Seb, 25 December 2026).
test('between two steps of the rules a marching unit glides: it moves in every frame, evenly, and is marching throughout',()=>{
 for(const fps of [30,60,144]){
  const b=Battle.createBattle({seed:7}),places=View.createPlaces();places.sync(b);
  const id=b.state.units.find(u=>u.kind==='militia').id,at=()=>places.at(b.state.units.find(u=>u.id===id));
  const moves=[];let last=null;
  for(let i=0;i<fps*2;i++){
   for(let span=1/fps;span>1e-9;){const s=Math.min(Battle.TICK,span);View.standingPlan(b);b.step(s);places.sync(b);span-=s;}
   const p=at();if(i>fps/2){assert.equal(p.marching,true,fps+' frames a second, frame '+i);moves.push(Math.hypot(p.x-last.x,p.z-last.z));}last=p;
  }
  assert.ok(Math.min(...moves)>0,String(fps));assert.ok(Math.max(...moves)<Math.min(...moves)*1.6,fps+': '+Math.min(...moves)+' to '+Math.max(...moves));
 }
});

test('a unit is drawn between its last two places, turning the short way, and after a jump in time where it is',()=>{
 const u=unit('militia',{facing:3.1}),b={state:{time:0,left:0,units:[u]}},places=View.createPlaces();places.sync(b);
 assert.equal(places.at(u).marching,false);
 Object.assign(u,{x:1,facing:-3.1});b.state.time=.1;b.state.left=.05;places.sync(b);
 const p=places.at(u);assert.ok(near(p.x,.5)&&p.marching&&Math.abs(Math.abs(p.facing)-Math.PI)<1e-6);assert.equal(p.men,u.men);
 // Synced again with no step taken, it only moves on with time; standing still, it isn't marching.
 b.state.left=.1;places.sync(b);assert.ok(near(places.at(u).x,1));
 b.state.time=.2;b.state.left=0;places.sync(b);assert.equal(places.at(u).marching,false);
 u.x=40;b.state.time=9;places.sync(b);assert.equal(places.at(u).x,40);assert.equal(places.at(u).marching,false);
 assert.equal(View.createPlaces().at(u).x,40);
});
