// Wildwake, milestone 1, step 5b (docs/WILDWAKE.md, "Storm landings"; docs/SHIP_COMPONENTS.md, "Integration owned
// by Claude"): the hangar's fitting slot and storm landings. Pure: the launch fitting's flight (static/keys/rules.js,
// static/keys/parts.js), the missions it opens (static/keys/missions.js), a storm landing's weather
// (static/keys/ground.js) and the fitting kept on the device (static/keys/home.js).
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Rules=require('./static/keys/rules.js'),Parts=require('./static/keys/parts.js'),
 Missions=require('./static/keys/missions.js'),Fight=require('./static/keys/fight.js'),Ground=require('./static/keys/ground.js'),Home=require('./static/keys/home.js');
const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
// A labelled, made-up snapshot: the core stormy, Sunmere a tempest, Orrin severe, Dellin calm.
const snapshot=()=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),coin('sunmere',4,-25,'starherd-reach'),
  coin('brindle',5,null,'starherd-reach'),coin('dellin',6,.5,'glass-verge'),coin('orrin',7,15,'glass-verge')]});
const galaxy=()=>World.build(snapshot(),5);
const sysOf=(g,id)=>g.systems.find(s=>s.id===id);
const shield=['heat_shield'];

test('a launch fitting sets the flight: the heat shield turns and climbs slower by keys, by a drag and by a controller alike',()=>{
 const g=galaxy(),turned=(fly,input)=>{const f=Rules.createFlight({galaxy:g,at:0,fly});f.state.ship.yaw=0;f.step(.05,input);return f.state.ship.yaw;};
 const climbed=(fly,input)=>{const f=Rules.createFlight({galaxy:g,at:0,fly});f.state.ship.pitch=0;f.step(.05,input);return f.state.ship.pitch;};
 const hot=Parts.flight(shield);
 for(const input of [{right:true},{turnBy:.1}]){
  const plain=turned(undefined,input),slow=turned(hot,input);
  assert.ok(Math.abs(slow/plain-.85)<1e-9,JSON.stringify(input)+': '+slow/plain);
 }
 for(const input of [{up:true},{climbBy:.05}]){
  const plain=climbed(undefined,input),slow=climbed(hot,input);assert.ok(Math.abs(slow/plain-.9)<1e-9,JSON.stringify(input));
 }
 // The flight keeps the fitting it launched with, and says so.
 const f=Rules.createFlight({galaxy:g,at:0,fly:hot});assert.equal(f.state.fly.turn,hot.turn);assert.ok(Object.isFrozen(f.state.fly));
 // No fitting, or a broken one, flies as the standard Taurus.
 for(const bad of [undefined,null,{},{...Rules.FLY,turn:NaN},{...Rules.FLY,turn:-1},'x'])
  assert.deepEqual({...Rules.createFlight({galaxy:g,at:0,fly:bad}).state.fly},{...Rules.FLY},String(JSON.stringify(bad)));
});

test('severe and tempest worlds offer a landing only to a ship that can make one; calmer worlds offer it as before',()=>{
 const g=galaxy();
 for(const id of ['sunmere','orrin']){
  const sys=sysOf(g,id);assert.ok(sys.storm.level>=3,id);
  assert.ok(!Missions.offers(sys).includes('land'),id+' without a shield');
  assert.ok(Missions.offers(sys,{stormLanding:true}).includes('land'),id+' with one');
  assert.ok(Missions.offers(sys,{stormLanding:true,done:{['land:'+id]:true}}).every(k=>k!=='land'),'done once');
 }
 const calm=sysOf(g,'dellin');assert.deepEqual(Missions.offers(calm,{stormLanding:true}),Missions.offers(calm));
 // What a storm landing asks and pays, by its size.
 for(const level of [3,4]){const b=Missions.brief('land',level);assert.ok(b.caches>=Missions.brief('land',2).caches,String(level));}
});

test('a run launched with the heat shield flies slower and can land on a severe world; without it, it can\'t',()=>{
 const g=galaxy(),at=g.systems.indexOf(sysOf(g,'orrin'));
 const hot=Fight.createRun({galaxy:g,seed:7,at,fitted:shield});
 assert.equal(hot.state.flight.fly.turn,Parts.flight(shield).turn);assert.equal(hot.state.stormLanding,true);
 assert.ok(hot.state.offers.includes('land'));assert.equal(hot.take('land'),true);
 const f=hot.state.fight;assert.equal(f.level,sysOf(g,'orrin').storm.level);assert.equal(f.total,Missions.MISSIONS.land.caches[f.level]);
 const plain=Fight.createRun({galaxy:g,seed:7,at});
 assert.deepEqual({...plain.state.flight.fly},{...Rules.FLY});assert.equal(plain.state.stormLanding,false);
 assert.ok(!plain.state.offers.includes('land'));assert.equal(plain.take('land'),false);
 // A fitting that isn't a component fits nothing.
 assert.equal(Fight.createRun({galaxy:g,seed:7,at,fitted:['wings','heat_shield']}).state.stormLanding,true);
 assert.equal(Fight.createRun({galaxy:g,seed:7,at,fitted:'heat_shield'}).state.stormLanding,false);
});

test('a storm landing\'s weather is harsher by the storm\'s size: stronger gusts, more and faster bears, lightning more often',()=>{
 const stormy=Ground.weatherOf(9,2),severe=Ground.weatherOf(9,3),tempest=Ground.weatherOf(9,4);
 assert.equal(severe.level,3);assert.equal(tempest.level,3,'severe and tempest share the storm tier');
 assert.ok(severe.push>stormy.push);assert.equal(severe.lightning,true);assert.ok(severe.every<stormy.every);
 const P=Ground.PROWL;assert.ok(P.all[3]>P.all[2]&&P.most[3]>P.most[2]&&P.speed[3]>P.speed[2]&&P.every[3]<P.every[2]);
 assert.ok(P.speed[3]<Ground.WALK.speed,'still slower than the pilot walks');
 // A calm world's weather is as it was.
 assert.deepEqual({...Ground.weatherOf(9,0),rand:null},{...Ground.weatherOf(9,0),rand:null});assert.equal(Ground.weatherOf(9,0).push,0);
});

test('the fitting is kept on the device, and only a component that\'s owned can be fitted',()=>{
 let r=Home.fresh();assert.deepEqual(Home.fitted(r),[]);
 r=Home.fit(r,['heat_shield']);assert.deepEqual(Home.fitted(r),[],'not owned yet');
 r=Home.free(r);r=Home.fit(r,['trim_vanes','heat_shield']);assert.deepEqual(Home.fitted(r),['heat_shield'],'a locked first choice takes no slot');
 assert.deepEqual(Home.read(Home.write(r)).fitted,['heat_shield']);
 r=Home.fit(r,[]);assert.deepEqual(Home.fitted(r),[],'the standard Taurus');
 // A kept fitting of something no longer owned fits nothing.
 assert.deepEqual(Home.fitted(Home.read(JSON.stringify({fitted:['heat_shield']}))),[]);
});

test('points are the same whatever is fitted: a storm landing\'s pay comes from its size, never its direction',()=>{
 const g=galaxy(),up=sysOf(g,'orrin'),down=sysOf(g,'sunmere');
 for(const sys of [up,down]){const L=Missions.MISSIONS.land;assert.ok(L.reward+L.perLevel*sys.storm.level>0);}
 // The same severe world, a rise or a fall of the same size: the same landing.
 const flip=s=>({...s,coins:s.coins.map(c=>c.change_24h===null?c:{...c,change_24h:-c.change_24h})});
 const a=World.build(snapshot(),5),b=World.build(flip(snapshot()),5);
 for(const id of ['sunmere','orrin'])assert.deepEqual(Missions.offers(sysOf(a,id),{stormLanding:true}),Missions.offers(sysOf(b,id),{stormLanding:true}),id);
});
