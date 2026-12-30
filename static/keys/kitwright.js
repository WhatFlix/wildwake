// Sidearm models for the pilot's hand and the armoury. Cosmetic only: kit.js owns the designs and firing rules.
// Metres, Y up, barrels forward along -Z. The root is the grip mount; userData.muzzle is a visual anchor, not an aim ray.
import * as THREE from "../vendor/three.module.min.js";

function block(w,h,d){
 const b=Math.min(.012,w/6,h/6,d/6),s=new THREE.Shape();
 s.moveTo(-w/2+b,-h/2+b);s.lineTo(w/2-b,-h/2+b);s.lineTo(w/2-b,h/2-b);s.lineTo(-w/2+b,h/2-b);s.closePath();
 const g=new THREE.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:b,bevelThickness:b});
 g.translate(0,0,-d/2+b);return g;
}

// Extruded side profiles give receivers and grips sloping shoulders and heels, rather than a stack of cubes.
function profile(points,width){
 const s=new THREE.Shape();points.forEach(([z,y],i)=>i?s.lineTo(-z,y):s.moveTo(-z,y));s.closePath();
 const b=Math.min(.006,width/5),g=new THREE.ExtrudeGeometry(s,{depth:width-2*b,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:b,bevelThickness:b});
 g.translate(0,0,-width/2+b);g.rotateY(Math.PI/2);return g;
}

// Small screws and vents share draws with their material, rather than costing a draw each.
function batch(parent,loose){
 const buckets=new Map();
 for(const m of loose){
  m.updateMatrix();let g=m.geometry.clone();g.applyMatrix4(m.matrix);
  if(g.index){const indexed=g;g=g.toNonIndexed();indexed.dispose();}
  if(!buckets.has(m.material))buckets.set(m.material,[]);buckets.get(m.material).push(g);
 }
 for(const [mat,list] of buckets){
  const g=new THREE.BufferGeometry();
  for(const key of ['position','normal']){
   const count=list.reduce((n,v)=>n+v.attributes[key].array.length,0),values=new Float32Array(count);let at=0;
   for(const v of list){values.set(v.attributes[key].array,at);at+=v.attributes[key].array.length;}
   g.setAttribute(key,new THREE.BufferAttribute(values,3));
  }
  g.computeBoundingSphere();const mesh=new THREE.Mesh(g,mat);mesh.name='sidearm-'+mat.name;parent.add(mesh);
  list.forEach(g=>g.dispose());
 }
 new Set(loose.map(m=>m.geometry)).forEach(g=>g.dispose());
}

export function buildSidearm(design){
 const kit=globalThis.SebKeysKit;if(!kit)throw new Error('Load kit.js before building a sidearm');
 const d=kit.tidy(design),root=new THREE.Group(),mechanism=new THREE.Group(),grip=new THREE.Object3D();
 root.name='sidearm';mechanism.name='mechanism';grip.name='grip';root.add(mechanism,grip);
 const standard=(name,colour,metalness,roughness)=>{const m=new THREE.MeshStandardMaterial({color:colour,metalness,roughness});m.name=name;return m;};
 const shell=standard('shell',d.forge?.primary||'#303d4b',.65,.38),metal=standard('metal',d.forge?.secondary||'#95a7b5',.8,.3);
 const dark=standard('recess','#0b1119',.25,.55),rubber=standard('grip','#1b2028',.05,.85);
 const paint=standard('paint',d.colour,.45,.38),energy=standard('energy',d.colour,.25,.35);
 energy.emissive.set(d.colour);energy.emissiveIntensity=1.5;
 const materials=[shell,metal,dark,rubber,paint,energy],loose=[];
 const add=(g,mat,at=[0,0,0],rot=[0,0,0])=>{const m=new THREE.Mesh(g,mat);m.position.set(...at);m.rotation.set(...rot);loose.push(m);return m;};
 const box=(size,mat,at,rot)=>add(block(...size),mat,at,rot);
 const cylinder=(r,len,mat,at)=>add(new THREE.CylinderGeometry(r,r,len,12),mat,at,[Math.PI/2,0,0]);
 const ring=(r,t,mat,at)=>add(new THREE.TorusGeometry(r,t,4,16),mat,at);
 // A connected grip, trigger guard, receiver and replaceable palm panels belong to every frame.
 add(profile([[.003,.105],[.10,.08],[.145,-.12],[.04,-.13],[.005,-.06]],.11),shell);
 for(const side of [-1,1]){
  add(profile([[.025,.065],[.085,.055],[.119,-.095],[.05,-.10],[.027,-.045]],.012),rubber,[side*.059,0,0]);
  for(let i=0;i<5;i++)box([.014,.006,.055],dark,[side*.066,-.075+i*.027,.082-i*.005],[-.22,0,0]);
 }
 box([.13,.10,.24],shell,[0,.1,-.055]);
 box([.025,.018,.16],metal,[0,-.035,-.095]);box([.025,.115,.02],metal,[0,.02,-.17]);
 box([.018,.055,.025],dark,[0,.04,-.065],[.3,0,0]);
 let muzzleZ,barrels=[0];
 if(d.forge){
  const f=d.forge,L=f.length,W=f.width,end=-.30-.30*L,wide=.16*W;
  // Modular silhouette: receiver, emitter assembly, stock and optic connect to the same fixed grip mount.
  const top=f.body==='arc'?.32:f.body==='carbine'?.27:.245;
  add(profile([[-.30*L,.12],[-.30*L,top-.04],[-.23*L,top],[.06,top],[.10,.19],[.045,.12]],wide),shell);
  if(f.body==='carbine'){
   box([wide*.72,.085,.23*L],rubber,[0,.07,-.25*L]);
   add(profile([[-.18,.08],[-.08,.08],[-.04,-.13],[-.13,-.16],[-.17,-.12]],wide*.65),shell);
  }else if(f.body==='arc'){
   for(const side of [-1,1]){cylinder(.045,.22*L,metal,[side*wide*.65,.22,-.16*L]);cylinder(.022,.16*L,energy,[side*wide*.65,.22,-.16*L]);}
  }
  for(const side of [-1,1]){
   box([.016,.038,.18*L],paint,[side*(wide/2+.004),top-.045,-.12*L]);
   for(let i=0;i<4;i++)box([.012,.045,.009],dark,[side*(wide/2+.004),.18,-.03-i*.035*L]);
  }
  if(f.stock!=='none'){
   const back=f.stock==='full'?.34:.23;
   add(profile([[.05,.14],[back,.14],[back,.25],[.05,.22]],.065*W),metal);
   if(f.stock==='full')box([.09*W,.15,.065],rubber,[0,.18,back]);
   else box([.09*W,.09,.035],shell,[0,.19,back]);
  }
  // Coil rings, a vented shroud or a forked prism: intentionally fictional energy emitters.
  cylinder(.042*W,Math.abs(end+.22*L),dark,[0,.19,(end-.22*L)/2]);
  if(f.barrel==='coil'){
   cylinder(.025*W,.30*L,energy,[0,.19,end+.15*L]);
   for(let i=0;i<5;i++)ring(.057*W,.01,metal,[0,.19,end+.025+i*.058*L]);
  }else if(f.barrel==='prism'){
   for(const side of [-1,1]){
    add(profile([[end,.16],[end+.04,.25],[-.24*L,.25],[-.23*L,.14]],.025*W),metal,[side*.065*W,0,0]);
    box([.015,.028,.20*L],energy,[side*.079*W,.20,end+.15*L]);
   }
  }else{
   box([.12*W,.115,.31*L],shell,[0,.19,end+.155*L]);
   for(const side of [-1,1])for(let i=0;i<5;i++)box([.012,.04,.015],dark,[side*.061*W,.20,end+.045+i*.047*L]);
  }
  if(f.optic==='scope'){cylinder(.034,.19,metal,[0,top+.07,-.08]);cylinder(.025,.012,energy,[0,top+.07,-.182]);}
  else if(f.optic==='ring'){box([.024,.05,.035],metal,[0,top+.015,-.06]);ring(.038,.007,metal,[0,top+.07,-.06]);}
  muzzleZ=end-.025;barrels=[0];
 }else if(d.frame==='pistol'){
  add(profile([[-.30,.13],[-.30,.205],[-.25,.257],[-.015,.257],[.07,.215],[.06,.12]],.14),shell);
  add(profile([[-.24,.26],[-.20,.28],[-.015,.28],[.015,.26]],.10),paint);
  cylinder(.041,.16,metal,[0,.185,-.32]);muzzleZ=-.412;
  for(const side of [-1,1])for(let i=0;i<4;i++)box([.012,.06,.009],dark,[side*.072,.19,-.005+i*.022]);
 }else if(d.frame==='scatter'){
  add(profile([[-.31,.13],[-.31,.22],[-.24,.275],[-.03,.275],[.065,.225],[.04,.12]],.24),shell);
  box([.20,.055,.24],rubber,[0,.085,-.25]);
  for(const side of [-1,1])add(profile([[-.255,.16],[-.255,.215],[-.205,.245],[-.055,.245],[.01,.21],[-.005,.15]],.018),paint,[side*.124,0,0]);
  barrels=[-.072,0,.072];for(const x of barrels)cylinder(.035,.20,metal,[x,.19,-.36]);muzzleZ=-.473;
 }else if(d.frame==='repeater'){
  add(profile([[-.46,.12],[-.46,.225],[-.39,.265],[-.04,.265],[.06,.23],[.045,.12]],.15),shell);
  add(profile([[.03,.205],[.19,.24],[.245,.21],[.245,.11],[.19,.10],[.17,.155],[.03,.15]],.08),shell);
  add(profile([[-.265,.08],[-.145,.08],[-.125,-.11],[-.20,-.135],[-.26,-.11]],.08),rubber);
  box([.11,.025,.39],paint,[0,.28,-.18]);
  cylinder(.04,.23,metal,[0,.19,-.525]);muzzleZ=-.655;
  for(let i=0;i<4;i++)ring(.047,.009,shell,[0,.19,-.46-i*.042]);
  for(const side of [-1,1])for(let i=0;i<5;i++)box([.013,.038,.014],dark,[side*.078,.20,-.19-i*.039]);
 }else{
  add(profile([[-.30,.125],[-.30,.23],[-.245,.28],[-.015,.28],[.07,.24],[.035,.12]],.17),shell);
  add(profile([[.035,.12],[.14,.12],[.17,.255],[.11,.28],[.045,.24]],.12),shell);
  for(const side of [-1,1]){
   add(profile([[-.76,.16],[-.76,.22],[-.68,.24],[-.24,.24],[-.24,.14],[-.68,.14]],.035),metal,[side*.072,0,0]);
   box([.018,.045,.38],paint,[side*.094,.19,-.47]);
  }
  cylinder(.029,.44,energy,[0,.19,-.48]);
  for(let i=0;i<5;i++){ring(.063,.009,shell,[0,.19,-.32-i*.078]);ring(.046,.005,paint,[0,.19,-.32-i*.078]);}
  box([.15,.06,.10],shell,[0,.19,-.765]);muzzleZ=-.825;
 }
 // Recessed emitter throats, a lit core and a metal rim read clearly from either side in the armoury.
 for(const x of barrels){
  cylinder(.031,.025,dark,[x,.19,muzzleZ+.014]);ring(.034,.006,metal,[x,.19,muzzleZ+.007]);
  add(new THREE.CircleGeometry(.017,12),energy,[x,.19,muzzleZ-.001],[0,Math.PI,0]);
 }
 for(const side of [-1,1]){
  box([.012,.035,.12],paint,[side*(d.frame==='scatter'?.128:.083),.155,-.07]);
  for(const z of [-.12,.025])add(new THREE.CylinderGeometry(.007,.007,.016,6),metal,[side*(d.frame==='scatter'?.13:.085),.225,z],[0,0,Math.PI/2]);
 }
 box([.035,.035,.04],dark,[0,.285,.01]);box([.014,.013,.02],energy,[0,.31,.01]);
 batch(mechanism,loose);
 const muzzles=barrels.map((x,i)=>{const p=new THREE.Object3D();p.name='muzzle-'+i;p.position.set(x,.19,muzzleZ);mechanism.add(p);return p;});
 const muzzle=muzzles[Math.floor(muzzles.length/2)],flash=new THREE.Group();flash.name='muzzle-flash';flash.visible=false;muzzle.add(flash);
 const flashMat=new THREE.MeshBasicMaterial({color:new THREE.Color(d.colour).multiplyScalar(2.4),transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});flashMat.name='flash';
 const coreMat=new THREE.MeshBasicMaterial({color:new THREE.Color('#fff9ec').multiplyScalar(3.2),transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});coreMat.name='flash-core';
 // Fuse the main muzzle cone + 3 closed 3D star-burst fins into 1 FrontSide mesh + 1 hot plasma core (<= 2 flash draws).
 const flashPieces=[[new THREE.ConeGeometry(.05,.26,8).rotateX(-Math.PI/2).translate(0,0,-.13)]];
 for(let i=0;i<3;i++){
  const fin=new THREE.OctahedronGeometry(.085,0);fin.scale(1,.18,.32);fin.rotateZ(i*Math.PI/3);fin.translate(0,0,-.042);
  flashPieces.push([fin]);
 }
 const fPos=[],fNor=[];
 for(const [raw] of flashPieces){
  const g=raw.index?raw.toNonIndexed():raw,p=g.attributes.position,n=g.attributes.normal;
  for(let i=0;i<p.count;i++){fPos.push(p.getX(i),p.getY(i),p.getZ(i));fNor.push(n.getX(i),n.getY(i),n.getZ(i));}
  raw.dispose();if(g!==raw)g.dispose();
 }
 const flashGeo=new THREE.BufferGeometry();
 flashGeo.setAttribute('position',new THREE.Float32BufferAttribute(fPos,3));
 flashGeo.setAttribute('normal',new THREE.Float32BufferAttribute(fNor,3));
 const flare=new THREE.Mesh(flashGeo,flashMat);flare.name='flash-cone';flash.add(flare);
 const core=new THREE.Mesh(new THREE.SphereGeometry(.036,8,6),coreMat);core.name='flash-core';core.position.z=-.025;flash.add(core);
 Object.assign(root.userData,{frame:d.frame,design:kit.encode(d),mechanism,grip,muzzle,muzzles,flash,colour:d.colour,materials:[...materials,flashMat,coreMat],disposed:false});
 return root;
}

// Driven by simulation time since an actual shot and the pilot's accumulated recoil, not a timer or held button. Idle
// and invalid ages reset the shot pose, and no recoil leaves the sidearm at rest. The root's attachment transform is
// untouched. Reduced motion suppresses both recoil and the short flash.
export function poseSidearm(model,{shotAge=Infinity,still=false,recoil=0}={}){
 const u=model?.userData;if(!u?.mechanism||u.disposed)return;
 const active=!still&&Number.isFinite(shotAge)&&shotAge>=0&&shotAge<.18;
 const kick=active?Math.sin(Math.min(1,shotAge/.016)*Math.PI/2)*Math.pow(1-shotAge/.18,2.1):0;
 const held=still?0:Math.max(0,Math.min(1.6,Number.isFinite(recoil)?recoil:0));
 u.mechanism.position.set(0,kick*.014+held*.006,kick*.07+held*.02);u.mechanism.rotation.set(kick*.19+held*.045,0,-kick*.042);
 const flashing=active&&shotAge<.11;
 u.flash.visible=flashing;
 if(flashing){
  const fade=Math.pow(1-shotAge/.11,1.35);
  u.flash.scale.setScalar(.85+fade*.8);
  u.flash.rotation.z=(Math.floor(shotAge*120)*1.37)%6.28;
  u.flash.children.forEach(m=>{m.material.opacity=(m.name==='flash-core'?.98:.82)*fade;});
 }else u.flash.children.forEach(m=>{m.material.opacity=0;});
}

export function disposeSidearm(model){
 const u=model?.userData;if(!u||u.disposed)return;u.disposed=true;model.visible=false;if(u.flash)u.flash.visible=false;
 const gs=new Set(),ms=new Set(u.materials||[]);
 model.traverse(m=>{if(m.geometry)gs.add(m.geometry);if(m.material)for(const mat of Array.isArray(m.material)?m.material:[m.material])ms.add(mat);});
 gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());
}

// A caller-owned canvas and lifecycle, ready for the hangar's Sidearm tab. No input handlers outside that canvas.
export function createPreview(canvas,{still=false}={}){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});renderer.setPixelRatio(Math.min(2,globalThis.devicePixelRatio||1));
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(34,1,.01,30),holder=new THREE.Group();scene.add(holder);
 scene.add(new THREE.HemisphereLight('#dbe8ff','#25232a',1.6));
 const key=new THREE.DirectionalLight('#fff0d9',3);key.position.set(2,3,-3);scene.add(key);
 const rim=new THREE.DirectionalLight('#b3d9ff',2);rim.position.set(-3,1,2);scene.add(rim);
 let body=null,radius=.5,yaw=.35,drag=null,frame=0,active=false,last=null,disposed=false;
 function draw(){
  if(disposed)return;const rect=canvas.getBoundingClientRect(),w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));
  const ratio=renderer.getPixelRatio();if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w,h,false);
  camera.aspect=w/h;camera.updateProjectionMatrix();
  const angle=Math.min(camera.fov*Math.PI/360,Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect));
  camera.position.set(1,.45,-.8).normalize().multiplyScalar(radius/Math.sin(angle)*1.10);camera.lookAt(0,0,0);
  holder.rotation.y=yaw;renderer.render(scene,camera);
 }
 function show(design){
  if(disposed)return null;
  const next=buildSidearm(design);if(body){holder.remove(body);disposeSidearm(body);}body=next;
  const bounds=new THREE.Box3();body.updateMatrixWorld(true);
  body.userData.mechanism.traverse(o=>{if(o.isMesh&&!o.name.startsWith('flash')){o.geometry.computeBoundingBox();bounds.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));}});
  const centre=bounds.getCenter(new THREE.Vector3());radius=bounds.getSize(new THREE.Vector3()).length()/2;
  body.position.sub(centre);holder.add(body);draw();return body.userData.design;
 }
 function loop(now){
  frame=0;if(!active||disposed||still)return;
  const dt=last===null?0:Math.min(.05,Math.max(0,(now-last)/1000));last=now;
  if(!globalThis.document?.hidden){if(!still&&!drag)yaw+=dt*.14;draw();}
  frame=requestAnimationFrame(loop);
 }
 function end(e){if(!drag||(e&&e.pointerId!==drag.id))return;const id=drag.id;drag=null;if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);}
 const down=e=>{if(disposed||drag||e.button!==0||e.isPrimary===false)return;drag={id:e.pointerId,x:e.clientX,yaw};canvas.setPointerCapture?.(e.pointerId);};
 const move=e=>{if(!drag||e.pointerId!==drag.id)return;yaw=drag.yaw+(e.clientX-drag.x)*.012;draw();};
 const keydown=e=>{if(disposed||!['ArrowLeft','ArrowRight','Home'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();end();yaw=e.key==='Home'?.35:yaw+(e.key==='ArrowLeft'?-.15:.15);draw();};
 canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);
 canvas.addEventListener('keydown',keydown);
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,end);
 const resize=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{if(active)draw();}):null;resize?.observe(canvas);
 const api={show,draw,start(){if(disposed)return;active=true;last=null;if(!still&&!frame)frame=requestAnimationFrame(loop);else draw();},
  stop(){active=false;end();if(frame)cancelAnimationFrame(frame);frame=0;last=null;},
  setStill(value){if(disposed)return;still=!!value;last=null;if(still&&frame){cancelAnimationFrame(frame);frame=0;}
   else if(!still&&active&&!frame)frame=requestAnimationFrame(loop);draw();},get yaw(){return yaw;},
  get stats(){return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};},
  dispose(){if(disposed)return;api.stop();disposed=true;resize?.disconnect();disposeSidearm(body);renderer.dispose();
   canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);
   canvas.removeEventListener('keydown',keydown);
   for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.removeEventListener(name,end);
  }};
 return api;
}
