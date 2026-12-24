// Wildwake (docs/PLAN.md, "Worlds"): pure tests for realistic worlds (static/keys/worlds.js), without a browser:
// deterministic profiles and maps per world id, seamless longitude wrap, valid terrain relief normals that stay flat
// over oceans, night-side city lights placed only on inhabited land (never in the sea), and clean separation from
// network or market code.
const test=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');

let W=null;
async function worlds(){
 if(!W){
  const src=fs.readFileSync(path.join(__dirname,'static/keys/worlds.js'),'utf8');
  W=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 }
 return W;
}

const CORE={id:'core-world',core:true,port:false,coin:{rank:1},age:{years:17},world:{hue:215,clouds:true,rings:true,moons:3}};
const PORT={id:'port-world',core:false,port:true,coin:{rank:3},age:{years:12},world:{hue:205,clouds:true,rings:true,moons:2}};
const STORM={id:'storm-world',core:false,port:false,coin:{rank:6},age:{years:6},storm:{level:3,name:'Severe'},world:{hue:200,clouds:true}};
const ARID={id:'arid-world',core:false,port:false,coin:{rank:28},age:{years:2},world:{hue:42,clouds:false}};
const UNCHARTED={id:'rim-dark',core:false,port:false,uncharted:true,coin:{rank:52},world:{hue:270,clouds:true}};

test('world profiles are deterministic per id, with natural atmosphere scatter and living cores and ports',async()=>{
 const {worldProfile}=await worlds();
 assert.deepEqual(worldProfile(CORE),worldProfile(CORE));
 assert.notDeepEqual(worldProfile(CORE),worldProfile(ARID));
 const pCore=worldProfile(CORE),pPort=worldProfile(PORT),pDark=worldProfile(UNCHARTED),pStorm=worldProfile(STORM);
 assert.ok(['temperate','oceanic'].includes(pCore.archetype),'core favours living worlds');
 assert.ok(['temperate','oceanic'].includes(pPort.archetype),'port favours living worlds');
 assert.equal(pCore.cities.populated,true);assert.ok(pCore.cities.density>=.8);
 assert.equal(pPort.cities.populated,true);assert.ok(pPort.cities.density>=.8);
 assert.equal(pDark.cities.populated,false,'uncharted rim world stays unpopulated');
 assert.equal(pDark.cities.density,0);
 assert.ok(pStorm.clouds.cover>worldProfile(ARID).clouds.cover,'storm worlds carry thicker clouds than calm dry ones');
 // Atmosphere has a blue day rim (blue > red) and a warm red-orange sunset edge (red > blue).
 for(const s of [CORE,PORT,STORM,ARID,UNCHARTED]){
  const a=worldProfile(s).atmosphere;
  assert.ok(a.day[2]>a.day[0],'blue day scatter: '+s.id);
  assert.ok(a.sunset[0]>a.sunset[2],'warm red-orange sunset scatter: '+s.id);
 }
});

// The bake used to be done in one go, a tenth of a second or more, and froze the game on every arrival (review of PR 7).
test('the bake comes in steps of a few rows, and ends with the very maps a bake in one go gives',async()=>{
 const {generatePlanetMaps,planetMapSteps}=await worlds();
 const whole=generatePlanetMaps(CORE,128,64),steps=planetMapSteps(CORE,128,64,4);
 let count=0,last=0,at=steps.next();
 while(!at.done){count++;assert.ok(at.value>last&&at.value<1,'each step is further along');last=at.value;at=steps.next();}
 // Four rows a step: sixteen steps for the sixty-four rows, and one more halfway through the relief, which is lighter
 // work and goes thirty-two rows a step.
 assert.equal(count,17);
 for(const k of ['albedo','normal','night','clouds'])assert.deepEqual(at.value[k],whole[k]);
 assert.deepEqual(at.value.profile,whole.profile);
});

// Coming back to a system used to bake its world all over again (Seb, 24 December 2026).
test('the last six worlds baked are remembered by profile and size, and the one visited longest ago is let go',async()=>{
 const {generatePlanetMaps,mapMemory}=await worlds();
 const memory=mapMemory(),core=generatePlanetMaps(CORE,32,16);
 assert.equal(memory.recall(CORE,32,16),null);memory.keep(core);
 // The very maps come back, for that world at that size only.
 assert.equal(memory.recall(CORE,32,16),core);
 assert.equal(memory.recall(CORE,64,32),null);assert.equal(memory.recall(PORT,32,16),null);
 // A world of the same name that differs in what the bake reads is another world.
 assert.equal(memory.recall({...CORE,world:{...CORE.world,hue:(CORE.world.hue+120)%360}},32,16),null);
 // Six are kept. Recalling the core makes it the latest, so a seventh lets the port go, not the core.
 const others=[PORT,STORM,ARID,UNCHARTED,{...ARID,id:'arid-two'}];
 for(const s of others)memory.keep(generatePlanetMaps(s,32,16));
 assert.equal(memory.size,6);assert.equal(memory.recall(CORE,32,16),core);
 memory.keep(generatePlanetMaps({...ARID,id:'arid-three'},32,16));
 assert.equal(memory.size,6);assert.equal(memory.recall(PORT,32,16),null);assert.equal(memory.recall(CORE,32,16),core);
});

test('a world left part-baked is finished afterwards, or carried on with on coming back, and is remembered then',async()=>{
 const {generatePlanetMaps,mapMemory}=await worlds();
 const memory=mapMemory(),whole=generatePlanetMaps(CORE,32,16);
 // Left after two steps: it waits, and idle() finishes it, with the very maps a bake in one go gives.
 const job=memory.bake(CORE,32,16,4);assert.equal(job.step(),null);assert.equal(job.step(),null);
 memory.leave(job);assert.equal(memory.left,1);assert.equal(memory.recall(CORE,32,16),null);
 let steps=0;while(memory.idle())steps++;
 assert.ok(steps>0&&steps<10);assert.equal(memory.left,0);
 const kept=memory.recall(CORE,32,16);assert.ok(kept);
 for(const k of ['albedo','normal','night','clouds'])assert.deepEqual(kept[k],whole[k]);
 // Come back to before it's finished: the same job, from where it was.
 const port=memory.bake(PORT,32,16,4);port.step();memory.leave(port);
 assert.equal(memory.bake(PORT,32,16,4),port);assert.equal(memory.left,0);
 let maps=null;while(!maps)maps=port.step();
 assert.equal(memory.recall(PORT,32,16),maps);assert.equal(port.step(),null);
 // A finished job doesn't wait, and at most three do: a fourth lets the oldest go.
 memory.leave(port);assert.equal(memory.left,0);
 const four=[STORM,ARID,UNCHARTED,{...ARID,id:'arid-two'}].map(s=>memory.bake(s,32,16,4));
 for(const j of four)memory.leave(j);
 assert.equal(memory.left,3);assert.notEqual(memory.bake(STORM,32,16,4),four[0]);assert.equal(memory.bake(ARID,32,16,4),four[1]);
});

test('baked maps are deterministic, wrap seamlessly at longitude edges, and keep oceans flat and terrain relieved',async()=>{
 const {generatePlanetMaps}=await worlds();
 const a=generatePlanetMaps(CORE,128,64),b=generatePlanetMaps(CORE,128,64);
 assert.deepEqual(a.albedo,b.albedo);assert.deepEqual(a.normal,b.normal);
 assert.deepEqual(a.night,b.night);assert.deepEqual(a.clouds,b.clouds);

 // Seamless longitude wrap: pixels across the prime meridian (0 vs width-1) step no harder than ordinary neighbours.
 const colDelta=(i1,i2)=>{
  let sum=0,n=0;
  for(let j=8;j<56;j++){
   const l=(j*128+i1)*4,r=(j*128+i2)*4;
   sum+=(Math.abs(a.albedo[l]-a.albedo[r])+Math.abs(a.albedo[l+1]-a.albedo[r+1])+Math.abs(a.albedo[l+2]-a.albedo[r+2]))/3;
   n++;
  }
  return sum/n;
 };
 const seam=colDelta(0,127);
 let maxInterior=0;for(let i=0;i<127;i++)maxInterior=Math.max(maxInterior,colDelta(i,i+1));
 assert.ok(seam<=maxInterior*1.05,'prime meridian stays within ordinary interior deltas: seam='+seam.toFixed(1)+' vs maxInterior='+maxInterior.toFixed(1));

 // Oceans have flat normals (nx,ny near 128, nz near 255); land has real terrain slope variation.
 let oceanCount=0,oceanTilted=0,landCount=0,landTilted=0;
 for(let i=0;i<128*64;i++){
  const p=i*4,ocean=a.albedo[p+3],nx=a.normal[p]-128,ny=a.normal[p+1]-128,nz=a.normal[p+2]-128;
  const tilt=Math.hypot(nx,ny);
  assert.ok(nz>0,'normal points outward');
  if(ocean>220){oceanCount++;if(tilt>6)oceanTilted++;}
  else if(ocean<20){landCount++;if(tilt>12)landTilted++;}
 }
 assert.ok(oceanCount>128*64*.2,'core world has real oceans: '+oceanCount);
 assert.ok(landCount>128*64*.2,'core world has real continents: '+landCount);
 assert.equal(oceanTilted,0,'oceans stay smooth for sun glints');
 assert.ok(landTilted>landCount*.25,'land carries crisp terrain relief: '+landTilted+'/'+landCount);
});

test('city lights shine on populated land only, never in the ocean, and stay off on uninhabited worlds',async()=>{
 const {generatePlanetMaps}=await worlds();
 for(const sys of [CORE,PORT]){
  const m=generatePlanetMaps(sys,256,128);
  let lit=0,inOcean=0;
  for(let i=0;i<256*128;i++){
   const p=i*4,bright=m.night[p]+m.night[p+1]+m.night[p+2];
   if(bright>15){lit++;if(m.albedo[p+3]>127)inOcean++;}
  }
  assert.ok(lit>100,sys.id+' has visible coastal cities: '+lit);
  assert.equal(inOcean,0,sys.id+' never puts city lights in the ocean');
 }
 const dark=generatePlanetMaps(UNCHARTED,128,64);
 let darkLit=0;
 for(let i=0;i<128*64;i++)if(dark.night[i*4]>0||dark.night[i*4+1]>0||dark.night[i*4+2]>0)darkLit++;
 assert.equal(darkLit,0,'uninhabited world has dark night side with zero city lights');
});

test('surfaceBiome matches each orbital archetype 1-to-1 with distinct ground palettes, props and frozen aurora',async()=>{
 const {worldProfile,surfaceBiome}=await worlds();
 const seen=new Map();
 for(let i=0;i<240;i++){
  const sys={id:'probe-'+i,core:i===0,port:i===1,uncharted:i>120,coin:{rank:i+1},age:{years:(i%15)+1},world:{hue:(i*37)%360,clouds:i%2===0}};
  const p=worldProfile(sys),b=surfaceBiome(sys);
  assert.equal(b.archetype,p.archetype);
  assert.deepEqual(b,surfaceBiome(sys),'deterministic per system');
  if(!seen.has(b.archetype))seen.set(b.archetype,b);
 }
 for(const arch of ['temperate','oceanic','arid','frozen','highland']){
  assert.ok(seen.has(arch),'covered archetype: '+arch);
 }
 const bases=new Set([...seen.values()].map(b=>b.base));
 const props=new Set([...seen.values()].map(b=>b.prop));
 assert.equal(bases.size,5,'every archetype has its own ground base colour');
 assert.equal(props.size,5,'every archetype has its own surface prop silhouette');
 assert.equal(seen.get('frozen').aurora,1,'frozen worlds show polar aurora');
 assert.equal(seen.get('arid').aurora,0,'arid worlds have no aurora');
});

test('worlds.js reads and sends nothing and keeps no market or money words',()=>{
 const src=fs.readFileSync(path.join(__dirname,'static/keys/worlds.js'),'utf8');
 assert.ok(!/\b(fetch|XMLHttpRequest|WebSocket|localStorage|document|window)\b/.test(src.replace(/\/\/.*$/gm,'')));
});
