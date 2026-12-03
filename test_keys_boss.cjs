// The Ursa Major in Wildwake (docs/WILDWAKE.md, "Bears"; static/keys/fight.js, BOSS): one of URSA's great
// drones, which comes to a tempest's defence once its last wave is turned, takes 14 hits, calls bears to it, and is
// thrown back from the world and the ship rather than lost. By the storm's size only.
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Fight=require('./static/keys/fight.js');

const coin=(id,rank,change,home)=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home});
// A labelled, made-up snapshot: the core stormy (7%), Elthera breezy (-3%), Sunmere a tempest (-25%).
const snapshot=(sign=1)=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,sign*7,null),coin('elthera',2,sign*-3,'glass-verge'),coin('sunmere',4,sign*-25,'starherd-reach'),coin('dellin',6,sign*.5,'glass-verge')]});
const B=Fight.BOSS;
// A defence at a world, taken, with its last wave already turned: the next step decides what comes after it.
function lastWaveDone(id,sign=1,seed=77){
 const g=World.build(snapshot(sign),5),run=Fight.createRun({galaxy:g,seed,at:g.systems.findIndex(s=>s.id===id)});
 assert.equal(run.take('defend'),true);const f=run.state.fight;Object.assign(f,{wave:f.waves,waiting:0,next:0});f.bears.length=0;
 return {run,f,r:run.state};
}
const steps=(run,seconds,input={},dt=.016)=>{const events=[];for(let t=0;t<seconds-1e-9;t+=dt){run.step(dt,typeof input==='function'?input():input);events.push(...run.state.events);}return events;};
// Face the ship at a bear, wherever it is.
const face=(run,b)=>{const s=run.state.flight.ship,dx=b.x-s.x,dy=b.y-s.y,dz=b.z-s.z,d=Math.hypot(dx,dy,dz);s.yaw=Math.atan2(dx,-dz);s.pitch=Math.asin(dy/d);};

test('the Ursa Major comes to a tempest\'s defence after its last wave, and nowhere else',()=>{
 const t=lastWaveDone('sunmere');assert.equal(t.f.level,4);
 let events=steps(t.run,.05);
 const boss=events.find(e=>e.kind==='boss');assert.deepEqual(boss,{kind:'boss',hits:B.hits});
 assert.equal(events.some(e=>e.kind==='defended'),false,'not defended yet');
 const u=t.f.bears.find(b=>b.type==='ursa');assert.ok(u);assert.equal(u.r,B.size);assert.equal(u.hp,B.hits);
 // A stormy world's defence is won as its last wave is turned.
 const s=lastWaveDone('corvane');assert.ok(s.f.level<B.level);
 events=steps(s.run,.05);assert.equal(events.some(e=>e.kind==='boss'),false);assert.ok(events.some(e=>e.kind==='defended'));
});

test('it takes 14 hits, each worth a little, the last turning it for 1,500 on top; then the world is defended',()=>{
 const {run,f,r}=lastWaveDone('sunmere');steps(run,.05);
 const u=f.bears.find(b=>b.type==='ursa'),s=r.flight.ship;
 // Held still in front of the ship, and nothing else comes.
 Object.assign(u,{speed:0,vx:0,vy:0,vz:0,x:s.x+40,y:s.y,z:s.z});f.boss.next=Infinity;face(run,u);
 const score=r.score,events=steps(run,6,()=>{face(run,u);return {fire:true};});
 const hits=events.filter(e=>e.kind==='bosshit');
 assert.equal(hits.length,B.hits-1);assert.deepEqual(hits.map(e=>e.left),Array.from({length:B.hits-1},(_,i)=>B.hits-1-i));
 const down=events.find(e=>e.kind==='bossdown');assert.ok(down);assert.equal(down.points,B.points);
 const bull=events.find(e=>e.kind==='bull');assert.ok(bull);
 const won=events.find(e=>e.kind==='defended');assert.ok(won,'defended once it\'s turned');
 assert.equal(r.score-score,(B.hits-1)*B.hit+B.points+bull.points+won.bonus);
});

test('every few seconds it calls two bears to it, while there are few enough about',()=>{
 const {run,f}=lastWaveDone('sunmere');steps(run,.05);
 const u=f.bears.find(b=>b.type==='ursa');Object.assign(u,{speed:0,vx:0,vy:0,vz:0});
 // Every bear held still, so none reaches the world or the ship and the count stays as called.
 const still=()=>{for(const o of f.bears){o.speed=0;o.vx=o.vy=o.vz=0;}return {};};
 const events=steps(run,B.every*2+.1,still);
 const roars=events.filter(e=>e.kind==='roar');assert.equal(roars.length,2);assert.equal(roars[0].first,true);assert.equal(roars[1].first,false);
 assert.equal(f.bears.length,1+2*B.calls);
 // With as many about as it allows, it calls none.
 while(f.bears.length<B.most)f.bears.push({...u,id:9000+f.bears.length,type:'bear',hp:undefined});
 const quiet=steps(run,B.every+.1,still);assert.equal(quiet.filter(e=>e.kind==='roar').length,0);
});

test('reaching the world it takes two pieces of its shield and is thrown back out; with the last, the world is overrun',()=>{
 const {run,f,r}=lastWaveDone('sunmere');steps(run,.05);
 const u=f.bears.find(b=>b.type==='ursa'),w=f.world;f.boss.next=Infinity;
 // Just outside the world, coming straight in.
 const gap=w.r+u.r*.6+.3;Object.assign(u,{x:w.x+gap,y:w.y,z:w.z,vx:-30,vy:0,vz:0,speed:30});
 r.flight.ship.y+=500;
 let events=steps(run,.1,{},.05);
 const landed=events.filter(e=>e.kind==='landed');assert.equal(landed.length,1,'once, however long the step');assert.equal(landed[0].boss,true);
 assert.equal(f.shield,5-B.land);assert.ok(f.bears.includes(u),'thrown back, not lost');
 assert.ok(Math.hypot(u.x-w.x,u.y-w.y,u.z-w.z)>w.r+30,'out where bears come in');
 // On the last two pieces: overrun.
 f.shield=2;Object.assign(u,{x:w.x+gap,y:w.y,z:w.z,vx:-30,vy:0,vz:0});
 events=steps(run,.1,{},.05);assert.ok(events.some(e=>e.kind==='overrun'));assert.equal(r.decided[f.id],'overrun');
});

test('size, not direction: the same boss fight with every coin\'s move flipped plays out the same',()=>{
 const fly=sign=>{const {run,f}=lastWaveDone('sunmere',sign);const all=[];
  for(let i=0;i<600;i++){run.step(.05,{});all.push(...run.state.events.map(e=>e.kind+(e.left!==undefined?':'+e.left:'')));
   if(run.state.fight!==f)break;}
  return {events:all,bears:f.bears.map(b=>[b.type,+b.x.toFixed(6),+b.z.toFixed(6)])};};
 assert.deepEqual(fly(1),fly(-1));
});
