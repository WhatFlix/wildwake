(function(root){
"use strict";
// Wildwake, milestone 1, step 7 (docs/NO_MANS_KEYS.md, "Showing a friend"): an outpost as a short code to share,
// "POST1-" and Crockford's base32 (no I, L, O or U), with a check so a mistyped code is never read as another outpost.
// Pure: it reads and sends nothing.
//
// A code carries the outpost's world, by its coin's exact id (rule 6), what's built there, and the pilot's name if one
// is set. Opened on a friend's device, it shows the outpost at that world in their own game. Without a server their
// visit can't change it, and nothing about it is worth anything anywhere.
const ALPHABET="0123456789ABCDEFGHJKMNPQRSTVWXYZ",VERSION=1,PREFIX="POST1-",LONGEST=200;
const ID=/^[a-z0-9][a-z0-9._-]{0,79}$/i;
// What a code says is built, besides the pad and beacon every outpost has.
const TIERS=["mine","dome","drill","bay"];
// A pilot's name, as the logbook keeps it (static/keys/story.js).
const cleanName=v=>String(v??"").replace(/[^A-Za-z0-9 '\-.]/g,"").replace(/\s+/g," ").trim().slice(0,20).trim();
const cleanTiers=t=>Object.fromEntries(TIERS.map(k=>[k,!!(t&&typeof t==="object"&&t[k]===true)]));
function check(bytes){let h=0x811c9dc5;for(const b of bytes){h^=b;h=Math.imul(h,0x01000193)>>>0;}return h&255;}

function encode(post){
 const world=post&&typeof post.world==="string"?post.world:"";if(!ID.test(world))return null;
 const tiers=cleanTiers(post.tiers),name=cleanName(post.pilot);
 const bytes=[VERSION,TIERS.reduce((bits,k,i)=>bits|(tiers[k]?1<<i:0),0),world.length,...[...world].map(c=>c.charCodeAt(0)),
  name.length,...[...name].map(c=>c.charCodeAt(0))];
 bytes.push(check(bytes));
 let bits=0,acc=0,out="";
 for(const b of bytes){acc=(acc<<8)|b;bits+=8;while(bits>=5){out+=ALPHABET[(acc>>(bits-5))&31];bits-=5;}acc&=(1<<bits)-1;}
 if(bits)out+=ALPHABET[(acc<<(5-bits))&31];
 return PREFIX+out;
}
function decode(code){
 if(typeof code!=="string"||code.length>LONGEST)return null;
 // The prefix is read before mistyped letters are mended, as POST has an O in it.
 const raw=code.toUpperCase().replace(/[\s-]/g,"");if(!raw.startsWith("POST1"))return null;
 const body=raw.slice(5).replace(/O/g,"0").replace(/[IL]/g,"1");if(!body)return null;
 let bits=0,acc=0;const b=[];
 for(const ch of body){const v=ALPHABET.indexOf(ch);if(v<0)return null;acc=(acc<<5)|v;bits+=5;if(bits>=8){b.push((acc>>(bits-8))&255);bits-=8;}acc&=(1<<bits)-1;}
 if(b.length<5||b[0]!==VERSION)return null;
 const data=b.slice(0,-1);if(check(data)!==b[b.length-1])return null;
 const idLength=data[2];if(data.length<4+idLength)return null;
 const world=String.fromCharCode(...data.slice(3,3+idLength)),nameLength=data[3+idLength];
 if(data.length!==4+idLength+nameLength||!ID.test(world)||data[1]>15)return null;
 const name=String.fromCharCode(...data.slice(4+idLength));
 return {world,tiers:Object.fromEntries(TIERS.map((k,i)=>[k,!!(data[1]&(1<<i))])),pilot:cleanName(name)};
}

const api={PREFIX,TIERS,encode,decode,cleanTiers,cleanName};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysPostcode=api;
})(typeof window!=="undefined"?window:globalThis);
