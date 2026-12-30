(function(root){
"use strict";
// Wildwake (docs/WILDWAKE.md, "Sidearms"): the pilot's sidearm on foot, as the armoury (static/keys/armoury.js)
// is the ship's weapon. Pure: a sidearm's design, tidied so any design is a whole sidearm, as a short code and back, what
// it fires, for static/keys/fight.js, and which frames are found on the ground rather than carried from the start.
//
// Every sidearm is fair, as every ship's weapon is. Whatever its frame and however it's tuned, it fires the same bolts
// a second and they reach as far, so a bear takes as long to turn and is worth the same points whatever the pilot
// carries. What changes is how the bolts go: one at a time, in a fan, in a burst or as a slow heavy bolt, fast or slow,
// and how they look. Nothing in it is worth money, and it never reads the market.

// The pistol's bolt: 40 metres a second for 2 seconds (80 metres), a shot every 0.3 seconds. A bear takes two hits,
// so a steady aim turns one in 0.6 seconds once the bolts arrive, as the cutter's beam does, from much further off.
// `most` allows for the bolts in flight that a longer flight brings, eight a second of flight. Nothing holds fire at it:
// the pace of fire and the bolts' life keep them few enough to draw (static/keys/surface.js, BOLTS).
const BASE={speed:40,life:2,cooldown:.3,most:16,hits:2};
const RANGE=BASE.speed*BASE.life;
// Frames: how many bolts a volley fires, and how they go. A volley of n bolts comes n times as far apart, so the bolts a
// second are the same. A burst's bolts follow one another; a fan's leave together; a lance's one bolt is slow and big.
// The pistol is carried from the start; the rest are found on the ground, and once found they're the pilot's to carry.
const FRAMES={
 pistol:{bolts:1,name:"Pistol",start:true},
 scatter:{bolts:3,name:"Scatter"},
 repeater:{bolts:3,name:"Repeater"},
 lance:{bolts:1,name:"Lance"}
};
const ORDER=Object.keys(FRAMES);
const FOUND=ORDER.filter(f=>!FRAMES[f].start);
// Sliders, each with its range, moving in steps that land on the pistol's own values. Speed sets the bolt's speed (its
// life follows, so the reach is the same); a lance's bolts go at half speed. Spread is how wide a fan is. Gap is the
// time between a burst's bolts. Size is how big each bolt looks; it doesn't change what it hits.
const SLIDERS={speed:[28,56,1],spread:[0,1,.01],gap:[.04,.1,.001],size:[.6,1.6,.01]};
const DEFAULT={frame:"pistol",speed:40,spread:.5,gap:.06,size:1,colour:"#7debe8",name:"Pistol"};

// Open construction kit. Geometry never silently changes aim. Degrees and milliseconds in the editor; radians and
// seconds in shots(). Six emitters and delays shorter than one shot cycle bound rendering and the queue.
const FORGE_CHOICES={body:["compact","carbine","arc"],barrel:["vent","coil","prism"],stock:["none","brace","full"],optic:["iron","ring","scope"]};
const FORGE_RANGES={length:[.7,1.4,.01],width:[.75,1.3,.01]};
const MAX_BOLTS=6;
const FORGE_DEFAULT={body:"compact",barrel:"coil",stock:"brace",optic:"ring",length:1,width:1,
 primary:"#303d4b",secondary:"#95a7b5",bolts:[{yaw:0,pitch:0,delay:0}]};

const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const num=(v,lo,hi,d)=>Number.isFinite(v)?clamp(v,lo,hi):d;
const snap=(v,[lo,hi,step])=>Math.round((lo+Math.round((clamp(v,lo,hi)-lo)/step)*step)*1e6)/1e6;
const hex=(v,d)=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():d;
// A sidearm's name: up to 20 letters, digits, spaces and a little punctuation, safe to show anywhere.
const cleanName=v=>String(v??"").replace(/[^A-Za-z0-9 '\-.]/g,"").replace(/\s+/g," ").trim().slice(0,20);
// Any design made whole: a frame from the list, every slider in its range, a colour and a name.
function tidyForge(raw){
 const d=raw&&typeof raw==="object"?raw:{},out={};
 for(const [k,list] of Object.entries(FORGE_CHOICES))out[k]=list.includes(d[k])?d[k]:FORGE_DEFAULT[k];
 for(const [k,r] of Object.entries(FORGE_RANGES))out[k]=snap(num(d[k],r[0],r[1],FORGE_DEFAULT[k]),r);
 for(const k of ["primary","secondary"])out[k]=hex(d[k],FORGE_DEFAULT[k]);
 const bolts=Array.isArray(d.bolts)&&d.bolts.length?d.bolts.slice(0,MAX_BOLTS):FORGE_DEFAULT.bolts;
 out.bolts=bolts.map(b=>({yaw:Math.round(num(b?.yaw,-30,30,0)),pitch:Math.round(num(b?.pitch,-20,20,0)),delay:snap(num(b?.delay,0,200,0),[0,200,5])}));
 return out;
}
function tidy(w){
 const d=w&&typeof w==="object"?w:{},out={frame:ORDER.includes(d.frame)?d.frame:DEFAULT.frame};
 for(const [k,range] of Object.entries(SLIDERS))out[k]=snap(num(d[k],range[0],range[1],DEFAULT[k]),range);
 out.colour=hex(d.colour,DEFAULT.colour);out.name=cleanName(d.name)||FRAMES[out.frame].name;
 if(d.forge&&typeof d.forge==="object"&&!Array.isArray(d.forge)){out.frame="pistol";out.forge=tidyForge(d.forge);out.name=cleanName(d.name)||"My sidearm";}
 return out;
}

// What a sidearm fires, in metres and seconds: the time between volleys, each bolt's speed and life, how many may be in
// flight, the hits a bear takes, and each bolt of a volley, with how far it turns from the aim (yaw, in radians, to the
// right) and how long after the volley it leaves (delay, in seconds).
function shots(w){
 const t=tidy(w),n=t.forge?t.forge.bolts.length:FRAMES[t.frame].bolts,speed=t.frame==="lance"?t.speed/2:t.speed;
 const life=RANGE/speed,cooldown=BASE.cooldown*n,most=Math.max(BASE.most,Math.ceil(BASE.most*life/BASE.life-1e-9));
 let bolts;
 if(t.forge)bolts=t.forge.bolts.map(b=>({yaw:b.yaw*Math.PI/180,pitch:b.pitch*Math.PI/180,delay:b.delay/1000}));
 else if(t.frame==="scatter"){const a=.03+t.spread*.09;bolts=[{yaw:-a,delay:0},{yaw:0,delay:0},{yaw:a,delay:0}];}
 else if(t.frame==="repeater")bolts=[0,1,2].map(i=>({yaw:0,delay:i*t.gap}));
 else bolts=[{yaw:0,delay:0}];
 const size=t.frame==="lance"?t.size*2:t.size;
 return {speed,life,cooldown,most,hits:BASE.hits,bolts,size,colour:t.colour};
}
// The sidearm's numbers for the armoury card: always the same bolts a second and reach, and how they go.
function stats(w){
 const s=shots(w);
 return {perSecond:Math.round(s.bolts.length/s.cooldown*10)/10,reach:Math.round(s.speed*s.life),speed:Math.round(s.speed),volley:s.bolts.length};
}

// A design as a short code to copy and paste: "KIT1-" and Crockford's base32 (no I, L, O or U), with a check so a
// mistyped code is never read as another sidearm. Each slider is one byte: how many of its steps from the bottom.
const ALPHABET="0123456789ABCDEFGHJKMNPQRSTVWXYZ",VERSION=1,PREFIX="KIT1-";
function check(bytes){let h=0x811c9dc5;for(const b of bytes){h^=b;h=Math.imul(h,0x01000193)>>>0;}return h&255;}
const byte=(v,[lo,hi,step])=>Math.round((clamp(v,lo,hi)-lo)/step);
const unbyte=(b,range)=>snap(range[0]+b*range[2],range);
function toBytes(w){
 const t=tidy(w),out=[t.forge?2:VERSION,ORDER.indexOf(t.frame)];
 for(const k of Object.keys(SLIDERS))out.push(byte(t[k],SLIDERS[k]));
 for(let i=1;i<7;i+=2)out.push(parseInt(t.colour.slice(i,i+2),16));
 const name=[...t.name].map(c=>c.charCodeAt(0)&127);out.push(name.length,...name);
 if(t.forge){const f=t.forge;
  for(const [k,list] of Object.entries(FORGE_CHOICES))out.push(list.indexOf(f[k]));
  for(const [k,r] of Object.entries(FORGE_RANGES))out.push(byte(f[k],r));
  for(const k of ["primary","secondary"])for(let i=1;i<7;i+=2)out.push(parseInt(f[k].slice(i,i+2),16));
  out.push(f.bolts.length);for(const b of f.bolts)out.push(b.yaw+30,b.pitch+20,b.delay/5);
 }
 out.push(check(out));return out;
}
function fromBytes(b){
 if(!Array.isArray(b)||b.length<10||!b.every(v=>Number.isInteger(v)&&v>=0&&v<=255)||![1,2].includes(b[0]))return null;
 const body=b.slice(0,-1);if(check(body)!==b[b.length-1])return null;
 const n=body[9];if(n>20||body.length<10+n||(body[0]===1&&body.length!==10+n))return null;
 const w={frame:ORDER[body[1]%ORDER.length]};let i=2;
 for(const k of Object.keys(SLIDERS))w[k]=unbyte(body[i++],SLIDERS[k]);
 w.colour="#"+body.slice(i,i+3).map(v=>v.toString(16).padStart(2,"0")).join("");i+=4;
 w.name=String.fromCharCode(...body.slice(i,i+n));i+=n;
 if(body[0]===2){
  if(body[1]!==0||body.length<i+13)return null;const f={};
  for(const [k,list] of Object.entries(FORGE_CHOICES)){const v=body[i++];if(v>=list.length)return null;f[k]=list[v];}
  for(const [k,r] of Object.entries(FORGE_RANGES))f[k]=unbyte(body[i++],r);
  for(const k of ["primary","secondary"]){f[k]="#"+body.slice(i,i+3).map(v=>v.toString(16).padStart(2,"0")).join("");i+=3;}
  const count=body[i++];if(count<1||count>MAX_BOLTS||body.length!==i+3*count)return null;
  f.bolts=[];for(let j=0;j<count;j++)f.bolts.push({yaw:body[i++]-30,pitch:body[i++]-20,delay:body[i++]*5});
  w.forge=f;const t=tidy(w),canonical=toBytes(t);if(canonical.some((v,j)=>v!==b[j])||canonical.length!==b.length)return null;return t;
 }
 return tidy(w);
}
function encode(w){
 const bytes=toBytes(w);let bits=0,acc=0,out="";
 for(const b of bytes){acc=(acc<<8)|b;bits+=8;while(bits>=5){out+=ALPHABET[(acc>>(bits-5))&31];bits-=5;}acc&=(1<<bits)-1;}
 if(bits)out+=ALPHABET[(acc<<(5-bits))&31];
 return "KIT"+bytes[0]+"-"+out;
}
function decode(code){
 if(typeof code!=="string"||code.length>120)return null;
 // The prefix is read before mistyped letters are mended, as KIT has an I in it.
 const raw=code.toUpperCase().replace(/[\s-]/g,"");const version=raw.startsWith("KIT1")?1:raw.startsWith("KIT2")?2:0;if(!version)return null;
 const body=raw.slice(4).replace(/O/g,"0").replace(/[IL]/g,"1");if(!body)return null;
 let bits=0,acc=0;const bytes=[];
 for(const ch of body){const v=ALPHABET.indexOf(ch);if(v<0)return null;acc=(acc<<5)|v;bits+=5;if(bits>=8){bytes.push((acc>>(bits-8))&255);bits-=8;}acc&=(1<<bits)-1;}
 return bytes[0]===version?fromBytes(bytes):null;
}

// The frames a pilot can carry: the pistol, and the ones found, each once, in the frames' order. Anything else is left out.
function owned(found){const got=new Set(Array.isArray(found)?found:[]);return ORDER.filter(f=>FRAMES[f].start||got.has(f));}
// A frame found on the ground for this landing, laid out from the run's own source: one of the frames not carried from
// the start, or none (a valley has a sidearm crate one landing in two).
function crateFrame(rand){const r=typeof rand==="function"?rand:Math.random;return r()<.5?FOUND[Math.floor(r()*FOUND.length)]:null;}

const api={BASE,RANGE,FRAMES,ORDER,FOUND,SLIDERS,DEFAULT,FORGE_CHOICES,FORGE_RANGES,FORGE_DEFAULT,MAX_BOLTS,tidyForge,tidy,cleanName,shots,stats,toBytes,fromBytes,encode,decode,owned,crateFrame};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysKit=api;
})(typeof window!=="undefined"?window:globalThis);
