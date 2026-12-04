// Wildwake (docs/PLAN.md, "Battles on planets"; docs/BATTLES.md): 3D real-time battlefield renderer for
// static/keys/battle.js. Purely visual and camera/raycast — changes nothing in battle rules.
//
// Draws the valley's hills, woods, river with ford, central Starherd beacon, instanced Starherd and Hush armies
// (militia, heavy weapons, charging freed bulls, the rover, shard-walkers, Hush lancers and the refractor tower),
// live weapon volleys (cyan plasma and refracting violet-ice lances), melee clash sparks, selection rings, order lines
// and formation drag previews. Supports both the Commander's aerial camera and a low Drop-In view beside a unit.
import * as THREE from "../vendor/three.module.min.js";
import {surfaceBiome} from "./worlds.js";

const Battle=window.SebKeysBattle,World=window.SebKeysWorld;
const FIELD=Battle?Battle.FIELD:{half:240,length:600,beacon:{x:0,z:0,r:60}};
const KINDS=Battle?Battle.KINDS:{};
const SKY=1400,MAX_SOLDIERS=64,MAX_HEAVY=24,MAX_BULLS=32,MAX_WALKERS=72,MAX_LANCERS=36,MAX_TRACERS=48,MAX_SPARKS=180;

const SKY_VERTEX=`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const SKY_FRAGMENT=`varying vec3 vDir;uniform vec3 horizon;uniform vec3 zenith;uniform vec3 sunColour;uniform vec3 sunGlow;uniform vec3 sunDir;
void main(){
 vec3 d=normalize(vDir);float up=max(d.y,0.);
 vec3 c=d.y<0.?horizon*.82:mix(horizon,zenith,pow(up,.46));
 float s=max(dot(d,sunDir),0.);
 c+=sunGlow*pow(s,7.)*.28+sunColour*(pow(s,32.)*.36+pow(s,220.)*.8);
 c+=sunColour*smoothstep(.9985,.9996,s)*4.2;
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

function fuse(parts){
 const pos=[],nor=[],m=new THREE.Matrix4(),n=new THREE.Matrix3(),v=new THREE.Vector3();
 for(const [geometry,at,turn,scale] of parts){
  const g=geometry.index?geometry.toNonIndexed():geometry;
  m.compose(at,new THREE.Quaternion().setFromEuler(turn||new THREE.Euler()),scale||new THREE.Vector3(1,1,1));
  n.getNormalMatrix(m);
  const p=g.attributes.position,q=g.attributes.normal;
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(m);pos.push(v.x,v.y,v.z);
   v.fromBufferAttribute(q,i).applyMatrix3(n).normalize();nor.push(v.x,v.y,v.z);
  }
  geometry.dispose();if(g!==geometry)g.dispose();
 }
 const out=new THREE.BufferGeometry();
 out.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
 out.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));
 return out;
}

const V=(x,y,z)=>new THREE.Vector3(x,y,z),E=(x,y,z)=>new THREE.Euler(x,y,z);

// Distinct low-poly military silhouettes, fused to 1 geometry (1 InstancedMesh draw call) per unit class.
function militiaGeometry(){
 return fuse([
  [new THREE.CylinderGeometry(.24,.28,.95,6),V(0,.52,0)],
  [new THREE.BoxGeometry(.64,.72,.38),V(0,1.28,0)],
  [new THREE.SphereGeometry(.26,8,6),V(0,1.88,0)],
  [new THREE.BoxGeometry(.14,.14,1.15),V(.3,1.26,.42)]
 ]);
}
function heavyGeometry(){
 return fuse([
  [new THREE.CylinderGeometry(.3,.34,.95,6),V(0,.52,0)],
  [new THREE.BoxGeometry(.84,.84,.54),V(0,1.34,0)],
  [new THREE.BoxGeometry(.46,.56,.26),V(0,1.42,-.38)],
  [new THREE.SphereGeometry(.28,8,6),V(0,1.98,0)],
  [new THREE.CylinderGeometry(.13,.15,1.55,6),V(.44,1.38,.62),E(Math.PI/2,0,0)]
 ]);
}
function bullGeometry(){
 return fuse([
  [new THREE.BoxGeometry(1.15,1.05,1.95),V(0,1.15,0)],
  [new THREE.SphereGeometry(.54,8,6),V(0,1.45,1.15)],
  [new THREE.ConeGeometry(.14,.95,5),V(-.48,1.85,1.25),E(.4,0,.55)],
  [new THREE.ConeGeometry(.14,.95,5),V(.48,1.85,1.25),E(.4,0,-.55)],
  [new THREE.BoxGeometry(.26,.72,.28),V(-.38,.36,.62)],[new THREE.BoxGeometry(.26,.72,.28),V(.38,.36,.62)],
  [new THREE.BoxGeometry(.26,.72,.28),V(-.38,.36,-.62)],[new THREE.BoxGeometry(.26,.72,.28),V(.38,.36,-.62)]
 ]);
}
function walkerGeometry(){
 return fuse([
  [new THREE.OctahedronGeometry(.58,0),V(0,1.35,0),null,V(.85,1.55,.85)],
  [new THREE.ConeGeometry(.24,1.1,4),V(-.38,.55,0),E(0,0,.18)],
  [new THREE.ConeGeometry(.24,1.1,4),V(.38,.55,0),E(0,0,-.18)],
  [new THREE.ConeGeometry(.2,1.2,4),V(0,2.35,.22),E(.45,0,0)]
 ]);
}
function lancerGeometry(){
 return fuse([
  [new THREE.OctahedronGeometry(.62,0),V(0,2.0,0),null,V(.7,1.95,.7)],
  [new THREE.OctahedronGeometry(.4,0),V(-.55,2.2,.1),E(0,0,.35),V(.28,1.2,.45)],
  [new THREE.OctahedronGeometry(.4,0),V(.55,2.2,.1),E(0,0,-.35),V(.28,1.2,.45)],
  [new THREE.ConeGeometry(.16,1.3,5),V(0,2.1,.85),E(Math.PI/2,0,0)]
 ]);
}
function treeGeometry(){
 return fuse([
  [new THREE.CylinderGeometry(.32,.46,2.8,5),V(0,1.4,0)],
  [new THREE.ConeGeometry(2.6,4.2,6),V(0,4.2,0)],
  [new THREE.ConeGeometry(1.9,3.6,6),V(0,6.6,0)],
  [new THREE.ConeGeometry(1.2,2.8,6),V(0,8.7,0)]
 ]);
}
function glowTexture(){
 const c=document.createElement("canvas");c.width=c.height=64;const x=c.getContext("2d"),g=x.createRadialGradient(32,32,0,32,32,32);
 g.addColorStop(0,"rgba(255,255,255,1)");g.addColorStop(.32,"rgba(255,255,255,.45)");g.addColorStop(1,"rgba(255,255,255,0)");
 x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);
}
function terrainGrainTexture(){
 const c=document.createElement("canvas");c.width=c.height=256;const x=c.getContext("2d");
 x.fillStyle="#dadada";x.fillRect(0,0,256,256);
 let s=7919;const rnd=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
 for(let i=0;i<2400;i++){
  const v=182+Math.floor(rnd()*64),a=(.12+rnd()*.22).toFixed(2);
  x.fillStyle=`rgba(${v},${v},${v},${a})`;
  x.fillRect(rnd()*256,rnd()*256,2+rnd()*5,1+rnd()*4);
 }
 const tex=new THREE.CanvasTexture(c);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(18,22);
 return tex;
}

export function createBattleScene(renderer,{quality="high",rich=true,shadow=0,still=false}={}){
 const scene=new THREE.Scene();scene.fog=new THREE.Fog("#6d82a3",320,1080);
 const sun=new THREE.DirectionalLight("#fff5e2",3.1),skyLight=new THREE.HemisphereLight("#9cb6da","#3a4236",.85);
 scene.add(sun,sun.target,skyLight);
 if(shadow>0){
  sun.castShadow=true;sun.shadow.mapSize.set(Math.min(1024,shadow),Math.min(1024,shadow));
  const sc=sun.shadow.camera;sc.left=sc.bottom=-280;sc.right=sc.top=280;sc.near=20;sc.far=800;sun.shadow.bias=-.0006;sun.shadow.normalBias=1.2;
 }
 const skyMat=new THREE.ShaderMaterial({vertexShader:SKY_VERTEX,fragmentShader:SKY_FRAGMENT,side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{horizon:{value:new THREE.Color("#8aa4c2")},zenith:{value:new THREE.Color("#1f3a66")},sunColour:{value:new THREE.Color("#fff5e2")},
   sunGlow:{value:new THREE.Color("#ffcf94")},sunDir:{value:new THREE.Vector3(.45,.58,-.68).normalize()}}});
 const dome=new THREE.Mesh(new THREE.SphereGeometry(SKY,36,20),skyMat);dome.renderOrder=-10;scene.add(dome);

 // Instanced unit armies (1 draw call each!).
 const militiaMat=new THREE.MeshStandardMaterial({color:"#e6ecf2",emissive:"#266078",emissiveIntensity:.22,roughness:.55,metalness:.25,flatShading:true});
 const heavyMat=new THREE.MeshStandardMaterial({color:"#b8d4e8",emissive:"#2ca8d4",emissiveIntensity:.38,roughness:.42,metalness:.42,flatShading:true});
 const bullMat=new THREE.MeshStandardMaterial({color:"#dfb864",emissive:"#6a4814",emissiveIntensity:.2,roughness:.42,metalness:.45,flatShading:true});
 const walkerMat=new THREE.MeshStandardMaterial({color:"#8faeff",emissive:"#4b3ac8",emissiveIntensity:.58,roughness:.12,metalness:.78,flatShading:true});
 const lancerMat=new THREE.MeshStandardMaterial({color:"#c8a8ff",emissive:"#6d48e6",emissiveIntensity:.75,roughness:.08,metalness:.84,flatShading:true});

 const militiaMesh=new THREE.InstancedMesh(militiaGeometry(),militiaMat,MAX_SOLDIERS);
 const heavyMesh=new THREE.InstancedMesh(heavyGeometry(),heavyMat,MAX_HEAVY);
 const bullMesh=new THREE.InstancedMesh(bullGeometry(),bullMat,MAX_BULLS);
 const walkerMesh=new THREE.InstancedMesh(walkerGeometry(),walkerMat,MAX_WALKERS);
 const lancerMesh=new THREE.InstancedMesh(lancerGeometry(),lancerMat,MAX_LANCERS);
 for(const mesh of [militiaMesh,heavyMesh,bullMesh,walkerMesh,lancerMesh]){
  mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.castShadow=shadow>0;mesh.receiveShadow=shadow>0;scene.add(mesh);
 }

 // The Starherd Rover (6-wheeled armoured scout car with glowing cannon turret).
 const roverGroup=new THREE.Group();roverGroup.visible=false;
 {const bodyMat=new THREE.MeshStandardMaterial({color:"#d6a95c",roughness:.45,metalness:.35,flatShading:true});
  const darkMat=new THREE.MeshStandardMaterial({color:"#262c34",roughness:.6,metalness:.55,flatShading:true});
  const glowMat=new THREE.MeshBasicMaterial({color:new THREE.Color("#7debe8").multiplyScalar(2.4)});
  roverGroup.add(
   new THREE.Mesh(new THREE.BoxGeometry(3.8,1.5,6.4),bodyMat),
   new THREE.Mesh(new THREE.BoxGeometry(4.2,.8,6.8),darkMat),
   new THREE.Mesh(new THREE.CylinderGeometry(.25,.28,3.6,6).rotateX(Math.PI/2).translate(0,1.65,2.2),glowMat)
  );
  roverGroup.children[0].position.y=1.6;roverGroup.children[1].position.y=.8;
  roverGroup.traverse(o=>{if(o.isMesh){o.castShadow=shadow>0;o.receiveShadow=shadow>0;}});}
 scene.add(roverGroup);

 // The Hush Refractor Tower (monumental crystalline spire with counter-rotating prism rings).
 const towerGroup=new THREE.Group();towerGroup.visible=false;
 const towerRings=[];
 {const crystal=new THREE.MeshStandardMaterial({color:"#b4ccff",emissive:"#5646d4",emissiveIntensity:.75,metalness:.85,roughness:.08,flatShading:true});
  const crown=new THREE.MeshBasicMaterial({color:new THREE.Color("#e8d4ff").multiplyScalar(2.8)});
  const spire=new THREE.Mesh(new THREE.OctahedronGeometry(4.5,0).scale(.9,2.8,.9),crystal);spire.position.y=12;
  const plinth=new THREE.Mesh(new THREE.CylinderGeometry(4.2,6.2,3.4,6),crystal);plinth.position.y=1.7;
  const orb=new THREE.Mesh(new THREE.OctahedronGeometry(2.2,0),crown);orb.position.y=24.5;
  towerGroup.add(plinth,spire,orb);
  for(let i=0;i<2;i++){
   const ring=new THREE.Mesh(new THREE.TorusGeometry(6.8+i*2.2,.28,6,24),crown);
   ring.position.y=16+i*3.2;ring.rotation.x=Math.PI/2+(i?.35:-.35);towerGroup.add(ring);towerRings.push(ring);
  }}
 scene.add(towerGroup);

 // Live battle weapon tracers (cyan Starherd bolts + crooked violet-ice Hush refracting lances).
 const tracerGeo=new THREE.CylinderGeometry(.22,.22,1,5,1,true).rotateX(Math.PI/2);
 const tracerMesh=new THREE.InstancedMesh(tracerGeo,new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.92,blending:THREE.AdditiveBlending,depthWrite:false}),MAX_TRACERS);
 tracerMesh.count=0;tracerMesh.visible=false;tracerMesh.frustumCulled=false;tracerMesh.setColorAt(0,new THREE.Color("#7debe8"));scene.add(tracerMesh);

 // Melee clash sparks & charging bull dust particles.
 const sparkPos=new Float32Array(MAX_SPARKS*3),sparkCol=new Float32Array(MAX_SPARKS*3),sparkGeo=new THREE.BufferGeometry();
 sparkGeo.setAttribute("position",new THREE.BufferAttribute(sparkPos,3));sparkGeo.setAttribute("color",new THREE.BufferAttribute(sparkCol,3));
 const sparks=new THREE.Points(sparkGeo,new THREE.PointsMaterial({size:3.2,map:glowTexture(),vertexColors:true,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false}));
 sparks.visible=false;sparks.frustumCulled=false;scene.add(sparks);

 // Selection rings, facing chevrons, and order waypoint lines.
 const ringGeo=new THREE.RingGeometry(.91,1,36).rotateX(-Math.PI/2);
 const unitRings=new THREE.InstancedMesh(ringGeo,new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.68,side:THREE.DoubleSide,depthWrite:false}),16);
 unitRings.count=0;unitRings.visible=false;unitRings.frustumCulled=false;unitRings.setColorAt(0,new THREE.Color("#7debe8"));scene.add(unitRings);

 const orderLineGeo=new THREE.BufferGeometry(),orderPos=new Float32Array(40*3),orderCol=new Float32Array(40*3);
 orderLineGeo.setAttribute("position",new THREE.BufferAttribute(orderPos,3));orderLineGeo.setAttribute("color",new THREE.BufferAttribute(orderCol,3));
 const orderLines=new THREE.LineSegments(orderLineGeo,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.72,depthWrite:false}));
 orderLines.frustumCulled=false;orderLines.visible=false;scene.add(orderLines);

 // Formation drag preview bar on the ground.
 const dragMesh=new THREE.Mesh(new THREE.PlaneGeometry(1,2.2).rotateX(-Math.PI/2),
  new THREE.MeshBasicMaterial({color:new THREE.Color("#7debe8").multiplyScalar(1.35),transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false}));
 dragMesh.visible=false;scene.add(dragMesh);

 // Central valley beacon (crisp thin ring + spire).
 const beaconGroup=new THREE.Group();
 const beaconMat=new THREE.MeshBasicMaterial({color:new THREE.Color("#7debe8").multiplyScalar(1.25),transparent:true,opacity:.48,side:THREE.DoubleSide,depthWrite:false});
 const beaconRing=new THREE.Mesh(new THREE.RingGeometry(FIELD.beacon.r-1.0,FIELD.beacon.r,72).rotateX(-Math.PI/2),beaconMat);
 const beaconMast=new THREE.Mesh(new THREE.CylinderGeometry(.55,.85,18,8),new THREE.MeshStandardMaterial({color:"#404a58",metalness:.65,roughness:.35}));
 beaconMast.position.y=9;
 const beaconLamp=new THREE.Mesh(new THREE.OctahedronGeometry(2.1,0),new THREE.MeshBasicMaterial({color:new THREE.Color("#8bf3f0").multiplyScalar(2.0)}));beaconLamp.position.y=19.5;
 const beaconBeam=new THREE.Mesh(new THREE.CylinderGeometry(.45,.9,120,8,1,true).translate(0,60,0),
  new THREE.MeshBasicMaterial({color:new THREE.Color("#7debe8").multiplyScalar(1.4),transparent:true,opacity:.15,blending:THREE.AdditiveBlending,depthWrite:false}));
 beaconGroup.add(beaconRing,beaconMast,beaconLamp,beaconBeam);
 scene.add(beaconGroup);

 // Built per battle: terrain mesh, encircling distant mountain rim, river water plane, woods InstancedMesh.
 const grainTex=terrainGrainTexture();
 let builtKey=null,terrain=null,mountainRim=null,water=null,woods=null,groundData=null;
 const drop=o=>{if(!o)return;scene.remove(o);o.traverse(m=>{if(m.geometry)m.geometry.dispose();if(m.material)m.material.dispose();});};

 function terrainHeight(g,x,z){
  let y=Battle.heightAt(g,x,z);
  // Carve a shallow river trough except across the ford causeway.
  const rz=Math.abs(z-g.river.z),rw=g.river.w*.65;
  if(rz<rw){
   const ford=Math.abs(x-g.river.ford.x)<g.river.ford.w*.52;
   const depth=(1-rz/rw)*(ford?.2:2.6);
   y-=depth;
  }
  return y;
 }

 function buildField(b,sys){
  drop(terrain);drop(mountainRim);drop(water);drop(woods);terrain=mountainRim=water=woods=null;
  const g=b.ground;groundData=g;
  const biome=surfaceBiome(sys||{id:"valley",world:{hue:145,pattern:2},core:false,port:false,storm:{level:2}});
  const star=new THREE.Color(sys&&sys.star?sys.star.colour:"#fff4dc");
  const sunDir=new THREE.Vector3(.58,.46,-.67).normalize();
  const horizon=new THREE.Color(biome.horizon).lerp(star,.14),zenith=new THREE.Color(biome.zenith);
  skyMat.uniforms.horizon.value.copy(horizon);skyMat.uniforms.zenith.value.copy(zenith);
  skyMat.uniforms.sunColour.value.copy(star);skyMat.uniforms.sunGlow.value.set(biome.sunGlow).lerp(star,.3);
  skyMat.uniforms.sunDir.value.copy(sunDir);
  scene.fog.color.set(biome.fog).lerp(horizon,.5);scene.fog.near=280;scene.fog.far=980;
  sun.color.copy(star).lerp(new THREE.Color("#fffaf0"),.35);sun.position.copy(sunDir).multiplyScalar(360);
  skyLight.color.copy(zenith).lerp(horizon,.5);skyLight.groundColor.set(biome.base).multiplyScalar(.8);

  const W=FIELD.half*2+160,L=FIELD.length+160,segX=quality==="high"?104:quality==="phone"?76:56,segZ=quality==="high"?124:quality==="phone"?92:68;
  const geo=new THREE.PlaneGeometry(W,L,segX,segZ);geo.rotateX(-Math.PI/2);
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,terrainHeight(g,p.getX(i),p.getZ(i)));
  geo.computeVertexNormals();
  const nor=geo.attributes.normal,cols=new Float32Array(p.count*3),c=new THREE.Color();
  const base=new THREE.Color(biome.base),drift=new THREE.Color(biome.drift),rock=new THREE.Color(biome.rock),
   high=new THREE.Color(biome.high),woodCol=new THREE.Color(biome.propA).lerp(base,.45),
   bankCol=new THREE.Color("#3b4440").lerp(rock,.45),fordCol=new THREE.Color("#b4aa94");
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),up=nor.getY(i),steep=Math.max(0,Math.min(1,(1-up)/.24));
   const patch=.5+.5*Math.sin(x*.04+Math.cos(z*.035)*1.5)*Math.cos(z*.03-x*.02);
   c.copy(base).lerp(drift,patch*.48).lerp(rock,steep*.82).lerp(high,Math.max(0,Math.min(1,(y-14)/18))*.55);
   if(g.woods.some(w=>Math.hypot(x-w.x,z-w.z)<w.r*1.05))c.lerp(woodCol,.45);
   const rz=Math.abs(z-g.river.z);
   if(rz<g.river.w*.9){
    const onFord=Math.abs(x-g.river.ford.x)<g.river.ford.w*.5;
    c.lerp(onFord?fordCol:bankCol,Math.max(0,1-rz/(g.river.w*.9))*.85);
   }
   cols.set([c.r,c.g,c.b],i*3);
  }
  geo.setAttribute("color",new THREE.BufferAttribute(cols,3));
  terrain=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,map:grainTex,roughness:Math.max(.9,biome.roughness),metalness:0}));
  terrain.receiveShadow=shadow>0;scene.add(terrain);

  // Encircling valley mountain range & distant apron so the horizon never ends in a flat plane edge!
  const rimSegA=112,rimSegR=12,rimGeo=new THREE.RingGeometry(275,980,rimSegA,rimSegR);rimGeo.rotateX(-Math.PI/2);
  const rp=rimGeo.attributes.position,rCols=new Float32Array(rp.count*3);
  for(let i=0;i<rp.count;i++){
   const x=rp.getX(i),z=rp.getZ(i),d=Math.hypot(x,z),ang=Math.atan2(z,x);
   const tR=Math.max(0,Math.min(1,(d-300)/440));
   const ridge=Math.abs(Math.sin(ang*7+g.seed*.01))*44+Math.abs(Math.cos(ang*13-g.seed*.02))*30+Math.sin(ang*3+1.2)*20+Math.sin(d*.028)*10;
   const h=tR<.05?-2:Math.pow(tR,1.35)*(34+ridge)+Math.max(0,d-740)*.04;
   rp.setY(i,h);
   c.copy(base).lerp(rock,Math.min(1,tR*1.15)).lerp(high,Math.max(0,Math.min(1,(h-46)/52))*.75);
   rCols.set([c.r,c.g,c.b],i*3);
  }
  rimGeo.computeVertexNormals();rimGeo.setAttribute("color",new THREE.BufferAttribute(rCols,3));
  mountainRim=new THREE.Mesh(rimGeo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,metalness:0}));
  scene.add(mountainRim);

  // Alpine river plane along ground.river.z (diffuse-only Lambert so grazing sun never creates a harsh white glare strip).
  const wGeo=new THREE.PlaneGeometry(W,g.river.w*1.08,1,1);wGeo.rotateX(-Math.PI/2);
  water=new THREE.Mesh(wGeo,new THREE.MeshLambertMaterial({color:"#2a78a8",emissive:"#0c2a44",emissiveIntensity:.45,transparent:true,opacity:.86}));
  water.position.set(0,-.75,g.river.z);scene.add(water);

  // Forest trees clustered inside ground.woods (1 draw call!).
  const treeCount=quality==="low"?48:96,rng=World.random(g.seed^0x2545f491);
  const tMat=new THREE.MeshStandardMaterial({color:"#ffffff",roughness:.88,metalness:.02,flatShading:true});
  const tA=new THREE.Color(biome.propA),tB=new THREE.Color(biome.propB),tone=new THREE.Color();
  const placed=[],mtx=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler();
  for(const w of g.woods){
   const per=Math.floor(treeCount/Math.max(1,g.woods.length));
   for(let i=0;i<per;i++){
    const a=rng()*Math.PI*2,r=Math.sqrt(rng())*(w.r-2),x=w.x+Math.cos(a)*r,z=w.z+Math.sin(a)*r;
    if(Math.abs(z-g.river.z)<g.river.w*.8)continue;
    placed.push({x,y:terrainHeight(g,x,z)-.3,z,s:.75+rng()*.7,rot:rng()*Math.PI*2,mix:rng()});
   }
  }
  woods=new THREE.InstancedMesh(treeGeometry(),tMat,Math.max(1,placed.length));
  placed.forEach((o,i)=>{
   mtx.compose(V(o.x,o.y,o.z),q.setFromEuler(e.set(0,o.rot,0)),V(o.s,o.s*(.9+o.mix*.3),o.s));
   woods.setMatrixAt(i,mtx);woods.setColorAt(i,tone.copy(tA).lerp(tB,o.mix));
  });
  woods.count=placed.length;woods.castShadow=false;woods.receiveShadow=shadow>0;scene.add(woods);

  beaconGroup.position.set(FIELD.beacon.x,terrainHeight(g,FIELD.beacon.x,FIELD.beacon.z)+.2,FIELD.beacon.z);
  builtKey=b.seed+":"+(sys?sys.id:"");
 }

 // Camera rig: Commander aerial orbit/pan rig + smooth Drop-In unit-level toggle.
 const camRig={x:0,z:18,dist:235,yaw:0,pitch:.58,dropIn:false,followId:null};
 const camPos=new THREE.Vector3(),camLook=new THREE.Vector3();
 function resetCamera(){Object.assign(camRig,{x:0,z:18,dist:235,yaw:0,pitch:.58,dropIn:false,followId:null});}
 function pan(dx,dz,dt){
  if(camRig.dropIn)return;
  const sp=Math.max(95,camRig.dist*.95)*dt,c=Math.cos(camRig.yaw),s=Math.sin(camRig.yaw);
  camRig.x=Math.max(-FIELD.half,Math.min(FIELD.half,camRig.x+(dx*c+dz*s)*sp));
  camRig.z=Math.max(-FIELD.length/2,Math.min(FIELD.length/2,camRig.z+(-dx*s+dz*c)*sp));
 }
 function zoom(delta){if(!camRig.dropIn)camRig.dist=Math.max(65,Math.min(390,camRig.dist+delta));}
 function rotate(delta){camRig.yaw+=delta;}
 function toggleDropIn(unitId){
  camRig.dropIn=!camRig.dropIn;
  camRig.followId=camRig.dropIn?unitId:null;
  return camRig.dropIn;
 }

 // Ground raycast for mouse/touch click & formation drag orders.
 const raycaster=new THREE.Raycaster(),ndc=new THREE.Vector2();
 function pickGround(clientX,clientY,camera){
  if(!terrain)return null;
  const r=renderer.domElement.getBoundingClientRect();
  ndc.set(((clientX-r.left)/Math.max(1,r.width))*2-1,-((clientY-r.top)/Math.max(1,r.height))*2+1);
  raycaster.setFromCamera(ndc,camera);
  const hits=raycaster.intersectObject(terrain,false);
  if(!hits.length)return null;
  const pt=hits[0].point;
  return {x:Math.max(-FIELD.half,Math.min(FIELD.half,pt.x)),y:pt.y,z:Math.max(-FIELD.length/2,Math.min(FIELD.length/2,pt.z))};
 }

 // Scratch vectors/matrices for zero-GC per-frame updates.
 const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),p3=new THREE.Vector3(),s3=new THREE.Vector3(),
  a3=new THREE.Vector3(),b3=new THREE.Vector3(),dir3=new THREE.Vector3(),Z=new THREE.Vector3(0,0,1),
  COL_STAR=new THREE.Color("#68e2e0").multiplyScalar(1.1),COL_SEL=new THREE.Color("#4ee888").multiplyScalar(1.22),
  COL_HUSH=new THREE.Color("#b58cff").multiplyScalar(1.15),COL_WARN=new THREE.Color("#ffb35c").multiplyScalar(1.3),
  COL_ROUT=new THREE.Color("#ff5c5c").multiplyScalar(1.35),COL_BEAM_STAR=new THREE.Color("#2cf0ff").multiplyScalar(2.6),
  COL_BEAM_HUSH=new THREE.Color("#c06eff").multiplyScalar(2.6);

 const projV=new THREE.Vector3();
 function projectPoint(p,camera){
  const r=renderer.domElement.getBoundingClientRect();
  projV.set(p.x,p.y,p.z).project(camera);
  return {x:(projV.x+1)/2*r.width,y:(1-projV.y)/2*r.height,visible:projV.z<1&&projV.z>-1&&Math.abs(projV.x)<1.08&&Math.abs(projV.y)<1.08};
 }

 function frame(battleState,sys,camera,t,dt,{selected=[],drag=null}={}){
  if(!battleState)return null;
  const key=battleState.seed+":"+(sys?sys.id:"");
  if(builtKey!==key)buildField(battleState,sys);
  const g=battleState.ground,units=battleState.units;

  // Position camera: either Commander aerial view or low Drop-In view behind the chosen unit.
  let follow=camRig.dropIn?(units.find(u=>u.id===camRig.followId&&u.state!=="gone")||units.find(u=>u.side==="starherd"&&u.state!=="gone")):null;
  if(camRig.dropIn&&!follow){camRig.dropIn=false;camRig.followId=null;}
  if(follow){
   const fy=terrainHeight(g,follow.x,follow.z),fx=Math.sin(follow.facing),fz=Math.cos(follow.facing);
   camPos.set(follow.x-fx*26,fy+12,follow.z-fz*26);
   camLook.set(follow.x+fx*24,fy+4,follow.z+fz*24);
  }else{
   const cy=terrainHeight(g,camRig.x,camRig.z);
   const hDist=Math.cos(camRig.pitch)*camRig.dist,vDist=Math.sin(camRig.pitch)*camRig.dist;
   camPos.set(camRig.x+Math.sin(camRig.yaw)*hDist,cy+vDist,camRig.z+Math.cos(camRig.yaw)*hDist);
   camLook.set(camRig.x,cy+4,camRig.z);
  }
  camera.position.lerp(camPos,still||dt<=0?1:Math.min(1,dt*9));
  camera.lookAt(camLook);camera.updateMatrixWorld();
  dome.position.copy(camera.position);

  // Beacon colour reflects whoever holds the valley centre.
  let starOn=0,hushOn=0;
  for(const u of units){
   if(u.state==="gone"||u.state==="routing")continue;
   if(Math.hypot(u.x-FIELD.beacon.x,u.z-FIELD.beacon.z)<=FIELD.beacon.r){if(u.side==="starherd")starOn+=u.men;else hushOn+=u.men;}
  }
  const bCol=hushOn>starOn?COL_HUSH:COL_STAR;
  beaconMat.color.copy(bCol);beaconBeam.material.color.copy(bCol);
  if(!still)beaconLamp.rotation.y=t*1.4;

  // Populate instanced soldiers, bulls, walkers, lancers, rover, tower, selection rings, tracers & melee sparks.
  let nMil=0,nHev=0,nBul=0,nWlk=0,nLan=0,nRings=0,nTracers=0,nSparks=0,nLines=0;
  let roverShown=false,towerShown=false;
  const selSet=new Set(selected);

  const pushTracer=(a,b,rad,col)=>{
   if(nTracers>=MAX_TRACERS)return;
   dir3.subVectors(b,a);const d=dir3.length();if(d<.5)return;
   dir3.divideScalar(d);q.setFromUnitVectors(Z,dir3);
   p3.addVectors(a,b).multiplyScalar(.5);
   tracerMesh.setMatrixAt(nTracers,m.compose(p3,q,s3.set(rad,rad,d)));
   tracerMesh.setColorAt(nTracers++,col);
  };

  for(const u of units){
   if(u.state==="gone")continue;
   const uy=terrainHeight(g,u.x,u.z),fx=Math.sin(u.facing),fz=Math.cos(u.facing),rx=fz,rz=-fx;
   const isSel=selSet.has(u.id);

   // Ground selection / status ring under each unit.
   if(nRings<16){
    const rScale=Math.max(6,u.frontage*.56);
    const col=isSel?COL_SEL:u.state==="routing"?COL_ROUT:u.state==="wavering"?COL_WARN:u.side==="starherd"?COL_STAR:COL_HUSH;
    unitRings.setMatrixAt(nRings,m.compose(p3.set(u.x,uy+.35,u.z),q.identity(),s3.setScalar(rScale)));
    unitRings.setColorAt(nRings++,col);
   }

   // Order line for Starherd units moving/attacking/charging.
   if(u.side==="starherd"&&nLines<18&&u.order){
    let gx=null,gz=null,col=COL_STAR;
    if(u.order.kind==="move"){gx=u.order.x;gz=u.order.z;col=isSel?COL_SEL:COL_STAR;}
    else if((u.order.kind==="attack"||u.order.kind==="charge")&&u.order.target){
     const tgt=units.find(o=>o.id===u.order.target&&o.state!=="gone");
     if(tgt){gx=tgt.x;gz=tgt.z;col=u.order.kind==="charge"?COL_WARN:COL_HUSH;}
    }
    if(gx!==null){
     const gy=terrainHeight(g,gx,gz),o=nLines*6;
     orderPos[o]=u.x;orderPos[o+1]=uy+1.8;orderPos[o+2]=u.z;
     orderPos[o+3]=gx;orderPos[o+4]=gy+1.8;orderPos[o+5]=gz;
     orderCol[o]=col.r;orderCol[o+1]=col.g;orderCol[o+2]=col.b;
     orderCol[o+3]=col.r;orderCol[o+4]=col.g;orderCol[o+5]=col.b;
     nLines++;
    }
   }

   // Place vehicles/structures or formation ranks of individual models.
   if(u.kind==="rover"){
    roverShown=true;roverGroup.position.set(u.x,uy+.15,u.z);roverGroup.rotation.set(0,u.facing,0);
   }else if(u.kind==="tower"){
    towerShown=true;towerGroup.position.set(u.x,uy,u.z);
    if(!still)towerRings.forEach((rg,idx)=>{rg.rotation.z=t*(idx?-.8:.6);});
   }else{
    const cols=u.kind==="bulls"?6:u.kind==="heavy"||u.kind==="lancers"?5:8;
    const rows=Math.max(1,Math.ceil(u.men/cols));
    const stepX=u.frontage/Math.max(1,Math.min(cols,u.men)),stepZ=u.kind==="bulls"?4.4:3.2;
    const strideRate=u.charging?14:u.order.kind==="hold"&&!u.engaged?0:7;
    for(let i=0;i<u.men;i++){
     const col=i%cols,row=Math.floor(i/cols),rowLen=Math.min(cols,u.men-row*cols);
     const ox=(col-(rowLen-1)/2)*stepX,oz=(row-(rows-1)/2)*-stepZ;
     const sx=u.x+rx*ox+fx*oz,sz=u.z+rz*ox+fz*oz;
     const bob=still||strideRate===0?0:Math.abs(Math.sin(t*strideRate+i*1.3))*(u.kind==="bulls"?.95:.32);
     const sy=terrainHeight(g,sx,sz)+bob;
     q.setFromEuler(e.set(u.charging?.18:0,u.facing,0,"YXZ"));
     m.compose(p3.set(sx,sy,sz),q,s3.setScalar(u.kind==="bulls"?1.35:1.25));
     if(u.kind==="militia"&&nMil<MAX_SOLDIERS)militiaMesh.setMatrixAt(nMil++,m);
     else if(u.kind==="heavy"&&nHev<MAX_HEAVY)heavyMesh.setMatrixAt(nHev++,m);
     else if(u.kind==="bulls"&&nBul<MAX_BULLS)bullMesh.setMatrixAt(nBul++,m);
     else if(u.kind==="walkers"&&nWlk<MAX_WALKERS)walkerMesh.setMatrixAt(nWlk++,m);
     else if(u.kind==="lancers"&&nLan<MAX_LANCERS)lancerMesh.setMatrixAt(nLan++,m);
    }
   }

   // Animated weapon volleys for ranged units firing at enemies in range!
   const k=KINDS[u.kind];
   if(k&&k.range>0&&u.state!=="routing"&&!u.engaged){
    let best=null,bd=Infinity;
    for(const o of units){
     if(o.side===u.side||o.state==="gone"||o.engaged)continue;
     const d=Math.hypot(o.x-u.x,o.z-u.z);if(d<=k.range*1.25&&d<bd){bd=d;best=o;}
    }
    if(best){
     const shots=u.kind==="tower"?1:u.kind==="rover"?2:3;
     for(let s=0;s<shots;s++){
      const cyc=(t*2.1+(u.x*.07)+s*.33)%1;
      if(u.side==="hush"){
       // Crooked two-segment refracting light lance for Hush lancers & tower!
       if(cyc<.52||still){
        const sy=uy+(u.kind==="tower"?24:3.2),ty=terrainHeight(g,best.x,best.z)+2;
        a3.set(u.x+(s-1)*3,sy,u.z);
        const mx=(u.x+best.x)*.5+Math.sin(t*1.5+s*2)*11,mz=(u.z+best.z)*.5+Math.cos(t*1.5+s*2)*11;
        b3.set(mx,Math.max(sy,ty)+9,mz);
        pushTracer(a3,b3,u.kind==="tower"?2.6:1.45,COL_BEAM_HUSH);
        a3.set(best.x+(s-1)*2.5,ty,best.z);
        pushTracer(b3,a3,u.kind==="tower"?2.2:1.25,COL_BEAM_HUSH);
       }
      }else{
       // High-velocity cyan plasma streaks for Starherd militia, heavy weapons & rover!
       const p0=cyc,p1=Math.min(1,cyc+.22),sy=uy+2.4,ty=terrainHeight(g,best.x,best.z)+2;
       const ox=(s-1)*3.2;
       a3.set(u.x+ox+(best.x-u.x)*p0,sy+(ty-sy)*p0,u.z+(best.z-u.z)*p0);
       b3.set(u.x+ox+(best.x-u.x)*p1,sy+(ty-sy)*p1,u.z+(best.z-u.z)*p1);
       pushTracer(a3,b3,u.kind==="heavy"?1.7:1.25,COL_BEAM_STAR);
      }
     }
    }
   }

   // Melee clash sparks & bull charge dust!
   if(!still&&(u.engaged||u.charging)){
    const burst=u.engaged?8:5;
    for(let i=0;i<burst&&nSparks<MAX_SPARKS;i++){
     const ph=(t*3.5+i*1.7+u.x*.1)%1,ang=i*2.3+t*4;
     const spx=u.x+Math.cos(ang)*ph*(u.engaged?9:6),spz=u.z+Math.sin(ang)*ph*(u.engaged?9:6);
     const spy=uy+1+ph*(u.engaged?6:3.5),o=nSparks*3;
     sparkPos[o]=spx;sparkPos[o+1]=spy;sparkPos[o+2]=spz;
     if(u.engaged){const c=i%2?COL_BEAM_STAR:COL_BEAM_HUSH;sparkCol[o]=c.r*(1-ph);sparkCol[o+1]=c.g*(1-ph);sparkCol[o+2]=c.b*(1-ph);}
     else{sparkCol[o]=.85*(1-ph);sparkCol[o+1]=.74*(1-ph);sparkCol[o+2]=.52*(1-ph);}
     nSparks++;
    }
   }
  }

  roverGroup.visible=roverShown;towerGroup.visible=towerShown;
  for(const [mesh,cnt] of [[militiaMesh,nMil],[heavyMesh,nHev],[bullMesh,nBul],[walkerMesh,nWlk],[lancerMesh,nLan]]){
   mesh.count=cnt;mesh.visible=cnt>0;mesh.instanceMatrix.needsUpdate=true;
  }
  unitRings.count=nRings;unitRings.visible=nRings>0;unitRings.instanceMatrix.needsUpdate=true;if(unitRings.instanceColor)unitRings.instanceColor.needsUpdate=true;
  tracerMesh.count=nTracers;tracerMesh.visible=nTracers>0;tracerMesh.instanceMatrix.needsUpdate=true;if(tracerMesh.instanceColor)tracerMesh.instanceColor.needsUpdate=true;
  orderLines.visible=nLines>0;orderLineGeo.setDrawRange(0,nLines*2);orderLineGeo.attributes.position.needsUpdate=true;orderLineGeo.attributes.color.needsUpdate=true;
  sparks.visible=nSparks>0;sparkGeo.setDrawRange(0,nSparks);sparkGeo.attributes.position.needsUpdate=true;sparkGeo.attributes.color.needsUpdate=true;

  // Formation drag preview bar on terrain.
  if(drag&&drag.from&&drag.to){
   const dx=drag.to.x-drag.from.x,dz=drag.to.z-drag.from.z,w=Math.max(12,Math.min(54,Math.hypot(dx,dz)));
   const mx=(drag.from.x+drag.to.x)*.5,mz=(drag.from.z+drag.to.z)*.5;
   dragMesh.visible=true;dragMesh.position.set(mx,terrainHeight(g,mx,mz)+.6,mz);
   dragMesh.rotation.y=Math.atan2(-dz,dx);dragMesh.scale.set(w,1,1);
  }else dragMesh.visible=false;

  // Return projected screen positions for crisp HTML unit morale/count banners!
  const banners=units.filter(u=>u.state!=="gone").map(u=>{
   const uy=terrainHeight(g,u.x,u.z)+(u.kind==="tower"?28:u.kind==="rover"?7:6.5);
   const pt=projectPoint({x:u.x,y:uy,z:u.z},camera);
   return {id:u.id,side:u.side,kind:u.kind,name:KINDS[u.kind]?.name||u.kind,men:u.men,start:u.start,morale:Math.round(u.morale),
    maxMorale:KINDS[u.kind]?.morale||100,state:u.state,order:u.order.kind,engaged:!!u.engaged,selected:selSet.has(u.id),...pt};
  });
  return {dropIn:camRig.dropIn,soldiers:nMil+nHev+nBul+nWlk+nLan+(roverShown?1:0)+(towerShown?1:0),tracers:nTracers,banners,
   beacon:hushOn>starOn?"hush":starOn>0?"starherd":"contested"};
 }

 return {scene,frame,pan,zoom,rotate,toggleDropIn,resetCamera,pickGround,get dropIn(){return camRig.dropIn;}};
}
