// No Man's Keys (working title; docs/NO_MANS_KEYS.md, "Your carrier"): the carrier's hangar deck, on foot. Docked, the
// pilot climbs out of the Taurus and walks about the deck it's parked on: a long hall with the bay open at one end to
// space, held shut by its field, a workbench against one wall and the logbook's terminal against the other. Pure, in
// metres, and it reads and sends nothing. The deck is the same on every carrier for now; making it the pilot's own comes
// next.
//
// The pilot walks as on the ground (static/keys/ground.js) but on a level floor, with no jets indoors: the walls, the
// bay's field, the ship's hull and the stations stop the pilot. Facing a station in reach, Fire uses it. Standing at the
// ship's hatch, Board (its own button, never Fire) climbs aboard.
(function(root){
"use strict";
const Ground=typeof module!=="undefined"?require("./ground.js"):root.SebKeysGround;
const WALK=Ground.WALK,PAD=Ground.PAD;
// The deck: this wide across and this long, its floor at 0 and its roof this high. The bay is the end the ship's nose
// faces, open this wide and this high to space, with its field this far in from the end, where the pilot is stopped.
const DECK={width:28,length:40,height:9,bay:{width:16,height:6.5,field:.6}};
// The Taurus parked on the deck, its nose to the bay, its middle this far back from the deck's middle.
const PARK={z:4};
// The stations: where each stands against its wall, how big it is (solid, round about its middle), which way it faces,
// and what it is. Fire uses one this near, round in front of where the pilot faces.
const STATIONS=[
 {id:"workbench",name:"Workbench",x:12.4,z:6,r:1.3,yaw:-Math.PI/2,solid:true},
 {id:"logbook",name:"Logbook",x:-12.6,z:10,r:.9,yaw:Math.PI/2,solid:true},
 {id:"bay",name:"Bay window",x:0,z:-DECK.length/2+DECK.bay.field,r:0,yaw:0,solid:false},
 // The carrier's console, against the back wall behind the ship's tail: where the carrier is named, painted and built on
 // (static/keys/carrier.js).
 {id:"console",name:"Carrier console",x:0,z:DECK.length/2-1.4,r:.9,yaw:0,solid:true},
];
// The rooms' doorways, set into the side walls towards the bay, one for each room the carrier can have built
// (static/keys/carrier.js), in its order: a doorway is a station once its room is built, and isn't solid. They sit
// between the wall's ribs, which stand every four metres.
const DOORS=[
 {id:"medbay",x:-DECK.width/2+.6,z:-6,yaw:-Math.PI/2},
 {id:"workshop",x:DECK.width/2-.6,z:-6,yaw:Math.PI/2},
 {id:"quarters",x:-DECK.width/2+.6,z:-14,yaw:-Math.PI/2},
 {id:"garden",x:DECK.width/2-.6,z:-14,yaw:Math.PI/2},
].map(d=>({...d,name:d.id,r:0,solid:false,room:true}));
const USE={reach:3.2,cone:.75};
// Each room built is a place beyond its doorway (docs/NO_MANS_KEYS.md, "Wildwake, milestone 3: life aboard"): a box this
// deep out from the deck's wall (which is this thick), this long along it, centred on its doorway, and this high. The
// doorway is open this far either side of its middle, inside its frame. In each room, against its far wall, stands its
// station, and along one side its furniture, solid as the stations are.
const ROOM={depth:8,span:7,wall:.4,door:1.275,height:4};
const KIT={
 medbay:{station:{id:"scanner",name:"Suit scanner"},thing:"bed"},
 workshop:{station:{id:"fabricator",name:"Fabricator"},thing:"rack"},
 quarters:{station:{id:"bunk",name:"Your bunk"},thing:"bunks"},
 garden:{station:{id:"galley",name:"Galley"},thing:"beds"},
};
// A room's box (how far out from the deck's middle it runs, |x| from inner to outer, and along z), its station and its
// furniture (a box, x and z its middle, w and d its size across and along), all where they stand on the carrier.
const ROOMS=DOORS.map(d=>{
 const side=Math.sign(d.x),inner=DECK.width/2+ROOM.wall,outer=inner+ROOM.depth,at=(u,v)=>({x:side*(inner+u),z:d.z+v}),kit=KIT[d.id];
 // The station's middle is a little further out than the pilot's middle can go, so it only ever pushes the pilot back
 // into the room; the furniture stands flush against the side wall.
 const st={...kit.station,...at(ROOM.depth-WALK.r+.05,0),r:.9,yaw:-side*Math.PI/2,solid:true,inRoom:d.id};
 const mid=at(ROOM.depth/2+.5,ROOM.span/2-.55);
 return {id:d.id,side,door:{x:d.x,z:d.z},inner,outer,z0:d.z-ROOM.span/2,z1:d.z+ROOM.span/2,station:st,thing:{kind:kit.thing,x:mid.x,z:mid.z,w:4,d:1.1}};
});
const built=rooms=>Array.isArray(rooms)?ROOMS.filter(m=>rooms.includes(m.id)):[];
// Which room the pilot is in, by where they stand: null on the deck (and in a doorway, which is the deck's wall).
function roomAt(x,z,rooms){
 if(Math.abs(x)<=DECK.width/2+ROOM.wall)return null;
 const m=built(rooms).find(m=>Math.sign(x)===m.side&&z>=m.z0&&z<=m.z1);return m?m.id:null;
}
// The Taurus as the ground's rules see a ship on its pad, parked with its nose towards the bay (towards -z).
function padOf(){
 const x=0,z=PARK.z,f={x:0,z:-1},left={x:-1,z:0},at=(along,side)=>({x:f.x*along+left.x*side,z:f.z*along+left.z*side});
 const h=at(PAD.hatch.along,PAD.hatch.side);
 return {x,y:0,z,yaw:0,hatch:{x:x+h.x,z:z+h.z},hull:{a:at(PAD.hull.from,0),b:at(PAD.hull.to,0),r:PAD.hull.r}};
}
const PADDED=padOf();
// Where the walls and the bay's field stop the pilot.
const BOUNDS={x:DECK.width/2-WALK.r,front:-DECK.length/2+DECK.bay.field+WALK.r,back:DECK.length/2-WALK.r};
// Where the pilot can stand, as boxes [least x, most x, least z, most z] the pilot's middle keeps within: the deck, and
// for each room built its doorway and its floor. The doorway overlaps both, so a step goes from one to the other.
function floors(rooms){
 const out=[[-BOUNDS.x,BOUNDS.x,BOUNDS.front,BOUNDS.back]],r=WALK.r;
 for(const m of built(rooms)){
  const a=m.side*(BOUNDS.x-.1),b=m.side*(m.inner+r+.1),c=m.side*(m.inner+r),e=m.side*(m.outer-r);
  out.push([Math.min(a,b),Math.max(a,b),m.door.z-ROOM.door+r,m.door.z+ROOM.door-r]);
  out.push([Math.min(c,e),Math.max(c,e),m.z0+r,m.z1-r]);
 }
 return out;
}
// The pilot, stepping down by the hatch and facing away from the ship, as on the ground.
function walker(){return {...Ground.walker(PADDED),y:0,fuel:0,room:null};}
const amount=v=>typeof v==="number"&&Number.isFinite(v)?Math.max(-1,Math.min(1,v)):0;
// One step on the deck: the pilot turns and looks, and walks, or backs away, at a speed the step eases towards; the ship,
// the stations, the walls and the bay's field stop the pilot. Boost does nothing indoors. Through the doorway of a room
// built (rooms, the ids of those built) the pilot walks into it, and its walls and furniture stop them there. Returns the
// footsteps, and {kind:"entered",room} or {kind:"left",room} on walking into or out of a room. The crew aboard
// (crew, from static/keys/crew.js) stop the pilot too.
function walk(w,input={},dt,rooms=[],crew=[]){
 dt=Math.max(0,Math.min(.05,Number.isFinite(dt)?dt:0));const events=[];
 const turnBy=Number.isFinite(input.turnBy)?input.turnBy:0,climbBy=Number.isFinite(input.climbBy)?input.climbBy:0;
 w.yaw+=((input.right?1:0)-(input.left?1:0))*WALK.turn*dt+turnBy;
 w.pitch=Math.max(-WALK.pitchMost,Math.min(WALK.pitchMost,w.pitch+((input.up?1:0)-(input.down?1:0))*WALK.look*dt+climbBy));
 w.jetting=false;
 const stick=input.stick&&typeof input.stick==="object"?input.stick:{};
 let ahead=(input.thrust?1:input.brake?-1:0)+amount(stick.y),aside=amount(stick.x);
 const most=Math.hypot(ahead,aside);if(most>1){ahead/=most;aside/=most;}
 const want=ahead>=0?ahead*WALK.speed:ahead*WALK.back,step=aside*WALK.side;
 const fx=Math.sin(w.yaw),fz=-Math.cos(w.yaw),rx=Math.cos(w.yaw),rz=Math.sin(w.yaw);
 const k=WALK.grip,e=Math.exp(-k*dt),ease=(1-e)/k,tx=fx*want+rx*step,tz=fz*want+rz*step;
 const dx=tx*dt+(w.vx-tx)*ease,dz=tz*dt+(w.vz-tz)*ease;w.vx=tx+(w.vx-tx)*e;w.vz=tz+(w.vz-tz)*e;
 let nx=w.x+dx,nz=w.z+dz;
 const push=(cx,cz,r)=>{const ox=nx-cx,oz=nz-cz,d=Math.hypot(ox,oz),near=r+WALK.r;if(d>=near)return;
  const ux=d>1e-6?ox/d:1,uz=d>1e-6?oz/d:0;nx=cx+ux*near;nz=cz+uz*near;const into=w.vx*ux+w.vz*uz;if(into<0){w.vx-=into*ux;w.vz-=into*uz;}};
 {const p=Ground.hullPoint(PADDED,nx,nz);push(p.x,p.z,PADDED.hull.r);}
 for(const s of STATIONS)if(s.solid)push(s.x,s.z,s.r);
 const open=built(rooms),ids=open.map(m=>m.id);
 // Kept on the floor: the nearest point of the nearest floor, the deck or a room built or its doorway.
 const keep=()=>{let bx=nx,bz=nz,least=Infinity;
  for(const [x0,x1,z0,z1] of floors(ids)){const cx=Math.max(x0,Math.min(x1,nx)),cz=Math.max(z0,Math.min(z1,nz)),d=Math.hypot(cx-nx,cz-nz);if(d<least){least=d;bx=cx;bz=cz;}if(d===0)break;}
  if(bx!==nx&&w.vx*(nx-bx)>0)w.vx=0;if(bz!==nz&&w.vz*(nz-bz)>0)w.vz=0;nx=bx;nz=bz;};
 for(const m of open)push(m.station.x,m.station.z,m.station.r);
 // The crew aboard (static/keys/crew.js) are solid where they stand.
 for(const c of Array.isArray(crew)?crew:[])if(c&&c.solid!==false&&Number.isFinite(c.x)&&Number.isFinite(c.z))push(c.x,c.z,Number.isFinite(c.r)?c.r:.4);
 // On the floor first, so the furniture is judged from where the pilot can be: a step into its corner by the wall then
 // leaves by the near side, never by a jump to the far one.
 keep();
 for(const m of open){
  // Out of the furniture's box by the shortest way that leaves the pilot on the room's floor (never into its wall).
  const t=m.thing,hx=t.w/2+WALK.r,hz=t.d/2+WALK.r,ox=nx-t.x,oz=nz-t.z;
  if(Math.abs(ox)<hx&&Math.abs(oz)<hz){
   const r=WALK.r,lo=Math.min(m.side*(m.inner+r),m.side*(m.outer-r)),hi=Math.max(m.side*(m.inner+r),m.side*(m.outer-r));
   const ways=[[t.x+hx,nz,hx-ox],[t.x-hx,nz,hx+ox],[nx,t.z+hz,hz-oz],[nx,t.z-hz,hz+oz]].filter(([x,z])=>x>=lo&&x<=hi&&z>=m.z0+r&&z<=m.z1-r).sort((a,b)=>a[2]-b[2]);
   if(ways.length){const [x,z]=ways[0];if(x!==nx&&w.vx*(x-nx)<0)w.vx=0;if(z!==nz&&w.vz*(z-nz)<0)w.vz=0;nx=x;nz=z;}
  }
 }
 keep();
 const moved=Math.hypot(nx-w.x,nz-w.z);w.x=nx;w.z=nz;w.y=0;w.vy=0;w.ground=true;
 w.walked+=moved;while(w.walked>=WALK.stride){w.walked-=WALK.stride;events.push({kind:"footstep"});}
 if(!w.away&&Ground.gap(PADDED,w)>PAD.away)w.away=true;
 const room=roomAt(w.x,w.z,rooms),was=w.room||null;
 if(room!==was){if(was)events.push({kind:"left",room:was});if(room)events.push({kind:"entered",room});w.room=room;}
 return events;
}
// The station Fire would use: the nearest in reach, round in front of where the pilot faces. Null with none.
// The rooms built are stations too, at their doorways, and so are the stations in them.
function facing(w,rooms=[],crew=[]){
 let best=null,near=Infinity;
 // A doorway is a station from the deck, not from inside its room, where it would say to walk through.
 const inside=roomAt(w.x,w.z,rooms)!==null;
 const list=[...(Array.isArray(rooms)&&rooms.length?[...STATIONS,...(inside?[]:DOORS.filter(d=>rooms.includes(d.id))),...built(rooms).map(m=>m.station)]:STATIONS),
  // The crew aboard, who talk when faced (static/keys/crew.js): only those on the same floor as the pilot (the deck, or the
  // same room), never through a wall.
  ...(Array.isArray(crew)?crew.filter(c=>c&&Number.isFinite(c.x)&&Number.isFinite(c.z)&&roomAt(c.x,c.z,rooms)===roomAt(w.x,w.z,rooms)):[])];
 for(const s of list){
  const dx=s.x-w.x,dz=s.z-w.z,d=Math.hypot(dx,dz)-s.r;if(d>USE.reach)continue;
  const off=Math.atan2(dx,-dz)-w.yaw,turn=Math.abs(Math.atan2(Math.sin(off),Math.cos(off)));
  if(turn>USE.cone)continue;if(d<near){near=d;best=s;}
 }
 return best;
}
// How near the hatch the pilot stands to climb aboard with Board (Seb, 13 November: a button to get in, not walking
// into the hatch, and not Fire): a little more than the ground's own reach, so it's easy to stand in.
const HATCH={reach:PAD.board+1.2};
function atHatch(w){return !!w&&Math.hypot(w.x-PADDED.hatch.x,w.z-PADDED.hatch.z)<=HATCH.reach;}
const api={DECK,PARK,STATIONS,DOORS,USE,BOUNDS,ROOM,ROOMS,roomAt,floors,pad:()=>({...PADDED,hatch:{...PADDED.hatch},hull:{...PADDED.hull}}),walker,walk,facing,HATCH,atHatch};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysDeck=api;
})(typeof window!=="undefined"?window:globalThis);
