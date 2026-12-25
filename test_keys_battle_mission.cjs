// A world won or lost (docs/BATTLES.md; static/keys/fight.js and missions.js): once the Hush's shoal over the quietened
// system is dealt with, its world offers the battle for its valley. The run waits while it's fought; won, the world is
// held for the reward; lost, the Hush hold it and it offers the battle again, this run and the next. Pure and seeded.
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Fight=require('./static/keys/fight.js'),Missions=require('./static/keys/missions.js');
const coin=(id,rank,change,home)=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home});
const snapshot=()=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('veil',3,null,'glass-verge'),coin('dellin',6,.5,'glass-verge')]});
const galaxy=()=>World.build(snapshot(),5),at=(g,id)=>g.systems.findIndex(s=>s.id===id);
const steps=(run,seconds,input={},dt=.016)=>{const events=[];for(let t=0;t<seconds-1e-9;t+=dt){run.step(dt,input);events.push(...run.state.events);}return events;};
const R=Missions.MISSIONS.battle.reward;

test('the battle is offered where the Hush have landed: the quietened system once its shoal is done, never before, and never on a held world',()=>{
 const g=galaxy(),veil=g.systems[at(g,'veil')],other=g.systems[at(g,'elthera')];
 assert.deepEqual(Missions.offers(veil,{hush:'veil'}),['shoal']);
 assert.deepEqual(Missions.offers(veil,{hush:'veil',done:{'shoal:veil':true}}),['battle']);
 // A shoal left or lost isn't dealt with.
 assert.deepEqual(Missions.offers(veil,{hush:'veil',done:{'shoal:veil':false}}),['shoal']);
 assert.deepEqual(Missions.offers(veil,{hush:'veil',done:{'shoal:veil':true,'battle:veil':true}}),[]);
 assert.deepEqual(Missions.offers(veil,{hush:'veil',done:{'shoal:veil':true},worlds:{veil:'held'}}),[]);
 // A world lost before offers the battle again, wherever the Hush are this run, alongside what it offers anyway.
 assert.equal(Missions.offers(other,{hush:'veil'}).includes('battle'),false);
 const lost=Missions.offers(other,{hush:'veil',worlds:{elthera:'lost'}});assert.equal(lost[0],'battle');assert.ok(lost.length>1);
 assert.equal(Missions.offers(other,{hush:'veil',worlds:{elthera:'held'}}).includes('battle'),false);
 // Odd names are no world's.
 assert.equal(Missions.offers(other,{worlds:{constructor:'lost',__proto__:'lost'}}).includes('battle'),false);
});

test('taking the battle makes the run wait, with a seed for its valley; won, the world is held, for the reward, and the mission is done',()=>{
 const g=galaxy(),run=Fight.createRun({galaxy:g,seed:77,at:at(g,'veil'),note:true});
 run.state.done['shoal:veil']=true;run.step(.016);
 // The offer is worked out as the run arrives or a mission ends: here, asked for afresh.
 run.state.offers=Missions.offers(g.systems[at(g,'veil')],{hush:run.state.hush,done:run.state.done,worlds:run.state.worlds});
 assert.deepEqual(run.state.offers,['battle']);assert.equal(run.take('battle'),true);
 const e=run.state.events.find(x=>x.kind==='mission');assert.equal(e.mission,'battle');assert.equal(e.world,'veil');assert.ok(Number.isInteger(e.seed)&&e.seed>0);
 // The same run and system always fight over the same valley.
 const again=Fight.createRun({galaxy:galaxy(),seed:77,at:at(g,'veil'),note:true});again.state.offers=['battle'];again.take('battle');
 assert.equal(again.state.events.find(x=>x.kind==='mission').seed,e.seed);
 // While it's fought the ship holds still, whatever the controls say, and nothing is lost.
 const s=run.state.flight.ship,was={x:s.x,y:s.y,z:s.z};steps(run,2,{thrust:true,boost:true,fire:true});
 assert.deepEqual({x:s.x,y:s.y,z:s.z},was);assert.equal(run.state.shields,Fight.SHIP.shields);assert.equal(run.state.lasers.length,0);
 // Nonsense isn't a result.
 assert.equal(run.battleDone('nobody'),false);assert.equal(run.state.fight.kind,'battle');
 const before=run.state.score,missions=run.state.missions;assert.equal(run.battleDone('starherd'),true);
 assert.deepEqual(run.state.events.find(x=>x.kind==='battled'),{kind:'battled',winner:'starherd',world:'veil',system:at(g,'veil'),points:R});
 assert.equal(run.state.score,before+R);assert.equal(run.state.missions,missions+1);assert.equal(run.state.fight,null);
 assert.deepEqual(run.state.worlds,{veil:'held'});assert.equal(run.state.done['battle:veil'],true);assert.deepEqual(run.state.offers,[]);
 assert.equal(run.battleDone('starherd'),false);assert.equal(run.battleLeave(),false);
});

test('lost, the Hush hold the world and it offers the battle again, in this run and the next; turned back from, nothing changes',()=>{
 const g=galaxy(),run=Fight.createRun({galaxy:g,seed:77,at:at(g,'veil'),note:true});run.state.done['shoal:veil']=true;run.state.offers=['battle'];
 assert.equal(run.take('battle'),true);assert.equal(run.battleLeave(),true);
 assert.deepEqual(run.state.events.find(x=>x.kind==='left'),{kind:'left',mission:'battle'});
 assert.deepEqual(run.state.worlds,{});assert.deepEqual(run.state.offers,['battle']);
 const score=run.state.score;assert.equal(run.take('battle'),true);assert.equal(run.battleDone('hush'),true);
 assert.deepEqual(run.state.events.find(x=>x.kind==='battled'),{kind:'battled',winner:'hush',world:'veil',system:at(g,'veil'),points:0});
 assert.equal(run.state.score,score);assert.deepEqual(run.state.worlds,{veil:'lost'});assert.deepEqual(run.state.offers,['battle']);
 // The next run, told what's held and lost, offers the lost world's battle at once, wherever the Hush are; and a win there holds it.
 const next=Fight.createRun({galaxy:galaxy(),seed:5,at:at(g,'veil'),worlds:{veil:'lost',elthera:'held',' bad id ':'lost',dellin:'won'}});
 assert.deepEqual(next.state.worlds,{veil:'lost',elthera:'held'});assert.ok(next.state.offers.includes('battle'));
 assert.equal(next.take('battle'),true);assert.equal(next.battleDone('starherd'),true);assert.equal(next.state.worlds.veil,'held');
 assert.equal(next.state.offers.includes('battle'),false);
});

test('the battle turned back from is the one that waits, over the same valley however often; after a loss the next is a new one',()=>{
 const g=galaxy(),run=Fight.createRun({galaxy:g,seed:77,at:at(g,'veil'),note:true});run.state.done['shoal:veil']=true;run.state.offers=['battle'];
 const seed=()=>{assert.equal(run.take('battle'),true);return run.state.events.filter(x=>x.kind==='mission').pop().seed;};
 const first=seed();for(let i=0;i<3;i++){run.battleLeave();assert.equal(seed(),first);}
 run.battleDone('hush');const next=seed();assert.notEqual(next,first);
 run.battleLeave();assert.equal(seed(),next);
});
