// Calling a mission off (Seb, 7 November: "a way to cancel a mission you're currently on"). From the pause card, the
// mission under way is dropped as leaving the system drops it: no points, nothing marked done, and it's on offer again.
// Not while the ship is down in a valley (climb aboard first), mid-jump, or with a mothership breaking up (that raid is
// won: get clear). Pure: the run (static/keys/fight.js).
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Fight=require('./static/keys/fight.js');
const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
// A labelled, made-up snapshot, as in test_keys_carrier.cjs.
const snapshot=()=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'ethereum',name:'Ethereum',supported:true},{id:'solana',name:'Solana',supported:true}],
 coins:[coin('bitcoin',1,7,null),coin('ethereum',2,-3,'ethereum'),coin('tether',3,.01,'ethereum',{labels:['Stablecoin']}),coin('solana',4,-25,'solana'),
  coin('bonk',5,null,'solana'),coin('degen',6,.5,'ethereum'),coin('arbitrum',7,15,'ethereum')]});
const runAt=id=>{const galaxy=World.build(snapshot(),5);return Fight.createRun({galaxy,seed:77,at:galaxy.systems.findIndex(s=>s.id===id)});};

test('a mission under way is called off: nothing scored or marked done, and it\'s on offer again',()=>{
 for(const id of ['solana','arbitrum','degen']){
  const run=runAt(id),r=run.state,kind=r.offers[0];assert.ok(kind,id);
  const score=r.score,done={...r.done};
  assert.equal(run.take(kind),true);for(let i=0;i<20;i++)run.step(.016,{fire:true});
  assert.equal(run.callOff(),true,id);
  assert.equal(r.fight,null);assert.deepEqual(r.events.slice(-1),[{kind:'calledoff',mission:kind}]);
  assert.equal(r.score,score);assert.deepEqual(r.done,done);assert.equal(r.missions,0);
  assert.ok(r.offers.includes(kind),id+': on offer again');
 }
});

test('nothing to call off without a mission; not while the ship is down, mid-jump, or with a mothership breaking up',()=>{
 {const run=runAt('solana');assert.equal(run.callOff(),false);assert.deepEqual(run.state.events,[]);}
 {const run=runAt('degen'),r=run.state;assert.equal(run.take('land'),true);r.fight.phase='ground';
  assert.equal(run.callOff(),false);assert.ok(r.fight);}
 {const run=runAt('solana'),r=run.state;assert.equal(run.take(r.offers[0]),true);r.fight.escape={at:0,until:9};
  assert.equal(run.callOff(),false);assert.ok(r.fight);}
 {const run=runAt('solana'),r=run.state;assert.equal(run.take(r.offers[0]),true);r.flight.jump={to:0};
  assert.equal(run.callOff(),false);assert.ok(r.fight);}
});
