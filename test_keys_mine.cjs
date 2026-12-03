// Wildwake's first mine (docs/WILDWAKE.md, "Wildwake, milestone 1: the home sector", "The first mine"): an outpost's
// mine digs its world's own resource while the pilot is away, up to what it can store, and it's collected on landing.
// Pure: the resources and the digging (static/keys/mine.js), and the home record that keeps them (static/keys/home.js).
const test=require('node:test');const assert=require('node:assert/strict');
const Mine=require('./static/keys/mine.js'),Home=require('./static/keys/home.js'),City=require('./static/keys/city.js');

const HOUR=3600e3,T0=Date.parse('2026-11-08T12:00:00Z');
const sys=(id,home,level=0,rank=99)=>({id,coin:{id,name:id,home,rank},storm:level===null?null:{level,name:'x'}});

test('each world\'s resource is named for its city, and is the same whatever its weather',()=>{
 assert.equal(Mine.resourceOf(sys('sunmere','starherd-reach',0,3)).name,'rail crystal');
 assert.equal(Mine.resourceOf(sys('corvane',null,0,1)).name,'vault bronze');
 assert.equal(Mine.resourceOf(sys('elthera','glass-verge',0,2)).name,'lattice glass');
 assert.equal(Mine.resourceOf(sys('brindle','starherd-reach')).name,'rail crystal');
 assert.equal(Mine.resourceOf(sys('dellin','glass-verge')).name,'lattice glass');
 assert.equal(Mine.resourceOf(sys('kessin',null)).name,'vault bronze');
 assert.equal(Mine.resourceOf(sys('astrel','far-shoal')).name,'spire stone');
 // Every city style has one, and no name carries a ticker or a money word.
 for(const style of Object.keys(City.STYLES)){const r=Mine.RESOURCES[style];assert.ok(r&&r.name);
  assert.doesNotMatch(r.name,/\b(btc|eth|sol|brindle|usd|coin|token|price|profit|cash|reward)\b/i);}
 assert.deepEqual(Mine.resourceOf(sys('sunmere','starherd-reach',4)),Mine.resourceOf(sys('sunmere','starherd-reach',0)));
});

test('a mine digs about 1 an hour, stores up to 24, and nothing is lost by being away longer than a day',()=>{
 let m=Mine.fresh(T0);assert.deepEqual(m,{store:0,checked_at:new Date(T0).toISOString()});
 assert.equal(Mine.dig(m,T0+3*HOUR).store,3);
 assert.equal(Mine.dig(m,T0+90*60e3).store,1.5);
 assert.equal(Mine.dig(m,T0+30*HOUR).store,Mine.STORE);
 assert.equal(Mine.dig(m,T0+300*HOUR).store,Mine.STORE);
 // Dug in steps or all at once, the same.
 let step=m;for(let h=1;h<=5;h++)step=Mine.dig(step,T0+h*HOUR);assert.equal(step.store,5);
});

test('the device\'s clock: set back takes nothing away, and set forward gives no more than the store holds',()=>{
 const m=Mine.dig(Mine.fresh(T0),T0+4*HOUR);
 const back=Mine.dig(m,T0+HOUR);assert.equal(back.store,4);assert.equal(back.checked_at,m.checked_at,'the time it last dug is kept');
 assert.equal(Mine.dig(back,T0+6*HOUR).store,6,'and digging goes on from there once the clock is right');
 assert.equal(Mine.dig(m,T0+1e6*HOUR).store,Mine.STORE);
 assert.equal(Mine.dig(m,NaN).store,4);assert.equal(Mine.dig({store:'lots',checked_at:'never'},T0).store,0);
});

test('on a severe or tempest world it digs faster, but without a shield dome bears raid it while the pilot is away, by the storm\'s size only',()=>{
 const m=Mine.fresh(T0);
 assert.equal(Mine.dig(m,T0+4*HOUR,{level:3,dome:true}).store,4*Mine.STORM_RATE);
 assert.equal(Mine.dig(m,T0+4*HOUR,{level:2}).store,4,'a stormy world digs as a calm one');
 // Raided: no more than half the store is left.
 assert.equal(Mine.dig(m,T0+40*HOUR,{level:4,dome:false}).store,Mine.STORE/2);
 assert.equal(Mine.dig(m,T0+40*HOUR,{level:4,dome:true}).store,Mine.STORE);
 assert.equal(Mine.dig(m,T0+4*HOUR,{level:4,dome:false}).store,4*Mine.STORM_RATE,'nothing raided under half');
 // An uncharted world (no storm reading) digs as a calm one.
 assert.equal(Mine.dig(m,T0+4*HOUR,{level:null}).store,4);
});

test('collected: whole units only, the rest left digging',()=>{
 const m=Mine.dig(Mine.fresh(T0),T0+150*60e3);
 const {mine,got}=Mine.collect(m,T0+150*60e3);
 assert.equal(got,2);assert.equal(mine.store,.5);
 assert.equal(Mine.collect(mine,T0+150*60e3).got,0);
});

test('the home record builds a shield dome and a mine on an outpost, keeps each mine, and banks each world\'s resource',()=>{
 let r=Home.fresh();
 assert.deepEqual(Home.buildTier(r,'sunmere','mine',T0),r,'not before the pad');
 r=Home.build(r,'sunmere',T0);
 r=Home.buildTier(r,'sunmere','mine',T0+HOUR);
 assert.equal(r.outposts.sunmere.tiers.mine,new Date(T0+HOUR).toISOString());
 assert.deepEqual(r.mines.sunmere,{store:0,checked_at:new Date(T0+HOUR).toISOString()});
 const again=Home.buildTier(r,'sunmere','mine',T0+9*HOUR);assert.deepEqual(again,r,'built once');
 r=Home.buildTier(r,'sunmere','dome',T0+2*HOUR);assert.ok(r.outposts.sunmere.tiers.dome);
 assert.deepEqual(Home.buildTier(r,'sunmere','pad',T0),r,'only the dome and the mine');
 // Collected on landing: what's dug is banked under the world's id.
 const out=Home.collect(r,sys('sunmere','starherd-reach',0),T0+6*HOUR);
 assert.equal(out.got,5);assert.equal(out.resource.name,'rail crystal');
 assert.equal(out.record.resources.sunmere,5);assert.equal(out.record.mines.sunmere.store,0);
 assert.equal(Home.collect(out.record,sys('sunmere',null,0),T0+6*HOUR).got,0);
 // A world with no mine collects nothing; a practice world keeps none.
 assert.equal(Home.collect(r,sys('corvane',null,0),T0+6*HOUR).got,0);
 assert.deepEqual(Home.collect(r,{...sys('sunmere',null,0),practice:true},T0+6*HOUR).record,r);
});

test('a broken or edited mine or resource reads as the nearest whole one',()=>{
 const r=Home.tidy({outposts:{sunmere:{tiers:{pad:'2026-11-08T12:00:00Z',mine:'2026-11-08T12:00:00Z'}}},
  mines:{sunmere:{store:999,checked_at:'2026-11-08T12:00:00Z'},corvane:{store:3,checked_at:'2026-11-08T12:00:00Z'},'bad id!':{store:2},elthera:{store:-4,checked_at:'nope'}},
  resources:{sunmere:12.7,corvane:-3,elthera:'9','x y':4,base:1e12}});
 assert.equal(r.mines.sunmere.store,Mine.STORE);
 assert.equal(r.mines.corvane,undefined,'no mine without its outpost\'s mine tier');
 assert.equal(r.mines['bad id!'],undefined);assert.equal(r.mines.elthera,undefined);
 assert.deepEqual(r.resources,{sunmere:12,base:Mine.MOST_HELD});
 assert.deepEqual(Home.read(Home.write(r)),r);
});

// Codex on #453: what's dug depends on the time passed, never on how often the mine is looked at.
test('dug the same whether looked at every second, every few seconds or once, and through a save and a read',()=>{
 for(const every of [1000,2000,7000,60e3]){
  let m=Mine.fresh(T0);for(let t=every;t<=HOUR;t+=every)m=Mine.dig(m,T0+t);
  if(HOUR%every)m=Mine.dig(m,T0+HOUR);
  assert.ok(Math.abs(m.store-1)<1e-9,'every '+every+' ms: '+m.store);
 }
 let r=Home.buildTier(Home.build(Home.fresh(),'sunmere',T0),'sunmere','mine',T0),got=0;
 for(let s=1;s<=7200;s+=1){if(s%600===0){const out=Home.collect(Home.read(Home.write(r)),sys('sunmere',null,0),T0+s*1000);r=out.record;got+=out.got;}}
 assert.equal(got,2);
});
// Codex on #453: an edited record keyed by a name every object inherits drops only that entry.
test('a mine or an outpost keyed by an inherited name drops only itself, keeping the rest of the record',()=>{
 const text=JSON.stringify({home:{id:'sunmere',name:'Sunmere'},outposts:{sunmere:{tiers:{pad:'2026-11-08T12:00:00Z'}},constructor:{tiers:{pad:'2026-11-08T12:00:00Z'}}},
  mines:{constructor:{store:2,checked_at:'2026-11-08T12:00:00Z'},toString:{store:1,checked_at:'2026-11-08T12:00:00Z'}},resources:{hasOwnProperty:3}});
 const r=Home.read(text);
 assert.equal(r.home.id,'sunmere');assert.ok(r.outposts.sunmere);assert.deepEqual(Object.keys(r.mines),[]);
 for(const id of ['toString','valueOf','__proto__']){
  assert.doesNotThrow(()=>Home.buildTier(r,id,'mine',T0));assert.equal(Home.collect(r,sys(id,null,0),T0).got,0);}
});

// What resources build (docs/WILDWAKE.md, "What resources build"): trim vanes, made from 16 of what the mines have
// dug, from any worlds. The largest piles are spent first, and it's made once.
test('trim vanes are made from 16 resources, any worlds\' resources, the largest piles first, and only once',()=>{
 assert.deepEqual(Home.MAKES.trim_vanes,{resources:16});
 const r=Home.tidy({resources:{sunmere:9,corvane:5,elthera:5}});
 assert.equal(Home.resourceTotal(r),19);
 const out=Home.make(r,'trim_vanes');
 assert.equal(out.error,undefined);assert.deepEqual(out.spent,{sunmere:9,corvane:5,elthera:2});
 assert.deepEqual(out.record.resources,{elthera:3});assert.ok(out.record.components.includes('trim_vanes'));
 // Made once; and kept through a save and a read, so it can be fitted.
 assert.equal(Home.make(out.record,'trim_vanes').error,'owned');
 const back=Home.read(Home.write(out.record));assert.ok(back.components.includes('trim_vanes'));
 assert.deepEqual(Home.fitted(Home.fit(back,['trim_vanes'])),['trim_vanes']);
 // Short of 16: nothing is spent.
 const short=Home.make(Home.tidy({resources:{sunmere:15}}),'trim_vanes');
 assert.equal(short.error,'short');assert.deepEqual(short.record.resources,{sunmere:15});assert.deepEqual(short.record.components,[]);
 // Only what has a recipe: the heat shield is freed by the Long Haul, never made; anything else isn't a component.
 for(const id of ['heat_shield','nonsense','constructor',7])assert.equal(Home.make(r,id).error,'unknown');
});

// What resources build, part 2 (docs/WILDWAKE.md, "What resources build"): a deeper drill, fitted to an outpost's
// mine from 12 of that world's own resource, digs half as fast again and holds twice as much. A storm world's bears
// still leave a mine without a dome at most half its store.
test('a deeper drill digs 1.5 an hour and holds 48; without a dome a storm world\'s bears still leave half',()=>{
 const m=Mine.fresh(T0);
 assert.equal(Mine.dig(m,T0+4*HOUR,{deep:true}).store,4*1.5);
 assert.equal(Mine.dig(m,T0+100*HOUR,{deep:true}).store,Mine.DEEP_STORE);assert.equal(Mine.DEEP_STORE,48);
 assert.equal(Mine.dig(m,T0+4*HOUR,{deep:true,level:3,dome:true}).store,4*Mine.STORM_RATE*1.5);
 assert.equal(Mine.dig(m,T0+100*HOUR,{deep:true,level:4}).store,Mine.DEEP_STORE/2);
 // A deep mine's store is kept through a read; a plain one can't hold more than 24.
 assert.equal(Mine.tidy({store:40,checked_at:new Date(T0).toISOString()}).store,40);
});
test('the deeper drill is fitted after the mine, once, from 12 of that world\'s own resource, and then digs deeper',()=>{
 assert.deepEqual(Mine.DRILL,{resource:12});
 let r=Home.buildTier(Home.build(Home.fresh(),'sunmere',T0),'sunmere','mine',T0);
 r=Home.tidy({...r,resources:{sunmere:11,corvane:40}});
 assert.deepEqual(Home.buildTier(r,'sunmere','drill',T0),r,'not with 11 of its own, whatever else is dug');
 r=Home.tidy({...r,resources:{sunmere:13,corvane:40}});
 const drilled=Home.buildTier(r,'sunmere','drill',T0+HOUR);
 assert.ok(drilled.outposts.sunmere.tiers.drill);assert.deepEqual(drilled.resources,{sunmere:1,corvane:40});
 assert.deepEqual(Home.buildTier(drilled,'sunmere','drill',T0+2*HOUR),drilled,'once');
 // Not before the mine.
 const noMine=Home.tidy({...Home.build(Home.fresh(),'corvane',T0),resources:{corvane:40}});
 assert.deepEqual(Home.buildTier(noMine,'corvane','drill',T0),noMine);
 // It digs deeper from then on: what was dug before it was fitted stays as it was.
 const out=Home.collect(drilled,sys('sunmere',null,0),T0+HOUR+4*HOUR);
 assert.equal(out.got,1+6,'1 dug before, then 4 hours at 1.5');
 assert.deepEqual(Home.read(Home.write(drilled)).outposts.sunmere.tiers,drilled.outposts.sunmere.tiers);
});
// Codex on #458: what a storm world's mine dug before the drill is settled at that world's own rate, its dome kept.
test('fitting the drill on a storm world settles what was dug before at the storm\'s rate, with its dome',()=>{
 let r=Home.buildTier(Home.buildTier(Home.build(Home.fresh(),'sunmere',T0),'sunmere','mine',T0),'sunmere','dome',T0);
 r=Home.tidy({...r,resources:{sunmere:12}});
 const drilled=Home.buildTier(r,'sunmere','drill',T0+2*HOUR,4);
 assert.equal(drilled.mines.sunmere.store,2*Mine.STORM_RATE,'2 hours at 1.5');
 // Without a dome, a storm world's raids still leave half: settled the same way.
 let bare=Home.buildTier(Home.build(Home.fresh(),'corvane',T0),'corvane','mine',T0);
 bare=Home.tidy({...bare,resources:{corvane:12}});
 assert.equal(Home.buildTier(bare,'corvane','drill',T0+30*HOUR,4).mines.corvane.store,Mine.RAIDED);
 // A calm world, or none said, digs at 1.
 assert.equal(Home.buildTier(r,'sunmere','drill',T0+2*HOUR).mines.sunmere.store,2);
});

// What resources build, part 3 (docs/WILDWAKE.md, "What resources build"): an outpost's repair bay, built last from
// 10 of that world's own resource.
test('a repair bay is built on an outpost, once, from 10 of that world\'s own resource',()=>{
 assert.deepEqual(Mine.BAY,{resource:10});assert.deepEqual(Mine.NEXT,['mine','dome','drill','bay']);
 let r=Home.tidy({...Home.build(Home.fresh(),'sunmere',T0),resources:{sunmere:9,corvane:30}});
 assert.deepEqual(Home.buildTier(r,'sunmere','bay',T0),r,'not with 9 of its own');
 r=Home.tidy({...r,resources:{sunmere:10,corvane:30}});
 const built=Home.buildTier(r,'sunmere','bay',T0);
 assert.ok(built.outposts.sunmere.tiers.bay);assert.deepEqual(built.resources,{corvane:30});
 assert.deepEqual(Home.buildTier(Home.tidy({...built,resources:{sunmere:40}}),'sunmere','bay',T0).resources,{sunmere:40},'once');
 assert.deepEqual(Home.read(Home.write(built)).outposts.sunmere.tiers,built.outposts.sunmere.tiers);
});
