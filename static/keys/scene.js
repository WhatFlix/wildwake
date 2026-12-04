// Wildwake (docs/WILDWAKE.md): drawing the galaxy in 3D with three.js, kept in the game's own files.
//
// Every star system is one point of light, sized by its star's greatness. Storms show as a cyan halo that grows with
// the storm level, whichever way the wind blows. Uncharted systems have a faint grey-violet halo of their own, so weather
// that couldn't be read never looks calm. The system the ship is in is drawn up close: its star, its world (a pattern
// made from the star's own seed), and the lanes out of it. The ship is the Taurus, built from a few shapes until Seb's
// model comes in.
//
// A fight (static/keys/fight.js) is drawn round the world: bears with round brown heads in glass space helmets, gold
// bulls with cream horns running off once a laser has turned them, green lasers, sparks, and a faint shield round the
// world that thins as the bears reach it. A stampede has a herd of bulls running round its world; a bear siege, a ring
// of dust. Neither changes the fight. Each part is one instanced mesh, so a full wave is a few dozen draw calls.
//
// Missions (static/keys/missions.js) add their own: a storm run's gates are rings of light, the next one bright and the
// ones passed faint, its eye a slow white swirl, and its rocks dark tumbling stones. A salvage's wreck is a derelict
// freighter whose sealed hatches glow bone-white, brighter with every hit, and leave a dark hole once cracked; its pods
// are graphite crates with a cyan light (parts) and violet pots (paint), and the rare one a pale core, each with a soft
// glow so it shows against the dark. A pod a bear has hangs under it. A raid's mothership is a capital ship in the
// bears' dark brown, with a bridge tower wearing a bear's ears and amber eyes: its generators' cells glow amber till
// they're shot out, its turrets' heads turn to follow the ship and their muzzles brighten just before they fire, its
// bay's doors close while it's shut, and a shield glows over its core while any generator stands. Its bolts are short
// amber streaks. Once its core is down it burns, and when it blows a blast spreads from it.
//
// The look (static/keys/look.js): a nebula sky the ship's metal reflects, bloom so every light glows, filmic tone
// mapping, a star's turning corona, and each world's atmosphere and clouds. Lasers are bright bolts rather than lines.
// The oldest coins' worlds wear their age: rings like Saturn's from ten years, and a cratered moon for every five.
// The Taurus leaves a trail of light from each engine, dust streaks past when it moves fast, and the view widens a
// little under boost. Shields are rims of light, a bear turned into a bull sends out a ring of gold, the brightest
// stars carry four thin rays, and rocks are craggy lumps rather than smooth balls.
//
// The view is from behind the Taurus, or from its cockpit (static/keys/cockpit.js): there the camera sits in the canopy
// looking where the nose points, and the cockpit, built in 3D and lit by the system's star, is drawn over the galaxy.
//
// A landing (static/keys/surface.js draws the valley): through the beacon, the Taurus dives at its world and the view
// fills with the world's air, then clears over the valley, where the ship comes down. Back aboard, the ship climbs out of
// the valley, the view fills again, and it rises from the world out past the beacon. With reduced motion it doesn't
// dive or rise: the view only fills and clears.
//
// The Taurus moves about its flight path for the eye alone (static/keys/sway.js): it floats, banks into turns, lifts
// its nose as it speeds up, trembles under boost and rocks when hit, and its engines flicker. Only its body moves; the
// flight, the aim, the crosshair and the lasers keep to the path. From the cockpit the view leans a little into turns.
//
// With reduced motion, halos hold still, the camera follows closely without swinging, a jump has no streaks or
// widening view, bears don't wobble, the herd stands still, coronas, clouds and moons hold still, and there is no
// streaking dust, no gold ring and no widening under boost. The Taurus sits exactly on its path, the cockpit doesn't
// lean, and the engines burn steady. A wreck's sealed seams don't flash at a hit, only growing brighter, and its pods
// don't tumble. A mothership's shield and cells don't pulse, it doesn't burn as it breaks up (its lights dim instead),
// and its blast doesn't spread, only glowing and fading where it was.
import * as THREE from "../vendor/three.module.min.js";
import {QUALITY,qualityFor,bakeSky,deepSpaceBackdrop,createPost,starSurfaceMaterial,corona,atmosphere,planetTextures,worldMaterial,cloudMaterial,rimMaterial,spikeTexture,rockGeometry,headlights,wreckParts,mothershipParts,ribbon,
 ringBands,ringGeometry,ringMaterial,moonTexture} from "./look.js";
import {createCockpit,COCKPIT_FOV} from "./cockpit.js";
import {createSurface} from "./surface.js";
import {createBattleScene} from "./battle_scene.js";
import {createDeckView,placeBayCamera,renderBayLayers} from "./hangar_bay.js";
import {buildCrew} from "./crew_models.js";
import {buildShip} from "./shipwright.js";

const World=window.SebKeysWorld,Sway=window.SebKeysSway,Missions=window.SebKeysMissions,LAND=Missions.MISSIONS.land;
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const CYAN=new THREE.Color("#7debe8"),UNCHARTED=new THREE.Color("#9a94b8");
// The laser's own green, as in Bearfall; sparks from a hit on the ship are warm, and a bear reaching the world kicks up dust.
const SPARK={laser:new THREE.Color("#5dff9a"),hit:new THREE.Color("#ffc89a"),land:new THREE.Color("#c9a585")};
// A wave has at most 12 bears (static/keys/fight.js, BEAR.most), and each Panda among them that's turned leaves two cubs
// in its place, so as many as 24 can be about at once: every one is drawn.
const MAX_BEARS=24,MAX_BULLS=40,MAX_LASERS=12,MAX_SPARKS=160,HERD=9,MAX_GATES=8,MAX_ROCKS=32,MAX_PODS=10;
// A rock knocked aside throws grey grit, and so does the wreck's hull; a shot on a sealed hatch throws hot bone-white.
SPARK.rock=new THREE.Color("#a9a39b");SPARK.hull=SPARK.rock;SPARK.seam=new THREE.Color("#fff1d6");
const MAX_SEAMS=6;
// A mothership's bolts and the light of its cells, core and shield are the bears' amber; a hit on one of its targets
// throws hot amber-white.
const BOLT=new THREE.Color("#ffb35c");SPARK.bolt=BOLT;SPARK.target=new THREE.Color("#ffe3b8");SPARK.shield=new THREE.Color("#ffe2b0");SPARK.core=new THREE.Color("#fff4dc");
SPARK.hush=new THREE.Color("#c8e8ff");SPARK.shatter=new THREE.Color("#f0d8ff");
const MAX_TARGETS=12,MAX_BOLTS=12,MAX_FIRES=8,MAX_HUSH=16,MAX_LANCES=16;

// A world's surface, drawn once on a small canvas from the coin's own seed: bands, spots, swirls or continents.
function worldTexture(sys){
 const c=document.createElement("canvas");c.width=256;c.height=128;const x=c.getContext("2d"),r=World.random(World.hash(sys.id)+7);
 const h=sys.world.hue,base=`hsl(${h},38%,46%)`;x.fillStyle=base;x.fillRect(0,0,256,128);
 for(let i=0;i<26;i++){
  const l=30+r()*35,a=(.25+r()*.45).toFixed(2);x.fillStyle=`hsla(${h+(r()-.5)*24},${30+r()*30}%,${l}%,${a})`;
  if(sys.world.pattern===0)x.fillRect(0,r()*128,256,4+r()*14);
  else if(sys.world.pattern===1){x.beginPath();x.ellipse(r()*256,r()*128,6+r()*22,4+r()*12,0,0,Math.PI*2);x.fill();}
  else if(sys.world.pattern===2){x.beginPath();x.ellipse(r()*256,20+r()*88,30+r()*60,3+r()*6,(r()-.5)*.4,0,Math.PI*2);x.fill();}
  else{x.beginPath();x.moveTo(r()*256,r()*128);for(let k=0;k<6;k++)x.lineTo(r()*256,r()*128);x.closePath();x.fill();}
 }
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;return t;
}
function glowTexture(){
 const c=document.createElement("canvas");c.width=c.height=128;const x=c.getContext("2d"),g=x.createRadialGradient(64,64,0,64,64,64);
 g.addColorStop(0,"rgba(255,255,255,1)");g.addColorStop(.25,"rgba(255,255,255,.55)");g.addColorStop(1,"rgba(255,255,255,0)");
 x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);
}

// The ship: drawn from its design (static/keys/shipwright.js, static/keys/hangar.js), the Taurus until the hangar
// says otherwise. It points along -z before it is turned. This is its body, which the scene sways about the ship's
// place on its path.
const taurus=()=>buildShip(globalThis.SebKeysHangar?globalThis.SebKeysHangar.TAURUS:undefined);

// A creature built from parts, each one instanced mesh: every instance of the creature places each part at its offset.
// Offsets are in the creature's own space, with its face towards -z.
function creature(parts,most){
 const group=new THREE.Group(),meshes=parts.map(p=>{
  const mesh=new THREE.InstancedMesh(p.geometry,p.material,most*p.at.length);mesh.count=0;mesh.frustumCulled=false;mesh.visible=false;
  mesh.userData.at=p.at.map(([x,y,z,rx=0,ry=0,rz=0])=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),
   new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(1,1,1)));
  group.add(mesh);return mesh;});
 const m=new THREE.Matrix4();
 // Place each creature from its matrix, then hide what isn't used.
 function place(matrices){
  for(const mesh of meshes){let n=0;for(const base of matrices)for(const at of mesh.userData.at)mesh.setMatrixAt(n++,m.multiplyMatrices(base,at));
   mesh.count=n;mesh.visible=n>0;mesh.instanceMatrix.needsUpdate=true;}
 }
 return {group,place};
}
const ball=(r,sx=1,sy=1,sz=1,w=16,h=12)=>new THREE.SphereGeometry(r,w,h).scale(sx,sy,sz);
// A space bear: a round brown head in a glass helmet, ears, a lighter muzzle with a dark nose, and two amber eyes. Where
// there's a sky to reflect, the helmet catches it. Gemini's types (static/keys/fight.js) wear their own coats: a Grizzly
// darker and heavier-browed, a Panda white with black ears and eye patches (its cubs too), a Polar near white. Colour
// isn't all that tells them apart: a Grizzly is bigger, a Panda splits, a Polar wears a ring when out of phase. The white
// coats glow a little of their own, so they still read as white with the sun behind them.
const COATS={
 bear:{head:"#7a5a42",ears:"#5f4532",muzzle:"#c9a585"},
 grizzly:{head:"#563a26",ears:"#3b281a",muzzle:"#9c7752",brow:"#2e1f14"},
 panda:{head:"#efede6",ears:"#19191b",muzzle:"#fbfaf6",patches:"#19191b",glow:.28},
 polar:{head:"#e6eef2",ears:"#cfdde5",muzzle:"#f5f9fb",glow:.28},
 // The Ursa Major: one of URSA's great drones, in URSA's own deep blue, with the Great Bear's seven stars across its brow.
 ursa:{head:"#1d2d63",ears:"#142149",muzzle:"#2e4384",glow:.3,stars:"#e8efff"},
};
function bears(rich,coat=COATS.bear){
 const mat=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.8,metalness:0,...extra});
 const extra=[];
 if(coat.patches)extra.push({geometry:ball(.19,1.15,.9,.5),material:mat(coat.patches),at:[[-.3,.12,-.6,0,0,-.4],[.3,.12,-.6,0,0,.4]]});
 if(coat.brow)extra.push({geometry:ball(.5,1.5,.28,.5),material:mat(coat.brow),at:[[0,.36,-.5]]});
 // The Great Bear's seven stars, the plough's bowl and handle, set across the brow.
 if(coat.stars)extra.push({geometry:ball(.045,1,1,1,8,6),material:new THREE.MeshBasicMaterial({color:new THREE.Color(coat.stars).multiplyScalar(rich?2.6:1.6)}),
  at:[[-.34,.38,-.62],[-.16,.42,-.68],[-.14,.28,-.72],[-.32,.24,-.68],[.02,.46,-.66],[.18,.5,-.6],[.34,.44,-.52]]});
 return creature([
  {geometry:ball(.78,1,1,1,20,14),material:mat(coat.head,coat.glow?{emissive:coat.head,emissiveIntensity:coat.glow}:{}),at:[[0,0,0]]},
  {geometry:ball(.3),material:mat(coat.ears),at:[[-.6,.56,.05],[.6,.56,.05]]},
  {geometry:ball(.36,1,.78,.8),material:mat(coat.muzzle,coat.glow?{emissive:coat.muzzle,emissiveIntensity:coat.glow}:{}),at:[[0,-.22,-.6]]},...extra,
  {geometry:ball(.12,1,.7,.8),material:mat("#241914"),at:[[0,-.08,-.9]]},
  {geometry:ball(.1,1,1,.6),material:new THREE.MeshStandardMaterial({color:"#ffb35c",emissive:"#ffb35c",emissiveIntensity:rich?2.4:1.2}),at:[[-.3,.14,-.66],[.3,.14,-.66]]},
  {geometry:ball(1,1,1,1,24,16),material:new THREE.MeshStandardMaterial({color:"#d4e4ff",transparent:true,opacity:rich?.2:.16,roughness:.03,metalness:.1,
   envMapIntensity:rich?2.6:1,depthWrite:false}),at:[[0,0,0]]},
 ],MAX_BEARS);
}
// A space bear on foot, as it comes at the pilot in a landing's valley: the space bear's own round brown head, ears,
// muzzle and amber eyes in its glass helmet, sealed at a bronze collar onto a pale suit, with bronze boots and gauntlets,
// an air pack on its back and an amber light on its chest. Its arms reach out in front, as it comes for the pilot. Its
// colours glow a little of their own, so a bear with the sun behind it still reads as a bear. Its feet are at its
// middle, and it faces -z.
function walkers(rich,most){
 const mat=(color,glow,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.75,metalness:0,emissive:glow,emissiveIntensity:.3,...extra});
 const suit=mat("#d9cfbb","#3a3024",{roughness:.65}),bronze=mat("#b07a43","#2a1a0c",{metalness:.3,roughness:.45}),
  amber=new THREE.MeshStandardMaterial({color:"#ffb35c",emissive:"#ffb35c",emissiveIntensity:rich?2.4:1.4});
 return creature([
  {geometry:ball(.6,1,1.12,.86,18,14),material:suit,at:[[0,1.02,0]]},
  {geometry:new THREE.CylinderGeometry(.19,.23,.62,10),material:suit,at:[[-.28,.36,.02],[.28,.36,.02]]},
  {geometry:new THREE.CylinderGeometry(.14,.16,.62,10),material:suit,at:[[-.58,1.12,-.3,-1.2,0,.12],[.58,1.12,-.3,-1.2,0,-.12]]},
  {geometry:ball(.25,1,.62,1.32,12,8),material:bronze,at:[[-.28,.1,-.1],[.28,.1,-.1]]},
  {geometry:ball(.17,1,.9,1.15,12,8),material:bronze,at:[[-.62,1.24,-.64],[.62,1.24,-.64]]},
  {geometry:new THREE.TorusGeometry(.36,.06,8,24),material:bronze,at:[[0,1.56,0,Math.PI/2,0,0]]},
  {geometry:new THREE.BoxGeometry(.6,.72,.3),material:bronze,at:[[0,1.16,.5]]},
  {geometry:ball(.14,1,1,.5),material:amber,at:[[0,1.2,-.5]]},
  {geometry:ball(.5,1,1,1,20,14),material:mat("#7a5a42","#24170f"),at:[[0,1.98,0]]},
  {geometry:ball(.19),material:mat("#5f4532","#1c120b"),at:[[-.38,2.34,.03],[.38,2.34,.03]]},
  {geometry:ball(.23,1,.78,.8),material:mat("#c9a585","#2e2218"),at:[[0,1.84,-.38]]},
  {geometry:ball(.08,1,.7,.8),material:mat("#241914","#000000"),at:[[0,1.93,-.58]]},
  {geometry:ball(.065,1,1,.6),material:amber,at:[[-.19,2.07,-.42],[.19,2.07,-.42]]},
  {geometry:ball(.66,1,1,1,24,16),material:new THREE.MeshStandardMaterial({color:"#d4e4ff",transparent:true,opacity:rich?.26:.22,roughness:.03,metalness:.1,
   envMapIntensity:rich?2.6:1,depthWrite:false}),at:[[0,1.98,0]]},
 ],most);
}
// A bull: a gold head, cream horns, darker ears, a pale snout and a gold ring in its nose. Where there's a sky to
// reflect, its gold shines like metal. Seen from far off, as a herd on a landing's ridges is, it has fewer facets.
function bulls(rich,{far=false,most=MAX_BULLS}={}){
 const mat=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:rich?.34:.6,metalness:rich?.55:.15,envMapIntensity:rich?1.8:1,...extra});
 const k=far?2:1,round=(r,sx,sy,sz,w,h)=>ball(r,sx,sy,sz,Math.ceil(w/k),Math.ceil(h/k));
 return creature([
  {geometry:round(.7,1,1.1,1.05,20,14),material:mat("#d8bf86"),at:[[0,0,0]]},
  {geometry:new THREE.ConeGeometry(.12,.95,far?5:8),material:mat("#f3ead6"),at:[[-.52,.5,-.05,0,0,.62],[.52,.5,-.05,0,0,-.62]]},
  {geometry:round(.22,1,.55,1,16,12),material:mat("#7a6034"),at:[[-.74,.08,0,0,0,.4],[.74,.08,0,0,0,-.4]]},
  {geometry:round(.42,1,.75,.85,16,12),material:mat("#e6d3a4"),at:[[0,-.28,-.55]]},
  {geometry:new THREE.TorusGeometry(.13,.035,far?4:6,far?10:16),material:mat("#ffd76a",{metalness:.6,roughness:.3}),at:[[0,-.5,-.86,Math.PI/2,0,0]]},
 ],most);
}

export function createScene(canvas,{still=false,phone=false,quality:asked=null}={}){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:!phone,powerPreference:"high-performance"});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,phone?1.5:2));renderer.setClearColor("#05060a",1);
 // Filmic tone mapping, so bright lights roll off to white rather than clipping. The draw calls are counted over the
 // whole frame, bloom included.
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;renderer.info.autoReset=false;
 const quality=qualityFor(renderer,{phone,asked}),Q=QUALITY[quality];
 // Only the cockpit casts shadows, from the system's star, and only where the look is rich.
 renderer.shadowMap.enabled=Q.shadow>0;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(62,1,.1,8000);
 const ambient=new THREE.AmbientLight("#9aa6c2",.55);scene.add(ambient);
 // A soft light from behind the camera, so the ship reads when it flies away from a star.
 const fill=new THREE.DirectionalLight("#dfe8ff",1.3);fill.position.set(0,.6,1);camera.add(fill);scene.add(camera);
 // On foot the view is wider, as a person's is.
 const FOOT_FOV=70;
 const sun=new THREE.PointLight("#fff4e0",4,0,0),starColour=new THREE.Color("#fff4e0");scene.add(sun);
 const glow=glowTexture();
 // The sky, baked for each galaxy, and the light the ship's metal reflects; and bloom over the whole frame. If either
 // can't be made here, the galaxy is drawn without it.
 let sky=null,env=null,post=null;
 // The cockpit has a scene of its own, drawn over the galaxy when the view is from inside; so does a landing's valley,
 // drawn instead of the galaxy while the ship is down.
 const cockpit=createCockpit(renderer,{rich:Q.rich,shadow:Q.shadow,still});
 const surface=createSurface(renderer,{quality,rich:Q.rich,shadow:Q.shadow,still,ship:taurus,herd:most=>bulls(Q.rich,{far:true,most}),
  pack:most=>walkers(Q.rich,most),calves:most=>bulls(Q.rich,{most})});
 // The carrier's hangar deck has one too, drawn instead of the galaxy while the pilot is out on it. It's built the first
 // time the pilot climbs out, so a visit that never docks never pays for it, with the ship as designed by then.
 let deckView=null,deckShip=taurus,carrierMade=null,crewAboard=[];
 const deckScene=()=>{if(!deckView){deckView=createDeckView(renderer,{rich:Q.rich,shadow:Q.shadow,still,ship:deckShip,carrier:carrierMade,figure:buildCrew});deckView.setCrew(crewAboard);}return deckView;};
 // The crew aboard the carrier (static/keys/crew.js), drawn on the deck.
 function setCrew(list){crewAboard=Array.isArray(list)?list:[];deckView?.setCrew(crewAboard);}
 // Deep-space starfield & subtle cosmic colour layered over the Gaia Milky Way so space feels luminous and deep.
 const backdrop=Q.sky?deepSpaceBackdrop(17):null;if(backdrop)scene.add(backdrop);
 // A veil over the view in space, as the ship dives into its world's air and comes back out of it.
 const veil=new THREE.Mesh(new THREE.PlaneGeometry(4,4),new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:0,depthTest:false,depthWrite:false}));
 veil.position.z=-.3;veil.renderOrder=1000;veil.visible=false;camera.add(veil);
 // The Milky Way as it really is (static/keys/sky/milky_way.webp): ESA's Gaia map of the whole sky, made from nearly
 // two billion stars (ESA/Gaia/DPAC, CC BY-SA 3.0 IGO; docs/CREDITS.md). It's the sky every galaxy is flown under, its
 // bright band along the galaxy's own disc, and where the look is rich the ship's metal and the cockpit glass reflect
 // it. Only where the look has a sky at all: the low look, for browsers drawing without a graphics card, never asks for
 // the picture, and keeps its plain black. If the picture can't be had, the baked nebula sky (bake, below) stands in,
 // and it isn't baked till then, so a run never starts under one sky and cuts to the other.
 let milky=null,picture=Q.sky?"waiting":"none",waiting=null;const SKY_WAIT=8000;
 function useMilkyWay(map){
  // Too late: the nebula already stands in for this visit, and the sky doesn't change under a run.
  if(picture!=="waiting"){map.dispose();return;}
  try{
   map.mapping=THREE.EquirectangularReflectionMapping;map.colorSpace=THREE.SRGBColorSpace;
   const cube=new THREE.WebGLCubeRenderTarget(Q.sky||512,{type:THREE.HalfFloatType}).fromEquirectangularTexture(renderer,map);map.dispose();
   let light=null;if(Q.sky){const pmrem=new THREE.PMREMGenerator(renderer);light=pmrem.fromCubemap(cube.texture);pmrem.dispose();}
   if(sky)sky.dispose();if(env)env.dispose();milky=cube;sky=Q.sky?cube:null;env=light;
   scene.background=cube.texture;scene.backgroundIntensity=1.45;scene.environment=env?env.texture:null;
   cockpit.setSky(Q.sky?cube.texture:null,env?env.texture:null);picture="loaded";
  }catch(_){noPicture();}
 }
 function noPicture(){if(picture!=="waiting")return;picture="failed";if(waiting!==null){const seed=waiting;waiting=null;bake(seed);}}
 if(Q.sky){try{new THREE.TextureLoader().load(new URL("./sky/milky_way.webp",import.meta.url).href,useMilkyWay,undefined,noPicture);}catch(_){noPicture();}
  // A picture that hasn't come in SKY_WAIT is taken as not coming, so a stalled connection doesn't leave the sky black.
  setTimeout(noPicture,SKY_WAIT);}
 function bake(seed){
  if(!Q.sky||milky)return;
  if(picture==="waiting"){waiting=seed;return;}
  try{
   const next=bakeSky(renderer,Q.sky,seed),pmrem=new THREE.PMREMGenerator(renderer),light=pmrem.fromCubemap(next.texture);pmrem.dispose();
   if(sky)sky.dispose();if(env)env.dispose();sky=next;env=light;scene.background=sky.texture;scene.environment=env.texture;
   cockpit.setSky(sky.texture,env.texture);
  }catch(_){}
 }
 try{post=createPost(renderer,scene,camera,quality,cockpit.scene);}catch(_){post=null;}
 // Far dust, so movement reads even between systems.
 const dustGeo=new THREE.BufferGeometry(),dust=[],rand=World.random(99);
 for(let i=0;i<1600;i++){const r=1800+rand()*2600,a=rand()*Math.PI*2,b=Math.acos(2*rand()-1);dust.push(r*Math.sin(b)*Math.cos(a),r*Math.cos(b)*.5,r*Math.sin(b)*Math.sin(a));}
 dustGeo.setAttribute("position",new THREE.Float32BufferAttribute(dust,3));
 scene.add(new THREE.Points(dustGeo,new THREE.PointsMaterial({color:"#c9d3e2",size:1.6,sizeAttenuation:false,transparent:true,opacity:.4,depthWrite:false})));
 // Stars and halos are points of soft light, a few sizes of each, so the whole galaxy is a handful of draw calls.
 const STAR_SIZES=[3,5,8,12],dot=(size,opacity)=>new THREE.PointsMaterial({size,map:glow,vertexColors:true,transparent:true,opacity,
  depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true});
 let galaxy=null,starGroup=null,haloGroup=null,laneLines=null,nearLines=null,local=null,localIndex=-1,laneKey="",spikeCount=0;
 const spikes=Q.rich?spikeTexture():null;
 const drop=group=>{if(!group)return;scene.remove(group);group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});};
 // Points of one size from a list of systems and a colour for each.
 function points(list,size,opacity,colour){
  const pos=new Float32Array(list.length*3),col=new Float32Array(list.length*3);
  list.forEach((sys,i)=>{pos.set([sys.x,sys.y,sys.z],i*3);const c=colour(sys);col.set([c.r,c.g,c.b],i*3);});
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(pos,3));g.setAttribute("color",new THREE.BufferAttribute(col,3));
  return new THREE.Points(g,dot(size,opacity));
 }
 // The ship is placed where the flight says, and its body sways about that place (static/keys/sway.js).
 const ship=new THREE.Group(),sway=Sway.createSway({still}),ENGINE=4;let body=taurus();ship.rotation.order="YXZ";ship.add(body);scene.add(ship);
 // Headlights (static/keys/look.js): two beams from the nose, a little either side of its middle and a little low. B
 // switches them, with a cold lamp's flicker as they come on; a quick second B flashes them, brighter and longer for a
 // moment. They lean into a turn, reach further under boost, go out for a jump and flicker on again on arrival. With
 // reduced motion they come on and flash without flickering. Decorative: they light nothing in the game's rules.
 const lampsFor=b=>{const box=new THREE.Box3().setFromObject(b),size=box.getSize(new THREE.Vector3()),mid=box.getCenter(new THREE.Vector3());
  return [-1,1].map(side=>new THREE.Vector3(mid.x+side*size.x*.15,mid.y-size.y*.08,box.min.z+.15));};
 let lights=headlights(lampsFor(body),{rich:Q.rich});body.add(lights.group);
 const beam={on:true,since:-1,level:0,flash:-9,jumping:false,toggles:0,flashes:0};
 function switchLights(on=!beam.on){beam.on=!!on;beam.since=-1;beam.toggles++;return beam.on;}
 function flashLights(){if(!beam.on)switchLights(true);beam.flash=-1;beam.flashes++;}
 // How bright the beams are this frame: the flicker of a cold lamp for a third of a second, then full; a flash swells
 // and falls back over half a second.
 function beamPower(t,s){
  if(beam.since<0)beam.since=t;if(beam.flash===-1)beam.flash=t;
  const age=t-beam.since,want=beam.on&&!beam.jumping?1:0;
  const flicker=!beam.on||still||age>.34?1:age<.06?1:age<.14?0:age<.19?.75:age<.27?.1:Math.min(1,(age-.27)/.07);
  beam.level+=(want-beam.level)*Math.min(1,(want>beam.level?18:10)*(1/60));
  const fa=t-beam.flash,flash=fa>=0&&fa<.5?Math.sin(Math.PI*fa/.5):0;
  return {power:beam.level*flicker*(1+1.6*flash)*(s.boosting?1.12:1),reachBy:1+.6*flash+(s.boosting?.25:0)};
 }
 let lastRun=null,lastSafe=0,tilt=0;
 // Jump streaks: lines around the ship, stretched along the way it goes.
 const streakGeo=new THREE.BufferGeometry(),streakPos=new Float32Array(240*6);streakGeo.setAttribute("position",new THREE.BufferAttribute(streakPos,3));
 const streaks=new THREE.LineSegments(streakGeo,new THREE.LineBasicMaterial({color:new THREE.Color("#bff6ff").multiplyScalar(2),transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
 streaks.frustumCulled=false;scene.add(streaks);
 const seeds=Array.from({length:240},()=>[(rand()-.5)*60,(rand()-.5)*40,-rand()*160]);
 // A trail of light from each engine, bright while it thrusts and brightest under boost.
 // A trail of light from each engine, up to the four a design can have, in its engines' glow.
 const nozzle=new THREE.Vector3(),trailColour=glow=>new THREE.Color(glow).lerp(new THREE.Color("#ffffff"),.35).multiplyScalar(1.6);
 const trails=[0,1,2,3].map(()=>ribbon(trailColour(body.userData.glow),.16,40,8));for(const t of trails)scene.add(t.mesh);
 // A new design from the hangar: the body is built again from it, here and in the valley, and its trails start afresh.
 // The attachments fitted (static/keys/parts.js) are drawn on it too, so a new fitting builds it again as well.
 let shipDesign,shipFitted=[];
 function rebuild(){
  const design=shipDesign,fitted=[...shipFitted],next=buildShip(design,fitted);next.position.copy(body.position);next.rotation.copy(body.rotation);
  body.remove(lights.group);lights.dispose();lights=headlights(lampsFor(next),{rich:Q.rich});
  ship.remove(body);body.traverse(m=>{m.geometry?.dispose();if(m.material){for(const k of ["map","bumpMap","roughnessMap"])m.material[k]?.dispose();m.material.dispose();}});
  body=next;ship.add(body);next.add(lights.group);for(const t of trails){t.clear();t.tint(trailColour(body.userData.glow));}
  surface.setShip?.(()=>buildShip(design,fitted));deckShip=()=>buildShip(design,fitted);deckView?.setShip(deckShip);
  return body.userData.design;
 }
 function setShip(design){shipDesign=design;return rebuild();}
 function setFitted(list){
  const next=Array.isArray(list)?list.filter(x=>typeof x==="string"):[];
  if(next.length===shipFitted.length&&next.every((x,i)=>x===shipFitted[i]))return;
  if(shipDesign===undefined)shipDesign=globalThis.SebKeysHangar?globalThis.SebKeysHangar.TAURUS:undefined;
  shipFitted=next;rebuild();
 }
 // Ship hull battle damage (docs/PLAN.md, "Ships"): intermittent sparks and venting coolant vapour when shields drop
 // below full (cosmetic only; suppressed on low look and with reduced motion, 0 draws at full shields).
 const DMG_N=Q.rich&&!still?48:0,dmgPos=new Float32Array(Math.max(1,DMG_N)*3),dmgCol=new Float32Array(Math.max(1,DMG_N)*3);
 const dmgGeo=new THREE.BufferGeometry();
 dmgGeo.setAttribute("position",new THREE.BufferAttribute(dmgPos,3));dmgGeo.setAttribute("color",new THREE.BufferAttribute(dmgCol,3));
 const dmgPoints=new THREE.Points(dmgGeo,new THREE.PointsMaterial({size:.55,map:glow,vertexColors:true,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending}));
 dmgPoints.frustumCulled=false;dmgPoints.visible=false;scene.add(dmgPoints);
 const dmgPool=[],dmgEmitPos=new THREE.Vector3(),dmgOff=new THREE.Vector3();
 let dmgCarry=0,dmgSeed=733,hitShake=0,damageShown=0;
 const dmgRand=()=>{dmgSeed=(Math.imul(dmgSeed,1664525)+1013904223)>>>0;return dmgSeed/4294967296;};
 const shakeQ=new THREE.Quaternion(),shakeE=new THREE.Euler();
 function stepDamage(game,s,dt,hit,fresh,inside){
  if(fresh||!DMG_N||game.over||game.docked){dmgPool.length=0;dmgPoints.visible=false;damageShown=0;hitShake=0;return;}
  if(hit)hitShake=1;else hitShake*=Math.exp(-dt*7.5);
  const hurt=Math.max(0,3-(game.shields??3));
  if(hurt>0){
   // Burst of sparks on a fresh hit + continuous venting & intermittent sparks while damaged.
   const burst=hit?12:0;
   dmgCarry+=(hurt===1?12:28)*dt+burst;
   const spawn=Math.min(18,Math.floor(dmgCarry));dmgCarry-=spawn;
   for(let i=0;i<spawn;i++){
    const spark=burst>0||dmgRand()<.42,side=dmgRand()<.5?-1:1;
    dmgOff.set(side*(.6+dmgRand()*.8),(dmgRand()-.4)*.35,.4+dmgRand()*1.4);
    dmgEmitPos.copy(dmgOff).applyMatrix4(body.matrixWorld);
    const sp=spark?5+dmgRand()*8:1.5+dmgRand()*3;
    dmgPool.push({x:dmgEmitPos.x,y:dmgEmitPos.y,z:dmgEmitPos.z,
     vx:(s.vx||0)*.25+(dmgRand()-.5)*sp,vy:(s.vy||0)*.25+(dmgRand()-.3)*sp,vz:(s.vz||0)*.25+(dmgRand()-.5)*sp,
     life:spark?.28+dmgRand()*.24:.55+dmgRand()*.45,max:spark?.52:1,spark});
    if(dmgPool.length>DMG_N)dmgPool.shift();
   }
  }
  const step=Math.min(dt,.05);let alive=0;
  for(let i=dmgPool.length-1;i>=0;i--){
   const p=dmgPool[i];p.life-=step;if(p.life<=0){dmgPool.splice(i,1);continue;}
   p.x+=p.vx*step;p.y+=p.vy*step;p.z+=p.vz*step;
   const k=Math.max(0,p.life/p.max),o=alive*3;
   dmgPos[o]=p.x;dmgPos[o+1]=p.y;dmgPos[o+2]=p.z;
   if(p.spark){const g=k*k*2.4;dmgCol[o]=1*g;dmgCol[o+1]=(.52+.42*k)*g;dmgCol[o+2]=(.18+.5*k*k)*g;}
   else{const g=k*.52;dmgCol[o]=.65*g;dmgCol[o+1]=.82*g;dmgCol[o+2]=.98*g;}
   alive++;
  }
  damageShown=alive;dmgPoints.visible=alive>0&&!inside;
  if(dmgPoints.visible){dmgGeo.setDrawRange(0,alive);dmgGeo.attributes.position.needsUpdate=dmgGeo.attributes.color.needsUpdate=true;}
 }
 // Dust close by, streaking past as the ship moves, so speed reads even far from anything. It stays in a box round
 // the ship, each mote wrapping to the far side as it leaves.
 const MOTES=Q.rich?220:0,BOX=80,motes=new Float32Array(MOTES*3),motePos=new Float32Array(MOTES*6),moteGeo=new THREE.BufferGeometry();
 for(let i=0;i<MOTES*3;i++)motes[i]=(rand()-.5)*BOX;
 moteGeo.setAttribute("position",new THREE.BufferAttribute(motePos,3));
 const moteLines=new THREE.LineSegments(moteGeo,new THREE.LineBasicMaterial({color:new THREE.Color("#cfe3ff").multiplyScalar(.7),transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending}));
 moteLines.frustumCulled=false;moteLines.visible=false;scene.add(moteLines);

 function setGalaxy(next){
  const same=galaxy&&galaxy.systems.length===next.systems.length&&galaxy.seed===next.seed;galaxy=next;
  if(!same){
   bake(World.hash(String(galaxy.seed||galaxy.code||"sky")));
   drop(starGroup);if(laneLines){scene.remove(laneLines);laneLines.geometry.dispose();}
   starGroup=new THREE.Group();
   const bucket=sys=>{let b=0;for(let i=0;i<STAR_SIZES.length;i++)if(sys.star.size>=4+10*i/STAR_SIZES.length)b=i;return b;};
   STAR_SIZES.forEach((size,b)=>{const list=galaxy.systems.filter(sys=>bucket(sys)===b);if(list.length)starGroup.add(points(list,size*1.5,1,sys=>new THREE.Color(sys.star.colour)));});
   // The brightest stars carry four thin rays.
   if(Q.rich){const list=galaxy.systems.filter(sys=>bucket(sys)>=STAR_SIZES.length-2);
    if(list.length){const p=points(list,STAR_SIZES[STAR_SIZES.length-1]*4.5,.55,sys=>new THREE.Color(sys.star.colour));p.material.map=spikes;starGroup.add(p);spikeCount=list.length;}}
   scene.add(starGroup);
   const lp=[];for(const [a,b] of galaxy.lanes){const p=galaxy.systems[a],q=galaxy.systems[b];lp.push(p.x,p.y,p.z,q.x,q.y,q.z);}
   const lg=new THREE.BufferGeometry();lg.setAttribute("position",new THREE.Float32BufferAttribute(lp,3));
   laneLines=new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:CYAN,transparent:true,opacity:.1,depthWrite:false}));scene.add(laneLines);
   localIndex=-1;laneKey="";
  }
  // Halos follow the storms, one size a storm level, so a change in the weather redraws only these. Uncharted systems have
  // their own faint grey-violet halo.
  drop(haloGroup);haloGroup=new THREE.Group();haloCount=0;
  for(let level=1;level<=4;level++){
   const list=galaxy.systems.filter(s=>!s.port&&s.storm&&s.storm.level===level);if(!list.length)continue;
   const p=points(list,20+12*level,.22+.12*level,()=>CYAN);p.userData={level,size:20+12*level};haloGroup.add(p);haloCount+=list.length;
  }
  const lost=galaxy.systems.filter(s=>!s.port&&s.uncharted);
  if(lost.length){const p=points(lost,24,.4,()=>UNCHARTED);p.userData={level:0,size:24};haloGroup.add(p);haloCount+=lost.length;}
  scene.add(haloGroup);
 }

 // The system the ship is in, up close: its star, and its world turning on its own axis, with rings and moons for the
 // oldest coins.
 function buildLocal(index){
  if(local){scene.remove(local);local.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){
   for(const t of [o.material.map,...Object.values(o.material.uniforms||{}).map(u=>u.value)])if(t&&t.isTexture)t.dispose();o.material.dispose();}});}
  const s=galaxy.systems[index],group=new THREE.Group();group.position.set(s.x,s.y,s.z);
  // The star's boiling photosphere (rich tiers) or plain glowing orb (low), plus prominence corona.
  // The star's colour also tints the local system's ambient and fill lighting on ships and moons.
  const colour=new THREE.Color(s.star.colour),radius=2.2+s.star.size*.35;starColour.copy(colour);
  sun.color.copy(colour).lerp(new THREE.Color("#ffffff"),.28);
  ambient.color.set("#9aa6c2").lerp(colour,.34);
  fill.color.set("#dfe8ff").lerp(colour,.28);
  const starMat=Q.rich?starSurfaceMaterial(colour,World.hash(s.id)):new THREE.MeshBasicMaterial({color:colour.clone().multiplyScalar(1.2)});
  group.add(new THREE.Mesh(new THREE.SphereGeometry(radius,Q.rich?48:32,Q.rich?28:20),starMat));
  if(Q.rich){group.userData.starMat=starMat;const crown=corona(colour,radius*11);group.add(crown);group.userData.corona=crown;}
  else{const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:colour,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
   halo.scale.setScalar(radius*7);group.add(halo);}
  // The world sits where World.worldAt says, the same way out in every run, so the fight is fought round it. It turns
  // on its own axis, tilted as its seed says, but a ringed world leans towards its star, so the star lights its rings.
  // Where the look is rich, it carries terrain relief, sunlit oceans, a dark night side with city lights where people
  // live, a scattering atmosphere with a sunset edge and clouds that cast shadows across the ground.
  const at=World.worldAt(s),centre=new THREE.Vector3(at.x,at.y,at.z),star=new THREE.Vector3(s.x,s.y,s.z),pivot=new THREE.Group();
  pivot.position.set(at.x-s.x,at.y-s.y,at.z-s.z);
  const toStar=pivot.position.clone().negate().normalize(),side=new THREE.Vector3(0,1,0).cross(toStar).normalize();
  if(s.world.rings)pivot.quaternion.setFromAxisAngle(side,(s.world.tilt<0?-1:1)*(.38+.6*Math.abs(s.world.tilt)));
  else pivot.rotation.z=s.world.tilt;
  group.add(pivot);
  // Rings like Saturn's for a world of ten years or more: prepared before the world so the world and clouds receive
  // their shadow cleanly in one pass.
  let bands=null,inner=at.r*1.25,outer=at.r*2.3,axis=new THREE.Vector3(0,1,0);
  if(s.world.rings){
   bands=ringBands(World.random(World.hash(s.id)+17));
   axis=new THREE.Vector3(0,1,0).applyQuaternion(pivot.quaternion);
  }
  let world,clouds=null,worldInfo;
  if(Q.rich){
   const maps=planetTextures(s,{quality}),p=maps.profile;
   world=new THREE.Mesh(new THREE.SphereGeometry(at.r,64,36),worldMaterial(maps,{starColour:colour,sun:star,centre,
    hasRings:!!s.world.rings,ringBands:bands,ringAxis:axis,ringInner:inner,ringOuter:outer}));
   pivot.add(world);
   const air=atmosphere(p.atmosphere.day,at.r,{sunset:p.atmosphere.sunset,density:p.atmosphere.density,scale:p.atmosphere.scale,centre,sunDir:toStar});
   air.position.copy(pivot.position);group.add(air);group.userData.air=air;
   clouds=new THREE.Mesh(new THREE.SphereGeometry(at.r*p.clouds.height,48,28),cloudMaterial(maps.clouds,{starColour:colour,
    sunset:p.atmosphere.sunset,sun:star,centre,hasRings:!!s.world.rings,ringBands:bands,ringAxis:axis,ringInner:inner,ringOuter:outer}));
   pivot.add(clouds);group.userData.clouds=clouds;
   worldInfo={archetype:p.archetype,rich:true,atmosphere:true,oceans:p.oceans,cities:p.cities.populated,clouds:true,cloudShadows:true,
    texSize:quality==="high"?512:256};
  }else{
   const surface=worldTexture(s);
   world=new THREE.Mesh(new THREE.SphereGeometry(at.r,64,36),new THREE.MeshStandardMaterial({map:surface,roughness:.9,metalness:0}));
   pivot.add(world);
   worldInfo={archetype:null,rich:false,atmosphere:false,oceans:false,cities:false,clouds:false,cloudShadows:false,texSize:256};
  }
  group.userData.worldInfo=worldInfo;
  if(s.world.rings){
   const tint=new THREE.Color(`hsl(${s.world.hue},35%,74%)`).lerp(new THREE.Color("#eadcbc"),.7);
   const ring=new THREE.Mesh(ringGeometry(inner,outer),Q.rich?ringMaterial(bands,tint,{sun:star,centre,axis,radius:at.r}):
    new THREE.MeshBasicMaterial({map:bands,color:tint,transparent:true,side:THREE.DoubleSide,depthWrite:false}));
   ring.rotation.x=-Math.PI/2;pivot.add(ring);group.userData.rings=ring;
  }
  // A moon for every five years of the coin's age: small cratered moons on slow orbits, beyond the rings where there are
  // rings. Each orbit is tilted towards the star, so no moon passes near it.
  const moons=[];
  if(s.world.moons){
   const r=World.random(World.hash(s.id)+23),up=new THREE.Vector3(0,1,0),first=s.world.rings?2.6:1.9;
   for(let i=0;i<s.world.moons;i++){
    const size=.7+at.r*(.1+.07*r()),far=at.r*(first+.45*i+.15*r()),lean=.7+.28*r(),swing=(r()-.5)*1.2;
    const normal=toStar.clone().multiplyScalar(Math.cos(lean)).addScaledVector(up.clone().multiplyScalar(Math.cos(swing)).addScaledVector(side,Math.sin(swing)),Math.sin(lean));
    const a=new THREE.Vector3().crossVectors(normal,side).normalize(),b=new THREE.Vector3().crossVectors(normal,a),face=Q.rich?moonTexture(World.random(World.hash(s.id)+31+i)):null;
    const mesh=new THREE.Mesh(new THREE.SphereGeometry(size,Q.rich?32:16,Q.rich?20:12),new THREE.MeshStandardMaterial({color:face?"#ffffff":"#8f897f",
     ...(face?{map:face,bumpMap:face,bumpScale:1.2,envMapIntensity:.4}:{}),roughness:.95,metalness:0,transparent:true}));
    group.add(mesh);moons.push({mesh,a,b,far,size,angle:r()*Math.PI*2,speed:.5/Math.pow(far/at.r,1.5)});
   }
  }
  // A bear siege has a ring of dust round its world. A stampede's herd is drawn with the bulls.
  if(s.flavour==="siege"){const dust=new THREE.Mesh(new THREE.RingGeometry(at.r*2.3,at.r*3,72),
   new THREE.MeshBasicMaterial({color:"#8a6a4e",transparent:true,opacity:.2,side:THREE.DoubleSide,depthWrite:false}));
   dust.position.copy(pivot.position);dust.rotation.set(Math.PI/2-.35,0,.2);group.add(dust);group.userData.dust=dust;}
  // Orbital asteroid field round the world on rich looks (1 instanced draw call).
  if(Q.rich){
   const aRng=World.random(World.hash(s.id)^0x61c88647),aCount=quality==="high"?38:22;
   const belt=new THREE.InstancedMesh(rockGeometry(),new THREE.MeshStandardMaterial({color:"#68635e",roughness:.92,metalness:.14,flatShading:true}),aCount);
   const bm=new THREE.Matrix4(),bq=new THREE.Quaternion(),be=new THREE.Euler(),bv=new THREE.Vector3(),bs=new THREE.Vector3();
   const minR=at.r*(s.world.rings?3.1:2.45),spanR=at.r*2.2;
   for(let i=0;i<aCount;i++){
    const ang=aRng()*Math.PI*2,rad=minR+aRng()*spanR,up=(aRng()-.5)*at.r*.55,sz=.45+Math.pow(aRng(),1.8)*2.1;
    be.set(aRng()*6,aRng()*6,aRng()*6);
    bm.compose(bv.set(Math.cos(ang)*rad,up,Math.sin(ang)*rad),bq.setFromEuler(be),bs.set(sz,sz*(.65+aRng()*.45),sz*(.7+aRng()*.5)));
    belt.setMatrixAt(i,bm);
   }
   belt.position.copy(pivot.position);belt.rotation.set(.26,0,-.18);group.add(belt);group.userData.asteroids=belt;
  }
  group.userData.world=world;group.userData.pivot=pivot;group.userData.moons=moons;group.userData.at=at;group.userData.flavour=s.flavour;
  sun.position.set(s.x,s.y,s.z);local=group;scene.add(group);localIndex=index;
  // A new system: the engines' trails start again rather than reaching back across the jump.
  for(const t of trails)t.clear();
 }
 // Lanes out of the system are brighter, and the chosen one brightest.
 function lanesFrom(index,target){
  const key=index+":"+target;if(key===laneKey)return;laneKey=key;
  if(nearLines){scene.remove(nearLines);nearLines.geometry.dispose();}
  const p=[],c=[],here=galaxy.systems[index];
  for(const other of World.neighbours(galaxy,index)){const o=galaxy.systems[other],k=other===target?1:.45;
   p.push(here.x,here.y,here.z,o.x,o.y,o.z);c.push(CYAN.r*k,CYAN.g*k,CYAN.b*k,CYAN.r*k*.4,CYAN.g*k*.4,CYAN.b*k*.4);}
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setAttribute("color",new THREE.Float32BufferAttribute(c,3));
  nearLines=new THREE.LineSegments(g,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));scene.add(nearLines);
 }

 const camPos=new THREE.Vector3(),look=new THREE.Vector3(),moonAt=new THREE.Vector3();
 // Where the pilot looks, away from straight ahead: set by the page each frame in flight (setLook).
 const lookAt={yaw:0,pitch:0},headTurn=new THREE.Quaternion(),headEuler=new THREE.Euler(),seatMatrix=new THREE.Matrix4(),unitScale=new THREE.Vector3(1,1,1);
 function setLook(yaw,pitch){lookAt.yaw=Number.isFinite(yaw)?yaw:0;lookAt.pitch=Number.isFinite(pitch)?pitch:0;}let camReady=false,streaking=false,haloCount=0,motesShown=0;
 // The dust round the ship streaks along the way the ship is going, longer the faster it goes. Below a gentle speed, or
 // with reduced motion, there's none.
 function dustAround(s,dt){
  const speed=Math.hypot(s.vx,s.vy,s.vz),show=MOTES&&!still&&speed>12;moteLines.visible=!!show;motesShown=show?MOTES:0;if(!show)return;
  const k=Math.min(.09,.045*speed/60),h=BOX/2;
  for(let i=0;i<MOTES;i++){
   const o=i*3;let x=motes[o]-s.x,y=motes[o+1]-s.y,z=motes[o+2]-s.z;
   x=((x+h)%BOX+BOX)%BOX-h;y=((y+h)%BOX+BOX)%BOX-h;z=((z+h)%BOX+BOX)%BOX-h;
   motes[o]=s.x+x;motes[o+1]=s.y+y;motes[o+2]=s.z+z;
   motePos.set([motes[o],motes[o+1],motes[o+2],motes[o]-s.vx*k,motes[o+1]-s.vy*k,motes[o+2]-s.vz*k],i*6);
  }
  moteGeo.attributes.position.needsUpdate=true;
 }
 // The view from the cockpit: the camera sits in the Taurus's canopy looking where the nose points, and the ship
 // itself isn't drawn; the cockpit around the camera is (static/keys/cockpit.js).
 const SEAT=new THREE.Vector3(0,.5,-.55);
 // From the cockpit the view leans into a turn by this share of the ship's bank, and no more: it doesn't float, tremble
 // or rock, so the crosshair holds still on the stars.
 const LEAN=.35,AXIS=new THREE.Vector3(0,0,1),leaning=new THREE.Quaternion();
 let view="chase";
 function setView(mode){
  const next=mode==="cockpit"?"cockpit":"chase";if(next===view)return;
  view=next;ship.visible=view!=="cockpit";camReady=false;
 }
 // A landing on its way down or up, in space: diving from where it went through the beacon to the world's air, or rising
 // from it out past the beacon, to where the ship flies on from. With reduced motion the ship holds its place.
 const LANDED=LAND.climb+LAND.up;
 function flightPose(f,from,k){
  const b=f.beacon,w=f.world,n={x:b.nx,y:b.ny,z:b.nz},air={x:w.x+n.x*w.r,y:w.y+n.y*w.r,z:w.z+n.z*w.r};
  if(f.phase==="down"){
   if(still)return {};const u=Math.min(1,k/surface.DIVE),go=u*u;
   return {x:from.x+(air.x-from.x)*go,y:from.y+(air.y-from.y)*go,z:from.z+(air.z-from.z)*go,yaw:Math.atan2(-n.x,n.z),pitch:Math.asin(-n.y),thrusting:true};
  }
  const end={x:b.x+n.x*4,y:b.y+n.y*4,z:b.z+n.z*4},out={yaw:Math.atan2(n.x,-n.z),pitch:Math.asin(n.y)};
  if(still)return {...end,...out};const u=1-Math.pow(1-Math.min(1,(k-surface.RISE)/(LANDED-surface.RISE)),2);
  return {x:air.x+(end.x-air.x)*u,y:air.y+(end.y-air.y)*u,z:air.z+(end.z-air.z)*u,...out,thrusting:true,boosting:true};
 }
 // How much the world's air fills the view in space: as the ship dives into it, and as it rises out of it.
 function airAt(f,k){return f.phase==="down"?ease((k-surface.DIVE+.5)/.5):f.phase==="up"?1-ease((k-surface.RISE)/.6):0;}
 // On the ground: the valley drawn instead of the galaxy, from the pilot's eye or, while the pilot is in it, the ship.
 let onGround=false,onBattle=false,battleView=null,battleInfo=null;
 const battleScene=()=>{if(!battleView)battleView=createBattleScene(renderer,{quality,rich:Q.rich,shadow:Q.shadow,still});return battleView;};
 function battleDraw(game,f,t,dt,battleUi){
  if(!onBattle){onBattle=true;camReady=false;battleScene().resetCamera();}
  const bv=battleScene(),sys=galaxy.systems[f.system];
  camera.fov=bv.dropIn?64:48;camera.updateProjectionMatrix();
  battleInfo=bv.frame(f.battle.state,sys,camera,t,dt,battleUi||{});
  renderer.info.reset();const exposure=renderer.toneMappingExposure;renderer.toneMappingExposure=.86;
  if(post){const pass=post.composer.passes[0];pass.scene=bv.scene;post.inside.enabled=false;post.composer.render(dt);pass.scene=scene;}
  else renderer.render(bv.scene,camera);
  renderer.toneMappingExposure=exposure;
 }
 const starAt=new THREE.Vector3(),groundStar=new THREE.Color();
 function ground(game,f,t,dt){
  if(!onGround){onGround=true;camReady=false;}
  const sys=galaxy.systems[f.system],seen=surface.frame(game,f,sys,camera,view,t,dt),inside=seen.inside;
  camera.fov=seen.pilot?FOOT_FOV:inside?COCKPIT_FOV:62;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  if(inside)cockpit.update(camera,game,{starAt:starAt.copy(camera.position).addScaledVector(surface.sunDir,1000),starColour:groundStar.set(sys.star.colour),
   dt,time:t,bank:0,stretchBy:1});
  // The day is far brighter than space, so the exposure comes down while the valley is drawn.
  renderer.info.reset();const exposure=renderer.toneMappingExposure;renderer.toneMappingExposure=.82;
  if(post){const pass=post.composer.passes[0];pass.scene=surface.scene;post.inside.enabled=inside;post.composer.render(dt);pass.scene=scene;}
  else{renderer.render(surface.scene,camera);if(inside){renderer.autoClear=false;renderer.clearDepth();renderer.render(cockpit.scene,camera);renderer.autoClear=true;}}
  renderer.toneMappingExposure=exposure;
 }
 // Both flight and the bay use the same local objects and animation clock.
 function animateLocal(dt){
  if(local){
   const u=local.userData;u.world.rotation.y+=still?0:dt*.15;if(u.dust)u.dust.rotation.z+=still?0:dt*.05;if(u.clouds)u.clouds.rotation.y+=still?0:dt*.19;
   if(u.asteroids&&!still)u.asteroids.rotation.y+=dt*.022;
   if(u.world.material.uniforms&&u.world.material.uniforms.uSunLocal){
    local.updateMatrixWorld(true);
    u.world.material.uniforms.uSunLocal.value.copy(sun.position);u.world.worldToLocal(u.world.material.uniforms.uSunLocal.value);
    if(u.clouds)u.world.material.uniforms.uCloudSpin.value=((u.clouds.rotation.y-u.world.rotation.y)/(Math.PI*2))%1;
   }
   if(u.starMat&&!still)u.starMat.uniforms.uTime.value+=dt;
   if(u.corona&&!still)u.corona.material.uniforms.time.value+=dt;
   // Moons go round slowly, the farther the slower, and fade as the camera nears one, so none fills the view.
   for(const m of u.moons){
    if(!still)m.angle+=dt*m.speed;
    m.mesh.position.copy(u.pivot.position).addScaledVector(m.a,Math.cos(m.angle)*m.far).addScaledVector(m.b,Math.sin(m.angle)*m.far);
    const near=camera.position.distanceTo(moonAt.copy(m.mesh.position).add(local.position));
    m.mesh.material.opacity=Math.min(1,Math.max(0,(near-m.size-3)/6));m.mesh.visible=m.mesh.material.opacity>0;
   }
  }
 }
 const interiorEye=new THREE.PerspectiveCamera();
 function renderBay(deck,game,t,dt){
  // Camera children belong to the flight scene (including its fill light), never to the temporary eye. A recursive
  // copy would clone them back into the flight camera each frame and multiply both lights and render work.
  interiorEye.copy(camera,false);
  if(!placeBayCamera(camera,interiorEye,game.dock,window.SebKeysDeck.DECK)){renderer.info.reset();renderer.render(deck.scene,camera);return;}
  if(game.flight.system!==localIndex)buildLocal(game.flight.system);
  lanesFrom(game.flight.system,game.flight.target);animateLocal(dt);fight(game,t);
  if(local?.userData.corona)local.userData.corona.quaternion.copy(camera.quaternion);
  // The carrier hull/parked player's space model and old flight trails aren't visible from its interior. Nothing in
  // the game is moved or cloned. Other ships, worlds, moons and mission objects are the live flight scene.
  renderBayLayers({renderer,post,world:scene,camera,eye:interiorEye,deck:deck.scene,dt,
   hidden:[ship,carrierBody,bayRing,shipShield,streaks,moteLines,dmgPoints,veil,...trails.map(v=>v.mesh)]});
 }
 // On the carrier's hangar deck: the deck drawn instead of the galaxy, from the pilot's eye.
 let onDeck=false;
 function deckDraw(game,t,dt){
  onBerth=false;
  if(!onDeck){onDeck=true;camReady=false;}
  const deck=deckScene();deck.frame(game,camera,galaxy.systems[game.flight.system],t);camera.fov=FOOT_FOV;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  renderBay(deck,game,t,dt);
 }
 // Docked, before the pilot climbs out: the carrier's hangar bay (static/keys/hangar_bay.js), the Taurus parked on its
 // berth with its engines cold, seen from the deck beside the bay's opening. Not the galaxy's camera, which would sit
 // inside the carrier's hull with the ship berthed there.
 // On an upright phone it stands further back, with a wider view, so the whole ship fits across the screen.
 const BERTH={wide:{x:7.5,z:-9.5,fov:FOOT_FOV},narrow:{x:6,z:-15,fov:85},pitch:.1};let onBerth=false;
 function berthDraw(game,t,dt){
  if(!onBerth){onBerth=true;camReady=false;}
  const at=camera.aspect<.8?BERTH.narrow:BERTH.wide,pad=window.SebKeysDeck.pad(),dx=pad.x-at.x,dz=pad.z-at.z;
  const pose={deck:{x:at.x,y:0,z:at.z,vx:0,vz:0,walked:0,yaw:Math.atan2(dx,-dz),pitch:BERTH.pitch}};
  const deck=deckScene();deck.frame(pose,camera,galaxy.systems[game.flight.system],t);camera.fov=at.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  renderBay(deck,game,t,dt);
  counts={...counts,bay:false};
 }
 // Atmospheric re-entry bow-shock plasma shroud clinging to the Taurus nose & wing edges during planetary dive.
 const reentryMat=new THREE.ShaderMaterial({
  uniforms:{uTime:{value:0},uHeat:{value:0}},
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  vertexShader:`varying vec3 vNorm;varying vec3 vView;varying vec2 vUv;varying vec3 vPos;
   void main(){vUv=uv;vPos=position;vec4 mv=modelViewMatrix*vec4(position,1.0);vNorm=normalize(normalMatrix*normal);vView=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform float uTime;uniform float uHeat;varying vec3 vNorm;varying vec3 vView;varying vec2 vUv;varying vec3 vPos;
   void main(){
    float nose=smoothstep(0.0,1.0,1.0-vUv.y);
    float tail=smoothstep(0.0,0.45,vUv.y);
    float rim=pow(1.0-abs(dot(normalize(vNorm),normalize(vView))),1.65);
    float streak=0.72+0.28*sin(vUv.x*38.0+sin(vUv.y*14.0-uTime*18.0)*2.0);
    float alpha=uHeat*tail*(0.28*nose+0.92*rim)*streak;
    vec3 col=mix(vec3(1.15,0.28,0.06),vec3(1.85,0.95,0.42),pow(nose,1.4)+rim*0.45);
    gl_FragColor=vec4(col,clamp(alpha,0.0,0.92));
   }`
 });
 const reentryGeo=new THREE.SphereGeometry(2.85,32,18,0,Math.PI*2,0,Math.PI*0.62);
 reentryGeo.rotateX(-Math.PI/2);reentryGeo.scale(1.22,0.72,1.55);reentryGeo.translate(0,0,-0.4);
 const reentryGlow=new THREE.Mesh(reentryGeo,reentryMat);
 reentryGlow.visible=false;ship.add(reentryGlow);
 // Expanding shockwave rings + tumbling explosion debris shards for boss kills, Hush shatters & mothership blasts.
 const MAX_SHOCKS=6,shockMesh=new THREE.InstancedMesh(new THREE.RingGeometry(.86,1,36),
  new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}),MAX_SHOCKS);
 shockMesh.count=0;shockMesh.visible=false;shockMesh.frustumCulled=false;shockMesh.setColorAt(0,SPARK.shatter);scene.add(shockMesh);
 const shocks=[],MAX_DEBRIS=36,debrisPool=[];
 const debrisMesh=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.55,0).scale(1.4,.32,.85),
  new THREE.MeshStandardMaterial({color:"#d8e4f5",metalness:.75,roughness:.25,emissive:"#6078a8",emissiveIntensity:.5,flatShading:true}),MAX_DEBRIS);
 debrisMesh.count=0;debrisMesh.visible=false;debrisMesh.frustumCulled=false;debrisMesh.setColorAt(0,SPARK.shatter);scene.add(debrisMesh);
 let fxSeed=311;
 const fxRand=()=>{fxSeed=(Math.imul(fxSeed,1664525)+1013904223)>>>0;return fxSeed/4294967296;};
 function spawnBlastFx(at,colour,big=false){
  if(still||!Q.rich)return;
  shocks.push({x:at.x,y:at.y,z:at.z,age:0,max:big?1.1:.65,r:big?55:24,col:new THREE.Color(colour).multiplyScalar(3.0)});
  if(shocks.length>MAX_SHOCKS)shocks.shift();
  const n=big?20:10;
  for(let i=0;i<n;i++){
   const a=fxRand()*Math.PI*2,el=(fxRand()-.5)*Math.PI,sp=(big?22:14)+fxRand()*26;
   debrisPool.push({x:at.x,y:at.y,z:at.z,vx:Math.cos(a)*Math.cos(el)*sp,vy:Math.sin(el)*sp,vz:Math.sin(a)*Math.cos(el)*sp,
    rx:fxRand()*6,ry:fxRand()*6,vr:3+fxRand()*7,life:1.1+fxRand()*.9,max:2,s:.55+fxRand()*(big?1.5:.8),col:new THREE.Color(colour)});
   if(debrisPool.length>MAX_DEBRIS)debrisPool.shift();
  }
  hitShake=Math.max(hitShake,big?.9:.48);
 }
 function stepBlastFx(game,dt){
  for(const e of game.events||[]){
   if(e.kind==="shatter"||e.kind==="bossdown"||(e.kind==="done"&&e.mission==="raid")){
    const at=game.pops&&game.pops.length?game.pops[game.pops.length-1]:game.flight.ship;
    spawnBlastFx(at,e.kind==="shatter"?"#e4c8ff":"#ffd88a",e.kind!=="shatter");
   }
  }
  let ns=0;
  for(let i=shocks.length-1;i>=0;i--){
   const sh=shocks[i];sh.age+=dt;if(sh.age>=sh.max){shocks.splice(i,1);continue;}
   const u=sh.age/sh.max,sc=2+sh.r*(1-Math.pow(1-u,2.4)),fade=(1-u)*(1-u);
   shockMesh.setMatrixAt(ns,place.compose(pos.set(sh.x,sh.y,sh.z),camera.quaternion,scale.setScalar(sc)));
   shockMesh.setColorAt(ns++,lit.copy(sh.col).multiplyScalar(fade));
  }
  shockMesh.count=ns;shockMesh.visible=ns>0;shockMesh.instanceMatrix.needsUpdate=true;if(shockMesh.instanceColor)shockMesh.instanceColor.needsUpdate=true;
  let nd=0;
  for(let i=debrisPool.length-1;i>=0;i--){
   const d=debrisPool[i];d.life-=dt;if(d.life<=0){debrisPool.splice(i,1);continue;}
   d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;d.rx+=d.vr*dt;d.ry+=d.vr*.7*dt;
   const fade=Math.min(1,d.life/.5);
   debrisMesh.setMatrixAt(nd,place.compose(pos.set(d.x,d.y,d.z),q.setFromEuler(headEuler.set(d.rx,d.ry,0)),scale.setScalar(d.s*fade)));
   debrisMesh.setColorAt(nd++,d.col);
  }
  debrisMesh.count=nd;debrisMesh.visible=nd>0;debrisMesh.instanceMatrix.needsUpdate=true;if(debrisMesh.instanceColor)debrisMesh.instanceColor.needsUpdate=true;
 }
 function render(run,t,dt,battleUi){
  if(!galaxy)return;
  if(run.fight&&run.fight.kind==="battle"&&run.fight.battle){battleDraw(run,run.fight,t,dt,battleUi);return;}
  if(onBattle){onBattle=false;battleInfo=null;camReady=false;}
  if(run.deck){deckDraw(run,t,dt);return;}
  if(onDeck){onDeck=false;camReady=false;}
  if(run.docked){berthDraw(run,t,dt);return;}
  if(onBerth){onBerth=false;camReady=false;}
  const game=run,state=game.flight,land=game.fight&&game.fight.kind==="land"&&game.fight.phase!=="beacon"?game.fight:null,k=land?game.time-land.since:0;
  if(land&&(land.phase==="ground"||land.phase==="down"&&k>=surface.DIVE||land.phase==="up"&&k<surface.RISE)){ground(game,land,t,dt);return;}
  // Back in space: the engines' trails start again rather than reaching up from the valley.
  if(onGround){onGround=false;camReady=false;for(const tr of trails)tr.clear();}
  if(state.system!==localIndex)buildLocal(state.system);
  lanesFrom(state.system,state.jump?state.jump.to:state.target);
  const s=land?{...state.ship,...flightPose(land,state.ship,k)}:state.ship,f={x:Math.sin(s.yaw)*Math.cos(s.pitch),y:Math.sin(s.pitch),z:-Math.cos(s.yaw)*Math.cos(s.pitch)};
  const air=land?airAt(land,k):0;veil.visible=air>0;veil.material.opacity=air;
  const diving=!!land&&land.phase==="down"&&!still&&k<surface.DIVE;
  const diveHeat=diving?Math.sin(Math.min(1,k/surface.DIVE)*Math.PI):0;
  reentryGlow.visible=diveHeat>.05&&view!=="cockpit";
  if(reentryGlow.visible){reentryMat.uniforms.uHeat.value=diveHeat*.95;reentryMat.uniforms.uTime.value=t;reentryGlow.scale.set(1+diveHeat*.12,1+diveHeat*.12,1+diveHeat*.22);}
  if(land)veil.material.color.setHSL(galaxy.systems[land.system].world.hue/360,.6,.86).lerp(new THREE.Color("#ff8e40"),diveHeat*.65);
  ship.position.set(s.x,s.y,s.z);ship.rotation.set(s.pitch,-s.yaw,0);
  // The body sways about the ship's place. A new run starts the sway afresh, and the ship's safe moment starting is a hit.
  const fresh=game!==lastRun,hit=!fresh&&game.safe>lastSafe;lastRun=game;lastSafe=game.safe;
  const pose=sway.step(s,dt,{jumping:!!state.jump,hit,fresh});
  body.position.set(pose.x,pose.y,pose.z);body.rotation.set(pose.pitch,pose.yaw,pose.roll);ship.updateMatrixWorld();
  // From the cockpit the camera is the pilot's eye. From outside it rides behind and above the ship, looking a little
  // low so the ship sits mid-screen clear of the panels, and settles towards it; with reduced motion it follows closely.
  tilt=view==="cockpit"?pose.bank*LEAN:0;
  // Free look (static/keys/pad.js): the pilot's head turns in the cockpit, and outside the camera swings round the ship,
  // by the look the page sets; at rest both are as before.
  if(view==="cockpit"){camera.position.copy(SEAT).applyMatrix4(ship.matrixWorld);
   camera.quaternion.copy(ship.quaternion).multiply(leaning.setFromAxisAngle(AXIS,tilt));
   // The cockpit stays where it is, round the seat, while the head turns.
   seatMatrix.compose(camera.position,camera.quaternion,unitScale);
   camera.quaternion.multiply(headTurn.setFromEuler(headEuler.set(lookAt.pitch,-lookAt.yaw,0,"YXZ")));}
  else{
   const yaw=s.yaw+lookAt.yaw,pitch=Math.max(-1.45,Math.min(1.45,s.pitch+lookAt.pitch)),g={x:Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:-Math.cos(yaw)*Math.cos(pitch)};
   const want=new THREE.Vector3(s.x-g.x*16,s.y-g.y*16+6,s.z-g.z*16);
   if(!camReady){camPos.copy(want);camReady=true;}else camPos.lerp(want,1-Math.exp(-dt*(still?14:4.5)));
   camera.position.copy(camPos);look.set(s.x+g.x*12,s.y+g.y*12-4,s.z+g.z*12);camera.lookAt(look);
  }
  stepDamage(game,s,dt,hit,fresh,view==="cockpit");
  stepBlastFx(game,dt);
  const shakeAmt=Math.max(hitShake,diveHeat*.45,s.boosting&&!still?.14:0);
  if(shakeAmt>.005&&!still){
   const mag=shakeAmt*shakeAmt;
   camera.quaternion.multiply(shakeQ.setFromEuler(shakeE.set(Math.sin(t*73)*.014*mag,Math.cos(t*61)*.012*mag,Math.sin(t*89)*.018*mag)));
  }
  camera.updateMatrixWorld();
  if(backdrop)backdrop.position.copy(camera.position);
  // Each engine lays down its trail, bright while it thrusts; nothing is laid down mid-jump.
  const burn=state.jump?0:s.boosting?1:s.thrusting?.6:0;
  const nozzles=body.userData.nozzles;
  trails.forEach((trail,i)=>{if(!nozzles[i]){if(trail.size)trail.clear();return;}nozzle.copy(nozzles[i]);body.localToWorld(nozzle);trail.push(nozzle.x,nozzle.y,nozzle.z,burn);});
  // The engines' lights glow brighter the harder they burn, and they and the flames shimmer; still with reduced motion.
  const flames=body.userData.flames;flames.visible=s.thrusting||!!state.jump;for(const f of flames.children)f.scale.set(pose.width,pose.flame,pose.width);
  if(body.userData.flameMat)body.userData.flameMat.uniforms.uTime.value=still?0:t;
  body.userData.engines.emissiveIntensity=ENGINE*pose.glow;
  // The headlights go out for a jump and flicker on again as it ends.
  const jumpNow=!!state.jump;if(beam.jumping&&!jumpNow)beam.since=-1;beam.jumping=jumpNow;
  const lit=beamPower(t,s);lights.update(t,{...lit,lean:still?0:-pose.bank*.35,pitch:-.15,still});
  animateLocal(dt);
  fight(game,t);
  // The corona faces the camera.
  if(local&&local.userData.corona)local.userData.corona.quaternion.copy(camera.quaternion);
  for(const trail of trails)trail.draw(camera);
  dustAround(s,dt);
  const jumping=!!state.jump&&!still,boost=s.boosting&&!still,inside=view==="cockpit";
  const wantFov=jumping?84:inside?(boost?71:COCKPIT_FOV):boost?67:62;camera.fov+=(wantFov-camera.fov)*Math.min(1,dt*6);camera.updateProjectionMatrix();
  if(inside)cockpit.update(camera,game,{starAt:sun.position,starColour,dt,time:t,bank:pose.bank,seat:seatMatrix,
   stretchBy:Math.tan(camera.fov*Math.PI/360)/Math.tan(COCKPIT_FOV*Math.PI/360)});
  streaking=jumping;streaks.material.opacity=jumping?Math.sin(Math.PI*state.jump.t)*.8:0;
  if(jumping){streaks.position.copy(ship.position);streaks.rotation.set(s.pitch,-s.yaw,0,"YXZ");
   seeds.forEach(([x,y,z],i)=>{const len=6+18*Math.sin(Math.PI*state.jump.t);streakPos.set([x,y,z,x,y,z-len],i*6);});streakGeo.attributes.position.needsUpdate=true;}
  // Halos breathe slowly; with reduced motion they hold still.
  if(haloGroup&&!still)for(const p of haloGroup.children)p.material.size=p.userData.size*(1+.12*Math.sin(t*1.6+p.userData.level));
  renderer.info.reset();
  if(post){post.inside.enabled=inside;post.composer.render(dt);}
  else{renderer.render(scene,camera);if(inside){renderer.autoClear=false;renderer.clearDepth();renderer.render(cockpit.scene,camera);renderer.autoClear=true;}}
 }

 // The fight: bears face the ship, bulls run the way they're going and shrink away at the end, lasers and sparks, and
 // the shields.
 const bearSet=bears(Q.rich),bullSet=bulls(Q.rich);scene.add(bearSet.group,bullSet.group);
 // Each type's own coat, and a Polar's ring of pale ice-blue light while it's out of phase.
 const typeSets={grizzly:bears(Q.rich,COATS.grizzly),panda:bears(Q.rich,COATS.panda),polar:bears(Q.rich,COATS.polar),ursa:bears(Q.rich,COATS.ursa)};
 for(const set of Object.values(typeSets))scene.add(set.group);
 const ringSet=creature([{geometry:new THREE.TorusGeometry(1.35,.07,8,40),material:new THREE.MeshBasicMaterial({color:new THREE.Color("#a8e4ff").multiplyScalar(1.8),
  transparent:true,opacity:.85,depthWrite:false,blending:THREE.AdditiveBlending}),at:[[0,0,0,Math.PI/2,0,0]]}],MAX_BEARS);scene.add(ringSet.group);
 const setOf=b=>b.type==="ursa"?"ursa":b.type==="grizzly"?"grizzly":b.type==="panda"||b.type==="cub"?"panda":b.type==="polar"?"polar":"bear";
 // A laser is a bolt of green light six units long, bright enough to bloom.
 const lasers=new THREE.InstancedMesh(new THREE.CylinderGeometry(.11,.11,6,8,1,true).rotateX(Math.PI/2),
  new THREE.MeshBasicMaterial({color:SPARK.laser.clone().multiplyScalar(3.2),transparent:true,opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending}),MAX_LASERS);
 lasers.count=0;lasers.frustumCulled=false;scene.add(lasers);let shotHue="#5dff9a";
 const sparkPos=new Float32Array(MAX_SPARKS*3),sparkCol=new Float32Array(MAX_SPARKS*3),sparkGeo=new THREE.BufferGeometry();
 sparkGeo.setAttribute("position",new THREE.BufferAttribute(sparkPos,3));sparkGeo.setAttribute("color",new THREE.BufferAttribute(sparkCol,3));
 const sparks=new THREE.Points(sparkGeo,new THREE.PointsMaterial({size:.8,map:glow,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
 sparks.frustumCulled=false;scene.add(sparks);
 // A shield is a rim of light where the look is rich, and a faint bubble where it's plain. shine() sets how strong.
 const bubble=(color)=>new THREE.Mesh(new THREE.SphereGeometry(1,48,32),Q.rich?rimMaterial(color):
  new THREE.MeshBasicMaterial({color,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
 const shine=(mesh,k)=>{if(mesh.material.uniforms)mesh.material.uniforms.opacity.value=k*2;else mesh.material.opacity=k;};
 const worldShield=bubble("#bfe9ff"),shipShield=bubble("#c9f4ff");scene.add(worldShield,shipShield);
 // A bear turned into a bull sends out a ring of gold, facing the camera, gone in under half a second.
 const BURSTS=16,GOLD=new THREE.Color("#ffd76a").multiplyScalar(2.2),fade=new THREE.Color();
 const bursts=new THREE.InstancedMesh(new THREE.RingGeometry(.86,1,48),new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,depthWrite:false,
  blending:THREE.AdditiveBlending,side:THREE.DoubleSide}),BURSTS);
 bursts.count=0;bursts.frustumCulled=false;bursts.setColorAt(0,GOLD);scene.add(bursts);
 const UP=new THREE.Vector3(0,1,0),pos=new THREE.Vector3(),aim=new THREE.Vector3(),q=new THREE.Quaternion(),roll=new THREE.Quaternion(),
  turn=new THREE.Matrix4(),size=new THREE.Vector3(),Z=new THREE.Vector3(0,0,1);
 const facing=(from,to,scale,wobble)=>{
  pos.set(from.x,from.y,from.z);aim.set(to.x,to.y,to.z);if(aim.distanceToSquared(pos)<1e-6)aim.z-=1;
  turn.lookAt(pos,aim,UP);q.setFromRotationMatrix(turn);if(wobble)q.multiply(roll.setFromAxisAngle(Z,wobble));
  return new THREE.Matrix4().compose(pos,q,size.setScalar(scale));
 };
 let bearKinds={grizzly:0,panda:0,polar:0,ursa:0,rings:0},worldHit=0,lastShield=null,counts={bears:0,bulls:0,herd:0,lasers:0,sparks:0,bursts:0,gates:0,eye:false,rocks:0,pods:0};
 function fight(game,t){
  const f=game.fight,ship=game.flight.ship;
  // Each bear in its type's coat; a Grizzly rearing up looms a little larger. A Polar out of phase wears its ring.
  const shown=f?f.bears.slice(0,MAX_BEARS):[],placed={bear:[],grizzly:[],panda:[],polar:[],ursa:[]},ringed=[];
  for(const b of shown){const m=facing(b,ship,b.r*(b.rearing?1.2:1),still?0:Math.sin(b.wobble)*.25);placed[setOf(b)].push(m);if(b.phased)ringed.push(m);}
  bearSet.place(placed.bear);for(const k of Object.keys(typeSets))typeSets[k].place(placed[k]);ringSet.place(ringed);
  bearKinds={grizzly:placed.grizzly.length,panda:placed.panda.length,polar:placed.polar.length,ursa:placed.ursa.length,rings:ringed.length};
  const bullMatrices=game.bulls.slice(0,MAX_BULLS-HERD).map(b=>facing(b,{x:b.x+b.vx,y:b.y+b.vy,z:b.z+b.vz},b.r*Math.min(1,b.life/.6),still?0:Math.sin(b.a)*.3));
  // A stampede's herd runs round its world; with reduced motion it stands still.
  let herd=0;
  if(local&&local.userData.flavour==="stampede"&&!game.flight.jump){
   const w=local.userData.at,ring=w.r*2.6;
   for(let i=0;i<HERD;i++){const a=i*Math.PI*2/HERD+(still?0:t*.35),y=Math.sin(a*2+i)*w.r*.35,next=a+.2;
    bullMatrices.push(facing({x:w.x+Math.cos(a)*ring,y:w.y+y,z:w.z+Math.sin(a)*ring},{x:w.x+Math.cos(next)*ring,y:w.y+y,z:w.z+Math.sin(next)*ring},1.5,0));herd++;}
  }
  bullSet.place(bullMatrices);
  // Each new bull's ring of gold grows and fades; with reduced motion, or where the look is plain, there's none.
  let rings=0;
  if(Q.rich&&!still)for(const b of game.bulls){
   const age=b.a/5;if(age>=.45||rings>=BURSTS)continue;
   bursts.setMatrixAt(rings,place.compose(pos.set(b.x,b.y,b.z),camera.quaternion,size.setScalar(b.r*(1.3+age*9))));
   bursts.setColorAt(rings++,fade.copy(GOLD).multiplyScalar(1-age/.45));
  }
  bursts.count=rings;bursts.visible=rings>0;bursts.instanceMatrix.needsUpdate=true;if(bursts.instanceColor)bursts.instanceColor.needsUpdate=true;
  // The pilot's weapon (static/keys/armoury.js) sets its bolts' colour and thickness, and its hits' sparks take the
  // same colour. The laser's own green until another is chosen.
  const weapon=game.weapon||null,hue=weapon?weapon.colour:"#5dff9a",thick=weapon?weapon.size:1;
  if(hue!==shotHue){shotHue=hue;SPARK.laser.set(hue);lasers.material.color.copy(SPARK.laser).multiplyScalar(3.2);}
  // From the cockpit a bolt shows once it's clear of the pilot's eye, rather than flashing past the glass.
  let n=0;for(const l of game.lasers.slice(0,MAX_LASERS)){const v=Math.hypot(l.vx,l.vy,l.vz)||1;
   if(view==="cockpit"&&camera.position.distanceToSquared(pos.set(l.x,l.y,l.z))<64)continue;
   aim.set(l.vx/v,l.vy/v,l.vz/v);q.setFromUnitVectors(Z,aim);
   lasers.setMatrixAt(n++,place.compose(pos.set(l.x-aim.x*3,l.y-aim.y*3,l.z-aim.z*3),q,size.set(thick,thick,1)));}
  lasers.count=n;lasers.visible=n>0;lasers.instanceMatrix.needsUpdate=true;
  let m=0;for(const s of game.sparks.slice(0,MAX_SPARKS)){const c=SPARK[s.colour]||SPARK.laser,k=Math.min(1,s.life*2);
   sparkPos.set([s.x,s.y,s.z],m*3);sparkCol.set([c.r*k*2,c.g*k*2,c.b*k*2],m*3);m++;}
  sparkGeo.setDrawRange(0,m);sparkGeo.attributes.position.needsUpdate=true;sparkGeo.attributes.color.needsUpdate=true;sparks.visible=m>0;
  mission(f,t,game);
  // The world's shield thins as bears reach it, and glows for a moment when one does (held steady with reduced motion).
  if(f&&f.waves){
   if(lastShield!==null&&f.shield<lastShield&&!still)worldHit=1;lastShield=f.shield;
   worldShield.visible=true;worldShield.position.set(f.world.x,f.world.y,f.world.z);worldShield.scale.setScalar(f.world.r*1.35);
   shine(worldShield,.05+.09*f.shield/5+.25*worldHit);worldHit=Math.max(0,worldHit-.05);
  }else{worldShield.visible=false;lastShield=null;worldHit=0;}
  // After a hit the ship is safe for a moment, shown as a fading bubble rather than a blink.
  shipShield.visible=game.safe>0&&view!=="cockpit";if(shipShield.visible){shipShield.position.set(ship.x,ship.y,ship.z);shipShield.scale.setScalar(4.2);shine(shipShield,.22*game.safe/2);}
  counts={...counts,bears:f?Math.min(MAX_BEARS,f.bears.length):0,bearKinds,bulls:bullMatrices.length-herd,herd,lasers:n,sparks:m,bursts:rings};
 }

 // A storm run's gates, eye and rocks, and a salvage's pods.
 const gateMesh=new THREE.InstancedMesh(new THREE.TorusGeometry(1,.045,10,64),
  new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending}),MAX_GATES);
 gateMesh.count=0;gateMesh.frustumCulled=false;gateMesh.setColorAt(0,CYAN);scene.add(gateMesh);
 const eye=new THREE.Group(),eyeGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:"#e8f6ff",transparent:true,opacity:.75,depthWrite:false,blending:THREE.AdditiveBlending}));
 eye.add(eyeGlow);
 const eyeRings=[0,1,2].map(i=>{const ring=new THREE.Mesh(new THREE.TorusGeometry(1,.03,8,72),new THREE.MeshBasicMaterial({color:"#dff4ff",transparent:true,
  opacity:.55-.12*i,depthWrite:false,blending:THREE.AdditiveBlending}));ring.scale.setScalar(1-.22*i);ring.rotation.x=Math.PI/2+.25*i;eye.add(ring);return ring;});
 eye.visible=false;scene.add(eye);
 // URSA's heart, beyond the core (docs/WILDWAKE.md, "The story"): a vast dark sphere, the deep blue of URSA's own
 // portrait, with a pale light at its heart that breathes slowly, and two slow rings of its stars round it. It's only
 // drawn while the flight to it is under way. With reduced motion it holds still.
 const heart=new THREE.Group();
 const heartShell=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),new THREE.MeshStandardMaterial({color:"#0c1326",roughness:.35,metalness:.6,emissive:"#1a2a55",emissiveIntensity:.35,envMapIntensity:1.4}));
 const heartGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:"#c8d6f0",transparent:true,opacity:.85,depthWrite:false,blending:THREE.AdditiveBlending}));
 heartGlow.scale.setScalar(1.9);heart.add(heartShell,heartGlow);
 const heartRings=[0,1].map(i=>{const ring=new THREE.Mesh(new THREE.TorusGeometry(1.45+.3*i,.012,8,128),new THREE.MeshBasicMaterial({color:"#c8d6f0",transparent:true,
  opacity:.5-.15*i,depthWrite:false,blending:THREE.AdditiveBlending}));ring.rotation.x=Math.PI/2+.35*(i?-1:1);heart.add(ring);return ring;});
 heart.visible=false;scene.add(heart);
 const rockMesh=new THREE.InstancedMesh(rockGeometry(),new THREE.MeshStandardMaterial({color:"#615a54",roughness:.92,metalness:.08,flatShading:true}),MAX_ROCKS);
 rockMesh.count=0;rockMesh.frustumCulled=false;scene.add(rockMesh);
 const partMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1.5,1.1,1.1),new THREE.MeshStandardMaterial({color:"#3a4049",metalness:.7,roughness:.35,emissive:"#0d2a33"}),MAX_PODS);
 const paintMesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.62,.7,1.3,18),new THREE.MeshStandardMaterial({color:"#9b7bff",metalness:.25,roughness:.3,emissive:"#2a1a55"}),MAX_PODS);
 for(const mesh of [partMesh,paintMesh]){mesh.count=0;mesh.frustumCulled=false;scene.add(mesh);}
 const podGlowPos=new Float32Array(MAX_PODS*3),podGlowCol=new Float32Array(MAX_PODS*3),podGlowGeo=new THREE.BufferGeometry();
 podGlowGeo.setAttribute("position",new THREE.BufferAttribute(podGlowPos,3));podGlowGeo.setAttribute("color",new THREE.BufferAttribute(podGlowCol,3));
 const podGlow=new THREE.Points(podGlowGeo,new THREE.PointsMaterial({size:9,map:glow,vertexColors:true,transparent:true,opacity:.7,depthWrite:false,blending:THREE.AdditiveBlending}));
 podGlow.frustumCulled=false;scene.add(podGlow);
 const rareMesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:"#ece6d6",metalness:.6,roughness:.22,emissive:"#6a6455"}),2);
 rareMesh.count=0;rareMesh.frustumCulled=false;scene.add(rareMesh);
 // An escort's convoy (static/keys/missions.js): each freighter a long pale hull pointing the way it's going, redder
 // with each dent, a lamp at its bow; one lost or through its ring is gone. A recon's anomalies: turning shells of light,
 // each with a faint ring at its reach, the shell dimmed once its scan is done.
 const freighterGeometry=new THREE.CapsuleGeometry(1,4,4,12);freighterGeometry.rotateX(Math.PI/2);
 const freighterMesh=new THREE.InstancedMesh(freighterGeometry,new THREE.MeshStandardMaterial({color:"#ffffff",metalness:.5,roughness:.45,emissive:"#10202a"}),4);
 const anomalyMesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshBasicMaterial({color:"#ffffff",wireframe:true,transparent:true,opacity:.8,
  depthWrite:false,blending:THREE.AdditiveBlending}),4);
 // Each anomaly's reach: a thin, faint ring, brighter while the ship is within it.
 const reachMesh=new THREE.InstancedMesh(new THREE.TorusGeometry(1,.006,6,128),new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.7,
  depthWrite:false,blending:THREE.AdditiveBlending}),4);
 for(const mesh of [freighterMesh,anomalyMesh,reachMesh]){mesh.count=0;mesh.frustumCulled=false;mesh.setColorAt(0,CYAN);scene.add(mesh);}
 const REACH=CYAN.clone().multiplyScalar(.55),REACHED=new THREE.Color("#bff6ff").multiplyScalar(1.2),HULL=new THREE.Color("#aab4be"),DENT=new THREE.Color("#c7643c"),LAMP=new THREE.Color("#ffe2a8").multiplyScalar(2),ANOMALY=new THREE.Color("#b996ff").multiplyScalar(1.3);
 // The wreck, placed once for each salvage: its hull and lamps, the outline of each sealed hatch and the hole a cracked
 // one leaves, and a soft glow over each sealed hatch. The plain look leaves out the plating's texture.
 const bits=wreckParts(),wreck=new THREE.Group();wreck.matrixAutoUpdate=false;wreck.visible=false;scene.add(wreck);
 const hullMat=new THREE.MeshStandardMaterial({vertexColors:true,map:Q.rich?bits.plating:null,metalness:.55,roughness:.62});
 wreck.add(new THREE.Mesh(bits.hull,hullMat));
 wreck.add(new THREE.Mesh(bits.lamps,new THREE.MeshBasicMaterial({vertexColors:true,color:new THREE.Color(1.6,1.6,1.6)})));
 const hatches=new THREE.InstancedMesh(bits.hatch,new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,depthWrite:false,
  blending:THREE.AdditiveBlending,side:THREE.DoubleSide}),MAX_SEAMS);
 const holes=new THREE.InstancedMesh(bits.hole,new THREE.MeshBasicMaterial({color:"#06070a"}),MAX_SEAMS);
 for(const mesh of [hatches,holes]){mesh.count=0;mesh.frustumCulled=false;wreck.add(mesh);}
 const seamGlowPos=new Float32Array(MAX_SEAMS*3),seamGlowCol=new Float32Array(MAX_SEAMS*3),seamGlowGeo=new THREE.BufferGeometry();
 seamGlowGeo.setAttribute("position",new THREE.BufferAttribute(seamGlowPos,3));seamGlowGeo.setAttribute("color",new THREE.BufferAttribute(seamGlowCol,3));
 const seamGlow=new THREE.Points(seamGlowGeo,new THREE.PointsMaterial({size:7,map:glow,vertexColors:true,transparent:true,opacity:.75,depthWrite:false,blending:THREE.AdditiveBlending}));
 seamGlow.frustumCulled=false;scene.add(seamGlow);
 // The next gate burns brightest; the pods' glows, the hatches and the eye are bright enough to bloom.
 const PART=new THREE.Color("#7debe8").multiplyScalar(1.8),PAINT=new THREE.Color("#b49cff").multiplyScalar(1.8),FAINT=new THREE.Color("#3a6d70"),
  NEXT=new THREE.Color("#bff6ff").multiplyScalar(3),GATE=CYAN.clone().multiplyScalar(1.5),RARE=new THREE.Color("#f4f1e8").multiplyScalar(2.6);
 // The pilot's carrier (static/keys/missions.js): a mothership's hull in the Starherd's colours, pale and lit, at the home
 // world, its bay a ring of light on its flank while the ship is out, there to fly through to dock.
 const carrierBody=new THREE.Group();carrierBody.matrixAutoUpdate=false;carrierBody.visible=false;scene.add(carrierBody);
 const carrierKit=mothershipParts();
 const carrierHull=new THREE.MeshStandardMaterial({vertexColors:true,color:new THREE.Color(1.9,2.2,2.4),metalness:.55,roughness:.5}),
  carrierLamps=new THREE.MeshBasicMaterial({vertexColors:true,color:new THREE.Color(1.2,2.4,2.6)});
 carrierBody.add(new THREE.Mesh(carrierKit.hull,carrierHull),new THREE.Mesh(carrierKit.lamps,carrierLamps));
 // The pilot's paint for the carrier (static/keys/carrier.js): its hull and lamps in space, and on the deck. The Starherd's
 // pale scheme is drawn as before.
 function setCarrier(c){
  const C=globalThis.SebKeysCarrier;if(!C)return;carrierMade=C.tidy(c);const scheme=C.scheme(carrierMade);
  if(carrierMade.paint==="starherd"){carrierHull.color.setRGB(1.9,2.2,2.4);carrierLamps.color.setRGB(1.2,2.4,2.6);}
  else{carrierHull.color.set(scheme.hull).multiplyScalar(2.4);carrierLamps.color.set(scheme.lamp).multiplyScalar(2.4);}
  deckView?.setCarrier(carrierMade);
 }
 const bayRing=new THREE.Mesh(gateMesh.geometry,new THREE.MeshBasicMaterial({color:NEXT,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending}));
 bayRing.visible=false;scene.add(bayRing);let carrierOf=null;
 function carrierDraw(game,t){
  const c=game&&game.dock;carrierBody.visible=!!c;bayRing.visible=!!c&&!game.docked;
  if(!c){carrierOf=null;return {carrier:false,bay:false};}
  if(carrierOf!==c){carrierOf=c;carrierBody.matrix.makeBasis(v3(c.ax),v3(c.up),v3(c.side)).setPosition(c.x,c.y,c.z);carrierBody.matrixWorldNeedsUpdate=true;}
  if(bayRing.visible){const b=c.bay;normal.set(b.nx,b.ny,b.nz);bayRing.quaternion.setFromUnitVectors(Z,normal);bayRing.position.set(b.x,b.y,b.z);
   bayRing.scale.setScalar(b.r*(still?1:1+.05*Math.sin(t*4)));}
  return {carrier:true,bay:bayRing.visible};
 }
 // A landing's beacon is a ring of light like a storm run's next gate, facing out from the world over its day side, there
 // till the ship goes through it.
 const beaconRing=new THREE.Mesh(gateMesh.geometry,new THREE.MeshBasicMaterial({color:NEXT,transparent:true,opacity:.9,depthWrite:false,
  blending:THREE.AdditiveBlending}));
 beaconRing.visible=false;scene.add(beaconRing);
 hatches.setColorAt(0,SPARK.seam);
 const frame=new THREE.Matrix4(),hatchAt=new THREE.Matrix4(),roundX=new THREE.Matrix4(),lit=new THREE.Color(),flashes=new Map(),hits=new Map();
 const v3=p=>new THREE.Vector3(p.x,p.y,p.z);
 let wreckOf=null,wreckTime=0;
 // A sealed hatch glows brighter the more hits it has taken, and flashes for a moment at each one; with reduced motion
 // it only grows brighter, hit by hit.
 // A Whale's arrival (docs/WILDWAKE.md, "The Whale"): the dark falls as it comes, the system's star and the light
 // round it dimming over a few seconds while it's there and coming back once it's gone, and its harvesters' lamps wake
 // one after another. Nothing moves that could be shot at: it's only light. With reduced motion the light is dimmed at
 // once and the lamps are all lit.
 const WHALE_DARK={dim:.45,fall:4,rise:3,wake:.6,glow:1.2};let whaleDark=0,whaleDarkTime=0;
 function whaleLight(f,t){
  const on=!!(f&&f.whale),dt=Math.max(0,Math.min(.1,t-whaleDarkTime));whaleDarkTime=t;
  whaleDark=still?(on?1:0):on?Math.min(1,whaleDark+dt/WHALE_DARK.fall):Math.max(0,whaleDark-dt/WHALE_DARK.rise);
  const k=1-WHALE_DARK.dim*ease(whaleDark);sun.intensity=4*k;ambient.intensity=.55*k;
  if(local){const u=local.userData;for(const m of [u.world,u.clouds,u.air])if(m?.material?.uniforms?.uLight)m.material.uniforms.uLight.value=k;}
  return {whaleDark:+whaleDark.toFixed(3)};
 }
 // How far a Whale's harvester lamp has woken, by its place along the line and the time since the Whale came.
 const wakeOf=(f,i,now)=>{if(!f.whale||still)return 1;const since=now-(f.deadline-Missions.MISSIONS.whale.seconds);return ease((since-i*WHALE_DARK.wake)/WHALE_DARK.glow);};
 function wreckDraw(f,t,now=0){
  const on=!!(f&&f.wreck),dt=Math.max(0,Math.min(.1,t-wreckTime));wreckTime=t;wreck.visible=on;
  if(!on){wreckOf=null;hatches.count=holes.count=0;seamGlow.visible=false;return {wreck:false,seams:0,holes:0};}
  const w=f.wreck;
  if(wreckOf!==f){wreckOf=f;flashes.clear();hits.clear();
   // A Whale (static/keys/missions.js): the wreck's hull at its scale, dark as a shadow, so its silhouette fills the sky.
   const k=w.scale||1;wreck.matrix.makeBasis(v3(w.ax).multiplyScalar(k),v3(w.up).multiplyScalar(k),v3(w.side).multiplyScalar(k)).setPosition(w.x,w.y,w.z);
   wreck.matrixWorldNeedsUpdate=true;hullMat.color.setScalar(k>1?.28:1);}
  let n=0,k=0,g=0;
  for(const s of f.seams.slice(0,MAX_SEAMS)){
   frame.makeTranslation(s.at/(w.scale||1),0,0).multiply(roundX.makeRotationX(s.angle));
   if(s.cracked){holes.setMatrixAt(k++,frame);continue;}
   if(hits.has(s.id)&&hits.get(s.id)>s.left&&!still)flashes.set(s.id,1);hits.set(s.id,s.left);
   const flash=flashes.get(s.id)||0,bright=(1.3+2*(1-s.left/s.hits))*(1+flash*1.5)*wakeOf(f,n+k,now);flashes.set(s.id,Math.max(0,flash-dt*4));
   hatches.setMatrixAt(n,frame);hatches.setColorAt(n++,lit.copy(SPARK.seam).multiplyScalar(bright));
   seamGlowPos.set([s.x+s.nx*.4,s.y+s.ny*.4,s.z+s.nz*.4],g*3);seamGlowCol.set([lit.r*.5,lit.g*.5,lit.b*.5],g*3);g++;
  }
  hatches.count=n;holes.count=k;hatches.visible=n>0;holes.visible=k>0;hatches.instanceMatrix.needsUpdate=true;holes.instanceMatrix.needsUpdate=true;
  if(hatches.instanceColor)hatches.instanceColor.needsUpdate=true;
  seamGlowGeo.setDrawRange(0,g);seamGlowGeo.attributes.position.needsUpdate=true;seamGlowGeo.attributes.color.needsUpdate=true;seamGlow.visible=g>0;
  return {wreck:true,seams:n,holes:k};
 }
 eyeGlow.material.color.multiplyScalar(2.2);
 const place=new THREE.Matrix4(),spin=new THREE.Quaternion(),axis=new THREE.Vector3(),normal=new THREE.Vector3(),scale=new THREE.Vector3();
 function mission(f,t,game){
  const storm=f&&f.kind==="storm",salvage=f&&f.kind==="salvage",toHeart=f&&f.kind==="heart";
  let gates=0;
  if(storm||toHeart)f.gates.slice(0,MAX_GATES).forEach((g,i)=>{
   // The ring faces along the course, so the way through is the way the course runs.
   normal.set(g.nx,g.ny,g.nz);q.setFromUnitVectors(Z,normal);
   const next=i===f.gate,pulse=next&&!still?1+.06*Math.sin(t*5):1;
   gateMesh.setMatrixAt(i,place.compose(pos.set(g.x,g.y,g.z),q,scale.setScalar(g.r*pulse)));
   gateMesh.setColorAt(i,i<f.gate?FAINT:next?NEXT:GATE);gates++;
  });
  gateMesh.count=gates;gateMesh.visible=gates>0;gateMesh.instanceMatrix.needsUpdate=true;if(gateMesh.instanceColor)gateMesh.instanceColor.needsUpdate=true;
  const beacon=f&&f.kind==="land"&&f.phase==="beacon"?f.beacon:null;beaconRing.visible=!!beacon;
  if(beacon){normal.set(beacon.nx,beacon.ny,beacon.nz);beaconRing.quaternion.setFromUnitVectors(Z,normal);beaconRing.position.set(beacon.x,beacon.y,beacon.z);
   beaconRing.scale.setScalar(beacon.r*(still?1:1+.06*Math.sin(t*5)));}
  heart.visible=!!toHeart;
  if(toHeart){const h=f.heart;heart.position.set(h.x,h.y,h.z);heart.scale.setScalar(h.r);
   heartGlow.material.opacity=still?.85:.7+.2*Math.sin(t*.9);heartRings.forEach((ring,i)=>{if(!still)ring.rotation.z=t*(.05+.03*i)*(i?-1:1);});}
  eye.visible=!!storm;
  if(storm){eye.position.set(f.eye.x,f.eye.y,f.eye.z);eyeGlow.scale.setScalar(f.eye.r*(f.gate>=f.gates.length?3.6:2.6));
   eyeRings.forEach((ring,i)=>{ring.scale.setScalar(f.eye.r*(1-.22*i));if(!still)ring.rotation.z=t*(.4+.25*i)*(i%2?-1:1);});}
  let rocks=0;
  if(storm)for(const r of f.rocks.slice(0,MAX_ROCKS)){
   axis.set(Math.sin(r.spin),Math.cos(r.spin*1.7),Math.sin(r.spin*2.3)).normalize();spin.setFromAxisAngle(axis,r.spin+(still?0:t*.3));
   rockMesh.setMatrixAt(rocks++,place.compose(pos.set(r.x,r.y,r.z),spin,scale.set(r.r,r.r*.82,r.r*.92)));
  }
  rockMesh.count=rocks;rockMesh.visible=rocks>0;rockMesh.instanceMatrix.needsUpdate=true;
  // Pods out of the wreck tumble as they drift, the rare one faster; one a bear has hangs under it.
  let parts=0,paints=0,rares=0,glows=0;
  if(salvage)for(const p of f.pods){
   if(p.got||p.lost||glows>=MAX_PODS)continue;
   axis.set(.3,1,.2).normalize();spin.setFromAxisAngle(axis,p.spin+(still?0:t*(p.rare?2.4:.8)));
   if(p.rare)rareMesh.setMatrixAt(rares++,place.compose(pos.set(p.x,p.y,p.z),spin,scale.setScalar(p.r*.5)));
   else{const mesh=p.kind==="part"?partMesh:paintMesh,k=p.kind==="part"?parts++:paints++;
    mesh.setMatrixAt(k,place.compose(pos.set(p.x,p.y,p.z),spin,scale.setScalar(p.r*.62)));}
   const c=p.rare?RARE:p.kind==="part"?PART:PAINT;podGlowPos.set([p.x,p.y,p.z],glows*3);podGlowCol.set([c.r,c.g,c.b],glows*3);glows++;
  }
  for(const [mesh,n] of [[partMesh,parts],[paintMesh,paints],[rareMesh,rares]]){mesh.count=n;mesh.visible=n>0;mesh.instanceMatrix.needsUpdate=true;}
  // The convoy's ring, and each freighter still flying with its bow lamp; or the anomalies, their reach and their glow.
  let ships=0,lights=0,rings=0;
  if(f&&f.kind==="escort"){
   const c=f.convoy,g=c.ring;normal.set(g.nx,g.ny,g.nz);q.setFromUnitVectors(Z,normal);
   gateMesh.setMatrixAt(gates,place.compose(pos.set(g.x,g.y,g.z),q,scale.setScalar(g.r*(still?1:1+.06*Math.sin(t*5)))));gateMesh.setColorAt(gates++,NEXT);
   for(const sh of f.ships){if(sh.lost||sh.through||ships>=4)continue;
    freighterMesh.setMatrixAt(ships,place.compose(pos.set(sh.x,sh.y,sh.z),q,scale.setScalar(sh.r*.75)));
    freighterMesh.setColorAt(ships++,lit.copy(HULL).lerp(DENT,1-sh.hull/Missions.MISSIONS.escort.hull));
    if(glows<MAX_PODS){const k=sh.r*2.4;podGlowPos.set([sh.x+g.nx*k,sh.y+g.ny*k,sh.z+g.nz*k],glows*3);podGlowCol.set([LAMP.r,LAMP.g,LAMP.b],glows*3);glows++;}}
  }
  if(f&&f.kind==="recon")for(const a of f.anomalies.slice(0,4)){
   axis.set(.4,1,.3).normalize();spin.setFromAxisAngle(axis,a.spin+(still?0:t*.6));
   anomalyMesh.setMatrixAt(lights,place.compose(pos.set(a.x,a.y,a.z),spin,scale.setScalar(a.r*(a.done||still?1:1+.08*Math.sin(t*3+a.id)))));
   anomalyMesh.setColorAt(lights++,a.done?FAINT:ANOMALY);
   if(!a.done){q.setFromUnitVectors(Z,normal.set(0,1,0));const near=game.flight&&Math.hypot(a.x-game.flight.ship.x,a.y-game.flight.ship.y,a.z-game.flight.ship.z)<=a.reach;
    reachMesh.setMatrixAt(rings,place.compose(pos.set(a.x,a.y,a.z),q,scale.setScalar(a.reach)));reachMesh.setColorAt(rings++,near?REACHED:REACH);}
   if(!a.done&&glows<MAX_PODS){podGlowPos.set([a.x,a.y,a.z],glows*3);podGlowCol.set([ANOMALY.r,ANOMALY.g,ANOMALY.b],glows*3);glows++;}
  }
  for(const [mesh,n] of [[freighterMesh,ships],[anomalyMesh,lights],[reachMesh,rings]]){mesh.count=n;mesh.visible=n>0;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
  gateMesh.count=gates;gateMesh.visible=gates>0;gateMesh.instanceMatrix.needsUpdate=true;if(gateMesh.instanceColor)gateMesh.instanceColor.needsUpdate=true;
  podGlowGeo.setDrawRange(0,glows);podGlowGeo.attributes.position.needsUpdate=true;podGlowGeo.attributes.color.needsUpdate=true;podGlow.visible=glows>0;
  counts={...counts,gates,convoy:ships,anomalies:lights,beacon:beaconRing.visible,eye:eye.visible,rocks,pods:parts+paints+rares,rare:rares,...wreckDraw(salvage?f:null,t,game.time),...whaleLight(f,t),...motherDraw(f&&f.mothership?f:null,t,game),...hushDraw(f&&f.shoal?f:null,t,game),...carrierDraw(game,t)};
 }
 // The Hush (docs/PLAN.md, "The aliens: the Hush"): grown crystalline prisms with three angled glass blades, sleek
 // darting shards, two-segment refracting light lances with a crystal bend node, and frost spines clinging to the ship.
 function prismGeometry(){
  const parts=[new THREE.OctahedronGeometry(1,0).scale(.76,1.48,.76)];
  for(let i=0;i<3;i++){
   const a=i/3*Math.PI*2,fin=new THREE.OctahedronGeometry(.58,0);
   fin.scale(.22,1.15,.55);fin.rotateZ(.32);fin.rotateY(a);fin.translate(Math.cos(a)*.74,0,Math.sin(a)*.74);
   parts.push(fin);
  }
  const p=[],n=[];
  for(const raw of parts){
   const g=raw.index?raw.toNonIndexed():raw,pa=g.attributes.position,na=g.attributes.normal;
   for(let i=0;i<pa.count;i++){p.push(pa.getX(i),pa.getY(i),pa.getZ(i));n.push(na.getX(i),na.getY(i),na.getZ(i));}
   raw.dispose();if(g!==raw)g.dispose();
  }
  const out=new THREE.BufferGeometry();
  out.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
  out.setAttribute("normal",new THREE.Float32BufferAttribute(n,3));
  return out;
 }
 const hushPrismMesh=new THREE.InstancedMesh(prismGeometry(),new THREE.MeshStandardMaterial({color:"#9ecbff",metalness:.84,roughness:.07,emissive:"#483cb8",emissiveIntensity:.68,envMapIntensity:2.6,flatShading:true}),MAX_HUSH);
 const hushCoreMesh=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.48,0),new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.92,blending:THREE.AdditiveBlending,depthWrite:false}),MAX_HUSH);
 const hushShardMesh=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1,0).scale(.44,.38,1.7),new THREE.MeshStandardMaterial({color:"#b8a8ff",metalness:.85,roughness:.06,emissive:"#5a50d8",emissiveIntensity:.75,envMapIntensity:2.6,flatShading:true}),MAX_HUSH);
 const hushLanceMesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,6,1,true).rotateX(Math.PI/2),new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.88,blending:THREE.AdditiveBlending,depthWrite:false}),MAX_LANCES);
 const hushNodeMesh=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.72,0),new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.92,blending:THREE.AdditiveBlending,depthWrite:false}),MAX_LANCES/2);
 for(const mesh of [hushPrismMesh,hushCoreMesh,hushShardMesh,hushLanceMesh,hushNodeMesh]){mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;scene.add(mesh);}
 hushCoreMesh.setColorAt(0,SPARK.hush);hushLanceMesh.setColorAt(0,SPARK.hush);hushNodeMesh.setColorAt(0,SPARK.shatter);
 // Translucent Hush crystal growth spines clinging to the Taurus when grazed or lanced.
 const frostGroup=new THREE.Group();frostGroup.visible=false;
 {const fMat=new THREE.MeshStandardMaterial({color:"#c8ecff",emissive:"#78b8ff",emissiveIntensity:1.9,metalness:.5,roughness:.1,transparent:true,opacity:.86,flatShading:true});
  const fGeo=new THREE.ConeGeometry(.26,1.45,5);
  for(const [x,y,z,rx,ry,rz,s] of [[-1.35,.22,-.3,.25,0,1.05,1.15],[1.35,.22,-.3,.25,0,-1.05,1.15],[-.72,.38,-1.55,-.65,.2,.48,.92],[.72,.38,-1.55,-.65,-.2,-.48,.92],[-1.05,-.12,.85,.45,-.25,1.18,1.0],[1.05,-.12,.85,.45,.25,-1.18,1.0],[0,.48,-.65,-.35,0,0,.85]]){
   const sp=new THREE.Mesh(fGeo,fMat);sp.position.set(x,y,z);sp.rotation.set(rx,ry,rz);sp.scale.setScalar(s);frostGroup.add(sp);
  }}
 ship.add(frostGroup);
 const HUSH_COOL=new THREE.Color("#7ad0ff").multiplyScalar(1.6),HUSH_RING=new THREE.Color("#f0c8ff").multiplyScalar(2.7),
  HUSH_CHARGE=new THREE.Color("#9e94ff").multiplyScalar(1.05),HUSH_FIRE=new THREE.Color("#8ce0ff").multiplyScalar(2.35),
  lanceMid=new THREE.Vector3(),lanceDir=new THREE.Vector3();
 function hushDraw(f,t,game){
  const frost=game&&game.frost>0?game.frost:0;
  frostGroup.visible=frost>.04&&view!=="cockpit";
  if(frostGroup.visible){const s=.35+frost*.95;frostGroup.scale.setScalar(s);}
  if(!f||!f.shoal){
   hushPrismMesh.count=hushCoreMesh.count=hushShardMesh.count=hushLanceMesh.count=hushNodeMesh.count=0;
   hushPrismMesh.visible=hushCoreMesh.visible=hushShardMesh.visible=hushLanceMesh.visible=hushNodeMesh.visible=false;
   return {hush:null};
  }
  let np=0,ns=0,ringing=0;
  for(const u of f.shoal.units){
   if(u.kind==="prism"&&np<MAX_HUSH){
    const pulse=u.ringing>0&&!still?1+.12*Math.sin(t*28):1;
    axis.set(Math.sin(u.phase*.5)*.2,1,Math.cos(u.phase*.5)*.2).normalize();
    spin.setFromAxisAngle(axis,still?u.phase:u.phase+t*.75);
    hushPrismMesh.setMatrixAt(np,place.compose(pos.set(u.x,u.y,u.z),spin,scale.setScalar(u.r*.92*pulse)));
    hushCoreMesh.setMatrixAt(np,place.compose(pos.set(u.x,u.y,u.z),spin,scale.setScalar(u.r*(u.ringing>0?.82:.52)*pulse)));
    hushCoreMesh.setColorAt(np,u.ringing>0?HUSH_RING:HUSH_COOL);
    if(u.ringing>0)ringing++;
    np++;
   }else if(u.kind==="shard"&&ns<MAX_HUSH){
    const sp=Math.hypot(u.vx,u.vy,u.vz);
    if(sp>.5){aim.set(u.vx/sp,u.vy/sp,u.vz/sp);spin.setFromUnitVectors(Z,aim);}
    else spin.setFromAxisAngle(axis.set(0,1,0),still?u.phase:u.phase+t*2);
    hushShardMesh.setMatrixAt(ns++,place.compose(pos.set(u.x,u.y,u.z),spin,scale.setScalar(u.r*.9)));
   }
  }
  hushPrismMesh.count=hushCoreMesh.count=np;hushShardMesh.count=ns;
  hushPrismMesh.visible=hushCoreMesh.visible=np>0;hushShardMesh.visible=ns>0;
  hushPrismMesh.instanceMatrix.needsUpdate=hushCoreMesh.instanceMatrix.needsUpdate=hushShardMesh.instanceMatrix.needsUpdate=true;
  if(hushCoreMesh.instanceColor)hushCoreMesh.instanceColor.needsUpdate=true;
  let nl=0,nn=0;
  const seg=(a,b,rad,col)=>{
   if(nl>=MAX_LANCES)return;
   lanceDir.set(b.x-a.x,b.y-a.y,b.z-a.z);const d=lanceDir.length();if(d<.1)return;
   lanceDir.divideScalar(d);q.setFromUnitVectors(Z,lanceDir);
   lanceMid.set((a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5);
   hushLanceMesh.setMatrixAt(nl,place.compose(lanceMid,q,scale.set(rad,rad,d)));
   hushLanceMesh.setColorAt(nl++,col);
  };
  for(const lc of f.shoal.lances){
   const fire=lc.phase==="fire",rad=fire?.19:.055,col=fire?HUSH_FIRE:HUSH_CHARGE;
   seg(lc.from,lc.bend,rad,col);seg(lc.bend,lc.to,rad,col);
   if(nn<MAX_LANCES/2){
    spin.setFromAxisAngle(axis.set(.4,1,.3).normalize(),still?lc.id:t*4+lc.id);
    hushNodeMesh.setMatrixAt(nn,place.compose(pos.set(lc.bend.x,lc.bend.y,lc.bend.z),spin,scale.setScalar(fire?1.25:.72)));
    hushNodeMesh.setColorAt(nn++,fire?HUSH_FIRE:HUSH_COOL);
   }
  }
  hushLanceMesh.count=nl;hushNodeMesh.count=nn;
  hushLanceMesh.visible=nl>0;hushNodeMesh.visible=nn>0;
  hushLanceMesh.instanceMatrix.needsUpdate=hushNodeMesh.instanceMatrix.needsUpdate=true;
  if(hushLanceMesh.instanceColor)hushLanceMesh.instanceColor.needsUpdate=true;
  if(hushNodeMesh.instanceColor)hushNodeMesh.instanceColor.needsUpdate=true;
  return {hush:{prisms:np,shards:ns,lances:f.shoal.lances.length,ringing,frost:+frost.toFixed(2)}};
 }
 // The mothership, placed once for each raid: its hull and lamps, a mount under each generator and turret, the bay's
 // doors while it's shut, the generators' cells and the core, the turrets' heads, the shield over the core while any
 // generator stands, the turrets' bolts, and soft glows over the cells, the core and a turret about to fire. Once its
 // core is down it burns as it breaks up, and when it blows, a blast spreads from where it was.
 const kit=mothershipParts(),mother=new THREE.Group();mother.matrixAutoUpdate=false;mother.visible=false;scene.add(mother);
 const steel=()=>new THREE.MeshStandardMaterial({vertexColors:true,metalness:.6,roughness:.5});
 mother.add(new THREE.Mesh(kit.hull,new THREE.MeshStandardMaterial({vertexColors:true,map:Q.rich?bits.plating:null,metalness:.6,roughness:.56})));
 const motherLamps=new THREE.MeshBasicMaterial({vertexColors:true,color:new THREE.Color(1.6,1.6,1.6)});mother.add(new THREE.Mesh(kit.lamps,motherLamps));
 const mounts=new THREE.InstancedMesh(kit.mount,steel(),MAX_TARGETS),doors=new THREE.Mesh(kit.doors,steel());doors.position.set(39.5,-8.9,0);
 mounts.count=0;mounts.frustumCulled=false;mother.add(mounts,doors);
 const orbs=new THREE.InstancedMesh(kit.orb,new THREE.MeshBasicMaterial({color:"#ffffff"}),MAX_TARGETS),heads=new THREE.InstancedMesh(kit.head,steel(),MAX_TARGETS);
 const boltMesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.28,.28,3.4,8,1,true).rotateX(Math.PI/2),
  new THREE.MeshBasicMaterial({color:BOLT.clone().multiplyScalar(3),transparent:true,opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending}),MAX_BOLTS);
 for(const mesh of [orbs,heads,boltMesh]){mesh.count=0;mesh.frustumCulled=false;scene.add(mesh);}
 orbs.setColorAt(0,BOLT);
 // The blast is a shock of light spreading from where the mothership was, a rim of light like a shield's, round a
 // white flash.
 const dome=bubble("#ffe2b0"),blast=bubble("#ffd9a0"),flash=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:new THREE.Color("#fff4dc").multiplyScalar(2.6),
  transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));dome.visible=blast.visible=flash.visible=false;scene.add(dome,blast,flash);
 const GLOWS=MAX_TARGETS+MAX_FIRES,motherGlowPos=new Float32Array(GLOWS*3),motherGlowCol=new Float32Array(GLOWS*3),motherGlowGeo=new THREE.BufferGeometry();
 motherGlowGeo.setAttribute("position",new THREE.BufferAttribute(motherGlowPos,3));motherGlowGeo.setAttribute("color",new THREE.BufferAttribute(motherGlowCol,3));
 const motherGlow=new THREE.Points(motherGlowGeo,new THREE.PointsMaterial({size:9,map:glow,vertexColors:true,transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending}));
 motherGlow.frustumCulled=false;scene.add(motherGlow);
 const ENERGY=new THREE.Color("#ffc27a").multiplyScalar(2.2),SPENT=new THREE.Color("#1c1916"),HEAT=new THREE.Color("#ffd9a0"),FIRE=new THREE.Color("#ff9a4a").multiplyScalar(2);
 const toShip=new THREE.Vector3(),out=new THREE.Vector3(),there=new THREE.Vector3(),onHull=new THREE.Vector3(),glowAt=(p,c,k,i)=>{
  motherGlowPos.set([p.x,p.y,p.z],i*3);motherGlowCol.set([c.r*k,c.g*k,c.b*k],i*3);};
 let motherOf=null,lastMother=null,blastAt=null;
 function motherDraw(f,t,game){
  const on=!!f;mother.visible=on;
  // A raid that ends as the mothership blows leaves its blast behind for a moment; one let go by a jump before its core
  // was down leaves nothing.
  if(lastMother&&!on&&game.events.some(e=>e.kind==="done"&&e.mission==="raid"))blastAt={x:lastMother.x,y:lastMother.y,z:lastMother.z,t};
  lastMother=on?f.mothership:null;
  let blasting=false;
  if(blastAt){const age=t-blastAt.t;blasting=age>=0&&age<1.4;
   if(blasting){const k=1-age/1.4;blast.position.set(blastAt.x,blastAt.y,blastAt.z);blast.scale.setScalar(still?60:10+85*(1-Math.pow(k,3)));shine(blast,(still?.5:.9)*k);
    flash.position.copy(blast.position);flash.scale.setScalar(110*Math.max(0,1-age/.6));flash.material.opacity=Math.max(0,1-age/.6);}
   else blastAt=null;}
  blast.visible=blasting;flash.visible=blasting&&!still&&t-blastAt.t<.6;
  if(!on){motherOf=null;orbs.count=heads.count=boltMesh.count=0;orbs.visible=heads.visible=boltMesh.visible=dome.visible=motherGlow.visible=false;
   return {mothership:false,generators:0,turrets:0,doors:false,shield:false,core:null,bolts:0,warning:0,fires:0,blast:blasting};}
  const m=f.mothership,ship=game.flight.ship,shielded=f.down<f.generators&&!f.escape;
  if(motherOf!==f){motherOf=f;
   mother.matrix.makeBasis(v3(m.ax),v3(m.up),v3(m.side)).setPosition(m.x,m.y,m.z);mother.matrixWorldNeedsUpdate=true;
   let n=0;for(const o of f.targets){if(o.kind!=="generator"&&o.kind!=="turret")continue;
    mounts.setMatrixAt(n++,frame.makeTranslation(o.at,0,0).multiply(roundX.makeRotationX(o.angle)).multiply(hatchAt.makeTranslation(0,kit.radius,0)));}
   mounts.count=n;mounts.visible=n>0;mounts.instanceMatrix.needsUpdate=true;}
  // Its lights dim as it breaks up, and with motion allowed they flicker.
  const left=f.escape?Math.max(0,(f.escape.until-game.time)/(f.escape.until-f.escape.at)):1;
  motherLamps.color.setScalar(1.6*(f.escape?(still?.3+.5*left:(.3+.5*left)*(.6+.4*Math.abs(Math.sin(t*23)))):1));
  doors.visible=f.targets.some(o=>o.kind==="bay"&&o.down);
  let k=0,h=0,g=0,generators=0,turrets=0,warning=0,core=null;
  for(const o of f.targets.slice(0,MAX_TARGETS)){
   const n=out.set(o.nx,o.ny,o.nz);
   if(o.kind==="generator"){
    // A generator's cell glows amber, a little brighter with each hit; shot out, it goes dark.
    const at=there.set(o.x,o.y,o.z).addScaledVector(n,1.1);
    orbs.setMatrixAt(k,place.compose(at,q.identity(),scale.setScalar(1.4)));
    if(o.down)orbs.setColorAt(k++,SPENT);
    else{const pulse=still?1:1+.12*Math.sin(t*4+o.id);orbs.setColorAt(k++,lit.copy(ENERGY).multiplyScalar(pulse*(1+.5*(1-o.left/o.hits))));
     glowAt(at,ENERGY,.45,g++);generators++;}
   }else if(o.kind==="core"){
    // The core glows through its shield, and brighter with each hit once it's open; once it's down it's dark.
    orbs.setMatrixAt(k,place.compose(there.set(o.x,o.y,o.z),q.identity(),scale.setScalar(o.r)));
    core=o.down?"down":shielded?"shielded":"open";
    orbs.setColorAt(k++,o.down?SPENT:lit.copy(HEAT).multiplyScalar(shielded?1:2.4+2*(1-o.left/o.hits)));
    if(!o.down)glowAt(there,HEAT,shielded?.4:.8,g++);
   }else if(o.kind==="turret"&&!o.down){
    // A turret's head turns to the ship, never below its own horizon, and its muzzles brighten just before it fires.
    const at=there.set(o.x,o.y,o.z).addScaledVector(n,.75);toShip.set(ship.x-at.x,ship.y-at.y,ship.z-at.z).normalize();
    const over=toShip.dot(n);if(over<.1)toShip.addScaledVector(n,.1-over).normalize();
    turn.lookAt(at,onHull.copy(at).add(toShip),n);q.setFromRotationMatrix(turn);
    heads.setMatrixAt(h++,place.compose(at,q,scale.setScalar(1)));turrets++;
    const soon=o.next<.6&&!f.escape&&Math.hypot(ship.x-o.x,ship.y-o.y,ship.z-o.z)<Missions.MISSIONS.raid.bolt.range;
    if(soon){glowAt(onHull.copy(at).addScaledVector(toShip,3.8),BOLT,still?1.2:1.2*(1-o.next/.6)+.2,g++);warning++;}
   }
  }
  orbs.count=k;heads.count=h;orbs.visible=k>0;heads.visible=h>0;orbs.instanceMatrix.needsUpdate=heads.instanceMatrix.needsUpdate=true;
  if(orbs.instanceColor)orbs.instanceColor.needsUpdate=true;
  // The shield over the core, while any generator stands; with motion allowed it shimmers.
  const core0=f.targets.find(o=>o.kind==="core");dome.visible=shielded;
  if(shielded){dome.position.set(core0.x,core0.y,core0.z);dome.scale.setScalar(5.6);shine(dome,still?.32:.28+.06*Math.sin(t*3));}
  // Breaking up, it burns in a few places along its hull at a time; with reduced motion it doesn't.
  let fires=0;
  if(f.escape&&!still)for(let i=0;i<MAX_FIRES;i++){
   const beat=Math.floor(t*2.5+i*.37),x=((beat*7+i*13)%17-8)*5,a=((beat*5+i*3)%8)/8*Math.PI*2;
   onHull.set(x,Math.cos(a)*kit.radius,Math.sin(a)*kit.radius).applyMatrix4(mother.matrix);
   glowAt(onHull,FIRE,.6+.6*Math.abs(Math.sin(t*9+i)),g++);fires++;
  }
  motherGlowGeo.setDrawRange(0,g);motherGlowGeo.attributes.position.needsUpdate=true;motherGlowGeo.attributes.color.needsUpdate=true;motherGlow.visible=g>0;
  let b=0;for(const o of f.bolts.slice(0,MAX_BOLTS)){const v=Math.hypot(o.vx,o.vy,o.vz)||1;aim.set(o.vx/v,o.vy/v,o.vz/v);q.setFromUnitVectors(Z,aim);
   boltMesh.setMatrixAt(b++,place.compose(pos.set(o.x,o.y,o.z),q,scale.setScalar(1)));}
  boltMesh.count=b;boltMesh.visible=b>0;boltMesh.instanceMatrix.needsUpdate=true;
  return {mothership:true,generators,turrets,doors:doors.visible,shield:shielded,core,bolts:b,warning,fires,blast:blasting};
 }
 function resize(width,height){
  renderer.setSize(width,height,false);camera.aspect=width/Math.max(1,height);camera.updateProjectionMatrix();
  cockpit.layout(width,height);
  if(post){post.composer.setPixelRatio(renderer.getPixelRatio());post.composer.setSize(width,height);}
 }
 // Where a system is on screen, for its label, and which star is nearest a tap. On the ground no star is on screen, so
 // there are no labels and a tap chooses nothing.
 const v=new THREE.Vector3();
 function project(index){
  const s=galaxy&&galaxy.systems[index];if(!s||onGround||onDeck||onBerth||onBattle)return null;v.set(s.x,s.y,s.z).project(camera);
  const r=renderer.domElement.getBoundingClientRect();
  return {x:(v.x+1)/2*r.width,y:(1-v.y)/2*r.height,visible:v.z<1&&Math.abs(v.x)<1.05&&Math.abs(v.y)<1.05};
 }
 // Where a point is on screen, and, when it's off the screen or behind the camera, which way it lies from the middle.
 const c=new THREE.Vector3();
 function screen(p){
  const r=renderer.domElement.getBoundingClientRect();c.set(p.x,p.y,p.z).applyMatrix4(camera.matrixWorldInverse);const behind=c.z>0;
  v.copy(c).applyMatrix4(camera.projectionMatrix);
  const dx=behind?c.x:v.x,dy=behind?-c.y:-v.y;
  return {x:(v.x+1)/2*r.width,y:(1-v.y)/2*r.height,visible:!behind&&Math.abs(v.x)<1&&Math.abs(v.y)<1,dx,dy,width:r.width,height:r.height};
 }
 // How many pixels across the screen a ball of radius r at p is from its middle to its edge.
 function reach(p,r){
  c.set(p.x,p.y,p.z).applyMatrix4(camera.matrixWorldInverse);const d=-c.z;if(d<=0)return 0;
  return r*renderer.domElement.getBoundingClientRect().height/(2*Math.tan(camera.fov*Math.PI/360)*d);
 }
 function pick(x,y,options){
  let best=null,most=28;
  for(const i of options){const p=project(i);if(!p||!p.visible)continue;const d=Math.hypot(p.x-x,p.y-y);if(d<most){most=d;best=i;}}
  return best;
 }
 function info(){return {quality,bloom:!!post,heart:heart.visible,sky:!!sky,milkyWay:!!milky,reflects:!!scene.environment,ground:onGround?surface.info():null,battle:onBattle&&battleInfo?{dropIn:battleInfo.dropIn,soldiers:battleInfo.soldiers,tracers:battleInfo.tracers,beacon:battleInfo.beacon}:null,look:{yaw:+lookAt.yaw.toFixed(3),pitch:+lookAt.pitch.toFixed(3)},deck:onDeck?deckView.info():null,berth:onBerth,carrierPaint:carrierMade?carrierMade.paint:"starherd",carrierHull:"#"+carrierHull.color.getHexString(),air:veil.visible?+veil.material.opacity.toFixed(2):0,trail:trails[0].size,trailLit:trails[0].lit,motes:motesShown,spikes:spikeCount,
  systems:galaxy?galaxy.systems.length:0,lanes:galaxy?galaxy.lanes.length:0,local:localIndex,streaks:streaking,
  halos:haloCount,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,fov:Math.round(camera.fov),...counts,worldShield:worldShield.visible,shipShield:shipShield.visible,
  dust:!!(local&&local.userData.dust),rings:!!(local&&local.userData.rings),moons:local?local.userData.moons.length:0,world:local?local.userData.worldInfo:null,
  star:local?{boiling:!!local.userData.starMat,colour:"#"+starColour.getHexString()}:null,damage:damageShown,
  view,cockpit:view==="cockpit"?{...cockpit.info(),mask:cockpit.maskOnce(camera)}:null,ship:ship.visible,design:body.userData.design,fitted:[...(body.userData.fitted||[])],engines:body.userData.nozzles.length,
  sway:{x:body.position.x,y:body.position.y,z:body.position.z,roll:body.rotation.z,pitch:body.rotation.x,yaw:body.rotation.y,
   glow:body.userData.engines.emissiveIntensity/ENGINE,flame:body.userData.flames.children[0].scale.y},tilt,
  headlights:{on:beam.on,level:+beam.level.toFixed(2),shown:lights.group.visible,toggles:beam.toggles,flashes:beam.flashes}};}
 // On foot, the view through the pilot's eyes or from behind them (static/keys/surface.js).
 const setFootView=v=>surface.setFootView(v),setDriveView=v=>surface.setDriveView(v);
 // The pilot's suit on foot (static/keys/suit.js's look()).
 const setSuit=look=>surface.setSuit(look);
 return {setGalaxy,render,resize,project,screen,reach,pick,setView,setFootView,setDriveView,setSuit,setShip,setFitted,setLook,setCarrier,setCrew,info,
  battle:{pan:(dx,dz,dt)=>battleView?.pan(dx,dz,dt),zoom:d=>battleView?.zoom(d),rotate:d=>battleView?.rotate(d),toggleDropIn:id=>battleView?battleView.toggleDropIn(id):false,
   pickGround:(x,y)=>battleView?battleView.pickGround(x,y,camera):null,banners:()=>battleInfo?battleInfo.banners:[],beacon:()=>battleInfo?battleInfo.beacon:"contested"},
  lights:{toggle:switchLights,flash:flashLights}};
}
