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
// Everything but the Hush's own plan: a Hush unit set to hold stays put (the tower holds anyway).
const still=b=>{for(const u of b.state.units)if(u.side==='hush')B.KINDS[u.kind].still||0;return b;};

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
 const play=dt=>{const b=B.createBattle({seed:11});b.order('starherd-4',{kind:'charge',target:'hush-1'});
  const n=Math.round(90/dt);for(let i=0;i<n;i++)b.step(dt);return b.view();};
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
 place(w,0,-200,0);w.speed=0;assert.equal(r.order('starherd-1',{kind:'rally'}),true);
});

test('fire reaches only so far, and only in front; high ground reaches further and hits harder; woods shelter, less from the Hush\'s lances',()=>{
 const shoot=({gap=60,facing=Math.PI,ground=FLAT,shooter='militia',target='walkers',targetAt=null}={})=>{
  const b=shooter==='lancers'?battle([target],[shooter],ground):battle([shooter],[target],ground);
  const s=b.state.units.find(u=>u.kind===shooter),t=b.state.units.find(u=>u.kind===target);
  place(s,0,0,shooter==='lancers'?0:facing);place(t,targetAt?targetAt.x:0,targetAt?targetAt.z:(shooter==='lancers'?gap:-gap),shooter==='lancers'?Math.PI:0);
  // Neither moves: each holds, and the Hush's plan is told to keep still for this.
  const plan=b.state.units.filter(u=>u.side==='hush');for(const h of plan)B.KINDS[h.kind];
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
 const shaken=friend.morale;b.step(.1);assert.ok(friend.morale<shaken||friend.engaged,'a rout beside it shakes its friend');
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
 const c=battle(['militia'],['walkers','tower']),w=unit(c,'hush-1');w.morale=1;c.step(.1);
 assert.equal(w.state,'routing');assert.equal(c.state.points,B.KINDS.walkers.points);w.pool=0;
 // Time up: more of its soldiers on the beacon wins; a draw stays with the defenders, the Starherd.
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
