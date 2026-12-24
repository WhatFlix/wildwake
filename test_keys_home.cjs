'use strict';
// Wildwake's home sector (static/keys/home.js): the record kept on the device, which worlds can be a home, and where a
// run starts. Made-up snapshots only.
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('./static/keys/home.js'),World=require('./static/keys/world.js');
const coin=(id,name,rank,change,home)=>({id,name,symbol:id.slice(0,4),rank,price:1,market_cap:2e12/Math.pow(rank,1.8),change_24h:change,labels:[],home});
const snapshot=(changes={})=>({ok:true,fetched_at:'2026-11-06T18:00:00Z',available:true,
 coins:[coin('corvane','Corvane',1,1.2,null),coin('elthera','Elthera',2,-2.5,'glass-verge'),coin('harbren','Harbren',3,.01,'glass-verge'),
  coin('sunmere','Sunmere',4,-6.4,'starherd-reach'),coin('dapple','Dapple',5,12,null),coin('tamsin','Tamsin',6,-.4,'starherd-reach')]
  .map(c=>({...c,...(changes[c.id]||{})})),
 constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}]});
const NOW=Date.parse('2026-11-06T18:30:00Z');

test('a home is chosen from the calm worlds among the largest, the same whatever the seed lays out',()=>{
 const a=H.choices(World.build(snapshot(),1)),b=H.choices(World.build(snapshot(),987654));
 assert.deepEqual(a.map(c=>c.id),['corvane','harbren','tamsin']);
 assert.deepEqual(b.map(c=>c.id),a.map(c=>c.id));
 // Never a stormy or an uncharted world; with none calm, breezy ones.
 const stormy=World.build(snapshot({corvane:{change_24h:-30},harbren:{change_24h:3},tamsin:{change_24h:null}}),1);
 assert.deepEqual(H.choices(stormy).map(c=>c.id),['elthera','harbren']);
});

test('a home is kept by its coin\'s exact id, and every run starts there whatever the seed',()=>{
 let r=H.choose(H.fresh(),World.build(snapshot(),1),'tamsin',NOW);
 assert.deepEqual(r.home,{id:'tamsin',name:'Tamsin',chosen_at:'2026-11-06T18:30:00.000Z'});
 r=H.read(H.write(r));
 for(const seed of [1,2,3,4242]){
  const g=World.build(snapshot(),seed),at=H.startAt(r,g);
  assert.equal(g.systems[at.index].id,'tamsin');assert.equal(at.missing,false);
 }
 // Only one of this galaxy's choices can be a home: not a stormy world, and never by a name or a ticker.
 assert.equal(H.choose(H.fresh(),World.build(snapshot(),1),'sunmere',NOW).home,null);
 assert.equal(H.choose(H.fresh(),World.build(snapshot(),1),'Tamsin',NOW).home,null);
});

test('a home that has left the snapshot starts the run at the core and says so, and nothing kept is lost',()=>{
 const r=H.choose(H.fresh(),World.build(snapshot(),1),'tamsin',NOW);
 const gone={...snapshot(),coins:snapshot().coins.filter(c=>c.id!=='tamsin')};
 const at=H.startAt(r,World.build(gone,1));
 assert.deepEqual({index:at.index,missing:at.missing,name:at.home.name},{index:0,missing:true,name:'Tamsin'});
 assert.equal(H.startAt(r,World.build(snapshot(),1)).missing,false);
 // No home yet: the core, and the page asks.
 assert.deepEqual(H.startAt(H.fresh(),World.build(snapshot(),1)),{index:0,home:null,missing:false});
 assert.equal(H.needs(H.fresh()),true);assert.equal(H.needs(r),false);
});

// The game once built practice galaxies, and kept a home, places and ruins for them apart. It builds none now.
test('what an old save kept for a practice galaxy is let go, and everything else in it is kept',()=>{
 const at='2026-11-11T12:00:00.000Z',old={version:1,home:{id:'corvane',name:'Corvane',chosen_at:at},practice:{id:'practice-3',name:'Calion',chosen_at:at},
  places:{corvane:{found:{ruin:at},name:'Corvane'}},practice_places:{'practice-3':{found:{ruin:at}}},
  ruins:{corvane:{at,name:'Corvane'}},practice_ruins:{'practice-3':{at}},brought:4};
 const r=H.read(JSON.stringify(old));
 for(const key of ['practice','practice_places','practice_ruins'])assert.equal(key in r,false,key);
 assert.equal(r.home.id,'corvane');assert.equal(r.brought,4);assert.deepEqual(Object.keys(r.places),['corvane']);
 assert.deepEqual(H.ruins(r),[{world:'corvane',name:'Corvane',at}]);
 assert.equal(H.write(r).includes('practice'),false);
});

test('a broken or edited record reads as the nearest whole one, and keeps what a newer page wrote',()=>{
 for(const text of ['',null,'not json','[]','{"home":"corvane"}','{"home":{"id":"<script>"}}','{"home":{"id":"x","chosen_at":"never"}}'])
  assert.doesNotThrow(()=>H.read(text));
 assert.equal(H.read('{"home":{"id":"<script>"}}').home,null);
 assert.equal(H.read('{"home":{"id":"x","chosen_at":"never"}}').home.chosen_at,null);
 const later={home:{id:'corvane',name:'Corvane'},outposts:{sunmere:{tiers:{pad:'2026-11-06T22:00:00.000Z'}}},fitted:['heat_shield','bad id!'],freighter:{seams_open:[1,2]}};
 const r=H.read(JSON.stringify(later));
 assert.deepEqual(r.outposts,later.outposts);assert.deepEqual(r.fitted,['heat_shield']);assert.deepEqual(r.freighter,{seams_open:[1,2],done:false});
 assert.equal(H.read(H.write(r)).home.id,'corvane');
});

test('it reads nothing of the account\'s and has no money in it',()=>{
 const src=require('node:fs').readFileSync('static/keys/home.js','utf8').replace(/\/\/.*$/gm,'');
 assert.doesNotMatch(src,/fetch|XMLHttpRequest|localStorage|holding|wallet|price|usd/i);
});

test('tidying an old save on Wildwake\'s own galaxy drops stale worlds while keeping earned progress',()=>{
 const own=World.build(World.own(NOW),1),realStar=own.systems[0];
 const legacy=H.read(JSON.stringify({
  home:{id:'old-world',name:'Old World',chosen_at:'2026-11-06T18:30:00.000Z'},
  outposts:{'old-world':{tiers:{pad:'2026-11-06T18:30:00.000Z'}},[realStar.id]:{tiers:{pad:'2026-11-06T18:30:00.000Z'}}},
  visits:{'old-world':{tiers:{pad:true},pilot:'Ada',at:'2026-11-06T18:30:00.000Z'}},
  ruins:{'old-world':{at:'2026-11-06T18:30:00.000Z',name:'Old World'},[realStar.id]:{at:'2026-11-06T18:30:00.000Z',name:realStar.coin.name}},
  freighter:{seams_open:[0,1],done:false},components:['heat_shield'],fitted:['heat_shield'],sidearms:['lance'],resources:{'old-world':9},brought:4,
 }));
 const clean=H.prune(legacy,own);
 assert.equal(clean.home,null,'stale home cleared so the pilot picks a real Wildwake world');
 assert.equal(H.needs(clean),true);
 assert.deepEqual(Object.keys(clean.outposts),[realStar.id]);
 assert.deepEqual(Object.keys(clean.visits),[]);
 assert.deepEqual(Object.keys(clean.ruins),[realStar.id]);
 assert.deepEqual(clean.freighter,{seams_open:[0,1],done:false});
 assert.deepEqual(clean.components,['heat_shield']);assert.deepEqual(clean.fitted,['heat_shield']);
 assert.deepEqual(clean.sidearms,['lance']);assert.equal(clean.brought,4);assert.equal(H.resourceTotal(clean),9);
 // On non-own synthetic snapshots, prune leaves the record untouched.
 assert.deepEqual(H.prune(legacy,World.build(snapshot(),1)).home,legacy.home);
});
