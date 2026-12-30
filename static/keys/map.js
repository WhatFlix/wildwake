// Wildwake (docs/WILDWAKE.md): the maps.
//
// The radar at the bottom left is the ship's surroundings from above, turned so the way it points is up. It shows its
// system's star and world, bears, a storm run's gates and eye, a salvage's wreck (a bar along its length, with a dot for
// each sealed seam) and its loose pods, a raid's mothership (a broader bar, with an amber dot for each generator
// standing, the core's once its shield is down, and its turrets' bolts), a landing's beacon, an escort's jump ring and
// its freighters still flying, a recon's anomalies still to scan, and the systems the lanes lead to. On the ground it's the pilot's surroundings in the valley instead, in metres: the ship and its hatch, each
// cache still shut (cyan for a part, violet for paint), the buried cache once the scanner has found it (gold), and an
// amber ring where lightning is about to strike.
// Distances are on a square-root scale, so what's close spreads out and the rim is still the radar's range. Anything
// further sits on the rim, in its direction: the next gate, the eye, and each system a lane leads to, the chosen one
// brightest.
//
// The galaxy map, opened from the radar, is the whole galaxy from above with the way the ship came in at the top:
// every system, the lanes between them, where the ship is and which system is chosen. A tap or click there on a star a
// lane leads to chooses it.
//
// Both only read the run. Storms show as cyan rings whichever way a coin moved, and an uncharted system's ring is
// grey-violet, as in the 3D galaxy, so nothing here wears the gain or loss colours. The system the Hush have quietened
// has a pale pink diamond round it, and its name, till its shoal is done.
// The campaign (docs/WILDWAKE.md, "The campaign"): a world the Starherd hold flies a small sea-teal pennant above its
// star; one the Hush hold has a violet splinter of glass there; and one being fought over now has two crossed strokes
// in sand beside it. Each is a different shape as well as a different colour, and each is named.
const World=window.SebKeysWorld;
const TAU=Math.PI*2;
const INK={rim:"rgba(207,227,255,.22)",ring:"rgba(207,227,255,.08)",ship:"#f2f6ff",star:"#fff4e0",world:"rgba(170,200,235,.75)",
 bear:"#d9b28a",locked:"#5dff9a",part:"#7debe8",paint:"#b49cff",gate:"rgba(125,235,232,.45)",next:"#bff6ff",eye:"#e8f6ff",
 lane:"rgba(125,235,232,.16)",near:"rgba(125,235,232,.42)",chosen:"#bff6ff",storm:"#7debe8",lost:"#9a94b8",dot:"rgba(242,237,228,.85)",
 wreck:"rgba(217,207,184,.7)",seam:"#fff1d6",rare:"#f4f1e8",mother:"rgba(201,165,133,.72)",energy:"#ffc27a",core:"#ffd9a0",bolt:"#ffb35c",
 text:"rgba(242,237,228,.92)",muted:"rgba(207,200,187,.72)",buried:"#ffd76a",strike:"#ffb35c",ice:"#d6f1ff",cell:"#ff9ae0",hush:"#ffd0f2",held:"#5fe3f0",glass:"#b08cff",fought:"#ead9b2"};
// How far the radar sees, in the game's units: enough for a fight round a world and a salvage's pods; and on the
// ground, in metres, most of the valley's floor.
const RANGE=200,GROUND=160,DASH=[2.5,2],SOLID=[];

// A canvas drawn at the screen's own pixel density, at the size it shows (box, in CSS pixels).
function fit(canvas,box){
 const ratio=Math.min(window.devicePixelRatio||1,2),w=Math.max(1,Math.round(box.w*ratio)),h=Math.max(1,Math.round(box.h*ratio));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 const x=canvas.getContext("2d");x.setTransform(ratio,0,0,ratio,0,0);
 return {x,w:w/ratio,h:h/ratio};
}
const dot=(x,px,py,r,fill)=>{x.fillStyle=fill;x.beginPath();x.arc(px,py,r,0,TAU);x.fill();};
const ring=(x,px,py,r,stroke,width=1)=>{x.strokeStyle=stroke;x.lineWidth=width;x.beginPath();x.arc(px,py,r,0,TAU);x.stroke();};
// A cell lying in the valley, as a small diamond, so it reads apart from the caches' dots by its shape as well as its
// colour.
const diamond=(x,px,py,r,fill)=>{x.fillStyle=fill;x.beginPath();x.moveTo(px,py-r);x.lineTo(px+r,py);x.lineTo(px,py+r);x.lineTo(px-r,py);x.closePath();x.fill();};
// The ship as a small arrow, pointing along the given angle on the page (0 is up).
function arrow(x,px,py,angle,size,fill){
 x.save();x.translate(px,py);x.rotate(angle);x.fillStyle=fill;x.beginPath();
 x.moveTo(0,-size);x.lineTo(size*.72,size*.8);x.lineTo(0,size*.38);x.lineTo(-size*.72,size*.8);x.closePath();x.fill();x.restore();
}

export function createRadar(canvas){
 let seen={bears:0,pods:0,gates:0,eye:false,wreck:false,seams:0,mothership:false,generators:0,core:false,bolts:0,systems:0,target:false,beacon:false,
  ground:false,caches:0,craft:false,buried:false,rings:0,cells:0,convoy:0,anomalies:0},box={w:0,h:0};
 // Its size is read when the page lays it out, not every frame, so drawing it never makes the browser lay out the page.
 function measure(){box={w:canvas.clientWidth,h:canvas.clientHeight};}
 // Where a point is on the radar, from the ship: right is the ship's right, up the way it points. Height is left out.
 function draw(run,lockedId){
  const {x,w,h}=fit(canvas,box),cx=w/2,cy=h/2,R=Math.min(w,h)/2-6;
  x.clearRect(0,0,w,h);
  // Not drawn while it isn't shown: a hidden canvas has no size.
  if(R<=0)return seen;
  const f=run.state.fight;
  if(f&&f.kind==="land"&&f.phase!=="beacon")return valley(x,cx,cy,R,f);
  const g=run.state.flight,s=g.ship,sys=g.galaxy.systems[g.system],fx=Math.sin(s.yaw),fz=-Math.cos(s.yaw);
  // A point past the range sits on the rim, in its direction.
  const at=p=>{const dx=p.x-s.x,dz=p.z-s.z,ahead=dx*fx+dz*fz,right=dx*-fz+dz*fx,d=Math.hypot(ahead,right),u=d>0?R*Math.sqrt(Math.min(1,d/RANGE))/d:0;
   return {x:cx+right*u,y:cy-ahead*u,d,out:d>RANGE};};
  ring(x,cx,cy,R*.5,INK.ring);ring(x,cx,cy,R,INK.rim,1.2);
  seen={bears:0,pods:0,gates:0,eye:false,wreck:false,seams:0,mothership:false,generators:0,core:false,bolts:0,systems:0,target:false,beacon:false,
   ground:false,caches:0,craft:false,buried:false,rings:0,cells:0,convoy:0,anomalies:0};
  // The systems the lanes lead to, the chosen one brightest; while jumping, only where the ship is going.
  const chosen=g.jump?g.jump.to:g.target;
  for(const i of g.jump?[g.jump.to]:World.neighbours(g.galaxy,g.system)){
   const o=g.galaxy.systems[i],p=at(o),is=i===chosen;
   if(p.out){x.save();x.translate(p.x,p.y);x.rotate(Math.atan2(p.y-cy,p.x-cx));x.fillStyle=is?INK.chosen:INK.near;x.beginPath();
    x.moveTo(is?6:4.5,0);x.lineTo(-3,is?4.5:3.4);x.lineTo(-3,is?-4.5:-3.4);x.closePath();x.fill();x.restore();}
   else dot(x,p.x,p.y,is?3.6:2.6,is?INK.chosen:INK.near);
   seen.systems++;if(is)seen.target=true;
  }
  if(!g.jump){
   // The system's star and its world.
   const star=at(sys);if(!star.out)dot(x,star.x,star.y,3.4,INK.star);
   const wd=World.worldAt(sys),wp=at(wd);if(wp.d<=RANGE+wd.r)ring(x,wp.x,wp.y,Math.max(3,R*Math.sqrt(wd.r/RANGE)*.45),INK.world,1.4);
   if(f&&f.kind==="storm"){
    f.gates.forEach((gate,i)=>{if(i<f.gate)return;const next=i===f.gate,p=at(gate);
     if(!next&&p.out)return;ring(x,p.x,p.y,next?4:2.6,next?INK.next:INK.gate,next?1.6:1);seen.gates++;});
    if(f.gate>=f.gates.length){const p=at(f.eye);dot(x,p.x,p.y,3.2,INK.eye);ring(x,p.x,p.y,5.5,INK.eye,1);seen.eye=true;}
   }
   if(f&&f.kind==="salvage"){
    // Past the range, the wreck is a dot on the rim, in its direction.
    const w=f.wreck,half=w.length/2,a=at({x:w.x-w.ax.x*half,z:w.z-w.ax.z*half}),b=at({x:w.x+w.ax.x*half,z:w.z+w.ax.z*half}),c=at(w);
    if(c.out)dot(x,c.x,c.y,2.6,INK.wreck);
    else{x.strokeStyle=INK.wreck;x.lineWidth=3;x.lineCap="round";x.beginPath();x.moveTo(a.x,a.y);x.lineTo(b.x,b.y);x.stroke();}
    seen.wreck=true;
    if(!c.out)for(const seam of f.seams){if(seam.cracked)continue;const p=at(seam);dot(x,p.x,p.y,1.7,INK.seam);seen.seams++;}
    for(const pod of f.pods){if(pod.got||pod.lost||pod.carried!==null)continue;const p=at(pod);if(p.out)continue;
     dot(x,p.x,p.y,pod.rare?2.9:2.4,pod.rare?INK.rare:pod.kind==="part"?INK.part:INK.paint);seen.pods++;}
   }
   if(f&&f.kind==="land"){const p=at(f.beacon);ring(x,p.x,p.y,p.out?3:4.5,INK.next,1.6);seen.beacon=true;}
   // An escort's jump ring, and a dot for each freighter still flying; a recon's anomalies, each a ring till scanned.
   if(f&&f.kind==="escort"){const g=at(f.convoy.ring);ring(x,g.x,g.y,g.out?3:4.5,INK.next,1.6);seen.gates++;
    for(const s of f.ships){if(s.lost||s.through)continue;const p=at(s);if(p.out)continue;dot(x,p.x,p.y,2.4,INK.seam);seen.convoy++;}}
   if(f&&f.kind==="recon")for(const a of f.anomalies){if(a.done)continue;const p=at(a);ring(x,p.x,p.y,p.out?2.6:4,INK.paint,1.4);seen.anomalies++;}
   if(f&&f.kind==="raid"){
    // The mothership, as the wreck is but broader; past the range, a dot on the rim.
    const m=f.mothership,half=m.length/2,a=at({x:m.x-m.ax.x*half,z:m.z-m.ax.z*half}),b=at({x:m.x+m.ax.x*half,z:m.z+m.ax.z*half}),c=at(m);
    if(c.out)dot(x,c.x,c.y,3.2,INK.mother);
    else{x.strokeStyle=INK.mother;x.lineWidth=5;x.lineCap="round";x.beginPath();x.moveTo(a.x,a.y);x.lineTo(b.x,b.y);x.stroke();}
    seen.mothership=true;
    if(!c.out&&!f.escape)for(const t of f.targets){
     const open=t.kind==="core"&&f.down>=f.generators&&!t.down;if(!(t.kind==="generator"&&!t.down)&&!open)continue;
     const p=at(t);dot(x,p.x,p.y,open?2.6:1.9,open?INK.core:INK.energy);if(open)seen.core=true;else seen.generators++;
    }
    for(const o of f.bolts){const p=at(o);if(p.out)continue;dot(x,p.x,p.y,1.5,INK.bolt);seen.bolts++;}
   }
   if(f)for(const b of f.bears){const p=at(b);if(p.out)continue;const lock=b.id===lockedId;
    dot(x,p.x,p.y,lock?3:2.4,lock?INK.locked:INK.bear);if(lock)ring(x,p.x,p.y,5.5,INK.locked,1.2);seen.bears++;}
  }
  arrow(x,cx,cy,0,6,INK.ship);
  return seen;
 }
 // On the ground: from the pilot, or from the ship while the pilot is in it, turned so the way they face is up.
 function valley(x,cx,cy,R,f){
  const w=f.phase==="ground"?f.walker:null,o=w||f.pad,yaw=o.yaw,fx=Math.sin(yaw),fz=-Math.cos(yaw);
  // The shortest way round the world from the pilot (static/keys/ground.js), as the compass reads it.
  const wrap=globalThis.SebKeysGround?.wrap||(v=>v);
  const at=p=>{const dx=wrap(p.x-o.x),dz=wrap(p.z-o.z),ahead=dx*fx+dz*fz,right=dx*-fz+dz*fx,d=Math.hypot(ahead,right),u=d>0?R*Math.sqrt(Math.min(1,d/GROUND))/d:0;
   return {x:cx+right*u,y:cy-ahead*u,d,out:d>GROUND};};
  ring(x,cx,cy,R*.5,INK.ring);ring(x,cx,cy,R,INK.rim,1.2);
  seen={bears:0,pods:0,gates:0,eye:false,wreck:false,seams:0,mothership:false,generators:0,core:false,bolts:0,systems:0,target:false,beacon:false,
   ground:true,caches:0,craft:false,buried:false,rings:0,cells:0,convoy:0,anomalies:0};
  // The ship, as a bar along its length; past the range, a dot on the rim.
  const a=at({x:f.pad.x+Math.sin(f.pad.yaw)*6,z:f.pad.z-Math.cos(f.pad.yaw)*6}),b=at({x:f.pad.x-Math.sin(f.pad.yaw)*6,z:f.pad.z+Math.cos(f.pad.yaw)*6}),c=at(f.pad);
  if(c.out)dot(x,c.x,c.y,3,INK.ship);
  else{x.strokeStyle=INK.ship;x.lineWidth=4;x.lineCap="round";x.beginPath();x.moveTo(a.x,a.y);x.lineTo(b.x,b.y);x.stroke();}
  seen.craft=true;
  // The hatch, where the pilot climbs aboard.
  const h=at(f.pad.hatch);if(!h.out)dot(x,h.x,h.y,2,INK.chosen);
  for(const k of f.caches){if(k.open)continue;const p=at(k);dot(x,p.x,p.y,p.out?2.4:3,k.kind==="part"?INK.part:INK.paint);seen.caches++;}
  if(f.buried.seen&&!f.buried.open){const p=at(f.buried);dot(x,p.x,p.y,p.out?2.4:3.4,INK.buried);seen.buried=true;}
  for(const c of f.cells||[]){if(c.taken)continue;const p=at(c);diamond(x,p.x,p.y,p.out?2.6:3.6,INK.cell);seen.cells++;}
  // Where lightning is about to strike, a ring as wide as its reach, so the pilot can see which way out is quickest.
  for(const bolt of f.strikes){if(bolt.struck)continue;const p=at(bolt);if(p.out)continue;
   const u=p.d>0?Math.hypot(p.x-cx,p.y-cy)/p.d:R/GROUND;ring(x,p.x,p.y,Math.max(3,bolt.r*u),INK.strike,1.4);seen.rings++;}
  // Where a Polar's ice is about to land: the same, in dashes and pale blue.
  if(f.pack&&f.pack.lobs)for(const l of f.pack.lobs){if(l.struck)continue;const p=at(l);if(p.out)continue;
   const u=p.d>0?Math.hypot(p.x-cx,p.y-cy)/p.d:R/GROUND;x.setLineDash(DASH);ring(x,p.x,p.y,Math.max(4,l.r*u),INK.ice,1.6);x.setLineDash(SOLID);}
  // Bears on foot coming at the pilot, as they show in space; the one the cutter's beam is on, locked.
  const held=w&&w.cut?w.cut.id:null;
  for(const b of f.pack?f.pack.bears:[]){const p=at(b),lock=b.id===held;dot(x,p.x,p.y,p.out?2.4:lock?3.4:3,lock?INK.locked:INK.bear);
   // One rearing up, charging or about to throw has a ring round it.
   if(lock&&!p.out)ring(x,p.x,p.y,5.5,INK.locked,1.2);else if(b.phase==="rear"||b.phase==="charge"||b.phase==="wind")ring(x,p.x,p.y,5.5,INK.strike,1.6);seen.bears++;}
  if(w)arrow(x,cx,cy,0,6,INK.dot);
  return seen;
 }
 return {draw,measure,get seen(){return seen;},RANGE,GROUND};
}

export function createGalaxyMap(canvas){
 let placed=[],shown={systems:0,labels:0};
 // The whole galaxy from above, north up: the way the ship faced at the start of a run is up.
 function draw(run){
  const {x,w,h}=fit(canvas,{w:canvas.clientWidth,h:canvas.clientHeight}),g=run.state.flight,systems=g.galaxy.systems,pad=28;
  x.clearRect(0,0,w,h);
  if(w<=pad*2||h<=pad*2)return shown;
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const o of systems){minX=Math.min(minX,o.x);maxX=Math.max(maxX,o.x);minZ=Math.min(minZ,o.z);maxZ=Math.max(maxZ,o.z);}
  const k=Math.min((w-pad*2)/Math.max(1,maxX-minX),(h-pad*2)/Math.max(1,maxZ-minZ)),ox=(w-(maxX-minX)*k)/2,oz=(h-(maxZ-minZ)*k)/2;
  const at=p=>({x:ox+(p.x-minX)*k,y:oz+(p.z-minZ)*k});
  const near=new Set(g.jump?[]:World.neighbours(g.galaxy,g.system)),chosen=g.jump?g.jump.to:g.target,quiet=run.quiet();
  for(const [a,b] of g.galaxy.lanes){
   const p=at(systems[a]),q=at(systems[b]),from=a===g.system||b===g.system,to=from&&(a===chosen||b===chosen);
   x.strokeStyle=to?INK.chosen:from?INK.near:INK.lane;x.lineWidth=to?2:from?1.4:1;x.beginPath();x.moveTo(p.x,p.y);x.lineTo(q.x,q.y);x.stroke();
  }
  const camp=typeof run.campaign==="function"?run.campaign():{held:[],lost:[],contested:[]},held=new Set(camp.held),lost=new Set(camp.lost),fought=new Set(camp.contested);
  shown={systems:systems.length,labels:0,names:[],quiet,held:[...held],lost:[...lost],contested:[...fought]};
  placed=systems.map((o,i)=>{
   const p=at(o),r=1.6+o.star.size*.22;
   if(!o.port&&o.storm&&o.storm.level>0){x.globalAlpha=.25+.15*o.storm.level;ring(x,p.x,p.y,r+3+o.storm.level,INK.storm,1.2);x.globalAlpha=1;}
   else if(o.uncharted&&!o.port)ring(x,p.x,p.y,r+3.5,INK.lost,1.2);
   dot(x,p.x,p.y,r,i===g.system?INK.ship:INK.dot);
   if(i===chosen)ring(x,p.x,p.y,r+7,INK.chosen,1.6);
   if(i===quiet){const d=r+9;x.strokeStyle=INK.hush;x.lineWidth=1.8;x.beginPath();x.moveTo(p.x,p.y-d);x.lineTo(p.x+d,p.y);x.lineTo(p.x,p.y+d);x.lineTo(p.x-d,p.y);x.closePath();x.stroke();}
   // The campaign's marks, above and beside the star, clear of its rings.
   if(held.has(i)){const y=p.y-r-7;x.strokeStyle=INK.held;x.fillStyle=INK.held;x.lineWidth=1.4;x.beginPath();x.moveTo(p.x,p.y-r-2);x.lineTo(p.x,y-7);x.stroke();
    x.beginPath();x.moveTo(p.x,y-7);x.lineTo(p.x+8,y-4);x.lineTo(p.x,y-1);x.closePath();x.fill();}
   if(lost.has(i)){const y=p.y-r-9;x.fillStyle=INK.glass;x.beginPath();x.moveTo(p.x,y-7);x.lineTo(p.x+3.5,y);x.lineTo(p.x,y+5);x.lineTo(p.x-3.5,y);x.closePath();x.fill();}
   if(fought.has(i)){const cx=p.x-r-9,cy=p.y;x.strokeStyle=INK.fought;x.lineWidth=1.8;x.beginPath();x.moveTo(cx-4,cy-4);x.lineTo(cx+4,cy+4);x.moveTo(cx+4,cy-4);x.lineTo(cx-4,cy+4);x.stroke();}
   return {i,x:p.x,y:p.y,mark:r};
  });
  // Names for where the ship is, the systems the lanes lead to and the one chosen; the rest go unnamed so the map reads.
  // A name that would run off the right edge goes on the star's left.
  x.font="600 12px "+(getComputedStyle(canvas).fontFamily||"system-ui, sans-serif");x.textBaseline="middle";
  for(const {i,x:px,y:py,mark} of placed){
   if(i!==g.system&&!near.has(i)&&i!==chosen&&i!==quiet&&!held.has(i)&&!lost.has(i)&&!fought.has(i))continue;
   const name=systems[i].coin.name,gap=i===quiet?mark+12:9,left=px+gap+x.measureText(name).width>w-4;
   x.textAlign=left?"right":"left";x.fillStyle=i===chosen?INK.chosen:i===g.system?INK.text:INK.muted;x.fillText(name,left?px-gap:px+gap,py);shown.labels++;
   // For the page's tests: how far the name starts from the edge of its star's mark.
   shown.names.push({i,clear:gap-mark});
  }
  x.textAlign="left";
  // The ship, pointing the way it faces.
  const s=at(g.ship);arrow(x,s.x,s.y,g.ship.yaw,7,INK.ship);
  return shown;
 }
 // The system a lane leads to that a tap at (px, py) on the map is on, if any.
 function pick(run,px,py){
  const g=run.state.flight,near=new Set(g.jump?[]:World.neighbours(g.galaxy,g.system));let best=null,most=22;
  for(const p of placed){if(!near.has(p.i))continue;const d=Math.hypot(p.x-px,p.y-py);if(d<most){most=d;best=p.i;}}
  return best;
 }
 // Where a system is on the map, for the page's tests.
 function where(i){const p=placed.find(q=>q.i===i);return p?{x:p.x,y:p.y}:null;}
 return {draw,pick,where,get shown(){return shown;}};
}
