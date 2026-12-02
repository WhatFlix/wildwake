// Starherd's carrier interior (docs/HANGAR_BAY.md), by Codex in #438, wired in by Claude. Visuals only: deck.js still owns
// movement, bounds, stations and boarding, and carrier.js the carrier's paint and rooms. It's the deck's renderer for
// static/keys/scene.js: createDeckView(renderer,{rich,still,ship,carrier}) gives {scene,frame,setShip,setCarrier,info,dispose}.
import * as THREE from "../vendor/three.module.min.js";

const SCALE=2.6,STAND=2.8;
const WHITE="#e5e8df",CYAN="#9ee7e3";
// Map the pilot's interior eye into the actual carrier bay frame. -Z looks out of the starboard bay, not along
// the carrier's nose. Translation as the pilot walks gives real parallax; heading, pitch and projection are preserved.
export function placeBayCamera(out,eye,dock,layout){
 const b=dock?.bay,u=dock?.up;
 if(!b||!u||![b.x,b.y,b.z,b.nx,b.ny,b.nz,u.x,u.y,u.z].every(Number.isFinite))return false;
 const forward=new THREE.Vector3(b.nx,b.ny,b.nz).normalize(),up=new THREE.Vector3(u.x,u.y,u.z).normalize();
 const right=new THREE.Vector3().crossVectors(forward,up).normalize();if(right.lengthSq()<.5)return false;
 up.crossVectors(right,forward).normalize();
 const basis=new THREE.Matrix4().makeBasis(right,up,forward.clone().negate()),q=new THREE.Quaternion().setFromRotationMatrix(basis);
 out.copy(eye,false);out.position.copy(eye.position).sub(new THREE.Vector3(0,layout.bay.height/2,-layout.length/2+layout.bay.field)).applyMatrix4(basis).add(new THREE.Vector3(b.x,b.y,b.z));
 out.quaternion.copy(q).multiply(eye.quaternion);out.updateMatrixWorld(true);return true;
}
// Compose one frame of the world and interior using the existing renderer/composer. Every temporary setting is
// restored, including on a render failure, so leaving the deck cannot corrupt the cockpit or the next flight frame.
export function renderBayLayers({renderer,post,world,camera,eye,deck,hidden=[],dt=0}){
 const visible=hidden.map(v=>v.visible),exposure=renderer.toneMappingExposure,auto=renderer.autoClear;
 const pass=post?.composer.passes[0],over=post?.inside;
 const prior=post?{scene:pass.scene,camera:pass.camera,overScene:over.scene,overCamera:over.camera,enabled:over.enabled,strength:post.bloom.strength,threshold:post.bloom.threshold}:null;
 hidden.forEach(v=>v.visible=false);
 try{
  renderer.toneMappingExposure=.94;renderer.info.reset();
  if(post){pass.scene=world;pass.camera=camera;over.scene=deck;over.camera=eye;over.enabled=true;
   post.bloom.strength=.22;post.bloom.threshold=1.15;post.composer.render(dt);}
  else{renderer.autoClear=true;renderer.render(world,camera);renderer.autoClear=false;renderer.clearDepth();renderer.render(deck,eye);}
 }finally{
  camera.copy(eye,false);camera.updateMatrixWorld(true);renderer.toneMappingExposure=exposure;renderer.autoClear=auto;
  hidden.forEach((v,i)=>v.visible=visible[i]);
  if(post){pass.scene=prior.scene;pass.camera=prior.camera;over.scene=prior.overScene;over.camera=prior.overCamera;over.enabled=prior.enabled;post.bloom.strength=prior.strength;post.bloom.threshold=prior.threshold;}
 }
}
function canvasMap(width,height,paint){
 if(typeof document==="undefined")return null;
 const c=document.createElement("canvas");c.width=width;c.height=height;
 const x=c.getContext("2d");if(!x)return null;paint(x,width,height);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
function deckMap(){return canvasMap(512,512,x=>{
 x.fillStyle="#41474d";x.fillRect(0,0,512,512);
 let seed=21;for(let i=0;i<7000;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const px=seed%512;seed=(Math.imul(seed,1664525)+1013904223)>>>0;x.fillStyle=i%2?"#454b51":"#3e444a";x.fillRect(px,seed%512,1,1);}
 x.strokeStyle="#20252b";x.lineWidth=4;x.strokeRect(2,2,508,508);
 x.strokeStyle="#555c62";x.lineWidth=1;x.strokeRect(5,5,502,502);
 x.strokeStyle="#31373d";x.strokeRect(14,14,484,484);
 for(const a of [24,488])for(const b of [24,488]){x.fillStyle="#292f35";x.beginPath();x.arc(a,b,3,0,7);x.fill();x.fillStyle="#656b70";x.fillRect(a-1,b-1,2,1);}
});}
function labelMap(title,subtitle,width=1024){return canvasMap(width,256,(x,w,h)=>{
 x.fillStyle="#0a1117";x.fillRect(0,0,w,h);
 x.fillStyle="#a5dedb";x.fillRect(28,28,5,h-56);
 x.fillStyle="#edf1ef";x.font="500 56px sans-serif";x.fillText(title,60,110);
 x.fillStyle="#94a6b1";x.font="24px sans-serif";x.fillText(subtitle,63,164);
 x.strokeStyle="#31454e";x.lineWidth=2;x.beginPath();x.moveTo(62,200);x.lineTo(w-32,200);x.stroke();
});}
function wallMap(){return canvasMap(512,512,x=>{
 x.fillStyle='#53616c';x.fillRect(0,0,512,512);
 x.strokeStyle='#303e48';x.lineWidth=3;x.strokeRect(9,9,494,494);x.strokeRect(25,28,462,360);
 x.strokeStyle='#67747d';x.lineWidth=1;x.strokeRect(14,14,484,484);
 for(let y=410;y<474;y+=12){x.fillStyle='#26343e';x.fillRect(45,y,245,4);}
 x.fillStyle='#b2aea0';x.font='18px monospace';x.fillText('STARHERD  /  SERVICE',46,72);
 x.font='12px monospace';x.fillText('ACCESS • KEEP CLEAR',46,374);
 for(const a of [32,480])for(const b of [32,480]){x.fillStyle='#17212a';x.beginPath();x.arc(a,b,3,0,7);x.fill();}
});}
function glowMap(){return canvasMap(128,128,(x,w,h)=>{const g=x.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);g.addColorStop(0,"rgba(0,0,0,.65)");g.addColorStop(.45,"rgba(0,0,0,.42)");g.addColorStop(1,"rgba(0,0,0,0)");x.fillStyle=g;x.fillRect(0,0,w,h);});}
function doorMap(id,colour){return canvasMap(512,640,(x,w,h)=>{
 x.fillStyle='#53616a';x.fillRect(0,0,w,h);x.fillStyle='#313e48';x.fillRect(22,20,w-44,h-40);
 x.strokeStyle='#77848a';x.lineWidth=3;x.strokeRect(32,30,w-64,h-60);
 for(const s of [-1,1]){x.fillStyle='#485760';x.fillRect(w/2+s*110-90,50,180,440);x.strokeStyle='#26343c';x.strokeRect(w/2+s*110-90,50,180,440);}
 x.fillStyle='#1a272e';x.fillRect(w/2-4,30,8,h-60);x.fillRect(60,238,w-120,120);
 x.fillStyle=colour;x.fillRect(60,238,w-120,4);x.font='500 29px sans-serif';x.textAlign='center';x.fillText(id.toUpperCase(),w/2,292);
 x.fillStyle='#b9c6c9';x.font='16px monospace';x.fillText('APPROACH TO OPEN',w/2,328);
 x.fillStyle='#8b8166';for(let a=28;a<w-28;a+=36){x.beginPath();x.moveTo(a,h-62);x.lineTo(a+17,h-62);x.lineTo(a+37,h-32);x.lineTo(a+20,h-32);x.fill();}
});}
function release(root,{keepTexture=null}={}){
 const gs=new Set(),ms=new Set(),ts=new Set();root.traverse(o=>{if(o.geometry)gs.add(o.geometry);for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){ms.add(m);for(const v of Object.values(m))if(v?.isTexture&&v!==keepTexture)ts.add(v);}});
 for(const t of ts)t.dispose();for(const m of ms)m.dispose();for(const g of gs)g.dispose();
}
// Merge static decoration by material: a wall full of fasteners still costs one draw.
function factory(root){
 const bins=new Map(),transform=new THREE.Object3D(),occluders=[];
 function put(geo,mat,p=[0,0,0],r=[0,0,0],s=[1,1,1]){
  transform.position.set(...p);transform.rotation.set(...r);transform.scale.set(...s);transform.updateMatrix();
  let g=geo;g.applyMatrix4(transform.matrix);if(g.index){g=geo.toNonIndexed();geo.dispose();}
  g.computeBoundingBox();g.userData.aoBox=occluders.length;occluders.push(g.boundingBox.clone());
  if(!bins.has(mat))bins.set(mat,[]);bins.get(mat).push(g);
 }
 const box=(size,mat,p,r)=>put(new THREE.BoxGeometry(...size),mat,p,r);
 const beam=(a,b,width,depth,mat)=>{
  const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),bv.clone().sub(av).normalize());
  const e=new THREE.Euler().setFromQuaternion(q);box([width,av.distanceTo(bv),depth],mat,av.add(bv).multiplyScalar(.5).toArray(),[e.x,e.y,e.z]);
 };
 // A short-range hemisphere bake over the static solids, once during construction. It only attenuates indirect
 // light in the material, so an illuminated edge still catches its key light. No frame-time ray tracing or pass.
 function bake(g){
  const p=g.attributes.position,n=g.attributes.normal,ao=new Float32Array(p.count),v=new THREE.Vector3(),normal=new THREE.Vector3(),tangent=new THREE.Vector3(),bitangent=new THREE.Vector3(),ray=new THREE.Ray(),hit=new THREE.Vector3();
  const dirs=[[0,0,1],[.78,0,.63],[-.78,0,.63],[0,.78,.63],[0,-.78,.63]],cache=new Map();
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i);normal.fromBufferAttribute(n,i).normalize();
   const key=[v.x,v.y,v.z,normal.x,normal.y,normal.z].map(x=>Math.round(x*500)).join(',');if(cache.has(key)){ao[i]=cache.get(key);continue;}
   tangent.set(Math.abs(normal.y)<.9?0:1,Math.abs(normal.y)<.9?1:0,0).cross(normal).normalize();bitangent.crossVectors(normal,tangent);
   ray.origin.copy(v).addScaledVector(normal,.025);let shade=0;
   const nearby=occluders.filter((b,j)=>j!==g.userData.aoBox&&b.distanceToPoint(v)<.85);
   for(const d of dirs){ray.direction.copy(tangent).multiplyScalar(d[0]).addScaledVector(bitangent,d[1]).addScaledVector(normal,d[2]).normalize();let nearest=.85;
    for(const b of nearby)if(ray.intersectBox(b,hit)){const dist=hit.distanceTo(ray.origin);if(dist>.018)nearest=Math.min(nearest,dist);}
    shade+=1-nearest/.85;}
   ao[i]=1-.7*shade/dirs.length;cache.set(key,ao[i]);
  }return ao;
 }
 function finish(){for(const [mat,list] of bins){
  const g=new THREE.BufferGeometry();for(const [name,size] of [["position",3],["normal",3],["uv",2]]){const count=list.reduce((n,v)=>n+v.attributes.position.count,0),data=new Float32Array(count*size);let at=0;for(const v of list){if(v.attributes[name])data.set(v.attributes[name].array,at);at+=v.attributes.position.count*size;}g.setAttribute(name,new THREE.BufferAttribute(data,size));}
  if(mat.isMeshStandardMaterial&&!mat.vertexColors){
   const values=new Float32Array(g.attributes.position.count);let at=0;for(const v of list){const a=bake(v);values.set(a,at);at+=a.length;}g.setAttribute('bayAO',new THREE.BufferAttribute(values,1));
   mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float bayAO; varying float vBayAO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBayAO=bayAO;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vBayAO;').replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vBayAO; reflectedLight.indirectSpecular *= mix(1.0,vBayAO,0.5);');
   };mat.customProgramCacheKey=()=> 'bay-indirect-ao-v1';
  }
  // Preserve a model's per-vertex finish when the crew is merged.
  if(mat.vertexColors){const c=new Float32Array(g.attributes.position.count*3);c.fill(1);let at=0;for(const v of list){if(v.attributes.color)c.set(v.attributes.color.array,at);at+=v.attributes.position.count*3;}g.setAttribute('color',new THREE.BufferAttribute(c,3));}
  for(const v of list)v.dispose();g.computeBoundingBox();g.computeBoundingSphere();const m=new THREE.Mesh(g,mat);m.name="bay-"+mat.name;m.receiveShadow=true;root.add(m);
 }bins.clear();}
 return {put,box,beam,finish};
}
function environment(renderer,W,H,L,B){
 if(!renderer)return null;
 const room=new THREE.Scene();room.background=new THREE.Color("#151e27");
 const unit=new THREE.BoxGeometry(1,1,1),shellMat=new THREE.MeshBasicMaterial({color:"#45505a",side:THREE.BackSide}),lampMat=new THREE.MeshBasicMaterial({color:new THREE.Color(WHITE).multiplyScalar(4)}),portalMat=new THREE.MeshBasicMaterial({color:"#789eb6"});
 const shell=new THREE.Mesh(unit,shellMat);shell.scale.set(W,H,L);shell.position.y=H/2;room.add(shell);
 for(const x of [-6,6]){const m=new THREE.Mesh(unit,lampMat);m.scale.set(1.5,.08,L*.8);m.position.set(x,H-.6,0);room.add(m);}
 const portal=new THREE.Mesh(unit,portalMat);portal.scale.set(B.width,B.height,.1);portal.position.set(0,B.height/2,-L/2);room.add(portal);
 let pmrem;const target=renderer.getRenderTarget?.()||null;
 try{pmrem=new THREE.PMREMGenerator(renderer);return pmrem.fromScene(room,.06,.1,100);}
 finally{renderer.setRenderTarget?.(target);pmrem?.dispose();unit.dispose();shellMat.dispose();lampMat.dispose();portalMat.dispose();}
}

// Explicit dependencies make the visual contract testable without a browser or saves.
export function createDeckView(renderer,{rich=true,shadow:shadowSize=1024,still=false,ship:makeShip,carrier:made=null,figure=null,deck=globalThis.SebKeysDeck,ground=globalThis.SebKeysGround,carriers=globalThis.SebKeysCarrier}={}){
 if(!deck?.DECK||!ground?.WALK||typeof makeShip!=="function")throw new TypeError("The hangar needs the deck layout, walking rules and a ship factory.");
 const D=deck.DECK,{width:W,length:L,height:H,bay:B}=D,pad=deck.pad(),WALK=ground.WALK;
 if(![W,L,H,B?.width,B?.height,B?.field,pad.x,pad.z].every(Number.isFinite)||W<=0||L<=0||H<=0||B.width<=0||B.width>W||B.height<=0||B.height>=H)throw new RangeError("Invalid hangar dimensions.");
 const scene=new THREE.Scene();scene.background=null;
 const room=new THREE.Group();room.name="carrier-interior";scene.add(room);
 const material=(name,color,metalness=.45,roughness=.5)=>{const m=new THREE.MeshStandardMaterial({name,color,metalness,roughness});return m;};
 const hull=material("graphite", "#343d46",.45,.53),recess=material("recess", "#0b121b",.2,.68),titanium=material("titanium", "#78848b",.72,.35),ceramic=material("ceramic", "#aeb4b1",.28,.46),rubber=material("rubber", "#080d13",.05,.8);
 const white=new THREE.MeshBasicMaterial({name:"warm-light",color:new THREE.Color(WHITE).multiplyScalar(.85)}),cyan=new THREE.MeshBasicMaterial({name:"guide-light",color:CYAN}),brass=material("champagne", "#9d8862",.65,.4);
 const f=factory(room),{box,put,beam}=f;
 const panelHull=material('service-panels','#87939b',.35,.64);panelHull.map=wallMap();
 // The rooms' doorways stand in the side walls (deck.DOORS): nothing on the wall within this far of one, so none is covered.
 const DOORS=Array.isArray(deck.DOORS)?deck.DOORS:[],CLEAR=1.6;
 const byDoor=(side,z,half=0)=>DOORS.some(d=>Math.sign(d.x)===side&&Math.abs(d.z-z)<half+CLEAR);
 // Each doorway's opening in the wall: this far either side of its middle (deck.ROOM.door, inside its frame), and this high.
 const GAP=Number.isFinite(deck.ROOM?.door)?deck.ROOM.door:1.275,OPEN_H=3.3;
 const between=(from,to,gaps)=>{const out=[];let at=from;for(const [a,b] of gaps){if(a>at)out.push([at,a]);at=Math.max(at,b);}if(to>at)out.push([at,to]);return out;};
 const panelMap=deckMap();if(panelMap){panelMap.wrapS=panelMap.wrapT=THREE.RepeatWrapping;panelMap.repeat.set(W/3.5,L/5);}
 const floorMat=material("floor", "#a2adb4",.48,.45);floorMat.map=panelMap;floorMat.bumpMap=panelMap;floorMat.bumpScale=.025;
 put(new THREE.PlaneGeometry(W,L,rich?56:28,rich?80:40),floorMat,[0,0,0],[-Math.PI/2,0,0]);
 // A level deck throughout. The cradle and paths are inlaid, not steps or invisible obstacles.
 const rimPoints=[[-4.2,-9.5],[4.2,-9.5],[5.5,-8.2],[5.5,8.2],[4.2,9.5],[-4.2,9.5],[-5.5,8.2],[-5.5,-8.2]];
 const landingShape=new THREE.Shape();rimPoints.forEach(([x,z],i)=>i?landingShape.lineTo(x,-z):landingShape.moveTo(x,-z));landingShape.closePath();
 put(new THREE.ShapeGeometry(landingShape),recess,[pad.x,.012,pad.z],[-Math.PI/2,0,0]);
 rimPoints.forEach((p,i)=>{const next=rimPoints[(i+1)%rimPoints.length];beam([p[0]+pad.x,.022,p[1]+pad.z],[next[0]+pad.x,.022,next[1]+pad.z],.045,.025,titanium);});
 for(const side of [-1,1]){
  box([.04,.018,18.6],titanium,[pad.x+side*5.45,.016,pad.z]);
  for(const z of [pad.z-8.8,pad.z+8.8]){box([1.5,.024,.06],white,[pad.x+side*4.7,.022,z]);box([.06,.024,1.5],white,[pad.x+side*5.42,.022,z-side*.3]);}
  // The walking routes sit outside the parked ship; guide marks stay flush to the floor.
  box([.035,.016,L-2],brass,[side*9,.012,0]);
  for(let z=-L/2+2;z<L/2-1;z+=2)box([.1,.018,.46],cyan,[side*9.4,.018,z]);
  // The side wall, with an opening where each doorway stands: the wall, its dado and its guide light run between them,
  // and over each opening the wall goes on above its frame. A room not built has its opening shut (below).
  const gaps=DOORS.filter(d=>Math.sign(d.x)===side).map(d=>[d.z-GAP,d.z+GAP]).sort((a,b)=>a[0]-b[0]);
  for(const [a,b] of between(-L/2,L/2,gaps)){const n=b-a,m=(a+b)/2;
   box([.4,H,n],recess,[side*(W/2+.2),H/2,m]);box([.12,.65,n],hull,[side*(W/2-.04),.325,m]);
   if(n>1.2)box([.035,.05,n-(a===-L/2||b===L/2?.5:.2)],cyan,[side*(W/2-.12),.73,m]);}
  for(const [a,b] of gaps)box([.4,H-OPEN_H,b-a],recess,[side*(W/2+.2),OPEN_H+(H-OPEN_H)/2,(a+b)/2]);
 }
 box([W+.8,.4,L],recess,[0,H+.2,0]);box([W+.8,H,.4],hull,[0,H/2,L/2+.2]);
 const wing=(W-B.width)/2,front=-L/2-.2;
 for(const s of [-1,1])box([wing,H,.4],hull,[s*(B.width+wing)/2,H/2,front]);
 box([B.width,H-B.height,.4],hull,[0,B.height+(H-B.height)/2,front]);
 // Architectural ribs: upright below head height, angled only in the overhead volume.
 const inset=2.3,shoulder=H-2.05,ribs=rich?7:6;
 for(let i=0;i<ribs;i++){
  const z=-L/2+1.9+i*(L-3.8)/(ribs-1);
  for(const s of [-1,1]){
   if(byDoor(s,z,.3))continue;
   box([.28,shoulder,.55],titanium,[s*(W/2-.12),shoulder/2,z]);
   beam([s*(W/2-.12),shoulder,z],[s*(W/2-inset),H-.45,z],.28,.55,titanium);
   beam([s*(W/2-.3),shoulder+.05,z+.3],[s*(W/2-inset),H-.6,z+.3],.045,.06,white);
   box([.08,3.8,.55],ceramic,[s*(W/2-.28),3.1,z]);
  }
  box([W-inset*2,.28,.55],titanium,[0,H-.45,z]);
  // Box-section braces, with deep flanges rather than a single thin rectangle across the ceiling.
  box([W-inset*2,.1,.85],hull,[0,H-.28,z]);box([W-inset*2,.09,.78],hull,[0,H-.62,z]);
  // Ceiling cassettes and their shadow gaps give the lights a housing.
  for(const x of [-5.6,5.6]){box([1.15,.13,3.5],hull,[x,H-.59,z]);box([.5,.045,2.9],white,[x,H-.68,z]);}
 }
 // Service conduits sit overhead and drainage grilles are inlaid in the floor, clear of every walking collider.
 for(const s of [-1,1]){
  for(const y of [H-.95,H-1.2])put(new THREE.CylinderGeometry(.065,.065,L-2,8).rotateX(Math.PI/2),brass,[s*(W/2-.5),y,0]);
  box([.65,.009,L-2],recess,[s*10.7,.008,0]);
  for(let z=-L/2+1;z<L/2-1;z+=.38)box([.6,.015,.045],titanium,[s*10.7,.012,z]);
 }
 for(let z=-L/2+4;z<L/2-2;z+=5.2){
  box([5.5,.1,3.6],hull,[0,H-.11,z]);box([4.8,.06,2.8],rubber,[0,H-.19,z]);
  for(const x of [-2.5,2.5])box([.04,.03,3],brass,[x,H-.23,z]);
 }
 for(const s of [-1,1])for(let z=-L/2+3;z<L/2-1;z+=4.8){
  if(byDoor(s,z,1.9))continue;
  box([.06,3.6,3.8],panelHull,[s*(W/2-.04),3.1,z]);
  box([.08,2.2,.12],brass,[s*(W/2-.09),3,z-1.6]);
  box([.08,1.2,.035],white,[s*(W/2-.1),2.7,z-1.7]);
  box([.06,.1,2.9],titanium,[s*(W/2-.08),1.5,z]);
  if(rich)for(let k=0;k<4;k++)box([.07,.035,1.1],recess,[s*(W/2-.12),4.4+k*.13,z]);
 }
 // Bay frame: a restrained light seal; the amber threshold remains an unambiguous boundary.
 for(const s of [-1,1]){box([.3,B.height,.3],ceramic,[s*(B.width/2+.16),B.height/2,-L/2+.08]);box([.06,B.height,.08],white,[s*(B.width/2-.04),B.height/2,-L/2+.27]);}
 box([B.width+.6,.3,.3],ceramic,[0,B.height+.16,-L/2+.08]);box([B.width,.06,.08],white,[0,B.height-.04,-L/2+.27]);
 box([B.width,.02,.18],brass,[0,.018,-L/2+B.field]);
 for(let x=-B.width/2+.3;x<B.width/2;x+=.65)box([.25,.024,.18],white,[x,.025,-L/2+B.field]);
 // Service hardware outside the pedestrian route, built into the rear bulkhead.
 for(const s of [-1,1]){box([4.8,3.1,.16],recess,[s*8,2.8,L/2-.06]);box([4.3,.08,.12],white,[s*8,4.45,L/2-.17]);for(let j=0;j<5;j++){box([.52,2.1,.18],hull,[s*8-1.6+j*.8,2.7,L/2-.18]);box([.05,.36,.06],titanium,[s*8-1.48+j*.8,2.8,L/2-.31]);}}
 // Three sprung landing supports, planted on the floor at the established ship anchors.
 for(const [dx,dz] of [[0,-3.6],[-2,2.6],[2,2.6]]){
  const x=pad.x+dx,z=pad.z+dz;
  put(new THREE.CylinderGeometry(.23,.28,.18,12),rubber,[x,.09,z]);
  put(new THREE.CylinderGeometry(.11,.14,1.85,10),titanium,[x,1.08,z]);
  put(new THREE.CylinderGeometry(.19,.19,.65,10),hull,[x,.7,z]);
  beam([x-.3,.2,z],[x,1.35,z],.1,.13,titanium);
 }
 f.finish();
 const stationModels=[],SUBTITLE={workbench:"Ship design / Fittings",logbook:"Your journey",console:"Name / Paint / Rooms"};
 function panel(parent,texture,width,height,p,rotation=0){
  const mat=new THREE.MeshBasicMaterial({map:texture,color:texture?"#ffffff":CYAN,side:THREE.DoubleSide});
  const m=new THREE.Mesh(new THREE.PlaneGeometry(width,height),mat);m.position.set(...p);m.rotation.y=rotation;parent.add(m);return m;
 }
 panel(room,labelMap("STARHERD / 01","TAURUS BERTH · FLIGHT DECK"),7,1.75,[0,7.62,-L/2+.04]);
 panel(room,labelMap("TAURUS","INDEPENDENT FLIGHT / STARHERD"),7.4,1.85,[0,6.1,L/2-.04],Math.PI);
 for(const s of deck.STATIONS){if(!s.solid)continue;
  const g=new THREE.Group();g.name="station-"+s.id;g.position.set(s.x,0,s.z);g.rotation.y=-s.yaw;scene.add(g);stationModels.push(g);
  const sf=factory(g),work=s.id==="workbench",width=work?2.2:1.2,depth=work?1.2:.8;
  sf.box([width,.1,depth],titanium,[0,1.06,0]);sf.box([width-.2,.9,depth-.12],hull,[0,.5,0]);
  sf.box([width-.35,.06,.05],cyan,[0,.92,-depth/2-.02]);
  sf.box([width,.95,.12],recess,[0,1.65,depth/2-.12]);
  sf.box([.05,.95,.14],ceramic,[-width/2,1.65,depth/2-.12]);sf.box([.05,.95,.14],ceramic,[width/2,1.65,depth/2-.12]);
  if(work)for(let i=0;i<4;i++){sf.box([.2,.08,.36],titanium,[-.7+i*.45,1.16,-.2]);sf.box([.06,.05,.1],brass,[-.7+i*.45,1.22,-.2]);}
  sf.finish();
  // Each station's own name over it (deck.js), with a line on what it's for.
  panel(g,labelMap(String(s.name||s.id).toUpperCase(),SUBTITLE[s.id]||"Starherd station",768),width-.16,.72,[0,1.65,depth/2-.19],Math.PI);
 }
 // A soft, baked contact patch also works on the low tier without shadow maps.
 const shadow=glowMap();if(shadow){const m=new THREE.Mesh(new THREE.PlaneGeometry(12,18),new THREE.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));m.name="ship-contact";m.rotation.x=-Math.PI/2;m.position.set(pad.x,.03,pad.z);scene.add(m);}
 const fieldMaterial=new THREE.MeshBasicMaterial({color:CYAN,transparent:true,opacity:.035,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
 const field=new THREE.Mesh(new THREE.PlaneGeometry(B.width,B.height),fieldMaterial);field.position.set(0,B.height/2,-L/2+B.field);scene.add(field);
 // The opening is transparent to scene.js's live flight scene. No second planet, sky clock or decorative orbit.
 // Broad bounced illumination from the ceiling, warm deck and cool bay is integrated into an irradiance probe.
 const sh=new THREE.SphericalHarmonics3(),basis=Array(9).fill(0);
 for(const [dir,colour,power] of [[[0,1,0],"#dbe4ed",1.35],[[0,-1,0],"#86745e",.32],[[0,.25,-1],"#8caec8",.62],[[1,.2,0],"#b2b9ba",.25],[[-1,.2,0],"#b2b9ba",.25]]){
  THREE.SphericalHarmonics3.getBasisAt(new THREE.Vector3(...dir).normalize(),basis);const c=new THREE.Color(colour);
  sh.coefficients.forEach((v,i)=>v.addScaledVector(new THREE.Vector3(c.r,c.g,c.b),basis[i]*power));
 }
 const bounce=new THREE.LightProbe(sh,1.7);bounce.name="baked-bounce-probe";scene.add(bounce);
 scene.add(new THREE.HemisphereLight("#c6d3de","#69604e",.65));
 const key=new THREE.DirectionalLight(WHITE,1.6);key.position.set(-5,H-1,7);key.target.position.set(pad.x,1.6,pad.z);scene.add(key,key.target);
 // One bounded shadow map: caller's desktop/phone size, disabled on low. No shadowed point-light cubemaps.
 key.castShadow=!!(rich&&shadowSize>0&&renderer?.shadowMap?.enabled);const pixels=shadowSize>=1024?1024:512;key.shadow.mapSize.set(pixels,pixels);Object.assign(key.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.1,far:40});key.shadow.bias=-.0004;key.shadow.normalBias=.025;
 const fill=new THREE.DirectionalLight("#b5d0df",1.8);fill.position.set(7,6,-17);scene.add(fill);
 if(rich){const p=new THREE.PointLight(WHITE,32,24,2);p.position.set(0,H-1,4);scene.add(p);}
 let env=null;try{env=environment(renderer,W,H,L,B);scene.environment=env?.texture||null;}catch(_){scene.environment=null;}
 // The rooms built on the carrier (static/keys/carrier.js): each a doorway in the side wall where deck.DOORS puts it, a
 // titanium frame round a glow in its room's colour, with a strip over it in the carrier's lamps. Hidden till built.
 const ROOM_GLOW={medbay:"#e8f4ff",workshop:"#ffcf8a",quarters:"#c8b8ff",garden:"#9cf2a8"},doors=new Map();
 const sign=new THREE.MeshBasicMaterial({name:"lamp-sign",color:CYAN});
 for(const d of DOORS){
  const g=new THREE.Group();g.name="door-"+d.id;g.position.set(d.x,0,d.z);g.rotation.y=-d.yaw;g.visible=false;scene.add(g);
  const df=factory(g),glow=new THREE.MeshStandardMaterial({name:"room-"+d.id,map:doorMap(d.id,ROOM_GLOW[d.id]||WHITE),color:'#d6dedc',metalness:.3,roughness:.65,side:THREE.DoubleSide});
  df.box([.25,3.4,.5],titanium,[-1.4,1.7,0]);df.box([.25,3.4,.5],titanium,[1.4,1.7,0]);df.box([3.05,.25,.5],titanium,[0,3.4,0]);
  df.box([2.2,.12,.08],sign,[0,3.75,-.22]);df.finish();
  // A manufactured shutter rolls up as before; the room's colour is confined to its nameplate.
  const shutter=new THREE.Mesh(new THREE.PlaneGeometry(2.55,OPEN_H),glow);shutter.name="shutter-"+d.id;shutter.position.set(0,OPEN_H/2,-.15);g.add(shutter);
  doors.set(d.id,{group:g,shutter,open:0});
 }
 // While a room isn't built, its opening is shut with the wall: one draw for all of them, each shown or not.
 const shutGeometry=new THREE.BoxGeometry(.4,OPEN_H,GAP*2);
 // This shared material also shades merged geometry with bayAO. Unbuilt doorway covers need explicit neutral AO.
 shutGeometry.setAttribute('bayAO',new THREE.BufferAttribute(new Float32Array(shutGeometry.attributes.position.count).fill(1),1));
 const shuts=new THREE.InstancedMesh(shutGeometry,recess,Math.max(1,DOORS.length));shuts.name="shut-doors";scene.add(shuts);
 const shutAt=new THREE.Matrix4(),shown=new THREE.Vector3(1,1,1),gone=new THREE.Vector3(0,0,0),still4=new THREE.Quaternion();
 function shut(rooms){DOORS.forEach((d,i)=>{shutAt.compose(new THREE.Vector3(Math.sign(d.x)*(W/2+.2),OPEN_H/2,d.z),still4,rooms.includes(d.id)?gone:shown);shuts.setMatrixAt(i,shutAt);});
  shuts.count=DOORS.length;shuts.visible=DOORS.some(d=>!rooms.includes(d.id));shuts.instanceMatrix.needsUpdate=true;shuts.computeBoundingSphere?.();}
 shut([]);
 // Rooms beyond the doorways (deck.ROOMS), furnished inside their existing solid footprints and hidden until built.
 // Detail is merged by material; the geometry/draw budget is checked with every room built.
 const roomViews=new Map(),ROOM_NAME=new Map((carriers?.ROOMS||[]).map(r=>[r.id,r.name]));
 const RH=Number.isFinite(deck.ROOM?.height)?deck.ROOM.height:4;
 for(const m of Array.isArray(deck.ROOMS)?deck.ROOMS:[]){
  const g=new THREE.Group();g.name="room-"+m.id;g.visible=false;scene.add(g);
  const rf=factory(g),s=m.side,depth=m.outer-m.inner,span=m.z1-m.z0,cx=s*(m.inner+depth/2),cz=(m.z0+m.z1)/2;
  const tone=new THREE.Color(ROOM_GLOW[m.id]||WHITE),lit=new THREE.MeshBasicMaterial({name:"room-lamp-"+m.id,color:tone.clone().multiplyScalar(.9)});
  // Its walls and furniture in the deck's graphite, warmed by its own lamps (lit from within, so it reads on every tier).
  const shell=material("room-"+m.id,"#58616a",.25,.65);shell.emissive=tone.clone().multiplyScalar(.018);
  rf.put(new THREE.PlaneGeometry(depth,span,16,16),floorMat,[cx,0,cz],[-Math.PI/2,0,0]);rf.box([depth,.1,span],shell,[cx,RH+.05,cz]);
  rf.box([.3,RH,span],shell,[s*(m.outer+.15),RH/2,cz]);
  for(const e of [-1,1])rf.box([depth,RH,.3],shell,[cx,RH/2,cz+e*(span/2+.15)]);
  rf.box([depth-1,.05,.35],lit,[cx,RH-.03,cz]);
  for(const e of [-1,1])rf.box([depth-.4,.04,.04],lit,[cx,.04,cz+e*(span/2-.05)]);
  // Recessed service panels, ceiling coffers and small warm work lights. All kept against existing solid walls.
  for(const e of [-1,1]){rf.box([depth-.35,.07,.2],recess,[cx,RH-.15,cz+e*(span/2-.18)]);
   for(let a=1;a<depth-.5;a+=1.5){rf.box([1.3,2.65,.07],hull,[s*(m.inner+a),1.8,cz+e*(span/2-.025)]);rf.box([1.1,.025,.035],brass,[s*(m.inner+a),.52,cz+e*(span/2-.07)]);}}
  rf.box([.08,.22,span-.5],recess,[s*(m.outer-.05),.18,cz]);
  // Its station, facing back to the doorway.
  const st=m.station,sx=st.x,sz=st.z,id=st.id;
  if(id==="fabricator"){rf.box([1.1,2.3,1.6],shell,[sx,1.15,sz]);rf.box([.06,.5,1.1],lit,[sx-s*.56,1.2,sz]);rf.box([.5,.08,1.3],ceramic,[sx-s*.4,.92,sz]);}
  else if(id==="galley"){rf.box([1,1,2.4],shell,[sx,.5,sz]);rf.box([1.1,.06,2.5],ceramic,[sx,1.03,sz]);rf.box([.3,.6,.4],ceramic,[sx+s*.2,1.36,sz-.7]);}
  else if(id==="bunk"){rf.box([1.6,.5,2.4],shell,[sx,.25,sz]);rf.box([1.5,.16,2.3],ceramic,[sx,.58,sz]);rf.box([.5,.12,.9],ceramic,[sx+s*.45,.72,sz]);}
  else{for(const e of [-1,1]){rf.box([.18,2.4,.18],ceramic,[sx,1.2,sz+e*.85]);rf.box([.03,1.7,.055],lit,[sx-s*.12,1.3,sz+e*.85]);}
   rf.box([.2,.18,1.9],ceramic,[sx,2.45,sz]);rf.box([.9,.06,1.6],recess,[sx-s*.2,.04,sz]);
   rf.box([.06,.4,.35],recess,[sx-s*.13,1.15,sz-.85]);rf.box([.02,.24,.27],lit,[sx-s*.17,1.18,sz-.85]);}
  // Its furniture, along the side wall.
  const t=m.thing,top=t.kind==="rack"?2.2:t.kind==="bunks"?2:.7;
  if(t.kind==='bunks'||t.kind==='rack')for(const a of [-1,1])for(const b of [-1,1])rf.box([.08,top,.08],titanium,[t.x+a*(t.w/2-.06),top/2,t.z+b*(t.d/2-.06)]);
  else rf.box([t.w,top,t.d],shell,[t.x,top/2,t.z]);
  if(t.kind==="beds"){
   rf.box([t.w-.2,.12,t.d-.2],recess,[t.x,top+.06,t.z]);
   const leaves=material('hydroponic-leaves','#567761',.02,.95);
   for(let a=-1.5;a<=1.5;a+=.5){rf.put(new THREE.CylinderGeometry(.16,.12,.15,8),ceramic,[t.x+a,top+.2,t.z]);
    for(let k=0;k<4;k++)rf.put(new THREE.SphereGeometry(1,7,5),leaves,[t.x+a+Math.sin(k*1.57)*.1,top+.38,t.z+Math.cos(k*1.57)*.13],[0,k*1.57,.35],[.08,.23,.035]);}
   rf.box([t.w-.15,.06,.08],lit,[t.x,1.7,t.z]);
  }else if(t.kind==="bunks")for(const y of [.55,1.45]){
   rf.box([t.w-.1,.1,t.d-.1],hull,[t.x,y,t.z]);rf.box([t.w-.25,.12,t.d-.15],ceramic,[t.x,y+.1,t.z]);
   rf.box([t.w*.6,.06,t.d-.14],shell,[t.x+.5,y+.19,t.z]);rf.put(new THREE.CapsuleGeometry(.14,.45,3,10),ceramic,[t.x-t.w/2+.5,y+.22,t.z],[0,0,Math.PI/2]);
  }else if(t.kind==="rack")for(const y of [.6,1.2,1.8]){
   rf.box([t.w-.1,.05,t.d],ceramic,[t.x,y,t.z]);
   for(let a=-1.4;a<=1.4;a+=.7){rf.box([.52,.38,.65],hull,[t.x+a,y+.22,t.z]);rf.box([.26,.08,.025],brass,[t.x+a,y+.25,t.z-t.d/2+.2]);}
  }else{
   rf.box([t.w-.2,.16,t.d-.1],ceramic,[t.x,top+.08,t.z]);
   rf.put(new THREE.CapsuleGeometry(.17,.45,3,10),ceramic,[t.x-t.w/2+.5,top+.22,t.z],[0,0,Math.PI/2]);
   for(const a of [-1,1])rf.box([t.w-.4,.05,.04],titanium,[t.x,top+.32,t.z+a*(t.d/2-.04)]);
  }
  if(id==='fabricator'){
   rf.box([.06,.55,1.12],recess,[sx-s*.6,1.35,sz]);
   for(const e of [-1,1])rf.put(new THREE.CylinderGeometry(.035,.035,.8,8),titanium,[sx-s*.55,1.4,sz+e*.42]);
   rf.box([.06,.05,.8],brass,[sx-s*.66,1.6,sz]);rf.put(new THREE.ConeGeometry(.06,.16,8),titanium,[sx-s*.64,1.49,sz]);
   for(let j=0;j<3;j++)rf.box([.03,.06,.09],lit,[sx-s*.61,.6,sz-.28+j*.28]);
  }
  if(id==='galley'){rf.box([.035,.18,.25],recess,[sx-s*.52,.85,sz-.65]);rf.put(new THREE.CylinderGeometry(.08,.07,.16,12),ceramic,[sx-s*.27,1.14,sz+.5]);}
  rf.finish();
  if(rich){const lamp=new THREE.PointLight('#eee4d0',7,8,2);lamp.position.set(cx,RH-.45,cz);g.add(lamp);}
  panel(g,labelMap(String(st.name||id).toUpperCase(),ROOM_NAME.get(m.id)||m.id,768),2,.5,[s*(m.outer-.02),3,cz],-s*Math.PI/2);
  roomViews.set(m.id,g);
 }
 // The carrier's paint: its lamps light the walking guides, the bay's field and the doorways' strips; the warm-white
 // architecture stays as it is. A built room's doorway shows.
 let painted=null;
 function setCarrier(c){
  if(disposed||!carriers?.tidy||!carriers?.scheme)return;
  const tidy=carriers.tidy(c),lamp=new THREE.Color(carriers.scheme(tidy).lamp),key=tidy.paint+":"+tidy.rooms.join(",");if(key===painted)return;painted=key;
  cyan.color.copy(lamp);sign.color.copy(lamp);fieldMaterial.color.copy(lamp);
  shut(tidy.rooms);
  for(const [id,d] of doors){const on=tidy.rooms.includes(id);d.group.visible=on;const v=roomViews.get(id);if(v)v.visible=on;}
 }
 const craft=new THREE.Group();craft.name="parked-ship";craft.position.set(pad.x,STAND,pad.z);scene.add(craft);
 const park=b=>{if(!b?.isObject3D)throw new TypeError("The ship factory must return a model.");b.scale.setScalar(SCALE);if(b.userData.flames)b.userData.flames.visible=false;b.traverse(o=>{if(o.isMesh)o.castShadow=rich;});return b;};
 let body=park(makeShip()),disposed=false;craft.add(body);
 if(made)setCarrier(made);
 function setShip(make){if(disposed)return;const next=park(make());if(next===body)return;craft.remove(body);release(body,{keepTexture:scene.environment});body=next;craft.add(body);}
 // Crew aboard (static/keys/crew.js), in their own colours, using the injected expedition figure from crew_models.js
 // (without a figure factory, a plain stand-in), and Captain Isa as a lit screen
 // on the back wall. Built again only when who's aboard or where changes.
 const crewGroup=new THREE.Group();crewGroup.name="crew";scene.add(crewGroup);let crewKey="";
 function setCrew(list){
  if(disposed)return;const shown=(Array.isArray(list)?list:[]).filter(c=>c&&typeof c.id==="string"&&Number.isFinite(c.x)&&Number.isFinite(c.z));
  const key=shown.map(c=>[c.id,c.x.toFixed(2),c.z.toFixed(2)].join(":")).join(",");if(key===crewKey)return;crewKey=key;
  for(const o of [...crewGroup.children]){crewGroup.remove(o);release(o);}
  for(const c of shown){
   let g;
   if(c.screen){
    // Its own material, so letting the screen go never takes the deck's graphite with it.
    g=new THREE.Group();const frame=new THREE.Mesh(new THREE.BoxGeometry(1.7,1.1,.08),material("screen-frame","#343d46",.45,.53));frame.position.set(0,1.75,0);g.add(frame);
    const face=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.9),new THREE.MeshBasicMaterial({map:labelMap(String(c.name).toUpperCase(),"Starherd control · on the comms",768),color:"#ffffff"}));
    face.position.set(0,1.75,-.05);face.rotation.y=Math.PI;g.add(face);
   }else if(typeof figure==="function"){
    // The figure, merged by material into a few meshes (they stand still, so nothing in it moves on its own): a crew
    // of four costs about as many draws as a room. Shadows on the rich tier only.
    const fig=figure(c.look,c);fig.scale.setScalar(c.scale||1);fig.updateMatrixWorld(true);
    g=new THREE.Group();const ff=factory(g),olds=[];
    fig.traverse(o=>{if(o.isMesh){olds.push(o.geometry);ff.put(o.geometry.clone().applyMatrix4(o.matrixWorld),o.material);}});
    ff.finish();for(const geo of olds)geo.dispose();
    g.traverse(o=>{if(o.isMesh){o.castShadow=rich;o.receiveShadow=false;}});
   }
   else{g=new THREE.Group();const m=new THREE.Mesh(new THREE.CapsuleGeometry(.25,1.1,4,10),new THREE.MeshStandardMaterial({color:c.look?.suit||WHITE}));m.position.y=.8*(c.scale||1);g.add(m);}
   if(!c.screen){const contact=glowMap();if(contact){const m=new THREE.Mesh(new THREE.PlaneGeometry(.9*(c.scale||1),.8*(c.scale||1)),new THREE.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false,opacity:.7}));m.name='crew-contact';m.rotation.x=-Math.PI/2;m.position.y=.012;g.add(m);}}
   g.name="crew-"+c.id;g.position.set(c.x,0,c.z);g.rotation.y=-(c.yaw||0);g.userData.crew={yaw:c.yaw||0,turns:!c.screen,face:c.yaw||0};crewGroup.add(g);
  }
 }
 const rotation=new THREE.Euler(),DOOR_NEAR=3.5,DOOR_RATE=2.5,CREW_TURN=4.5,CREW_RATE=3;let lastT=null;
 function frame(game,camera,sys,t=0){
  if(disposed||!game?.deck)return;
  const w=game.deck,speed=Math.hypot(w.vx,w.vz),bob=still?0:Math.sin(w.walked/WALK.stride*Math.PI*2)*.035*Math.min(1,speed/WALK.speed);
  camera.position.set(w.x,w.y+WALK.eye+bob,w.z);camera.quaternion.setFromEuler(rotation.set(w.pitch,-w.yaw,0,"YXZ"));
  // One of the crew turns to face the pilot who comes within this far, and back to their work as the pilot goes: at
  // once with reduced motion.
  for(const g of crewGroup.children){const u=g.userData.crew;if(!u||!u.turns)continue;
   const dx=w.x-g.position.x,dz=w.z-g.position.z,near=Math.hypot(dx,dz)<CREW_TURN,want=near?Math.atan2(dx,-dz):u.yaw;
   const gap=Math.atan2(Math.sin(want-u.face),Math.cos(want-u.face)),step=still?Math.abs(gap):CREW_RATE*(Number.isFinite(t)&&Number.isFinite(lastT)?Math.max(0,Math.min(.1,t-lastT)):0);
   u.face+=Math.sign(gap)*Math.min(Math.abs(gap),step);g.rotation.y=-u.face;g.scale.y=still?1:1+.0018*Math.sin((Number.isFinite(t)?t:0)*1.5+g.position.x);}
  // A built room's door rolls up as the pilot comes within this far of it (or is in its room), and down as they go.
  const dt=Number.isFinite(t)&&Number.isFinite(lastT)?Math.max(0,Math.min(.1,t-lastT)):0;lastT=t;
  for(const [id,d] of doors){if(!d.group.visible)continue;
   const near=w.room===id||Math.hypot(w.x-d.group.position.x,w.z-d.group.position.z)<DOOR_NEAR,want=near?1:0;
   d.open=still?want:want>d.open?Math.min(want,d.open+dt*DOOR_RATE):Math.max(want,d.open-dt*DOOR_RATE);
   const left=Math.max(.001,1-d.open);d.shutter.scale.y=left;d.shutter.position.y=OPEN_H-OPEN_H*left/2;d.shutter.visible=d.open<.999;}
  const time=Number.isFinite(t)?t:0;fieldMaterial.opacity=still?.018:.018+.003*Math.sin(time*.7);
 }
 function info(){return {stations:stationModels.length,ship:!disposed&&!!body,flames:!disposed&&!!body.userData.flames?.visible,field:!disposed&&field.visible,world:!disposed,exterior:"shared-flight-scene",lighting:"baked-irradiance-and-ambient-occlusion",rooms:disposed?[]:DOORS.filter(d=>doors.get(d.id)?.group.visible).map(d=>d.id),crew:disposed?[]:crewGroup.children.map(o=>o.name.slice(5)),facing:disposed?{}:Object.fromEntries(crewGroup.children.filter(o=>o.userData.crew&&o.userData.crew.turns).map(o=>[o.name.slice(5),+o.userData.crew.face.toFixed(3)])),open:disposed?[]:DOORS.filter(d=>doors.get(d.id)?.group.visible&&doors.get(d.id).open>=.999).map(d=>d.id),lamp:"#"+cyan.color.getHexString(),style:"starherd-premium",rich,disposed};}
 function dispose(){if(disposed)return;disposed=true;release(scene,{keepTexture:scene.environment});env?.dispose();key.shadow.map?.dispose();scene.environment=null;scene.clear();}
 return {scene,frame,setShip,setCarrier,setCrew,info,dispose};
}
