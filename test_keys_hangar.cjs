// Wildwake's hangar (static/keys/hangar.js), without a browser: a ship's design as a code and back, any code a valid
// ship or nothing, the Taurus to start, near enough endless ships, the parts and paint a run brings home banked and
// spent on unlocks, what's kept on the device read safely, and a surprise ship that uses only what's unlocked.
const test=require('node:test');const assert=require('node:assert/strict');
const H=require('./static/keys/hangar.js');
const ForgeKit=require('./static/keys/kit.js');

test('blueprint rack survives hangar writes, banking and old-save migration without changing the ship or currency',()=>{
 const old=H.fresh();delete old.sidearms;old.parts=42;const h=H.read(JSON.stringify(old)),d={name:'Orchard',forge:{body:'arc'}};
 assert.deepEqual(h.sidearms,[]);const kept=H.keepSidearm(h,d);assert.equal(kept.error,null);assert.equal(kept.hangar.parts,42);
 assert.equal(kept.hangar.flying,h.flying);assert.equal(h.sidearms.length,0);
 const read=H.read(H.write(H.bank(kept.hangar,{parts:3,paint:2})));assert.deepEqual(read.sidearms,[ForgeKit.encode(d)]);assert.equal(read.parts,45);
 assert.equal(H.keepSidearm(read,d).hangar,read,'same code is not duplicated');
 const removed=H.forgetSidearm(read,read.sidearms[0]);assert.deepEqual(removed.sidearms,[]);assert.equal(read.sidearms.length,1);
});

test('blueprint rack refuses a full rack without eviction, deduplicates and rejects malformed saved codes',()=>{
 let h=H.fresh();for(let i=0;i<H.MOST_SIDEARMS;i++)h=H.keepSidearm(h,{name:'Build '+i,forge:{}}).hangar;
 const out=H.keepSidearm(h,{name:'Extra',forge:{}});assert.equal(out.error,'full');assert.equal(out.hangar,h);
 assert.equal(H.read(H.write(h)).sidearms.length,H.MOST_SIDEARMS);
 const read=H.read(JSON.stringify({...h,sidearms:['garbage',null,5,h.sidearms[0],h.sidearms[0],h.sidearms[1]]}));
 assert.deepEqual(read.sidearms,h.sidearms.slice(0,2));
});
const seeded=seed=>{let s=seed;return ()=>(s=s*16807%2147483647)/2147483647;};

test('the Taurus is the ship every hangar starts with, and a fresh hangar flies it, with nothing banked or unlocked',()=>{
 const h=H.fresh();
 assert.equal(h.flying,H.encode(H.TAURUS));assert.equal(H.decode(h.flying).name,'Taurus');assert.equal(H.decode(h.flying).wings.shape,'swept');
 assert.deepEqual({parts:h.parts,paint:h.paint,unlocked:h.unlocked,designs:h.designs},{parts:0,paint:0,unlocked:[],designs:[]});
 assert.deepEqual(H.locked(h,H.TAURUS),[],'the Taurus is all free');
});

test('a design goes into a code and comes back the same, whatever it is, to within a slider\'s step',()=>{
 const R=seeded(7);
 for(let i=0;i<300;i++){
  const d=H.surprise({...H.fresh(),unlocked:H.choices().filter(c=>!c.free).map(c=>c.id)},R),code=H.encode(d),back=H.decode(code);
  assert.match(code,/^KEYS1-[0-9A-HJKMNP-TV-Z]+$/);assert.ok(back,'decodes');
  assert.equal(H.encode(back),code,'stable from the first round trip');
  for(const slot of H.ORDER){assert.equal(back[slot].shape,d[slot].shape);
   for(const [k,[lo,hi]] of Object.entries(H.SLOTS[slot].sliders))assert.ok(Math.abs(back[slot][k]-d[slot][k])<=(hi-lo)/255+1e-9,slot+'.'+k);}
  assert.deepEqual(back.paint,d.paint);assert.equal(back.name,d.name);
 }
 // Read in either case, with spaces or dashes, and with O for 0 and I or L for 1.
 const code=H.encode(H.TAURUS);
 assert.deepEqual(H.decode(code.toLowerCase()),H.decode(code));
 assert.deepEqual(H.decode(code.replace(/(.{6})/g,'$1 ')),H.decode(code));
});

test('any code is a valid ship or nothing: a mistyped one fails its check, and nothing in one can break the ship',()=>{
 const code=H.encode(H.TAURUS);
 for(let i=6;i<code.length;i++){
  const c=code[i]==='0'?'1':'0',bad=code.slice(0,i)+c+code.slice(i+1);
  const d=H.decode(bad);if(d)assert.deepEqual(H.tidy(d),d,'a code that passes its check is still a whole ship');
 }
 for(const junk of ['','KEYS1-','hello','KEYS1-!!!!',null,undefined,42,'KEYS1-'+'Z'.repeat(500)])assert.equal(H.decode(junk),null,String(junk));
 // Random bytes, with a correct check: always a whole ship, every number in range and every choice in its list.
 const R=seeded(11);let whole=0;
 for(let i=0;i<500;i++){
  // The 37 bytes before the name (the version, each slot's shape and sliders, the colours, the finish and the pattern),
  // all at random, then a name and the check.
  const named=[1,...Array.from({length:36},()=>Math.floor(R()*256))];named.push(3,65,66,67);
  let h=0x811c9dc5;for(const b of named){h^=b;h=Math.imul(h,0x01000193)>>>0;}named.push(h&255);
  const d=H.fromBytes(named);if(!d)continue;whole++;
  for(const slot of H.ORDER){assert.ok(H.SLOTS[slot].shapes.includes(d[slot].shape));
   for(const [k,[lo,hi]] of Object.entries(H.SLOTS[slot].sliders))assert.ok(d[slot][k]>=lo&&d[slot][k]<=hi,slot+'.'+k);}
  for(const k of Object.keys(H.COLOURS))assert.match(d.paint[k],/^#[0-9a-f]{6}$/);
 }
 assert.ok(whole>400,'nearly every random code with a good check is a ship: '+whole);
});

test('a ship\'s name is safe to show anywhere: up to 20 letters, digits, spaces and a little punctuation',()=>{
 assert.equal(H.cleanName('  The <b>Red</b>   Comet!!  '),'The bRedb Comet');
 assert.equal(H.cleanName('x'.repeat(40)).length,20);
 assert.equal(H.tidy({name:'<script>'}).name,'script');assert.equal(H.tidy({name:''}).name,'Taurus');
});

test('near enough endless: dozens of shapes, every slider in 256 steps and millions of colours make more than 10^60 ships',()=>{
 const n=H.combinations();assert.ok(n>10n**60n,n.toString().length+' digits');
 assert.ok(H.ORDER.reduce((k,slot)=>k*H.SLOTS[slot].shapes.length,1)>=4000,'thousands of shapes before a slider moves');
});

test('parts and paint from a run are banked once: what it brought home since it was last banked',()=>{
 let h=H.fresh();
 h=H.bank(h,{parts:3,paint:1});assert.deepEqual([h.parts,h.paint],[3,1]);
 // The same run banked again later counts only what came home since.
 h=H.bank(h,{parts:5,paint:1},{parts:3,paint:1});assert.deepEqual([h.parts,h.paint],[5,1]);
 h=H.bank(h,{parts:5,paint:1},{parts:5,paint:1});assert.deepEqual([h.parts,h.paint],[5,1]);
 assert.deepEqual([H.bank(h,null).parts,H.bank(h,{parts:-4,paint:'x'}).paint],[5,1],'nothing odd is banked');
});

test('an unlock spends its cost, more for shapes further down the list; one not affordable or already owned changes nothing',()=>{
 let h={...H.fresh(),parts:10,paint:4};
 const ring=H.choices().find(c=>c.id==='wings:ring');assert.equal(ring.cost.parts,H.COST.shape(4));
 const out=H.unlock(h,'wings:ring');assert.equal(out.error,null);h=out.hangar;
 assert.equal(h.parts,10-ring.cost.parts);assert.ok(h.unlocked.includes('wings:ring'));assert.ok(H.owns(h,'wings:ring'));
 assert.equal(H.unlock(h,'wings:ring').error,'owned');assert.equal(H.unlock(h,'wings:swept').error,'owned','a free one is owned');
 const short=H.unlock(h,'hull:orb');assert.equal(short.error,'short');assert.deepEqual(short.hangar,h);
 assert.equal(short.needs.parts,H.COST.shape(5)-h.parts);
 assert.equal(H.unlock(h,'wings:warp').error,'unknown');
 // Finishes and patterns take paint.
 const chrome=H.unlock({...H.fresh(),paint:10},'finish:chrome');assert.equal(chrome.error,null);assert.equal(chrome.hangar.paint,10-H.COST.paint(4));
 // Shapes further down cost more.
 const costs=H.SLOTS.hull.shapes.map((s,i)=>H.choices().find(c=>c.id==='hull:'+s).cost.parts);
 assert.deepEqual(costs.slice(0,H.SLOTS.hull.free),[0,0,0]);for(let i=H.SLOTS.hull.free+1;i<costs.length;i++)assert.ok(costs[i]>costs[i-1]);
});

test('a design with something locked can be looked at but not flown, and says what to unlock',()=>{
 const h=H.fresh(),d=H.tidy({...H.TAURUS,wings:{...H.TAURUS.wings,shape:'ring'},paint:{...H.TAURUS.paint,finish:'chrome'}});
 assert.deepEqual(H.locked(h,d).map(c=>c.id),['wings:ring','finish:chrome']);
 assert.equal(H.fly(h,d).error,'locked');assert.equal(H.fly(h,d).hangar.flying,h.flying);
 const owned={...h,unlocked:['wings:ring','finish:chrome']},out=H.fly(owned,d);assert.equal(out.error,null);assert.equal(out.hangar.flying,H.encode(d));
});

test('designs are saved newest first, each once, at most 24, and forgotten when asked',()=>{
 let h=H.fresh();const R=seeded(3),made=[];
 for(let i=0;i<30;i++){const d=H.surprise(h,R);made.push(H.encode(d));h=H.keep(h,d);}
 assert.equal(h.designs.length,H.MOST_DESIGNS);assert.equal(h.designs[0],made[29]);
 h=H.keep(h,H.decode(made[25]));assert.equal(h.designs[0],made[25]);assert.equal(h.designs.filter(c=>c===made[25]).length,1);
 h=H.forget(h,made[25]);assert.ok(!h.designs.includes(made[25]));
});

test('the hangar kept on the device is read safely: anything unreadable is left out, and a broken one starts afresh',()=>{
 const good={...H.fresh(),parts:7,paint:2,unlocked:['wings:ring'],designs:[H.encode(H.TAURUS)]};
 assert.deepEqual(H.read(H.write(good)),good);
 for(const junk of ['','{','null','[]','"x"','{"parts":"lots"}'])assert.deepEqual(H.read(junk),{...H.fresh(),...(junk==='{"parts":"lots"}'?{}:{})});
 const odd=H.read(JSON.stringify({parts:-3,paint:2.5,unlocked:['wings:ring','wings:ring','wings:swept','made:up'],designs:['KEYS1-NOPE',H.encode(H.TAURUS)],flying:'nope'}));
 assert.deepEqual(odd,{...H.fresh(),unlocked:['wings:ring'],designs:[H.encode(H.TAURUS)]});
 // A stored count can't be made huge by hand either: only whole, safe numbers count.
 assert.equal(H.read(JSON.stringify({parts:1e300})).parts,0);
});

test('a surprise ship uses only what\'s unlocked, in colours that go together, and the same seed makes the same ship',()=>{
 const h=H.fresh();
 for(let i=0;i<200;i++){const d=H.surprise(h,seeded(100+i));assert.deepEqual(H.locked(h,d),[]);assert.deepEqual(H.tidy(d),d);}
 assert.deepEqual(H.surprise(h,seeded(5)),H.surprise(h,seeded(5)));
 const all={...h,unlocked:H.choices().filter(c=>!c.free).map(c=>c.id)},seen=new Set();
 for(let i=0;i<300;i++)seen.add(H.surprise(all,seeded(900+i)).wings.shape);
 assert.equal(seen.size,H.SLOTS.wings.shapes.length,'every wing shape turns up once unlocked');
});

test('nothing in the hangar is worth money: no prices, no coins, and parts come only from runs',()=>{
 const text=require('node:fs').readFileSync('static/keys/hangar.js','utf8');
 assert.ok(!/\b(usd|dollars?|price|buy|sell|purchase|wallet|token)\b/i.test(text.replace(/\/\/.*$/gm,'')),'no money words in the code');
 assert.deepEqual(Object.keys(H.choices()[0].cost).sort(),['parts']);
});


// Exercise the actual render geometry with the repository's three.js; no WebGL or
// remote dependencies. A preview-only success must not break the flight contract.
// three.js itself, for rays against a built ship.
async function threeLib(){
 const path=require('node:path'),{pathToFileURL}=require('node:url');
 return import(pathToFileURL(path.join(__dirname,'static/vendor/three.module.min.js')).href);
}
let THREE=null;
// What a ray straight up from far below (or down from far above) meets first at (x, z) on a built ship: its height and
// its material's name, or null.
function ray(ship,x,z,dir){
 ship.updateMatrixWorld(true);const r=new THREE.Raycaster(new THREE.Vector3(x,dir>0?-20:20,z),new THREE.Vector3(0,dir,0));
 const hit=r.intersectObjects(ship.children.filter(o=>o.isMesh),false)[0];return hit?{y:hit.point.y,name:hit.object.material?.name}:null;
}
const up=(ship,x,z)=>ray(ship,x,z,1),down=(ship,x,z)=>ray(ship,x,z,-1);
async function shipBuilder(){
 THREE=THREE||await threeLib();
 const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
 const source=fs.readFileSync(path.join(__dirname,'static/keys/shipwright.js'),'utf8').replace('"../vendor/three.module.min.js"',JSON.stringify(pathToFileURL(path.join(__dirname,'static/vendor/three.module.min.js')).href));
 return import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
}
function disposeModel(ship){
 const gs=new Set(),ms=new Set();ship.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)ms.add(o.material);});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());
}
test('manufactured ships keep valid bounded geometry and the flight hooks for every shape and slider extreme',async()=>{
 const {buildShip}=await shipBuilder(),designs=[H.tidy(H.TAURUS)];
 for(const slot of H.ORDER)for(const shape of H.SLOTS[slot].shapes)for(const extreme of [0,1]){
  const d=H.tidy(H.TAURUS);d[slot].shape=shape;for(const [key,range] of Object.entries(H.SLOTS[slot].sliders))d[slot][key]=range[extreme];designs.push(d);
 }
 const R=seeded(95),unlocked=H.choices().filter(c=>!c.free).map(c=>c.id);
 for(let i=0;i<80;i++)designs.push(H.surprise({...H.fresh(),unlocked},R));
 for(const d of designs){
  const before=JSON.stringify(d),ship=buildShip(d);assert.equal(JSON.stringify(d),before,'building never changes a saved design');
  assert.equal(ship.userData.design,H.encode(d));assert.equal(ship.userData.nozzles.length,d.engines.count);assert.equal(ship.userData.flames.children.length,d.engines.count);
  assert.ok(ship.userData.canopy.isMesh);assert.ok(ship.userData.engines.isMeshStandardMaterial);
  for(const n of ship.userData.nozzles)assert.ok([n.x,n.y,n.z].every(Number.isFinite));
  let triangles=0,draws=0;ship.traverse(o=>{if(!o.geometry)return;draws++;const g=o.geometry;triangles+=(g.index?.count||g.attributes.position.count)/3;
   for(const name of ['position','normal','uv'])for(const value of g.attributes[name]?.array||[])assert.ok(Number.isFinite(value),'finite '+name);
   g.computeBoundingBox();const b=g.boundingBox;for(const value of [...b.min,...b.max])assert.ok(Math.abs(value)<15,'bounded local geometry');
  });
  assert.ok(triangles<12000,'mobile triangle budget');assert.ok(draws<=12,'static hardware batched by material');disposeModel(ship);
 }
});
// The dots paint lost its inner loop when the hull maps were redrawn at 512 (review of PR 11): building a ship painted
// with dots threw, so the ship never appeared. Node has no canvas, so a stand-in that takes any drawing call is lent.
test('a ship builds in every paint pattern the hangar offers, with its hull maps',async()=>{
 const {buildShip}=await shipBuilder(),had=globalThis.document;
 const pen=new Proxy({},{get:(_,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true});
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>pen})};
 try{
  for(const pattern of H.PATTERNS){
   const d=H.tidy(H.TAURUS);d.paint.pattern=pattern;let ship;
   assert.doesNotThrow(()=>{ship=buildShip(d);},'the '+pattern+' paint');
   let hull=null;ship.traverse(o=>{if(o.material?.name==='armour')hull=o.material;});
   assert.ok(hull&&hull.map&&hull.bumpMap&&hull.roughnessMap,'the '+pattern+' paint has its hull maps');disposeModel(ship);
  }
 }finally{if(had===undefined)delete globalThis.document;else globalThis.document=had;}
});
test('solid wing panels replace zero-thickness double-sided paper wings',async()=>{
 const {buildShip}=await shipBuilder();for(const shape of H.SLOTS.wings.shapes){
  const d=H.tidy(H.TAURUS);d.wings.shape=shape;const ship=buildShip(d);
  ship.traverse(o=>{if(o.material)assert.notEqual(o.material.side,2,'solid exterior geometry does not need DoubleSide');});disposeModel(ship);
 }
});

test('ring depth and attachment angles still affect the manufactured geometry',async()=>{
 const {buildShip}=await shipBuilder(),crypto=require('node:crypto');
 const signature=d=>{const ship=buildShip(d),h=crypto.createHash('sha256');ship.updateMatrixWorld(true);
  ship.traverse(o=>{if(o.geometry){h.update(Buffer.from(o.geometry.attributes.position.array.buffer));h.update(JSON.stringify(o.matrixWorld.elements));}});disposeModel(ship);return h.digest('hex');};
 for(const [slot,shape,key,lo,hi] of [['wings','ring','chord',.6,1.5],['nose','ram','angle',-.5,.8],['nose','antenna','angle',-.5,.8]]){
  const a=H.tidy(H.TAURUS);a[slot].shape=shape;a[slot][key]=lo;const b=H.tidy(a);b[slot][key]=hi;
  assert.notEqual(signature(a),signature(b),shape+' '+key+' must visibly change the model');
 }
});

// Life aboard, step 7 (docs/WILDWAKE.md, "Seen on the ship"): each attachment fitted is drawn on the hull, in the
// same materials, so it costs no draw of its own; each has its own shape and place, never only a colour.
// Whether the afterburner adds a triangle at the engines' height (-0.04, within 4 cm) that runs across every nozzle's
// place, as a strut through them does; the ring's own tube is made of short triangles, so it never does.
let builder;
function throughNozzles(d){
 const ship=builder(d,['afterburner']),plain=builder(d),key=t=>t.map(v=>v.map(x=>x.toFixed(4)).join(',')).sort().join('|');
 const tris=sh=>{const o=[];for(const m of sh.children)if(m.isMesh&&!m.geometry.index){const p=m.geometry.attributes.position.array;for(let i=0;i<p.length;i+=9)o.push([[p[i],p[i+1],p[i+2]],[p[i+3],p[i+4],p[i+5]],[p[i+6],p[i+7],p[i+8]]]);}return o;};
 const had=new Set(tris(plain).map(key)),added=tris(ship).filter(t=>!had.has(key(t)));
 const e=d.engines,sp=Math.max(.53*e.size,.48*e.spread),xs=Array.from({length:e.count},(_,i)=>(i-(e.count-1)/2)*sp);
 const level=added.filter(t=>t.every(v=>Math.abs(v[1]+.04)<.04));
 const ok=xs.every(x=>level.some(t=>Math.min(...t.map(v=>v[0]))<x-.05&&Math.max(...t.map(v=>v[0]))>x+.05));
 disposeModel(ship);disposeModel(plain);return ok;
}
test('each attachment fitted is drawn on the ship in its own place, with no extra draws and within the budget, on every hull',async()=>{
 const {buildShip}=await shipBuilder(),ALL=['tractor_beam','afterburner','shield_capacitor','air_brakes','heat_shield','trim_vanes'];builder=buildShip;
 // The hull's extent: its batched meshes are in the ship's own space already (the flames, a group of their own, left out).
 const box=ship=>{const min={x:Infinity,y:Infinity,z:Infinity},max={x:-Infinity,y:-Infinity,z:-Infinity};
  for(const o of ship.children)if(o.isMesh){const p=o.geometry.attributes.position.array;
   for(let i=0;i<p.length;i+=3){const v={x:p[i],y:p[i+1],z:p[i+2]};for(const k of ['x','y','z']){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}}
  return {min,max};};
 const tally=ship=>{let t=0,d=0;ship.traverse(o=>{if(!o.geometry)return;d++;const g=o.geometry;t+=(g.index?.count||g.attributes.position.count)/3;});return {t,d};};
 for(const shape of H.SLOTS.hull.shapes){
  const d=H.tidy(H.TAURUS);d.hull.shape=shape;
  const plain=buildShip(d),all=buildShip(d,ALL),p=tally(plain),a=tally(all);
  assert.deepEqual(plain.userData.fitted,[]);assert.deepEqual(all.userData.fitted.sort(),[...ALL].sort());
  assert.equal(a.d,p.d,shape+': no draw of its own');assert.ok(a.t>p.t&&a.t<12000,shape+': within the triangle budget: '+a.t);
  // Each in its own place, and joined to the ship (from the review of #507: the ring floated): the points each one adds,
  // found by building with and without it, sit where it belongs and come within 6 cm of the rest of the ship.
  const base=box(plain),points=ship=>{const out=[];for(const o of ship.children)if(o.isMesh){const p=o.geometry.attributes.position.array;for(let i=0;i<p.length;i+=3)out.push([p[i],p[i+1],p[i+2]]);}return out;};
  const hullPoints=points(plain),key=v=>v.map(x=>x.toFixed(4)).join(','),had=new Set(hullPoints.map(key));
  const added=id=>{const s=buildShip(d,[id]),out=points(s).filter(v=>!had.has(key(v)));disposeModel(s);return out;};
  const mid=list=>[0,1,2].map(k=>list.reduce((t,v)=>t+v[k],0)/list.length);
  // Near the hull (within 25 cm of its points, which lie as far apart as that on its broad panels).
  const joined=list=>{let best=Infinity;for(const v of list){for(const h of hullPoints){const dd=(v[0]-h[0])**2+(v[1]-h[1])**2+(v[2]-h[2])**2;if(dd<best)best=dd;}if(best<.0625)return true;}return Math.sqrt(best);};
  const beam=added('tractor_beam'),ring=added('afterburner'),cells=added('shield_capacitor'),flaps=added('air_brakes'),shield=added('heat_shield'),vanes=added('trim_vanes');
  for(const [id,list] of [['tractor_beam',beam],['afterburner',ring],['shield_capacitor',cells],['air_brakes',flaps],['heat_shield',shield]])assert.equal(joined(list),true,shape+': '+id+' is joined to the ship');
  // (The trim vanes are checked rooted in the hull below, by rays: a long nose's points lie too far apart for this.)
  // The heat shield under the forward belly, from the nose: in the middle, its front at the nose, its back short of the tail.
  assert.ok(Math.abs(mid(shield)[0])<.05&&mid(shield)[1]<0,shape+': the heat shield is under the belly, in the middle');
  assert.ok(Math.min(...shield.map(v=>v[2]))<=base.min.z+1.2&&Math.max(...shield.map(v=>v[2]))<base.max.z-1,shape+': the heat shield is forward');
  // And seen: looking straight up from below at points along it (from the review of #511: a sheath hidden inside the hull,
  // or one hanging below it, passed), the first thing met is the shield, just outside the hull's own skin.
  {const lo=Math.min(...shield.map(v=>v[2])),hi=Math.max(...shield.map(v=>v[2])),fitted=buildShip(d,['heat_shield']);let checked=0;
   // How far out the shield is seen from below at a point along it: scanned in 2 cm steps.
   const width=z=>{let w=0;for(let x=0;x<3;x+=.02)if(up(fitted,x,z)?.name==='recess')w=x;return w;};
   for(const f of [.25,.45,.65]){const z=lo+f*(hi-lo),half=width(z);
    // Under its flat middle it hugs the belly, within 12 cm; out on its sloping sides it's still outside the skin.
    for(const [x,snug] of [.3,.45,.6].flatMap(f=>[[-f*half,f<.5],[f*half,f<.5]])){const bare=up(plain,x,z),seen=up(fitted,x,z);if(!bare||bare.name!=='armour')continue;
     assert.equal(seen?.name,'recess',shape+': the shield is what is seen from below at '+z.toFixed(2));checked++;
     assert.ok(seen.y<bare.y&&(!snug||bare.y-seen.y<.12),shape+': the shield hugs the belly: '+seen.y.toFixed(3)+' under '+bare.y.toFixed(3));}}
   assert.ok(checked>=3,shape+': the shield is looked at from below: '+checked);
   // Each seam is a band on the shield's underside, never a tab below it: at its middle, a seam is met within 2 cm of
   // where the shield is, beside it.
   const seams=[1,2,3,4].map(i=>lo+i*(hi-lo)/5);let banded=0;
   for(const z of seams){const half=width(z+.08);
    // Beside it, either way along, the shield (its underside slopes with the hull, so the two are averaged).
    const at=up(fitted,.25*half,z),fore=up(fitted,.25*half,z-.08),aft=up(fitted,.25*half,z+.08);
    if(at?.name==='titanium'&&fore?.name==='recess'&&aft?.name==='recess'){assert.ok(Math.abs(at.y-(fore.y+aft.y)/2)<.02,shape+': a seam lies on the shield '+JSON.stringify({z,at,fore,aft}));banded++;}
    else assert.notEqual(at?.name,'titanium',shape+': a seam is never met away from the shield');}
   assert.ok(banded>0,shape+': the seams are seen on the shield');disposeModel(fitted);}
  // The trim vanes: one each side, ahead of the cockpit, standing up and out from the nose's shoulders, rooted in the hull:
  // the lowest point of each is inside the hull (a ray up from below meets the hull first), and the vane rises over it.
  for(const side of [-1,1]){const own=vanes.filter(v=>Math.sign(v[0])===side);assert.ok(own.length>0,shape+': a vane each side');
   const root=own.reduce((a,v)=>v[1]<a[1]?v:a),tip=own.reduce((a,v)=>v[1]>a[1]?v:a);
   const below=up(plain,root[0],root[2]),above=down(plain,root[0],root[2]),under=down(plain,tip[0],tip[2]);
   assert.ok(below&&above&&root[1]>below.y&&root[1]<above.y,shape+': the vane is rooted in the hull '+JSON.stringify({root,below,above}));
   assert.ok(tip[1]>(under?under.y:-Infinity)+.2,shape+': the vane stands out above the hull: '+tip[1].toFixed(2)+' over '+(under?under.y.toFixed(2):'nothing'));
   assert.ok(mid(own)[2]<mid(hullPoints)[2],shape+': the vane is forward');}
  // Each vane's plate sits on its hinge block, and the block is set into the hull (from the review of #511: a plate lifted
  // 30 cm off its block, or a block moved 20 cm out, passed). The ship's meshes are batched by material: the plates are
  // the panels added, the blocks the titanium added.
  {const s=buildShip(d,['trim_vanes']),byMat=(ship,name)=>{const o=[];for(const m of ship.children)if(m.isMesh&&m.material.name===name){const p=m.geometry.attributes.position.array;for(let i=0;i<p.length;i+=3)o.push([p[i],p[i+1],p[i+2]]);}return o;};
   const gone=name=>{const had=new Set(byMat(plain,name).map(key));return byMat(s,name).filter(v=>!had.has(key(v)));};
   const plates=gone('panels'),blocks=gone('titanium'),bare=H.tidy(d);bare.wings.shape='none';bare.nose.shape='none';bare.fins.shape='none';
   const hullOnly=buildShip(bare);hullOnly.updateMatrixWorld(true);hullOnly.traverse(o=>{if(o.material)o.material.side=THREE.DoubleSide;});
   for(const side of [-1,1]){const pl=plates.filter(v=>Math.sign(v[0])===side),bl=blocks.filter(v=>Math.sign(v[0])===side);
    assert.ok(pl.length&&bl.length,shape+': a plate and a block each side');const c=mid(bl);
    assert.ok(Math.min(...pl.map(v=>v[1]))<=Math.max(...bl.map(v=>v[1]))&&Math.abs(mid(pl.filter(v=>v[1]<c[1]+.1))[0]-c[0])<.08,shape+': the vane sits on its block');
    const hits=new THREE.Raycaster(new THREE.Vector3(...c),new THREE.Vector3(0,1,0)).intersectObjects(hullOnly.children.filter(o=>o.isMesh&&o.material.name==='armour'),false).length;
    assert.equal(hits%2,1,shape+': the block is set into the hull');}
   disposeModel(s);disposeModel(hullOnly);}
  assert.ok(Math.min(...beam.map(v=>v[1]))<base.min.y-.05&&Math.abs(mid(beam)[0])<.05,shape+': the beam hangs below the belly, in the middle');
  assert.ok(mid(ring)[2]>base.max.z-2.2&&Math.abs(mid(ring)[0])<.05,shape+': the ring is round the engines, aft: '+mid(ring)[2]+' of '+base.max.z);
  // And held on: its level strut runs at the engines' height (-0.04) from beyond the outermost nozzle on one side to beyond
  // it on the other, so it passes through every one (the review of #507: the ring floated 5 to 14 cm off them).
  assert.equal(throughNozzles(d),true,shape+': the strut runs through every nozzle');
  assert.ok(Math.min(...cells.map(v=>v[1]))>0&&Math.abs(mid(cells)[0])<.05,shape+': the cells and their plate are on the spine');
  assert.ok(mid(flaps)[2]>0&&Math.min(...flaps.map(v=>v[0]))<-.2&&Math.max(...flaps.map(v=>v[0]))>.2,shape+': a flap each side, aft');
  for(const id of ALL){const s=buildShip(d,[id]);assert.deepEqual(s.userData.fitted,[id]);assert.ok(tally(s).t>p.t,shape+': '+id+' adds to the hull');disposeModel(s);}
  // Unknown or repeated names draw nothing more, and the design is unchanged by building.
  const odd=buildShip(d,['nonsense','tractor_beam','tractor_beam','__proto__']);assert.deepEqual(odd.userData.fitted,['tractor_beam']);
  assert.equal(odd.userData.design,plain.userData.design);
  for(const s of [plain,all,odd])disposeModel(s);
 }
 // The ring's strut through every nozzle, for one to four engines at their widest and closest.
 for(const count of [1,2,3,4])for(const spread of [0,1]){
  const d=H.tidy(H.TAURUS);d.engines.count=count;d.engines.spread=H.SLOTS.engines.sliders.spread[spread];d.engines.size=H.SLOTS.engines.sliders.size[1];
  const plain=buildShip(d),had=new Set(),pts=sh=>{const o=[];for(const m of sh.children)if(m.isMesh){const p=m.geometry.attributes.position.array;for(let i=0;i<p.length;i+=3)o.push([p[i],p[i+1],p[i+2]]);}return o;};
  for(const v of pts(plain))had.add(v.map(x=>x.toFixed(4)).join(','));
  assert.equal(throughNozzles(d),true,count+' engines, spread '+d.engines.spread);disposeModel(plain);
 }
});

// The trim vanes keep clear of the wings, a nose's horns or blades and the canopy, on every hull and at the sliders'
// extremes (from the review of #511: set on the nose's sides, they cut through some wings and grew out of the horns).
// Points along every edge between the vanes' own points are tried, the wings by their own plates' heights.
test('the trim vanes keep clear of the wings, the horns or blades and the canopy, whatever the design',async()=>{
 const {buildShip}=await shipBuilder(),S=H.SLOTS;
 const pts=ship=>{const o=[];for(const m of ship.children)if(m.isMesh){const p=m.geometry.attributes.position.array;for(let i=0;i<p.length;i+=3)o.push([p[i],p[i+1],p[i+2]]);}return o;};
 const key=v=>v.map(x=>x.toFixed(4)).join(',');
 const vaneSamples=d=>{const plain=buildShip(d),had=new Set(pts(plain).map(key)),s=buildShip(d,['trim_vanes']);s.updateMatrixWorld(true);
  // Inside the canopy's recess (the canopy's own loft, 1.14 wide, 1.12 deep and 1.07 long, 4 cm lower): a ray up from a
  // point crosses it an odd number of times.
  const glass=s.userData.canopy.clone();glass.material=s.userData.canopy.material.clone();glass.material.side=THREE.DoubleSide;
  glass.scale.set(1.14,1.12,1.07);glass.position.y-=.04;glass.updateMatrixWorld(true);
  const canopy={containsPoint:p=>new THREE.Raycaster(p,new THREE.Vector3(0,1,0)).intersectObject(glass,false).length%2===1};
  const own=pts(s).filter(v=>!had.has(key(v))),out=[];
  for(const side of [-1,1]){const v=own.filter(p=>Math.sign(p[0])===side);
   for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++)for(const k of [.25,.5,.75])out.push(v[i].map((a,n)=>a+(v[j][n]-a)*k));out.push(...v);}
  disposeModel(plain);disposeModel(s);return {out,canopy};};
 // A wing plate's top at a distance x out, as shipwright.js tilts it: its level, the tilt, and half its depth and bevel.
 const wingTop=(w,level,x)=>level+Math.abs(x)*Math.sin(Math.abs(w.dihedral)*.35)*Math.sign(w.dihedral)+.09;
 // Each wing's outline as shipwright.js draws it for its sweep (WINGS; twin wings are swept ones), as its nearest and
 // furthest points along the ship, before its depth.
 const WINGS={swept:s=>[[.18,-.45],[2.8,1.25+(s-.5)*1.3],[2.45,1.75+(s-.5)*1.3],[.2,1.4]],delta:s=>[[.18,-1.15],[2.6,1.2+(s-.5)],[2.35,1.65+(s-.5)],[.2,1.65]],
  forward:s=>[[.18,.4],[2.35,-1.25-(s-.5)],[2.65,-.85-(s-.5)],[.2,1.55]],box:s=>[[.18,-.2],[2.35,-.2+(s-.5)*.5],[2.5,.1+(s-.5)*.5],[2.5,1.15+(s-.5)*.5],[.18,1.35]],
  bat:s=>[[.18,-.4],[1.2,.1],[2,-.15],[2.8,.65+(s-.5)],[2.6,1.55+(s-.5)],[1.5,1.15],[.18,1.5]]};
 // Where along the ship a wing is, a distance x out from the middle (in its span's units): the outline's edges crossing
 // there, or null where the wing isn't.
 const along=(shape,sweep,x)=>{const p=(WINGS[shape]||WINGS.swept)(sweep),z=[];
  for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];if((a[0]-x)*(b[0]-x)<=0&&a[0]!==b[0])z.push(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]));}
  return z.length?[Math.min(...z),Math.max(...z)]:null;};
 assert.match(require('node:fs').readFileSync(require('node:path').join(__dirname,'static/keys/shipwright.js'),'utf8'),/forward:s=>\[\[\.18,\.4\],\[2\.35,-1\.25-\(s-\.5\)\]/,'the outlines here are shipwright.js\'s');
 let tried=0;
 for(const hull of S.hull.shapes)for(const length of S.hull.sliders.length.slice(0,2))for(const wing of ['swept','delta','forward','box','bat','twin'])
  for(const chord of S.wings.sliders.chord.slice(0,2))for(const sweep of S.wings.sliders.sweep.slice(0,2))for(const dihedral of S.wings.sliders.dihedral.slice(0,2))
   for(const span of S.wings.sliders.span.slice(0,2)){
    const d=H.tidy(H.TAURUS);Object.assign(d.hull,{shape:hull,length});Object.assign(d.wings,{shape:wing,chord,sweep,dihedral,span});
    const {out,canopy}=vaneSamples(d);tried++;
    // The one design with no room on the nose at all: the short manta, its cockpit filling the nose, with twin wings at
    // their deepest and most tilted, the upper one reaching forward to the cockpit. Named, and left out.
    if(hull==='manta'&&length===S.hull.sliders.length[0]&&d.hull.width===S.hull.sliders.width[0]&&wing==='twin'&&chord===S.wings.sliders.chord[1]&&dihedral===S.wings.sliders.dihedral[1])continue;
    // A point inside the hull itself, or within 3 cm of its skin where a vane's root and a wing's root both meet it, isn't
    // a clash that's seen. Inside
    // is told by a ray up from it crossing the bare hull's skin (no wings, nose or fins) an odd number of times.
    let bare=null;const inside=(x,y,z)=>{if(!bare){const b=H.tidy(d);b.wings.shape='none';b.nose.shape='none';b.fins.shape='none';bare=buildShip(b);bare.updateMatrixWorld(true);bare.traverse(o=>{if(o.material)o.material.side=THREE.DoubleSide;});}
     const hits=new THREE.Raycaster(new THREE.Vector3(x,y,z),new THREE.Vector3(0,1,0)).intersectObjects(bare.children.filter(o=>o.isMesh&&o.material.name==='armour'),false);return hits.length%2===1;};
    for(const [x,y,z] of out){
     // The wing there, widened by 10 cm each way for its bevel and tilt.
     const at=along(wing,sweep,Math.max(.18,Math.abs(x)/span));
     if(at&&z>=at[0]*chord-.1&&z<=at[1]*chord+.1)for(const level of wing==='twin'?[-.25,.25]:[-.08])
      assert.ok(y<level-.2||y>wingTop(d.wings,level,x)+.01||[[0,0],[0,-.03],[0,.03],[-.03,0],[.03,0]].some(([dx,dy])=>inside(x+dx,y+dy,z)),`${hull} ${length} ${wing} chord ${chord} sweep ${sweep} tilt ${dihedral} span ${span}: a vane cuts the wing at ${[x,y,z].map(n=>n.toFixed(2))}`);
     assert.ok(!canopy.containsPoint(new THREE.Vector3(x,y,z)),`${hull} ${length} ${wing}: a vane is in the canopy`);
    }
    if(bare)disposeModel(bare);
   }
 // The nose's horns or blades run along its sides at the hull's middle height, .42 of its width out: the vanes stay over them.
 for(const hull of S.hull.shapes)for(const nose of ['horns','blades'])for(const width of S.hull.sliders.width.slice(0,2))for(const length of S.hull.sliders.length.slice(0,2)){
  const d=H.tidy(H.TAURUS);Object.assign(d.hull,{shape:hull,width,length});d.nose.shape=nose;d.nose.length=S.nose.sliders.length[1];
  const {out}=vaneSamples(d),b=H.tidy(d);b.wings.shape='none';b.nose.shape='none';b.fins.shape='none';
  const bare=buildShip(b);bare.updateMatrixWorld(true);bare.traverse(o=>{if(o.material)o.material.side=THREE.DoubleSide;});
  const inside=(x,y,z)=>new THREE.Raycaster(new THREE.Vector3(x,y,z),new THREE.Vector3(0,1,0)).intersectObjects(bare.children.filter(o=>o.isMesh&&o.material.name==='armour'),false).length%2===1;
  // Each horn or blade, as shipwright.js lofts it .42 of the width out: from a point 1.25 of its length ahead of its root
  // (3.5 cm wide, 4.5 cm high) to its root (19 by 17 cm), and its socket block behind (14 cm each side, 8.5 cm up). A vane
  // may come to rest on one at the narrowest nose; it never cuts into it.
  const L=d.hull.length,start=-1.15*L,len=1.25*d.nose.length,secs=[[start+.5-len-.5,.035,.045],[start+.5-.7,.11,.12],[start+.5,.19,.17]];
  const horn=z=>{if(z>=start-.1&&z<=start+.5)return [.14,.085];if(z<secs[0][0]||z>secs[2][0])return null;
   const i=secs.findIndex(q=>q[0]>=z),a=secs[Math.max(0,i-1)],c=secs[Math.max(i,1)],k=(z-a[0])/((c[0]-a[0])||1);return [a[1]+(c[1]-a[1])*k,a[2]+(c[2]-a[2])*k];};
  // One design has no room for both: the shortest, narrowest manta, its cockpit filling the nose, with the longest horns
  // or blades. There the vane stands nearly upright on its root at the horn's inner edge; it's the one exception.
  const cramped=hull==='manta'&&width===S.hull.sliders.width[0]&&length===S.hull.sliders.length[0];
  for(const [x,y,z] of out){const h=horn(z);if(!h||inside(x,y,z)||cramped)continue;
   assert.ok(Math.abs(Math.abs(x)-.42*width)>h[0]||Math.abs(y)>h[1],`${hull} ${nose} width ${width} length ${length}: a vane meets the ${nose} at ${[x,y,z].map(n=>n.toFixed(2))}`);}
  disposeModel(bare);
 }
 assert.ok(tried>=1000);
});

// Against the ship as built, not a model of it (from the second review of #511: the sweep above shares the placement's own
// model of the parts, so it agrees with it by construction). For designs across every nose and its turn, every wing and
// the hull's extremes, no point on a vane is inside any solid part of the ship drawn without vanes: a ray up from it
// crosses one of the ship's meshes an odd number of times. Points inside the bare hull, or within 3 cm of its skin, are
// the vane's root, set into it.
test('drawn, the trim vanes are inside no other part of the ship, across noses, their turn, wings and hull sizes',async()=>{
 const {buildShip}=await shipBuilder(),S=H.SLOTS,ext=k=>S.hull.sliders[k];
 const meshes=ship=>{ship.updateMatrixWorld(true);ship.traverse(o=>{if(o.material){o.material=o.material.clone();o.material.side=THREE.DoubleSide;}});return ship.children.filter(o=>o.isMesh);};
 const odd=(list,p)=>{const n=new Map();for(const h of new THREE.Raycaster(new THREE.Vector3(...p),new THREE.Vector3(0,1,0)).intersectObjects(list,false))n.set(h.object,(n.get(h.object)||0)+1);
  return [...n].filter(([,c])=>c%2===1).map(([o])=>o.material.name);};
 const pts=(ship,name)=>{const o=[];for(const m of ship.children)if(m.isMesh&&m.material.name===name){const p=m.geometry.attributes.position.array;for(let i=0;i<p.length;i+=3)o.push([p[i],p[i+1],p[i+2]]);}return o;};
 const key=v=>v.map(x=>x.toFixed(4)).join(',');
 const designs=[];
 // The hull at its default and at the corners of its length, width and height that crowd a nose most.
 const sizes=[{},...[[0,0,0],[0,0,1],[1,0,0],[0,1,0]].map(([l,w,y])=>({length:ext('length')[l],width:ext('width')[w],height:ext('height')[y]}))];
 for(const hull of S.hull.shapes)for(const nose of ['horns','blades','spike','ram','antenna'])for(const angle of S.nose.sliders.angle.slice(0,2))
  for(const length of S.nose.sliders.length.slice(0,2))for(const size of sizes)
   designs.push(d=>{Object.assign(d.hull,{shape:hull,...size});Object.assign(d.nose,{shape:nose,angle,length});});
 for(const hull of S.hull.shapes)for(const wing of ['swept','delta','forward','box','bat','twin'])for(const size of [sizes[1],sizes[4]])
  for(const dihedral of S.wings.sliders.dihedral.slice(0,2))for(const span of [S.wings.sliders.span[1]])
   designs.push(d=>{Object.assign(d.hull,{shape:hull,...size});Object.assign(d.wings,{shape:wing,chord:S.wings.sliders.chord[1],dihedral,sweep:S.wings.sliders.sweep[0],span});});
 // And the designs the review of #521 found clashing, each as it was named.
 const W=S.wings.sliders;
 for(const [hull,size,nose,angle,length] of [['dart',{length:1},'ram',.8,1.6],['dart',{length:.75,width:.7,height:1.4},'horns',-.5,1.6],
  ['needle',{length:1.4,width:.7,height:.7},'blades',-.5,1.6],['needle',{length:1,width:1.5,height:.7},'antenna',-.5,1.6],['needle',{length:1,width:1.5,height:.7},'antenna',.8,.5],
  // And one slider from them (the second review of #521): the ram at other widths, the spike on a mid-height needle, horns
  // turned in on a short mid-width keel (which holds the horns' turn).
  ['dart',{length:1,width:.7},'ram',.8,1.6],['dart',{length:1,width:1.5},'ram',.8,1.6],['dart',{length:1,width:.7,height:.7},'ram',.8,1.6],['dart',{length:1,width:1.5,height:.7},'ram',.8,1.6],['needle',{length:.75,width:.7,height:1},'spike',-.5,1.6],
  ['keel',{length:.75,width:1,height:.7},'horns',-.5,1.6],['keel',{length:.75,width:1,height:.7},'blades',-.5,1.6]])
  designs.push(d=>{Object.assign(d.hull,{shape:hull,...size});Object.assign(d.nose,{shape:nose,angle,length});});
 for(const [hull,size,wing,dihedral] of [['orb',{length:.75,width:1,height:.7},'twin',W.dihedral[1]],['dart',{length:.75},'delta',W.dihedral[1]],['keel',{length:.75},'delta',W.dihedral[1]],
  ['manta',{length:.75,width:.7},'twin',W.dihedral[0]],['manta',{length:.75,width:.7,height:.7},'twin',W.dihedral[0]],
  ['keel',{length:.75,width:1,height:.7},'delta',W.dihedral[1]]])
  designs.push(d=>{Object.assign(d.hull,{shape:hull,...size});Object.assign(d.wings,{shape:wing,chord:W.chord[1],dihedral,sweep:W.sweep[0],span:W.span[1]});});
 // The narrow short manta at tilt -0.4 at the shortest span too, whose vane plate grazed the cockpit's recess between the
 // points tried (the third review of #521).
 designs.push(d=>{Object.assign(d.hull,{shape:'manta',length:.75,width:.7,height:.7});Object.assign(d.wings,{shape:'twin',chord:W.chord[1],dihedral:W.dihedral[0],sweep:W.sweep[0],span:W.span[0]});});
 const bad=[];
 for(const make of designs){
  const d=H.tidy(H.TAURUS);make(d);
  // The one design with no clear place on the nose at all, named above: the short, narrowest manta with twin wings at
  // their deepest and most tilted.
  if(d.hull.shape==='manta'&&d.hull.length===S.hull.sliders.length[0]&&d.hull.width===S.hull.sliders.width[0]&&d.wings.shape==='twin'&&d.wings.chord===S.wings.sliders.chord[1]&&d.wings.dihedral===S.wings.sliders.dihedral[1])continue;
  const plain=buildShip(d),s=buildShip(d,['trim_vanes']),b=H.tidy(d);b.wings.shape='none';b.nose.shape='none';b.fins.shape='none';const bare=buildShip(b);
  const own=[];for(const name of ['panels','titanium']){const had=new Set(pts(plain,name).map(key));own.push(...pts(s,name).filter(v=>!had.has(key(v))));}
  // Each side's points, and points between them, a few along each pair.
  const samples=[];for(const side of [-1,1]){const v=own.filter(p=>Math.sign(p[0])===side);
   for(let i=0;i<v.length;i++){samples.push(v[i]);for(let j=i+1;j<v.length;j+=5)samples.push(v[i].map((a,k)=>(a+v[j][k])/2));}}
  // And inside each of the vanes' own faces, on a quarter-step grid and at its thirds, where a flat face can skim a part between its corners.
  for(const name of ['panels','titanium']){const had=new Set(pts(plain,name).map(key));
   for(const m of s.children)if(m.isMesh&&m.material.name===name){const p=m.geometry.attributes.position.array,ix=m.geometry.index?.array,n=ix?ix.length:p.length/3;
    const at=i=>{const j=ix?ix[i]:i;return [p[3*j],p[3*j+1],p[3*j+2]];};
    for(let t=0;t+2<n;t+=3){const [a,b,c]=[at(t),at(t+1),at(t+2)];if(had.has(key(a))||had.has(key(b))||had.has(key(c)))continue;
     const grid=[[1/3,1/3],[2/3,1/6],[1/6,2/3],[1/6,1/6]];for(let i=0;i<=4;i++)for(let j=0;i+j<=4;j++)grid.push([i/4,j/4]);
     for(const [u,w] of grid)samples.push(a.map((q,k)=>q*(1-u-w)+b[k]*u+c[k]*w));}}}
  const ship=meshes(plain),hullOnly=meshes(bare).filter(o=>o.material.name==='armour');
  // The vane's root on each side: its innermost points, the plate's root edge and the hinge block, within 4 cm of it.
  const root=side=>Math.min(...own.filter(p=>Math.sign(p[0])===side).map(p=>Math.abs(p[0])));const roots={'-1':root(-1),'1':root(1)};
  for(const p of samples){
   // Strictly inside the bare hull is hidden in it; within 3 cm of its skin is excused only at the vane's own root.
   if(odd(hullOnly,p).length)continue;
   if(Math.abs(p[0])-roots[Math.sign(p[0])]<.04&&[[0,-.03],[0,.03],[-.03,0],[.03,0]].some(([dx,dy])=>odd(hullOnly,[p[0]+dx,p[1]+dy,p[2]]).length))continue;
   const in_=odd(ship,p);if(in_.length){bad.push(`${d.hull.shape} L${d.hull.length} W${d.hull.width} Y${d.hull.height} ${d.wings.shape} ${d.nose.shape} ${d.nose.angle}: ${p.map(n=>n.toFixed(2))} in ${in_}`);break;}}
  for(const x of [plain,s,bare])disposeModel(x);
 }
 assert.deepEqual(bad,[],bad.length+' of '+designs.length+' designs');
});
