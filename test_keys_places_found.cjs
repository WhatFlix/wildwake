'use strict';
// Finding a world's places on foot (static/keys/places.js, static/keys/fight.js; docs/WILDWAKE.md, "Wildwake,
// milestone 2: a world to walk"): walked up to, a place is found, once, and kept for the run; the waymark is seen from
// within the haze. Made-up snapshots only.
const test=require('node:test'),assert=require('node:assert/strict'),H=require('./static/keys/home.js');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Fight=require('./static/keys/fight.js'),
 Ground=require('./static/keys/ground.js'),Places=require('./static/keys/places.js');
const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
function snapshot(sign=1){
 return {fetched_at:'2026-11-11T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
  coins:[coin('corvane',1,sign*7,null),coin('elthera',2,sign*-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),
   coin('sunmere',4,sign*-25,'starherd-reach'),coin('dellin',6,sign*.5,'glass-verge')]};
}
const at=(run,id)=>run.state.flight.galaxy.systems.findIndex(s=>s.id===id);
function goTo(run,index){
 const g=run.state.flight.galaxy,from=run.state.flight.system,prev=new Map([[from,null]]),todo=[from];
 while(todo.length){const i=todo.shift();for(const n of World.neighbours(g,i))if(!prev.has(n)){prev.set(n,i);todo.push(n);}}
 const path=[];for(let i=index;i!==from;i=prev.get(i))path.unshift(i);
 for(const hop of path){assert.equal(run.target(hop),true);assert.equal(run.jump(),true);for(let k=0;k<400&&run.state.flight.jump;k++)run.step(.016,{});}
}
function throughBeacon(run,dt=.016){
 const f=run.state.fight,b=f.beacon,s=run.state.flight.ship;
 Object.assign(s,{x:b.x+b.nx*12,y:b.y+b.ny*12,z:b.z+b.nz*12,vx:-b.nx*60,vy:-b.ny*60,vz:-b.nz*60});
 s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(-b.ny)));
 for(let i=0;i<200&&f.phase==='beacon';i++)run.step(dt,{thrust:true});
 assert.equal(f.phase,'down');
}
// Out on foot on a world, with no bears coming, no lightning and no wind.
function landed(id,{sign=1,places,practice=false,now=Date.parse('2026-11-11T12:00:00Z'),work}={}){
 const galaxy=World.build(snapshot(sign),5);if(practice)galaxy.practice=true;
 const run=Fight.createRun({galaxy,seed:77,places,now,work}),r=run.state;goTo(run,at(run,id));assert.equal(run.take('land'),true);throughBeacon(run);
 const events=[];for(let i=0;i<1000&&!events.some(e=>e.kind==='out');i++){run.step(1/60,{});events.push(...r.events);}
 const f=r.fight;assert.equal(f.phase,'ground');f.nextStrike=null;f.weather.push=0;f.pack.next=Infinity;
 return {run,f,out:events.find(e=>e.kind==='out')};
}
// The pilot set down this far from a place, facing it, then walked straight at it for this long.
function walkTo(run,p,from,seconds){
 const f=run.state.fight,w=f.walker,a=Math.atan2(p.x,-p.z)+.3,x=p.x-Math.sin(a)*from,z=p.z+Math.cos(a)*from;
 Object.assign(w,{x,z,y:Ground.height(f.valley,x,z),vx:0,vy:0,vz:0,ground:true,yaw:Math.atan2(p.x-x,-(p.z-z)),away:true});
 const events=[];for(let t=0;t<seconds;t+=1/60){run.step(1/60,{thrust:true});events.push(...run.state.events.map(e=>({...e,at:run.state.time,d:Math.hypot(w.x-p.x,w.z-p.z)})));}
 return events;
}

test('a landing lays out its world\'s places, the same whichever way the coin moved, none found yet',()=>{
 const {f,out}=landed('dellin'),{f:g}=landed('dellin',{sign:-1});
 assert.deepEqual(f.places,Places.placesOf(f.valley));assert.deepEqual(g.places,f.places);
 assert.equal(f.placesFound.size,0);assert.equal(f.waymarkSeen,false);
 assert.equal(out.world,'dellin');assert.equal(out.practice,false);
});

test('a place walked up to is found the moment the pilot comes within 14 metres, once, and counts the world\'s found',()=>{
 const {run,f}=landed('dellin'),p=f.places.find(q=>q.kind==='vein');
 let events=walkTo(run,p,22,3);
 const found=events.filter(e=>e.kind==='place');
 assert.equal(found.length,1);
 assert.deepEqual({...found[0],at:undefined,d:undefined},{kind:'place',world:'dellin',name:'dellin',ready:true,practice:false,id:p.id,place:'vein',found:1,total:f.places.length,at:undefined,d:undefined});
 // Found as the pilot crosses 14 metres, within a step's walk.
 assert.ok(found[0].d<=Places.FIND+1e-9&&found[0].d>Places.FIND-Ground.WALK.speed/60-1e-6,'found at '+found[0].d);
 assert.deepEqual(run.state.places.dellin.found,[p.id]);
 // Walked up to again, it isn't found again.
 events=walkTo(run,p,22,3);assert.equal(events.filter(e=>e.kind==='place').length,0);
 // A second place counts on.
 const q=f.places.find(x=>x.kind==='ruin');events=walkTo(run,q,20,3);
 assert.deepEqual(events.filter(e=>e.kind==='place').map(e=>[e.id,e.found]),[[q.id,2]]);
});

test('the waymark is seen once it\'s within the haze, and found when walked up to; found, it\'s seen',()=>{
 const {run,f}=landed('dellin'),way=f.places.find(p=>p.kind==='waymark');
 let events=walkTo(run,way,Places.SEE+3,1);
 const seen=events.filter(e=>e.kind==='waymark');
 assert.equal(seen.length,1);assert.deepEqual({kind:seen[0].kind,world:seen[0].world,practice:seen[0].practice},{kind:'waymark',world:'dellin',practice:false});
 assert.ok(seen[0].d<=Places.SEE);assert.equal(run.state.places.dellin.seen,true);
 events=walkTo(run,way,Places.SEE-50,1);assert.equal(events.filter(e=>e.kind==='waymark').length,0);
 const other=landed('elthera'),w2=other.f.places.find(p=>p.kind==='waymark');
 events=walkTo(other.run,w2,20,3);
 // Set down within the haze of it, it's seen at once, then found; only once each.
 assert.deepEqual(events.filter(e=>e.kind==='place'||e.kind==='waymark').map(e=>e.kind),['waymark','place']);
 assert.equal(other.f.waymarkSeen,true);assert.deepEqual(other.run.state.places.elthera,{found:['waymark'],seen:true,dug:{},cut:{}});
});

test('places found before come into the run as found, and a practice galaxy\'s finds say so',()=>{
 const {run,f}=landed('dellin',{places:{dellin:{found:['vein1','waymark','nonsense']},'Bad id!':{found:['ruin']}}});
 assert.deepEqual([...f.placesFound],['vein1','waymark']);assert.equal(f.waymarkSeen,true);
 assert.deepEqual(Object.keys(run.state.places),['dellin']);assert.deepEqual(run.state.places.dellin,{found:['vein1','waymark'],seen:false,dug:{},cut:{}});
 assert.equal(walkTo(run,f.places.find(p=>p.id==='vein1'),22,3).filter(e=>e.kind==='place').length,0);
 const practice=landed('dellin',{practice:true}),p=practice.f.places.find(q=>q.kind==='wreck');
 assert.equal(practice.out.practice,true);
 assert.deepEqual(walkTo(practice.run,p,22,3).filter(e=>e.kind==='place').map(e=>e.practice),[true]);
});

// Set down 3 metres from a place, facing it, and Fire held for this long: what the cutter did.
function cutAt(run,p,seconds=1.3){
 const f=run.state.fight,w=f.walker,a=Math.atan2(p.x,-p.z),x=p.x-Math.sin(a)*3,z=p.z+Math.cos(a)*3;
 Object.assign(w,{x,z,y:Ground.groundAt(f.valley,x,z),vx:0,vy:0,vz:0,ground:true,yaw:Math.atan2(p.x-x,-(p.z-z)),pitch:0,away:true,cut:null});
 const events=[];for(let t=0;t<seconds;t+=1/60){run.step(1/60,{fire:true});events.push(...run.state.events);}
 return events;
}
const HOUR=3600e3,NOW=Date.parse('2026-11-11T12:00:00Z');

test('a vein is dug with the cutter held on it a second: 4 of the world\'s own resource, then nothing more for 20 hours',()=>{
 const {run,f}=landed('dellin'),p=f.places.find(q=>q.kind==='vein');
 let events=cutAt(run,p);
 assert.deepEqual(events.filter(e=>e.kind==='vein'),[{kind:'vein',world:'dellin',practice:false,id:p.id,got:4}]);
 assert.ok(Date.parse(run.state.places.dellin.dug[p.id])>=NOW);
 // Held on it again, nothing: it's spent till it grows back.
 events=cutAt(run,p);assert.equal(events.filter(e=>e.kind==='vein').length,0);
 // Dug 19 hours before the run began, it's still spent; 20 hours before, it gives again.
 for(const [ago,gives] of [[19,0],[20,1]]){
  const again=landed('dellin',{places:{dellin:{found:[p.id],dug:{[p.id]:new Date(NOW-ago*HOUR).toISOString()}}}});
  assert.equal(cutAt(again.run,again.f.places.find(q=>q.id===p.id)).filter(e=>e.kind==='vein').length,gives,ago+' hours');
 }
});

test('a wreck is cut open for 2 parts in the run\'s hold, then nothing more for 20 hours; a practice world\'s wrecks are cut, its veins aren\'t dug',()=>{
 const {run,f}=landed('dellin'),p=f.places.find(q=>q.kind==='wreck'),before=run.state.salvage.parts;
 let events=cutAt(run,p);
 assert.deepEqual(events.filter(e=>e.kind==='wreck'),[{kind:'wreck',world:'dellin',practice:false,id:p.id,parts:2}]);
 assert.equal(run.state.salvage.parts,before+2);assert.ok(run.state.places.dellin.cut[p.id]);
 assert.equal(cutAt(run,p).filter(e=>e.kind==='wreck').length,0);assert.equal(run.state.salvage.parts,before+2);
 const practice=landed('dellin',{practice:true});
 assert.equal(cutAt(practice.run,practice.f.places.find(q=>q.kind==='vein')).filter(e=>e.kind==='vein').length,0);
 assert.deepEqual(cutAt(practice.run,practice.f.places.find(q=>q.kind==='wreck')).filter(e=>e.kind==='wreck').map(e=>e.practice),[true]);
});

// The reviewer's findings on #494.
test('where the page keeps the home record, it decides what a vein or a wreck gives: nothing said or held that wasn\'t kept',()=>{
 // Another tab dug the vein and cut the wreck since this run began: the record says nothing more for 20 hours.
 const asked=[],work=(kind,world,id,practice)=>{asked.push([kind,world,id,practice]);return kind==='vein'?{got:0}:{cut:false};};
 const galaxy=World.build(snapshot(),5),run=Fight.createRun({galaxy,seed:77,now:NOW,work}),r=run.state;
 goTo(run,at(run,'dellin'));assert.equal(run.take('land'),true);throughBeacon(run);
 for(let i=0;i<1000&&r.fight.phase!=='ground';i++)run.step(1/60,{});
 const f=r.fight;f.nextStrike=null;f.weather.push=0;f.pack.next=Infinity;
 const vein=f.places.find(q=>q.kind==='vein'),wreck=f.places.find(q=>q.kind==='wreck'),before=r.salvage.parts;
 assert.deepEqual(cutAt(run,vein).filter(e=>e.kind==='vein').map(e=>e.got),[0]);
 assert.deepEqual(cutAt(run,wreck).filter(e=>e.kind==='wreck').map(e=>e.parts),[0]);
 assert.equal(r.salvage.parts,before,'no parts the record refused');
 assert.deepEqual(asked,[['vein','dellin',vein.id,false],['wreck','dellin',wreck.id,false]]);
 // A full store banks less, and the run says what was banked.
 const less=Fight.createRun({galaxy:World.build(snapshot(),5),seed:77,now:NOW,work:k=>k==='vein'?{got:1}:{cut:true}});
 goTo(less,at(less,'dellin'));less.take('land');throughBeacon(less);for(let i=0;i<1000&&less.state.fight.phase!=='ground';i++)less.step(1/60,{});
 const g=less.state.fight;g.nextStrike=null;g.weather.push=0;g.pack.next=Infinity;
 assert.deepEqual(cutAt(less,g.places.find(q=>q.kind==='vein')).filter(e=>e.kind==='vein').map(e=>e.got),[1]);
});
test('a run left paused for hours goes by the device\'s clock for veins, and a time kept in the future never locks one away',()=>{
 // Dug 21 hours before now by the wall, but only 19 by the run's own time (two hours paused): it gives.
 let wall=NOW+2*HOUR;
 const dug={dellin:{found:[],dug:{}}},probe=landed('dellin'),id=probe.f.places.find(q=>q.kind==='vein').id;
 dug.dellin.dug[id]=new Date(NOW-19*HOUR).toISOString();
 const galaxy=World.build(snapshot(),5),run=Fight.createRun({galaxy,seed:77,now:NOW,places:dug,clock:()=>wall}),r=run.state;
 goTo(run,at(run,'dellin'));run.take('land');throughBeacon(run);for(let i=0;i<1000&&r.fight.phase!=='ground';i++)run.step(1/60,{});
 const f=r.fight;f.nextStrike=null;f.weather.push=0;f.pack.next=Infinity;
 assert.equal(cutAt(run,f.places.find(q=>q.id===id)).filter(e=>e.kind==='vein').length,1);
 // A time in the future, from a clock that was wrong, counts as long ago.
 assert.equal(Places.ready('vein',new Date(NOW+365*24*HOUR).toISOString(),NOW),true);
 assert.equal(Places.ready('vein',new Date(NOW-HOUR).toISOString(),NOW),false);
});
test('back on the same world in the same run, a vein dug and a wreck cut there give nothing again',()=>{
 const {run,f}=landed('dellin'),r=run.state,vein=f.places.find(q=>q.kind==='vein'),wreck=f.places.find(q=>q.kind==='wreck');
 assert.equal(cutAt(run,vein).filter(e=>e.kind==='vein').length,1);assert.equal(cutAt(run,wreck).filter(e=>e.kind==='wreck').length,1);
 // Walk up to another place, so the world's places are kept again, then back aboard and down again.
 walkTo(run,f.places.find(q=>q.kind==='waymark'),22,3);
 const w=f.walker,was={...w};Object.assign(w,{x:f.pad.hatch.x,z:f.pad.hatch.z,away:true});
 for(let i=0;i<600&&r.fight;i++)run.step(1/60,{});
 assert.equal(run.take('land'),true);throughBeacon(run);for(let i=0;i<1000&&r.fight.phase!=='ground';i++)run.step(1/60,{});
 const g=r.fight;g.nextStrike=null;g.weather.push=0;g.pack.next=Infinity;
 assert.equal(cutAt(run,g.places.find(q=>q.id===vein.id)).filter(e=>e.kind==='vein').length,0,'the vein');
 assert.equal(cutAt(run,g.places.find(q=>q.id===wreck.id)).filter(e=>e.kind==='wreck').length,0,'the wreck');
});

test('the home record banks a vein\'s resource under its world\'s exact id and keeps when, and only every 20 hours; a wreck cut keeps when',()=>{
 const market={systems:[]},practice={practice:true,systems:[]};
 let o=H.digVein(H.fresh(),market,'dellin','vein2',NOW);
 assert.equal(o.got,4);assert.equal(o.record.resources.dellin,4);
 assert.deepEqual(o.record.places.dellin,{found:{vein2:new Date(NOW).toISOString()},dug:{vein2:new Date(NOW).toISOString()}});
 assert.equal(H.digVein(o.record,market,'dellin','vein2',NOW+19.9*HOUR).got,0);
 const later=H.digVein(o.record,market,'dellin','vein2',NOW+20*HOUR);assert.equal(later.got,4);assert.equal(later.record.resources.dellin,8);
 // Another vein on the same world is its own.
 assert.equal(H.digVein(o.record,market,'dellin','vein1',NOW+HOUR).got,4);
 // Never a practice world's, a place that isn't a vein, or a world by anything but its id.
 for(const [g,world,id] of [[practice,'dellin','vein1'],[market,'dellin','wreck1'],[market,'dellin','vein4'],[market,'Dellin!','vein1'],[market,'dellin','constructor']])
  assert.equal(H.digVein(H.fresh(),g,world,id,NOW).got,0,world+' '+id);
 // Banked up to what the device keeps.
 const full=H.read(JSON.stringify({resources:{dellin:9998}}));assert.equal(H.digVein(full,market,'dellin','vein1',NOW).record.resources.dellin,9999);
 // A wreck: when it was cut, every 20 hours, a practice galaxy's kept apart.
 let w=H.cutWreck(H.fresh(),market,'dellin','wreck1',NOW);assert.equal(w.cut,true);assert.equal(w.record.places.dellin.cut.wreck1,new Date(NOW).toISOString());
 assert.equal(H.cutWreck(w.record,market,'dellin','wreck1',NOW+HOUR).cut,false);assert.equal(H.cutWreck(w.record,market,'dellin','wreck1',NOW+20*HOUR).cut,true);
 w=H.cutWreck(H.fresh(),practice,'dellin','wreck2',NOW);assert.deepEqual(w.record.places,{});assert.ok(w.record.practice_places.dellin.cut.wreck2);
 assert.equal(H.cutWreck(H.fresh(),market,'dellin','vein1',NOW).cut,false);
});

// The reviewer's findings on #496.
test('a world\'s name with $ in it is put in Isa\'s line as it is, and direction marks are taken out',()=>{
 const S=require('./static/keys/story.js');
 for(const name of ["Coin$'s","Coin $&","$1 world","A$$B"])assert.ok(S.ruinLine('sunmere',name).text.startsWith(name+'. '),name);
 assert.ok(S.ruinLine('sunmere','Abc\u202Edef').text.startsWith('Abcdef. '));
 assert.equal(H.findPlace(H.fresh(),{systems:[]},'sunmere','ruin',NOW,'Sun\u202Emere').places.sunmere.name,'Sunmere');
 const said=S.lines('cold',{pilot:"P$&t",home:"H$'m"}).map(l=>l.text).join(' ');assert.ok(!said.includes('{pilot}')&&!said.includes('{home}'));
});
test('a ruin reached stays in the logbook after its world\'s places are let go, a ruin reached before names were kept is named on landing, and a practice world is never named',()=>{
 const market={systems:[]},practice={practice:true,systems:[]};
 let r=H.findPlace(H.fresh(),market,'corvane','ruin',NOW,'Corvane');
 // 64 worlds visited later push corvane's places out; its ruin stays.
 for(let i=0;i<H.MOST_PLACE_WORLDS;i++)r=H.findPlace(r,market,'world-'+i,'vein1',NOW+(i+1)*60e3,'World '+i);
 r=H.read(H.write(r));assert.equal(r.places.corvane,undefined,'the places let go');
 assert.deepEqual(H.ruins(r).filter(x=>x.world==='corvane').map(x=>[x.name,x.at]),[['Corvane',new Date(NOW).toISOString()]]);
 // A ruin found before names were kept: named when its world is landed on again.
 let old=H.read(JSON.stringify({places:{sunmere:{found:{ruin:new Date(NOW).toISOString()}}}}));
 assert.equal(H.ruins(old)[0].name,'sunmere');
 old=H.landOn(old,market,'sunmere',NOW+HOUR,'Sunmere');assert.equal(H.ruins(old)[0].name,'Sunmere');assert.equal(old.ruins.sunmere.at,new Date(NOW).toISOString());
 // A practice world: its made-up name changes with each practice galaxy, so none is kept.
 let p=H.findPlace(H.fresh(),practice,'practice-1','ruin',NOW,'Briume');p=H.landOn(p,practice,'practice-1',NOW+60e3,'Brieth');
 assert.equal(p.practice_places['practice-1'].name,undefined);assert.deepEqual(H.ruins(p).map(x=>[x.name,x.practice]),[['A practice world',true]]);
});
test('a ruin reached keeps its world\'s name, and Captain Isa has one line about that world, always the same one, naming it',()=>{
 const S=require('./static/keys/story.js'),market={systems:[]},practice={practice:true,systems:[]};
 const {run,f}=landed('dellin'),p=f.places.find(q=>q.kind==='ruin');
 const events=walkTo(run,p,22,3).filter(e=>e.kind==='place');
 assert.equal(events.length,1);assert.equal(events[0].name,'dellin');
 // The record keeps the name with the world, cleaned, and lists the ruins reached, the first first, practice apart.
 let r=H.findPlace(H.fresh(),market,'sunmere','ruin',NOW+60e3,'Sunmere\u0000 ');
 r=H.findPlace(r,market,'corvane','ruin',NOW,'Corvane');r=H.findPlace(r,practice,'made-up','ruin',NOW+120e3,'Kestrel');
 r=H.findPlace(r,market,'elthera','vein1',NOW,'Elthera');
 r=H.read(H.write(r));
 assert.deepEqual(H.ruins(r).map(x=>[x.world,x.name,x.practice]),[['corvane','Corvane',false],['sunmere','Sunmere',false],['made-up','A practice world',true]]);
 assert.equal(r.places.elthera.name,'Elthera');
 // The line: by the world's id, the same every time, naming the world; from the cast's own Captain Isa.
 const a=S.ruinLine('sunmere','Sunmere'),b=S.ruinLine('sunmere','Sunmere');
 assert.deepEqual(a,b);assert.equal(a.who,'isa');assert.equal(a.name,'Captain Isa Ferro');assert.ok(a.text.startsWith('Sunmere. '));
 const seen=new Set(['corvane','elthera','sunmere','dapple','tamsin','harbren','x','y','z','pump-fun','orrin','dellin'].map(id=>S.ruinLine(id,id).text.slice(id.length)));
 assert.ok(seen.size>=5,'lines vary between worlds: '+seen.size);
 // Nothing in them is a ticker, a price or a reward.
 for(const line of S.RUIN_LINES)assert.ok(!/\$|\d|\bpoints\b(?! the)|\bparts?\b|reward|\bbuy|\bsell/i.test(line),line);
});

// Set the pilot down somewhere, facing this way.
function standAt(run,x,z,yaw=0){const f=run.state.fight,w=f.walker;Object.assign(w,{x,z,y:Ground.groundAt(f.valley,x,z),vx:0,vy:0,vz:0,ground:true,yaw,pitch:0,away:true,cut:null});return w;}

test('far from the ship, the pilot calls it: it comes down on level ground 14 to 34 metres away, its hatch towards them, and can be boarded there once it\'s down',()=>{
 const {run,f}=landed('dellin'),C=Ground.CALL,w=standAt(run,0,640,0);
 assert.equal(run.callShip(),null);
 const called=run.state.events.find(e=>e.kind==='called');assert.ok(called);
 const d=Math.hypot(f.pad.x-w.x,f.pad.z-w.z);assert.ok(d>=C.near&&d<=C.far+1e-9,'at '+d);
 assert.equal(called.distance,Math.round(d));assert.ok(Ground.levelUnder(f.valley,f.pad));
 assert.ok(Math.hypot(f.pad.hatch.x-w.x,f.pad.hatch.z-w.z)<d,'hatch side towards the pilot');
 assert.equal(f.pad.y,Ground.height(f.valley,f.pad.x,f.pad.z));
 // Called again while it's coming down: it's on its way.
 assert.equal(run.callShip(),'coming');
 // Walked straight to its hatch at once: not boarded till it's down.
 const toHatch=()=>{const h=f.pad.hatch;w.x=h.x+.5;w.z=h.z;w.y=Ground.groundAt(f.valley,w.x,w.z);w.vx=w.vz=0;};
 toHatch();const events=[];
 for(let t=0;t<C.down-.5;t+=1/60){run.step(1/60,{});toHatch();events.push(...run.state.events);}
 assert.equal(events.filter(e=>e.kind==='aboard').length,0);assert.equal(f.phase,'ground');
 for(let t=0;t<1.5&&f.phase==='ground';t+=1/60){run.step(1/60,{brake:true});events.push(...run.state.events);}
 assert.deepEqual(events.filter(e=>e.kind==='shipdown'||e.kind==='aboard').map(e=>e.kind),['shipdown','aboard']);
 assert.equal(f.phase,'up');
});

test('the ship isn\'t called when it\'s close by, with a bear close, or with no level ground near',()=>{
 const {run,f}=landed('dellin'),C=Ground.CALL;
 standAt(run,0,C.from-10);assert.equal(run.callShip(),'near');
 const w=standAt(run,0,700);
 f.pack.bears.push({id:999,bear:true,x:w.x+20,y:w.y,z:w.z,vx:0,vz:0,yaw:0,dazed:0,turned:false,bound:0,round:0,side:0});
 assert.equal(run.callShip(),'bear');
 f.pack.bears[0].turned=true;assert.equal(run.callShip(),null);
 // In the city's towers there may be nowhere to set down; wherever it does, it's clear of them and level.
 for(const id of ['dellin','elthera','corvane','sunmere'])for(const pattern of [0,1,2,3]){
  const v=Ground.valleyOf({id,world:{pattern,hue:.4}});
  for(let i=0;i<40;i++){const a=i*.7,r=300+i*22,x=Ground.wrap(Math.cos(a)*r),z=Ground.wrap(Math.sin(a)*r),pad=Ground.callSpot(v,{x,z,yaw:a});
   if(!pad)continue;
   assert.ok(Ground.levelUnder(v,pad));
   assert.ok(!v.rocks.some(k=>k.solid&&Ground.gapAt(pad,k.x,k.z)<k.r),id+' rock');
   assert.ok(!v.blocks.some(b=>Ground.pushOut([b],pad.x,pad.z,pad.hull.r)),id+' tower');
  }
 }
});

// The world wraps round at its edge (step 3): called from by the edge, the ship sets down on the world, near the pilot
// the short way round, with its hatch side to them.
test('called from by the world\'s edge, the ship sets down on the world, near the pilot the short way round, its hatch towards them',()=>{
 const v=Ground.valleyOf({id:'corvane',world:{pattern:1,hue:.4}}),half=Ground.OPEN.size/2;let tried=0;
 for(const [x,z,yaw] of [[half-3,0,Math.PI/2],[-half+2,300,-Math.PI/2],[500,half-4,Math.PI],[half-6,-half+6,Math.PI*.75]]){
  const pad=Ground.callSpot(v,{x,z,yaw});if(!pad)continue;tried++;
  assert.ok(pad.x>=-half&&pad.x<half&&pad.z>=-half&&pad.z<half,'on the world: '+[pad.x,pad.z]);
  const d=Ground.apart(pad,{x,z});assert.ok(d>=Ground.CALL.near-1e-6&&d<=Ground.CALL.far+1e-6,'near the pilot the short way: '+d);
  // Its hatch is nearer the pilot than its middle is.
  assert.ok(Ground.apart(pad.hatch,{x,z})<d,'hatch side to the pilot');
 }
 assert.ok(tried>=2,'somewhere to set down by the edge');
});

// The reviewer's findings on #499: a ship called by the world's edge is boarded, drawn and told of the short way round.
test('called by the world\'s edge, the ship is boarded the short way round, its distance is said the short way, and its hull pushes back across the edge',()=>{
 const half=Ground.OPEN.size/2;let found=null;
 // A call by the edge whose hatch, without wrapping, would lie off the world.
 {const {f}=landed('dellin'),v=f.valley;
  outer:for(let s=-1180;s<1180;s+=7)for(const off of [-30,-25,-20,-16,16,20,25,30])for(const yaw of [0,1.5,3,4.5])for(const [x,z] of [[Ground.wrap(half+off),s],[s,Ground.wrap(half+off)]]){
   const pad=Ground.callSpot(v,{x,z,yaw});if(!pad)continue;
   if(Math.abs(pad.x)>half-6||Math.abs(pad.z)>half-6){found={x,z,yaw};break outer;}}}
 assert.ok(found,'a call by the edge');
 const {run,f}=landed('dellin'),w=standAt(run,found.x,found.z,found.yaw);
 assert.equal(run.callShip(),null);
 const called=run.state.events.find(e=>e.kind==='called');
 assert.ok(called.distance>=Ground.CALL.near-1&&called.distance<=Ground.CALL.far+1,'said the short way: '+called.distance);
 assert.ok(Math.abs(f.pad.hatch.x)<=half&&Math.abs(f.pad.hatch.z)<=half,'the hatch on the world');
 for(let t=0;t<7;t+=1/60)run.step(1/60,{});
 let aboard=false;
 for(let t=0;t<40&&!aboard;t+=1/60){const d=Ground.toward(w,f.pad.hatch);w.yaw=Math.atan2(d.x,-d.z);run.step(1/60,{thrust:Math.hypot(d.x,d.z)>.3});aboard=run.state.events.some(e=>e.kind==='aboard');}
 assert.ok(aboard,'boarded the short way round');
 // The hull, measured from a place across the edge, is the near one.
 const p={x:Ground.wrap(f.pad.x+3),z:f.pad.z},near=Ground.hullPoint(f.pad,p.x,p.z);assert.ok(Math.hypot(near.x-p.x,near.z-p.z)<4,'the hull the short way round');
});
test('with reduced motion, a ship called is down at once, said in one line with where, and boarded at once',()=>{
 const {run,f}=landed('dellin'),w=standAt(run,0,640,0);
 assert.equal(run.callShip(true),null);
 // One line says it's down and how far, so no "coming down" is replaced by "down" a frame later before it's read.
 const called=run.state.events.find(e=>e.kind==='called');assert.equal(called.down,true);assert.ok(called.distance>0);assert.equal(f.call.down,true);
 run.step(1/60,{});assert.ok(!run.state.events.some(e=>e.kind==='shipdown'),'no second line');
 // Walked to its hatch, the pilot is aboard.
 const h=f.pad.hatch;Object.assign(w,{x:h.x+.4,z:h.z,y:Ground.groundAt(f.valley,h.x+.4,h.z),vx:0,vz:0,away:true});
 const ev=[];for(let i=0;i<30&&f.phase==='ground';i++){run.step(1/60,{back:true});ev.push(...run.state.events);}
 assert.ok(ev.some(e=>e.kind==='aboard'),'boarded: '+ev.map(e=>e.kind));
 // With motion, the call says it's coming, and it comes down after a while.
 {const {run,f}=landed('dellin');standAt(run,0,640,0);assert.equal(run.callShip(false),null);
  assert.equal(run.state.events.find(e=>e.kind==='called').down,undefined);assert.equal(f.call.down,false);}
});

test('bears wander the open country by the storm\'s size, never its direction, out past the city, each ambling near where it lies',()=>{
 const W=Ground.WILD;
 for(const [id,k] of [['dellin',0],['elthera',1],['corvane',2]]){
  const {f}=landed(id),{f:g}=landed(id,{sign:-1});
  assert.equal(f.wild.length,W.count[k],id);assert.deepEqual(g.wild.map(b=>[b.x,b.z]),f.wild.map(b=>[b.x,b.z]),id+': same whichever way it moved');
  for(const b of f.wild){const out=Math.hypot(b.home.x,b.home.z);assert.ok(out>=W.near-1e-9&&out<=W.far+1e-9,id+' at '+out);assert.equal(b.idle,true);
   for(const c of f.wild)if(c!==b)assert.ok(Ground.apart(b.home,c.home)>=W.apart);}
 }
 const v=Ground.valleyOf({id:'dellin',world:{pattern:0,hue:.4}}),b=Ground.wildIn(v,5,2)[0];let most=0;
 // Severe and tempest worlds share the stormiest count.
 assert.equal(Ground.wildIn(v,5,3).length,W.count[3]);assert.equal(Ground.wildIn(v,5,4).length,W.count[3]);
 for(let i=0;i<60*600;i++){Ground.amble(v,b,1/60);most=Math.max(most,Ground.apart(b,b.home));}
 assert.ok(most<=W.roam+W.speed,'strays '+most);
});

test('a wild bear that sees the pilot comes for them, from the nearest way round the wrap; none roam at a friend\'s outpost',()=>{
 const {run,f}=landed('corvane'),W=Ground.WILD,b=f.wild[0];
 // Off where it lies, it doesn't come.
 standAt(run,Ground.wrap(b.x+W.sight*2),b.z);let events=[];for(let i=0;i<30;i++){run.step(1/60,{});events.push(...run.state.events);}
 assert.equal(events.filter(e=>e.kind==='wild').length,0);assert.ok(!run.state.fight.pack.bears.includes(b));
 // Close: it wakes, once, and joins the bears on foot, coming for the pilot.
 const w=standAt(run,Ground.wrap(b.x+W.sight-10),b.z);events=[];
 for(let i=0;i<60;i++){run.step(1/60,{});events.push(...run.state.events);}
 assert.deepEqual(events.filter(e=>e.kind==='wild').map(e=>e.left),[f.wild.length]);
 assert.ok(f.pack.bears.includes(b));assert.equal(b.idle,false);
 const before=Math.hypot(b.x-w.x,b.z-w.z);for(let i=0;i<60;i++)run.step(1/60,{});assert.ok(Math.hypot(b.x-w.x,b.z-w.z)<before,'it comes');
 // Across the world's edge from the pilot, it's set the near way round, not a world away.
 const {run:r2,f:f2}=landed('corvane'),c=f2.wild[1];c.x=1195;c.z=0;c.home={x:1195,z:0};
 standAt(r2,-1190,0);r2.step(1/60,{});
 assert.ok(f2.pack.bears.includes(c));assert.ok(Math.hypot(c.x-f2.walker.x,c.z-f2.walker.z)<20,'near way round: '+c.x);
});

// From the review of #503: the spacing over many seeds, the waking distance exactly, no waking in the step the pilot
// climbs aboard, the valley's own bears still coming beside woken wild ones, and "every bear's a bull" only once the wild
// ones are turned too.
test('wild bears lie at least 120 metres apart on any seed, and wake at 55 metres, not further',()=>{
 const W=Ground.WILD,v=Ground.valleyOf({id:'dellin',world:{pattern:0,hue:.4}});
 for(let seed=1;seed<400;seed++){const list=Ground.wildIn(v,seed,4);
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)assert.ok(Ground.apart(list[i].home,list[j].home)>=W.apart,'seed '+seed);}
 // 55 metres, as docs/WILDWAKE.md says: pinned here, not read back from the code.
 for(const [d,wakes] of [[58,false],[52,true]]){
  const {run,f}=landed('corvane'),b=f.wild[0];standAt(run,Ground.wrap(b.x+d),b.z);
  // Held where it lies, so only the distance counts.
  b.home={x:b.x,z:b.z};const ev=[];run.step(1/60,{});ev.push(...run.state.events);
  assert.equal(ev.some(e=>e.kind==='wild'),wakes,'at '+d+' m');
 }
});

test('a wild bear doesn\'t wake in the step the pilot climbs aboard',()=>{
 const {run,f}=landed('corvane'),b=f.wild[0],h=f.pad.hatch;
 const w=standAt(run,h.x+.4,h.z);Object.assign(b,{x:h.x+20,z:h.z,home:{x:h.x+20,z:h.z}});
 run.step(1/60,{back:true});const ev=run.state.events.map(e=>e.kind);
 assert.ok(ev.includes('aboard'),ev.join());assert.ok(!ev.includes('wild'),'not announced and then left behind: '+ev.join());
});

test('the valley\'s own bears still come beside woken wild ones, and only the last bear turned, wild ones too, is the last',()=>{
 const P=Ground.PROWL,{run,f}=landed('corvane'),k=Ground.tier(f.level);
 // Wake as many wild bears as the most about at once: the valley's next bear still comes when it's due.
 // (A wild bear lying further out is added, so two still lie out for the second half.)
 f.wild.push(...Ground.wildIn(f.valley,9,4).slice(0,2).map((b,i)=>({...b,id:'extra'+i,x:b.x+600,home:{x:b.x+600,z:b.z}})));
 for(const b of f.wild.slice(0,P.most[k])){b.idle=false;f.wild.splice(f.wild.indexOf(b),1);f.pack.bears.push(b);}
 f.pack.next=run.state.time;const before=f.pack.come;run.step(1/60,{});
 assert.equal(f.pack.come,before+1,'the valley\'s bear came');
 // Every valley bear come and turned, and the woken ones too: wild ones still lying out mean it isn't the last.
 f.pack.come=P.all[k];f.pack.bears.length=0;
 const b=f.wild[0];f.wild.splice(0,1);b.idle=false;f.pack.bears.push(b);
 const w=f.walker;Object.assign(b,{x:w.x+3,z:w.z,turned:false,through:false});
 run.state.fight.perks.pulse=1;run.step(1/60,{fire:true});
 const bull=run.state.events.find(e=>e.kind==='bull');assert.ok(bull,'turned');assert.equal(bull.left,f.wild.length);assert.ok(bull.left>0);
});

// The rover's bed (static/keys/rover.js, BED; docs/WILDWAKE.md, "The rover"): a vein dug with the rover parked by it
// loads the bed with as much again; the load is banked when the rover comes back by the ship, and left on the world if
// the pilot climbs aboard first. Made-up snapshots only.
const Rover=require('./static/keys/rover.js');
// The rover called out and parked this far from a place, the pilot out of it.
function parkBy(run,p,off){
 const f=run.state.fight;assert.equal(run.rover(true),'out');assert.equal(run.rover(),'left');
 Object.assign(f.rover,{x:p.x+off,z:p.z,speed:0});f.rover.y=Ground.groundAt(f.valley,f.rover.x,f.rover.z);
 assert.ok(Ground.gap(f.pad,f.rover)>Rover.BED.home,'parked well away from the ship');return f.rover;
}
test('a vein dug with the rover parked by it fills the rover\'s bed with as much again, banked once the rover is back by the ship',()=>{
 const asked=[];const work=(...a)=>{asked.push(a);return a[0]==='load'?{got:a[4]}:{got:4};};
 const {run,f}=landed('dellin',{work}),p=f.places.find(q=>q.kind==='vein'),v=parkBy(run,p,8);
 const dug=cutAt(run,p).filter(e=>e.kind==='vein');
 assert.deepEqual(dug,[{kind:'vein',world:'dellin',practice:false,id:p.id,got:4,bed:4,load:4}]);
 assert.equal(v.bed,4);assert.ok(!asked.some(a=>a[0]==='load'),'nothing banked from the bed yet');
 // Driven back to the foot of the ramp: unloaded and banked as dellin's own resource.
 const foot=Rover.foot(f.valley,f.pad);Object.assign(v,{x:foot.x,z:foot.z,y:foot.y});
 const events=[];for(let t=0;t<.1;t+=1/60){run.step(1/60,{});events.push(...run.state.events);}
 assert.deepEqual(events.filter(e=>e.kind==='unloaded'),[{kind:'unloaded',world:'dellin',got:4}]);
 assert.equal(v.bed,0);assert.deepEqual(asked.filter(a=>a[0]==='load'),[['load','dellin',null,false,4]]);
});
test('a vein dug with the rover further off than the bed reaches loads nothing; the bed holds at most 12',()=>{
 {const {run,f}=landed('dellin'),p=f.places.find(q=>q.kind==='vein'),v=parkBy(run,p,Rover.BED.reach+6);
  assert.deepEqual(cutAt(run,p).filter(e=>e.kind==='vein').map(e=>e.bed),[undefined]);assert.equal(v.bed,0);}
 {const {run,f}=landed('dellin'),p=f.places.find(q=>q.kind==='vein'),v=parkBy(run,p,8);v.bed=Rover.BED.most-1;
  assert.deepEqual(cutAt(run,p).filter(e=>e.kind==='vein').map(e=>[e.bed,e.load]),[[1,Rover.BED.most]]);assert.equal(v.bed,Rover.BED.most);}
 // The home record takes a load as big as the bigger bed's.
 assert.equal(Rover.KIT.rover_bed.most,H.MOST_LOAD);
});
test('climbing aboard with a load still in the rover\'s bed leaves it on the world, banking nothing',()=>{
 const asked=[];const work=(...a)=>{asked.push(a);return {got:4};};
 const {run,f}=landed('dellin',{work}),p=f.places.find(q=>q.kind==='vein'),v=parkBy(run,p,8);
 cutAt(run,p);assert.equal(v.bed,4);
 const w=f.walker,h=f.pad.hatch;Object.assign(w,{x:h.x+4,z:h.z,away:true,cut:null});w.yaw=Math.atan2(-4,0);
 const events=[];for(let i=0;i<200&&f.phase==='ground';i++){run.step(1/60,{thrust:true});events.push(...run.state.events);}
 assert.equal(f.phase,'up');assert.deepEqual(events.filter(e=>e.kind==='unloaded'),[{kind:'unloaded',world:'dellin',got:0,left:4}]);
 assert.equal(f.rover.bed,0);assert.ok(!asked.some(a=>a[0]==='load'));
});
test('the home record banks a bed\'s load as the world\'s resource: whole loads of 1 to 24 (the bigger bed\'s), never on a practice world',()=>{
 const market={practice:false};
 const o=H.unloadBed(H.fresh(),market,'dellin',4);assert.equal(o.got,4);assert.equal(o.record.resources.dellin,4);
 assert.equal(H.unloadBed(H.fresh(),market,'dellin',24).got,24);
 for(const load of [0,25,2.5,-4,'4',null,NaN])assert.equal(H.unloadBed(H.fresh(),market,'dellin',load).got,0,String(load));
 assert.equal(H.unloadBed(H.fresh(),{practice:true},'dellin',4).got,0);
 assert.equal(H.unloadBed(H.fresh(),market,'../x',4).got,0);
 const full=H.read(JSON.stringify({resources:{dellin:9998}}));assert.equal(H.unloadBed(full,market,'dellin',4).got,1);
});
test('the ship called down near a loaded rover takes the load only once it\'s down, not while it\'s still coming',()=>{
 const {run,f}=landed('dellin'),p=f.places.find(q=>q.kind==='vein'),v=parkBy(run,p,8);
 cutAt(run,p);assert.equal(v.bed,4);
 const w=f.walker;Object.assign(w,{x:v.x+3,z:v.z,y:Ground.groundAt(f.valley,v.x+3,v.z),vx:0,vz:0,cut:null});
 assert.equal(run.callShip(),null);
 // Coming down: the bed keeps its load, though the ship's new pad is near the rover.
 const coming=[];for(let t=0;t<Ground.CALL.down-.5;t+=1/60){run.step(1/60,{});coming.push(...run.state.events);}
 assert.equal(f.call.down,false);assert.equal(v.bed,4);assert.ok(!coming.some(e=>e.kind==='unloaded'),'nothing unloaded before the ship is down');
 // Down: the load is banked, if the rover's near where it landed.
 const down=[];for(let t=0;t<1;t+=1/60){run.step(1/60,{});down.push(...run.state.events);}
 assert.equal(f.call.down,true);assert.ok(Ground.gap(f.pad,v)<=Rover.BED.home,'it came down by the rover');
 assert.deepEqual(down.filter(e=>e.kind==='unloaded'),[{kind:'unloaded',world:'dellin',got:4}]);assert.equal(v.bed,0);
});

// The rover's fittings (static/keys/rover.js, KIT), built at the fabricator: on the rover from the next landing.
test('a run takes the rover\'s fittings built: the bigger bed holds 24, and the long-range scanner finds a cache at 65 metres',()=>{
 const galaxy=()=>World.build(snapshot(1),5);
 // Built, from the home record's components; anything that isn't a rover fitting is ignored.
 const kit=Rover.kitOf(['rover_bed','rover_scanner','trim_vanes','rover_nothing']);
 assert.deepEqual(kit,{built:['rover_bed','rover_scanner'],most:24,speed:Rover.DRIVE.speed,climb:Rover.DRIVE.climb,reach:80});
 assert.deepEqual(Rover.kitOf(),{built:[],most:Rover.BED.most,speed:Rover.DRIVE.speed,climb:Rover.DRIVE.climb,reach:Rover.SCAN.reach});
 for(const [built,finds] of [[[],false],[['rover_scanner'],true]]){
  const run=Fight.createRun({galaxy:galaxy(),seed:77,roverKit:built}),r=run.state;goTo(run,at(run,'dellin'));assert.equal(run.take('land'),true);throughBeacon(run);
  for(let i=0;i<1000&&r.fight.phase!=='ground';i++)run.step(1/60,{});
  const f=r.fight;f.nextStrike=null;f.weather.push=0;f.pack.next=Infinity;assert.deepEqual(f.rover.kit.built,built);
  assert.equal(run.rover(true),'out');const v=f.rover,b=f.buried;Object.assign(v,{x:b.x+65,z:b.z,speed:0});v.y=Ground.groundAt(f.valley,v.x,v.z);
  // The pilot set there with it, so the scanner's sweep starts there too, not from the ramp.
  Object.assign(f.walker,{x:v.x,z:v.z,y:v.y});
  for(let t=0;t<.3;t+=1/60)run.step(1/60,{});assert.equal(b.seen,finds,built.join()||'none');
 }
 // The bigger bed: a vein dug by the rover with 12 already in it still loads 4 more.
 const {run,f}=landed('dellin');f.rover.kit=Rover.kitOf(['rover_bed']);const p=f.places.find(q=>q.kind==='vein'),v=parkBy(run,p,8);v.bed=12;
 assert.deepEqual(cutAt(run,p).filter(e=>e.kind==='vein').map(e=>[e.bed,e.load]),[[4,16]]);
});
test('the rover\'s fittings are made at the fabricator from what was dug, once each, and never take a fitting place',()=>{
 let rec=H.read(JSON.stringify({resources:{dellin:30,corvane:30}}));
 let o=H.make(rec,'rover_tyres');assert.equal(o.error,undefined);rec=o.record;assert.equal(H.resourceTotal(rec),60-24);
 assert.deepEqual(H.roverKit(rec),['rover_tyres']);assert.equal(H.make(rec,'rover_tyres').error,'owned');
 assert.equal(H.make(rec,'rover_scanner').error,undefined);assert.equal(H.make(H.make(rec,'rover_scanner').record,'rover_bed').error,'short');
 // Not a part for the ship: the fitting place keeps to the ship's parts.
 assert.deepEqual(H.fitted(H.fit(rec,['rover_tyres'])),[]);
 for(const id of Object.keys(Rover.KIT))assert.ok(H.MAKES[id]&&H.MAKES[id].resources>0,id);
});
test('a rover fitting made during a run is on the rover from the next landing, not only the next launch',()=>{
 let built=[];const run=Fight.createRun({galaxy:World.build(snapshot(1),5),seed:77,roverKit:()=>built}),r=run.state;
 goTo(run,at(run,'dellin'));
 // Made at the fabricator mid-run, before this landing.
 built=['rover_scanner'];
 assert.equal(run.take('land'),true);throughBeacon(run);for(let i=0;i<1000&&r.fight.phase!=='ground';i++)run.step(1/60,{});
 assert.deepEqual(r.fight.rover.kit.built,['rover_scanner']);assert.equal(r.fight.rover.kit.reach,80);
});
