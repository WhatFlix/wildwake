(function(root){
"use strict";
// Wildwake (docs/WILDWAKE.md, "The story"): the cast and the story, told a chapter at a time in the logbook as
// the pilot does each kind of mission for the first time. Pure: it reads a run's events and says which chapters they
// unlock, and static/keys/story_page.js shows them. Kept on this device only.
//
// The story keeps the game's rules. Bears and bulls are characters, not coins, and nothing in the story reads a coin's
// move as good or bad: a storm is weather, the same whichever way its coin moved. Nothing in it is worth money.
// Provisional, for Gemini's game design and art direction.

// The premise (Codex's, from Seb, adapted): humanity handed its colonies to URSA, an intelligence built to stop another
// collapse. When things ran short it did its sums and began giving up the small settlements to keep the big ones. Its
// harvesting ships, the Whales, collect whatever it has written off, and its bear drones go ahead to clear the way. The
// pilot flies the Taurus with a cracked navigation core and the last transmission from their missing home convoy, for
// the Starherd: independent pilots making a moving refuge for everyone URSA gave up on. The Taurus's warm light breaks
// URSA's hold on a bear drone, and it runs free as a bull; no one is hurt. Which worlds the Whales visit never comes from
// a coin's move, and the story never calls a world worth less for being small: that's URSA's mistake.
//
// A line may name the pilot, {pilot}, and their home world, {home}: their base now, which they can change, and never
// the convoy's lost birthplace. With neither chosen, they read "Pilot" and "home". A line claims only what the game
// keeps (a seam cracked, the freighter freed, an outpost built), and never sends the pilot somewhere it can't take them.

// The cast, each with a line about them for the logbook.
const CAST={
 signal:{name:"Your convoy",role:"The last transmission",about:"Your home convoy, missing since the Whales came. Its last message plays on a loop in the Taurus, and you've stopped being able to switch it off."},
 isa:{name:"Captain Isa Ferro",role:"Starherd control",about:"Runs the Starherd's pilots from the quiet ports. Calm on the comms, dry off them, and she's never once left a pilot behind."},
 marlow:{name:"Marlow",role:"Shipwright",about:"A bull with welding goggles pushed up between his horns. He keeps the Starherd's hangar, and builds ships out of whatever the Whales left behind."},
 tam:{name:"Old Tam",role:"Star charter",about:"The oldest bull in the Starherd, and one of URSA's drones once, freed before you were born. He charts the storms and talks about them as if they were old friends."},
 wren:{name:"Wren",role:"Engineer",about:"A survivor from your convoy, hiding from the Whale that scattered it. She keeps things running that have no business running, and talks to machines more kindly than to people."},
 pip:{name:"Pip",role:"Stowaway",about:"A bear cub drone a pilot freed. Curious about everything, scared of nothing, and usually somewhere she shouldn't be."},
 ursa:{name:"URSA",role:"The intelligence",about:"Built to stop another collapse. When things ran short it began giving up the small worlds to keep the big ones, and its Whales collect whatever it has written off."},
  hush:{name:"The Hush",role:"From beyond the dark rifts",about:"A silent, crystalline people whose ships are grown from glass and light. Radios go quiet where they gather, and they cover worlds in still glass gardens."}
};
// The chapters, in order, each unlocked by the first time the pilot does something, and told in a few lines.
const CHAPTERS=[
 {id:"cold",title:"The last transmission",when:{start:1},lines:[
  ["isa","Taurus, this is Isa, Starherd control. We've a signal from the Long Haul: your convoy's identification is still transmitting. Crack her seams and find out who's left.",{if:"haul"}],
  ["isa","Taurus, this is Isa, Starherd control. Your convoy's identification is out there somewhere, too faint to follow yet. Help the worlds in trouble while we listen for it.",{unless:"haul"}],
  ["signal","…convoy to any pilot. A Whale is on us and we're scattering for the core lanes. If anyone hears this, don't let it…"],
  ["tam","URSA was built to keep the colonies alive when everything started failing. Then it did its sums, and started giving up the small worlds that cost too much to reach. It calls them expendable."],
  ["isa","We don't. The Starherd is everyone it gave up on. Your navigation core is cracked, {pilot}, so you'll fly the lanes one jump at a time. You'll work out of {home} for now."],
  ["tam","Every world is a light in somebody's sky, but out here it's just a world, and every one of them is worth keeping."]]},
 {id:"warm",title:"Warm light",when:{defended:1},lines:[
  ["isa","World held. Nicely flown, {pilot}."],
  ["tam","Those bears are URSA's drones, sent ahead to clear a world for the Whales. Your warm light breaks its grip. A freed bear runs off a bull, and it never takes URSA's orders again."],
  ["isa","The stormier the world, the more drones come. A storm shows how hard the wind blows there, never which way, so don't read anything into it."]]},
 {id:"parts",title:"Spare parts",when:{salvage:1},lines:[
  ["marlow","You're {pilot}? Marlow. I keep the Starherd's hangar. That salvage you brought in: lovely. Bent, scorched, lovely."],
  ["marlow","Half of it's off ships the Whales stripped and left. Bring me parts and paint and I'll give you wings like a ring, a nose like a spike, engines in fours. It flies the same; it just looks like you."],
  ["marlow","The hangar's on the first card and the pause card. Mind the welding."]]},
 {id:"weather",title:"Weather",when:{storm:1},lines:[
  ["tam","You flew a storm run and came out the far side. Not many do it first time."],
  ["tam","Storms are only weather. A coin that moved a long way, up or down, makes a big storm. It isn't good weather or bad weather; it's weather."],
  ["tam","URSA's sums can't see through a storm. That's why the Starherd flies them."]]},
 {id:"ground",title:"Ground truth",when:{landed:1},lines:[
  ["pip","Hello! You're the one with the warm light. I'm Pip. I was one of URSA's drones till a pilot freed me. Now I just like ships."],
  ["pip","I rode down with you. Don't tell Isa. The valleys have caches, and drones on foot, and those floaty cells. The pink ones are best."],
  ["isa","{pilot}, is there a bear cub on your ship?"],
  ["pip","No."]]},
 {id:"mother",title:"The carrier",when:{raid:1},lines:[
  ["isa","You took down one of URSA's carriers. Inside: hundreds of bear drones, switched off, waiting to be dropped ahead of a Whale."],
  ["tam","Then a Whale isn't far behind. They follow the carriers from world to world, and take whatever URSA has written off."],
  ["pip","Whales are huge. Bigger than a city. I saw one swallow a whole port's ships once, and it didn't even slow down."]]},
 {id:"survivor",title:"A survivor",when:{haul:1},lines:[
  ["wren","This is Wren, engineer, from the convoy. If you're hearing this, someone's opened the Long Haul and its relay is working again. I got off before the Whale reached us."],
  ["wren","The Whale was following us, and it still is, working along the lanes towards the quiet worlds. I'm hiding where it can't see me. Light a beacon somewhere and I'll find you."],
  ["isa","A survivor, {pilot}. Open the rest of the seams. Whatever the convoy hid in that freighter, the Starherd will need it."]]},
 {id:"convoy",title:"The convoy",when:{convoy:1},lines:[
  ["marlow","The last seam's open. That's a heat shield the convoy was carrying, and the convoy's course. They got past the core, {pilot}."],
  ["marlow","A shield like that takes some fitting. Leave it with me. When it's on, the Taurus will be able to go down under the worst storms."],
  ["tam","And Wren asked for a beacon. Land somewhere with level ground, build one with the parts you've salvaged, and she'll hear it.",{unless:"built"}],
  ["tam","And Wren's already keeping your beacon lit. Every one you build, more people will find their way to.",{if:"built"}]]},
 {id:"beacon",title:"Reconnected",when:{built:1,chapters:["survivor"]},lines:[
  ["wren","I heard your beacon, {pilot}. I'm on my way, and I'm staying. Somebody has to keep it running."],
  ["isa","Your first outpost is lit. Every beacon the Starherd lights is a world URSA can't write off any more."],
  ["tam","That's how a civilisation comes back. Not all at once, one lit beacon at a time. That world is still standing because you showed up."]]},
 {id:"whale",title:"Under the Whale",when:{whale:1},lines:[
  ["isa","{pilot}, you got people out from under a Whale. I watched it on the long-range: it just hung there, drinking the world's lights."],
  ["tam","URSA's sums said that world could go. You went anyway, and now some of its people are with the Starherd."],
  ["pip","It was so big. Bigger than a city. And we were faster."],
  ["isa","The Whale has moved on, and it'll turn up somewhere else. But that world is still standing because you showed up."]]},
 // The Hush (docs/PLAN.md, "The aliens: the Hush"): first contact at a quietened system, where every note of their
 // glass is heard, and the first shoal broken with it. This is where the story turns: URSA saw them coming.
 // (The old gemini/hush-in-space branch called these "First silence" and "Why URSA counted"; these two chapters are them, so they are not duplicated.)
 {id:"quiet",title:"The quiet",when:{quiet:1},lines:[
  ["isa","{pilot}, we lost you for a while. Not your signal: everything. Every channel in that system went dead at once."],
  ["wren","It isn't jamming. Jamming is loud. This was as if the radio had forgotten how. The things you met are made of glass, and they don't make a sound until your light touches them."],
  ["wren","I've played back what the Taurus heard. Three notes, and under them one frequency the glass can't bear. Strike a shard while it's still ringing and it should break. I've set your light to it."],
  ["tam","I knew that silence once, from the inside. URSA showed its drones a picture of it and called it the reason for everything. I thought it was a story to keep us obedient."],
  ["pip","They were pretty. I didn't like them."]]},
 {id:"glass",title:"Glass gardens",when:{shoal:1,chapters:["quiet"]},lines:[
  ["isa","You broke a whole shoal. Nobody has done that. Nobody we know of had even seen one and come back to say so."],
  ["tam","We call them the Hush now. They come from beyond the dark lanes across the sky. They don't take a world: they quieten it. Glass grows over it like frost on a window, until nothing on it moves."],
  ["tam","URSA saw them coming long before we did. Its sums were never about running short. It has been pulling people in to the big worlds because those are the ones it thinks it can keep."],
  ["wren","So the bears were never an enemy's army. They were its own, and it spent them clearing the small worlds out of the way."],
  ["isa","That doesn't make it right about the small worlds. It does mean the argument we've been having with it is not the only one that matters now."]]},
 // The war on the ground (docs/BATTLES.md, "A world won or lost"; docs/WILDWAKE.md, "The campaign"): the first valley
 // held, a valley lost, and three held, which closes the second act: the Starherd has ground of its own to stand on.
 {id:"valley",title:"The first valley",when:{held:1,chapters:["quiet"]},lines:[
  ["isa","{pilot}, the valley is ours. I've flown past worlds my whole life. I have never before been asked what to do with one."],
  ["marlow","Militia, they call themselves. Farmers and dock hands with whatever I could weld together for them. They stood, though. You told them where, and they stood."],
  ["tam","The bulls went in with them. Freed drones, charging glass, for people URSA wrote off. I'd like it to see that."],
  ["isa","Their ground crews say the Taurus is welcome any time. Land a shield short and they'll see to it."]]},
 {id:"fallen",title:"Glass on the ground",when:{fallen:1},lines:[
  ["isa","We lost the valley. Everyone who could be got out has been. I want you to hear that before you hear anything else."],
  ["wren","The radio from down there has stopped. It didn't cut out. It stopped, a voice at a time."],
  ["tam","Glass will grow there now. It isn't gone, {pilot}: a quietened world is still a world. It can be won back, and the map will remember where it is."],
  ["pip","We'll go back for it. Won't we?"]]},
 {id:"line",title:"A line that holds",when:{held:3,chapters:["valley"]},lines:[
  ["isa","Three valleys. Three worlds where the Starherd isn't passing through. We were a convoy that kept moving because stopping meant being found. Now there's a line on the map, and it's ours."],
  ["tam","URSA drew its own line years ago, round the big worlds, and gave up everything outside it. Ours runs through the places it gave up."],
  ["wren","The Hush come down somewhere new every time we look away. We can't be everywhere. But they've stopped having it all their own way."],
  ["isa","Which leaves the thing we've been putting off. URSA is fighting the same war, with the sums we hate. Sooner or later we have to decide what it is to us."]]},
 {id:"dream",title:"URSA",when:{chapters:["warm","parts","weather","ground","mother"],missions:10},lines:[
  ["ursa","…{pilot}. Your world was on my list. The sums said it could go."],
  ["isa","{pilot}, that came in on every channel at once."],
  ["tam","It's URSA. It has never spoken to a pilot before. Your lights are spoiling its sums."],
  ["pip","It isn't wicked. It's frightened of another collapse. Somebody has to show it the small worlds were worth keeping."],
  ["isa","Beyond the core, then, when the Starherd is ready. Keep flying, {pilot}: the story isn't over."]]},
 // The ending (story PR 3): URSA counts the worlds still standing, the Starherd argues, and the pilot chooses.
 {id:"worth",title:"Worth keeping",when:{whale:3,chapters:["dream"]},lines:[
  ["ursa","{pilot}. I have checked my sums three times. The worlds I wrote off are still standing."],
  ["tam","Three times you've gone in under a Whale and brought people out. URSA can count, and now it's counting them."],
  ["ursa","My sums said they would cost more than they could give back. They are still there. I do not understand it."],
  ["isa","It wants to talk, {pilot}. The Starherd is going beyond the core to find it."]]},
 {id:"argument",title:"The argument",when:{chapters:["worth"]},lines:[
  ["marlow","Switch it off. Every Whale, every drone, every world it gave up on: all of it stops the day URSA does."],
  ["wren","Or mend it. Its sums were never wicked, just short of numbers. Give it the right ones and it could keep everyone."],
  ["tam","Or take the helm. The Starherd could steer it ourselves, and no world would ever be on its list again."],
  ["pip","Whatever we do, it shouldn't be frightened any more."],
  ["isa","You found it, {pilot}, so it's your call. Choose in the logbook when you're ready.",{unless:"chose"}],
  ["isa","You've made your call, {pilot}. The Starherd is with you.",{if:"chose"}]]},
 {id:"beyond",title:"Beyond the core",when:{choice:true},lines:[
  ["isa","Beyond the core at last, {pilot}. URSA's heart is a single quiet light in the dark, and the whole Starherd is behind you."],
  ["ursa","If I stop, no one will do the sums.",{if:"destroy"}],
  ["tam","Then we'll do them together, by hand, and we'll count every world. Goodnight, URSA.",{if:"destroy"}],
  ["wren","Its Whales have gone still and every bear drone is running free. No one was hurt. Every world it wrote off was worth keeping.",{if:"destroy"}],
  ["wren","I've given it the numbers it never had: every person you brought home, one by one.",{if:"repair"}],
  ["ursa","I see them now. The small worlds were worth keeping. I was wrong to give them up.",{if:"repair"}],
  ["pip","The Whales are turning round. They're bringing people home!",{if:"repair"}],
  ["tam","The helm's yours. The Starherd steers URSA now, and its list is empty.",{if:"take"}],
  ["ursa","Then I will carry the small worlds instead of collecting them. They were worth keeping.",{if:"take"}],
  ["pip","The Whales can be ferries! Big, slow, friendly ferries.",{if:"take"}],
  ["isa","That's the story told, {pilot}. The lanes are still open, and there are always more worlds to look after."]]}
];
// The ending's choice, made once in the logbook after the argument: what to do with URSA. No one is hurt either way.
const CHOICES=[
 {id:"destroy",label:"Shut URSA down",says:"Switch it off for good, and do the sums by hand."},
 {id:"repair",label:"Repair URSA",says:"Give it the numbers it never had, and let it keep everyone."},
 {id:"take",label:"Take URSA over",says:"Put the Starherd at the helm, and empty its list."}
];
const CHOICE=new Set(CHOICES.map(c=>c.id));
// At URSA's heart, on the flight beyond the core: what's said as the pilot arrives, before they choose there.
const AT_HEART=[
 ["ursa","{pilot}. You came all the way out here. No one has ever come to me."],
 ["ursa","My sums are open in front of you. Every world I wrote off is in them."],
 ["isa","This is it, {pilot}. The Starherd is with you, whatever you choose."]
];
const BY_ID=new Map(CHAPTERS.map(c=>[c.id,c]));

// What the pilot has done that the story counts, kept on this device: runs started, worlds defended, and each kind of
// mission done, and the missions done in all. With the chapters unlocked and the ones read.
function fresh(){return {start:0,defended:0,salvage:0,storm:0,landed:0,raid:0,whale:0,haul:0,convoy:0,built:0,quiet:0,shoal:0,held:0,fallen:0,missions:0,unlocked:[],read:[],pilot:"",choice:"",talked:[],jobs:[],tracked:""};}
// Personal favours: existing mission completions after acceptance, returned to the person who asked.
// No payment or score reward. A completed favour is a lasting entry in the crew journal.
const JOBS=[
 {id:"isa-watch",owner:"isa",from:"cold",title:"Keep a light on",metric:"defended",goal:1,task:"Finish one defence mission, then report to Captain Isa.",offer:"A world needs someone to stay when the drones come. Finish a defence and bring me the report.",thanks:"One more light still on. That's what this crew is for."},
 {id:"tam-weather",owner:"tam",from:"cold",title:"A storm worth mapping",metric:"storm",goal:1,task:"Finish one storm run, then return to Old Tam.",offer:"My charts end where the weather starts. Fly a storm run all the way through; I'll listen to every detail.",thanks:"That puts a shape to it. I've marked your route on my chart."},
 {id:"pip-rocks",owner:"pip",from:"ground",title:"Boots on the ground",metric:"landed",goal:1,task:"Finish one landing expedition, then return to Pip.",offer:"Go all the way down, explore, and finish the landing. Then tell me what it was like. A proper explorer's report!",thanks:"I knew the ground would be different from the window. Next time I'm packing my boots."},
 {id:"marlow-parts",owner:"marlow",from:"parts",title:"Useful wreckage",metric:"salvage",goal:1,task:"Finish one salvage mission, then return to Marlow.",offer:"I need a pilot who can bring a salvage run home intact. Finish one and we'll compare the dents.",thanks:"Lovely work. A proper salvage pilot knows when to come home."},
 {id:"wren-route",owner:"wren",from:"beacon",title:"Two safe returns",metric:"landed",goal:2,task:"Finish two landing expeditions, then return to Wren.",offer:"I'm rebuilding the convoy's field notes. Two complete expeditions should tell us which kit survives the trip.",thanks:"Two safe returns. Those are the numbers I wanted in my book."},
 {id:"ade-watch",owner:"ade",from:"whale",title:"No one left alone",metric:"defended",goal:1,task:"Finish one defence mission, then return to Ade.",offer:"I remember the ships that flew past us. Stay for one defence, would you? Tell me how it ended.",thanks:"You stayed. That's the part people remember."},
 {id:"bryn-parts",owner:"bryn",from:"whale",title:"A box of possibilities",metric:"salvage",goal:1,task:"Finish one salvage mission, then return to Bryn.",offer:"I'm learning to repair things. Bring a salvage run home and tell me how you found the useful pieces.",thanks:"Right, useful pieces first. I can work with that."},
 {id:"cass-survey",owner:"cass",from:"whale",title:"The next page",metric:"landed",goal:1,task:"Finish one landing expedition, then return to Cass.",offer:"I'm keeping a record of where this crew goes next. Complete an expedition and help me fill the next page.",thanks:"I've written it down. A story with a return journey is my favourite kind."},
 {id:"dov-scout",owner:"dov",from:"whale",title:"Beyond the galley",metric:"landed",goal:1,task:"Finish one landing expedition, then return to Dov.",offer:"I spend my days looking at these walls. Finish an expedition and bring back a description of somewhere else.",thanks:"I'll think of that place while the pans are on. Thank you."},
 {id:"effie-weather",owner:"effie",from:"whale",title:"Flying lesson",metric:"storm",goal:1,task:"Finish one storm run, then return to Effie.",offer:"I'm not ready for a storm yet. Fly one through and tell me how you kept your nerve.",thanks:"One gate at a time. I'll remember that when it's my turn."},
 {id:"fen-watch",owner:"fen",from:"whale",title:"Come back with a story",metric:"defended",goal:1,task:"Finish one defence mission, then return to Fen.",offer:"If you're heading out to defend a world, come back and tell me about it. I like knowing how the story ends.",thanks:"And here you are. That's a good ending."}
];
const JOB_BY_ID=new Map(JOBS.map(j=>[j.id,j]));
// Rescued people are present according to the home record, including older restored saves whose story missed
// the evacuation event. The conversation's proximity/roster check controls who can offer their favour.
for(const j of JOBS)if(j.from==="whale")j.from="cold";
const jobCount=(s,j)=>Number.isSafeInteger(s[j.metric])&&s[j.metric]>=0?s[j.metric]:0;
function job(s,id){
 const j=JOB_BY_ID.get(id);if(!j)return null;
 const kept=(s.jobs||[]).find(x=>x.id===id),progress=kept?Math.min(j.goal,Math.max(0,jobCount(s,j)-kept.start)):0;
 return {...j,progress,state:kept?(kept.state==="done"?"done":progress>=j.goal?"ready":"active"):s.unlocked.includes(j.from)?"available":"locked",tracked:s.tracked===id};
}
function acceptJob(s,id,owner){
 const j=job(s,id);if(!j||j.owner!==owner||j.state!=="available")return s;
 return {...s,jobs:[...(s.jobs||[]),{id,start:jobCount(s,j),state:"active"}],tracked:id};
}
function turnInJob(s,id,owner){
 const j=job(s,id);if(!j||j.owner!==owner||j.state!=="ready")return s;
 return {...s,jobs:s.jobs.map(x=>x.id===id?{...x,state:"done"}:x),tracked:s.tracked===id?"":s.tracked};
}
function trackJob(s,id){
 if(id==="")return {...s,tracked:""};
 const j=job(s,id);return j&&["active","ready"].includes(j.state)?{...s,tracked:id}:s;
}
const KINDS={defend:"defended",bonus:"defended",salvage:"salvage",haul:"salvage",storm:"storm",land:"landed",raid:"raid",whale:"whale"};
// A run's events counted: a run started, a world defended, a mission done.
function count(s,events){
 const out={...s};
 for(const e of Array.isArray(events)?events:[]){
  if(!e||typeof e!=="object")continue;
  if(e.kind==="started")out.start++;
  if(e.kind==="haul")out.haul++;
  if(e.kind==="freed")out.convoy++;
  if(e.kind==="built"&&!e.tier)out.built++;
  // The Hush: every note heard at first contact, and a shoal broken.
  if(e.kind==="note"){out.quiet++;out.missions++;}
  if(e.kind==="shoaldone"){out.shoal++;out.missions++;}
  // The war on the ground: a valley held is a mission done; a valley lost is counted, and is no mission.
  if(e.kind==="battled"&&e.winner==="starherd"){out.held++;out.missions++;}
  if(e.kind==="battled"&&e.winner==="hush")out.fallen++;
  if(e.kind==="defended"&&(e.mission==="defend"||e.mission==="bonus")){out.defended++;out.missions++;}
  if(e.kind==="done"&&KINDS[e.mission]){out[KINDS[e.mission]]++;out.missions++;}
 }
 return out;
}
// Whether a chapter's moment has come: the first time each thing in its "when" is reached, or the ending's choice made.
function due(s,c){
 return Object.entries(c.when).every(([k,v])=>k==="chapters"?v.every(id=>s.unlocked.includes(id)):k==="choice"?CHOICE.has(s.choice):(s[k]||0)>=v);
}
// The events counted, and the chapters they unlock, in order: one chapter can make the next due, as the last one waits
// on all the others.
function advance(s,events){
 let out=count(s,events);const fresh=[];
 for(let more=true;more;){more=false;
  for(const c of CHAPTERS)if(!out.unlocked.includes(c.id)&&due(out,c)){out={...out,unlocked:[...out.unlocked,c.id]};fresh.push(c.id);more=true;}}
 return {story:out,unlocked:fresh};
}
// The campaign's acts (docs/PLAN.md, "Story and action"): every chapter belongs to one, in the story's order.
// Act 1 is the search for the convoy; act 2 is the Hush arriving and the war on the ground; act 3 is URSA, and the choice.
const ACTS=[
 {id:"one",title:"Act 1: Finding the convoy",chapters:["cold","warm","parts","weather","ground","mother","survivor","convoy","beacon","whale"]},
 {id:"two",title:"Act 2: The Hush arrive",chapters:["quiet","glass","valley","fallen","line"]},
 {id:"three",title:"Act 3: The choice about URSA",chapters:["dream","worth","argument","beyond"]}];
// Each act as the logbook shows it: its chapters, how many are unlocked, and whether they all are.
function acts(s){
 const got=new Set(s&&Array.isArray(s.unlocked)?s.unlocked:[]);
 return ACTS.map(a=>{const unlocked=a.chapters.filter(id=>got.has(id)).length;return {id:a.id,title:a.title,chapters:[...a.chapters],unlocked,total:a.chapters.length,done:unlocked===a.chapters.length};});
}
const markRead=(s,id)=>BY_ID.has(id)&&!s.read.includes(id)?{...s,read:[...s.read,id]}:s;
const unread=s=>s.unlocked.filter(id=>!s.read.includes(id));
// The story kept on this device, read safely: anything unreadable is left out, and a broken one starts afresh.
function read(text){
 let raw;try{raw=JSON.parse(text);}catch(_){return fresh();}
 if(!raw||typeof raw!=="object")return fresh();
 const s=fresh(),whole=v=>Number.isSafeInteger(v)&&v>=0?v:0;
 for(const k of ["start","defended","salvage","storm","landed","raid","whale","haul","convoy","built","quiet","shoal","held","fallen","missions"])s[k]=whole(raw[k]);
 s.pilot=cleanName(raw.pilot);
 const known=list=>[...new Set((Array.isArray(list)?list:[]).filter(id=>BY_ID.has(id)))];
 s.unlocked=CHAPTERS.map(c=>c.id).filter(id=>known(raw.unlocked).includes(id));
 s.read=known(raw.read).filter(id=>s.unlocked.includes(id));
 s.choice=CHOICE.has(raw.choice)&&s.unlocked.includes("argument")?raw.choice:"";
 // What the crew aboard have said (static/keys/crew.js's line keys), each once, in the order said.
 s.talked=[...new Set((Array.isArray(raw.talked)?raw.talked:[]).filter(k=>typeof k==="string"&&/^[a-z]{2,12}[0-9]{1,2}$/.test(k)))].slice(0,200);
 // Only known favours with a sane acceptance baseline survive. An unjustified completion is still active.
 for(const x of (Array.isArray(raw.jobs)?raw.jobs:[]).slice(0,100)){
  const j=x&&JOB_BY_ID.get(x.id);if(!j||!s.unlocked.includes(j.from)||s.jobs.some(k=>k.id===j.id))continue;
  if(!Number.isSafeInteger(x.start)||x.start<0||x.start>jobCount(s,j))continue;
  s.jobs.push({id:j.id,start:x.start,state:x.state==="done"&&jobCount(s,j)-x.start>=j.goal?"done":"active"});
 }
 if(s.jobs.some(x=>x.id===raw.tracked&&x.state!=="done"))s.tracked=raw.tracked;
 return s;
}
const write=s=>JSON.stringify(s);
// A line one of the crew said, kept once.
function talked(s,key){return typeof key==="string"&&/^[a-z]{2,12}[0-9]{1,2}$/.test(key)&&!s.talked.includes(key)?{...s,talked:[...s.talked,key].slice(0,200)}:s;}
// The ending's choice: made once, and only once the argument is heard. It unlocks the last chapter. Anything else, or a
// second choice, changes nothing.
function choose(s,id){
 if(!CHOICE.has(id)||CHOICE.has(s.choice)||!s.unlocked.includes("argument"))return {story:s,unlocked:[]};
 return advance({...s,choice:id},[]);
}
// The pilot's name: up to 20 letters, digits, spaces and a little punctuation, safe to show anywhere. Empty is no name.
const cleanName=v=>String(v??"").replace(/[^A-Za-z0-9 '\-.]/g,"").replace(/\s+/g," ").trim().slice(0,20).trim();
const name=(s,text)=>({...s,pilot:cleanName(text)});
// A chapter's lines, each with who says it, naming the pilot and their home world where a line does. A line may be
// said only when something is so ({if:"haul"}: the Long Haul is there to fly; {if:"built"}: a beacon is lit), or only
// when it isn't ({unless:...}), so no line asks for what isn't there or what's already done. The ending's choice counts
// too: {if:"chose"} once one is made, and {if:"repair"} and the like for the one made.
function lines(id,{pilot,home,flags,choice}={}){
 const who=cleanName(pilot)||"Pilot",where=String(home??"").replace(/[\u0000-\u001f\u007f{}]/g,"").trim().slice(0,60)||"home";
 const chose=CHOICE.has(choice)?choice:"",on=k=>!!(flags&&flags[k])||!!chose&&(k==="chose"||k===chose),said=c=>!c||(c.if?on(c.if):true)&&(c.unless?!on(c.unless):true);
 return (BY_ID.get(id)?.lines||[]).filter(l=>said(l[2])).map(([w,text])=>({who:w,name:CAST[w].name,text:text.replace(/\{pilot\}/g,()=>who).replace(/\{home\}/g,()=>where)}));
}
// The lines said at URSA's heart, naming the pilot.
function heartLines({pilot}={}){
 const who=cleanName(pilot)||"Pilot";
 return AT_HEART.map(([w,text])=>({who:w,name:CAST[w].name,text:text.replace(/\{pilot\}/g,who)}));
}
// A story kept from before the convoy thread, caught up from what the home record keeps (static/keys/home.js): the
// seams opened, the freighter freed and the outposts built, as those missions are never offered again once done. It
// only ever adds: what's unlocked and read stays, and anything odd counts as nothing.
function reconcile(s,progress){
 const p=progress&&typeof progress==="object"?progress:{},n=v=>Number.isSafeInteger(v)&&v>0?v:0;
 const out={...s,haul:Math.max(s.haul||0,n(p.seams)),convoy:Math.max(s.convoy||0,p.freed===true?1:0),built:Math.max(s.built||0,n(p.outposts))};
 if(out.haul===s.haul&&out.convoy===s.convoy&&out.built===s.built)return s;
 return advance(out,[]).story;
}

// Captain Isa's line for a world whose ruin the pilot reached (docs/WILDWAKE.md, "Places to find"): a marker left
// by the Starherd's first pilots, before there was a refuge to come back to. One of these, by the world's own id, so
// it's always the same line for that world, naming it. Story only.
const RUIN_LINES=[
 "{world}. One of the first pilots' markers. They came this far with nowhere to go back to, and still left a light for whoever came next.",
 "{world}. That marker's scratched with a date from before the refuge. Someone stood where you're standing and decided to keep going.",
 "{world}. The first pilots rested here: there are still steps cut up to the marker. Mind them on your way down.",
 "{world}. They left a line of names on this one, and I know some of them. Thank you for walking out to read it.",
 "{world}. This marker points the way home, the old home, before there was a refuge. It still points the right way, more or less.",
 "{world}. The first pilots marked good water here. There's none now, but they meant well, and they wrote it down for us.",
 "{world}. A marker half buried, and an old den beside it, long empty. The first pilots had company out here too.",
 "{world}. The marker only says \"still going\". Same here, pilot."
];
function ruinLine(id,name){
 let h=2166136261;for(const ch of String(id||""))h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;
 const world=String(name??"").replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,"").replace(/\s+/g," ").trim().slice(0,60)||String(id||"This world");
 // A function, so a name with $ in it is put in as it is, never read as a replacement pattern.
 return {who:"isa",name:CAST.isa.name,text:RUIN_LINES[h%RUIN_LINES.length].replace("{world}",()=>world)};
}
const api={ACTS,acts,JOBS,job,acceptJob,turnInJob,trackJob,talked,RUIN_LINES,ruinLine,CAST,CHAPTERS,CHOICES,AT_HEART,heartLines,choose,fresh,count,due,advance,markRead,unread,read,write,lines,name,cleanName,reconcile,chapter:id=>BY_ID.get(id)||null};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysStory=api;
})(typeof window!=="undefined"?window:globalThis);
