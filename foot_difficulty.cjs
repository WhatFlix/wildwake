// How hard the bears on foot are (docs/WILDWAKE.md, "Bears on foot"), measured: not a test itself, and no part of the
// game. It plays landings with no browser, over many seeds at each storm level, with two made-up pilots, and prints a
// table. Run it with: node foot_difficulty.cjs [seeds] [folder], where the folder is another copy of the repository to
// measure instead (an older one, to compare). The weather is kept off, as it's the bears being measured.
//
// - The idle pilot steps out of the ship and stands there, doing nothing.
// - The simple pilot is out to find the caches, and dodges and shoots on the way, as a person might who isn't very good at
//   it: they notice what's in front of them nearly half a second late and what isn't after more than a second, turn no
//   faster than the stick does, aim up to 7 degrees off, and hold Fire once roughly on the nearest bear. They walk from
//   cache to cache, but out of a ring, aside from a Grizzly, and back from whatever is close. They never use the jets, and
//   don't go looking for a Panda's back: they stand and let it come to the cutter's beam.
const path=require('path');
const TAU=Math.PI*2,flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),between=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
function load(folder){
 const at=name=>require(path.resolve(folder,'static/keys/'+name+'.js'));
 return {World:at('world'),Rules:at('rules'),Fight:at('fight'),Ground:at('ground')};
}
const coin=(id,rank,change,home)=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home});
// A labelled, made-up snapshot with a world at each storm level: calm, breezy, stormy, severe and a tempest.
const WORLDS=['dellin','elthera','corvane','orrin','sunmere'];
function galaxyOf(World){
 return World.build({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
  coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('sunmere',4,-25,'starherd-reach'),coin('dellin',6,.5,'glass-verge'),coin('orrin',7,15,'glass-verge')]},5);
}
// A run with the pilot just out of the ship on the world of a storm level.
function landed(game,level,seed){
 const {World,Rules,Fight}=game,galaxy=game.galaxy||(game.galaxy=galaxyOf(World)),at=galaxy.systems.findIndex(s=>s.id===WORLDS[level]);
 const run=Fight.createRun({galaxy,seed,at,fitted:['heat_shield']}),r=run.state;if(!run.take('land'))throw new Error('no landing at '+WORLDS[level]);
 const f=r.fight,b=f.beacon,s=r.flight.ship;
 Object.assign(s,{x:b.x+b.nx*12,y:b.y+b.ny*12,z:b.z+b.nz*12,vx:-b.nx*60,vy:-b.ny*60,vz:-b.nz*60});
 s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-Rules.FLY.pitchMost,Math.min(Rules.FLY.pitchMost,Math.asin(-b.ny)));
 for(let i=0;i<200&&f.phase==='beacon';i++)run.step(.016,{thrust:true});
 for(let i=0;i<1000&&f.phase!=='ground';i++)run.step(1/60,{});
 if(f.phase!=='ground')throw new Error('not down');
 f.nextStrike=null;f.weather.lightning=false;f.weather.push=0;f.wild=[];return run;
}
// The simple pilot.
function simple(game,run,seed){
 const {World,Ground}=game,own=World.random(World.hash('pilot:'+seed)),LATE=.45,BEHIND=1.2,TURN=2.4,seen=[],told=new Map();let off={yaw:0,pitch:0},next=0,aside=1,from=null,cache=0,last=null,stuck=0,round=0;
 // Whether the pilot has noticed something by now: how long it's been there, and whether it's in front of them.
 const noticed=(id,o,w,t)=>{if(!told.has(id))told.set(id,t);const way=Math.abs(between(w.yaw,Math.atan2(o.x-w.x,-(o.z-w.z))));return t-told.get(id)>=(way<1.1?LATE:BEHIND);};
 return dt=>{
  const r=run.state,f=r.fight;if(!f||f.phase!=='ground')return {};const w=f.walker,t=r.time;
  seen.push({t,bears:f.pack.bears.map(b=>({id:b.id,x:b.x,y:b.y,z:b.z,type:b.type,phase:b.phase,ux:b.ux,uz:b.uz,yaw:b.yaw,dazed:b.dazed})),rings:(f.pack.lobs||[]).filter(l=>!l.struck).map(l=>({id:l.id,x:l.x,z:l.z,r:l.r}))});
  while(seen.length>1&&seen[1].t<=t-LATE)seen.shift();
  const now=seen[0];
  if(t>=next){next=t+.4;const a=own()*TAU,k=Math.sqrt(own())*.12;off={yaw:Math.cos(a)*k,pitch:Math.sin(a)*k*.6};}
  // The nearest bear is the target; one that has reared up or charges comes first.
  const near=[...now.bears].sort((a,b)=>(flat(a,w)-(a.phase==='rear'||a.phase==='charge'?100:0))-(flat(b,w)-(b.phase==='rear'||b.phase==='charge'?100:0)))[0];
  const input={stick:{x:0,y:0}};
  if(near){
   const d=flat(near,w),want=Math.atan2(near.x-w.x,-(near.z-w.z))+off.yaw,gap=between(w.yaw,want);
   input.turnBy=Math.sign(gap)*Math.min(Math.abs(gap),TURN*dt);
   const up=Math.atan2(near.y+1.1-(w.y+1.7),Math.max(1,d))+off.pitch,tilt=up-w.pitch;input.climbBy=Math.sign(tilt)*Math.min(Math.abs(tilt),TURN*dt);
   if(Math.abs(gap)<.12&&d<45)input.fire=true;
  }
  // Which way to walk, on the ground: out of a ring; else across a Grizzly's line; else back from anything close.
  let go=null;const ring=f.pack.lobs&&f.pack.lobs.find(l=>!l.struck&&noticed(l.id,l,w,t)&&Math.hypot(w.x-l.x,w.z-l.z)<l.r+.8);
  for(const b of now.bears)if(b.phase!=='rear'&&b.phase!=='charge')told.delete(b.id);
  const wild=now.bears.find(b=>(b.phase==='rear'||b.phase==='charge')&&noticed(b.id,b,w,t));
  if(ring){const x=w.x-ring.x,z=w.z-ring.z,n=Math.hypot(x,z);go=n>.05?{x:x/n,z:z/n}:{x:1,z:0};}
  else if(wild){const x=w.x-wild.x,z=w.z-wild.z,ux=wild.ux,uz=wild.uz,side=-uz*x+ux*z;if(from!==wild.id){from=wild.id;aside=Math.abs(side)>.3?Math.sign(side):own()<.5?-1:1;}go={x:-uz*aside,z:ux*aside};}
  else{from=null;const close=near&&flat(near,w)<6&&!(near.dazed>0)?near:null;if(close){const x=w.x-close.x,z=w.z-close.z,n=Math.hypot(x,z)||1;go={x:x/n,z:z/n};}}
  // A Panda coming: stand and let it come to the cutter's beam.
  if(!go&&near&&near.type==='panda'&&(flat(near,w)<20||now.bears.length===1))go={x:0,z:0};
  // Nothing to get away from: on to the next cache, round whatever is in the way.
  if(!go){const c=f.caches[cache%f.caches.length],x=c.x-w.x,z=c.z-w.z,n=Math.hypot(x,z);if(n<4)cache++;
   if(last&&flat(w,last)<.02)stuck++;else stuck=0;if(stuck>10){round=1.2;stuck=0;}round-=dt;const a=round>0?1.3:0;
   go={x:(x*Math.cos(a)-z*Math.sin(a))/n,z:(x*Math.sin(a)+z*Math.cos(a))/n};}
  last={x:w.x,z:w.z};
  if(go){const s=Math.sin(w.yaw),c=Math.cos(w.yaw);input.stick={y:go.x*s-go.z*c,x:go.x*c+go.z*s};}
  return input;
 };
}
// One landing: how many shields it cost, whether the run ended, how many bears were turned, and how long it took.
function play(game,level,seed,kind,{dt=1/30,most=240}={}){
 const run=landed(game,level,seed),r=run.state,f=r.fight,start=r.time,pilot=kind==='idle'?()=>({}):simple(game,run,seed);let hits=0,first=null;
 const total=f.pack.total||game.Ground.PROWL.all[game.Ground.tier(f.level)];
 for(let t=0;t<most&&!r.over;t+=dt){
  run.step(dt,pilot(dt));for(const e of r.events)if(e.kind==='hit'){hits++;if(first===null)first=r.time-start;}
  if(f.pack.come>=total&&!f.pack.bears.length)break;
 }
 return {hits,over:r.over,turned:r.turned,total,cleared:!r.over&&r.turned>=total,seconds:r.time-start,first,score:r.score};
}
function measure(game,level,kind,seeds,options){
 const all=[];for(let s=1;s<=seeds;s++)all.push(play(game,level,s*7919,kind,options));
 const mean=pick=>all.reduce((n,x)=>n+pick(x),0)/all.length;
 return {hits:mean(x=>x.hits),lost:mean(x=>x.over?1:0),unhurt:mean(x=>x.hits?0:1),turned:mean(x=>x.turned),total:mean(x=>x.total),cleared:mean(x=>x.cleared?1:0),seconds:mean(x=>x.seconds),score:mean(x=>x.score)};
}
module.exports={load,landed,simple,play,measure,WORLDS};
if(require.main===module){
 const seeds=Math.max(1,Number(process.argv[2])||100),game=load(process.argv[3]||__dirname);
 console.log('| Storm level | Pilot | Shields lost, of 3 | Runs ended | Unhurt | Bears turned | Every bear turned | Seconds | Points |\n|---|---|---|---|---|---|---|---|---|');
 for(const level of [0,1,2,3,4])for(const kind of ['idle','simple']){
  const m=measure(game,level,kind,seeds),pc=x=>Math.round(x*100)+'%';
  console.log('| '+level+' | '+kind+' | '+m.hits.toFixed(2)+' | '+pc(m.lost)+' | '+pc(m.unhurt)+' | '+m.turned.toFixed(1)+' of '+m.total.toFixed(0)+' | '+pc(m.cleared)+' | '+m.seconds.toFixed(0)+' | '+m.score.toFixed(0)+' |');
 }
}
