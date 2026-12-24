// Wildwake (docs/PLAN.md, "Worlds"): what each world looks like from orbit, kept pure so it can be tested in Node
// without a browser or WebGL. Given a star system, it works out the world's physical make-up (oceans, terrain relief,
// atmosphere scatter colours, cloud cover and where people live) and bakes seamless spherical maps on the unit sphere:
// - albedo + ocean mask (alpha)
// - tangent-space terrain relief normals + elevation (alpha)
// - night-side city lights (land-only, clustered along temperate coasts and basins where people live)
// - swirling cloud bands
// Nothing here changes a run's rules, layout or score.
const TAU=Math.PI*2,PI=Math.PI;

function hash(text){let h=2166136261;for(const ch of String(text)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function random(seed){let s=(seed>>>0)||1;return ()=>{s=(Math.imul(s,1664525)+101394223)>>>0;return s/4294967296;};}
const clamp=(v,lo=0,hi=1)=>v<lo?lo:v>hi?hi:v;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;

// A 256-entry permutation table and scalar values, built once per seed for fast, seamless 3D value noise.
function makeNoise(seed){
 const rand=random(seed),p=new Uint8Array(512),v=new Float32Array(256);
 for(let i=0;i<256;i++){p[i]=i;v[i]=rand();}
 for(let i=255;i>0;i--){const j=Math.floor(rand()*(i+1));const tmp=p[i];p[i]=p[j];p[j]=tmp;}
 for(let i=0;i<256;i++)p[256+i]=p[i];
 return {p,v};
}
function noise3(p,v,x,y,z){
 const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);
 const fx=x-X,fy=y-Y,fz=z-Z;
 const u=fx*fx*(3-2*fx),w=fy*fy*(3-2*fy),t=fz*fz*(3-2*fz);
 const xi=X&255,yi=Y&255,zi=Z&255;
 const a=p[xi]+yi,aa=p[a&255]+zi,ab=p[(a+1)&255]+zi;
 const b=p[(xi+1)&255]+yi,ba=p[b&255]+zi,bb=p[(b+1)&255]+zi;
 const x00=v[p[aa&255]]+(v[p[ba&255]]-v[p[aa&255]])*u;
 const x10=v[p[ab&255]]+(v[p[bb&255]]-v[p[ab&255]])*u;
 const x01=v[p[(aa+1)&255]]+(v[p[(ba+1)&255]]-v[p[(aa+1)&255]])*u;
 const x11=v[p[(ab+1)&255]]+(v[p[(bb+1)&255]]-v[p[(ab+1)&255]])*u;
 const y0=x00+(x10-x00)*w,y1=x01+(x11-x01)*w;
 return y0+(y1-y0)*t;
}
function fbm3(p,v,x,y,z,octaves){
 let sum=0,amp=.5,norm=0,fx=x,fy=y,fz=z;
 for(let i=0;i<octaves;i++){sum+=amp*noise3(p,v,fx,fy,fz);norm+=amp;fx=fx*2.03+1.7;fy=fy*2.03+9.2;fz=fz*2.03+3.1;amp*=.5;}
 return sum/norm;
}
function ridged3(p,v,x,y,z,octaves){
 let sum=0,amp=.5,norm=0,fx=x,fy=y,fz=z;
 for(let i=0;i<octaves;i++){const d=1-Math.abs(noise3(p,v,fx,fy,fz)*2-1);sum+=amp*d*d;norm+=amp;fx=fx*2.11+4.3;fy=fy*2.11+2.7;fz=fz*2.11+7.9;amp*=.5;}
 return sum/norm;
}

// Five natural world types, each with its own sea level, land colours, atmosphere scatter and sunset rim.
const ARCHETYPES={
 temperate:{
  sea:.60,relief:4.5,iceLat:.79,
  deep:[8,28,64],shallow:[22,108,142],coast:[182,170,136],low:[54,104,68],mid:[106,118,80],high:[124,116,106],peak:[234,240,246],ice:[236,244,250],
  atmoDay:[.30,.66,1.0],atmoSunset:[1.0,.36,.16],atmoDensity:1.10,
 },
 oceanic:{
  sea:.68,relief:3.8,iceLat:.83,
  deep:[7,34,78],shallow:[20,134,158],coast:[190,178,144],low:[48,104,84],mid:[86,114,88],high:[116,114,108],peak:[226,236,244],ice:[232,244,252],
  atmoDay:[.24,.74,1.0],atmoSunset:[1.0,.40,.18],atmoDensity:1.18,
 },
 arid:{
  sea:.34,relief:5.0,iceLat:.89,
  deep:[16,44,68],shallow:[42,106,118],coast:[188,154,116],low:[168,126,86],mid:[146,96,68],high:[118,84,64],peak:[200,178,154],ice:[226,228,232],
  atmoDay:[.46,.70,.96],atmoSunset:[1.0,.32,.14],atmoDensity:.92,
 },
 frozen:{
  sea:.52,relief:4.2,iceLat:.58,
  deep:[12,28,56],shallow:[34,80,112],coast:[154,168,178],low:[98,118,130],mid:[126,140,150],high:[158,168,178],peak:[232,240,248],ice:[236,246,254],
  atmoDay:[.40,.74,1.0],atmoSunset:[1.0,.42,.26],atmoDensity:1.0,
 },
 highland:{
  sea:.46,relief:5.2,iceLat:.77,
  deep:[18,28,68],shallow:[44,84,130],coast:[156,144,138],low:[86,92,118],mid:[118,106,124],high:[138,126,136],peak:[226,228,238],ice:[234,240,248],
  atmoDay:[.40,.62,1.0],atmoSunset:[1.0,.36,.20],atmoDensity:1.04,
 },
};
const ARCHETYPE_LIST=["temperate","oceanic","arid","frozen","highland"];

// A world's physical profile from its system record: deterministic for the same id, with living cores and ports
// favouring temperate and oceanic worlds with denser coastal cities, and distant rim worlds quieter or uninhabited.
export function worldProfile(sys){
 const id=String(sys&&sys.id||"world"),h=hash("profile:"+id),rand=random(h);
 const w=(sys&&sys.world)||{hue:215,clouds:true,rings:false,moons:0,pattern:0};
 const core=!!(sys&&sys.core),port=!!(sys&&sys.port),uncharted=!!(sys&&sys.uncharted);
 const stormLevel=sys&&sys.storm&&Number.isFinite(sys.storm.level)?sys.storm.level:0;
 const rank=sys&&sys.coin&&Number.isFinite(sys.coin.rank)?sys.coin.rank:20;
 const ageYears=sys&&sys.age&&Number.isFinite(sys.age.years)?sys.age.years:0;

 // Pick archetype: cores and quiet ports favour living temperate/oceanic worlds; others span all five guided by hue.
 let archetype;
 if(core)archetype=rand()<.65?"temperate":"oceanic";
 else if(port)archetype=rand()<.55?"oceanic":"temperate";
 else if(w.hue>=30&&w.hue<=55)archetype=rand()<.72?"arid":"temperate";
 else if(w.hue>=255)archetype=rand()<.65?"highland":"frozen";
 else archetype=ARCHETYPE_LIST[Math.floor(rand()*ARCHETYPE_LIST.length)];

 const base=ARCHETYPES[archetype];
 const seaLevel=clamp(base.sea+(rand()-.5)*.08,.18,.72);

 // Where people live: cores, quiet ports, older worlds and inner systems glow with coastal cities; small uncharted
 // rim worlds can be dark and uninhabited.
 let cityDensity=0;
 if(core)cityDensity=.94;
 else if(port)cityDensity=.86;
 else if(!uncharted){
  const settled=clamp(1-(rank-1)/48,0,1);
  const ageBoost=Math.min(.25,ageYears*.02);
  const habitability=archetype==="temperate"||archetype==="oceanic"?.92:archetype==="highland"?.62:.46;
  cityDensity=clamp((settled*.70+ageBoost)*habitability+(rand()-.4)*.22,0,.90);
  if(cityDensity<.14)cityDensity=0;
 }

 // Clouds: storm worlds carry thick, swirling decks; calm worlds with clouds carry soft belts; dry worlds carry wisps.
 const hasClouds=w.clouds!==false||stormLevel>=1;
 const cloudCover=hasClouds?clamp((w.clouds===false?.20:.32)+stormLevel*.07+(rand()-.5)*.06,.16,.58):.14;
 const cloudSwirl=.40+stormLevel*.24+rand()*.28;

 // Subtle hue nudge on the day atmosphere so every world has its own sky while keeping a natural blue-cyan scatter.
 const hueShift=(w.hue-215)/360;
 const atmoDay=[
  clamp(base.atmoDay[0]+hueShift*.14,.18,.62),
  clamp(base.atmoDay[1]-Math.abs(hueShift)*.08,.54,.84),
  clamp(base.atmoDay[2],.88,1.0),
 ];
 return {
  id,archetype,seaLevel:+seaLevel.toFixed(3),oceans:seaLevel>.15,
  relief:base.relief,iceLat:+(base.iceLat+(rand()-.5)*.06).toFixed(3),
  atmosphere:{day:atmoDay,sunset:[...base.atmoSunset],density:+(base.atmoDensity*(.92+rand()*.16)).toFixed(3),scale:1.11},
  cities:{density:+cityDensity.toFixed(3),populated:cityDensity>0},
  clouds:{cover:+cloudCover.toFixed(3),swirl:+cloudSwirl.toFixed(3),height:1.018},
 };
}

// The last few worlds baked are remembered (Seb, 24 December 2026), so coming back to a system has its world sharp at
// once and bakes nothing. A world is known by its whole profile and the size of its maps, so two worlds that differ in
// anything the bake reads never share maps. Six worlds at full size come to about twelve megabytes; the one visited
// longest ago is let go when a seventh comes.
export function mapMemory(most=6,waiting=3){
 const kept=new Map(),left=new Map(),key=(profile,width,height)=>width+"x"+height+":"+JSON.stringify(profile);
 const keep=maps=>{
  const k=key(maps.profile,maps.width,maps.height);kept.delete(k);kept.set(k,maps);
  while(kept.size>most)kept.delete(kept.keys().next().value);
  return maps;
 };
 return {
  get size(){return kept.size;},
  // How many worlds were left part-baked and are still to finish.
  get left(){return left.size;},
  recall(sys,width,height){
   const k=key(worldProfile(sys),width,height),maps=kept.get(k);
   if(maps){kept.delete(k);kept.set(k,maps);}
   return maps||null;
  },
  keep,
  // A world's full bake, as a job: step() does a few rows and gives the maps once, when they're done, and they're
  // kept. A world left part-baked and come back to carries on from where it was.
  bake(sys,width,height,rows=4){
   const k=key(worldProfile(sys),width,height),was=left.get(k);
   if(was){left.delete(k);return was;}
   const steps=planetMapSteps(sys,width,height,rows);
   const job={key:k,done:false,step(){if(job.done)return null;const at=steps.next();if(!at.done)return null;job.done=true;return keep(at.value);}};
   return job;
  },
  // Leaving a world before its bake is done (Seb, 24 December 2026): the job waits here and idle() finishes it, so the
  // world is sharp on coming back. At most three wait; a fourth lets the oldest go.
  leave(job){
   if(!job||job.done)return;
   left.delete(job.key);left.set(job.key,job);
   while(left.size>waiting)left.delete(left.keys().next().value);
  },
  // One step of the oldest bake that was left. False when there's nothing left to do.
  idle(){
   const first=left.values().next().value;if(!first)return false;
   first.step();if(first.done)left.delete(first.key);
   return true;
  }};
}

// Bake synchronized equirectangular maps (albedo+ocean, tangent normal+elevation, night city lights, clouds)
// directly on the unit sphere so poles never pinch and longitude wraps cleanly.
// The bake is long (a tenth of a second or more at 512 by 256), so it comes in steps of a few rows: whoever draws the
// world can do a step or two a frame and never stall the game. Each step yields how far along the bake is, from 0 to 1,
// and the last one returns the maps.
export function generatePlanetMaps(sys,width=512,height=256){
 const steps=planetMapSteps(sys,width,height,height);let at=steps.next();while(!at.done)at=steps.next();return at.value;
}
export function* planetMapSteps(sys,width=512,height=256,rows=4){
 const profile=worldProfile(sys),base=ARCHETYPES[profile.archetype],seed=hash("maps:"+profile.id);
 const {p,v}=makeNoise(seed+11);
 const total=width*height;
 const albedo=new Uint8Array(total*4),normal=new Uint8Array(total*4),night=new Uint8Array(total*4),clouds=new Uint8Array(total*4);
 const elev=new Float32Array(total),oceanMask=new Float32Array(total);

 // Precompute longitude/latitude unit-sphere sines and cosines once.
 const cosPhi=new Float32Array(width),sinPhi=new Float32Array(width);
 for(let i=0;i<width;i++){const phi=((i+.5)/width)*TAU;cosPhi[i]=Math.cos(phi);sinPhi[i]=Math.sin(phi);}
 const cosTheta=new Float32Array(height),sinTheta=new Float32Array(height);
 for(let j=0;j<height;j++){const theta=(1-(j+.5)/height)*PI;cosTheta[j]=Math.cos(theta);sinTheta[j]=Math.sin(theta);}

 // A handful of warm metropolitan hubs placed deterministically; each only lights up where it falls on habitable land.
 const cityRand=random(seed+317),hubs=[];
 const hubCount=profile.cities.populated?Math.max(6,Math.round(8+profile.cities.density*14)):0;
 for(let k=0;k<hubCount;k++){
  const u=cityRand()*TAU,y=(cityRand()-.5)*1.24,r=Math.sqrt(Math.max(0,1-y*y));
  hubs.push({x:-Math.cos(u)*r,y,z:Math.sin(u)*r,reach:.18+cityRand()*.24,power:.60+cityRand()*.40});
 }

 const sea=profile.seaLevel,swirl=profile.clouds.swirl,cover=profile.clouds.cover;
 const cCut=1-cover;
 const {deep,shallow,coast,low,mid,high,peak,ice}=base;

 // Pass 1: elevation, biome colour, ocean mask, city lights and swirling clouds (zero array allocations in loop).
 for(let j=0;j<height;j++){
  const sy=cosTheta[j],sr=sinTheta[j],absLat=Math.abs(sy),row=j*width;
  const polar=smooth(profile.iceLat-.12,profile.iceLat+.08,absLat);
  const tempBand=1-smooth(.54,.80,absLat);
  const belt=.92+.18*Math.sin(absLat*PI*2.4);
  for(let i=0;i<width;i++){
   const sx=-cosPhi[i]*sr,sz=sinPhi[i]*sr,idx=row+i,p4=idx*4;

   // Continents + tectonic ridges: stretch trilinear fBm back to full [0, 1] dynamic range for crisp seas and peaks.
   const warp=(fbm3(p,v,sx*1.8+19.1,sy*1.8-7.3,sz*1.8+11.7,2)-.5)*.65;
   const contRaw=fbm3(p,v,(sx+warp)*2.1,(sy+warp)*2.1,(sz+warp)*2.1,4);
   const cont=clamp((contRaw-.5)*2.65+.5);
   const ridgeRaw=ridged3(p,v,sx*4.4+31.2,sy*4.4-13.7,sz*4.4+5.9,3);
   const ridge=clamp((ridgeRaw-.58)*2.4+.5);
   const raw=clamp(cont*.80+ridge*.20);
   const landH=raw>sea?(raw-sea)/(1-sea):0;
   elev[idx]=landH;

   // Ocean mask: 1 on water, 0 on land, smoothly feathered right along beaches.
   const isOcean=1-smooth(sea-.024,sea+.016,raw);
   oceanMask[idx]=isOcean;

   let r,g,b;
   if(isOcean>.99){
    const dt=smooth(0,.68,clamp((sea-raw)/Math.max(.05,sea)));
    r=lerp(shallow[0],deep[0],dt);g=lerp(shallow[1],deep[1],dt);b=lerp(shallow[2],deep[2],dt);
    if(polar>.02){const st=smooth(.22,.82,polar)*(1-dt*.22);r=lerp(r,ice[0],st);g=lerp(g,ice[1],st);b=lerp(b,ice[2],st);}
   }else{
    if(landH<.07){const t=smooth(0,.07,landH);r=lerp(coast[0],low[0],t);g=lerp(coast[1],low[1],t);b=lerp(coast[2],low[2],t);}
    else if(landH<.45){
     const moist=fbm3(p,v,sx*3.2+47.1,sy*3.2,sz*3.2-23.4,2);
     const arid=clamp((.55-moist)*2.2)*.42,t=smooth(.07,.45,landH);
     r=lerp(lerp(low[0],mid[0],t),coast[0],arid);
     g=lerp(lerp(low[1],mid[1],t),coast[1],arid);
     b=lerp(lerp(low[2],mid[2],t),coast[2],arid);
    }else if(landH<.76){const t=smooth(.45,.76,landH);r=lerp(mid[0],high[0],t);g=lerp(mid[1],high[1],t);b=lerp(mid[2],high[2],t);}
    else{const t=smooth(.76,.95,landH);r=lerp(high[0],peak[0],t);g=lerp(high[1],peak[1],t);b=lerp(high[2],peak[2],t);}
    if(polar>.02){r=lerp(r,ice[0],polar);g=lerp(g,ice[1],polar);b=lerp(b,ice[2],polar);}
    if(isOcean>.01){
     const dt=smooth(0,.68,clamp((sea-raw)/Math.max(.05,sea)));
     r=lerp(r,lerp(shallow[0],deep[0],dt),isOcean);
     g=lerp(g,lerp(shallow[1],deep[1],dt),isOcean);
     b=lerp(b,lerp(shallow[2],deep[2],dt),isOcean);
    }
   }
   albedo[p4]=clamp(Math.round(r),0,255);
   albedo[p4+1]=clamp(Math.round(g),0,255);
   albedo[p4+2]=clamp(Math.round(b),0,255);
   albedo[p4+3]=Math.round(clamp(isOcean*(1-polar*.85))*255);

   // Night-side city lights: strictly on ice-free, non-ocean, temperate lowlands & coasts.
   let glow=0;
   if(hubCount>0&&isOcean<.12&&polar<.35&&landH<.48&&tempBand>.05){
    const coastBias=.50+.50*(1-smooth(0,.24,landH));
    let hubSignal=0;
    for(let k=0;k<hubCount;k++){
     const hb=hubs[k],dx=sx-hb.x,dy=sy-hb.y,dz=sz-hb.z,d2=dx*dx+dy*dy+dz*dz;
     if(d2<hb.reach*hb.reach){
      const fall=1-Math.sqrt(d2)/hb.reach;
      if(fall*fall*hb.power>hubSignal)hubSignal=fall*fall*hb.power;
     }
    }
    const sprawl=clamp((fbm3(p,v,sx*14+71.3,sy*14-19.1,sz*14+3.7,3)-.5)*2.4+.5);
    const road=1-Math.abs(noise3(p,v,sx*26+83.1,sy*26,sz*26-17.7)*2-1);
    const sparkle=noise3(p,v,sx*52+13.3,sy*52-41.1,sz*52+29.7);
    const cluster=smooth(.34,.78,sprawl*.7+hubSignal*.85)*hubSignal;
    const veins=Math.pow(clamp(road),6)*smooth(.22,.66,hubSignal+.3*sprawl)*.95;
    const towns=smooth(.62,.88,sprawl)*smooth(.52,.88,sparkle)*profile.cities.density*.65;
    glow=clamp((cluster*1.5+veins+towns)*coastBias*tempBand*(.55+.45*profile.cities.density));
   }
   if(glow>.015){
    const hot=smooth(.32,.88,glow);
    night[p4]=Math.round(lerp(248,255,hot)*glow);
    night[p4+1]=Math.round(lerp(170,228,hot)*glow);
    night[p4+2]=Math.round(lerp(76,164,hot)*glow);
   }
   night[p4+3]=255;

   // Swirling weather clouds: stretched along trade-wind latitudes and domain-warped into cyclonic eddies.
   const wx=(fbm3(p,v,sx*2.5+103.1,sy*3.0-11.2,sz*2.5+41.9,2)-.5)*swirl*1.8;
   const wz=(fbm3(p,v,sx*2.5-67.3,sy*3.0+29.1,sz*2.5+73.1,2)-.5)*swirl*1.8;
   const bandRaw=fbm3(p,v,(sx+wx)*2.8+127.4,(sy*1.7)*3.0,(sz+wz)*2.8-53.2,4);
   const band=clamp((bandRaw-.5)*2.8+.5);
   const wisps=noise3(p,v,(sx+wx)*9.5+151.1,sy*11.0,(sz+wz)*9.5-89.3);
   const rawCloud=clamp((band*.82+wisps*.18)*belt);
   const alpha=smooth(cCut-.18,cCut+.24,rawCloud)*(1-smooth(.92,1.0,absLat)*.35);
   clouds[p4]=255;clouds[p4+1]=255;clouds[p4+2]=255;
   clouds[p4+3]=Math.round(clamp(alpha)*255);
  }
  if((j+1)%rows===0||j+1===height)yield (j+1)/(2*height);
 }

 // Pass 2: tangent-space terrain relief normal map from elevation gradients (flat over oceans).
 const strength=profile.relief;
 for(let j=0;j<height;j++){
  const row=j*width,up=Math.min(height-1,j+1)*width,dn=Math.max(0,j-1)*width;
  const latScale=1/Math.max(.22,sinTheta[j]);
  for(let i=0;i<width;i++){
   const idx=row+i,p4=idx*4;
   const il=(i-1+width)%width,ir=(i+1)%width;
   const landWeight=oceanMask[idx]>.5?0:1-oceanMask[idx];
   const dHdu=(elev[row+ir]-elev[row+il])*strength*latScale*landWeight;
   const dHdv=(elev[up+i]-elev[dn+i])*strength*landWeight;
   let nx=-dHdu,ny=-dHdv,nz=1;
   const inv=1/Math.hypot(nx,ny,nz);
   nx*=inv;ny*=inv;nz*=inv;
   normal[p4]=Math.round((nx*.5+.5)*255);
   normal[p4+1]=Math.round((ny*.5+.5)*255);
   normal[p4+2]=Math.round((nz*.5+.5)*255);
   normal[p4+3]=Math.round(clamp(elev[idx])*255);
  }
  // The relief is far lighter work than the first pass, so it goes eight times as many rows a step.
  if((j+1)%(rows*8)===0&&j+1<height)yield .5+(j+1)/(2*height);
 }
 return {profile,width,height,albedo,normal,night,clouds};
}

// Ground-level biome palettes matched 1-to-1 with each orbital archetype so landing on a temperate, oceanic, arid,
// frozen or highland world feels like stepping onto that exact planet rather than the same monochrome bowl.
const BIOMES={
 temperate:{
  zenith:"#123268",horizon:"#8bc2e8",sunGlow:"#ffe5b0",fog:"#9ecae6",
  base:"#3f6638",drift:"#6a8248",vein:"#75664e",rock:"#4e504c",layer:"#727068",high:"#cdd8de",
  roughness:.92,aurora:0,cloudTint:"#f4f8fc",prop:"meadow",propA:"#47783e",propB:"#6e914a",
 },
 oceanic:{
  zenith:"#0c3866",horizon:"#86d2dc",sunGlow:"#fff0c4",fog:"#97d8e0",
  base:"#c8b68e",drift:"#dfd2b0",vein:"#3a7882",rock:"#2a343e",layer:"#4c5a66",high:"#b8c6ce",
  roughness:.82,aurora:0,cloudTint:"#f2fbfc",prop:"basalt",propA:"#2d3944",propB:"#487c86",
 },
 arid:{
  zenith:"#1b3a60",horizon:"#e0b07e",sunGlow:"#ffd49a",fog:"#ddb48c",
  base:"#b67746",drift:"#d6a168",vein:"#8c4a2e",rock:"#6a3a26",layer:"#c88b5a",high:"#dfd0b8",
  roughness:.95,aurora:0,cloudTint:"#faefe2",prop:"mesa",propA:"#8f4c30",propB:"#c48454",
 },
 frozen:{
  zenith:"#0b1a3d",horizon:"#9ec6e0",sunGlow:"#dff0ff",fog:"#a8cee6",
  base:"#cad8e4",drift:"#e6f0f8",vein:"#4c80ac",rock:"#2e3c4c",layer:"#647a90",high:"#f2f8ff",
  roughness:.76,aurora:1,cloudTint:"#e8f4fc",prop:"ice",propA:"#6ec0e8",propB:"#c8ecff",
 },
 highland:{
  zenith:"#161c46",horizon:"#96a0d2",sunGlow:"#ffe2c2",fog:"#9fa8d2",
  base:"#494b62",drift:"#69647c",vein:"#586678",rock:"#262632",layer:"#504e64",high:"#cfd6e4",
  roughness:.90,aurora:0,cloudTint:"#eaeaf8",prop:"crag",propA:"#2c2d3a",propB:"#585a72",
 },
};
export function surfaceBiome(sys){
 const p=worldProfile(sys),b=BIOMES[p.archetype]||BIOMES.temperate;
 return {archetype:p.archetype,...b,clouds:p.clouds.cover};
}

