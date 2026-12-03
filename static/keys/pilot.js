// Wildwake (docs/WILDWAKE.md, "Seeing yourself on foot" and "Your pilot's suit"): the pilot, drawn for the
// view from behind on a world. An articulated armoured EVA pilot about 1.8 metres tall, in the suit the pilot chose
// in the logbook (static/keys/suit.js): its colour and trim, the visor's glow, the helmet and the pack. Arms, elbows,
// legs and knees articulate with each step, the torso leans subtly into movement, and the head tracks the look.
// For the eye only: nothing here changes where the pilot walks, what they reach or what they hit.
//
// Metres, Y up, facing -Z, the feet at the origin. posePilot() is called each frame with the walker (ground.js).
import * as THREE from "../vendor/three.module.min.js";

export const PILOT={tall:1.8,hip:.92,shoulder:1.42,swing:.55,stride:1.7};
// The Starherd's own suit, for a pilot who hasn't chosen one.
const PLAIN={suit:"#dfe6ea",trim:"#56606c",glow:"#5fe3f0",helmet:"round",pack:"lamps"};

export function buildPilot(look=PLAIN){
 const l={...PLAIN,...(look||{})};
 const g=new THREE.Group();g.name="pilot";
 const suit=new THREE.MeshStandardMaterial({color:new THREE.Color(l.suit).multiplyScalar(.80),metalness:.10,roughness:.72,envMapIntensity:.38});
 const trim=new THREE.MeshStandardMaterial({color:l.trim,metalness:.55,roughness:.40,envMapIntensity:.7});
 const under=new THREE.MeshStandardMaterial({color:"#1d232c",metalness:.14,roughness:.84,envMapIntensity:.35});
 const steel=trim;
 const visor=new THREE.MeshStandardMaterial({color:"#0d2430",metalness:.94,roughness:.08,emissive:l.glow,emissiveIntensity:.42});
 const lamp=new THREE.MeshBasicMaterial({color:new THREE.Color(l.glow).multiplyScalar(1.6)});

 const part=(geo,mat,x,y,z,parent=g,rx=0,ry=0,rz=0)=>{
  const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);if(rx||ry||rz)m.rotation.set(rx,ry,rz);
  m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
 };

 // Torso group pivots at the waist so the upper body leans naturally into a run.
 const torso=new THREE.Group();torso.position.set(0,PILOT.hip+.06,0);g.add(torso);

 // Pelvis & waist undersuit + utility belt with armoured hip pouches.
 part(new THREE.CylinderGeometry(.155,.145,.16,12),under,0,0,0,torso);
 part(new THREE.BoxGeometry(.33,.075,.22),trim,0,.02,0,torso);
 for(const s of [-1,1])part(new THREE.BoxGeometry(.055,.095,.11),steel,s*.18,.015,.01,torso);
 // Sculpted armoured pelvis guard.
 part(new THREE.BoxGeometry(.22,.12,.19),suit,0,-.06,0,torso);

 // Ribbed dark midsection + broad contoured chest & dorsal carapace.
 part(new THREE.CylinderGeometry(.175,.148,.22,12),under,0,.17,0,torso);
 // Main upper chest armour (wider shoulders, sculpted depth).
 part(new THREE.BoxGeometry(.37,.27,.24),suit,0,.35,-.005,torso);
 // Angled sternum plate & glowing chest status bar.
 part(new THREE.BoxGeometry(.22,.19,.04),trim,0,.36,-.125,torso,-.12,0,0);
 part(new THREE.BoxGeometry(.095,.022,.02),lamp,0,.40,-.148,torso);
 // Collar yoke & armoured neck seal ring.
 part(new THREE.CylinderGeometry(.105,.155,.09,14),trim,0,.51,0,torso);
 part(new THREE.TorusGeometry(.105,.022,8,16),steel,0,.535,0,torso,Math.PI/2,0,0);
 // Shoulder harness straps over the collarbone.
 for(const s of [-1,1])part(new THREE.BoxGeometry(.055,.04,.24),trim,s*.115,.49,.01,torso,.08,0,0);

 // EVA thruster pack mounted cleanly on the back.
 const packGroup=new THREE.Group();packGroup.position.set(0,.34,.18);torso.add(packGroup);
 if(l.pack==="tanks"){
  part(new THREE.BoxGeometry(.24,.28,.08),steel,0,0,-.02,packGroup);
  for(const x of [-.085,.085]){
   const t=part(new THREE.CapsuleGeometry(.068,.28,6,12),trim,x,.02,.05,packGroup);
   part(new THREE.CylinderGeometry(.073,.073,.03,12),steel,0,.06,0,t);
   part(new THREE.CylinderGeometry(.073,.073,.03,12),steel,0,-.08,0,t);
   part(new THREE.CylinderGeometry(.026,.026,.028,10),lamp,0,.20,0,t);
  }
  part(new THREE.BoxGeometry(.20,.035,.04),steel,0,.17,.05,packGroup);
 }else{
  // Chamfered multi-tier EVA pack housing + lower thruster bells + telemetry bar + whip antenna.
  part(new THREE.BoxGeometry(.30,.36,.13),trim,0,.01,.02,packGroup);
  part(new THREE.BoxGeometry(.23,.24,.05),suit,0,.03,.085,packGroup);
  part(new THREE.BoxGeometry(.16,.024,.02),lamp,0,.12,.112,packGroup);
  for(const s of [-1,1]){
   part(new THREE.CylinderGeometry(.034,.048,.09,10),steel,s*.085,-.19,.03,packGroup,.18,0,0);
   part(new THREE.CylinderGeometry(.026,.026,.015,10),lamp,s*.085,-.235,.038,packGroup,.18,0,0);
  }
  if(l.pack==="fins"){
   for(const s of [-1,1]){
    const fin=part(new THREE.BoxGeometry(.026,.28,.16),trim,s*.18,-.02,.04,packGroup,-.1,0,s*.36);
    part(new THREE.BoxGeometry(.03,.08,.02),lamp,0,-.11,.08,fin);
   }
  }else{
   for(const s of [-1,1]){
    part(new THREE.CylinderGeometry(.034,.034,.025,10),steel,s*.085,.08,.11,packGroup,Math.PI/2,0,0);
    part(new THREE.CylinderGeometry(.022,.022,.028,10),lamp,s*.085,.08,.114,packGroup,Math.PI/2,0,0);
   }
  }
 }
 // Sleek angled comm antenna rising off the pack's left shoulder.
 part(new THREE.CylinderGeometry(.005,.009,.28,6),steel,-.12,.27,.04,packGroup,-.15,0,.12);

 // Sculpted EVA helmet with recessed panoramic visor, chin guard, rear occipital ridge, ear comm-pods and crest/horns.
 const head=new THREE.Group();head.position.set(0,.56,0);torso.add(head);
 const shell=part(new THREE.SphereGeometry(.148,18,14),suit,0,.125,.01,head);shell.scale.set(.96,1.02,1.12);
 // Chin guard, brow rim and sculpted rear occipital vent/spine (reads sharply in third-person behind view).
 part(new THREE.BoxGeometry(.16,.065,.12),trim,0,.045,-.085,head,.18,0,0);
 part(new THREE.BoxGeometry(.21,.03,.08),trim,0,.20,-.095,head,-.18,0,0);
 part(new THREE.BoxGeometry(.055,.15,.06),trim,0,.13,.145,head,-.15,0,0);
 part(new THREE.BoxGeometry(.13,.042,.05),trim,0,.045,.125,head,.25,0,0);
 part(new THREE.BoxGeometry(.024,.04,.02),lamp,0,.14,.172,head,-.15,0,0);
 // Reflective panoramic curved visor.
 const face=part(new THREE.SphereGeometry(.142,18,12,Math.PI*1.12,Math.PI*.76,Math.PI*.28,Math.PI*.44),visor,0,.125,-.028,head);
 face.scale.set(.97,.98,1.06);face.castShadow=false;
 // Ear comm-pods with subtle glowing pips.
 for(const s of [-1,1]){
  part(new THREE.CylinderGeometry(.044,.044,.035,10),trim,s*.142,.12,.01,head,0,0,Math.PI/2);
  part(new THREE.CylinderGeometry(.016,.016,.04,8),lamp,s*.145,.12,.01,head,0,0,Math.PI/2);
 }
 if(l.helmet==="crest"){
  part(new THREE.BoxGeometry(.032,.075,.28),trim,0,.265,.02,head,-.12,0,0);
  part(new THREE.BoxGeometry(.016,.02,.20),lamp,0,.295,.03,head,-.12,0,0);
 }
 if(l.helmet==="horns"){
  for(const s of [-1,1])part(new THREE.ConeGeometry(.028,.16,8),trim,s*.12,.25,-.01,head,-.2,0,-s*.52);
 }

 // Articulated arms: curved shoulder pauldron + upper arm + hinged elbow/forearm + armoured gauntlet.
 const arms=[],elbows=[];
 for(let i=0;i<2;i++){
  const s=i===0?-1:1;
  const shoulder=new THREE.Group();shoulder.position.set(s*.245,.44,0);torso.add(shoulder);
  // Sculpted shoulder pauldron.
  const pauldron=part(new THREE.SphereGeometry(.092,12,10,0,Math.PI*2,0,Math.PI*.62),suit,s*.012,.01,0,shoulder,0,0,-s*.35);
  pauldron.scale.set(1.05,.9,1.15);
  part(new THREE.CylinderGeometry(.062,.054,.25,10),under,0,-.14,0,shoulder);
  part(new THREE.CylinderGeometry(.067,.061,.16,10),suit,0,-.13,0,shoulder);
  // Hinged elbow + armoured forearm + gauntlet.
  const elbow=new THREE.Group();elbow.position.set(0,-.27,0);shoulder.add(elbow);
  part(new THREE.SphereGeometry(.054,10,8),trim,0,0,0,elbow);
  part(new THREE.CylinderGeometry(.055,.046,.24,10),suit,0,-.13,0,elbow);
  part(new THREE.TorusGeometry(.047,.008,6,14),lamp,0,-.22,0,elbow,Math.PI/2,0,0);
  part(new THREE.BoxGeometry(.075,.085,.085),under,0,-.275,-.01,elbow);
  arms.push(shoulder);elbows.push(elbow);
 }
 // Right hand mount for the cutter / sidearm (aligned with forearm).
 const hand=new THREE.Object3D();hand.position.set(0,-.285,-.04);elbows[1].add(hand);

 // Articulated legs: armoured thigh + hinged knee guard + greave/shin + heavy treaded EVA boot.
 const legs=[],knees=[];
 for(let i=0;i<2;i++){
  const s=i===0?-1:1;
  const hip=new THREE.Group();hip.position.set(s*.118,PILOT.hip,0);g.add(hip);
  part(new THREE.CylinderGeometry(.094,.076,.40,12),under,0,-.20,0,hip);
  part(new THREE.CylinderGeometry(.098,.082,.30,10),suit,0,-.19,0,hip);
  // Hinged knee + greave + EVA boot.
  const knee=new THREE.Group();knee.position.set(0,-.41,0);hip.add(knee);
  part(new THREE.BoxGeometry(.10,.105,.115),trim,0,0,-.025,knee);
  part(new THREE.CylinderGeometry(.078,.062,.40,12),suit,0,-.20,0,knee);
  part(new THREE.BoxGeometry(.078,.28,.045),trim,0,-.19,-.055,knee);
  // Heavy treaded boot with dark sole and ankle cuff.
  part(new THREE.BoxGeometry(.138,.095,.26),trim,0,-.445,-.045,knee,0,-s*.07,0);
  part(new THREE.BoxGeometry(.146,.038,.28),under,0,-.49,-.045,knee,0,-s*.07,0);
  legs.push(hip);knees.push(knee);
 }

 // Merge same-material meshes inside a single articulated bone so the armoured pilot stays lightweight in draw calls.
 function mergeBone(bone){
  const byMat=new Map(),loose=[],m=new THREE.Matrix4(),nm=new THREE.Matrix3(),v=new THREE.Vector3();
  bone.updateMatrixWorld(true);
  const inv=bone.matrixWorld.clone().invert();
  for(const c of [...bone.children]){
   if(c.isMesh&&c.children.length===0){
    if(!byMat.has(c.material))byMat.set(c.material,[]);
    byMat.get(c.material).push(c);loose.push(c);
   }
  }
  for(const [mat,list] of byMat){
   if(list.length<2)continue;
   const pos=[],nor=[];let cast=false,recv=false;
   for(const mesh of list){
    const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry;
    m.multiplyMatrices(inv,mesh.matrixWorld);nm.getNormalMatrix(m);
    const p=g.attributes.position,q=g.attributes.normal;
    for(let i=0;i<p.count;i++){
     v.fromBufferAttribute(p,i).applyMatrix4(m);pos.push(v.x,v.y,v.z);
     v.fromBufferAttribute(q,i).applyMatrix3(nm).normalize();nor.push(v.x,v.y,v.z);
    }
    cast=cast||mesh.castShadow;recv=recv||mesh.receiveShadow;
    bone.remove(mesh);mesh.geometry.dispose();
   }
   const fused=new THREE.BufferGeometry();
   fused.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
   fused.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));
   const out=new THREE.Mesh(fused,mat);out.castShadow=cast;out.receiveShadow=recv;out.frustumCulled=false;
   bone.add(out);
  }
 }
 for(const bone of [torso,packGroup,head,...arms,...elbows,...legs,...knees])mergeBone(bone);

 g.userData={head,arms,legs,hand,knees,elbows,torso,look:l,parts:g.children.length};
 g.traverse(o=>{if(o.isMesh)o.frustumCulled=false;});
 return g;
}

// A figure's meshes and materials let go, when it's built again in another suit.
export function disposePilot(g){
 const gs=new Set(),ms=new Set();
 g.traverse(o=>{if(o.isMesh){if(o.geometry)gs.add(o.geometry);if(o.material)ms.add(o.material);}});
 gs.forEach(x=>x.dispose());ms.forEach(x=>x.dispose());
}

// The figure stood where the walker is, facing where it faces. With each step the legs swing with natural knee lift,
// the left arm counter-swings with elbow bend, and the torso leans lightly into a sprint; with reduced motion it holds
// still. The right arm aims forward with the cutter or sidearm along the pilot's pitch.
export function posePilot(g,w,still){
 const u=g.userData,speed=Math.hypot(w.vx||0,w.vz||0),pace=still||!w.ground?0:Math.min(1,speed/6);
 const phase=(w.walked||0)/PILOT.stride*Math.PI*2;
 const swing=Math.sin(phase)*PILOT.swing*pace;
 const pitch=Math.max(-.55,Math.min(.55,w.pitch||0));
 g.position.set(w.x,w.y,w.z);g.rotation.set(0,-w.yaw,0);
 u.legs[0].rotation.x=swing;u.legs[1].rotation.x=-swing;
 if(u.knees){
  // Natural knee bend during the back-lift half of each stride (negative x rotates shin backward).
  u.knees[0].rotation.x=-Math.max(0,-Math.cos(phase))*.65*pace;
  u.knees[1].rotation.x=-Math.max(0,Math.cos(phase))*.65*pace;
 }
 u.arms[0].rotation.x=-swing*.75;
 if(u.elbows){
  u.elbows[0].rotation.x=.22+Math.max(0,-swing)*.55;
  u.elbows[1].rotation.x=.42;
 }
 // Right arm raised in a steady firing/ready aim aligned with pitch, slightly angled out so weapon reads cleanly.
 u.arms[1].rotation.x=Math.PI/3.1+pitch;
 u.arms[1].rotation.y=-.06;
 u.arms[1].rotation.z=-.12;
 if(u.torso){
  u.torso.rotation.x=-.08*pace;
  u.torso.rotation.y=swing*.14;
 }
 u.head.rotation.x=pitch*.85;
 return swing;
}
