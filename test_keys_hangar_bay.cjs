'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const Ground=require('./static/keys/ground.js');
const root=__dirname,url=pathToFileURL(path.join(root,'static/vendor/three.module.min.js')).href;
let loaded;
async function modules(){if(!loaded)loaded=Promise.all([import(url),import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(path.join(root,'static/keys/hangar_bay.js'),'utf8').replace('"../vendor/three.module.min.js"',JSON.stringify(url))).toString('base64'))]);return loaded;}
// The deck's real layout and the carrier's rules, as the page has them (static/keys/deck.js, static/keys/carrier.js).
// The renderer must consume rather than mutate them.
const deck=require('./static/keys/deck.js'),Carrier=require('./static/keys/carrier.js');
const opts=(T,more={})=>({deck,ground:Ground,carriers:Carrier,ship:()=>ship(T),...more});
function ship(T){const b=new T.Group(),tex=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1),mat=new T.MeshStandardMaterial({map:tex});b.add(new T.Mesh(new T.BoxGeometry(1,1,4),mat));const flame=new T.Group();b.add(flame);b.userData.flames=flame;return b;}
function resources(scene){const gs=new Set(),ms=new Set(),ts=new Set();scene.traverse(o=>{if(o.geometry)gs.add(o.geometry);for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){ms.add(m);for(const v of Object.values(m))if(v?.isTexture)ts.add(v);}});return {gs,ms,ts};}

test('rich and low bays use finite bounded geometry and a capped draw budget',async()=>{
 const [T,{createDeckView}]=await modules();const before=JSON.stringify(deck);
 for(const rich of [true,false]){const v=createDeckView(null,opts(T,{rich}));
 v.scene.traverse(o=>{if(o.isMesh||o.isPoints)for(const a of Object.values(o.geometry.attributes))for(const n of a.array)assert.ok(Number.isFinite(n));if(o.isLight&&!rich)assert.equal(o.castShadow,false);});
 // What's drawn: with no rooms built, and with every room's doorway showing.
 const drawn=()=>{let draws=0,tris=0;v.scene.traverseVisible(o=>{if(o.isMesh||o.isPoints){draws++;if(o.isMesh)tris+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;}});return {draws,tris};};
 let d=drawn();assert.ok(d.draws<=35,`${d.draws} draws`);assert.ok(d.tris<24000,`${d.tris} triangles`);
 // Furnished rooms and a tessellated AO floor add bounded geometry; still merged by material, not one draw per prop.
 v.setCarrier({...Carrier.fresh(),rooms:Carrier.ROOMS.map(r=>r.id)});d=drawn();assert.ok(d.draws<=84,`${d.draws} draws with every room`);assert.ok(d.tris<38000,`${d.tris} triangles with every room`);
 assert.equal(v.info().stations,3);assert.equal(v.info().flames,false);assert.equal(JSON.stringify(deck),before);
 const bounds=new T.Box3().setFromObject(v.scene.getObjectByName('carrier-interior'));
 assert.ok(bounds.min.x>=-14.5&&bounds.max.x<=14.5);assert.ok(bounds.min.z>=-20.5&&bounds.max.z<=20.5);assert.ok(bounds.min.y>=-.01&&bounds.max.y<=9.5);
 v.dispose();}
});
test('parked ship, stations and bay field stay on the walking contract anchors',async()=>{
 const [T,{createDeckView}]=await modules(),v=createDeckView(null,opts(T));
 const craft=v.scene.getObjectByName('parked-ship');assert.deepEqual(craft.position.toArray(),[0,2.8,4]);assert.deepEqual(craft.children[0].scale.toArray(),[2.6,2.6,2.6]);
 for(const s of deck.STATIONS.filter(s=>s.solid)){const m=v.scene.getObjectByName('station-'+s.id);assert.deepEqual(m.position.toArray(),[s.x,0,s.z]);assert.equal(m.rotation.y,-s.yaw);
 // Furniture's footprint fits the existing circular collision volume.
 m.updateMatrixWorld(true);for(const o of m.children){o.updateMatrix();const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++){const p=new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(o.matrix);assert.ok(Math.hypot(p.x,p.z)<=s.r+.01,s.id);}}}
 const field=v.scene.children.find(o=>o.material?.blending===T.AdditiveBlending);assert.equal(field.position.z,-19.4);
 v.dispose();
});
test('frame preserves gameplay and camera; the opening contains no decorative duplicate world',async()=>{
 const [T,{createDeckView}]=await modules(),v=createDeckView(null,opts(T,{still:true}));
 const game={deck:{x:5,y:0,z:7,vx:2,vz:1,walked:.5,yaw:.7,pitch:.2},score:20},camera=new T.PerspectiveCamera(),before=JSON.stringify(game);
 v.frame(game,camera,{id:'red',world:{hue:0}},10);assert.deepEqual(camera.position.toArray(),[5,Ground.WALK.eye,7]);
 const q=new T.Quaternion().setFromEuler(new T.Euler(.2,-.7,0,'YXZ'));assert.ok(camera.quaternion.angleTo(q)<1e-7);assert.equal(JSON.stringify(game),before);
 assert.equal(v.scene.background,null,'flight scene remains visible through the opening');
 assert.equal(v.scene.children.some(o=>o.geometry?.type==='SphereGeometry'),false,'no fabricated planet');
 assert.equal(v.info().exterior,'shared-flight-scene');
 const first=v.scene.children.map(o=>o.rotation.toArray());v.frame(game,camera,{id:'red',world:{hue:0}},100);assert.deepEqual(v.scene.children.map(o=>o.rotation.toArray()),first);
 v.frame(null,camera,null,NaN);v.dispose();
});

test('bay camera maps the actual carrier opening and preserves walking parallax, roll and projection',async()=>{
 const [T,{placeBayCamera}]=await modules();assert.equal(typeof placeBayCamera,'function');
 const M=require('./static/keys/missions.js'),W=require('./static/keys/world.js');
 // A non-axis-aligned real carrier fixture, including its roll/tilt, not a camera pointed at a convenient planet.
 const sys={id:'earth',x:120,y:10,z:35,star:{size:2},world:{radius:22,orbit:80,angle:.6}},dock=M.carrier(sys);
 const before=JSON.stringify(dock),eye=new T.PerspectiveCamera(70,1.7,.1,8000),out=new T.PerspectiveCamera();
 eye.position.set(0,deck.DECK.bay.height/2,-deck.DECK.length/2+deck.DECK.bay.field);
 assert.ok(placeBayCamera(out,eye,dock,deck.DECK));assert.ok(out.position.distanceTo(new T.Vector3(dock.bay.x,dock.bay.y,dock.bay.z))<1e-7);
 const f=new T.Vector3();out.getWorldDirection(f);assert.ok(f.distanceTo(new T.Vector3(dock.bay.nx,dock.bay.ny,dock.bay.nz))<1e-7);
 const p=out.position.clone();eye.position.x+=2;placeBayCamera(out,eye,dock,deck.DECK);assert.ok(Math.abs(out.position.distanceTo(p)-2)<1e-7);assert.ok(Math.abs(out.position.clone().sub(p).dot(f))<1e-7);
 eye.rotation.set(.22,.7,0,'YXZ');placeBayCamera(out,eye,dock,deck.DECK);assert.equal(out.fov,70);assert.equal(out.aspect,1.7);assert.equal(JSON.stringify(dock),before);
 assert.equal(placeBayCamera(out,eye,null,deck.DECK),false);assert.equal(placeBayCamera(out,eye,{...dock,bay:{...dock.bay,nx:NaN}},deck.DECK),false);
});

test('the static ambient occlusion bake is bounded, non-uniform and only shades indirect light',async()=>{
 const [T,{createDeckView}]=await modules(),v=createDeckView(null,opts(T));let shaded=0,total=0;
 v.scene.traverse(o=>{const a=o.geometry?.attributes.bayAO;if(!a)return;for(const x of a.array){assert.ok(x>=.29&&x<=1);total++;if(x<.95)shaded++;}
  const shader={vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <aomap_fragment>'};o.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/indirectDiffuse \*= vBayAO/);assert.doesNotMatch(shader.fragmentShader,/\.directDiffuse \*=/);
 });assert.ok(total>1000);assert.ok(shaded>100,'occlusion was actually baked');assert.ok(v.scene.getObjectByName('baked-bounce-probe').isLightProbe);
 const closed=v.scene.getObjectByName('shut-doors');assert.ok([...closed.geometry.attributes.bayAO.array].every(x=>x===1),'unbuilt covers sharing the AO material retain indirect light');v.dispose();
});

test('repeated bay frames keep camera-owned lights by identity and never clone children',async()=>{
 const [T,{placeBayCamera,renderBayLayers}]=await modules(),M=require('./static/keys/missions.js');
 const dock=M.carrier({id:'test',x:100,y:10,z:30,star:{size:2},world:{radius:22,orbit:80,angle:.6}});
 const camera=new T.PerspectiveCamera(),eye=new T.PerspectiveCamera(),light=new T.DirectionalLight();camera.add(light);
 // Even if a caller supplies an eye with its own children, pose/projection copies must not clone them to the camera.
 eye.add(new T.Object3D());const renderer={autoClear:true,toneMappingExposure:1,info:{reset(){}},clearDepth(){},render(){}};
 for(let i=0;i<60;i++){
  eye.copy(camera,false);assert.ok(placeBayCamera(camera,eye,dock,deck.DECK));
  renderBayLayers({renderer,world:new T.Scene(),camera,eye,deck:new T.Scene()});
  assert.deepEqual(camera.children,[light],'camera light must not multiply on frame '+i);assert.equal(eye.children.length,1);
 }
 // The scene integration must also take a non-recursive snapshot before handing it to the two render stages.
 assert.match(fs.readFileSync(path.join(root,'static/keys/scene.js'),'utf8'),/interiorEye\.copy\(camera,false\)/);
});

test('bay composition draws world then deck and restores flight settings after success or failure on both tiers',async()=>{
 const [T,{renderBayLayers}]=await modules();assert.equal(typeof renderBayLayers,'function');
 for(const rich of [true,false])for(const fails of [true,false]){
  const world=new T.Scene(),deckScene=new T.Scene(),cockpit=new T.Scene(),camera=new T.PerspectiveCamera(70,1.7,.1,8000),eye=camera.clone();eye.position.set(2,1.7,-8);eye.rotation.y=.7;
  camera.position.set(120,40,600);const hidden=[new T.Object3D(),new T.Object3D()];hidden[1].visible=false;
  const calls=[],renderer={autoClear:true,toneMappingExposure:1.15,info:{reset:()=>calls.push('reset')},clearDepth:()=>calls.push('depth'),render:(s,c)=>{calls.push([s,c]);if(fails&&s===deckScene)throw Error('test render failure');}};
  const first={scene:world,camera},inside={scene:cockpit,camera,enabled:false},bloom={strength:.6,threshold:.9};
  const post=rich?{inside,bloom,composer:{passes:[first],render:()=>{assert.equal(first.scene,world);assert.equal(first.camera,camera);assert.equal(inside.scene,deckScene);assert.equal(inside.camera,eye);assert.equal(inside.enabled,true);assert.equal(hidden[0].visible,false);if(fails)throw Error('test render failure');}}}:null;
  const run=()=>renderBayLayers({renderer,post,world,camera,eye,deck:deckScene,hidden,dt:.016});
  if(fails)assert.throws(run,/test render failure/);else run();
  assert.equal(renderer.autoClear,true);assert.equal(renderer.toneMappingExposure,1.15);assert.deepEqual(hidden.map(o=>o.visible),[true,false]);
  assert.deepEqual(camera.position.toArray(),eye.position.toArray());assert.ok(camera.quaternion.angleTo(eye.quaternion)<1e-7);
  if(rich){assert.equal(inside.scene,cockpit);assert.equal(inside.camera,camera);assert.equal(inside.enabled,false);assert.equal(bloom.strength,.6);assert.equal(bloom.threshold,.9);}
  else assert.deepEqual(calls,['reset',[world,camera],'depth',[deckScene,eye]]);
 }
});

test('expedition crew retain distinct roles, bounded merged geometry and four owned materials',async()=>{
 const [T,{createDeckView}]=await modules(),Crew=require('./static/keys/crew.js');
 const {buildCrew}=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(path.join(root,'static/keys/crew_models.js'),'utf8').replace('"../vendor/three.module.min.js"',JSON.stringify(url))).toString('base64'));
 const v=createDeckView(null,opts(T,{figure:buildCrew}));v.setCrew(Crew.aboard(['cold','ground','parts','beacon'],[]));
 let draws=0,tris=0;v.scene.getObjectByName('crew').traverse(o=>{if(!o.isMesh)return;draws++;tris+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;
  for(const a of Object.values(o.geometry.attributes))for(const n of a.array)assert.ok(Number.isFinite(n));});
 assert.ok(draws<=24,`${draws} crew draws`);assert.ok(tris<45000,`${tris} crew triangles`);
 const tam=new T.Box3().setFromObject(v.scene.getObjectByName('crew-tam')),pip=new T.Box3().setFromObject(v.scene.getObjectByName('crew-pip'));
 assert.ok(tam.max.y>1.95);assert.ok(pip.max.y<1.3);v.dispose();
});
test('replacement builds first, releases each old ship resource once, and keeps a good ship after a failed factory',async()=>{
 const [T,{createDeckView}]=await modules();let old=ship(T);const v=createDeckView(null,opts(T,{ship:()=>old})),owned=resources(old),counts={g:0,m:0,t:0};
 for(const x of owned.gs)x.addEventListener('dispose',()=>counts.g++);for(const x of owned.ms)x.addEventListener('dispose',()=>counts.m++);for(const x of owned.ts)x.addEventListener('dispose',()=>counts.t++);
 assert.throws(()=>v.setShip(()=>{throw Error('model failed');}));assert.equal(v.scene.getObjectByName('parked-ship').children[0],old);
 v.setShip(()=>ship(T));assert.deepEqual(counts,{g:owned.gs.size,m:owned.ms.size,t:owned.ts.size});assert.equal(v.info().flames,false);
 for(let i=0;i<20;i++)v.setShip(()=>ship(T));assert.equal(v.scene.getObjectByName('parked-ship').children.length,1);v.dispose();assert.deepEqual(counts,{g:owned.gs.size,m:owned.ms.size,t:owned.ts.size});
});
test('dispose releases shared resources exactly once and post-disposal calls are inert',async()=>{
 const [T,{createDeckView}]=await modules(),v=createDeckView(null,opts(T)),owned=resources(v.scene),counts={g:0,m:0,t:0};
 for(const x of owned.gs)x.addEventListener('dispose',()=>counts.g++);for(const x of owned.ms)x.addEventListener('dispose',()=>counts.m++);for(const x of owned.ts)x.addEventListener('dispose',()=>counts.t++);
 v.dispose();v.dispose();v.setShip(()=>{throw Error('must not run');});v.setCarrier({...Carrier.fresh(),rooms:['garden']});assert.deepEqual(v.info().rooms,[]);v.frame({deck:{}},new T.PerspectiveCamera(),null,0);
 assert.deepEqual(counts,{g:owned.gs.size,m:owned.ms.size,t:owned.ts.size});assert.equal(v.scene.children.length,0);assert.equal(v.info().disposed,true);assert.equal(v.info().ship,false);
});
test('missing or malformed layout fails explicitly, and the renderer has no save/network/input work',async()=>{
 const [T,{createDeckView}]=await modules();assert.throws(()=>createDeckView(null),TypeError);
 assert.throws(()=>createDeckView(null,opts(T,{deck:{...deck,DECK:{...deck.DECK,width:NaN}}})),RangeError);
 const source=fs.readFileSync(path.join(root,'static/keys/hangar_bay.js'),'utf8').replace(/\/\/.*$/gm,'');assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|setInterval|addEventListener)\b/);
});

// Claude on #438: the bay is the deck's renderer, so it does what the first one did for the carrier's paint and rooms
// (static/keys/carrier.js), and its labels and walls fit the deck as it is.
test('the carrier: built rooms show their doorways in deck order, its paint lights the guides and the field, and nothing changes the carrier',async()=>{
 const [T,{createDeckView}]=await modules();
 const fresh=createDeckView(null,opts(T));assert.deepEqual(fresh.info().rooms,[]);assert.match(fresh.info().lamp,/^#[0-9a-f]{6}$/);fresh.dispose();
 const made={...Carrier.fresh(),paint:'ember',paints:['starherd','ember'],rooms:['garden','medbay']},before=JSON.stringify(made);
 const v=createDeckView(null,opts(T,{carrier:made}));
 assert.deepEqual(v.info().rooms,['medbay','garden'],'in the order deck.DOORS has them');
 assert.equal(v.info().lamp,'#'+new T.Color(Carrier.scheme(made).lamp).getHexString());assert.equal(JSON.stringify(made),before);
 for(const d of deck.DOORS){const g=v.scene.getObjectByName('door-'+d.id);assert.ok(g,d.id);assert.deepEqual([g.position.x,g.position.z],[d.x,d.z]);assert.equal(g.visible,made.rooms.includes(d.id));}
 // Repainted and built on: the same view follows, and calling it again changes nothing.
 const next={...made,paint:'starherd',rooms:['garden','medbay','workshop']};v.setCarrier(next);v.setCarrier(next);
 assert.deepEqual(v.info().rooms,['medbay','workshop','garden']);assert.equal(v.info().lamp,'#'+new T.Color(Carrier.scheme(next).lamp).getHexString());
 // A broken record reads as the carrier's own tidy one: no rooms that aren't rooms.
 v.setCarrier({rooms:['ballroom',7],paint:'nope'});assert.deepEqual(v.info().rooms,[]);
 v.dispose();
});
test('each station is labelled with its own name, the carrier\'s console too, never another station\'s',async()=>{
 const [T,{createDeckView}]=await modules(),drawn=[];
 // The labels' words, as drawn on their canvases, caught by a stand-in canvas.
 const was=globalThis.document;
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>new Proxy({fillText:t=>drawn.push(t)},{get:(o,k)=>k in o?o[k]:k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{} ,set:()=>true})})};
 try{const v=createDeckView(null,opts(T));v.dispose();}finally{if(was===undefined)delete globalThis.document;else globalThis.document=was;}
 for(const s of deck.STATIONS.filter(s=>s.solid))assert.ok(drawn.includes(s.name.toUpperCase()),s.id+': '+drawn.join(' | '));
 assert.equal(drawn.filter(t=>t==='LOGBOOK').length,1,'one logbook label');
});
test('nothing stands on a side wall within 1.6 m of a room\'s doorway',async()=>{
 const [T,{createDeckView}]=await modules(),v=createDeckView(null,opts(T)),room=v.scene.getObjectByName('carrier-interior');
 const W=deck.DECK.width,clash=[];
 for(const m of room.children){const a=m.geometry.attributes.position;
  for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
   // Up the side walls, from the skirting to the ceiling's shoulder (the full-length skirting and back walls aside, and
   // the wall itself, from its face at W/2 out, which opens at each doorway).
   if(Math.abs(x)<W/2-.4||Math.abs(x)>=W/2-1e-6||y<.8||y>deck.DECK.height-2.2)continue;
   for(const d of deck.DOORS)if(Math.sign(d.x)===Math.sign(x)&&Math.abs(z-d.z)<1.6)clash.push(m.name+' at '+[x,y,z].map(n=>n.toFixed(2)).join(','));}}
 assert.deepEqual(clash.slice(0,5),[]);
 v.dispose();
});
// Wildwake, milestone 3, step 2: a built room is drawn beyond its doorway where deck.ROOMS has it, its opening in the wall
// is open, and its door rolls up as the pilot walks up to it.
test('built rooms are drawn beyond their doorways, their openings open, and each door rolls up as the pilot comes near',async()=>{
 const [T,{createDeckView}]=await modules(),v=createDeckView(null,opts(T,{still:true,carrier:{...Carrier.fresh(),rooms:['workshop']}}));
 for(const m of deck.ROOMS){const g=v.scene.getObjectByName('room-'+m.id);assert.ok(g,m.id);assert.equal(g.visible,m.id==='workshop',m.id);
  if(m.id==='workshop'){const b=new T.Box3().setFromObject(g);assert.ok(b.min.x>=m.inner-.01&&b.max.x<=m.outer+.31,m.id+' across');assert.ok(b.min.z>=m.z0-.31&&b.max.z<=m.z1+.31,m.id+' along');}}
 // The shut openings: drawn where a room isn't built, gone where it is.
 const shuts=v.scene.getObjectByName('shut-doors'),at=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();
 deck.DOORS.forEach((d,i)=>{shuts.getMatrixAt(i,at);at.decompose(p,q,s);assert.equal(s.y,d.id==='workshop'?0:1,d.id);});
 // Far off, the door is shut; at the doorway, open.
 const camera=new T.PerspectiveCamera(),w={...deck.walker()},door=deck.DOORS.find(d=>d.id==='workshop');
 v.frame({deck:w},camera,null,0);assert.deepEqual(v.info().open,[]);
 Object.assign(w,{x:door.x-1.5,z:door.z});v.frame({deck:w},camera,null,.1);assert.deepEqual(v.info().open,['workshop']);
 assert.equal(v.scene.getObjectByName('shutter-workshop').visible,false);
 v.setCarrier({...Carrier.fresh(),rooms:Carrier.ROOMS.map(r=>r.id)});assert.equal(shuts.visible,false,'nothing shut with every room built');
 v.dispose();
});

// The reviewer's finding on #493: with motion on, the door rolls up over time as the pilot comes near, and down again
// as they go, never at once.
test('with motion on, a built room\'s door rolls up over time as the pilot comes near, and down as they go',async()=>{
 const [T,{createDeckView}]=await modules(),v=createDeckView(null,opts(T,{carrier:{...Carrier.fresh(),rooms:['garden']}}));
 const camera=new T.PerspectiveCamera(),door=deck.DOORS.find(d=>d.id==='garden'),shutter=v.scene.getObjectByName('shutter-garden');
 const w={...deck.walker(),x:door.x-1.5,z:door.z};let t=0;
 v.frame({deck:w},camera,null,t);
 for(let i=0;i<3;i++){t+=.05;v.frame({deck:w},camera,null,t);}
 assert.ok(shutter.scale.y<1&&shutter.scale.y>0.2,'part way up: '+shutter.scale.y);assert.deepEqual(v.info().open,[]);
 for(let i=0;i<20;i++){t+=.05;v.frame({deck:w},camera,null,t);}
 assert.deepEqual(v.info().open,['garden']);assert.equal(shutter.visible,false);
 Object.assign(w,{x:0,z:0});t+=.05;v.frame({deck:w},camera,null,t);
 assert.equal(shutter.visible,true);assert.ok(shutter.scale.y<.5,'coming down, not shut at once');assert.deepEqual(v.info().open,[]);
 v.dispose();
});
// The crew aboard (static/keys/crew.js): drawn where they stand, each as the figure passed in (the pilot's, in their own
// colours) or Captain Isa's screen, built again only when who's aboard or where changes, and gone with none.
test('the crew are drawn where crew.js puts them, Isa as a screen, and set again only when they change',async()=>{
 const [T,{createDeckView}]=await modules(),Crew=require('./static/keys/crew.js');let built=0;
 const figure=look=>{built++;const g=new T.Group();g.add(new T.Mesh(new T.BoxGeometry(.4,1.8,.3),new T.MeshStandardMaterial({color:look.suit})));return g;};
 const v=createDeckView(null,opts(T,{figure})),list=Crew.aboard(['cold','ground','parts','beacon'],[]);
 v.setCrew(list);assert.deepEqual(v.info().crew,['isa','tam','pip','marlow','wren']);assert.equal(built,4,'four figures and a screen');
 for(const c of list){const g=v.scene.getObjectByName('crew-'+c.id);assert.deepEqual([g.position.x,g.position.z],[c.x,c.z]);}
 // Pip is drawn smaller: the figure's height, three fifths of it.
 {const h=c=>{const b=new T.Box3().setFromObject(v.scene.getObjectByName('crew-'+c));return b.max.y-b.min.y;};assert.ok(Math.abs(h('pip')/h('tam')-.6/1.05)<.01);}
 v.setCrew(list);assert.equal(built,4,'the same crew: nothing built again');
 v.setCrew(Crew.aboard(['cold']));assert.deepEqual(v.info().crew,['isa','tam']);assert.equal(built,5);
 v.setCrew(null);assert.deepEqual(v.info().crew,[]);
 // Without a figure, a plain stand-in.
 const plain=createDeckView(null,opts(T));plain.setCrew(list);assert.equal(plain.info().crew.length,5);plain.dispose();
 v.dispose();
});

// The reviewer's findings on #497: the crew drawn with the real figure (static/keys/pilot.js) cost a few draws each, and
// letting them go never takes a material the deck still uses.
test('the whole crew drawn as pilot figures stays within the deck\'s draw budget, and setting them again leaves the deck\'s materials alone',async()=>{
 const [T,{createDeckView}]=await modules(),Crew=require('./static/keys/crew.js');
 const {buildPilot}=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(path.join(root,'static/keys/pilot.js'),'utf8').replace('"../vendor/three.module.min.js"',JSON.stringify(url))).toString('base64'));
 for(const rich of [true,false]){
  const v=createDeckView(null,opts(T,{rich,figure:buildPilot}));
  const drawn=()=>{let draws=0;v.scene.traverseVisible(o=>{if(o.isMesh||o.isPoints)draws++;});return draws;};
  const before=drawn();v.setCrew(Crew.aboard(['cold','ground','parts','beacon'],[]));
  assert.ok(drawn()-before<=24,`${drawn()-before} draws for the crew`);
  if(!rich)v.scene.getObjectByName('crew').traverse(o=>{if(o.isMesh)assert.equal(o.castShadow,false);});
  // Set again with fewer: no material the rest of the deck draws with is let go.
  const used=new Set();v.scene.traverse(o=>{if(o.isMesh&&!o.name.startsWith('crew')){let p=o;let crew=false;while(p){if(p.name==='crew')crew=true;p=p.parent;}if(!crew)for(const m of [].concat(o.material))used.add(m);}});
  let gone=0;for(const m of used)m.addEventListener('dispose',()=>gone++);
  v.setCrew(Crew.aboard(['cold'],[]));v.setCrew([]);assert.equal(gone,0,'the deck\'s own materials kept');
  v.dispose();
 }
});

// From the screenshot of the crew test: one of the crew turns to face a pilot who comes near, and back as they go.
test('one of the crew turns to face the pilot who comes near, at once with reduced motion, and back to their work as the pilot goes',async()=>{
 const [T,{createDeckView}]=await modules(),Crew=require('./static/keys/crew.js'),camera=new T.PerspectiveCamera();
 const tam=Crew.aboard(['cold']).find(c=>c.id==='tam');
 for(const still of [true,false]){
  const v=createDeckView(null,opts(T,{still}));v.setCrew(Crew.aboard(['cold']));
  const w={...deck.walker(),x:tam.x,z:tam.z+2.5};let t=0;
  for(let i=0;i<(still?1:40);i++){t+=.05;v.frame({deck:w},camera,null,t);}
  const toward=Math.atan2(w.x-tam.x,-(w.z-tam.z));assert.ok(Math.abs(v.info().facing.tam-toward)<.01,'faces the pilot: '+v.info().facing.tam);
  Object.assign(w,{x:0,z:5});for(let i=0;i<(still?1:40);i++){t+=.05;v.frame({deck:w},camera,null,t);}
  assert.ok(Math.abs(v.info().facing.tam-tam.yaw)<.01,'back to the window');assert.equal(v.info().facing.isa,undefined,'a screen doesn\'t turn');
  v.dispose();
 }
});
