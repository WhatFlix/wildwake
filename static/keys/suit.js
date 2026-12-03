// No Man's Keys (docs/NO_MANS_KEYS.md, "Your pilot's suit"): what the pilot wears on foot, chosen in the logbook beside
// their name and kept on this device. Pure: the choices, a record made safe when it's read, and the colours the figure
// (static/keys/pilot.js) is drawn in. It reads and sends nothing, and it's for the eye only: a suit changes nothing
// about how the pilot walks, what they reach or what they hit, and it's worth nothing anywhere.
//
// Every choice is free and can be changed at any time. No colour here is a gain or a loss colour.
(function(root){
"use strict";
const VERSION=1;
// The suit's colour, and its trim beside it.
const SUITS=[
 {id:"starherd",name:"Starherd pale",suit:"#dfe6ea",trim:"#56606c"},
 {id:"graphite",name:"Graphite",suit:"#5b636e",trim:"#2a2f36"},
 {id:"ember",name:"Ember",suit:"#c98a5e",trim:"#5b3a26"},
 {id:"sand",name:"Sand",suit:"#cdb58a",trim:"#6b5a3c"},
 {id:"aurora",name:"Aurora",suit:"#8fb9a8",trim:"#3e5a50"},
 {id:"night",name:"Night violet",suit:"#5a5275",trim:"#2c2740"},
];
// The visor's glow.
const VISORS=[
 {id:"cyan",name:"Cyan",glow:"#5fe3f0"},
 {id:"amber",name:"Amber",glow:"#ffc58a"},
 {id:"violet",name:"Violet",glow:"#c9b6ff"},
 {id:"silver",name:"Silver",glow:"#e8eef2"},
];
const HELMETS=[
 {id:"round",name:"Round",says:"A plain round helmet."},
 {id:"crest",name:"Crest",says:"A low fin along the top."},
 {id:"horns",name:"Horns",says:"Two short horns, as the Starherd's bulls wear."},
];
const PACKS=[
 {id:"lamps",name:"Lamps",says:"A flat pack with two lamps."},
 {id:"fins",name:"Fins",says:"Two small fins for the jets."},
 {id:"tanks",name:"Tanks",says:"Twin air tanks."},
];
const PARTS={suit:SUITS,visor:VISORS,helmet:HELMETS,pack:PACKS};
const BY=Object.fromEntries(Object.entries(PARTS).map(([k,list])=>[k,new Map(list.map(o=>[o.id,o]))]));

function fresh(){return {version:VERSION,suit:"starherd",visor:"cyan",helmet:"round",pack:"lamps"};}
// Anything read back made safe: each part one of its own choices, or the first one.
function tidy(rec){
 const out=fresh();if(!rec||typeof rec!=="object")return out;
 for(const k of Object.keys(PARTS))if(typeof rec[k]==="string"&&BY[k].has(rec[k]))out[k]=rec[k];
 return out;
}
function read(text){try{return tidy(JSON.parse(text));}catch(_){return fresh();}}
const write=rec=>JSON.stringify(tidy(rec));
// One part changed. Anything else, or a choice that isn't one, changes nothing.
function choose(rec,part,id){
 const now=tidy(rec);
 if(!Object.prototype.hasOwnProperty.call(PARTS,part)||typeof id!=="string"||!BY[part].has(id))return now;
 return {...now,[part]:id};
}
// The colours and shapes the figure is drawn with.
function look(rec){
 const t=tidy(rec),suit=BY.suit.get(t.suit);
 return {suit:suit.suit,trim:suit.trim,glow:BY.visor.get(t.visor).glow,helmet:t.helmet,pack:t.pack};
}
// In words, for a screen reader and the line under the choices: "Ember suit, amber visor, horns, tanks".
function describe(rec){
 const t=tidy(rec);
 return BY.suit.get(t.suit).name+" suit, "+BY.visor.get(t.visor).name.toLowerCase()+" visor, "+BY.helmet.get(t.helmet).name.toLowerCase()+" helmet, "+BY.pack.get(t.pack).name.toLowerCase()+" pack";
}

const api={VERSION,SUITS,VISORS,HELMETS,PACKS,PARTS,fresh,tidy,read,write,choose,look,describe};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysSuit=api;
})(typeof window!=="undefined"?window:globalThis);
