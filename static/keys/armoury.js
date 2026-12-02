(function(root){
"use strict";
// No Man's Keys (docs/NO_MANS_KEYS.md, "The armoury"): the ship's weapon, designed by the pilot. Pure: a weapon's design,
// tidied so any design is a whole weapon, as a short code and back, and what it fires, for static/keys/fight.js to fly.
//
// Every weapon is fair. Whatever its frame and however it's tuned, it fires the same number of bolts a second as the
// Taurus's laser, and its bolts reach as far, so a score is a score whatever the pilot flies. What changes is how the
// bolts go: one at a time or side by side, in a fan or in a burst, fast and short-lived or slow and lingering, and how
// they look. Nothing in it is worth money, and it never reads the market.

// The Taurus's laser: 260 units a second for 0.6 seconds (156 units), a shot every 0.17 seconds.
const BASE={speed:260,life:.6,cooldown:.17,most:7};
const RANGE=BASE.speed*BASE.life;
// Frames: how many bolts a volley fires, and how they go. A volley of n bolts comes n times as far apart, so the bolts
// a second are the same; a burst's bolts follow one another, the rest leave together.
const FRAMES={
 single:{bolts:1,name:"Single"},
 twin:{bolts:2,name:"Twin"},
 tri:{bolts:3,name:"Fan"},
 burst:{bolts:3,name:"Burst"},
 quad:{bolts:4,name:"Quad"},
 // Built at the carrier's fabricator (docs/NO_MANS_KEYS.md, "Building, at the fabricator"): bolts above and below the
 // nose as well as beside it.
 cross:{bolts:4,name:"Cross",made:true},
 column:{bolts:3,name:"Column",made:true},
 ring:{bolts:6,name:"Ring",made:true}
};
// The five frames to design with from the start, in the hangar's order; the fabricator's after them.
const ORDER=Object.keys(FRAMES).filter(f=>!FRAMES[f].made),MADE=Object.keys(FRAMES).filter(f=>FRAMES[f].made),ALL=[...ORDER,...MADE];
// Sliders, each with its range. Speed sets the bolt's speed (its life follows, so the reach is the same). Spread is how
// far apart side-by-side bolts are, or how wide a fan is. Gap is the time between a burst's bolts. Size is how big each
// bolt looks; it doesn't change what it hits. Each moves in steps (the last number) that land on the Taurus's laser's
// own values, so the laser comes back from its code exactly as it fires.
const SLIDERS={speed:[200,340,1],spread:[0,1,.01],gap:[.03,.08,.001],size:[.6,1.6,.01]};
const DEFAULT={frame:"single",speed:260,spread:.5,gap:.05,size:1,colour:"#5dff9a",name:"Taurus laser"};

// A position or angle with float dust (a cosine of a right angle) taken off, so a bolt straight ahead is exactly 0.
const clean=v=>Math.abs(v)<1e-12?0:Math.round(v*1e12)/1e12;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const num=(v,lo,hi,d)=>Number.isFinite(v)?clamp(v,lo,hi):d;
// A value on its slider's steps.
const snap=(v,[lo,hi,step])=>Math.round((lo+Math.round((clamp(v,lo,hi)-lo)/step)*step)*1e6)/1e6;
const hex=(v,d)=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():d;
// A weapon's name: up to 20 letters, digits, spaces and a little punctuation, safe to show anywhere.
const cleanName=v=>String(v??"").replace(/[^A-Za-z0-9 '\-.]/g,"").replace(/\s+/g," ").trim().slice(0,20);
// Any design made whole: a frame from the list, every slider in its range, a colour and a name.
function tidy(w){
 const d=w&&typeof w==="object"?w:{},out={frame:ALL.includes(d.frame)?d.frame:DEFAULT.frame};
 for(const [k,range] of Object.entries(SLIDERS))out[k]=snap(num(d[k],range[0],range[1],DEFAULT[k]),range);
 out.colour=hex(d.colour,DEFAULT.colour);out.name=cleanName(d.name)||DEFAULT.name;
 return out;
}

// The design that flies: a fabricator's frame not built yet flies as the Single frame, with its other settings, until
// it is. made: the frames built.
function flying(w,made=[]){const t=tidy(w),built=Array.isArray(made)?made:[];return FRAMES[t.frame].made&&!built.includes(t.frame)?{...t,frame:"single"}:t;}
// What a weapon fires, in the fight's terms: the time between volleys, each bolt's speed and life, how many may be in
// flight, and each bolt of a volley, with where it leaves from round the nose (side, in units, to the right, and up, in
// units, above it), how far it turns from the aim (yaw, in radians, to the right, and pitch, up) and how long after the
// volley it leaves (delay, in seconds).
function shots(w){
 const t=tidy(w),n=FRAMES[t.frame].bolts,life=t.speed===BASE.speed?BASE.life:RANGE/t.speed,cooldown=BASE.cooldown*n;
 const most=Math.max(BASE.most,Math.ceil(BASE.most*life/BASE.life-1e-9));
 let bolts;
 if(t.frame==="single")bolts=[{side:0,yaw:0,delay:0}];
 else if(t.frame==="twin"){const s=.4+t.spread*1.2;bolts=[{side:-s,yaw:0,delay:0},{side:s,yaw:0,delay:0}];}
 else if(t.frame==="tri"){const a=.02+t.spread*.08;bolts=[{side:0,yaw:-a,delay:0},{side:0,yaw:0,delay:0},{side:0,yaw:a,delay:0}];}
 else if(t.frame==="burst")bolts=[0,1,2].map(i=>({side:0,yaw:0,delay:i*t.gap}));
 else if(t.frame==="quad"){const s=.4+t.spread*1.2,a=.01+t.spread*.04;bolts=[{side:-s,yaw:-a,delay:0},{side:s,yaw:a,delay:0},{side:-s*.4,yaw:0,delay:t.gap},{side:s*.4,yaw:0,delay:t.gap}];}
 // The fabricator's frames: a plus, a column and a ring of bolts round the nose, each leaving together and turned out a
 // little from the aim as the spread widens, so they cover more of the sky the further they go.
 else{const s=.4+t.spread*1.2,a=t.spread*.03,at=t.frame==="cross"?[0,1,2,3].map(i=>i*Math.PI/2):t.frame==="ring"?[0,1,2,3,4,5].map(i=>i*Math.PI/3):null;
  bolts=at?at.map(q=>({side:Math.cos(q)*s,up:Math.sin(q)*s,yaw:Math.cos(q)*a,pitch:Math.sin(q)*a,delay:0})):[-1,0,1].map(k=>({side:0,up:k*s,yaw:0,pitch:k*a,delay:0}));}
 // The first five frames fire exactly as they always have; the fabricator's have their float dust taken off.
 bolts=bolts.map(FRAMES[t.frame].made?b=>({side:clean(b.side),up:clean(b.up),yaw:clean(b.yaw),pitch:clean(b.pitch),delay:b.delay}):b=>({side:b.side,up:0,yaw:b.yaw,pitch:0,delay:b.delay}));
 return {speed:t.speed,life,cooldown,most,bolts,size:t.size,colour:t.colour};
}
// The weapon's numbers for the armoury card: always the same bolts a second and reach, and how they go.
function stats(w){
 const s=shots(w);
 return {perSecond:Math.round(s.bolts.length/s.cooldown*10)/10,reach:Math.round(s.speed*s.life),speed:Math.round(s.speed),
  life:Math.round(s.life*100)/100,volley:s.bolts.length};
}

// A design as a short code to copy and paste: "ARMS1-" and Crockford's base32 (no I, L, O or U), with a check so a
// mistyped code is never read as another weapon. Each slider is one byte: how many of its steps from the bottom. A
// design with a fabricator's frame is "ARMS2-", its frame counted from the whole list, so an older page reads it as no
// code rather than as the wrong frame; the first five frames still give the "ARMS1-" codes they always have.
const ALPHABET="0123456789ABCDEFGHJKMNPQRSTVWXYZ";
function check(bytes){let h=0x811c9dc5;for(const b of bytes){h^=b;h=Math.imul(h,0x01000193)>>>0;}return h&255;}
const byte=(v,[lo,hi,step])=>Math.round((clamp(v,lo,hi)-lo)/step);
const unbyte=(b,range)=>snap(range[0]+b*range[2],range);
function toBytes(w){
 const t=tidy(w),two=!ORDER.includes(t.frame),out=[two?2:1,two?ALL.indexOf(t.frame):ORDER.indexOf(t.frame)];
 for(const k of Object.keys(SLIDERS))out.push(byte(t[k],SLIDERS[k]));
 for(let i=1;i<7;i+=2)out.push(parseInt(t.colour.slice(i,i+2),16));
 const name=[...t.name].map(c=>c.charCodeAt(0)&127);out.push(name.length,...name);
 out.push(check(out));return out;
}
function fromBytes(b){
 if(!Array.isArray(b)||b.length<10||(b[0]!==1&&b[0]!==2))return null;
 const body=b.slice(0,-1);if(check(body)!==b[b.length-1])return null;
 const n=body[9];if(body.length!==10+n)return null;
 if(body[0]===2&&body[1]>=ALL.length)return null;
 const w={frame:body[0]===2?ALL[body[1]]:ORDER[body[1]%ORDER.length]};let i=2;
 for(const k of Object.keys(SLIDERS))w[k]=unbyte(body[i++],SLIDERS[k]);
 w.colour="#"+body.slice(i,i+3).map(v=>v.toString(16).padStart(2,"0")).join("");i+=4;
 w.name=String.fromCharCode(...body.slice(i));
 return tidy(w);
}
function encode(w){
 const bytes=toBytes(w);let bits=0,acc=0,out="";
 for(const b of bytes){acc=(acc<<8)|b;bits+=8;while(bits>=5){out+=ALPHABET[(acc>>(bits-5))&31];bits-=5;}acc&=(1<<bits)-1;}
 if(bits)out+=ALPHABET[(acc<<(5-bits))&31];
 return "ARMS"+bytes[0]+"-"+out;
}
function decode(code){
 if(typeof code!=="string"||code.length>120)return null;
 const c=code.toUpperCase().replace(/[\s-]/g,"").replace(/O/g,"0").replace(/[IL]/g,"1");
 const v=c.startsWith("ARMS1")?1:c.startsWith("ARMS2")?2:0;if(!v)return null;
 const body=c.slice(5);if(!body)return null;
 let bits=0,acc=0;const bytes=[];
 for(const ch of body){const v=ALPHABET.indexOf(ch);if(v<0)return null;acc=(acc<<5)|v;bits+=5;if(bits>=8){bytes.push((acc>>(bits-8))&255);bits-=8;}acc&=(1<<bits)-1;}
 const w=bytes[0]===v?fromBytes(bytes):null;return w;
}

const api={BASE,RANGE,FRAMES,ORDER,MADE,ALL,SLIDERS,DEFAULT,tidy,cleanName,flying,shots,stats,toBytes,fromBytes,encode,decode};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysArmoury=api;
})(typeof window!=="undefined"?window:globalThis);
