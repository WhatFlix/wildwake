// The campaign (docs/WILDWAKE.md, "The campaign"; static/keys/fight.js and missions.js): once the Hush have arrived,
// each run they come down on one more world of their own accord, spreading from what they hold; a world the Starherd
// hold mends a shield on arrival; and the run says which worlds are held, lost and being fought over, for the map.
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Fight=require('./static/keys/fight.js'),Missions=require('./static/keys/missions.js');
const coin=(id,rank,change,home,labels=[])=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels,home});
const snapshot=()=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('veil',3,null,'glass-verge'),coin('harbren',4,.01,'glass-verge',['Port']),
  coin('sunmere',5,-6,'starherd-reach'),coin('dellin',6,.5,'starherd-reach'),coin('tamsin',7,12,'starherd-reach'),coin('pelham',8,2,'glass-verge')]});
const galaxy=()=>World.build(snapshot(),5),at=(g,id)=>g.systems.findIndex(s=>s.id===id);

test('once the Hush have arrived they come down on one more world a run: never the core, a port, home, the quiet system or a world already fought over',()=>{
 const g=galaxy(),port=g.systems.find(s=>s.port).id,seen=new Set();
 for(let seed=1;seed<=60;seed++){
  const id=Missions.contestedWorld(g,seed,{home:'dellin',hush:'veil',worlds:{sunmere:'held'}});seen.add(id);
  const s=g.systems[at(g,id)];assert.ok(s&&s.index!==0&&!s.port,id);assert.ok(!['dellin','veil','sunmere',port].includes(id),id);
  assert.equal(Missions.contestedWorld(g,seed,{home:'dellin',hush:'veil',worlds:{sunmere:'held'}}),id,'the same for the same run');
 }
 // With nothing of theirs to spread from, any open world will do, and it isn't always the same one.
 const free=new Set();for(let seed=1;seed<=60;seed++)free.add(Missions.contestedWorld(g,seed,{home:'dellin'}));assert.ok(free.size>1,'not always the same world');
 // They spread from what they have: every choice is a lane away from the quiet system or a world they hold, when one is.
 const near=new Set(World.neighbours(g,at(g,'veil')).map(i=>g.systems[i].id));
 if([...near].some(id=>g.systems[at(g,id)].index!==0&&!g.systems[at(g,id)].port&&!['dellin','sunmere'].includes(id)))for(const id of seen)assert.ok(near.has(id),id+' is beside the quiet system');
 // With nowhere left, nowhere.
 const all=Object.fromEntries(g.systems.map(s=>[s.id,'held']));assert.equal(Missions.contestedWorld(g,3,{worlds:all}),null);
 assert.equal(Missions.contestedWorld(null,3),null);
});

test("before the pilot knows the Hush's note there's no such world; after, it offers the battle from the start, and winning it holds it",()=>{
 const g=galaxy();
 assert.equal(Fight.createRun({galaxy:g,seed:9}).state.contested,null);
 const probe=Fight.createRun({galaxy:galaxy(),seed:9,note:true}),id=probe.state.contested;assert.ok(id);assert.notEqual(id,probe.state.hush);
 const run=Fight.createRun({galaxy:galaxy(),seed:9,note:true,at:at(g,id)});
 assert.ok(run.state.offers.includes('battle'));assert.deepEqual(run.campaign(),{held:[],lost:[],contested:[at(g,id)]});
 assert.equal(run.take('battle'),true);assert.equal(run.battleDone('starherd'),true);
 assert.deepEqual(run.campaign(),{held:[at(g,id)],lost:[],contested:[]});assert.equal(run.state.offers.includes('battle'),false);
 // The next run, told, has them come down somewhere else.
 const next=Fight.createRun({galaxy:galaxy(),seed:9,note:true,worlds:run.state.worlds});assert.notEqual(next.state.contested,id);
});

test('the run says which worlds are held, lost and being fought over: a lost world is fought over till won, and the quiet system once its shoal is done',()=>{
 const g=galaxy(),run=Fight.createRun({galaxy:g,seed:4,worlds:{elthera:'held',sunmere:'lost'}});
 assert.deepEqual(run.campaign(),{held:[at(g,'elthera')],lost:[at(g,'sunmere')],contested:[at(g,'sunmere')]});
 const hush=at(g,run.state.hush);run.state.done['shoal:'+run.state.hush]=true;
 assert.deepEqual(run.campaign().contested.sort(),[at(g,'sunmere'),hush].sort());
 run.state.done['battle:sunmere']=true;assert.deepEqual(run.campaign().contested,[hush]);
});

test('a world the Starherd hold mends one shield each time the ship arrives, and never more than the ship has; a port still mends them all',()=>{
 const g=galaxy(),home=0,held=World.neighbours(g,home)[0],id=g.systems[held].id;
 if(g.systems[held].port)return;
 const run=Fight.createRun({galaxy:g,seed:4,worlds:{[id]:'held'}});run.state.shields=1;
 // Fly there along the lane.
 for(let i=0;i<20&&run.state.flight.target!==held;i++)run.nextTarget();
 assert.equal(run.state.flight.target,held);assert.equal(run.jump(),true);
 const events=[];for(let t=0;t<6&&run.state.flight.system!==held;t+=.016){run.step(.016,{});events.push(...run.state.events);}
 assert.equal(run.state.flight.system,held);
 assert.deepEqual(events.find(e=>e.kind==='repaired'),{kind:'repaired',shields:2,by:'held',system:held});assert.equal(run.state.shields,2);
 // At full shields there's nothing to mend, and nothing is said.
 const full=Fight.createRun({galaxy:galaxy(),seed:4,worlds:{[id]:'held'}});for(let i=0;i<20&&full.state.flight.target!==held;i++)full.nextTarget();full.jump();
 const said=[];for(let t=0;t<6&&full.state.flight.system!==held;t+=.016){full.step(.016,{});said.push(...full.state.events);}
 assert.equal(said.some(e=>e.kind==='repaired'),false);assert.equal(full.state.shields,Fight.SHIP.shields);
});
