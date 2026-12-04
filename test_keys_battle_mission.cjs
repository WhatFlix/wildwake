const test=require("node:test"),assert=require("node:assert/strict");
const World=require("./static/keys/world.js");
const Hush=require("./static/keys/hush.js");
const Missions=require("./static/keys/missions.js");
const Fight=require("./static/keys/fight.js");

function sixty(){
 return World.build(World.own(Date.UTC(2026,11,4,12,0,0)),4242);
}

test("battleWorlds picks up to three distinct non-port contested worlds deterministically",()=>{
 const g=sixty(),hush=Hush.hushWorld(g,4242);
 const a=Missions.battleWorlds(g,4242,hush),b=Missions.battleWorlds(g,4242,hush);
 assert.deepEqual(a,b);
 assert.equal(a.length,3);
 assert.equal(new Set(a).size,3);
 assert.ok(a.includes(hush),"includes the Hush shoal world as a warfront");
 for(const id of a){
  const sys=g.systems.find(s=>s.id===id);
  assert.ok(sys&&!sys.port&&!sys.uncharted&&!sys.core);
 }
});

test("createRun leaves battles opt-in so existing runs stay untouched",()=>{
 const g=sixty();
 const off=Fight.createRun({galaxy:g,seed:4242});
 assert.deepEqual(off.state.contested,[]);
 assert.ok(!off.state.offers.includes("battle"));
});

test("taking a planetary battle runs the deterministic 5v5 valley clash, accepts orders, and records victory or defeat",()=>{
 const g=sixty(),homeId=g.systems[0].id;
 const run=Fight.createRun({galaxy:g,seed:4242,battles:true,battleAt:homeId});
 assert.ok(run.state.contested.includes(homeId));
 assert.ok(run.state.offers.includes("battle"));
 assert.equal(run.take("battle"),true);
 assert.equal(run.state.fight.kind,"battle");
 assert.ok(run.state.fight.battle);
 assert.equal(run.state.fight.battle.state.units.length,10);

 // Order all Starherd units to attack/charge the nearest Hush units.
 const units=run.state.fight.battle.state.units;
 const hushFirst=units.find(u=>u.side==="hush");
 let ordered=0;
 for(const u of units){
  if(u.side!=="starherd")continue;
  if(run.battleOrder(u.id,{kind:u.kind==="bulls"?"charge":"attack",target:hushFirst.id}))ordered++;
 }
 assert.equal(ordered,5);

 // Tactical slow-motion scales battle step speed without breaking determinism.
 run.setBattleSpeed(.3);
 assert.equal(run.state.battleSpeed,.3);
 run.setBattleSpeed(1);

 // Step battle forward until contact/charge events occur and verify event wrapping keeps kind==="battle".
 let sawBattleEvent=false;
 for(let i=0;i<600&&run.state.fight&&run.state.fight.kind==="battle";i++){
  run.step(.1,{});
  for(const e of run.state.events){
   if(e.kind==="battle"){sawBattleEvent=true;assert.ok(typeof e.event==="string"&&e.event.length>0);}
  }
 }
 assert.ok(sawBattleEvent,"forwarded battle events with kind==='battle' and event name");

 // Stepping to completion resolves into either heldWorlds or lostWorlds cleanly.
 for(let i=0;i<7000&&run.state.fight&&run.state.fight.kind==="battle";i++)run.step(.1,{});
 assert.equal(run.state.fight,null,"battle ended cleanly");
 assert.ok(run.state.heldWorlds.includes(homeId)||run.state.lostWorlds.includes(homeId),"world outcome recorded on campaign state");
});

test("withdrawing from a planetary battle puts the mission back on offer",()=>{
 const g=sixty(),homeId=g.systems[0].id;
 const run=Fight.createRun({galaxy:g,seed:99,battles:true,battleAt:homeId});
 assert.equal(run.take("battle"),true);
 assert.equal(run.callOff(),true);
 assert.equal(run.state.fight,null);
 assert.ok(run.state.offers.includes("battle"));
});
