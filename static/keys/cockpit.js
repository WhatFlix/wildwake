// Wildwake (docs/WILDWAKE.md): the cockpit, the view from inside the Taurus.
//
// It's built in 3D: a canopy frame of machined graphite that rises from the dash at each side and arches overhead, with
// small status lights along it; a matt glare shield over the instruments, sealed to the glass in bone, with the head-up
// projector on it and a bone-coloured lip; and the instrument panel in its shade: three screens in their bezels, banks
// of switches either side, and the canopy's glass over it all. It's drawn in a scene of its own over the galaxy, with
// its own light:
// - the system's star, from wherever the star is, so the light sweeps across the dash as the ship turns and the frame's
//   shadows fall across the glare shield;
// - a dim cabin light from above and behind the pilot, so the metal reads even with the star ahead;
// - the sky the scene bakes, which the metal reflects, and the glass at a glancing angle, with a haze round the star
//   and a glint when the star is behind;
// - the instruments' own cyan glow, and the laser's green with each shot;
// - the star's light bounced back off the glare shield onto the undersides of the frame, warmest when the star is ahead.
// The bezels round the screens are polished, so the sky and the star's highlight slide across them as the ship turns, and
// on the rich look the canopy's glass carries a faint reflection of the instruments' glow along its foot. On the rich
// look the cockpit is grounded with soft contact shade: under the glare shield's lip, where the frame meets the dash, and
// below each bezel, so nothing seems to float.
// The screens read the run: speed and boost, the shields, points and combo, the ship's attitude, the jump and how the
// mission is going. Frame and dash are laid out for the screen's shape whenever it changes, so they frame a phone and a
// wide screen alike and never reach the middle, where the flying is. They ride with the camera, so the crosshair holds
// its place.
//
// Quality follows the look: shadows, the glass, the contact shade and the metal's fine detail only where the look is rich;
// on the low look it's the same cockpit, plainly lit, in the same few draw calls and one more for the bezels. With reduced motion nothing flashes. Like the rest of
// the game it reads and sends nothing.
import * as THREE from "../vendor/three.module.min.js";

// The view from the cockpit, in degrees from top to bottom of the screen. The scene widens it under boost and through a
// jump, and the cockpit is stretched to match, so it holds its place on the screen.
export const COCKPIT_FOV=66;
const T=Math.tan(COCKPIT_FOV*Math.PI/360);
const COLOUR={frame:"#2a2e36",hood:"#3a3d44",face:"#111317",trim:"#b9ae96",cyan:"#6ee6ff",green:"#5dff9a",
 ink:"#d9cfb8",dim:"#55606e",screen:"#071017",key:"#2a2e35"};
const FONT='"Geist",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
// Where the dash is, as a share of the screen from its middle (−1 at the bottom): its top edge is lowest in the middle,
// at about 73% of the way down, and rises to the sides, so the middle stays clear. The glare shield's top runs from
// the windscreen (far) back to its lip (near), and the instrument panel sits back under the lip, leaning towards the
// pilot at the bottom. Depths are in units from the pilot's eye.
const DASH={mid:-.46,rise:.22,shield:.075,far:1.45,lip:.82,recess:.95,low:.72,bottom:-1.18};
const dashTop=u=>DASH.mid+DASH.rise*Math.min(1,u*u),lipAt=u=>dashTop(u)-DASH.shield,faceTop=u=>lipAt(u)-.05;
// The panel is flat, so the screens and switches sit flush on it: a plane across the cockpit through its top edge in
// the middle, just under the lip and furthest away, and its bottom, nearest. This is how far it is along the line of
// sight to a height v on the screen.
const PANEL=(()=>{const v0=faceTop(0),a={y:v0*T*DASH.recess,z:-DASH.recess},b={y:DASH.bottom*T*DASH.low,z:-DASH.low};return {a,b};})();
const faceDepth=v=>{const {a,b}=PANEL,s=(-v*T*a.z-a.y)/(b.y-a.y+v*T*(b.z-a.z));return -(a.z+s*(b.z-a.z));};

// The metal's fine detail, drawn once: seams, rivets along them and a vent, made into the slight bumps the light picks
// out. It repeats across the metal.
function detail(){
 const N=256,c=document.createElement("canvas");c.width=c.height=N;const x=c.getContext("2d");
 x.fillStyle="#808080";x.fillRect(0,0,N,N);x.fillStyle="#3c3c3c";
 for(const y of [0,N/2])x.fillRect(0,y-1,N,3);for(const s of [0,160])x.fillRect(s-1,0,3,N);
 x.fillStyle="#c8c8c8";for(let i=8;i<N;i+=16){for(const y of [8,N/2+8,N/2-8,N-8]){x.beginPath();x.arc(i,y,2.2,0,Math.PI*2);x.fill();}}
 x.fillStyle="#4a4a4a";for(let i=0;i<5;i++)x.fillRect(184+i*12,40,6,46);
 const h=x.getImageData(0,0,N,N).data,out=x.createImageData(N,N),o=out.data,at=(i,j)=>h[(((j+N)%N)*N+(i+N)%N)*4]/255;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const dx=(at(i+1,j)-at(i-1,j))*3,dy=(at(i,j+1)-at(i,j-1))*3,l=Math.hypot(dx,dy,1),k=(j*N+i)*4;
  o[k]=(-dx/l*.5+.5)*255;o[k+1]=(dy/l*.5+.5)*255;o[k+2]=(1/l*.5+.5)*255;o[k+3]=255;
 }
 x.putImageData(out,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
}
// Several shapes with the same attributes as one, so each material is one draw call.
function merge(list){
 const g=new THREE.BufferGeometry(),index=[];let offset=0;
 for(const name of Object.keys(list[0].attributes)){
  const size=list[0].attributes[name].itemSize,arr=[];
  for(const x of list){const a=x.attributes[name].array;for(let i=0;i<a.length;i++)arr.push(a[i]);}
  g.setAttribute(name,new THREE.Float32BufferAttribute(arr,size));
 }
 for(const x of list){const n=x.attributes.position.count,ix=x.index?x.index.array:Array.from({length:n},(_,i)=>i);
  for(let i=0;i<ix.length;i++)index.push(ix[i]+offset);offset+=n;x.dispose();}
 g.setIndex(index);return g;
}
// A box with only the attributes the rest of the cockpit has, placed by a matrix.
const block=(matrix)=>{const g=new THREE.BoxGeometry(1,1,1);g.applyMatrix4(matrix);return g;};

// The canopy's glass: nearly clear where the pilot looks through it, it reflects the sky more the more glancing the
// angle, hazes a little round the star from the faint scuffs in it, and glints when the star is behind.
// The scuffs are smooth noise: square cells, lit by the star, read as pixelation across the view.
const GLASS_VERTEX=`attribute float rise;varying vec3 vN;varying vec3 vV;varying vec3 vP;varying float vRise;
void main(){vRise=rise;vec4 w=modelMatrix*vec4(position,1.);vec3 n=mat3(modelMatrix)*normal;vN=n/length(n);vV=w.xyz-cameraPosition;vP=position;
 gl_Position=projectionMatrix*viewMatrix*w;}`;
const GLASS_FRAGMENT=`varying vec3 vN;varying vec3 vV;varying vec3 vP;varying float vRise;uniform samplerCube sky;uniform float hasSky;uniform vec3 sun;
uniform vec3 sunLocal;uniform vec3 sunColour;uniform vec3 glow;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
// Smooth value noise: the hash at the corners of each cell, blended across it, so nothing on the glass has a square edge.
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
 vec3 v=vV/length(vV),n=vN/length(vN);if(dot(n,v)>0.)n=-n;
 float f=.04+.96*pow(1.-abs(dot(n,-v)),5.);vec3 r=reflect(v,n);
 vec3 col=hasSky*textureCube(sky,r).rgb*f*1.4;
 // The scuffs: fine specks and broad smudges, each fading in and out of smooth noise, so a star behind them lights soft
 // marks, never a grid of squares.
 float scuff=smoothstep(.8,.97,soft(vP.xy*240.))*.6+smoothstep(.55,.9,soft(vP.xy*31.))*.08;
 float toward=max(dot(v,sun),0.);col+=sunColour*(pow(toward,24.)*(.05+scuff)*.5+pow(toward,400.)*.2);
 col+=sunColour*pow(max(dot(r,sun),0.),900.)*3.;
 // Horizontal anamorphic lens glare and soft iris ghosts across the cockpit glass when facing the system's star,
 // fading in from zero across the sunLocal.z = -0.25 edge so nothing pops on as the nose turns towards the star.
 if(sunLocal.z<-.25){
  vec3 vl=normalize(vP),sl=normalize(sunLocal);
  float fade=smoothstep(.25,.55,-sunLocal.z);
  float aim=smoothstep(.45,.94,max(dot(vl,sl),0.));
  vec2 dd=vl.xy-sl.xy;
  float streak=exp(-abs(dd.y)*48.)*exp(-abs(dd.x)*3.0)*aim*.36;
  float ghost1=exp(-pow(length(vl.xy+sl.xy*.52)*8.5,2.))*smoothstep(.58,.95,max(dot(vl,sl),0.))*.13;
  float ghost2=exp(-pow(length(vl.xy+sl.xy*.86)*14.,2.))*smoothstep(.68,.97,max(dot(vl,sl),0.))*.08;
  col+=(sunColour*streak+mix(sunColour,vec3(.55,.88,1.),.45)*ghost1+mix(sunColour,vec3(1.,.82,.55),.35)*ghost2)*fade;
 }
 // The instruments' glow, mirrored faintly in the foot of the canopy just above the dash, stronger where the glass turns
 // away and fading as it rises, broken by the same scuffs.
 col+=glow*pow(1.-clamp(vRise,0.,1.),3.)*(.1+.5*f)*(.85+scuff);
 gl_FragColor=vec4(col,1.);
}`;

// Contact shade: soft dark where parts meet, so the cockpit sits on itself. Each vertex carries how deep its shade is,
// and the shade is laid over the metal, never over the glass or the screens.
const SHADE_VERTEX=`attribute float shade;varying float vShade;void main(){vShade=shade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const SHADE_FRAGMENT=`varying float vShade;void main(){gl_FragColor=vec4(0.,0.,0.,vShade);}`;

export function createCockpit(renderer,{rich=true,shadow=0,still=false}={}){
 const scene=new THREE.Scene(),root=new THREE.Group();root.matrixAutoUpdate=false;scene.add(root);
 // Light: the nebula's dim violet from above and near-black from below, the system's star, a dim cabin light above
 // and behind the pilot, the instruments' glow under the glare shield, and the laser's green from ahead of the dash.
 const hemi=new THREE.HemisphereLight("#39406a","#050608",1.2);scene.add(hemi);
 const star=new THREE.DirectionalLight("#fff4e0",3.6);scene.add(star,star.target);
 if(shadow){star.castShadow=true;star.shadow.mapSize.set(shadow,shadow);star.shadow.bias=-.0004;star.shadow.normalBias=.012;star.shadow.radius=3;}
 // The cabin light shines down and forward from over the pilot's shoulder, evenly, so a narrow screen and a wide one
 // light their frame alike.
 const cabin=new THREE.DirectionalLight("#cdd6ff",rich?.75:.6),glow=new THREE.PointLight(COLOUR.cyan,rich?.5:.35,.9,2),
  flash=new THREE.PointLight(COLOUR.green,0,4,2);cabin.position.set(0,1,.7);cabin.target.position.set(0,-.2,-1);root.add(cabin,cabin.target,glow,flash);
 // The star's light, bounced back off the glare shield onto the frame: from ahead and a little below, as warm as the
 // star and as strong as how far ahead it is.
 const bounce=new THREE.DirectionalLight("#fff4e0",0);bounce.position.set(0,-.35,-1);bounce.target.position.set(0,.1,.3);root.add(bounce,bounce.target);
 const normals=rich?detail():null,bumps=new THREE.Vector2(.55,.55);
 const metal=(color,roughness,extra={})=>new THREE.MeshStandardMaterial({color,metalness:.82,roughness,envMapIntensity:1.5,
  normalMap:normals,normalScale:bumps,...extra});
 const mats={frame:metal(COLOUR.frame,.42,{metalness:.5}),
  hood:new THREE.MeshStandardMaterial({color:COLOUR.hood,metalness:.2,roughness:.85,envMapIntensity:.5,normalMap:normals,normalScale:bumps}),
  face:metal(COLOUR.face,.5,{metalness:.65}),
  trim:new THREE.MeshStandardMaterial({color:COLOUR.trim,metalness:.12,roughness:.3,envMapIntensity:1.2}),
  light:new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}),
  // The bezels are polished graphite: the sky and the star's highlight slide across them as the ship turns.
  bezel:new THREE.MeshStandardMaterial({color:"#1c1f25",metalness:.9,roughness:rich?.2:.3,envMapIntensity:rich?2.4:1.6,
   normalMap:normals,normalScale:new THREE.Vector2(.3,.3)}),
  shade:rich?new THREE.ShaderMaterial({vertexShader:SHADE_VERTEX,fragmentShader:SHADE_FRAGMENT,transparent:true,depthWrite:false,
   polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}):null};
 const keyMat=new THREE.MeshStandardMaterial({color:"#ffffff",metalness:.35,roughness:.45,envMapIntensity:1}),ledMat=new THREE.MeshBasicMaterial({color:"#ffffff"});
 const glassMat=rich?new THREE.ShaderMaterial({vertexShader:GLASS_VERTEX,fragmentShader:GLASS_FRAGMENT,transparent:true,depthWrite:false,
  blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{sky:{value:null},hasSky:{value:0},sun:{value:new THREE.Vector3(0,0,-1)},
   sunLocal:{value:new THREE.Vector3(0,0,-1)},sunColour:{value:new THREE.Color("#fff4e0")},glow:{value:new THREE.Color(COLOUR.cyan).multiplyScalar(.6)}}}):null;
 // The screens share one canvas, drawn from the run at most ten times a second and only when what they show has
 // changed: the main one on its left half, the attitude and the mission on its right. They glow enough to bloom.
 const board=document.createElement("canvas");board.width=1024;board.height=200;const ink=board.getContext("2d");
 const boardTexture=new THREE.CanvasTexture(board);boardTexture.colorSpace=THREE.SRGBColorSpace;boardTexture.anisotropy=4;
 const screenMat=new THREE.MeshBasicMaterial({map:boardTexture,color:new THREE.Color(1.6,1.6,1.6)});
 const REGION={main:[0,512],attitude:[512,256],mission:[768,256]};
 const MAX_KEYS=96,MAX_LEDS=48,keyGeo=new THREE.BoxGeometry(1,1,1),ledGeo=new THREE.SphereGeometry(1,10,6);
 const keys=new THREE.InstancedMesh(keyGeo,keyMat,MAX_KEYS),leds=new THREE.InstancedMesh(ledGeo,ledMat,MAX_LEDS);
 for(const m of [keys,leds]){m.count=0;m.frustumCulled=false;m.setColorAt(0,new THREE.Color());root.add(m);}
 keys.castShadow=!!shadow;keys.receiveShadow=!!shadow;

 let wide=1,tall=1,reach=2,meshes=[],shown=[],laid=0;
 // A point at a share of the screen across (u) and up (v) from its middle, d units from the eye; and n pixels of the
 // screen as units at that depth.
 const P=(u,v,d)=>new THREE.Vector3(u*T*(wide/tall)*d,v*T*d,-d),px=(n,d)=>n*2*T*d/tall;
 function add(geometry,material,{cast=false,receive=true,order=0}={}){
  const m=new THREE.Mesh(geometry,material);m.castShadow=!!shadow&&cast;m.receiveShadow=!!shadow&&receive;m.renderOrder=order;m.frustumCulled=false;
  root.add(m);meshes.push(m);return m;
 }
 // A sheet from rows of points, its texture laid along it at four repeats to the unit.
 function sheet(rows,colour){
  const pos=[],uv=[],index=[],n=rows[0].length;
  rows.forEach((row,j)=>row.forEach((p,i)=>{pos.push(p.x,p.y,p.z);uv.push(p.x*4,(p.y-p.z*.6)*4);
   if(i&&j){const a=(j-1)*n+i-1,b=a+1,c=j*n+i-1,d=c+1;index.push(a,c,b,b,c,d);}}));
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();
  if(colour){const col=[];rows.forEach((row,j)=>row.forEach((p,i)=>{const c=colour(i,j);col.push(c.r,c.g,c.b);}));g.setAttribute("color",new THREE.Float32BufferAttribute(col,3));}
  return g;
 }
 // A sheet of contact shade, as deep at each point as depth(i,j) says (0 to 1), for the rich look only.
 function shadeSheet(parts,rows,depth){
  if(!mats.shade)return;
  const g=sheet(rows),k=[];rows.forEach((row,j)=>row.forEach((p,i)=>k.push(Math.max(0,Math.min(1,depth(i,j))))));
  g.setAttribute("shade",new THREE.Float32BufferAttribute(k,1));parts.shade.push(g);
 }
 // A key or a light on the panel or the frame, placed by its middle, its size and the way it faces.
 const place=new THREE.Matrix4(),turn=new THREE.Quaternion(),size=new THREE.Vector3(),Z=new THREE.Vector3(0,0,1);
 function key(at,facing,w,h,d,colour){if(keys.count>=MAX_KEYS)return;turn.setFromUnitVectors(Z,facing);
  keys.setMatrixAt(keys.count,place.compose(at,turn,size.set(w,h,d)));keys.setColorAt(keys.count++,colour);}
 function led(at,r,colour){if(leds.count>=MAX_LEDS)return;leds.setMatrixAt(leds.count,place.compose(at,turn.identity(),size.setScalar(r)));leds.setColorAt(leds.count++,colour);}

 function layDash(parts){
  const N=72,us=Array.from({length:N+1},(_,i)=>-1.25+2.5*i/N),row=f=>us.map(f);
  // The glare shield: from the windscreen back to the lip, matt so it doesn't shine in the glass, and sealed to the
  // glass along its far edge in bone.
  parts.hood.push(sheet([0,.25,.5,.75,1].map(s=>row(u=>P(u,dashTop(u)+(lipAt(u)-dashTop(u))*s,DASH.far+(DASH.lip-DASH.far)*s)))));
  parts.trim.push(sheet([row(u=>P(u,dashTop(u)+.006,DASH.far-.012)),row(u=>P(u,dashTop(u)-.004,DASH.far-.03))]));
  // The lip, in bone, rolled over from the shield's edge, and the shade under it down to the panel.
  parts.trim.push(sheet([0,.33,.66,1].map(s=>row(u=>{const a=s*Math.PI/2;return P(u,lipAt(u)-.022*Math.sin(a),DASH.lip+.03*(1-Math.cos(a)));}))));
  // In a few rows, not one long strip, so light from below shades it smoothly instead of streaking along its triangles.
  parts.face.push(sheet([0,.25,.5,.75,1].map(t=>row(u=>P(u,lipAt(u)-.022,DASH.lip+.03).lerp(P(u,faceTop(u),faceDepth(faceTop(u))),t)))));
  // The panel, reaching below the bottom of the screen.
  parts.face.push(sheet([0,.2,.45,.7,1].map(s=>row(u=>{const v=faceTop(u)+(DASH.bottom-faceTop(u))*s;return P(u,v,faceDepth(v));}))));
  // Contact shade: the lip's shadow falling on the top of the panel, darkest right under it and gone a hand's width down;
  // and where the frame's feet stand on the glare shield at each side, darkening out to the edges.
  // It starts just below where the lip's own shade face meets the panel, so the two never cut through each other.
  const under=[0,.35,1].map(s=>row(u=>{const v=faceTop(u)-.012-.1*s;return P(u,v,faceDepth(v)).multiplyScalar(.997);}));
  shadeSheet(parts,under,(i,j)=>[.55,.22,0][j]*(1-Math.pow(Math.min(1,Math.abs(us[i])/1.25),6)));
  // It follows the glare shield's own rows, since the shield curves between them, and sits just proud of it.
  const feet=[0,.25,.5,.75].map(s=>row(u=>P(u,dashTop(u)+(lipAt(u)-dashTop(u))*s,DASH.far+(DASH.lip-DASH.far)*s).multiplyScalar(.99)));
  shadeSheet(parts,feet,i=>.5*Math.pow(Math.max(0,(Math.abs(us[i])-.72)/.53),1.6));
  // A line of cyan light along the top of the panel, under the lip, fading out to the sides.
  const k=us.filter(u=>Math.abs(u)<=.7),cyan=new THREE.Color(COLOUR.cyan).multiplyScalar(1.15);
  parts.light.push(sheet([.006,-.006].map(d=>k.map(u=>{const v=faceTop(u)-.004+d;return P(u,v,faceDepth(v)-.004);})),
   i=>cyan.clone().multiplyScalar(Math.pow(Math.max(0,1-Math.pow(k[i]/.7,2)),1.5))));
  // The head-up projector on the glare shield, near the glass: a graphite housing with a dark lens and a cyan slit.
  const s=.3,v=dashTop(0)+(lipAt(0)-dashTop(0))*s,d=DASH.far+(DASH.lip-DASH.far)*s,base=P(0,v,d),wpx=Math.min(130,wide*.16);
  const w=px(wpx,d),h=px(12,d),deep=.16;
  parts.frame.push(block(place.compose(base.clone().add(new THREE.Vector3(0,h/2,0)),turn.identity(),size.set(w,h,deep))));
  parts.face.push(block(place.compose(base.clone().add(new THREE.Vector3(0,h+.002,0)),turn.identity(),size.set(w*.82,.004,deep*.7))));
  parts.light.push(sheet([[-1,1].map(e=>base.clone().add(new THREE.Vector3(e*w*.36,h*.55,deep/2+.001))),[-1,1].map(e=>base.clone().add(new THREE.Vector3(e*w*.36,h*.4,deep/2+.001)))],
   ()=>new THREE.Color(COLOUR.cyan).multiplyScalar(.5)));
  glow.position.copy(P(0,faceTop(0)-.01,faceDepth(faceTop(0)-.01)-.05));flash.position.copy(P(0,dashTop(0)+.2,DASH.far+.4));
 }
 // The canopy's frame: one machined beam that rises from the dash at each side of the screen, leans back towards the
 // pilot as it climbs, and arches across the top. It's broadest where it meets the dash. Its section is a rounded
 // rectangle, so its edges catch the light, and a few status lights sit along it.
 function layFrame(parts){
  const Wp=wide/2,Hp=tall/2,inset=Math.max(12,Math.min(20,wide*.025)),round=Math.min(180,Wp*.42,Hp*.5),top=Hp-28,base=dashTop(1)*Hp-30;
  const at=(x,y,d)=>P(x/Wp,y/Hp,d),side=[[-Wp+30,base,DASH.far-.04],[-Wp+21,(base+top-round)/2,1.12],[-Wp+inset,top-round,.86],
   [-Wp+inset+round*.29,top-round*.29,.78],[-Wp+inset+round,top,.74]];
  const points=[...side,[0,top+6,.7],...side.slice().reverse().map(([x,y,d])=>[-x,y,d])].map(p=>at(...p));
  const curve=new THREE.CatmullRomCurve3(points,false,"centripetal"),M=120,path=curve.getSpacedPoints(M),pos=[],uv=[],index=[];
  const R=16,profile=[];
  // A rounded rectangle about its middle, as R points.
  for(let i=0;i<R;i++){const a=i/R*Math.PI*2,c=Math.cos(a),s=Math.sin(a);profile.push([Math.sign(c)*Math.pow(Math.abs(c),.4),Math.sign(s)*Math.pow(Math.abs(s),.4)]);}
  const tangent=new THREE.Vector3(),view=new THREE.Vector3(),across=new THREE.Vector3(),deep=new THREE.Vector3(),frames=[];let run=0;
  path.forEach((p,j)=>{
   const t=j/M,w=px(32+26*Math.pow(Math.abs(2*t-1),1.6),-p.z),h=.09*-p.z;
   tangent.copy(path[Math.min(M,j+1)]).sub(path[Math.max(0,j-1)]).normalize();view.copy(p).normalize();
   across.crossVectors(tangent,view).normalize();deep.crossVectors(across,tangent).normalize();if(deep.dot(view)<0)deep.negate();
   frames.push({p,w,h,across:across.clone(),deep:deep.clone()});if(j)run+=p.distanceTo(path[j-1]);
   profile.forEach(([a,b],i)=>{const q=p.clone().addScaledVector(across,a*w/2).addScaledVector(deep,b*h/2);pos.push(q.x,q.y,q.z);uv.push(run*4,i/R);
    if(j){const n=(j-1)*R,m=j*R,i2=(i+1)%R;index.push(n+i,m+i,n+i2,n+i2,m+i,m+i2);}});
  });
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();parts.frame.push(g);
  // Status lights on the beam's face: three near each foot, and three in the middle of the arch.
  const cyan=new THREE.Color(COLOUR.cyan).multiplyScalar(2.2),bone=new THREE.Color(COLOUR.ink).multiplyScalar(1.6);
  for(const [t,c] of [[.07,cyan],[.1,cyan],[.13,bone],[.87,bone],[.9,cyan],[.93,cyan],[.475,cyan],[.5,bone],[.525,cyan]]){
   const f=frames[Math.round(t*M)];led(f.p.clone().addScaledVector(f.deep,-f.h/2-.002),px(2.4,-f.p.z),c);
  }
  // The glass inside the frame and over the top, bowed out ahead, a little behind the frame so the frame holds it.
  if(glassMat){
   const rows=[];for(let j=0;j<=14;j++){const s=j/14;rows.push(Array.from({length:25},(_,i)=>{const u=-1.06+2.12*i/24,v=dashTop(u)+(1.06-dashTop(u))*s;
    return P(u,v,(DASH.far+.02+(.72-DASH.far)*Math.pow(s,1.3))*(1-.08*u*u));}));}
   const g=sheet(rows),rise=[];rows.forEach((row,j)=>row.forEach(()=>rise.push(j/14)));g.setAttribute("rise",new THREE.Float32BufferAttribute(rise,1));
   add(g,glassMat,{receive:false,order:3});
  }
 }
 // The instruments sit on the panel, laid out for the screen: one in the middle, and one either side where it's wide
 // enough, each a true rectangle on the panel's slope in its graphite bezel with five bone buttons under it. Banks of
 // switches fill the panel either side where there's room.
 function layInstruments(parts){
  shown=[];
  const h=Math.max(46,Math.min(150,tall*.15)),w=Math.min(wide*.5,h*2.56),gap=16,sides=wide>=w*2.4+2*gap+40,topPx=faceTop(0)*tall/2-12;
  const quads=[],uvs=[],index=[];
  const screen=(name,x0,x1)=>{
   const cx=(x0+x1)/2,u=cx/(wide/2),v0=topPx/(tall/2),v1=(topPx-h)/(tall/2);
   const top=P(u,v0,faceDepth(v0)),bottom=P(u,v1,faceDepth(v1)),mid=top.clone().add(bottom).multiplyScalar(.5).multiplyScalar(.996);
   // Up the panel's slope, square to the screen's width, so the screen and its bezel are true rectangles.
   const up=top.clone().sub(bottom).setX(0),x=new THREE.Vector3(px(x1-x0,-mid.z),0,0),facing=new THREE.Vector3().crossVectors(x,up).normalize();
   const [r0,rw]=REGION[name],n=quads.length/3;
   for(const [a,b] of [[-.5,.5],[.5,.5],[-.5,-.5],[.5,-.5]]){const q=mid.clone().addScaledVector(x,a).addScaledVector(up,b);quads.push(q.x,q.y,q.z);}
   uvs.push(r0/1024,1,(r0+rw)/1024,1,r0/1024,0,(r0+rw)/1024,0);index.push(n,n+2,n+1,n+1,n+2,n+3);
   // The bezel behind it, deeper below for its buttons.
   const margin=px(9,-mid.z),below=px(20,-mid.z),y=up.clone().normalize(),depth=.018;
   const centre=mid.clone().addScaledVector(y,-below/2).addScaledVector(facing,-depth/2-.0015);
   turn.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x.clone().normalize(),y,facing));
   parts.bezel.push(block(place.compose(centre,turn,size.set(x.length()+margin*2,up.length()+margin+below,depth))));
   // Its shade on the panel just below it, so the bezel stands proud of the panel rather than floating on it.
   const foot=mid.clone().addScaledVector(y,-(up.length()/2+below+margin*.2)).addScaledVector(facing,.0008),drop=px(16,-mid.z),half=x.length()/2+margin;
   shadeSheet(parts,[0,1].map(t=>[-1,-.6,.6,1].map(e=>foot.clone().addScaledVector(x.clone().normalize(),e*half*(1+.06*t)).addScaledVector(y,-drop*t))),
    (i,j)=>(j?0:.42)*(i===0||i===3?.35:1));
   for(let i=0;i<5;i++)key(mid.clone().addScaledVector(x,(i-2)/5.5).addScaledVector(y,-up.length()/2-below*.55).addScaledVector(facing,.002),facing,
    px(16,-mid.z),px(8,-mid.z),.008,new THREE.Color(COLOUR.ink).multiplyScalar(.75));
   shown.push(name);
  };
  screen("main",-w/2,w/2);
  let edge=w/2;
  if(sides){const sw=h*1.28;screen("attitude",-w/2-gap-sw,-w/2-gap);screen("mission",w/2+gap,w/2+gap+sw);edge=w/2+gap+sw;}
  if(quads.length){const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(quads,3));
   g.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));g.setIndex(index);g.computeVertexNormals();add(g,screenMat,{receive:false,order:1});}
  // Switches: two rows either side, from beyond the screens to near the edge of the screen, with a light over some.
  const room=wide/2-edge-48,pitch=30,count=Math.min(10,Math.floor(room/pitch)),lit=[new THREE.Color(COLOUR.cyan).multiplyScalar(2),new THREE.Color(COLOUR.ink).multiplyScalar(1.4)];
  for(const side of [-1,1])for(let r=0;r<2;r++)for(let i=0;i<count;i++){
   const xpx=side*(edge+40+i*pitch),ypx=topPx-18-r*34,u=xpx/(wide/2),v=ypx/(tall/2),d=faceDepth(v),at=P(u,v,d).multiplyScalar(.996);
   const down=P(u,v-.02,faceDepth(v-.02)),facing=new THREE.Vector3(1,0,0).cross(at.clone().sub(down).setX(0)).normalize();
   const bone=(i+r)%4===0;key(at,facing,px(20,d),px(12,d),.012,new THREE.Color(bone?COLOUR.ink:COLOUR.key).multiplyScalar(bone?.7:1));
   if((i*3+r)%5===1)led(at.clone().addScaledVector(new THREE.Vector3(0,1,0),px(11,d)),px(2,d),lit[(i+r)%2]);
  }
 }
 function layout(width,height){
  wide=Math.max(1,width);tall=Math.max(1,height);
  for(const m of meshes){root.remove(m);m.geometry.dispose();}meshes=[];keys.count=0;leds.count=0;
  const parts={hood:[],trim:[],face:[],frame:[],bezel:[],light:[],shade:[]};
  layDash(parts);layFrame(parts);layInstruments(parts);
  add(merge(parts.hood),mats.hood,{cast:true});add(merge(parts.trim),mats.trim,{cast:true});add(merge(parts.face),mats.face,{cast:true});
  add(merge(parts.frame),mats.frame,{cast:true});if(parts.bezel.length)add(merge(parts.bezel),mats.bezel,{cast:true});
  if(parts.shade.length)add(merge(parts.shade),mats.shade,{receive:false,order:1});
  add(merge(parts.light),mats.light,{receive:false,order:2});
  for(const m of [keys,leds]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
  // The star's shadows cover the whole cockpit and no more, so they're as sharp as they can be. The bounds are taken from
  // the shapes themselves, in the cockpit's own space by the pilot, since once it has been drawn the cockpit stands
  // wherever the camera is.
  const box=new THREE.Box3();for(const m of meshes)if(m.material!==glassMat){m.geometry.computeBoundingBox();box.union(m.geometry.boundingBox);}
  const sphere=box.getBoundingSphere(new THREE.Sphere());reach=sphere.radius;centre.copy(sphere.center);
  const c=star.shadow.camera;c.left=c.bottom=-reach;c.right=c.top=reach;c.near=.05;c.far=reach*2+1;c.updateProjectionMatrix();
  drawn="";laid++;
 }

 // What the screens show.
 const count=(n,one)=>n+" "+(n===1?one:one+"s");
 function readRun(run,bank){
  const s=run.flight.ship,f=run.fight,jump=run.flight.jump;let mission="";
  if(f&&f.waves)mission=`Wave ${Math.max(1,f.wave)} of ${f.waves} · ${count(f.bears.length+(f.waiting||0),"bear")}`;
  else if(f&&f.gates)mission=`Gate ${Math.min(f.gates.length,f.gate+1)} of ${f.gates.length}`;
  else if(f&&f.total)mission=`${f.got} of ${count(f.total,"pod")}`;
  return {speed:Math.round(s.speed),boost:!!s.boosting,shields:run.shields,points:run.score,combo:run.combo,
   jump:jump?Math.round(jump.t*100):null,mission,pitch:Math.round(s.pitch*180/Math.PI),bank:Math.round(bank*180/Math.PI)};
 }
 function label(text,X,Y,px=22,colour=COLOUR.ink,align="left"){ink.font=`500 ${px}px ${FONT}`;ink.fillStyle=colour;ink.textAlign=align;ink.fillText(text,X,Y);}
 function backing(x0,w){
  const h=board.height,g=ink.createLinearGradient(0,0,0,h);g.addColorStop(0,"#0b1720");g.addColorStop(1,COLOUR.screen);
  ink.fillStyle=g;ink.fillRect(x0,0,w,h);ink.strokeStyle="rgba(110,230,255,.08)";ink.lineWidth=1;
  for(let y=8;y<h;y+=8){ink.beginPath();ink.moveTo(x0,y+.5);ink.lineTo(x0+w,y+.5);ink.stroke();}
  ink.strokeStyle="rgba(217,207,180,.35)";ink.lineWidth=3;ink.strokeRect(x0+1.5,1.5,w-3,h-3);
 }
 function drawMain(r){
  backing(0,512);
  label("Speed",24,42);label(String(r.speed),24,128,84,COLOUR.cyan);ink.font=`500 84px ${FONT}`;
  if(r.boost)label("Boost",34+ink.measureText(String(r.speed)).width,124,24,"#ffffff");
  // The speed bar: cruising up to the ship's top speed, and the last part for a boost.
  const most=200,top=95,bar=[24,156,240,14];ink.fillStyle="#13222c";ink.fillRect(...bar);
  ink.fillStyle=COLOUR.cyan;ink.fillRect(bar[0],bar[1],bar[2]*Math.min(r.speed,top)/most,bar[3]);
  if(r.speed>top){ink.fillStyle="#ffffff";ink.fillRect(bar[0]+bar[2]*top/most,bar[1],bar[2]*(Math.min(r.speed,most)-top)/most,bar[3]);}
  ink.fillStyle=COLOUR.ink;ink.fillRect(bar[0]+bar[2]*top/most-1,bar[1]-6,2,bar[3]+12);
  label("Shields",296,42);
  for(let i=0;i<3;i++){const on=i<r.shields;ink.fillStyle=on?COLOUR.cyan:"#13222c";ink.fillRect(296+i*66,58,56,26);
   if(!on){ink.strokeStyle=COLOUR.dim;ink.lineWidth=2;ink.strokeRect(297+i*66,59,54,24);}}
  label("Points",296,124);label(r.points.toLocaleString("en-GB"),296,168,40,COLOUR.cyan);
  if(r.combo>1)label("Combo ×"+r.combo,488,124,22,"#ffffff","right");
 }
 function drawAttitude(r){
  const x0=512,w=256,h=board.height,cx=x0+w/2,cy=h/2+16;backing(x0,w);label("Attitude",x0+16,34,20);
  // The horizon, tilted by the ship's bank and moved by its climb, inside a round window.
  ink.save();ink.beginPath();ink.arc(cx,cy,70,0,Math.PI*2);ink.clip();ink.fillStyle="#0e1d27";ink.fillRect(x0,0,w,h);
  // A degree of climb is a pixel, so even the steepest climb or dive keeps the horizon in the window; a rung every 10.
  ink.translate(cx,cy);ink.rotate(r.bank*Math.PI/180);ink.translate(0,r.pitch);
  ink.fillStyle="#173a4a";ink.fillRect(-120,0,240,200);ink.strokeStyle=COLOUR.cyan;ink.lineWidth=3;ink.beginPath();ink.moveTo(-100,0);ink.lineTo(100,0);ink.stroke();
  ink.lineWidth=1.5;ink.strokeStyle="rgba(110,230,255,.6)";for(let k=-6;k<=6;k++)if(k){const half=k%3?12:22;ink.beginPath();ink.moveTo(-half,-k*10);ink.lineTo(half,-k*10);ink.stroke();}
  ink.restore();ink.strokeStyle=COLOUR.ink;ink.lineWidth=3;ink.beginPath();ink.moveTo(cx-34,cy);ink.lineTo(cx-10,cy);ink.moveTo(cx+10,cy);ink.lineTo(cx+34,cy);ink.stroke();
 }
 function drawMission(r){
  const x0=768;backing(x0,256);
  if(r.jump!==null){label("Jumping",x0+16,34,20);ink.fillStyle="#13222c";ink.fillRect(x0+16,100,224,14);ink.fillStyle=COLOUR.cyan;ink.fillRect(x0+16,100,224*r.jump/100,14);}
  else if(r.mission){label("Mission",x0+16,34,20);r.mission.split(" · ").forEach((line,i)=>label(line,x0+16,92+i*44,30,COLOUR.cyan));}
  else{label("Mission",x0+16,34,20);label("None taken",x0+16,100,28,COLOUR.dim);}
 }
 let drawn="",lastDraw=-1,reads=null;
 function instruments(run,bank,time){
  if(time-lastDraw<.1&&drawn)return;lastDraw=time;
  const r=readRun(run,bank),key=JSON.stringify(r);if(key===drawn)return;drawn=key;reads=r;
  drawMain(r);if(shown.includes("attitude")){drawAttitude(r);drawMission(r);}
  boardTexture.needsUpdate=true;
 }

 // Each frame: the cockpit rides with the camera, stretched to hold its place on the screen when the view widens; the
 // star's light comes from the star; and the laser flashes green as each shot leaves.
 const centre=new THREE.Vector3(),middle=new THREE.Vector3(),toStar=new THREE.Vector3(),stretch=new THREE.Matrix4(),inverse=new THREE.Matrix4(),
  seen=new WeakSet(),light=new THREE.Vector3(),white=new THREE.Color("#ffffff");
 let flashing=0;
 // seat: where the cockpit sits, when the pilot's head is turned away from it (free look); otherwise the camera.
 function update(camera,run,{starAt,starColour,stretchBy=1,dt=0,time=0,bank=0,seat=null}){
  root.matrix.copy(seat||camera.matrixWorld).multiply(stretch.makeScale(stretchBy,stretchBy,1));root.matrixWorldNeedsUpdate=true;root.updateMatrixWorld(true);
  middle.copy(centre).applyMatrix4(root.matrixWorld);toStar.copy(starAt).sub(camera.position).normalize();
  star.position.copy(middle).addScaledVector(toStar,reach+.5);star.target.position.copy(middle);star.target.updateMatrixWorld();
  star.color.copy(starColour).lerp(white,.55);
  inverse.copy(root.matrixWorld).invert();light.copy(toStar).transformDirection(inverse);
  if(glassMat){glassMat.uniforms.sun.value.copy(toStar);glassMat.uniforms.sunLocal.value.copy(light);glassMat.uniforms.sunColour.value.copy(star.color);}
  // The bounce off the glare shield is as strong as how far ahead the star is.
  bounce.color.copy(star.color);bounce.intensity=(rich?.4:.3)*Math.max(0,-light.z);
  for(const l of run.lasers)if(!seen.has(l)){seen.add(l);if(!still)flashing=1;}
  flashing*=Math.exp(-dt*9);flash.intensity=flashing*1.4;
  instruments(run,bank,time);
 }
 function setSky(sky,env){scene.environment=env||null;if(glassMat){glassMat.uniforms.sky.value=sky||null;glassMat.uniforms.hasSky.value=sky?1:0;}}
 // Which cells of an n by n grid over the screen the cockpit's solid parts cover, for the tests: the glass and the
 // light under the lip are see-through, so they're left out.
 function mask(camera,n=40){
  const target=new THREE.WebGLRenderTarget(n,n),plain=new THREE.MeshBasicMaterial({color:"#ffffff"}),hidden=meshes.filter(m=>m.material===glassMat||m.material===mats.light||m.material===mats.shade);
  const was=renderer.getRenderTarget(),clear=renderer.getClearColor(new THREE.Color()),alpha=renderer.getClearAlpha();
  // The switches and lights are drawn in their own colours, so for this they lose them.
  const tints=[keys,leds].map(m=>{const c=m.instanceColor;m.instanceColor=null;return c;});
  for(const m of hidden)m.visible=false;scene.overrideMaterial=plain;renderer.setRenderTarget(target);renderer.setClearColor("#000000",1);renderer.clear();
  renderer.render(scene,camera);const px=new Uint8Array(n*n*4);renderer.readRenderTargetPixels(target,0,0,n,n,px);
  scene.overrideMaterial=null;for(const m of hidden)m.visible=true;[keys,leds].forEach((m,i)=>{m.instanceColor=tints[i];});renderer.setRenderTarget(was);renderer.setClearColor(clear,alpha);target.dispose();plain.dispose();
  return Array.from({length:n},(_,j)=>Array.from({length:n},(_,i)=>px[((n-1-j)*n+i)*4]>127?1:0).join(""));
 }
 let masked=null,maskKey="";
 function maskOnce(camera,n=40){const key=laid+":"+Math.round(camera.fov);if(key!==maskKey){maskKey=key;masked=mask(camera,n);}return masked;}
 const glareFade=()=>{if(!glassMat||!(light.z<-.25))return 0;const t=Math.max(0,Math.min(1,(-light.z-.25)/.3));return +(t*t*(3-2*t)).toFixed(4);};
 function info(){return {parts:meshes.length,keys:keys.count,lights:leds.count,screens:shown.slice(),shadow:star.castShadow?star.shadow.mapSize.x:0,
  glass:!!glassMat,glare:!!(glassMat&&light.z<-.25),glareFade:glareFade(),detail:!!normals,reads,bezel:mats.bezel.roughness,shade:mats.shade?meshes.filter(m=>m.material===mats.shade).length:0,bounce:bounce.intensity,light:{x:light.x,y:light.y,z:light.z},flash:flash.intensity,
  shadowAt:{x:centre.x,y:centre.y,z:centre.z},reach};}
 return {scene,layout,update,setSky,mask,maskOnce,info};
}
