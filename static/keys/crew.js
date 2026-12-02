// No Man's Keys (working title; docs/NO_MANS_KEYS.md, "Wildwake, milestone 3: life aboard", "The crew, and talking to
// them"): the cast aboard the carrier. Each comes aboard with the story's chapter they're first heard in, and stands
// where their work is: Old Tam at the bay window charting the storms, Captain Isa on a screen by the console, Pip by the
// Taurus's legs (or in the garden, once there is one), Marlow by the workbench (or at the workshop's fabricator), and
// Wren by the logbook's terminal (or in the crew quarters). Facing one in reach, Fire talks: one line at a time, chosen
// by what the pilot has done, the next on the next press.
//
// Pure, in metres on the deck (static/keys/deck.js), and it reads and sends nothing. The lines are written like the
// logbook's: dry, warm and short. They never say to buy, sell or hold anything, and nothing here reads a price or a
// holding (rules 14 to 16): Marlow and Tam are bulls, Pip a bear cub, and none of them is a coin.
(function(root){
"use strict";
const Deck=typeof module!=="undefined"?require("./deck.js"):root.SebKeysDeck;
const D=Deck.DECK;
// Where in a built room (deck.ROOMS), this far in from its doorway's wall and this far along from its doorway's middle:
// on the side away from its furniture, clear of its station.
const roomSpot=(id,u,v)=>{const m=Deck.ROOMS.find(r=>r.id===id);return m?{x:m.side*(m.inner+u),z:m.door.z+v,yaw:-m.side*Math.PI/2}:null;};
// How near a figure is solid, and how they look: drawn as the pilot is, in their own colours, a cub smaller.
const R=.4;
// The cast, in the order they're met. from: the chapter that brings them aboard (static/keys/story.js). spot(rooms):
// where they stand, facing which way (yaw as the walk keeps it: 0 faces -z, towards the bay). screen: drawn as a
// screen on the wall, not a figure.
const CREW=[
 {id:"isa",name:"Captain Isa Ferro",from:"cold",screen:true,spot:()=>({x:-4,z:D.length/2-.05,yaw:0}),
  look:{suit:"#2b3440",trim:"#c9b27a",glow:"#ffd88a",helmet:"round",pack:"lamps"}},
 {id:"tam",name:"Old Tam",from:"cold",spot:()=>({x:-4.5,z:-D.length/2+3.2,yaw:0}),
  look:{suit:"#7a5a3c",trim:"#d8c7a0",glow:"#ffe2a8",helmet:"horns",pack:"tanks"},scale:1.05},
 {id:"pip",name:"Pip",from:"ground",spot:rooms=>rooms.includes("garden")?roomSpot("garden",2.6,-2):{x:4.4,z:8,yaw:-Math.PI/2},
  look:{suit:"#3d3f47",trim:"#9cf2a8",glow:"#9cf2a8",helmet:"round",pack:"fins"},scale:.6},
 {id:"marlow",name:"Marlow",from:"parts",spot:rooms=>rooms.includes("workshop")?roomSpot("workshop",5.6,-1.9):{x:10.2,z:8.8,yaw:Math.PI/2},
  look:{suit:"#5b4632",trim:"#ffcf8a",glow:"#ffcf8a",helmet:"horns",pack:"lamps"},scale:1.1},
 {id:"wren",name:"Wren",from:"beacon",spot:rooms=>rooms.includes("quarters")?roomSpot("quarters",3.4,-2):{x:-10.6,z:12.6,yaw:-Math.PI/2},
  look:{suit:"#c8b8ff",trim:"#3a3550",glow:"#c8b8ff",helmet:"crest",pack:"tanks"}},
];
const BY_ID=new Map(CREW.map(c=>[c.id,c]));

// The people brought home (docs/NO_MANS_KEYS.md, "The people brought home"): those a Whale evacuation brought out, now
// the carrier's crew too. Up to six are about the deck, each with a first name of the game's own (never anyone real),
// standing where they've made a place: by the bay window, along the walls and by the back. Each comes aboard in this
// order as the count of people brought home grows.
const FOLK=[
 {id:"ade",name:"Ade",spot:{x:-7.5,z:-16,yaw:Math.PI},look:{suit:"#4f5d6b",trim:"#e6c27a",glow:"#ffd88a",helmet:"round",pack:"tanks"}},
 {id:"bryn",name:"Bryn",spot:{x:7.5,z:-16,yaw:Math.PI},look:{suit:"#6b4f5d",trim:"#bfe3d0",glow:"#9cf2a8",helmet:"crest",pack:"fins"},scale:.95},
 {id:"cass",name:"Cass",spot:{x:-11,z:-1,yaw:Math.PI/2},look:{suit:"#3f5a4a",trim:"#f0d9a8",glow:"#ffe2a8",helmet:"round",pack:"lamps"}},
 {id:"dov",name:"Dov",spot:{x:10.8,z:-1,yaw:-Math.PI/2},look:{suit:"#5a503f",trim:"#c8b8ff",glow:"#c8b8ff",helmet:"horns",pack:"tanks"},scale:1.05},
 {id:"effie",name:"Effie",spot:{x:-7,z:16,yaw:0},look:{suit:"#47406b",trim:"#ffcf8a",glow:"#ffcf8a",helmet:"round",pack:"fins"},scale:.9},
 {id:"fen",name:"Fen",spot:{x:7,z:16,yaw:0},look:{suit:"#2f4f5f",trim:"#d8c7a0",glow:"#9cf2a8",helmet:"crest",pack:"lamps"}},
];
const MOST_FOLK=FOLK.length;
for(const p of FOLK)BY_ID.set(p.id,p);

// Who's aboard: those whose chapter is unlocked, each where they stand with the rooms built, solid and facing their way;
// and the first of the people brought home, as many as have been (brought: the home record's lasting count).
function aboard(unlocked,rooms=[],brought=0){
 const u=Array.isArray(unlocked)?unlocked:[],built=Array.isArray(rooms)?rooms:[];
 const cast=CREW.filter(c=>u.includes(c.from)).map(c=>{const s=c.spot(built);
  // Isa is a screen flush on the back wall, so nothing stands in the pilot's way there.
  return {id:c.id,name:c.name,x:s.x,z:s.z,yaw:s.yaw,r:c.screen?.3:R,solid:!c.screen,crew:true,screen:!!c.screen,look:c.look,scale:c.scale||1};});
 const n=Number.isSafeInteger(brought)&&brought>0?Math.min(MOST_FOLK,brought):0;
 return [...cast,...FOLK.slice(0,n).map(p=>({id:p.id,name:p.name,x:p.spot.x,z:p.spot.z,yaw:p.spot.yaw,r:R,solid:true,crew:true,screen:false,folk:true,look:p.look,scale:p.scale||1}))];
}

// What each says, in order. A line comes once its need is met: chapters unlocked, and counts of what the pilot has done
// (landings made, outposts built, ruins reached, rooms built, people brought home). Each line has a key of its own,
// so what's been said can be kept.
const LINES={
 isa:[
  {key:"isa1",text:"Captain Isa, on the screen: \"Good to have you aboard, {pilot}. Keep the Taurus in one piece and we'll call it a good day.\""},
  {key:"isa2",need:{landings:1},text:"Captain Isa: \"You've had your boots on a world. Most pilots never leave the cockpit. Tell Marlow what the ground did to his landing gear.\""},
  {key:"isa3",need:{outposts:1},text:"Captain Isa: \"An outpost of your own. That's a light URSA can't switch off. Keep it lit.\""},
  {key:"isa4",need:{rooms:2},text:"Captain Isa: \"This carrier's starting to feel like a home. Don't tell the others I said so.\""},
  {key:"isa5",need:{chapters:["argument"]},text:"Captain Isa: \"Whatever you decide about URSA, decide it rested. That's an order, more or less.\""},
 ],
 tam:[
  {key:"tam1",text:"Old Tam, at the window: \"Every storm out there has a shape, if you watch long enough. That one's sulking.\""},
  {key:"tam2",need:{landings:1},text:"Old Tam: \"Walked on one, did you? Then you know the sky looks different from underneath.\""},
  {key:"tam3",need:{landings:3},text:"Old Tam: \"Three landings now. I was a drone for twenty years and never stood on a world once. Don't waste it.\""},
  {key:"tam4",need:{ruins:1},text:"Old Tam: \"The first pilots left those markers so we'd know we weren't the first. You weren't. Nor were they.\""},
  {key:"tam5",need:{chapters:["argument"]},text:"Old Tam: \"URSA isn't cruel. It just can't count anything it can't see. Show it something.\""},
 ],
 pip:[
  {key:"pip1",text:"Pip: \"I wasn't touching the ship. I was looking at it very closely.\""},
  {key:"pip2",need:{rooms:1},text:"Pip: \"There's a new room! I've already found the best place to hide in it.\""},
  {key:"pip3",need:{landings:2},text:"Pip: \"Next time you land, bring me a rock. Not a heavy one. Or a heavy one.\""},
  {key:"pip4",need:{garden:true},text:"Pip, among the plants: \"The tomatoes are mine. I've told them.\""},
 ],
 marlow:[
  {key:"marlow1",text:"Marlow, goggles up: \"Bring me parts and I'll bring you a better ship. That's the whole arrangement.\""},
  {key:"marlow2",need:{outposts:1},text:"Marlow: \"An outpost, eh? Someone's going to have to keep that drill turning. Not me, I hope.\""},
  {key:"marlow3",need:{workshop:true},text:"Marlow, at the fabricator: \"A proper workshop at last. Give me a few days and I'll have it building things you'll like.\""},
  {key:"marlow4",need:{landings:4},text:"Marlow: \"Four landings' worth of dust in your landing gear. I'm keeping a jar of each.\""},
 ],
 // The people brought home: a word or two each, the first, then the second once its need is met, then the second
 // again. A line that names one of the cast, or a room, waits till they're aboard or it's built: a Whale can come before
 // Pip, Marlow or Wren do.
 ade:[{key:"ade1",text:"Ade: \"I keep checking the window. Habit. Nothing's chasing us any more, is it?\""},
  {key:"ade2",text:"Ade: \"Thank you for coming for us. I don't think I've said it yet.\""}],
 bryn:[{key:"bryn1",text:"Bryn: \"It's quiet out here. I'd forgotten what quiet was like.\""},
  {key:"bryn2",need:{chapters:["parts"],workshop:true},text:"Bryn: \"Marlow says I can help in the workshop if I don't touch anything. I'm working on that.\""}],
 cass:[{key:"cass1",text:"Cass: \"We were three days in that Whale. You were the first ship that didn't run.\""},
  {key:"cass2",text:"Cass: \"I've started a list of everyone aboard. You're at the top. Don't let it go to your head.\""}],
 dov:[{key:"dov1",text:"Dov: \"I was a cook, before. Tell the garden I'm ready when it is.\""},
  {key:"dov2",need:{chapters:["ground"]},text:"Dov: \"Pip asked me what the stars were like where I'm from. Same as these, I said. She didn't believe me.\""}],
 effie:[{key:"effie1",text:"Effie: \"I'm learning to fly, slowly. Old Tam says slowly is the only way that counts.\""},
  {key:"effie2",need:{chapters:["beacon"]},text:"Effie: \"Wren's teaching me the carrier's noises. That one's the pumps. That one's nothing.\""}],
 fen:[{key:"fen1",text:"Fen: \"When you go out there, come back. That's all. Come back.\""},
  {key:"fen2",need:{quarters:true},text:"Fen: \"Captain Isa gave us bunks and a job each. Mine's counting the bolts. There are a lot of bolts.\""}],
 wren:[
  {key:"wren1",text:"Wren: \"The carrier makes a noise at night like it's thinking. I've decided that's fine.\""},
  {key:"wren2",need:{quarters:true},text:"Wren, by the bunks: \"Real beds. I'd forgotten. Don't wake me unless something's on fire.\""},
  {key:"wren3",need:{rescued:1},text:"Wren: \"The people you brought out of that Whale keep asking who you are. I tell them you're nobody special. They don't believe me.\""},
  {key:"wren4",need:{chapters:["argument"]},text:"Wren: \"Whatever you choose, the convoy's with you. What's left of it.\""},
 ],
};
// Whether a line's need is met by what the pilot has done.
function met(need,p){
 if(!need)return true;
 const n=k=>Number.isFinite(p[k])?p[k]:0,rooms=Array.isArray(p.rooms)?p.rooms:[],chapters=Array.isArray(p.unlocked)?p.unlocked:[];
 for(const [k,v] of Object.entries(need)){
  if(k==="chapters"){if(!v.every(id=>chapters.includes(id)))return false;}
  else if(k==="rooms"){if(rooms.length<v)return false;}
  else if(k==="garden"||k==="workshop"||k==="quarters"){if(rooms.includes(k)!==v)return false;}
  else if(n(k)<v)return false;
 }
 return true;
}
// What the pilot has done, for what the crew say, from what the page keeps: the story's chapters and counts (landings,
// evacuations), the rooms built, and the home record's outposts and places (ruins reached). Anything missing counts as
// nothing.
function progressOf({unlocked,counts,rooms,home}={}){
 const n=v=>Number.isSafeInteger(v)&&v>0?v:0,places=home&&home.places&&typeof home.places==="object"?Object.values(home.places):[];
 const lasting=home&&home.ruins&&typeof home.ruins==="object"?Object.keys(home.ruins).length:0;
 return {unlocked:Array.isArray(unlocked)?unlocked:[],rooms:Array.isArray(rooms)?rooms:[],landings:n(counts&&counts.landed),
  outposts:home&&home.outposts&&typeof home.outposts==="object"?Object.keys(home.outposts).length:0,
  ruins:Math.max(lasting,places.filter(w=>w&&w.found&&w.found.ruin).length),rescued:n(counts&&counts.whale)};
}
// The line one of the crew says now: the first not yet said whose need is met; with all those said, the latest of them
// again, so a press always gets an answer. progress: progressOf()'s {unlocked, rooms, landings, outposts, ruins, rescued}. said: the keys
// already said. {key, text} with the pilot's name in, or null for no one aboard by that id.
function talk(id,progress={},said=[],pilot=""){
 const lines=LINES[id];if(!lines)return null;
 const heard=new Set(Array.isArray(said)?said:[]),open=lines.filter(l=>met(l.need,progress));
 const line=open.find(l=>!heard.has(l.key))||open[open.length-1];
 return line?{key:line.key,text:line.text.replace(/\{pilot\}/g,String(pilot||"").trim()||"Pilot")}:null;
}
const KEYS=new Set(Object.values(LINES).flat().map(l=>l.key));
// A line already said, for the logbook: {key, who, name, text} with the pilot's name in, or null for a key no one has.
const OWNER=new Map(Object.entries(LINES).flatMap(([who,lines])=>lines.map(l=>[l.key,{who,line:l}])));
function said(key,pilot=""){
 const o=OWNER.get(key);if(!o)return null;const who=BY_ID.get(o.who);
 return {key,who:o.who,name:who?who.name:o.who,folk:FOLK.includes(who),
  text:o.line.text.replace(/\{pilot\}/g,String(pilot||"").trim()||"Pilot")};
}

// Conversation topics are authored answers, not generated dialogue. Every person aboard has a voice.
const TOPICS={
 isa:[["work","What does the Starherd do?","We answer the calls URSA stopped answering. Defend worlds, bring salvage home and make sure the crew gets back."],["home","What makes this our home?","The people who come back to it. The walls help, but I've served on tidier ships that felt less like home."]],
 tam:[["weather","Can a storm be read?","Watch where it is, not what you wish it meant. Fly one gate at a time, and leave yourself room to turn."],["past","Were you really a drone?","Twenty years following someone else's course. I like this window better. Nobody tells me where to look."]],
 pip:[["ships","What are you making?","A model of the Taurus. It has too many engines, according to Marlow. I think his has too few."],["ground","What should I look for down there?","Caches, old markers, and a way back to your ship. Especially the way back. I forgot that once."]],
 marlow:[["work","What can I change on my ship?","Use the workbench for its shape and equipment. The fabricator makes parts from what you bring home. Make something you like looking at."],["crew","How did you join the crew?","Isa needed an engineer. I needed a roof with fewer holes. We're both still working on our half of the arrangement."]],
 wren:[["convoy","Do you miss the convoy?","Every day. Keeping its notes and fixing this carrier gives the memories somewhere useful to go."],["noise","What's that noise?","Probably the pumps. If the pitch changes, tell me. If it starts singing, tell Tam. He'll want to join in."]],
 ade:[["window","What are you looking for?","Nothing, for once. I'm trying to learn what a quiet sky looks like."],["home","Settling in?","Slowly. I know the walk to the bay without checking the doors now. That feels like a start."]],
 bryn:[["work","What would you like to build?","Something small that works every time. I'll work up to a spaceship."],["crew","Found your place aboard?","Near the people who know what they're doing. I ask a lot of questions. They've been patient so far."]],
 cass:[["book","What's in your book?","Names, places, who likes which bunk. The things a ship's manifest never remembers."],["story","Will you write about me?","Already have. You can improve the next chapter by coming back in one piece."]],
 dov:[["food","What's for dinner?","Whatever grows, plus a little imagination. Mostly imagination today."],["home","What did you cook before?","For a whole port. These days I can learn everyone's favourite meal. I like that part."]],
 effie:[["flight","How's learning to fly?","I can land without apologising to the ship now. Next lesson is turning where I meant to turn."],["help","What helps when you're nervous?","A small plan, and somebody waiting at the other end. The carrier does a good job of both."]],
 fen:[["bolts","Finished counting the bolts?","No. Somebody keeps using them. It's steady work."],["home","Need anything?","A story about a trip that went well. We don't tell enough of those."]]
};
function topics(id){return (Object.hasOwn(TOPICS,id)?TOPICS[id]:[]).map(([id,label,text])=>({id,label,text}));}
const api={topics,CREW,FOLK,MOST_FOLK,LINES,KEYS,R,aboard,talk,said,met,progressOf,byId:id=>BY_ID.get(id)||null};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysCrew=api;
})(typeof window!=="undefined"?window:globalThis);
