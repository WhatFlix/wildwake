// How the Taurus moves about its flight path in Wildwake (static/keys/sway.js), for the eye alone, without a
// browser: with reduced motion it sits exactly on its path; otherwise it floats, banks into turns and rolls level after,
// leads a climb with its nose, lifts it speeding up and dips it slowing, trembles under boost, rocks when hit, and its
// engines flicker brighter the harder they burn. A jump or a new run turning the ship at once doesn't throw it over, the
// run waiting holds it still, and the ship it reads is never changed. The ships here are flown by the flight's own rules.
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),{createSway,turned,shaking,SWAY}=require('./static/keys/sway.js');

const coin=(id,rank,home)=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:rank%3-1,labels:[],home});
const snapshot={coins:Array.from({length:12},(_,i)=>coin('coin-'+i,i+1,i===0?null:['glass-verge','starherd-reach','ember-drift'][i%3])),
 constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true},{id:'ember-drift',name:'Ember Drift',supported:true}],
 fetched_at:'2026-10-24T12:00:00Z'};
const DT=1/60;
// A flight far out in empty space, so nothing it meets changes how it flies.
function free(){const f=Rules.createFlight({galaxy:World.build(snapshot,4)});Object.assign(f.state.ship,{x:1e5,y:1e5,z:1e5});return f;}
// Fly a flight and a sway together for some seconds, sixty frames a second, with the keys each frame asks for, and keep
// each pose. Each frame can add to what the sway is told.
function fly(f,sway,seconds,keys=()=>({}),told=()=>({})){
 const poses=[];
 for(let i=0,n=Math.round(seconds*60);i<n;i++){f.step(DT,keys(i));poses.push({...sway.step(f.state.ship,DT,{jumping:!!f.state.jump,...told(i)})});}
 return poses;
}
const sum=list=>list.reduce((n,[a])=>n+a,0),mean=list=>list.reduce((n,v)=>n+v,0)/list.length;
const range=list=>Math.max(...list)-Math.min(...list);
// How the pose differs from a sway flown at rest over the same frames: the float is the same in both, so what's left is
// what the flight did.
const apart=(poses,rest,key)=>poses.map((p,i)=>p[key]-rest[i][key]);

test('with reduced motion the ship sits exactly on its path, and its engines burn steady, brighter the harder they burn',()=>{
 const f=free(),sway=createSway({still:true}),seen=[];
 const keep=(poses,ship)=>poses.forEach(p=>seen.push([p,ship]));
 keep(fly(f,sway,1),{glow:SWAY.GLOW.idle,flame:SWAY.FLAME.thrust});
 keep(fly(f,sway,1,()=>({right:true,up:true,thrust:true})),{glow:SWAY.GLOW.thrust,flame:SWAY.FLAME.thrust});
 keep(fly(f,sway,1,()=>({left:true,down:true,boost:true}),i=>({hit:i===10})),{glow:SWAY.GLOW.boost,flame:SWAY.FLAME.boost});
 keep(fly(f,sway,1,()=>({brake:true})),{glow:SWAY.GLOW.idle,flame:SWAY.FLAME.thrust});
 for(const [p,want] of seen){
  for(const k of ['x','y','z','roll','pitch','yaw','bank'])assert.equal(p[k],0,k);
  assert.equal(p.width,1);assert.equal(p.glow,want.glow);assert.equal(p.flame,want.flame);
 }
});

test('at rest it floats a little on every axis, never quite repeating, and the same frames always float the same',()=>{
 const poses=fly(free(),createSway(),60);
 for(const k of ['x','y','roll','pitch','yaw']){
  const values=poses.map(p=>p[k]),most=sum(SWAY.FLOAT[k]);
  assert.ok(values.every(v=>Math.abs(v)<=most+1e-9),k+' within its waves');
  assert.ok(range(values)>most,k+' moves across most of its reach');
 }
 // About a fifth of a unit up and down at most, and under four degrees of roll and two of pitch.
 assert.ok(sum(SWAY.FLOAT.y)<.21&&sum(SWAY.FLOAT.roll)<.07&&sum(SWAY.FLOAT.pitch)<.035);
 assert.ok(poses.every(p=>p.z===0&&p.bank===0),'no lean without a turn');
 // Ten seconds on, it isn't where it was ten seconds before, nor half a minute on.
 for(const later of [600,1800])assert.ok(Math.max(...poses.slice(0,600).map((p,i)=>Math.abs(p.y-poses[i+later].y)))>.05,String(later));
 assert.deepEqual(fly(free(),createSway(),60),poses);
});

test('it banks into a turn, right for a right turn and left for a left, and rolls level again after, a little past and back',()=>{
 for(const [key,side] of [['right',-1],['left',1]]){
  const f=free(),sway=createSway(),turning=fly(f,sway,1,()=>({[key]:true})),bank=turning.at(-1).bank;
  assert.ok(side*bank>.35&&side*bank<=SWAY.LEAN.bankMost,key+': '+bank);
  assert.ok(turning.every(p=>side*p.bank>=-1e-9)&&side*turning[30].bank>.3,key+': leans the right way, most of it in half a second');
  const after=fly(f,sway,1.5);
  assert.ok(Math.min(...after.map(p=>side*p.bank))<-.002,key+': a little past level');
  assert.ok(Math.abs(after.at(-1).bank)<.01,key+': level again');
 }
});

test('a drag\'s uneven steps don\'t jerk it, and however fast the turn it leans no more than about 34 degrees',()=>{
 // A drag that turns the ship only every other frame banks it as a steady turn at the same rate does, without jerking.
 const even=fly(free(),createSway(),1,()=>({turnBy:.03})),uneven=fly(free(),createSway(),1,i=>({turnBy:i%2?.06:0}));
 assert.ok(Math.abs(even.at(-1).bank-uneven.at(-1).bank)<.03);
 assert.ok(uneven.every((p,i)=>!i||Math.abs(p.bank-uneven[i-1].bank)<.02));
 // Whipping round at forty radians a second, it leans no further than about 34 degrees.
 const fast=fly(free(),createSway(),2,i=>({turnBy:i<60?40*DT:0}));
 assert.ok(fast.every(p=>Math.abs(p.bank)<=SWAY.LEAN.bankMost*1.05)&&Math.abs(fast[59].bank)>SWAY.LEAN.bankMost*.95);
 assert.ok(SWAY.LEAN.bankMost*180/Math.PI<35);
 // Turned almost half way round in a single frame, it leans a little, and no further than that either.
 const flick=fly(free(),createSway(),1.5,i=>({turnBy:i===1?3:0})),most=Math.max(...flick.map(p=>Math.abs(p.bank)));
 assert.ok(most>.05&&most<=SWAY.LEAN.bankMost,String(most));
});

test('a jump or a new run turning the ship at once doesn\'t throw it over, and a turn is read the short way round',()=>{
 // Round and round for ten seconds, so the flight's yaw is past three whole turns, then level again.
 const f=free(),sway=createSway();fly(f,sway,10,()=>({right:true}));fly(f,sway,2.5);
 assert.ok(f.state.ship.yaw>6*Math.PI);
 const near=World.neighbours(f.state.galaxy,f.state.system);assert.ok(f.target(near[0])&&f.jump());
 assert.ok(Math.abs(f.state.ship.yaw)<=Math.PI,'the jump faces its lane afresh');
 const jumping=fly(f,sway,3);
 assert.equal(f.state.jump,null);assert.ok(jumping.every(p=>Math.abs(p.bank)<.005&&Math.abs(p.pitch-jumping[0].pitch)<.1));
 // A new run starts the ship facing the other way, and the sway is told it's a fresh one.
 const again=free();again.state.ship.yaw=-2.7;again.state.ship.pitch=.9;
 const fresh=fly(again,sway,1,()=>({}),i=>({fresh:i===0}));
 assert.ok(fresh.every(p=>Math.abs(p.bank)<1e-9));
 // A new run's first frame takes no time, and the ship is level in it already.
 const banked=createSway();fly(free(),banked,1,()=>({right:true}));assert.ok(Math.abs(banked.pose.bank)>.3);
 const first=banked.step(free().state.ship,0,{fresh:true});assert.equal(first.bank,0);assert.ok(Math.abs(first.roll)<=.07);
 // The short way round from one yaw to another, whichever side of a whole turn each is on.
 for(const [from,to,want] of [[3.13,-3.13,2*Math.PI-6.26],[-3.13,3.13,6.26-2*Math.PI],[0,19,19-6*Math.PI],[19,.5,.5-19+6*Math.PI],[1,1.2,.2]])
  assert.ok(Math.abs(turned(from,to)-want)<1e-9,from+' to '+to);
});

test('its nose leads a climb or a dive, lifts as the ship speeds up, levels at top speed and dips as it slows',()=>{
 const rest=fly(free(),createSway(),6.5),nose=(keys)=>{const f=free(),sway=createSway();return apart(fly(f,sway,6,keys),rest,'pitch');};
 // Climbing for half a second, then still.
 const climb=nose(i=>({up:i<30})),dive=nose(i=>({down:i<30}));
 assert.ok(climb[29]>.04&&climb[29]<=SWAY.LEAN.leadMost*1.1);assert.ok(dive[29]<-.04);
 assert.ok(Math.abs(climb.at(-1))<.002);
 // Thrust from rest: the nose lifts while the ship gains speed, and levels once it's at its top speed.
 const f=free(),sway=createSway(),thrust=apart(fly(f,sway,6,()=>({thrust:true})),rest,'pitch');
 assert.ok(thrust[30]>.06&&thrust[30]<=SWAY.LEAN.liftMost*1.1,String(thrust[30]));
 assert.ok(Math.abs(f.state.ship.speed-Rules.FLY.top)<1e-6&&Math.abs(thrust.at(-1))<.003,String(thrust.at(-1)));
 // Braking from top speed dips it.
 const brake=apart(fly(f,sway,.5,()=>({brake:true})),rest.slice(360),'pitch');
 assert.ok(Math.min(...brake)<-.04&&Math.min(...brake)>=-SWAY.LEAN.dipMost*1.1);
});

test('a hit knocks it aside and up, the next the other way, and it rocks back level',()=>{
 const rest=fly(free(),createSway(),6),hits=fly(free(),createSway(),6,()=>({}),i=>({hit:i===60||i===240}));
 const roll=apart(hits,rest,'roll'),y=apart(hits,rest,'y');
 const first=roll.slice(60,90),second=roll.slice(240,270);
 assert.ok(Math.max(...first.map(Math.abs))>.12&&Math.max(...y.slice(60,90))>.03);
 assert.ok(Math.sign(first[5])===-Math.sign(second[5]),'the other way');
 assert.ok(Math.abs(roll[230])<.005&&Math.abs(roll.at(-1))<.005&&Math.abs(y.at(-1))<.005);
});

test('under boost it trembles, and its engines glow brighter the harder they burn and flicker, the flames longest under boost',()=>{
 const f=free(),sway=createSway(),idle=fly(f,sway,3);
 const thrust=fly(f,sway,4,()=>({thrust:true})).slice(-180),boost=fly(f,sway,4,()=>({boost:true})).slice(-180);
 for(const [poses,glow] of [[idle,SWAY.GLOW.idle],[thrust,SWAY.GLOW.thrust],[boost,SWAY.GLOW.boost]]){
  assert.ok(Math.abs(mean(poses.map(p=>p.glow))-glow)<.02,String(glow));assert.ok(range(poses.map(p=>p.glow))>.1*glow,'flickers');
 }
 assert.ok(Math.abs(mean(thrust.map(p=>p.flame))-SWAY.FLAME.thrust)<.02&&Math.abs(mean(boost.map(p=>p.flame))-SWAY.FLAME.boost)<.04);
 assert.ok(range(boost.map(p=>p.flame))>.2&&range(boost.map(p=>p.width))>.05);
 // At top speed either way, so neither is lifting its nose: the boost shakes it frame to frame, cruising doesn't.
 const shake=poses=>mean(poses.slice(1).map((p,i)=>Math.abs(p.y-poses[i].y)));
 assert.ok(shake(boost)>3*shake(thrust),shake(boost)+' '+shake(thrust));
});

test('while the run waits the ship holds exactly as it was, and the ship it reads is never changed',()=>{
 const f=free(),sway=createSway(),last=fly(f,sway,1.3,()=>({right:true,thrust:true})).at(-1);
 for(let i=0;i<30;i++)assert.deepEqual({...sway.step(f.state.ship,0)},last);
 const ship={...f.state.ship},before=JSON.stringify(ship);
 sway.step(ship,DT,{hit:true,jumping:false});sway.step(ship,DT,{fresh:true});sway.step(ship,DT,{jumping:true});
 assert.equal(JSON.stringify(ship),before);
});

// The dive's heat holds while the run is paused but the page's clock goes on, so its shake used to tremble on.
test('the landing dive shakes the view only while the run goes on; a hit\'s shake is as it was',()=>{
 assert.ok(shaking(0,1,DT)>.4,'the dive shakes the view');assert.ok(shaking(0,.5,DT)<shaking(0,1,DT),'more the hotter it is');
 assert.equal(shaking(0,1,0),0,'paused mid-dive, it holds still');
 assert.equal(shaking(1,1,DT),1,'a hit shakes it harder than the dive');
 for(const dt of [0,DT])assert.equal(shaking(.7,0,dt),.7,'a hit\'s own shake is left alone');
});
