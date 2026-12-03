// Battles on a world (static/keys/battle.js, docs/BATTLES.md), without a browser: the medium line-up and where it
// deploys; the same battle at any frame rate and on every replay; orders, and who may give them; fire in range and in
// front, better from high ground and worse into woods (less so for the Hush's lances); blows from the flank and rear,
// and a charge's impact; morale that wavers, routs, spreads and rallies; a river that slows; and how a battle is won,
// for points and nothing else.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const B=require('./static/keys/battle.js');
const FLAT={hills:[],woods:[],river:{z:1e6,w:0,ford:{x:0,w:0}}};
const battle=(starherd,hush,ground=FLAT,seconds)=>B.createBattle({seed:1,lineup:{starherd,hush},ground,seconds});
const unit=(b,id)=>b.state.units.find(u=>u.id===id);
const place=(u,x,z,facing)=>Object.assign(u,{x,z,facing});

test('a medium battle is five units a side, deployed along their own edges facing each other, and only real units take part',()=>{
 const b=B.createBattle({seed:7});
 assert.deepEqual(b.state.units.map(u=>u.kind),['militia','militia','heavy','bulls','rover','walkers','walkers','lancers','lancers','tower']);
 for(const u of b.state.units){
  assert.equal(u.facing,u.side==='starherd'?Math.PI:0);
  assert.ok(u.side==='starherd'?u.z>200:u.z<-200);
  assert.equal(u.men,B.KINDS[u.kind].men);assert.equal(u.state,'formed');
 }
 const xs=b.state.units.filter(u=>u.side==='starherd').map(u=>u.x);for(let i=1;i<xs.length;i++)assert.ok(xs[i]-xs[i-1]>=50);
 assert.throws(()=>battle(['walkers'],[]),/Not a starherd unit/);assert.throws(()=>battle([],['dragon']),/Not a hush unit/);
 // The valley is the same for the same seed: each side's half has a hill, and a river crosses the middle with a ford.
 assert.deepEqual(B.valley(3),B.valley(3));const g=B.valley(3);
 assert.ok(g.hills[0].z>0&&g.hills[1].z<0);assert.ok(Math.abs(g.river.z)<60&&g.river.ford.w>0);
});

test('the same battle comes out the same at any frame rate, and on every replay',()=>{
 // Orders given at fixed moments through the battle, whatever the size of the steps between them.
 const ORDERS=[[0,'starherd-4',{kind:'charge',target:'hush-1'}],[20,'starherd-5',{kind:'attack',target:'hush-3'}],[45,'starherd-1',{kind:'move',x:-40,z:60}],[70,'starherd-4',{kind:'retreat'}]];
 const play=dt=>{const b=B.createBattle({seed:11}),todo=ORDERS.slice();
  while(b.state.time<200-1e-9&&!b.state.ended){while(todo.length&&b.state.time>=todo[0][0]-1e-9){const [,id,o]=todo.shift();b.order(id,o);}b.step(dt);}return b.view();};
 const a=play(.1),c=play(.05),d=play(1/60),e=play(.5);
 for(const other of [c,d,e]){assert.equal(other.points,a.points);assert.deepEqual(other.units,a.units);}
 assert.deepEqual(play(.1),a);
 // A frame longer than a second is cut to one, so a stall never skips the fight.
 const b=B.createBattle({seed:11});b.step(30);assert.equal(b.state.time,1);
});

test('orders: the Starherd move, hold, charge, attack and retreat; a tower stays put; the Hush take no orders; a routed unit only rallies, once clear',()=>{
 const b=battle(['militia','bulls'],['tower','walkers']),m=unit(b,'starherd-1');
 assert.equal(b.order('starherd-1',{kind:'move',x:40,z:100,facing:0,frontage:40}),true);
 for(let i=0;i<300;i++)b.step(.1);
 assert.ok(Math.hypot(m.x-40,m.z-100)<1,'it got there');assert.ok(Math.abs(m.facing)<.05,'and faces as asked');
 assert.equal(m.frontage,40);
 b.order('starherd-1',{kind:'move',x:40,z:90,frontage:200});b.step(.1);assert.equal(m.frontage,B.KINDS.militia.frontage*1.6,'a frontage is kept within what the unit can stretch to');
 assert.equal(b.order('hush-1',{kind:'hold'}),false);assert.equal(b.order('starherd-1',{kind:'fly'}),false);
 assert.equal(b.order('starherd-1',{kind:'charge',target:'starherd-2'}),false,'never at its own side');
 assert.equal(b.order('starherd-2',{kind:'charge',target:'hush-2'}),true);
 const t=battle([],['tower']);assert.equal(t.order('hush-1',{kind:'move',x:0,z:0}),false);
 const r=battle(['militia'],['walkers']),u=unit(r,'starherd-1'),w=unit(r,'hush-1');
 place(u,0,0,Math.PI);place(w,0,-60,0);u.state='routing';u.morale=5;
 assert.equal(r.order('starherd-1',{kind:'move',x:0,z:200}),false,'routing, it hears nothing but a rally');
 assert.equal(r.order('starherd-1',{kind:'rally'}),false,'not with the enemy this near');
 place(w,0,-200,0);assert.equal(r.order('starherd-1',{kind:'rally'}),true);
});

test('fire reaches only so far, and only in front; high ground reaches further and hits harder; woods shelter, less from the Hush\'s lances',()=>{
 const shoot=({gap=60,facing=Math.PI,ground=FLAT,shooter='militia',target='walkers',targetAt=null}={})=>{
  const b=shooter==='lancers'?battle([target],[shooter],ground):battle([shooter],[target],ground);
  const s=b.state.units.find(u=>u.kind===shooter),t=b.state.units.find(u=>u.kind===target);
  place(s,0,0,shooter==='lancers'?0:facing);place(t,targetAt?targetAt.x:0,targetAt?targetAt.z:(shooter==='lancers'?gap:-gap),shooter==='lancers'?Math.PI:0);
  // Neither moves: each is told to hold and put back in its place every tick.
  const before=t.pool;for(let i=0;i<10;i++){for(const u of b.state.units){u.order={kind:'hold'};u.x=u===s?s.x:t.x;}b.step(.1);}
  return before-t.pool;};
 const near=shoot(),far=shoot({gap:B.KINDS.militia.range+10}),behind=shoot({facing:0});
 assert.ok(near>0);assert.equal(far,0,'out of range');assert.equal(behind,0,'not behind it');
 // On a hill, 20 up, a militia reaches a quarter further and hits a quarter harder.
 const hill={...FLAT,hills:[{x:0,z:0,r:30,h:20}]};
 assert.ok(shoot({ground:hill,gap:B.KINDS.militia.range*1.2})>0,'further from high ground');
 assert.ok(Math.abs(shoot({ground:hill,gap:60})/near-1.25)<.01,'harder from high ground');
 const woods={...FLAT,woods:[{x:0,z:-60,r:20}]};
 assert.ok(Math.abs(shoot({ground:woods})/near-B.HIT.woods)<.01,'woods shelter');
 const lanceOpen=shoot({shooter:'lancers',target:'militia'}),lanceWoods=shoot({shooter:'lancers',target:'militia',ground:{...FLAT,woods:[{x:0,z:60,r:20}]}});
 assert.ok(Math.abs(lanceWoods/lanceOpen-(1-(1-B.HIT.woods)/2))<.01,'a lance\'s light bends round half of it');
});

test('a blow from the flank hurts more than one from the front, from the rear more still, and a charge hits hardest at first',()=>{
 const blow=(from,charging=false)=>{
  const b=battle(['bulls'],['walkers']),bull=unit(b,'starherd-1'),w=unit(b,'hush-1');
  place(w,0,0,0);const a=[0,Math.PI/2,Math.PI][from];place(bull,Math.sin(a)*12,Math.cos(a)*12,a+Math.PI);
  w.morale=1e6;bull.morale=1e6;if(charging)b.order('starherd-1',{kind:'charge',target:'hush-1'});
  const before=w.pool;let t=0;while(t<3){for(const u of b.state.units)if(u.side==='hush')u.order={kind:'hold'};b.step(.1);t+=.1;w.x=0;w.z=0;w.facing=0;}
  return {lost:before-w.pool,events:b.state.events};};
 const front=blow(0).lost,flank=blow(1).lost,rear=blow(2).lost;
 assert.ok(front>0);assert.ok(Math.abs(flank/front-B.HIT.flank)<.15,'flank '+flank/front);assert.ok(Math.abs(rear/front-B.HIT.rear)<.15,'rear '+rear/front);
 // Charging home from 60 away, the bulls' impact triples what they deal while it lasts.
 const b=battle(['bulls'],['walkers']),bull=unit(b,'starherd-1'),w=unit(b,'hush-1');
 place(w,0,0,0);place(bull,0,60,Math.PI);w.morale=1e6;b.order('starherd-1',{kind:'charge',target:'hush-1'});
 const said=[];for(let i=0;i<60;i++){for(const u of b.state.units)if(u.side==='hush')u.order={kind:'hold'};b.step(.1);said.push(...b.state.events);if(said.some(e=>e.kind==='charge'))break;}
 assert.deepEqual(said.find(e=>e.kind==='charge'),{at:said.find(e=>e.kind==='charge').at,kind:'charge',unit:'starherd-1',target:'hush-1',from:'front'});
 assert.ok(bull.impactUntil>b.state.time);
});

test('losses and a flank shake a unit till it wavers and routs; a rout nearby shakes its friends; a routed unit runs, and rallies once clear',()=>{
 const b=battle(['militia','militia'],['walkers']),m=unit(b,'starherd-1'),friend=unit(b,'starherd-2'),w=unit(b,'hush-1');
 place(m,0,0,Math.PI);place(w,-20,0,Math.PI/2);place(friend,40,0,Math.PI);
 const seen=[];for(let i=0;i<400&&m.state!=='routing';i++){b.step(.1);seen.push(...b.state.events.map(e=>e.kind+':'+e.unit));}
 assert.ok(seen.indexOf('wavering:starherd-1')>=0&&seen.indexOf('wavering:starherd-1')<seen.indexOf('routing:starherd-1'),'wavers, then routs');
 const shaken=friend.morale;b.step(.1);assert.equal(friend.engaged,null);assert.ok(friend.morale<shaken,'a rout beside it shakes its friend');
 // Running, it goes towards its own edge, away from the enemy.
 const z0=m.z;for(let i=0;i<50;i++)b.step(.1);assert.ok(m.z>z0,'it runs for home');
 // Far from every enemy, a rally brings it back, wavering, at the rallied morale.
 // (A second unit stands firm, or one side all routed would end the battle.)
 const r=battle(['militia','militia'],['tower']),u=unit(r,'starherd-1');place(u,0,250,Math.PI);u.state='routing';u.morale=2;u.routed=true;
 assert.equal(r.order('starherd-1',{kind:'rally'}),true);const told=[];for(let i=0;i<120&&u.state==='routing';i++){r.step(.1);told.push(...r.state.events);}
 assert.equal(u.state,'wavering');assert.equal(u.morale,B.MORALE.rallied);assert.ok(told.some(e=>e.kind==='rallied'));
});

test('a river slows a crossing to a wade except at its ford, and woods slow a march',()=>{
 const ground={hills:[],woods:[{x:100,z:100,r:30}],river:{z:0,w:16,ford:{x:-100,w:40}}};
 const march=(x,z0)=>{const b=battle(['militia'],['tower'],ground),u=unit(b,'starherd-1');place(u,x,z0,Math.PI);
  b.order('starherd-1',{kind:'move',x,z:z0-200});b.step(.1);const a=u.z;b.step(.1);return a-u.z;};
 const open=march(0,150),river=march(0,4),ford=march(-100,4),woods=march(100,105);
 assert.ok(Math.abs(river/open-.4)<.01,'a wade '+river/open);assert.ok(Math.abs(ford-open)<.01,'the ford is dry');assert.ok(Math.abs(woods/open-.7)<.01);
});

test('every Hush unit routed or fallen wins the battle for points; at the end of time, the beacon\'s holder wins; and it pays points only',()=>{
 const b=battle(['militia'],['walkers','lancers']);
 for(const u of b.state.units)if(u.side==='hush'){u.state='routing';u.routed=true;u.scored=false;}
 unit(b,'hush-1').state='gone';b.step(.1);
 assert.equal(b.state.winner,'starherd');assert.ok(b.state.ended);assert.ok(b.state.events.some(e=>e.kind==='won'));
 assert.equal(b.state.points,B.POINTS.win);
 // Routing a unit pays its points once; destroying it after pays nothing more.
 const c=battle(['militia'],['walkers','walkers']),w=unit(c,'hush-1'),other=unit(c,'hush-2'),m=unit(c,'starherd-1');
 const hold=()=>{place(m,0,0,Math.PI);place(other,0,-290,0);other.order={kind:'hold'};m.morale=other.morale=1e6;};
 hold();place(w,0,-40,0);w.morale=1;c.step(.1);
 assert.equal(w.state,'routing');assert.equal(c.state.points,B.KINDS.walkers.points);
 w.pool=.001;for(let i=0;i<20&&w.state!=='gone';i++){hold();place(w,0,-40,0);c.step(.1);}
 assert.equal(w.state,'gone');assert.equal(c.state.points,B.KINDS.walkers.points,'paid once');assert.equal(c.state.ended,false,'the other walkers still stand');
 // A tower can't hold the field alone: with every Hush unit that can move routed or fallen, the Starherd have won,
 // though a side of towers alone stands till they fall.
 const d=battle(['militia'],['walkers','tower']);unit(d,'hush-1').morale=1;d.step(.1);
 assert.equal(d.state.winner,'starherd');assert.equal(d.state.points,B.KINDS.walkers.points+B.POINTS.win);
 const e=battle(['militia'],['tower']);e.step(.1);assert.equal(e.state.ended,false);
 // Time up: more of its soldiers on the beacon wins; a draw stays with the defenders, the Starherd.
 const draw=battle(['militia'],['walkers'],FLAT,1),dm=unit(draw,'starherd-1'),dw=unit(draw,'hush-1');
 while(!draw.state.ended){place(dm,0,30,Math.PI);place(dw,0,-30,0);dm.men=dw.men=7;dm.pool=7*B.KINDS.militia.hp;dw.pool=7*B.KINDS.walkers.hp;dm.morale=dw.morale=1e6;dm.order={kind:'hold'};draw.step(.1);}
 assert.equal(draw.state.winner,'starherd','a draw on the beacon');
 const t=battle(['militia'],['walkers'],FLAT,2),sh=unit(t,'starherd-1'),hw=unit(t,'hush-1');
 place(sh,0,30,Math.PI);place(hw,0,-30,0);sh.men=5;hw.men=20;
 for(const u of t.state.units)u.morale=1e6;const freeze=()=>{place(sh,0,30,Math.PI);place(hw,0,-30,0);sh.order={kind:'hold'};};
 while(!t.state.ended){freeze();t.step(.1);}
 assert.equal(t.state.winner,'hush');
 assert.deepEqual(Object.keys(t.state).sort(),['ended','events','ground','left','points','seconds','seed','time','units','winner']);
 // The rules read and send nothing, and keep nothing.
 const source=fs.readFileSync('static/keys/battle.js','utf8').replace(/\/\/.*$/gm,'');
 assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|document|Math\.random|Date\.now)\b/);
});

test('a Hush charge tells as the Starherd\'s does: its impact and its shock, whichever unit the rules come to first, and both when both charge',()=>{
 // Shard-walkers under their own plan run at a militia unit that holds.
 const b=battle(['militia'],['walkers']),m=unit(b,'starherd-1'),w=unit(b,'hush-1');place(m,0,0,Math.PI);place(w,0,-60,0);
 const before=m.morale,said=[];for(let i=0;i<100&&!said.some(e=>e.kind==='charge'||e.kind==='contact');i++){b.step(.1);said.push(...b.state.events);}
 const hit=said.find(e=>e.kind==='charge'||e.kind==='contact');
 assert.deepEqual({kind:hit.kind,unit:hit.unit,target:hit.target,from:hit.from},{kind:'charge',unit:'hush-1',target:'starherd-1',from:'front'});
 assert.ok(w.impactUntil>b.state.time,'the walkers have their impact');assert.ok(before-m.morale>=B.MORALE.shock,'and the militia are shaken by it');
 // Bulls and walkers running at each other: each has its impact.
 const c=battle(['bulls'],['walkers']),bull=unit(c,'starherd-1'),w2=unit(c,'hush-1');place(bull,0,60,Math.PI);place(w2,0,-60,0);
 c.order('starherd-1',{kind:'charge',target:'hush-1'});const both=[];for(let i=0;i<100&&!both.length;i++){c.step(.1);both.push(...c.state.events.filter(e=>e.kind==='charge'));}
 assert.deepEqual(both.map(e=>e.unit).sort(),['hush-1','starherd-1']);assert.ok(bull.impactUntil>c.state.time&&w2.impactUntil>c.state.time);
});

test('a unit told to attack turns to its target even when it\'s already in range, so it fires; the Hush\'s lancers turn on whoever is behind them',()=>{
 const b=battle(['militia'],['tower']),m=unit(b,'starherd-1'),t=unit(b,'hush-1');place(m,0,0,0);place(t,0,-50,0);m.morale=1e6;
 assert.equal(b.order('starherd-1',{kind:'attack',target:'hush-1'}),true);const before=t.pool;for(let i=0;i<100;i++)b.step(.1);
 assert.ok(Math.abs(Math.abs(m.facing)-Math.PI)<.05,'it faces the tower: '+m.facing);assert.ok(before-t.pool>1,'and has hit it: '+(before-t.pool));
 const c=battle(['rover'],['lancers']),r=unit(c,'starherd-1'),l=unit(c,'hush-1');place(l,0,0,0);place(r,0,-50,0);r.order={kind:'hold'};
 const whole=r.pool;for(let i=0;i<60;i++){place(r,0,-50,0);c.step(.1);}
 assert.ok(Math.abs(Math.abs(l.facing)-Math.PI)<.05,'the lancers have turned');assert.ok(r.pool<whole,'and fired');
});

test('the tower has no flank or rear, fires on whoever touches it, and never routs: it falls only when destroyed',()=>{
 const b=battle(['rover','militia'],['tower']),r=unit(b,'starherd-1'),t=unit(b,'hush-1');place(t,0,-240,0);place(r,0,-290,0);place(unit(b,'starherd-2'),200,290,Math.PI);
 b.order('starherd-1',{kind:'charge',target:'hush-1'});const whole=r.pool,said=[];
 for(let i=0;i<300&&r.state!=='gone'&&r.state!=='routing';i++){b.step(.1);said.push(...b.state.events);}
 assert.equal(said.find(e=>e.kind==='charge').from,'front','behind a tower is its front too');
 assert.ok(!said.some(e=>e.unit==='hush-1'&&(e.kind==='routing'||e.kind==='wavering')),'it never wavers or routs');
 assert.equal(t.state,'formed');assert.equal(b.state.points,0);assert.ok(whole-r.pool>5,'and it has gone on firing at the rover on it: '+(whole-r.pool));
 // Destroyed, it's gone, and pays its points.
 t.pool=.001;const m=unit(b,'starherd-2');for(let i=0;i<50&&t.state!=='gone';i++){place(m,0,-200,Math.PI);m.state='formed';m.morale=1e6;m.order={kind:'hold'};b.step(.1);}
 assert.equal(t.state,'gone');assert.equal(b.state.points,B.KINDS.tower.points+B.POINTS.win);
});

test('hit from the front and the rear at once, a unit is shaken as from the rear, whatever order its attackers are listed in',()=>{
 const shaken=order=>{const b=battle(order,['walkers']),w=unit(b,'hush-1'),mi=b.state.units.find(u=>u.kind==='militia'),bu=b.state.units.find(u=>u.kind==='bulls');
  const set=()=>{place(w,0,0,0);place(mi,0,12,Math.PI);place(bu,0,-12,0);for(const u of b.state.units){u.order={kind:'hold'};if(u!==w){u.morale=1e6;u.men=B.KINDS[u.kind].men;u.pool=u.men*B.KINDS[u.kind].hp;}}};
  set();const before=w.morale;for(let i=0;i<10;i++){b.step(.1);set();}return before-w.morale;};
 const a=shaken(['militia','bulls']),c=shaken(['bulls','militia']);
 assert.ok(Math.abs(a-c)<1e-9,a+' against '+c);assert.ok(a>B.MORALE.rear*.9,'the rear blow tells: '+a);
});

test('a unit in a fight takes only a retreat or a hold: a retreat breaks it off at a cost, says so, and it gets clear',()=>{
 const b=battle(['militia','militia'],['walkers']),m=unit(b,'starherd-1'),w=unit(b,'hush-1');place(m,0,0,Math.PI);place(w,0,-14,0);place(unit(b,'starherd-2'),200,290,Math.PI);
 m.morale=1e6;b.step(.1);assert.equal(m.engaged,'hush-1');
 assert.equal(b.order('starherd-1',{kind:'move',x:0,z:200}),false);assert.equal(b.order('starherd-1',{kind:'charge',target:'hush-1'}),false);
 assert.equal(b.order('starherd-1',{kind:'hold'}),true);
 m.morale=70;const z0=m.z;assert.equal(b.order('starherd-1',{kind:'retreat'}),true);
 assert.equal(m.engaged,null);assert.equal(w.engaged,null);assert.equal(m.morale,70-B.MORALE.breakOff);
 b.step(.1);assert.deepEqual(b.state.events.filter(e=>e.kind==='broke').map(e=>e.unit),['starherd-1']);
 for(let i=0;i<29;i++){b.step(.1);assert.equal(m.engaged,null,'not caught again while it breaks off');}
 assert.ok(m.z-z0>20,'it has fallen back: '+(m.z-z0));
 // The walkers it broke from re-form before they follow, so it has got clear of them; and when they catch it, faster
 // as they are, it's a plain meeting, never a charge into its back.
 assert.ok(Math.hypot(m.x-w.x,m.z-w.z)>30,'clear of the walkers: '+Math.hypot(m.x-w.x,m.z-w.z));
 const caught=[];for(let i=0;i<200&&!caught.length;i++){m.morale=70;b.step(.1);caught.push(...b.state.events.filter(e=>e.kind==='charge'||e.kind==='contact'));}
 assert.deepEqual(caught.map(e=>[e.kind,e.unit==='hush-1'||e.target==='hush-1']),[['contact',true]]);
 // Falling back was worth it: left to fight where it stood, the same unit is worse off by the time the walkers are on it again.
 const stay=battle(['militia','militia'],['walkers']),sm=unit(stay,'starherd-1');place(sm,0,0,Math.PI);place(unit(stay,'hush-1'),0,-14,0);place(unit(stay,'starherd-2'),200,290,Math.PI);
 const run=battle(['militia','militia'],['walkers']),rm=unit(run,'starherd-1');place(rm,0,0,Math.PI);place(unit(run,'hush-1'),0,-14,0);place(unit(run,'starherd-2'),200,290,Math.PI);
 for(let i=0;i<20;i++){stay.step(.1);run.step(.1);}assert.equal(run.order('starherd-1',{kind:'retreat'}),true);
 for(let i=0;i<50;i++){stay.step(.1);run.step(.1);}
 assert.ok(rm.pool>sm.pool,'more of it left: '+rm.pool+' against '+sm.pool);assert.notEqual(rm.state,'routing');
 // A unit in a fight turns, slowly, to face whoever it's fighting.
 const c=battle(['militia'],['walkers']),u=unit(c,'starherd-1'),v=unit(c,'hush-1');place(u,0,0,0);place(v,0,-12,0);u.morale=v.morale=1e6;
 for(let i=0;i<100;i++){c.step(.1);u.morale=v.morale=1e6;}assert.ok(Math.abs(Math.abs(u.facing)-Math.PI)<.05,'it has turned about: '+u.facing);
 // A charge at a unit that's gone is refused.
 v.state='gone';assert.equal(c.order('starherd-1',{kind:'charge',target:'hush-1'}),false);
});

test('morale never shows below nothing, an army of no one can\'t win, a line-up that isn\'t one says so, and a battle always has an end',()=>{
 for(const seed of [1,2,3]){const b=B.createBattle({seed});while(!b.state.ended){b.step(1);for(const u of b.view().units)assert.ok(u.morale>=0,seed+' '+u.id+' '+u.morale);
  for(const u of b.state.units)assert.ok(u.morale>=0&&Number.isFinite(u.morale));}}
 const none=battle([],[]);none.step(.1);assert.equal(none.state.winner,'hush');assert.equal(none.state.points,0);
 const walkover=battle([],['walkers']);walkover.step(.1);assert.equal(walkover.state.winner,'hush');
 assert.throws(()=>B.createBattle({lineup:'huge'}),/Not a line-up: huge/);
 for(const seconds of [NaN,Infinity,0,-5,'soon'])assert.equal(B.createBattle({seconds}).state.seconds,B.SECONDS,String(seconds));
});

test('a charge needs a real run-in: a unit that only steps into its enemy meets it, and hits no harder for it',()=>{
 const b=battle(['bulls'],['walkers']),bull=unit(b,'starherd-1'),w=unit(b,'hush-1');place(w,0,0,0);place(bull,0,20,Math.PI);w.morale=1e6;
 b.order('starherd-1',{kind:'charge',target:'hush-1'});const said=[];
 for(let i=0;i<30&&!said.length;i++){for(const u of b.state.units)if(u.side==='hush')u.order={kind:'hold'};b.step(.1);said.push(...b.state.events.filter(e=>e.kind==='charge'||e.kind==='contact'));}
 assert.equal(said[0].kind,'contact');assert.equal(bull.impactUntil,-1);
});

test('being spared a charge lasts only while a unit breaks away: later, the same walkers charge it like anyone, and a unit standing where it stopped strikes no charge',()=>{
 const meet=broke=>{const b=battle(['militia','militia'],['walkers']),m=unit(b,'starherd-1'),w=unit(b,'hush-1');place(unit(b,'starherd-2'),200,290,Math.PI);
  if(broke){place(m,0,0,Math.PI);place(w,0,-14,0);m.morale=w.morale=1e6;b.step(.1);assert.equal(b.order('starherd-1',{kind:'retreat'}),true);
   // Long after: both back at full strength and apart, the walkers kept still meanwhile.
   for(let i=0;i<100;i++){place(w,0,-250,0);w.heldUntil=1e9;b.step(.1);}w.heldUntil=-1;}
  place(m,0,0,0);place(w,0,-60,0);m.morale=70;m.men=20;m.pool=20;w.morale=85;assert.equal(b.order('starherd-1',{kind:'retreat'}),true);
  const said=[];for(let i=0;i<100&&!said.length;i++){b.step(.1);said.push(...b.state.events.filter(e=>e.kind==='charge'||e.kind==='contact'));}
  return said[0];};
 const fresh=meet(false),later=meet(true);
 assert.deepEqual([fresh.kind,fresh.unit,fresh.from],['charge','hush-1','rear']);
 assert.deepEqual([later.kind,later.unit,later.from],['charge','hush-1','rear'],'no stale mercy');
 // Nor does mercy outlast its time when no order comes and nobody meets: 20 seconds on, it's gone.
 const t=battle(['militia','militia'],['walkers']),tm=unit(t,'starherd-1'),tw=unit(t,'hush-1');place(unit(t,'starherd-2'),200,290,Math.PI);
 place(tm,0,0,Math.PI);place(tw,0,-14,0);tm.morale=tw.morale=1e6;t.step(.1);t.order('starherd-1',{kind:'retreat'});
 for(let i=0;i<210;i++){place(tw,0,-250,0);tw.heldUntil=1e9;t.step(.1);}tw.heldUntil=-1;place(tm,0,0,0);place(tw,0,-60,0);tm.morale=70;
 const after=[];for(let i=0;i<100&&!after.length;i++){t.step(.1);after.push(...t.state.events.filter(e=>e.kind==='charge'||e.kind==='contact'));}
 assert.equal(after[0].kind,'charge');
 // Bulls that charge a unit already running reach where it is and stand there: standing, they aren't charging, and
 // have no run-in to strike with if another enemy walks into them.
 const b=battle(['bulls'],['walkers','walkers']),bull=unit(b,'starherd-1'),a=unit(b,'hush-1'),c=unit(b,'hush-2');
 const set=()=>{place(a,0,0,0);a.state='routing';a.routed=true;a.morale=1;place(c,200,-290,0);c.heldUntil=1e9;bull.morale=1e6;};
 place(bull,0,60,Math.PI);set();b.order('starherd-1',{kind:'charge',target:'hush-1'});
 let most=0;for(let i=0;i<40;i++){set();b.step(.1);most=Math.max(most,bull.ran);}
 assert.ok(most>20,'it ran in: '+most);assert.equal(bull.engaged,null);assert.equal(bull.ran,0);assert.equal(bull.charging,false);
});
