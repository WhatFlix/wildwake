// Battles on a world, part 2 (docs/BATTLES.md, "Seeing the battle"): the valley and the two armies, drawn in 3D, seen
// through the commander's camera (static/keys/battle_view.js). Nothing here decides anything: the rules are
// static/keys/battle.js, and this draws their state.
// - The valley: its hills, the river and its ford, the woods, and the beacon's ring in the middle.
// - The Starherd: militia and a heavy weapons team as soldiers in ranks, freed bulls, and the rover. Sand and sea-teal.
// - The Hush: shard-walkers and lancers as splinters of pale glass, and the refractor tower. Glass and violet.
// - Each unit has a banner over it in its side's colour: steady, it flies full; wavering, it dips and turns sand; routed,
//   it's down and red-violet. So a unit's state reads by height and shape as well as colour.
// - Fire shows as a short line of light from a unit that's shooting to its target.
// Every soldier is one instance of a few shared shapes, so a whole battle is a handful of draw calls. With reduced
// motion nothing bobs or flickers: soldiers and banners stand still, and fire shows as a steady line.
import * as THREE from "../vendor/three.module.min.js";
const Battle=window.SebKeysBattle,View=window.SebKeysBattleView;
const F=Battle.FIELD,KINDS=Battle.KINDS;
const SIDE={starherd:{body:"#d9c9a3",trim:"#5fe3f0",banner:"#5fe3f0"},hush:{body:"#cfeaf2",trim:"#b08cff",banner:"#b08cff"}};
const STATE_TINT={formed:null,wavering:"#d8b26a",routing:"#c2569b"};
const MOST={militia:48,heavy:20,bulls:28,rover:2,walkers:56,lancers:24,tower:2};

export function createBattleScene(canvas,{still=false}={}){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:"high-performance"});
 renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 renderer.info.autoReset=false;
 const scene=new THREE.Scene();scene.background=new THREE.Color("#8fb6d6");scene.fog=new THREE.Fog("#a9c4d8",420,1150);
 const camera=new THREE.PerspectiveCamera(View.CAMERA.fov,1,1,2400);
 scene.add(new THREE.HemisphereLight("#cfe4f5","#4a5a3c",1.15));
 const sun=new THREE.DirectionalLight("#fff1d6",2.1);sun.position.set(-220,320,180);scene.add(sun);

 let ground=null,groundGroup=null,heightAt=()=>0;
 // The valley, from the battle's own ground: a grid of heights, greener low down and paler on the hills, darker under
 // the woods, with the river as a strip of water broken by its ford, and the beacon's ring.
 function buildGround(battle){
  if(groundGroup){scene.remove(groundGroup);groundGroup.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}
  ground=battle.state.ground;heightAt=battle.heightAt;groundGroup=new THREE.Group();
  const W=F.half*2+700,L=F.length+700,nx=120,nz=150,geo=new THREE.PlaneGeometry(W,L,nx,nz).rotateX(-Math.PI/2);
  const pos=geo.attributes.position,col=new Float32Array(pos.count*3),low=new THREE.Color("#5d7f45"),high=new THREE.Color("#a9ab7c"),wood=new THREE.Color("#33502f"),edge=new THREE.Color("#6f7d5a"),c=new THREE.Color();
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),z=pos.getZ(i),h=heightAt(x,z);pos.setY(i,h);
   c.copy(low).lerp(high,Math.min(1,h/26));
   for(const w of ground.woods){const d=Math.hypot(x-w.x,z-w.z);if(d<w.r+8)c.lerp(wood,Math.min(1,(w.r+8-d)/14)*.75);}
   const out=Math.max(Math.abs(x)-F.half,Math.abs(z)-F.length/2);if(out>0)c.lerp(edge,Math.min(1,out/80));
   col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b;
  }
  geo.setAttribute("color",new THREE.BufferAttribute(col,3));geo.computeVertexNormals();
  groundGroup.add(new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,metalness:0})));
  // The river, a little above the ground so it never flickers against it, and the ford as shallows across it.
  const r=ground.river,water=new THREE.MeshStandardMaterial({color:"#3d7f9a",roughness:.25,metalness:.1,transparent:true,opacity:.88});
  const strip=(x0,x1,mat,lift)=>{if(x1-x0<1)return;const m=new THREE.Mesh(new THREE.PlaneGeometry(x1-x0,r.w).rotateX(-Math.PI/2),mat);m.position.set((x0+x1)/2,lift,r.z);groundGroup.add(m);};
  strip(-W/2,r.ford.x-r.ford.w/2,water,.6);strip(r.ford.x+r.ford.w/2,W/2,water,.6);
  strip(r.ford.x-r.ford.w/2,r.ford.x+r.ford.w/2,new THREE.MeshStandardMaterial({color:"#9bb7a6",roughness:.8,transparent:true,opacity:.8}),.5);
  // The woods: trees scattered through each, the same every time for the same valley.
  const trees=[];let s=(ground.seed^0x9e3779b9)>>>0;const rnd=()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};
  for(const w of ground.woods){const n=Math.round(w.r*w.r/38);for(let i=0;i<n;i++){const a=rnd()*Math.PI*2,d=Math.sqrt(rnd())*w.r;trees.push({x:w.x+Math.cos(a)*d,z:w.z+Math.sin(a)*d,h:7+rnd()*6});}}
  const treeMesh=new THREE.InstancedMesh(new THREE.ConeGeometry(2.6,1,6).translate(0,.5,0),new THREE.MeshStandardMaterial({color:"#2f5a34",roughness:.9,flatShading:true}),Math.max(1,trees.length));
  const m=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),sc=new THREE.Vector3();
  trees.forEach((t,i)=>{treeMesh.setMatrixAt(i,m.compose(p.set(t.x,heightAt(t.x,t.z),t.z),q,sc.set(1,t.h,1)));});
  treeMesh.count=trees.length;groundGroup.add(treeMesh);groundGroup.userData.trees=trees.length;
  // The beacon: a ring on the ground, and a pale column of light at its middle.
  const ring=new THREE.Mesh(new THREE.RingGeometry(F.beacon.r-1.2,F.beacon.r,96).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:"#f2e2b0",transparent:true,opacity:.7}));
  ring.position.set(F.beacon.x,heightAt(F.beacon.x,F.beacon.z)+.8,F.beacon.z);groundGroup.add(ring);
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.9,.9,60,8).translate(0,30,0),new THREE.MeshBasicMaterial({color:"#fff3c8",transparent:true,opacity:.45}));
  beam.position.copy(ring.position);groundGroup.add(beam);
  scene.add(groundGroup);
 }

 // One shared shape for each kind of unit, standing on its feet at the origin and facing +z.
 const box=(w,h,d,y=h/2)=>new THREE.BoxGeometry(w,h,d).translate(0,y,0);
 const SHAPES={
  // Drawn larger than life, as figures on a commander's table are, so a unit reads from high up.
  militia:box(1.3,3.2,1),heavy:box(1.8,2.9,1.6),
  bulls:box(2.2,2.6,3.3),rover:box(4.6,2.6,7,1.8),
  walkers:new THREE.OctahedronGeometry(1,0).scale(.95,2.2,.95).translate(0,2.2,0),
  lancers:new THREE.OctahedronGeometry(1,0).scale(.6,3.3,.6).translate(0,3.3,0),
  tower:new THREE.OctahedronGeometry(1,0).scale(3.2,13,3.2).translate(0,13,0)};
 const sets={};
 for(const kind of Object.keys(KINDS)){
  const side=SIDE[KINDS[kind].side],glass=KINDS[kind].side==="hush";
  const mat=new THREE.MeshStandardMaterial(glass?{color:side.body,roughness:.12,metalness:.2,emissive:"#2b2350",emissiveIntensity:.5,flatShading:true}:{color:side.body,roughness:.75,metalness:kind==="rover"?.5:.05});
  const mesh=new THREE.InstancedMesh(SHAPES[kind],mat,MOST[kind]);mesh.count=0;mesh.frustumCulled=false;scene.add(mesh);sets[kind]=mesh;
 }
 // Banners: a pole and a flag for each unit.
 const BANNERS=16,poles=new THREE.InstancedMesh(box(.25,1,.25,.5),new THREE.MeshStandardMaterial({color:"#2a2f36",roughness:.6}),BANNERS);
 const flags=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).translate(.5,-.5,0),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),BANNERS);
 for(const mesh of [poles,flags]){mesh.count=0;mesh.frustumCulled=false;scene.add(mesh);}
 // Fire: one line from each unit that's shooting to its target.
 const SHOTS=12,shotPos=new Float32Array(SHOTS*6),shotCol=new Float32Array(SHOTS*6),shotGeo=new THREE.BufferGeometry();
 shotGeo.setAttribute("position",new THREE.BufferAttribute(shotPos,3));shotGeo.setAttribute("color",new THREE.BufferAttribute(shotCol,3));
 const shots=new THREE.LineSegments(shotGeo,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.9}));shots.frustumCulled=false;scene.add(shots);
 // The unit looked at: a ring on the ground round it.
 const chosen=new THREE.Mesh(new THREE.RingGeometry(.92,1,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:"#fff3c8",transparent:true,opacity:.9}));
 chosen.visible=false;scene.add(chosen);
 // The chosen unit's order: a line from it to where it's going, or to whom it's going for.
 const orderGeo=new THREE.BufferGeometry();orderGeo.setAttribute("position",new THREE.BufferAttribute(new Float32Array(6),3));
 const orderLine=new THREE.Line(orderGeo,new THREE.LineBasicMaterial({color:"#fff3c8",transparent:true,opacity:.85}));orderLine.frustumCulled=false;orderLine.visible=false;scene.add(orderLine);
 const orderEnd=new THREE.Mesh(new THREE.RingGeometry(2.2,3.2,24).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:"#fff3c8",transparent:true,opacity:.85}));orderEnd.visible=false;scene.add(orderEnd);
 // The mark at the middle of the view, for the keyboard and a controller: where Enter or × points.
 const markRing=new THREE.Mesh(new THREE.RingGeometry(.82,1,32).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:"#5fe3f0",transparent:true,opacity:.95}));
 const markDot=new THREE.Mesh(new THREE.CircleGeometry(.16,16).rotateX(-Math.PI/2),markRing.material);markRing.add(markDot);markRing.visible=false;scene.add(markRing);

 const m4=new THREE.Matrix4(),pos=new THREE.Vector3(),quat=new THREE.Quaternion(),size=new THREE.Vector3(1,1,1),UP=new THREE.Vector3(0,1,0),tint=new THREE.Color(),white=new THREE.Color("#ffffff");
 let drawn={soldiers:0,units:0,banners:0,shots:0,byKind:{}};
 const range=u=>KINDS[u.kind].range;
 // `places` (View.createPlaces) says where each unit is drawn between two steps of the rules.
 function draw(battle,cam,{places,time=0,selected=null,mark=false}){
  if(battle.state.ground!==ground)buildGround(battle);
  const units=battle.state.units.map(places.at),counts={};for(const k of Object.keys(sets))counts[k]=0;
  let banners=0,soldiers=0,shown=0,nShots=0;
  for(const u of units){
   if(u.state==="gone")continue;shown++;
   const set=sets[u.kind],state=STATE_TINT[u.state]||null;
   for(const [i,s] of View.soldiers(u,heightAt).entries()){
    if(counts[u.kind]>=MOST[u.kind])break;
    // A step in time with the march: a small bob, each soldier a little out of step with the next.
    const bob=still||!u.marching?0:Math.abs(Math.sin(time*7+i*1.7))*.22;
    set.setMatrixAt(counts[u.kind],m4.compose(pos.set(s.x,s.y+bob,s.z),quat.setFromAxisAngle(UP,u.facing),size.set(1,1,1)));
    set.setColorAt(counts[u.kind],state?tint.set(state):white);counts[u.kind]++;soldiers++;
   }
   // The banner stands behind the middle of the front rank: full height when steady, dipped when wavering, down when
   // routed. The flag streams to the unit's left as it's seen from behind.
   if(banners<BANNERS){
    const height=(u.kind==="tower"?30:u.kind==="rover"?9:8)*(u.state==="routing"?.45:u.state==="wavering"?.75:1),y=heightAt(u.x,u.z);
    poles.setMatrixAt(banners,m4.compose(pos.set(u.x,y,u.z),quat.identity(),size.set(1,height,1)));
    const sway=still?0:Math.sin(time*2.4+banners)*.12;
    flags.setMatrixAt(banners,m4.compose(pos.set(u.x,y+height,u.z),quat.setFromAxisAngle(UP,cam.state.yaw+sway),size.set(5,u.state==="routing"?1.6:3,1)));
    flags.setColorAt(banners,tint.set(state||SIDE[u.side].banner));banners++;
   }
   // A unit that can shoot and has a target in reach, and isn't hand to hand, is firing: a line of light to its target,
   // flickering unless motion is reduced.
   if(range(u)>0&&!u.engaged&&u.state!=="routing"&&nShots<SHOTS){
    let t=null,td=Infinity;for(const e of units){if(e.side===u.side||e.state==="gone")continue;const d=Math.hypot(e.x-u.x,e.z-u.z);if(d<td){td=d;t=e;}}
    if(t&&td<=range(u)*1.05&&(still||Math.sin(time*23+nShots*2.1)>-.2)){
     const o=nShots*6,c=tint.set(SIDE[u.side].trim),lift=u.kind==="tower"?22:2;
     shotPos[o]=u.x;shotPos[o+1]=heightAt(u.x,u.z)+lift;shotPos[o+2]=u.z;shotPos[o+3]=t.x;shotPos[o+4]=heightAt(t.x,t.z)+1.5;shotPos[o+5]=t.z;
     for(let k=0;k<2;k++){shotCol[o+k*3]=c.r;shotCol[o+k*3+1]=c.g;shotCol[o+k*3+2]=c.b;}nShots++;
    }
   }
  }
  for(const k of Object.keys(sets)){const s=sets[k];s.count=counts[k];s.instanceMatrix.needsUpdate=true;if(s.instanceColor)s.instanceColor.needsUpdate=true;}
  poles.count=flags.count=banners;poles.instanceMatrix.needsUpdate=flags.instanceMatrix.needsUpdate=true;if(flags.instanceColor)flags.instanceColor.needsUpdate=true;
  shotGeo.setDrawRange(0,nShots*2);shotGeo.attributes.position.needsUpdate=shotGeo.attributes.color.needsUpdate=true;shots.visible=nShots>0;
  const sel=selected&&units.find(u=>u.id===selected&&u.state!=="gone");chosen.visible=!!sel;
  if(sel){const f=View.footprint(sel),r=Math.max(f.half,f.depth*.6)+3;chosen.position.set(sel.x-Math.sin(sel.facing)*f.depth*.35,heightAt(sel.x,sel.z)+.9,sel.z-Math.cos(sel.facing)*f.depth*.35);chosen.scale.set(r,1,r);}
  // Where the chosen unit is bound: its march's end, or its target.
  const o=sel&&sel.order,goal=!o?null:o.kind==="move"?o:(o.kind==="attack"||o.kind==="charge")?units.find(u=>u.id===o.target&&u.state!=="gone"):null;
  orderLine.visible=orderEnd.visible=!!goal&&sel.side==="starherd";
  if(orderLine.visible){
   const p=orderGeo.attributes.position;p.setXYZ(0,sel.x,heightAt(sel.x,sel.z)+1.2,sel.z);p.setXYZ(1,goal.x,heightAt(goal.x,goal.z)+1.2,goal.z);p.needsUpdate=true;
   orderEnd.position.set(goal.x,heightAt(goal.x,goal.z)+1,goal.z);
  }
  // The mark is sized to the view, so it reads the same near and far.
  markRing.visible=!!mark;
  if(mark){const k=cam.state.dist*.022;markRing.position.set(cam.state.x,heightAt(cam.state.x,cam.state.z)+1.1,cam.state.z);markRing.scale.set(k,1,k);}
  const e=cam.eye(heightAt);camera.position.set(e.x,e.y,e.z);camera.lookAt(e.target.x,e.target.y,e.target.z);
  renderer.info.reset();renderer.render(scene,camera);
  drawn={soldiers,units:shown,marching:units.filter(u=>u.state!=="gone"&&u.marching).length,banners,shots:nShots,byKind:{...counts},at:units.filter(u=>u.state!=="gone").map(u=>({id:u.id,x:u.x,z:u.z})),
   order:orderLine.visible,mark:markRing.visible,chosen:chosen.visible};
 }
 function resize(){
  const w=canvas.clientWidth||1,h=canvas.clientHeight||1;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
 }
 // The point on the ground under a place on the screen (x and y from 0 to 1 across and down the canvas), or null where
 // the sky is. Stepped along the ray till it goes under the ground, so hills count.
 const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
 function groundAt(x,y){
  ndc.set(x*2-1,1-y*2);camera.updateMatrixWorld();ray.setFromCamera(ndc,camera);
  const o=ray.ray.origin,d=ray.ray.direction;if(d.y>=-1e-4)return null;
  let last=0;
  for(let t=4;t<2400;t+=4){const px=o.x+d.x*t,py=o.y+d.y*t,pz=o.z+d.z*t;if(py<=heightAt(px,pz)){const k=(last+t)/2;return {x:o.x+d.x*k,z:o.z+d.z*k};}last=t;}
  return null;
 }
 // Where a point on the field is on the screen, from 0 to 1 each way, or null when it's behind the camera.
 const v=new THREE.Vector3();
 function screenOf(x,z,lift=0){
  v.set(x,heightAt(x,z)+lift,z).project(camera);if(v.z>1)return null;return {x:(v.x+1)/2,y:(1-v.y)/2};
 }
 const info=()=>({...drawn,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,trees:groundGroup?groundGroup.userData.trees:0,still});
 resize();
 return {draw,resize,groundAt,screenOf,info};
}
