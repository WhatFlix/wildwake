// Wildwake (docs/WILDWAKE.md): a world's landing valley in 3D, drawn for a landing
// (static/keys/ground.js has its rules, and static/keys/fight.js the landing). It's for the eye alone and changes
// nothing in a run.
//
// The valley is the world seen from orbit, close up. Its ground is in the world's own colours, shaped by its pattern,
// with a grain that shows underfoot and catches the light, veins of another stone, and layers in its steep faces. Rocks
// lie about it, stones are strewn over it, and crystals of a contrasting colour grow at the foot of some of the big
// rocks. Over it is a sky of the world's hue, darker overhead where a few stars show, with its star burning in it. An old world's rings arch across its sky and its moons hang there, and a cloudy world has clouds
// drifting high up. The air thickens with distance, so the ridges fade into it, and motes of dust drift on the wind.
//
// The Taurus comes down onto its pad on its engines, settles on three legs and opens its canopy, and the pilot climbs
// down its ladder. From then on the view is the pilot's own, at eye height, with the cutter at the bottom right, clear
// of the middle. Caches are graphite pods half-sunk in the ground, with a band round each glowing cyan for a part or
// violet for paint, a soft glow about it and a beam of light standing over it, so it shows from afar. Held on one, the
// cutter's beam cuts it open: the lid lifts and the glow goes out. Back aboard, the ship lifts off on its engines.
//
// The weather is the storm's, by its size. On a breezy or stormy world the motes blow along on its gusts, so the push
// the pilot feels shows. On a stormy world, where lightning will strike, a ring glows amber on the ground, filling as
// the moment nears; then a bolt comes down there, the sky's light flashes, and the ground is left scorched for a while.
// The buried cache is gold, and out of sight till the scanner finds it, when it rises out of the ground.
//
// The scenery is the world's flavour, for the eye only. On a stampede world a herd of bulls, the space herd's own,
// runs round the valley along the top of its ridges, raising dust, and swerves round a pilot up there. Under a bear
// siege, a bears' lander lies crashed nose-first on the ridges' crest, its tail up and smoke rising from it.
//
// With reduced motion, the pilot's view doesn't bob, the cutter holds still, the clouds hold still, the caches' glows
// and the strike rings don't pulse, the sky doesn't flash, the herd stands still, and there's no dust or smoke in the
// air. The ship doesn't come down or go up before the eyes: it's on its pad, and the view fades in and out.
import * as THREE from "../vendor/three.module.min.js";
import {ringBands,moonTexture,rockGeometry,cloudTexture,landerParts} from "./look.js";
import {surfaceBiome} from "./worlds.js";
import {buildPilot,posePilot,disposePilot} from "./pilot.js";
import {buildSidearm,poseSidearm,disposeSidearm} from "./kitwright.js";

const Ground=window.SebKeysGround,World=window.SebKeysWorld,Missions=window.SebKeysMissions,City=window.SebKeysCity,Rover=window.SebKeysRover,Foes=window.SebKeysFoes;
const LAND=Missions.MISSIONS.land,WALK=Ground.WALK;
// The ground reaches this far each way from the pad, in squares of this many for each look; the sky is a dome this far
// out, round the eye.
const SIZE=300,GRID={high:200,phone:150,low:110},SKY=1800;
// The world past the valley's own ground (docs/WILDWAKE.md, "Wildwake, milestone 2"): square tiles this wide, 16 to
// a side of the world, in three rings round the tile the eye is over, a point every so many metres near, in the middle
// ring and far (5 metres near at every quality, so the valley's own ground and the tiles round it stay inside the frame
// budget together); the valley's own ground covers the 4 by 4 tiles round the pad, and an edge hangs this far down from
// every tile and round the valley's ground so no crack shows where one meets the next. The rings move on once the eye is
// this far into the next tile, so walking to and fro across a tile's edge doesn't build them again and again. The haze
// starts and is full this far from the eye, before the tiles end.
const TILES_FROM={out:150,up:30};
const TILE=150,TILE_STEP={high:[5,10,37.5],phone:[5,10,37.5],low:[5,15,37.5]},HOME_TILES=2,SKIRT=4,TILE_SLACK=20,HAZE=[140,700];
// How many stones are strewn over the floor for each look, how many biome props dot the valley, how steeply the
// grain's relief stands, and how many motes of dust drift about the pilot, in a box this wide round the eye.
const STONES={high:700,phone:520,low:260},PROPS={high:115,phone:80,low:20},RELIEF=7,MOTES=240,BOX=36;
// The Taurus on the ground is this much bigger than in space, which makes it about 13 metres long; it stands this high
// on its legs, and the cockpit seat is here, in its own space.
const SCALE=2.6,STAND=2.8,SEAT=new THREE.Vector3(0,.5,-.55);
// A landing's moments, in seconds from going through the beacon: the ship dives in space till DIVE, comes down onto the
// pad by DOWN, and the pilot is out by OUT, leaving the seat at LEAVE. Going back, the pilot is in the seat by CLIMB,
// and the ship rises from the valley till RISE, then from the world out to the beacon.
const DIVE=1.6,DOWN=LAND.down,OUT=LAND.down+LAND.out,LEAVE=DOWN+.6,CLIMB=LAND.climb,RISE=LAND.climb+2.9;
// Shapes put together into one, each moved into place first: one mesh, so one draw call, for each material.
function fuse(parts){
 const pos=[],nor=[],m=new THREE.Matrix4(),n=new THREE.Matrix3(),v=new THREE.Vector3();
 for(const [geometry,at,turn,scale] of parts){
  const g=geometry.index?geometry.toNonIndexed():geometry;
  m.compose(at,new THREE.Quaternion().setFromEuler(turn||new THREE.Euler()),scale||new THREE.Vector3(1,1,1));n.getNormalMatrix(m);
  const p=g.attributes.position,q=g.attributes.normal;
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m);pos.push(v.x,v.y,v.z);v.fromBufferAttribute(q,i).applyMatrix3(n).normalize();nor.push(v.x,v.y,v.z);}
 }
 const out=new THREE.BufferGeometry();
 out.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));out.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));return out;
}
// The cutter in the pilot's right hand, in its own space, in metres: its barrel points along -z from its shroud, which
// sits at the middle. Under the barrel, a pistol grip leans back a little, and the gloved hand closes round it: the back
// of the hand on the right, four fingers wrapped round the grip's front under the trigger guard, the thumb along its
// left side, and a bone guard over the knuckles. A cuff with a band of cyan light closes the glove, and the suit's
// sleeve, with a graphite plate along it, runs from the wrist back and down out of the view.
function heldTool(mat){
 const V=(x,y,z)=>new THREE.Vector3(x,y,z),E=(x,y,z)=>new THREE.Euler(x,y,z),flat=Math.PI/2,lean=-.28;
 const metal=[[new THREE.CylinderGeometry(.0105,.0135,.17,20),V(0,0,-.075),E(flat,0,0)],
  [new THREE.CylinderGeometry(.0092,.0092,.006,16),V(0,0,-.17),E(flat,0,0)],
  [new THREE.BoxGeometry(.02,.014,.062),V(0,.019,.012)],
  [new THREE.TorusGeometry(.013,.0021,6,16,Math.PI),V(0,-.016,-.014),E(0,flat,Math.PI)]];
 const bone=[[new THREE.CylinderGeometry(.0185,.0185,.052,20),V(0,0,-.004),E(flat,0,0)],
  [new THREE.BoxGeometry(.044,.013,.022),V(.003,-.046,.002),E(lean,0,0)],
  [new THREE.CylinderGeometry(.029,.031,.03,18),V(.012,-.08,.066),E(-.95,0,-.45)]];
 const light=[[new THREE.TorusGeometry(.0125,.0027,8,24),V(0,0,-.151)],[new THREE.TorusGeometry(.0125,.0027,8,24),V(0,0,-.162)],
  [new THREE.BoxGeometry(.0035,.003,.046),V(.0102,.019,.012)]];
 const fingers=[0,1,2,3].map(i=>[new THREE.CapsuleGeometry(.0076,.025-i*.002,4,10),V(.002,-.03-i*.0155,-.003+i*.0045),E(lean,0,flat)]);
 const hand=[[new THREE.BoxGeometry(.021,.075,.032),V(0,-.046,.03),E(lean,0,0)],
  [new THREE.CapsuleGeometry(.021,.03,6,14),V(.012,-.053,.04),E(lean,0,0),V(1,1,1.2)],...fingers,
  [new THREE.CapsuleGeometry(.0078,.03,4,8),V(-.017,-.03,.026),E(flat-.35,0,.15)]];
 // The sleeve: from the wrist, back and down and a little to the right, out of the view.
 const wrist=V(.012,-.082,.068),elbow=V(.1,-.235,.42),along=elbow.clone().sub(wrist),length=along.length(),mid=wrist.clone().add(elbow).multiplyScalar(.5);
 const turn=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),along.clone().normalize()));
 const sleeve=[[new THREE.CylinderGeometry(.034,.047,length,18),mid,turn]];
 const armour=[[new THREE.BoxGeometry(.03,length*.55,.012),wrist.clone().addScaledVector(along,.32).add(V(0,.008,-.034)),turn]];
 return [[metal.concat(armour),mat.grip],[bone,mat.bone],[light,mat.emitter],[hand,mat.glove],[sleeve,mat.sleeve],
  [[[new THREE.TorusGeometry(.0305,.0017,6,28),V(.012,-.074,.06),E(-.95+flat,0,-.45)]],mat.cuff]].map(([parts,m])=>new THREE.Mesh(fuse(parts),m));
}
// The cutter's beam is cyan-white, like the ship's lights; it never wears the laser's green.
const BEAM=new THREE.Color("#bff6ff"),PART=new THREE.Color("#7debe8"),PAINT=new THREE.Color("#b49cff");
// The buried cache is gold.
const GOLD=new THREE.Color("#ffd76a");
// The motes ride the gusts this many times faster than the push the pilot feels.
const GUSTY=3;
// Lightning: its bolt starts this high over where it strikes, a little to one side, in this many pieces with this many
// forks, and shows for this long; the sky's light flashes for this long, and the ground stays scorched this long. The
// ring is amber, like any warning in the game, and the bolt blue-white.
const BOLT={top:150,lean:22,pieces:16,forks:2,forkPieces:5,show:.24,flash:.35,scorch:6};
const STRIKE=new THREE.Color("#ffb35c"),LIGHTNING=new THREE.Color("#e4ecff"),HOT=new THREE.Color("#fff4e0"),BURNT=new THREE.Color("#17120e");
// A stampede's herd: this many bulls, this much bigger than in space, running round the valley along the top of its
// ridges this far out, at this speed, in strides this often and this high, in a band this wide and this long. A bull
// swerves out round a pilot within this distance.
const HERD={n:8,size:5,r:219,speed:16,gallop:5,bound:3,wide:10,long:56,clear:18,puffs:8};
// A bear siege's lander lies crashed on the ridges' crest, up past slopes too steep to walk: its nose this far out and
// this deep in the ground, tipped up this steeply and rolled this far, this much bigger than its parts, with this
// many puffs of smoke rising from it where the look is rich.
const WRECK={r:206,sunk:3,pitch:.55,roll:.28,scale:2.2,smoke:70};
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

// The sky: each biome's palette with Rayleigh-style horizon scatter, a warm solar belt, high stars overhead, an old
// world's perspective rings, and shimmering polar aurora curtains on frozen worlds (still under reduced motion).
const SKY_VERTEX=`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const SKY_FRAGMENT=`varying vec3 vDir;uniform vec3 horizon;uniform vec3 zenith;uniform vec3 sunColour;uniform vec3 sunGlow;
uniform vec3 sunDir;uniform float sunAngle;uniform float stars;uniform float aurora;uniform float time;
uniform sampler2D bands;uniform float rings;uniform vec3 ringAxis;uniform vec3 ringTint;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){
 vec3 d=normalize(vDir);float up=max(d.y,0.);
 vec3 c=d.y<0.?horizon*.88:mix(horizon,zenith,pow(up,.44));
 float s=max(dot(d,sunDir),0.);
 // Warm atmospheric horizon scatter toward the star's azimuth.
 vec2 hDir=normalize(d.xz+vec2(1e-5)),sHor=normalize(sunDir.xz+vec2(1e-5));
 float azDot=max(dot(hDir,sHor),0.),az1=1.-up,az2=az1*az1;
 c+=sunGlow*(azDot*azDot*az2*az2)*.28;
 if(stars>.5&&up>.28)c+=vec3(step(.9991,hash(floor(d*420.)))*smoothstep(.28,.9,up)*(1.-smoothstep(.0,.35,s)))*1.15;
 if(aurora>.5&&up>.10){
  float ang=atan(d.z,d.x);
  float wave=sin(ang*3.+time*.18)*sin(ang*5.-time*.12+up*7.)+cos(ang*2.+up*10.-time*.09)*.65;
  float ribbon=smoothstep(.05,.92,wave)*smoothstep(.12,.30,up)*(1.-smoothstep(.62,.90,up));
  float curtain=smoothstep(.0,.85,sin(ang*10.+wave*2.6+time*.22)*.5+.5);
  vec3 aurCol=mix(vec3(.10,.98,.66),vec3(.48,.42,1.),smoothstep(.24,.70,up));
  c+=aurCol*ribbon*(.42+.58*curtain)*.95;
 }
 if(rings>0.&&d.y>0.){
  float den=dot(d,ringAxis);
  if(abs(den)>1e-4){float t=-ringAxis.y/den;
   if(t>0.){float k=(length(d*t-vec3(0.,-1.,0.))-1.25)/1.05;
    if(k>0.&&k<1.){vec4 b=texture2D(bands,vec2(k,.5));float lit=.5+.5*abs(dot(sunDir,ringAxis));
     c=mix(c,ringTint*b.rgb*lit*1.18,b.a*.88*smoothstep(0.,.05,d.y));}}}
 }
 c+=sunGlow*pow(s,6.)*.26+sunColour*(pow(s,28.)*.34+pow(s,200.)*.7);
 c+=sunColour*smoothstep(cos(sunAngle),cos(sunAngle*.78),s)*5.2;
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

// A strike's disc on the ground, in metres from its middle: an amber ring at its edge, and a fill reaching out to it as
// the strike nears; after the strike, a white-hot flash fading from it, and the ground scorched, darkest in the middle.
const STRIKE_VERTEX=`varying vec2 vAt;void main(){vAt=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const STRIKE_FRAGMENT=`varying vec2 vAt;uniform float radius;uniform float reach;uniform float glow;uniform float scorch;uniform float dashes;uniform vec3 tint;uniform vec3 burnt;
void main(){
 float d=length(vAt)/radius;if(d>1.)discard;
 float ring=smoothstep(.84,.92,d)*(1.-smoothstep(.97,1.,d));
 if(dashes>0.)ring=max(ring*step(.3,fract(atan(vAt.y,vAt.x)/6.2831853*dashes)),step(abs(d-.5),.03)*.7);
 float fill=(1.-smoothstep(reach-.05,reach,d))*.32,a=max(ring,fill)*glow;
 float b=scorch*(1.-smoothstep(.1,1.,d));
 gl_FragColor=a>=b?vec4(tint,a):vec4(burnt,b);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

// The ground's grain: a few octaves of noise that wraps round at its edges, so it tiles without a seam, and speckles,
// drawn once and laid over the ground's colours so it shows close up. Its relief, from the same noise, catches the
// star's light, so the ground has a texture underfoot.
function grainTextures(seed){
 const N=256,paint=document.createElement("canvas"),bump=document.createElement("canvas");paint.width=paint.height=bump.width=bump.height=N;
 const x=paint.getContext("2d"),y=bump.getContext("2d"),img=x.createImageData(N,N),rel=y.createImageData(N,N),r=World.random(seed),lift=new Float32Array(N*N);
 const at=(i,j,p)=>{i=((i%p)+p)%p;j=((j%p)+p)%p;let h=(seed^Math.imul(i,0x27d4eb2d)^Math.imul(j,0x165667b1))>>>0;h=Math.imul(h^(h>>>15),0x85ebca6b)>>>0;
  return ((h^(h>>>13))>>>0)/4294967296;};
 const soft=t=>t*t*(3-2*t);
 const wrapped=(u,v,p)=>{const i=Math.floor(u),j=Math.floor(v),a=soft(u-i),b=soft(v-j);
  return (at(i,j,p)*(1-a)+at(i+1,j,p)*a)*(1-b)+(at(i,j+1,p)*(1-a)+at(i+1,j+1,p)*a)*b;};
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  let n=0,amp=.5;for(let o=0,p=8;o<4;o++,p*=2,amp*=.55)n+=(wrapped(i/N*p,j/N*p,p)*2-1)*amp;
  const speck=r()-.5,k=Math.max(0,Math.min(255,Math.round(222+n*48+speck*16)));
  img.data.set([k,k,k,255],(j*N+i)*4);lift[j*N+i]=n+speck*.1;
 }
 // The relief: how the grain slopes each way, as a normal map that wraps as the grain does.
 const h=(i,j)=>lift[((j+N)%N)*N+(i+N)%N];
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const dx=(h(i+1,j)-h(i-1,j))*RELIEF,dy=(h(i,j-1)-h(i,j+1))*RELIEF,l=Math.hypot(dx,dy,1);
  rel.data.set([Math.round((.5-dx/l*.5)*255),Math.round((.5-dy/l*.5)*255),Math.round((.5+.5/l)*255),255],(j*N+i)*4);
 }
 x.putImageData(img,0,0);y.putImageData(rel,0,0);
 const tile=t=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(SIZE*2/7,SIZE*2/7);t.anisotropy=4;return t;};
 const map=tile(new THREE.CanvasTexture(paint));map.colorSpace=THREE.SRGBColorSpace;
 return {map,relief:tile(new THREE.CanvasTexture(bump))};
}
// Soft billowing sky clouds for the overhead valley canopy (seamless 2D wrapped fBm, never stretched planetary bands).
function skyCloudTexture(seed,wispy=false,size=256){
 const N=size,c=document.createElement("canvas");c.width=c.height=N;
 const ctx=c.getContext("2d"),img=ctx.createImageData(N,N);
 const at=(i,j,p)=>{i=((i%p)+p)%p;j=((j%p)+p)%p;let h=(seed^Math.imul(i,0x27d4eb2d)^Math.imul(j,0x165667b1))>>>0;h=Math.imul(h^(h>>>15),0x85ebca6b)>>>0;
  return ((h^(h>>>13))>>>0)/4294967296;};
 const soft=t=>t*t*(3-2*t);
 const wrapped=(u,v,p)=>{const i=Math.floor(u),j=Math.floor(v),a=soft(u-i),b=soft(v-j);
  return (at(i,j,p)*(1-a)+at(i+1,j,p)*a)*(1-b)+(at(i,j+1,p)*(1-a)+at(i+1,j+1,p)*a)*b;};
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const u=i/N,v=j/N;
  let n=0,amp=.52;for(let o=0,p=4;o<4;o++,p*=2,amp*=.52)n+=wrapped(u*p,v*p,p)*amp;
  const edge=wispy?.58:.47,a=Math.max(0,Math.min(1,(n-edge)/(1-edge)));
  // Fade smoothly near the horizon edge (bottom of the dome) and zenith pole so there's never a pinch or cut edge.
  const fade=Math.min(1,v*5)*Math.min(1,Math.max(0,(1-v)/.34));
  const puff=Math.pow(a,wispy?1.65:1.15)*fade*fade*(3-2*fade);
  const lit=Math.round(220+puff*35);
  img.data.set([lit,lit,Math.min(255,lit+4),Math.round(puff*255)],(j*N+i)*4);
 }
 ctx.putImageData(img,0,0);
 const t=new THREE.CanvasTexture(c);t.wrapS=THREE.RepeatWrapping;t.wrapT=THREE.ClampToEdgeWrapping;t.repeat.set(3,1);t.colorSpace=THREE.SRGBColorSpace;return t;
}
// A soft round glow, for the light about each cache still shut.
function glowTexture(){
 const c=document.createElement("canvas");c.width=c.height=64;const x=c.getContext("2d"),g=x.createRadialGradient(32,32,0,32,32,32);
 g.addColorStop(0,"rgba(255,255,255,1)");g.addColorStop(.3,"rgba(255,255,255,.45)");g.addColorStop(1,"rgba(255,255,255,0)");
 x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);
}

export function createSurface(renderer,{quality="high",rich=true,shadow=0,still=false,ship:makeShip,herd:makeHerd=null,pack:makePack=null,calves:makeCalves=null}={}){
 const scene=new THREE.Scene();scene.fog=new THREE.Fog("#9aa6c2",HAZE[0],HAZE[1]);
 // The air's light: the star, from wherever it stands in this world's sky, and the sky's own light from above.
 const sun=new THREE.DirectionalLight("#fff4e0",3.6),sky=new THREE.HemisphereLight("#9aa6c2","#3a3530",.78);scene.add(sun,sun.target,sky);
 if(shadow>0){
  renderer.shadowMap.enabled=true;sun.castShadow=true;sun.shadow.mapSize.set(shadow,shadow);
  const s=sun.shadow.camera;s.left=s.bottom=-45;s.right=s.top=45;s.near=1;s.far=400;sun.shadow.bias=-.0004;sun.shadow.normalBias=.5;
 }
 // The sky's dome rides with the eye; the rings, moons and clouds ride with it, as they're far beyond the valley.
 const heavens=new THREE.Group();scene.add(heavens);
 const skyMaterial=new THREE.ShaderMaterial({vertexShader:SKY_VERTEX,fragmentShader:SKY_FRAGMENT,side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{horizon:{value:new THREE.Color()},zenith:{value:new THREE.Color()},sunColour:{value:new THREE.Color()},sunGlow:{value:new THREE.Color("#ffe5b0")},
   sunDir:{value:new THREE.Vector3(0,1,0)},sunAngle:{value:.04},stars:{value:1},aurora:{value:0},time:{value:0},
   bands:{value:null},rings:{value:0},ringAxis:{value:new THREE.Vector3(0,1,0)},ringTint:{value:new THREE.Color()}}});
 const dome=new THREE.Mesh(new THREE.SphereGeometry(SKY,48,24),skyMaterial);dome.renderOrder=-10;heavens.add(dome);
 // The Taurus, on its legs, with a ladder down from the cockpit on its left.
 const craft=new THREE.Group();let body=makeShip();body.scale.setScalar(SCALE);craft.add(body);scene.add(craft);
 const legMaterial=new THREE.MeshStandardMaterial({color:"#2a2e35",metalness:.8,roughness:.35});
 const legs=new THREE.Group();
 for(const [x,z] of [[0,-3.6],[-2,2.6],[2,2.6]]){
  const leg=new THREE.Mesh(new THREE.CylinderGeometry(.12,.16,1.9,8),legMaterial);leg.position.set(x,-1.95,z);legs.add(leg);
  const foot=new THREE.Mesh(new THREE.CylinderGeometry(.42,.5,.14,12),legMaterial);foot.position.set(x,-2.82,z);legs.add(foot);
 }
 const ladder=new THREE.Group(),rail=new THREE.BoxGeometry(.05,3,.05),rung=new THREE.BoxGeometry(.05,.05,.5);
 for(const z of [-.25,.25]){const m=new THREE.Mesh(rail,legMaterial);m.position.set(0,0,z);ladder.add(m);}
 for(let i=0;i<6;i++){const m=new THREE.Mesh(rung,legMaterial);m.position.set(0,-1.25+i*.5,0);ladder.add(m);}
 ladder.position.set(-2.5,-1.2,-1.6);ladder.rotation.z=-.18;
 craft.add(legs,ladder);
 // The rover's ramp at the ship's tail (static/keys/rover.js): hinged under the tail, folded up against it till the rover
 // is called out, then down to the ground behind the ship, and down while the rover's out. In the craft's own frame, the
 // tail is towards +z.
 const RAMP_AT={y:Rover.RAMP.high-STAND,z:-Rover.RAMP.hold+2.6},rampLong=Math.hypot(-Rover.RAMP.foot-RAMP_AT.z,Rover.RAMP.high),rampDown=Math.atan2(Rover.RAMP.high,-Rover.RAMP.foot-RAMP_AT.z);
 const ramp=new THREE.Group();ramp.position.set(0,RAMP_AT.y,RAMP_AT.z);
 {const plank=new THREE.Mesh(new THREE.BoxGeometry(2.5,.12,rampLong),legMaterial);plank.position.set(0,0,rampLong/2);ramp.add(plank);
  const treads=new THREE.MeshStandardMaterial({color:"#4a505a",metalness:.6,roughness:.6});
  for(let i=1;i<9;i++){const t=new THREE.Mesh(new THREE.BoxGeometry(2.3,.06,.12),treads);t.position.set(0,.08,i*rampLong/9);ramp.add(t);}}
 ramp.rotation.x=-Math.PI/2;craft.add(ramp);
 craft.traverse(o=>{if(o.isMesh&&shadow>0){o.castShadow=true;o.receiveShadow=true;}});
 let canopy=body.userData.canopy,shut={y:canopy.position.y,x:canopy.rotation.x};
 // The rover: a low six-wheeled body in a warm sand colour on a dark chassis, an open cab with a roll bar and a seat,
 // and two lamps at its front. Its front is towards -z, as the ship's nose is. Made once, and drawn only while it's out.
 const rover=new THREE.Group(),wheels=[],driver=new THREE.Group();
 {const R=Rover.DRIVE,shell=new THREE.MeshStandardMaterial({color:"#c9a35f",metalness:.25,roughness:.55}),dark=new THREE.MeshStandardMaterial({color:"#23262c",metalness:.5,roughness:.6});
  roverPaint={shell,dark,own:{shell:shell.color.clone(),dark:dark.color.clone()}};
  const tyre=new THREE.MeshStandardMaterial({color:"#191a1d",metalness:.1,roughness:.9}),lamp=new THREE.MeshStandardMaterial({color:"#fff2cf",emissive:"#ffe2a0",emissiveIntensity:1.4});
  const chassis=new THREE.Mesh(new THREE.BoxGeometry(R.width-.3,.3,R.length),dark);chassis.position.y=.62;rover.add(chassis);
  const tub=new THREE.Mesh(new THREE.BoxGeometry(R.width-.2,.45,R.length*.62),shell);tub.position.set(0,1,.25);rover.add(tub);
  const nose=new THREE.Mesh(new THREE.BoxGeometry(R.width-.35,.32,R.length*.32),shell);nose.position.set(0,.94,-R.length*.36);nose.rotation.x=-.12;rover.add(nose);
  const seat=new THREE.Mesh(new THREE.BoxGeometry(.7,.5,.12),dark);seat.position.set(0,1.45,.55);rover.add(seat);
  const bar=new THREE.Mesh(new THREE.TorusGeometry(.85,.06,6,16,Math.PI),dark);bar.position.set(0,1.22,.85);rover.add(bar);
  for(const x of [-.55,.55]){const l=new THREE.Mesh(new THREE.SphereGeometry(.09,10,8),lamp);l.position.set(x,.92,-R.length/2+.02);rover.add(l);}
  const wheel=new THREE.CylinderGeometry(.42,.42,.3,14);wheel.rotateZ(Math.PI/2);
  for(const x of [-(R.width/2-.1),R.width/2-.1])for(const z of [-1.15,0,1.15]){const w=new THREE.Mesh(wheel,tyre);w.position.set(x,.42,z);rover.add(w);wheels.push(w);
   const hub=new THREE.Mesh(new THREE.BoxGeometry(.32,.12,.5),dark);w.add(hub);}
  // The armoured EVA pilot at the wheel, seen from behind: sculpted shoulders, thruster pack, helmet and visor.
  const suit=new THREE.MeshStandardMaterial({color:"#dfe6ea",metalness:.18,roughness:.44}),
   armour=new THREE.MeshStandardMaterial({color:"#2a323e",metalness:.42,roughness:.52}),
   visor=new THREE.MeshStandardMaterial({color:"#101b2a",metalness:.88,roughness:.12,emissive:"#255e7a",emissiveIntensity:.35});
  const V=(x,y,z)=>new THREE.Vector3(x,y,z),E=(x,y,z)=>new THREE.Euler(x,y,z);
  driver.add(
   new THREE.Mesh(fuse([
    [new THREE.BoxGeometry(.46,.42,.26),V(0,1.62,.44)],
    [new THREE.SphereGeometry(.12,10,8),V(-.29,1.76,.44)],[new THREE.SphereGeometry(.12,10,8),V(.29,1.76,.44)],
    [new THREE.SphereGeometry(.22,14,12),V(0,2.03,.43),null,V(.96,1.02,1.04)],
    [new THREE.BoxGeometry(.32,.36,.16),V(0,1.64,.62)]]),suit),
   new THREE.Mesh(fuse([
    [new THREE.CylinderGeometry(.13,.15,.08,12),V(0,1.84,.44)],
    [new THREE.BoxGeometry(.36,.14,.18),V(0,1.5,.63)],
    [new THREE.CylinderGeometry(.055,.065,.1,8),V(-.09,1.42,.63)],[new THREE.CylinderGeometry(.055,.065,.1,8),V(.09,1.42,.63)],
    [new THREE.CylinderGeometry(.055,.055,.05,8),V(-.21,2.03,.43),E(0,0,Math.PI/2)],[new THREE.CylinderGeometry(.055,.055,.05,8),V(.21,2.03,.43),E(0,0,Math.PI/2)]]),armour),
   new THREE.Mesh(fuse([[new THREE.SphereGeometry(.195,14,10,0,Math.PI*2,0,Math.PI*.52),V(0,2.03,.31),E(Math.PI/2,0,0)]]),visor));
  rover.add(driver);
 }
 rover.visible=false;scene.add(rover);paintRover();
 if(shadow>0)rover.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 // A new design from the hangar: the ship on its pad is built again from it, in the same place, casting shadows as the
 // one before did.
 function setShip(make){
  const next=make();next.scale.setScalar(SCALE);next.position.copy(body.position);next.rotation.copy(body.rotation);
  craft.remove(body);body.traverse(m=>{m.geometry?.dispose();if(m.material){for(const k of ["map","bumpMap","roughnessMap"])m.material[k]?.dispose();m.material.dispose();}});
  body=next;craft.add(body);if(shadow>0)body.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  canopy=body.userData.canopy;shut={y:canopy.position.y,x:canopy.rotation.x};
  paintRover();
 }
 // The rover wears the ship's paint (static/keys/shipwright.js's materials): its body the ship's panels, its chassis
 // and roll bar the ship's trim, so painting the ship in the hangar paints the rover too. Until the rover is made, or
 // on a ship with no such materials, it keeps its own sand and graphite.
 var roverPaint;// var with no value here: the rover (made above) and setShip both reach it before this line runs
 function paintRover(){
  if(!roverPaint)return;const found={};
  body.traverse(o=>{if(o.isMesh&&o.material&&!Array.isArray(o.material)&&o.material.name&&!found[o.material.name])found[o.material.name]=o.material.color;});
  roverPaint.shell.color.copy(found.panels||roverPaint.own.shell);roverPaint.dark.color.copy(found.trim||roverPaint.own.dark);
 }

 // The cutter, held in the pilot's right hand at the bottom right of the view: a graphite barrel with a bone shroud,
 // a cyan emitter at its tip and a charge strip along its pack, on a pistol grip in a gloved hand, whose wrist and the
 // suit's sleeve run down out of the view. Its beam, when it cuts, runs from the emitter to the cache. Each material's
 // parts are fused into one mesh, so the hand and the cutter cost six draw calls; they cast no shadows on the valley.
 const tool=new THREE.Group(),bone=new THREE.MeshStandardMaterial({color:"#8f8571",metalness:.15,roughness:.5}),
  grip=new THREE.MeshStandardMaterial({color:"#23272d",metalness:.6,roughness:.55}),
  emitter=new THREE.MeshStandardMaterial({color:"#6ee6ff",emissive:"#6ee6ff",emissiveIntensity:1.2}),
  glove=new THREE.MeshStandardMaterial({color:"#2b3139",metalness:.1,roughness:.72}),
  sleeve=new THREE.MeshStandardMaterial({color:"#a69e8c",metalness:.05,roughness:.88}),
  cuff=new THREE.MeshStandardMaterial({color:"#6ee6ff",emissive:"#6ee6ff",emissiveIntensity:.7});
 tool.add(...heldTool({bone,grip,emitter,glove,sleeve,cuff}));
 tool.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;}});scene.add(tool);
 // The sidearm in the same hand (docs/WILDWAKE.md, "Sidearms", step 4; the models are static/keys/kitwright.js):
 // drawn in place of the cutter while it's the one in use, its grip where the cutter's is, and the cutter back for a
 // cache, a level site or a bear in the beam's reach. The cutter's barrel, shroud and light are hidden then; the glove,
 // cuff and sleeve stay. It's built again only when the design in hand changes. It recoils and flashes from the moment a
 // volley leaves, and holds still with reduced motion.
 const cutterParts=tool.children.slice(0,3),SIDEARM_GRIP=new THREE.Vector3(.002,-.044,.004),SIDEARM_LONG=.24;
 let sidearm=null,sidearmFor="";
 function holdSidearm(design){
  const key=design?JSON.stringify(design):"";if(key===sidearmFor)return;
  if(sidearm){tool.remove(sidearm);disposeSidearm(sidearm);sidearm=null;}
  sidearmFor=key;if(!design)return;
  // The models are true to size; in the hand, each is scaled to the cutter's length, so the longest frame still sits
  // at the bottom right, clear of the sights.
  sidearm=buildSidearm(design);const size=new THREE.Box3().setFromObject(sidearm).getSize(new THREE.Vector3());
  sidearm.scale.setScalar(Math.min(1,SIDEARM_LONG/Math.max(size.z,1e-3)));sidearm.position.copy(SIDEARM_GRIP);sidearm.rotation.x=-.06;
  sidearm.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;o.frustumCulled=false;}});tool.add(sidearm);
 }
 // Where the cutter is held, as a share of the view's half width and half height out from its middle, this far in front
 // of the eye, so it sits at the bottom right on a phone held upright or a wide screen alike: higher on a narrow screen,
 // so the hand keeps above the stick and Jets, and lower on a wide one; a little smaller on a narrow screen, where
 // anything this close looks bigger; and its emitter's tip.
 // The pilot, seen from behind when the view on foot is "behind" (static/keys/pilot.js), casting a shadow on the valley.
 let figure=null,footView="eye",swing=0;
 // The figure in the suit the pilot chose (static/keys/suit.js): built again, in the same place, when it changes.
 function setSuit(look){
  const next=buildPilot(look||undefined);next.visible=false;if(shadow<=0)next.traverse(o=>{if(o.isMesh)o.castShadow=false;});
  if(figure){next.position.copy(figure.position);next.rotation.copy(figure.rotation);next.visible=figure.visible;scene.remove(figure);disposePilot(figure);}
  figure=next;scene.add(figure);
 }
 setSuit(null);
 const setFootView=v=>{footView=v==="behind"?"behind":"eye";};
 let driveView="behind";const setDriveView=v=>{driveView=v==="seat"?"seat":"behind";};
 // The view from behind: over the right shoulder, this far back and up, aimed at the point the pilot looks at this far
 // ahead, so the sights in the middle of the screen still mark what the pilot reaches. It never goes below the ground.
 const BEHIND={back:3.4,up:.55,side:.55,aim:12,clear:.5};
 const HOLD={x:.62,y:[.3,.5],size:[.76,1],far:.36,most:.15},TIP=new THREE.Vector3(0,0,-.172),toolAt=new THREE.Vector3(),grasp=new THREE.Vector3(0,-.05,.035);
 let lagYaw=0,lastYaw=null;
 const beam=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,1,6,1,true).translate(0,.5,0).rotateX(Math.PI/2),
  new THREE.MeshBasicMaterial({color:BEAM.clone().multiplyScalar(3),transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
 beam.visible=false;scene.add(beam);
 // A veil over the view, in the world's air colour, as the ship comes in and goes out.
 const veil=new THREE.Mesh(new THREE.PlaneGeometry(4,4),new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:0,depthTest:false,depthWrite:false,fog:false}));
 veil.renderOrder=1000;scene.add(veil);
 // Dust kicked up as the ship comes down and goes up, where the look is rich.
 const DUST=rich&&!still?90:0,dustPos=new Float32Array(Math.max(1,DUST)*3),dustGeo=new THREE.BufferGeometry(),dustSeeds=[];
 dustGeo.setAttribute("position",new THREE.BufferAttribute(dustPos,3));
 const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:"#cbbfa8",size:1.4,transparent:true,opacity:0,depthWrite:false}));
 dust.frustumCulled=false;scene.add(dust);
 {const r=World.random(41);for(let i=0;i<DUST;i++)dustSeeds.push([r()*Math.PI*2,.4+r()*.6,r()]);}
 // Motes of the world's dust drifting on the wind round the pilot, where the look is rich. They're laid out in the
 // valley and blow along, in a box that moves with the eye. With reduced motion there are none.
 const MOTED=rich&&!still?MOTES:0,motePos=new Float32Array(Math.max(1,MOTED)*3),moteGeo=new THREE.BufferGeometry(),moteSeeds=new Float32Array(Math.max(1,MOTED)*3);
 moteGeo.setAttribute("position",new THREE.BufferAttribute(motePos,3));
 {const r=World.random(77);for(let i=0;i<MOTED*3;i++)moteSeeds[i]=r();}
 const motes=new THREE.Points(moteGeo,new THREE.PointsMaterial({color:"#ffffff",size:.09,map:MOTED?glowTexture():null,transparent:true,opacity:.6,depthWrite:false}));
 motes.frustumCulled=false;motes.visible=false;scene.add(motes);
 const WIND={x:1.6,y:.1,z:.7},lay=(seed,drift,eye,box)=>{const o=eye-box/2;return o+(((seed*box+drift-o)%box)+box)%box;};
 // How far the wind has blown the motes, on its gusts.
 const blown={x:0,z:0};

 // The places to find on a world (static/keys/places.js), each drawn where it lies, the nearest way round the wrap, and
 // each within its place's level footprint (6 metres round its middle): the waymark, a ring of the Starherd's standing
 // on two stone posts, lit in the world's colours; a vein, a cluster of crystals of the world's own resource; a wreck, an
 // old ship's hull half sunk in the ground; and a ruin, a ring of standing stones round a fallen slab. Past the haze
 // only the waymark's ring is drawn, above the haze, so its top shows from anywhere on the world. Nothing moves.
 const placeStone=new THREE.MeshStandardMaterial({color:"#8f8a7d",roughness:.93}),placeHull=new THREE.MeshStandardMaterial({color:"#505660",metalness:.5,roughness:.62});
 const veinGlow=new THREE.MeshStandardMaterial({color:new THREE.Color(),emissive:new THREE.Color(),emissiveIntensity:.55,roughness:.3,metalness:.1});
 const wayRing=new THREE.MeshBasicMaterial({color:new THREE.Color(),fog:false});
 const WAYMARK={r:5.2,tube:.55,up:11,post:5.2};
 let placesFor=null,placed=[];
 function forgetPlaces(){for(const k of placed){scene.remove(k.group);k.group.traverse(m=>{if(m.geometry)m.geometry.dispose();});}placed=[];placesFor=null;}
 function layPlaces(v,list){
  forgetPlaces();placesFor=list;
  const hue=v.hue/360;wayRing.color.setHSL(hue,.75,.62).multiplyScalar(1.5);
  veinGlow.color.setHSL(((v.hue+180)%360)/360,.7,.55);veinGlow.emissive.copy(veinGlow.color).multiplyScalar(.6);
  for(const p of list){
   const group=new THREE.Group(),own=World.random(World.hash("place:"+v.id+":"+p.id));group.rotation.y=p.turn;let far=null,posts=null;
   if(p.kind==="waymark"){
    const W=WAYMARK;
    posts=new THREE.Mesh(fuse([[new THREE.CylinderGeometry(.42,.6,W.up,8),new THREE.Vector3(-W.post,W.up/2-.4,0)],[new THREE.CylinderGeometry(.42,.6,W.up,8),new THREE.Vector3(W.post,W.up/2-.4,0)]]),placeStone);
    far=new THREE.Mesh(new THREE.TorusGeometry(W.r,W.tube,10,48),wayRing);far.position.y=W.up;
    group.add(posts,far);
   }else if(p.kind==="vein"){
    const parts=[];
    for(let i=0;i<7;i++){const a=own()*Math.PI*2,d=own()*2.4,h=1.2+own()*2;
     parts.push([new THREE.ConeGeometry(.35+own()*.35,h,6),new THREE.Vector3(Math.cos(a)*d,h/2-.25,Math.sin(a)*d),new THREE.Euler((own()-.5)*.6,own()*3,(own()-.5)*.6)]);}
    group.add(new THREE.Mesh(fuse(parts),veinGlow));
   }else if(p.kind==="wreck"){
    // Lying along its length, rolled onto its side a little and nose down, half under the ground.
    const hull=new THREE.Mesh(fuse([[new THREE.CylinderGeometry(1.6,2,9.5,12),new THREE.Vector3(0,.3,0),new THREE.Euler(0,0,Math.PI/2)],
     [new THREE.BoxGeometry(.22,2.2,2.4),new THREE.Vector3(4.2,1.9,0),new THREE.Euler(.3,0,0)],[new THREE.ConeGeometry(1.6,2.4,12),new THREE.Vector3(-5.9,.3,0),new THREE.Euler(0,0,Math.PI/2)]]),placeHull);
    hull.rotation.set(.32,0,-.14);group.add(hull);
   }else{
    const parts=[];
    for(let i=0;i<6;i++){const a=i/6*Math.PI*2+own()*.3,h=2+own()*1.4,fallen=i===4;
     parts.push([new THREE.BoxGeometry(.9,h,.6),new THREE.Vector3(Math.cos(a)*4,fallen?.3:h/2-.2,Math.sin(a)*4),new THREE.Euler(fallen?Math.PI/2:0,-a,fallen?.2:(own()-.5)*.12)]);}
    parts.push([new THREE.BoxGeometry(2.6,.5,1.5),new THREE.Vector3(0,.15,0),new THREE.Euler(.06,0,-.08)]);
    group.add(new THREE.Mesh(fuse(parts),placeStone));
   }
   group.traverse(m=>{if(m.isMesh){m.castShadow=shadow>0;m.receiveShadow=shadow>0;}});
   scene.add(group);placed.push({p,group,far,posts});
  }
 }
 // Each place where it lies the nearest way round from the eye; within the haze drawn whole, past it only the waymark's
 // ring. What's shown, for the page's tests.
 function posePlaces(eye){
  const near=[];let waymark=null;
  for(const k of placed){
   const d=Ground.toward(eye,k.p),dist=Math.hypot(d.x,d.z),inHaze=dist<HAZE[1]+40;
   k.group.position.set(eye.x+d.x,k.p.y,eye.z+d.z);
   if(k.far){k.group.visible=true;k.posts.visible=inHaze;waymark={distance:Math.round(dist),above:!inHaze};}else k.group.visible=inHaze;
   if(inHaze)near.push(k.p.id);
  }
  return {drawn:placed.length,near,waymark};
 }

 // Lightning: a disc lying on the ground for each strike, kept till its scorch fades, and the bolt, in pieces.
 const strikeMaterial=new THREE.ShaderMaterial({vertexShader:STRIKE_VERTEX,fragmentShader:STRIKE_FRAGMENT,transparent:true,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{radius:{value:1},reach:{value:0},glow:{value:0},scorch:{value:0},dashes:{value:0},
   tint:{value:new THREE.Color()},burnt:{value:BURNT.clone()}}});
 const strikes=new Map();
 // The level site (Wildwake's outposts): a ring of light lying on the ground, till an outpost stands there; then its
 // pad, eight-sided in graphite, and its beacon, a mast with a lamp at the top that blinks slowly, and holds still with
 // reduced motion. The ring and the lamp are teal, the game's colour for what's yours, never a warning's amber.
 const SITE_GLOW=new THREE.Color("#7debe8");
 const siteRing=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:SITE_GLOW.clone().multiplyScalar(1.6),transparent:true,opacity:.85,depthWrite:false}));
 siteRing.renderOrder=2;siteRing.frustumCulled=false;siteRing.visible=false;scene.add(siteRing);
 const outpost=new THREE.Group();outpost.visible=false;scene.add(outpost);
 const postSteel=new THREE.MeshStandardMaterial({color:"#8a9099",metalness:.45,roughness:.55}),postGlow=new THREE.MeshBasicMaterial({color:SITE_GLOW.clone().multiplyScalar(1.8)});
 const postPad=new THREE.Mesh(new THREE.CylinderGeometry(2.6,2.8,.4,8),postSteel);postPad.position.y=.12;
 // A teal band round the pad's edge, and a small square marked in the middle where a ship would set down.
 const postRim=new THREE.Mesh(new THREE.TorusGeometry(2.62,.07,6,8).rotateX(Math.PI/2).rotateY(Math.PI/8),postGlow);postRim.position.y=.33;
 const postMark=new THREE.Mesh(new THREE.RingGeometry(.7,.85,4).rotateX(-Math.PI/2).rotateY(Math.PI/4),postGlow);postMark.position.y=.33;
 const postMast=new THREE.Mesh(new THREE.CylinderGeometry(.09,.13,2.9,8),postSteel);postMast.position.set(2.05,1.6,0);
 const postLamp=new THREE.Mesh(new THREE.SphereGeometry(.32,14,10),new THREE.MeshBasicMaterial({color:SITE_GLOW.clone().multiplyScalar(2.4)}));postLamp.position.set(2.05,3.2,0);
 outpost.add(postPad,postRim,postMark,postMast,postLamp);
 // Its mine (static/keys/mine.js), beside the pad: a squat graphite rig on three legs, its drill head turning slowly in the
 // game's teal, still with reduced motion; and its shield dome, a faint teal shell over pad and mine that the pilot walks
 // through. Both stand only once built.
 const mineRig=new THREE.Group();mineRig.position.set(-4,0,0);
 const rigBase=new THREE.Mesh(new THREE.CylinderGeometry(.95,1.1,.5,6),postSteel);rigBase.position.y=.25;
 const rigTower=new THREE.Mesh(new THREE.CylinderGeometry(.28,.5,2.4,6),postSteel);rigTower.position.y=1.6;
 const rigHead=new THREE.Group();rigHead.position.y=2.9;
 const rigCap=new THREE.Mesh(new THREE.CylinderGeometry(.62,.62,.3,6),postSteel),rigBand=new THREE.Mesh(new THREE.TorusGeometry(.62,.06,6,6).rotateX(Math.PI/2),postGlow);
 const rigBit=new THREE.Mesh(new THREE.ConeGeometry(.22,.9,6).rotateX(Math.PI),postGlow);rigBit.position.set(.38,-.4,0);
 rigHead.add(rigCap,rigBand,rigBit);mineRig.add(rigBase,rigTower,rigHead);
 // Its deeper drill (static/keys/mine.js): the tower stands taller, ringed by a second teal band.
 const rigDeep=new THREE.Mesh(new THREE.TorusGeometry(.42,.05,6,6).rotateX(Math.PI/2),postGlow);rigDeep.position.y=1.9;rigDeep.visible=false;mineRig.add(rigDeep);
 for(let i=0;i<3;i++){const a=i/3*Math.PI*2,leg=new THREE.Mesh(new THREE.CylinderGeometry(.06,.08,2.1,5),postSteel);
  leg.position.set(Math.cos(a)*.75,1,Math.sin(a)*.75);leg.rotation.set(Math.sin(a)*.32,0,-Math.cos(a)*.32);mineRig.add(leg);}
 const domeShell=new THREE.Mesh(new THREE.SphereGeometry(6.2,32,14,0,Math.PI*2,0,Math.PI/2),
  new THREE.MeshBasicMaterial({color:SITE_GLOW.clone(),transparent:true,opacity:.14,depthWrite:false,side:THREE.DoubleSide}));
 domeShell.renderOrder=3;domeShell.position.x=-1;
 // Its repair bay (static/keys/mine.js), on the far side of the pad: a low graphite cradle with a teal plus on its lid.
 const repairBay=new THREE.Group();repairBay.position.set(0,0,-4);
 const bayBase=new THREE.Mesh(new THREE.BoxGeometry(2.2,.6,1.6),postSteel);bayBase.position.y=.3;
 const bayBar=new THREE.Mesh(new THREE.BoxGeometry(1.1,.06,.28),postGlow),bayPost=new THREE.Mesh(new THREE.BoxGeometry(.28,.06,1.1),postGlow);
 bayBar.position.y=bayPost.position.y=.63;repairBay.add(bayBase,bayBar,bayPost);
 mineRig.visible=domeShell.visible=repairBay.visible=false;outpost.add(mineRig,domeShell,repairBay);
 let siteFor=null;
 // The ring follows the ground under it, as a strike's disc does.
 function laySite(v,site){
  const g=new THREE.RingGeometry(site.r-.2,site.r,64,1).rotateX(-Math.PI/2),p=g.attributes.position,memo=new Map();
  for(let i=0;i<p.count;i++)p.setY(i,drawnHeight(v,site.x+p.getX(i),site.z+p.getZ(i),memo)-site.y+.06);
  siteRing.geometry.dispose();siteRing.geometry=g;siteRing.position.set(site.x,site.y,site.z);outpost.position.set(site.x,site.y,site.z);siteFor=site;
 }
 const bolt=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,5,1,true).translate(0,.5,0),new THREE.MeshBasicMaterial({color:LIGHTNING.clone().multiplyScalar(4),
  transparent:true,opacity:1,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}),BOLT.pieces+BOLT.forks*BOLT.forkPieces);
 bolt.count=0;bolt.visible=false;bolt.frustumCulled=false;scene.add(bolt);
 let boltFor=null,flash=0;

 // Bears on foot, coming at the pilot, and the bulls the cutter's beam turns them into, running off: as many as can be
 // about at once.
 // Room for the most bears about at once, and the wild bears in the open country (Ground.WILD) besides.
 const PACK=Math.max(...Ground.PROWL.most)+Math.max(...Ground.WILD.count),CALVES=Math.max(...Ground.PROWL.most)+Math.max(...Ground.WILD.count)+1,pack=makePack?makePack(PACK):null,calves=makeCalves?makeCalves(CALVES):null;
 const packMatrices=Array.from({length:PACK},()=>new THREE.Matrix4()),calfMatrices=Array.from({length:CALVES},()=>new THREE.Matrix4());
 if(pack)scene.add(pack.group);if(calves)scene.add(calves.group);
 // What the bears on foot are about to do (static/keys/foes.js), shown on the ground before it's done. A Grizzly rearing
 // up has the line it will charge marked out in amber arrowheads, pale while it still turns to the pilot and bright once
 // it's fixed. A Polar's ice has a ring where it will land, like lightning's but pale blue, in dashes, with a second ring
 // inside it, so the two are never told apart by colour alone; the lump itself is seen in the Polar's paws, then in the
 // air. The rings are made once and laid again for each lump, so nothing is built while the bears are about.
 const LANE={gap:1.7,most:18,lift:.1},LANES=Math.max(...Foes.SQUAD.attack)*LANE.most,ICES=Math.max(...Foes.SQUAD.ice)+2,LUMPS=PACK+ICES,ICE=new THREE.Color("#bfe9ff");
 const arrowhead=new THREE.BufferGeometry();
 arrowhead.setAttribute("position",new THREE.Float32BufferAttribute([0,0,-.55, .85,0,.25, .85,0,.65, 0,0,-.55, .85,0,.65, 0,0,-.15, 0,0,-.55, -.85,0,.65, -.85,0,.25, 0,0,-.55, 0,0,-.15, -.85,0,.65],3));
 const lane=new THREE.InstancedMesh(arrowhead,new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.9,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),LANES);
 const lumps=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.42,0),new THREE.MeshStandardMaterial({color:"#cdefff",emissive:"#7fc8ee",emissiveIntensity:.55,roughness:.25,metalness:.05,flatShading:true}),LUMPS);
 lane.setColorAt(0,new THREE.Color("#ffffff"));for(const o of [lane,lumps]){o.count=0;o.visible=false;o.frustumCulled=false;scene.add(o);}lane.renderOrder=2;
 const iceRings=Array.from({length:ICES},()=>{const material=strikeMaterial.clone();material.uniforms.dashes.value=8;material.uniforms.radius.value=Foes.POLAR.r;
  const mesh=new THREE.Mesh(new THREE.RingGeometry(.01,Foes.POLAR.r,32,3).rotateX(-Math.PI/2),material);mesh.renderOrder=2;mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  return {mesh,id:null,x:0,z:0,flat:mesh.geometry.attributes.position.array.slice(),heights:new Map()};});
 const laneInk=new THREE.Color(),iceSpot={x:0,y:0,z:0};
 function layIce(k,l){
  const p=k.mesh.geometry.attributes.position;k.id=l.id;k.x=l.x;k.z=l.z;k.heights.clear();
  for(let i=0;i<p.count;i++)p.setY(i,drawnHeight(valley,l.x+k.flat[i*3],l.z+k.flat[i*3+2],k.heights)-l.y+.05);
  p.needsUpdate=true;k.mesh.position.set(l.x,l.y,l.z);
 }
 function poseFoes(f,time){
  const on=f.phase==="ground"&&!!f.pack&&!!f.pack.lobs;let marks=0,lumpsShown=0,waiting=0;
  for(const k of iceRings)k.mesh.visible=false;
  if(on){
   for(const b of f.pack.bears){
    if(b.dazed>0)continue;
    if(b.phase==="rear"){
     // As far as it will run, once that's fixed; the way it would go, till then.
     const far=b.locked?b.run:Foes.GRIZZLY.far*.6,n=Math.min(LANE.most,Math.floor(far/LANE.gap)),s=b.locked?2.4:.75;
     q.setFromAxisAngle(UP,-Math.atan2(b.ux,-b.uz));laneInk.copy(STRIKE).multiplyScalar(s);
     for(let i=1;i<=n&&marks<LANES;i++){const x=b.x+b.ux*i*LANE.gap,z=b.z+b.uz*i*LANE.gap;
      m.compose(at.set(x,Ground.height(valley,x,z)+LANE.lift,z),q,big.setScalar(b.locked?1:.75));lane.setMatrixAt(marks,m);lane.setColorAt(marks++,laneInk);}
    }else if(b.phase==="wind"&&lumpsShown<LUMPS){
     // Held up over its head, growing as it winds up.
     const u=1-Math.max(0,Math.min(1,b.left*Foes.TICK/Foes.POLAR.wind));
     lumps.setMatrixAt(lumpsShown++,m.compose(at.set(b.x,b.y+2.75,b.z),q.identity(),big.setScalar(.5+.6*u)));
    }
   }
   for(const l of f.pack.lobs){
    const k=iceRings.find(k=>k.id===l.id)||iceRings.find(k=>!f.pack.lobs.some(o=>o.id===k.id));if(!k)continue;
    if(k.id!==l.id||k.x!==l.x||k.z!==l.z)layIce(k,l);
    const age=time-l.at,u=k.mesh.material.uniforms;
    if(age<0){
     const W=Foes.POLAR.air,e=Math.max(0,W+age);waiting++;k.mesh.visible=true;
     u.reach.value=e/W;u.glow.value=still?.95:.7+.3*(.5+.5*Math.cos((2*e+4*e*e/W)*Math.PI*2));u.tint.value.copy(ICE).multiplyScalar(2);
     if(lumpsShown<LUMPS){Foes.iceAt(l,time,iceSpot);q.setFromEuler(e2.set(still?0:time*5,still?0:time*3,0));lumps.setMatrixAt(lumpsShown++,m.compose(at.set(iceSpot.x,iceSpot.y,iceSpot.z),q,big.setScalar(1.2)));}
    }else if(age<.5){k.mesh.visible=true;u.reach.value=1;u.glow.value=1-age/.5;u.tint.value.copy(ICE).multiplyScalar(still?1.4:2.6);}
   }
  }
  lane.count=marks;lane.visible=marks>0;if(marks){lane.instanceMatrix.needsUpdate=lane.instanceColor.needsUpdate=true;}
  lumps.count=lumpsShown;lumps.visible=lumpsShown>0;if(lumpsShown)lumps.instanceMatrix.needsUpdate=true;
  return {lane:marks,lumps:lumpsShown,rings:waiting};
 }
 const e2=new THREE.Euler();
 // The cells lying about the valley for the pilot to pick up, each kind its own shape so colour isn't all that tells
 // them apart, glowing and turning slowly where they float; a taken one is gone. With reduced motion they hold still.
 const CELL_SHAPES={wide:()=>new THREE.TorusGeometry(.42,.13,8,20),long:()=>new THREE.ConeGeometry(.3,1.1,8).rotateX(Math.PI/2),
  pulse:()=>new THREE.IcosahedronGeometry(.45,0),jets:()=>new THREE.CylinderGeometry(.26,.26,.8,10),
  guard:()=>new THREE.SphereGeometry(.48,14,8).scale(1,1,.38),scan:()=>new THREE.TetrahedronGeometry(.52,0)};
 const CELL_INK=new THREE.Color("#ff9ae0"),cellGroup=new THREE.Group();scene.add(cellGroup);
 let cellsFor=null,cellMeshes=[];
 function placeCells(cells){
  for(const m of cellMeshes)drop(m);cellMeshes=[];cellsFor=cells;
  for(const c of cells||[]){const m=new THREE.Mesh((CELL_SHAPES[c.kind]||CELL_SHAPES.pulse)(),
   new THREE.MeshStandardMaterial({color:CELL_INK,emissive:CELL_INK,emissiveIntensity:1.4,metalness:.2,roughness:.35}));
   m.userData.cell=c;cellGroup.add(m);cellMeshes.push(m);}
 }
 function poseCells(f,time){
  if(cellsFor!==f.cells)placeCells(f.cells);
  let shown=0;
  for(const m of cellMeshes){const c=m.userData.cell;m.visible=!c.taken;if(!m.visible)continue;shown++;
   m.position.set(c.x,c.y+(still?0:Math.sin(time*1.6+c.spin)*.15),c.z);m.rotation.set(0,still?c.spin:c.spin+time*1.1,0);}
  return shown;
 }
 // The sidearm crate, lying in the valley till it's picked up: a dark case with a band of light round it and a lid that
 // glows, turning slowly; with reduced motion it holds still.
 const crate=new THREE.Group(),crateInk=new THREE.Color("#9fe8ff");
 crate.add(new THREE.Mesh(new THREE.BoxGeometry(1.2,.6,.7),new THREE.MeshStandardMaterial({color:"#2b3138",metalness:.6,roughness:.45})),
  new THREE.Mesh(new THREE.BoxGeometry(1.24,.12,.74),new THREE.MeshStandardMaterial({color:crateInk,emissive:crateInk,emissiveIntensity:1.6})),
  new THREE.Mesh(new THREE.BoxGeometry(.9,.05,.4).translate(0,.33,0),new THREE.MeshStandardMaterial({color:crateInk,emissive:crateInk,emissiveIntensity:.9})));
 crate.visible=false;scene.add(crate);
 function poseCrate(f,time){
  const c=f.crate;crate.visible=!!c&&!c.taken&&f.phase!=="beacon";if(!crate.visible)return false;
  crate.position.set(c.x,c.y+.32,c.z);crate.rotation.set(0,still?c.turn:c.turn+time*.6,0);return true;
 }
 // Dynamic muzzle flash light (lives on scene, never tool, so the hand-part draw count stays exact; high look with motion only).
 const muzzleLight=quality==="high"&&!still?new THREE.PointLight("#ffffff",0,14,1.6):null,muzzlePos=new THREE.Vector3();if(muzzleLight)scene.add(muzzleLight);
 // The sidearm's bolts in flight: high-velocity luminous plasma tracer streaks (hot white core + coloured energy
 // sheath oriented cleanly along each bolt's flight vector) plus ricochet impact sparks and flash puffs on impact.
 const BOLTS=24,FWD=new THREE.Vector3(0,0,-1),boltDir=new THREE.Vector3(),shotInk=new THREE.Color();
 const coreGeo=new THREE.CylinderGeometry(.005,.024,2.1,6).rotateX(Math.PI/2).translate(0,0,.92);
 const sheathGeo=new THREE.CylinderGeometry(.012,.062,2.7,6).rotateX(Math.PI/2).translate(0,0,1.18);
 const boltCore=new THREE.InstancedMesh(coreGeo,new THREE.MeshBasicMaterial({color:new THREE.Color("#fffcf0").multiplyScalar(3.4),
  transparent:true,opacity:.98,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}),BOLTS);
 const boltSheath=new THREE.InstancedMesh(sheathGeo,new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.84,
  blending:THREE.AdditiveBlending,depthWrite:false,fog:false}),BOLTS);
 boltSheath.setColorAt(0,new THREE.Color("#ffffff"));
 boltCore.visible=boltSheath.visible=false;boltCore.frustumCulled=boltSheath.frustumCulled=false;scene.add(boltCore,boltSheath);
 // Impact sparks & flash bursts when a bolt strikes a bear, rock or ridge (suppressed with reduced motion or low look).
 const SPARKS=rich&&!still?72:0,sparkPos=new Float32Array(Math.max(1,SPARKS)*3),sparkCol=new Float32Array(Math.max(1,SPARKS)*3);
 const sparkGeo=new THREE.BufferGeometry();
 sparkGeo.setAttribute("position",new THREE.BufferAttribute(sparkPos,3));sparkGeo.setAttribute("color",new THREE.BufferAttribute(sparkCol,3));
 const sparkPoints=new THREE.Points(sparkGeo,new THREE.PointsMaterial({size:.095,map:SPARKS?glowTexture():null,vertexColors:true,
  transparent:true,opacity:.98,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
 sparkPoints.visible=false;sparkPoints.frustumCulled=false;scene.add(sparkPoints);
 const sparkPool=[];let sparkCursor=0;
 const FLASHES=rich&&!still?8:0,impactFlash=FLASHES?new THREE.InstancedMesh(new THREE.SphereGeometry(.26,8,6),
  new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}),FLASHES):null;
 if(impactFlash){impactFlash.setColorAt(0,new THREE.Color("#ffffff"));impactFlash.visible=false;impactFlash.frustumCulled=false;scene.add(impactFlash);}
 const flashPool=[],prevBolts=new Map();
 let sparkSeed=193;
 const nextRand=()=>{sparkSeed=(Math.imul(sparkSeed,1664525)+1013904223)>>>0;return sparkSeed/4294967296;};
 // A bolt that glanced off a Panda's shield throws more of them, violet-white, whatever the sidearm's own colour.
 const GLANCED=new THREE.Color("#e6dcff");
 function spawnImpact(b,glanced=false){
  if(!SPARKS)return;
  if(glanced)shotInk.copy(GLANCED);else shotInk.set(b.colour||"#9fe8ff").lerp(HOT,.45);
  for(let i=0;i<(glanced?26:14);i++){
   const sp=(glanced?7:4)+nextRand()*9,theta=nextRand()*Math.PI*2,phi=(nextRand()-.35)*1.4;
   const vx=(-b.dx*.55+Math.cos(theta)*Math.cos(phi))*sp,vy=Math.max(.5,-b.dy*.4+Math.sin(phi)+.55)*sp*.75,vz=(-b.dz*.55+Math.sin(theta)*Math.cos(phi))*sp;
   const entry={x:b.x,y:b.y,z:b.z,vx,vy,vz,life:.26+nextRand()*.2,max:.42,r:shotInk.r,g:shotInk.g,b:shotInk.b};
   if(sparkPool.length<SPARKS)sparkPool.push(entry);else sparkPool[sparkCursor++%SPARKS]=entry;
  }
  if(FLASHES){
   const fl={x:b.x,y:b.y,z:b.z,life:.13,max:.13,size:Math.max(.7,b.size||1),r:shotInk.r,g:shotInk.g,b:shotInk.b};
   if(flashPool.length<FLASHES)flashPool.push(fl);else flashPool[0]=fl;
  }
 }
 function forgetImpacts(){prevBolts.clear();sparkPool.length=0;flashPool.length=0;sparkPoints.visible=false;if(impactFlash)impactFlash.visible=false;if(muzzleLight)muzzleLight.intensity=0;}
 const boltOff=new THREE.Vector3(),boltNext=new THREE.Vector3();
 function poseShots(f,dt,eye,muzzle,time=0){
  const list=f.gun&&f.phase==="ground"?f.gun.bolts:[];
  if(f.phase!=="ground")forgetImpacts();
  else{
   const cur=new Set(list.map(b=>b.id));
   for(const [id,prev] of prevBolts){if(!cur.has(id)&&prev.left>.03)spawnImpact(prev,f.pack.bears.some(o=>o.rang!==undefined&&time-o.rang<.1&&Math.hypot(o.x-prev.x,o.z-prev.z)<4));}
   prevBolts.clear();
   for(const b of list)prevBolts.set(b.id,{x:b.x,y:b.y,z:b.z,dx:b.dx,dy:b.dy,dz:b.dz,left:b.left,colour:b.colour,size:b.size});
  }
  if(muzzle&&eye)boltOff.subVectors(muzzle,eye);else boltOff.set(0,0,0);
  let n=0;
  for(let i=0;i<Math.min(BOLTS,list.length);i++){
   const b=list[i];n++;
   boltDir.set(b.dx||0,b.dy||0,b.dz||-1).normalize();
   const dCam=eye?Math.hypot(b.x-eye.x,b.y-eye.y,b.z-eye.z):6;
   // Visually emerge from the physical gun muzzle in first-person and converge smoothly onto the true bolt path.
   if(muzzle&&eye&&dCam<16){
    const w0=Math.pow(Math.max(0,1-dCam/16),1.45),w1=Math.pow(Math.max(0,1-(dCam+2.8)/16),1.45);
    at.set(b.x+boltOff.x*w0,b.y+boltOff.y*w0,b.z+boltOff.z*w0);
    boltNext.set(b.x+boltDir.x*2.8+boltOff.x*w1,b.y+boltDir.y*2.8+boltOff.y*w1,b.z+boltDir.z*2.8+boltOff.z*w1);
    boltDir.subVectors(boltNext,at).normalize();
   }else at.set(b.x,b.y,b.z);
   q.setFromUnitVectors(FWD,boltDir);
   const stretch=Math.min(1.45,Math.max(.34,(dCam-.15)*.7))*Math.max(.85,b.size||1);
   const w=Math.max(.65,b.size||1);
   m.compose(at,q,big.set(w,w,stretch));
   boltCore.setMatrixAt(i,m);boltSheath.setMatrixAt(i,m);
   boltSheath.setColorAt(i,shotInk.set(b.colour).multiplyScalar(2.3));
  }
  boltCore.count=boltSheath.count=n;boltCore.visible=boltSheath.visible=n>0;
  if(n>0){boltCore.instanceMatrix.needsUpdate=boltSheath.instanceMatrix.needsUpdate=true;boltSheath.instanceColor.needsUpdate=true;}
  // Step active impact sparks and flash bursts.
  const step=Math.min(dt||0,.05);
  if(SPARKS&&sparkPool.length){
   let alive=0;
   for(let i=sparkPool.length-1;i>=0;i--){
    const p=sparkPool[i];p.life-=step;if(p.life<=0){sparkPool.splice(i,1);continue;}
    p.x+=p.vx*step;p.y+=p.vy*step;p.z+=p.vz*step;p.vy-=15*step;
    const k=Math.max(0,p.life/p.max),hot=k*k,o=alive*3;
    sparkPos[o]=p.x;sparkPos[o+1]=p.y;sparkPos[o+2]=p.z;
    sparkCol[o]=(p.r+(1-p.r)*hot)*hot*2.6;sparkCol[o+1]=(p.g+(1-p.g)*hot)*hot*2.6;sparkCol[o+2]=(p.b+(1-p.b)*hot)*hot*2.6;
    alive++;
   }
   sparkPoints.visible=alive>0;
   if(alive>0){sparkGeo.setDrawRange(0,alive);sparkGeo.attributes.position.needsUpdate=sparkGeo.attributes.color.needsUpdate=true;}
  }else sparkPoints.visible=false;
  if(impactFlash&&flashPool.length){
   let fn=0;
   for(let i=flashPool.length-1;i>=0;i--){
    const fl=flashPool[i];fl.life-=step;if(fl.life<=0){flashPool.splice(i,1);continue;}
    const u=1-fl.life/fl.max,s=fl.size*(.35+u*1.15),glow=(1-u)*(1-u)*2.8;
    m.compose(at.set(fl.x,fl.y,fl.z),q.identity(),big.setScalar(s));
    impactFlash.setMatrixAt(fn,m);impactFlash.setColorAt(fn,shotInk.setRGB(fl.r*glow+.5*glow,fl.g*glow+.5*glow,fl.b*glow+.5*glow));
    fn++;
   }
   impactFlash.count=fn;impactFlash.visible=fn>0;
   if(fn>0){impactFlash.instanceMatrix.needsUpdate=true;impactFlash.instanceColor.needsUpdate=true;}
  }else if(impactFlash)impactFlash.visible=false;
  return n;
 }
 // A stampede's herd, drawn with the space herd's own bulls, and the dust it raises where the look is rich.
 const herd=makeHerd?makeHerd(HERD.n):null,herdMatrices=[],herdLaid=[];let herdFrom=0,herdShown=0;
 if(herd){scene.add(herd.group);for(let i=0;i<HERD.n;i++)herdMatrices.push(new THREE.Matrix4());}
 const KICKED=rich&&!still&&herd?HERD.n*HERD.puffs:0,kickPos=new Float32Array(Math.max(1,KICKED)*3),kickCol=new Float32Array(Math.max(1,KICKED)*3),kickGeo=new THREE.BufferGeometry();
 kickGeo.setAttribute("position",new THREE.BufferAttribute(kickPos,3));kickGeo.setAttribute("color",new THREE.BufferAttribute(kickCol,3));
 const kicked=new THREE.Points(kickGeo,new THREE.PointsMaterial({size:15,map:KICKED?glowTexture():null,vertexColors:true,transparent:true,opacity:.6,depthWrite:false}));
 kicked.frustumCulled=false;kicked.visible=false;scene.add(kicked);
 const kickColour=new THREE.Color(),skyAt=[0,0,0];

 // A bear siege's lander, crashed, and the smoke rising from its engines where the look is rich.
 const wreck=landerParts(),lander=new THREE.Group();
 lander.add(new THREE.Mesh(wreck.hull,new THREE.MeshStandardMaterial({vertexColors:true,metalness:.55,roughness:.6,envMapIntensity:1.2})),
  new THREE.Mesh(wreck.lamps,new THREE.MeshBasicMaterial({vertexColors:true,color:new THREE.Color(1.6,1.6,1.6)})));
 lander.scale.setScalar(WRECK.scale);lander.visible=false;scene.add(lander);
 const SMOKE=rich&&!still?WRECK.smoke:0,smokePos=new Float32Array(Math.max(1,SMOKE)*3),smokeCol=new Float32Array(Math.max(1,SMOKE)*3),smokeGeo=new THREE.BufferGeometry(),smokeSeeds=new Float32Array(Math.max(1,SMOKE)*3);
 smokeGeo.setAttribute("position",new THREE.BufferAttribute(smokePos,3));smokeGeo.setAttribute("color",new THREE.BufferAttribute(smokeCol,3));
 {const r=World.random(53);for(let i=0;i<SMOKE*3;i++)smokeSeeds[i]=r();}
 const smoke=new THREE.Points(smokeGeo,new THREE.PointsMaterial({size:18,map:SMOKE?glowTexture():null,vertexColors:true,transparent:true,opacity:.55,depthWrite:false}));
 smoke.frustumCulled=false;smoke.visible=false;scene.add(smoke);
 const smokeFrom=new THREE.Vector3(),smokeColour=new THREE.Color("#2e2925");

 let city=null,cityPlan=null,pod=null,floats=null;const windowsLive=new Set();
 let tileBuilds=0,lastEye=null,tiles=new Map(),ringAt=null,ringCell=null,rings2=null,tileQueue=[],paint=null,groundFar=null,tilesShown=false;
 let built=null,cachesFor=null,drawnFor=null,drawnBuried=null,drawn=[],valley=null,biome=null,ground=null,rocks=null,stones=null,crystals=null,props=null,pods=null,bands=null,lids=null,beams=null,glows=null,rings=null,clouds=null,moons=[],env=null;
 let sunDir=new THREE.Vector3(0,1,0),horizon=new THREE.Color(),cutting=false,veilShown=0,bob=0,mode="pilot";
 const drop=o=>{if(!o)return;(o.parent||scene).remove(o);o.traverse(m=>{if(m.geometry)m.geometry.dispose();
  if(m.material){for(const k of ["map","normalMap","emissiveMap"])if(m.material[k])m.material[k].dispose();m.material.dispose();}});};

 // Distinct low-poly silhouettes for each biome's surface props, fused once per world with vertical base-to-crown
 // shading (multiplied by per-instance biome tones) into one InstancedMesh draw call.
 function propGeometry(kind){
  const V=(x,y,z)=>new THREE.Vector3(x,y,z),E=(x,y,z)=>new THREE.Euler(x,y,z);
  let g,maxY=2.4,baseTint=[.45,.42,.38],topTint=[1,1,1];
  if(kind==="meadow"){
   g=fuse([
    [new THREE.CylinderGeometry(.09,.15,.72,5),V(0,.36,0)],
    [new THREE.ConeGeometry(.74,1.15,6),V(0,1.08,0),E(0,.15,0)],
    [new THREE.ConeGeometry(.54,1.0,6),V(0,1.68,0),E(0,.65,0)],
    [new THREE.ConeGeometry(.34,.82,6),V(0,2.20,0),E(0,1.15,0)]]);
   maxY=2.55;baseTint=[.46,.32,.22];topTint=[1.05,1.10,.96];
  }else if(kind==="basalt"){
   g=fuse([
    [new THREE.CylinderGeometry(.32,.36,1.85,6),V(0,.9,0)],
    [new THREE.CylinderGeometry(.28,.32,1.25,6),V(.46,.6,.18),E(0,.4,0)],
    [new THREE.CylinderGeometry(.25,.3,.88,6),V(-.42,.42,.24),E(0,.9,0)],
    [new THREE.CylinderGeometry(.22,.26,.62,6),V(.14,.28,-.46),E(0,.2,0)]]);
   maxY=1.85;baseTint=[.52,.56,.62];topTint=[1.06,1.08,1.1];
  }else if(kind==="mesa"){
   // Asymmetric wind-carved sandstone ledges & tilted desert outcrop spire.
   g=fuse([
    [new THREE.CylinderGeometry(.82,1.08,.58,5),V(-.1,.28,0),E(0,.2,0)],
    [new THREE.CylinderGeometry(.56,.78,.72,5),V(.18,.88,.08),E(.05,.9,-.04)],
    [new THREE.CylinderGeometry(.86,.62,.36,5),V(.24,1.38,.06),E(.04,1.4,-.05)],
    [new THREE.ConeGeometry(.34,1.65,5),V(-.68,.80,.28),E(.12,.5,.16)]]);
   maxY=1.75;baseTint=[.62,.42,.34];topTint=[1.12,1.02,.92];
  }else if(kind==="ice"){
   g=fuse([
    [new THREE.ConeGeometry(.42,2.45,5),V(0,1.18,0),E(.08,.2,-.06)],
    [new THREE.ConeGeometry(.32,1.65,5),V(.42,.78,.2),E(-.14,1.1,.22)],
    [new THREE.ConeGeometry(.26,1.28,5),V(-.38,.6,-.22),E(.18,2.2,-.18)]]);
   maxY=2.4;baseTint=[.45,.72,.92];topTint=[1.18,1.22,1.25];
  }else{
   g=fuse([
    [new THREE.ConeGeometry(.48,2.25,5),V(0,1.08,0),E(.12,.3,-.16)],
    [new THREE.ConeGeometry(.36,1.55,5),V(.48,.72,-.18),E(-.16,1.4,.2)],
    [new THREE.ConeGeometry(.3,1.18,5),V(-.44,.55,.28),E(.18,2.5,-.24)]]);
   maxY=2.25;baseTint=[.48,.48,.58];topTint=[1.05,1.05,1.12];
  }
  const p=g.attributes.position,col=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
   const y=Math.max(0,Math.min(1,p.getY(i)/maxY));
   const k=kind==="meadow"?(p.getY(i)<.66?0:Math.min(1,(p.getY(i)-.66)/1.6)):Math.pow(y,.85);
   col[i*3]=baseTint[0]+(topTint[0]-baseTint[0])*k;
   col[i*3+1]=baseTint[1]+(topTint[1]-baseTint[1])*k;
   col[i*3+2]=baseTint[2]+(topTint[2]-baseTint[2])*k;
  }
  g.setAttribute("color",new THREE.BufferAttribute(col,3));
  return g;
 }

 // A world's valley: the ground, its rocks, its biome props, its sky, star, rings, moons and clouds. Built once per world.
 function build(f,sys){
  const v=f.valley;valley=v;
  if(groundFar){scene.remove(groundFar);groundFar.geometry.dispose();groundFar.children[0].geometry.dispose();groundFar=null;}
  for(const o of [ground,rocks,stones,crystals,props,clouds,city,...moons])drop(o);props=null;moons=[];city=null;cityPlan=null;pod=null;floats=null;
  forgetStrikes();forgetPlaces();forgetImpacts();
  const own=World.random(v.seed^0x1b873593),hue=v.hue/360;
  biome=surfaceBiome(sys);
  const shift=(own()-.5)*.04;
  // The star stands a little way up the sky, somewhere round it.
  const az=own()*Math.PI*2,el=.42+own()*.42;sunDir=new THREE.Vector3(Math.cos(el)*Math.sin(az),Math.sin(el),-Math.cos(el)*Math.cos(az));
  const star=new THREE.Color(sys.star.colour);
  horizon=new THREE.Color(biome.horizon).offsetHSL(shift*.5,0,0).lerp(star,.14);
  const zenith=new THREE.Color(biome.zenith).offsetHSL(shift*.5,0,0);
  const sunGlow=new THREE.Color(biome.sunGlow).lerp(star,.35);
  const fogCol=new THREE.Color(biome.fog).offsetHSL(shift*.5,0,0).lerp(star,.08);
  // The crystals' colour contrasts cleanly with the biome's ground.
  const glintHue=(v.hue+180+(own()-.5)*50)%360;
  const u=skyMaterial.uniforms;u.horizon.value.copy(horizon);u.zenith.value.copy(zenith);u.sunColour.value.copy(star);
  u.sunGlow.value.copy(sunGlow);u.sunDir.value.copy(sunDir);u.aurora.value=biome.aurora||0;u.time.value=0;
  u.sunAngle.value=.028+Math.min(.03,sys.star.size*.002);u.stars.value=rich?1:0;
  scene.fog.color.copy(fogCol);sun.color.copy(star).lerp(new THREE.Color("#fffaf0"),.35);sun.intensity=2.95;
  sky.color.copy(zenith).lerp(horizon,.48);motes.material.color.copy(horizon).lerp(new THREE.Color("#ffffff"),.55);
  // The ground: distinct multi-tone biome colours with drifts, veins, dark stratified cliffs and pale alpine crests.
  const n=GRID[quality]||GRID.low,geo=new THREE.PlaneGeometry(SIZE*2,SIZE*2,n,n);geo.rotateX(-Math.PI/2);
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,Ground.height(v,p.getX(i),p.getZ(i)));
  geo.computeVertexNormals();
  const normal=geo.attributes.normal,colours=new Float32Array(p.count*3),c=new THREE.Color();
  const base=new THREE.Color(biome.base).offsetHSL(shift,0,0),drift=new THREE.Color(biome.drift).offsetHSL(shift,0,0),
   rock=new THREE.Color(biome.rock).offsetHSL(shift*.4,0,0),high=new THREE.Color(biome.high),
   vein=new THREE.Color(biome.vein).offsetHSL(shift*.6,0,0),layer=new THREE.Color(biome.layer).offsetHSL(shift*.4,0,0);
  // The ground's colour at a place, by its height and how steep it is: the same on the valley's ground and the tiles.
  paint=(x,y,z,up)=>{
   const steep=1-ease((up-.7)/.22),patch=Ground.fbm(v.seed^0x2c1b3c6d,x/23,z/23,3),veins=Ground.fbm(v.seed^0x5bd1e995,x/71,z/71,2);
   return c.copy(base).lerp(drift,ease(patch*.9+.45)*.72).lerp(vein,ease(veins*1.6-.15)*.62).lerp(rock,steep*.88)
    .lerp(layer,steep*(.5+.5*Math.sin(y*1.75+patch*2.4))*.48).lerp(high,ease((y-28)/20)*.58);
  };
  for(let i=0;i<p.count;i++){paint(p.getX(i),p.getY(i),p.getZ(i),normal.getY(i));colours.set([c.r,c.g,c.b],i*3);}
  geo.setAttribute("color",new THREE.BufferAttribute(colours,3));
  const grain=rich?grainTextures(v.seed):null;
  ground=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:biome.roughness,metalness:biome.archetype==="frozen"?.08:0,
   map:grain&&grain.map,normalMap:grain&&grain.relief,normalScale:new THREE.Vector2(.55,.55)}));
  ground.receiveShadow=shadow>0;scene.add(ground);sky.groundColor.copy(base).lerp(drift,.45).multiplyScalar(.85);
  // An edge hanging down round the valley's ground, and the tiles past it, drawn afresh for this world.
  forgetTiles();ground.add(skirtFor(geo,n));
  // Seen from out past it, the valley's ground is drawn coarser (the low look's), as nothing on it is near enough to
  // tell, so the tiles round the eye and the valley together stay inside the frame budget.
  if(n>GRID.low){
   const m=GRID.low,far=new THREE.PlaneGeometry(SIZE*2,SIZE*2,m,m);far.rotateX(-Math.PI/2);const q=far.attributes.position;
   for(let i=0;i<q.count;i++)q.setY(i,Ground.height(v,q.getX(i),q.getZ(i)));
   far.computeVertexNormals();const fc=new Float32Array(q.count*3),fn=far.attributes.normal;
   for(let i=0;i<q.count;i++){paint(q.getX(i),q.getY(i),q.getZ(i),fn.getY(i));fc.set([c.r,c.g,c.b],i*3);}
   far.setAttribute("color",new THREE.BufferAttribute(fc,3));
   groundFar=new THREE.Mesh(far,ground.material);groundFar.receiveShadow=shadow>0;groundFar.visible=false;groundFar.add(skirtFor(far,m));scene.add(groundFar);
  }
  // The rocks: lumps of the world's darker stone, sunk into the ground where the rules say, with the ground's grain
  // over them.
  const rockMaterial=new THREE.MeshStandardMaterial({color:new THREE.Color().copy(rock).lerp(base,.22),roughness:biome.archetype==="frozen"?.42:.92,metalness:biome.archetype==="frozen"?.1:0,flatShading:true});
  if(grain)for(const [key,t] of [["map",grain.map],["normalMap",grain.relief]]){const copy=t.clone();copy.repeat.set(2,1);copy.needsUpdate=true;rockMaterial[key]=copy;}
  rocks=new THREE.InstancedMesh(rockGeometry(),rockMaterial,v.rocks.length);
  const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler();
  v.rocks.forEach((k,i)=>{e.set((own()-.5)*.4,k.spin,(own()-.5)*.4);m.compose(new THREE.Vector3(k.x,k.y,k.z),q.setFromEuler(e),new THREE.Vector3(k.r,k.r*.8,k.r));rocks.setMatrixAt(i,m);});
  rocks.castShadow=rocks.receiveShadow=shadow>0;scene.add(rocks);
  // Stones strewn about the floor, too small to stand in the pilot's way, in the ground's darker and paler tones.
  const scatter=World.random(v.seed^0x68e31da4),count=STONES[quality]||STONES.low,tone=new THREE.Color(),from=Ground.VALLEY.pad+2,to=Ground.VALLEY.floor;
  stones=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({roughness:.9,metalness:0,flatShading:true}),count);
  for(let i=0;i<count;i++){
   const a=scatter()*Math.PI*2,d=Math.sqrt(from*from+scatter()*(to*to-from*from)),x=Math.cos(a)*d,z=Math.sin(a)*d,size=.07+Math.pow(scatter(),2.2)*.3;
   e.set(scatter()*6,scatter()*6,scatter()*6);
   m.compose(new THREE.Vector3(x,Ground.height(v,x,z)-size*.35,z),q.setFromEuler(e),new THREE.Vector3(size,size*(.45+scatter()*.35),size*(.8+scatter()*.4)));
   stones.setMatrixAt(i,m);stones.setColorAt(i,tone.copy(base).lerp(rock,.35+scatter()*.55).lerp(high,scatter()*.18));
  }
  stones.receiveShadow=shadow>0;scene.add(stones);
  // Biome surface props: alpine groves, basalt stacks, sandstone hoodoos, glacier seracs or obsidian tors (1 draw call).
  const propWant=PROPS[quality]||0;
  if(propWant>0){
   const propRng=World.random(v.seed^0x4a7b91e3),pA=new THREE.Color(biome.propA),pB=new THREE.Color(biome.propB),icy=biome.prop==="ice";
   const propMat=new THREE.MeshStandardMaterial({color:"#ffffff",vertexColors:true,roughness:icy?.24:biome.prop==="meadow"?.88:.88,metalness:icy?.14:biome.prop==="crag"?.22:.04,
    emissive:icy?"#2a6e99":"#000000",emissiveIntensity:icy?.20:0,flatShading:true});
   const placedProps=[],pFrom=Ground.VALLEY.pad+8,pTo=Ground.VALLEY.floor+32;
   for(let tries=0;tries<propWant*4&&placedProps.length<propWant;tries++){
    const a=propRng()*Math.PI*2,d=Math.sqrt(pFrom*pFrom+propRng()*(pTo*pTo-pFrom*pFrom)),x=Math.cos(a)*d,z=Math.sin(a)*d;
    const h0=Ground.height(v,x,z),hx=Ground.height(v,x+1.5,z)-h0,hz=Ground.height(v,x,z+1.5)-h0;
    if(Math.hypot(hx,hz)>.85)continue;
    if(f.site&&Math.hypot(x-f.site.x,z-f.site.z)<f.site.r+3)continue;
    if(f.crate&&Math.hypot(x-f.crate.x,z-f.crate.z)<3.5)continue;
    let blocked=false;
    for(const k of v.rocks)if(Math.hypot(x-k.x,z-k.z)<k.r+2.2){blocked=true;break;}
    if(!blocked&&f.caches)for(const ch of f.caches)if(Math.hypot(x-ch.x,z-ch.z)<4.8){blocked=true;break;}
    if(blocked)continue;
    const edge=Math.max(0,(d-pFrom)/(pTo-pFrom)),sc=(.7+propRng()*1.25)*(.8+edge*.85);
    placedProps.push({x,y:h0-.12,z,sc,sy:sc*(.85+propRng()*.45),rot:propRng()*Math.PI*2,tilt:(propRng()-.5)*.14,mix:propRng()});
   }
   props=new THREE.InstancedMesh(propGeometry(biome.prop),propMat,Math.max(1,placedProps.length));
   placedProps.forEach((o,i)=>{
    e.set(o.tilt,o.rot,-o.tilt*.7);
    m.compose(new THREE.Vector3(o.x,o.y,o.z),q.setFromEuler(e),new THREE.Vector3(o.sc,o.sy,o.sc));
    props.setMatrixAt(i,m);props.setColorAt(i,tone.copy(pA).lerp(pB,o.mix));
   });
   props.count=placedProps.length;props.castShadow=false;props.receiveShadow=shadow>0;scene.add(props);
  }
  // Crystals at the foot of some of the big rocks, leaning out from them, in a colour of their own and faintly lit from
  // within, catching the star and the sky.
  const shards=[];
  for(const k of v.rocks){if(!k.solid||scatter()>.55)continue;
   const n=3+Math.floor(scatter()*4),around=scatter()*Math.PI*2,big=Math.min(1.4,Math.max(.6,k.r/2));
   for(let j=0;j<n;j++){
    const a=around+(j-n/2)*.5+(scatter()-.5)*.3,d=k.r*(.72+scatter()*.3),x=k.x+Math.cos(a)*d,z=k.z+Math.sin(a)*d,len=(.35+scatter()*.85)*big;
    shards.push({x,z,y:Ground.height(v,x,z)+len*.45,len,w:(.08+scatter()*.08)*big,a,lean:.25+scatter()*.45,spin:scatter()*Math.PI});
   }
  }
  const glint=new THREE.Color().setHSL(glintHue/360,.7,.6),out=new THREE.Vector3(),turn=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
  crystals=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:glint,emissive:glint,emissiveIntensity:.3,
   metalness:.1,roughness:.14,flatShading:true,envMapIntensity:1.8}),Math.max(1,shards.length));
  shards.forEach((s,i)=>{
   q.setFromAxisAngle(out.set(Math.sin(s.a),0,-Math.cos(s.a)),s.lean).multiply(turn.setFromAxisAngle(up,s.spin));
   crystals.setMatrixAt(i,m.compose(new THREE.Vector3(s.x,s.y,s.z),q,new THREE.Vector3(s.w,s.len,s.w)));
  });
  crystals.count=shards.length;crystals.castShadow=crystals.receiveShadow=shadow>0;scene.add(crystals);
  // Rings for a world of ten years or more, as seen from orbit, arching across the sky round the world's tilted axis.
  if(u.bands.value){u.bands.value.dispose();u.bands.value=null;}
  u.rings.value=v.rings?1:0;rings=!!v.rings;
  if(v.rings){
   const lean=.5+Math.min(.8,Math.abs(v.tilt)*.9),way=az+1.3;
   u.bands.value=ringBands(World.random(World.hash(v.id)+17));
   u.ringAxis.value.set(Math.sin(lean)*Math.sin(way),Math.cos(lean),-Math.sin(lean)*Math.cos(way));
   u.ringTint.value.setHSL(hue,.35,.74).lerp(new THREE.Color("#eadcbc"),.7);
  }
  // A moon for every five years, as from orbit: cratered, lit by the star, hanging in the sky.
  for(let i=0;i<(v.moons||0);i++){
   const r=World.random(World.hash(v.id)+31+i),a=az+1.6+i*1.4+r()*.6,h=.35+r()*.5,size=40+r()*45;
   const face=rich?moonTexture(r):null,moon=new THREE.Mesh(new THREE.SphereGeometry(size,24,16),new THREE.MeshStandardMaterial({color:face?"#ffffff":"#8f897f",map:face,roughness:.95,metalness:0,fog:false}));
   moon.position.set(Math.cos(h)*Math.sin(a)*1500,Math.sin(h)*1500,-Math.cos(h)*Math.cos(a)*1500);moon.renderOrder=-9;heavens.add(moon);moons.push(moon);
  }
  // Soft cumulus sky clouds (or thin ice-cirrus on frozen worlds so polar aurora shines right through).
  if(v.clouds||(rich&&biome.clouds>=.34)){
   const wispy=biome.archetype==="frozen"||biome.archetype==="arid";
   const t=skyCloudTexture(v.seed^0x51a3c9,wispy,rich?256:128);
   clouds=new THREE.Mesh(new THREE.SphereGeometry(1450,32,12,0,Math.PI*2,0,Math.PI*.48),new THREE.MeshBasicMaterial({map:t,
    color:new THREE.Color(biome.cloudTint),transparent:true,opacity:wispy?.32:(v.clouds?.60:.46),depthWrite:false,side:THREE.BackSide,fog:false}));
   clouds.position.y=-60;clouds.renderOrder=-8;heavens.add(clouds);
  }
  // Where the look is rich, the ship and the caches reflect this sky.
  if(rich){
   try{const pm=new THREE.PMREMGenerator(renderer),skyOnly=new THREE.Scene();skyOnly.add(new THREE.Mesh(dome.geometry,skyMaterial));
    const next=pm.fromScene(skyOnly,.02,.1,SKY*2);pm.dispose();if(env)env.dispose();env=next;scene.environment=env.texture;}catch(_){scene.environment=null;}
  }
  craft.position.set(f.pad.x,f.pad.y+STAND,f.pad.z);craft.rotation.set(0,-f.pad.yaw,0,"YXZ");
  // A stampede's herd: where round the valley it starts, and each bull's place in its band and stride.
  const flock=World.random(v.seed^0x7f4a7c15);herdFrom=flock()*Math.PI*2;herdLaid.length=0;
  for(let i=0;i<HERD.n;i++)herdLaid.push({along:flock()*HERD.long,side:(flock()-.5)*HERD.wide,beat:flock()*Math.PI*2,puffs:[flock(),flock(),flock()]});
  kickColour.copy(base).lerp(drift,.5);smokeColour.set("#2e2925").lerp(horizon,.15);
  // A bear siege's lander: somewhere round the valley, its nose in the ground near the top of the ridges and pointing
  // in, its tail up and out over the crest, so it shows against the sky.
  const fell=World.random(v.seed^0x3c6ef372),a=fell()*Math.PI*2,nose=new THREE.Vector3(Math.cos(a)*WRECK.r,0,Math.sin(a)*WRECK.r);
  nose.y=Ground.height(v,nose.x,nose.z)-WRECK.sunk;
  lander.quaternion.setFromEuler(e.set(WRECK.roll*(fell()<.5?-1:1),Math.PI-a,-WRECK.pitch,"YZX"));
  lander.position.copy(nose).addScaledVector(new THREE.Vector3(1,0,0).applyQuaternion(lander.quaternion),-9*WRECK.scale);
  lander.updateMatrixWorld(true);smokeFrom.set(-9,0,0).applyMatrix4(lander.matrixWorld);
  if(City){cityPlan=City.cityOf(sys);city=buildCity(v,cityPlan,horizon,biome);scene.add(city);}
  built=v.seed;cachesFor=null;
 }
 // A cache's colour: cyan for a part, violet for paint, gold for the buried one.
 const tone=c=>c.buried?GOLD:c.kind==="part"?PART:PAINT;
 // The caches for this try: graphite pods half-sunk in the ground, with a glowing band, a lid and a beam of light.
 function placeCaches(list){
  for(const o of [pods,bands,lids,beams,glows])drop(o);
  const n=Math.max(1,list.length);
  pods=new THREE.InstancedMesh(new THREE.CylinderGeometry(.7,.7,1.7,6).rotateZ(Math.PI/2),new THREE.MeshStandardMaterial({color:"#2a2e35",metalness:.75,roughness:.32,envMapIntensity:1.6}),n);
  bands=new THREE.InstancedMesh(new THREE.CylinderGeometry(.73,.73,.18,6,1,true).rotateZ(Math.PI/2),new THREE.MeshBasicMaterial({color:"#ffffff"}),n);
  lids=new THREE.InstancedMesh(new THREE.BoxGeometry(1.25,.1,.62),new THREE.MeshStandardMaterial({color:"#b9ae96",metalness:.1,roughness:.4}),n);
  beams=new THREE.InstancedMesh(new THREE.CylinderGeometry(.1,.14,36,8,1,true).translate(0,18,0),new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.22,
   blending:THREE.AdditiveBlending,depthWrite:false,fog:false}),n);
  for(const o of [pods,lids]){o.castShadow=o.receiveShadow=shadow>0;}
  list.forEach((c,i)=>{const k=tone(c);bands.setColorAt(i,k.clone().multiplyScalar(2.2));beams.setColorAt(i,k);});
  // A soft glow about each cache still shut, in its colour, so it shows across the valley. It fades as the pilot comes
  // up to it.
  const glowGeo=new THREE.BufferGeometry();
  glowGeo.setAttribute("position",new THREE.BufferAttribute(new Float32Array(n*3),3));glowGeo.setAttribute("color",new THREE.BufferAttribute(new Float32Array(n*3),3));
  glows=new THREE.Points(glowGeo,new THREE.PointsMaterial({size:5,map:glowTexture(),vertexColors:true,transparent:true,opacity:.7,blending:THREE.AdditiveBlending,
   depthWrite:false,fog:false}));
  glows.frustumCulled=false;
  scene.add(pods,bands,lids,beams,glows);cachesFor=list;
 }
 const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s1=new THREE.Vector3(1,1,1),at=new THREE.Vector3(),zero=new THREE.Vector3(0,0,0);
 const rising=new THREE.Vector3();
 function poseCaches(list,time,eye,t){
  let shown=0,lit=0,buried=null;
  const glowAt=glows.geometry.attributes.position,glowColour=glows.geometry.attributes.color;
  list.forEach((c,i)=>{
   // The buried cache is out of sight till the scanner finds it, and then rises out of the ground.
   const hidden=c.buried&&!c.seen,up=hidden?0:c.buried&&!still?ease((time-(c.seenAt===undefined?time:c.seenAt))/1.4):1,whole=hidden?zero:s1;
   const near=c.open?0:ease((Math.hypot(c.x-eye.x,c.z-eye.z)-4)/8)*up,k=tone(c);
   glowAt.setXYZ(i,c.x,c.y+.7,c.z);glowColour.setXYZ(i,k.r*near,k.g*near,k.b*near);
   const tilt=Math.sin(c.turn*3)*.12,base=new THREE.Vector3(c.x,c.y+.32-(1-up)*1.9,c.z);
   q.setFromEuler(e.set(tilt,c.turn,Math.cos(c.turn*5)*.1,"YXZ"));
   m.compose(base,q,whole);pods.setMatrixAt(i,m);
   // The band glows while the cache is shut, and goes out once it's open.
   m.compose(base,q,c.open?zero:whole);bands.setMatrixAt(i,m);
   // The lid lifts open on its back edge.
   const open=c.open?ease((time-(c.at||0))/.6):0,lid=new THREE.Matrix4().compose(new THREE.Vector3(0,.66,0),new THREE.Quaternion().setFromEuler(new THREE.Euler(-open*1.9,0,0)),s1);
   lid.premultiply(new THREE.Matrix4().compose(new THREE.Vector3(0,0,.31*open),new THREE.Quaternion(),s1));
   m.compose(base,q,whole).multiply(lid);lids.setMatrixAt(i,m);
   m.compose(new THREE.Vector3(c.x,c.y,c.z),q.identity(),c.open||hidden?zero:rising.set(1,up,1));beams.setMatrixAt(i,m);
   if(c.buried){buried=hidden?"hidden":c.open?"open":up<1?"rising":"shut";return;}
   shown++;if(!c.open)lit++;
  });
  for(const o of [pods,bands,lids,beams]){o.count=list.length;o.instanceMatrix.needsUpdate=true;}
  glows.geometry.setDrawRange(0,list.length);glowAt.needsUpdate=glowColour.needsUpdate=true;glows.material.opacity=still?.7:.62+.12*Math.sin(t*2.6);
  return {shown,lit,buried};
 }

 // The world past the valley's ground, in tiles. A tile's ground: its heights from the rules, its slope from its
 // neighbours (one point further out all round, so tiles' edges light alike), its colour as the valley's, and an edge
 // hanging down all round it so no crack shows where it meets a finer or coarser one.
 function tileGeometry(v,list,step){
  tileBuilds++;const pos=[],nor=[],col=[],uv=[],idx=[];
  for(const [i,j] of list){
   const n=Math.round(TILE/step),x0=i*TILE,z0=j*TILE,base=pos.length/3,w=n+3,H=new Float32Array(w*w);
   for(let b=0;b<w;b++)for(let a=0;a<w;a++)H[b*w+a]=Ground.height(v,x0+(a-1)*step,z0+(b-1)*step);
   const h=(a,b)=>H[(b+1)*w+a+1],at=(a,b)=>base+b*(n+1)+a;
   for(let b=0;b<=n;b++)for(let a=0;a<=n;a++){
    const x=x0+a*step,z=z0+b*step,y=h(a,b),dx=(h(a+1,b)-h(a-1,b))/(2*step),dz=(h(a,b+1)-h(a,b-1))/(2*step),l=Math.hypot(dx,1,dz);
    pos.push(x,y,z);nor.push(-dx/l,1/l,-dz/l);const c=paint(x,y,z,1/l);col.push(c.r,c.g,c.b);uv.push((x+SIZE)/(SIZE*2),1-(z+SIZE)/(SIZE*2));
   }
   for(let b=0;b<n;b++)for(let a=0;a<n;a++)idx.push(at(a,b),at(a,b+1),at(a+1,b),at(a+1,b),at(a,b+1),at(a+1,b+1));
   const sides=[];for(let k=0;k<n;k++)sides.push([at(k,0),at(k+1,0)],[at(k,n),at(k+1,n)],[at(0,k),at(0,k+1)],[at(n,k),at(n,k+1)]);
   for(const [p,q] of sides){
    const k=pos.length/3;
    for(const s of [p,q]){pos.push(pos[s*3],pos[s*3+1]-SKIRT,pos[s*3+2]);for(const arr of [nor,col])arr.push(arr[s*3],arr[s*3+1],arr[s*3+2]);uv.push(uv[s*2],uv[s*2+1]);}
    // Facing both ways, so it hides a crack from either side.
    idx.push(p,q,k+1,p,k+1,k,p,k+1,q,p,k,k+1);
   }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));geo.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(col,3));geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(pos.length/3>65535?new THREE.Uint32BufferAttribute(idx,1):new THREE.Uint16BufferAttribute(idx,1));
  geo.computeBoundingSphere();return geo;
 }
 // The edge hanging down round the valley's own ground, along its outermost points.
 function skirtFor(geo,n){
  const p=geo.attributes.position,col=geo.attributes.color,nor=geo.attributes.normal,pos=[],cs=[],ns=[],idx=[],at=(a,b)=>b*(n+1)+a;
  const sides=[];for(let k=0;k<n;k++)sides.push([at(k,0),at(k+1,0)],[at(k,n),at(k+1,n)],[at(0,k),at(0,k+1)],[at(n,k),at(n,k+1)]);
  for(const [a,b] of sides){
   const k=pos.length/3;
   for(const s of [a,b])for(const drop of [0,SKIRT]){pos.push(p.getX(s),p.getY(s)-drop,p.getZ(s));cs.push(col.getX(s),col.getY(s),col.getZ(s));ns.push(nor.getX(s),nor.getY(s),nor.getZ(s));}
   idx.push(k,k+2,k+3,k,k+3,k+1,k,k+3,k+2,k,k+1,k+3);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("color",new THREE.Float32BufferAttribute(cs,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(ns,3));
  g.setIndex(idx);return new THREE.Mesh(g,ground.material);
 }
 const onValley=(i,j)=>i>=-HOME_TILES&&i<HOME_TILES&&j>=-HOME_TILES&&j<HOME_TILES;
 function forgetTiles(){
  for(const m of tiles.values()){scene.remove(m);m.geometry.dispose();}tiles.clear();tileQueue=[];ringAt=null;ringCell=null;tilesShown=false;lastEye=null;
  if(rings2){for(const m of rings2){scene.remove(m);m.geometry.dispose();}rings2=null;}
 }
 // The tiles round where the eye is: the 3 by 3 near it, each its own mesh, built as soon as the eye moves on so no gap
 // shows; the ring round those, and the tiles out to 11 by 11, each drawn as one mesh. Tiles the valley's ground covers
 // are left out. The tile the eye is over only changes once it's TILE_SLACK into the next one.
 function placeTiles(v,x,z,y){
  // Round the world's edge to the other side, the eye jumps a whole world across: the tiles and rings already drawn are
  // moved the same way (the ground repeats across the world exactly), so nothing is built again, and lightning's discs
  // are laid afresh where the strikes now are.
  const W=Ground.OPEN.size;
  if(lastEye&&(Math.abs(x-lastEye.x)>W/2||Math.abs(z-lastEye.z)>W/2)){
   const dx=Math.round((x-lastEye.x)/W)*W,dz=Math.round((z-lastEye.z)/W)*W,di=dx/TILE,dj=dz/TILE,moved=new Map();
   for(const [k,m] of tiles){const [i,j]=k.split(",").map(Number);m.position.x+=dx;m.position.z+=dz;moved.set((i+di)+","+(j+dj),m);}
   tiles=moved;if(rings2)for(const m of rings2){m.position.x+=dx;m.position.z+=dz;}
   if(ringCell){ringCell={i:ringCell.i+di,j:ringCell.j+dj};ringAt=ringCell.i+","+ringCell.j;}
   forgetStrikes();
  }
  lastEye={x,z};
  // Down on the valley's floor nothing past the ridges shows: the tiles aren't drawn (or built) till the eye is out on
  // the ridges' slopes or up in the air, from where a sliver of the ground past the valley's square can show. More than
  // SIZE from the pad, past the city, nothing on the valley's ground is near enough to tell, so it's drawn coarser. Out past the valley's square, its ground is drawn coarser.
  const out=Math.hypot(x,z)>TILES_FROM.out||y>TILES_FROM.up;
  const away=Math.hypot(x,z)>SIZE;
  if(props)props.visible=!away;
  if(groundFar){ground.visible=!away;groundFar.visible=away;}
  if(out!==tilesShown){tilesShown=out;for(const m of tiles.values())m.visible=out;if(rings2)for(const m of rings2)m.visible=out;}
  if(!out)return;
  if(!ringCell||x<ringCell.i*TILE-TILE_SLACK||x>(ringCell.i+1)*TILE+TILE_SLACK||z<ringCell.j*TILE-TILE_SLACK||z>(ringCell.j+1)*TILE+TILE_SLACK)
   ringCell={i:Math.floor(x/TILE),j:Math.floor(z/TILE)};
  const ci=ringCell.i,cj=ringCell.j,key=ci+","+cj,[nearStep,midStep,farStep]=TILE_STEP[quality]||TILE_STEP.low;
  if(ringAt!==key){
   ringAt=key;const want=new Set(),mid=[],far=[];
   for(let dj=-5;dj<=5;dj++)for(let di=-5;di<=5;di++){
    const i=ci+di,j=cj+dj,r=Math.max(Math.abs(di),Math.abs(dj));if(onValley(i,j))continue;
    if(r<=1){want.add(i+","+j);if(!tiles.has(i+","+j)&&!tileQueue.some(q=>q.key===i+","+j))tileQueue.push({key:i+","+j,i,j});}
    else(r===2?mid:far).push([i,j]);
   }
   for(const [k,m] of tiles)if(!want.has(k)){scene.remove(m);m.geometry.dispose();tiles.delete(k);}
   tileQueue=tileQueue.filter(q=>want.has(q.key));
   if(rings2)for(const m of rings2){scene.remove(m);m.geometry.dispose();}
   rings2=[[mid,midStep],[far,farStep]].map(([list,step])=>{const m=new THREE.Mesh(tileGeometry(v,list,step),ground.material);m.receiveShadow=shadow>0;scene.add(m);return m;});
  }
  for(const next of tileQueue.splice(0)){const m=new THREE.Mesh(tileGeometry(v,[[next.i,next.j]],nearStep),ground.material);m.receiveShadow=shadow>0;scene.add(m);tiles.set(next.key,m);}
 }

 // The ground's height as it's drawn: between the grid's points, on the flat of its triangles, so what lies on it lies
 // on it exactly. memo keeps the grid's heights for one shape.
 function drawnHeight(v,x,z,memo){
  const n=GRID[quality]||GRID.low,cell=SIZE*2/n,u=(x+SIZE)/cell,w=(z+SIZE)/cell,i=Math.floor(u),j=Math.floor(w),fu=u-i,fw=w-j;
  const at=(a,b)=>{const key=a*4096+b;let h=memo.get(key);if(h===undefined){h=Ground.height(v,-SIZE+a*cell,-SIZE+b*cell);memo.set(key,h);}return h;};
  // A square's two triangles meet along its diagonal, from its corner at (i, j+1) to the one at (i+1, j).
  if(fu+fw<=1)return at(i,j)+fu*(at(i+1,j)-at(i,j))+fw*(at(i,j+1)-at(i,j));
  return at(i+1,j+1)+(1-fu)*(at(i,j+1)-at(i+1,j+1))+(1-fw)*(at(i+1,j)-at(i+1,j+1));
 }
 // Lightning's strikes: a disc for each, lying on the ground where it strikes, from its ring lighting till its scorch
 // fades. One the pilot went aboard before is forgotten at once.
 function forgetStrike(s){const k=strikes.get(s);scene.remove(k.mesh);k.mesh.geometry.dispose();k.mesh.material.dispose();strikes.delete(s);}
 function forgetStrikes(){for(const s of [...strikes.keys()])forgetStrike(s);boltFor=null;bolt.visible=false;flash=0;}
 function strikeDisc(v,s){
  const g=new THREE.RingGeometry(.01,s.r,48,7).rotateX(-Math.PI/2),p=g.attributes.position,memo=new Map();
  for(let i=0;i<p.count;i++)p.setY(i,drawnHeight(v,s.x+p.getX(i),s.z+p.getZ(i),memo)-s.y+.04);
  const material=strikeMaterial.clone();material.uniforms.radius.value=s.r;
  const mesh=new THREE.Mesh(g,material);mesh.position.set(s.x,s.y,s.z);mesh.renderOrder=2;mesh.frustumCulled=false;scene.add(mesh);
  return {s,mesh,at:s.at};
 }
 const UP=new THREE.Vector3(0,1,0),reach=new THREE.Vector3(),big=new THREE.Vector3();
 // The bolt: from high over the place and a little to one side, down to it in jagged pieces, with forks off it. Laid
 // out once for each strike.
 function layBolt(k){
  const s=k.s,r=World.random((Math.round(k.at*1000)^0x2545f491)>>>0),N=BOLT.pieces,lean=r()*Math.PI*2,path=[];
  const top=new THREE.Vector3(s.x+Math.cos(lean)*BOLT.lean,s.y+BOLT.top,s.z+Math.sin(lean)*BOLT.lean),end=new THREE.Vector3(s.x,s.y+.1,s.z);
  for(let i=0;i<=N;i++){const t=i/N,p=top.clone().lerp(end,t);
   if(i>0&&i<N){const j=(1-t*.7)*7;p.x+=(r()-.5)*j;p.z+=(r()-.5)*j;p.y+=(r()-.5)*j*.3;}path.push(p);}
  let n=0;
  const piece=(a,b,w)=>{reach.subVectors(b,a);const len=reach.length();q.setFromUnitVectors(UP,reach.normalize());bolt.setMatrixAt(n++,m.compose(a,q,big.set(w,len,w)));};
  for(let i=0;i<N;i++)piece(path[i],path[i+1],.09);
  for(let j=0;j<BOLT.forks;j++){
   let p=path[2+Math.floor(r()*(N-6))].clone();const out=r()*Math.PI*2;
   for(let i=0;i<BOLT.forkPieces;i++){const next=p.clone().add(new THREE.Vector3(Math.cos(out)*4+(r()-.5)*3,-5-r()*3,Math.sin(out)*4+(r()-.5)*3));piece(p,next,.05);p=next;}
  }
  bolt.count=n;bolt.instanceMatrix.needsUpdate=true;boltFor=k;
 }
 // Each frame: a ring for each strike to come, pulsing quicker and quicker as its fill reaches out to it; then the bolt,
 // fading as it goes, a white-hot flash fading from the ground, the sky's light flashing, and the scorch left behind.
 function poseStrikes(f,time){
  const live=f.strikes||[],W=Ground.WEATHER.strike.warn;let waiting=0,scorched=0,newest=null;
  for(const s of live)if(!strikes.has(s))strikes.set(s,strikeDisc(valley,s));
  for(const [s,k] of [...strikes]){
   const age=time-k.at,u=k.mesh.material.uniforms;
   if((age<0&&!live.includes(s))||age>BOLT.scorch){forgetStrike(s);continue;}
   if(age<0){
    const e=Math.max(0,Math.min(W,W+age));
    u.reach.value=e/W;u.glow.value=still?.9:.62+.38*(.5+.5*Math.cos((2*e+4*e*e/W)*Math.PI*2));u.scorch.value=0;u.tint.value.copy(STRIKE).multiplyScalar(2.2);waiting++;
   }else{
    u.reach.value=1;u.glow.value=Math.max(0,1-age/.5);u.tint.value.copy(HOT).multiplyScalar(3);u.scorch.value=.7*(1-ease(age/BOLT.scorch));scorched++;
    if(!newest||k.at>newest.at)newest=k;
   }
  }
  const showing=newest&&time-newest.at<BOLT.show?newest:null;bolt.visible=!!showing;
  if(showing){if(boltFor!==showing)layBolt(showing);bolt.material.opacity=1-(time-showing.at)/BOLT.show;}
  flash=still||!newest?0:Math.max(0,1-(time-newest.at)/BOLT.flash);
  return {waiting,scorched,bolt:bolt.visible};
 }
 // A stampede's herd runs round the valley along the top of its ridges, the way the angle grows. Each bull keeps its
 // place in the band, bounding and nodding with each stride, and swerves out round a pilot up there; with reduced
 // motion the herd stands still. The dust each bull kicks up hangs in the air behind it, rising and fading into the sky.
 function poseHerd(f,time,w){
  if(!herd||f.flavour!=="stampede"){if(herdShown){herd.place([]);herdShown=0;}kicked.visible=false;return 0;}
  const head=herdFrom+(still?0:time*HERD.speed/HERD.r);
  for(let i=0;i<HERD.n;i++){
   const b=herdLaid[i],a=head-b.along/HERD.r;let r=HERD.r+b.side,x=Math.cos(a)*r,z=Math.sin(a)*r;
   const near=w?Math.hypot(x-w.x,z-w.z):Infinity;
   if(near<HERD.clear){r+=HERD.clear-near;x=Math.cos(a)*r;z=Math.sin(a)*r;}
   const stride=still?0:time*HERD.gallop+b.beat,y=Ground.height(valley,x,z)+HERD.size*.8+(still?0:Math.abs(Math.sin(stride))*HERD.bound);
   q.setFromEuler(e.set(still?0:Math.cos(stride)*.16,Math.atan2(Math.sin(a),-Math.cos(a)),0,"YXZ"));
   herdMatrices[i].compose(at.set(x,y,z),q,big.setScalar(HERD.size));
   for(let j=0;j<(KICKED?HERD.puffs:0);j++){
    const age=(j/HERD.puffs+time*.55+b.puffs[j%3])%1,back=a-(3+age*34)/r,out=r+(b.puffs[(j+1)%3]-.5)*5*(.3+age),px=Math.cos(back)*out,pz=Math.sin(back)*out,o=(i*HERD.puffs+j)*3;
    kickPos[o]=px;kickPos[o+1]=Ground.height(valley,px,pz)+1.5+age*9;kickPos[o+2]=pz;
    const fade=Math.max(0,(age-.55)/.45);kickColour.toArray(kickCol,o);for(let c=0;c<3;c++)kickCol[o+c]+=(skyAt[c]-kickCol[o+c])*fade;
   }
  }
  herd.place(herdMatrices);herdShown=HERD.n;
  kicked.visible=KICKED>0;if(KICKED){kickGeo.attributes.position.needsUpdate=kickGeo.attributes.color.needsUpdate=true;}
  return HERD.n;
 }
 // The bears on foot bound along in hops, leaning into them, and a dazed one sways where it stands; the bulls they turn
 // into bound off, shrinking away as they go. With reduced motion they glide, upright and still. A Grizzly is broad and
 // leans back as it rears, then right down as it charges; a Panda is squat, a Polar tall and thin. How they stand says
 // what they're doing, so reduced motion keeps that.
 const BUILD={bear:[1,1,1],grizzly:[1.24,1.12,1.18],panda:[1.16,.94,1.08],polar:[.86,1.16,.9]};
 const packShown=[],turning=new THREE.Vector3();
 function stand(o,x,z,build,size,hop,lean,sway,mtx){q.setFromEuler(e.set(lean,-o.yaw,sway,"YXZ"));return mtx.compose(at.set(x,o.y+hop,z),q,turning.set(build[0]*size,build[1]*size,build[2]*size));}
 function posePack(f,eye,time){
  const on=f.phase==="ground"&&!!f.pack;let n=0,coming=0,bulls=0;
  if(on&&pack){
   for(const b of f.pack.bears){
    if(n>=PACK)break;
    // A bear struck by a bolt reels back (its flinch), leaning and swaying while it slows; reduced motion leaves it upright.
    const reel=b.flinch>0?Math.min(1,b.flinch/Ground.SHOT.flinch):0,dazed=b.dazed>0,rears=!dazed&&b.phase==="rear",charges=!dazed&&b.phase==="charge",winds=!dazed&&b.phase==="wind";
    const hop=still||rears||winds?0:Math.abs(Math.sin(b.bound*Math.PI))*(charges?.3:.5)+Math.sin(reel*Math.PI)*.18;
    const lean=rears?.2:charges?-.62:winds?.16:dazed&&b.type?(still?-.3:-.18):still?0:reel>0?reel*.32:dazed?0:-.12;
    const sway=still?0:dazed?Math.sin(b.dazed*11)*.22:reel>0?Math.sin(reel*Math.PI)*.16:0;
    stand(b,b.x,b.z,BUILD[b.type]||BUILD.bear,rears?1.12:1,hop,lean,sway,packMatrices[n]);packShown[n++]=b;
   }
   coming=n;
   // The wild bears that haven't seen the pilot yet, within the haze, where they are the nearest way round from the eye.
   if(f.wild)for(const b of f.wild){
    if(n>=PACK)break;const dx=Ground.wrap(b.x-eye.x),dz=Ground.wrap(b.z-eye.z);if(Math.hypot(dx,dz)>=HAZE[1]+40)continue;
    stand(b,eye.x+dx,eye.z+dz,BUILD.bear,1,still?0:Math.abs(Math.sin(b.bound*Math.PI))*.5,still?0:-.12,0,packMatrices[n]);packShown[n++]=b;
   }
  }
  if(pack)pack.place(packMatrices,packShown,n,time);
  if(on&&calves)for(const u of f.pack.bulls){if(bulls>=CALVES)break;stand(u,u.x,u.z,BUILD.bear,1.6*Math.min(1,u.life/.6),1.2+(still?0:Math.abs(Math.sin(u.life*7))*.6),0,0,calfMatrices[bulls++]);}
  if(calves)calves.place(calfMatrices,bulls);
  // Counted apart: the bears on foot coming for the pilot, and the wild ones still ambling where they lie.
  return {bears:coming,bulls,wild:n-coming};
 }
 // A bear siege's lander, and its smoke rising from its engines, drifting off on the wind and fading into the sky.
 function poseWreck(f,time){
  const on=f.flavour==="siege";lander.visible=on;smoke.visible=on&&SMOKE>0;
  if(smoke.visible){
   const way=f.weather&&f.weather.push?f.weather.way:Math.atan2(WIND.z,WIND.x);
   for(let i=0;i<SMOKE;i++){
    const a=smokeSeeds[i*3],b=smokeSeeds[i*3+1],c=smokeSeeds[i*3+2],age=(a+time*.08)%1,drift=age*age*30,round=1+age*9,o=i*3;
    smokePos[o]=smokeFrom.x+Math.cos(way)*drift+(b-.5)*round;smokePos[o+1]=smokeFrom.y+age*55;smokePos[o+2]=smokeFrom.z+Math.sin(way)*drift+(c-.5)*round;
    smokeColour.toArray(smokeCol,o);for(let k=0;k<3;k++)smokeCol[o+k]+=(skyAt[k]-smokeCol[o+k])*age;
   }
   smokeGeo.attributes.position.needsUpdate=smokeGeo.attributes.color.needsUpdate=true;
  }
  return on;
 }

 // Where the ship is on its way down or up: coming in from above and behind onto the pad, slowing, nose a little up;
 // or rising off it, quicker and quicker, a little forward. With reduced motion it sits on its pad.
 function craftAt(f,k,game){
  const pad=new THREE.Vector3(f.pad.x,f.pad.y+STAND,f.pad.z),fwd=new THREE.Vector3(Math.sin(f.pad.yaw),0,-Math.cos(f.pad.yaw));
  if(still)return {at:pad,pitch:0,burn:0};
  if(f.phase==="down"&&k<DOWN){const u=ease(Math.min(1,(k-DIVE)/(DOWN-DIVE))),out=1-Math.pow(1-Math.min(1,(k-DIVE)/(DOWN-DIVE)),3);
   return {at:pad.clone().addScaledVector(fwd,-70*(1-out)).add(new THREE.Vector3(0,95*(1-out),0)),pitch:.25*(1-u),burn:1};}
  // A ship called down (Ground.CALL): in from above and behind onto its new place, as at a landing, over its time.
  if(f.phase==="ground"&&f.call&&!f.call.down){const c=Math.min(1,(game.time-f.call.at)/Ground.CALL.down),out=1-Math.pow(1-c,3);
   return {at:pad.clone().addScaledVector(fwd,-50*(1-out)).add(new THREE.Vector3(0,70*(1-out),0)),pitch:.25*(1-c),burn:1};}
  if(f.phase==="up"&&k>CLIMB){const t=k-CLIMB;return {at:pad.clone().add(new THREE.Vector3(0,6*t*t,0)).addScaledVector(fwd,4*t*t),pitch:.08*t,burn:1};}
  return {at:pad,pitch:0,burn:0};
 }
 const eyeQ=new THREE.Quaternion(),seatPos=new THREE.Vector3(),seatQ=new THREE.Quaternion(),fromPos=new THREE.Vector3(),fromQ=new THREE.Quaternion();
 // The camera from the ship: the pilot's seat, or behind and above it.
 function shipView(view,fwd,out){
  if(view==="cockpit"){seatPos.copy(SEAT).multiplyScalar(SCALE);craft.localToWorld(seatPos);seatQ.copy(craft.quaternion);}
  else{seatPos.copy(craft.position).addScaledVector(fwd,-24).add(new THREE.Vector3(0,9,0));
   const look=craft.position.clone().addScaledVector(fwd,14).add(new THREE.Vector3(0,-3,0));
   const mtx=new THREE.Matrix4().lookAt(seatPos,look,new THREE.Vector3(0,1,0));seatQ.setFromRotationMatrix(mtx);}
  out.position.copy(seatPos);out.quaternion.copy(seatQ);
 }
 // The pilot's eye: at eye height, looking where the pilot looks, bobbing a little with each step.
 function eyeView(w,out){
  const speed=Math.hypot(w.vx,w.vz);bob=still||!w.ground?0:Math.sin(w.walked/WALK.stride*Math.PI*2)*.035*Math.min(1,speed/WALK.speed);
  out.position.set(w.x,w.y+WALK.eye+bob,w.z);eyeQ.setFromEuler(e.set(w.pitch,-w.yaw,0,"YXZ"));out.quaternion.copy(eyeQ);
 }

 // The pilot's view, through their eyes or from behind them.
 function pilotView(w,v,out){
  eyeView(w,out);if(footView!=="behind")return;
  const look=new THREE.Vector3(0,0,-1).applyQuaternion(eyeQ),side=new THREE.Vector3(1,0,0).applyQuaternion(eyeQ);
  const flat=new THREE.Vector3(look.x,0,look.z);if(flat.lengthSq()<1e-6)flat.set(Math.sin(w.yaw),0,-Math.cos(w.yaw));flat.normalize();
  const aim=out.position.clone().addScaledVector(look,BEHIND.aim);
  const at=out.position.clone().addScaledVector(flat,-BEHIND.back).addScaledVector(side,BEHIND.side);at.y+=BEHIND.up;
  if(v)at.y=Math.max(at.y,Ground.height(v,at.x,at.z)+BEHIND.clear);
  out.position.copy(at);out.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(at,aim,new THREE.Vector3(0,1,0)));
 }
 // The rover and its ramp, each frame: the ramp folded up, coming down over the first part of the rover's time on it, or
 // down; the rover where the rules have it (at the ramp's foot at once with reduced motion), leaning with the ground,
 // its wheels turning as it goes, drawn the nearest way round from the eye. Says whether it's drawn.
 let rolled=0;
 function poseRover(f,game,eye){
  const v=f.rover,out=f.phase==="ground"&&!!v&&v.phase!=="stowed";
  const k=!out?0:v.phase==="out"||still?1:Math.min(1,(game.time-v.since)/(Rover.RAMP.time*.35));
  ramp.rotation.x=-Math.PI/2+(Math.PI/2+rampDown)*ease(k);
  rover.visible=out&&(v.phase==="out"||still||Rover.down(v,game.time)>0);
  if(!rover.visible)return false;
  const at=still&&v.phase==="ramp"?Rover.foot(f.valley,f.pad):v,tilt=v.phase==="out"?v.tilt:{ahead:v.phase==="ramp"&&!still?-rampDown:0,aside:0};
  rover.position.set(eye.x+Ground.wrap(at.x-eye.x),at.y,eye.z+Ground.wrap(at.z-eye.z));
  rover.rotation.set(tilt.ahead,-at.yaw,tilt.aside,"YXZ");
  if(!still){const turn=(v.driven-rolled)/.42;rolled=v.driven;for(const w of wheels)w.rotation.x-=turn;}else rolled=v.driven;
  driver.visible=!!v.driving&&driveView!=="seat";
  return true;
 }
 // The view from the rover: from its seat, looking where the driver looks; or from behind and above it, looking ahead
 // past it, turned as the driver's look is turned.
 const CHASE={back:8.5,up:3.6,ahead:5,aim:1.2,clear:.8,ship:1.2,over:9.5,ease:5,room:.6,least:2.4,glide:.35};
 // Which view is showing (the seat's or the one behind; the seat's too when there's no room behind), and the view
 // last frame, so moving from one to the other eases rather than jumps.
 let roverShows=null;const lastRover={at:new THREE.Vector3(),q:new THREE.Quaternion(),set:false};
 function roverView(v,valley,out,f_pad,dt){
  const was=roverShows;aimRover(v,valley,out,f_pad);
  // From one view to the other, the camera glides over a moment; with reduced motion, or the first frame, it's there.
  if(!still&&lastRover.set&&was&&was!==roverShows)roverBlend=1;
  if(roverBlend>0&&!still&&lastRover.set){const k=1-roverBlend;out.position.lerpVectors(lastRover.at,out.position,Math.max(k,1-Math.exp(-dt*10)));
   out.quaternion.slerpQuaternions(lastRover.q,out.quaternion,Math.max(k,1-Math.exp(-dt*10)));roverBlend=Math.max(0,roverBlend-dt/CHASE.glide);}
  lastRover.at.copy(out.position);lastRover.q.copy(out.quaternion);lastRover.set=true;
 }
 let roverBlend=0;
 function aimRover(v,valley,out,f_pad){
  const e=Rover.eye(v);
  if(driveView==="seat"){roverShows="seat";out.position.set(rover.position.x,e.y,rover.position.z);out.quaternion.setFromEuler(new THREE.Euler(e.pitch,-e.yaw,0,"YXZ"));return;}
  const fx=Math.sin(e.yaw),fz=-Math.cos(e.yaw),p=rover.position;
  // Never inside a tower or a solid rock: the view comes in closer behind the rover till it's clear of them.
  const inside=(x,z)=>{const wx=Ground.wrap(x),wz=Ground.wrap(z);if(valley.blocks&&Ground.pushOut(valley.blocks,wx,wz,CHASE.room))return true;
   for(const k of valley.rocks)if(k.solid&&Math.hypot(wx-k.x,wz-k.z)<k.r+CHASE.room)return true;return false;};
  let back=CHASE.back;for(let i=0;i<8&&back>CHASE.least&&inside(p.x-fx*back,p.z-fz*back);i++)back=Math.max(CHASE.least,back*.75);
  // Backed right up against a tower or a rock, there's no room behind: the view is from the seat till there is.
  if(inside(p.x-fx*back,p.z-fz*back)){roverShows="seat";out.position.set(p.x,e.y,p.z);out.quaternion.setFromEuler(new THREE.Euler(e.pitch,-e.yaw,0,"YXZ"));return;}
  roverShows="behind";
  const at=new THREE.Vector3(p.x-fx*back,p.y+CHASE.up,p.z-fz*back);
  // Never inside the ship: just down its ramp the ship is behind the rover, so the view rises over its tail, easing up as
  // it comes near the hull rather than jumping.
  if(f_pad){const rise=1-ease((Ground.gapAt(f_pad,at.x,at.z)-CHASE.ship)/CHASE.ease);if(rise>0)at.y=Math.max(at.y,at.y+(f_pad.y+CHASE.over-at.y)*rise);}
  at.y=Math.max(at.y,Ground.height(valley,at.x,at.z)+CHASE.clear);
  const aim=new THREE.Vector3(p.x+fx*CHASE.ahead,p.y+CHASE.aim+Math.sin(e.pitch)*CHASE.ahead,p.z+fz*CHASE.ahead);
  out.position.copy(at);out.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(at,aim,new THREE.Vector3(0,1,0)));
 }
 // Each frame on the ground: the ship, the caches, the pilot's view and the cutter. view is "cockpit" or "chase", for
 // while the pilot is in the ship. Says whether the cockpit should be drawn over the view, and whether the view is the
// pilot's own.
 // The coin's city (static/keys/city.js), on the ridges round the valley: a skyline beyond the crest, scenery only.
 // Every part of it is a few instanced meshes, so a city costs a handful of draw calls. With reduced motion nothing in
 // it moves: the rail's pod waits at its station and the lattice's platforms hold still.
 function windows(lit,dark,seed,cols,rows,share){
  const c=document.createElement("canvas");c.width=64;c.height=128;const x=c.getContext("2d"),r=World.random(seed),cw=64/cols,ch=128/rows;
  x.fillStyle=dark;x.fillRect(0,0,64,128);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){if(r()>share)continue;x.fillStyle=lit;x.globalAlpha=.55+r()*.45;x.fillRect(i*cw+cw*.22,j*ch+ch*.2,cw*.56,ch*.55);}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;windowsLive.add(t);t.addEventListener("dispose",()=>{windowsLive.delete(t);});return t;
 }
 function buildCity(v,plan,horizon,b){
  const g=new THREE.Group(),pal=plan.palette,m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),at=new THREE.Vector3(),size=new THREE.Vector3();
  const towers=plan.towers.map(o=>({...o,y:Ground.height(v,o.x,o.z)-3}));
  const lay=(geo,mat,list,place)=>{const mesh=new THREE.InstancedMesh(geo,mat,Math.max(1,list.length));list.forEach((o,i)=>{place(o,i);mesh.setMatrixAt(i,m);});
   mesh.count=list.length;mesh.castShadow=false;mesh.receiveShadow=false;g.add(mesh);return mesh;};
  const box=new THREE.BoxGeometry(1,1,1).translate(0,.5,0),turn=o=>q.setFromEuler(e.set(0,o.turn,0));
  // Architectural stone and metallic trim harmonised with the world's biome when a city has no custom palette.
  const hue=v.hue/360,own=b?new THREE.Color(b.rock).lerp(new THREE.Color("#2a303a"),.45):new THREE.Color().setHSL(hue,.22,.22);
  const ownTrim=b?new THREE.Color(b.layer).lerp(new THREE.Color(b.sunGlow),.4):new THREE.Color().setHSL(hue,.3,.6);
  const body=pal.body?new THREE.Color(pal.body):own,trim=pal.trim?new THREE.Color(pal.trim):ownTrim,dark=pal.dark||"#"+own.clone().multiplyScalar(.55).getHexString();
  const lit=windows(pal.light,plan.style==="rail"?"#000000":dark,v.seed^0x2545f491,plan.style==="rail"?6:4,plan.style==="rail"?12:9,plan.style==="rail"?.3:.42);
  const rail=plan.style==="rail",glow=new THREE.MeshStandardMaterial({color:body,metalness:rail?.05:.5,roughness:rail?.75:.45,emissive:"#ffffff",emissiveMap:lit,emissiveIntensity:rail?.35:.9});
  const metal=new THREE.MeshStandardMaterial({color:trim,metalness:.8,roughness:.3});
  if(plan.style==="vault"||plan.style==="spires"){
   // Stepped towers, each step crowned with a brighter cornice. The vault's neighbours are joined by sky-bridges.
   const tiers=plan.style==="vault"?[[1,0,.55],[.72,.55,.3],[.46,.85,.15]]:[[1,0,.8],[.6,.8,.2]];
   for(const [k,from,tall] of tiers){
    lay(box,glow,towers,o=>m.compose(at.set(o.x,o.y+o.h*from,o.z),turn(o),size.set(o.w*k,o.h*tall,o.depth*k)));
    lay(box,metal,towers,o=>m.compose(at.set(o.x,o.y+o.h*(from+tall),o.z),turn(o),size.set(o.w*k*1.06,.6,o.depth*k*1.06)));
   }
   if(plan.style==="vault"){
    // No bridge spans a street.
    const pairs=[];for(let i=0;i<towers.length;i++){const p=towers[i],o=towers[(i+1)%towers.length];
     if(Math.hypot(p.x-o.x,p.z-o.z)<26&&!City.inStreet(plan,(p.x+o.x)/2,(p.z+o.z)/2,1))pairs.push({p,o});}
    lay(box,metal,pairs,({p,o})=>{const dx=o.x-p.x,dz=o.z-p.z,len=Math.hypot(dx,dz),y=Math.min(p.y+p.h*.4,o.y+o.h*.4);
     m.compose(at.set((p.x+o.x)/2,y,(p.z+o.z)/2),q.setFromEuler(e.set(0,Math.atan2(dx,dz),0)),size.set(1.8,1.4,len));});
   }
  }
  if(plan.style==="lattice"){
   // Faceted glass spires on silver plinths, each with a silver needle; the platforms float between them.
   const glass=new THREE.MeshStandardMaterial({color:body,metalness:.3,roughness:.12,emissive:"#ffffff",emissiveMap:lit,emissiveIntensity:.55,flatShading:true,envMapIntensity:1.6});
   lay(new THREE.CylinderGeometry(.55,1,1,6).translate(0,.5,0),glass,towers,o=>m.compose(at.set(o.x,o.y+1.5,o.z),turn(o),size.set(o.w*.3,o.h*1.3,o.w*.3)));
   lay(new THREE.CylinderGeometry(0,.55,1,6).translate(0,.5,0),glass,towers,o=>m.compose(at.set(o.x,o.y+1.5+o.h*1.3,o.z),turn(o),size.set(o.w*.3,o.w*.7,o.w*.3)));
   lay(new THREE.CylinderGeometry(1,1.1,1,6).translate(0,.5,0),metal,towers,o=>m.compose(at.set(o.x,o.y,o.z),turn(o),size.set(o.w*.42,1.8,o.w*.42)));
   lay(new THREE.CylinderGeometry(.04,.14,1,5).translate(0,.5,0),metal,towers,o=>m.compose(at.set(o.x,o.y+1.5+o.h*1.3+o.w*.65,o.z),q.identity(),size.set(1,o.w*.8,1)));
   const list=plan.landmark.platforms.map(p=>({...p,y:Ground.height(v,p.x,p.z)+p.y}));
   floats={mesh:lay(new THREE.CylinderGeometry(1,.7,1,6),metal,list,p=>m.compose(at.set(p.x,p.y,p.z),q.identity(),size.set(p.r,1.2,p.r))),list};
  }
  if(plan.style==="rail"){
   // Low white towers with light along their edges, and the maglev ring above the ridges on its pylons.
   lay(box,glow,towers,o=>m.compose(at.set(o.x,o.y,o.z),turn(o),size.set(o.w,o.h*.55,o.depth)));
   const corners=[];for(const o of towers)for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]])corners.push({o,sx,sz});
   const edge=new THREE.MeshBasicMaterial({color:new THREE.Color(pal.trim).multiplyScalar(1.4)});
   lay(box,edge,corners,({o,sx,sz})=>{const c=Math.cos(o.turn),sn=Math.sin(o.turn),lx=sx*o.w/2,lz=sz*o.depth/2;
    m.compose(at.set(o.x+lx*c+lz*sn,o.y,o.z-lx*sn+lz*c),turn(o),size.set(.5,o.h*.55+.05,.5));});
   const L=plan.landmark,top=Ground.VALLEY.ridge+L.lift;
   const ring=new THREE.Mesh(new THREE.TorusGeometry(L.r,.9,8,200).rotateX(Math.PI/2),edge);ring.position.y=top;g.add(ring);
   const posts=L.posts.map(({x,z})=>({x,z,y:Ground.height(v,x,z)-2}));
   lay(new THREE.CylinderGeometry(.7,1.1,1,8).translate(0,.5,0),new THREE.MeshStandardMaterial({color:"#2a2e35",metalness:.7,roughness:.35}),posts,o=>m.compose(at.set(o.x,o.y,o.z),q.identity(),size.set(1,Math.max(1,top-o.y),1)));
   pod=new THREE.Mesh(new THREE.CapsuleGeometry(1.8,9,4,12).rotateZ(Math.PI/2),new THREE.MeshStandardMaterial({color:"#f2f5f8",metalness:.5,roughness:.3,emissive:pal.trim,emissiveIntensity:.6}));
   pod.userData={r:L.r,y:top+1.6,a:L.a,speed:L.speed};placePod(0);g.add(pod);
  }
  // The landmark: the vault's plain monolith, or the spires' one tall spire.
  if(plan.landmark.kind==="monolith"||plan.landmark.kind==="spire"){
   const L=plan.landmark,y=Ground.height(v,L.x,L.z)-2;
   const mark=plan.landmark.kind==="monolith"?new THREE.Mesh(new THREE.BoxGeometry(9,L.h,3.6).translate(0,L.h/2,0),new THREE.MeshStandardMaterial({color:"#14110e",metalness:.6,roughness:.28}))
    :new THREE.Mesh(new THREE.CylinderGeometry(0,5,L.h,4).translate(0,L.h/2,0),metal);
   mark.position.set(L.x,y,L.z);mark.rotation.y=-L.a;g.add(mark);
  }
  g.traverse(o=>{if(o.isMesh)o.frustumCulled=false;});
  return g;
 }
 function placePod(t){const u=pod.userData,a=u.a+(still?0:t*u.speed);pod.position.set(Math.cos(a)*u.r,u.y,Math.sin(a)*u.r);pod.rotation.set(0,-a,0);}
 function moveCity(t){
  if(pod)placePod(t);
  if(floats&&!still){const m=new THREE.Matrix4(),at=new THREE.Vector3(),size=new THREE.Vector3(),q=new THREE.Quaternion();
   floats.list.forEach((p,i)=>{floats.mesh.setMatrixAt(i,m.compose(at.set(p.x,p.y+Math.sin(t*.5+p.phase)*1.6,p.z),q,size.set(p.r,1.2,p.r)));});floats.mesh.instanceMatrix.needsUpdate=true;}
 }
 function frame(game,f,sys,camera,view,t,dt){
  if(built!==f.valley.seed)build(f,sys);
  moveCity(t);
  // The caches drawn: the landing's, and the buried one after them.
  if(drawnFor!==f.caches||drawnBuried!==f.buried){drawn=f.buried?[...f.caches,f.buried]:f.caches;drawnFor=f.caches;drawnBuried=f.buried||null;}
  if(cachesFor!==drawn)placeCaches(drawn);
  const k=game.time-f.since,fwd=new THREE.Vector3(Math.sin(f.pad.yaw),0,-Math.cos(f.pad.yaw));
  // Drawn the nearest way round from the eye, as the places are, so a ship called down across the world's edge is where
  // it is.
  const pose=craftAt(f,k,game);craft.position.copy(pose.at);{const eye=camera.position;craft.position.x=eye.x+Ground.wrap(craft.position.x-eye.x);craft.position.z=eye.z+Ground.wrap(craft.position.z-eye.z);}craft.rotation.set(pose.pitch,-f.pad.yaw,0,"YXZ");craft.updateMatrixWorld();
  body.userData.flames.visible=pose.burn>0;
  // The canopy opens once the ship is down, and closes once the pilot is back in.
  const open=f.phase==="down"?ease((k-DOWN)/.6):f.phase==="ground"?1:1-ease((k-CLIMB+.6)/.6);
  canopy.position.y=shut.y+open*.28;canopy.rotation.x=shut.x-open*.55;
  // The view: from the ship coming down, then moving to the pilot's eye as the pilot climbs out; the pilot's eye; and
  // back to the ship as the pilot climbs in.
  let inside=false;
  const walker=f.walker||Ground.walker(f.pad);
  // At the rover's wheel, the view is the rover's.
  const driving=f.phase==="ground"&&!!f.rover&&f.rover.driving;
  if(!driving){lastRover.set=false;roverShows=null;roverBlend=0;}
  if(driving){poseRover(f,game,camera.position);roverView(f.rover,f.valley,camera,f.pad,dt);mode="pilot";}
  else if(f.phase==="ground"){pilotView(walker,f.valley,camera);mode="pilot";}
  else if(f.phase==="down"){
   if(k<LEAVE||still&&k<OUT){shipView(view,fwd,camera);inside=view==="cockpit";mode="ship";}
   else{shipView(view,fwd,{position:fromPos,quaternion:fromQ});pilotView(walker,f.valley,camera);const u=ease((k-LEAVE)/(OUT-LEAVE));
    camera.position.lerpVectors(fromPos,camera.position,u);camera.quaternion.slerpQuaternions(fromQ,camera.quaternion,u);mode="pilot";}
  }else{
   if(k>=CLIMB||still){shipView(view,fwd,camera);inside=view==="cockpit";mode="ship";}
   else{pilotView(walker,f.valley,{position:fromPos,quaternion:fromQ});shipView(view,fwd,camera);const u=ease(k/CLIMB);
    camera.position.lerpVectors(fromPos,camera.position,u);camera.quaternion.slerpQuaternions(fromQ,camera.quaternion,u);mode=u<.5?"pilot":"ship";}
  }
  const shotAge=f.gun?game.time-f.gun.shotAt:Infinity;
  // The sidearm's kick: a sharp punch on each volley, on top of the recoil that builds and settles while firing
  // (static/keys/fight.js). Reduced motion, and the rover's seat, keep the eye still.
  const shotKick=!still&&!driving&&f.phase==="ground"&&Number.isFinite(shotAge)&&shotAge>=0&&shotAge<.18
   ?Math.sin(Math.min(1,shotAge/.018)*Math.PI/2)*Math.pow(1-shotAge/.18,2.2):0;
  const recoil=!still&&!driving&&f.phase==="ground"&&f.gun?Math.max(0,Math.min(1.6,f.gun.recoil||0)):0;
  if((shotKick>0||recoil>0)&&footView==="eye"){
   const rollSign=((Math.round((f.gun.shotAt||0)*100)%2)?1:-1);
   camera.quaternion.multiply(q.setFromEuler(e.set(shotKick*.03+recoil*.03,recoil*.004*rollSign,rollSign*(shotKick*.006+recoil*.005))));
  }
  camera.updateMatrixWorld();
  heavens.position.copy(camera.position);
  skyMaterial.uniforms.time.value=still?0:t;
  if(clouds&&!still)clouds.material.map.offset.x+=dt*.002;
  // The star's light and its shadows follow the pilot, so the shadows close by are sharp.
  const focus=f.phase==="ground"?new THREE.Vector3(walker.x,walker.y,walker.z):craft.position;
  sun.target.position.copy(focus);sun.position.copy(focus).addScaledVector(sunDir,160);sun.target.updateMatrixWorld();
  const shown=poseCaches(drawn,game.time,camera.position,t);
  // The motes, round the pilot's eye, blowing along on the wind and its gusts.
  const gust=Ground.gustAt(f.weather,game.time),blowing=Math.hypot(gust.x,gust.z);
  if(!still){blown.x+=(WIND.x+gust.x*GUSTY)*dt;blown.z+=(WIND.z+gust.z*GUSTY)*dt;}
  motes.visible=MOTED>0&&mode==="pilot";
  if(motes.visible){const c=camera.position;
   for(let i=0;i<MOTED;i++){const a=moteSeeds[i*3],b=moteSeeds[i*3+1],d=moteSeeds[i*3+2];
    motePos[i*3]=lay(a,blown.x,c.x,BOX);motePos[i*3+1]=lay(b,WIND.y*t+Math.sin(t*.8+a*20)*.25,c.y,12);motePos[i*3+2]=lay(d,blown.z,c.z,BOX);}
   moteGeo.attributes.position.needsUpdate=true;motes.material.opacity=.6+.25*Math.min(1,blowing/3);}
  // Lightning, the herd and the lander.
  horizon.toArray(skyAt);
  const site=f.site||null;if(site&&siteFor!==site)laySite(f.valley,site);
  siteRing.visible=!!site&&!f.outpost&&!f.visit;outpost.visible=!!site&&(!!f.outpost||!!f.visit);
  if(outpost.visible)postLamp.visible=still||Math.sin(t*2.4)>-.6;
  mineRig.visible=outpost.visible&&!!f.tiers&&!!f.tiers.mine;domeShell.visible=outpost.visible&&!!f.tiers&&!!f.tiers.dome;
  repairBay.visible=outpost.visible&&!!f.tiers&&!!f.tiers.bay;
  const deep=mineRig.visible&&!!f.tiers.drill;rigDeep.visible=deep;rigTower.scale.y=deep?1.35:1;rigTower.position.y=deep?2:1.6;rigHead.position.y=deep?3.75:2.9;
  if(mineRig.visible&&!still)rigHead.rotation.y=t*.9;
  const weather=poseStrikes(f,game.time),bulls=poseHerd(f,game.time,f.phase==="ground"?walker:null),crashed=poseWreck(f,game.time),prowl=posePack(f,camera.position,game.time),foes=poseFoes(f,game.time),cellsShown=poseCells(f,game.time);
  const crateShown=poseCrate(f,game.time);
  sky.intensity=.72+1.6*flash;
  const roverShown=poseRover(f,game,camera.position);
  // The cutter, held at the bottom right while the pilot is out; its beam while it cuts. Not at the rover's wheel.
  const out=mode==="pilot"&&!driving,behind=out&&footView==="behind";tool.visible=out;
  // The cutter or the sidearm in hand: the sidearm while it's the one in use, on the ground with nothing for the cutter.
  const arms=f.phase==="ground"&&f.arms?f.arms:null,design=arms?(arms.using==="found"&&arms.found?arms.found:arms.carried):null;
  const armed=out&&!!design&&!arms.cutter;holdSidearm(design);
  for(const m of cutterParts)m.visible=!armed;
  for(let i=3;i<6;i++)tool.children[i].visible=!behind;
  if(sidearm){sidearm.visible=armed;if(armed)poseSidearm(sidearm,{shotAge,still,recoil});}
  figure.visible=behind&&!driving;if(behind){swing=posePilot(figure,walker,still);figure.updateMatrixWorld(true);}
  const held=f.phase==="ground"&&walker.cut?walker.cut.id:null,target=held===null?null:drawn.find(c=>c.id===held)||(site&&site.id===held?site:null)||(f.pack?f.pack.bears.find(b=>b.id===held):null)||null;
  cutting=!!target;
  if(behind){
   // Seen from behind, the cutter or sidearm sits cleanly in the armoured pilot's right hand, pointing where they aim.
   tool.scale.setScalar(.9);figure.userData.hand.getWorldPosition(tool.position);
   tool.quaternion.setFromEuler(e.set(walker.pitch,-walker.yaw,0,"YXZ"));lastYaw=null;
   emitter.emissiveIntensity=cutting?(still?5:4+Math.sin(t*40)):1.2;
  }else if(out){
   // At the bottom right of the view, whatever its shape, pointing in at the middle a few metres ahead. With motion on,
   // it breathes a little, swings with each step, trails a turn, climbs on recoil and shakes as it cuts.
   const ty=Math.tan(camera.fov*Math.PI/360),tx=ty*camera.aspect;
   const low=Math.max(HOLD.y[0],Math.min(HOLD.y[1],HOLD.y[0]+(camera.aspect-.45)*.4));
   tool.scale.setScalar(Math.max(HOLD.size[0],Math.min(HOLD.size[1],HOLD.size[0]+(camera.aspect-.45)*.45)));
   toolAt.set(Math.min(HOLD.most,tx*HOLD.far*HOLD.x),-ty*HOLD.far*low,-HOLD.far);
   const turned=lastYaw===null||!dt?0:(walker.yaw-lastYaw)/dt;lastYaw=walker.yaw;
   lagYaw=still?0:lagYaw+(Math.max(-.08,Math.min(.08,turned*.03))-lagYaw)*Math.min(1,dt*8);
   if(!still){
    const pace=Math.min(1,Math.hypot(walker.vx,walker.vz)/WALK.speed),step=walker.walked/WALK.stride*Math.PI;
    toolAt.x+=Math.sin(step)*.007*pace-lagYaw*.05;toolAt.y+=Math.sin(t*1.7)*.003+bob*.35+(armed?(shotKick*.014+recoil*.005):0);
    if(armed&&(shotKick>0||recoil>0))toolAt.z+=shotKick*.036+recoil*.014;
    if(cutting){toolAt.x+=Math.sin(t*61)*.0012;toolAt.y+=Math.cos(t*53)*.0012;}
   }
   tool.position.copy(toolAt).applyMatrix4(camera.matrixWorld);
   const ahead=2.6-HOLD.far;
   tool.quaternion.copy(camera.quaternion).multiply(q.setFromEuler(e.set(Math.atan2(-toolAt.y,ahead)*.7+(armed?(shotKick*.13+recoil*.03):0),Math.atan2(toolAt.x,ahead)+lagYaw,.05-(armed?(shotKick*.032+recoil*.008):0))));
   emitter.emissiveIntensity=cutting?(still?5:4+Math.sin(t*40)):1.2;
  }else lastYaw=null;
  if(armed&&sidearm){tool.updateMatrixWorld(true);sidearm.userData.muzzle.getWorldPosition(muzzlePos);}
  if(muzzleLight){
   if(armed&&sidearm&&Number.isFinite(shotAge)&&shotAge>=0&&shotAge<.095){
    muzzleLight.position.copy(muzzlePos);
    muzzleLight.color.set(sidearm.userData.colour||"#9fe8ff").lerp(HOT,.55);
    muzzleLight.intensity=9.5*Math.pow(1-shotAge/.095,1.8);
   }else muzzleLight.intensity=0;
  }
  const shotsShown=poseShots(f,dt,camera.position,armed&&sidearm&&!behind?muzzlePos:null,game.time);
  beam.visible=cutting;
  if(cutting){
   tool.updateMatrixWorld(true);const from=TIP.clone().applyMatrix4(tool.matrixWorld),to=new THREE.Vector3(target.x,target.y+(target.bear?1.1:.5),target.z);
   beam.position.copy(from);beam.lookAt(to);beam.scale.set(1,1,from.distanceTo(to));
  }
  // The dust the engines kick up as the ship comes down and goes up.
  const near=f.phase==="down"?Math.max(0,1-Math.abs(k-DOWN)/1.4):f.phase==="up"&&k>CLIMB?Math.max(0,1-(k-CLIMB)/1.8):0;
  dust.material.opacity=near*.55;dust.visible=DUST>0&&near>0;
  if(dust.visible){const spread=f.phase==="down"?(k-DOWN+1.4)*7:(k-CLIMB)*9;
   dustSeeds.forEach(([a,r,h],i)=>dustPos.set([f.pad.x+Math.cos(a)*spread*r,f.pad.y+.4+h*2.5*near,f.pad.z+Math.sin(a)*spread*r],i*3));dustGeo.attributes.position.needsUpdate=true;}
  // The veil: up as the ship comes into the air, then clearing; and up again as it leaves.
  const shade=f.phase==="down"?1-ease((k-DIVE)/.6):f.phase==="up"?ease((k-RISE+.4)/.4):0;
  veilShown=Math.max(0,Math.min(1,shade));veil.material.opacity=veilShown;veil.visible=veilShown>0;veil.material.color.copy(horizon).lerp(new THREE.Color("#ffffff"),.5);
  if(veil.visible){veil.position.set(0,0,-.3).applyMatrix4(camera.matrixWorld);veil.quaternion.copy(camera.quaternion);}
  const gripAt=tool.visible?grasp.clone().applyMatrix4(tool.matrixWorld).project(camera):null;
  // The world's tiles round wherever the eye is now.
  placeTiles(f.valley,camera.position.x,camera.position.z,camera.position.y);
  if(placesFor!==(f.places||null))layPlaces(f.valley,f.places||[]);
  const placesShown=posePlaces(camera.position);
  frameInfo={phase:f.phase,mode,tiles:{built:tileBuilds,shown:tilesShown,near:tiles.size,rings:rings2?rings2.length:0,waiting:tileQueue.length,valley:groundFar&&groundFar.visible?"coarse":"fine"},caches:shown.shown,lit:shown.lit,cutting,tool:tool.visible,hand:tool.visible&&tool.children.filter(c=>c!==sidearm).length===6,
   grip:gripAt?{x:+(gripAt.x*.5+.5).toFixed(3),y:+(.5-gripAt.y*.5).toFixed(3)}:null,veil:+veilShown.toFixed(2),bob:+bob.toFixed(3),
   eye:{x:+camera.position.x.toFixed(2),y:+camera.position.y.toFixed(2),z:+camera.position.z.toFixed(2)},flames:body.userData.flames.visible,
   canopy:+open.toFixed(2),dust:dust.visible,buried:shown.buried,strikes:weather.waiting,scorches:weather.scorched,bolt:weather.bolt,flash:+flash.toFixed(2),
   gust:+blowing.toFixed(2),blown:{x:+blown.x.toFixed(3),z:+blown.z.toFixed(3)},herd:bulls,herdAt:bulls?spot(herdMatrices[0]):null,lander:crashed,landerAt:crashed?spot(lander.matrixWorld):null,smoke:smoke.visible,
   kicked:kicked.visible,bears:prowl.bears,wild:prowl.wild,bearAt:prowl.bears?spot(packMatrices[0]):null,bulls:prowl.bulls,foes,cells:cellsShown,beamOn:cutting?(target.bear?"bear":target.site?"site":"cache"):null,
   site:site?(f.outpost?"outpost":f.visit?"visit":"ring"):null,mine:mineRig.visible?{turn:+rigHead.rotation.y.toFixed(3),deep:rigDeep.visible}:null,dome:domeShell.visible,bay:repairBay.visible,crate:crateShown,shots:shotsShown,places:placesShown,
   inHand:out?(armed?"sidearm":"cutter"):null,rover:roverShown?{...spot(rover.matrixWorld),driving,view:driveView,shows:roverShows,paint:roverPaint?{body:"#"+roverPaint.shell.color.getHexString(),trim:"#"+roverPaint.dark.color.getHexString()}:null,ramp:+ramp.rotation.x.toFixed(3),wheel:+(wheels[0].rotation.x%(Math.PI*2)).toFixed(3)}:null,rampDown:+ramp.rotation.x.toFixed(3),sidearm:armed?sidearm.userData.frame:null,kick:armed?+sidearm.userData.mechanism.position.z.toFixed(4):0,recoil:+recoil.toFixed(3),footView,figure:figure.visible?{...spot(figure.matrixWorld),swing:+swing.toFixed(3)}:null,suit:{...figure.userData.look}};
  return {inside,pilot:mode==="pilot"};
 }
 let frameInfo=null;
 const spot=mtx=>{at.setFromMatrixPosition(mtx);return {x:+at.x.toFixed(1),y:+at.y.toFixed(1),z:+at.z.toFixed(1)};};
 function info(){
  const n=skyMaterial.uniforms.ringAxis.value;
  return {...frameInfo,biome:biome?biome.archetype:null,props:props?props.count:0,city:cityPlan?{style:cityPlan.style,grand:cityPlan.grand,towers:cityPlan.towers.length,landmark:cityPlan.landmark.kind,pod:pod?+Math.atan2(pod.position.z,pod.position.x).toFixed(3):null,textures:windowsLive.size}:null,rocks:rocks?rocks.count:0,stones:stones?stones.count:0,crystals:crystals?crystals.count:0,motes:motes.visible,rings:!!rings,ringToward:rings?+Math.atan2(-n.x,n.z).toFixed(3):null,moons:moons.length,clouds:!!clouds,shadows:sun.castShadow,
   grid:GRID[quality]||GRID.low,sunDir:{x:+sunDir.x.toFixed(3),y:+sunDir.y.toFixed(3),z:+sunDir.z.toFixed(3)},fog:scene.fog.far};
 }
 return {scene,frame,info,setShip,setFootView,setDriveView,setSuit,get sunDir(){return sunDir;},DIVE,DOWN,OUT,CLIMB,RISE};
}
