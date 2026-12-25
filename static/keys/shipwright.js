// Starherd's shipwright. Existing KEYS1 designs are manufactured here, not migrated:
// shape, dimensions and paint remain cosmetic. The scene's flames/engines/nozzles
// contract is unchanged. No external models, textures, downloads or render passes.
import * as THREE from "../vendor/three.module.min.js";

const H=()=>globalThis.SebKeysHangar;
const FINISH={
 gloss:{metalness:.65,roughness:.32,clearcoat:.45},
 matte:{metalness:.25,roughness:.78,clearcoat:0},
 metal:{metalness:.9,roughness:.4,clearcoat:.15},
 pearl:{metalness:.4,roughness:.3,clearcoat:.8,iridescence:.25},
 chrome:{metalness:1,roughness:.18,clearcoat:.6}
};
// Weathered spacecraft hull maps: brushed metal alloy grain, panel-to-panel tonal shifts, recessed seams with worn
// paint lips, micro-scratches, rivets, tail heat-scorch and paired bump and roughness maps (zero external assets).
function hullTextures(pattern,base,over){
 if(typeof document==="undefined")return null;
 const N=512,c=document.createElement("canvas"),b=document.createElement("canvas"),r=document.createElement("canvas");
 c.width=c.height=b.width=b.height=r.width=r.height=N;
 const x=c.getContext("2d"),bx=b.getContext("2d"),rx=r.getContext("2d");if(!x||!bx||!rx)return null;
 // Deterministic pseudo-random helper seeded from pattern and colours so every design looks identical every run.
 let seed=2166136261;
 for(const ch of String(pattern+base+over))seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
 const rnd=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;

 // 1. Base coat and chosen livery pattern.
 x.fillStyle=base;x.fillRect(0,0,N,N);x.fillStyle=over;
 if(pattern==="stripe")x.fillRect(224,0,64,N);
 if(pattern==="twin"){x.fillRect(168,0,44,N);x.fillRect(300,0,44,N);}
 if(pattern==="chevron")for(let y=-128;y<N;y+=128){x.beginPath();x.moveTo(0,y);x.lineTo(256,y+96);x.lineTo(N,y);x.lineTo(N,y+40);x.lineTo(256,y+136);x.lineTo(0,y+40);x.fill();}
 if(pattern==="split")x.fillRect(0,0,256,N);
 if(pattern==="checker")for(let i=0;i<8;i++)for(let j=0;j<8;j++)if((i+j)%2)x.fillRect(i*64,j*64,64,64);
 if(pattern==="flame")for(let i=0;i<8;i++){x.beginPath();x.moveTo(i*64,N);x.quadraticCurveTo(i*64+8,300,i*64+32,180+(i%3)*60);x.quadraticCurveTo(i*64+56,300,i*64+64,N);x.fill();}
 if(pattern==="dots")for(let i=0;i<8;i++)for(let j=0;j<8;j++){x.beginPath();x.arc(i*64+32,j*64+32,14,0,Math.PI*2);x.fill();}

 // Neutral height and smooth panel roughness baselines.
 bx.fillStyle="#808080";bx.fillRect(0,0,N,N);
 rx.fillStyle="#b8b8b8";rx.fillRect(0,0,N,N);

 // 2. Panel-by-panel tonal and roughness variation so individual alloy plates catch light differently.
 const rows=8;
 for(let j=0;j<rows;j++){
  const y=j*(N/rows),h=N/rows,off=(j%2)?64:0;
  for(let xx=-64+off;xx<N;xx+=128){
   const shift=(rnd()-.5)*18;
   x.fillStyle=shift>0?`rgba(255,255,255,${(shift/255).toFixed(3)})`:`rgba(0,0,0,${(-shift/255).toFixed(3)})`;
   x.fillRect(xx+2,y+2,124,h-4);
   const rv=Math.round(168+rnd()*48);
   rx.fillStyle=`rgb(${rv},${rv},${rv})`;rx.fillRect(xx+2,y+2,124,h-4);
  }
 }

 // 3. Fine longitudinal brushed-metal grain.
 for(let i=0;i<420;i++){
  const gx=rnd()*N,gy=rnd()*N,gl=22+rnd()*90,bright=rnd()>.5;
  x.fillStyle=bright?"rgba(240,248,255,.045)":"rgba(0,0,0,.045)";x.fillRect(gx,gy,1.2,gl);
  bx.fillStyle=bright?"rgba(150,150,150,.18)":"rgba(105,105,105,.18)";bx.fillRect(gx,gy,1,gl);
 }

 // 4. Crisp recessed panel seams, metallic edge-wear highlights along panel lips, and rivet rows.
 x.lineWidth=1.6;bx.lineWidth=2.2;rx.lineWidth=2.6;
 for(let j=0;j<=rows;j++){
  const y=j*(N/rows),off=(j%2)?64:0;
  x.strokeStyle="rgba(0,0,0,.32)";x.beginPath();x.moveTo(0,y);x.lineTo(N,y);x.stroke();
  x.strokeStyle="rgba(235,244,255,.16)";x.beginPath();x.moveTo(0,y+2);x.lineTo(N,y+2);x.stroke();
  bx.strokeStyle="#323232";bx.beginPath();bx.moveTo(0,y);bx.lineTo(N,y);bx.stroke();
  rx.strokeStyle="#ededed";rx.beginPath();rx.moveTo(0,y);rx.lineTo(N,y);rx.stroke();
  if(j===rows)continue;
  for(let xx=off;xx<N;xx+=128){
   x.strokeStyle="rgba(0,0,0,.28)";x.strokeRect(xx+1,y+1,126,N/rows-2);
   x.strokeStyle="rgba(230,240,250,.13)";x.strokeRect(xx+3,y+3,122,N/rows-6);
   bx.strokeStyle="#3a3a3a";bx.strokeRect(xx+1,y+1,126,N/rows-2);
   rx.strokeStyle="#e4e4e4";rx.strokeRect(xx+1,y+1,126,N/rows-2);
   // Fastener rivet rows near panel corners.
   x.fillStyle="rgba(225,235,245,.26)";bx.fillStyle="#c0c0c0";
   for(const dx of [10,28,98,116])for(const dy of [9,N/rows-11]){
    x.fillRect(xx+dx,y+dy,2.4,2.4);bx.fillRect(xx+dx,y+dy,2.6,2.6);
   }
  }
 }

 // 5. Subtle micrometeorite scratches and edge scuffs catching metallic glints.
 for(let i=0;i<75;i++){
  const sx=rnd()*N,sy=rnd()*N,ang=(rnd()-.5)*.9,len=8+rnd()*36;
  x.strokeStyle="rgba(235,244,255,.18)";x.lineWidth=1;x.beginPath();x.moveTo(sx,sy);x.lineTo(sx+Math.cos(ang)*len,sy+Math.sin(ang)*len);x.stroke();
  bx.strokeStyle="#505050";bx.lineWidth=1;bx.beginPath();bx.moveTo(sx,sy);bx.lineTo(sx+Math.cos(ang)*len,sy+Math.sin(ang)*len);bx.stroke();
  rx.strokeStyle="#787878";rx.lineWidth=1.2;rx.beginPath();rx.moveTo(sx,sy);rx.lineTo(sx+Math.cos(ang)*len,sy+Math.sin(ang)*len);rx.stroke();
 }

 // 6. Aft heat-scorch and grime gradient near the engine bulkhead (v -> 1).
 const scorch=x.createLinearGradient(0,N*.74,0,N);
 scorch.addColorStop(0,"rgba(12,10,9,0)");scorch.addColorStop(.65,"rgba(18,14,12,.22)");scorch.addColorStop(1,"rgba(10,8,7,.48)");
 x.fillStyle=scorch;x.fillRect(0,N*.74,N,N*.26);
 const rScorch=rx.createLinearGradient(0,N*.76,0,N);
 rScorch.addColorStop(0,"rgba(245,245,245,0)");rScorch.addColorStop(1,"rgba(245,245,245,.65)");
 rx.fillStyle=rScorch;rx.fillRect(0,N*.76,N,N*.24);

 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
 const bumpMap=new THREE.CanvasTexture(b);bumpMap.anisotropy=4;
 const roughnessMap=new THREE.CanvasTexture(r);roughnessMap.anisotropy=4;
 return {map,bumpMap,roughnessMap};
}

// Local aerospace stencil atlas: crisp Starherd service markings and hazard stripes, zero external assets.
function stencilTexture(){
 if(typeof document==="undefined")return null;
 const c=document.createElement("canvas");c.width=256;c.height=128;const x=c.getContext("2d");if(!x)return null;
 x.fillStyle="#1c232b";x.fillRect(0,0,256,128);
 x.strokeStyle="#77838c";x.lineWidth=2;x.strokeRect(3,3,250,122);
 x.fillStyle="#5fe3f0";x.fillRect(14,14,4,26);
 x.fillStyle="#dce5ec";x.font="bold 22px monospace";x.fillText("STARHERD 02",26,35);
 x.fillStyle="#a8b4be";x.font="12px monospace";x.fillText("PRESSURISED · NO STEP",16,60);x.fillText("RCS / SERVICE ACCESS",16,80);
 for(let i=0;i<14;i++){x.fillStyle=i%2?"#1c232b":"#caa86b";x.fillRect(14+i*16,98,16,12);}
 x.fillStyle="#8a96a0";for(const [fx,fy] of [[10,10],[244,10],[10,116],[244,116]])x.fillRect(fx,fy,3,3);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}

// Animated plasma exhaust and heat-shimmer shader (FrontSide closed cone, 1 draw call per thruster, still under reduced motion).
const FLAME_VERTEX=`varying vec3 vPos;varying vec3 vNormal;varying vec3 vView;
void main(){
 vPos=position;
 vec4 mv=modelViewMatrix*vec4(position,1.);
 vNormal=normalize(normalMatrix*normal);
 vView=normalize(-mv.xyz);
 gl_Position=projectionMatrix*mv;
}`;
const FLAME_FRAGMENT=`varying vec3 vPos;varying vec3 vNormal;varying vec3 vView;
uniform vec3 uColour;uniform float uTime;
void main(){
 float along=clamp(-vPos.y/1.6,0.,1.);
 float edge=pow(abs(dot(normalize(vNormal),normalize(vView))),.85);
 // Mach-diamond shock nodes near the nozzle and flowing high-velocity exhaust shimmer.
 float mach=.55+.45*sin(along*28.-uTime*36.);
 float shimmer=.82+.18*sin(along*14.-uTime*22.+vPos.x*18.);
 float core=exp(-along*3.8)*(.65+.55*mach);
 float plume=pow(1.-along,1.55)*shimmer;
 vec3 hot=mix(uColour,vec3(1.,.98,.94),clamp(core*.85+.2,0.,1.));
 float alpha=clamp((plume*.75+core*.65)*edge,0.,1.);
 gl_FragColor=vec4(hot*(1.35+core*1.8)*edge,alpha*.92);
}`;

// Closed octagonal cross-sections along z. Unlike cones, these have shoulders,
// a flat underside, a nose and a full-width engine bulkhead. All units are local.
function loft(sections){
 const pos=[],uv=[],idx=[],ring=8;
 for(const [z,w,h,y=0] of sections)for(let i=0;i<ring;i++){
  const a=Math.PI/8+i*Math.PI/4;pos.push(Math.cos(a)*w,y+Math.sin(a)*h,z);uv.push(i/7,(z-sections[0][0])/(sections.at(-1)[0]-sections[0][0]));
 }
 for(let j=0;j<sections.length-1;j++)for(let i=0;i<ring;i++){
  const a=j*ring+i,b=j*ring+(i+1)%ring,c=a+ring,d=b+ring;idx.push(a,b,c,b,d,c);
 }
 for(const end of [0,sections.length-1]){
  const s=sections[end],centre=pos.length/3;pos.push(0,s[3]||0,s[0]);uv.push(.5,.5);
  for(let i=0;i<ring;i++){const a=end*ring+i,b=end*ring+(i+1)%ring;idx.push(...(end?[centre,a,b]:[centre,b,a]));}
 }
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
function plate(points,depth=.1){
 const s=new THREE.Shape();points.forEach(([x,z],i)=>i?s.lineTo(x,z):s.moveTo(x,z));s.closePath();
 const g=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:Math.min(.025,depth*.22),bevelThickness:Math.min(.025,depth*.22)});
 g.rotateX(Math.PI/2);g.translate(0,depth/2,0);return g;
}
const WINGS={
 swept:s=>[[.18,-.45],[2.8,1.25+(s-.5)*1.3],[2.45,1.75+(s-.5)*1.3],[.2,1.4]],
 delta:s=>[[.18,-1.15],[2.6,1.2+(s-.5)],[2.35,1.65+(s-.5)],[.2,1.65]],
 forward:s=>[[.18,.4],[2.35,-1.25-(s-.5)],[2.65,-.85-(s-.5)],[.2,1.55]],
 box:s=>[[.18,-.2],[2.35,-.2+(s-.5)*.5],[2.5,.1+(s-.5)*.5],[2.5,1.15+(s-.5)*.5],[.18,1.35]],
 bat:s=>[[.18,-.4],[1.2,.1],[2,-.15],[2.8,.65+(s-.5)],[2.6,1.55+(s-.5)],[1.5,1.15],[.18,1.5]]
};
// Batch static parts by material. Hundreds of fasteners must not mean hundreds of
// draw calls. Animated flames, engine material and canopy remain separately usable.
function batch(ship,loose){
 const buckets=new Map();ship.updateMatrixWorld(true);
 for(const m of loose){let list=buckets.get(m.material);if(!list)buckets.set(m.material,list=[]);
  let g=m.geometry.clone();g.applyMatrix4(m.matrix);if(g.index){const old=g;g=g.toNonIndexed();old.dispose();}list.push(g);ship.remove(m);
 }
 for(const [mat,list] of buckets){
  const g=new THREE.BufferGeometry();for(const name of ["position","normal","uv"]){
   const size=name==="uv"?2:3,total=list.reduce((n,v)=>n+v.attributes.position.count*size,0),data=new Float32Array(total);let at=0;
   for(const v of list){const a=v.attributes[name];if(a)data.set(a.array,at);at+=v.attributes.position.count*size;}g.setAttribute(name,new THREE.BufferAttribute(data,size));
  }
  for(const v of list)v.dispose();const m=new THREE.Mesh(g,mat);m.name="manufactured-"+mat.name;ship.add(m);
 }
 const originals=new Set(loose.map(m=>m.geometry));for(const g of originals)g.dispose();
}

// fitted: the attachments fitted (static/keys/parts.js), each drawn on the hull in the same materials, so it costs no
// draw of its own (docs/WILDWAKE.md, "Seen on the ship").
export function buildShip(design,fitted=[]){
 const d=H()?H().tidy(design):design,p=d.paint,{length:L,width:W,height:Y}=d.hull;
 const tex=hullTextures(p.pattern,p.primary,p.secondary),finish=FINISH[p.finish]||FINISH.gloss;
 const material=(name,opts)=>{const m=new THREE.MeshPhysicalMaterial(opts);m.name=name;return m;};
 const hull=material("armour",{color:tex?"#ffffff":p.primary,map:tex?.map||null,bumpMap:tex?.bumpMap||null,bumpScale:.024,
  roughnessMap:tex?.roughnessMap||null,...finish,envMapIntensity:1.25});
 const panel=material("panels",{color:p.secondary,metalness:.62,roughness:.48,clearcoat:.2});
 const dark=material("recess",{color:"#10171e",metalness:.45,roughness:.65});
 const metal=material("titanium",{color:"#697780",metalness:.88,roughness:.36});
 const trim=material("trim",{color:p.trim,metalness:.7,roughness:.45});
 const glass=material("canopy",{color:new THREE.Color(p.canopy).multiplyScalar(.22),metalness:.65,roughness:.12,clearcoat:1,envMapIntensity:2});
 const glow=new THREE.MeshStandardMaterial({color:p.glow,emissive:p.glow,emissiveIntensity:4});glow.name="engine";
 const stencil=material("stencil",{color:"#ffffff",map:stencilTexture(),metalness:.4,roughness:.6});
 const ship=new THREE.Group(),loose=[];
 const add=(geo,mat,at=[0,0,0],rot=[0,0,0],scale=null,merge=true)=>{const m=new THREE.Mesh(geo,mat);m.position.set(...at);m.rotation.set(...rot);if(scale)m.scale.set(...scale);ship.add(m);if(merge)loose.push(m);return m;};
 const box=(size,mat,at,rot)=>add(new THREE.BoxGeometry(...size),mat,at,rot);
 // Each hull is a different engineered silhouette; no free-floating decoration.
 const forms={
  dart:[[-2.45,.12,.13],[-1.2,.55,.28],[.2,.9,.4],[1.5,.8,.33],[2,.65,.28]],
  wedge:[[-2.4,.32,.12],[-.6,1,.32],[.8,1.08,.36],[1.9,.85,.28]],
  needle:[[-2.8,.09,.1],[-1.1,.4,.27],[.8,.55,.34],[2.2,.48,.28]],
  manta:[[-2,.2,.12],[-1.1,1.05,.28],[.3,1.5,.42],[1.6,1.05,.32],[2,.65,.22]],
  keel:[[-2.3,.22,.22],[-1,.65,.48],[1,.82,.5],[2,.65,.4]],
  orb:[[-1.65,.28,.22],[-1.1,.9,.65],[0,1.2,.85],[1.1,.95,.65],[1.65,.55,.35]]
 };
 const sections=forms[d.hull.shape].map(([z,w,h])=>[z*L,w*W,h*Y]);add(loft(sections),hull);
 // Belly keel, service bays, side intakes and segmented dorsal armour.
 add(loft([[-1.4*L,.24*W,.14*Y],[.4*L,.5*W,.2*Y],[1.7*L,.42*W,.15*Y]]),trim,[0,-.28*Y,0]);
 const roof=d.hull.shape==="orb"?.79:d.hull.shape==="keel"?.46:.35;
 for(const side of [-1,1]){
  add(loft([[-.7*L,.18,.14],[.9*L,.22,.16],[1.65*L,.16,.1]]),trim,[side*.62*W,-.02,0]);
  box([.18,.16,1.1*L],dark,[side*.72*W,.13*Y,.48*L]);
  for(let i=0;i<6;i++)box([.24,.035,.065],metal,[side*.72*W,.23*Y,(-.02+i*.16)*L],[0,0,side*.12]);
  for(let i=0;i<3;i++){
   box([.28*W,.04,.34*L],dark,[side*.36*W,roof*Y,(.45+i*.4)*L],[0,0,-side*.14]);
   box([.25*W,.045,.3*L],panel,[side*.36*W,roof*Y+.03,(.45+i*.4)*L],[0,0,-side*.14]);
  }
  // Longitudinal conduits sit inside a protective sill, rather than floating bars.
  box([.085,.1,1.55*L],metal,[side*.59*W,-.15*Y,.45*L]);
  for(let i=0;i<3;i++)box([.14,.15,.06],trim,[side*.59*W,-.15*Y,(-.1+i*.5)*L]);
 }
 // Cockpit recess and armoured sill. Dark faceted glazing replaces the pastel bubble.
 const cockpitZ=-.78*L,cy=(d.hull.shape==="orb"?.63:roof)*Y;
 const cockpit=[[-.82*L,.08*W,.07],[-.32*L,.32*W,.23*Y],[.52*L,.37*W,.25*Y],[.7*L,.28*W,.12]];
 add(loft(cockpit),dark,[0,cy-.015,cockpitZ],[0,0,0],[1.14,1.12,1.07]);
 const canopy=add(loft(cockpit),glass,[0,cy+.025,cockpitZ],[0,0,0],null,false);
 for(const side of [-1,1])box([.045,.055,.89*L],metal,[side*.31*W,cy+.12*Y,cockpitZ+.16*L],[0,-side*.06,0]);
 box([.6*W,.05,.065],trim,[0,cy+.255*Y,cockpitZ+.2*L]);
 for(const side of [-1,1]){
  // Intake lips and dark inner throats give the shoulders mechanical depth.
  add(loft([[-.38*L,.12,.08],[.12*L,.17,.13],[.52*L,.17,.09]]),metal,[side*.55*W,.18*Y,0]);
  add(loft([[-.4*L,.085,.045],[.08*L,.12,.085],[.39*L,.1,.04]]),dark,[side*.55*W,.19*Y,0]);
  box([.27*W,.025,.15*L],stencil,[side*.35*W,roof*Y+.065,.85*L]);
 }
 // Wing sections have thickness, root fairings, inset panels and radiator slots.
 const w=d.wings;
 if(w.shape==="ring"){
  const radius=Math.max(1.5*W,1.85*w.span);
  add(new THREE.TorusGeometry(radius,.13,6,48),hull,[0,0,.6*w.chord],[0,0,0],[1,1+w.dihedral*.3,1]);
  for(const side of [-1,1])box([radius,.16,.42],trim,[side*radius/2,0,.6*w.chord]);
 }else if(w.shape!=="none"){
  const outline=(WINGS[w.shape]||WINGS.swept)(w.sweep);
  for(const side of [-1,1])for(const level of (w.shape==="twin"?[-.25,.25]:[-.08])){
   const pts=outline.map(([x,z])=>[side*x*w.span,z*w.chord]);
   add(plate(pts,.13),hull,[0,level,0],[0,0,side*w.dihedral*.35]);
   const cx=pts.reduce((v,p)=>v+p[0],0)/pts.length,cz=pts.reduce((v,p)=>v+p[1],0)/pts.length;
   const inset=pts.map(([x,z])=>[cx+(x-cx)*.76,cz+(z-cz)*.48]);
   add(plate(inset,.025),panel,[0,level+.085,0],[0,0,side*w.dihedral*.35]);
   // A rooted radiator cassette follows the same tilt as its wing.
   const roll=side*w.dihedral*.35,rx=side*.95*w.span,rz=.7*w.chord;
   const at=(xx,yy,zz)=>[xx*Math.cos(roll)-yy*Math.sin(roll),level+xx*Math.sin(roll)+yy*Math.cos(roll),zz];
   box([.24,.045,.54],dark,at(rx,.09,rz),[0,0,roll]);
   for(let i=0;i<5;i++)box([.2,.025,.025],metal,at(rx,.12,rz-.21+i*.1),[0,0,roll]);
  }
  for(const side of [-1,1]){
   add(loft([[-.65*L,.16,.12],[.6*L,.3,.19],[1.5*L,.22,.12]]),hull,[side*.65*W,-.02,0]);
  }
 }
 // Forward attachments rotate about their local socket, never the ship origin.
 // This keeps an angled aerial or ram attached even on the longest hull.
 const n=d.nose,nz=sections[0][0];
 if(n.shape==="horns"||n.shape==="blades")for(const side of [-1,1]){
  const start=-1.15*L,len=1.25*n.length;
  add(loft([[-len-.5,.035,.045],[-.7,.11,.12],[0,.19,.17]]),n.shape==="blades"?metal:panel,[side*.42*W,0,start+.5],[0,-side*n.angle*.18,0]);
  box([.28,.23,.6],trim,[side*.42*W,-.03,start+.2]);
 }
 if(n.shape==="spike")add(loft([[-1.1*n.length-.3,.018,.018],[-.4,.085,.08],[0,.16,.12]]),metal,[0,0,nz+.3],[n.angle*.08,0,0]);
 if(n.shape==="ram")add(loft([[-.25*n.length-.4,.35*W,.16],[0,.42*W,.2]]),trim,[0,0,nz+.4],[n.angle*.2,0,0]);
 if(n.shape==="antenna"){
  add(loft([[-.65*n.length-.4,.018,.018],[0,.06,.065]]),metal,[0,.1,nz+.4],[n.angle*.18,0,0]);
  box([.16,.12,.3],trim,[0,.1,nz+.25]);
 }
 // Armoured vertical stabilisers with thickness and an attached root.
 const f=d.fins,finOutline=[[0,0],[.9,0],[.7+f.rake*.3,1.0*f.height],[.25+f.rake*.3,.85*f.height]];
 const fins={single:[[0,0]],twin:[[-.48,-.2],[.48,.2]],tri:[[0,0],[-.58,-.5],[.58,.5]]}[f.shape]||[];
 for(const [x,lean] of fins){
  const g=plate(finOutline,.08);g.rotateX(-Math.PI/2);g.rotateY(-Math.PI/2);
  add(g,hull,[x*W,.18*Y,.65*L],[0,0,lean]);box([.17,.18,1.1],trim,[x*W,.24*Y,1.05*L]);
 }
 // A full-width rear bulkhead connects every nacelle, including widely spaced builds.
 const e=d.engines,s=e.size,count=e.count,spacing=Math.max(.53*s,.48*e.spread),xs=Array.from({length:count},(_,i)=>(i-(count-1)/2)*spacing);
 const rear=sections.at(-1)[0],engineZ=rear+.1,rack=Math.max(sections.at(-1)[1]*1.8,(count-1)*spacing+.55*s);
 box([rack,.26*Y,.5],trim,[0,-.04,rear-.12]);
 const flames=new THREE.Group(),nozzles=[];
 const flameMat=new THREE.ShaderMaterial({vertexShader:FLAME_VERTEX,fragmentShader:FLAME_FRAGMENT,transparent:true,depthWrite:false,
  blending:THREE.AdditiveBlending,uniforms:{uColour:{value:new THREE.Color(p.glow)},uTime:{value:0}}});
 const flameGeo=new THREE.ConeGeometry(.17*s,1.65,12).translate(0,-.825,0);
 for(const x of xs){
  if(e.shape==="block")box([.5*s,.45*s,.92],hull,[x,-.04,engineZ]);
  else add(new THREE.CylinderGeometry(.26*s,.29*s,.92,12),hull,[x,-.04,engineZ],[Math.PI/2,0,0]);
  // Two metal collars, recessed dark throat, individual nozzle petals and lit core.
  for(const zz of [-.27,.28])add(new THREE.TorusGeometry(.255*s,.032*s,4,16),metal,[x,-.04,engineZ+zz]);
  for(let i=0;i<10;i++){
   const a=i*Math.PI/5;box([.045*s,.055*s,.4],trim,[x+Math.cos(a)*.265*s,-.04+Math.sin(a)*.265*s,engineZ],[0,0,a]);
  }
  add(new THREE.CylinderGeometry(.21*s,.26*s,.26,16,1,true),dark,[x,-.04,engineZ+.48],[Math.PI/2,0,0]);
  add(new THREE.TorusGeometry(.22*s,e.shape==="rings"?.045*s:.025*s,4,20),metal,[x,-.04,engineZ+.62]);
  if(e.shape==="vector")for(let i=0;i<8;i++){const a=i*Math.PI/4;box([.06*s,.08*s,.22],metal,[x+Math.cos(a)*.23*s,-.04+Math.sin(a)*.23*s,engineZ+.58],[0,0,a]);}
  add(new THREE.CircleGeometry(.16*s,16),glow,[x,-.04,engineZ+.49]);
  const fl=new THREE.Mesh(flameGeo,flameMat);fl.rotation.x=-Math.PI/2;fl.position.set(x,-.04,engineZ+.63);flames.add(fl);
  nozzles.push(new THREE.Vector3(x,-.04,engineZ+.8));
 }
 // The attachments fitted, each with its own shape, so none is told apart by colour alone.
 const on=new Set(Array.isArray(fitted)?fitted:[]),shown=[];
 // Tractor beam: an emitter under the belly, a ribbed barrel with its lens lit.
 // Hung from the lowest of the hull (a loft's lowest point is .92 of its depth) and its belly keel (.28 below, .2 deep),
 // its barrel's top just inside, whatever the hull's shape.
 if(on.has("tractor_beam")){const z=.15*L,yb=-Math.max(.92*Math.max(...sections.map(q=>q[2])),.48*Y)-.1;
  add(new THREE.CylinderGeometry(.2,.26,.34,12),metal,[0,yb,z]);
  for(const dz of [-.09,.09])add(new THREE.TorusGeometry(.24,.028,4,16),trim,[0,yb,z+dz],[Math.PI/2,0,0]);
  add(new THREE.CircleGeometry(.15,16),glow,[0,yb-.175,z],[Math.PI/2,0,0]);shown.push("tractor_beam");}
 // Afterburner: a ring round the engines, held by a cross of struts: the level one runs through every nozzle at the
 // engines' own height, so it joins them however many there are and however far apart, and the upright one meets it.
 if(on.has("afterburner")){const r=Math.max(.45*s,rack/2+.12),z=engineZ+.15;
  add(new THREE.TorusGeometry(r,.06,6,32),metal,[0,-.04,z]);
  box([2*r,.06,.06],trim,[0,-.04,z]);box([.06,2*r,.06],trim,[0,-.04,z]);
  shown.push("afterburner");}
 // Shield capacitor: a bank of three cells along the spine, behind the cockpit.
 if(on.has("shield_capacitor")){const y=roof*Y+.13;
  box([.5*W,.06,.75*L],dark,[0,y-.06,.35*L]);
  for(let i=0;i<3;i++){const z=(.08+i*.27)*L;add(new THREE.CylinderGeometry(.11,.11,.42*W,10),trim,[0,y+.04,z],[0,0,Math.PI/2]);box([.05,.05,.12],metal,[0,y+.13,z]);}
  shown.push("shield_capacitor");}
 // Air brakes: a flap raised on each side of the hull's tail, on its hinge.
 if(on.has("air_brakes"))for(const side of [-1,1]){
  box([.36,.05,.6*L],panel,[side*.74*W,.2*Y+.12,1.05*L],[-.45,0,side*.18]);
  box([.4,.07,.08],metal,[side*.74*W,.2*Y,.82*L]);if(side>0)shown.push("air_brakes");}
 // The hull's half-width and half-depth at a point along it, between its sections (as the loft joins them).
 const across=z=>{if(z<=sections[0][0])return sections[0];if(z>=sections.at(-1)[0])return sections.at(-1);
  const i=sections.findIndex(q=>q[0]>=z),a=sections[i-1],b=sections[i],k=(z-a[0])/(b[0]-a[0]);return [z,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];};
 // Heat shield: a sheath of dark ceramic under the forward belly, from the nose back past the cockpit, its tiles banded
 // by metal seams. Its top runs inside the hull and its underside just outside it, so it wraps the belly on any hull.
 if(on.has("heat_shield")){const front=sections[0][0],cut=front+.62*(sections.at(-1)[0]-front);
  // It starts 1.5 cm aft of the nose, so its front cap never shares the nose cap's plane (which would flicker).
  const along=[across(front+.015),...sections.filter(q=>q[0]>front+.015&&q[0]<cut),across(cut)].map(([z,w,h])=>[z,w*1.05,h*.55,-h*.52]);
  add(loft(along),dark);
  // The seams band the sheath's flat underside (its lowest ring points sit .4 of its width out, at -1.03 of the depth),
  // set into it so each stands about a centimetre proud of it: a band across it, never a tab hanging below.
  for(let i=1;i<5;i++){const z=front+i*(cut-front)/5,[,w,h]=across(z);box([.8*w,.03,.05],metal,[0,-1.025*h+.006,z]);}
  shown.push("heat_shield");}
 // Trim vanes: a small swept vane on each shoulder of the nose, ahead of the cockpit, canted out from upright on a hinge
 // block set into the hull, its root just inside the skin. Each sits outboard of the cockpit's recess along its whole
 // chord (the recess is the cockpit's loft, 1.14 wide and 1.07 long), at the nearest place along the nose where nothing
 // else is: points across the vane are tried against the wings, a nose's horns, blades, spike, ram or aerial and their
 // turn, each as it's drawn above. A vane stands 30 degrees out, or 10 where only that clears, and is two-thirds size on a
 // nose too cramped for the full one; where nowhere is clear, the place with least in the way is taken.
 if(on.has("trim_vanes")){const front=sections[0][0],recess=z=>{const r=(z-cockpitZ)/1.07,c=cockpit;if(r<=c[0][0])return 0;
   const i=c.findIndex(q=>q[0]>=r);if(i<0)return 1.14*c.at(-1)[1];const a=c[i-1],b=c[i];return 1.14*(a[1]+(b[1]-a[1])*(r-a[0])/(b[0]-a[0]));};
  // A loft's half-width and half-height at a distance along it, between its sections (relative to where it's placed).
  const lofted=(secs,at)=>{if(at<secs[0][0]||at>secs.at(-1)[0])return null;const i=Math.max(1,secs.findIndex(q=>q[0]>=at)),a=secs[i-1],b=secs[i],k=(at-a[0])/((b[0]-a[0])||1);return [a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];};
  const wg=d.wings,flat=wg.shape!=="none"&&wg.shape!=="ring",outline=flat?(WINGS[wg.shape]||WINGS.swept)(wg.sweep):[];
  // Inboard of its root edge (.18 to .2 of the span out on every outline), a wing is its whole root chord.
  const wingAt=x=>{const u=Math.max(.2,x/wg.span),z=[];for(let i=0;i<outline.length;i++){const a=outline[i],b=outline[(i+1)%outline.length];
   if((a[0]-u)*(b[0]-u)<=0&&a[0]!==b[0])z.push(a[1]+(b[1]-a[1])*(u-a[0])/(b[0]-a[0]));}return z.length?[Math.min(...z)*wg.chord,Math.max(...z)*wg.chord]:null;};
  const hs=-1.15*L,hl=1.25*n.length,horned=n.shape==="horns"||n.shape==="blades";
  // The aerial's socket block (8 cm each side of the middle), with 4 cm to spare: the vane's plate is 4 cm thick. It sits
  // on the hull's top, so it's tried even where a point passes for inside the hull (a needle's slim nose isn't the
  // ellipse that's told by).
  const aerial=(x,y,zz)=>n.shape==="antenna"&&zz>=nz+.08&&zz<=nz+.42&&x<.12&&Math.abs(y-.1)<.08;
  // Whether a point (on the right; all of it is mirrored) is in a wing or a part of the nose, with 2 cm to spare.
  const blocked=(x,y,zz)=>{
   if(flat&&x<=2.95*wg.span){const at=wingAt(x);if(at&&zz>=at[0]-.05&&zz<=at[1]+.05)for(const lv of wg.shape==="twin"?[-.25,.25]:[-.08]){
    const mid=lv+x*Math.sin(wg.dihedral*.35);if(Math.abs(y-mid)<.11)return true;}}
   if(horned){const hx=.42*W+(hs+.5-zz)*Math.sin(.18*n.angle),hw=lofted([[hs-hl,.035,.045],[hs-.2,.11,.12],[hs+.5,.19,.17]],zz);
    if(hw&&Math.abs(x-hx)<hw[0]+.02&&Math.abs(y)<hw[1]+.02)return true;if(zz>=hs-.1&&zz<=hs+.5&&Math.abs(x-.42*W)<.16&&y>-.16&&y<.1)return true;}
   // The spike and the ram are turned on their root, so the top of the back face leans aft of it: up to 5 cm behind it
   // is tried as the back face.
   const behind=at=>at>0&&at<=.05?0:at;
   if(n.shape==="spike"){const r=lofted([[-1.1*n.length-.3,.018,.018],[-.4,.085,.08],[0,.16,.12]],behind(zz-(nz+.3)));if(r&&x<r[0]+.02&&Math.abs(y+(zz-nz-.3)*Math.sin(n.angle*.08))<r[1]+.02)return true;}
   if(n.shape==="ram"){const r=lofted([[-.25*n.length-.4,.35*W,.16],[0,.42*W,.2]],behind(zz-(nz+.4)));if(r&&x<r[0]+.02&&Math.abs(y+(zz-nz-.4)*Math.sin(n.angle*.2))<r[1]+.02)return true;}
   if(aerial(x,y,zz))return true;
   // The intake lip on each shoulder (above), for a vane put aft of a crowded nose.
   const lip=lofted([[-.38*L,.12,.08],[.12*L,.17,.13],[.52*L,.17,.09]],zz);if(lip&&Math.abs(x-.55*W)<lip[0]+.02&&Math.abs(y-.18*Y)<lip[1]+.02)return true;
   // The cockpit's recess, its loft 1.14 wide, 1.12 deep and 1.07 long, 1.5 cm low.
   const c=lofted(cockpit,(zz-cockpitZ)/1.07);if(c&&x<1.14*c[0]+.03&&Math.abs(y-(cy-.015))<1.12*c[1]+.03)return true;
   return false;};
  const PLATE=[[0,-.18],[.48,.06],[.48,.2],[0,.3]];
  // How much of a vane would be in the way, standing at a place with its root at x0, y0 and canted so.
  // From the root out, and the hinge block's corners; a point inside the hull's own section there is set into it, never
  // in the way (on a small nose the root can stand out of the skin, and then it's tried like the rest).
  // Told by an ellipse .8 of the section's size: a hull's section isn't an ellipse everywhere (a needle's slim tip), and
  // at .92 a point outside the real skin could pass as inside it (from the review of #517).
  const inHull=(x,y,zz)=>{const [,w,h]=across(zz);return (x/(.8*w))**2+(y/(.8*h))**2<1;};
  const inWay=(z,x0,y0,cant,size=1)=>{let k=0;const tried=[];
   // Across the plate's face closely enough that a flat stretch between points can't skim a part (the fourth review of
   // #521: a manta's cockpit recess, 1.75 cm in).
   for(const f of [0,.1,.2,.33,.45,.58,.7,.83,.95]){const u=.48*f*size,lead=(-.18+.24*f)*size,trail=(.3-.1*f)*size;
    for(const t of [0,.25,.5,.75,1])tried.push([x0+u*Math.sin(cant),y0+u*Math.cos(cant),z+lead+(trail-lead)*t]);}
   for(const dy of [-.03,.045])for(const dz of [-.09,.19])tried.push([x0-.025,y0+.01+dy,z+.05+dz]);
   for(const [x,y,zz] of tried)if(inHull(x,y,zz)?aerial(x,y,zz):blocked(x,y,zz))k++;return k;};
  const start=front+.1*(sections.at(-1)[0]-front),choices=[];
  for(const dz of [0,-.15,.15,-.3,.3,.45,.6,.75,.9,1.05,1.2]){const z=start+dz;if(z-.18<front+.02)continue;
   // Its root as far out as the recess asks (the canopy itself is among what's tried), up to .9 of the half-width.
   // Then nearer the middle or further out on the shoulder, for a nose whose horns, blades or aerial take that place.
   const [,w,h]=across(z-.18),first=Math.min(.9,Math.max(.45,(recess(z+.3)+.08)/w));
   for(const xr of [first,...[.45,.6,.75,.9].filter(v=>Math.abs(v-first)>.04)]){const x0=xr*w,y0=Math.min(.66,.92*(1.3-xr))*h;
    for(const size of [1,.65])for(const cant of [.52,.17])choices.push({z,x0,y0,cant,size,out:xr>.55,k:inWay(z,x0,y0,cant,size)});}}
  if(!choices.length){const z=Math.max(start,front+.2),[,w,h]=across(z-.18),xr=Math.min(.8,Math.max(.45,(recess(z+.3)+.08)/w));
   choices.push({z,x0:xr*w,y0:Math.min(.66,.92*(1.3-xr))*h,cant:.52,size:1,k:0});}
  // Full size and clear up on the shoulder first, then clear further out on it, then two-thirds size and clear (a small,
  // cramped nose), then whatever has least in the way.
  const full=choices.filter(c=>c.size===1),spot=full.find(c=>!c.k&&!c.out)||full.find(c=>!c.k)||choices.find(c=>!c.k)||choices.reduce((a,c)=>c.k<a.k?c:a);
  const {z,x0,y0,cant,size}=spot;
  for(const side of [-1,1]){const x=side*x0,y=y0;
   box([.07,.07,.28*size],metal,[x-side*.025,y+.01,z+.05*size],[0,0,side*-cant]);
   add(plate(PLATE.map(([u,v])=>[u*size,v*size]),.04),panel,[x,y,z],[0,0,side>0?Math.PI/2-cant:Math.PI/2+cant]);}
  shown.push("trim_vanes");}
 // Fasteners and inspection plates scale like hardware, not toy blocks.
 for(const side of [-1,1])for(let i=0;i<5;i++)add(new THREE.CylinderGeometry(.018,.018,.025,6),metal,[side*.29*W,roof*Y+.045,(.3+i*.22)*L]);
 batch(ship,loose);ship.add(flames);
 Object.assign(ship.userData,{flames,flameMat,engines:glow,canopy,nozzles,glow:p.glow,design:H()?H().encode(d):null,fitted:shown});ship.rotation.order="YXZ";return ship;
}

function disposeBody(body){
 const geometries=new Set(),materials=new Set(),textures=new Set();
 body?.traverse(m=>{if(m.geometry)geometries.add(m.geometry);if(m.material)for(const mat of Array.isArray(m.material)?m.material:[m.material]){materials.add(mat);
  for(const k of ["map","bumpMap","roughnessMap"])if(mat[k])textures.add(mat[k]);}});
 geometries.forEach(g=>g.dispose());textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());
}

// Studio softboxes create readable reflections without realtime reflection probes.
// The bounding sphere fits all legal slider extremes, including a portrait canvas.
export function createPreview(canvas,{still=false}={}){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});renderer.setPixelRatio(Math.min(2,globalThis.devicePixelRatio||1));
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(34,1,.1,150);
 const pmrem=new THREE.PMREMGenerator(renderer),room=new THREE.Scene();room.background=new THREE.Color("#242d38");
 const lampGeo=new THREE.PlaneGeometry(1,1),lamps=[];
 for(const [at,size,col] of [[[3,5,-2],[4,7],"#e7f1ff"],[[-4,2,1],[2,6],"#b6c8e2"],[[0,2,6],[5,2],"#fff0da"]]){
  const mat=new THREE.MeshBasicMaterial({color:col,side:THREE.DoubleSide}),lamp=new THREE.Mesh(lampGeo,mat);lamp.position.set(...at);lamp.scale.set(...size,1);lamp.lookAt(0,0,0);room.add(lamp);lamps.push(mat);
 }
 const environment=pmrem.fromScene(room,.05);scene.environment=environment.texture;pmrem.dispose();lampGeo.dispose();lamps.forEach(m=>m.dispose());
 const key=new THREE.DirectionalLight("#fff3df",3);key.position.set(3,6,-4);scene.add(key);
 const rim=new THREE.DirectionalLight("#a9cfff",2);rim.position.set(-4,2,4);scene.add(rim);scene.add(new THREE.HemisphereLight("#d9e8ff","#141a23",1.1));
 const holder=new THREE.Group();scene.add(holder);
 let body=null,yaw=.45,dragging=null,frame=0,shown=false,last=0,radius=3.8;
 function show(design){if(body){holder.remove(body);disposeBody(body);}body=buildShip(design);body.userData.flames.visible=false;
  // Hidden exhaust plumes must not shrink the parked ship's presentation.
  const points=[],v=new THREE.Vector3(),bounds=new THREE.Box3();body.updateMatrixWorld(true);
  body.traverse(m=>{if(!m.isMesh||m.parent===body.userData.flames)return;const a=m.geometry.attributes.position;
   for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld);points.push(v.clone());bounds.expandByPoint(v);}});
  const centre=bounds.getCenter(new THREE.Vector3());radius=Math.sqrt(points.reduce((r,p)=>Math.max(r,p.distanceToSquared(centre)),0));
  body.position.sub(centre);holder.add(body);draw();return body.userData.design;}
 function draw(){
  const r=canvas.getBoundingClientRect(),w=Math.max(1,Math.round(r.width)),h=Math.max(1,Math.round(r.height)),ratio=renderer.getPixelRatio();
  if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w,h,false);
  camera.aspect=w/h;camera.updateProjectionMatrix();const angle=Math.min(camera.fov*Math.PI/360,Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect));
  const distance=radius/Math.sin(angle)*1.07;camera.position.set(.85,.6,-1).normalize().multiplyScalar(distance);camera.lookAt(0,0,0);
  holder.rotation.y=yaw;renderer.render(scene,camera);
 }
 function loop(now){frame=0;if(!shown)return;const dt=last?Math.min(.05,(now-last)/1000):0;last=now;if(!still&&!dragging)yaw+=dt*.14;draw();frame=requestAnimationFrame(loop);}
 const down=e=>{if(dragging)return;dragging={id:e.pointerId,x:e.clientX,yaw};canvas.setPointerCapture?.(e.pointerId);};
 const move=e=>{if(!dragging||e.pointerId!==dragging.id)return;yaw=dragging.yaw+(e.clientX-dragging.x)*.012;draw();};
 const end=e=>{if(dragging?.id===e.pointerId)dragging=null;};
 canvas.addEventListener("pointerdown",down);canvas.addEventListener("pointermove",move);for(const type of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(type,end);
 // With reduced motion the ship doesn't turn, so it's drawn once (and again on a drag or a resize) rather than every
 // frame: an unchanging WebGL frame each frame only burns the battery and starves the page's own buttons.
 const resized=()=>{if(shown)draw();};
 // A still preview has no loop to draw it again when the browser gives back a lost WebGL context (a phone in the
 // background, a GPU reset), so it draws itself then.
 canvas.addEventListener("webglcontextrestored",resized);
 return {show,start(){shown=true;last=0;if(still){draw();addEventListener("resize",resized);}else if(!frame)frame=requestAnimationFrame(loop);},
  stop(){shown=false;dragging=null;removeEventListener("resize",resized);if(frame)cancelAnimationFrame(frame);frame=0;},get yaw(){return yaw;},draw,
  dispose(){this.stop();disposeBody(body);environment.dispose();renderer.dispose();canvas.removeEventListener("webglcontextrestored",resized);canvas.removeEventListener("pointerdown",down);canvas.removeEventListener("pointermove",move);for(const type of ["pointerup","pointercancel","lostpointercapture"])canvas.removeEventListener(type,end);}};
}
