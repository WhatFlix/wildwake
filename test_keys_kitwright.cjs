'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const K=require('./static/keys/kit.js');
let cached;
async function builder(){
 if(!cached){
  const source=fs.readFileSync(path.join(__dirname,'static/keys/kitwright.js'),'utf8')
   .replace('"../vendor/three.module.min.js"',JSON.stringify(pathToFileURL(path.join(__dirname,'static/vendor/three.module.min.js')).href));
  cached=import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 }
 return cached;
}
function meshes(root){const out=[];root.traverse(o=>{if(o.isMesh)out.push(o);});return out;}
function materialSet(root){return new Set(meshes(root).flatMap(o=>Array.isArray(o.material)?o.material:[o.material]));}
function fingerprint(root){
 root.updateMatrixWorld(true);return meshes(root).filter(o=>!o.name.startsWith('flash')).map(o=>
  [Array.from(o.geometry.attributes.position.array),o.matrixWorld.elements]).flat(Infinity).join(',');
}

test('all four sidearms have finite bounded solid geometry, anchors and a small draw budget',async()=>{
 const {buildSidearm,disposeSidearm}=await builder();
 for(const frame of K.ORDER)for(const extreme of [0,1]){
  const d=K.tidy({frame});for(const [key,r] of Object.entries(K.SLIDERS))d[key]=r[extreme];
  const before=JSON.stringify(d),m=buildSidearm(d),u=m.userData;
  assert.equal(JSON.stringify(d),before);assert.equal(u.design,K.encode(d));assert.equal(u.frame,frame);
  assert.ok(u.grip.isObject3D&&u.muzzle.isObject3D&&u.mechanism.isGroup&&u.flash.isGroup);
  assert.equal(u.muzzles.length,frame==='scatter'?3:1);
  assert.deepEqual(u.grip.position.toArray(),[0,0,0]);
  assert.ok(u.muzzle.position.z<-.3&&u.muzzle.position.z>-.95);
  assert.ok(u.muzzle.position.y>.1);assert.ok(!u.flash.visible);
  let tris=0;for(const mesh of meshes(m)){
   assert.equal(mesh.material.side,0,'closed solids use front faces');
   const g=mesh.geometry;tris+=(g.index?.count||g.attributes.position.count)/3;
   for(const a of Object.values(g.attributes))for(const n of a.array)assert.ok(Number.isFinite(n));
   g.computeBoundingBox();for(const v of [...g.boundingBox.min,...g.boundingBox.max])assert.ok(Math.abs(v)<1.5);
  }
  assert.ok(tris<5000,frame+' triangle budget: '+tris);assert.ok(meshes(m).length<=9,frame+' draw budget');
  disposeSidearm(m);
 }
});

test('frames are visually distinct while tuning never mutates firing rules or changes body scale',async()=>{
 const {buildSidearm,disposeSidearm}=await builder(),signatures=[];
 for(const frame of K.ORDER){
  const a=K.tidy({frame}),b=K.tidy({...a,speed:56,spread:1,gap:.1,size:1.6});
  const before=JSON.stringify(K.shots(b)),m=buildSidearm(a),n=buildSidearm(b);
  signatures.push(fingerprint(m));assert.equal(fingerprint(m),fingerprint(n),'projectile sliders do not resize a body');
  assert.equal(JSON.stringify(K.shots(b)),before);disposeSidearm(m);disposeSidearm(n);
 }
 assert.equal(new Set(signatures).size,K.ORDER.length);
});

test('muzzle anchors are forward and flash follows the moving mechanism, without moving the mount',async()=>{
 const {buildSidearm,poseSidearm,disposeSidearm}=await builder(),m=buildSidearm({frame:'scatter'});
 assert.equal(m.userData.muzzle.parent,m.userData.mechanism);
 for(const anchor of m.userData.muzzles)assert.equal(anchor.parent,m.userData.mechanism);
 assert.equal(m.userData.flash.parent,m.userData.muzzle);
 m.position.set(.2,-.3,-.4);m.rotation.set(.1,.2,.3);const position=m.position.toArray(),rotation=m.rotation.toArray();
 poseSidearm(m,{shotAge:.02});assert.ok(m.userData.flash.visible);assert.ok(m.userData.mechanism.position.z>0);
 assert.deepEqual(m.position.toArray(),position);assert.deepEqual(m.rotation.toArray(),rotation);
 poseSidearm(m,{shotAge:1});assert.ok(!m.userData.flash.visible);assert.equal(m.userData.mechanism.position.z,0);
 disposeSidearm(m);
});

test('the same absolute shot age gives the same bounded pose at every frame rate and resets cleanly',async()=>{
 const {buildSidearm,poseSidearm,disposeSidearm}=await builder();
 const a=buildSidearm(),b=buildSidearm();
 for(let t=0;t<.055;t+=1/120)poseSidearm(a,{shotAge:t});
 poseSidearm(a,{shotAge:.055});poseSidearm(b,{shotAge:.055});
 assert.deepEqual(a.userData.mechanism.position.toArray(),b.userData.mechanism.position.toArray());
 assert.deepEqual(a.userData.mechanism.rotation.toArray(),b.userData.mechanism.rotation.toArray());
 for(const shotAge of [undefined,NaN,Infinity,-Infinity,-1,'0',{},null]){
  poseSidearm(a,{shotAge});assert.ok(!a.userData.flash.visible);assert.equal(a.userData.mechanism.position.z,0);
 }
 poseSidearm(a,{shotAge:.02,still:true});assert.ok(!a.userData.flash.visible);assert.equal(a.userData.mechanism.position.z,0);
 assert.equal(a.userData.mechanism.rotation.x,0);disposeSidearm(a);disposeSidearm(b);
});

test('paint is visible on both the armour and the energy channel without sharing mutable materials',async()=>{
 const {buildSidearm,disposeSidearm}=await builder();
 const a=buildSidearm({colour:'#ff3366'}),b=buildSidearm({colour:'#55ddaa'});
 const am=materialSet(a),bm=materialSet(b);
 assert.ok([...am].some(m=>m.name==='paint'&&m.color.getHexString()==='ff3366'));
 assert.ok([...bm].some(m=>m.name==='paint'&&m.color.getHexString()==='55ddaa'));
 for(const mat of am)assert.ok(!bm.has(mat));disposeSidearm(a);disposeSidearm(b);
});

test('each model disposes owned geometry and materials exactly once, including after repeated disposal',async()=>{
 const {buildSidearm,poseSidearm,disposeSidearm}=await builder(),m=buildSidearm({frame:'lance'});
 const gs=new Set(meshes(m).map(o=>o.geometry)),ms=materialSet(m);let g=0,s=0;
 for(const x of gs)x.addEventListener('dispose',()=>g++);for(const x of ms)x.addEventListener('dispose',()=>s++);
 disposeSidearm(m);disposeSidearm(m);poseSidearm(m,{shotAge:0});
 assert.equal(g,gs.size);assert.equal(s,ms.size);assert.ok(!m.userData.flash.visible);
});

test('edited designs are normalised through kit.js without any provider, save or scoring code',async()=>{
 const {buildSidearm,disposeSidearm}=await builder();
 for(const d of [undefined,null,42,'bad',{}, {frame:'__proto__',speed:Infinity,colour:'url(bad)',name:'<svg>'}]){
  const m=buildSidearm(d);assert.equal(m.userData.design,K.encode(K.tidy(d)));disposeSidearm(m);
 }
 const source=fs.readFileSync('static/keys/kitwright.js','utf8').replace(/\/\/.*$/gm,'');
 assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|wallet|holding|score|setInterval)\b/);
});

test('forge components change the actual carried model within a bounded draw and geometry budget',async()=>{
 const {buildSidearm,disposeSidearm}=await builder(),signatures=new Set();
 for(const body of K.FORGE_CHOICES.body)for(const barrel of K.FORGE_CHOICES.barrel)for(const length of [.7,1.4]){
  const d=K.tidy({forge:{body,barrel,length,width:1.3,stock:'full',optic:'scope',primary:'#ad3166',secondary:'#77bbaa'}}),m=buildSidearm(d);
  signatures.add(fingerprint(m));assert.equal(m.userData.design,K.encode(d));assert.equal(m.userData.grip.position.length(),0);
  let tris=0;for(const o of meshes(m)){for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v)&&Math.abs(v)<1.6);tris+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;}
  assert.ok(tris<6500,body+' '+barrel+': '+tris);assert.ok(meshes(m).length<=9);assert.ok(m.userData.muzzle.position.z<-.5);
  assert.ok([...materialSet(m)].some(x=>x.name==='shell'&&x.color.getHexString()==='ad3166'));
  assert.ok([...materialSet(m)].some(x=>x.name==='metal'&&x.color.getHexString()==='77bbaa'));
  disposeSidearm(m);
 }
 assert.equal(signatures.size,18,'each component and length combination is visibly distinct');
});
