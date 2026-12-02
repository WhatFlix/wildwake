// No Man's Keys (docs/NO_MANS_KEYS.md, "Seeing yourself on foot" and "Your pilot's suit"): the pilot, drawn for the
// view from behind on a world. A suited figure about 1.8 metres tall, in the suit the pilot chose in the logbook
// (static/keys/suit.js): its colour and trim, the visor's glow, the helmet and the pack. Its arms and legs swing with
// each step and its head turns up and down with the look. For the eye only: nothing here changes where the pilot walks,
// what they reach or what they hit, and it never reads the market.
//
// Metres, Y up, facing -Z, the feet at the origin. pose() is called each frame with the walker (static/keys/ground.js).
import * as THREE from "../vendor/three.module.min.js";

export const PILOT={tall:1.8,hip:.92,shoulder:1.42,swing:.55,stride:1.7};
// The Starherd's own suit, for a pilot who hasn't chosen one.
const PLAIN={suit:"#dfe6ea",trim:"#56606c",glow:"#5fe3f0",helmet:"round",pack:"lamps"};

export function buildPilot(look=PLAIN){
 const l={...PLAIN,...(look||{})};
 const g=new THREE.Group();g.name="pilot";
 const suit=new THREE.MeshStandardMaterial({color:l.suit,metalness:.1,roughness:.62});
 const trim=new THREE.MeshStandardMaterial({color:l.trim,metalness:.55,roughness:.4});
 const visor=new THREE.MeshStandardMaterial({color:"#123a44",metalness:.9,roughness:.12,emissive:l.glow,emissiveIntensity:.35});
 const lamp=new THREE.MeshBasicMaterial({color:l.glow});
 const part=(geo,mat,x,y,z,parent=g)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;};
 // The body: a torso and a belt.
 part(new THREE.CapsuleGeometry(.22,.38,4,12),suit,0,1.2,0);
 part(new THREE.CylinderGeometry(.225,.225,.08,14),trim,0,.98,0);
 // The pack: flat with two lamps, with two small fins for the jets, or twin air tanks.
 if(l.pack==="tanks"){
  for(const x of [-.09,.09]){const t=part(new THREE.CapsuleGeometry(.075,.32,4,10),trim,x,1.25,.25);part(new THREE.CylinderGeometry(.03,.03,.02,10),lamp,0,.24,0,t);}
 }else{
  const pack=part(new THREE.BoxGeometry(.36,.46,.18),trim,0,1.24,.24);
  if(l.pack==="fins")for(const x of [-1,1]){const f=part(new THREE.BoxGeometry(.03,.26,.16),trim,x*.2,-.06,.05,pack);f.rotation.z=x*.35;}
  for(const x of [-.1,.1])part(new THREE.CylinderGeometry(.025,.025,.02,10).rotateX(Math.PI/2),lamp,x,.12,.1,pack);
 }
 // The head, which tilts with the look: a helmet with its visor facing forward, and a crest or horns if chosen.
 const head=new THREE.Group();head.position.set(0,PILOT.shoulder+.1,0);g.add(head);
 part(new THREE.SphereGeometry(.17,18,14),suit,0,.12,0,head);
 const face=part(new THREE.SphereGeometry(.15,18,12,Math.PI*1.15,Math.PI*.7,Math.PI*.3,Math.PI*.42),visor,0,.13,-.035,head);face.castShadow=false;
 if(l.helmet==="crest")part(new THREE.BoxGeometry(.035,.09,.3),trim,0,.29,.02,head);
 if(l.helmet==="horns")for(const x of [-1,1]){const h=part(new THREE.ConeGeometry(.035,.16,10),trim,x*.15,.24,0,head);h.rotation.z=-x*.7;}
 // Arms and legs, each hung from its joint so it swings there.
 const limb=(x,y,len,r,mat)=>{const j=new THREE.Group();j.position.set(x,y,0);g.add(j);
  part(new THREE.CapsuleGeometry(r,len-2*r,4,10),mat,0,-len/2,0,j);return j;};
 const arms=[limb(-.29,PILOT.shoulder,.6,.07,suit),limb(.29,PILOT.shoulder,.6,.07,suit)];
 const legs=[limb(-.11,PILOT.hip,.88,.09,suit),limb(.11,PILOT.hip,.88,.09,suit)];
 for(const leg of legs)part(new THREE.BoxGeometry(.15,.08,.26),trim,0,-.86,-.04,leg);
 // Where the right hand is, for the cutter held in it.
 const hand=new THREE.Object3D();hand.position.set(0,-.58,-.04);arms[1].add(hand);
 g.userData={head,arms,legs,hand,look:l,parts:g.children.length};
 g.traverse(o=>{if(o.isMesh)o.frustumCulled=false;});
 return g;
}
// A figure's meshes and materials let go, when it's built again in another suit.
export function disposePilot(g){
 g.traverse(o=>{if(o.isMesh){o.geometry?.dispose();o.material?.dispose();}});
}

// The figure stood where the walker is, facing where it faces. With each step its arms and legs swing, opposite each
// other, and with reduced motion they hang still. The right arm is raised, holding the cutter forward, and the head
// tilts with the look.
export function posePilot(g,w,still){
 const u=g.userData,speed=Math.hypot(w.vx||0,w.vz||0),pace=still||!w.ground?0:Math.min(1,speed/6);
 const swing=Math.sin((w.walked||0)/PILOT.stride*Math.PI*2)*PILOT.swing*pace;
 g.position.set(w.x,w.y,w.z);g.rotation.set(0,-w.yaw,0);
 u.legs[0].rotation.x=swing;u.legs[1].rotation.x=-swing;
 u.arms[0].rotation.x=-swing*.8;
 u.arms[1].rotation.x=Math.PI/2.4+Math.max(-.5,Math.min(.5,w.pitch||0));
 u.head.rotation.x=Math.max(-.6,Math.min(.6,w.pitch||0));
 return swing;
}
