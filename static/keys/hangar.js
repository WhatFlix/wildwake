(function(root){
"use strict";
const A=typeof module!=="undefined"?require("./armoury.js"):root.SebKeysArmoury;
const Kit=typeof module!=="undefined"?require("./kit.js"):root.SebKeysKit;
// No Man's Keys (docs/NO_MANS_KEYS.md, "The hangar"): the shipwright. A ship is a design: a shape for each slot (hull,
// wings, engines, nose and fins), each shape tuned by its sliders, and its paint, any colour at all with a finish and
// a pattern. That's thousands of shapes before a slider moves and millions of colours, so near enough endless.
//
// It's looks only: every design flies the same. Pure, with no drawing and nothing sent anywhere; static/keys/
// shipwright.js draws a design and static/keys/page.js keeps the hangar on this device.
//
// - A design is a short code to share ("KEYS1-…"). Any code decodes to a valid ship or to nothing, never to a broken
//   one: every number is clamped to its range and every choice to its list, and a code mistyped fails its check.
// - The parts and paint a run brings home are banked in the hangar, and unlock more shapes, finishes and patterns.
//   They're worth nothing anywhere else: they're never bought, sold or sent, and they stay on this device.
// - The Taurus, Seb's ship, is the design every hangar starts with.
// - The armoury is here too: the weapon fitted (static/keys/armoury.js), its frames unlocked with parts like a shape.
//   Every weapon is as strong as the Taurus's laser, so a frame changes how a run plays, never what a score is worth.

// The slots, in the order they're drawn and coded: each has its shapes, the first few free and the rest unlocked with
// parts, and its sliders, each a number in a range, kept in a code as one byte.
const SLOTS={
 hull:{label:"Hull",shapes:["dart","wedge","needle","manta","keel","orb"],free:3,
  sliders:{length:[.75,1.4,"Length"],width:[.7,1.5,"Width"],height:[.7,1.4,"Height"]}},
 wings:{label:"Wings",shapes:["swept","delta","forward","box","ring","twin","bat","none"],free:3,
  sliders:{span:[.6,1.6,"Span"],sweep:[-.5,1,"Sweep"],dihedral:[-.4,.6,"Tilt"],chord:[.6,1.5,"Depth"]}},
 engines:{label:"Engines",shapes:["pods","rings","block","vector"],free:2,
  sliders:{count:[1,4,"How many",1],size:[.7,1.4,"Size"],spread:[.6,1.5,"Spread"]}},
 nose:{label:"Nose",shapes:["horns","spike","blades","ram","antenna","none"],free:3,
  sliders:{length:[.5,1.6,"Length"],angle:[-.5,.8,"Angle"]}},
 fins:{label:"Fins",shapes:["none","single","twin","tri"],free:2,
  sliders:{height:[.4,1.6,"Height"],rake:[-.3,.8,"Rake"]}}
};
const ORDER=["hull","wings","engines","nose","fins"];
// The paint: five colours, then a finish and a pattern, the first two of each free.
const COLOURS={primary:"Hull",secondary:"Panels",trim:"Trim",glow:"Engine glow",canopy:"Canopy"};
const FINISHES=["gloss","matte","metal","pearl","chrome"],PATTERNS=["none","stripe","twin","chevron","split","checker","flame","dots"];
const FREE_PAINT=2;
// What an unlock costs: a shape takes parts, more the further down its list; a finish or a pattern takes paint.
// Provisional numbers, till Gemini's tables come in.
const COST={shape:i=>2+i,paint:i=>1+i};
// The armoury's frames, in order: single and twin free, the rest unlocked with parts.
const FREE_FRAMES=2;

// The Taurus: graphite and ivory with a cyan glow, a dart hull, swept wings, twin pods and its horns.
const TAURUS={name:"Taurus",
 hull:{shape:"dart",length:1,width:1,height:1},
 wings:{shape:"swept",span:1,sweep:.5,dihedral:0,chord:1},
 engines:{shape:"pods",count:2,size:1,spread:1},
 nose:{shape:"horns",length:1,angle:.15},
 fins:{shape:"none",height:1,rake:.2},
 paint:{primary:"#2a2e35",secondary:"#a99e86",trim:"#1b1e23",glow:"#6ee6ff",canopy:"#8ce2f0",finish:"gloss",pattern:"none"}};

const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const HEX=/^#[0-9a-f]{6}$/i;
// A design made whole: anything missing or out of range is the Taurus's, or clamped into range.
function tidy(d){
 const out={name:cleanName(d&&d.name)||TAURUS.name};
 for(const slot of ORDER){
  const def=SLOTS[slot],given=d&&typeof d[slot]==="object"&&d[slot]?d[slot]:{},t=TAURUS[slot],part={};
  part.shape=def.shapes.includes(given.shape)?given.shape:t.shape;
  for(const [k,[lo,hi,,step]] of Object.entries(def.sliders)){
   const v=Number.isFinite(given[k])?clamp(given[k],lo,hi):t[k];part[k]=step?Math.round(v):v;
  }
  out[slot]=part;
 }
 const p=d&&typeof d.paint==="object"&&d.paint?d.paint:{};out.paint={};
 for(const k of Object.keys(COLOURS))out.paint[k]=HEX.test(p[k]||"")?p[k].toLowerCase():TAURUS.paint[k];
 out.paint.finish=FINISHES.includes(p.finish)?p.finish:TAURUS.paint.finish;
 out.paint.pattern=PATTERNS.includes(p.pattern)?p.pattern:TAURUS.paint.pattern;
 return out;
}
// A ship's name: up to 20 letters, digits, spaces and a little punctuation, so it's safe to show anywhere.
function cleanName(name){
 return String(name??"").replace(/[^A-Za-z0-9 '\-.]/g,"").replace(/\s+/g," ").trim().slice(0,20);
}

// A design as bytes, and back: each slider is one byte across its range, each choice its place in its list, each
// colour three bytes, then the name. The last byte checks the rest.
function toBytes(d){
 const t=tidy(d),out=[1];
 for(const slot of ORDER){
  const def=SLOTS[slot];out.push(def.shapes.indexOf(t[slot].shape));
  for(const [k,[lo,hi]] of Object.entries(def.sliders))out.push(Math.round((t[slot][k]-lo)/(hi-lo)*255));
 }
 for(const k of Object.keys(COLOURS)){const h=t.paint[k];out.push(parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16));}
 out.push(FINISHES.indexOf(t.paint.finish),PATTERNS.indexOf(t.paint.pattern));
 const name=[...t.name].map(c=>c.charCodeAt(0));out.push(name.length,...name);
 out.push(check(out));
 return out;
}
function check(bytes){let h=0x811c9dc5;for(const b of bytes){h^=b;h=Math.imul(h,0x01000193)>>>0;}return h&255;}
function fromBytes(bytes){
 if(!Array.isArray(bytes)||bytes.length<2||bytes[0]!==1)return null;
 if(check(bytes.slice(0,-1))!==bytes[bytes.length-1])return null;
 let i=1;const next=()=>{if(i>=bytes.length-1)throw new Error("short");return bytes[i++];};
 try{
  const d={};
  for(const slot of ORDER){
   const def=SLOTS[slot];d[slot]={shape:def.shapes[next()%def.shapes.length]};
   for(const [k,[lo,hi]] of Object.entries(def.sliders))d[slot][k]=lo+next()/255*(hi-lo);
  }
  d.paint={};
  for(const k of Object.keys(COLOURS))d.paint[k]="#"+[next(),next(),next()].map(b=>b.toString(16).padStart(2,"0")).join("");
  d.paint.finish=FINISHES[next()%FINISHES.length];d.paint.pattern=PATTERNS[next()%PATTERNS.length];
  const n=next();let name="";for(let j=0;j<n;j++)name+=String.fromCharCode(next());
  if(i!==bytes.length-1)return null;
  d.name=name;return tidy(d);
 }catch(_){return null;}
}
// Crockford's base 32: letters and digits that can't be mistaken for each other, read in either case.
const B32="0123456789ABCDEFGHJKMNPQRSTVWXYZ";
function encode(d){
 let bits=0,value=0,out="";
 for(const b of toBytes(d)){value=(value<<8)|b;bits+=8;while(bits>=5){out+=B32[(value>>>(bits-5))&31];bits-=5;}value&=(1<<bits)-1;}
 if(bits)out+=B32[(value<<(5-bits))&31];
 return "KEYS1-"+out;
}
function decode(code){
 const text=String(code??"").trim().toUpperCase().replace(/^KEYS1-/,"").replace(/[\s-]/g,"").replace(/O/g,"0").replace(/[IL]/g,"1");
 if(!text||text.length>400||/[^0-9A-HJKMNP-TV-Z]/.test(text))return null;
 let bits=0,value=0;const bytes=[];
 for(const c of text){value=(value<<5)|B32.indexOf(c);bits+=5;if(bits>=8){bytes.push((value>>>(bits-8))&255);bits-=8;}value&=(1<<bits)-1;}
 return fromBytes(bytes);
}

// Every choice in the hangar, each with an id ("wings:ring", "finish:chrome"), and whether it's free.
function choices(){
 const out=[];
 for(const slot of ORDER)SLOTS[slot].shapes.forEach((shape,i)=>out.push({id:slot+":"+shape,slot,shape,free:i<SLOTS[slot].free,cost:{parts:i<SLOTS[slot].free?0:COST.shape(i)}}));
 FINISHES.forEach((f,i)=>out.push({id:"finish:"+f,slot:"finish",shape:f,free:i<FREE_PAINT,cost:{paint:i<FREE_PAINT?0:COST.paint(i)}}));
 PATTERNS.forEach((p,i)=>out.push({id:"pattern:"+p,slot:"pattern",shape:p,free:i<FREE_PAINT,cost:{paint:i<FREE_PAINT?0:COST.paint(i)}}));
 A.ORDER.forEach((f,i)=>out.push({id:"frame:"+f,slot:"frame",shape:f,name:A.FRAMES[f].name,free:i<FREE_FRAMES,cost:{parts:i<FREE_FRAMES?0:COST.shape(i+1)}}));
 return out;
}
const CHOICES=choices(),BY_ID=new Map(CHOICES.map(c=>[c.id,c]));
// How many different ships the hangar can build: every shape in every slot, each slider's 256 steps (an engine count's
// own few), every colour, finish and pattern. Names aside.
function combinations(){
 let n=1n;
 for(const slot of ORDER){const def=SLOTS[slot];n*=BigInt(def.shapes.length);
  for(const [lo,hi,,step] of Object.values(def.sliders))n*=BigInt(step?hi-lo+1:256);}
 return n*(256n**BigInt(3*Object.keys(COLOURS).length))*BigInt(FINISHES.length*PATTERNS.length);
}

// The hangar kept on this device: the parts and paint banked, what's unlocked, the saved designs and the one flown.
// Anything unreadable is left out, so a hangar that can't be read starts afresh rather than breaking the game.
const MOST_DESIGNS=24;
const MOST_SIDEARMS=12;
function fresh(){return {parts:0,paint:0,unlocked:[],designs:[],sidearms:[],flying:encode(TAURUS),weapon:A.encode(A.DEFAULT)};}
function read(text){
 let raw;try{raw=JSON.parse(text);}catch(_){return fresh();}
 if(!raw||typeof raw!=="object")return fresh();
 const whole=v=>Number.isSafeInteger(v)&&v>=0?v:0,h=fresh();
 h.parts=whole(raw.parts);h.paint=whole(raw.paint);
 h.unlocked=[...new Set((Array.isArray(raw.unlocked)?raw.unlocked:[]).filter(id=>BY_ID.has(id)&&!BY_ID.get(id).free))];
 h.designs=(Array.isArray(raw.designs)?raw.designs:[]).map(code=>decode(code)?encode(decode(code)):null).filter(Boolean).slice(0,MOST_DESIGNS);
 if(decode(raw.flying))h.flying=encode(decode(raw.flying));
 if(A.decode(raw.weapon))h.weapon=A.encode(A.decode(raw.weapon));
 h.sidearms=[...new Set((Array.isArray(raw.sidearms)?raw.sidearms:[]).slice(0,100).map(c=>Kit.decode(c)).filter(Boolean).map(Kit.encode))].slice(0,MOST_SIDEARMS);
 return h;
}
const write=h=>JSON.stringify({parts:h.parts,paint:h.paint,unlocked:h.unlocked,designs:h.designs,sidearms:h.sidearms||[],flying:h.flying,weapon:h.weapon});
// Blueprints share the existing hangar save key, including account backup/restore. A full rack never silently evicts
// a design. Saving a different name/version makes another blueprint; removal is an explicit player action.
function keepSidearm(h,d){const code=Kit.encode(d),list=h.sidearms||[];
 if(list.includes(code))return {hangar:h,error:null};
 return list.length>=MOST_SIDEARMS?{hangar:h,error:"full"}:{hangar:{...h,sidearms:[code,...list]},error:null};
}
function forgetSidearm(h,code){return {...h,sidearms:(h.sidearms||[]).filter(c=>c!==code)};}
// A run's hold banked in the hangar: what it brought home since it was last banked.
function bank(h,hold,since={parts:0,paint:0}){
 const p=Math.max(0,(hold&&hold.parts|0)-(since.parts|0)),q=Math.max(0,(hold&&hold.paint|0)-(since.paint|0));
 return {...h,parts:h.parts+p,paint:h.paint+q};
}
const owns=(h,id)=>{const c=BY_ID.get(id);return !!c&&(c.free||h.unlocked.includes(id));};
// Unlocking a choice spends its cost. Something already owned, unknown or not affordable changes nothing, and says why.
function unlock(h,id){
 const c=BY_ID.get(id);if(!c)return {hangar:h,error:"unknown"};
 if(owns(h,id))return {hangar:h,error:"owned"};
 const parts=c.cost.parts||0,paint=c.cost.paint||0;
 if(h.parts<parts||h.paint<paint)return {hangar:h,error:"short",needs:{parts:Math.max(0,parts-h.parts),paint:Math.max(0,paint-h.paint)}};
 return {hangar:{...h,parts:h.parts-parts,paint:h.paint-paint,unlocked:[...h.unlocked,id]},error:null};
}
// What a design uses that isn't unlocked yet: it can be looked at, but not flown, till they are.
function locked(h,d){
 const t=tidy(d),ids=[...ORDER.map(slot=>slot+":"+t[slot].shape),"finish:"+t.paint.finish,"pattern:"+t.paint.pattern];
 return ids.filter(id=>!owns(h,id)).map(id=>BY_ID.get(id));
}
// A design saved (the newest first, each once) or forgotten.
function keep(h,d){const code=encode(d);return {...h,designs:[code,...h.designs.filter(c=>c!==code)].slice(0,MOST_DESIGNS)};}
function forget(h,code){return {...h,designs:h.designs.filter(c=>c!==code)};}
// Flown from now on, if everything in it is unlocked.
function fly(h,d){return locked(h,d).length?{hangar:h,error:"locked"}:{hangar:{...h,flying:encode(d)},error:null};}
// A weapon's frame, if it isn't unlocked yet; and the weapon fitted from now on, once its frame is.
// The fabricator's frames aren't unlocked with parts: they're built aboard, and fly as the Single frame until they are.
function lockedWeapon(h,w){const id="frame:"+A.tidy(w).frame;return !BY_ID.has(id)||owns(h,id)?[]:[BY_ID.get(id)];}
function fit(h,w){return lockedWeapon(h,w).length?{hangar:h,error:"locked"}:{hangar:{...h,weapon:A.encode(w)},error:null};}
// The weapon fitted, as the fight flies it.
const weapon=h=>A.decode(h.weapon)||A.tidy(A.DEFAULT);

// A surprise: a ship at random, from a seeded source, using only what's unlocked, in colours that go together (one
// hue, its opposite and a neighbour, at different brightnesses).
function surprise(h,rand){
 const pick=list=>list[Math.floor(rand()*list.length)],d={name:pick(["Comet","Drift","Halo","Ember","Nova","Kestrel","Wisp","Vesper","Atlas","Lumen"])+" "+(1+Math.floor(rand()*99))};
 for(const slot of ORDER){
  const def=SLOTS[slot],shapes=def.shapes.filter(s=>owns(h,slot+":"+s));d[slot]={shape:pick(shapes)};
  for(const [k,[lo,hi,,step]] of Object.entries(def.sliders)){const v=lo+rand()*(hi-lo);d[slot][k]=step?Math.round(v):v;}
 }
 const hue=rand()*360,col=(dh,s,l)=>hsl((hue+dh+360)%360,s,l);
 d.paint={primary:col(0,.35+rand()*.4,.18+rand()*.25),secondary:col(180,.4,.55+rand()*.2),trim:col(30,.3,.12),glow:col(150+rand()*60,.9,.6),canopy:col(190,.6,.7),
  finish:pick(FINISHES.filter(f=>owns(h,"finish:"+f))),pattern:pick(PATTERNS.filter(p=>owns(h,"pattern:"+p)))};
 return tidy(d);
}
function hsl(h,s,l){
 const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1));
 return "#"+[f(0),f(8),f(4)].map(v=>Math.round(v*255).toString(16).padStart(2,"0")).join("");
}

const api={SLOTS,ORDER,COLOURS,FINISHES,PATTERNS,TAURUS,COST,MOST_DESIGNS,tidy,cleanName,encode,decode,toBytes,fromBytes,choices:()=>CHOICES,
 combinations,fresh,read,write,bank,owns,unlock,locked,keep,forget,fly,surprise,lockedWeapon,fit,weapon,FREE_FRAMES,MOST_SIDEARMS,keepSidearm,forgetSidearm};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysHangar=api;
})(typeof window!=="undefined"?window:globalThis);
