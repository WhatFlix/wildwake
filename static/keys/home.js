(function(root){
"use strict";
const Kit=typeof module!=="undefined"?require("./kit.js"):root.SebKeysKit;
const Parts=typeof module!=="undefined"?require("./parts.js"):root.SebKeysParts;
const Mine=typeof module!=="undefined"?require("./mine.js"):root.SebKeysMine;
const Post=typeof module!=="undefined"?require("./postcode.js"):root.SebKeysPostcode;
const Places=typeof module!=="undefined"?require("./places.js"):root.SebKeysPlaces;
// Wildwake (docs/WILDWAKE.md, "Wildwake, milestone 1: the home sector"): the home sector, kept on this device. Pure:
// the record, its checks, which worlds can be a home and where a run starts; static/keys/home_page.js shows it and
// static/keys/page.js keeps it.
//
// A home is a world, kept by its star's exact id. It's chosen from the galaxy's worlds, and it's worth nothing
// anywhere: it's only where runs start, and
// where the home sector's freighter, outposts and mine will be. A practice galaxy's made-up worlds have a home of their
// own, kept apart.
const VERSION=1;
// Which worlds can be a home: calm ones among the galaxy's greatest stars (its first systems, in order of size),
// so the choice is the same whatever a run's seed lays out, and a home is near the core. With none calm, breezy ones.
const AMONG=16,MOST=6;
const ID=/^[a-z0-9][a-z0-9._-]{0,79}$/i;
// A record's own entry, by id: never a name every object inherits, such as "constructor" (Codex on #453).
const own=(o,id)=>!!o&&Object.prototype.hasOwnProperty.call(o,id)?o[id]:undefined;
// The Long Haul, home's freighter (static/keys/missions.js lays it out): its seams, numbered from 0, and what its last
// one frees. Its record is which seams are open and whether it's done. It's the home's freighter whichever world is
// home, so changing home keeps what was cracked.
const SEAMS=6,FREES="heat_shield";
function cleanFreighter(f){
 const d=f&&typeof f==="object"?f:{};
 const open=[...new Set((Array.isArray(d.seams_open)?d.seams_open:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<SEAMS))].sort((a,b)=>a-b);
 return {seams_open:open,done:d.done===true&&open.length===SEAMS};
}
// An outpost, by its world's exact coin id: when each of its tiers was built. Its tiers are the pad and beacon, then
// later a shield dome and the mine; anything else, or a time that can't be read, is left out, and an outpost with no
// tier left is none. At most this many.
const TIERS=["pad","beacon","dome","mine","drill","bay"],MOST_OUTPOSTS=64;
function cleanOutposts(o){
 const out={};if(!o||typeof o!=="object"||Array.isArray(o))return out;
 for(const [id,post] of Object.entries(o)){
  if(!ID.test(id)||!post||typeof post!=="object"||Object.keys(out).length>=MOST_OUTPOSTS)continue;
  const tiers={},kept=post.tiers&&typeof post.tiers==="object"?post.tiers:{};
  for(const t of TIERS){const at=typeof kept[t]==="string"?Date.parse(kept[t]):NaN;if(Number.isFinite(at))tiers[t]=new Date(at).toISOString();}
  if(Object.keys(tiers).length)out[id]={tiers};
 }
 return out;
}
// Each outpost's mine (static/keys/mine.js), by its world's exact id: only where that outpost's mine is built, and only
// with a time it last dug. What's been collected, by the world it came from: whole units, up to what the device keeps.
function cleanMines(m,outposts){
 const out={};if(!m||typeof m!=="object"||Array.isArray(m))return out;
 for(const [id,mine] of Object.entries(m)){
  const post=own(outposts,id);if(!ID.test(id)||!post||!post.tiers.mine)continue;
  const t=Mine.tidy(mine);if(t.checked_at)out[id]={...t,store:Math.min(t.store,post.tiers.drill?Mine.DEEP_STORE:Mine.STORE)};
 }
 return out;
}
function cleanResources(v){
 const out={};if(!v||typeof v!=="object"||Array.isArray(v))return out;
 for(const [id,n] of Object.entries(v))if(ID.test(id)&&typeof n==="number"&&Number.isFinite(n)&&n>=1)out[id]=Math.min(Mine.MOST_HELD,Math.floor(n));
 return out;
}
// Friends' outposts opened from their codes (static/keys/postcode.js, docs/WILDWAKE.md, "Showing a friend"), by
// world id: what's built there, whose it is and when it was opened. Up to 8, the oldest going first. A visit is only
// seen: nothing in this game can change a friend's outpost.
const MOST_VISITS=8;
function cleanVisits(v){
 const out={};if(!v||typeof v!=="object"||Array.isArray(v))return out;
 const list=Object.entries(v).filter(([id,x])=>ID.test(id)&&x&&typeof x==="object").map(([id,x])=>{const t=Date.parse(x.at);
  return [id,{tiers:Post.cleanTiers(x.tiers),pilot:typeof x.pilot==="string"?Post.cleanName(x.pilot):"",at:Number.isFinite(t)?new Date(t).toISOString():null}];});
 list.sort((a,b)=>(Date.parse(b[1].at)||0)-(Date.parse(a[1].at)||0));
 for(const [id,x] of list.slice(0,MOST_VISITS))out[id]=x;
 return out;
}
// The places found on worlds (static/keys/places.js, docs/WILDWAKE.md, "Wildwake, milestone 2"), by world (its coin's
// exact id, rule 6): when each place was found, when the waymark was seen, for the veins and wrecks when one was last
// dug or cut, and when the world was last landed on. Only a world's own place ids, each with a time that can be read; a
// world with nothing found, seen, dug or cut is none, whenever it was landed on. At most this many worlds, the one
// visited longest ago going first (by the latest of its landing and its finds), as its places can be found again. A practice
// galaxy's made-up worlds keep theirs apart, as homes do.
const MOST_PLACE_WORLDS=64;
const isoOf=v=>{const t=typeof v==="string"?Date.parse(v):NaN;return Number.isFinite(t)?new Date(t).toISOString():null;};
function cleanTimes(m,ok){
 const out={};if(!m||typeof m!=="object"||Array.isArray(m))return out;
 for(const id of Places.IDS){if(!ok(id))continue;const at=isoOf(own(m,id));if(at)out[id]=at;}
 return out;
}
function cleanPlaces(v){
 const out={};if(!v||typeof v!=="object"||Array.isArray(v))return out;
 const list=[];
 for(const [id,w] of Object.entries(v)){
  if(!ID.test(id)||!w||typeof w!=="object"||Array.isArray(w))continue;
  const found=cleanTimes(w.found,()=>true),dug=cleanTimes(w.dug,p=>p.startsWith("vein")),cut=cleanTimes(w.cut,p=>p.startsWith("wreck")),seen=isoOf(w.seen),landed=isoOf(w.landed);
  const times=[...Object.values(found),...Object.values(dug),...Object.values(cut),...(seen?[seen]:[])];
  if(!times.length)continue;
  const entry={found};if(seen)entry.seen=seen;if(Object.keys(dug).length)entry.dug=dug;if(Object.keys(cut).length)entry.cut=cut;if(landed)entry.landed=landed;const called=cleanName(w.name);if(called)entry.name=called;
  list.push([id,entry,Math.max(...[...times,...(landed?[landed]:[])].map(Date.parse))]);
 }
 list.sort((a,b)=>b[2]-a[2]||(a[0]<b[0]?-1:1));
 for(const [id,entry] of list.slice(0,MOST_PLACE_WORLDS))out[id]=entry;
 return out;
}
// The ruins reached, kept for good apart from the places (which let a world go after 64 others), so Captain Isa's line
// about a world stays in the logbook: by world, when it was first reached, and the world's name. A practice galaxy's are
// kept apart, without names, as its worlds' made-up names change with each practice galaxy. At most this many.
const MOST_RUINS=400;
function cleanRuins(v,named){
 const out={};if(!v||typeof v!=="object"||Array.isArray(v))return out;
 const list=[];
 for(const [id,w] of Object.entries(v)){
  if(!ID.test(id)||!w||typeof w!=="object"||Array.isArray(w))continue;const at=isoOf(w.at);if(!at)continue;
  const entry={at};const called=named?cleanName(w.name):"";if(called)entry.name=called;list.push([id,entry]);
 }
 list.sort((a,b)=>Date.parse(a[1].at)-Date.parse(b[1].at)||(a[0]<b[0]?-1:1));
 for(const [id,entry] of list.slice(0,MOST_RUINS))out[id]=entry;
 return out;
}
// The components the home holds, each once: only what's worth nothing outside the game, freed in it.
// At most this many (the components list allows more: its attachments and the fabricator's weapon frames together).
const cleanList=(v,most=8)=>[...new Set(Array.isArray(v)?v.filter(x=>typeof x==="string"&&ID.test(x)):[])].slice(0,most);
const cleanName=v=>String(v??"").replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,"").replace(/\s+/g," ").trim().slice(0,60);
function cleanHome(h){
 if(!h||typeof h!=="object"||typeof h.id!=="string"||!ID.test(h.id))return null;
 const at=Date.parse(h.chosen_at);
 return {id:h.id,name:cleanName(h.name)||h.id,chosen_at:Number.isFinite(at)?new Date(at).toISOString():null};
}
// The sidearm frames found on the ground (static/keys/kit.js), each once, in the frames' order: the pilot's to carry down
// from then on. The pistol is carried from the start, so it isn't kept.
const cleanSidearms=v=>{const got=new Set(Array.isArray(v)?v:[]);return Kit.FOUND.filter(f=>got.has(f));};
// Any record made whole: a broken or edited one reads as the nearest whole one, never as a broken game. Parts of the
// record the later steps fill in (the freighter, fittings, outposts, mines and resources) are kept as they are, made
// safe, so nothing written by a newer page is lost by this one.
function tidy(r){
 const d=r&&typeof r==="object"?r:{},outposts=cleanOutposts(d.outposts);
 return {version:VERSION,home:cleanHome(d.home),practice:cleanHome(d.practice),
  freighter:cleanFreighter(d.freighter),components:cleanList(d.components,16),fitted:cleanList(d.fitted),
  outposts,mines:cleanMines(d.mines,outposts),resources:cleanResources(d.resources),sidearms:cleanSidearms(d.sidearms),visits:cleanVisits(d.visits),
  places:cleanPlaces(d.places),practice_places:cleanPlaces(d.practice_places),
  ruins:cleanRuins(d.ruins,true),practice_ruins:cleanRuins(d.practice_ruins,false),
  // The people brought home from Whale evacuations, in all (static/keys/crew.js puts the first six aboard).
  brought:Number.isSafeInteger(d.brought)&&d.brought>0?Math.min(d.brought,MOST_BROUGHT):0};
}
function read(text){try{return tidy(JSON.parse(String(text||"")));}catch(_){return tidy(null);}}
const write=r=>JSON.stringify(tidy(r));
const fresh=()=>tidy(null);
// One more person brought home, out of a Whale in the galaxy (a practice galaxy's are made up, so never).
const MOST_BROUGHT=9999;
function bringHome(r,n=1){const d=tidy(r),k=Number.isSafeInteger(n)&&n>0?n:0;return tidy({...d,brought:d.brought+k});}

const isPractice=galaxy=>!!(galaxy&&galaxy.practice);
const which=galaxy=>isPractice(galaxy)?"practice":"home";
// The worlds that can be a home in this galaxy: calm ones among its largest, or breezy ones if none is calm. Never an
// uncharted one: a home's weather is known.
function choices(galaxy){
 const top=(galaxy&&galaxy.systems||[]).filter(s=>s.index<AMONG&&!s.uncharted);
 const level=sys=>sys.storm?sys.storm.level:0;
 let pick=top.filter(sys=>level(sys)===0);
 if(!pick.length)pick=top.filter(sys=>level(sys)<=1);
 return pick.slice(0,MOST).map(s=>({index:s.index,id:s.id,name:s.coin&&s.coin.name||s.id,core:!!s.core,port:!!s.port}));
}
// Choosing a home: the world must be one of this galaxy's choices, by its exact id.
function choose(r,galaxy,id,now=Date.now()){
 const pick=choices(galaxy).find(c=>c.id===id);
 if(!pick)return tidy(r);
 return tidy({...tidy(r),[which(galaxy)]:{id:pick.id,name:pick.name,chosen_at:new Date(now).toISOString()}});
}
// Where this galaxy's run starts: at home, found by its exact id; or, with no home, or a home this galaxy doesn't have
// (a save from an older galaxy), at the core, saying which.
function startAt(r,galaxy){
 const home=tidy(r)[which(galaxy)];
 if(!home)return {index:0,home:null,missing:false};
 const sys=(galaxy&&galaxy.systems||[]).find(s=>s.id===home.id);
 return sys?{index:sys.index,home,missing:false}:{index:0,home,missing:true};
}
const needs=(r,galaxy)=>!tidy(r)[which(galaxy)];
// Tidying an old save from before Wildwake had a galaxy of its own (e.g. a shared /play address): clears a saved
// home, outpost, mine, visit, place or ruin whose world isn't in Wildwake's own galaxy, so no old coin's name ever
// shows up, while keeping everything the pilot earned (freighter, components, fittings, sidearms, resources, people).
function prune(r,galaxy){
 const d=tidy(r);
 if(!galaxy||!galaxy.own||isPractice(galaxy))return d;
 const known=new Set((galaxy.systems||[]).map(s=>s.id));
 const keepKeys=m=>Object.fromEntries(Object.entries(m).filter(([id])=>known.has(id)));
 return tidy({...d,home:d.home&&known.has(d.home.id)?d.home:null,
  outposts:keepKeys(d.outposts),mines:keepKeys(d.mines),visits:keepKeys(d.visits),
  places:keepKeys(d.places),ruins:keepKeys(d.ruins)});
}
// Home's freighter for a run in this galaxy: at the pilot's home, found by its exact id, never in a practice galaxy
// (its made-up worlds free nothing), and none with no home or one this galaxy hasn't got.
function haulFor(r,galaxy){
 if(isPractice(galaxy))return null;
 const d=tidy(r),at=startAt(d,galaxy);
 return at.home&&!at.missing?{id:at.home.id,open:[...d.freighter.seams_open],done:d.freighter.done}:null;
}
// A seam cracked: open for good.
function crack(r,seam){
 const d=tidy(r);if(!Number.isInteger(seam))return d;
 return tidy({...d,freighter:{...d.freighter,seams_open:[...d.freighter.seams_open,seam]}});
}
// The last seam open: the freighter is done, and the home holds what it freed.
function free(r){
 const d=tidy(r),all=Array.from({length:SEAMS},(_,i)=>i);
 return tidy({...d,freighter:{seams_open:all,done:true},components:[...d.components,FREES]});
}

// An outpost's pad and beacon built on a world, by its exact id. One already there stays as it was first built.
function build(r,id,now=Date.now()){
 const d=tidy(r);if(typeof id!=="string"||!ID.test(id))return d;
 const at=new Date(now).toISOString(),post=own(d.outposts,id),had=post?post.tiers:{};
 return tidy({...d,outposts:{...d.outposts,[id]:{tiers:{pad:at,beacon:at,...had}}}});
}
// An outpost's shield dome or its mine, built on a world that has its pad: each once, and a mine starts digging as it's
// built. Its deeper drill is fitted to its mine from 12 of that world's own resource, whatever else has been dug; the
// mine is dug up to then first, at the world's own storm level (level) and with its dome, so the drill digs deeper from
// then on (Codex on #458). Anything else changes nothing.
function buildTier(r,id,tier,now=Date.now(),level=null){
 const d=tidy(r),post=typeof id==="string"?own(d.outposts,id):null;
 if(!post||!post.tiers.pad||!["dome","mine","drill","bay"].includes(tier)||post.tiers[tier])return d;
 const have=own(d.resources,id)||0,cost=tier==="drill"?Mine.DRILL.resource:tier==="bay"?Mine.BAY.resource:0;
 if(tier==="drill"&&!post.tiers.mine||have<cost)return d;
 const out={...d,outposts:{...d.outposts,[id]:{tiers:{...post.tiers,[tier]:new Date(now).toISOString()}}}};
 if(tier==="mine")out.mines={...d.mines,[id]:Mine.fresh(now)};
 if(tier==="drill"){out.mines={...d.mines,[id]:Mine.dig(own(d.mines,id)||Mine.fresh(Date.parse(post.tiers.mine)),now,{level:Number.isInteger(level)?level:null,dome:!!post.tiers.dome})};
  }
 if(cost){out.resources={...d.resources,[id]:have-cost};if(!out.resources[id])delete out.resources[id];}
 return tidy(out);
}
// Landing on a world collects what its mine has dug since it was last collected: the world's own resource, banked under
// its exact id. Its storm, by its size only, and its dome decide how much is kept. A practice galaxy's made-up worlds
// keep no mines, and a world with none collects nothing.
function collect(r,sys,now=Date.now()){
 const d=tidy(r),id=sys&&sys.id,post=typeof id==="string"?own(d.outposts,id):null;
 const resource=sys?Mine.resourceOf(sys):null;
 if(!post||!post.tiers.mine||(sys&&sys.practice))return {record:d,got:0,resource,mine:null};
 const world={level:sys.storm?sys.storm.level:null,dome:!!post.tiers.dome,deep:!!post.tiers.drill};
 const {mine,got}=Mine.collect(own(d.mines,id)||Mine.fresh(Date.parse(post.tiers.mine)),now,world);
 const record=tidy({...d,mines:{...d.mines,[id]:mine},resources:{...d.resources,[id]:(own(d.resources,id)||0)+got}});
 return {record,got,resource,mine:record.mines[id]};
}
// What resources build (docs/WILDWAKE.md, "What resources build"): components made from what the mines have dug,
// from any worlds. Trim vanes take 16. The heat shield is freed by the Long Haul, never made.
// What each component takes, in resources the mines and veins have dug, from any worlds (the heat shield is freed by
// the Long Haul, never made). The ones built at the workshop's fabricator cost more, as they do more.
const MAKES={trim_vanes:{resources:16},air_brakes:{resources:16},tractor_beam:{resources:20},afterburner:{resources:24},shield_capacitor:{resources:24},
 // The fabricator's weapon frames (static/keys/armoury.js's MADE), each built once and kept as a component "frame_<id>".
 frame_column:{resources:24},frame_cross:{resources:28},frame_ring:{resources:32},
 // The rover's fittings (static/keys/rover.js's KIT), each built once and on from then.
 rover_bed:{resources:20},rover_tyres:{resources:24},rover_scanner:{resources:20}};
// The rover's fittings built.
const roverKit=r=>tidy(r).components.filter(id=>id.startsWith("rover_"));
// The weapon frames built, by armoury.js's frame ids.
const frames=r=>tidy(r).components.filter(id=>id.startsWith("frame_")).map(id=>id.slice(6));
const resourceTotal=r=>Object.values(tidy(r).resources).reduce((a,n)=>a+n,0);
// A component made: once, only with a recipe, and only with enough dug. The largest piles are spent first (by world id
// where they're equal), so the spending is the same every time. Nothing is spent when it can't be made.
function make(r,id){
 const d=tidy(r),recipe=typeof id==="string"?own(MAKES,id):undefined;
 if(!recipe)return {record:d,error:"unknown"};
 if(d.components.includes(id))return {record:d,error:"owned"};
 if(resourceTotal(d)<recipe.resources)return {record:d,error:"short"};
 let left=recipe.resources;const spent={},resources={...d.resources};
 for(const [world,n] of Object.entries(d.resources).sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1))){
  if(!left)break;const take=Math.min(n,left);spent[world]=take;left-=take;resources[world]=n-take;if(!resources[world])delete resources[world];
 }
 return {record:tidy({...d,resources,components:[...d.components,id]}),spent};
}
// A friend's outpost opened from its code: kept by its world, the latest code for a world replacing the one before.
function visit(r,post,now=Date.now()){
 const d=tidy(r);if(!post||typeof post.world!=="string"||!ID.test(post.world))return d;
 const visits={...d.visits};delete visits[post.world];
 return tidy({...d,visits:{...visits,[post.world]:{tiers:post.tiers,pilot:post.pilot,at:new Date(now).toISOString()}}});
}
function forget(r,id){const d=tidy(r);if(!own(d.visits,id))return d;const visits={...d.visits};delete visits[id];return tidy({...d,visits});}
// The friends' outposts to show in this galaxy's run: none in a practice galaxy, and none where there's an outpost of your
// own, which is the one shown there.
function visitsFor(r,galaxy){
 if(isPractice(galaxy))return {};
 const d=tidy(r);return Object.fromEntries(Object.entries(d.visits).filter(([id])=>!own(d.outposts,id)).map(([id,x])=>[id,{tiers:x.tiers,pilot:x.pilot}]));
}
// The hangar's fitting slot (static/keys/parts.js): what's fitted, of what's owned, in the slot's order. Ownership is
// checked before fitting, so a locked first choice takes no slot from an owned one after it, and a kept fitting of
// something not owned fits nothing.
const ownedOf=(d,list)=>(Array.isArray(list)?list:[]).filter(id=>d.components.includes(id));
function fitted(r,slots=1){const d=tidy(r);return Parts.fit(ownedOf(d,d.fitted),slots);}
// A fitting chosen in the hangar, kept for the next launch: only what's owned fits; an empty list is the standard Taurus.
// slots: the fitting places there are, two with the carrier's workshop built. Two kept stay kept while nothing is
// chosen, even with one place counted, but a choice made with one place keeps only that one. fitted() reads as many as
// there are places.
function fit(r,list,slots=1){const d=tidy(r);return tidy({...d,fitted:Parts.fit(ownedOf(d,list),slots)});}
// A sidearm frame found in a crate: kept from then on, whichever galaxy it was found in, as it's the pilot's, not a world's.
function find(r,frame){const d=tidy(r);return tidy({...d,sidearms:[...d.sidearms,frame]});}
// The worlds with an outpost, for a run in this galaxy: none in a practice galaxy, whose worlds are made up.
const outpostsFor=(r,galaxy)=>isPractice(galaxy)?[]:Object.keys(tidy(r).outposts).filter(id=>tidy(r).outposts[id].tiers.pad).sort();
// Places on a world: which part of the record holds this galaxy's, and what's kept for a world there.
const placesKey=galaxy=>isPractice(galaxy)?"practice_places":"places";
function placesOn(r,galaxy,world){
 const w=own(tidy(r)[placesKey(galaxy)],world)||{found:{}};
 return {found:Object.keys(w.found),seen:w.seen?["waymark"]:[],dug:{...w.dug},cut:{...w.cut}};
}
function placesWith(r,galaxy,world,change){
 const d=tidy(r);if(typeof world!=="string"||!ID.test(world))return d;
 const key=placesKey(galaxy),all={...d[key]},w=own(all,world)||{found:{}};
 return tidy({...d,[key]:{...all,[world]:change({found:{...w.found},seen:w.seen,dug:{...w.dug},cut:{...w.cut},landed:w.landed,name:w.name})}});
}
// A landing on a world: when, so the world landed on longest ago is the first let go. Nothing is kept for a world
// with nothing found on it yet.
// The world's name, if given, is kept too (not a practice world's), so a ruin reached before names were kept is named.
function landOn(r,galaxy,world,now=Date.now(),name){
 const called=isPractice(galaxy)?"":cleanName(name);
 return keepRuin(placesWith(r,galaxy,world,w=>({...w,landed:new Date(now).toISOString(),...(called?{name:called}:{})})),galaxy,world);
}
// A world's ruin, once its places say it was reached, kept for good with when and the world's name.
const ruinsKey=galaxy=>isPractice(galaxy)?"practice_ruins":"ruins";
function keepRuin(d,galaxy,world){
 const w=own(d[placesKey(galaxy)],world);if(!w||!w.found||!w.found.ruin)return d;
 const key=ruinsKey(galaxy),had=own(d[key],world),entry={at:had&&had.at||w.found.ruin};
 const called=isPractice(galaxy)?"":w.name||(had&&had.name)||"";if(called)entry.name=called;
 return tidy({...d,[key]:{...d[key],[world]:entry}});
}
// A place found: kept from then on, by its world and its own id, with when. Found again, it keeps the first time. The
// waymark, found, has been seen too.
// The world's name, if given, is kept with it, for the logbook's lines from ruins (a practice world's made-up name).
function findPlace(r,galaxy,world,id,now=Date.now(),name){
 if(!Places.IDS.includes(id))return tidy(r);
 const at=new Date(now).toISOString(),called=isPractice(galaxy)?"":cleanName(name);
 return keepRuin(placesWith(r,galaxy,world,w=>({...w,found:{...w.found,[id]:w.found[id]||at},seen:id==="waymark"?w.seen||at:w.seen,...(called?{name:called}:{})})),galaxy,world);
}
// The ruins reached, for the logbook's "Worlds" page: each world's id, its name as kept, when, and whether it's a
// practice world's; the first reached first.
// From the lasting record, and from the places for one reached before it was kept. A practice world is named as one.
function ruins(r){
 const d=tidy(r),out=new Map();
 for(const [key,practice] of [["ruins",false],["practice_ruins",true]])for(const [world,w] of Object.entries(d[key]))
  out.set(key+":"+world,{world,name:practice?"A practice world":w.name||world,at:w.at,practice});
 for(const [key,practice] of [["places",false],["practice_places",true]])for(const [world,w] of Object.entries(d[key])){
  const k=(practice?"practice_ruins":"ruins")+":"+world;
  if(w.found.ruin&&!out.has(k))out.set(k,{world,name:practice?"A practice world":w.name||world,at:w.found.ruin,practice});
 }
 return [...out.values()].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||(a.world<b.world?-1:1));
}
// A vein dug (static/keys/places.js): its world's own resource banked under the world's exact id, as a mine's is, and
// when, so it gives again only 20 hours on. A practice galaxy's made-up worlds keep no resources, so their veins can't
// be dug. Nothing changes if the vein isn't one of the world's, or isn't ready.
function digVein(r,galaxy,world,id,now=Date.now()){
 const d=tidy(r);
 if(isPractice(galaxy)||typeof id!=="string"||!/^vein[1-3]$/.test(id)||typeof world!=="string"||!ID.test(world))return {record:d,got:0};
 const w=own(d.places,world),last=w&&w.dug?own(w.dug,id):undefined;
 if(!Places.ready("vein",last,now))return {record:d,got:0};
 const got=Places.WORK.vein.resource,at=new Date(now).toISOString();
 const record=tidy({...placesWith(d,galaxy,world,x=>({...x,found:{...x.found,[id]:x.found[id]||at},dug:{...x.dug,[id]:at}})),
  resources:{...d.resources,[world]:(own(d.resources,world)||0)+got}});
 return {record,got:record.resources[world]-(own(d.resources,world)||0)};
}
// The rover's bed unloaded at the ship (static/keys/rover.js, BED): a load from this world's veins, banked as its
// resource. A practice galaxy keeps no resources, and a load is a whole number from 1 to MOST_LOAD (the bigger bed's).
const MOST_LOAD=24;
function unloadBed(r,galaxy,world,load){
 const d=tidy(r);
 if(isPractice(galaxy)||typeof world!=="string"||!ID.test(world)||!Number.isInteger(load)||load<1||load>MOST_LOAD)return {record:d,got:0};
 const record=tidy({...d,resources:{...d.resources,[world]:(own(d.resources,world)||0)+load}});
 return {record,got:record.resources[world]-(own(d.resources,world)||0)};
}
// A wreck cut open: when, so it gives again only 20 hours on. Its parts go to the run's hold, not here. A practice
// galaxy's wrecks are kept apart, as its places are.
function cutWreck(r,galaxy,world,id,now=Date.now()){
 const d=tidy(r);
 if(typeof id!=="string"||!/^wreck[1-2]$/.test(id)||typeof world!=="string"||!ID.test(world))return {record:d,cut:false};
 const w=own(d[placesKey(galaxy)],world),last=w&&w.cut?own(w.cut,id):undefined;
 if(!Places.ready("wreck",last,now))return {record:d,cut:false};
 const at=new Date(now).toISOString();
 return {record:placesWith(d,galaxy,world,x=>({...x,found:{...x.found,[id]:x.found[id]||at},cut:{...x.cut,[id]:at}})),cut:true};
}
// The waymark seen from afar: on the compass from then on.
function seeWaymark(r,galaxy,world,now=Date.now()){
 return placesWith(r,galaxy,world,w=>({...w,seen:w.seen||new Date(now).toISOString()}));
}
const api={VERSION,AMONG,MOST,SEAMS,FREES,MOST_BROUGHT,bringHome,frames,tidy,prune,read,write,fresh,choices,choose,startAt,needs,which,haulFor,crack,free,build,buildTier,collect,visit,forget,visitsFor,MOST_VISITS,MAKES,resourceTotal,make,outpostsFor,find,fit,fitted,TIERS,MOST_OUTPOSTS,MOST_PLACE_WORLDS,MOST_RUINS,placesOn,landOn,findPlace,seeWaymark,digVein,cutWreck,ruins,MOST_LOAD,unloadBed,roverKit};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysHome=api;
})(typeof window!=="undefined"?window:globalThis);
