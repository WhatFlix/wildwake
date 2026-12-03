// The flight to URSA's heart (docs/WILDWAKE.md, "The story", "Beyond the core"): once the Starherd has argued over
// what to do with URSA, the core offers a mission of its own. A line of lights leads out beyond the core to URSA's heart,
// with its drones after the ship; there the run waits for the pilot's choice, and the mission ends with it, or with the
// pilot turning back to come another time. Pure: the course (static/keys/missions.js) and the run (static/keys/fight.js).
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Fight=require('./static/keys/fight.js'),Missions=require('./static/keys/missions.js');

const coin=(id,rank,change,home)=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home});
// A made-up snapshot, labelled as such: the core is stormy.
const snapshot=()=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('dellin',6,.5,'glass-verge'),coin('orrin',7,15,'glass-verge'),coin('brindle',8,-.4,'glass-verge')]});
const galaxyOf=(seed=5)=>World.build(snapshot(),seed);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const runAt=(heart,at=0)=>Fight.createRun({galaxy:galaxyOf(),seed:77,at,heart});
// Fly the ship straight through a ring, from just before it, along its facing.
function through(run,g,events){
 const s=run.state.flight.ship,f=run.state.fight,was=f.gate;
 Object.assign(s,{x:g.x-g.nx*4,y:g.y-g.ny*4,z:g.z-g.nz*4,vx:g.nx*60,vy:g.ny*60,vz:g.nz*60,speed:60});
 s.yaw=Math.atan2(g.nx,-g.nz);s.pitch=Math.asin(Math.max(-1,Math.min(1,g.ny)));
 for(let i=0;i<60&&f.gate===was&&run.state.fight===f;i++){f.bears.length=0;run.step(.05,{thrust:true});events.push(...run.state.events);}
}

test('the heart lies beyond the core: a line of lights leads out to it, the same for every run, and well clear of every star',()=>{
 const g=galaxyOf(),core=g.systems.find(s=>s.core),c=Missions.heart(core);
 assert.deepEqual(c,Missions.heart(core),'laid out from the core alone');
 assert.equal(c.gates.length,Missions.MISSIONS.heart.gates);
 assert.ok(c.heart.y<core.y-150,'below the galaxy\'s plane, beyond the core');
 for(const p of [...c.gates,c.heart])for(const s of g.systems)assert.ok(dist(p,s)>60,'clear of '+s.id);
 // Each light faces the way the line runs, and they lead on to the heart.
 for(let i=0;i<c.gates.length;i++){const a=c.gates[i],b=c.gates[i+1]||c.heart,d=dist(a,b);
  assert.ok(Math.abs(a.nx*(b.x-a.x)/d+a.ny*(b.y-a.y)/d+a.nz*(b.z-a.z)/d-1)<1e-6);}
 assert.equal(c.heart.r,Missions.MISSIONS.heart.heart);
});

test('only the core offers it, only once the argument is heard and no choice is made, and not once it\'s done',()=>{
 const g=galaxyOf(),core=g.systems.find(s=>s.core),other=g.systems.find(s=>!s.core&&s.storm);
 assert.ok(Missions.offers(core,{heart:true}).includes('heart'));
 assert.ok(!Missions.offers(core,{}).includes('heart'));
 assert.ok(!Missions.offers(other,{heart:true}).includes('heart'));
 assert.ok(!Missions.offers(core,{heart:true,done:{['heart:'+core.id]:true}}).includes('heart'));
 assert.ok(!runAt(false).state.offers.includes('heart'));
 assert.ok(runAt(true).state.offers.includes('heart'));
 assert.equal(Missions.MISSIONS.heart.name,'Beyond the core');
});

test('flown: the lights in order, URSA\'s drones after the ship, then the heart, where the run waits for the choice; chosen, the mission is done',()=>{
 const run=runAt(true),events=[];
 assert.ok(run.take('heart'));const f=run.state.fight;
 assert.equal(f.kind,'heart');assert.equal(f.bears.length,Missions.MISSIONS.heart.bears);
 assert.equal(run.state.events.find(e=>e.kind==='mission').mission,'heart');
 for(const g of f.gates)through(run,g,events);
 assert.deepEqual(events.filter(e=>e.kind==='gate').map(e=>e.gate),f.gates.map((_,i)=>i+1));
 // On to the heart: there, the drones stop, and the run waits.
 const s=run.state.flight.ship,h=f.heart;
 Object.assign(s,{x:h.x,y:h.y+h.r+6,z:h.z,vx:0,vy:-60,vz:0,speed:60});s.pitch=-1.2;
 for(let i=0;i<60&&!f.arrived;i++){run.step(.05,{thrust:true});events.push(...run.state.events);}
 assert.ok(f.arrived);assert.equal(f.bears.length,0);
 // It holds there while the choice waits.
 run.step(.5,{thrust:true});assert.equal(run.state.flight.ship.speed,0);assert.equal(run.state.events.filter(e=>e.kind==='heart').length,0);assert.equal(events.filter(e=>e.kind==='heart').length,1);
 assert.equal(run.state.fight,f,'the mission waits for the choice');
 const score=run.state.score;
 assert.equal(run.heartDone(),true);
 assert.equal(run.state.fight,null);assert.equal(run.state.score,score+Missions.MISSIONS.heart.reward);
 assert.deepEqual(run.state.events.find(e=>e.kind==='done'),{kind:'done',mission:'heart',points:Missions.MISSIONS.heart.reward});
 assert.ok(!run.state.offers.includes('heart'),'done once');
 assert.equal(run.heartDone(),false,'nothing to finish now');
});

test('turned back at the heart, the mission ends without a choice, and the core offers it again',()=>{
 const run=runAt(true);run.take('heart');const f=run.state.fight;
 assert.equal(run.heartLeave(),false,'not before the heart');
 f.arrived=true;f.bears.length=0;
 assert.equal(run.heartLeave(),true);assert.equal(run.state.fight,null);
 assert.deepEqual(run.state.events.find(e=>e.kind==='left'),{kind:'left',mission:'heart'});
 assert.ok(run.state.offers.includes('heart'));
});

test('at the heart, URSA and Isa speak, naming the pilot, and keep the story\'s rules',()=>{
 const S=require('./static/keys/story.js');
 const said=S.heartLines({pilot:'Ash'});assert.deepEqual(said.map(l=>l.who),['ursa','ursa','isa']);
 assert.match(said.map(l=>l.text).join(' '),/Ash/);assert.doesNotMatch(S.heartLines().map(l=>l.text).join(' '),/[{}]/);
 const text=S.AT_HEART.map(l=>l[1]).join(' ');
 assert.ok(!/\b(usd|dollars?|price|prices|buy|sell|hold|profit|loss|gains?|wallet|token|reward|prize|pump|dump|moon|bullish|bearish|btc|eth|sol)\b/i.test(text));
});

// Codex on #449: the run's eligibility follows the story as it changes mid-run, so the argument unlocked by a third
// Whale evacuation brings the offer, and a choice made elsewhere takes it away; a flight under way is left alone.
test('the heart offer follows the story mid-run: offered once it\'s due, gone once a choice is made, a flight under way left alone',()=>{
 const run=runAt(false);assert.ok(!run.state.offers.includes('heart'));
 run.setHeart(true);assert.ok(run.state.offers.includes('heart'));
 run.setHeart(false);assert.ok(!run.state.offers.includes('heart'));
 run.setHeart(true);run.take('heart');const f=run.state.fight;
 run.setHeart(false);assert.equal(run.state.fight,f,'the flight under way goes on');assert.deepEqual(run.state.offers,[]);
});
