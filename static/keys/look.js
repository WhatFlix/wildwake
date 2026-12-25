// Wildwake (docs/WILDWAKE.md): the look. What makes the galaxy read as a place rather than a
// diagram, kept apart from the scene so the scene stays about what's in it:
// - the sky: ESA's Gaia map of the Milky Way (static/keys/scene.js, docs/CREDITS.md), and, when that picture can't be had,
//   a nebula sky of two great coloured clouds, wisps, crowded stars and faint constellations, drawn once on the GPU into a cube map when the page starts, so it costs
//   nothing each frame, and lent to every metal and glass surface as the light it reflects;
// - bloom, so the stars, the lasers, the engines, the gates and the eye glow, with filmic tone mapping and a soft
//   vignette over the whole frame;
// - a star's boiling photosphere and prominence corona;
// - a world's atmosphere, a thin rim of light on its sunlit side, and a layer of cloud;
// - rings like Saturn's for the oldest coins' worlds, lit and shadowed by their star and world, and cratered moons.
// Everything here is decorative: none of it changes what happens in a run. Colours keep to blues, violets, sea-teal, magenta, sands and
// white, so nothing wears the gain or loss colours.
//
// Quality follows the device: "high" on a desktop, "phone" on a touch screen (no multisampling, a smaller sky), and
// "low" on a browser drawing without a graphics card, which keeps the game playable there: no bloom, no sky or
// reflections, a plain glow for a star rather than its corona, and no atmosphere or clouds. ?quality=high or
// ?quality=low in the page's address chooses one.
import * as THREE from "../vendor/three.module.min.js";
import {EffectComposer} from "../vendor/three-addons/postprocessing/EffectComposer.js";
import {RenderPass} from "../vendor/three-addons/postprocessing/RenderPass.js";
import {ShaderPass} from "../vendor/three-addons/postprocessing/ShaderPass.js";
import {UnrealBloomPass} from "../vendor/three-addons/postprocessing/UnrealBloomPass.js";
import {OutputPass} from "../vendor/three-addons/postprocessing/OutputPass.js";
import {generatePlanetMaps,planetMapSteps,mapMemory} from "./worlds.js";

export const QUALITY={
 high:{bloom:true,samples:4,sky:768,strength:.6,rich:true,shadow:1024},
 phone:{bloom:true,samples:0,sky:512,strength:.55,rich:true,shadow:512},
 low:{bloom:false,samples:0,sky:0,strength:0,rich:false,shadow:0},
};
// Which quality to draw at: the page's own choice if it names one, otherwise from the device.
export function qualityFor(renderer,{phone=false,asked=null}={}){
 if(asked&&QUALITY[asked])return asked;
 try{
  const gl=renderer.getContext(),info=gl.getExtension("WEBGL_debug_renderer_info");
  const name=info?String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)):"";
  if(/swiftshader|llvmpipe|software/i.test(name))return "low";
 }catch(_){}
 return phone?"phone":"high";
}

// Value noise and a few octaves of it, shared by the shaders below.
const NOISE=`
float hash(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float v=0.,a=.5;for(int i=0;i<6;i++){v+=a*noise(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return v;}
`;

// The sky. Two great clouds of gas face each other across it, one sea-teal and one where magenta warms to sand,
// with violet and cobalt drifting between them and dark lanes of dust through both. Their edges break into bright
// wisps, stars crowd thickest inside the clouds and take a little of their colour, and a few constellations are
// joined by lines kept much fainter than the lanes, so nobody takes one for a way to fly. Drawn once, so none of it costs anything a frame. Sea-teal and magenta keep well away from
// the gain and loss colours (static/tokens.css).
const CONSTELLATIONS=5,CONSTELLATION_STARS=6;
const SKY_VERTEX=`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const SKY_FRAGMENT=`varying vec3 vDir;uniform float stars;uniform vec3 offset;uniform vec3 cool;uniform vec3 warm;
uniform vec3 nodes[${CONSTELLATIONS*CONSTELLATION_STARS}];uniform float lineWidth;
${NOISE}
float segment(vec3 d,vec3 a,vec3 b){vec3 ab=b-a;float t=clamp(dot(d-a,ab)/dot(ab,ab),0.,1.);return length(d-(a+t*ab));}
void main(){
 vec3 d=vDir/length(vDir),q=d+offset;
 float band=exp(-pow(d.y*3.+.3*sin(d.x*2.3+d.z),2.));
 float lc=smoothstep(-.15,.85,dot(d,cool)),lw=smoothstep(-.15,.85,dot(d,warm));
 float n=fbm(q*1.6),m=fbm(q*3.2+n*2.2),w=fbm(q*6.4+m*1.8);
 float smoke=smoothstep(.4,.86,m),wisp=pow(1.-abs(2.*w-1.),7.)*smoke;
 vec3 col=vec3(.004,.005,.014);
 col+=vec3(.01,.3,.32)*smoke*lc*1.8+vec3(.45,.95,.95)*wisp*lc*.45;
 // Magenta to sand by way of a soft grey, so the blend keeps each end's own hue and never passes through red, the loss
 // colour's (test_keys_sky_colours.cjs).
 float k=smoothstep(.35,.72,n);
 vec3 hot=k<.5?mix(vec3(.42,.03,.38),vec3(.21,.21,.21),k*2.):mix(vec3(.21,.21,.21),vec3(.6,.4,.08),k*2.-1.);
 col+=hot*smoke*lw*1.8+vec3(1.,.86,.72)*wisp*lw*.4;
 float between=(1.-lc)*(1.-lw);
 col+=mix(vec3(.16,.05,.36),vec3(.04,.1,.42),smoothstep(.3,.7,w))*smoothstep(.5,.9,w)*(.25+.75*band)*between*.9;
 col+=vec3(.05,.06,.19)*smoothstep(.45,.85,m)*band*.5;
 col*=1.-.7*smoothstep(.54,.76,fbm(q*5.+3.))*max(max(lc,lw),band*.6);
 float dense=smoke*max(lc,lw);
 vec3 c=d*stars,id=floor(c);float h=hash(id+offset*31.);
 float star=step(.9962-.0045*band-.007*dense,h)*pow(max(0.,1.-length(fract(c)-.5)*2.4),5.)*(.5+2.5*hash(id+7.));
 vec3 tint=mix(mix(vec3(1.,.93,.82),vec3(.82,.9,1.),hash(id+3.)),mix(vec3(.7,1.,1.),vec3(1.,.82,.7),lw),.45*dense);
 col+=tint*star;
 vec3 c2=d*stars*2.6,id2=floor(c2);
 col+=tint*step(.985-.03*dense,hash(id2+offset))*pow(max(0.,1.-length(fract(c2)-.5)*2.6),6.)*.35*(.2+dense);
 float line=0.,node=0.;
 for(int i=0;i<${CONSTELLATIONS*CONSTELLATION_STARS};i++){
  node+=exp(-length(d-nodes[i])*900.)*1.3+exp(-length(d-nodes[i])*160.)*.08;
  if(mod(float(i),${CONSTELLATION_STARS}.)<${CONSTELLATION_STARS-1}.)line=max(line,1.-smoothstep(0.,lineWidth,segment(d,nodes[i],nodes[i+1])));
 }
 col+=vec3(.75,.85,1.)*line*.035+vec3(1.,.97,.92)*node;
 gl_FragColor=vec4(col,1.);
}`;
// The constellations: a few chains of stars, each a short wandering walk from where it starts, from the seed.
export function constellations(r){
 const out=[];
 for(let k=0;k<CONSTELLATIONS;k++){
  const u=r(),v=r(),theta=u*Math.PI*2,y=(v-.5)*1.3,s=Math.sqrt(1-y*y);
  let p=new THREE.Vector3(Math.cos(theta)*s,y,Math.sin(theta)*s),heading=r()*Math.PI*2;
  for(let i=0;i<CONSTELLATION_STARS;i++){
   out.push(p.clone());
   const t1=new THREE.Vector3(0,1,0).cross(p).normalize(),t2=p.clone().cross(t1).normalize();
   heading+=(r()-.5)*1.6;const step=.07+r()*.08;
   p=p.clone().addScaledVector(t1,Math.cos(heading)*step).addScaledVector(t2,Math.sin(heading)*step).normalize();
  }
 }
 return out;
}
// Deep-space starfield and a whisper of cosmic colour layered additively over ESA's Gaia Milky Way sky so space
// reads rich, deep and alive without modifying the Gaia file itself (CC BY-SA 3.0 IGO; docs/CREDITS.md).
// Computed per vertex on a smooth dome (zero per-pixel trig/noise) so phones and software WebGL stay fast.
const MIST_VERTEX=`varying vec3 vCol;
void main(){
 vec3 d=normalize(position);
 float band=exp(-pow(d.y*2.5+.25*sin(d.x*2.1+d.z*1.7),2.));
 float n=.5+.26*sin(d.x*3.1+d.z*2.3)+.14*cos(d.y*5.2-d.x*4.1)+.10*sin(d.z*6.4+d.y*3.7);
 float w=.5+.24*cos(d.x*4.7-d.z*3.9+n*2.2)+.16*sin(d.y*6.3+d.z*5.1)+.10*cos(d.x*8.1+d.y*4.3);
 vec3 cool=vec3(.02,.19,.28)*smoothstep(.35,.82,n)*(.35+.65*band);
 vec3 deep=vec3(.07,.05,.24)*smoothstep(.30,.85,w)*(.45+.55*band);
 vec3 warm=vec3(.24,.13,.06)*smoothstep(.58,.92,n*w)*band;
 vCol=(cool+deep+warm)*.65;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
// The mist is kept faint (Seb, 6 December 2026): space stays dark, and the Milky Way's dust lanes keep their contrast.
const MIST_FRAGMENT=`varying vec3 vCol;void main(){gl_FragColor=vec4(vCol*.2,1.);}`;
export function deepSpaceBackdrop(seed=17){
 const group=new THREE.Group();
 // Subtle cosmic mist dome (BackSide, additive so the Milky Way's dust rifts stay sharp underneath).
 const mist=new THREE.Mesh(new THREE.SphereGeometry(5200,48,28),new THREE.ShaderMaterial({
  vertexShader:MIST_VERTEX,fragmentShader:MIST_FRAGMENT,side:THREE.BackSide,depthWrite:false,transparent:true,blending:THREE.AdditiveBlending}));
 mist.renderOrder=-20;group.add(mist);
 // 2,400 crisp astronomical stars across the whole sky, gently denser along the galactic band.
 const N=2400,pos=new Float32Array(N*3),col=new Float32Array(N*3);
 let s=(seed>>>0)||1;const rand=()=>(s=(Math.imul(s,1664525)+101394223)>>>0)/4294967296;
 const palette=[[0.72,0.88,1.0],[0.62,0.95,1.0],[1.0,0.96,0.86],[1.0,0.84,0.62],[0.86,0.82,1.0]];
 for(let i=0;i<N;i++){
  const u=rand()*Math.PI*2;
  let y=rand()*2-1;
  if(rand()<.45)y*=y*Math.sign(y)*.48; // denser near the galactic equator
  const r=Math.sqrt(Math.max(0,1-y*y)),R=5000;
  pos[i*3]=Math.cos(u)*r*R;pos[i*3+1]=y*R;pos[i*3+2]=Math.sin(u)*r*R;
  const tint=palette[Math.floor(rand()*palette.length)],mag=.38+Math.pow(rand(),2.6)*1.35;
  col[i*3]=tint[0]*mag;col[i*3+1]=tint[1]*mag;col[i*3+2]=tint[2]*mag;
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute("position",new THREE.BufferAttribute(pos,3));geo.setAttribute("color",new THREE.BufferAttribute(col,3));
 const stars=new THREE.Points(geo,new THREE.PointsMaterial({size:2.4,sizeAttenuation:false,vertexColors:true,transparent:true,opacity:.95,
  blending:THREE.AdditiveBlending,depthWrite:false}));
 stars.frustumCulled=false;stars.renderOrder=-19;group.add(stars);
 return group;
}

// Draw the nebula sky once into a cube map: the sky a run has when the Milky Way's picture can't be had. The seed turns
// the noise, places the two clouds and the constellations, so each such run's sky differs.
export function bakeSky(renderer,size,seed=1){
 const r=n=>((Math.sin(seed*12.9898+n*78.233)*43758.5453)%1+1)%1;
 let k=10;const next=()=>r(k++);
 const cool=new THREE.Vector3(r(4)-.5,(r(5)-.5)*.6,r(6)-.5).normalize();
 const warm=cool.clone().negate().add(new THREE.Vector3((r(7)-.5)*.8,(r(8)-.5)*.4,(r(9)-.5)*.8)).normalize();
 const material=new THREE.ShaderMaterial({vertexShader:SKY_VERTEX,fragmentShader:SKY_FRAGMENT,side:THREE.BackSide,depthWrite:false,
  uniforms:{stars:{value:size*.42},offset:{value:new THREE.Vector3(r(1)*9,r(2)*9,r(3)*9)},cool:{value:cool},warm:{value:warm},
   nodes:{value:constellations(next)},lineWidth:{value:1.1/size}}});
 const sky=new THREE.Scene(),ball=new THREE.Mesh(new THREE.SphereGeometry(100,48,24),material);sky.add(ball);
 const target=new THREE.WebGLCubeRenderTarget(size,{type:THREE.HalfFloatType,generateMipmaps:false});
 new THREE.CubeCamera(1,1000,target).update(renderer,sky);
 ball.geometry.dispose();material.dispose();
 return target;
}

// Bloom, tone mapping and a vignette, after the scene is drawn. Returns null when bloom is off, and the scene is then
// drawn straight to the screen with the same tone mapping.
const VIGNETTE={uniforms:{tDiffuse:{value:null},strength:{value:.42}},
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D tDiffuse;uniform float strength;varying vec2 vUv;
 void main(){vec4 c=texture2D(tDiffuse,vUv);vec2 q=vUv-.5;gl_FragColor=vec4(c.rgb*(1.-strength*smoothstep(.15,.75,dot(q,q)*2.)),c.a);}`};
export function createPost(renderer,scene,camera,quality,over=null){
 const q=QUALITY[quality];if(!q.bloom)return null;
 const target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:q.samples});
 const composer=new EffectComposer(renderer,target);
 composer.addPass(new RenderPass(scene,camera));
 // A scene drawn over the first, such as the cockpit: on the same picture, nearer than anything in the galaxy.
 const inside=new RenderPass(over||new THREE.Scene(),camera);inside.clear=false;inside.clearDepth=true;inside.enabled=false;composer.addPass(inside);
 const bloom=new UnrealBloomPass(new THREE.Vector2(256,256),q.strength,.38,.9);composer.addPass(bloom);
 composer.addPass(new ShaderPass(VIGNETTE));
 composer.addPass(new OutputPass());
 return {composer,bloom,inside};
}

// A boiling star's photosphere (docs/PLAN.md, "Stars"): animated 3D plasma granulation cells, cooler dark magnetic
// sunspots ringed by bright faculae, solar limb darkening and a blazing chromospheric rim (frozen under reduced motion).
const STAR_VERTEX=`varying vec3 vObjPos;varying vec3 vWorldPos;varying vec3 vWorldNormal;
void main(){
 vObjPos=position;
 vec4 w=modelMatrix*vec4(position,1.);vWorldPos=w.xyz;
 vWorldNormal=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*viewMatrix*w;
}`;
const STAR_FRAGMENT=`varying vec3 vObjPos;varying vec3 vWorldPos;varying vec3 vWorldNormal;
uniform vec3 uColour;uniform float uTime;uniform float uSeed;
${NOISE}
void main(){
 vec3 p=normalize(vObjPos),N=normalize(vWorldNormal),V=normalize(cameraPosition-vWorldPos);
 float ndv=max(dot(N,V),0.);
 vec3 drift=vec3(uTime*.055,-uTime*.038,uTime*.045);
 // High-contrast boiling super-granulation cells and fine fiery plasma filaments.
 float g1=fbm(p*4.8+drift+vec3(uSeed));
 float g2=fbm(p*12.5-drift*1.6+vec3(g1*2.1));
 float g3=fbm(p*24.0+drift*2.2-vec3(g2*1.4));
 float cells=clamp(g1*.42+g2*.46+g3*.26,0.,1.);
 // Cooler dark magnetic sunspot umbrae ringed by blazing bright faculae.
 float spotField=fbm(p*3.4+vec3(uSeed*1.7+.4)+drift*.35);
 float umbra=smoothstep(.66,.82,spotField);
 float faculae=smoothstep(.52,.67,spotField)*(1.-umbra);
 // Limb darkening and incandescent chromospheric rim flare.
 float limb=pow(ndv,.62);
 float rim=pow(1.-ndv,2.8);
 // Keep convective lanes saturated below the bloom threshold so the boiling surface stays sharp,
 // while hot filament crests, faculae and the limb rim push cleanly into bloom.
 vec3 tint=pow(clamp(uColour,vec3(.05),vec3(1.)),vec3(1.4));
 vec3 cool=tint*vec3(.42,.13,.04);
 vec3 plasma=mix(tint*vec3(.92,.48,.16),uColour,.32);
 vec3 hot=mix(uColour,vec3(1.,.98,.92),.68);
 vec3 col=mix(cool,plasma,smoothstep(.26,.62,cells));
 col=mix(col,hot,smoothstep(.60,.90,cells)*.88+faculae*.62);
 col=mix(col,cool*.18,umbra*.90);
 col*=(.36+.74*limb);
 col+=mix(plasma,hot,.45)*rim*(1.15+.65*g2);
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function starSurfaceMaterial(colour,seed=1){
 return new THREE.ShaderMaterial({vertexShader:STAR_VERTEX,fragmentShader:STAR_FRAGMENT,
  uniforms:{uColour:{value:new THREE.Color(colour)},uTime:{value:0},uSeed:{value:((seed>>>0)%997)/37}}});
}

// A star's corona: magnetic prominence arcs licking off the limb, slowly turning rays and a subtle anamorphic flare.
const CORONA_VERTEX=`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
// Cheap enough to cover much of a phone's screen when the ship is close.
const CORONA_FRAGMENT=`varying vec2 vUv;uniform vec3 colour;uniform float time;
void main(){
 vec2 p=vUv*2.-1.;float r=length(p),a=atan(p.y,p.x);
 float rays=.5+.2*sin(a*7.+time*.3)+.17*sin(a*13.-time*.23+1.3)+.13*sin(a*23.+time*.17+4.1);
 // Curling magnetic prominence loops hugging the star's rim.
 float arcWave=.5+.5*sin(a*5.+time*.24+sin(a*3.-time*.18)*2.1);
 float prom=exp(-pow((r-.19)/.045,2.))*smoothstep(.54,.94,arcWave)*.85;
 // Subtle horizontal anamorphic solar flare streak.
 float streak=exp(-abs(p.y)*36.)*exp(-abs(p.x)*2.7)*.24;
 float glow=exp(-r*10.)*.55+exp(-r*5.2)*.34*(.35+rays)+exp(-r*2.6)*.035+prom+streak;
 vec3 warm=mix(colour*vec3(1.,.62,.28),colour,.55);
 vec3 tint=mix(warm,vec3(1.,.96,.88),clamp(streak*2.2+exp(-r*12.)*.35,0.,1.));
 gl_FragColor=vec4(tint*glow*smoothstep(1.,.48,r),1.);
}`;
export function corona(colour,size){
 const material=new THREE.ShaderMaterial({vertexShader:CORONA_VERTEX,fragmentShader:CORONA_FRAGMENT,transparent:true,depthWrite:false,
  blending:THREE.AdditiveBlending,uniforms:{colour:{value:new THREE.Color(colour)},time:{value:0}}});
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(size,size),material);mesh.renderOrder=-1;
 return mesh;
}

// A world's atmosphere (docs/PLAN.md, "Worlds"): a back-face scattering shell that peaks right at the planet's
// horizon and decays smoothly into space with no hard edge. Blue Rayleigh scatter lights the day limb, a warm
// red-orange band wraps the sunset terminator, and forward Mie scatter lifts the backlit crescent.
const ATMOSPHERE_VERTEX=`varying vec3 vWorldPos;
void main(){vec4 w=modelMatrix*vec4(position,1.);vWorldPos=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const ATMOSPHERE_FRAGMENT=`varying vec3 vWorldPos;
uniform vec3 uDay;uniform vec3 uSunset;uniform vec3 uCentre;uniform vec3 uSunDir;
uniform float uRadius;uniform float uScale;uniform float uDensity;uniform float uLight;
void main(){
 vec3 ro=cameraPosition-uCentre,rd=normalize(vWorldPos-cameraPosition);
 float camDist=length(ro),b=dot(ro,rd);
 if(b>=0.)discard;
 vec3 closest=ro-rd*b;
 float d=length(closest),shell=uRadius*(uScale-1.);
 float alt=clamp((d-uRadius)/max(.001,shell),0.,1.);
 float glow=exp(-alt*5.6)*smoothstep(1.,.42,alt)*smoothstep(uRadius*1.02,uRadius*1.2,camDist);
 vec3 limb=normalize(closest);
 float s=dot(limb,uSunDir);
 float day=smoothstep(-.14,.48,s);
 float sunset=exp(-pow((s+.02)/.21,2.));
 float mie=pow(max(dot(rd,uSunDir),0.),7.)*smoothstep(-.48,.18,s)*.72;
 vec3 col=(uDay*day*1.25+uSunset*(sunset*1.35+mie))*glow*uDensity*uLight;
 gl_FragColor=vec4(col,1.);
}`;
export function atmosphere(colour,radius,{sunset="#ff622b",density=1,scale=1.11,centre=new THREE.Vector3(),sunDir=new THREE.Vector3(0,0,1)}={}){
 const dayCol=Array.isArray(colour)?new THREE.Color(colour[0],colour[1],colour[2]):new THREE.Color(colour);
 const sunCol=Array.isArray(sunset)?new THREE.Color(sunset[0],sunset[1],sunset[2]):new THREE.Color(sunset);
 const material=new THREE.ShaderMaterial({vertexShader:ATMOSPHERE_VERTEX,fragmentShader:ATMOSPHERE_FRAGMENT,transparent:true,depthWrite:false,
  side:THREE.BackSide,blending:THREE.AdditiveBlending,
  uniforms:{uDay:{value:dayCol},uSunset:{value:sunCol},uCentre:{value:centre.clone()},uSunDir:{value:sunDir.clone().normalize()},
   uRadius:{value:radius},uScale:{value:scale},uDensity:{value:density},uLight:{value:1}}});
 return new THREE.Mesh(new THREE.SphereGeometry(radius*scale,48,28),material);
}

// Wrap a pure RGBA pixel buffer from worlds.js into a seamless equirectangular DataTexture.
function dataTex(bytes,w,h){
 const t=new THREE.DataTexture(bytes,w,h,THREE.RGBAFormat);
 t.wrapS=THREE.RepeatWrapping;t.wrapT=THREE.ClampToEdgeWrapping;
 t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
 t.generateMipmaps=true;t.needsUpdate=true;return t;
}
// A world's maps. Baking them at full size takes a tenth of a second or more, which used to freeze the game on every
// arrival. So the world starts with a quick small bake (a sixty-fourth of the work), and the full one is done a few
// rows a frame: sharpen() does a little more of it, and hands back the sharp maps once, when they're ready.
const QUICK_W=64,QUICK_H=32;
const mapSet=(b,w,h)=>({albedo:dataTex(b.albedo,w,h),normal:dataTex(b.normal,w,h),night:dataTex(b.night,w,h),clouds:dataTex(b.clouds,w,h)});
// A world baked before is remembered (worlds.js, mapMemory): it's sharp from the start, and there's nothing to sharpen.
const remembered=mapMemory();
const now=()=>typeof performance!=="undefined"?performance.now():0;
// At most `most` steps of `work`, and no more once `budget` milliseconds have gone. Stops early when work() says so.
const spend=(work,budget,most)=>{const from=now();for(let n=0;n<most;n++){if(work()||now()-from>=budget)break;}};
let baking=null;
export function planetTextures(sys,{quality="high"}={}){
 const w=quality==="high"?512:256,h=quality==="high"?256:128;
 // The world before, if it was left part-baked, is finished later (bakeLeftovers).
 remembered.leave(baking);baking=null;
 const known=remembered.recall(sys,w,h);
 if(known)return {profile:known.profile,...mapSet(known,w,h),size:w,full:w,remembered:true,sharpen:null};
 const quick=generatePlanetMaps(sys,QUICK_W,QUICK_H),job=baking=remembered.bake(sys,w,h,4);
 return {profile:quick.profile,...mapSet(quick,QUICK_W,QUICK_H),size:QUICK_W,full:w,remembered:false,
  sharpen(budget=4,most=4){
   let sharp=null;
   if(!job.done)spend(()=>{const maps=job.step();if(maps)sharp={...mapSet(maps,w,h),size:w};return job.done;},budget,most);
   if(job.done&&baking===job)baking=null;
   return sharp;
  }};
}
// Worlds left before their bake was done are finished a few rows a frame, once the world in view is sharp.
export function bakeLeftovers(budget=4,most=4){if(remembered.left)spend(()=>!remembered.idle(),budget,most);return remembered.left;}

// A realistic planet's surface (docs/PLAN.md, "Worlds"): tangent-space terrain relief, sunlit ocean glints, a truly
// dark night side lit by coastal cities where people live, moving cloud shadows cast from the cloud deck along the
// star's ray, sunset terminator warming, atmospheric limb scatter and ring shadows on ringed worlds.
const emptyBand=()=>{const t=new THREE.DataTexture(new Uint8Array([0,0,0,0]),1,1,THREE.RGBAFormat);t.needsUpdate=true;return t;};
const WORLD_VERTEX=`varying vec2 vUv;varying vec3 vObjPos;varying vec3 vObjNormal;varying vec3 vWorldPos;varying vec3 vWorldNormal;varying vec3 vWorldTangent;varying vec3 vWorldBitangent;
void main(){
 vUv=uv;vObjPos=position;vObjNormal=normalize(normal);
 vec3 tObj=cross(vec3(0.,1.,0.),vObjNormal);
 float tLen=length(tObj);
 tObj=tLen>.001?tObj/tLen:vec3(0.,0.,1.);
 vec3 bObj=cross(vObjNormal,tObj);
 mat3 m3=mat3(modelMatrix);
 vWorldNormal=normalize(m3*vObjNormal);
 vWorldTangent=normalize(m3*tObj);
 vWorldBitangent=normalize(m3*bObj);
 vec4 w=modelMatrix*vec4(position,1.);vWorldPos=w.xyz;
 gl_Position=projectionMatrix*viewMatrix*w;
}`;
const WORLD_FRAGMENT=`varying vec2 vUv;varying vec3 vObjPos;varying vec3 vObjNormal;varying vec3 vWorldPos;varying vec3 vWorldNormal;varying vec3 vWorldTangent;varying vec3 vWorldBitangent;
uniform sampler2D uAlbedo;uniform sampler2D uNormal;uniform sampler2D uNight;uniform sampler2D uClouds;
uniform vec3 uSun;uniform vec3 uSunLocal;uniform vec3 uStarColour;uniform vec3 uDayAtmo;uniform vec3 uSunset;
uniform float uAtmoDensity;uniform float uCloudHeight;uniform float uCloudSpin;uniform float uLight;
uniform float uHasRings;uniform sampler2D uRingBands;uniform vec3 uRingCentre;uniform vec3 uRingAxis;uniform float uRingInner;uniform float uRingOuter;
const float PI=3.14159265;const float TAU=6.2831853;
float h3(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){
 vec3 Ng=normalize(vWorldNormal),T=normalize(vWorldTangent),B=normalize(vWorldBitangent);
 vec3 L=normalize(uSun-vWorldPos),V=normalize(cameraPosition-vWorldPos);
 float ndlG=dot(Ng,L),ndv=max(dot(Ng,V),0.);

 vec4 alb=texture2D(uAlbedo,vUv);
 vec3 base=pow(alb.rgb,vec3(2.2));
 float ocean=alb.a;
 vec3 pLoc=normalize(vObjPos);
 float dayGate=smoothstep(-.06,.10,ndlG);
 // Fine procedural surface grain so sunlit continents stay crisp up close (skipped on oceans and night side).
 if(ocean<.98&&dayGate>.01){
  float micro=n3(pLoc*42.)*.65+n3(pLoc*96.)*.35;
  base*=mix(.86+.28*micro,1.,ocean);
 }
 vec3 nTex=texture2D(uNormal,vUv).rgb*2.-1.;
 vec3 Nland=normalize(T*nTex.x+B*nTex.y+Ng*nTex.z);
 vec3 N=normalize(mix(Nland,Ng,ocean));

 // Cloud shadow: trace from this surface point toward the star until the ray pierces the cloud deck.
 vec3 lLoc=normalize(uSunLocal);
 float ndlLoc=dot(pLoc,lLoc),cShadow=1.;
 if(ndlLoc>.01){
  float tHit=-ndlLoc+sqrt(ndlLoc*ndlLoc+(uCloudHeight*uCloudHeight-1.));
  vec3 q=normalize(pLoc+lLoc*tHit);
  float phiC=atan(q.z,-q.x);if(phiC<0.)phiC+=TAU;
  vec2 cUv=vec2(fract(phiC/TAU-uCloudSpin),1.-acos(clamp(q.y,-1.,1.))/PI);
  float cA=texture2D(uClouds,cUv).a;
  cShadow=1.-.76*cA*smoothstep(.01,.14,ndlLoc);
 }

 // Ring shadow on ringed worlds.
 float rShadow=1.;
 if(uHasRings>.5&&dayGate>.01){
  float k=dot(uRingAxis,L);
  if(abs(k)>.001){
   float t=dot(uRingCentre-vWorldPos,uRingAxis)/k;
   if(t>0.){
    float across=(length(vWorldPos+L*t-uRingCentre)-uRingInner)/(uRingOuter-uRingInner);
    if(across>0.&&across<1.)rShadow=1.-.85*texture2D(uRingBands,vec2(across,.5)).a;
   }
  }
 }
 float shadow=cShadow*rShadow;

 // Day illumination with a crisp sunset terminator band and a deep obsidian night side.
 float diff=max(dot(N,L),0.);
 float twilight=exp(-pow((ndlG-.02)/.13,2.));
 vec3 sunCol=mix(uStarColour,uSunset*1.25,twilight*.52)*uLight;
 vec3 col=base*sunCol*(diff*dayGate*shadow*1.32);
 col+=base*(vec3(.004,.007,.015)+uDayAtmo*.04*smoothstep(-.18,.50,ndlG))*uLight;

 // Sunlit ocean specular glint + subtle orbital wave sparkle, cut sharply at every coastline and cloud shadow.
 if(ocean>.02&&dayGate>.01){
  vec3 H=normalize(L+V);
  float ndh=max(dot(Ng,H),0.);
  float wave=.86+.28*n3(pLoc*130.);
  float spec=(pow(ndh,90.)*1.45+pow(ndh,18.)*.24)*wave;
  float fres=pow(1.-ndv,4.)*.20*dayGate;
  col+=sunCol*(spec+fres)*ocean*dayGate*shadow;
 }

 // Night-side city lights: pinpoint urban clusters & glowing coastal beads, veiled softly under clouds.
 float nightMask=smoothstep(.08,-.16,ndlG);
 vec3 cityMap=texture2D(uNight,vUv).rgb;
 float urban=max(cityMap.r,max(cityMap.g,cityMap.b));
 if(urban>.01&&nightMask>.001){
  float cAbove=texture2D(uClouds,vec2(fract(vUv.x-uCloudSpin),vUv.y)).a;
  float dots=smoothstep(.42,.86,n3(pLoc*92.));
  float fine=smoothstep(.50,.92,n3(pLoc*210.));
  float hubs=smoothstep(.38,.82,urban);
  float sparkle=.22+.95*dots+.90*fine*smoothstep(.15,.6,urban)+.75*hubs;
  vec3 warm=mix(vec3(1.,.64,.24),vec3(1.,.90,.66),clamp(hubs+fine*.5,0.,1.));
  col+=warm*pow(urban,1.35)*sparkle*1.45*nightMask*(1.-.68*cAbove);
 }

 // Atmospheric aerial perspective on the planet limb: blue day rim, tight red-orange sunset edge.
 float limb=pow(1.-ndv,3.4);
 float dayRim=smoothstep(-.10,.46,ndlG);
 float termRim=exp(-pow((ndlG-.01)/.17,2.));
 col+=(uDayAtmo*dayRim*.76+uSunset*termRim*.95)*limb*uAtmoDensity*uLight;

 gl_FragColor=vec4(col,1.);
}`;
export function worldMaterial(maps,{starColour,sun,centre,hasRings=false,ringBands=null,ringAxis=new THREE.Vector3(0,1,0),ringInner=1,ringOuter=2}){
 const p=maps.profile;
 return new THREE.ShaderMaterial({vertexShader:WORLD_VERTEX,fragmentShader:WORLD_FRAGMENT,
  uniforms:{
   uAlbedo:{value:maps.albedo},uNormal:{value:maps.normal},uNight:{value:maps.night},uClouds:{value:maps.clouds},
   uSun:{value:sun.clone()},uSunLocal:{value:new THREE.Vector3(1,0,0)},uStarColour:{value:starColour.clone()},
   uDayAtmo:{value:new THREE.Color(p.atmosphere.day[0],p.atmosphere.day[1],p.atmosphere.day[2])},
   uSunset:{value:new THREE.Color(p.atmosphere.sunset[0],p.atmosphere.sunset[1],p.atmosphere.sunset[2])},
   uAtmoDensity:{value:p.atmosphere.density},uCloudHeight:{value:p.clouds.height},uCloudSpin:{value:0},uLight:{value:1},
   uHasRings:{value:hasRings?1:0},uRingBands:{value:ringBands||emptyBand()},uRingCentre:{value:centre.clone()},
   uRingAxis:{value:ringAxis.clone()},uRingInner:{value:ringInner},uRingOuter:{value:ringOuter},
  }});
}

// A cloud deck lit by the star: crisp white on the day side, sunset gold across the terminator, dark on the night side,
// and darkened where the planet's rings cast a shadow across it.
const CLOUD_VERTEX=`varying vec2 vUv;varying vec3 vObjPos;varying vec3 vWorldPos;varying vec3 vWorldNormal;
void main(){vUv=uv;vObjPos=position;vWorldNormal=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vWorldPos=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const CLOUD_FRAGMENT=`varying vec2 vUv;varying vec3 vObjPos;varying vec3 vWorldPos;varying vec3 vWorldNormal;
uniform sampler2D uMap;uniform vec3 uSun;uniform vec3 uStarColour;uniform vec3 uSunset;uniform float uLight;
uniform float uHasRings;uniform sampler2D uRingBands;uniform vec3 uRingCentre;uniform vec3 uRingAxis;uniform float uRingInner;uniform float uRingOuter;
float h3(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){
 float baseA=texture2D(uMap,vUv).a;
 if(baseA<.01)discard;
 // Fine wispy cloud edges up close without adding CPU baking cost.
 vec3 p=normalize(vObjPos);
 float wisp=n3(p*24.)*.65+n3(p*54.)*.35;
 float a=clamp(baseA*(.72+.55*wisp)-.08*(1.-baseA),0.,1.);
 if(a<.01)discard;
 vec3 N=normalize(vWorldNormal),L=normalize(uSun-vWorldPos);
 float ndl=dot(N,L);
 float rShadow=1.;
 if(uHasRings>.5){
  float k=dot(uRingAxis,L);
  if(abs(k)>.001){
   float t=dot(uRingCentre-vWorldPos,uRingAxis)/k;
   if(t>0.){
    float across=(length(vWorldPos+L*t-uRingCentre)-uRingInner)/(uRingOuter-uRingInner);
    if(across>0.&&across<1.)rShadow=1.-.85*texture2D(uRingBands,vec2(across,.5)).a;
   }
  }
 }
 // Keep day cloud tops crisp and below the 0.9 bloom threshold; warm golden-peach at sunset, dark at night.
 float day=smoothstep(-.08,.36,ndl);
 float twilight=exp(-pow((ndl-.02)/.15,2.));
 vec3 col=mix(uStarColour,uSunset*1.15,twilight*.58)*(day*.78*rShadow+.002)*uLight;
 gl_FragColor=vec4(col,a*.84*smoothstep(-.22,.06,ndl));
}`;
export function cloudMaterial(map,{starColour,sunset,sun,centre,hasRings=false,ringBands=null,ringAxis=new THREE.Vector3(0,1,0),ringInner=1,ringOuter=2}){
 const sunCol=Array.isArray(sunset)?new THREE.Color(sunset[0],sunset[1],sunset[2]):new THREE.Color(sunset);
 return new THREE.ShaderMaterial({vertexShader:CLOUD_VERTEX,fragmentShader:CLOUD_FRAGMENT,transparent:true,depthWrite:false,
  uniforms:{uMap:{value:map},uSun:{value:sun.clone()},uStarColour:{value:starColour.clone()},uSunset:{value:sunCol},uLight:{value:1},
   uHasRings:{value:hasRings?1:0},uRingBands:{value:ringBands||emptyBand()},uRingCentre:{value:centre.clone()},
   uRingAxis:{value:ringAxis.clone()},uRingInner:{value:ringInner},uRingOuter:{value:ringOuter}}});
}

// A layer of cloud for a world, drawn once on a small canvas from the world's own seed: soft streaks along its
// latitudes, so it reads as weather.
export function cloudTexture(rand){
 const c=document.createElement("canvas");c.width=512;c.height=256;const x=c.getContext("2d");
 for(let i=0;i<160;i++){
  const cx=rand()*512,cy=30+rand()*196,rx=20+rand()*70,ry=3+rand()*9,g=x.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,`rgba(255,255,255,${(.25+rand()*.35).toFixed(2)})`);g.addColorStop(1,"rgba(255,255,255,0)");
  x.save();x.translate(cx,cy);x.rotate((rand()-.5)*.25);x.scale(rx,ry);x.fillStyle=g;x.beginPath();x.arc(0,0,1,0,Math.PI*2);x.fill();x.restore();
  // Wrap the streaks that run off one edge round to the other.
  if(cx+rx>512||cx-rx<0){x.save();x.translate(cx>256?cx-512:cx+512,cy);x.scale(rx,ry);x.fillStyle=g;x.beginPath();x.arc(0,0,1,0,Math.PI*2);x.fill();x.restore();}
 }
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;return t;
}

// A shield as a rim of light: bright where the bubble's edge is seen side-on, nearly clear across its face, so the
// world or the ship inside stays easy to see. Its strength is set with uniforms.opacity.
const RIM_VERTEX=`varying vec3 vNormal;varying vec3 vView;
void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalMatrix*normal;vNormal=n/length(n);vView=-p.xyz/length(p.xyz);gl_Position=projectionMatrix*p;}`;
const RIM_FRAGMENT=`varying vec3 vNormal;varying vec3 vView;uniform vec3 colour;uniform float opacity;
void main(){float rim=pow(1.-abs(dot(vNormal,vView)),4.);gl_FragColor=vec4(colour*(rim*1.8+.02)*opacity,1.);}`;
export function rimMaterial(colour){
 return new THREE.ShaderMaterial({vertexShader:RIM_VERTEX,fragmentShader:RIM_FRAGMENT,transparent:true,depthWrite:false,
  blending:THREE.AdditiveBlending,uniforms:{colour:{value:new THREE.Color(colour)},opacity:{value:0}}});
}

// Four thin rays crossing a soft core, the way a bright star looks through a telescope's struts.
export function spikeTexture(){
 const c=document.createElement("canvas");c.width=c.height=128;const x=c.getContext("2d");
 const core=x.createRadialGradient(64,64,0,64,64,22);core.addColorStop(0,"rgba(255,255,255,.9)");core.addColorStop(1,"rgba(255,255,255,0)");
 x.fillStyle=core;x.fillRect(0,0,128,128);
 for(const [dx,dy] of [[1,0],[0,1]]){
  const g=x.createLinearGradient(64-dx*64,64-dy*64,64+dx*64,64+dy*64);
  g.addColorStop(0,"rgba(255,255,255,0)");g.addColorStop(.5,"rgba(255,255,255,.85)");g.addColorStop(1,"rgba(255,255,255,0)");
  x.fillStyle=g;if(dx)x.fillRect(0,63,128,2);else x.fillRect(63,0,2,128);
 }
 return new THREE.CanvasTexture(c);
}

// Headlights: two soft cones of light from the ship's nose, like the beams from a diver's lamp, with dust glittering as
// it drifts through them. They're the ship's own and decorative: they light nothing in the game's rules.
// update() takes how bright they are (0 off, 1 on, more in a flash), how far they reach, and how far they lean into a
// turn; with reduced motion the dust holds still.
const BEAM_VERTEX=`varying vec3 vNormal;varying vec3 vView;varying vec3 vWorld;varying float vAlong;uniform float reach;
void main(){vAlong=-position.z/reach;vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;vec4 p=viewMatrix*w;
 vec3 n=normalMatrix*normal;vNormal=n/length(n);vView=-p.xyz/length(p.xyz);gl_Position=projectionMatrix*p;}`;
const BEAM_FRAGMENT=`varying vec3 vNormal;varying vec3 vView;varying vec3 vWorld;varying float vAlong;
uniform vec3 colour;uniform float power;uniform float time;
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){
 float core=pow(abs(dot(vNormal,vView)),1.6),fade=pow(max(0.,1.-vAlong),1.7)*smoothstep(0.,.06,vAlong);
 // Dust: a tiny round glint in a few of the small cells the beam passes through, each twinkling at its own pace.
 vec3 q=vWorld*3.+vec3(0.,time*.5,time*.3),cell=floor(q),spot=vec3(h3(cell+1.),h3(cell+2.),h3(cell+5.));
 float mote=step(.94,h3(cell))*smoothstep(.16,.0,length(fract(q)-spot))*(.55+.45*sin(time*5.+h3(cell+3.)*40.));
 gl_FragColor=vec4(colour*((.12+.88*core*core)*fade*.9+mote*fade*1.3)*power,1.);
}`;
export function headlights(lamps,{reach=64,spread=3.2,colour="#fff1dc",rich=true}={}){
 const group=new THREE.Group(),beams=[];
 const material=new THREE.ShaderMaterial({vertexShader:BEAM_VERTEX,fragmentShader:BEAM_FRAGMENT,transparent:true,depthWrite:false,side:THREE.DoubleSide,
  blending:THREE.AdditiveBlending,uniforms:{colour:{value:new THREE.Color(colour)},power:{value:0},time:{value:0},reach:{value:reach}}});
 // A cone along -z from its tip, open at the far end.
 const geometry=new THREE.CylinderGeometry(spread,.18,reach,28,8,true).translate(0,-reach/2,0).rotateX(Math.PI/2);
 const flare=new THREE.SpriteMaterial({map:spikeTexture(),color:new THREE.Color(colour).multiplyScalar(2.2),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0});
 for(const at of lamps){
  const pivot=new THREE.Group();pivot.position.copy(at);
  // On the plain look (a software renderer or a weak device) only the lamps' glints are drawn: no cones, no light.
  if(rich){const beam=new THREE.Mesh(geometry,material);beam.renderOrder=2;beam.frustumCulled=false;pivot.add(beam);}
  const lens=new THREE.Sprite(flare);lens.scale.setScalar(1.6);pivot.add(lens);
  group.add(pivot);beams.push(pivot);
 }
 // A real light between the two lamps, so a bear, a rock or a wreck ahead is lit as the beams sweep over it.
 const spot=new THREE.SpotLight(new THREE.Color(colour),0,reach*1.6,.32,.55,1.2);
 spot.position.copy(lamps[0]).lerp(lamps[lamps.length-1],.5);spot.target.position.copy(spot.position).add(new THREE.Vector3(0,-.15*reach,-reach));
 if(rich)group.add(spot,spot.target);
 group.visible=false;
 return {group,
  update(time,{power=0,reachBy=1,lean=0,pitch=0,still=false}){
   material.uniforms.power.value=power;material.uniforms.time.value=still?0:time;flare.opacity=Math.min(1,power);
   spot.intensity=power*240;spot.distance=reach*1.6*reachBy;
   group.visible=power>.002;
   for(const b of beams){b.rotation.set(pitch,lean,0);b.scale.set(1,1,reachBy);}
  },
  dispose(){geometry.dispose();material.dispose();flare.map.dispose();flare.dispose();},
 };
}

// A rock: a rounded lump of facets, each corner pushed in or out by its own small amount, so no two faces line up.
// Corners shared by several faces move together, so the rock has no cracks.
export function rockGeometry(){
 const g=new THREE.IcosahedronGeometry(1,2),p=g.attributes.position,v=new THREE.Vector3();
 const bump=(x,y,z)=>{const s=Math.sin(x*12.9898+y*78.233+z*37.719)*43758.5453;return s-Math.floor(s);};
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i);const k=.78+.42*bump(Math.round(v.x*1e4)/1e4,Math.round(v.y*1e4)/1e4,Math.round(v.z*1e4)/1e4);
  p.setXYZ(i,v.x*k,v.y*k,v.z*k);
 }
 g.computeVertexNormals();return g;
}

// Rings like Saturn's, drawn once into a strip from the world's own seed, from the inner edge out: a faint inner band,
// a broad bright one, a dark gap like Cassini's, then a fainter outer band with a thin gap of its own, all in fine
// ringlets. Brightness is in the colour channels, and how much of the ring is there is in alpha.
export function ringBands(rand){
 const n=512,data=new Uint8Array(n*4),gap=.6+rand()*.08,thin=gap+.2+rand()*.06,phase=[rand(),rand(),rand()].map(v=>v*Math.PI*2);
 for(let i=0;i<n;i++){
  const t=i/(n-1);let a,b;
  if(t<.25){a=.14+.18*t/.25;b=.55;}
  else if(t<gap){a=.62+.33*(t-.25)/(gap-.25);b=1;}
  else if(t<gap+.05){a=.05;b=.45;}
  else{a=.52-.18*(t-gap-.05)/(.95-gap);b=.82;}
  if(Math.abs(t-thin)<.007)a*=.12;
  a*=(1+.12*Math.sin(t*157+phase[0])+.07*Math.sin(t*421+phase[1])+.05*Math.sin(t*61+phase[2]))*Math.min(1,t/.025)*Math.min(1,(1-t)/.02);
  b*=.92+.08*Math.sin(t*233+phase[1]);
  const k=Math.round(Math.min(1,Math.max(0,b))*255);data.set([k,k,k,Math.round(Math.min(1,Math.max(0,a))*255)],i*4);
 }
 const t=new THREE.DataTexture(data,n,1,THREE.RGBAFormat);
 t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
 return t;
}
// A flat ring whose texture runs across it, from the inner edge to the outer, so the bands circle the world.
export function ringGeometry(inner,outer){
 const g=new THREE.RingGeometry(inner,outer,128,1),p=g.attributes.position,uv=g.attributes.uv;
 for(let i=0;i<p.count;i++)uv.setXY(i,(Math.hypot(p.getX(i),p.getY(i))-inner)/(outer-inner),.5);
 return g;
}
// Rings lit by the star: bright on the face it lights and, seen from the other face, dim except where they're thin
// enough to let light through. Dark in the world's shadow, where the way to the star passes through the world.
const RING_VERTEX=`varying vec3 vWorld;varying float vAcross;
void main(){vAcross=uv.x;vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const RING_FRAGMENT=`varying vec3 vWorld;varying float vAcross;uniform sampler2D bands;uniform vec3 colour;uniform vec3 sun;
uniform vec3 centre;uniform vec3 axis;uniform float radius;
void main(){
 vec4 b=texture2D(bands,vec2(vAcross,.5));
 vec3 toSun=sun-vWorld;toSun/=length(toSun);vec3 toEye=cameraPosition-vWorld;toEye/=length(toEye);
 float sunSide=dot(axis,toSun),eyeSide=dot(axis,toEye),light=sunSide*eyeSide>0.?.55+.45*min(1.,abs(sunSide)*2.):.9*(1.-b.a);
 vec3 oc=centre-vWorld;float along=dot(oc,toSun),miss=length(oc-toSun*along),lit=along>0.?smoothstep(radius*.96,radius*1.04,miss):1.;
 gl_FragColor=vec4(colour*b.rgb*light*(.05+.95*lit),b.a);
}`;
export function ringMaterial(bands,colour,{sun,centre,axis,radius}){
 return new THREE.ShaderMaterial({vertexShader:RING_VERTEX,fragmentShader:RING_FRAGMENT,transparent:true,depthWrite:false,side:THREE.DoubleSide,
  uniforms:{bands:{value:bands},colour:{value:new THREE.Color(colour)},sun:{value:sun.clone()},centre:{value:centre.clone()},axis:{value:axis.clone()},
   radius:{value:radius}}});
}
// The rings' shadow on their world: where the way from a point on the world to its star crosses the rings, they dim it
// by how much of them is there.
export function ringShadow(material,{bands,sun,centre,axis,inner,outer}){
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{ringBands:{value:bands},ringSun:{value:sun.clone()},ringCentre:{value:centre.clone()},ringAxis:{value:axis.clone()},
   ringInner:{value:inner},ringOuter:{value:outer}});
  shader.vertexShader=shader.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vRingWorld;")
   .replace("#include <project_vertex>","#include <project_vertex>\nvRingWorld=(modelMatrix*vec4(transformed,1.)).xyz;");
  shader.fragmentShader=shader.fragmentShader.replace("#include <common>",`#include <common>
varying vec3 vRingWorld;uniform sampler2D ringBands;uniform vec3 ringSun;uniform vec3 ringCentre;uniform vec3 ringAxis;uniform float ringInner;uniform float ringOuter;`)
   .replace("#include <opaque_fragment>",`#include <opaque_fragment>
{vec3 toSun=ringSun-vRingWorld;toSun/=length(toSun);float k=dot(ringAxis,toSun);
 if(abs(k)>.001){float t=dot(ringCentre-vRingWorld,ringAxis)/k;
  if(t>0.){float across=(length(vRingWorld+toSun*t-ringCentre)-ringInner)/(ringOuter-ringInner);
   if(across>0.&&across<1.)gl_FragColor.rgb*=1.-.85*texture2D(ringBands,vec2(across,.5)).a;}}}`);
 };
}
// A moon's face, drawn once on a small canvas from its own seed: grey dust, a few dark plains, and craters with dark
// floors and bright rims.
export function moonTexture(rand){
 const c=document.createElement("canvas");c.width=256;c.height=128;const x=c.getContext("2d"),grey=Math.round(118+rand()*36);
 x.fillStyle=`rgb(${grey},${grey-4},${grey-10})`;x.fillRect(0,0,256,128);
 for(let i=0;i<5;i++){
  const g=x.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,"rgba(40,38,36,.35)");g.addColorStop(1,"rgba(40,38,36,0)");
  x.save();x.translate(rand()*256,20+rand()*88);x.scale(20+rand()*40,12+rand()*22);x.fillStyle=g;x.beginPath();x.arc(0,0,1,0,Math.PI*2);x.fill();x.restore();
 }
 for(let i=0;i<70;i++){
  const cx=rand()*256,cy=8+rand()*112,r=1.2+Math.pow(rand(),2.2)*10;
  x.strokeStyle="rgba(235,230,220,.35)";x.lineWidth=Math.max(.8,r*.25);x.beginPath();x.arc(cx,cy,r,0,Math.PI*2);x.stroke();
  x.fillStyle="rgba(30,28,26,.4)";x.beginPath();x.arc(cx+r*.12,cy+r*.12,r*.8,0,Math.PI*2);x.fill();
 }
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;return t;
}

// A ribbon of light behind a moving point: the newest end bright, fading to nothing a set distance back, always turned
// to face the camera, and fading as it nears the camera so it never sweeps across the view. push() adds where the
// point is now and how bright it should be there; draw() lays the ribbon out for the camera.
export function ribbon(colour,width,length,reach){
 const verts=new Float32Array(length*2*3),cols=new Float32Array(length*2*3),index=[];
 for(let i=0;i<length-1;i++){const a=i*2;index.push(a,a+1,a+2,a+1,a+3,a+2);}
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(verts,3));g.setAttribute("color",new THREE.BufferAttribute(cols,3));g.setIndex(index);
 const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
 mesh.frustumCulled=false;
 const points=[],c=new THREE.Color(colour),side=new THREE.Vector3(),along=new THREE.Vector3(),view=new THREE.Vector3();
 return {mesh,
  push(x,y,z,k){points.unshift({x,y,z,k});if(points.length>length)points.pop();},
  clear(){points.length=0;},
  // A new colour, for a ship whose engines glow another colour (static/keys/shipwright.js).
  tint(colour){c.set(colour);},
  get size(){return points.length;},
  get lit(){let k=0;for(const p of points)k=Math.max(k,p.k);return k;},
  draw(camera){
   const n=points.length;let run=0;
   for(let i=0;i<length;i++){
    const p=points[Math.min(i,n-1)],q=points[Math.min(i+1,n-1)]||p;
    if(!p){verts.fill(0,i*6,i*6+6);cols.fill(0,i*6,i*6+6);continue;}
    if(i>0){const o=points[Math.min(i-1,n-1)];run+=Math.hypot(p.x-o.x,p.y-o.y,p.z-o.z);}
    view.set(camera.position.x-p.x,camera.position.y-p.y,camera.position.z-p.z);
    const away=Math.min(1,Math.max(0,(view.length()-6)/8)),left=Math.max(0,1-run/reach),fade=i<n?p.k*left*left*away:0;
    along.set(p.x-q.x,p.y-q.y,p.z-q.z);if(along.lengthSq()<1e-8)along.set(0,0,1);
    side.crossVectors(along,view);if(side.lengthSq()<1e-8)side.set(1,0,0);side.normalize().multiplyScalar(width*(.2+.8*left));
    verts.set([p.x+side.x,p.y+side.y,p.z+side.z,p.x-side.x,p.y-side.y,p.z-side.z],i*6);
    cols.set([c.r*fade,c.g*fade,c.b*fade,c.r*fade,c.g*fade,c.b*fade],i*6);
   }
   g.attributes.position.needsUpdate=true;g.attributes.color.needsUpdate=true;mesh.visible=n>1;
  }};
}

// A wreck: a derelict freighter, its length along x with its bow at +x, built round the row of spheres its hull is
// (static/keys/missions.js), so what blocks a shot is where it shows. A long graphite hull ringed with bone frames, a
// tapered bow, and at the stern a block with three dead engines, the dark bridge, a mast and two radiator fins. Its
// plating is a texture of panel lines, rivets and grime, drawn once. Its seams are the outlines of its cargo hatches,
// laid on the hull where a seam is: glowing while it's sealed, and a dark hole once it's cracked. Each part is one
// shape, so the wreck is a few draw calls.
const HULL=3.3,FRAMES=[-6,-2,2,6];
// A patch of a cylinder's surface round the x axis: from x0 to x1 along it, from angle a0 to a1 round it (0 is +y,
// turning towards +z), at radius R, facing out.
function band(x0,x1,a0,a1,R,steps=4){
 const pos=[],nor=[],uv=[],index=[];
 for(let i=0;i<=1;i++)for(let k=0;k<=steps;k++){
  const x=x0+(x1-x0)*i,a=a0+(a1-a0)*k/steps,c=Math.cos(a),s=Math.sin(a);
  pos.push(x,R*c,R*s);nor.push(0,c,s);uv.push(i,k/steps);
 }
 for(let k=0;k<steps;k++){const a=k,b=k+1,c=steps+1+k,d=steps+2+k;index.push(a,b,c,b,d,c);}
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
 g.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);
 return g;
}
// Shapes merged into one, each placed, coloured and with its texture scaled to its size.
function merged(parts){
 const list=parts.map(p=>{const g=(p.g.index?p.g.toNonIndexed():p.g.clone()).applyMatrix4(p.m||new THREE.Matrix4());return {g,p};});
 const n=list.reduce((k,{g})=>k+g.attributes.position.count,0),pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2),col=new Float32Array(n*3);
 let o=0;
 for(const {g,p} of list){
  const c=new THREE.Color(p.c||"#ffffff"),P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv,[su,sv]=p.uv||[1,1];
  for(let i=0;i<P.count;i++,o++){
   pos[o*3]=P.getX(i);pos[o*3+1]=P.getY(i);pos[o*3+2]=P.getZ(i);nor[o*3]=N.getX(i);nor[o*3+1]=N.getY(i);nor[o*3+2]=N.getZ(i);
   uv[o*2]=U?U.getX(i)*su:0;uv[o*2+1]=U?U.getY(i)*sv:0;col[o*3]=c.r;col[o*3+1]=c.g;col[o*3+2]=c.b;
  }
 }
 const out=new THREE.BufferGeometry();out.setAttribute("position",new THREE.BufferAttribute(pos,3));out.setAttribute("normal",new THREE.BufferAttribute(nor,3));
 out.setAttribute("uv",new THREE.BufferAttribute(uv,2));out.setAttribute("color",new THREE.BufferAttribute(col,3));out.computeBoundingSphere();
 return out;
}
const pose=(x,y,z,rx=0,ry=0,rz=0)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(1,1,1));
// Along x: a cylinder or cone, which three.js stands along y.
const lying=(x,y=0,z=0)=>pose(x,y,z,0,0,-Math.PI/2);
function plating(){
 const c=document.createElement("canvas");c.width=c.height=512;const x=c.getContext("2d"),R=random(4242);
 x.fillStyle="#d5d7da";x.fillRect(0,0,512,512);
 // Plates in staggered rows, each a shade of its own, with a dark line round it and rivets along its edges.
 for(let row=0;row<8;row++){
  const shift=row%2?32:0;
  for(let col=-1;col<8;col++){
   const px=col*64+shift,py=row*64,shade=Math.round(196+R()*34);
   x.fillStyle=`rgb(${shade},${shade+1},${shade+3})`;x.fillRect(px+1,py+1,62,62);
   x.strokeStyle="rgba(40,42,46,.85)";x.lineWidth=1.6;x.strokeRect(px+.5,py+.5,63,63);
   x.fillStyle="rgba(60,62,66,.7)";for(let k=6;k<64;k+=10){x.fillRect(px+k,py+4,1.6,1.6);x.fillRect(px+k,py+59,1.6,1.6);}
  }
 }
 // Grime: soft dark patches, and streaks where something ran down the hull.
 for(let i=0;i<26;i++){
  const g=x.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,"rgba(28,30,34,.38)");g.addColorStop(1,"rgba(28,30,34,0)");
  x.save();x.translate(R()*512,R()*512);x.scale(18+R()*60,10+R()*34);x.fillStyle=g;x.beginPath();x.arc(0,0,1,0,Math.PI*2);x.fill();x.restore();
 }
 for(let i=0;i<34;i++){
  const sx=R()*512,sy=R()*512,h=30+R()*120,g=x.createLinearGradient(sx,sy,sx,sy+h);
  g.addColorStop(0,"rgba(34,36,40,.3)");g.addColorStop(1,"rgba(34,36,40,0)");x.fillStyle=g;x.fillRect(sx,sy,1.5+R()*3,h);
 }
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t;
}
function random(seed){let s=seed>>>0||1;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
export function wreckParts(){
 const GRAPHITE="#4c5159",PLATE="#555a62",DARK="#33363c",BONE="#9d957f",FIN="#5c616a",metal=[];
 const hull=(x0,x1,c,u)=>metal.push({g:new THREE.CylinderGeometry(HULL,HULL,x1-x0,28,1,true),m:lying((x0+x1)/2),c,uv:[1,(x1-x0)/20]});
 // The hull in four sections between the stern and the bow, a little different in shade, and the frames between them.
 hull(-9,-6,DARK);hull(-6,-2,GRAPHITE);hull(-2,2,PLATE);hull(2,6,GRAPHITE);hull(6,9.2,PLATE);
 for(const fx of FRAMES)metal.push({g:new THREE.TorusGeometry(HULL+.08,.16,8,40),m:pose(fx,0,0,0,Math.PI/2,0),c:BONE,uv:[.3,.05]});
 metal.push({g:new THREE.TorusGeometry(HULL+.04,.12,8,40),m:pose(-9,0,0,0,Math.PI/2,0),c:BONE,uv:[.3,.05]});
 // The bow tapers to a blunt nose; a band of bone round it.
 metal.push({g:new THREE.CylinderGeometry(1.25,HULL,2.7,28,1,false),m:lying(10.55),c:GRAPHITE,uv:[1,.14]});
 metal.push({g:new THREE.TorusGeometry(HULL-.35,.14,8,40),m:pose(9.75,0,0,0,Math.PI/2,0),c:BONE,uv:[.3,.05]});
 // The stern: a block with three dead engines behind it, the bridge on top, a mast and two radiator fins.
 metal.push({g:new THREE.BoxGeometry(2.2,6.2,6.2),m:pose(-10.1,0,0),c:DARK,uv:[.3,.3]});
 for(const [y,z] of [[1.5,0],[-1.2,1.7],[-1.2,-1.7]]){
  metal.push({g:new THREE.CylinderGeometry(1.3,.85,1.7,20,1,true),m:pose(-12.05,y,z,0,0,Math.PI/2),c:"#2b2e33",uv:[.3,.1]});
  metal.push({g:new THREE.CylinderGeometry(.7,.7,.25,20),m:pose(-11.3,y,z,0,0,Math.PI/2),c:"#1d1f23",uv:[.1,.1]});
 }
 metal.push({g:new THREE.BoxGeometry(3.2,1.7,2.9),m:pose(-7.4,3.95,0),c:DARK,uv:[.2,.15]});
 metal.push({g:new THREE.BoxGeometry(1.4,1.25,2.6),m:pose(-5.45,3.75,0,0,0,-.55),c:DARK,uv:[.1,.1]});
 metal.push({g:new THREE.BoxGeometry(2.4,.5,2.1),m:pose(-7.6,5.05,0),c:FIN,uv:[.1,.1]});
 metal.push({g:new THREE.CylinderGeometry(.07,.09,3.4,8),m:pose(-8.2,6.9,.5),c:BONE,uv:[.05,.2]});
 metal.push({g:new THREE.ConeGeometry(.75,.45,16,1,true),m:pose(-8.2,8.3,.5,Math.PI,0,0),c:BONE,uv:[.1,.1]});
 for(const side of [-1,1])metal.push({g:new THREE.BoxGeometry(2.6,.12,3.4),m:pose(-7.6,.4,side*(HULL+1.6),0,0,side*.06),c:FIN,uv:[.15,.2]});
 // Lights left burning: the bridge's windows, dim, and a small lamp at the nose and at each fin's tip.
 const lamp=[{g:new THREE.BoxGeometry(.7,.06,2.2),m:pose(-5.1,4.31,0,0,0,-.55),c:"#3f8f96"}];
 lamp.push({g:new THREE.SphereGeometry(.16,10,8),m:pose(11.95,0,0),c:"#e8e2d2"});
 for(const side of [-1,1])lamp.push({g:new THREE.SphereGeometry(.13,10,8),m:pose(-7.6,.4,side*(HULL+3.3)),c:"#e8e2d2"});
 // A hatch's outline: four thin strips round a patch of hull, laid at a seam's place; and the dark hole a cracked one
 // leaves, a little under the outline.
 const W=1.15,A=.45,E=.1,R=HULL+.04;
 const outline=merged([band(-W,W,A-E,A,R,3),band(-W,W,-A,-A+E,R,3),band(-W,-W+.2,-A,A,R,8),band(W-.2,W,-A,A,R,8)].map(g=>({g})));
 return {hull:merged(metal),lamps:merged(lamp),hatch:outline,hole:band(-W+.18,W-.18,-A+E,A-E,HULL+.02,8),plating:plating()};
}

// A bear mothership: a capital ship, its length along x with its bow at +x, built round the row of spheres its hull is
// and the two its bridge tower is (static/keys/missions.js), so what blocks a shot is where it shows. A long hull of
// eight flat sides in the bears' dark brown, ringed with bronze frames and lined with armour, a tapered prow, four
// engines at the stern, and a bridge tower with a bear's round ears and two amber windows for its eyes. Rows of
// portholes run along both sides, most of them lit, so its size shows. Along its spine is the reactor's well between
// two low walls, and under its bow the hangar bay, lit amber inside. Its plating is the wreck's, finer. Each part is
// one shape, so the mothership is a few draw calls; the scene places its targets on it.
const MOTHER_R=8.9,MOTHER_AXIS=9;
const faceted=g=>{const out=g.toNonIndexed();out.computeVertexNormals();return out;};
export function mothershipParts(){
 const HULL="#3b3531",PLATE="#443d37",DARK="#2a2522",BRONZE="#7a6046",EAR="#5f4532",AMBER="#ffb35c",metal=[],lamp=[];
 // A stretch of hull along x, flat on top, below and at the sides, from radius r0 at x0 to r1 at x1.
 const roll=Math.PI/8,oct=(x0,x1,r0,r1,c,u=6)=>metal.push({g:faceted(new THREE.CylinderGeometry(r1,r0,x1-x0,8,1,true)),
  m:pose((x0+x1)/2,0,0,roll,0,-Math.PI/2),c,uv:[u,(x1-x0)/6]});
 oct(-45,-40,7.4,MOTHER_R,DARK);oct(-40,-18,MOTHER_R,MOTHER_R,HULL);oct(-18,18,MOTHER_R,MOTHER_R,PLATE);oct(18,42,MOTHER_R,MOTHER_R,HULL);
 oct(42,54,MOTHER_R,2.4,HULL);
 for(const fx of [-35,-25,-15,15,25,35])oct(fx-.7,fx+.7,MOTHER_R+.35,MOTHER_R+.35,BRONZE,.8);
 // Armour along its shoulders, flat on the hull's upper sides, clear of where its turrets and generators sit.
 for(const s of [-1,1])metal.push({g:new THREE.BoxGeometry(80,.35,1.1),m:pose(1,6.79,s*5.12,s*Math.PI/4,0,0),c:DARK,uv:[4,.1]});
 // Two rows of portholes along each side, most of them lit, a few brighter.
 const R=random(77);
 for(const z of [-1,1])for(const y of [2.1,-.9])for(let x=-38;x<=40;x+=1.6){if(R()<.3)continue;
  lamp.push({g:new THREE.BoxGeometry(.55,.32,.06),m:pose(x,y,z*8.25),c:R()<.15?"#ffe7c2":"#c98a4a"});}
 // The stern's back plate and the prow's nose, each a flat octagon.
 metal.push({g:new THREE.CircleGeometry(7.4,8,roll),m:pose(-45,0,0,0,-Math.PI/2,0),c:DARK,uv:[.6,.6]});
 metal.push({g:new THREE.CircleGeometry(2.4,8,roll),m:pose(54,0,0,0,Math.PI/2,0),c:DARK,uv:[.2,.2]});
 // A keel along the belly, short of the bay.
 metal.push({g:new THREE.BoxGeometry(52,1.2,2.6),m:pose(-6,-8.6,0),c:DARK,uv:[2,.1]});
 // Four engines at the stern, cold but for a dull glow deep inside each.
 for(const [y,z] of [[3.6,3.6],[3.6,-3.6],[-3.6,3.6],[-3.6,-3.6]]){
  metal.push({g:new THREE.CylinderGeometry(2.8,2.1,4,18,1,true),m:pose(-47,y,z,0,0,Math.PI/2),c:"#24201d",uv:[.3,.1]});
  lamp.push({g:new THREE.CircleGeometry(1.8,18),m:pose(-45.7,y,z,0,-Math.PI/2,0),c:"#a45a26"});
 }
 // The bridge tower above the stern: two tiers, a bear's round ears and an aerial, and on its front two amber windows
 // like a bear's eyes, with a band of window above them.
 metal.push({g:new THREE.BoxGeometry(8,5.2,8),m:pose(-30,10.6,0),c:DARK,uv:[.6,.4]});
 metal.push({g:new THREE.BoxGeometry(5.6,2.6,6),m:pose(-30.4,14.5,0),c:HULL,uv:[.4,.2]});
 for(const z of [-2.4,2.4])metal.push({g:new THREE.SphereGeometry(1.8,18,14),m:pose(-31,16.6,z),c:EAR,uv:[.1,.1]});
 metal.push({g:new THREE.CylinderGeometry(.08,.1,3.6,8),m:pose(-32.6,17.4,0),c:BRONZE,uv:[.05,.2]});
 for(const z of [-1.9,1.9])lamp.push({g:new THREE.BoxGeometry(.12,.8,1.5),m:pose(-25.98,11.7,z),c:AMBER});
 lamp.push({g:new THREE.BoxGeometry(.12,.45,4.2),m:pose(-27.58,14.9,0),c:AMBER});
 // The reactor's well along the spine: a dark floor between two low bronze walls, lamps along their tops.
 metal.push({g:new THREE.BoxGeometry(18,.3,9.2),m:pose(0,8.3,0),c:DARK,uv:[.5,.2]});
 for(const z of [-5,5])metal.push({g:new THREE.BoxGeometry(18,1.4,.8),m:pose(0,8.9,z),c:BRONZE,uv:[.5,.05]});
 for(let x=-7.5;x<=7.5;x+=3)for(const z of [-5,5])lamp.push({g:new THREE.SphereGeometry(.18,8,6),m:pose(x,9.7,z),c:AMBER});
 // The hangar bay under the bow: a dark mouth in a bronze frame, lit amber inside; its doors close over it.
 metal.push({g:new THREE.BoxGeometry(9.6,.5,8.8),m:pose(39.5,-8.35,0),c:BRONZE,uv:[.3,.3]});
 metal.push({g:new THREE.BoxGeometry(8.4,.5,7.6),m:pose(39.5,-8.45,0),c:"#0c0b0a",uv:[.1,.1]});
 lamp.push({g:new THREE.PlaneGeometry(7.4,6.4),m:pose(39.5,-8.72,0,Math.PI/2,0,0),c:"#a35a24"});
 for(const z of [-3.4,3.4])lamp.push({g:new THREE.BoxGeometry(7.6,.12,.18),m:pose(39.5,-8.74,z),c:AMBER});
 // A target's mount, round the place a target sits (its middle, on the hull's sphere, its way out up): a pedestal of
 // six sides sunk into the hull, with a bronze ring at its top. A generator's cell and the core are glowing balls, a
 // turret's head a dome with twin barrels along -z that the scene turns towards the ship.
 const mount=merged([{g:faceted(new THREE.CylinderGeometry(1.9,2.5,3.4,6).translate(0,-1,0)),c:DARK,uv:[.3,.3]},
  {g:new THREE.TorusGeometry(1.75,.22,8,24).rotateX(Math.PI/2).translate(0,.75,0),c:BRONZE,uv:[.2,.05]}]);
 const head=merged([{g:new THREE.SphereGeometry(1.6,20,12,0,Math.PI*2,0,Math.PI/2),c:HULL,uv:[.3,.2]},
  ...[-.55,.55].map(x=>({g:new THREE.CylinderGeometry(.22,.26,3.6,10).rotateX(Math.PI/2).translate(x,.55,-2.1),c:BRONZE,uv:[.1,.2]}))]);
 const doors=merged([{g:new THREE.BoxGeometry(8.8,.35,8),c:DARK,uv:[.4,.4]},{g:new THREE.BoxGeometry(8.8,.4,.25),c:BRONZE,uv:[.2,.05]}]);
 return {hull:merged(metal),lamps:merged(lamp),mount,head,doors,orb:new THREE.SphereGeometry(1,24,16),radius:MOTHER_AXIS};
}

// A bears' lander: a short ship in the mothership's dark brown, its length along x with its nose at +x. Eight flat
// sides ringed with bronze, a tapered nose, two engines at its stern with a dull glow left in them, a fin, and on its
// back a bridge with a bear's round ears and two amber windows for its eyes. A row of portholes runs down each side, a
// few of them still lit. Its metal is one shape and its lamps another, so it's two draw calls.
export function landerParts(){
 const HULL="#3b3531",PLATE="#443d37",DARK="#2a2522",BRONZE="#7a6046",EAR="#5f4532",AMBER="#ffb35c",R0=2.6,metal=[],lamp=[],R=random(91);
 const roll=Math.PI/8,oct=(x0,x1,r0,r1,c)=>metal.push({g:faceted(new THREE.CylinderGeometry(r1,r0,x1-x0,8,1,true)),
  m:pose((x0+x1)/2,0,0,roll,0,-Math.PI/2),c,uv:[1,(x1-x0)/6]});
 oct(-8,-6.8,2.1,R0,DARK);oct(-6.8,-1,R0,R0,HULL);oct(-1,4,R0,R0,PLATE);oct(4,7,R0,2,HULL);oct(7,9,2,.9,DARK);
 for(const fx of [-4,0,4])oct(fx-.25,fx+.25,R0+.15,R0+.15,BRONZE);
 metal.push({g:new THREE.CircleGeometry(2.1,8,roll),m:pose(-8,0,0,0,-Math.PI/2,0),c:DARK});
 for(const z of [-1.1,1.1]){
  metal.push({g:new THREE.CylinderGeometry(1,.75,1.8,14,1,true),m:pose(-8.9,0,z,0,0,Math.PI/2),c:"#24201d"});
  lamp.push({g:new THREE.CircleGeometry(.7,14),m:pose(-8.1,0,z,0,-Math.PI/2,0),c:"#7a3a18"});
 }
 // The bridge, its ears and its eyes, the fin behind it and a bent aerial.
 metal.push({g:new THREE.BoxGeometry(3.4,2,3.2),m:pose(-4.2,3.4,0),c:DARK});
 metal.push({g:new THREE.BoxGeometry(2.4,1.1,2.4),m:pose(-4.4,4.95,0),c:HULL});
 for(const z of [-1.05,1.05])metal.push({g:new THREE.SphereGeometry(.75,14,10),m:pose(-4.6,5.75,z),c:EAR});
 for(const z of [-.8,.8])lamp.push({g:new THREE.BoxGeometry(.08,.55,.8),m:pose(-2.46,3.7,z),c:AMBER});
 lamp.push({g:new THREE.BoxGeometry(.08,.3,1.8),m:pose(-3.16,5.05,0),c:AMBER});
 metal.push({g:new THREE.BoxGeometry(2.2,1.6,.12),m:pose(-6.9,3.2,0,0,0,.3),c:DARK});
 metal.push({g:new THREE.CylinderGeometry(.05,.07,2.4,6),m:pose(-5.4,6.7,.4,0,0,.55),c:BRONZE});
 // The portholes: most dark now, a few still lit.
 for(const z of [-1,1])for(const x of [-6.1,-5.3,-3.2,-2.4,-1.6,.8,1.6,2.4,3.2]){const lit=R()<.3;
  (lit?lamp:metal).push({g:new THREE.BoxGeometry(.42,.28,.06),m:pose(x,.45,z*(R0*Math.cos(roll)+.02)),c:lit?(R()<.25?"#ffe7c2":"#c98a4a"):"#1a1614"});}
 return {hull:merged(metal),lamps:merged(lamp)};
}
