'use strict';
// Wildwake's home sector (static/keys/home.js): the record kept on the device, which worlds can be a home, and where a
// run starts. Made-up snapshots only.
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('./static/keys/home.js'),World=require('./static/keys/world.js');
const coin=(id,name,rank,change,home)=>({id,name,symbol:id.slice(0,4),rank,price:1,market_cap:2e12/Math.pow(rank,1.8),change_24h:change,labels:[],home});
const snapshot=(changes={})=>({ok:true,fetched_at:'2026-11-06T18:00:00Z',available:true,
 coins:[coin('bitcoin','Bitcoin',1,1.2,null),coin('ethereum','Ethereum',2,-2.5,'ethereum'),coin('tether','Tether',3,.01,'ethereum'),
  coin('solana','Solana',4,-6.4,'solana'),coin('dogecoin','Dogecoin',5,12,null),coin('jupiter','Jupiter',6,-.4,'solana')]
  .map(c=>({...c,...(changes[c.id]||{})})),
 constellations:[{id:'ethereum',name:'Ethereum',supported:true},{id:'solana',name:'Solana',supported:true}]});
const NOW=Date.parse('2026-11-06T18:30:00Z');

test('a home is chosen from the calm worlds among the largest, the same whatever the seed lays out',()=>{
 const a=H.choices(World.build(snapshot(),1)),b=H.choices(World.build(snapshot(),987654));
 assert.deepEqual(a.map(c=>c.id),['bitcoin','tether','jupiter']);
 assert.deepEqual(b.map(c=>c.id),a.map(c=>c.id));
 // Never a stormy or an uncharted world; with none calm, breezy ones.
 const stormy=World.build(snapshot({bitcoin:{change_24h:-30},tether:{change_24h:3},jupiter:{change_24h:null}}),1);
 assert.deepEqual(H.choices(stormy).map(c=>c.id),['ethereum','tether']);
});

test('a home is kept by its coin\'s exact id, and every run starts there whatever the seed',()=>{
 let r=H.choose(H.fresh(),World.build(snapshot(),1),'jupiter',NOW);
 assert.deepEqual(r.home,{id:'jupiter',name:'Jupiter',chosen_at:'2026-11-06T18:30:00.000Z'});
 r=H.read(H.write(r));
 for(const seed of [1,2,3,4242]){
  const g=World.build(snapshot(),seed),at=H.startAt(r,g);
  assert.equal(g.systems[at.index].id,'jupiter');assert.equal(at.missing,false);
 }
 // Only one of this galaxy's choices can be a home: not a stormy world, and never by a name or a ticker.
 assert.equal(H.choose(H.fresh(),World.build(snapshot(),1),'solana',NOW).home,null);
 assert.equal(H.choose(H.fresh(),World.build(snapshot(),1),'Jupiter',NOW).home,null);
});

test('a home that has left the snapshot starts the run at the core and says so, and nothing kept is lost',()=>{
 const r=H.choose(H.fresh(),World.build(snapshot(),1),'jupiter',NOW);
 const gone={...snapshot(),coins:snapshot().coins.filter(c=>c.id!=='jupiter')};
 const at=H.startAt(r,World.build(gone,1));
 assert.deepEqual({index:at.index,missing:at.missing,name:at.home.name},{index:0,missing:true,name:'Jupiter'});
 assert.equal(H.startAt(r,World.build(snapshot(),1)).missing,false);
 // No home yet: the core, and the page asks.
 assert.deepEqual(H.startAt(H.fresh(),World.build(snapshot(),1)),{index:0,home:null,missing:false});
 assert.equal(H.needs(H.fresh(),World.build(snapshot(),1)),true);assert.equal(H.needs(r,World.build(snapshot(),1)),false);
});

test('a practice galaxy keeps a home of its own, apart from the market\'s',()=>{
 const p=World.practice(7),pick=H.choices(p)[0];
 assert.ok(pick,'a practice galaxy offers a home');
 let r=H.choose(H.fresh(),World.build(snapshot(),1),'bitcoin',NOW);
 r=H.choose(r,p,pick.id,NOW);
 assert.equal(r.home.id,'bitcoin');assert.equal(r.practice.id,pick.id);
 assert.equal(H.startAt(r,World.build(snapshot(),1)).home.id,'bitcoin');
 assert.equal(H.startAt(r,World.practice(7)).home.id,pick.id);
});

test('a broken or edited record reads as the nearest whole one, and keeps what a newer page wrote',()=>{
 for(const text of ['',null,'not json','[]','{"home":"bitcoin"}','{"home":{"id":"<script>"}}','{"home":{"id":"x","chosen_at":"never"}}'])
  assert.doesNotThrow(()=>H.read(text));
 assert.equal(H.read('{"home":{"id":"<script>"}}').home,null);
 assert.equal(H.read('{"home":{"id":"x","chosen_at":"never"}}').home.chosen_at,null);
 const later={home:{id:'bitcoin',name:'Bitcoin'},outposts:{solana:{tiers:{pad:'2026-11-06T22:00:00.000Z'}}},fitted:['heat_shield','bad id!'],freighter:{seams_open:[1,2]}};
 const r=H.read(JSON.stringify(later));
 assert.deepEqual(r.outposts,later.outposts);assert.deepEqual(r.fitted,['heat_shield']);assert.deepEqual(r.freighter,{seams_open:[1,2],done:false});
 assert.equal(H.read(H.write(r)).home.id,'bitcoin');
});

test('it reads nothing of the account\'s and has no money in it',()=>{
 const src=require('node:fs').readFileSync('static/keys/home.js','utf8').replace(/\/\/.*$/gm,'');
 assert.doesNotMatch(src,/fetch|XMLHttpRequest|localStorage|holding|wallet|price|usd/i);
});
