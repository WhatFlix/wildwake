// Expedition crew: metre-scale, feet on Y=0, facing -Z. Owned procedural geometry and four materials per figure.
// No assets or game state. hangar_bay merges by material; the deck still owns placement, reach and collision.
import * as THREE from "../vendor/three.module.min.js";

export function buildCrew(look={},crew={}){
 const l={suit:"#536779",trim:"#c1b6a1",glow:"#a4dbdc",helmet:"round",...look};
 const root=new THREE.Group();root.name="expedition-crew";
 const cloth=new THREE.MeshStandardMaterial({name:"crew-woven",color:l.suit,roughness:.88,metalness:.03});
 const plate=new THREE.MeshStandardMaterial({name:"crew-shell",color:l.trim,roughness:.47,metalness:.38,vertexColors:true});
 const joint=new THREE.MeshStandardMaterial({name:"crew-seals",color:"#17222a",roughness:.79,metalness:.12});
 const glass=new THREE.MeshStandardMaterial({name:"crew-visor",color:"#123440",roughness:.19,metalness:.78,emissive:l.glow,emissiveIntensity:.045});
 const mesh=(geo,mat,p=[0,0,0],r=[0,0,0],scale=null)=>{if(mat===plate&&!geo.attributes.color){const c=new Float32Array(geo.attributes.position.count*3);c.fill(1);geo.setAttribute('color',new THREE.BufferAttribute(c,3));}
  const m=new THREE.Mesh(geo,mat);m.position.set(...p);m.rotation.set(...r);if(scale)m.scale.set(...scale);root.add(m);return m;};
 const rounded=(w,h,d,b=.025)=>{const s=new THREE.Shape(),x=w/2,y=h/2,r=Math.min(b,w/3,h/3,d/3);
  s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);
  s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);
  return new THREE.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:r,bevelThickness:r,curveSegments:3}).translate(0,0,-d/2+r);};
 const box=(sz,mat,p,r)=>mesh(rounded(...sz),mat,p,r);
 const ball=(sz,mat,p)=>mesh(new THREE.SphereGeometry(1,12,8),mat,p,[0,0,0],sz);
 const link=(a,b,ra,rb,mat)=>{const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),d=to.clone().sub(from);
  const m=mesh(new THREE.CylinderGeometry(rb,ra,d.length(),10,1),mat,from.add(to).multiplyScalar(.5).toArray());m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return m;};
 // Tailored torso, not one capsule: tapered rib cage, a soft waist and overlapping ceramic chest plates.
 const torso=new THREE.LatheGeometry([[.17,.94],[.205,1.02],[.23,1.2],[.245,1.38],[.2,1.45],[.13,1.48]].map(p=>new THREE.Vector2(...p)),16);
 mesh(torso,cloth,[0,0,0],[0,0,0],[1,1,.72]);
 box([.4,.23,.095],plate,[0,1.31,-.17]);box([.32,.12,.07],plate,[0,1.13,-.17]);
 for(const s of [-1,1]){box([.045,.38,.035],joint,[s*.155,1.25,-.227],[0,0,-s*.12]);
  box([.08,.065,.025],plate,[s*.14,1.39,-.25]);}
 box([.14,.12,.035],joint,[0,1.3,-.235]);box([.095,.065,.012],glass,[0,1.315,-.26]);
 // Rank bars, fasteners and oxygen indicator: bevelled details that still read at conversation distance.
 for(let i=0;i<3;i++)box([.045,.013,.012],plate,[.096,1.32-i*.025,-.228]);
 mesh(new THREE.CylinderGeometry(.14,.15,.065,16),joint,[0,1.47,0]);
 box([.38,.08,.29],joint,[0,.98,0]);box([.09,.055,.035],plate,[0,.98,-.165]);
 for(const s of [-1,1])box([.11,.15,.09],plate,[s*.19,.99,.06]);
 // A pressure helmet with a chin guard, ear seals and a continuous dark face shield.
 ball([.185,.21,.185],plate,[0,1.66,0]);
 ball([.161,.142,.07],glass,[0,1.675,-.154]);
 box([.24,.07,.09],joint,[0,1.525,-.13]);box([.15,.04,.06],plate,[0,1.54,-.185]);
 for(const s of [-1,1]){mesh(new THREE.CylinderGeometry(.07,.07,.045,12).rotateZ(Math.PI/2),joint,[s*.183,1.66,.005]);
  box([.025,.07,.09],plate,[s*.211,1.66,0]);}
 box([.2,.018,.018],plate,[0,1.77,-.158],[.12,0,0]);
 if(l.helmet==='horns')for(const s of [-1,1]){
  const pts=[[s*.15,1.77,.01],[s*.245,1.8,.01],[s*.29,1.88,-.01],[s*.275,1.96,-.04]].map(p=>new THREE.Vector3(...p));
  const curve=new THREE.CatmullRomCurve3(pts),geo=new THREE.TubeGeometry(curve,8,.038,7,false),pos=geo.attributes.position;
  for(let i=0;i<=8;i++){const c=curve.getPointAt(i/8),scale=1-i/8*.94;for(let j=0;j<=7;j++){const n=i*8+j;pos.setXYZ(n,c.x+(pos.getX(n)-c.x)*scale,c.y+(pos.getY(n)-c.y)*scale,c.z+(pos.getZ(n)-c.z)*scale);}}
  geo.computeVertexNormals();mesh(geo,plate);
 }else if(crew.id==='pip')for(const s of [-1,1]){ball([.078,.085,.055],cloth,[s*.15,1.81,.005]);ball([.048,.052,.025],joint,[s*.15,1.815,-.04]);}
 else if(l.helmet==='crest')box([.045,.065,.28],plate,[0,1.855,.02]);
 // Back unit, mounting rails and protected gas bottles.
 box([.32,.4,.16],joint,[0,1.24,.22]);box([.27,.29,.07],plate,[0,1.27,.325]);
 for(const s of [-1,1]){mesh(new THREE.CapsuleGeometry(.06,.23,3,10),plate,[s*.16,1.25,.25]);
  box([.065,.028,.018],glass,[s*.095,1.36,.37]);}
 // Proper articulated silhouettes: broad shoulders, elbow seals, cuffs, gloves, thighs, knees, ankles and planted toes.
 const working=crew.id==='tam'||crew.id==='wren',tool=crew.id==='marlow';
 for(const s of [-1,1]){
  const shoulder=[s*.275,1.39,0],elbow=[s*.32,1.12,working?-.08:.015],hand=[s*(working?.16:.29),working?1.14:.88,working?-.36:tool&&s===1?-.16:-.04];
  ball([.12,.12,.12],plate,shoulder);link(shoulder,elbow,.085,.075,cloth);ball([.079,.075,.078],joint,elbow);
  link(elbow,hand,.09,.065,plate);ball([.065,.075,.045],joint,hand);
  for(let i=0;i<3;i++)box([.021,.055,.035],joint,[hand[0]+(i-1)*.027,hand[1]-.055,hand[2]-.008]);
  ball([.027,.055,.03],joint,[hand[0]-s*.065,hand[1]-.02,hand[2]-.025]);
  const hip=[s*.113,.94,.025],knee=[s*.125,.52,-.015],ankle=[s*.15,.16,.02];
  link(hip,knee,.105,.085,cloth);box([.14,.15,.07],plate,[knee[0],knee[1],-.085]);
  ball([.085,.07,.075],joint,knee);link(knee,ankle,.085,.07,cloth);
  box([.14,.22,.065],plate,[s*.14,.29,-.065]);
  box([.18,.16,.3],joint,[s*.15,.095,-.055]);box([.17,.06,.16],plate,[s*.15,.135,-.135]);
  box([.19,.035,.31],joint,[s*.15,.025,-.055]);
 }
 if(working){box([.3,.025,.21],joint,[0,1.115,-.365],[.18,0,0]);box([.24,.008,.15],glass,[0,1.133,-.365],[.18,0,0]);}
 if(tool){link([.29,.88,-.16],[.29,.67,-.16],.022,.022,plate);box([.1,.06,.035],plate,[.29,.66,-.16]);}
 // Small asymmetries make the roles readable without changing the crew's collision/reach or colours.
 if(crew.id==='wren')box([.1,.11,.04],plate,[-.1,1.36,-.24],[0,0,.08]);
 root.userData.crewVisual={materials:4,role:crew.id||'pilot',style:'expedition'};
 return root;
}
