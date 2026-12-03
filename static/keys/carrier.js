// No Man's Keys (working title; docs/NO_MANS_KEYS.md, "Your carrier"): making the carrier the pilot's own. Its name, its
// paint and the rooms built off its hangar deck, kept on this device. Pure: what the record holds, and what changing it
// costs from the parts and paint banked in the hangar (static/keys/hangar.js). It reads and sends nothing, and it's
// worth nothing outside the game: no points, no money, no coins.
//
// - A name, up to 24 letters, numbers, spaces, hyphens and apostrophes. None means "Your carrier".
// - Paint: the Starherd's own pale scheme to start with; the others cost paint pots once, then are the pilot's to switch
//   between freely. A scheme colours the hull and the lamps, in space and on the deck.
// - Rooms: each built once, for parts and paint, in its own doorway off the hangar deck.
(function(root){
"use strict";
const VERSION=1,MOST_NAME=24;
const PAINTS=[
 {id:"starherd",name:"Starherd pale",hull:"#dfe9ee",lamp:"#bdf3ee",paint:0},
 {id:"graphite",name:"Graphite",hull:"#6b7380",lamp:"#9ad8ff",paint:2},
 {id:"ember",name:"Ember",hull:"#c98a5e",lamp:"#ffc58a",paint:2},
 {id:"aurora",name:"Aurora",hull:"#8fb9a8",lamp:"#c4ffd9",paint:2},
 {id:"night",name:"Night violet",hull:"#5a5275",lamp:"#c9b6ff",paint:3},
];
// The rooms, in the order their doorways are taken along the deck's walls.
const ROOMS=[
 {id:"medbay",name:"Med bay",parts:4,paint:0,says:"The med bay: clean white light and a bed for the pilot after a long run."},
 {id:"workshop",name:"Workshop",parts:6,paint:1,says:"The workshop: racks of salvaged parts, sorted and labelled."},
 {id:"quarters",name:"Crew quarters",parts:5,paint:2,says:"The crew quarters: bunks for the people the Starherd brings home."},
 {id:"garden",name:"Hydroponic garden",parts:3,paint:3,says:"The garden: green under lamps, growing food for the long haul."},
];
const PAINT=new Map(PAINTS.map(p=>[p.id,p])),ROOM=new Map(ROOMS.map(r=>[r.id,r]));
const count=n=>Number.isInteger(n)&&n>=0?n:0;

function fresh(){return {version:VERSION,name:"",paint:"starherd",paints:["starherd"],rooms:[]};}
// A name as kept: only the letters, numbers, spaces, hyphens and apostrophes, spaces closed up, at most MOST_NAME long.
function cleanName(text){
 return String(typeof text==="string"?text:"").replace(/[^\p{L}\p{N} '\-]/gu,"").replace(/\s+/g," ").trim().slice(0,MOST_NAME).trim();
}
// Anything read back made safe: unknown paints and rooms dropped, in order, without repeats.
function tidy(c){
 const out=fresh();if(!c||typeof c!=="object")return out;
 out.name=cleanName(c.name);
 out.paints=["starherd",...(Array.isArray(c.paints)?c.paints:[]).filter(id=>PAINT.has(id)&&id!=="starherd")].filter((id,i,a)=>a.indexOf(id)===i);
 out.paint=out.paints.includes(c.paint)?c.paint:"starherd";
 out.rooms=ROOMS.map(r=>r.id).filter(id=>Array.isArray(c.rooms)&&c.rooms.includes(id));
 return out;
}
function read(text){try{return tidy(JSON.parse(text));}catch(_){return fresh();}}
function write(c){return JSON.stringify(tidy(c));}
const title=c=>tidy(c).name||"Your carrier";
const scheme=c=>PAINT.get(tidy(c).paint);
function rename(c,text){return {...tidy(c),name:cleanName(text)};}
// The bank, as the hangar keeps it: only its counts are read and changed here.
const purse=b=>({parts:count(b&&b.parts),paint:count(b&&b.paint)});
const short=(bank,cost)=>({parts:Math.max(0,cost.parts-bank.parts),paint:Math.max(0,cost.paint-bank.paint)});
// Paint the carrier: a scheme already the pilot's is free; another costs its paint pots from the bank, once. Returns the
// carrier and the bank as they are after, and an error ("unknown" or "short", with what's still needed) if it couldn't.
function repaint(c,bank,id){
 const now=tidy(c),b=purse(bank),p=PAINT.get(id);
 if(!p)return {carrier:now,bank:b,error:"unknown"};
 if(now.paints.includes(id))return {carrier:{...now,paint:id},bank:b,error:null};
 const cost={parts:0,paint:p.paint};if(b.paint<cost.paint)return {carrier:now,bank:b,error:"short",needs:short(b,cost)};
 return {carrier:{...now,paint:id,paints:[...now.paints,id]},bank:{...b,paint:b.paint-cost.paint},error:null};
}
// Build a room off the deck: once, for its parts and paint from the bank. Errors: "unknown", "built", "short".
function build(c,bank,id){
 const now=tidy(c),b=purse(bank),r=ROOM.get(id);
 if(!r)return {carrier:now,bank:b,error:"unknown"};
 if(now.rooms.includes(id))return {carrier:now,bank:b,error:"built"};
 if(b.parts<r.parts||b.paint<r.paint)return {carrier:now,bank:b,error:"short",needs:short(b,r)};
 return {carrier:tidy({...now,rooms:[...now.rooms,id]}),bank:{parts:b.parts-r.parts,paint:b.paint-r.paint},error:null};
}

const api={VERSION,MOST_NAME,PAINTS,ROOMS,fresh,tidy,read,write,title,scheme,cleanName,rename,repaint,build};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysCarrier=api;
})(typeof window!=="undefined"?window:globalThis);
