// Wildwake, milestone 1, step 4 (docs/WILDWAKE.md, "The Long Haul"): the home's freighter. It drifts at home, laid
// out from the home's coin id alone, so it's the same freighter every run. Its six seams stay open once cracked, across
// runs, and the last one frees the heat shield. Pure: the layout (static/keys/missions.js), the run (static/keys/fight.js)
// and the record kept on the device (static/keys/home.js).
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js'),Missions=require('./static/keys/missions.js');
const Home=require('./static/keys/home.js');

const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
// A labelled, made-up snapshot: the core is stormy, Elthera breezy, Harbren a quiet port, Sunmere a tempest, Brindle
// uncharted, Dellin calm and Orrin severe.
const snapshot=()=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),coin('sunmere',4,-25,'starherd-reach'),
  coin('brindle',5,null,'starherd-reach'),coin('dellin',6,.5,'glass-verge'),coin('orrin',7,15,'glass-verge')]});
const galaxyOf=seed=>World.build(snapshot(),seed);
const indexOf=(g,id)=>g.systems.findIndex(s=>s.id===id);
const runAt=(id,haul,seed=77,gseed=5)=>{const galaxy=galaxyOf(gseed);return Fight.createRun({galaxy,seed,at:indexOf(galaxy,id),haul});};
const unit=v=>{const d=Math.hypot(v.x,v.y,v.z)||1;return {x:v.x/d,y:v.y/d,z:v.z/d};};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const along=(p,d,k)=>({x:p.x+d.x*k,y:p.y+d.y*k,z:p.z+d.z*k});
const face=(s,p)=>{const dx=p.x-s.x,dy=p.y-s.y,dz=p.z-s.z,d=Math.hypot(dx,dy,dz)||1;
 s.yaw=Math.atan2(dx,-dz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(dy/d)));return d;};
// Hold the ship still off a seam, out from its face, facing it, and shoot till it cracks. The events of each step are
// gathered.
function crack(run,seam,events=[]){
 const s=run.state.flight.ship;
 for(let t=0;t<5&&!seam.cracked;t+=.016){Object.assign(s,along(seam,{x:seam.nx,y:seam.ny,z:seam.nz},30),{vx:0,vy:0,vz:0,speed:0});face(s,seam);
  run.step(.016,{fire:true});events.push(...run.state.events);}
 assert.ok(seam.cracked,'seam '+seam.id+' cracked');return events;
}
// Catch every loose pod by flying into it, the bears sent away.
function catchAll(run,events=[]){
 const f=run.state.fight,s=run.state.flight.ship;
 for(let i=0;i<4000&&run.state.fight===f;i++){
  f.bears.length=0;const p=f.pods.find(q=>!q.got&&!q.lost&&q.carried===null);if(!p)break;
  Object.assign(s,{x:p.x,y:p.y+1,z:p.z,vx:0,vy:0,vz:0,speed:0});run.step(.016,{});events.push(...run.state.events);
 }
 return events;
}

test('the Long Haul is laid out from the home\'s id alone: the same freighter whatever the run, six seams on its flanks, one pod behind each and one of them rare',()=>{
 const g=galaxyOf(5),sys=g.systems[indexOf(g,'dellin')];
 const a=Missions.longHaul(sys,g.systems),b=Missions.longHaul(sys,g.systems);
 assert.deepEqual(a,b);
 // Another galaxy round the same coin lays it out the same way round its world, as the layout is the world's own.
 const other=galaxyOf(91),there=Missions.longHaul(other.systems[indexOf(other,'dellin')],other.systems);
 assert.deepEqual(there.seams.map(s=>[s.id,s.at,s.angle]),a.seams.map(s=>[s.id,s.at,s.angle]));
 assert.equal(a.seams.length,Missions.MISSIONS.haul.seams);assert.equal(a.seams.length,6);
 assert.equal(a.pods,6);assert.deepEqual(a.seams.map(s=>s.pods.length),[1,1,1,1,1,1]);
 assert.equal(a.seams.flatMap(s=>s.pods).filter(p=>p.rare).length,1);
 // Never on the stern, and no two seams in the same place: where a section has two, they're on its two flanks.
 const W=Missions.WRECK,stern=(0-(W.hull-1)/2)*W.spacing;
 assert.ok(a.seams.every(s=>s.at!==stern));
 const places=a.seams.map(s=>s.at+':'+(Math.sin(s.angle)>0?'r':'l'));assert.equal(new Set(places).size,6);
 // Never so near the top or the bottom that the ship would climb or dive past its limit to face one.
 assert.ok(a.seams.every(s=>Math.abs(Math.cos(s.angle))<Math.cos(.5*Math.PI-W.flank)+1e-9));
 // Each seam takes more hits than a run's wreck, and it hangs clear of every star.
 assert.ok(a.seams.every(s=>s.hits===Missions.MISSIONS.haul.hits));
 assert.ok(g.systems.every(o=>dist(a,o)>World.starRadius(o)+W.clear));
});

test('only home offers the Long Haul, first on its board, even a quiet port; never once it\'s done, or with no home in this galaxy',()=>{
 const g=galaxyOf(5),sys=id=>g.systems[indexOf(g,id)];
 assert.deepEqual(Missions.offers(sys('dellin'),{haul:'dellin'}),['haul','salvage','recon','land']);
 assert.deepEqual(Missions.offers(sys('dellin'),{}),['salvage','recon','land']);
 // A quiet port offers nothing else, but a home there still has its freighter.
 assert.deepEqual(Missions.offers(sys('harbren'),{haul:'harbren'}),['haul']);
 assert.deepEqual(Missions.offers(sys('elthera'),{haul:'dellin'}),['defend','salvage','recon','land']);
 assert.deepEqual(Missions.offers(sys('dellin'),{haul:'dellin',done:{'haul:dellin':true}}),['salvage','recon','land']);
 // A run with a home freighter offers it at home; one whose freighter is free already, or with none, doesn't.
 assert.deepEqual(runAt('dellin',{id:'dellin',open:[],done:false}).state.offers,['haul','salvage','recon','land']);
 assert.deepEqual(runAt('dellin',{id:'dellin',open:[0,1,2,3,4,5],done:true}).state.offers,['salvage','recon','land']);
 assert.deepEqual(runAt('dellin',null).state.offers,['salvage','recon','land']);
 assert.deepEqual(runAt('dellin',undefined).state.offers,['salvage','recon','land']);
});

test('a seam cracked stays open: the run says which seams are open, and the next run starts with them open and nothing behind them',()=>{
 const run=runAt('dellin',{id:'dellin',open:[],done:false}),r=run.state;
 assert.equal(run.take('haul'),true);const f=r.fight;f.bears.length=0;
 assert.equal(f.kind,'salvage');assert.equal(f.haul,true);
 assert.deepEqual(r.events.find(e=>e.kind==='mission'),{kind:'mission',mission:'haul',system:indexOf(r.flight.galaxy,'dellin'),level:0,flavour:f.flavour,
  seams:6,open:0,pods:6,bears:undefined,waves:undefined});
 assert.deepEqual([f.seams.length,f.cracked,f.total],[6,0,6]);
 const first=crack(run,f.seams[2]);
 assert.deepEqual(first.filter(e=>e.kind==='haul'),[{kind:'haul',seam:2,open:[2]}]);
 const second=crack(run,f.seams[4]);
 assert.deepEqual(second.filter(e=>e.kind==='haul'),[{kind:'haul',seam:4,open:[2,4]}]);
 assert.deepEqual(r.haul,{id:'dellin',open:[2,4],done:false});
 // Another run, from another seed, starts with those two open, sealing nothing.
 const again=runAt('dellin',{id:'dellin',open:[2,4],done:false},12345,5),a=again.state;
 assert.equal(again.take('haul'),true);const g=a.fight;
 assert.deepEqual(g.seams.filter(s=>s.cracked).map(s=>s.id),[2,4]);assert.ok(g.seams.filter(s=>s.cracked).every(s=>s.left===0&&s.pods.length===0));
 assert.deepEqual([g.cracked,g.total],[2,4]);
 assert.deepEqual(a.events.find(e=>e.kind==='mission').seams,4);assert.equal(a.events.find(e=>e.kind==='mission').open,2);
 // The open seams the run is given are only ever the freighter's own: anything else is left out.
 assert.deepEqual(runAt('dellin',{id:'dellin',open:[4,4,2,9,-1,'x',1.5],done:false}).state.haul,{id:'dellin',open:[2,4],done:false});
});

test('the last seam frees the heat shield, once; the salvage is then done as any salvage is, and the Long Haul isn\'t offered again',()=>{
 const run=runAt('dellin',{id:'dellin',open:[0,1,3,5],done:false}),r=run.state;run.take('haul');const f=r.fight;f.bears.length=0;
 const events=crack(run,f.seams.find(s=>s.id===2));
 assert.equal(events.filter(e=>e.kind==='freed').length,0);
 crack(run,f.seams.find(s=>s.id===4),events);
 assert.deepEqual(events.filter(e=>e.kind==='freed'),[{kind:'freed',part:'heat_shield'}]);
 assert.deepEqual(r.haul,{id:'dellin',open:[0,1,2,3,4,5],done:true});
 catchAll(run,events);
 const done=events.find(e=>e.kind==='done');
 // Points as a salvage at the same storm level: its reward shared by the pods caught, plus the pods themselves.
 assert.deepEqual(done,{kind:'done',mission:'haul',points:Missions.MISSIONS.haul.reward,got:2,total:2});
 assert.equal(r.done['haul:dellin'],true);assert.ok(!r.offers.includes('haul'));assert.ok(r.offers.includes('salvage'));
 // A salvage at home is its own mission, still on offer, and done apart from the Long Haul.
 assert.equal(r.done['salvage:dellin'],undefined);
});

test('a Long Haul the bears take every pod from has failed, but its seams are all open, so the heat shield is still free and the freighter is empty',()=>{
 const run=runAt('dellin',{id:'dellin',open:[0,1,2,3,5],done:false}),r=run.state;run.take('haul');const f=r.fight,[bear]=f.bears;f.bears.length=0;
 assert.ok(bear,'the freighter has bears scavenging it');
 const events=[];crack(run,f.seams.find(s=>s.id===4),events);
 assert.deepEqual(events.filter(e=>e.kind==='freed'),[{kind:'freed',part:'heat_shield'}]);
 // Every loose pod is carried clean away by a bear, the ship well above the wreck.
 const s=r.flight.ship;Object.assign(s,along(f.wreck,f.wreck.up,90),{vx:0,vy:0,vz:0,speed:0});
 f.pods.forEach((p,i)=>{const out=unit({x:p.x-f.world.x,y:p.y-f.world.y,z:p.z-f.world.z}),b={...bear,id:900+i,cargo:p.id,...along(f.world,out,149.5),vx:out.x*10,vy:out.y*10,vz:out.z*10};
  Object.assign(b,{fx:b.x,fy:b.y,fz:b.z});p.carried=b.id;f.bears.push(b);});
 for(let i=0;i<40&&r.fight;i++){run.step(.016,{});events.push(...r.events);}
 assert.equal(r.fight,null);
 assert.deepEqual(events.find(e=>e.kind==='failed'),{kind:'failed',mission:'haul'});
 assert.deepEqual(r.haul,{id:'dellin',open:[0,1,2,3,4,5],done:true});assert.equal(r.done['haul:dellin'],false);assert.ok(!r.offers.includes('haul'));
});

test('the home record keeps the freighter: the seams open, and once it\'s free, the heat shield; a broken record reads as the nearest whole one',()=>{
 const g=galaxyOf(5),practice=World.practice(5);
 let r=Home.choose(Home.fresh(),g,'dellin',Date.UTC(2026,10,6));
 assert.deepEqual(Home.haulFor(r,g),{id:'dellin',open:[],done:false});
 // No home, a home this galaxy hasn't got, or a practice galaxy: no freighter.
 assert.equal(Home.haulFor(Home.fresh(),g),null);
 assert.equal(Home.haulFor(Home.read(JSON.stringify({home:{id:'gonecoin',name:'Gone'}})),g),null);
 assert.equal(Home.haulFor(Home.choose(Home.fresh(),practice,Home.choices(practice)[0].id),practice),null);
 r=Home.crack(r,3);r=Home.crack(r,1);r=Home.crack(r,3);r=Home.crack(r,7);r=Home.crack(r,'2');
 assert.deepEqual(r.freighter,{seams_open:[1,3],done:false});assert.deepEqual(r.components,[]);
 r=Home.free(r);assert.deepEqual(r.freighter,{seams_open:[0,1,2,3,4,5],done:true});assert.deepEqual(r.components,['heat_shield']);
 assert.equal(Home.free(r).components.length,1);
 assert.equal(Home.haulFor(r,g).done,true);
 // Kept and read back whole.
 assert.deepEqual(Home.read(Home.write(r)),r);
 // Edited or broken parts read as the nearest whole record.
 const bad=Home.read(JSON.stringify({home:{id:'dellin'},freighter:{seams_open:[5,'1',2,2,-3,99,null],done:'yes'},components:['heat_shield','HEAT SHIELD',4,'heat_shield']}));
 assert.deepEqual(bad.freighter,{seams_open:[2,5],done:false});assert.deepEqual(bad.components,['heat_shield']);
 assert.deepEqual(Home.read('{').freighter,{seams_open:[],done:false});
 // The freighter's seams number the same as the layout's.
 assert.equal(Home.SEAMS,Missions.MISSIONS.haul.seams);
});

// Codex on #417: a home whose move can't be read has no weather, and a mission there can't be laid out. Missing
// evidence means waiting (rule 3): the Long Haul isn't offered till its weather is known again, and taking it is refused.
test('a home whose weather can\'t be read waits: no Long Haul on its board, and taking it is refused, till the market says how it moved',()=>{
 const g=galaxyOf(5),home=indexOf(g,'dellin');
 const unread=World.shift(g,{...snapshot(),coins:snapshot().coins.map(c=>c.id==='dellin'?{...c,change_24h:null}:c)}).galaxy;
 assert.equal(unread.systems[home].storm,null);
 assert.deepEqual(Missions.offers(unread.systems[home],{haul:'dellin'}),[]);
 const gone=World.shift(g,{...snapshot(),coins:snapshot().coins.filter(c=>c.id!=='dellin')}).galaxy;
 assert.deepEqual(Missions.offers(gone.systems[home],{haul:'dellin'}),[]);
 const run=Fight.createRun({galaxy:unread,seed:3,at:home,haul:{id:'dellin',open:[]}});
 assert.deepEqual(run.state.offers,[]);assert.equal(run.take('haul'),false);assert.equal(run.state.fight,null);
 // Read again, it's back.
 assert.deepEqual(Missions.offers(galaxyOf(5).systems[home],{haul:'dellin'}),['haul','salvage','recon','land']);
});
